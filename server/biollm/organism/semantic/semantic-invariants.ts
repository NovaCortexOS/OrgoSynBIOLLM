/**
 * Semantic Invariants for RC-7
 * Maps semantic properties to cosmological laws via Contract 3
 */

import { SemanticCoordinate } from './semantic-cube';
import { CosmologyInvariantCode } from '../invariants/cosmology-mapping';

/**
 * Semantic invariant thresholds
 */
export const SEMANTIC_THRESHOLDS = {
  MIN_COHERENCE: 0.1,
  MIN_TRUTH: 0.1,
  MIN_CAUSALITY: 0.1,
  MAX_DELTA: 0.5
};

/**
 * Semantic violation with COSMO mapping
 */
export interface SemanticViolation {
  code: CosmologyInvariantCode;
  message: string;
  severity: 'WARNING' | 'VIOLATION';
  domain: 'SEMANTIC';
  details: Record<string, unknown>;
}

/**
 * Result of semantic invariant check
 */
export interface SemanticTransitionResult {
  valid: boolean;
  violations: SemanticViolation[];
}

/**
 * Check coherence invariant
 */
export function checkCoherenceInvariant(
  before: SemanticCoordinate,
  after: SemanticCoordinate
): SemanticTransitionResult {
  if (after.coherence < SEMANTIC_THRESHOLDS.MIN_COHERENCE) {
    return {
      valid: false,
      violations: [{
        code: 'COSMO_SPIN_INVARIANT',
        message: `Coherence dropped below threshold: ${after.coherence.toFixed(4)} < ${SEMANTIC_THRESHOLDS.MIN_COHERENCE}`,
        severity: 'VIOLATION',
        domain: 'SEMANTIC',
        details: {
          before: before.coherence,
          after: after.coherence,
          threshold: SEMANTIC_THRESHOLDS.MIN_COHERENCE
        }
      }]
    };
  }
  return { valid: true, violations: [] };
}

/**
 * Check truth invariant
 */
export function checkTruthInvariant(
  before: SemanticCoordinate,
  after: SemanticCoordinate
): SemanticTransitionResult {
  if (after.truth < SEMANTIC_THRESHOLDS.MIN_TRUTH) {
    return {
      valid: false,
      violations: [{
        code: 'COSMO_FLIP_INVARIANT',
        message: `Truth dropped below threshold: ${after.truth.toFixed(4)} < ${SEMANTIC_THRESHOLDS.MIN_TRUTH}`,
        severity: 'VIOLATION',
        domain: 'SEMANTIC',
        details: {
          before: before.truth,
          after: after.truth,
          threshold: SEMANTIC_THRESHOLDS.MIN_TRUTH
        }
      }]
    };
  }
  return { valid: true, violations: [] };
}

/**
 * Check causality invariant
 */
export function checkCausalityInvariant(
  before: SemanticCoordinate,
  after: SemanticCoordinate
): SemanticTransitionResult {
  if (after.causality < SEMANTIC_THRESHOLDS.MIN_CAUSALITY) {
    return {
      valid: false,
      violations: [{
        code: 'COSMO_PARITY_INVARIANT',
        message: `Causality dropped below threshold: ${after.causality.toFixed(4)} < ${SEMANTIC_THRESHOLDS.MIN_CAUSALITY}`,
        severity: 'VIOLATION',
        domain: 'SEMANTIC',
        details: {
          before: before.causality,
          after: after.causality,
          threshold: SEMANTIC_THRESHOLDS.MIN_CAUSALITY
        }
      }]
    };
  }
  return { valid: true, violations: [] };
}

/**
 * Check delta invariant (no axis changes more than MAX_DELTA)
 */
export function checkDeltaInvariant(
  before: SemanticCoordinate,
  after: SemanticCoordinate
): SemanticTransitionResult {
  const violations: SemanticViolation[] = [];
  
  const deltaC = Math.abs(after.coherence - before.coherence);
  const deltaT = Math.abs(after.truth - before.truth);
  const deltaA = Math.abs(after.causality - before.causality);
  
  if (deltaC > SEMANTIC_THRESHOLDS.MAX_DELTA) {
    violations.push({
      code: 'COSMO_SPIN_INVARIANT',
      message: `Coherence delta exceeds max: ${deltaC.toFixed(4)} > ${SEMANTIC_THRESHOLDS.MAX_DELTA}`,
      severity: 'WARNING',
      domain: 'SEMANTIC',
      details: { delta: deltaC, max: SEMANTIC_THRESHOLDS.MAX_DELTA }
    });
  }
  
  if (deltaT > SEMANTIC_THRESHOLDS.MAX_DELTA) {
    violations.push({
      code: 'COSMO_FLIP_INVARIANT',
      message: `Truth delta exceeds max: ${deltaT.toFixed(4)} > ${SEMANTIC_THRESHOLDS.MAX_DELTA}`,
      severity: 'WARNING',
      domain: 'SEMANTIC',
      details: { delta: deltaT, max: SEMANTIC_THRESHOLDS.MAX_DELTA }
    });
  }
  
  if (deltaA > SEMANTIC_THRESHOLDS.MAX_DELTA) {
    violations.push({
      code: 'COSMO_PARITY_INVARIANT',
      message: `Causality delta exceeds max: ${deltaA.toFixed(4)} > ${SEMANTIC_THRESHOLDS.MAX_DELTA}`,
      severity: 'WARNING',
      domain: 'SEMANTIC',
      details: { delta: deltaA, max: SEMANTIC_THRESHOLDS.MAX_DELTA }
    });
  }
  
  return {
    valid: violations.filter(v => v.severity === 'VIOLATION').length === 0,
    violations
  };
}

/**
 * Check all semantic invariants
 */
export function validateSemanticTransition(
  before: SemanticCoordinate,
  after: SemanticCoordinate
): SemanticTransitionResult {
  const results = [
    checkCoherenceInvariant(before, after),
    checkTruthInvariant(before, after),
    checkCausalityInvariant(before, after),
    checkDeltaInvariant(before, after)
  ];
  
  const allViolations = results.flatMap(r => r.violations);
  const hasViolation = allViolations.some(v => v.severity === 'VIOLATION');
  
  return {
    valid: !hasViolation,
    violations: allViolations
  };
}

/**
 * Check if a semantic move is legal from current position
 */
export function isLegalSemanticMove(
  current: SemanticCoordinate,
  moveDelta: SemanticCoordinate
): boolean {
  const after: SemanticCoordinate = {
    coherence: current.coherence + moveDelta.coherence,
    truth: current.truth + moveDelta.truth,
    causality: current.causality + moveDelta.causality
  };
  
  return validateSemanticTransition(current, after).valid;
}
