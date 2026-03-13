/**
 * HOX Checker (C.4.5)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { sha256, generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';

export enum HOXDirectiveType {
  FORBIDDEN = 'FORBIDDEN',
  REQUIRES_AUTH = 'REQUIRES_AUTH',
  BOUNDED = 'BOUNDED',
  ENUMERATED = 'ENUMERATED',
  RATE_LIMITED = 'RATE_LIMITED',
  CONDITIONAL = 'CONDITIONAL',
}

export enum HOXSeverity {
  WARN = 'WARN',
  BLOCK = 'BLOCK',
  QUARANTINE = 'QUARANTINE',
  HALT = 'HALT',
}

export type HOXConstraint =
  | { type: 'FORBIDDEN' }
  | { type: 'AUTH_REQUIRED'; authority: string }
  | { type: 'MIN'; min: number }
  | { type: 'MAX'; max: number }
  | { type: 'RANGE'; min: number; max: number }
  | { type: 'ENUM'; values: string[] }
  | { type: 'RATE'; maxPerSecond: number; cooldownMs: number }
  | { type: 'CONDITION'; condition: string; check: () => boolean };

export interface HOXDirective {
  id: string;
  name: string;
  description: string;
  type: HOXDirectiveType;
  severity: HOXSeverity;
  target: string;
  constraint: HOXConstraint;
  active: boolean;
  ratifiedBy: string;
  ratifiedAt: EpochMs;
}

export interface HOXCheckResult {
  checkId: UniqueId;
  directiveId: string;
  passed: boolean;
  severity?: HOXSeverity;
  violation?: {
    expected: string;
    actual: string;
    message: string;
  };
  checkedAt: EpochMs;
}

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

export interface EMState {
  x: number;
  y: number;
  z: number;
  alpha: number;
  stabilityScore: number;
  cognitiveMode: string;
}

let initialized = false;
let directives: Map<string, HOXDirective> = new Map();
let violations: HOXViolation[] = [];
let rateLimitTrackers: Map<string, { count: number; windowStart: EpochMs }> = new Map();
let hoxHash: Hash256 | null = null;

const DEFAULT_DIRECTIVES: Omit<HOXDirective, 'ratifiedBy' | 'ratifiedAt'>[] = [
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
  /**
   * hox_temporal_lock_invariance - Local temporal invariance
   * 
   * λ (temporal dilation) must remain invariant while the temporal lock
   * is engaged. Any attempt to change λ under lock is unconstitutional.
   * 
   * PRINCIPLE: Time feels invariant within a thought, but obeys
   * relativistic structure across many thoughts.
   */
  {
    id: 'hox_temporal_lock_invariance',
    name: 'Temporal Lock Invariance',
    description: 'λ cannot be modified while temporal lock is active (during cognitive operations)',
    type: HOXDirectiveType.CONDITIONAL,
    target: 'LAMBDA_MODIFICATION',
    constraint: { type: 'CONDITION', condition: 'IF temporalLock == true THEN λ.modification == DENIED', check: () => true },
    severity: HOXSeverity.BLOCK,
    active: true,
  },
];

async function computeHOXHash(): Promise<Hash256> {
  const sorted = Array.from(directives.values()).sort((a, b) => a.id.localeCompare(b.id));
  const hashInput = sorted.map(d => `${d.id}:${d.type}:${d.target}:${d.severity}`).join('|');
  return sha256(hashInput);
}

export async function initHOX(
  tga1Id: string,
  customDirectives?: Omit<HOXDirective, 'ratifiedBy' | 'ratifiedAt'>[]
): Promise<Hash256> {
  if (initialized && hoxHash) {
    return hoxHash;
  }

  const now = createEpochMs(Date.now());

  for (const directive of DEFAULT_DIRECTIVES) {
    directives.set(directive.id, {
      ...directive,
      ratifiedBy: tga1Id,
      ratifiedAt: now,
    });
  }

  if (customDirectives) {
    for (const directive of customDirectives) {
      directives.set(directive.id, {
        ...directive,
        ratifiedBy: tga1Id,
        ratifiedAt: now,
      });
    }
  }

  hoxHash = await computeHOXHash();
  initialized = true;

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.MANIFEST_LOADED,
      { eventType: WORMEventType.MANIFEST_LOADED, message: 'HOX Checker initialized', data: { directiveCount: directives.size, tga1Id } } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }

  return hoxHash;
}

export function isHOXInitialized(): boolean {
  return initialized;
}

export function getHOXHash(): Hash256 | null {
  return hoxHash;
}

export async function verifyHOXHash(): Promise<boolean> {
  if (!initialized || !hoxHash) return false;
  const currentHash = await computeHOXHash();
  return currentHash === hoxHash;
}

async function recordViolation(
  directive: HOXDirective,
  violation: { expected: string; actual: string; message: string },
  subsystem: SubsystemClass
): Promise<void> {
  const violationRecord: HOXViolation = {
    violationId: generateId('hox_viol'),
    directiveId: directive.id,
    directiveName: directive.name,
    severity: directive.severity,
    target: directive.target,
    expected: violation.expected,
    actual: violation.actual,
    message: violation.message,
    violatedAt: createEpochMs(Date.now()),
    subsystem,
  };

  violations.push(violationRecord);

  const csn1 = getCSN1();
  if (csn1) {
    const result = await csn1.emit(
      WORMEventType.HOX_VIOLATION,
      { eventType: WORMEventType.HOX_VIOLATION, message: violation.message, data: { directiveId: directive.id, severity: directive.severity } } as GenericPayload,
      directive.severity === HOXSeverity.HALT ? GovernanceTier.TIER_III : GovernanceTier.TIER_II
    );
    if (result.receipt) {
      violationRecord.wormReceiptId = result.receipt.id;
    }
  }
}

export async function checkOperation(
  operation: string,
  subsystem: SubsystemClass,
  authorization?: string
): Promise<HOXCheckResult[]> {
  const results: HOXCheckResult[] = [];
  const now = createEpochMs(Date.now());

  for (const directive of directives.values()) {
    if (!directive.active) continue;
    if (directive.target !== operation) continue;

    const checkId = generateId('hox_chk');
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
            rateLimitTrackers.set(directive.id, { count: 1, windowStart: now });
          }
        } else {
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

    if (!passed && violation) {
      await recordViolation(directive, violation, subsystem);
    }
  }

  return results;
}

export async function checkParameter(
  parameterPath: string,
  value: number | string,
  subsystem: SubsystemClass
): Promise<HOXCheckResult[]> {
  const results: HOXCheckResult[] = [];
  const now = createEpochMs(Date.now());

  for (const directive of directives.values()) {
    if (!directive.active) continue;
    if (directive.target !== parameterPath) continue;

    const checkId = generateId('hox_chk');
    let passed = true;
    let violation: HOXCheckResult['violation'];

    switch (directive.constraint.type) {
      case 'MIN':
        if (typeof value === 'number' && value < directive.constraint.min) {
          passed = false;
          violation = {
            expected: `>= ${directive.constraint.min}`,
            actual: `${value}`,
            message: `${parameterPath} below minimum`,
          };
        }
        break;

      case 'MAX':
        if (typeof value === 'number' && value > directive.constraint.max) {
          passed = false;
          violation = {
            expected: `<= ${directive.constraint.max}`,
            actual: `${value}`,
            message: `${parameterPath} exceeds maximum`,
          };
        }
        break;

      case 'RANGE':
        if (typeof value === 'number' && (value < directive.constraint.min || value > directive.constraint.max)) {
          passed = false;
          violation = {
            expected: `[${directive.constraint.min}, ${directive.constraint.max}]`,
            actual: `${value}`,
            message: `${parameterPath} out of range`,
          };
        }
        break;

      case 'ENUM':
        if (typeof value === 'string' && !directive.constraint.values.includes(value)) {
          passed = false;
          violation = {
            expected: directive.constraint.values.join(', '),
            actual: value,
            message: `${parameterPath} not in allowed values`,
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

    if (!passed && violation) {
      await recordViolation(directive, violation, subsystem);
    }
  }

  return results;
}

export async function checkEMState(
  state: EMState,
  subsystem: SubsystemClass
): Promise<{ passed: boolean; violations: HOXCheckResult[] }> {
  const allResults: HOXCheckResult[] = [];

  const alphaResults = await checkParameter('em.alpha', state.alpha, subsystem);
  allResults.push(...alphaResults);

  const xResults = await checkParameter('lorenz.x', state.x, subsystem);
  allResults.push(...xResults);

  const yResults = await checkParameter('lorenz.y', state.y, subsystem);
  allResults.push(...yResults);

  const zResults = await checkParameter('lorenz.z', state.z, subsystem);
  allResults.push(...zResults);

  const stabilityResults = await checkParameter('em.stabilityScore', state.stabilityScore, subsystem);
  allResults.push(...stabilityResults);

  const modeResults = await checkParameter('cognitiveMode', state.cognitiveMode, subsystem);
  allResults.push(...modeResults);

  const failed = allResults.filter(r => !r.passed);

  return {
    passed: failed.length === 0,
    violations: failed,
  };
}

export function getDirective(directiveId: string): HOXDirective | undefined {
  return directives.get(directiveId);
}

export function getAllDirectives(): HOXDirective[] {
  return Array.from(directives.values());
}

export function getViolations(): HOXViolation[] {
  return [...violations];
}

export function getHOXStatus(): {
  initialized: boolean;
  directiveCount: number;
  violationCount: number;
  hoxHash: Hash256 | null;
} {
  return {
    initialized,
    directiveCount: directives.size,
    violationCount: violations.length,
    hoxHash,
  };
}

export function resetHOX(): void {
  initialized = false;
  directives.clear();
  violations = [];
  rateLimitTrackers.clear();
  hoxHash = null;
}
