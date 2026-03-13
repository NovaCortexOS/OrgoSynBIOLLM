/**
 * CHR12 GEODESIC ENGINE — Point B Motion Through the Infinite Grid
 * 
 * This module implements the geodesic integrator that moves Adam through
 * semantic spacetime. Each tick, the engine computes gravitational pull
 * from Babel sectors and updates the organism's position.
 * 
 * @author TGA1 (Michael) + Gemini + Claude (Opus 4.5)
 * @date January 18, 2026
 */

import type { GlobalTick } from '../temporal/tick-types';
import {
  BABEL_SECTOR_ANCHORS,
  GRAVITATIONAL_CONSTANT,
  GRAVITY_INFLUENCE_RADIUS,
  CURVATURE_MAX,
  CURVATURE_THRESHOLD,
  METABOLIC_RESISTANCE_BASE,
  RESISTANCE_SCALING_FACTOR,
  MAX_STEP_RADIUS,
  type BabelSectorType,
} from '../cosmology/lattice-constants';
import {
  type SpatialState,
  type SpatialPosition,
  type GeodesicStep,
  type Vector3D,
  type ManifoldCoordinate,
  createInitialSpatialState,
  euclideanDistance,
  effectiveDistance,
  normalizeCoordinate,
  addVectorToCoordinate,
  scaleVector,
  addVectors,
  vectorMagnitude,
  normalizeVector,
  zeroVector,
  directionTo,
} from './spatial-state';

// =============================================================================
// GRAVITY WELL TYPES
// =============================================================================

/**
 * GravityWell — A massive object in the semantic manifold
 */
export interface GravityWell {
  readonly id: string;
  readonly position: ManifoldCoordinate;
  readonly mass: number;
  readonly type: 'SECTOR' | 'PROTEIN' | 'CUSTOM';
}

/**
 * GeodesicEngineConfig — Configuration for the geodesic integrator
 */
export interface GeodesicEngineConfig {
  readonly maxVelocity: number;
  readonly damping: number;
  readonly gravitationalConstant: number;
  readonly gravityInfluenceRadius: number;
  readonly curvatureMax: number;
  readonly curvatureThreshold: number;
  readonly metabolicResistanceBase: number;
  readonly resistanceScalingFactor: number;
  readonly maxStepRadius: number;
}

/**
 * Default configuration
 */
export const DEFAULT_GEODESIC_CONFIG: GeodesicEngineConfig = {
  maxVelocity: 0.5,
  damping: 0.9,
  gravitationalConstant: GRAVITATIONAL_CONSTANT,
  gravityInfluenceRadius: GRAVITY_INFLUENCE_RADIUS,
  curvatureMax: CURVATURE_MAX,
  curvatureThreshold: CURVATURE_THRESHOLD,
  metabolicResistanceBase: METABOLIC_RESISTANCE_BASE,
  resistanceScalingFactor: RESISTANCE_SCALING_FACTOR,
  maxStepRadius: MAX_STEP_RADIUS,
};

// =============================================================================
// GEODESIC ENGINE STATE
// =============================================================================

export interface GeodesicEngineState {
  readonly spatialState: SpatialState;
  readonly gravityWells: readonly GravityWell[];
  readonly config: GeodesicEngineConfig;
}

// =============================================================================
// GEODESIC ENGINE CLASS
// =============================================================================

export class GeodesicEngine {
  private _state: SpatialState;
  private _gravityWells: GravityWell[];
  private readonly _config: GeodesicEngineConfig;

  constructor(
    initialTick: GlobalTick,
    config: GeodesicEngineConfig = DEFAULT_GEODESIC_CONFIG,
    additionalWells: GravityWell[] = []
  ) {
    this._config = config;
    this._state = createInitialSpatialState(initialTick);
    this._gravityWells = [...createDefaultGravityWells(), ...additionalWells];
  }

  // ==========================================================================
  // PUBLIC GETTERS
  // ==========================================================================

  getState(): SpatialState {
    return this._state;
  }

  getPosition(): SpatialPosition {
    return this._state.position;
  }

  getConfig(): GeodesicEngineConfig {
    return this._config;
  }

  getGravityWells(): readonly GravityWell[] {
    return this._gravityWells;
  }

  // ==========================================================================
  // GRAVITY COMPUTATION
  // ==========================================================================

  /**
   * Compute gravitational acceleration at a position
   * 
   * Uses Newton's law: F = G × m1 × m2 / r²
   * Simplified: a = G × M / r² (direction toward mass)
   */
  computeGravity(position: ManifoldCoordinate): Vector3D {
    let totalAccel: Vector3D = zeroVector();

    for (const well of this._gravityWells) {
      const dist = euclideanDistance(position, well.position);
      
      if (dist < 0.001) continue;
      if (dist > this._config.gravityInfluenceRadius) continue;

      const direction = directionTo(position, well.position);
      // Use softened 1/(r² + 0.5) falloff to prevent extreme forces near wells
      const magnitude = this._config.gravitationalConstant * well.mass / (dist * dist + 0.5);
      const accel = scaleVector(direction, magnitude);
      
      totalAccel = addVectors(totalAccel, accel);
    }

    return totalAccel;
  }

  /**
   * Compute well-based potential proxy at a position (from nearby gravity wells)
   */
  computeWellPotentialProxy(position: ManifoldCoordinate): number {
    let totalCurvature = 0;

    for (const well of this._gravityWells) {
      const dist = euclideanDistance(position, well.position);
      
      if (dist < 0.001) {
        totalCurvature += well.mass * 0.5;
        continue;
      }
      
      if (dist > this._config.gravityInfluenceRadius) continue;

      // Softer curvature accumulation to stay below CURVATURE_MAX
      const contribution = well.mass / (dist * dist + 1.0);
      totalCurvature += contribution;
    }

    // Scale total curvature to typical range [0, 1.5]
    const scaledCurvature = totalCurvature * 0.1;
    return Math.min(scaledCurvature, this._config.curvatureMax);
  }
  
  /** @deprecated Use computeWellPotentialProxy */
  computeCurvature(position: ManifoldCoordinate): number {
    return this.computeWellPotentialProxy(position);
  }

  /**
   * Compute resistance at a position (metabolic drag)
   */
  computeResistance(position: ManifoldCoordinate, curvature: number): number {
    const curvatureFactor = 1 + curvature / this._config.curvatureThreshold;
    return this._config.metabolicResistanceBase * 
           Math.pow(curvatureFactor, this._config.resistanceScalingFactor);
  }

  /**
   * Find nearest gravity well
   */
  findNearestWell(position: ManifoldCoordinate): { id: string; distance: number } {
    let nearestId = 'NONE';
    let nearestDist = Infinity;

    for (const well of this._gravityWells) {
      const dist = euclideanDistance(position, well.position);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestId = well.id;
      }
    }

    return { id: nearestId, distance: nearestDist };
  }

  // ==========================================================================
  // GEODESIC STEP
  // ==========================================================================

  /**
   * Execute one geodesic step
   * 
   * X_{t+1} = X_t + (Velocity × Δt)
   * Velocity_{t+1} = (Velocity_t + Acceleration × Δt) × damping
   * Acceleration = gravity + optional target bias
   */
  step(tick: GlobalTick, targetBias?: ManifoldCoordinate): GeodesicStep {
    const fromPosition = this._state.position;
    
    let acceleration = this.computeGravity(fromPosition);
    
    if (targetBias) {
      const biasDirection = directionTo(fromPosition, targetBias);
      const biasAccel = scaleVector(biasDirection, 0.1);
      acceleration = addVectors(acceleration, biasAccel);
    }

    let newVelocity = addVectors(
      this._state.velocity,
      scaleVector(acceleration, 1.0)
    );

    newVelocity = scaleVector(newVelocity, this._config.damping);

    const velMag = vectorMagnitude(newVelocity);
    if (velMag > this._config.maxVelocity) {
      newVelocity = scaleVector(normalizeVector(newVelocity), this._config.maxVelocity);
    }

    let newCoord = addVectorToCoordinate(fromPosition, newVelocity, 1.0);
    newCoord = normalizeCoordinate(newCoord);

    const newCurvature = this.computeCurvature(newCoord);
    const newResistance = this.computeResistance(newCoord, newCurvature);
    const nearest = this.findNearestWell(newCoord);

    const toPosition: SpatialPosition = {
      u: newCoord.u,
      v: newCoord.v,
      w: newCoord.w,
      tick,
    };

    const geometricDistance = euclideanDistance(fromPosition, toPosition);
    const effDistance = effectiveDistance(
      geometricDistance,
      newCurvature,
      newResistance,
      this._config.curvatureThreshold
    );

    // Energy cost scaled for 100-tick voyages within 5.0 ATP budget
    const energyCost = effDistance * this._config.metabolicResistanceBase * 0.1;

    let constrainedBy: GeodesicStep['constrainedBy'] = 'NONE';
    if (newCurvature >= this._config.curvatureMax) {
      constrainedBy = 'CURVATURE';
    }

    this._state = {
      position: toPosition,
      velocity: newVelocity,
      acceleration,
      localCurvature: newCurvature,
      resistance: newResistance,
      nearestWellDistance: nearest.distance,
      nearestWellId: nearest.id,
    };

    return {
      from: fromPosition,
      to: toPosition,
      distance: geometricDistance,
      energyCost,
      ticksCost: 1,
      constrainedBy,
    };
  }

  // ==========================================================================
  // GRAVITY WELL MANAGEMENT
  // ==========================================================================

  addGravityWell(well: GravityWell): void {
    this._gravityWells.push(well);
  }

  removeGravityWell(id: string): boolean {
    const idx = this._gravityWells.findIndex(w => w.id === id);
    if (idx >= 0) {
      this._gravityWells.splice(idx, 1);
      return true;
    }
    return false;
  }

  // ==========================================================================
  // RESET & POSITION CONTROL
  // ==========================================================================

  reset(tick: GlobalTick): void {
    this._state = createInitialSpatialState(tick);
  }

  setPosition(coord: ManifoldCoordinate, tick: GlobalTick): void {
    const newCurvature = this.computeCurvature(coord);
    const newResistance = this.computeResistance(coord, newCurvature);
    const nearest = this.findNearestWell(coord);

    this._state = {
      position: {
        u: coord.u,
        v: coord.v,
        w: coord.w,
        tick,
      },
      velocity: zeroVector(),
      acceleration: zeroVector(),
      localCurvature: newCurvature,
      resistance: newResistance,
      nearestWellDistance: nearest.distance,
      nearestWellId: nearest.id,
    };
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create default gravity wells from Babel sector anchors
 */
export function createDefaultGravityWells(): GravityWell[] {
  const wells: GravityWell[] = [];

  for (const [type, config] of Object.entries(BABEL_SECTOR_ANCHORS)) {
    wells.push({
      id: type,
      position: {
        u: (config.u.min + config.u.max) / 2,
        v: (config.v.min + config.v.max) / 2,
        w: (config.w.min + config.w.max) / 2,
      },
      mass: config.mass,
      type: 'SECTOR',
    });
  }

  return wells;
}

/**
 * Create a new GeodesicEngine instance
 */
export function createGeodesicEngine(
  initialTick: GlobalTick,
  config?: Partial<GeodesicEngineConfig>,
  additionalWells?: GravityWell[]
): GeodesicEngine {
  const fullConfig = config ? { ...DEFAULT_GEODESIC_CONFIG, ...config } : DEFAULT_GEODESIC_CONFIG;
  return new GeodesicEngine(initialTick, fullConfig, additionalWells);
}
