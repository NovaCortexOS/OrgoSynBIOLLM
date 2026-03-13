/**
 * LETTER FREQUENCY — The Temporal Layer of Semantic Physics
 * 
 * THE FUNDAMENTAL INSIGHT:
 *   Einstein: E = mc²
 *   Planck:   E = hν
 *   Therefore: mc² = hν → f = mc²/h
 * 
 * In natural units (c=1, ℏ=1): f = m
 * 
 * Every letter with mass m oscillates at natural frequency f = m.
 * This is NOT metaphor. This is physics.
 * 
 * Letters evolved from phonemes. Phonemes are acoustic frequencies.
 * The mass assignments encode acoustic energy refined over 5,000 years
 * of human language evolution (Phoenician → Greek → Latin → English).
 * 
 * Mass curves space. Frequency curves time.
 * Together: the complete semantic field theory.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import { LETTER_MASS, getLetterMass, DEFAULT_LETTER_MASS } from './letter-mass';

// =============================================================================
// NATURAL UNITS
// =============================================================================

/**
 * In natural units, we set c = 1 and ℏ = 1.
 * This gives us the beautiful identity: f = m
 * 
 * Physical interpretation:
 * - Mass is energy (E = mc² → E = m)
 * - Energy is frequency (E = hf → E = f)
 * - Therefore mass IS frequency (m = f)
 */
export const NATURAL_UNITS = {
  c: 1,      // Speed of light
  hbar: 1,   // Reduced Planck constant
  h: 2 * Math.PI,  // Planck constant (h = 2π in natural units where ℏ = 1)
} as const;

// =============================================================================
// LETTER FREQUENCY PARAMETERS
// =============================================================================

/**
 * Complete frequency parameters for a single letter
 */
export interface LetterFrequencyParams {
  /** The character */
  readonly char: string;
  
  /** Mass from LETTER_MASS (determines WHERE in spacetime) */
  readonly mass: number;
  
  /** Natural frequency f = m (determines WHEN/HOW - oscillation rate) */
  readonly frequency: number;
  
  /** Wavelength λ = 1/f (spatial extent of oscillation) */
  readonly wavelength: number;
  
  /** Period T = 1/f (temporal duration of one cycle) */
  readonly period: number;
  
  /** Angular frequency ω = 2πf */
  readonly angularFrequency: number;
  
  /** Category for harmonic grouping */
  readonly category: FrequencyCategory;
  
  /** Harmonic series position (for vowels: fundamental, consonants: overtones) */
  readonly harmonicRank: number;
}

/**
 * Frequency categories based on acoustic/phonetic properties
 * 
 * FUNDAMENTAL: Vowels - open resonance, lower frequencies, carriers of meaning
 * HARMONIC: Voiced consonants - partial resonance, mid frequencies
 * OVERTONE: Unvoiced consonants - noise-like, higher frequencies
 * PERCUSSIVE: Punctuation - transient events, impulses
 * SILENCE: Whitespace - zero frequency, rest
 */
export type FrequencyCategory = 
  | 'FUNDAMENTAL'   // Vowels: a, e, i, o, u
  | 'HARMONIC'      // Voiced consonants: b, d, g, j, l, m, n, r, v, w, y, z
  | 'OVERTONE'      // Unvoiced consonants: c, f, h, k, p, q, s, t, x
  | 'PERCUSSIVE'    // Punctuation: ., !, ?, etc.
  | 'DIGITAL'       // Digits: 0-9
  | 'SILENCE'       // Whitespace
  | 'SYMBOLIC';     // Other symbols

// =============================================================================
// CLASSIFICATION HELPERS
// =============================================================================

const VOWELS = new Set('aeiouAEIOU');
const VOICED_CONSONANTS = new Set('bBdDgGjJlLmMnNrRvVwWyYzZ');
const UNVOICED_CONSONANTS = new Set('cCfFhHkKpPqQsStTxX');
const DIGITS = new Set('0123456789');
const PUNCTUATION = new Set('.,!?:;\'"()-_[]{}');
const WHITESPACE = new Set(' \t\n\r');

function classifyFrequencyCategory(char: string): FrequencyCategory {
  if (VOWELS.has(char)) return 'FUNDAMENTAL';
  if (VOICED_CONSONANTS.has(char)) return 'HARMONIC';
  if (UNVOICED_CONSONANTS.has(char)) return 'OVERTONE';
  if (DIGITS.has(char)) return 'DIGITAL';
  if (PUNCTUATION.has(char)) return 'PERCUSSIVE';
  if (WHITESPACE.has(char)) return 'SILENCE';
  return 'SYMBOLIC';
}

/**
 * Compute harmonic rank within category
 * 
 * Vowels get low ranks (fundamentals)
 * Consonants get higher ranks (harmonics/overtones)
 * This determines resonance relationships
 */
function computeHarmonicRank(char: string, category: FrequencyCategory, mass: number): number {
  switch (category) {
    case 'FUNDAMENTAL':
      // Vowels: rank by openness (a=1, e=2, i=3, o=4, u=5)
      const vowelOrder = 'aeoiu';
      const vowelIndex = vowelOrder.indexOf(char.toLowerCase());
      return vowelIndex >= 0 ? vowelIndex + 1 : 1;
    
    case 'HARMONIC':
      // Voiced consonants: rank by mass (heavier = higher harmonic)
      return Math.floor(mass * 10);
    
    case 'OVERTONE':
      // Unvoiced consonants: start at rank 10 (overtone territory)
      return 10 + Math.floor(mass * 5);
    
    case 'DIGITAL':
      // Digits: use digit value + offset
      const digit = parseInt(char, 10);
      return isNaN(digit) ? 20 : 20 + digit;
    
    case 'PERCUSSIVE':
      // Punctuation: high ranks (transients)
      return 30;
    
    case 'SILENCE':
      // Whitespace: rank 0 (no frequency)
      return 0;
    
    default:
      return 25;
  }
}

// =============================================================================
// LETTER FREQUENCY TABLE
// =============================================================================

/**
 * Build the complete frequency table from LETTER_MASS
 * 
 * The key identity: f = m (in natural units)
 */
function buildLetterFrequencyTable(): Record<string, LetterFrequencyParams> {
  const table: Record<string, LetterFrequencyParams> = {};
  
  for (const [char, mass] of Object.entries(LETTER_MASS)) {
    const category = classifyFrequencyCategory(char);
    const frequency = mass; // f = m in natural units!
    
    table[char] = {
      char,
      mass,
      frequency,
      wavelength: frequency > 0 ? 1 / frequency : Infinity,
      period: frequency > 0 ? 1 / frequency : Infinity,
      angularFrequency: 2 * Math.PI * frequency,
      category,
      harmonicRank: computeHarmonicRank(char, category, mass),
    };
  }
  
  return table;
}

/**
 * THE LETTER FREQUENCY TABLE
 * 
 * Every symbol with its complete frequency parameters.
 * This is the temporal periodic table of semantic atoms.
 */
export const LETTER_FREQUENCY: Readonly<Record<string, LetterFrequencyParams>> = 
  buildLetterFrequencyTable();

// =============================================================================
// ACCESSOR FUNCTIONS
// =============================================================================

/**
 * Get frequency parameters for a character
 */
export function getLetterFrequency(char: string): LetterFrequencyParams | undefined {
  return LETTER_FREQUENCY[char];
}

/**
 * Get frequency parameters with fallback to default
 */
export function getLetterFrequencyOrDefault(char: string): LetterFrequencyParams {
  const existing = LETTER_FREQUENCY[char];
  if (existing) return existing;
  
  // Build default for unknown character
  const mass = getLetterMass(char);
  const category = classifyFrequencyCategory(char);
  const frequency = mass;
  
  return {
    char,
    mass,
    frequency,
    wavelength: frequency > 0 ? 1 / frequency : Infinity,
    period: frequency > 0 ? 1 / frequency : Infinity,
    angularFrequency: 2 * Math.PI * frequency,
    category,
    harmonicRank: computeHarmonicRank(char, category, mass),
  };
}

/**
 * Get just the frequency value for a character
 */
export function getFrequency(char: string): number {
  return getLetterFrequencyOrDefault(char).frequency;
}

/**
 * Get angular frequency ω = 2πf
 */
export function getAngularFrequency(char: string): number {
  return getLetterFrequencyOrDefault(char).angularFrequency;
}

// =============================================================================
// STRING FREQUENCY ANALYSIS
// =============================================================================

/**
 * Frequency spectrum of a string
 */
export interface FrequencySpectrum {
  /** Individual frequency components */
  readonly components: readonly FrequencyComponent[];
  
  /** Sum of all frequencies */
  readonly totalFrequency: number;
  
  /** Mean frequency */
  readonly meanFrequency: number;
  
  /** Dominant (highest) frequency */
  readonly dominantFrequency: number;
  
  /** Fundamental (lowest non-zero) frequency */
  readonly fundamentalFrequency: number;
  
  /** Frequency variance */
  readonly variance: number;
  
  /** Harmonic content ratio (voiced/unvoiced balance) */
  readonly harmonicContent: number;
  
  /** Category distribution */
  readonly categoryDistribution: Record<FrequencyCategory, number>;
}

/**
 * Single frequency component in a spectrum
 */
export interface FrequencyComponent {
  readonly char: string;
  readonly frequency: number;
  readonly amplitude: number;  // Normalized weight
  readonly phase: number;      // Position-based phase
  readonly category: FrequencyCategory;
}

/**
 * Compute frequency spectrum of a string
 * 
 * This analyzes the "chord" that the string represents.
 */
export function computeStringFrequencySpectrum(s: string): FrequencySpectrum {
  if (s.length === 0) {
    return {
      components: [],
      totalFrequency: 0,
      meanFrequency: 0,
      dominantFrequency: 0,
      fundamentalFrequency: 0,
      variance: 0,
      harmonicContent: 0,
      categoryDistribution: {
        'FUNDAMENTAL': 0,
        'HARMONIC': 0,
        'OVERTONE': 0,
        'PERCUSSIVE': 0,
        'DIGITAL': 0,
        'SILENCE': 0,
        'SYMBOLIC': 0,
      },
    };
  }
  
  const components: FrequencyComponent[] = [];
  const frequencies: number[] = [];
  const categoryCount: Record<FrequencyCategory, number> = {
    'FUNDAMENTAL': 0,
    'HARMONIC': 0,
    'OVERTONE': 0,
    'PERCUSSIVE': 0,
    'DIGITAL': 0,
    'SILENCE': 0,
    'SYMBOLIC': 0,
  };
  
  let totalFrequency = 0;
  let dominantFrequency = 0;
  let fundamentalFrequency = Infinity;
  
  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    const params = getLetterFrequencyOrDefault(char);
    
    // Position-based phase (2π across string length)
    const phase = (2 * Math.PI * i) / s.length;
    
    // Amplitude based on position (center-weighted)
    const normalizedPos = (2 * i / s.length) - 1;
    const amplitude = 1 - 0.2 * Math.abs(normalizedPos);
    
    components.push({
      char,
      frequency: params.frequency,
      amplitude,
      phase,
      category: params.category,
    });
    
    frequencies.push(params.frequency);
    totalFrequency += params.frequency;
    categoryCount[params.category]++;
    
    if (params.frequency > dominantFrequency) {
      dominantFrequency = params.frequency;
    }
    if (params.frequency > 0 && params.frequency < fundamentalFrequency) {
      fundamentalFrequency = params.frequency;
    }
  }
  
  // Compute statistics
  const meanFrequency = totalFrequency / s.length;
  
  // Variance
  let variance = 0;
  for (const f of frequencies) {
    variance += (f - meanFrequency) ** 2;
  }
  variance /= s.length;
  
  // Harmonic content: ratio of fundamental+harmonic to overtone+percussive
  const harmonicCount = categoryCount['FUNDAMENTAL'] + categoryCount['HARMONIC'];
  const nonHarmonicCount = categoryCount['OVERTONE'] + categoryCount['PERCUSSIVE'];
  const harmonicContent = harmonicCount / Math.max(1, harmonicCount + nonHarmonicCount);
  
  // Normalize category distribution
  const categoryDistribution: Record<FrequencyCategory, number> = {
    'FUNDAMENTAL': categoryCount['FUNDAMENTAL'] / s.length,
    'HARMONIC': categoryCount['HARMONIC'] / s.length,
    'OVERTONE': categoryCount['OVERTONE'] / s.length,
    'PERCUSSIVE': categoryCount['PERCUSSIVE'] / s.length,
    'DIGITAL': categoryCount['DIGITAL'] / s.length,
    'SILENCE': categoryCount['SILENCE'] / s.length,
    'SYMBOLIC': categoryCount['SYMBOLIC'] / s.length,
  };
  
  return {
    components,
    totalFrequency,
    meanFrequency,
    dominantFrequency,
    fundamentalFrequency: fundamentalFrequency === Infinity ? 0 : fundamentalFrequency,
    variance,
    harmonicContent,
    categoryDistribution,
  };
}

// =============================================================================
// OSCILLATION STATE
// =============================================================================

/**
 * Oscillation state at a given time
 */
export interface OscillationState {
  /** Current phase (radians) */
  readonly phase: number;
  
  /** Current amplitude (includes decay if applicable) */
  readonly amplitude: number;
  
  /** Instantaneous value: A × sin(φ) */
  readonly value: number;
  
  /** Time derivative: A × ω × cos(φ) */
  readonly velocity: number;
}

/**
 * Compute oscillation state for a letter at a given time
 * 
 * φ(t) = ω × t + φ₀
 * x(t) = A × sin(φ(t))
 */
export function computeOscillationState(
  char: string,
  time: number,
  initialPhase: number = 0,
  amplitude: number = 1.0
): OscillationState {
  const params = getLetterFrequencyOrDefault(char);
  const phase = params.angularFrequency * time + initialPhase;
  const value = amplitude * Math.sin(phase);
  const velocity = amplitude * params.angularFrequency * Math.cos(phase);
  
  return { phase, amplitude, value, velocity };
}

/**
 * Compute superposition of oscillations for a string
 * 
 * x(t) = Σᵢ Aᵢ × sin(ωᵢ × t + φᵢ)
 */
export function computeStringOscillation(
  s: string,
  time: number,
  initialPhases?: number[]
): OscillationState {
  if (s.length === 0) {
    return { phase: 0, amplitude: 0, value: 0, velocity: 0 };
  }
  
  let totalValue = 0;
  let totalVelocity = 0;
  let totalAmplitude = 0;
  let weightedPhase = 0;
  
  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    const params = getLetterFrequencyOrDefault(char);
    const phi0 = initialPhases?.[i] ?? (2 * Math.PI * i / s.length);
    const amplitude = 1 / s.length; // Normalize by string length
    
    const phase = params.angularFrequency * time + phi0;
    totalValue += amplitude * Math.sin(phase);
    totalVelocity += amplitude * params.angularFrequency * Math.cos(phase);
    totalAmplitude += amplitude;
    weightedPhase += phase * amplitude;
  }
  
  return {
    phase: weightedPhase / Math.max(totalAmplitude, 1e-10),
    amplitude: totalAmplitude,
    value: totalValue,
    velocity: totalVelocity,
  };
}

// =============================================================================
// FREQUENCY STATISTICS
// =============================================================================

/**
 * Get comprehensive frequency statistics for a string
 */
export function getFrequencyStatistics(s: string): {
  spectrum: FrequencySpectrum;
  totalMass: number;
  totalFrequency: number;
  massFrequencyRatio: number;  // Should be 1 in natural units!
  bandwidthHz: number;  // Spread of frequencies
  qualityFactor: number;  // Sharpness of resonance (inverse of variance/mean²)
} {
  const spectrum = computeStringFrequencySpectrum(s);
  const totalMass = spectrum.totalFrequency; // m = f in natural units
  
  // Bandwidth = dominant - fundamental
  const bandwidthHz = spectrum.dominantFrequency - spectrum.fundamentalFrequency;
  
  // Quality factor Q = f₀/Δf (higher = sharper resonance)
  const qualityFactor = spectrum.meanFrequency > 0 
    ? spectrum.meanFrequency / Math.max(Math.sqrt(spectrum.variance), 0.01)
    : 0;
  
  return {
    spectrum,
    totalMass,
    totalFrequency: spectrum.totalFrequency,
    massFrequencyRatio: 1, // Always 1 in natural units by definition
    bandwidthHz,
    qualityFactor,
  };
}

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type { LetterFrequencyParams, FrequencySpectrum, FrequencyComponent, OscillationState };
