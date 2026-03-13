/**
 * LETTER MASS — The Atomic Layer of Semantic Physics
 * 
 * Every symbol in the coded space has an intrinsic mass.
 * This is the periodic table of semantic atoms.
 * 
 * Mass propagates upward:
 *   Letters → Codons → Genes → Proteins → Concepts
 * 
 * This replaces visit-count-based mass with content-based mass.
 * The Library of Babel now has weight.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

// =============================================================================
// LETTER MASS TABLE — The Periodic Table of Semantic Atoms
// =============================================================================

/**
 * Intrinsic mass for each symbol.
 * 
 * Design principles:
 * - Vowels: Lower mass (common, connective)
 * - Consonants: Higher mass (carry more semantic weight)
 * - Numbers: Medium mass (precise but common)
 * - Punctuation: Low mass (structural, not semantic)
 * - Special symbols: Variable based on semantic load
 * 
 * Range: [0.1, 2.0]
 * These values are CONSTITUTIONAL — do not modify without TGA1 approval.
 */
export const LETTER_MASS: Readonly<Record<string, number>> = {
  // === VOWELS (Lower mass: 0.6 - 0.8) ===
  'a': 0.7,
  'e': 0.6,  // Most common in English
  'i': 0.7,
  'o': 0.7,
  'u': 0.8,  // Less common
  
  // === CONSONANTS (Higher mass: 0.9 - 1.5) ===
  'b': 1.0,
  'c': 1.1,
  'd': 1.0,
  'f': 1.2,
  'g': 1.1,
  'h': 0.9,  // Often silent
  'j': 1.4,  // Rare
  'k': 1.3,  // Less common
  'l': 0.9,
  'm': 1.0,
  'n': 0.9,
  'p': 1.0,
  'q': 1.5,  // Rare, high information
  'r': 0.9,
  's': 0.9,
  't': 0.9,  // Very common
  'v': 1.2,
  'w': 1.1,
  'x': 1.5,  // Rare
  'y': 1.0,  // Semi-vowel
  'z': 1.5,  // Rare
  
  // === UPPERCASE (Same as lowercase + 0.1 emphasis) ===
  'A': 0.8,
  'B': 1.1,
  'C': 1.2,
  'D': 1.1,
  'E': 0.7,
  'F': 1.3,
  'G': 1.2,
  'H': 1.0,
  'I': 0.8,
  'J': 1.5,
  'K': 1.4,
  'L': 1.0,
  'M': 1.1,
  'N': 1.0,
  'O': 0.8,
  'P': 1.1,
  'Q': 1.6,
  'R': 1.0,
  'S': 1.0,
  'T': 1.0,
  'U': 0.9,
  'V': 1.3,
  'W': 1.2,
  'X': 1.6,
  'Y': 1.1,
  'Z': 1.6,
  
  // === NUMBERS (Medium mass: 0.5 - 0.7) ===
  '0': 0.5,  // Zero/null
  '1': 0.6,
  '2': 0.6,
  '3': 0.6,
  '4': 0.6,
  '5': 0.6,
  '6': 0.6,
  '7': 0.7,  // Lucky number, slightly heavier
  '8': 0.6,
  '9': 0.6,
  
  // === PUNCTUATION (Low mass: 0.1 - 0.4) ===
  ' ': 0.1,   // Space: minimal mass
  '.': 0.3,   // Period: sentence boundary
  ',': 0.2,   // Comma: clause boundary
  '!': 0.4,   // Exclamation: emphasis
  '?': 0.4,   // Question: inquiry marker
  ':': 0.3,
  ';': 0.3,
  "'": 0.2,
  '"': 0.2,
  '-': 0.2,
  '_': 0.2,
  '(': 0.2,
  ')': 0.2,
  '[': 0.2,
  ']': 0.2,
  '{': 0.2,
  '}': 0.2,
  '/': 0.2,
  '\\': 0.2,
  '|': 0.2,
  
  // === SPECIAL SYMBOLS (Variable: 0.3 - 1.0) ===
  '@': 0.8,   // Address marker
  '#': 0.7,   // Hash/tag
  '$': 0.9,   // Currency (high semantic load)
  '%': 0.6,   // Percentage
  '^': 0.5,   // Power/caret
  '&': 0.7,   // And/ampersand
  '*': 0.6,   // Wildcard/multiplication
  '+': 0.5,   // Addition
  '=': 0.5,   // Equality
  '<': 0.4,
  '>': 0.4,
  '`': 0.2,
  '~': 0.3,
  
  // === NEWLINES AND TABS ===
  '\n': 0.1,
  '\t': 0.1,
  '\r': 0.1,
} as const;

/**
 * Default mass for unknown symbols
 */
export const DEFAULT_LETTER_MASS = 0.5;

// =============================================================================
// MASS COMPUTATION FUNCTIONS
// =============================================================================

/**
 * Get the intrinsic mass of a single character
 */
export function getLetterMass(char: string): number {
  if (char.length !== 1) {
    console.warn(`getLetterMass expects single char, got: "${char}"`);
    return DEFAULT_LETTER_MASS;
  }
  return LETTER_MASS[char] ?? DEFAULT_LETTER_MASS;
}

/**
 * Compute total mass of a string
 * 
 * This is the fundamental mass computation:
 * M(string) = Σ m(char_i)
 */
export function computeStringMass(s: string): number {
  let total = 0;
  for (const char of s) {
    total += getLetterMass(char);
  }
  return total;
}

/**
 * Compute mass with position weighting
 * 
 * Characters at the start and end of a string carry more weight
 * (like how first and last impressions matter)
 * 
 * M_weighted = Σ m(char_i) × w(i)
 * where w(i) = 1 + 0.2 × (1 - |2i/n - 1|)
 */
export function computeWeightedStringMass(s: string): number {
  if (s.length === 0) return 0;
  
  let total = 0;
  const n = s.length;
  
  for (let i = 0; i < n; i++) {
    const baseMass = getLetterMass(s[i]);
    // Position weight: higher at start and end
    const normalizedPos = (2 * i) / n - 1;  // -1 to 1
    const positionWeight = 1 + 0.2 * (1 - Math.abs(normalizedPos));
    total += baseMass * positionWeight;
  }
  
  return total;
}

/**
 * Compute mass density (mass per character)
 * 
 * Useful for comparing strings of different lengths
 */
export function computeMassDensity(s: string): number {
  if (s.length === 0) return 0;
  return computeStringMass(s) / s.length;
}

/**
 * Compute mass variance (how evenly distributed is the mass)
 * 
 * Low variance = uniform mass distribution
 * High variance = mass concentrated in specific characters
 */
export function computeMassVariance(s: string): number {
  if (s.length === 0) return 0;
  
  const masses = [...s].map(getLetterMass);
  const mean = masses.reduce((a, b) => a + b, 0) / masses.length;
  const squaredDiffs = masses.map(m => (m - mean) ** 2);
  return squaredDiffs.reduce((a, b) => a + b, 0) / masses.length;
}

// =============================================================================
// CODON MASS (3-letter combinations)
// =============================================================================

/**
 * Compute mass of a codon (3-character unit)
 * 
 * In BioLLM's genetic code, codons are the instruction units.
 * M(codon) = m(c1) + m(c2) + m(c3)
 */
export function computeCodonMass(codon: string): number {
  if (codon.length !== 3) {
    console.warn(`computeCodonMass expects 3 chars, got: "${codon}"`);
    return computeStringMass(codon);
  }
  return getLetterMass(codon[0]) + getLetterMass(codon[1]) + getLetterMass(codon[2]);
}

/**
 * Parse a string into codons and compute total mass
 * 
 * If string length is not divisible by 3, the remainder is computed separately
 */
export function computeCodonizedMass(s: string): { totalMass: number; codonCount: number; remainderMass: number } {
  const codonCount = Math.floor(s.length / 3);
  const remainder = s.length % 3;
  
  let totalMass = 0;
  
  // Full codons
  for (let i = 0; i < codonCount; i++) {
    const codon = s.slice(i * 3, i * 3 + 3);
    totalMass += computeCodonMass(codon);
  }
  
  // Remainder
  const remainderMass = computeStringMass(s.slice(codonCount * 3));
  totalMass += remainderMass;
  
  return { totalMass, codonCount, remainderMass };
}

// =============================================================================
// MASS STATISTICS
// =============================================================================

/**
 * Get statistics about letter mass distribution in a string
 */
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
      totalMass: 0,
      length: 0,
      density: 0,
      variance: 0,
      minMass: 0,
      maxMass: 0,
      heaviestChar: '',
      lightestChar: '',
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

// =============================================================================
// EXPORTS
// =============================================================================

export type LetterMassTable = typeof LETTER_MASS;
