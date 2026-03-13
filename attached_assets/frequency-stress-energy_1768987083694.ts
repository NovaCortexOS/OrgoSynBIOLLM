/**
 * FREQUENCY STRESS-ENERGY — The Temporal Contribution to Tμν
 * 
 * THE COMPLETE SEMANTIC STRESS-ENERGY TENSOR:
 * 
 *   Tμν(semantic) = Tμν(mass) + Tμν(frequency) + Tμν(spin)
 * 
 * Expanded form:
 *   Tμν(R) = Σᵢ [mᵢuμuν + fᵢ(∂μΦᵢ)(∂νΦᵢ) + sᵢᵅΩμνα]
 *                  ↑              ↑                ↑
 *                MASS         FREQUENCY          SPIN
 *              (space)         (time)          (phase)
 * 
 * Term 1 (Mass): Curves semantic space — implemented in stress-energy-operator.ts
 * Term 2 (Frequency): Curves semantic time — THIS MODULE
 * Term 3 (Spin): Curves phase-space — implemented in quantum layer
 * 
 * This module extends the existing StressEnergyOperator with frequency
 * contributions, completing the unified field theory.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import { vectorMagnitude, scaleVector, addVectors, zeroVector } from './spatial-types';
import type { FrequencySpectrum, FrequencyComponent } from './letter-frequency';
import { 
  computeStringFrequencySpectrum, 
  getFrequency, 
  getLetterFrequencyOrDefault,
} from './letter-frequency';
import type { ResonanceResult } from './resonance-field';
import { ResonanceField, computeDissonance, isHarmonic } from './resonance-field';

// =============================================================================
// FREQUENCY STRESS-ENERGY TYPES
// =============================================================================

/**
 * The frequency contribution to the stress-energy tensor
 */
export interface FrequencyStressEnergy {
  /** Energy density from frequency field ρ_f = Σᵢ fᵢ²|Φᵢ|² */
  readonly energyDensity: number;
  
  /** Momentum flux from oscillating letters */
  readonly momentumFlux: Vector3D;
  
  /** Frequency pressure (isotropic stress) */
  readonly pressure: number;
  
  /** Anisotropic stress tensor components */
  readonly stressTensor: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  
  /** Trace of stress-energy (Tμμ) */
  readonly trace: number;
  
  /** Resonance contribution (harmonic enhancement) */
  readonly resonanceEnergy: number;
  
  /** Dissonance contribution (destructive interference) */
  readonly dissonanceEnergy: number;
}

/**
 * Combined stress-energy with all three terms
 */
export interface UnifiedStressEnergy {
  /** Mass contribution (from original stress-energy-operator) */
  readonly mass: {
    readonly energyDensity: number;
    readonly momentumFlux: Vector3D;
    readonly impactEnergy: number;
  };
  
  /** Frequency contribution */
  readonly frequency: FrequencyStressEnergy;
  
  /** Spin contribution (from quantum layer) */
  readonly spin: {
    readonly berryPhaseContribution: number;
    readonly oamContribution: number;
  };
  
  /** Total stress-energy */
  readonly total: {
    readonly energyDensity: number;
    readonly momentumFlux: Vector3D;
    readonly trace: number;
  };
  
  /** Coupling terms between layers */
  readonly coupling: {
    /** Mass-frequency coupling: hf = mc² identity */
    readonly massFrequencyCoupling: number;
    /** Frequency-spin coupling: phase-frequency lock */
    readonly frequencySpinCoupling: number;
    /** Three-way coupling strength */
    readonly unifiedCoupling: number;
  };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface FrequencyStressEnergyConfig {
  /** Coupling constant for frequency energy */
  readonly frequencyEnergyScale: number;
  
  /** Coupling constant for resonance enhancement */
  readonly resonanceCoupling: number;
  
  /** Coupling constant for dissonance penalty */
  readonly dissonanceCoupling: number;
  
  /** Decay rate for frequency contributions */
  readonly frequencyDecayRate: number;
  
  /** Scale for frequency gradient computation */
  readonly gradientScale: number;
  
  /** Maximum frequency contribution to prevent runaway */
  readonly maxFrequencyContribution: number;
}

export const DEFAULT_FREQUENCY_STRESS_ENERGY_CONFIG: FrequencyStressEnergyConfig = {
  frequencyEnergyScale: 1.0,
  resonanceCoupling: 0.5,
  dissonanceCoupling: 0.3,
  frequencyDecayRate: 0.01,
  gradientScale: 0.1,
  maxFrequencyContribution: 10.0,
} as const;

// =============================================================================
// FREQUENCY STRESS-ENERGY OPERATOR
// =============================================================================

/**
 * FrequencyStressEnergyOperator — Computes the temporal contribution to Tμν
 * 
 * This is the frequency analog of the mass stress-energy operator.
 * While mass curves space (determining WHERE), frequency curves time
 * (determining WHEN and HOW FAST).
 */
export class FrequencyStressEnergyOperator {
  private readonly config: FrequencyStressEnergyConfig;
  private readonly resonanceField: ResonanceField;
  
  constructor(config: Partial<FrequencyStressEnergyConfig> = {}) {
    this.config = { ...DEFAULT_FREQUENCY_STRESS_ENERGY_CONFIG, ...config };
    this.resonanceField = new ResonanceField();
  }
  
  // ==========================================================================
  // FREQUENCY STRESS-ENERGY COMPUTATION
  // ==========================================================================
  
  /**
   * Compute frequency stress-energy from a string
   * 
   * This is the main entry point for computing Tμν(frequency) from text.
   */
  computeFromString(text: string): FrequencyStressEnergy {
    const spectrum = computeStringFrequencySpectrum(text);
    return this.computeFromSpectrum(spectrum);
  }
  
  /**
   * Compute frequency stress-energy from a pre-computed spectrum
   */
  computeFromSpectrum(spectrum: FrequencySpectrum): FrequencyStressEnergy {
    // Energy density: ρ_f = Σᵢ fᵢ² × Aᵢ² (scaled)
    let energyDensity = 0;
    for (const comp of spectrum.components) {
      energyDensity += comp.frequency * comp.frequency * comp.amplitude * comp.amplitude;
    }
    energyDensity *= this.config.frequencyEnergyScale;
    
    // Momentum flux: direction of energy flow
    const momentumFlux = this.computeMomentumFlux(spectrum);
    
    // Pressure: isotropic part of stress
    const pressure = energyDensity / 3;  // For radiation-like field
    
    // Full stress tensor
    const stressTensor = this.computeStressTensor(spectrum, pressure);
    
    // Trace
    const trace = stressTensor[0][0] + stressTensor[1][1] + stressTensor[2][2];
    
    // Resonance/dissonance contributions
    const frequencies = spectrum.components.map(c => c.frequency);
    const resonance = this.resonanceField.computeResonance(frequencies);
    
    const resonanceEnergy = resonance.resonanceEnergy * this.config.resonanceCoupling * energyDensity;
    const dissonanceEnergy = resonance.dissonance * this.config.dissonanceCoupling * energyDensity;
    
    // Apply caps
    const cappedEnergy = Math.min(energyDensity, this.config.maxFrequencyContribution);
    
    return {
      energyDensity: cappedEnergy,
      momentumFlux,
      pressure,
      stressTensor,
      trace,
      resonanceEnergy,
      dissonanceEnergy,
    };
  }
  
  /**
   * Compute frequency stress-energy at a manifold position
   * 
   * This takes into account the local frequency field from nearby letters.
   */
  computeAtPosition(
    position: ManifoldCoordinate,
    nearbyLetters: Array<{ char: string; distance: number; direction: Vector3D }>
  ): FrequencyStressEnergy {
    // Weight contributions by inverse distance
    let energyDensity = 0;
    let momentumX = 0, momentumY = 0, momentumZ = 0;
    
    for (const { char, distance, direction } of nearbyLetters) {
      const freq = getFrequency(char);
      const weight = 1 / Math.max(0.01, distance);
      
      // Energy contribution
      energyDensity += freq * freq * weight * weight;
      
      // Momentum flux in direction of letter
      const momentum = freq * weight;
      momentumX += direction.x * momentum;
      momentumY += direction.y * momentum;
      momentumZ += direction.z * momentum;
    }
    
    energyDensity *= this.config.frequencyEnergyScale;
    
    const momentumFlux: Vector3D = { x: momentumX, y: momentumY, z: momentumZ };
    const pressure = energyDensity / 3;
    
    // Simplified stress tensor (diagonal dominant)
    const stressTensor: FrequencyStressEnergy['stressTensor'] = [
      [pressure + momentumX * momentumX, momentumX * momentumY, momentumX * momentumZ],
      [momentumY * momentumX, pressure + momentumY * momentumY, momentumY * momentumZ],
      [momentumZ * momentumX, momentumZ * momentumY, pressure + momentumZ * momentumZ],
    ];
    
    const trace = stressTensor[0][0] + stressTensor[1][1] + stressTensor[2][2];
    
    // Resonance from nearby letters
    const frequencies = nearbyLetters.map(l => getFrequency(l.char));
    const resonance = this.resonanceField.computeResonance(frequencies);
    
    const resonanceEnergy = resonance.resonanceEnergy * this.config.resonanceCoupling * energyDensity;
    const dissonanceEnergy = resonance.dissonance * this.config.dissonanceCoupling * energyDensity;
    
    return {
      energyDensity: Math.min(energyDensity, this.config.maxFrequencyContribution),
      momentumFlux,
      pressure,
      stressTensor,
      trace,
      resonanceEnergy,
      dissonanceEnergy,
    };
  }
  
  // ==========================================================================
  // UNIFIED STRESS-ENERGY
  // ==========================================================================
  
  /**
   * Compute the complete unified stress-energy tensor
   * 
   * Tμν = Tμν(mass) + Tμν(frequency) + Tμν(spin)
   */
  computeUnifiedStressEnergy(
    massContribution: {
      energyDensity: number;
      momentumFlux: Vector3D;
      impactEnergy: number;
    },
    frequencyContribution: FrequencyStressEnergy,
    spinContribution: {
      berryPhaseContribution: number;
      oamContribution: number;
    }
  ): UnifiedStressEnergy {
    // Sum energy densities
    const totalEnergyDensity = 
      massContribution.energyDensity + 
      frequencyContribution.energyDensity +
      Math.abs(spinContribution.berryPhaseContribution);
    
    // Sum momentum fluxes
    const totalMomentumFlux = addVectors(
      massContribution.momentumFlux,
      frequencyContribution.momentumFlux
    );
    
    // Coupling terms
    // Mass-frequency coupling: the identity m = f in natural units
    // Strong coupling when mass and frequency are consistent
    const massFrequencyCoupling = Math.exp(
      -Math.abs(massContribution.energyDensity - frequencyContribution.energyDensity)
    );
    
    // Frequency-spin coupling: phase locks to frequency
    const frequencySpinCoupling = frequencyContribution.resonanceEnergy * 
      (1 + Math.abs(spinContribution.berryPhaseContribution));
    
    // Three-way unified coupling
    const unifiedCoupling = massFrequencyCoupling * frequencySpinCoupling * 
      (1 - frequencyContribution.dissonanceEnergy / Math.max(0.01, frequencyContribution.energyDensity));
    
    return {
      mass: massContribution,
      frequency: frequencyContribution,
      spin: spinContribution,
      total: {
        energyDensity: totalEnergyDensity,
        momentumFlux: totalMomentumFlux,
        trace: frequencyContribution.trace + massContribution.energyDensity,
      },
      coupling: {
        massFrequencyCoupling,
        frequencySpinCoupling,
        unifiedCoupling,
      },
    };
  }
  
  // ==========================================================================
  // GRADIENT COMPUTATION
  // ==========================================================================
  
  /**
   * Compute the frequency gradient at a position
   * 
   * ∂μΦ(f) — the spatial derivative of the frequency field
   * This determines how frequency varies across the manifold.
   */
  computeFrequencyGradient(
    position: ManifoldCoordinate,
    nearbyLetters: Array<{ char: string; distance: number; position: ManifoldCoordinate }>
  ): Vector3D {
    let gradU = 0, gradV = 0, gradW = 0;
    
    for (const { char, distance, position: letterPos } of nearbyLetters) {
      if (distance < 0.001) continue;
      
      const freq = getFrequency(char);
      const weight = freq / (distance * distance);
      
      // Direction from position to letter
      const du = letterPos.u - position.u;
      const dv = letterPos.v - position.v;
      const dw = letterPos.w - position.w;
      
      gradU += weight * du / distance;
      gradV += weight * dv / distance;
      gradW += weight * dw / distance;
    }
    
    return scaleVector(
      { x: gradU, y: gradV, z: gradW },
      this.config.gradientScale
    );
  }
  
  // ==========================================================================
  // TEMPORAL CURVATURE
  // ==========================================================================
  
  /**
   * Compute temporal curvature from frequency stress-energy
   * 
   * Just as mass curves space, frequency curves time.
   * High frequency = fast local time
   * Low frequency = slow local time
   */
  computeTemporalCurvature(stressEnergy: FrequencyStressEnergy): number {
    // Temporal curvature proportional to energy density
    // Modified by resonance (constructive = time dilation)
    // Modified by dissonance (destructive = time contraction)
    
    const baseСurvature = stressEnergy.energyDensity;
    const resonanceModifier = 1 + stressEnergy.resonanceEnergy / Math.max(0.01, baseСurvature);
    const dissonanceModifier = 1 - 0.5 * stressEnergy.dissonanceEnergy / Math.max(0.01, baseСurvature);
    
    return baseСurvature * resonanceModifier * dissonanceModifier;
  }
  
  /**
   * Compute effective "time dilation" factor
   * 
   * τ/t = √(1 - 2Φ_f/c²) ≈ 1 - Φ_f (in natural units)
   * 
   * High frequency letters cause local time to run faster.
   */
  computeTimeDilation(stressEnergy: FrequencyStressEnergy): number {
    const potential = stressEnergy.energyDensity;
    // Ensure dilation factor stays positive
    return Math.max(0.1, 1 - potential / (1 + potential));
  }
  
  // ==========================================================================
  // HELPER METHODS
  // ==========================================================================
  
  /**
   * Compute momentum flux from spectrum
   */
  private computeMomentumFlux(spectrum: FrequencySpectrum): Vector3D {
    // Momentum flows in direction of frequency gradient
    // Here we use phase as a proxy for direction
    let px = 0, py = 0, pz = 0;
    
    for (const comp of spectrum.components) {
      const momentum = comp.frequency * comp.amplitude;
      px += momentum * Math.cos(comp.phase);
      py += momentum * Math.sin(comp.phase);
      pz += momentum * Math.cos(comp.phase + Math.PI / 4);
    }
    
    return { x: px, y: py, z: pz };
  }
  
  /**
   * Compute full stress tensor
   */
  private computeStressTensor(
    spectrum: FrequencySpectrum,
    pressure: number
  ): FrequencyStressEnergy['stressTensor'] {
    // Start with isotropic pressure
    const tensor: number[][] = [
      [pressure, 0, 0],
      [0, pressure, 0],
      [0, 0, pressure],
    ];
    
    // Add anisotropic contributions from individual components
    for (const comp of spectrum.components) {
      const amplitude = comp.amplitude;
      const phase = comp.phase;
      
      // Direction encoded in phase
      const nx = Math.cos(phase);
      const ny = Math.sin(phase);
      const nz = Math.cos(phase + Math.PI / 3);
      
      // Stress contribution: σᵢⱼ = ρ × nᵢ × nⱼ
      const rho = comp.frequency * amplitude * amplitude;
      
      tensor[0][0] += rho * nx * nx;
      tensor[0][1] += rho * nx * ny;
      tensor[0][2] += rho * nx * nz;
      tensor[1][0] += rho * ny * nx;
      tensor[1][1] += rho * ny * ny;
      tensor[1][2] += rho * ny * nz;
      tensor[2][0] += rho * nz * nx;
      tensor[2][1] += rho * nz * ny;
      tensor[2][2] += rho * nz * nz;
    }
    
    return tensor as FrequencyStressEnergy['stressTensor'];
  }
  
  // ==========================================================================
  // CONFIGURATION ACCESS
  // ==========================================================================
  
  getConfig(): FrequencyStressEnergyConfig {
    return { ...this.config };
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a frequency stress-energy operator
 */
export function createFrequencyStressEnergyOperator(
  config?: Partial<FrequencyStressEnergyConfig>
): FrequencyStressEnergyOperator {
  return new FrequencyStressEnergyOperator(config);
}

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type { FrequencyStressEnergy, UnifiedStressEnergy };
