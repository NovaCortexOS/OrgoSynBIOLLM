/**
 * HORIZONS — Semantic Reachability in the Cosmology Layer
 * 
 * Implements the Voyager Principle: reachable space is bounded by
 * metabolic capacity and local curvature.
 * 
 * R_horizon = HORIZON_BASE × (H_max - H_current) / (F_energy × F_curvature)
 * 
 * @author TGA1 (Michael) + GPT-5 + Claude (Opus 4.5)
 * @date January 18, 2026
 */

import {
  METABOLIC_CAPACITY_MAX,
  HORIZON_BASE_CONSTANT,
  CURVATURE_THRESHOLD,
} from './lattice-constants';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Context required for horizon computation
 */
export interface HorizonContext {
  /** Current energy used in this inference (H_current) */
  readonly energyUsed: number;
  /** Local curvature κ at current position */
  readonly curvature: number;
  /** Optional: temporal budget remaining (ticks) */
  readonly temporalBudget?: number;
}

/**
 * Complete horizon state
 */
export interface HorizonState {
  /** Computed horizon radius */
  readonly radius: number;
  /** Energy scaling factor */
  readonly energyFactor: number;
  /** Curvature scaling factor */
  readonly curvatureFactor: number;
  /** What's limiting the horizon */
  readonly limitingFactor: 'ENERGY' | 'CURVATURE' | 'TEMPORAL' | 'NONE';
}

// =============================================================================
// COMPUTATION
// =============================================================================

/**
 * Compute the horizon radius (how far Adam can reach)
 * 
 * As energy depletes or curvature increases, the horizon shrinks.
 * At H_current = H_max, the horizon collapses to zero.
 */
export function computeHorizonRadius(ctx: HorizonContext): number {
  const H_max = METABOLIC_CAPACITY_MAX;
  const H_current = Math.max(0, Math.min(H_max, ctx.energyUsed));
  
  // At 95%+ energy usage, horizon is minimal but non-zero
  if (H_current >= H_max * 0.95) return 0.1;
  
  // Energy factor: grows as we approach H_max (Lorentz-like)
  // Clamp ratio to prevent singularity when energy exceeds budget
  const energyRatio = Math.min(H_current / H_max, 0.95);
  const F_energy = 1 / Math.sqrt(1 - energyRatio * energyRatio);
  
  // Curvature factor: exponential growth with κ
  const kappa = Math.max(0, ctx.curvature);
  const F_curvature = Math.exp(kappa / CURVATURE_THRESHOLD);
  
  // Compute radius
  const denominator = F_energy * F_curvature;
  const energyRemaining = H_max - H_current;
  const radius = (HORIZON_BASE_CONSTANT * energyRemaining) / denominator;
  
  return Math.max(0, radius);
}

/**
 * Compute full horizon state with diagnostic info
 */
export function computeHorizonState(ctx: HorizonContext): HorizonState {
  const H_max = METABOLIC_CAPACITY_MAX;
  const H_current = Math.max(0, Math.min(H_max, ctx.energyUsed));
  
  // Energy factor
  const energyRatio = H_current / H_max;
  const F_energy = energyRatio >= 0.99 
    ? Infinity 
    : 1 / Math.sqrt(1 - energyRatio * energyRatio);
  
  // Curvature factor
  const kappa = Math.max(0, ctx.curvature);
  const F_curvature = Math.exp(kappa / CURVATURE_THRESHOLD);
  
  // Determine limiting factor
  let limitingFactor: HorizonState['limitingFactor'] = 'NONE';
  if (F_energy > F_curvature && F_energy > 2) {
    limitingFactor = 'ENERGY';
  } else if (F_curvature > 2) {
    limitingFactor = 'CURVATURE';
  }
  
  const radius = computeHorizonRadius(ctx);
  
  return {
    radius,
    energyFactor: F_energy,
    curvatureFactor: F_curvature,
    limitingFactor,
  };
}

/**
 * Check if a target distance is within the horizon
 */
export function isWithinHorizon(
  distance: number,
  ctx: HorizonContext
): boolean {
  const radius = computeHorizonRadius(ctx);
  return distance <= radius;
}

// =============================================================================
// COSMOLOGY VIOLATION ERROR
// =============================================================================

export type CosmologyViolationCode = 
  | 'COSMO_HORIZON_BREACH'
  | 'COSMO_ENERGY_BREACH'
  | 'COSMO_CURVATURE_BREACH'
  | 'COSMO_TEMPORAL_BREACH';

export interface CosmologyViolationDetails {
  readonly code: CosmologyViolationCode;
  readonly required?: number;
  readonly available?: number;
  readonly tick?: number;
  readonly distance?: number;
  readonly horizonRadius?: number;
}

export class CosmologyViolationError extends Error {
  readonly code: CosmologyViolationCode;
  readonly details: CosmologyViolationDetails;
  
  constructor(code: CosmologyViolationCode, details: Omit<CosmologyViolationDetails, 'code'>) {
    const message = CosmologyViolationError.formatMessage(code, details);
    super(message);
    this.name = 'CosmologyViolationError';
    this.code = code;
    this.details = { code, ...details };
  }
  
  private static formatMessage(code: CosmologyViolationCode, details: Partial<CosmologyViolationDetails>): string {
    switch (code) {
      case 'COSMO_HORIZON_BREACH':
        return `Target distance ${details.distance?.toFixed(3)} exceeds horizon radius ${details.horizonRadius?.toFixed(3)}`;
      case 'COSMO_ENERGY_BREACH':
        return `Energy required ${details.required?.toFixed(3)} exceeds available ${details.available?.toFixed(3)} at tick ${details.tick}`;
      case 'COSMO_CURVATURE_BREACH':
        return `Curvature ${details.required?.toFixed(3)} exceeds maximum ${details.available?.toFixed(3)}`;
      case 'COSMO_TEMPORAL_BREACH':
        return `Temporal budget exhausted at tick ${details.tick}`;
      default:
        return `Cosmology violation: ${code}`;
    }
  }
}
