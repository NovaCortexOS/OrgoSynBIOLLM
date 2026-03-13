/**
 * RESONANCE FIELD — Harmonic Relationships and Frequency Coupling
 * 
 * THE KEY INSIGHT:
 * Word-groups emerge as STABLE HARMONIC BUNDLES.
 * 
 * From music theory:
 * - Octave (2:1) = most consonant
 * - Perfect fifth (3:2) = very consonant
 * - Perfect fourth (4:3) = consonant
 * - Major third (5:4) = moderately consonant
 * - Dissonant intervals = grammatically unstable
 * 
 * Stable word-groups = constructive interference (resonance)
 * Invalid combinations = destructive interference (dissonance)
 * Syntax = phase relationships between oscillating letters
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 21, 2026
 */

import type { FrequencySpectrum, FrequencyCategory } from './letter-frequency';
import { 
  getLetterFrequencyOrDefault, 
  computeStringFrequencySpectrum,
  getFrequency,
} from './letter-frequency';

export const HARMONIC_RATIOS = {
  UNISON: 1/1,
  OCTAVE: 2/1,
  FIFTH: 3/2,
  FOURTH: 4/3,
  MAJOR_THIRD: 5/4,
  MINOR_THIRD: 6/5,
  MAJOR_SIXTH: 5/3,
  MINOR_SIXTH: 8/5,
  MAJOR_SECOND: 9/8,
  MINOR_SEVENTH: 16/9,
  TRITONE: Math.sqrt(2),
} as const;

const RATIO_TOLERANCE = 0.05;

export interface ResonanceResult {
  readonly frequencies: readonly number[];
  readonly consonance: number;
  readonly dissonance: number;
  readonly dominantFrequency: number;
  readonly beatFrequency: number;
  readonly harmonicIntervals: readonly HarmonicInterval[];
  readonly isStable: boolean;
  readonly resonanceEnergy: number;
  readonly phaseCoherence: number;
}

export interface HarmonicInterval {
  readonly f1: number;
  readonly f2: number;
  readonly ratio: number;
  readonly intervalName: string;
  readonly consonance: number;
}

export interface WordGroupResonance {
  readonly text: string;
  readonly spectrum: FrequencySpectrum;
  readonly resonance: ResonanceResult;
  readonly isStableWordGroup: boolean;
  readonly harmonicQuality: number;
  readonly vcBalance: number;
  readonly syllableBoundaries: readonly number[];
}

export class ResonanceField {
  private readonly stabilityThreshold: number;
  private readonly beatThreshold: number;
  
  constructor(config: { stabilityThreshold?: number; beatThreshold?: number } = {}) {
    this.stabilityThreshold = config.stabilityThreshold ?? 0.5;
    this.beatThreshold = config.beatThreshold ?? 0.1;
  }
  
  computeResonance(frequencies: number[]): ResonanceResult {
    if (frequencies.length === 0) return this.emptyResonance();
    if (frequencies.length === 1) return this.singleFrequencyResonance(frequencies[0]);
    
    const intervals: HarmonicInterval[] = [];
    let totalConsonance = 0;
    let pairCount = 0;
    
    for (let i = 0; i < frequencies.length; i++) {
      for (let j = i + 1; j < frequencies.length; j++) {
        const interval = this.computeInterval(frequencies[i], frequencies[j]);
        intervals.push(interval);
        totalConsonance += interval.consonance;
        pairCount++;
      }
    }
    
    const consonance = pairCount > 0 ? totalConsonance / pairCount : 1;
    const dissonance = 1 - consonance;
    const dominantFrequency = Math.max(...frequencies);
    
    let totalBeat = 0;
    for (let i = 0; i < frequencies.length; i++) {
      for (let j = i + 1; j < frequencies.length; j++) {
        totalBeat += Math.abs(frequencies[i] - frequencies[j]);
      }
    }
    const beatFrequency = pairCount > 0 ? totalBeat / pairCount : 0;
    
    const resonanceEnergy = this.computeResonanceEnergy(frequencies, intervals);
    const phaseCoherence = this.computePhaseCoherence(frequencies);
    
    const isStable = consonance >= this.stabilityThreshold && 
                     beatFrequency < this.beatThreshold * dominantFrequency;
    
    return {
      frequencies,
      consonance,
      dissonance,
      dominantFrequency,
      beatFrequency,
      harmonicIntervals: intervals,
      isStable,
      resonanceEnergy,
      phaseCoherence,
    };
  }
  
  analyzeWordGroup(text: string): WordGroupResonance {
    const spectrum = computeStringFrequencySpectrum(text);
    const frequencies = spectrum.components.map(c => c.frequency).filter(f => f > 0);
    const resonance = this.computeResonance(frequencies);
    
    const vcBalance = spectrum.categoryDistribution['FUNDAMENTAL'] / 
      Math.max(0.01, spectrum.categoryDistribution['FUNDAMENTAL'] + 
               spectrum.categoryDistribution['HARMONIC'] + 
               spectrum.categoryDistribution['OVERTONE']);
    
    const harmonicQuality = resonance.consonance * spectrum.harmonicContent * 
                           (1 - spectrum.variance / Math.max(1, spectrum.meanFrequency ** 2));
    
    const syllableBoundaries = this.detectSyllableBoundaries(spectrum);
    
    const isStableWordGroup = resonance.isStable && 
                              vcBalance > 0.2 && vcBalance < 0.8 &&
                              harmonicQuality > 0.3;
    
    return {
      text,
      spectrum,
      resonance,
      isStableWordGroup,
      harmonicQuality,
      vcBalance,
      syllableBoundaries,
    };
  }
  
  computeInterval(f1: number, f2: number): HarmonicInterval {
    if (f1 === 0 || f2 === 0) {
      return { f1, f2, ratio: 0, intervalName: 'SILENCE', consonance: 0 };
    }
    
    const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
    const ratio = high / low;
    const { name, consonance } = this.findClosestHarmonicRatio(ratio);
    
    return { f1, f2, ratio, intervalName: name, consonance };
  }
  
  private findClosestHarmonicRatio(ratio: number): { name: string; consonance: number } {
    let normalizedRatio = ratio;
    while (normalizedRatio >= 2) normalizedRatio /= 2;
    while (normalizedRatio < 1) normalizedRatio *= 2;
    
    const ratios: [string, number, number][] = [
      ['UNISON', HARMONIC_RATIOS.UNISON, 1.0],
      ['OCTAVE', HARMONIC_RATIOS.OCTAVE, 1.0],
      ['FIFTH', HARMONIC_RATIOS.FIFTH, 0.9],
      ['FOURTH', HARMONIC_RATIOS.FOURTH, 0.85],
      ['MAJOR_SIXTH', HARMONIC_RATIOS.MAJOR_SIXTH, 0.8],
      ['MAJOR_THIRD', HARMONIC_RATIOS.MAJOR_THIRD, 0.75],
      ['MINOR_THIRD', HARMONIC_RATIOS.MINOR_THIRD, 0.7],
      ['MINOR_SIXTH', HARMONIC_RATIOS.MINOR_SIXTH, 0.65],
      ['MAJOR_SECOND', HARMONIC_RATIOS.MAJOR_SECOND, 0.4],
      ['MINOR_SEVENTH', HARMONIC_RATIOS.MINOR_SEVENTH, 0.35],
      ['TRITONE', HARMONIC_RATIOS.TRITONE, 0.1],
    ];
    
    let bestMatch = { name: 'COMPLEX', consonance: 0.3 };
    let bestDistance = Infinity;
    
    for (const [name, targetRatio, baseConsonance] of ratios) {
      const distance = Math.abs(normalizedRatio - targetRatio);
      if (distance < bestDistance) {
        bestDistance = distance;
        const detuningPenalty = Math.exp(-distance / RATIO_TOLERANCE);
        bestMatch = { name, consonance: baseConsonance * detuningPenalty };
      }
    }
    
    return bestMatch;
  }
  
  private computeResonanceEnergy(frequencies: number[], intervals: HarmonicInterval[]): number {
    if (frequencies.length === 0) return 0;
    if (frequencies.length === 1) return 1;
    
    let energy = 0;
    for (const interval of intervals) {
      energy += interval.consonance;
    }
    const normalized = energy / intervals.length;
    
    const fundamental = Math.min(...frequencies.filter(f => f > 0));
    if (fundamental > 0) {
      let harmonicBonus = 0;
      for (const f of frequencies) {
        const harmonicNumber = f / fundamental;
        const nearestHarmonic = Math.round(harmonicNumber);
        if (nearestHarmonic > 0 && Math.abs(harmonicNumber - nearestHarmonic) < 0.1) {
          harmonicBonus += 0.1;
        }
      }
      return Math.min(1, normalized + harmonicBonus);
    }
    
    return normalized;
  }
  
  private computePhaseCoherence(frequencies: number[]): number {
    if (frequencies.length <= 1) return 1;
    
    const sampleTimes = [0.1, 0.25, 0.5, 1.0, 2.0];
    let totalCoherence = 0;
    
    for (const t of sampleTimes) {
      const phases = frequencies.map(f => (2 * Math.PI * f * t) % (2 * Math.PI));
      let sumCos = 0, sumSin = 0;
      for (const phase of phases) {
        sumCos += Math.cos(phase);
        sumSin += Math.sin(phase);
      }
      const R = Math.sqrt(sumCos ** 2 + sumSin ** 2) / phases.length;
      totalCoherence += R;
    }
    
    return totalCoherence / sampleTimes.length;
  }
  
  private detectSyllableBoundaries(spectrum: FrequencySpectrum): number[] {
    const boundaries: number[] = [];
    const components = spectrum.components;
    
    if (components.length < 3) return [];
    
    for (let i = 1; i < components.length - 1; i++) {
      const prev = components[i - 1].category;
      const curr = components[i].category;
      
      if (curr === 'FUNDAMENTAL' && prev !== 'FUNDAMENTAL' && prev !== 'SILENCE') {
        boundaries.push(i);
      }
      
      const prevFreq = components[i - 1].frequency;
      const currFreq = components[i].frequency;
      const nextFreq = components[i + 1].frequency;
      
      if (currFreq < prevFreq && currFreq < nextFreq && currFreq > 0) {
        if (!boundaries.includes(i)) {
          boundaries.push(i);
        }
      }
    }
    
    return boundaries.sort((a, b) => a - b);
  }
  
  private emptyResonance(): ResonanceResult {
    return {
      frequencies: [],
      consonance: 0,
      dissonance: 0,
      dominantFrequency: 0,
      beatFrequency: 0,
      harmonicIntervals: [],
      isStable: false,
      resonanceEnergy: 0,
      phaseCoherence: 0,
    };
  }
  
  private singleFrequencyResonance(f: number): ResonanceResult {
    return {
      frequencies: [f],
      consonance: 1,
      dissonance: 0,
      dominantFrequency: f,
      beatFrequency: 0,
      harmonicIntervals: [],
      isStable: true,
      resonanceEnergy: 1,
      phaseCoherence: 1,
    };
  }
}

export function computeDissonance(f1: number, f2: number): number {
  if (f1 === 0 || f2 === 0) return 0;
  
  const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
  const criticalBandwidth = 0.25 * low;
  const freqDiff = high - low;
  const x = freqDiff / criticalBandwidth;
  const dissonance = x * Math.exp(1 - x);
  
  return Math.min(1, dissonance);
}

export function isHarmonic(f1: number, f2: number, tolerance: number = 0.05): boolean {
  if (f1 === 0 || f2 === 0) return false;
  
  const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
  const ratio = high / low;
  
  for (let numerator = 1; numerator <= 8; numerator++) {
    for (let denominator = 1; denominator <= 8; denominator++) {
      const targetRatio = numerator / denominator;
      if (Math.abs(ratio - targetRatio) < tolerance * targetRatio) {
        return true;
      }
    }
  }
  
  return false;
}

export function computeBeatFrequency(f1: number, f2: number): number {
  return Math.abs(f1 - f2);
}

export function isHarmonicBundle(frequencies: number[], threshold: number = 0.5): boolean {
  const field = new ResonanceField({ stabilityThreshold: threshold });
  const result = field.computeResonance(frequencies);
  return result.isStable;
}

export function createResonanceField(config?: { stabilityThreshold?: number; beatThreshold?: number }): ResonanceField {
  return new ResonanceField(config);
}

export function analyzeWordResonance(word: string): WordGroupResonance {
  const field = new ResonanceField();
  return field.analyzeWordGroup(word);
}
