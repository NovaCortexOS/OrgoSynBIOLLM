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
 * This is how the cochlea decodes sound.
 * This is how the brain processes language.
 * This is how BioLLM decodes meaning.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import type { Phase } from './quantum/quantum-types';
import type { FrequencySpectrum, FrequencyComponent, FrequencyCategory } from './letter-frequency';
import { 
  LETTER_FREQUENCY, 
  getLetterFrequencyOrDefault,
  computeStringFrequencySpectrum,
} from './letter-frequency';
import type { ResonanceResult, WordGroupResonance } from './resonance-field';
import { ResonanceField, isHarmonicBundle } from './resonance-field';

// =============================================================================
// TRAJECTORY TYPES
// =============================================================================

/**
 * A single point in Adam's trajectory through the frequency field
 */
export interface TrajectoryFrequencyPoint {
  /** Position in the semantic manifold */
  readonly position: ManifoldCoordinate;
  
  /** Global tick (time) */
  readonly tick: GlobalTick;
  
  /** Frequencies encountered at this position */
  readonly encounteredFrequencies: readonly number[];
  
  /** Letters corresponding to those frequencies */
  readonly encounteredLetters: readonly string[];
  
  /** Current phase (from Berry accumulation) */
  readonly phase: Phase;
  
  /** Amplitude (from wavefunction) */
  readonly amplitude: number;
  
  /** Velocity magnitude at this point */
  readonly speed: number;
  
  /** Local resonance result */
  readonly localResonance: ResonanceResult;
}

/**
 * Complete frequency spectrum from a trajectory
 */
export interface TrajectorySpectrum {
  /** Time-domain signal: frequency encounters over time */
  readonly timeSeries: readonly TrajectoryFrequencyPoint[];
  
  /** Frequency-domain: aggregated spectral components */
  readonly frequencyComponents: readonly SpectralComponent[];
  
  /** Total energy in the spectrum */
  readonly totalEnergy: number;
  
  /** Dominant frequency modes */
  readonly dominantModes: readonly DominantMode[];
  
  /** Overall resonance properties */
  readonly overallResonance: ResonanceResult;
  
  /** Duration of trajectory (ticks) */
  readonly duration: number;
}

/**
 * A component in the frequency spectrum
 */
export interface SpectralComponent {
  /** The frequency */
  readonly frequency: number;
  
  /** Amplitude (occurrence weight) */
  readonly amplitude: number;
  
  /** Phase (accumulated Berry phase at this frequency) */
  readonly phase: number;
  
  /** Energy: amplitude² × frequency */
  readonly energy: number;
  
  /** Associated letter(s) */
  readonly letters: readonly string[];
  
  /** Category */
  readonly category: FrequencyCategory;
}

/**
 * A dominant frequency mode (peak in spectrum)
 */
export interface DominantMode {
  readonly frequency: number;
  readonly amplitude: number;
  readonly rank: number;  // 1 = highest, 2 = second highest, etc.
  readonly harmonicNumber: number;  // Relation to fundamental
}

// =============================================================================
// DECODED WORD-GROUP
// =============================================================================

/**
 * A decoded word-group from trajectory analysis
 */
export interface DecodedWordGroup {
  /** Frequencies that form this word-group */
  readonly frequencies: readonly number[];
  
  /** Resonance score [0, 1] */
  readonly resonanceScore: number;
  
  /** Suggested letters (most likely given frequencies) */
  readonly suggestedLetters: readonly string[];
  
  /** Is this a stable harmonic bundle? */
  readonly isHarmonicBundle: boolean;
  
  /** Start index in trajectory */
  readonly startIndex: number;
  
  /** End index in trajectory */
  readonly endIndex: number;
  
  /** Confidence in this word-group [0, 1] */
  readonly confidence: number;
  
  /** Semantic category guess based on frequency pattern */
  readonly semanticHint: 'NOUN' | 'VERB' | 'ADJECTIVE' | 'CONNECTOR' | 'UNKNOWN';
}

/**
 * Complete decoded output from trajectory
 */
export interface DecodedOutput {
  /** Word-groups extracted from trajectory */
  readonly wordGroups: readonly DecodedWordGroup[];
  
  /** Full trajectory spectrum */
  readonly spectrum: TrajectorySpectrum;
  
  /** Reconstructed text (best guess) */
  readonly reconstructedText: string;
  
  /** Overall decoding confidence [0, 1] */
  readonly confidence: number;
  
  /** Syntactic validity score [0, 1] */
  readonly syntacticValidity: number;
  
  /** Decoding metadata */
  readonly metadata: {
    readonly trajectoryLength: number;
    readonly wordGroupCount: number;
    readonly totalFrequencyEncounters: number;
    readonly averageResonance: number;
    readonly decodingDuration: number;
  };
}

// =============================================================================
// FOURIER DECODER CLASS
// =============================================================================

/**
 * FourierDecoder — Transforms trajectories into word-groups
 * 
 * The decoder doesn't "translate" positions to tokens.
 * The decoder READS the frequency spectrum of the trajectory.
 * Word-groups emerge as resonant structures in the spectrum.
 */
export class FourierDecoder {
  private readonly resonanceField: ResonanceField;
  private readonly trajectoryPoints: TrajectoryFrequencyPoint[] = [];
  private readonly config: FourierDecoderConfig;
  
  // Cached spectrum (invalidated when trajectory changes)
  private cachedSpectrum: TrajectorySpectrum | null = null;
  
  constructor(config: Partial<FourierDecoderConfig> = {}) {
    this.config = { ...DEFAULT_FOURIER_DECODER_CONFIG, ...config };
    this.resonanceField = new ResonanceField({
      stabilityThreshold: this.config.resonanceThreshold,
    });
  }
  
  // ==========================================================================
  // TRAJECTORY RECORDING
  // ==========================================================================
  
  /**
   * Record a trajectory point
   * 
   * Call this at each step of Adam's geodesic motion.
   */
  recordTrajectoryPoint(point: TrajectoryFrequencyPoint): void {
    this.trajectoryPoints.push(point);
    this.cachedSpectrum = null; // Invalidate cache
    
    // Prune old points if trajectory exceeds max length
    while (this.trajectoryPoints.length > this.config.maxTrajectoryLength) {
      this.trajectoryPoints.shift();
    }
  }
  
  /**
   * Record from position and nearby letters
   * 
   * Convenience method that builds the full TrajectoryFrequencyPoint.
   */
  recordFromPosition(
    position: ManifoldCoordinate,
    tick: GlobalTick,
    nearbyLetters: string[],
    phase: Phase,
    amplitude: number,
    velocity: Vector3D
  ): TrajectoryFrequencyPoint {
    // Get frequencies for nearby letters
    const encounteredFrequencies = nearbyLetters.map(char => 
      getLetterFrequencyOrDefault(char).frequency
    );
    
    // Compute local resonance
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
  
  /**
   * Clear the trajectory buffer
   */
  clearTrajectory(): void {
    this.trajectoryPoints.length = 0;
    this.cachedSpectrum = null;
  }
  
  /**
   * Get current trajectory length
   */
  getTrajectoryLength(): number {
    return this.trajectoryPoints.length;
  }
  
  // ==========================================================================
  // SPECTRUM COMPUTATION
  // ==========================================================================
  
  /**
   * Compute the frequency spectrum of the trajectory
   * 
   * This is the Fourier transform of the trajectory through frequency space.
   */
  computeSpectrum(): TrajectorySpectrum {
    if (this.cachedSpectrum) {
      return this.cachedSpectrum;
    }
    
    if (this.trajectoryPoints.length === 0) {
      return this.emptySpectrum();
    }
    
    // Aggregate frequency encounters across trajectory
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
    
    // Convert to spectral components
    const frequencyComponents: SpectralComponent[] = [];
    let totalEnergy = 0;
    
    for (const [frequency, data] of frequencyMap) {
      const amplitude = data.amplitude / this.trajectoryPoints.length;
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
    
    // Sort by amplitude to find dominant modes
    frequencyComponents.sort((a, b) => b.amplitude - a.amplitude);
    
    // Extract dominant modes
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
    
    // Compute overall resonance
    const allFrequencies = frequencyComponents.map(c => c.frequency);
    const overallResonance = this.resonanceField.computeResonance(allFrequencies);
    
    // Duration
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
  
  // ==========================================================================
  // WORD-GROUP EXTRACTION
  // ==========================================================================
  
  /**
   * Extract word-groups from the trajectory spectrum
   * 
   * Word-groups are stable harmonic bundles — frequencies that resonate together.
   */
  extractWordGroups(): DecodedWordGroup[] {
    const spectrum = this.computeSpectrum();
    const wordGroups: DecodedWordGroup[] = [];
    
    if (spectrum.timeSeries.length === 0) {
      return wordGroups;
    }
    
    // Sliding window to detect resonant regions
    const windowSize = this.config.wordGroupWindowSize;
    let windowStart = 0;
    
    while (windowStart < spectrum.timeSeries.length) {
      // Find extent of current resonant region
      let windowEnd = windowStart + 1;
      
      while (windowEnd < spectrum.timeSeries.length && 
             windowEnd - windowStart < windowSize) {
        // Check if adding next point maintains resonance
        const windowPoints = spectrum.timeSeries.slice(windowStart, windowEnd + 1);
        const windowFreqs = windowPoints.flatMap(p => [...p.encounteredFrequencies]);
        
        if (isHarmonicBundle(windowFreqs, this.config.resonanceThreshold)) {
          windowEnd++;
        } else {
          break;
        }
      }
      
      // Extract word-group from this window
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
      
      // Move to next potential word-group
      windowStart = windowEnd;
    }
    
    return wordGroups;
  }
  
  /**
   * Extract a single word-group from a window of trajectory points
   */
  private extractWordGroupFromWindow(
    points: readonly TrajectoryFrequencyPoint[],
    startIndex: number,
    endIndex: number
  ): DecodedWordGroup {
    // Collect all frequencies in window
    const allFrequencies = points.flatMap(p => [...p.encounteredFrequencies]);
    const allLetters = points.flatMap(p => [...p.encounteredLetters]);
    
    // Compute resonance
    const resonance = this.resonanceField.computeResonance(allFrequencies);
    
    // Determine most likely letters by frequency matching
    const letterVotes = new Map<string, number>();
    for (const letter of allLetters) {
      letterVotes.set(letter, (letterVotes.get(letter) || 0) + 1);
    }
    
    // Sort by vote count
    const suggestedLetters = Array.from(letterVotes.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([letter]) => letter);
    
    // Compute confidence based on resonance and consistency
    const uniqueFreqs = new Set(allFrequencies).size;
    const consistency = uniqueFreqs / Math.max(1, allFrequencies.length);
    const confidence = resonance.consonance * (1 - consistency * 0.5);
    
    // Guess semantic category based on frequency distribution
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
  
  /**
   * Guess semantic category from frequency pattern
   * 
   * This is heuristic based on phonetic patterns:
   * - Nouns tend to have balanced vowel/consonant ratios
   * - Verbs often have more consonant clusters
   * - Adjectives tend to be vowel-rich
   * - Connectors (the, of, and) have specific frequency signatures
   */
  private guessSemanticCategory(
    frequencies: number[]
  ): 'NOUN' | 'VERB' | 'ADJECTIVE' | 'CONNECTOR' | 'UNKNOWN' {
    if (frequencies.length === 0) return 'UNKNOWN';
    
    // Get letters for these frequencies
    const letters: string[] = [];
    for (const freq of frequencies) {
      for (const [char, params] of Object.entries(LETTER_FREQUENCY)) {
        if (Math.abs(params.frequency - freq) < 0.01) {
          letters.push(char);
          break;
        }
      }
    }
    
    // Count vowels
    const vowelCount = letters.filter(l => 'aeiouAEIOU'.includes(l)).length;
    const vowelRatio = vowelCount / Math.max(1, letters.length);
    
    // Mean frequency (vowels are lower frequency)
    const meanFreq = frequencies.reduce((a, b) => a + b, 0) / frequencies.length;
    
    if (letters.length <= 3 && vowelRatio > 0.3) {
      return 'CONNECTOR';  // Short, vowel-containing words
    } else if (vowelRatio > 0.5) {
      return 'ADJECTIVE';  // Vowel-rich
    } else if (meanFreq > 1.1) {
      return 'VERB';  // Consonant-heavy
    } else {
      return 'NOUN';  // Balanced
    }
  }
  
  // ==========================================================================
  // FULL DECODING
  // ==========================================================================
  
  /**
   * Decode the trajectory into text
   * 
   * This is THE decoder function — the culmination of the frequency layer.
   * The trajectory IS text, expressed in the frequency basis.
   * This function reads that expression.
   */
  decodeTrajectory(): DecodedOutput {
    const startTime = Date.now();
    
    const spectrum = this.computeSpectrum();
    const wordGroups = this.extractWordGroups();
    
    // Reconstruct text from word-groups
    const reconstructedText = this.reconstructText(wordGroups);
    
    // Compute overall confidence
    const confidence = wordGroups.length > 0
      ? wordGroups.reduce((sum, g) => sum + g.confidence, 0) / wordGroups.length
      : 0;
    
    // Syntactic validity based on word-group patterns
    const syntacticValidity = this.computeSyntacticValidity(wordGroups);
    
    // Average resonance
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
  
  /**
   * Reconstruct text from decoded word-groups
   */
  private reconstructText(wordGroups: DecodedWordGroup[]): string {
    if (wordGroups.length === 0) return '';
    
    // Join suggested letters from each word-group
    const parts: string[] = [];
    
    for (const group of wordGroups) {
      if (group.suggestedLetters.length > 0) {
        // Take unique letters in order of frequency dominance
        const unique = [...new Set(group.suggestedLetters)];
        parts.push(unique.join(''));
      }
    }
    
    // Join with spaces (word-groups are word-like units)
    return parts.join(' ');
  }
  
  /**
   * Compute syntactic validity based on word-group sequence
   * 
   * Valid syntax has:
   * - Alternating semantic categories
   * - Proper connector placement
   * - No consecutive verb-verb or adjective-adjective
   */
  private computeSyntacticValidity(wordGroups: DecodedWordGroup[]): number {
    if (wordGroups.length <= 1) return 1;
    
    let validTransitions = 0;
    const totalTransitions = wordGroups.length - 1;
    
    for (let i = 0; i < totalTransitions; i++) {
      const current = wordGroups[i].semanticHint;
      const next = wordGroups[i + 1].semanticHint;
      
      // Valid transitions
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
  
  // ==========================================================================
  // HELPER METHODS
  // ==========================================================================
  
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
  
  /**
   * Get the raw trajectory points
   */
  getTrajectoryPoints(): readonly TrajectoryFrequencyPoint[] {
    return this.trajectoryPoints;
  }
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface FourierDecoderConfig {
  /** Maximum trajectory points to keep */
  readonly maxTrajectoryLength: number;
  
  /** Resonance threshold for word-group detection */
  readonly resonanceThreshold: number;
  
  /** Minimum confidence for word-group inclusion */
  readonly minWordGroupConfidence: number;
  
  /** Window size for word-group detection */
  readonly wordGroupWindowSize: number;
  
  /** Maximum dominant modes to track */
  readonly maxDominantModes: number;
}

export const DEFAULT_FOURIER_DECODER_CONFIG: FourierDecoderConfig = {
  maxTrajectoryLength: 10000,
  resonanceThreshold: 0.4,
  minWordGroupConfidence: 0.3,
  wordGroupWindowSize: 10,
  maxDominantModes: 20,
} as const;

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a Fourier decoder
 */
export function createFourierDecoder(
  config?: Partial<FourierDecoderConfig>
): FourierDecoder {
  return new FourierDecoder(config);
}

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type {
  TrajectoryFrequencyPoint,
  TrajectorySpectrum,
  SpectralComponent,
  DominantMode,
  DecodedWordGroup,
  DecodedOutput,
};
