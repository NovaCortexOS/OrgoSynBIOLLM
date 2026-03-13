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
 * @date January 20, 2026
 */

import type { FrequencySpectrum, FrequencyComponent, FrequencyCategory } from './letter-frequency';
import { 
  getLetterFrequencyOrDefault, 
  computeStringFrequencySpectrum,
  getFrequency,
} from './letter-frequency';

// =============================================================================
// HARMONIC RATIOS — The Musical Intervals
// =============================================================================

/**
 * Standard harmonic ratios from music theory
 * These define consonance/dissonance relationships
 */
export const HARMONIC_RATIOS = {
  UNISON: 1/1,           // 1.000 - Perfect consonance
  OCTAVE: 2/1,           // 2.000 - Perfect consonance
  FIFTH: 3/2,            // 1.500 - Perfect consonance
  FOURTH: 4/3,           // 1.333 - Perfect consonance
  MAJOR_THIRD: 5/4,      // 1.250 - Imperfect consonance
  MINOR_THIRD: 6/5,      // 1.200 - Imperfect consonance
  MAJOR_SIXTH: 5/3,      // 1.667 - Imperfect consonance
  MINOR_SIXTH: 8/5,      // 1.600 - Imperfect consonance
  MAJOR_SECOND: 9/8,     // 1.125 - Mild dissonance
  MINOR_SEVENTH: 16/9,   // 1.778 - Mild dissonance
  TRITONE: Math.sqrt(2), // 1.414 - Maximum dissonance
} as const;

/**
 * Tolerance for ratio matching (5% deviation considered "close enough")
 */
const RATIO_TOLERANCE = 0.05;

// =============================================================================
// RESONANCE RESULT TYPES
// =============================================================================

/**
 * Result of resonance analysis between frequencies
 */
export interface ResonanceResult {
  /** Input frequencies analyzed */
  readonly frequencies: readonly number[];
  
  /** Overall consonance score [0, 1] where 1 = perfect harmony */
  readonly consonance: number;
  
  /** Overall dissonance score [0, 1] where 1 = maximum dissonance */
  readonly dissonance: number;
  
  /** Strongest frequency component */
  readonly dominantFrequency: number;
  
  /** Beat frequency from interference (f_beat = |f1 - f2|) */
  readonly beatFrequency: number;
  
  /** Detected harmonic intervals */
  readonly harmonicIntervals: readonly HarmonicInterval[];
  
  /** Is this a stable (consonant) combination? */
  readonly isStable: boolean;
  
  /** Resonance energy (constructive interference strength) */
  readonly resonanceEnergy: number;
  
  /** Phase coherence [0, 1] */
  readonly phaseCoherence: number;
}

/**
 * Detected harmonic interval between two frequencies
 */
export interface HarmonicInterval {
  readonly f1: number;
  readonly f2: number;
  readonly ratio: number;
  readonly intervalName: string;
  readonly consonance: number;  // [0, 1]
}

/**
 * Result of word-group harmonic analysis
 */
export interface WordGroupResonance {
  /** The word/string analyzed */
  readonly text: string;
  
  /** Frequency spectrum */
  readonly spectrum: FrequencySpectrum;
  
  /** Overall resonance result */
  readonly resonance: ResonanceResult;
  
  /** Is this a stable word-group (grammatically valid)? */
  readonly isStableWordGroup: boolean;
  
  /** Harmonic quality score [0, 1] */
  readonly harmonicQuality: number;
  
  /** Vowel-consonant balance (affects resonance) */
  readonly vcBalance: number;
  
  /** Suggested syllable boundaries based on frequency patterns */
  readonly syllableBoundaries: readonly number[];
}

// =============================================================================
// RESONANCE FIELD CLASS
// =============================================================================

/**
 * ResonanceField — Computes harmonic relationships between frequencies
 * 
 * This is where the Fourier structure of language emerges.
 * Stable word-groups are resonant chords.
 * Syntax is phase alignment.
 */
export class ResonanceField {
  private readonly stabilityThreshold: number;
  private readonly beatThreshold: number;
  
  constructor(config: {
    stabilityThreshold?: number;
    beatThreshold?: number;
  } = {}) {
    this.stabilityThreshold = config.stabilityThreshold ?? 0.5;
    this.beatThreshold = config.beatThreshold ?? 0.1;
  }
  
  // ==========================================================================
  // CORE RESONANCE COMPUTATION
  // ==========================================================================
  
  /**
   * Compute resonance between a set of frequencies
   */
  computeResonance(frequencies: number[]): ResonanceResult {
    if (frequencies.length === 0) {
      return this.emptyResonance();
    }
    
    if (frequencies.length === 1) {
      return this.singleFrequencyResonance(frequencies[0]);
    }
    
    // Find harmonic intervals between all pairs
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
    
    // Dominant frequency (highest amplitude/value)
    const dominantFrequency = Math.max(...frequencies);
    
    // Beat frequency (average of all pairwise beats)
    let totalBeat = 0;
    for (let i = 0; i < frequencies.length; i++) {
      for (let j = i + 1; j < frequencies.length; j++) {
        totalBeat += Math.abs(frequencies[i] - frequencies[j]);
      }
    }
    const beatFrequency = pairCount > 0 ? totalBeat / pairCount : 0;
    
    // Resonance energy: constructive interference strength
    // High when frequencies are harmonically related
    const resonanceEnergy = this.computeResonanceEnergy(frequencies, intervals);
    
    // Phase coherence: how aligned are the oscillations?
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
  
  /**
   * Analyze a string for word-group resonance
   */
  analyzeWordGroup(text: string): WordGroupResonance {
    const spectrum = computeStringFrequencySpectrum(text);
    const frequencies = spectrum.components.map(c => c.frequency).filter(f => f > 0);
    const resonance = this.computeResonance(frequencies);
    
    // Vowel-consonant balance
    const vcBalance = spectrum.categoryDistribution['FUNDAMENTAL'] / 
      Math.max(0.01, spectrum.categoryDistribution['FUNDAMENTAL'] + 
               spectrum.categoryDistribution['HARMONIC'] + 
               spectrum.categoryDistribution['OVERTONE']);
    
    // Harmonic quality combines resonance with spectral properties
    const harmonicQuality = resonance.consonance * spectrum.harmonicContent * 
                           (1 - spectrum.variance / Math.max(1, spectrum.meanFrequency ** 2));
    
    // Detect syllable boundaries (frequency valleys)
    const syllableBoundaries = this.detectSyllableBoundaries(spectrum);
    
    // Stable word-groups have good resonance AND balanced structure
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
  
  // ==========================================================================
  // HARMONIC INTERVAL DETECTION
  // ==========================================================================
  
  /**
   * Compute the harmonic interval between two frequencies
   */
  computeInterval(f1: number, f2: number): HarmonicInterval {
    if (f1 === 0 || f2 === 0) {
      return { f1, f2, ratio: 0, intervalName: 'SILENCE', consonance: 0 };
    }
    
    // Always compute ratio as larger/smaller
    const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
    const ratio = high / low;
    
    // Find closest harmonic ratio
    const { name, consonance } = this.findClosestHarmonicRatio(ratio);
    
    return { f1, f2, ratio, intervalName: name, consonance };
  }
  
  /**
   * Find the closest standard harmonic ratio
   */
  private findClosestHarmonicRatio(ratio: number): { name: string; consonance: number } {
    // Reduce ratio to within one octave (1 to 2)
    let normalizedRatio = ratio;
    while (normalizedRatio >= 2) normalizedRatio /= 2;
    while (normalizedRatio < 1) normalizedRatio *= 2;
    
    // Check each harmonic ratio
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
        // Consonance decreases as we deviate from pure ratio
        const detuningPenalty = Math.exp(-distance / RATIO_TOLERANCE);
        bestMatch = { name, consonance: baseConsonance * detuningPenalty };
      }
    }
    
    return bestMatch;
  }
  
  // ==========================================================================
  // RESONANCE ENERGY & PHASE COHERENCE
  // ==========================================================================
  
  /**
   * Compute resonance energy from constructive interference
   * 
   * High when frequencies form a harmonic series
   */
  private computeResonanceEnergy(
    frequencies: number[], 
    intervals: HarmonicInterval[]
  ): number {
    if (frequencies.length === 0) return 0;
    if (frequencies.length === 1) return 1;
    
    // Energy is sum of pairwise consonance weighted by amplitude
    let energy = 0;
    for (const interval of intervals) {
      energy += interval.consonance;
    }
    
    // Normalize by number of pairs and boost for harmonic series
    const normalized = energy / intervals.length;
    
    // Check if frequencies form an approximate harmonic series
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
  
  /**
   * Compute phase coherence
   * 
   * Measures how well the oscillations align at common time points
   */
  private computePhaseCoherence(frequencies: number[]): number {
    if (frequencies.length <= 1) return 1;
    
    // Check alignment at several sample times
    const sampleTimes = [0.1, 0.25, 0.5, 1.0, 2.0];
    let totalCoherence = 0;
    
    for (const t of sampleTimes) {
      // Compute phase of each oscillator at time t
      const phases = frequencies.map(f => (2 * Math.PI * f * t) % (2 * Math.PI));
      
      // Compute circular variance of phases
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
  
  // ==========================================================================
  // SYLLABLE DETECTION
  // ==========================================================================
  
  /**
   * Detect syllable boundaries based on frequency patterns
   * 
   * Syllables are typically: consonant-vowel or consonant-vowel-consonant
   * Boundaries occur at frequency "valleys" (transition points)
   */
  private detectSyllableBoundaries(spectrum: FrequencySpectrum): number[] {
    const boundaries: number[] = [];
    const components = spectrum.components;
    
    if (components.length < 3) return [];
    
    // Look for transitions from OVERTONE/HARMONIC to FUNDAMENTAL
    for (let i = 1; i < components.length - 1; i++) {
      const prev = components[i - 1].category;
      const curr = components[i].category;
      const next = components[i + 1].category;
      
      // Boundary before a vowel that follows a non-vowel
      if (curr === 'FUNDAMENTAL' && prev !== 'FUNDAMENTAL' && prev !== 'SILENCE') {
        boundaries.push(i);
      }
      
      // Also check for frequency valleys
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
  
  // ==========================================================================
  // HELPER METHODS
  // ==========================================================================
  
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

// =============================================================================
// PAIRWISE RESONANCE FUNCTIONS
// =============================================================================

/**
 * Compute dissonance between two frequencies
 * 
 * Based on Plomp-Levelt critical bandwidth model
 */
export function computeDissonance(f1: number, f2: number): number {
  if (f1 === 0 || f2 === 0) return 0;
  
  const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
  const ratio = high / low;
  
  // Critical bandwidth (simplified model)
  // Maximum roughness at ~1.25 semitones (ratio ≈ 1.07)
  const criticalBandwidth = 0.25 * low;
  const freqDiff = high - low;
  
  // Dissonance peaks at about 1/4 of critical bandwidth
  const x = freqDiff / criticalBandwidth;
  
  // Plomp-Levelt curve approximation
  const dissonance = x * Math.exp(1 - x);
  
  return Math.min(1, dissonance);
}

/**
 * Check if two frequencies are in harmonic relationship
 */
export function isHarmonic(f1: number, f2: number, tolerance: number = 0.05): boolean {
  if (f1 === 0 || f2 === 0) return false;
  
  const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1];
  const ratio = high / low;
  
  // Check if ratio is close to a simple fraction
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

/**
 * Compute beat frequency between two frequencies
 */
export function computeBeatFrequency(f1: number, f2: number): number {
  return Math.abs(f1 - f2);
}

/**
 * Check if a set of frequencies forms a harmonic bundle (word-group)
 */
export function isHarmonicBundle(frequencies: number[], threshold: number = 0.5): boolean {
  const field = new ResonanceField({ stabilityThreshold: threshold });
  const result = field.computeResonance(frequencies);
  return result.isStable;
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a resonance field with custom configuration
 */
export function createResonanceField(config?: {
  stabilityThreshold?: number;
  beatThreshold?: number;
}): ResonanceField {
  return new ResonanceField(config);
}

/**
 * Quick analysis of a word's harmonic properties
 */
export function analyzeWordResonance(word: string): WordGroupResonance {
  const field = new ResonanceField();
  return field.analyzeWordGroup(word);
}

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type { ResonanceResult, HarmonicInterval, WordGroupResonance };
