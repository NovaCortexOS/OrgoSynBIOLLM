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
 * @date January 21, 2026
 */

import { LETTER_MASS, getLetterMass } from './letter-mass';

export const NATURAL_UNITS = {
  c: 1,
  hbar: 1,
  h: 2 * Math.PI,
} as const;

export interface LetterFrequencyParams {
  readonly char: string;
  readonly mass: number;
  readonly frequency: number;
  readonly wavelength: number;
  readonly period: number;
  readonly angularFrequency: number;
  readonly category: FrequencyCategory;
  readonly harmonicRank: number;
}

export type FrequencyCategory = 
  | 'FUNDAMENTAL'
  | 'HARMONIC'
  | 'OVERTONE'
  | 'PERCUSSIVE'
  | 'DIGITAL'
  | 'SILENCE'
  | 'SYMBOLIC';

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

function computeHarmonicRank(char: string, category: FrequencyCategory, mass: number): number {
  switch (category) {
    case 'FUNDAMENTAL':
      const vowelOrder = 'aeoiu';
      const vowelIndex = vowelOrder.indexOf(char.toLowerCase());
      return vowelIndex >= 0 ? vowelIndex + 1 : 1;
    case 'HARMONIC':
      return Math.floor(mass * 10);
    case 'OVERTONE':
      return 10 + Math.floor(mass * 5);
    case 'DIGITAL':
      const digit = parseInt(char, 10);
      return isNaN(digit) ? 20 : 20 + digit;
    case 'PERCUSSIVE':
      return 30;
    case 'SILENCE':
      return 0;
    default:
      return 25;
  }
}

function buildLetterFrequencyTable(): Record<string, LetterFrequencyParams> {
  const table: Record<string, LetterFrequencyParams> = {};
  
  for (const [char, mass] of Object.entries(LETTER_MASS)) {
    const category = classifyFrequencyCategory(char);
    const frequency = mass;
    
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

export const LETTER_FREQUENCY: Readonly<Record<string, LetterFrequencyParams>> = 
  buildLetterFrequencyTable();

export function getLetterFrequency(char: string): LetterFrequencyParams | undefined {
  return LETTER_FREQUENCY[char];
}

export function getLetterFrequencyOrDefault(char: string): LetterFrequencyParams {
  const existing = LETTER_FREQUENCY[char];
  if (existing) return existing;
  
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

export function getFrequency(char: string): number {
  return getLetterFrequencyOrDefault(char).frequency;
}

export function getAngularFrequency(char: string): number {
  return getLetterFrequencyOrDefault(char).angularFrequency;
}

export interface FrequencySpectrum {
  readonly components: readonly FrequencyComponent[];
  readonly totalFrequency: number;
  readonly meanFrequency: number;
  readonly dominantFrequency: number;
  readonly fundamentalFrequency: number;
  readonly variance: number;
  readonly harmonicContent: number;
  readonly categoryDistribution: Record<FrequencyCategory, number>;
}

export interface FrequencyComponent {
  readonly char: string;
  readonly frequency: number;
  readonly amplitude: number;
  readonly phase: number;
  readonly category: FrequencyCategory;
}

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
        'FUNDAMENTAL': 0, 'HARMONIC': 0, 'OVERTONE': 0,
        'PERCUSSIVE': 0, 'DIGITAL': 0, 'SILENCE': 0, 'SYMBOLIC': 0,
      },
    };
  }
  
  const components: FrequencyComponent[] = [];
  const frequencies: number[] = [];
  const categoryCount: Record<FrequencyCategory, number> = {
    'FUNDAMENTAL': 0, 'HARMONIC': 0, 'OVERTONE': 0,
    'PERCUSSIVE': 0, 'DIGITAL': 0, 'SILENCE': 0, 'SYMBOLIC': 0,
  };
  
  let totalFrequency = 0;
  let dominantFrequency = 0;
  let fundamentalFrequency = Infinity;
  
  for (let i = 0; i < s.length; i++) {
    const char = s[i];
    const params = getLetterFrequencyOrDefault(char);
    const phase = (2 * Math.PI * i) / s.length;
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
  
  const meanFrequency = totalFrequency / s.length;
  let variance = 0;
  for (const f of frequencies) {
    variance += (f - meanFrequency) ** 2;
  }
  variance /= s.length;
  
  const harmonicCount = categoryCount['FUNDAMENTAL'] + categoryCount['HARMONIC'];
  const nonHarmonicCount = categoryCount['OVERTONE'] + categoryCount['PERCUSSIVE'];
  const harmonicContent = harmonicCount / Math.max(1, harmonicCount + nonHarmonicCount);
  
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

export interface OscillationState {
  readonly phase: number;
  readonly amplitude: number;
  readonly value: number;
  readonly velocity: number;
}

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
    const amplitude = 1 / s.length;
    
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

export function getFrequencyStatistics(s: string): {
  spectrum: FrequencySpectrum;
  totalMass: number;
  totalFrequency: number;
  massFrequencyRatio: number;
  bandwidthHz: number;
  qualityFactor: number;
} {
  const spectrum = computeStringFrequencySpectrum(s);
  const totalMass = spectrum.totalFrequency;
  const bandwidthHz = spectrum.dominantFrequency - spectrum.fundamentalFrequency;
  const qualityFactor = spectrum.meanFrequency > 0 
    ? spectrum.meanFrequency / Math.max(Math.sqrt(spectrum.variance), 0.01)
    : 0;
  
  return {
    spectrum,
    totalMass,
    totalFrequency: spectrum.totalFrequency,
    massFrequencyRatio: 1,
    bandwidthHz,
    qualityFactor,
  };
}
