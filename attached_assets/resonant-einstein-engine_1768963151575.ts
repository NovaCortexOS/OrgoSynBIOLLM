/**
 * RESONANT EINSTEIN ENGINE — The Complete Unified Semantic Field Engine
 * 
 * THE THREE LAYERS:
 * 
 *   CLASSICAL (Einstein):    Mass → Density → Metric → Geodesic Motion
 *   QUANTUM (Berry):         Spin → Wavefunction → QGT → Anomalous Velocity
 *   TEMPORAL (Planck):       Frequency → Resonance → Fourier → Word-Groups
 * 
 * THE UNIFIED STRESS-ENERGY TENSOR:
 * 
 *   Tμν(semantic) = Tμν(mass) + Tμν(frequency) + Tμν(spin)
 * 
 *   • Mass curves SPACE — determines WHERE Adam can go
 *   • Frequency curves TIME — determines HOW FAST Adam moves
 *   • Spin curves PHASE — determines WHAT Adam experiences
 * 
 * THE DECODER:
 * 
 *   Adam's trajectory through oscillating letter-masses creates a chord.
 *   Word-groups emerge as stable harmonic bundles.
 *   The Fourier spectrum of the trajectory IS the output.
 * 
 * This is the complete BioLLM physics engine.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type {
  ManifoldCoordinate,
  Vector3D,
  GlobalTick,
} from './spatial-types';
import { createGlobalTick, vectorMagnitude } from './spatial-types';

import type { MassPoint, DensityField } from './density-field';

import type { 
  QuantumEinsteinConfig,
  QuantumGeodesicStepResult,
  QuantumTelemetry,
} from './quantum/quantum-einstein-engine';
import { 
  QuantumEinsteinEngine,
} from './quantum/quantum-einstein-engine';
import { createBabelSectorMasses } from './einstein-geodesic-engine';

import type { BerryCurvature } from './quantum/quantum-types';
import type { WavefunctionSnapshot } from './quantum/semantic-wavefunction';
import type { ExperienceRegistry } from './quantum/experience-registry';

import type { FrequencySpectrum } from './letter-frequency';
import { getLetterFrequencyOrDefault, computeStringFrequencySpectrum } from './letter-frequency';

import type { ResonanceResult, WordGroupResonance } from './resonance-field';
import { ResonanceField, analyzeWordResonance } from './resonance-field';

import type { 
  TrajectorySpectrum,
  DecodedWordGroup,
  DecodedOutput,
  FourierDecoderConfig,
} from './fourier-decoder';
import { FourierDecoder, createFourierDecoder } from './fourier-decoder';

import type { 
  FrequencyStressEnergy, 
  UnifiedStressEnergy,
  FrequencyStressEnergyConfig,
} from './frequency-stress-energy';
import { 
  FrequencyStressEnergyOperator,
  createFrequencyStressEnergyOperator,
} from './frequency-stress-energy';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface ResonantEinsteinConfig {
  readonly quantumEinstein: Partial<QuantumEinsteinConfig>;
  readonly fourierDecoder: Partial<FourierDecoderConfig>;
  readonly frequencyStressEnergy: Partial<FrequencyStressEnergyConfig>;
  readonly nearbyLetterRadius: number;
  readonly frequencyVelocityScale: number;
  readonly autoDecodeEnabled: boolean;
  readonly minTrajectoryForDecode: number;
  readonly logTelemetry: boolean;
}

export const DEFAULT_RESONANT_EINSTEIN_CONFIG: ResonantEinsteinConfig = {
  quantumEinstein: {},
  fourierDecoder: {},
  frequencyStressEnergy: {},
  nearbyLetterRadius: 0.5,
  frequencyVelocityScale: 0.05,
  autoDecodeEnabled: false,
  minTrajectoryForDecode: 10,
  logTelemetry: false,
} as const;

// =============================================================================
// RESULT TYPES
// =============================================================================

export interface ResonantGeodesicStepResult extends QuantumGeodesicStepResult {
  readonly encounteredFrequencies: readonly number[];
  readonly encounteredLetters: readonly string[];
  readonly localResonance: ResonanceResult;
  readonly frequencyStressEnergy: FrequencyStressEnergy;
  readonly unifiedStressEnergy: UnifiedStressEnergy;
  readonly temporalCurvature: number;
  readonly timeDilation: number;
  readonly trajectorySpectrum?: TrajectorySpectrum;
}

export interface ResonantTelemetry extends QuantumTelemetry {
  readonly totalFrequencyEncounters: number;
  readonly dominantFrequency: number;
  readonly resonanceScore: number;
  readonly trajectoryLength: number;
  readonly averageTemporalCurvature: number;
  readonly unifiedCouplingStrength: number;
}

// =============================================================================
// RESONANT EINSTEIN ENGINE
// =============================================================================

export class ResonantEinsteinEngine {
  private readonly config: ResonantEinsteinConfig;
  private readonly quantumEngine: QuantumEinsteinEngine;
  private readonly fourierDecoder: FourierDecoder;
  private readonly frequencyOperator: FrequencyStressEnergyOperator;
  private readonly resonanceField: ResonanceField;
  
  private totalFrequencyEncounters: number = 0;
  private temporalCurvatureHistory: number[] = [];
  private lastUnifiedStressEnergy: UnifiedStressEnergy | null = null;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<ResonantEinsteinConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_RESONANT_EINSTEIN_CONFIG, ...config };
    
    this.quantumEngine = new QuantumEinsteinEngine(
      initialTick,
      this.config.quantumEinstein,
      initialMasses.length > 0 ? initialMasses : createBabelSectorMasses()
    );
    
    this.fourierDecoder = createFourierDecoder(this.config.fourierDecoder);
    this.frequencyOperator = createFrequencyStressEnergyOperator(this.config.frequencyStressEnergy);
    this.resonanceField = new ResonanceField();
  }
  
  /**
   * Take a single step through the unified semantic field
   */
  step(tick: GlobalTick, queryText?: string): ResonantGeodesicStepResult {
    // 1. Execute quantum-einstein step (classical + quantum layers)
    const quantumResult = this.quantumEngine.step(tick, queryText);
    
    // 2. Get nearby letters for frequency analysis
    const nearbyLetters = this.getNearbyLetters(quantumResult.to);
    
    // 3. Compute frequency contributions
    const encounteredFrequencies = nearbyLetters.map(l => l.frequency);
    const encounteredLetterChars = nearbyLetters.map(l => l.char);
    
    // 4. Compute local resonance
    const localResonance = this.resonanceField.computeResonance(encounteredFrequencies);
    
    // 5. Compute frequency stress-energy
    const frequencyStressEnergy = this.frequencyOperator.computeAtPosition(
      quantumResult.to,
      nearbyLetters.map(l => ({
        char: l.char,
        distance: l.distance,
        direction: l.direction,
      }))
    );
    
    // 6. Compute unified stress-energy (all three layers)
    const unifiedStressEnergy = this.frequencyOperator.computeUnifiedStressEnergy(
      {
        energyDensity: quantumResult.geodesicAcceleration 
          ? vectorMagnitude(quantumResult.geodesicAcceleration) 
          : 0,
        momentumFlux: quantumResult.velocity,
        impactEnergy: quantumResult.atpCost ?? 0,
      },
      frequencyStressEnergy,
      {
        berryPhaseContribution: quantumResult.berryPhaseDelta,
        oamContribution: quantumResult.orbitalAngularMomentum.magnitude,
      }
    );
    
    // 7. Compute temporal curvature
    const temporalCurvature = this.frequencyOperator.computeTemporalCurvature(frequencyStressEnergy);
    const timeDilation = this.frequencyOperator.computeTimeDilation(frequencyStressEnergy);
    
    // 8. Modify velocity based on frequency field
    const frequencyVelocityMod = this.computeFrequencyVelocityModification(
      quantumResult.velocity,
      localResonance,
      frequencyStressEnergy
    );
    
    if (vectorMagnitude(frequencyVelocityMod) > 1e-6) {
      const modifiedVelocity = {
        x: quantumResult.velocity.x + frequencyVelocityMod.x,
        y: quantumResult.velocity.y + frequencyVelocityMod.y,
        z: quantumResult.velocity.z + frequencyVelocityMod.z,
      };
      this.quantumEngine.getEinsteinEngine().setVelocity(modifiedVelocity);
    }
    
    // 9. Record trajectory point for Fourier decoder
    this.fourierDecoder.recordFromPosition(
      quantumResult.to,
      tick,
      encounteredLetterChars,
      quantumResult.effectiveSpin.phase,
      quantumResult.wavefunction.totalAmplitude,
      quantumResult.velocity
    );
    
    // 10. Update statistics
    this.totalFrequencyEncounters += encounteredFrequencies.length;
    this.temporalCurvatureHistory.push(temporalCurvature);
    if (this.temporalCurvatureHistory.length > 1000) {
      this.temporalCurvatureHistory.shift();
    }
    this.lastUnifiedStressEnergy = unifiedStressEnergy;
    
    // 11. Optionally compute spectrum
    let trajectorySpectrum: TrajectorySpectrum | undefined;
    if (this.config.autoDecodeEnabled && 
        this.fourierDecoder.getTrajectoryLength() >= this.config.minTrajectoryForDecode) {
      trajectorySpectrum = this.fourierDecoder.computeSpectrum();
    }
    
    return {
      ...quantumResult,
      encounteredFrequencies,
      encounteredLetters: encounteredLetterChars,
      localResonance,
      frequencyStressEnergy,
      unifiedStressEnergy,
      temporalCurvature,
      timeDilation,
      trajectorySpectrum,
    };
  }
  
  stepMultiple(startTick: GlobalTick, count: number): ResonantGeodesicStepResult[] {
    const results: ResonantGeodesicStepResult[] = [];
    for (let i = 0; i < count; i++) {
      const tick = createGlobalTick(startTick + i + 1);
      results.push(this.step(tick));
    }
    return results;
  }
  
  /**
   * Decode the trajectory into word-groups
   */
  decode(): DecodedOutput {
    return this.fourierDecoder.decodeTrajectory();
  }
  
  getSpectrum(): TrajectorySpectrum {
    return this.fourierDecoder.computeSpectrum();
  }
  
  getWordGroups(): DecodedWordGroup[] {
    return this.fourierDecoder.extractWordGroups();
  }
  
  applyQuery(
    queryText: string,
    queryCoordinate: ManifoldCoordinate,
    lorenzEnergy: number,
    queryId?: string
  ): {
    quantumResult: ReturnType<QuantumEinsteinEngine['applyQueryStressEnergy']>;
    frequencySpectrum: FrequencySpectrum;
    wordGroupResonance: WordGroupResonance;
  } {
    const quantumResult = this.quantumEngine.applyQueryStressEnergy(
      queryText,
      queryCoordinate,
      lorenzEnergy,
      queryId
    );
    
    const frequencySpectrum = computeStringFrequencySpectrum(queryText);
    const wordGroupResonance = analyzeWordResonance(queryText);
    
    return { quantumResult, frequencySpectrum, wordGroupResonance };
  }
  
  // State access
  getPosition(): ManifoldCoordinate { return this.quantumEngine.getPosition(); }
  getVelocity(): Vector3D { return this.quantumEngine.getVelocity(); }
  getTick(): GlobalTick { return this.quantumEngine.getTick(); }
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this.quantumEngine.setPosition(position, tick);
  }
  getWavefunction(): WavefunctionSnapshot | null { return this.quantumEngine.getWavefunction(); }
  getBerryCurvature(): BerryCurvature | null { return this.quantumEngine.getBerryCurvature(); }
  getExperienceRegistry(): ExperienceRegistry { return this.quantumEngine.getExperienceRegistry(); }
  getDensityField(): DensityField { return this.quantumEngine.getDensityField(); }
  getQuantumEngine(): QuantumEinsteinEngine { return this.quantumEngine; }
  getFourierDecoder(): FourierDecoder { return this.fourierDecoder; }
  getLastUnifiedStressEnergy(): UnifiedStressEnergy | null { return this.lastUnifiedStressEnergy; }
  
  getTelemetry(): ResonantTelemetry {
    const quantumTelemetry = this.quantumEngine.getTelemetry();
    const spectrum = this.fourierDecoder.computeSpectrum();
    
    const avgTemporalCurvature = this.temporalCurvatureHistory.length > 0
      ? this.temporalCurvatureHistory.reduce((a, b) => a + b, 0) / this.temporalCurvatureHistory.length
      : 0;
    
    const dominantFrequency = spectrum.dominantModes.length > 0
      ? spectrum.dominantModes[0].frequency
      : 0;
    
    const resonanceScore = spectrum.overallResonance.consonance;
    
    const unifiedCouplingStrength = this.lastUnifiedStressEnergy
      ? this.lastUnifiedStressEnergy.coupling.unifiedCoupling
      : 0;
    
    return {
      ...quantumTelemetry,
      totalFrequencyEncounters: this.totalFrequencyEncounters,
      dominantFrequency,
      resonanceScore,
      trajectoryLength: this.fourierDecoder.getTrajectoryLength(),
      averageTemporalCurvature: avgTemporalCurvature,
      unifiedCouplingStrength,
    };
  }
  
  private getNearbyLetters(position: ManifoldCoordinate): Array<{
    char: string;
    frequency: number;
    distance: number;
    direction: Vector3D;
  }> {
    const densityField = this.quantumEngine.getDensityField();
    const nearbyMassPoints = densityField.getMassPointsInRadius(
      position, 
      this.config.nearbyLetterRadius
    );
    
    const result: Array<{
      char: string;
      frequency: number;
      distance: number;
      direction: Vector3D;
    }> = [];
    
    for (const mp of nearbyMassPoints) {
      let char = mp.id ?? '';
      if (char.startsWith('letter_')) {
        char = char.charAt(7);
      } else if (char.length > 1) {
        char = char.charAt(0);
      }
      
      if (char.length !== 1) continue;
      
      const freqParams = getLetterFrequencyOrDefault(char);
      
      const dx = mp.position.u - position.u;
      const dy = mp.position.v - position.v;
      const dz = mp.position.w - position.w;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      const direction: Vector3D = distance > 1e-6
        ? { x: dx / distance, y: dy / distance, z: dz / distance }
        : { x: 0, y: 0, z: 1 };
      
      result.push({
        char,
        frequency: freqParams.frequency,
        distance,
        direction,
      });
    }
    
    return result;
  }
  
  private computeFrequencyVelocityModification(
    currentVelocity: Vector3D,
    resonance: ResonanceResult,
    frequencyStress: FrequencyStressEnergy
  ): Vector3D {
    const resonanceScale = resonance.consonance - 0.5;
    const dissonanceScale = -resonance.dissonance * 0.5;
    const totalScale = (resonanceScale + dissonanceScale) * this.config.frequencyVelocityScale;
    
    const momentumContrib = {
      x: frequencyStress.momentumFlux.x * this.config.frequencyVelocityScale * 0.1,
      y: frequencyStress.momentumFlux.y * this.config.frequencyVelocityScale * 0.1,
      z: frequencyStress.momentumFlux.z * this.config.frequencyVelocityScale * 0.1,
    };
    
    return {
      x: currentVelocity.x * totalScale + momentumContrib.x,
      y: currentVelocity.y * totalScale + momentumContrib.y,
      z: currentVelocity.z * totalScale + momentumContrib.z,
    };
  }
  
  clearTrajectory(): void {
    this.fourierDecoder.clearTrajectory();
    this.totalFrequencyEncounters = 0;
    this.temporalCurvatureHistory = [];
  }
}

export function createResonantEinsteinEngine(
  initialTick: GlobalTick,
  config?: Partial<ResonantEinsteinConfig>,
  initialMasses?: MassPoint[]
): ResonantEinsteinEngine {
  return new ResonantEinsteinEngine(
    initialTick,
    config,
    initialMasses ?? createBabelSectorMasses()
  );
}

export type { ResonantGeodesicStepResult, ResonantTelemetry };
