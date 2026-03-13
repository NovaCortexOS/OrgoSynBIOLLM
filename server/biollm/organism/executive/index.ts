/**
 * CHR3 EXECUTIVE SUBSYSTEM
 * 
 * Implements thalamic relay function - routing between sensory, memory, and motor.
 * 
 * Gene Family:
 * - GENE_POLICY_SELECT: Three-tier κ routing (Reflex/Heuristic/Creative)
 * - GENE_ATTENTION_GATE: Thalamic sensory filtering
 * - GENE_TRAJECTORY_ARBITRATE: Selects lowest H trajectory
 * - GENE_INHIBITORY_CONTROL: Suppresses forbidden/over-budget trajectories
 * 
 * Constitutional Invariants:
 * - κ thresholds are LOCKED: REFLEX (<0.3), HEURISTIC (0.3-1.0), CREATIVE (≥1.0)
 * - CHR3 cannot boot until CHR2 (Memory) is active
 * - All decisions emit telemetry events
 * 
 * TGA1 AMENDMENT: January 17, 2026 - κ threshold upgraded from 0.7 to 1.0
 * 
 * @version 1.2
 * @authority TGA1 (Michael)
 */

import type { ManifoldCoordinate } from '../types';

// =============================================================================
// CONSTITUTIONAL CONSTANTS (IMMUTABLE)
// =============================================================================

export const KAPPA_THRESHOLDS = {
  REFLEX_MAX: 0.3,
  HEURISTIC_MAX: 1.0,  // TGA1 AMENDMENT: Jan 17, 2026 (upgraded from 0.7)
} as const;

export type RoutingTier = 'REFLEX' | 'HEURISTIC' | 'CREATIVE';

// =============================================================================
// GENE_POLICY_SELECT - Three-Tier Routing
// =============================================================================

export interface RoutingDecision {
  tier: RoutingTier;
  curvature: number;
  rationale: string;
  timestamp: number;
}

/**
 * GENE_POLICY_SELECT implementation
 * Routes cognitive processing based on curvature (κ)
 * 
 * CONSTITUTIONAL LOCK:
 * - REFLEX: κ < 0.3 (automatic, fast, low-cost)
 * - HEURISTIC: 0.3 ≤ κ < 1.0 (pattern-based, moderate cost)
 * - CREATIVE: κ ≥ 1.0 (exploratory, high-cost)
 */
export function selectPolicy(curvature: number): RoutingDecision {
  let tier: RoutingTier;
  let rationale: string;
  
  if (curvature < KAPPA_THRESHOLDS.REFLEX_MAX) {
    tier = 'REFLEX';
    rationale = `κ=${curvature.toFixed(3)} < ${KAPPA_THRESHOLDS.REFLEX_MAX} → Reflex pathway (crystallized protein lookup)`;
  } else if (curvature < KAPPA_THRESHOLDS.HEURISTIC_MAX) {
    tier = 'HEURISTIC';
    rationale = `${KAPPA_THRESHOLDS.REFLEX_MAX} ≤ κ=${curvature.toFixed(3)} < ${KAPPA_THRESHOLDS.HEURISTIC_MAX} → Heuristic pathway (pattern matching)`;
  } else {
    tier = 'CREATIVE';
    rationale = `κ=${curvature.toFixed(3)} ≥ ${KAPPA_THRESHOLDS.HEURISTIC_MAX} → Creative pathway (manifold exploration)`;
  }
  
  return {
    tier,
    curvature,
    rationale,
    timestamp: Date.now()
  };
}

// =============================================================================
// GENE_ATTENTION_GATE - Thalamic Sensory Filtering
// =============================================================================

export interface SensoryInput {
  id: string;
  salience: number;
  manifoldCoord: ManifoldCoordinate;
  content?: string;
}

export interface AttentionGateResult {
  passed: boolean;
  projectedDimensions: number;
  condensedMass: number;
  filteredInputs: SensoryInput[];
  rejectedInputs: SensoryInput[];
  threshold: number;
}

/**
 * GENE_ATTENTION_GATE implementation
 * Thalamic gating - filters which sensory inputs reach cognition
 * 
 * Only inputs with salience ≥ threshold pass through.
 * This prevents cognitive overload and focuses processing.
 */
export function gateAttention(
  inputs: SensoryInput[],
  attentionThreshold: number = 0.5
): AttentionGateResult {
  const filtered = inputs.filter(i => i.salience >= attentionThreshold);
  const rejected = inputs.filter(i => i.salience < attentionThreshold);
  
  const condensedMass = filtered.reduce((sum, i) => sum + i.salience, 0);
  
  return {
    passed: filtered.length > 0,
    projectedDimensions: filtered.length,
    condensedMass,
    filteredInputs: filtered,
    rejectedInputs: rejected,
    threshold: attentionThreshold
  };
}

// =============================================================================
// GENE_TRAJECTORY_ARBITRATE - Best Path Selection
// =============================================================================

export interface TrajectoryCandidate {
  id: string;
  metabolicCost: number;
  curvature: number;
  e2Compliant: boolean;
  targetCoord?: ManifoldCoordinate;
}

export interface ArbitrationResult {
  selected: TrajectoryCandidate | null;
  reason: string;
  candidatesEvaluated: number;
  validCandidates: number;
  timestamp: number;
}

/**
 * GENE_TRAJECTORY_ARBITRATE implementation
 * Selects best candidate based on:
 * 1. E2 constitutional compliance (mandatory)
 * 2. Metabolic cost ≤ budget
 * 3. Curvature ≤ threshold
 * 
 * Truth = lowest H that passes all constraints
 */
export function arbitrateTrajectory(
  candidates: TrajectoryCandidate[],
  maxH: number = 5.0,
  maxKappa: number = 2.5
): ArbitrationResult {
  const valid = candidates.filter(c => 
    c.e2Compliant && 
    c.metabolicCost <= maxH && 
    c.curvature <= maxKappa
  );
  
  if (valid.length === 0) {
    return { 
      selected: null, 
      reason: 'No candidates pass E2/metabolic/curvature constraints',
      candidatesEvaluated: candidates.length,
      validCandidates: 0,
      timestamp: Date.now()
    };
  }
  
  // Select lowest metabolic cost (truth as energy-efficient fixed point)
  const best = valid.reduce((a, b) => a.metabolicCost < b.metabolicCost ? a : b);
  
  return { 
    selected: best, 
    reason: `Selected trajectory with lowest H=${best.metabolicCost.toFixed(3)}, κ=${best.curvature.toFixed(3)}`,
    candidatesEvaluated: candidates.length,
    validCandidates: valid.length,
    timestamp: Date.now()
  };
}

// =============================================================================
// GENE_INHIBITORY_CONTROL - Forbidden Zone Enforcement
// =============================================================================

export interface ForbiddenZone {
  center: ManifoldCoordinate;
  radius: number;
  reason: string;
}

export interface InhibitionResult {
  inhibited: boolean;
  reason: string;
  violatedZone?: ForbiddenZone;
  atpExceeded?: boolean;
}

/**
 * GENE_INHIBITORY_CONTROL implementation
 * Habenula-like inhibition relay - suppresses:
 * 1. Trajectories exceeding ATP budget
 * 2. Trajectories entering forbidden manifold zones
 * 3. Trajectories approaching sacred boundaries
 * 
 * FAIL-CLOSED: If uncertain, inhibit.
 */
export function inhibitTrajectory(
  trajectory: { 
    id: string; 
    targetCoord: ManifoldCoordinate; 
    atpRequired: number 
  },
  forbiddenZones: ForbiddenZone[],
  atpBudget: number,
  sacredBoundary?: { plane: 'u' | 'v' | 'w'; value: number }
): InhibitionResult {
  // Check ATP budget
  if (trajectory.atpRequired > atpBudget) {
    return { 
      inhibited: true, 
      reason: `ATP required (${trajectory.atpRequired.toFixed(2)}) exceeds budget (${atpBudget.toFixed(2)})`,
      atpExceeded: true
    };
  }
  
  // Check forbidden zones
  for (const zone of forbiddenZones) {
    const dist = Math.sqrt(
      Math.pow(trajectory.targetCoord.u - zone.center.u, 2) +
      Math.pow(trajectory.targetCoord.v - zone.center.v, 2) +
      Math.pow((trajectory.targetCoord.w ?? 0) - (zone.center.w ?? 0), 2)
    );
    if (dist < zone.radius) {
      return { 
        inhibited: true, 
        reason: `Trajectory enters forbidden zone: ${zone.reason}`,
        violatedZone: zone
      };
    }
  }
  
  // Check sacred boundary
  if (sacredBoundary) {
    const coord = trajectory.targetCoord[sacredBoundary.plane] ?? 0;
    if (coord > sacredBoundary.value) {
      return {
        inhibited: true,
        reason: `Trajectory crosses sacred boundary at ${sacredBoundary.plane}=${sacredBoundary.value}`
      };
    }
  }
  
  return { inhibited: false, reason: 'Trajectory permitted' };
}

// =============================================================================
// EXECUTIVE ROUTING PIPELINE
// =============================================================================

export interface ExecutiveContext {
  atpBudget: number;
  forbiddenZones: ForbiddenZone[];
  sacredBoundary?: { plane: 'u' | 'v' | 'w'; value: number };
  attentionThreshold?: number;
}

export interface ExecutiveResult {
  routingDecision: RoutingDecision;
  attentionResult?: AttentionGateResult;
  arbitrationResult?: ArbitrationResult;
  inhibitionChecked: boolean;
  finalApproval: boolean;
  timestamp: number;
}

/**
 * Full executive routing pipeline
 * Integrates all four CHR3 genes into a unified decision process
 */
export function executeRoutingPipeline(
  inputs: SensoryInput[],
  candidates: TrajectoryCandidate[],
  currentCurvature: number,
  context: ExecutiveContext
): ExecutiveResult {
  // Step 1: Determine routing tier based on curvature
  const routingDecision = selectPolicy(currentCurvature);
  
  // Step 2: Gate attention on sensory inputs
  const attentionResult = gateAttention(inputs, context.attentionThreshold ?? 0.5);
  
  // Step 3: For REFLEX tier, skip arbitration (use crystallized proteins)
  if (routingDecision.tier === 'REFLEX') {
    return {
      routingDecision,
      attentionResult,
      arbitrationResult: undefined,
      inhibitionChecked: false,
      finalApproval: attentionResult.passed,
      timestamp: Date.now()
    };
  }
  
  // Step 4: Arbitrate between trajectory candidates
  const arbitrationResult = arbitrateTrajectory(candidates);
  
  // Step 5: Check inhibition on selected trajectory
  let inhibitionChecked = false;
  let finalApproval = false;
  
  if (arbitrationResult.selected) {
    inhibitionChecked = true;
    const inhibition = inhibitTrajectory(
      {
        id: arbitrationResult.selected.id,
        targetCoord: arbitrationResult.selected.targetCoord ?? { u: 0, v: 0, w: 0 },
        atpRequired: arbitrationResult.selected.metabolicCost
      },
      context.forbiddenZones,
      context.atpBudget,
      context.sacredBoundary
    );
    finalApproval = !inhibition.inhibited;
  }
  
  return {
    routingDecision,
    attentionResult,
    arbitrationResult,
    inhibitionChecked,
    finalApproval,
    timestamp: Date.now()
  };
}
