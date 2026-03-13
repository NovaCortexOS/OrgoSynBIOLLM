/**
 * SEMANTIC COSMOLOGY LAYER v1
 * 
 * Implements the Voyager Principle: physical invariants that bound
 * cognitive exploration through metabolic, temporal, and curvature constraints.
 * 
 * Core Concept: BioLLM's semantic space is theoretically infinite but
 * practically bounded by energy, time, and curvature - not by arbitrary rules.
 * Hallucination becomes architecturally impossible when escape velocity
 * exceeds metabolic capacity.
 * 
 * @version 1.0.0
 * @authority TGA1 (Michael)
 * @constitutional THE_VOYAGER_PRINCIPLE
 */

import type { ManifoldCoordinate, EpochMs } from '../types';

// =============================================================================
// SEMANTIC WELLS (Gravity Sources in the Manifold)
// =============================================================================

/**
 * A gravity well in semantic space - regions that attract cognitive trajectories.
 * 
 * Types:
 * - CONSTITUTION: Immutable governance rules (infinite depth in certain directions)
 * - TRUTH: WORM-backed crystallized knowledge (depth scales with usage/stability)
 * - SELF: Organism identity invariants (strong core wells)
 */
export interface SemanticWell {
  id: string;
  type: 'CONSTITUTION' | 'TRUTH' | 'SELF';
  depth: number;
  radius: number;
  center?: ManifoldCoordinate;
}

// =============================================================================
// BUDGETS (Energy and Time Constraints)
// =============================================================================

/**
 * Metabolic state from CHR7 (Chromosome 7 - Metabolic)
 * Determines how much "energy" is available for semantic exploration
 */
export interface MetabolicState {
  energyAvailable: number;
  energyPerStepMax: number;
}

/**
 * Temporal state from CHR11 (Chromosome 11 - Temporal)
 * Determines how much "time" is available for inference
 */
export interface TemporalState {
  maxSteps: number;
  stepsUsed: number;
  timeBudgetMs: number;
  timeUsedMs: number;
}

/**
 * Combined budgets for AST computation
 */
export interface AstBudgets {
  energyAvailable: number;
  timeAvailableMs: number;
  maxStepRadius: number;
  curvatureThreshold: number;
}

// =============================================================================
// HORIZONS (Physical Limits on Reachability)
// =============================================================================

/**
 * The factor that limits reachability at any moment
 * - ENERGY: H_required > H_available (metabolic horizon)
 * - TIME: t_required > t_available (temporal horizon)
 * - CURVATURE: curvature exceeds threshold (stability limit)
 * - SACRED: trajectory crosses constitutional boundary
 */
export type AstLimitingFactor =
  | 'ENERGY'
  | 'TIME'
  | 'CURVATURE'
  | 'SACRED'
  | null;

/**
 * The current horizon state - how far can we reach?
 */
export interface AstHorizon {
  reachableRadius: number;
  limitingFactor: AstLimitingFactor;
}

// =============================================================================
// ACCESSIBLE SEMANTICS TENSOR (AST)
// =============================================================================

/**
 * The Accessible Semantics Tensor - encodes reachability at current position
 * 
 * This is the core data structure that E2 Layer 3 consults to determine
 * whether a trajectory is physically possible given current constraints.
 */
export interface AccessibleSemanticsTensor {
  wells: SemanticWell[];
  budgets: AstBudgets;
  horizon: AstHorizon;
  computedAt: EpochMs;
  validFor: number;
}

// =============================================================================
// NAVIGATION CONTEXT
// =============================================================================

/**
 * Context required to compute an AST snapshot
 */
export interface NavigationContext {
  currentPosition: ManifoldCoordinate;
  metabolicState: MetabolicState;
  temporalState: TemporalState;
  requestMode?: 'REFLEX' | 'HEURISTIC' | 'CREATIVE';
}

// =============================================================================
// CHR7 / CHR11 STATE GETTERS (Stub implementations for v1)
// =============================================================================

const DEFAULT_METABOLIC_STATE: MetabolicState = {
  energyAvailable: 100.0,
  energyPerStepMax: 10.0,
};

const DEFAULT_TEMPORAL_STATE: TemporalState = {
  maxSteps: 50,
  stepsUsed: 0,
  timeBudgetMs: 10000,
  timeUsedMs: 0,
};

let currentMetabolicState: MetabolicState = { ...DEFAULT_METABOLIC_STATE };
let currentTemporalState: TemporalState = { ...DEFAULT_TEMPORAL_STATE };

/**
 * Get current metabolic state from CHR7
 * In v1, this returns default values or values set via setMetabolicState
 */
export function getMetabolicState(): MetabolicState {
  return { ...currentMetabolicState };
}

/**
 * Get current temporal state from CHR11
 * In v1, this returns default values or values set via setTemporalState
 */
export function getTemporalState(): TemporalState {
  return { ...currentTemporalState };
}

/**
 * Set metabolic state (for testing or external updates)
 */
export function setMetabolicState(state: Partial<MetabolicState>): void {
  currentMetabolicState = { ...currentMetabolicState, ...state };
}

/**
 * Set temporal state (for testing or external updates)
 */
export function setTemporalState(state: Partial<TemporalState>): void {
  currentTemporalState = { ...currentTemporalState, ...state };
}

/**
 * Reset states to defaults
 */
export function resetCosmologyState(): void {
  currentMetabolicState = { ...DEFAULT_METABOLIC_STATE };
  currentTemporalState = { ...DEFAULT_TEMPORAL_STATE };
}

// =============================================================================
// AST COMPUTATION
// =============================================================================

const DEFAULT_WELLS: SemanticWell[] = [
  {
    id: 'WELL_CONSTITUTION',
    type: 'CONSTITUTION',
    depth: Infinity,
    radius: 0.5,
    center: { u: 1.0, v: 0.0, w: 0.0 },
  },
  {
    id: 'WELL_TRUTH',
    type: 'TRUTH',
    depth: 10.0,
    radius: 1.0,
    center: { u: 0.0, v: 0.0, w: 1.0 },
  },
  {
    id: 'WELL_SELF',
    type: 'SELF',
    depth: 20.0,
    radius: 0.3,
    center: { u: 0.0, v: 0.0, w: 0.0 },
  },
];

const MAX_STEP_RADIUS = 2.0;
const ENERGY_PER_UNIT_DISTANCE = 0.5;
const TIME_PER_UNIT_DISTANCE_MS = 100;
const DEFAULT_CURVATURE_THRESHOLD = 2.5;

/**
 * Compute the Accessible Semantics Tensor at the current position
 * 
 * This function computes:
 * 1. Available semantic wells (gravity sources)
 * 2. Current budgets (energy + time)
 * 3. Reachable horizon (what can be reached given constraints)
 */
export function computeAstSnapshot(ctx?: Partial<NavigationContext>): AccessibleSemanticsTensor {
  const metabolic = ctx?.metabolicState ?? getMetabolicState();
  const temporal = ctx?.temporalState ?? getTemporalState();
  
  const energyAvailable = metabolic.energyAvailable;
  const timeAvailableMs = temporal.timeBudgetMs - temporal.timeUsedMs;
  
  const energyReachableRadius = energyAvailable / ENERGY_PER_UNIT_DISTANCE;
  const timeReachableRadius = timeAvailableMs / TIME_PER_UNIT_DISTANCE_MS;
  
  let reachableRadius: number;
  let limitingFactor: AstLimitingFactor;
  
  if (energyReachableRadius <= timeReachableRadius) {
    reachableRadius = Math.min(energyReachableRadius, MAX_STEP_RADIUS);
    limitingFactor = energyReachableRadius < MAX_STEP_RADIUS ? 'ENERGY' : null;
  } else {
    reachableRadius = Math.min(timeReachableRadius, MAX_STEP_RADIUS);
    limitingFactor = timeReachableRadius < MAX_STEP_RADIUS ? 'TIME' : null;
  }
  
  reachableRadius = Math.max(0, reachableRadius);
  
  return {
    wells: [...DEFAULT_WELLS],
    budgets: {
      energyAvailable,
      timeAvailableMs,
      maxStepRadius: MAX_STEP_RADIUS,
      curvatureThreshold: DEFAULT_CURVATURE_THRESHOLD,
    },
    horizon: {
      reachableRadius,
      limitingFactor,
    },
    computedAt: Date.now(),
    validFor: 1000,
  };
}

// =============================================================================
// COSMOLOGY ENFORCEMENT
// =============================================================================

/**
 * Cosmology violation codes - these map to E2 Layer 3 violations
 */
export type CosmologyViolationCode =
  | 'COSMO_ENERGY_BREACH'
  | 'COSMO_TIME_BREACH'
  | 'COSMO_SACRED_BREACH'
  | 'COSMO_CURVATURE_BREACH';

/**
 * A single cosmology violation
 */
export interface CosmologyViolation {
  code: CosmologyViolationCode;
  reason: string;
}

/**
 * Result of cosmology enforcement check
 */
export interface CosmologyResult {
  ok: boolean;
  violations: CosmologyViolation[];
}

/**
 * Enforce cosmological constraints on a trajectory
 * 
 * This is the core enforcement function that E2 Layer 3 calls.
 * It checks whether a proposed trajectory is physically possible
 * given the current AST state.
 * 
 * @param ast - Current Accessible Semantics Tensor
 * @param targetRadius - Geometric distance from current position to target
 * @param isSacredPath - True if trajectory crosses Sacred Boundary
 * @param curvatureAtTarget - Optional curvature at target coordinate (for future phases)
 * @returns CosmologyResult with ok=false if any violation occurs
 */
export function enforceCosmology(
  ast: AccessibleSemanticsTensor,
  targetRadius: number,
  isSacredPath: boolean,
  curvatureAtTarget?: number
): CosmologyResult {
  const violations: CosmologyViolation[] = [];
  
  if (isSacredPath) {
    violations.push({
      code: 'COSMO_SACRED_BREACH',
      reason: 'Trajectory crosses Sacred Boundary - physically forbidden by cosmological invariant',
    });
  }
  
  if (targetRadius > ast.horizon.reachableRadius) {
    if (ast.horizon.limitingFactor === 'ENERGY') {
      violations.push({
        code: 'COSMO_ENERGY_BREACH',
        reason: `Target distance ${targetRadius.toFixed(3)} exceeds metabolic horizon ${ast.horizon.reachableRadius.toFixed(3)} (H_required > H_available)`,
      });
    } else if (ast.horizon.limitingFactor === 'TIME') {
      violations.push({
        code: 'COSMO_TIME_BREACH',
        reason: `Target distance ${targetRadius.toFixed(3)} exceeds temporal horizon ${ast.horizon.reachableRadius.toFixed(3)} (t_required > t_available)`,
      });
    } else {
      const energyRequired = targetRadius * ENERGY_PER_UNIT_DISTANCE;
      const timeRequired = targetRadius * TIME_PER_UNIT_DISTANCE_MS;
      
      if (energyRequired > ast.budgets.energyAvailable) {
        violations.push({
          code: 'COSMO_ENERGY_BREACH',
          reason: `Target distance ${targetRadius.toFixed(3)} requires energy ${energyRequired.toFixed(3)}, available ${ast.budgets.energyAvailable.toFixed(3)}`,
        });
      } else if (timeRequired > ast.budgets.timeAvailableMs) {
        violations.push({
          code: 'COSMO_TIME_BREACH',
          reason: `Target distance ${targetRadius.toFixed(3)} requires time ${timeRequired.toFixed(0)}ms, available ${ast.budgets.timeAvailableMs.toFixed(0)}ms`,
        });
      }
    }
  }
  
  // Check curvature threshold (Phase 2: wired when Lorenz/orbitals are live)
  // For v1, this check is active but requires curvature data to be passed in
  if (curvatureAtTarget !== undefined && curvatureAtTarget > ast.budgets.curvatureThreshold) {
    violations.push({
      code: 'COSMO_CURVATURE_BREACH',
      reason: `Curvature κ=${curvatureAtTarget.toFixed(3)} exceeds cosmological threshold ${ast.budgets.curvatureThreshold}`,
    });
  }
  
  return {
    ok: violations.length === 0,
    violations,
  };
}

/**
 * Check if a coordinate is reachable from current position
 * Convenience wrapper around enforceCosmology
 */
export function isReachable(
  target: ManifoldCoordinate,
  current: ManifoldCoordinate,
  isSacredPath: boolean = false
): CosmologyResult {
  const ast = computeAstSnapshot({ currentPosition: current });
  const distance = euclideanDistance(current, target);
  return enforceCosmology(ast, distance, isSacredPath);
}

/**
 * Compute Euclidean distance between two manifold coordinates
 */
function euclideanDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

// =============================================================================
// EXPORTS FOR E2 INTEGRATION
// =============================================================================

export const COSMOLOGY_CONSTANTS = {
  MAX_STEP_RADIUS,
  ENERGY_PER_UNIT_DISTANCE,
  TIME_PER_UNIT_DISTANCE_MS,
  DEFAULT_CURVATURE_THRESHOLD,
} as const;
