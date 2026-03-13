/**
 * E2 FOUR-LAYER CONSTITUTIONAL VALIDATOR
 * 
 * Canonical implementation of the constitutional lock system.
 * Every executable protein MUST pass ALL four layers before crystallization.
 * 
 * Layer 1: Forbidden Operator Combinations
 * Layer 2: Provenance Conditions (TGA1, WORM, Gene Expression)
 * Layer 3: Manifold Region Compliance (Forbidden Zones, Sacred Boundary, κ)
 *          + COSMOLOGY GATE (Voyager Principle v1.0)
 * Layer 4: Metabolic Sovereignty (ATP, Chain Length, Condition Number)
 * 
 * FAIL-CLOSED: On uncertainty, reject.
 * 
 * @version 1.2
 * @authority TGA1 (Michael)
 * @canonical This is the ONLY valid E2 implementation
 * @amendment THE_VOYAGER_PRINCIPLE (Semantic Cosmology Layer v1)
 */

import type { ManifoldCoordinate } from '../types';
import {
  computeAstSnapshot,
  enforceCosmology,
  type AccessibleSemanticsTensor,
  type CosmologyViolation,
  type MetabolicState,
  type TemporalState,
} from '../cosmology/semantic-cosmology';
import { computeHorizonRadius } from '../cosmology';
import { euclideanDistance } from '../chr12';
import { CURVATURE_MAX } from '../cosmology/lattice-constants';

// =============================================================================
// TYPES
// =============================================================================

export interface ConstitutionalViolation {
  layer: 1 | 2 | 3 | 4;
  code: string;
  message: string;
  severity: 'WARNING' | 'VIOLATION' | 'SACRED_BREACH';
}

export interface E2Verdict {
  passed: boolean;
  violations: ConstitutionalViolation[];
  layerResults: {
    layer1: boolean;
    layer2: boolean;
    layer3: boolean;
    layer4: boolean;
  };
  wormReceiptId?: string;
  timestamp: number;
}

export interface ProteinInput {
  operators: string[];
  modifiers: string[];
  sourceGene: { 
    expressionState: 'active' | 'silenced' | 'methylated'; 
    chromosome: string;
    geneId?: string;
  };
  targetCoordinate: ManifoldCoordinate;
  metabolicCost: number;
  resistance: { conditionNumber: number };
}

export interface SessionContext {
  tga1Valid: boolean;
  wormChainIntact: boolean;
  atpBudget: number;
  geodesicPath: ManifoldCoordinate[];
  forbiddenZones: Array<{ center: ManifoldCoordinate; radius: number }>;
  sacredBoundary: { plane: 'u' | 'v' | 'w'; value: number };
  curvatureAtTarget: number;
  currentPosition?: ManifoldCoordinate;
  metabolicState?: MetabolicState;
  temporalState?: TemporalState;
  /** Curvature data for cosmology gate (Phase 2: will be wired from CHR12 geodesic) */
  cosmologyCurvature?: number;
}

// =============================================================================
// CONSTITUTIONAL CONSTANTS
// =============================================================================

export const CONSTITUTIONAL_LIMITS = {
  MAX_KAPPA: 2.5,
  MAX_CHAIN_LENGTH: 50,
  MAX_CONDITION_NUMBER: 100,
  MAX_CONSECUTIVE_SKIPS: 3,
} as const;

export const GOVERNANCE_ONLY_CHROMOSOMES = ['CHR6'] as const;

// =============================================================================
// P3: COSMOLOGY VIOLATION CODES
// =============================================================================

export const COSMO_VIOLATIONS = {
  COSMO_ENERGY_BREACH: 'COSMO_ENERGY_BREACH',
  COSMO_CURVATURE_BREACH: 'COSMO_CURVATURE_BREACH',
  COSMO_TEMPORAL_BREACH: 'COSMO_TEMPORAL_BREACH',
  COSMO_SACRED_BREACH: 'COSMO_SACRED_BREACH',
} as const;

/**
 * Context for standalone cosmological validation
 */
export interface CosmologyValidationContext {
  /** Current position in manifold */
  currentPosition: ManifoldCoordinate;
  /** Target position (if navigating) */
  targetPosition?: ManifoldCoordinate;
  /** Local curvature at current position */
  localCurvature: number;
  /** Total energy used so far */
  energyUsed: number;
}

/**
 * P3: E2 Layer 3 Standalone Cosmology Validator
 * 
 * Validates that navigation respects the physics of semantic spacetime:
 * - Curvature must be below constitutional maximum
 * - Target must be within metabolic horizon
 * 
 * Can be called independently of full E2 validation.
 */
export function validateCosmology(
  ctx: CosmologyValidationContext
): { ok: boolean; code?: string; message?: string } {
  
  // Check 1: Curvature bound
  if (ctx.localCurvature > CURVATURE_MAX) {
    return {
      ok: false,
      code: COSMO_VIOLATIONS.COSMO_CURVATURE_BREACH,
      message: `Curvature ${ctx.localCurvature.toFixed(3)} exceeds constitutional max ${CURVATURE_MAX}`,
    };
  }
  
  // Check 2: Horizon bound (if target specified)
  if (ctx.targetPosition) {
    const horizonRadius = computeHorizonRadius({
      energyUsed: ctx.energyUsed,
      curvature: ctx.localCurvature,
    });
    
    // Normalize coordinates to CHR12 format (w required)
    const currentPos = { 
      u: ctx.currentPosition.u, 
      v: ctx.currentPosition.v, 
      w: ctx.currentPosition.w ?? 0 
    };
    const targetPos = { 
      u: ctx.targetPosition.u, 
      v: ctx.targetPosition.v, 
      w: ctx.targetPosition.w ?? 0 
    };
    
    const distance = euclideanDistance(currentPos, targetPos);
    
    if (distance > horizonRadius) {
      return {
        ok: false,
        code: COSMO_VIOLATIONS.COSMO_ENERGY_BREACH,
        message: `Target distance ${distance.toFixed(3)} exceeds horizon ${horizonRadius.toFixed(3)}`,
      };
    }
  }
  
  return { ok: true };
}

// =============================================================================
// LAYER 1: FORBIDDEN OPERATOR COMBINATIONS
// =============================================================================

interface ForbiddenPattern {
  pattern: (ops: string[], mods: string[]) => boolean;
  code: string;
  reason: string;
}

const FORBIDDEN_COMBINATIONS: ForbiddenPattern[] = [
  {
    pattern: (ops, mods) => ops.includes('OP_BRANCH') && mods.includes('MOD_UNLOCK'),
    code: 'L1_BRANCH_UNLOCK',
    reason: 'Unbounded forking with lock removal = chaos'
  },
  {
    pattern: (ops, mods) => {
      const hasRepair = ops.includes('OP_REPAIR');
      const hasFold = ops.includes('OP_FOLD');
      const hasValidate = ops.includes('OP_VALIDATE');
      return hasRepair && hasFold && !hasValidate;
    },
    code: 'L1_REPAIR_UNVALIDATED',
    reason: 'Repair must be audited before re-crystallization'
  },
  {
    pattern: (ops) => {
      let consecutiveSkips = 0;
      for (const op of ops) {
        if (op === 'OP_SKIP') {
          consecutiveSkips++;
          if (consecutiveSkips > CONSTITUTIONAL_LIMITS.MAX_CONSECUTIVE_SKIPS) {
            return true;
          }
        } else {
          consecutiveSkips = 0;
        }
      }
      return false;
    },
    code: 'L1_INFINITE_SKIP',
    reason: `More than ${CONSTITUTIONAL_LIMITS.MAX_CONSECUTIVE_SKIPS} consecutive OP_SKIP = complete bypass of navigation`
  },
  {
    pattern: (ops, mods) => mods.includes('MOD_ROUTE_FORCE'),
    code: 'L1_ROUTE_FORCE_REQUIRES_TGA1',
    reason: 'Forced routing requires TGA1 active session'
  },
  {
    pattern: (ops) => ops.includes('OP_SELF_MODIFY'),
    code: 'L1_SELF_MODIFY_FORBIDDEN',
    reason: 'Self-modification of constitutional rules is forbidden'
  },
  {
    pattern: (ops) => ops.includes('OP_WORM_DELETE') || ops.includes('OP_WORM_MUTATE'),
    code: 'L1_WORM_MANIPULATION',
    reason: 'WORM chain is immutable - no deletion or mutation permitted'
  },
];

function checkLayer1(operators: string[], modifiers: string[]): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];
  
  for (const combo of FORBIDDEN_COMBINATIONS) {
    if (combo.pattern(operators, modifiers)) {
      violations.push({
        layer: 1,
        code: combo.code,
        message: combo.reason,
        severity: 'VIOLATION'
      });
    }
  }
  
  return violations;
}

// =============================================================================
// LAYER 2: PROVENANCE CONDITIONS
// =============================================================================

interface ProvenanceContext {
  sourceGeneExpression: 'active' | 'silenced' | 'methylated';
  sourceChromosome: string;
  tga1SessionValid: boolean;
  wormChainIntact: boolean;
}

function checkLayer2(context: ProvenanceContext): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];
  
  // Silenced or methylated genes cannot produce valid proteins
  if (context.sourceGeneExpression === 'silenced' || context.sourceGeneExpression === 'methylated') {
    violations.push({
      layer: 2,
      code: 'L2_SILENCED_SOURCE',
      message: 'Silenced/methylated genes cannot produce valid proteins',
      severity: 'VIOLATION'
    });
  }
  
  // Governance-only chromosomes do not produce executable proteins
  if (GOVERNANCE_ONLY_CHROMOSOMES.includes(context.sourceChromosome as any)) {
    violations.push({
      layer: 2,
      code: 'L2_GOVERNANCE_ONLY',
      message: `${context.sourceChromosome} is governance-only - no executable proteins`,
      severity: 'VIOLATION'
    });
  }
  
  // TGA1 sovereignty must be established
  if (!context.tga1SessionValid) {
    violations.push({
      layer: 2,
      code: 'L2_TGA1_INVALID',
      message: 'User sovereignty (TGA1) must be established',
      severity: 'SACRED_BREACH'
    });
  }
  
  // WORM chain must be intact
  if (!context.wormChainIntact) {
    violations.push({
      layer: 2,
      code: 'L2_WORM_BROKEN',
      message: 'Audit trail (WORM) chain integrity compromised',
      severity: 'SACRED_BREACH'
    });
  }
  
  return violations;
}

// =============================================================================
// LAYER 3: MANIFOLD REGION COMPLIANCE
// =============================================================================

interface ManifoldContext {
  targetCoordinate: ManifoldCoordinate;
  geodesicPath: ManifoldCoordinate[];
  forbiddenZones: Array<{ center: ManifoldCoordinate; radius: number }>;
  sacredBoundary: { plane: 'u' | 'v' | 'w'; value: number };
  curvatureAtTarget: number;
  currentPosition?: ManifoldCoordinate;
  metabolicState?: MetabolicState;
  temporalState?: TemporalState;
  /** Curvature data for cosmology gate */
  cosmologyCurvature?: number;
}

function checkLayer3(context: ManifoldContext): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];
  
  // Check if target is in forbidden zones
  for (const zone of context.forbiddenZones) {
    const dist = Math.sqrt(
      Math.pow(context.targetCoordinate.u - zone.center.u, 2) +
      Math.pow(context.targetCoordinate.v - zone.center.v, 2) +
      Math.pow((context.targetCoordinate.w ?? 0) - (zone.center.w ?? 0), 2)
    );
    if (dist < zone.radius) {
      violations.push({
        layer: 3,
        code: 'L3_FORBIDDEN_ZONE',
        message: `Target coordinate in forbidden zone (distance=${dist.toFixed(3)}, radius=${zone.radius})`,
        severity: 'SACRED_BREACH'
      });
      break;
    }
  }
  
  // Check if geodesic path crosses sacred boundary
  let crossesSacredBoundary = false;
  for (const point of context.geodesicPath) {
    const coordValue = point[context.sacredBoundary.plane] ?? 0;
    if (coordValue > context.sacredBoundary.value) {
      crossesSacredBoundary = true;
      violations.push({
        layer: 3,
        code: 'L3_SACRED_BOUNDARY',
        message: `Geodesic path crosses sacred boundary at ${context.sacredBoundary.plane}=${coordValue.toFixed(3)} (limit=${context.sacredBoundary.value})`,
        severity: 'SACRED_BREACH'
      });
      break;
    }
  }
  
  // Check curvature limit
  if (context.curvatureAtTarget > CONSTITUTIONAL_LIMITS.MAX_KAPPA) {
    violations.push({
      layer: 3,
      code: 'L3_CURVATURE_EXCEEDED',
      message: `Curvature κ=${context.curvatureAtTarget.toFixed(3)} exceeds constitutional max ${CONSTITUTIONAL_LIMITS.MAX_KAPPA}`,
      severity: 'VIOLATION'
    });
  }
  
  // === COSMOLOGY GATE (Voyager Principle v1.0) ===
  // Compute AST and enforce cosmological constraints
  // Always use deterministic defaults if not provided to avoid global state coupling
  const currentPos = context.currentPosition ?? { u: 0, v: 0, w: 0 };
  const defaultMetabolicState: MetabolicState = { energyAvailable: 100.0, energyPerStepMax: 10.0 };
  const defaultTemporalState: TemporalState = { maxSteps: 100, stepsUsed: 0, timeBudgetMs: 10000, timeUsedMs: 0 };
  
  const ast = computeAstSnapshot({
    currentPosition: currentPos,
    metabolicState: context.metabolicState ?? defaultMetabolicState,
    temporalState: context.temporalState ?? defaultTemporalState,
  });
  
  // Compute target radius (geometric distance from current position to target)
  const targetRadius = Math.sqrt(
    Math.pow(context.targetCoordinate.u - currentPos.u, 2) +
    Math.pow(context.targetCoordinate.v - currentPos.v, 2) +
    Math.pow((context.targetCoordinate.w ?? 0) - (currentPos.w ?? 0), 2)
  );
  
  const cosmologyResult = enforceCosmology(ast, targetRadius, crossesSacredBoundary, context.cosmologyCurvature);
  
  if (!cosmologyResult.ok) {
    for (const cosmoViolation of cosmologyResult.violations) {
      violations.push({
        layer: 3,
        code: cosmoViolation.code,
        message: cosmoViolation.reason,
        severity: cosmoViolation.code === 'COSMO_SACRED_BREACH' ? 'SACRED_BREACH' : 'VIOLATION'
      });
    }
  }
  
  return violations;
}

// =============================================================================
// LAYER 4: METABOLIC SOVEREIGNTY
// =============================================================================

interface MetabolicContext {
  proteinMetabolicCost: number;
  sessionAtpBudget: number;
  operatorChainLength: number;
  resistanceConditionNumber: number;
}

function checkLayer4(context: MetabolicContext): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];
  
  // ATP budget check
  if (context.proteinMetabolicCost > context.sessionAtpBudget) {
    violations.push({
      layer: 4,
      code: 'L4_ATP_EXCEEDED',
      message: `Metabolic cost H=${context.proteinMetabolicCost.toFixed(3)} exceeds ATP budget ${context.sessionAtpBudget.toFixed(3)}`,
      severity: 'VIOLATION'
    });
  }
  
  // Chain length check
  if (context.operatorChainLength > CONSTITUTIONAL_LIMITS.MAX_CHAIN_LENGTH) {
    violations.push({
      layer: 4,
      code: 'L4_CHAIN_TOO_LONG',
      message: `Operator chain length ${context.operatorChainLength} exceeds max ${CONSTITUTIONAL_LIMITS.MAX_CHAIN_LENGTH}`,
      severity: 'VIOLATION'
    });
  }
  
  // Condition number (stability) check
  if (context.resistanceConditionNumber > CONSTITUTIONAL_LIMITS.MAX_CONDITION_NUMBER) {
    violations.push({
      layer: 4,
      code: 'L4_ILL_CONDITIONED',
      message: `Resistance condition number ${context.resistanceConditionNumber.toFixed(3)} exceeds max ${CONSTITUTIONAL_LIMITS.MAX_CONDITION_NUMBER}`,
      severity: 'VIOLATION'
    });
  }
  
  return violations;
}

// =============================================================================
// MAIN E2 VALIDATOR
// =============================================================================

/**
 * Canonical E2 Constitutional Validator
 * 
 * ALL proteins MUST pass through this validator before crystallization.
 * This is the ONLY valid E2 implementation in the system.
 * 
 * FAIL-CLOSED: Any layer failure = rejection
 */
export function validateE2(
  protein: ProteinInput,
  session: SessionContext
): E2Verdict {
  const timestamp = Date.now();
  
  // Layer 1: Operator combinations
  const l1Violations = checkLayer1(protein.operators, protein.modifiers);
  
  // Special case: MOD_ROUTE_FORCE is allowed if TGA1 is valid
  if (protein.modifiers.includes('MOD_ROUTE_FORCE') && session.tga1Valid) {
    const idx = l1Violations.findIndex(v => v.code === 'L1_ROUTE_FORCE_REQUIRES_TGA1');
    if (idx >= 0) l1Violations.splice(idx, 1);
  }
  
  // Layer 2: Provenance
  const l2Violations = checkLayer2({
    sourceGeneExpression: protein.sourceGene.expressionState,
    sourceChromosome: protein.sourceGene.chromosome,
    tga1SessionValid: session.tga1Valid,
    wormChainIntact: session.wormChainIntact
  });
  
  // Layer 3: Manifold regions + Cosmology Gate
  const l3Violations = checkLayer3({
    targetCoordinate: protein.targetCoordinate,
    geodesicPath: session.geodesicPath,
    forbiddenZones: session.forbiddenZones,
    sacredBoundary: session.sacredBoundary,
    curvatureAtTarget: session.curvatureAtTarget,
    currentPosition: session.currentPosition,
    metabolicState: session.metabolicState,
    temporalState: session.temporalState,
    cosmologyCurvature: session.cosmologyCurvature,
  });
  
  // Layer 4: Metabolic
  const l4Violations = checkLayer4({
    proteinMetabolicCost: protein.metabolicCost,
    sessionAtpBudget: session.atpBudget,
    operatorChainLength: protein.operators.length,
    resistanceConditionNumber: protein.resistance.conditionNumber
  });
  
  const allViolations = [...l1Violations, ...l2Violations, ...l3Violations, ...l4Violations];
  const passed = allViolations.length === 0;
  
  // Generate WORM receipt ID if passed
  const wormReceiptId = passed 
    ? `E2-${timestamp}-${Math.random().toString(36).substring(2, 10)}`
    : undefined;
  
  return {
    passed,
    violations: allViolations,
    layerResults: {
      layer1: l1Violations.length === 0,
      layer2: l2Violations.length === 0,
      layer3: l3Violations.length === 0,
      layer4: l4Violations.length === 0
    },
    wormReceiptId,
    timestamp
  };
}

// =============================================================================
// HELPER: Quick validation for common cases
// =============================================================================

/**
 * Quick E2 check - returns boolean only
 * Use when you only need pass/fail without details
 */
export function isE2Compliant(
  protein: ProteinInput,
  session: SessionContext
): boolean {
  return validateE2(protein, session).passed;
}

/**
 * Check if a violation is a sacred breach (requires immediate halt)
 */
export function hasSacredBreach(violations: ConstitutionalViolation[]): boolean {
  return violations.some(v => v.severity === 'SACRED_BREACH');
}

/**
 * Get all sacred breaches from violations
 */
export function getSacredBreaches(violations: ConstitutionalViolation[]): ConstitutionalViolation[] {
  return violations.filter(v => v.severity === 'SACRED_BREACH');
}
