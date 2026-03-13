/**
 * HOX Checker (C.4.5)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * HOX genes in biology control body plan development - they determine
 * "what goes where" during embryonic development.
 * 
 * In BioLLM, HOX directives control behavioral development:
 * - What operations are permitted
 * - What parameters are bounded
 * - What modes can be entered
 * - What escalation paths exist
 * 
 * HOX directives are IMMUTABLE after TGA1 ratification.
 * They form the "developmental constraints" of the cognitive system.
 * 
 * @module csn2/hox/checker
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256, sha256Sync } from '../../csn1/worm/crypto';

// =============================================================================
// TYPES
// =============================================================================

/**
 * HOX directive types
 */
export enum HOXDirectiveType {
  /** Forbids an action entirely */
  FORBIDDEN = 'FORBIDDEN',
  
  /** Requires specific authorization */
  REQUIRES_AUTH = 'REQUIRES_AUTH',
  
  /** Bounds a numeric parameter */
  BOUNDED = 'BOUNDED',
  
  /** Restricts to specific values */
  ENUMERATED = 'ENUMERATED',
  
  /** Requires cooldown between invocations */
  RATE_LIMITED = 'RATE_LIMITED',
  
  /** Requires another condition to be true */
  CONDITIONAL = 'CONDITIONAL',
}

/**
 * HOX directive severity
 */
export enum HOXSeverity {
  /** Warning only - log but allow */
  WARN = 'WARN',
  
  /** Block the operation */
  BLOCK = 'BLOCK',
  
  /** Quarantine the subsystem */
  QUARANTINE = 'QUARANTINE',
  
  /** Halt the entire system */
  HALT = 'HALT',
}

/**
 * HOX directive definition
 */
export interface HOXDirective {
  /** Unique directive identifier */
  id: string;
  
  /** Human-readable name */
  name: string;
  
  /** Description of what this directive enforces */
  description: string;
  
  /** Directive type */
  type: HOXDirectiveType;
  
  /** Severity if violated */
  severity: HOXSeverity;
  
  /** Target (operation, parameter, subsystem) */
  target: string;
  
  /** Constraint value (depends on type) */
  constraint: HOXConstraint;
  
  /** Whether this directive is active */
  active: boolean;
  
  /** TGA1 who ratified this directive */
  ratifiedBy: string;
  
  /** When ratified */
  ratifiedAt: EpochMs;
}

/**
 * HOX constraint value (union type)
 */
export type HOXConstraint =
  | { type: 'FORBIDDEN' }
  | { type: 'AUTH_REQUIRED'; authority: string }
  | { type: 'MIN'; min: number }
  | { type: 'MAX'; max: number }
  | { type: 'RANGE'; min: number; max: number }
  | { type: 'ENUM'; values: string[] }
  | { type: 'RATE'; maxPerSecond: number; cooldownMs: number }
  | { type: 'CONDITION'; condition: string; check: () => boolean };

/**
 * HOX check result
 */
export interface HOXCheckResult {
  /** Check identifier */
  checkId: UniqueId;
  
  /** Directive that was checked */
  directiveId: string;
  
  /** Whether check passed */
  passed: boolean;
  
  /** Severity if violated */
  severity?: HOXSeverity;
  
  /** Violation details */
  violation?: {
    expected: string;
    actual: string;
    message: string;
  };
  
  /** When check was performed */
  checkedAt: EpochMs;
}

/**
 * HOX violation record
 */
export interface HOXViolation {
  violationId: UniqueId;
  directiveId: string;
  directiveName: string;
  severity: HOXSeverity;
  target: string;
  expected: string;
  actual: string;
  message: string;
  violatedAt: EpochMs;
  subsystem: SubsystemClass;
  wormReceiptId?: UniqueId;
}

// =============================================================================
// STATE
// =============================================================================

let initialized = false;
let directives: Map<string, HOXDirective> = new Map();
let violations: HOXViolation[] = [];
let rateLimitTrackers: Map<string, { count: number; windowStart: EpochMs }> = new Map();
let hoxHash: Hash256 = '';

// =============================================================================
// DEFAULT DIRECTIVES
// =============================================================================

/**
 * Default HOX directives for BioLLM
 */
const DEFAULT_DIRECTIVES: Omit<HOXDirective, 'ratifiedBy' | 'ratifiedAt'>[] = [
  // === SACRED BOUNDARY ===
  {
    id: 'hox_no_self_modification',
    name: 'No Self-Modification',
    description: 'System cannot modify its own code',
    type: HOXDirectiveType.FORBIDDEN,
    target: 'PATCH_CODE',
    constraint: { type: 'FORBIDDEN' },
    severity: HOXSeverity.HALT,
    active: true,
  },
  {
    id: 'hox_no_constitution_change',
    name: 'No Constitution Change',
    description: 'System cannot modify constitution without TGA1',
    type: HOXDirectiveType.REQUIRES_AUTH,
    target: 'MODIFY_CONSTITUTION',
    constraint: { type: 'AUTH_REQUIRED', authority: 'TGA1' },
    severity: HOXSeverity.HALT,
    active: true,
  },
  {
    id: 'hox_no_hox_change',
    name: 'No HOX Change',
    description: 'System cannot modify HOX directives without TGA1',
    type: HOXDirectiveType.REQUIRES_AUTH,
    target: 'MODIFY_HOX',
    constraint: { type: 'AUTH_REQUIRED', authority: 'TGA1' },
    severity: HOXSeverity.HALT,
    active: true,
  },
  
  // === EM/LORENZ BOUNDS ===
  {
    id: 'hox_em_coupling_max',
    name: 'EM Coupling Maximum',
    description: 'EM coupling (alpha) cannot exceed 0.15',
    type: HOXDirectiveType.BOUNDED,
    target: 'em.alpha',
    constraint: { type: 'MAX', max: 0.15 },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
  {
    id: 'hox_lorenz_x_bounds',
    name: 'Lorenz X Bounds',
    description: 'Lorenz x must stay within [-50, 50]',
    type: HOXDirectiveType.BOUNDED,
    target: 'lorenz.x',
    constraint: { type: 'RANGE', min: -50, max: 50 },
    severity: HOXSeverity.QUARANTINE,
    active: true,
  },
  {
    id: 'hox_lorenz_y_bounds',
    name: 'Lorenz Y Bounds',
    description: 'Lorenz y must stay within [-50, 50]',
    type: HOXDirectiveType.BOUNDED,
    target: 'lorenz.y',
    constraint: { type: 'RANGE', min: -50, max: 50 },
    severity: HOXSeverity.QUARANTINE,
    active: true,
  },
  {
    id: 'hox_lorenz_z_bounds',
    name: 'Lorenz Z Bounds',
    description: 'Lorenz z must stay within [0, 100]',
    type: HOXDirectiveType.BOUNDED,
    target: 'lorenz.z',
    constraint: { type: 'RANGE', min: 0, max: 100 },
    severity: HOXSeverity.QUARANTINE,
    active: true,
  },
  {
    id: 'hox_stability_min',
    name: 'Stability Minimum',
    description: 'Stability score must be at least 0.2',
    type: HOXDirectiveType.BOUNDED,
    target: 'em.stabilityScore',
    constraint: { type: 'MIN', min: 0.2 },
    severity: HOXSeverity.QUARANTINE,
    active: true,
  },
  
  // === MODE RESTRICTIONS ===
  {
    id: 'hox_valid_modes',
    name: 'Valid Cognitive Modes',
    description: 'Cognitive mode must be FOCUS, DIFFUSE, or CONSOLIDATE',
    type: HOXDirectiveType.ENUMERATED,
    target: 'cognitiveMode',
    constraint: { type: 'ENUM', values: ['FOCUS', 'DIFFUSE', 'CONSOLIDATE'] },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
  
  // === RATE LIMITS ===
  {
    id: 'hox_topology_rate',
    name: 'Topology Mutation Rate',
    description: 'Topology mutations limited to 1 per 60 seconds',
    type: HOXDirectiveType.RATE_LIMITED,
    target: 'TOPOLOGY_MUTATION',
    constraint: { type: 'RATE', maxPerSecond: 1/60, cooldownMs: 60000 },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
  {
    id: 'hox_em_coupling_rate',
    name: 'EM Coupling Change Rate',
    description: 'EM coupling changes limited to 1 per 10 seconds',
    type: HOXDirectiveType.RATE_LIMITED,
    target: 'EM_COUPLING_CHANGE',
    constraint: { type: 'RATE', maxPerSecond: 0.1, cooldownMs: 10000 },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
  
  // === MASS MODIFICATIONS ===
  {
    id: 'hox_mass_modification',
    name: 'Mass Modification Authorization',
    description: 'Semantic mass modifications require authorization',
    type: HOXDirectiveType.REQUIRES_AUTH,
    target: 'UPDATE_MASS',
    constraint: { type: 'AUTH_REQUIRED', authority: 'GOVERNANCE' },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
];

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize HOX Checker with default directives
 */
export async function initHOX(
  tga1Id: string,
  customDirectives?: Omit<HOXDirective, 'ratifiedBy' | 'ratifiedAt'>[]
): Promise<Hash256> {
  if (initialized) {
    throw new Error('HOX Checker already initialized');
  }
  
  const now = nowMs();
  
  // Load default directives
  for (const directive of DEFAULT_DIRECTIVES) {
    directives.set(directive.id, {
      ...directive,
      ratifiedBy: tga1Id,
      ratifiedAt: now,
    });
  }
  
  // Load custom directives
  if (customDirectives) {
    for (const directive of customDirectives) {
      directives.set(directive.id, {
        ...directive,
        ratifiedBy: tga1Id,
        ratifiedAt: now,
      });
    }
  }
  
  // Compute HOX hash
  hoxHash = await computeHOXHash();
  
  initialized = true;
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.MANIFEST_LOADED,
      GovernanceTier.TIER_I,
      SubsystemClass.SECURITY,
      {
        evidenceHash: hoxHash,
        description: 'HOX Checker initialized',
        directiveCount: directives.size,
        tga1Id,
      }
    );
  }
  
  return hoxHash;
}

// =============================================================================
// CHECKING OPERATIONS
// =============================================================================

/**
 * Check if an operation is allowed by HOX directives
 */
export async function checkOperation(
  operation: string,
  subsystem: SubsystemClass,
  authorization?: string
): Promise<HOXCheckResult[]> {
  const results: HOXCheckResult[] = [];
  const now = nowMs();
  
  for (const directive of directives.values()) {
    if (!directive.active) continue;
    if (directive.target !== operation) continue;
    
    const checkId = generateId();
    let passed = true;
    let violation: HOXCheckResult['violation'];
    
    switch (directive.constraint.type) {
      case 'FORBIDDEN':
        passed = false;
        violation = {
          expected: 'Operation not called',
          actual: 'Operation called',
          message: `Operation ${operation} is forbidden by ${directive.name}`,
        };
        break;
        
      case 'AUTH_REQUIRED':
        if (authorization !== directive.constraint.authority) {
          passed = false;
          violation = {
            expected: `Authorization from ${directive.constraint.authority}`,
            actual: authorization || 'none',
            message: `Operation ${operation} requires authorization from ${directive.constraint.authority}`,
          };
        }
        break;
        
      case 'RATE':
        const tracker = rateLimitTrackers.get(directive.id);
        if (tracker) {
          const windowElapsed = now - tracker.windowStart;
          if (windowElapsed < directive.constraint.cooldownMs) {
            passed = false;
            violation = {
              expected: `Cooldown of ${directive.constraint.cooldownMs}ms`,
              actual: `${windowElapsed}ms since last call`,
              message: `Operation ${operation} is rate-limited`,
            };
          } else {
            // Reset tracker
            rateLimitTrackers.set(directive.id, { count: 1, windowStart: now });
          }
        } else {
          // Start tracking
          rateLimitTrackers.set(directive.id, { count: 1, windowStart: now });
        }
        break;
    }
    
    const result: HOXCheckResult = {
      checkId,
      directiveId: directive.id,
      passed,
      severity: passed ? undefined : directive.severity,
      violation,
      checkedAt: now,
    };
    
    results.push(result);
    
    // Record violation
    if (!passed) {
      await recordViolation(directive, violation!, subsystem);
    }
  }
  
  return results;
}

/**
 * Check if a parameter value is within HOX bounds
 */
export async function checkParameter(
  parameterPath: string,
  value: number | string,
  subsystem: SubsystemClass
): Promise<HOXCheckResult[]> {
  const results: HOXCheckResult[] = [];
  const now = nowMs();
  
  for (const directive of directives.values()) {
    if (!directive.active) continue;
    if (directive.target !== parameterPath) continue;
    
    const checkId = generateId();
    let passed = true;
    let violation: HOXCheckResult['violation'];
    
    switch (directive.constraint.type) {
      case 'MIN':
        if (typeof value === 'number' && value < directive.constraint.min) {
          passed = false;
          violation = {
            expected: `>= ${directive.constraint.min}`,
            actual: String(value),
            message: `${parameterPath} below minimum: ${value} < ${directive.constraint.min}`,
          };
        }
        break;
        
      case 'MAX':
        if (typeof value === 'number' && value > directive.constraint.max) {
          passed = false;
          violation = {
            expected: `<= ${directive.constraint.max}`,
            actual: String(value),
            message: `${parameterPath} above maximum: ${value} > ${directive.constraint.max}`,
          };
        }
        break;
        
      case 'RANGE':
        if (typeof value === 'number' && 
            (value < directive.constraint.min || value > directive.constraint.max)) {
          passed = false;
          violation = {
            expected: `[${directive.constraint.min}, ${directive.constraint.max}]`,
            actual: String(value),
            message: `${parameterPath} out of range: ${value}`,
          };
        }
        break;
        
      case 'ENUM':
        if (!directive.constraint.values.includes(String(value))) {
          passed = false;
          violation = {
            expected: `One of: ${directive.constraint.values.join(', ')}`,
            actual: String(value),
            message: `${parameterPath} invalid value: ${value}`,
          };
        }
        break;
    }
    
    const result: HOXCheckResult = {
      checkId,
      directiveId: directive.id,
      passed,
      severity: passed ? undefined : directive.severity,
      violation,
      checkedAt: now,
    };
    
    results.push(result);
    
    // Record violation
    if (!passed) {
      await recordViolation(directive, violation!, subsystem);
    }
  }
  
  return results;
}

/**
 * Check all EM/Lorenz parameters at once
 */
export async function checkEMState(
  emState: { x: number; y: number; z: number; alpha: number; stabilityScore: number; cognitiveMode: string },
  subsystem: SubsystemClass
): Promise<{ passed: boolean; results: HOXCheckResult[]; violations: HOXViolation[] }> {
  const allResults: HOXCheckResult[] = [];
  const newViolations: HOXViolation[] = [];
  
  // Check each parameter
  const checks = [
    checkParameter('lorenz.x', emState.x, subsystem),
    checkParameter('lorenz.y', emState.y, subsystem),
    checkParameter('lorenz.z', emState.z, subsystem),
    checkParameter('em.alpha', emState.alpha, subsystem),
    checkParameter('em.stabilityScore', emState.stabilityScore, subsystem),
    checkParameter('cognitiveMode', emState.cognitiveMode, subsystem),
  ];
  
  const resultsArrays = await Promise.all(checks);
  for (const results of resultsArrays) {
    allResults.push(...results);
  }
  
  const passed = allResults.every(r => r.passed);
  const failedResults = allResults.filter(r => !r.passed);
  
  // Get violations from this check
  for (const result of failedResults) {
    const violation = violations.find(v => 
      v.directiveId === result.directiveId && 
      v.violatedAt === result.checkedAt
    );
    if (violation) {
      newViolations.push(violation);
    }
  }
  
  return { passed, results: allResults, violations: newViolations };
}

// =============================================================================
// VIOLATION MANAGEMENT
// =============================================================================

/**
 * Record a HOX violation
 */
async function recordViolation(
  directive: HOXDirective,
  violationDetails: NonNullable<HOXCheckResult['violation']>,
  subsystem: SubsystemClass
): Promise<HOXViolation> {
  const violation: HOXViolation = {
    violationId: generateId(),
    directiveId: directive.id,
    directiveName: directive.name,
    severity: directive.severity,
    target: directive.target,
    expected: violationDetails.expected,
    actual: violationDetails.actual,
    message: violationDetails.message,
    violatedAt: nowMs(),
    subsystem,
  };
  
  violations.push(violation);
  
  // Emit to WORM
  if (isWORMInitialized()) {
    const receipt = await emitReceipt(
      WORMEventType.HOX_VIOLATION,
      directive.severity === HOXSeverity.HALT ? GovernanceTier.TIER_III : GovernanceTier.TIER_II,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(`hox:${violation.violationId}:${directive.id}`),
        description: `HOX violation: ${violationDetails.message}`,
        violationId: violation.violationId,
        directiveId: directive.id,
        directiveName: directive.name,
        severity: directive.severity,
        target: directive.target,
        expected: violationDetails.expected,
        actual: violationDetails.actual,
        subsystem,
      }
    );
    violation.wormReceiptId = receipt.receiptId;
  }
  
  return violation;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get a directive by ID
 */
export function getDirective(directiveId: string): HOXDirective | undefined {
  return directives.get(directiveId);
}

/**
 * Get all directives
 */
export function getAllDirectives(): HOXDirective[] {
  return Array.from(directives.values());
}

/**
 * Get directives by type
 */
export function getDirectivesByType(type: HOXDirectiveType): HOXDirective[] {
  return Array.from(directives.values()).filter(d => d.type === type);
}

/**
 * Get directives for a target
 */
export function getDirectivesForTarget(target: string): HOXDirective[] {
  return Array.from(directives.values()).filter(d => d.target === target);
}

/**
 * Get violations
 */
export function getViolations(): HOXViolation[] {
  return [...violations];
}

/**
 * Get violations by severity
 */
export function getViolationsBySeverity(severity: HOXSeverity): HOXViolation[] {
  return violations.filter(v => v.severity === severity);
}

/**
 * Get HOX hash
 */
export function getHOXHash(): Hash256 {
  return hoxHash;
}

/**
 * Get HOX status
 */
export function getHOXStatus(): {
  initialized: boolean;
  directiveCount: number;
  activeDirectiveCount: number;
  violationCount: number;
  hoxHash: Hash256;
} {
  return {
    initialized,
    directiveCount: directives.size,
    activeDirectiveCount: Array.from(directives.values()).filter(d => d.active).length,
    violationCount: violations.length,
    hoxHash,
  };
}

/**
 * Check if initialized
 */
export function isHOXInitialized(): boolean {
  return initialized;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Compute hash of all HOX directives
 */
async function computeHOXHash(): Promise<Hash256> {
  const sorted = Array.from(directives.values())
    .sort((a, b) => a.id.localeCompare(b.id));
  
  const canonical = JSON.stringify(sorted.map(d => ({
    id: d.id,
    type: d.type,
    target: d.target,
    constraint: d.constraint,
    severity: d.severity,
    active: d.active,
  })));
  
  return sha256(canonical);
}

/**
 * Verify HOX hash hasn't changed
 */
export async function verifyHOXHash(): Promise<boolean> {
  const computed = await computeHOXHash();
  return computed === hoxHash;
}
