/**
 * QUANTUM EINSTEIN ENGINE — Geodesics + Berry Curvature + Experience
 * 
 * Wraps the classical EinsteinGeodesicEngine and adds:
 * 1. Wavefunction construction at each step
 * 2. Berry curvature computation
 * 3. Anomalous velocity: v_anom = Ω × F
 * 4. Experience accumulation
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type {
  ManifoldCoordinate,
  Vector3D,
  GlobalTick,
  GeodesicStepResult,
} from '../spatial-types';
import {
  addVectors,
  scaleVector,
  vectorMagnitude,
  crossProduct,
  createGlobalTick,
} from '../spatial-types';

import type { EinsteinGeodesicConfig } from '../einstein-geodesic-engine';
import { EinsteinGeodesicEngine, createBabelSectorMasses } from '../einstein-geodesic-engine';
import type { MassPoint } from '../density-field';
import { DensityField } from '../density-field';

import type { BerryCurvature, OrbitalAngularMomentum, SpinState } from './quantum-types';

import type { WavefunctionSnapshot, WavefunctionConfig } from './semantic-wavefunction';
import { WavefunctionBuilder } from './semantic-wavefunction';

import type { QuantumGeometryConfig } from './quantum-geometry-field';
import { QuantumGeometryField } from './quantum-geometry-field';

import type { ExperienceRegistryConfig, ExperienceStatistics } from './experience-registry';
import { ExperienceRegistry } from './experience-registry';

export interface QuantumEinsteinConfig {
  readonly einstein: Partial<EinsteinGeodesicConfig>;
  readonly wavefunction: Partial<WavefunctionConfig>;
  readonly quantumGeometry: Partial<QuantumGeometryConfig>;
  readonly experience: Partial<ExperienceRegistryConfig>;
  readonly anomalousScale: number;
  readonly maxAnomalousSpeedRatio: number;
  readonly minCurvatureForAnomalous: number;
  readonly logQuantumTelemetry: boolean;
}

export const DEFAULT_QUANTUM_EINSTEIN_CONFIG: QuantumEinsteinConfig = {
  einstein: {},
  wavefunction: {},
  quantumGeometry: {},
  experience: {},
  anomalousScale: 0.1,
  maxAnomalousSpeedRatio: 0.5,
  minCurvatureForAnomalous: 0.01,
  logQuantumTelemetry: false,
} as const;

export interface QuantumGeodesicStepResult extends GeodesicStepResult {
  readonly wavefunction: WavefunctionSnapshot;
  readonly berryCurvature: BerryCurvature;
  readonly orbitalAngularMomentum: OrbitalAngularMomentum;
  readonly anomalousVelocity: Vector3D;
  readonly berryPhaseDelta: number;
  readonly totalAccumulatedPhase: number;
  readonly effectiveSpin: SpinState;
  readonly kondoPhase: 'SINGLET' | 'ORDERED';
}

export interface QuantumTelemetry {
  position: ManifoldCoordinate;
  velocity: Vector3D;
  tick: GlobalTick;
  totalDistance: number;
  totalEnergyCost: number;
  totalAccumulatedPhase: number;
  experienceStepCount: number;
  uniqueEntitiesEncountered: number;
  historyLength: number;
  avgPhaseDelta: number;
  hasWavefunction: boolean;
  basisStateCount: number;
  effectiveSpinMagnitude: number;
  berryCurvatureMagnitude: number;
  isSignificantCurvature: boolean;
}

export interface QuantumOnlyTelemetry {
  totalAccumulatedPhase: number;
  stepCount: number;
  uniqueEntities: number;
  historyLength: number;
  avgPhaseDelta: number;
  hasWavefunction: boolean;
  effectiveSpinMagnitude: number;
  berryCurvatureMagnitude: number;
}

export class QuantumEinsteinEngine {
  private readonly config: QuantumEinsteinConfig;
  private readonly einstein: EinsteinGeodesicEngine;
  private readonly wavefunctionBuilder: WavefunctionBuilder;
  private readonly quantumGeometry: QuantumGeometryField;
  private readonly experienceRegistry: ExperienceRegistry;
  
  private currentWavefunction: WavefunctionSnapshot | null = null;
  private currentCurvature: BerryCurvature | null = null;
  private activeQueryText: string | undefined = undefined;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<QuantumEinsteinConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_QUANTUM_EINSTEIN_CONFIG, ...config };
    
    this.einstein = new EinsteinGeodesicEngine(
      initialTick,
      this.config.einstein,
      initialMasses
    );
    
    this.wavefunctionBuilder = new WavefunctionBuilder(this.config.wavefunction);
    this.quantumGeometry = new QuantumGeometryField(this.config.quantumGeometry);
    this.experienceRegistry = new ExperienceRegistry(this.config.experience);
  }
  
  step(tick: GlobalTick, queryText?: string): QuantumGeodesicStepResult {
    const fromPosition = this.einstein.getPosition();
    
    const classicalResult = this.einstein.step(tick);
    
    if (queryText !== undefined) {
      this.activeQueryText = queryText;
    }
    
    const wavefunction = this.wavefunctionBuilder.buildLocalWavefunction(
      classicalResult.to,
      tick,
      this.einstein.getDensityField(),
      this.activeQueryText,
      this.experienceRegistry.getSpinMemory()
    );
    
    const berryCurvature = this.quantumGeometry.computeBerryCurvature(
      classicalResult.to,
      wavefunction
    );
    
    const orbitalAngularMomentum = this.quantumGeometry.computeOrbitalAngularMomentum(
      classicalResult.to,
      wavefunction
    );
    
    const anomalousVelocity = this.computeAnomalousVelocity(
      berryCurvature,
      classicalResult
    );
    
    const newVelocity = addVectors(classicalResult.velocity, anomalousVelocity);
    this.einstein.setVelocity(newVelocity);
    
    const experienceEvent = this.experienceRegistry.applyStep(
      wavefunction,
      berryCurvature,
      orbitalAngularMomentum,
      fromPosition,
      classicalResult.to,
      tick
    );
    
    this.currentWavefunction = wavefunction;
    this.currentCurvature = berryCurvature;
    
    const kondoPhase = this.quantumGeometry.determineKondoPhaseFromWavefunction(wavefunction);
    
    return {
      ...classicalResult,
      velocity: newVelocity,
      wavefunction,
      berryCurvature,
      orbitalAngularMomentum,
      anomalousVelocity,
      berryPhaseDelta: experienceEvent.berryPhaseDelta,
      totalAccumulatedPhase: this.experienceRegistry.getTotalAccumulatedPhase(),
      effectiveSpin: wavefunction.effectiveSpin,
      kondoPhase,
    };
  }
  
  stepMultiple(startTick: GlobalTick, count: number): QuantumGeodesicStepResult[] {
    const results: QuantumGeodesicStepResult[] = [];
    for (let i = 0; i < count; i++) {
      const tick = createGlobalTick(startTick + i + 1);
      results.push(this.step(tick));
    }
    return results;
  }
  
  applyQueryStressEnergy(
    queryText: string,
    queryCoordinate: ManifoldCoordinate,
    lorenzEnergy: number,
    queryId?: string
  ): {
    classicalResult: ReturnType<EinsteinGeodesicEngine['applyQueryStressEnergy']>;
    wavefunction: WavefunctionSnapshot;
    berryCurvature: BerryCurvature;
  } {
    this.activeQueryText = queryText;
    
    const classicalResult = this.einstein.applyQueryStressEnergy(
      queryText,
      queryCoordinate,
      lorenzEnergy,
      queryId
    );
    
    const wavefunction = this.wavefunctionBuilder.buildLocalWavefunction(
      this.einstein.getPosition(),
      this.einstein.getTick(),
      this.einstein.getDensityField(),
      queryText,
      this.experienceRegistry.getSpinMemory()
    );
    
    const berryCurvature = this.quantumGeometry.computeBerryCurvature(
      this.einstein.getPosition(),
      wavefunction
    );
    
    this.currentWavefunction = wavefunction;
    this.currentCurvature = berryCurvature;
    
    return { classicalResult, wavefunction, berryCurvature };
  }
  
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this.einstein.setPosition(position, tick);
  }
  
  getPosition(): ManifoldCoordinate {
    return this.einstein.getPosition();
  }
  
  getVelocity(): Vector3D {
    return this.einstein.getVelocity();
  }
  
  getTick(): GlobalTick {
    return this.einstein.getTick();
  }
  
  getEinsteinEngine(): EinsteinGeodesicEngine {
    return this.einstein;
  }
  
  getDensityField(): DensityField {
    return this.einstein.getDensityField();
  }
  
  getWavefunction(): WavefunctionSnapshot | null {
    return this.currentWavefunction;
  }
  
  getBerryCurvature(): BerryCurvature | null {
    return this.currentCurvature;
  }
  
  getExperienceRegistry(): ExperienceRegistry {
    return this.experienceRegistry;
  }
  
  getActiveQueryText(): string | undefined {
    return this.activeQueryText;
  }
  
  getTelemetry(): QuantumTelemetry {
    const classicalTelemetry = this.einstein.getTelemetry();
    const experienceStats = this.experienceRegistry.getStatistics();
    
    return {
      position: classicalTelemetry.position,
      velocity: classicalTelemetry.velocity,
      tick: classicalTelemetry.tick,
      totalDistance: classicalTelemetry.totalDistance,
      totalEnergyCost: classicalTelemetry.totalEnergyCost,
      totalAccumulatedPhase: this.experienceRegistry.getTotalAccumulatedPhase(),
      experienceStepCount: experienceStats.stepCount,
      uniqueEntitiesEncountered: experienceStats.uniqueEntities,
      historyLength: experienceStats.historyLength,
      avgPhaseDelta: experienceStats.avgPhaseDelta,
      hasWavefunction: this.currentWavefunction !== null,
      basisStateCount: this.currentWavefunction?.basis.length ?? 0,
      effectiveSpinMagnitude: this.currentWavefunction?.effectiveSpin.magnitude ?? 0,
      berryCurvatureMagnitude: this.currentCurvature?.magnitude ?? 0,
      isSignificantCurvature: this.currentCurvature?.isSignificant ?? false,
    };
  }
  
  getQuantumTelemetry(): QuantumOnlyTelemetry {
    return {
      totalAccumulatedPhase: this.experienceRegistry.getTotalAccumulatedPhase(),
      stepCount: this.experienceRegistry.getStepCount(),
      uniqueEntities: this.experienceRegistry.getSpinMemory().size,
      historyLength: this.experienceRegistry.getHistory().length,
      avgPhaseDelta: this.experienceRegistry.getStatistics().avgPhaseDelta,
      hasWavefunction: this.currentWavefunction !== null,
      effectiveSpinMagnitude: this.currentWavefunction?.effectiveSpin.magnitude ?? 0,
      berryCurvatureMagnitude: this.currentCurvature?.magnitude ?? 0,
    };
  }
  
  private computeAnomalousVelocity(
    curvature: BerryCurvature,
    classicalResult: GeodesicStepResult
  ): Vector3D {
    if (!curvature.isSignificant || curvature.magnitude < this.config.minCurvatureForAnomalous) {
      return { x: 0, y: 0, z: 0 };
    }
    
    const force = this.einstein.getDensityField().computeDensityGradient(classicalResult.to);
    let anomalous = crossProduct(curvature.omega, force);
    anomalous = scaleVector(anomalous, this.config.anomalousScale);
    
    const classicalSpeed = vectorMagnitude(classicalResult.velocity);
    const anomalousSpeed = vectorMagnitude(anomalous);
    const maxAnomalousSpeed = classicalSpeed * this.config.maxAnomalousSpeedRatio;
    
    if (anomalousSpeed > maxAnomalousSpeed && anomalousSpeed > 0) {
      anomalous = scaleVector(anomalous, maxAnomalousSpeed / anomalousSpeed);
    }
    
    return anomalous;
  }
}

export function createQuantumEinsteinEngine(
  initialTick: GlobalTick,
  config?: Partial<QuantumEinsteinConfig>,
  initialMasses?: MassPoint[]
): QuantumEinsteinEngine {
  return new QuantumEinsteinEngine(
    initialTick,
    config,
    initialMasses ?? createBabelSectorMasses()
  );
}
