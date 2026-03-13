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
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type {
  ManifoldCoordinate,
  Vector3D,
  GlobalTick,
  GeodesicStepResult,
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
} from './spatial-types';
import { DensityField, type MassPoint } from './density-field';
import { MetricTensorField } from './metric-tensor';
import { computeStringMass } from './letter-mass';

export interface EinsteinGeodesicConfig {
  readonly maxVelocity: number;
  readonly damping: number;
  readonly dt: number;
  readonly adamMass: number;
  readonly densitySigma: number;
  readonly metricBeta: number;
  readonly curvatureThreshold: number;
  readonly curvatureMax: number;
  readonly metabolicCostPerDistance: number;
  readonly temporalSeed: number | null;
  readonly temporalPerturbationScale: number;
}

export const DEFAULT_EINSTEIN_CONFIG: EinsteinGeodesicConfig = {
  maxVelocity: 0.5,
  damping: 0.98,
  dt: 0.1,
  adamMass: 1.0,
  densitySigma: 0.3,
  metricBeta: 1.0,
  curvatureThreshold: 1.0,
  curvatureMax: 2.5,
  metabolicCostPerDistance: 0.01,
  temporalSeed: null,
  temporalPerturbationScale: 1e-6,
} as const;

export class EinsteinGeodesicEngine {
  private readonly config: EinsteinGeodesicConfig;
  private readonly densityField: DensityField;
  private readonly _temporalSeed: number;
  private readonly metricField: MetricTensorField;
  
  private _position: ManifoldCoordinate;
  private _velocity: Vector3D;
  private _tick: GlobalTick;
  
  private _totalDistance: number = 0;
  private _totalEnergyCost: number = 0;
  private _stepCount: number = 0;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<EinsteinGeodesicConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_EINSTEIN_CONFIG, ...config };
    
    this.densityField = new DensityField(
      { sigma: this.config.densitySigma },
      initialMasses
    );
    
    this.metricField = new MetricTensorField(
      this.densityField,
      { beta: this.config.metricBeta }
    );
    
    const seed = this.config.temporalSeed ?? Date.now();
    const scale = this.config.temporalPerturbationScale;
    const perturbation = this.computeTemporalPerturbation(seed, scale);
    
    this._position = { 
      u: perturbation.u, 
      v: perturbation.v, 
      w: perturbation.w 
    };
    this._velocity = { 
      x: perturbation.vx, 
      y: perturbation.vy, 
      z: perturbation.vz 
    };
    this._tick = initialTick;
    this._temporalSeed = seed;
  }
  
  private computeTemporalPerturbation(seed: number, scale: number): {
    u: number; v: number; w: number;
    vx: number; vy: number; vz: number;
  } {
    const hash = (n: number) => {
      let x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    
    return {
      u: (hash(seed) - 0.5) * scale * 2,
      v: (hash(seed * 2.718) - 0.5) * scale * 2,
      w: (hash(seed * 3.141) - 0.5) * scale * 2,
      vx: (hash(seed * 1.618) - 0.5) * scale * 0.1,
      vy: (hash(seed * 2.236) - 0.5) * scale * 0.1,
      vz: (hash(seed * 1.414) - 0.5) * scale * 0.1,
    };
  }
  
  getPosition(): ManifoldCoordinate {
    return { ...this._position };
  }
  
  getVelocity(): Vector3D {
    return { ...this._velocity };
  }
  
  getTick(): GlobalTick {
    return this._tick;
  }
  
  getState() {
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
  
  getTemporalSeed(): number {
    return this._temporalSeed;
  }
  
  computeAcceleration(): Vector3D {
    return this.metricField.computeGeodesicAcceleration(this._position, this._velocity);
  }
  
  computeWarpFactor(): number {
    return this.metricField.computeWarpFactor(this._position);
  }
  
  computeDensity(): number {
    return this.densityField.computeDensity(this._position);
  }
  
  computeCurvature(): number {
    return this.metricField.computeScalarCurvature(this._position);
  }
  
  step(tick: GlobalTick): GeodesicStepResult {
    const fromPosition = { ...this._position };
    const dt = this.config.dt;
    
    const a_n = this.metricField.computeGeodesicAcceleration(this._position, this._velocity);
    const v_half = addVectors(this._velocity, scaleVector(a_n, dt / 2));
    
    let newPosition = addVectorToCoordinate(this._position, v_half, dt);
    newPosition = clampCoordinate(newPosition);
    
    const a_n1 = this.metricField.computeGeodesicAcceleration(newPosition, v_half);
    let newVelocity = addVectors(v_half, scaleVector(a_n1, dt / 2));
    
    newVelocity = scaleVector(newVelocity, this.config.damping);
    
    const speed = vectorMagnitude(newVelocity);
    if (speed > this.config.maxVelocity) {
      newVelocity = scaleVector(normalizeVector(newVelocity), this.config.maxVelocity);
    }
    
    const properDistance = this.metricField.computeProperDistance(fromPosition, newPosition);
    const warpFactor = this.metricField.computeWarpFactor(newPosition);
    const curvature = Math.abs(this.metricField.computeScalarCurvature(newPosition));
    const energyCost = properDistance * this.config.metabolicCostPerDistance * (1 + curvature);
    
    this._position = newPosition;
    this._velocity = newVelocity;
    this._tick = tick;
    
    this._totalDistance += properDistance;
    this._totalEnergyCost += energyCost;
    this._stepCount++;
    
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
  
  stepMultiple(startTick: GlobalTick, count: number): GeodesicStepResult[] {
    const results: GeodesicStepResult[] = [];
    for (let i = 0; i < count; i++) {
      const tick = createGlobalTick(startTick + i + 1);
      results.push(this.step(tick));
    }
    return results;
  }
  
  applyStressEnergy(
    queryCoordinate: ManifoldCoordinate,
    queryMass: number,
    impactEnergy: number,
    queryId?: string
  ): { velocityChange: Vector3D; densityChange: number } {
    this.densityField.addMassPoint({
      position: queryCoordinate,
      mass: queryMass,
      id: queryId,
      source: 'QUERY',
    });
    
    const direction: Vector3D = {
      x: queryCoordinate.u - this._position.u,
      y: queryCoordinate.v - this._position.v,
      z: queryCoordinate.w - this._position.w,
    };
    const dist = vectorMagnitude(direction);
    
    if (dist < 1e-10) {
      return { velocityChange: zeroVector(), densityChange: queryMass };
    }
    
    const normalizedDir = scaleVector(direction, 1 / dist);
    const gamma = 0.1;
    const impulseMagnitude = gamma * impactEnergy / this.config.adamMass;
    const velocityChange = scaleVector(normalizedDir, impulseMagnitude);
    
    this._velocity = addVectors(this._velocity, velocityChange);
    
    const speed = vectorMagnitude(this._velocity);
    if (speed > this.config.maxVelocity) {
      this._velocity = scaleVector(normalizeVector(this._velocity), this.config.maxVelocity);
    }
    
    return { velocityChange, densityChange: queryMass };
  }
  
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
  
  addMassPoint(point: MassPoint): void {
    this.densityField.addMassPoint(point);
  }
  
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
  
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this._position = clampCoordinate(position);
    this._tick = tick;
  }
  
  setVelocity(velocity: Vector3D): void {
    const speed = vectorMagnitude(velocity);
    if (speed > this.config.maxVelocity) {
      this._velocity = scaleVector(normalizeVector(velocity), this.config.maxVelocity);
    } else {
      this._velocity = velocity;
    }
  }
  
  getTelemetry(): {
    position: ManifoldCoordinate;
    velocity: Vector3D;
    tick: GlobalTick;
    totalDistance: number;
    totalEnergyCost: number;
    stepCount: number;
    warpFactor: number;
    density: number;
    curvature: number;
  } {
    return {
      position: this._position,
      velocity: this._velocity,
      tick: this._tick,
      totalDistance: this._totalDistance,
      totalEnergyCost: this._totalEnergyCost,
      stepCount: this._stepCount,
      warpFactor: this.computeWarpFactor(),
      density: this.computeDensity(),
      curvature: this.computeCurvature(),
    };
  }
  
  predictTrajectory(steps: number): ManifoldCoordinate[] {
    const savedPosition = { ...this._position };
    const savedVelocity = { ...this._velocity };
    const savedTick = this._tick;
    
    const trajectory: ManifoldCoordinate[] = [savedPosition];
    
    for (let i = 0; i < steps; i++) {
      const result = this.step(createGlobalTick(savedTick + i + 1));
      trajectory.push(result.to);
    }
    
    this._position = savedPosition;
    this._velocity = savedVelocity;
    this._tick = savedTick;
    
    return trajectory;
  }
  
  findNearestAttractor(): { position: ManifoldCoordinate; distance: number; density: number } | null {
    const maxima = this.densityField.findDensityMaxima(50, 30, 0.02);
    
    if (maxima.length === 0) return null;
    
    let nearest = maxima[0];
    let minDist = Infinity;
    
    for (const max of maxima) {
      const du = max.u - this._position.u;
      const dv = max.v - this._position.v;
      const dw = max.w - this._position.w;
      const dist = Math.sqrt(du * du + dv * dv + dw * dw);
      
      if (dist < minDist) {
        minDist = dist;
        nearest = max;
      }
    }
    
    return {
      position: nearest,
      distance: minDist,
      density: this.densityField.computeDensity(nearest),
    };
  }
}

export function createEinsteinGeodesicEngine(
  initialTick: GlobalTick,
  config?: Partial<EinsteinGeodesicConfig>,
  initialMasses?: MassPoint[]
): EinsteinGeodesicEngine {
  return new EinsteinGeodesicEngine(initialTick, config, initialMasses);
}

export function createBabelSectorMasses(): MassPoint[] {
  return [
    { position: { u: 0, v: 0, w: 0 }, mass: 15.0, id: 'ORIGIN', source: 'SECTOR' },
    { position: { u: 0.9, v: 0, w: 0 }, mass: 10.0, id: 'GOVERNANCE', source: 'SECTOR' },
    { position: { u: -0.9, v: 0, w: 0 }, mass: 8.0, id: 'SENSORY', source: 'SECTOR' },
    { position: { u: 0, v: 0.9, w: 0 }, mass: 8.0, id: 'MEMORY', source: 'SECTOR' },
    { position: { u: 0, v: -0.9, w: 0 }, mass: 7.0, id: 'MOTOR', source: 'SECTOR' },
    { position: { u: 0, v: 0, w: 0.9 }, mass: 9.0, id: 'INTEGRITY', source: 'SECTOR' },
    { position: { u: 0, v: 0, w: -0.9 }, mass: 6.0, id: 'METABOLIC', source: 'SECTOR' },
    { position: { u: 0.8, v: 0.8, w: 0 }, mass: 12.0, id: 'TRUTH', source: 'SECTOR' },
  ];
}
