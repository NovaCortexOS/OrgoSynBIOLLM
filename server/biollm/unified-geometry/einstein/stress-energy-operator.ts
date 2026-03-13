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
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import { zeroVector, addVectors, scaleVector, vectorMagnitude } from './spatial-types';
import { computeStringMass, getMassStatistics } from './letter-mass';
import type { MassPoint } from './density-field';

export interface LorenzState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly t: GlobalTick;
  readonly alpha: number;
}

export interface StressEnergyConfig {
  readonly lorenzAlphaX: number;
  readonly lorenzAlphaY: number;
  readonly lorenzAlphaZ: number;
  readonly lorenzEnergyRef: number;
  readonly sigmoidSteepness: number;
  readonly energyScale: number;
  readonly impulseCoupling: number;
  readonly querySigma: number;
  readonly queryDecayRate: number;
  readonly atpKineticCoeff: number;
  readonly atpCurvatureCoeff: number;
}

export const DEFAULT_STRESS_ENERGY_CONFIG: StressEnergyConfig = {
  lorenzAlphaX: 1.0,
  lorenzAlphaY: 1.0,
  lorenzAlphaZ: 1.0,
  lorenzEnergyRef: 500,
  sigmoidSteepness: 0.005,
  energyScale: 1.0,
  impulseCoupling: 0.1,
  querySigma: 0.2,
  queryDecayRate: 0.001,
  atpKineticCoeff: 0.5,
  atpCurvatureCoeff: 0.1,
} as const;

export interface IncomingQuery {
  readonly text: string;
  readonly coordinate: ManifoldCoordinate;
  readonly id: string;
  readonly tick: GlobalTick;
  readonly salience?: number;
  readonly priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}

export interface StressEnergyResult {
  readonly query: IncomingQuery;
  readonly massPoint: MassPoint;
  readonly velocityChange: Vector3D;
  readonly impactEnergy: number;
  readonly lorenzEnergy: number;
  readonly lorenzFactor: number;
  readonly queryFactor: number;
  readonly atpCost: number;
  readonly atpKinetic: number;
  readonly atpCurvature: number;
}

export class StressEnergyOperator {
  private readonly config: StressEnergyConfig;
  
  constructor(config: Partial<StressEnergyConfig> = {}) {
    this.config = { ...DEFAULT_STRESS_ENERGY_CONFIG, ...config };
  }
  
  computeLorenzEnergy(lorenz: LorenzState): number {
    const { lorenzAlphaX, lorenzAlphaY, lorenzAlphaZ } = this.config;
    return 0.5 * (
      lorenzAlphaX * lorenz.x * lorenz.x +
      lorenzAlphaY * lorenz.y * lorenz.y +
      lorenzAlphaZ * lorenz.z * lorenz.z
    );
  }
  
  computeLorenzFactor(lorenzEnergy: number): number {
    const { sigmoidSteepness: k, lorenzEnergyRef: E0 } = this.config;
    return 1 / (1 + Math.exp(-k * (lorenzEnergy - E0)));
  }
  
  computeQueryFactor(query: IncomingQuery): number {
    if (query.salience !== undefined) {
      return Math.max(0, Math.min(1, query.salience));
    }
    
    const stats = getMassStatistics(query.text);
    const densityFactor = Math.min(1, stats.density / 1.2);
    const lengthFactor = Math.min(1, Math.log(1 + stats.length) / Math.log(1000));
    
    const priorityMultiplier = {
      'LOW': 0.5,
      'NORMAL': 1.0,
      'HIGH': 1.5,
      'URGENT': 2.0,
    }[query.priority ?? 'NORMAL'];
    
    const rawFactor = densityFactor * 0.4 + lengthFactor * 0.6;
    const scaledFactor = rawFactor * priorityMultiplier;
    
    return Math.max(0, Math.min(1, scaledFactor));
  }
  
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
  
  computePerturbation(
    lorenz: LorenzState,
    query: IncomingQuery,
    adamPosition: ManifoldCoordinate,
    adamMass: number = 1.0,
    currentCurvature: number = 0
  ): StressEnergyResult {
    const { impactEnergy, lorenzEnergy, lorenzFactor, queryFactor } = 
      this.computeImpactEnergy(lorenz, query);
    
    const queryMass = computeStringMass(query.text);
    
    const massPoint: MassPoint = {
      position: query.coordinate,
      mass: queryMass,
      id: query.id,
      source: 'QUERY',
    };
    
    const velocityChange = this.computeVelocityImpulse(
      adamPosition,
      query.coordinate,
      impactEnergy,
      adamMass
    );
    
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
  
  computeVelocityImpulse(
    adamPosition: ManifoldCoordinate,
    queryPosition: ManifoldCoordinate,
    impactEnergy: number,
    adamMass: number
  ): Vector3D {
    const direction: Vector3D = {
      x: queryPosition.u - adamPosition.u,
      y: queryPosition.v - adamPosition.v,
      z: queryPosition.w - adamPosition.w,
    };
    
    const distance = vectorMagnitude(direction);
    
    if (distance < 1e-10) {
      return zeroVector();
    }
    
    const unitDirection = scaleVector(direction, 1 / distance);
    const impulseMagnitude = this.config.impulseCoupling * impactEnergy / adamMass;
    
    return scaleVector(unitDirection, impulseMagnitude);
  }
  
  computeATPCost(
    velocityChange: Vector3D,
    queryMass: number,
    currentCurvature: number,
    adamMass: number
  ): { total: number; kinetic: number; curvature: number } {
    const vMag = vectorMagnitude(velocityChange);
    const kinetic = this.config.atpKineticCoeff * adamMass * vMag * vMag;
    const curvature = this.config.atpCurvatureCoeff * queryMass * currentCurvature * currentCurvature;
    const total = kinetic + curvature;
    
    return { total, kinetic, curvature };
  }
}

export function createStressEnergyOperator(
  config?: Partial<StressEnergyConfig>
): StressEnergyOperator {
  return new StressEnergyOperator(config);
}

export function createIncomingQuery(
  text: string,
  coordinate: ManifoldCoordinate,
  tick: GlobalTick,
  options: { id?: string; salience?: number; priority?: IncomingQuery['priority'] } = {}
): IncomingQuery {
  return {
    text,
    coordinate,
    tick,
    id: options.id ?? `query_${tick}_${Math.random().toString(36).slice(2, 8)}`,
    salience: options.salience,
    priority: options.priority,
  };
}
