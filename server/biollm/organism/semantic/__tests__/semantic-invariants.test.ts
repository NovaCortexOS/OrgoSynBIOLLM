import { describe, it, expect } from 'vitest';
import {
  SEMANTIC_THRESHOLDS,
  checkCoherenceInvariant,
  checkTruthInvariant,
  checkCausalityInvariant,
  checkDeltaInvariant,
  validateSemanticTransition,
  isLegalSemanticMove
} from '../semantic-invariants';
import { createSemanticCoordinate, SEMANTIC_ORIGIN } from '../semantic-cube';

describe('SemanticInvariants', () => {
  describe('SEMANTIC_THRESHOLDS', () => {
    it('has defined thresholds', () => {
      expect(SEMANTIC_THRESHOLDS.MIN_COHERENCE).toBe(0.1);
      expect(SEMANTIC_THRESHOLDS.MIN_TRUTH).toBe(0.1);
      expect(SEMANTIC_THRESHOLDS.MIN_CAUSALITY).toBe(0.1);
      expect(SEMANTIC_THRESHOLDS.MAX_DELTA).toBe(0.5);
    });
  });

  describe('checkCoherenceInvariant', () => {
    it('passes when coherence stays above threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.4, 0.5, 0.5);
      const result = checkCoherenceInvariant(before, after);
      expect(result.valid).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it('fails when coherence drops below threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.05, 0.5, 0.5);
      const result = checkCoherenceInvariant(before, after);
      expect(result.valid).toBe(false);
      expect(result.violations[0].code).toBe('COSMO_SPIN_INVARIANT');
    });
  });

  describe('checkTruthInvariant', () => {
    it('passes when truth stays above threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.5, 0.4, 0.5);
      const result = checkTruthInvariant(before, after);
      expect(result.valid).toBe(true);
    });

    it('fails when truth drops below threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.5, 0.05, 0.5);
      const result = checkTruthInvariant(before, after);
      expect(result.valid).toBe(false);
      expect(result.violations[0].code).toBe('COSMO_FLIP_INVARIANT');
    });
  });

  describe('checkCausalityInvariant', () => {
    it('passes when causality stays above threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.5, 0.5, 0.4);
      const result = checkCausalityInvariant(before, after);
      expect(result.valid).toBe(true);
    });

    it('fails when causality drops below threshold', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.5, 0.5, 0.05);
      const result = checkCausalityInvariant(before, after);
      expect(result.valid).toBe(false);
      expect(result.violations[0].code).toBe('COSMO_PARITY_INVARIANT');
    });
  });

  describe('checkDeltaInvariant', () => {
    it('passes for small deltas', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.6, 0.6, 0.6);
      const result = checkDeltaInvariant(before, after);
      expect(result.valid).toBe(true);
    });

    it('warns for large coherence delta', () => {
      const before = createSemanticCoordinate(0.2, 0.5, 0.5);
      const after = createSemanticCoordinate(0.8, 0.5, 0.5);
      const result = checkDeltaInvariant(before, after);
      expect(result.violations.some(v => v.code === 'COSMO_SPIN_INVARIANT')).toBe(true);
    });

    it('warns for large truth delta', () => {
      const before = createSemanticCoordinate(0.5, 0.2, 0.5);
      const after = createSemanticCoordinate(0.5, 0.8, 0.5);
      const result = checkDeltaInvariant(before, after);
      expect(result.violations.some(v => v.code === 'COSMO_FLIP_INVARIANT')).toBe(true);
    });

    it('warns for large causality delta', () => {
      const before = createSemanticCoordinate(0.5, 0.5, 0.2);
      const after = createSemanticCoordinate(0.5, 0.5, 0.8);
      const result = checkDeltaInvariant(before, after);
      expect(result.violations.some(v => v.code === 'COSMO_PARITY_INVARIANT')).toBe(true);
    });
  });

  describe('validateSemanticTransition', () => {
    it('passes for valid transition', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.6, 0.6, 0.6);
      const result = validateSemanticTransition(before, after);
      expect(result.valid).toBe(true);
    });

    it('fails for transition that drops coherence below threshold', () => {
      const before = createSemanticCoordinate(0.2, 0.5, 0.5);
      const after = createSemanticCoordinate(0.05, 0.5, 0.5);
      const result = validateSemanticTransition(before, after);
      expect(result.valid).toBe(false);
    });

    it('collects all violations', () => {
      const before = SEMANTIC_ORIGIN;
      const after = createSemanticCoordinate(0.05, 0.05, 0.05);
      const result = validateSemanticTransition(before, after);
      expect(result.valid).toBe(false);
      expect(result.violations.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('isLegalSemanticMove', () => {
    it('returns true for legal move', () => {
      const delta = { coherence: 0.1, truth: 0, causality: 0 };
      expect(isLegalSemanticMove(SEMANTIC_ORIGIN, delta)).toBe(true);
    });

    it('returns false for move that would violate coherence', () => {
      const current = createSemanticCoordinate(0.15, 0.5, 0.5);
      const delta = { coherence: -0.1, truth: 0, causality: 0 };
      expect(isLegalSemanticMove(current, delta)).toBe(false);
    });

    it('returns false for move that would violate truth', () => {
      const current = createSemanticCoordinate(0.5, 0.15, 0.5);
      const delta = { coherence: 0, truth: -0.1, causality: 0 };
      expect(isLegalSemanticMove(current, delta)).toBe(false);
    });
  });
});
