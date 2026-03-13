/**
 * Cosmology Mapping
 * Bridges Cube Invariants ↔ Semantic Invariants ↔ COSMO Violations
 * 
 * Mapping Table:
 * | Cube Invariant     | Semantic Equivalent | COSMO_* Code           |
 * |--------------------|---------------------|------------------------|
 * | Twist Sum (mod 3)  | Coherence           | COSMO_SPIN_INVARIANT   |
 * | Flip Sum (mod 2)   | Truth               | COSMO_FLIP_INVARIANT   |
 * | Permutation Parity | Causality           | COSMO_PARITY_INVARIANT |
 */

import { InvariantResult as CubeInvariantResult } from '../cube/cube-invariants';
import { SemanticInvariantResult } from './semantic-invariants';

/**
 * Unified cosmological violation codes
 */
export type CosmologyInvariantCode =
  | 'COSMO_SPIN_INVARIANT'     // Twist/Coherence violation
  | 'COSMO_FLIP_INVARIANT'     // Flip/Truth violation
  | 'COSMO_PARITY_INVARIANT';  // Parity/Causality violation

/**
 * A cosmological invariant violation
 */
export interface CosmologyViolation {
  code: CosmologyInvariantCode;
  source: 'CUBE' | 'SEMANTIC' | 'BOTH';
  message: string;
}

/**
 * Check if cube result has twist violation
 */
function hasTwistViolation(cube: CubeInvariantResult): boolean {
  return cube.violations.some(v => v.code === 'COSMO_TWIST_PARITY');
}

/**
 * Check if cube result has flip violation
 */
function hasFlipViolation(cube: CubeInvariantResult): boolean {
  return cube.violations.some(v => v.code === 'COSMO_FLIP_PARITY');
}

/**
 * Check if cube result has parity violation
 */
function hasParityViolation(cube: CubeInvariantResult): boolean {
  return cube.violations.some(v => v.code === 'COSMO_PERM_PARITY');
}

/**
 * Map cube and semantic invariant results to cosmological violations
 * 
 * Laws:
 * - Illegal twist → semantic incoherence → COSMO_SPIN_INVARIANT
 * - Illegal flip → truth corruption → COSMO_FLIP_INVARIANT
 * - Illegal parity → causality violation → COSMO_PARITY_INVARIANT
 */
export function mapToCosmologyViolations(
  cube: CubeInvariantResult,
  semantic: SemanticInvariantResult
): CosmologyViolation[] {
  const violations: CosmologyViolation[] = [];

  // Spin/Coherence invariant
  const cubeTwist = hasTwistViolation(cube);
  const semanticCoherence = semantic.violations.includes('SEMANTIC_COHERENCE_BREAK');
  
  if (cubeTwist || semanticCoherence) {
    violations.push({
      code: 'COSMO_SPIN_INVARIANT',
      source: cubeTwist && semanticCoherence ? 'BOTH' : (cubeTwist ? 'CUBE' : 'SEMANTIC'),
      message: `Spin invariant violated: ${cubeTwist ? 'cube twist' : ''}${cubeTwist && semanticCoherence ? ' + ' : ''}${semanticCoherence ? 'semantic coherence' : ''}`
    });
  }

  // Flip/Truth invariant
  const cubeFlip = hasFlipViolation(cube);
  const semanticTruth = semantic.violations.includes('SEMANTIC_TRUTH_FLIP');
  
  if (cubeFlip || semanticTruth) {
    violations.push({
      code: 'COSMO_FLIP_INVARIANT',
      source: cubeFlip && semanticTruth ? 'BOTH' : (cubeFlip ? 'CUBE' : 'SEMANTIC'),
      message: `Flip invariant violated: ${cubeFlip ? 'edge flip' : ''}${cubeFlip && semanticTruth ? ' + ' : ''}${semanticTruth ? 'truth flip' : ''}`
    });
  }

  // Parity/Causality invariant
  const cubeParity = hasParityViolation(cube);
  const semanticCausality = semantic.violations.includes('SEMANTIC_CAUSALITY_BREAK');
  
  if (cubeParity || semanticCausality) {
    violations.push({
      code: 'COSMO_PARITY_INVARIANT',
      source: cubeParity && semanticCausality ? 'BOTH' : (cubeParity ? 'CUBE' : 'SEMANTIC'),
      message: `Parity invariant violated: ${cubeParity ? 'permutation parity' : ''}${cubeParity && semanticCausality ? ' + ' : ''}${semanticCausality ? 'causality break' : ''}`
    });
  }

  return violations;
}

/**
 * Quick check if any cosmological invariant is violated
 */
export function hasAnyCosmologyViolation(
  cube: CubeInvariantResult,
  semantic: SemanticInvariantResult
): boolean {
  return !cube.valid || !semantic.valid;
}

/**
 * Get violation severity based on count and type
 */
export function getViolationSeverity(violations: CosmologyViolation[]): 'NONE' | 'MINOR' | 'MAJOR' | 'CRITICAL' {
  if (violations.length === 0) return 'NONE';
  
  // Check for multi-source violations (more severe)
  const bothCount = violations.filter(v => v.source === 'BOTH').length;
  
  if (bothCount >= 2) return 'CRITICAL';
  if (bothCount >= 1 || violations.length >= 3) return 'MAJOR';
  if (violations.length >= 2) return 'MINOR';
  return 'MINOR';
}

/**
 * Create a summary of cosmological invariant state
 */
export function createCosmologySummary(violations: CosmologyViolation[]): string {
  if (violations.length === 0) {
    return 'All cosmological invariants preserved';
  }
  
  const codes = violations.map(v => v.code).join(', ');
  const severity = getViolationSeverity(violations);
  
  return `${severity}: ${codes}`;
}
