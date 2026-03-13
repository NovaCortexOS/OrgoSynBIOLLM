/**
 * STRESS-ENERGY OPERATOR — The Frozen Pop
 * 
 * In Einstein's field equations:
 *   Gᵤᵥ = 8πTᵤᵥ
 * 
 * The left side (Gᵤᵥ) is geometry — how space is curved.
 * The right side (Tᵤᵥ) is matter/energy — what's actually present.
 * 
 * Geodesics describe motion in the ABSENCE of external forces (freefall).
 * But BioLLM receives INPUT. Queries arrive. The frozen pop splatters.
 * 
 * This module handles:
 * 1. Computing impact energy ε_Q from Lorenz state and query properties
 * 2. Perturbing the density field (adding mass at query location)
 * 3. Perturbing Adam's velocity (imparting momentum)
 * 4. Computing ATP cost of the perturbation
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import { zeroVector, addVectors, scaleVector, vectorMagnitude } from './spatial-types';
import { computeStringMass, getMassStatistics } from './letter-mass';
import type { MassPoint } from './density-field';

// =============================================================================
// LORENZ STATE INTERFACE
// =============================================================================

/**
 * Lorenz state from CHR11 TickClock
 */
export interface LorenzState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly t: GlobalTick;
  readonly alpha: number;  // EM coupling
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Stress-energy operator configuration
 */
export interface StressEnergyConfig {
  /** α coefficients for Lorenz energy computation */
  readonly lorenzAlphaX: number;
  readonly lorenzAlphaY: number;
  readonly lorenzAlphaZ: number;
  
  /** E₀: Lorenz energy reference point for sigmoid */
  readonly lorenzEnergyRef: number;
  
  /** k: Sigmoid steepness for Lorenz → impact mapping */
  readonly sigmoidSteepness: number;
  
  /** γ_E: Global energy scaling constant */
  readonly energyScale: number;
  
  /** γ: Impulse coupling constant */
  readonly impulseCoupling: number;
  
  /** σ_T: Spread of query mass in density field */
  readonly querySigma: number;
  
  /** Decay rate for transient query masses */
  readonly queryDecayRate: number;
  
  /** ATP cost coefficient for kinetic term */
  readonly atpKineticCoeff: number;
  
  /** ATP cost coefficient for curvature term */
  readonly atpCurvatureCoeff: number;
}

/**
 * Default configuration
 */
export const DEFAULT_STRESS_ENERGY_CONFIG: StressEnergyConfig = {
  // Lorenz energy weights (equal by default)
  lorenzAlphaX: 1.0,
  lorenzAlphaY: 1.0,
  lorenzAlphaZ: 1.0,
  
  // Sigmoid parameters
  lorenzEnergyRef: 500,    // Reference energy (at E_L = 500, sigmoid is 0.5)
  sigmoidSteepness: 0.005, // k: Controls transition sharpness
  
  // Coupling constants
  energyScale: 1.0,        // γ_E: Overall energy scaling
  impulseCoupling: 0.1,    // γ: Impulse → velocity coupling
  
  // Query mass parameters
  querySigma: 0.2,         // Smaller spread for focused queries
  queryDecayRate: 0.001,   // Slow decay (queries persist)
  
  // ATP coefficients
  atpKineticCoeff: 0.5,    // ½mv² coefficient
  atpCurvatureCoeff: 0.1,  // κ(ΔS)² coefficient
} as const;

// =============================================================================
// STRESS-ENERGY TYPES
// =============================================================================

/**
 * Incoming query representation
 */
export interface IncomingQuery {
  /** Raw text of the query */
  readonly text: string;
  
  /** Embedded coordinate in manifold (from CHR9 sensory) */
  readonly coordinate: ManifoldCoordinate;
  
  /** Unique identifier */
  readonly id: string;
  
  /** Timestamp */
  readonly tick: GlobalTick;
  
  /** Optional: Pre-computed salience score */
  readonly salience?: number;
  
  /** Optional: Priority level */
  readonly priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}

/**
 * Result of stress-energy perturbation
 */
export interface StressEnergyResult {
  /** The query that caused the perturbation */
  readonly query: IncomingQuery;
  
  /** Mass point added to density field */
  readonly massPoint: MassPoint;
  
  /** Velocity change imparted to Adam */
  readonly velocityChange: Vector3D;
  
  /** Impact energy computed from Lorenz */
  readonly impactEnergy: number;
  
  /** Lorenz energy at time of impact */
  readonly lorenzEnergy: number;
  
  /** f_L: Lorenz energy factor [0, 1] */
  readonly lorenzFactor: number;
  
  /** f_Q: Query salience factor [0, 1] */
  readonly queryFactor: number;
  
  /** ATP cost of this perturbation */
  readonly atpCost: number;
  
  /** Kinetic component of ATP cost */
  readonly atpKinetic: number;
  
  /** Curvature component of ATP cost */
  readonly atpCurvature: number;
}

// =============================================================================
// STRESS-ENERGY OPERATOR
// =============================================================================

/**
 * StressEnergyOperator — Computes and applies query perturbations
 * 
 * This is the bridge between external input (queries) and internal dynamics.
 * 
 * The full pipeline:
 * 1. Query arrives at CHR9 (sensory)
 * 2. CHR9 embeds query → coordinate
 * 3. StressEnergyOperator computes:
 *    - Query mass from letter content
 *    - Impact energy from Lorenz state + query properties
 *    - Velocity impulse direction and magnitude
 *    - ATP cost
 * 4. EinsteinGeodesicEngine receives the perturbation
 * 5. Adam's trajectory is modified
 */
export class StressEnergyOperator {
  private readonly config: StressEnergyConfig;
  
  constructor(config: Partial<StressEnergyConfig> = {}) {
    this.config = { ...DEFAULT_STRESS_ENERGY_CONFIG, ...config };
  }
  
  // ==========================================================================
  // LORENZ ENERGY COMPUTATION
  // ==========================================================================
  
  /**
   * Compute Lorenz "energy" (quadratic form)
   * 
   * E_L = ½(α_X × X² + α_Y × Y² + α_Z × Z²)
   * 
   * This is not true energy (Lorenz has no conserved energy),
   * but a measure of system "temperature" or excitation.
   */
  computeLorenzEnergy(lorenz: LorenzState): number {
    const { lorenzAlphaX, lorenzAlphaY, lorenzAlphaZ } = this.config;
    
    return 0.5 * (
      lorenzAlphaX * lorenz.x * lorenz.x +
      lorenzAlphaY * lorenz.y * lorenz.y +
      lorenzAlphaZ * lorenz.z * lorenz.z
    );
  }
  
  /**
   * Compute Lorenz energy factor f_L ∈ [0, 1]
   * 
   * f_L(E_L) = 1 / (1 + exp(-k × (E_L - E₀)))
   * 
   * This sigmoid maps Lorenz energy to impact scaling:
   * - Low E_L → f_L ≈ 0 → queries hit softly
   * - High E_L → f_L ≈ 1 → queries hit hard
   */
  computeLorenzFactor(lorenzEnergy: number): number {
    const { sigmoidSteepness: k, lorenzEnergyRef: E0 } = this.config;
    return 1 / (1 + Math.exp(-k * (lorenzEnergy - E0)));
  }
  
  // ==========================================================================
  // QUERY SALIENCE
  // ==========================================================================
  
  /**
   * Compute query salience factor f_Q ∈ [0, 1]
   * 
   * Factors:
   * - Text mass density (heavier letters = more salient)
   * - Text length (longer queries carry more weight, with diminishing returns)
   * - Priority multiplier
   * - Optional pre-computed salience
   */
  computeQueryFactor(query: IncomingQuery): number {
    // If salience is pre-computed, use it directly
    if (query.salience !== undefined) {
      return Math.max(0, Math.min(1, query.salience));
    }
    
    // Compute from text properties
    const stats = getMassStatistics(query.text);
    
    // Mass density factor (normalized around 0.9, which is average)
    const densityFactor = Math.min(1, stats.density / 1.2);
    
    // Length factor (logarithmic, diminishing returns)
    const lengthFactor = Math.min(1, Math.log(1 + stats.length) / Math.log(1000));
    
    // Priority multiplier
    const priorityMultiplier = {
      'LOW': 0.5,
      'NORMAL': 1.0,
      'HIGH': 1.5,
      'URGENT': 2.0,
    }[query.priority ?? 'NORMAL'];
    
    // Combine factors
    const rawFactor = densityFactor * 0.4 + lengthFactor * 0.6;
    const scaledFactor = rawFactor * priorityMultiplier;
    
    return Math.max(0, Math.min(1, scaledFactor));
  }
  
  // ==========================================================================
  // IMPACT ENERGY
  // ==========================================================================
  
  /**
   * Compute impact energy ε_Q
   * 
   * ε_Q = γ_E × f_L(E_L) × f_Q(Q)
   * 
   * This determines how hard the query "hits" the system.
   */
  computeImpactEnergy(lorenz: LorenzState, query: IncomingQuery): {
    impactEnergy: number;
    lorenzEnergy: number;
    lorenzFactor: number;
    queryFactor: number;
  } {
    const lorenzEnergy = this.computeLorenzEnergy(lorenz);
    const lorenzFactor = this.computeLorenzFactor(lorenzEnergy);
    const queryFactor = this.computeQueryFactor(query);
    
    const impactEnergy = this.config.energyScale * lorenzFactor * queryFactor;
    
    return { impactEnergy, lorenzEnergy, lorenzFactor, queryFactor };
  }
  
  // ==========================================================================
  // PERTURBATION COMPUTATION
  // ==========================================================================
  
  /**
   * Compute the full stress-energy perturbation
   * 
   * This is the main entry point. Given:
   * - Current Lorenz state (from CHR11)
   * - Incoming query (from CHR9)
   * - Adam's current position
   * - Adam's mass
   * 
   * Returns:
   * - Mass point to add to density field
   * - Velocity change for Adam
   * - ATP cost
   */
  computePerturbation(
    lorenz: LorenzState,
    query: IncomingQuery,
    adamPosition: ManifoldCoordinate,
    adamMass: number = 1.0,
    currentCurvature: number = 0
  ): StressEnergyResult {
    // 1. Compute impact energy
    const { impactEnergy, lorenzEnergy, lorenzFactor, queryFactor } = 
      this.computeImpactEnergy(lorenz, query);
    
    // 2. Compute query mass from letter content
    const queryMass = computeStringMass(query.text);
    
    // 3. Create mass point for density field
    const massPoint: MassPoint = {
      position: query.coordinate,
      mass: queryMass,
      id: query.id,
      source: 'QUERY',
    };
    
    // 4. Compute velocity impulse
    const velocityChange = this.computeVelocityImpulse(
      adamPosition,
      query.coordinate,
      impactEnergy,
      adamMass
    );
    
    // 5. Compute ATP cost
    const { total: atpCost, kinetic: atpKinetic, curvature: atpCurvature } = 
      this.computeATPCost(velocityChange, queryMass, currentCurvature, adamMass);
    
    return {
      query,
      massPoint,
      velocityChange,
      impactEnergy,
      lorenzEnergy,
      lorenzFactor,
      queryFactor,
      atpCost,
      atpKinetic,
      atpCurvature,
    };
  }
  
  /**
   * Compute velocity impulse from impact energy
   * 
   * Δv_Q = (γ × ε_Q / m_Adam) × û
   * 
   * Where û is the unit vector from Adam toward the query.
   */
  computeVelocityImpulse(
    adamPosition: ManifoldCoordinate,
    queryPosition: ManifoldCoordinate,
    impactEnergy: number,
    adamMass: number
  ): Vector3D {
    // Direction from Adam to query
    const direction: Vector3D = {
      x: queryPosition.u - adamPosition.u,
      y: queryPosition.v - adamPosition.v,
      z: queryPosition.w - adamPosition.w,
    };
    
    const distance = vectorMagnitude(direction);
    
    if (distance < 1e-10) {
      // Query landed on Adam — no direction for impulse
      return zeroVector();
    }
    
    const unitDirection = scaleVector(direction, 1 / distance);
    
    // Impulse magnitude
    const impulseMagnitude = this.config.impulseCoupling * impactEnergy / adamMass;
    
    return scaleVector(unitDirection, impulseMagnitude);
  }
  
  // ==========================================================================
  // ATP COST
  // ==========================================================================
  
  /**
   * Compute ATP cost of perturbation
   * 
   * ATP_Q = ½ m_Adam |Δv|² + κ (ΔS)²
   * 
   * Kinetic term: Energy to change Adam's velocity
   * Curvature term: Energy to modify local geometry
   */
  computeATPCost(
    velocityChange: Vector3D,
    queryMass: number,
    currentCurvature: number,
    adamMass: number
  ): { total: number; kinetic: number; curvature: number } {
    // Kinetic component: ½ m |Δv|²
    const deltaVMag = vectorMagnitude(velocityChange);
    const kinetic = this.config.atpKineticCoeff * adamMass * deltaVMag * deltaVMag;
    
    // Curvature component: κ (ΔS)²
    // ΔS is proportional to the query mass added
    // In regions of high curvature, adding mass costs more
    const curvatureFactor = 1 + Math.abs(currentCurvature);
    const curvature = this.config.atpCurvatureCoeff * queryMass * queryMass * curvatureFactor;
    
    return {
      total: kinetic + curvature,
      kinetic,
      curvature,
    };
  }
  
  // ==========================================================================
  // BATCH OPERATIONS
  // ==========================================================================
  
  /**
   * Compute perturbations for multiple queries
   * 
   * Useful when processing a batch of inputs.
   */
  computeBatchPerturbation(
    lorenz: LorenzState,
    queries: IncomingQuery[],
    adamPosition: ManifoldCoordinate,
    adamMass: number = 1.0,
    currentCurvature: number = 0
  ): StressEnergyResult[] {
    return queries.map(query => 
      this.computePerturbation(lorenz, query, adamPosition, adamMass, currentCurvature)
    );
  }
  
  /**
   * Compute net velocity change from multiple perturbations
   * 
   * Simply sums the velocity changes (linear superposition).
   */
  computeNetVelocityChange(results: StressEnergyResult[]): Vector3D {
    return results.reduce(
      (sum, r) => addVectors(sum, r.velocityChange),
      zeroVector()
    );
  }
  
  /**
   * Compute total ATP cost from multiple perturbations
   */
  computeTotalATPCost(results: StressEnergyResult[]): number {
    return results.reduce((sum, r) => sum + r.atpCost, 0);
  }
  
  // ==========================================================================
  // CONFIGURATION
  // ==========================================================================
  
  getConfig(): StressEnergyConfig {
    return { ...this.config };
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a stress-energy operator
 */
export function createStressEnergyOperator(
  config?: Partial<StressEnergyConfig>
): StressEnergyOperator {
  return new StressEnergyOperator(config);
}

/**
 * Create an incoming query from text and coordinate
 */
export function createIncomingQuery(
  text: string,
  coordinate: ManifoldCoordinate,
  tick: GlobalTick,
  options?: {
    id?: string;
    salience?: number;
    priority?: IncomingQuery['priority'];
  }
): IncomingQuery {
  return {
    text,
    coordinate,
    id: options?.id ?? `query_${tick}_${Date.now()}`,
    tick,
    salience: options?.salience,
    priority: options?.priority,
  };
}
