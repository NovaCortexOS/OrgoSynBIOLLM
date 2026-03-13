/**
 * LETTER QUANTUM — The Quantum Periodic Table of Semantic Atoms
 * 
 * Every symbol has not just MASS but also SPIN.
 * 
 * Mass → determines curvature (Einstein layer)
 * Spin → determines phase evolution (Quantum layer)
 * 
 * Together: Letters are spin-1/2 quasiparticles with mass.
 * Like the magnon-polaron system, hybridization produces emergent OAM.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import { LETTER_MASS, getLetterMass } from './letter-mass';
import type { Vector3D } from './spatial-types';
import type { SpinState, Phase, SpinMagnitude, CompositionalLevel } from './quantum-types';
import { createPhase, createSpinMagnitude, createSpinState } from './quantum-types';

// =============================================================================
// LETTER QUANTUM PARAMETERS
// =============================================================================

export interface LetterQuantumParams {
  /** The character */
  readonly char: string;
  /** Mass from LETTER_MASS table */
  readonly mass: number;
  /** Spin magnitude (0.5 for all letters = spin-1/2) */
  readonly spinMagnitude: SpinMagnitude;
  /** Initial reference phase */
  readonly basePhase: Phase;
  /** Base spin polarization direction */
  readonly basePolarization: Vector3D;
  /** Semantic category for grouping */
  readonly category: LetterCategory;
}

export type LetterCategory = 
  | 'VOWEL'
  | 'CONSONANT_VOICED'
  | 'CONSONANT_UNVOICED'
  | 'DIGIT'
  | 'PUNCTUATION'
  | 'WHITESPACE'
  | 'SYMBOL'
  | 'UNKNOWN';

// =============================================================================
// LETTER CLASSIFICATION
// =============================================================================

const VOWELS = new Set('aeiouAEIOU');
const VOICED_CONSONANTS = new Set('bBdDgGjJlLmMnNrRvVwWyYzZ');
const UNVOICED_CONSONANTS = new Set('cCfFhHkKpPqQsStTxX');
const DIGITS = new Set('0123456789');
const PUNCTUATION = new Set('.,!?:;\'"()-_[]{}');
const WHITESPACE = new Set(' \t\n\r');

function classifyLetter(char: string): LetterCategory {
  if (VOWELS.has(char)) return 'VOWEL';
  if (VOICED_CONSONANTS.has(char)) return 'CONSONANT_VOICED';
  if (UNVOICED_CONSONANTS.has(char)) return 'CONSONANT_UNVOICED';
  if (DIGITS.has(char)) return 'DIGIT';
  if (PUNCTUATION.has(char)) return 'PUNCTUATION';
  if (WHITESPACE.has(char)) return 'WHITESPACE';
  if (char.length === 1) return 'SYMBOL';
  return 'UNKNOWN';
}

// =============================================================================
// BASE POLARIZATION BY CATEGORY
// =============================================================================

/**
 * Assign base polarization based on semantic category.
 * 
 * Vowels: Point outward (+x) — they "open" meaning
 * Voiced consonants: Point forward (+y) — they "carry" meaning
 * Unvoiced consonants: Point backward (-y) — they "stop" meaning
 * Digits: Point up (+z) — they "count"
 * Punctuation: Point down (-z) — they "structure"
 * Whitespace: Nearly zero — they "separate"
 * Symbols: Mixed directions based on function
 */
function getBasePolarization(category: LetterCategory, char: string): Vector3D {
  switch (category) {
    case 'VOWEL':
      // Vowels have slight variations
      const vowelIndex = 'aeiou'.indexOf(char.toLowerCase());
      const vowelAngle = vowelIndex >= 0 ? (vowelIndex * Math.PI / 5) : 0;
      return {
        x: Math.cos(vowelAngle),
        y: Math.sin(vowelAngle) * 0.3,
        z: 0,
      };
    
    case 'CONSONANT_VOICED':
      return { x: 0, y: 1, z: 0 };
    
    case 'CONSONANT_UNVOICED':
      return { x: 0, y: -1, z: 0 };
    
    case 'DIGIT':
      // Digits point slightly different based on value
      const digit = parseInt(char, 10);
      const digitAngle = (digit / 10) * Math.PI;
      return {
        x: 0,
        y: Math.sin(digitAngle) * 0.2,
        z: Math.cos(digitAngle),
      };
    
    case 'PUNCTUATION':
      return { x: 0, y: 0, z: -1 };
    
    case 'WHITESPACE':
      return { x: 0, y: 0, z: 0.1 };
    
    case 'SYMBOL':
      // Symbols get deterministic but varied polarizations
      const charCode = char.charCodeAt(0);
      const symbolAngle = (charCode % 360) * (Math.PI / 180);
      return {
        x: Math.cos(symbolAngle),
        y: Math.sin(symbolAngle),
        z: 0,
      };
    
    default:
      return { x: 0, y: 0, z: 1 };
  }
}

/**
 * Assign base phase based on character code.
 * This ensures deterministic but varied initial phases.
 */
function getBasePhase(char: string): Phase {
  const charCode = char.charCodeAt(0);
  // Map character code to [0, 2π)
  const phaseValue = (charCode * 137.5 % 360) * (Math.PI / 180);
  return createPhase(phaseValue);
}

// =============================================================================
// BUILD LETTER QUANTUM TABLE
// =============================================================================

function buildLetterQuantumTable(): Record<string, LetterQuantumParams> {
  const table: Record<string, LetterQuantumParams> = {};
  
  for (const [char, mass] of Object.entries(LETTER_MASS)) {
    const category = classifyLetter(char);
    const basePolarization = getBasePolarization(category, char);
    const basePhase = getBasePhase(char);
    
    table[char] = {
      char,
      mass,
      spinMagnitude: createSpinMagnitude(0.5), // All letters are spin-1/2
      basePhase,
      basePolarization,
      category,
    };
  }
  
  return table;
}

export const LETTER_QUANTUM: Readonly<Record<string, LetterQuantumParams>> = 
  buildLetterQuantumTable();

// =============================================================================
// ACCESSOR FUNCTIONS
// =============================================================================

export function getLetterQuantum(char: string): LetterQuantumParams | undefined {
  return LETTER_QUANTUM[char];
}

export function getLetterQuantumOrDefault(char: string): LetterQuantumParams {
  const existing = LETTER_QUANTUM[char];
  if (existing) return existing;
  
  // Create default for unknown character
  const category = classifyLetter(char);
  return {
    char,
    mass: getLetterMass(char),
    spinMagnitude: createSpinMagnitude(0.5),
    basePhase: getBasePhase(char),
    basePolarization: getBasePolarization(category, char),
    category,
  };
}

export function getLetterSpin(char: string): SpinState {
  const params = getLetterQuantumOrDefault(char);
  return createSpinState(
    params.spinMagnitude,
    params.basePhase,
    params.basePolarization
  );
}

// =============================================================================
// STRING-LEVEL QUANTUM FUNCTIONS
// =============================================================================

/**
 * Compute the effective spin state for a string of letters.
 * 
 * For letters (spin-1/2), composition follows Kondo-like rules:
 * - 2 letters → codon fragment → approaching spin-1
 * - 3 letters (codon) → spin-1
 * - Multiple codons → higher spin
 */
export function computeStringSpin(s: string): SpinState {
  if (s.length === 0) {
    return createSpinState(0, 0, { x: 0, y: 0, z: 0 });
  }
  
  // Collect individual letter spins
  const letterSpins: SpinState[] = [];
  for (const char of s) {
    letterSpins.push(getLetterSpin(char));
  }
  
  // Combine: magnitude grows with composition, phases add, polarizations average
  let totalMagnitude = 0;
  let phaseSum = 0;
  let polX = 0, polY = 0, polZ = 0;
  let totalWeight = 0;
  
  for (const spin of letterSpins) {
    totalMagnitude += spin.magnitude;
    phaseSum += spin.phase;
    
    const weight = spin.magnitude;
    polX += spin.polarization.x * weight;
    polY += spin.polarization.y * weight;
    polZ += spin.polarization.z * weight;
    totalWeight += weight;
  }
  
  // Normalize polarization
  const polMag = Math.sqrt(polX * polX + polY * polY + polZ * polZ);
  const normalizedPol: Vector3D = polMag > 1e-10
    ? { x: polX / polMag, y: polY / polMag, z: polZ / polMag }
    : { x: 0, y: 0, z: 1 };
  
  return createSpinState(totalMagnitude, phaseSum, normalizedPol);
}

/**
 * Compute compositional level based on string length.
 */
export function getCompositionalLevel(s: string): CompositionalLevel {
  const len = s.length;
  if (len <= 1) return 'LETTER';
  if (len <= 3) return 'CODON';
  if (len <= 12) return 'GENE';
  if (len <= 100) return 'PROTEIN';
  return 'CONCEPT';
}

/**
 * Compute the effective spin magnitude for a composition.
 * This implements the Kondo-like spin-size rules.
 */
export function computeEffectiveSpinMagnitude(s: string): number {
  const level = getCompositionalLevel(s);
  const baseSpinPerChar = 0.5;
  const len = s.length;
  
  switch (level) {
    case 'LETTER':
      return baseSpinPerChar;
    
    case 'CODON':
      // Codons: sum of letter spins, but capped at spin-1
      return Math.min(len * baseSpinPerChar, 1.0);
    
    case 'GENE':
      // Genes: logarithmic scaling toward spin-3/2
      return 1.0 + 0.5 * Math.log(len / 3) / Math.log(4);
    
    case 'PROTEIN':
      // Proteins: approach spin-2
      return 1.5 + 0.5 * Math.log(len / 12) / Math.log(8);
    
    case 'CONCEPT':
      // Concepts: cap at spin-5/2
      return Math.min(2.5, 2.0 + 0.5 * Math.log(len / 100) / Math.log(10));
  }
}

// =============================================================================
// CODON-LEVEL FUNCTIONS
// =============================================================================

/**
 * Get quantum parameters for a codon (3-letter unit).
 * Codons are spin-1 (the sum of three spin-1/2 letters).
 */
export interface CodonQuantumParams {
  readonly codon: string;
  readonly letters: readonly LetterQuantumParams[];
  readonly totalMass: number;
  readonly effectiveSpin: SpinState;
  readonly compositionalLevel: CompositionalLevel;
}

export function getCodonQuantum(codon: string): CodonQuantumParams {
  if (codon.length !== 3) {
    // Not a proper codon, treat as string
    const spin = computeStringSpin(codon);
    return {
      codon,
      letters: [...codon].map(getLetterQuantumOrDefault),
      totalMass: [...codon].reduce((sum, c) => sum + getLetterMass(c), 0),
      effectiveSpin: spin,
      compositionalLevel: getCompositionalLevel(codon),
    };
  }
  
  const letters = [
    getLetterQuantumOrDefault(codon[0]),
    getLetterQuantumOrDefault(codon[1]),
    getLetterQuantumOrDefault(codon[2]),
  ];
  
  const totalMass = letters.reduce((sum, l) => sum + l.mass, 0);
  
  // Combine the three spin-1/2 into effective spin-1
  const effectiveSpin = computeStringSpin(codon);
  
  return {
    codon,
    letters,
    totalMass,
    effectiveSpin,
    compositionalLevel: 'CODON',
  };
}

// =============================================================================
// HYBRIDIZATION HELPERS
// =============================================================================

/**
 * Check if two letters can hybridize (form a coupled state).
 * Hybridization is stronger between complementary categories.
 */
export function canHybridize(char1: string, char2: string): boolean {
  const q1 = getLetterQuantumOrDefault(char1);
  const q2 = getLetterQuantumOrDefault(char2);
  
  // Vowels hybridize with consonants
  if (q1.category === 'VOWEL' && q2.category.startsWith('CONSONANT')) return true;
  if (q2.category === 'VOWEL' && q1.category.startsWith('CONSONANT')) return true;
  
  // Digits hybridize with each other
  if (q1.category === 'DIGIT' && q2.category === 'DIGIT') return true;
  
  // Everything hybridizes with whitespace (weak coupling)
  if (q1.category === 'WHITESPACE' || q2.category === 'WHITESPACE') return true;
  
  return false;
}

/**
 * Compute hybridization strength between two letters.
 * Range: [0, 1] where 1 is maximum coupling.
 */
export function hybridizationStrength(char1: string, char2: string): number {
  const q1 = getLetterQuantumOrDefault(char1);
  const q2 = getLetterQuantumOrDefault(char2);
  
  // Mass similarity contributes to coupling
  const massDiff = Math.abs(q1.mass - q2.mass);
  const massContribution = Math.exp(-massDiff * 2);
  
  // Polarization alignment (dot product)
  const dot = 
    q1.basePolarization.x * q2.basePolarization.x +
    q1.basePolarization.y * q2.basePolarization.y +
    q1.basePolarization.z * q2.basePolarization.z;
  
  // Opposite polarizations couple more strongly (like magnons and phonons)
  const polarizationContribution = (1 - dot) / 2; // Maps [-1,1] to [1,0]
  
  // Category-based coupling
  let categoryContribution = 0.3; // Default weak coupling
  if (canHybridize(char1, char2)) categoryContribution = 0.8;
  
  return (massContribution + polarizationContribution + categoryContribution) / 3;
}
