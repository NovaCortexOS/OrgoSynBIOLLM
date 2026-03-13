/**
 * L5 ORBITAL MECHANICS - TRAJECTORY TYPES
 * ========================================
 * 
 * Type definitions for trajectory-based navigation in semantic space.
 * Queries have velocity, not just position - enabling orbital dynamics.
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 * @spec L5-Orbital-Mechanics.md Phase 4
 */

import type { BabelCoordinate } from '../organism/cube/semantic-tower-grid';

/**
 * 3D velocity vector in Babel semantic space
 * Represents rate of change in each semantic dimension
 */
export interface BabelVector {
  du: number;  // Velocity in u-axis (abstraction)
  dv: number;  // Velocity in v-axis (reasoning mode)
  dw: number;  // Velocity in w-axis (permanence)
}

/**
 * Basin attractor for gravitational influence
 */
export interface BasinAttractor {
  id: string;
  center: BabelCoordinate;
  mass: number;           // Base gravitational mass
  effectiveMass: number;  // Mass after LTD fatigue
  radius: number;         // Influence radius
  spin?: number;          // Angular momentum for ergosphere
  ergosphereRadius?: number;  // Radius of frame-dragging effect
}

/**
 * Complete trajectory state at a single timestep
 */
export interface TrajectoryPoint {
  position: BabelCoordinate;
  velocity: BabelVector;
  tick: number;           // Micro-step index
  kineticEnergy: number;  // 0.5 * |v|^2
  potentialEnergy: number; // Sum of gravitational wells
  totalEnergy: number;    // KE + PE
}

/**
 * Orbit classification based on total energy
 * Determines whether query is captured, orbiting, or escaping
 */
export type OrbitClassification = 
  | 'CAPTURE'   // E < 0: Bound to a basin (elliptical orbit collapses)
  | 'ORBIT'     // E ≈ 0: Stable orbit (circular, no capture)
  | 'ESCAPE';   // E > 0: Hyperbolic trajectory (escapes all wells)

/**
 * Complete query trajectory from initial position to final state
 */
export interface QueryTrajectory {
  query: string;
  initialPosition: BabelCoordinate;
  initialVelocity: BabelVector;
  finalPosition: BabelCoordinate;
  finalVelocity: BabelVector;
  
  points: TrajectoryPoint[];
  
  orbitClass: OrbitClassification;
  
  angularMomentum: BabelVector;  // L = r × v (conserved quantity)
  
  capturedBy: string | null;  // Basin ID if captured
  
  totalSteps: number;         // Number of micro-steps taken
  
  evidence: TrajectoryEvidence;
}

/**
 * Evidence packet for trajectory audit trail
 */
export interface TrajectoryEvidence {
  initialEnergy: number;
  finalEnergy: number;
  energyLoss: number;           // Due to drag
  peakSpeed: number;            // Maximum |v| during trajectory
  closestApproach: number | null;  // Minimum distance to any basin center (null if no basins)
  closestBasinId: string | null;
  dominantBasinId: string | null;  // Basin with most gravitational influence
  angularMomentumMagnitude: number;
}

/**
 * Configuration for orbital navigation
 */
export interface OrbitalConfig {
  G: number;           // Gravitational constant
  DRAG: number;        // Energy dissipation per micro-step
  MICRO_STEPS: number; // Trajectory resolution
  V_MAX: number;       // Maximum velocity magnitude
  EPSILON: number;     // Singularity prevention term
  M_MIN: number;       // Minimum effective mass floor
}

/**
 * Default L5 constants from specification
 */
export const L5_ORBITAL_DEFAULTS: OrbitalConfig = {
  G: 0.1,
  DRAG: 0.15,
  MICRO_STEPS: 8,
  V_MAX: 10.0,
  EPSILON: 0.1,
  M_MIN: 0.1,
};
