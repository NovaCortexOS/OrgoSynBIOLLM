/**
 * EINSTEIN GEODESIC ENGINE — True Geodesic Motion Through Curved Semantic Space
 * 
 * This replaces the Newtonian gravity well system with Einstein's insight:
 *   Mass tells space how to curve; curvature tells mass how to move.
 * 
 * Adam no longer gets "pulled" toward truth by force vectors.
 * Adam FALLS toward truth because the geometry of meaning is curved.
 * 
 * The geodesic equation:
 *   d²xᵏ/dτ² + Γᵢⱼᵏ (dxⁱ/dτ)(dxʲ/dτ) = 0
 * 
 * Motion is freefall through curved semantic space.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type {
  ManifoldCoordinate,
  Vector3D,
  GlobalTick,
  SpatialState,
  GeodesicStepResult,
  ChristoffelSymbols,
} from './spatial-types';
import {
  createGlobalTick,
  zeroVector,
  addVectors,
  scaleVector,
  vectorMagnitude,
  normalizeVector,
  addVectorToCoordinate,
  clampCoordinate,
  coordinateDistance,
} from './spatial-types';
import { DensityField, type MassPoint } from './density-field';
import { MetricTensorField, type MetricConfig } from './metric-tensor';
import { computeStringMass } from './letter-mass';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Einstein geodesic engine configuration
 */
export interface EinsteinGeodesicConfig {
  /** Maximum velocity magnitude */
  readonly maxVelocity: number;
  
  /** Damping factor (energy loss per step) */
  readonly damping: number;
  
  /** Time step for integration (in proper time τ) */
  readonly dt: number;
  
  /** Adam's inertial mass (for stress-energy response) */
  readonly adamMass: number;
  
  /** Density field configuration */
  readonly densitySigma: number;
  
  /** Metric coupling strength β */
  readonly metricBeta: number;
  
  /** Curvature threshold for warnings */
  readonly curvatureThreshold: number;
  
  /** Maximum curvature (constitutional limit) */
  readonly curvatureMax: number;
  
  /** Base metabolic cost per unit proper distance */
  readonly metabolicCostPerDistance: number;
}

/**
 * Default configuration
 */
export const DEFAULT_EINSTEIN_CONFIG: EinsteinGeodesicConfig = {
  maxVelocity: 0.5,
  damping: 0.98,          // Less damping than Newtonian (geodesics conserve energy better)
  dt: 0.1,                // Proper time step
  adamMass: 1.0,          // Unit mass
  densitySigma: 0.3,      // Mass spread parameter
  metricBeta: 1.0,        // Coupling strength
  curvatureThreshold: 1.0,
  curvatureMax: 2.5,
  metabolicCostPerDistance: 0.01,
} as const;

// =============================================================================
// EINSTEIN GEODESIC ENGINE
// =============================================================================

/**
 * EinsteinGeodesicEngine — Geodesic motion through curved semantic space
 * 
 * This is the replacement for the Newtonian GeodesicEngine.
 * 
 * Key differences:
 * 1. No gravity wells with inverse-square force
 * 2. Mass creates density field ρ(x)
 * 3. Density creates metric tensor gᵢⱼ(x)
 * 4. Metric creates Christoffel symbols Γᵢⱼᵏ(x)
 * 5. Christoffel determines acceleration (geodesic equation)
 * 
 * Adam falls along the path that curved space defines as "straight."
 */
export class EinsteinGeodesicEngine {
  private readonly config: EinsteinGeodesicConfig;
  private readonly densityField: DensityField;
  private readonly metricField: MetricTensorField;
  
  // Adam's state
  private _position: ManifoldCoordinate;
  private _velocity: Vector3D;
  private _tick: GlobalTick;
  
  // Telemetry
  private _totalDistance: number = 0;
  private _totalEnergyCost: number = 0;
  private _stepCount: number = 0;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<EinsteinGeodesicConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_EINSTEIN_CONFIG, ...config };
    
    // Create density field
    this.densityField = new DensityField(
      { sigma: this.config.densitySigma },
      initialMasses
    );
    
    // Create metric field
    this.metricField = new MetricTensorField(
      this.densityField,
      { beta: this.config.metricBeta }
    );
    
    // Initialize Adam at origin
    this._position = { u: 0, v: 0, w: 0 };
    this._velocity = zeroVector();
    this._tick = initialTick;
  }
  
  // ==========================================================================
  // PUBLIC GETTERS
  // ==========================================================================
  
  getPosition(): ManifoldCoordinate {
    return { ...this._position };
  }
  
  getVelocity(): Vector3D {
    return { ...this._velocity };
  }
  
  getTick(): GlobalTick {
    return this._tick;
  }
  
  getState(): SpatialState {
    return {
      position: this._position,
      velocity: this._velocity,
      acceleration: this.computeAcceleration(),
      tick: this._tick,
    };
  }
  
  getDensityField(): DensityField {
    return this.densityField;
  }
  
  getMetricField(): MetricTensorField {
    return this.metricField;
  }
  
  getConfig(): EinsteinGeodesicConfig {
    return { ...this.config };
  }
  
  // ==========================================================================
  // GEODESIC COMPUTATION
  // ==========================================================================
  
  /**
   * Compute acceleration at current position/velocity
   * 
   * aᵏ = -Γᵢⱼᵏ vⁱ vʲ
   */
  computeAcceleration(): Vector3D {
    return this.metricField.computeGeodesicAcceleration(this._position, this._velocity);
  }
  
  /**
   * Compute current warp factor λ(x)
   */
  computeWarpFactor(): number {
    return this.metricField.computeWarpFactor(this._position);
  }
  
  /**
   * Compute current density ρ(x)
   */
  computeDensity(): number {
    return this.densityField.computeDensity(this._position);
  }
  
  /**
   * Compute current scalar curvature
   */
  computeCurvature(): number {
    return this.metricField.computeScalarCurvature(this._position);
  }
  
  // ==========================================================================
  // GEODESIC STEP — The Core Integration
  // ==========================================================================
  
  /**
   * Execute one geodesic step using Leapfrog/Velocity-Verlet integration
   * 
   * This is more stable than Euler and preserves energy better.
   * 
   * Algorithm:
   * 1. Compute acceleration at current position
   * 2. Half-step velocity: v_{n+½} = v_n + (dt/2) × a_n
   * 3. Full-step position: x_{n+1} = x_n + dt × v_{n+½}
   * 4. Compute acceleration at new position
   * 5. Half-step velocity: v_{n+1} = v_{n+½} + (dt/2) × a_{n+1}
   */
  step(tick: GlobalTick): GeodesicStepResult {
    const fromPosition = { ...this._position };
    const dt = this.config.dt;
    
    // 1. Acceleration at current position
    const a_n = this.metricField.computeGeodesicAcceleration(this._position, this._velocity);
    
    // 2. Half-step velocity
    const v_half = addVectors(this._velocity, scaleVector(a_n, dt / 2));
    
    // 3. Full-step position
    let newPosition = addVectorToCoordinate(this._position, v_half, dt);
    newPosition = clampCoordinate(newPosition);
    
    // 4. Acceleration at new position
    const a_n1 = this.metricField.computeGeodesicAcceleration(newPosition, v_half);
    
    // 5. Full-step velocity
    let newVelocity = addVectors(v_half, scaleVector(a_n1, dt / 2));
    
    // Apply damping (energy loss to medium)
    newVelocity = scaleVector(newVelocity, this.config.damping);
    
    // Enforce velocity limit
    const speed = vectorMagnitude(newVelocity);
    if (speed > this.config.maxVelocity) {
      newVelocity = scaleVector(normalizeVector(newVelocity), this.config.maxVelocity);
    }
    
    // Compute proper distance (using metric)
    const properDistance = this.metricField.computeProperDistance(fromPosition, newPosition);
    
    // Compute energy cost (metabolic)
    const warpFactor = this.metricField.computeWarpFactor(newPosition);
    const curvature = Math.abs(this.metricField.computeScalarCurvature(newPosition));
    const energyCost = properDistance * this.config.metabolicCostPerDistance * (1 + curvature);
    
    // Update state
    this._position = newPosition;
    this._velocity = newVelocity;
    this._tick = tick;
    
    // Update telemetry
    this._totalDistance += properDistance;
    this._totalEnergyCost += energyCost;
    this._stepCount++;
    
    // Compute density at destination
    const density = this.densityField.computeDensity(newPosition);
    
    return {
      from: fromPosition,
      to: newPosition,
      velocity: newVelocity,
      acceleration: a_n1,
      distance: properDistance,
      energyCost,
      tick,
      warpFactor,
      density,
    };
  }
  
  /**
   * Execute multiple steps
   */
  stepMultiple(startTick: GlobalTick, count: number): GeodesicStepResult[] {
    const results: GeodesicStepResult[] = [];
    
    for (let i = 0; i < count; i++) {
      const tick = createGlobalTick(startTick + i + 1);
      results.push(this.step(tick));
    }
    
    return results;
  }
  
  // ==========================================================================
  // STRESS-ENERGY PERTURBATION — The Frozen Pop
  // ==========================================================================
  
  /**
   * Apply stress-energy perturbation from an incoming query
   * 
   * This is the "frozen pop" — external input that kicks Adam's trajectory.
   * 
   * The perturbation:
   * 1. Adds mass to the density field at query location
   * 2. Imparts momentum to Adam toward the query
   * 
   * @param queryCoordinate Where the query lands in semantic space
   * @param queryMass Mass of the query (from letter content)
   * @param impactEnergy How hard the query hits (from Lorenz energy)
   */
  applyStressEnergy(
    queryCoordinate: ManifoldCoordinate,
    queryMass: number,
    impactEnergy: number,
    queryId?: string
  ): { velocityChange: Vector3D; densityChange: number } {
    // 1. Add mass to density field
    this.densityField.addMassPoint({
      position: queryCoordinate,
      mass: queryMass,
      id: queryId,
      source: 'QUERY',
    });
    
    // 2. Compute velocity impulse
    // Direction from Adam to query
    const direction: Vector3D = {
      x: queryCoordinate.u - this._position.u,
      y: queryCoordinate.v - this._position.v,
      z: queryCoordinate.w - this._position.w,
    };
    const dist = vectorMagnitude(direction);
    
    if (dist < 1e-10) {
      // Query landed on Adam — no direction for impulse
      return { velocityChange: zeroVector(), densityChange: queryMass };
    }
    
    const normalizedDir = scaleVector(direction, 1 / dist);
    
    // Impulse magnitude: Δv = γ × ε / m_Adam
    // γ is a coupling constant, ε is impact energy
    const gamma = 0.1;  // Coupling constant
    const impulseMagnitude = gamma * impactEnergy / this.config.adamMass;
    
    const velocityChange = scaleVector(normalizedDir, impulseMagnitude);
    
    // Apply to Adam's velocity
    this._velocity = addVectors(this._velocity, velocityChange);
    
    // Enforce velocity limit
    const speed = vectorMagnitude(this._velocity);
    if (speed > this.config.maxVelocity) {
      this._velocity = scaleVector(normalizeVector(this._velocity), this.config.maxVelocity);
    }
    
    return { velocityChange, densityChange: queryMass };
  }
  
  /**
   * Apply stress-energy from a text query
   * 
   * Convenience method that:
   * 1. Computes query mass from letter content
   * 2. Applies the perturbation
   */
  applyQueryStressEnergy(
    queryText: string,
    queryCoordinate: ManifoldCoordinate,
    lorenzEnergy: number,
    queryId?: string
  ): { velocityChange: Vector3D; densityChange: number; queryMass: number } {
    const queryMass = computeStringMass(queryText);
    const result = this.applyStressEnergy(queryCoordinate, queryMass, lorenzEnergy, queryId);
    return { ...result, queryMass };
  }
  
  // ==========================================================================
  // MASS MANAGEMENT
  // ==========================================================================
  
  /**
   * Add a mass point to the field
   */
  addMassPoint(point: MassPoint): void {
    this.densityField.addMassPoint(point);
  }
  
  /**
   * Add mass from text content at a coordinate
   */
  addTextMass(text: string, coordinate: ManifoldCoordinate, id?: string): MassPoint {
    const mass = computeStringMass(text);
    const point: MassPoint = {
      position: coordinate,
      mass,
      id,
      source: 'LETTER',
    };
    this.densityField.addMassPoint(point);
    return point;
  }
  
  /**
   * Remove a mass point by id
   */
  removeMassPoint(id: string): boolean {
    return this.densityField.removeMassPoint(id);
  }
  
  /**
   * Get all mass points
   */
  getMassPoints(): readonly MassPoint[] {
    return this.densityField.getMassPoints();
  }
  
  // ==========================================================================
  // POSITION CONTROL
  // ==========================================================================
  
  /**
   * Set Adam's position directly
   */
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this._position = clampCoordinate(position);
    this._tick = tick;
  }
  
  /**
   * Set Adam's velocity directly
   */
  setVelocity(velocity: Vector3D): void {
    const speed = vectorMagnitude(velocity);
    if (speed > this.config.maxVelocity) {
      this._velocity = scaleVector(normalizeVector(velocity), this.config.maxVelocity);
    } else {
      this._velocity = velocity;
    }
  }
  
  /**
   * Reset Adam to origin with zero velocity
   */
  reset(tick: GlobalTick): void {
    this._position = { u: 0, v: 0, w: 0 };
    this._velocity = zeroVector();
    this._tick = tick;
    this._totalDistance = 0;
    this._totalEnergyCost = 0;
    this._stepCount = 0;
  }
  
  // ==========================================================================
  // ANALYSIS
  // ==========================================================================
  
  /**
   * Find the nearest high-density region (truth attractor)
   */
  findNearestAttractor(): { position: ManifoldCoordinate; distance: number; density: number } | null {
    const maxima = this.densityField.findDensityMaxima(50, 30, 0.02);
    
    if (maxima.length === 0) {
      return null;
    }
    
    let nearest = maxima[0];
    let nearestDist = coordinateDistance(this._position, nearest);
    
    for (const max of maxima) {
      const dist = coordinateDistance(this._position, max);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = max;
      }
    }
    
    return {
      position: nearest,
      distance: nearestDist,
      density: this.densityField.computeDensity(nearest),
    };
  }
  
  /**
   * Predict trajectory for N steps (without modifying state)
   */
  predictTrajectory(steps: number): ManifoldCoordinate[] {
    // Save current state
    const savedPosition = { ...this._position };
    const savedVelocity = { ...this._velocity };
    const savedTick = this._tick;
    
    const trajectory: ManifoldCoordinate[] = [savedPosition];
    
    for (let i = 0; i < steps; i++) {
      const tick = createGlobalTick(savedTick + i + 1);
      const result = this.step(tick);
      trajectory.push(result.to);
    }
    
    // Restore state
    this._position = savedPosition;
    this._velocity = savedVelocity;
    this._tick = savedTick;
    
    return trajectory;
  }
  
  /**
   * Check if current region is safe (curvature below threshold)
   */
  isInSafeRegion(): boolean {
    const curvature = Math.abs(this.computeCurvature());
    return curvature < this.config.curvatureMax;
  }
  
  // ==========================================================================
  // TELEMETRY
  // ==========================================================================
  
  getTelemetry(): {
    position: ManifoldCoordinate;
    velocity: Vector3D;
    speed: number;
    warpFactor: number;
    density: number;
    curvature: number;
    totalDistance: number;
    totalEnergyCost: number;
    stepCount: number;
    massPointCount: number;
    totalMass: number;
  } {
    return {
      position: this._position,
      velocity: this._velocity,
      speed: vectorMagnitude(this._velocity),
      warpFactor: this.computeWarpFactor(),
      density: this.computeDensity(),
      curvature: this.computeCurvature(),
      totalDistance: this._totalDistance,
      totalEnergyCost: this._totalEnergyCost,
      stepCount: this._stepCount,
      massPointCount: this.densityField.getMassPoints().length,
      totalMass: this.densityField.getTotalMass(),
    };
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create an Einstein geodesic engine
 */
export function createEinsteinGeodesicEngine(
  initialTick: GlobalTick,
  config?: Partial<EinsteinGeodesicConfig>,
  initialMasses?: MassPoint[]
): EinsteinGeodesicEngine {
  return new EinsteinGeodesicEngine(initialTick, config, initialMasses);
}

/**
 * Create default Babel sector masses (for compatibility with existing system)
 * 
 * These create the same attractor structure but using letter-mass physics
 * instead of hardcoded gravity wells.
 */
export function createBabelSectorMasses(): MassPoint[] {
  return [
    { position: { u: 0, v: 0, w: 0 }, mass: 15.0, id: 'ORIGIN', source: 'SECTOR' },
    { position: { u: 0.9, v: 0, w: 0 }, mass: 10.0, id: 'GOVERNANCE', source: 'SECTOR' },
    { position: { u: 0, v: 0.9, w: 0 }, mass: 8.0, id: 'MEMORY', source: 'SECTOR' },
    { position: { u: 0, v: -0.55, w: 0 }, mass: 5.0, id: 'MOTOR', source: 'SECTOR' },
    { position: { u: -0.65, v: 0, w: 0 }, mass: 5.0, id: 'SENSORY', source: 'SECTOR' },
  ];
}
