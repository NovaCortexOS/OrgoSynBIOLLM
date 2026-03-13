/**
 * LETTER MASS — The Atomic Layer of Semantic Physics
 * 
 * Every symbol in the coded space has an intrinsic mass.
 * This is the periodic table of semantic atoms.
 * 
 * Mass propagates upward:
 *   Letters → Codons → Genes → Proteins → Concepts
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

export const LETTER_MASS: Readonly<Record<string, number>> = {
  'a': 0.7, 'e': 0.6, 'i': 0.7, 'o': 0.7, 'u': 0.8,
  'b': 1.0, 'c': 1.1, 'd': 1.0, 'f': 1.2, 'g': 1.1,
  'h': 0.9, 'j': 1.4, 'k': 1.3, 'l': 0.9, 'm': 1.0,
  'n': 0.9, 'p': 1.0, 'q': 1.5, 'r': 0.9, 's': 0.9,
  't': 0.9, 'v': 1.2, 'w': 1.1, 'x': 1.5, 'y': 1.0, 'z': 1.5,
  'A': 0.8, 'B': 1.1, 'C': 1.2, 'D': 1.1, 'E': 0.7,
  'F': 1.3, 'G': 1.2, 'H': 1.0, 'I': 0.8, 'J': 1.5,
  'K': 1.4, 'L': 1.0, 'M': 1.1, 'N': 1.0, 'O': 0.8,
  'P': 1.1, 'Q': 1.6, 'R': 1.0, 'S': 1.0, 'T': 1.0,
  'U': 0.9, 'V': 1.3, 'W': 1.2, 'X': 1.6, 'Y': 1.1, 'Z': 1.6,
  '0': 0.5, '1': 0.6, '2': 0.6, '3': 0.6, '4': 0.6,
  '5': 0.6, '6': 0.6, '7': 0.7, '8': 0.6, '9': 0.6,
  ' ': 0.1, '.': 0.3, ',': 0.2, '!': 0.4, '?': 0.4,
  ':': 0.3, ';': 0.3, "'": 0.2, '"': 0.2, '-': 0.2,
  '_': 0.2, '(': 0.2, ')': 0.2, '[': 0.2, ']': 0.2,
  '{': 0.2, '}': 0.2, '/': 0.2, '\\': 0.2, '|': 0.2,
  '@': 0.8, '#': 0.7, '$': 0.9, '%': 0.6, '^': 0.5,
  '&': 0.7, '*': 0.6, '+': 0.5, '=': 0.5, '<': 0.4,
  '>': 0.4, '`': 0.2, '~': 0.3,
  '\n': 0.1, '\t': 0.1, '\r': 0.1,
} as const;

export const DEFAULT_LETTER_MASS = 0.5;

export function getLetterMass(char: string): number {
  if (char.length !== 1) {
    return DEFAULT_LETTER_MASS;
  }
  return LETTER_MASS[char] ?? DEFAULT_LETTER_MASS;
}

export function computeStringMass(s: string): number {
  let total = 0;
  for (const char of s) {
    total += getLetterMass(char);
  }
  return total;
}

export function computeWeightedStringMass(s: string): number {
  if (s.length === 0) return 0;
  
  let total = 0;
  const n = s.length;
  
  for (let i = 0; i < n; i++) {
    const baseMass = getLetterMass(s[i]);
    const normalizedPos = (2 * i) / n - 1;
    const positionWeight = 1 + 0.2 * (1 - Math.abs(normalizedPos));
    total += baseMass * positionWeight;
  }
  
  return total;
}

export function computeMassDensity(s: string): number {
  if (s.length === 0) return 0;
  return computeStringMass(s) / s.length;
}

export function computeMassVariance(s: string): number {
  if (s.length === 0) return 0;
  
  const masses = [...s].map(getLetterMass);
  const mean = masses.reduce((a, b) => a + b, 0) / masses.length;
  const squaredDiffs = masses.map(m => (m - mean) ** 2);
  return squaredDiffs.reduce((a, b) => a + b, 0) / masses.length;
}

export function computeCodonMass(codon: string): number {
  if (codon.length !== 3) {
    return computeStringMass(codon);
  }
  return getLetterMass(codon[0]) + getLetterMass(codon[1]) + getLetterMass(codon[2]);
}

export function computeCodonizedMass(s: string): { totalMass: number; codonCount: number; remainderMass: number } {
  const codonCount = Math.floor(s.length / 3);
  
  let totalMass = 0;
  for (let i = 0; i < codonCount; i++) {
    const codon = s.slice(i * 3, i * 3 + 3);
    totalMass += computeCodonMass(codon);
  }
  
  const remainderMass = computeStringMass(s.slice(codonCount * 3));
  totalMass += remainderMass;
  
  return { totalMass, codonCount, remainderMass };
}

export function getMassStatistics(s: string): {
  totalMass: number;
  length: number;
  density: number;
  variance: number;
  minMass: number;
  maxMass: number;
  heaviestChar: string;
  lightestChar: string;
} {
  if (s.length === 0) {
    return {
      totalMass: 0, length: 0, density: 0, variance: 0,
      minMass: 0, maxMass: 0, heaviestChar: '', lightestChar: '',
    };
  }
  
  let totalMass = 0;
  let minMass = Infinity;
  let maxMass = -Infinity;
  let heaviestChar = '';
  let lightestChar = '';
  
  for (const char of s) {
    const mass = getLetterMass(char);
    totalMass += mass;
    
    if (mass > maxMass) {
      maxMass = mass;
      heaviestChar = char;
    }
    if (mass < minMass) {
      minMass = mass;
      lightestChar = char;
    }
  }
  
  return {
    totalMass,
    length: s.length,
    density: totalMass / s.length,
    variance: computeMassVariance(s),
    minMass,
    maxMass,
    heaviestChar,
    lightestChar,
  };
}

export type LetterMassTable = typeof LETTER_MASS;
