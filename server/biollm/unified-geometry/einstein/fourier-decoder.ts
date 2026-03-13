/**
 * FOURIER DECODER — Trajectory → Frequency Spectrum → Word-Groups
 * 
 * THE FUNDAMENTAL INSIGHT (Einstein):
 *   "At a later stage this direct connection is lost in so far as some words
 *    convey relations to perceptions only if used in connection with other
 *    words. Then WORD-GROUPS rather than single words refer to perceptions."
 * 
 * THE DECODER IS NOT: position → token
 * THE DECODER IS: The trajectory itself
 * 
 * 1. Adam moves through letter-masses along geodesics
 * 2. Each letter oscillates at its natural frequency (f = m)
 * 3. The trajectory creates a resonance pattern (a chord)
 * 4. Word-groups emerge as stable harmonic bundles
 * 5. The Fourier transform of the trajectory IS the output
 * 
 * You don't decode the manifold position into text.
 * The manifold position IS text, expressed in the frequency basis.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 21, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import type { Phase } from './quantum/quantum-types';
import type { FrequencyCategory } from './letter-frequency';
import { LETTER_FREQUENCY, getLetterFrequencyOrDefault } from './letter-frequency';
import type { ResonanceResult } from './resonance-field';
import { ResonanceField, isHarmonicBundle } from './resonance-field';

export interface TrajectoryFrequencyPoint {
  readonly position: ManifoldCoordinate;
  readonly tick: GlobalTick;
  readonly encounteredFrequencies: readonly number[];
  readonly encounteredLetters: readonly string[];
  readonly phase: Phase;
  readonly amplitude: number;
  readonly speed: number;
  readonly localResonance: ResonanceResult;
}

export interface TrajectorySpectrum {
  readonly timeSeries: readonly TrajectoryFrequencyPoint[];
  readonly frequencyComponents: readonly SpectralComponent[];
  readonly totalEnergy: number;
  readonly dominantModes: readonly DominantMode[];
  readonly overallResonance: ResonanceResult;
  readonly duration: number;
}

export interface SpectralComponent {
  readonly frequency: number;
  readonly amplitude: number;
  readonly phase: number;
  readonly energy: number;
  readonly letters: readonly string[];
  readonly category: FrequencyCategory;
}

export interface DominantMode {
  readonly frequency: number;
  readonly amplitude: number;
  readonly rank: number;
  readonly harmonicNumber: number;
}

export interface DecodedWordGroup {
  readonly frequencies: readonly number[];
  readonly resonanceScore: number;
  readonly suggestedLetters: readonly string[];
  readonly isHarmonicBundle: boolean;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly confidence: number;
  readonly semanticHint: 'NOUN' | 'VERB' | 'ADJECTIVE' | 'CONNECTOR' | 'UNKNOWN';
}

export interface DecodedOutput {
  readonly wordGroups: readonly DecodedWordGroup[];
  readonly spectrum: TrajectorySpectrum;
  readonly reconstructedText: string;
  readonly confidence: number;
  readonly syntacticValidity: number;
  readonly metadata: {
    readonly trajectoryLength: number;
    readonly wordGroupCount: number;
    readonly totalFrequencyEncounters: number;
    readonly averageResonance: number;
    readonly decodingDuration: number;
  };
}

export interface FourierDecoderConfig {
  readonly maxTrajectoryLength: number;
  readonly resonanceThreshold: number;
  readonly minWordGroupConfidence: number;
  readonly wordGroupWindowSize: number;
  readonly maxDominantModes: number;
  readonly babelNoiseThreshold: number;
}

/**
 * BABEL NOISE THRESHOLD
 * 
 * Frequencies below this amplitude are filtered as "Babel chatter" - 
 * the random noise of the Library's infinite permutations.
 * 
 * Only high-amplitude peaks (resonant letters) pass through to
 * form meaningful word-groups.
 * 
 * Higher = more selective, fewer letters pass through
 * Lower = more permissive, more noise leaks through
 */
export const BABEL_NOISE_THRESHOLD = 0.15;

export const DEFAULT_FOURIER_DECODER_CONFIG: FourierDecoderConfig = {
  maxTrajectoryLength: 10000,
  resonanceThreshold: 0.4,
  minWordGroupConfidence: 0.3,
  wordGroupWindowSize: 10,
  maxDominantModes: 20,
  babelNoiseThreshold: BABEL_NOISE_THRESHOLD,
} as const;

export class FourierDecoder {
  private readonly resonanceField: ResonanceField;
  private readonly trajectoryPoints: TrajectoryFrequencyPoint[] = [];
  private readonly config: FourierDecoderConfig;
  private cachedSpectrum: TrajectorySpectrum | null = null;
  
  constructor(config: Partial<FourierDecoderConfig> = {}) {
    this.config = { ...DEFAULT_FOURIER_DECODER_CONFIG, ...config };
    this.resonanceField = new ResonanceField({
      stabilityThreshold: this.config.resonanceThreshold,
    });
  }
  
  recordTrajectoryPoint(point: TrajectoryFrequencyPoint): void {
    this.trajectoryPoints.push(point);
    this.cachedSpectrum = null;
    while (this.trajectoryPoints.length > this.config.maxTrajectoryLength) {
      this.trajectoryPoints.shift();
    }
  }
  
  recordFromPosition(
    position: ManifoldCoordinate,
    tick: GlobalTick,
    nearbyLetters: string[],
    phase: Phase,
    amplitude: number,
    velocity: Vector3D
  ): TrajectoryFrequencyPoint {
    const encounteredFrequencies = nearbyLetters.map(char => 
      getLetterFrequencyOrDefault(char).frequency
    );
    const localResonance = this.resonanceField.computeResonance(encounteredFrequencies);
    const speed = Math.sqrt(velocity.x ** 2 + velocity.y ** 2 + velocity.z ** 2);
    
    const point: TrajectoryFrequencyPoint = {
      position,
      tick,
      encounteredFrequencies,
      encounteredLetters: nearbyLetters,
      phase,
      amplitude,
      speed,
      localResonance,
    };
    
    this.recordTrajectoryPoint(point);
    return point;
  }
  
  clearTrajectory(): void {
    this.trajectoryPoints.length = 0;
    this.cachedSpectrum = null;
  }
  
  getTrajectoryLength(): number {
    return this.trajectoryPoints.length;
  }
  
  computeSpectrum(): TrajectorySpectrum {
    if (this.cachedSpectrum) return this.cachedSpectrum;
    if (this.trajectoryPoints.length === 0) return this.emptySpectrum();
    
    const frequencyMap = new Map<number, {
      amplitude: number;
      phase: number;
      letters: Set<string>;
      category: FrequencyCategory;
    }>();
    
    for (const point of this.trajectoryPoints) {
      for (let i = 0; i < point.encounteredFrequencies.length; i++) {
        const freq = point.encounteredFrequencies[i];
        const letter = point.encounteredLetters[i];
        const letterParams = getLetterFrequencyOrDefault(letter);
        
        if (!frequencyMap.has(freq)) {
          frequencyMap.set(freq, {
            amplitude: 0,
            phase: 0,
            letters: new Set(),
            category: letterParams.category,
          });
        }
        
        const entry = frequencyMap.get(freq)!;
        entry.amplitude += point.amplitude;
        entry.phase += point.phase;
        entry.letters.add(letter);
      }
    }
    
    const frequencyComponents: SpectralComponent[] = [];
    let totalEnergy = 0;
    
    for (const [frequency, data] of frequencyMap) {
      const amplitude = data.amplitude / this.trajectoryPoints.length;
      
      // Filter out Babel noise - only resonant frequencies pass through
      if (amplitude < this.config.babelNoiseThreshold) {
        continue;
      }
      
      const energy = amplitude * amplitude * frequency;
      
      frequencyComponents.push({
        frequency,
        amplitude,
        phase: data.phase / this.trajectoryPoints.length,
        energy,
        letters: Array.from(data.letters),
        category: data.category,
      });
      
      totalEnergy += energy;
    }
    
    frequencyComponents.sort((a, b) => b.amplitude - a.amplitude);
    
    const dominantModes: DominantMode[] = frequencyComponents
      .slice(0, this.config.maxDominantModes)
      .map((comp, index) => {
        const fundamental = frequencyComponents.length > 0 
          ? Math.min(...frequencyComponents.map(c => c.frequency).filter(f => f > 0))
          : 1;
        return {
          frequency: comp.frequency,
          amplitude: comp.amplitude,
          rank: index + 1,
          harmonicNumber: fundamental > 0 ? comp.frequency / fundamental : 1,
        };
      });
    
    const allFrequencies = frequencyComponents.map(c => c.frequency);
    const overallResonance = this.resonanceField.computeResonance(allFrequencies);
    
    const duration = this.trajectoryPoints.length > 0
      ? this.trajectoryPoints[this.trajectoryPoints.length - 1].tick - this.trajectoryPoints[0].tick
      : 0;
    
    this.cachedSpectrum = {
      timeSeries: [...this.trajectoryPoints],
      frequencyComponents,
      totalEnergy,
      dominantModes,
      overallResonance,
      duration,
    };
    
    return this.cachedSpectrum;
  }
  
  extractWordGroups(): DecodedWordGroup[] {
    const spectrum = this.computeSpectrum();
    const wordGroups: DecodedWordGroup[] = [];
    
    if (spectrum.timeSeries.length === 0) return wordGroups;
    
    const windowSize = this.config.wordGroupWindowSize;
    let windowStart = 0;
    
    while (windowStart < spectrum.timeSeries.length) {
      let windowEnd = windowStart + 1;
      
      while (windowEnd < spectrum.timeSeries.length && 
             windowEnd - windowStart < windowSize) {
        const windowPoints = spectrum.timeSeries.slice(windowStart, windowEnd + 1);
        const windowFreqs = windowPoints.flatMap(p => [...p.encounteredFrequencies]);
        
        if (isHarmonicBundle(windowFreqs, this.config.resonanceThreshold)) {
          windowEnd++;
        } else {
          break;
        }
      }
      
      if (windowEnd > windowStart) {
        const group = this.extractWordGroupFromWindow(
          spectrum.timeSeries.slice(windowStart, windowEnd),
          windowStart,
          windowEnd - 1
        );
        
        if (group.confidence >= this.config.minWordGroupConfidence) {
          wordGroups.push(group);
        }
      }
      
      windowStart = windowEnd;
    }
    
    return wordGroups;
  }
  
  private extractWordGroupFromWindow(
    points: readonly TrajectoryFrequencyPoint[],
    startIndex: number,
    endIndex: number
  ): DecodedWordGroup {
    const allFrequencies = points.flatMap(p => [...p.encounteredFrequencies]);
    const allLetters = points.flatMap(p => [...p.encounteredLetters]);
    
    const resonance = this.resonanceField.computeResonance(allFrequencies);
    
    const letterVotes = new Map<string, number>();
    for (const letter of allLetters) {
      letterVotes.set(letter, (letterVotes.get(letter) || 0) + 1);
    }
    
    const suggestedLetters = Array.from(letterVotes.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([letter]) => letter);
    
    const uniqueFreqs = new Set(allFrequencies).size;
    const consistency = uniqueFreqs / Math.max(1, allFrequencies.length);
    const confidence = resonance.consonance * (1 - consistency * 0.5);
    
    const semanticHint = this.guessSemanticCategory(allFrequencies);
    
    return {
      frequencies: [...new Set(allFrequencies)],
      resonanceScore: resonance.consonance,
      suggestedLetters,
      isHarmonicBundle: resonance.isStable,
      startIndex,
      endIndex,
      confidence,
      semanticHint,
    };
  }
  
  private guessSemanticCategory(frequencies: number[]): 'NOUN' | 'VERB' | 'ADJECTIVE' | 'CONNECTOR' | 'UNKNOWN' {
    if (frequencies.length === 0) return 'UNKNOWN';
    
    const letters: string[] = [];
    for (const freq of frequencies) {
      for (const [char, params] of Object.entries(LETTER_FREQUENCY)) {
        if (Math.abs(params.frequency - freq) < 0.01) {
          letters.push(char);
          break;
        }
      }
    }
    
    const vowelCount = letters.filter(l => 'aeiouAEIOU'.includes(l)).length;
    const vowelRatio = vowelCount / Math.max(1, letters.length);
    const meanFreq = frequencies.reduce((a, b) => a + b, 0) / frequencies.length;
    
    if (letters.length <= 3 && vowelRatio > 0.3) return 'CONNECTOR';
    else if (vowelRatio > 0.5) return 'ADJECTIVE';
    else if (meanFreq > 1.1) return 'VERB';
    else return 'NOUN';
  }
  
  decodeTrajectory(): DecodedOutput {
    const startTime = Date.now();
    const spectrum = this.computeSpectrum();
    const wordGroups = this.extractWordGroups();
    const reconstructedText = this.reconstructText(wordGroups);
    
    const confidence = wordGroups.length > 0
      ? wordGroups.reduce((sum, g) => sum + g.confidence, 0) / wordGroups.length
      : 0;
    
    const syntacticValidity = this.computeSyntacticValidity(wordGroups);
    
    const averageResonance = wordGroups.length > 0
      ? wordGroups.reduce((sum, g) => sum + g.resonanceScore, 0) / wordGroups.length
      : 0;
    
    const decodingDuration = Date.now() - startTime;
    
    return {
      wordGroups,
      spectrum,
      reconstructedText,
      confidence,
      syntacticValidity,
      metadata: {
        trajectoryLength: this.trajectoryPoints.length,
        wordGroupCount: wordGroups.length,
        totalFrequencyEncounters: spectrum.frequencyComponents.length,
        averageResonance,
        decodingDuration,
      },
    };
  }
  
  private reconstructText(wordGroups: DecodedWordGroup[]): string {
    if (wordGroups.length === 0) return '';
    
    const parts: string[] = [];
    for (const group of wordGroups) {
      if (group.suggestedLetters.length > 0) {
        const unique = [...new Set(group.suggestedLetters)];
        parts.push(unique.join(''));
      }
    }
    
    return parts.join(' ');
  }
  
  private computeSyntacticValidity(wordGroups: DecodedWordGroup[]): number {
    if (wordGroups.length <= 1) return 1;
    
    let validTransitions = 0;
    const totalTransitions = wordGroups.length - 1;
    
    for (let i = 0; i < totalTransitions; i++) {
      const current = wordGroups[i].semanticHint;
      const next = wordGroups[i + 1].semanticHint;
      
      const isValid = 
        (current === 'CONNECTOR' && next !== 'CONNECTOR') ||
        (current === 'ADJECTIVE' && next === 'NOUN') ||
        (current === 'NOUN' && (next === 'VERB' || next === 'CONNECTOR')) ||
        (current === 'VERB' && (next === 'NOUN' || next === 'ADJECTIVE' || next === 'CONNECTOR')) ||
        current === 'UNKNOWN' || next === 'UNKNOWN';
      
      if (isValid) validTransitions++;
    }
    
    return validTransitions / totalTransitions;
  }
  
  private emptySpectrum(): TrajectorySpectrum {
    return {
      timeSeries: [],
      frequencyComponents: [],
      totalEnergy: 0,
      dominantModes: [],
      overallResonance: this.resonanceField.computeResonance([]),
      duration: 0,
    };
  }
  
  getTrajectoryPoints(): readonly TrajectoryFrequencyPoint[] {
    return this.trajectoryPoints;
  }
}

export function createFourierDecoder(config?: Partial<FourierDecoderConfig>): FourierDecoder {
  return new FourierDecoder(config);
}
