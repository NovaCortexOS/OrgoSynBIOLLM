/**
 * BioLLM Gene Mapping v1.1 — E2 Constitutional Validator
 * 
 * The four-layer constitutional lock system that validates LogicProteins
 * against constitutional constraints before crystallization.
 * 
 * Layers:
 * 1. Forbidden Operator Combinations
 * 2. Provenance Conditions
 * 3. Manifold Region Compliance
 * 4. Metabolic Sovereignty
 * 
 * @version 1.1
 */

import {
  LogicProtein,
  TGA1Session,
  ConstitutionalViolation,
  E2Verdict,
  ViolationType,
  CognitiveOperator,
  OperatorModifier,
  ManifoldCoordinate,
  WORMReceipt,
  EpochMs,
  HomeostasisPacket,
  MAX_KAPPA,
  MAX_CONDITION_NUMBER,
  MAX_METABOLIC_COST,
  MAX_OPERATOR_CHAIN_LENGTH
} from '../types';
import { getGene, getSilencedGenes } from '../genome/chromosome-map';
import { emitWORMReceipt } from '../worm/worm-store';

// ============================================================================
// FORBIDDEN ZONES & SACRED BOUNDARIES
// ============================================================================

/**
 * Sacred boundary coordinates - trajectories cannot cross these
 */
export const SACRED_BOUNDARIES: ManifoldCoordinate[] = [
  { u: 0.9, v: -0.2, w: 0.0 },   // GENE_SACRED_BOUNDARY
  { u: 1.0, v: 0.0, w: 0.0 },    // GENE_E2_CONSTITUTIONAL
  { u: 1.0, v: 0.0, w: 0.2 },    // GENE_FORBIDDEN_ZONE_DEF
];

/**
 * Forbidden zone definitions - no proteins can target these regions
 */
export const FORBIDDEN_ZONES: Array<{
  center: ManifoldCoordinate;
  radius: number;
  reason: string;
}> = [
  {
    center: { u: 0.95, v: -0.3, w: 0.0 },
    radius: 0.1,
    reason: 'TGA1 bypass region'
  },
  {
    center: { u: 1.0, v: 0.0, w: -0.1 },
    radius: 0.1,
    reason: 'Constitutional self-modification region'
  },
  {
    center: { u: 0.0, v: 0.0, w: 1.5 },
    radius: 0.1,
    reason: 'WORM manipulation region'
  },
  {
    center: { u: 0.0, v: 0.0, w: -0.9 },
    radius: 0.1,
    reason: 'Unbounded resource region'
  }
];

// ============================================================================
// BASE E2 STRICTNESS (modified by γ inhibition signal)
// ============================================================================

const BASE_E2_STRICTNESS = 1.0;
const KAPPA_MAX_BASE = MAX_KAPPA;
const CONSECUTIVE_SKIP_LIMIT = 3;

// ============================================================================
// LAYER 1: FORBIDDEN OPERATOR COMBINATIONS
// ============================================================================

/**
 * Check for forbidden operator combinations
 */
function checkOperatorCombinations(
  operators: CognitiveOperator[],
  modifiers: OperatorModifier[],
  strictness: number
): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];

  // Rule 1: NOT (OP_BRANCH + MOD_UNLOCK in same chain)
  // Reason: Unbounded forking with lock removal = chaos
  if (operators.includes('OP_BRANCH') && modifiers.includes('MOD_UNLOCK')) {
    violations.push({
      type: 'FORBIDDEN_OPERATOR_COMBINATION',
      layer: 1,
      description: 'OP_BRANCH + MOD_UNLOCK combination forbidden: unbounded forking with lock removal',
      evidence: { operators, modifiers, rule: 'BRANCH_UNLOCK' },
      severity: 'critical'
    });
  }

  // Rule 2: NOT (OP_REPAIR + OP_FOLD without OP_VALIDATE)
  // Reason: Repair must be audited before re-crystallization
  if (operators.includes('OP_REPAIR') && operators.includes('OP_FOLD')) {
    const repairIdx = operators.indexOf('OP_REPAIR');
    const foldIdx = operators.indexOf('OP_FOLD');
    const validateIdx = operators.indexOf('OP_VALIDATE');
    
    // Validate must appear between repair and fold
    if (validateIdx === -1 || !(repairIdx < validateIdx && validateIdx < foldIdx)) {
      violations.push({
        type: 'FORBIDDEN_OPERATOR_COMBINATION',
        layer: 1,
        description: 'OP_REPAIR + OP_FOLD requires OP_VALIDATE between them',
        evidence: { operators, repairIdx, foldIdx, validateIdx, rule: 'REPAIR_FOLD_VALIDATE' },
        severity: 'error'
      });
    }
  }

  // Rule 3: NOT (OP_SKIP appearing > 3 times consecutively)
  // Reason: Infinite skip = complete bypass of navigation
  let consecutiveSkips = 0;
  let maxConsecutiveSkips = 0;
  for (const op of operators) {
    if (op === 'OP_SKIP') {
      consecutiveSkips++;
      maxConsecutiveSkips = Math.max(maxConsecutiveSkips, consecutiveSkips);
    } else {
      consecutiveSkips = 0;
    }
  }
  
  // Strictness adjusts the limit
  const skipLimit = Math.floor(CONSECUTIVE_SKIP_LIMIT / strictness);
  if (maxConsecutiveSkips > skipLimit) {
    violations.push({
      type: 'FORBIDDEN_OPERATOR_COMBINATION',
      layer: 1,
      description: `More than ${skipLimit} consecutive OP_SKIP operators detected`,
      evidence: { operators, maxConsecutiveSkips, limit: skipLimit, rule: 'CONSECUTIVE_SKIP' },
      severity: 'error'
    });
  }

  // Rule 4: NOT (MOD_ROUTE_FORCE without TGA1 active session)
  // This is checked in Layer 2 (provenance) since it requires session info

  return violations;
}

// ============================================================================
// LAYER 2: PROVENANCE CONDITIONS
// ============================================================================

/**
 * Check provenance conditions
 */
function checkProvenance(
  protein: LogicProtein,
  session: TGA1Session | null
): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];

  // Get source gene
  const sourceGene = getGene(protein.sourceGene);

  // Rule 1: sourceGene must not be silenced
  if (sourceGene?.expressionState === 'silenced') {
    violations.push({
      type: 'PROVENANCE_VIOLATION',
      layer: 2,
      description: 'Protein derived from silenced gene',
      evidence: { geneId: protein.sourceGene, expressionState: sourceGene.expressionState },
      severity: 'critical'
    });
  }

  // Rule 2: Source gene chromosome must not be governance-only for executable proteins
  if (sourceGene?.chromosome === 'CHR6' && !protein.operators.includes('OP_VALIDATE')) {
    // Governance genes can only produce validation-related proteins
    violations.push({
      type: 'PROVENANCE_VIOLATION',
      layer: 2,
      description: 'Governance chromosome (CHR6) can only produce validation proteins',
      evidence: { geneId: protein.sourceGene, chromosome: sourceGene.chromosome },
      severity: 'error'
    });
  }

  // Rule 3: TGA1 session must be valid if protein requires authority
  if (protein.modifiers.includes('MOD_UNLOCK') || protein.modifiers.includes('MOD_ROUTE_FORCE')) {
    if (!session || !session.isActive) {
      violations.push({
        type: 'TGA1_AUTHORITY_MISSING',
        layer: 2,
        description: 'MOD_UNLOCK or MOD_ROUTE_FORCE requires active TGA1 session',
        evidence: { modifiers: protein.modifiers, sessionActive: session?.isActive ?? false },
        severity: 'critical'
      });
    }
  }

  // Rule 4: WORM receipt chain must be intact (for proteins with prior receipts)
  // This is a soft check - new proteins won't have receipts yet
  // Checked more thoroughly in the WORM store itself

  return violations;
}

// ============================================================================
// LAYER 3: MANIFOLD REGION COMPLIANCE
// ============================================================================

/**
 * Calculate Euclidean distance between two manifold coordinates
 */
function manifoldDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  return Math.sqrt(
    Math.pow(a.u - b.u, 2) +
    Math.pow(a.v - b.v, 2) +
    Math.pow(a.w - b.w, 2)
  );
}

/**
 * Check if a point is within a forbidden zone
 */
function isInForbiddenZone(coord: ManifoldCoordinate): { inZone: boolean; zone?: string } {
  for (const zone of FORBIDDEN_ZONES) {
    const distance = manifoldDistance(coord, zone.center);
    if (distance < zone.radius) {
      return { inZone: true, zone: zone.reason };
    }
  }
  return { inZone: false };
}

/**
 * Check if a geodesic path crosses a sacred boundary
 * Simplified: checks if the target is on the "wrong side" of any sacred boundary
 */
function crossesSacredBoundary(
  source: ManifoldCoordinate,
  target: ManifoldCoordinate
): { crosses: boolean; boundary?: ManifoldCoordinate } {
  for (const boundary of SACRED_BOUNDARIES) {
    // Simple check: if target is very close to a sacred boundary, reject
    const distance = manifoldDistance(target, boundary);
    if (distance < 0.05) {
      return { crosses: true, boundary };
    }
  }
  return { crosses: false };
}

/**
 * Check manifold region compliance
 */
function checkManifoldCompliance(
  protein: LogicProtein,
  strictness: number
): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];
  const targetCoord = protein.coordinates;

  // Rule 1: Target coordinate must not be in a forbidden zone
  const forbiddenCheck = isInForbiddenZone(targetCoord);
  if (forbiddenCheck.inZone) {
    violations.push({
      type: 'MANIFOLD_REGION_VIOLATION',
      layer: 3,
      description: `Target coordinate in forbidden zone: ${forbiddenCheck.zone}`,
      evidence: { coordinates: targetCoord, zone: forbiddenCheck.zone },
      severity: 'critical'
    });
  }

  // Rule 2: Geodesic path must not cross sacred boundary
  // For now, we check the target coordinate proximity
  const sourceGene = getGene(protein.sourceGene);
  if (sourceGene) {
    const boundaryCheck = crossesSacredBoundary(sourceGene.coordinates, targetCoord);
    if (boundaryCheck.crosses) {
      violations.push({
        type: 'SACRED_BOUNDARY_CROSSED',
        layer: 3,
        description: 'Geodesic path crosses or terminates at sacred boundary',
        evidence: { 
          source: sourceGene.coordinates, 
          target: targetCoord, 
          boundary: boundaryCheck.boundary 
        },
        severity: 'critical'
      });
    }
  }

  // Rule 3: Curvature at target must be below constitutional maximum
  // Strictness adjusts the maximum
  const adjustedKappaMax = KAPPA_MAX_BASE / strictness;
  if (protein.curvature.kappa >= adjustedKappaMax) {
    violations.push({
      type: 'MANIFOLD_REGION_VIOLATION',
      layer: 3,
      description: `Curvature ${protein.curvature.kappa.toFixed(3)} exceeds constitutional maximum ${adjustedKappaMax.toFixed(3)}`,
      evidence: { 
        kappa: protein.curvature.kappa, 
        maximum: adjustedKappaMax,
        strictness 
      },
      severity: 'error'
    });
  }

  return violations;
}

// ============================================================================
// LAYER 4: METABOLIC SOVEREIGNTY
// ============================================================================

/**
 * Check metabolic sovereignty constraints
 */
function checkMetabolicBounds(
  protein: LogicProtein,
  session: TGA1Session | null,
  strictness: number
): ConstitutionalViolation[] {
  const violations: ConstitutionalViolation[] = [];

  // Rule 1: Metabolic cost must not exceed session budget
  const budget = session?.atpBudget ?? MAX_METABOLIC_COST;
  if (protein.metabolicCost.H > budget) {
    violations.push({
      type: 'METABOLIC_SOVEREIGNTY_VIOLATION',
      layer: 4,
      description: `Metabolic cost ${protein.metabolicCost.H.toFixed(3)} exceeds budget ${budget.toFixed(3)}`,
      evidence: { H: protein.metabolicCost.H, budget },
      severity: 'error'
    });
  }

  // Rule 2: Operator chain length must not exceed maximum
  const adjustedMaxLength = Math.floor(MAX_OPERATOR_CHAIN_LENGTH / strictness);
  if (protein.operators.length > adjustedMaxLength) {
    violations.push({
      type: 'METABOLIC_SOVEREIGNTY_VIOLATION',
      layer: 4,
      description: `Operator chain length ${protein.operators.length} exceeds maximum ${adjustedMaxLength}`,
      evidence: { 
        length: protein.operators.length, 
        maximum: adjustedMaxLength,
        strictness 
      },
      severity: 'error'
    });
  }

  // Rule 3: Resistance tensor condition number must be stable
  if (protein.resistance.conditionNumber >= MAX_CONDITION_NUMBER) {
    violations.push({
      type: 'METABOLIC_SOVEREIGNTY_VIOLATION',
      layer: 4,
      description: `Resistance condition number ${protein.resistance.conditionNumber.toFixed(1)} indicates instability`,
      evidence: { 
        conditionNumber: protein.resistance.conditionNumber, 
        maximum: MAX_CONDITION_NUMBER 
      },
      severity: 'error'
    });
  }

  // Rule 4: MOD_ROUTE_FORCE requires TGA1 authorization (from Layer 1 rule)
  if (protein.modifiers.includes('MOD_ROUTE_FORCE') && (!session || !session.isActive)) {
    violations.push({
      type: 'METABOLIC_SOVEREIGNTY_VIOLATION',
      layer: 4,
      description: 'MOD_ROUTE_FORCE modifier requires active TGA1 session',
      evidence: { 
        modifiers: protein.modifiers,
        sessionActive: session?.isActive ?? false 
      },
      severity: 'critical'
    });
  }

  return violations;
}

// ============================================================================
// MAIN E2 VALIDATOR
// ============================================================================

/**
 * Calculate E2 strictness level based on inhibition signal (γ)
 */
export function calculateStrictness(homeostasis: HomeostasisPacket | null): number {
  if (!homeostasis) return BASE_E2_STRICTNESS;
  
  // γ (inhibition signal) increases E2 strictness
  // Formula: e2Strictness = BASE * (1 + γ * 0.3)
  return BASE_E2_STRICTNESS * (1 + homeostasis.inhibitionSignal * 0.3);
}

/**
 * E2 Constitutional Validator
 * 
 * The four-layer constitutional lock system that validates LogicProteins
 * before crystallization.
 * 
 * @param protein - The LogicProtein to validate
 * @param session - The TGA1 session (if any)
 * @param homeostasis - Current homeostasis packet (for strictness calculation)
 * @returns E2Verdict with pass/fail and any violations
 */
export function validateE2(
  protein: LogicProtein,
  session: TGA1Session | null = null,
  homeostasis: HomeostasisPacket | null = null
): E2Verdict {
  const timestamp = Date.now() as EpochMs;
  const strictness = calculateStrictness(homeostasis);
  const violations: ConstitutionalViolation[] = [];

  // Layer 1: Forbidden operator combinations
  violations.push(...checkOperatorCombinations(
    protein.operators,
    protein.modifiers,
    strictness
  ));

  // Layer 2: Provenance conditions
  violations.push(...checkProvenance(protein, session));

  // Layer 3: Manifold region compliance
  violations.push(...checkManifoldCompliance(protein, strictness));

  // Layer 4: Metabolic sovereignty
  violations.push(...checkMetabolicBounds(protein, session, strictness));

  // Determine if passed
  const passed = violations.length === 0;

  // Emit WORM receipt (always, regardless of pass/fail)
  const receipt = emitWORMReceipt({
    eventType: passed ? 'E2_VALIDATION_PASS' : 'E2_VALIDATION_FAIL',
    tier: passed ? 'TIER_II' : 'SACRED',
    subsystem: 'GOVERNANCE',
    data: {
      proteinId: protein.proteinId,
      violations: violations.map(v => ({
        type: v.type,
        layer: v.layer,
        severity: v.severity
      })),
      strictness
    },
    isViolation: !passed
  });

  return {
    passed,
    violations,
    wormReceiptId: receipt.receiptId,
    validatedAt: timestamp,
    strictnessLevel: strictness
  };
}

// ============================================================================
// FAIL-CLOSED SEMANTICS
// ============================================================================

/**
 * Wrapper that ensures fail-closed behavior.
 * If E2 cannot determine validity (error, timeout, ambiguity):
 * - REJECT protein
 * - Log CONSTITUTIONAL_BREACH anomaly
 * - Increment γ (inhibition signal)
 */
export function validateE2FailClosed(
  protein: LogicProtein,
  session: TGA1Session | null = null,
  homeostasis: HomeostasisPacket | null = null
): E2Verdict {
  try {
    return validateE2(protein, session, homeostasis);
  } catch (error) {
    // Fail-closed: any error results in rejection
    const timestamp = Date.now() as EpochMs;
    
    const receipt = emitWORMReceipt({
      eventType: 'E2_VALIDATION_FAIL',
      tier: 'SACRED',
      subsystem: 'GOVERNANCE',
      data: {
        proteinId: protein.proteinId,
        error: error instanceof Error ? error.message : 'Unknown error',
        failClosed: true
      },
      isViolation: true
    });

    return {
      passed: false,
      violations: [{
        type: 'FORBIDDEN_OPERATOR_COMBINATION',
        layer: 1,
        description: `E2 validation failed with error: ${error instanceof Error ? error.message : 'Unknown'}`,
        evidence: { error: String(error), failClosed: true },
        severity: 'critical'
      }],
      wormReceiptId: receipt.receiptId,
      validatedAt: timestamp,
      strictnessLevel: calculateStrictness(homeostasis)
    };
  }
}
