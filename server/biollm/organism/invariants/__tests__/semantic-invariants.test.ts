import { describe, it, expect } from 'vitest';
import {
  checkCoherenceInvariant,
  checkTruthInvariant,
  checkCausalityInvariant,
  checkSemanticInvariants,
  createValidSemanticState,
  createCoherenceViolation,
  createTruthViolation,
  createCausalityViolation,
  SemanticState
} from '../semantic-invariants';

describe('SemanticInvariants', () => {
  describe('checkCoherenceInvariant', () => {
    it('returns true for balanced coherence (sum mod 3 = 0)', () => {
      const state: SemanticState = {
        coherenceVector: [0.3, 0.3, 0.3],  // floor(0.3*10)*3 = 9, 9 % 3 = 0
        truthValues: [],
        causalChain: []
      };
      expect(checkCoherenceInvariant(state)).toBe(true);
    });

    it('returns false for unbalanced coherence', () => {
      const state: SemanticState = {
        coherenceVector: [0.1, 0.1],  // floor(0.1*10)*2 = 2, 2 % 3 ≠ 0
        truthValues: [],
        causalChain: []
      };
      expect(checkCoherenceInvariant(state)).toBe(false);
    });

    it('returns true for empty coherence vector', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: []
      };
      expect(checkCoherenceInvariant(state)).toBe(true);
    });

    it('handles negative values by using absolute value', () => {
      const state: SemanticState = {
        coherenceVector: [-0.3, 0.3, 0.3],
        truthValues: [],
        causalChain: []
      };
      expect(checkCoherenceInvariant(state)).toBe(true);
    });
  });

  describe('checkTruthInvariant', () => {
    it('returns true for even number of true values', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [true, true],
        causalChain: []
      };
      expect(checkTruthInvariant(state)).toBe(true);
    });

    it('returns false for odd number of true values', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [true],
        causalChain: []
      };
      expect(checkTruthInvariant(state)).toBe(false);
    });

    it('returns true for all false values', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [false, false, false],
        causalChain: []
      };
      expect(checkTruthInvariant(state)).toBe(true);
    });

    it('returns true for empty truth values', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: []
      };
      expect(checkTruthInvariant(state)).toBe(true);
    });
  });

  describe('checkCausalityInvariant', () => {
    it('returns true for identity permutation (even parity)', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: [0, 1, 2, 3]
      };
      expect(checkCausalityInvariant(state)).toBe(true);
    });

    it('returns false for single swap (odd parity)', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: [1, 0, 2, 3]  // Swap 0 and 1
      };
      expect(checkCausalityInvariant(state)).toBe(false);
    });

    it('returns true for double swap (even parity)', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: [1, 0, 3, 2]  // Two swaps
      };
      expect(checkCausalityInvariant(state)).toBe(true);
    });

    it('returns false for invalid permutation (duplicate)', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: [0, 0, 2, 3]  // Duplicate 0
      };
      expect(checkCausalityInvariant(state)).toBe(false);
    });

    it('returns false for invalid permutation (out of range)', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: [0, 1, 2, 5]  // 5 out of range
      };
      expect(checkCausalityInvariant(state)).toBe(false);
    });

    it('returns true for empty causal chain', () => {
      const state: SemanticState = {
        coherenceVector: [],
        truthValues: [],
        causalChain: []
      };
      expect(checkCausalityInvariant(state)).toBe(true);
    });
  });

  describe('checkSemanticInvariants', () => {
    it('returns valid for valid state', () => {
      const state = createValidSemanticState();
      const result = checkSemanticInvariants(state);
      
      expect(result.valid).toBe(true);
      expect(result.coherenceValid).toBe(true);
      expect(result.truthValid).toBe(true);
      expect(result.causalityValid).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it('detects coherence violation', () => {
      const state = createCoherenceViolation();
      const result = checkSemanticInvariants(state);
      
      expect(result.valid).toBe(false);
      expect(result.coherenceValid).toBe(false);
      expect(result.violations).toContain('SEMANTIC_COHERENCE_BREAK');
    });

    it('detects truth violation', () => {
      const state = createTruthViolation();
      const result = checkSemanticInvariants(state);
      
      expect(result.valid).toBe(false);
      expect(result.truthValid).toBe(false);
      expect(result.violations).toContain('SEMANTIC_TRUTH_FLIP');
    });

    it('detects causality violation', () => {
      const state = createCausalityViolation();
      const result = checkSemanticInvariants(state);
      
      expect(result.valid).toBe(false);
      expect(result.causalityValid).toBe(false);
      expect(result.violations).toContain('SEMANTIC_CAUSALITY_BREAK');
    });

    it('detects multiple violations', () => {
      const state: SemanticState = {
        coherenceVector: [0.1, 0.1],      // Violation
        truthValues: [true],               // Violation
        causalChain: [1, 0, 2, 3]          // Violation
      };
      const result = checkSemanticInvariants(state);
      
      expect(result.valid).toBe(false);
      expect(result.violations).toHaveLength(3);
      expect(result.violations).toContain('SEMANTIC_COHERENCE_BREAK');
      expect(result.violations).toContain('SEMANTIC_TRUTH_FLIP');
      expect(result.violations).toContain('SEMANTIC_CAUSALITY_BREAK');
    });
  });

  describe('factory functions', () => {
    it('createValidSemanticState produces valid state', () => {
      const state = createValidSemanticState();
      const result = checkSemanticInvariants(state);
      expect(result.valid).toBe(true);
    });

    it('createCoherenceViolation produces coherence violation', () => {
      const state = createCoherenceViolation();
      const result = checkSemanticInvariants(state);
      expect(result.coherenceValid).toBe(false);
    });

    it('createTruthViolation produces truth violation', () => {
      const state = createTruthViolation();
      const result = checkSemanticInvariants(state);
      expect(result.truthValid).toBe(false);
    });

    it('createCausalityViolation produces causality violation', () => {
      const state = createCausalityViolation();
      const result = checkSemanticInvariants(state);
      expect(result.causalityValid).toBe(false);
    });
  });
});
