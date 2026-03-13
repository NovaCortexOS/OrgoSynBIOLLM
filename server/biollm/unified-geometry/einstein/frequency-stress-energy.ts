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
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 21, 2026
 */

import type { ManifoldCoordinate, Vector3D } from './spatial-types';
import { scaleVector, addVectors } from './spatial-types';
import type { FrequencySpectrum } from './letter-frequency';
import { computeStringFrequencySpectrum, getFrequency, getLetterFrequencyOrDefault } from './letter-frequency';
import type { ResonanceResult } from './resonance-field';
import { ResonanceField } from './resonance-field';

export interface FrequencyStressEnergy {
  readonly energyDensity: number;
  readonly momentumFlux: Vector3D;
  readonly pressure: number;
  readonly stressTensor: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  readonly trace: number;
  readonly resonanceEnergy: number;
  readonly dissonanceEnergy: number;
}

export interface UnifiedStressEnergy {
  readonly mass: {
    readonly energyDensity: number;
    readonly momentumFlux: Vector3D;
    readonly impactEnergy: number;
  };
  readonly frequency: FrequencyStressEnergy;
  readonly spin: {
    readonly berryPhaseContribution: number;
    readonly oamContribution: number;
  };
  readonly total: {
    readonly energyDensity: number;
    readonly momentumFlux: Vector3D;
    readonly trace: number;
  };
  readonly coupling: {
    readonly massFrequencyCoupling: number;
    readonly frequencySpinCoupling: number;
    readonly unifiedCoupling: number;
  };
}

export interface FrequencyStressEnergyConfig {
  readonly frequencyEnergyScale: number;
  readonly resonanceCoupling: number;
  readonly dissonanceCoupling: number;
  readonly frequencyDecayRate: number;
  readonly gradientScale: number;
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

export class FrequencyStressEnergyOperator {
  private readonly config: FrequencyStressEnergyConfig;
  private readonly resonanceField: ResonanceField;
  
  constructor(config: Partial<FrequencyStressEnergyConfig> = {}) {
    this.config = { ...DEFAULT_FREQUENCY_STRESS_ENERGY_CONFIG, ...config };
    this.resonanceField = new ResonanceField();
  }
  
  computeFromString(text: string): FrequencyStressEnergy {
    const spectrum = computeStringFrequencySpectrum(text);
    return this.computeFromSpectrum(spectrum);
  }
  
  computeFromSpectrum(spectrum: FrequencySpectrum): FrequencyStressEnergy {
    let energyDensity = 0;
    for (const comp of spectrum.components) {
      energyDensity += comp.frequency * comp.frequency * comp.amplitude * comp.amplitude;
    }
    energyDensity *= this.config.frequencyEnergyScale;
    
    const momentumFlux = this.computeMomentumFlux(spectrum);
    const pressure = energyDensity / 3;
    const stressTensor = this.computeStressTensor(spectrum, pressure);
    const trace = stressTensor[0][0] + stressTensor[1][1] + stressTensor[2][2];
    
    const frequencies = spectrum.components.map(c => c.frequency);
    const resonance = this.resonanceField.computeResonance(frequencies);
    
    const resonanceEnergy = resonance.resonanceEnergy * this.config.resonanceCoupling * energyDensity;
    const dissonanceEnergy = resonance.dissonance * this.config.dissonanceCoupling * energyDensity;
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
  
  computeAtPosition(
    position: ManifoldCoordinate,
    nearbyLetters: Array<{ char: string; distance: number; direction: Vector3D }>
  ): FrequencyStressEnergy {
    let energyDensity = 0;
    let momentumX = 0, momentumY = 0, momentumZ = 0;
    
    for (const { char, distance, direction } of nearbyLetters) {
      const freq = getFrequency(char);
      const weight = 1 / Math.max(0.01, distance);
      
      energyDensity += freq * freq * weight * weight;
      const momentum = freq * weight;
      momentumX += direction.x * momentum;
      momentumY += direction.y * momentum;
      momentumZ += direction.z * momentum;
    }
    
    energyDensity *= this.config.frequencyEnergyScale;
    
    const momentumFlux: Vector3D = { x: momentumX, y: momentumY, z: momentumZ };
    const pressure = energyDensity / 3;
    
    const stressTensor: FrequencyStressEnergy['stressTensor'] = [
      [pressure + momentumX * momentumX, momentumX * momentumY, momentumX * momentumZ],
      [momentumY * momentumX, pressure + momentumY * momentumY, momentumY * momentumZ],
      [momentumZ * momentumX, momentumZ * momentumY, pressure + momentumZ * momentumZ],
    ];
    
    const trace = stressTensor[0][0] + stressTensor[1][1] + stressTensor[2][2];
    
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
  
  computeUnifiedStressEnergy(
    massContribution: { energyDensity: number; momentumFlux: Vector3D; impactEnergy: number },
    frequencyContribution: FrequencyStressEnergy,
    spinContribution: { berryPhaseContribution: number; oamContribution: number }
  ): UnifiedStressEnergy {
    const totalEnergyDensity = 
      massContribution.energyDensity + 
      frequencyContribution.energyDensity +
      Math.abs(spinContribution.berryPhaseContribution);
    
    const totalMomentumFlux = addVectors(
      massContribution.momentumFlux,
      frequencyContribution.momentumFlux
    );
    
    const massFrequencyCoupling = Math.exp(
      -Math.abs(massContribution.energyDensity - frequencyContribution.energyDensity)
    );
    
    const frequencySpinCoupling = frequencyContribution.resonanceEnergy * 
      (1 + Math.abs(spinContribution.berryPhaseContribution));
    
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
  
  computeFrequencyGradient(
    position: ManifoldCoordinate,
    nearbyLetters: Array<{ char: string; distance: number; position: ManifoldCoordinate }>
  ): Vector3D {
    let gradU = 0, gradV = 0, gradW = 0;
    
    for (const { char, distance, position: letterPos } of nearbyLetters) {
      if (distance < 0.001) continue;
      
      const freq = getFrequency(char);
      const weight = freq / (distance * distance);
      
      const du = letterPos.u - position.u;
      const dv = letterPos.v - position.v;
      const dw = letterPos.w - position.w;
      
      gradU += weight * du / distance;
      gradV += weight * dv / distance;
      gradW += weight * dw / distance;
    }
    
    return scaleVector({ x: gradU, y: gradV, z: gradW }, this.config.gradientScale);
  }
  
  computeTemporalCurvature(stressEnergy: FrequencyStressEnergy): number {
    const baseCurvature = stressEnergy.energyDensity;
    const resonanceModifier = 1 + stressEnergy.resonanceEnergy / Math.max(0.01, baseCurvature);
    const dissonanceModifier = 1 - 0.5 * stressEnergy.dissonanceEnergy / Math.max(0.01, baseCurvature);
    
    return baseCurvature * resonanceModifier * dissonanceModifier;
  }
  
  computeTimeDilation(stressEnergy: FrequencyStressEnergy): number {
    const potential = stressEnergy.energyDensity;
    return Math.max(0.1, 1 - potential / (1 + potential));
  }
  
  private computeMomentumFlux(spectrum: FrequencySpectrum): Vector3D {
    let px = 0, py = 0, pz = 0;
    
    for (const comp of spectrum.components) {
      const momentum = comp.frequency * comp.amplitude;
      px += momentum * Math.cos(comp.phase);
      py += momentum * Math.sin(comp.phase);
      pz += momentum * Math.cos(comp.phase + Math.PI / 4);
    }
    
    return { x: px, y: py, z: pz };
  }
  
  private computeStressTensor(
    spectrum: FrequencySpectrum,
    pressure: number
  ): FrequencyStressEnergy['stressTensor'] {
    const tensor: number[][] = [
      [pressure, 0, 0],
      [0, pressure, 0],
      [0, 0, pressure],
    ];
    
    for (const comp of spectrum.components) {
      const amplitude = comp.amplitude;
      const phase = comp.phase;
      
      const nx = Math.cos(phase);
      const ny = Math.sin(phase);
      const nz = Math.cos(phase + Math.PI / 3);
      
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
    
    return tensor as unknown as FrequencyStressEnergy['stressTensor'];
  }
  
  getConfig(): FrequencyStressEnergyConfig {
    return { ...this.config };
  }
  
  /**
   * Apply Lorenz attractor perturbation to stress-energy
   * 
   * The Lorenz (x,y,z) state perturbs the momentum flux, adding
   * chaotic dynamics to the frequency layer. Energy scales with
   * Lorenz "energy" = sqrt(x² + y² + z²).
   * 
   * @param stressEnergy - Base frequency stress-energy
   * @param lorenzState - Current Lorenz attractor state {x, y, z}
   * @param coupling - Coupling strength (default 0.1)
   * @returns Perturbed stress-energy with Lorenz contribution
   */
  applyLorenzPerturbation(
    stressEnergy: FrequencyStressEnergy,
    lorenzState: { x: number; y: number; z: number },
    coupling: number = 0.1
  ): FrequencyStressEnergy {
    // Lorenz energy (normalized to ~1.0 around attractor)
    const lorenzEnergy = Math.sqrt(
      lorenzState.x ** 2 + lorenzState.y ** 2 + lorenzState.z ** 2
    ) / 50; // Scale factor: typical Lorenz magnitude ~40-50
    
    // Perturb momentum flux with Lorenz direction
    const perturbedMomentum: Vector3D = {
      x: stressEnergy.momentumFlux.x + coupling * lorenzState.x * lorenzEnergy,
      y: stressEnergy.momentumFlux.y + coupling * lorenzState.y * lorenzEnergy,
      z: stressEnergy.momentumFlux.z + coupling * lorenzState.z * lorenzEnergy,
    };
    
    // Energy perturbation (chaotic fluctuation)
    const energyPerturbation = coupling * lorenzEnergy * lorenzEnergy;
    const perturbedEnergy = Math.min(
      stressEnergy.energyDensity * (1 + energyPerturbation),
      this.config.maxFrequencyContribution
    );
    
    // Recalculate pressure
    const perturbedPressure = perturbedEnergy / 3;
    
    // Perturb stress tensor diagonal with Lorenz terms
    const perturbedTensor: FrequencyStressEnergy['stressTensor'] = [
      [
        stressEnergy.stressTensor[0][0] * (1 + coupling * lorenzState.x / 50),
        stressEnergy.stressTensor[0][1],
        stressEnergy.stressTensor[0][2],
      ],
      [
        stressEnergy.stressTensor[1][0],
        stressEnergy.stressTensor[1][1] * (1 + coupling * lorenzState.y / 50),
        stressEnergy.stressTensor[1][2],
      ],
      [
        stressEnergy.stressTensor[2][0],
        stressEnergy.stressTensor[2][1],
        stressEnergy.stressTensor[2][2] * (1 + coupling * lorenzState.z / 50),
      ],
    ];
    
    const perturbedTrace = perturbedTensor[0][0] + perturbedTensor[1][1] + perturbedTensor[2][2];
    
    return {
      energyDensity: perturbedEnergy,
      momentumFlux: perturbedMomentum,
      pressure: perturbedPressure,
      stressTensor: perturbedTensor,
      trace: perturbedTrace,
      resonanceEnergy: stressEnergy.resonanceEnergy,
      dissonanceEnergy: stressEnergy.dissonanceEnergy,
    };
  }
}

export function createFrequencyStressEnergyOperator(
  config?: Partial<FrequencyStressEnergyConfig>
): FrequencyStressEnergyOperator {
  return new FrequencyStressEnergyOperator(config);
}
