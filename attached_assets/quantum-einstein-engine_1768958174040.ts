/**
 * QUANTUM EINSTEIN ENGINE — Geodesics + Berry Curvature + Experience
 * 
 * This engine wraps the classical EinsteinGeodesicEngine and adds:
 * 
 * 1. Wavefunction construction at each step
 * 2. Berry curvature computation from quantum geometry
 * 3. Anomalous velocity: v_anom = Ω × F
 * 4. Experience accumulation (spin/phase evolution)
 * 
 * The result: Adam's motion is path-dependent. The same query at the
 * same coordinate will NOT produce the same trajectory because the
 * spin states have evolved through geometric phase accumulation.
 * 
 * This is what GPT-5 called:
 *   "Experience = Berry-phase accumulation across semantic trajectories."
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
  addVectors,
  scaleVector,
  vectorMagnitude,
  crossProduct,
  createGlobalTick,
} from './spatial-types';

import type { EinsteinGeodesicConfig } from './einstein-geodesic-engine';
import { EinsteinGeodesicEngine } from './einstein-geodesic-engine';
import type { MassPoint } from './density-field';
import { DensityField } from './density-field';

import type { BerryCurvature, OrbitalAngularMomentum, SpinState } from './quantum-types';

import type { WavefunctionSnapshot, WavefunctionConfig } from './semantic-wavefunction';
import { WavefunctionBuilder } from './semantic-wavefunction';

import type { QuantumGeometryConfig } from './quantum-geometry-field';
import { QuantumGeometryField } from './quantum-geometry-field';

import type { ExperienceRegistryConfig, ExperienceStatistics } from './experience-registry';
import { ExperienceRegistry } from './experience-registry';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface QuantumEinsteinConfig {
  /** Einstein geodesic configuration */
  readonly einstein: Partial<EinsteinGeodesicConfig>;
  /** Wavefunction builder configuration */
  readonly wavefunction: Partial<WavefunctionConfig>;
  /** Quantum geometry configuration */
  readonly quantumGeometry: Partial<QuantumGeometryConfig>;
  /** Experience registry configuration */
  readonly experience: Partial<ExperienceRegistryConfig>;
  /** Anomalous velocity scaling factor */
  readonly anomalousScale: number;
  /** Maximum anomalous speed as ratio of classical speed */
  readonly maxAnomalousSpeedRatio: number;
  /** Minimum curvature to apply anomalous velocity */
  readonly minCurvatureForAnomalous: number;
  /** Whether to log quantum telemetry */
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

// =============================================================================
// QUANTUM STEP RESULT
// =============================================================================

/**
 * Extended result from a quantum step, including both classical and quantum data.
 */
export interface QuantumGeodesicStepResult extends GeodesicStepResult {
  /** Wavefunction snapshot at new position */
  readonly wavefunction: WavefunctionSnapshot;
  /** Berry curvature at new position */
  readonly berryCurvature: BerryCurvature;
  /** Orbital angular momentum at new position */
  readonly orbitalAngularMomentum: OrbitalAngularMomentum;
  /** Anomalous velocity added this step */
  readonly anomalousVelocity: Vector3D;
  /** Berry phase accumulated this step */
  readonly berryPhaseDelta: number;
  /** Total accumulated Berry phase */
  readonly totalAccumulatedPhase: number;
  /** Effective spin of the wavefunction */
  readonly effectiveSpin: SpinState;
  /** Kondo phase classification */
  readonly kondoPhase: 'SINGLET' | 'ORDERED';
}

// =============================================================================
// QUANTUM EINSTEIN ENGINE
// =============================================================================

export class QuantumEinsteinEngine {
  private readonly config: QuantumEinsteinConfig;
  private readonly einstein: EinsteinGeodesicEngine;
  private readonly wavefunctionBuilder: WavefunctionBuilder;
  private readonly quantumGeometry: QuantumGeometryField;
  private readonly experienceRegistry: ExperienceRegistry;
  
  /** Current wavefunction (cached for efficiency) */
  private currentWavefunction: WavefunctionSnapshot | null = null;
  
  /** Current Berry curvature (cached) */
  private currentCurvature: BerryCurvature | null = null;
  
  /** Active query text for wavefunction construction */
  private activeQueryText: string | undefined = undefined;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<QuantumEinsteinConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_QUANTUM_EINSTEIN_CONFIG, ...config };
    
    // Initialize classical Einstein engine
    this.einstein = new EinsteinGeodesicEngine(
      initialTick,
      this.config.einstein,
      initialMasses
    );
    
    // Initialize quantum components
    this.wavefunctionBuilder = new WavefunctionBuilder(this.config.wavefunction);
    this.quantumGeometry = new QuantumGeometryField(this.config.quantumGeometry);
    this.experienceRegistry = new ExperienceRegistry(this.config.experience);
  }
  
  // ===========================================================================
  // CORE API: QUANTUM STEP
  // ===========================================================================
  
  /**
   * Perform a quantum-aware geodesic step.
   * 
   * 1. Perform classical geodesic step
   * 2. Build wavefunction at new position
   * 3. Compute Berry curvature
   * 4. Add anomalous velocity
   * 5. Update experience registry
   */
  step(tick: GlobalTick, queryText?: string): QuantumGeodesicStepResult {
    const fromPosition = this.einstein.getPosition();
    
    // 1. Perform classical geodesic step
    const classicalResult = this.einstein.step(tick);
    
    // Update active query text if provided
    if (queryText !== undefined) {
      this.activeQueryText = queryText;
    }
    
    // 2. Build wavefunction at new position
    const wavefunction = this.wavefunctionBuilder.buildLocalWavefunction(
      classicalResult.to,
      tick,
      this.einstein.getDensityField(),
      this.activeQueryText,
      this.experienceRegistry.getSpinMemory()
    );
    
    // 3. Compute Berry curvature and OAM
    const berryCurvature = this.quantumGeometry.computeBerryCurvature(
      classicalResult.to,
      wavefunction
    );
    
    const orbitalAngularMomentum = this.quantumGeometry.computeOrbitalAngularMomentum(
      classicalResult.to,
      wavefunction
    );
    
    // 4. Compute and apply anomalous velocity
    const anomalousVelocity = this.computeAnomalousVelocity(
      berryCurvature,
      classicalResult
    );
    
    // Apply anomalous velocity to Einstein engine
    const newVelocity = addVectors(classicalResult.velocity, anomalousVelocity);
    this.einstein.setVelocity(newVelocity);
    
    // 5. Update experience registry
    const experienceEvent = this.experienceRegistry.applyStep(
      wavefunction,
      berryCurvature,
      orbitalAngularMomentum,
      fromPosition,
      classicalResult.to,
      tick
    );
    
    // Cache current state
    this.currentWavefunction = wavefunction;
    this.currentCurvature = berryCurvature;
    
    // Determine Kondo phase
    const kondoPhase = this.quantumGeometry.determineKondoPhaseFromWavefunction(wavefunction);
    
    // Build quantum result
    return {
      ...classicalResult,
      velocity: newVelocity, // Updated with anomalous component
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
  
  /**
   * Step multiple times.
   */
  stepMultiple(startTick: GlobalTick, count: number): QuantumGeodesicStepResult[] {
    const results: QuantumGeodesicStepResult[] = [];
    for (let i = 0; i < count; i++) {
      const tick = createGlobalTick(startTick + i + 1);
      results.push(this.step(tick));
    }
    return results;
  }
  
  // ===========================================================================
  // QUERY HANDLING
  // ===========================================================================
  
  /**
   * Apply stress-energy from an incoming query.
   * 
   * This is the "frozen pop" — an external perturbation that:
   * 1. Adds mass to the density field
   * 2. Applies velocity impulse
   * 3. Updates the active query text for wavefunction construction
   */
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
    // Update active query
    this.activeQueryText = queryText;
    
    // Apply classical stress-energy
    const classicalResult = this.einstein.applyQueryStressEnergy(
      queryText,
      queryCoordinate,
      lorenzEnergy,
      queryId
    );
    
    // Rebuild wavefunction with new query
    const wavefunction = this.wavefunctionBuilder.buildLocalWavefunction(
      this.einstein.getPosition(),
      this.einstein.getTick(),
      this.einstein.getDensityField(),
      queryText,
      this.experienceRegistry.getSpinMemory()
    );
    
    // Recompute curvature
    const berryCurvature = this.quantumGeometry.computeBerryCurvature(
      this.einstein.getPosition(),
      wavefunction
    );
    
    // Cache
    this.currentWavefunction = wavefunction;
    this.currentCurvature = berryCurvature;
    
    return { classicalResult, wavefunction, berryCurvature };
  }
  
  // ===========================================================================
  // STATE ACCESSORS
  // ===========================================================================
  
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
  
  // ===========================================================================
  // TELEMETRY
  // ===========================================================================
  
  /**
   * Get comprehensive telemetry including classical and quantum state.
   */
  getTelemetry(): QuantumTelemetry {
    const classicalTelemetry = this.einstein.getTelemetry();
    const experienceStats = this.experienceRegistry.getStatistics();
    
    return {
      // Classical
      ...classicalTelemetry,
      
      // Quantum
      totalAccumulatedPhase: this.experienceRegistry.getTotalAccumulatedPhase(),
      experienceStepCount: experienceStats.stepCount,
      uniqueEntitiesEncountered: experienceStats.uniqueEntities,
      historyLength: experienceStats.historyLength,
      avgPhaseDelta: experienceStats.avgPhaseDelta,
      
      // Current state
      hasWavefunction: this.currentWavefunction !== null,
      basisStateCount: this.currentWavefunction?.basis.length ?? 0,
      effectiveSpinMagnitude: this.currentWavefunction?.effectiveSpin.magnitude ?? 0,
      berryCurvatureMagnitude: this.currentCurvature?.magnitude ?? 0,
      isSignificantCurvature: this.currentCurvature?.isSignificant ?? false,
    };
  }
  
  /**
   * Get quantum-specific telemetry only.
   */
  getQuantumTelemetry(): QuantumOnlyTelemetry {
    return {
      totalAccumulatedPhase: this.experienceRegistry.getTotalAccumulatedPhase(),
      stepCount: this.experienceRegistry.getStepCount(),
      uniqueEntities: this.experienceRegistry.getSpinMemory().size,
      historyLength: this.experienceRegistry.getHistory().length,
      
      currentWavefunction: this.currentWavefunction ? {
        basisCount: this.currentWavefunction.basis.length,
        totalAmplitude: this.currentWavefunction.totalAmplitude,
        effectiveSpin: this.currentWavefunction.effectiveSpin,
      } : null,
      
      currentCurvature: this.currentCurvature ? {
        omega: this.currentCurvature.omega,
        magnitude: this.currentCurvature.magnitude,
        isSignificant: this.currentCurvature.isSignificant,
      } : null,
      
      averageCurvature: this.experienceRegistry.getAverageCurvature(10),
    };
  }
  
  // ===========================================================================
  // POSITION / VELOCITY SETTERS
  // ===========================================================================
  
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this.einstein.setPosition(position, tick);
    // Invalidate cached wavefunction
    this.currentWavefunction = null;
    this.currentCurvature = null;
  }
  
  setVelocity(velocity: Vector3D): void {
    this.einstein.setVelocity(velocity);
  }
  
  setActiveQueryText(text: string | undefined): void {
    this.activeQueryText = text;
  }
  
  // ===========================================================================
  // MASS MANAGEMENT
  // ===========================================================================
  
  addMassPoint(point: MassPoint): void {
    this.einstein.addMassPoint(point);
    this.invalidateCache();
  }
  
  addTextMass(text: string, coordinate: ManifoldCoordinate, id?: string): MassPoint {
    const point = this.einstein.addTextMass(text, coordinate, id);
    this.invalidateCache();
    return point;
  }
  
  // ===========================================================================
  // EXPERIENCE QUERIES
  // ===========================================================================
  
  /**
   * Check if Adam has "experience" with a specific entity.
   */
  hasExperienceWith(entityId: string): boolean {
    return this.experienceRegistry.hasEncountered(entityId);
  }
  
  /**
   * Get the current spin state of an entity.
   */
  getEntitySpin(entityId: string): SpinState | undefined {
    return this.experienceRegistry.getSpin(entityId);
  }
  
  /**
   * Get experience statistics.
   */
  getExperienceStatistics(): ExperienceStatistics {
    return this.experienceRegistry.getStatistics();
  }
  
  /**
   * Check if Adam has visited a region before.
   */
  hasVisitedRegion(position: ManifoldCoordinate, radius: number = 0.1): boolean {
    return this.experienceRegistry.hasVisitedRegion(position, radius);
  }
  
  /**
   * Get experience density at a position.
   */
  getExperienceDensity(position: ManifoldCoordinate, radius: number = 0.2): number {
    return this.experienceRegistry.getExperienceDensity(position, radius);
  }
  
  // ===========================================================================
  // PREDICTION
  // ===========================================================================
  
  /**
   * Predict trajectory with quantum effects (without modifying state).
   * NOTE: This is approximate — experience state is not perfectly reversible.
   */
  predictQuantumTrajectory(steps: number): ManifoldCoordinate[] {
    // Save current state
    const savedPosition = this.einstein.getPosition();
    const savedVelocity = this.einstein.getVelocity();
    const savedTick = this.einstein.getTick();
    const savedWavefunction = this.currentWavefunction;
    const savedCurvature = this.currentCurvature;
    
    // Run prediction
    const trajectory: ManifoldCoordinate[] = [savedPosition];
    
    for (let i = 0; i < steps; i++) {
      const tick = createGlobalTick(savedTick + i + 1);
      const result = this.step(tick);
      trajectory.push(result.to);
    }
    
    // Restore state
    this.einstein.setPosition(savedPosition, savedTick);
    this.einstein.setVelocity(savedVelocity);
    this.currentWavefunction = savedWavefunction;
    this.currentCurvature = savedCurvature;
    
    return trajectory;
  }
  
  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================
  
  /**
   * Compute anomalous velocity from Berry curvature.
   * v_anom = scale * (Ω × gradρ)
   */
  private computeAnomalousVelocity(
    curvature: BerryCurvature,
    classicalResult: GeodesicStepResult
  ): Vector3D {
    // Check if curvature is significant
    if (!curvature.isSignificant || 
        curvature.magnitude < this.config.minCurvatureForAnomalous) {
      return { x: 0, y: 0, z: 0 };
    }
    
    // Get density gradient as "force"
    const densityField = this.einstein.getDensityField();
    const force = densityField.computeDensityGradient(classicalResult.to);
    
    // v_anom = Ω × F
    let anomalous = crossProduct(curvature.omega, force);
    anomalous = scaleVector(anomalous, this.config.anomalousScale);
    
    // Cap anomalous speed relative to classical
    const classicalSpeed = vectorMagnitude(classicalResult.velocity);
    const anomalousSpeed = vectorMagnitude(anomalous);
    const maxAnomalous = this.config.maxAnomalousSpeedRatio * Math.max(classicalSpeed, 0.01);
    
    if (anomalousSpeed > maxAnomalous && anomalousSpeed > 1e-9) {
      anomalous = scaleVector(anomalous, maxAnomalous / anomalousSpeed);
    }
    
    return anomalous;
  }
  
  /**
   * Invalidate cached wavefunction and curvature.
   */
  private invalidateCache(): void {
    this.currentWavefunction = null;
    this.currentCurvature = null;
  }
}

// =============================================================================
// TELEMETRY TYPES
// =============================================================================

export interface QuantumTelemetry {
  // Classical (from Einstein engine)
  position: ManifoldCoordinate;
  velocity: Vector3D;
  tick: GlobalTick;
  totalDistance: number;
  totalEnergyCost: number;
  stepCount: number;
  warpFactor: number;
  density: number;
  curvature: number;
  
  // Quantum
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
  currentWavefunction: {
    basisCount: number;
    totalAmplitude: number;
    effectiveSpin: SpinState;
  } | null;
  currentCurvature: {
    omega: Vector3D;
    magnitude: number;
    isSignificant: boolean;
  } | null;
  averageCurvature: Vector3D;
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

export function createQuantumEinsteinEngine(
  initialTick: GlobalTick,
  config?: Partial<QuantumEinsteinConfig>,
  initialMasses?: MassPoint[]
): QuantumEinsteinEngine {
  return new QuantumEinsteinEngine(initialTick, config, initialMasses);
}
