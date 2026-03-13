import { describe, it, expect } from 'vitest';
import {
  mapToCosmologyViolations,
  hasAnyCosmologyViolation,
  getViolationSeverity,
  createCosmologySummary,
  CosmologyViolation
} from '../cosmology-mapping';
import { InvariantResult as CubeInvariantResult } from '../../cube/cube-invariants';
import { SemanticInvariantResult } from '../semantic-invariants';

describe('CosmologyMapping', () => {
  // Helper to create cube results
  const validCube: CubeInvariantResult = { valid: true, violations: [] };
  
  const twistViolationCube: CubeInvariantResult = {
    valid: false,
    violations: [{ code: 'COSMO_TWIST_PARITY', message: 'Twist violation', details: {} }]
  };
  
  const flipViolationCube: CubeInvariantResult = {
    valid: false,
    violations: [{ code: 'COSMO_FLIP_PARITY', message: 'Flip violation', details: {} }]
  };
  
  const parityViolationCube: CubeInvariantResult = {
    valid: false,
    violations: [{ code: 'COSMO_PERM_PARITY', message: 'Parity violation', details: {} }]
  };

  // Helper to create semantic results
  const validSemantic: SemanticInvariantResult = {
    valid: true,
    coherenceValid: true,
    truthValid: true,
    causalityValid: true,
    violations: []
  };
  
  const coherenceViolationSemantic: SemanticInvariantResult = {
    valid: false,
    coherenceValid: false,
    truthValid: true,
    causalityValid: true,
    violations: ['SEMANTIC_COHERENCE_BREAK']
  };
  
  const truthViolationSemantic: SemanticInvariantResult = {
    valid: false,
    coherenceValid: true,
    truthValid: false,
    causalityValid: true,
    violations: ['SEMANTIC_TRUTH_FLIP']
  };
  
  const causalityViolationSemantic: SemanticInvariantResult = {
    valid: false,
    coherenceValid: true,
    truthValid: true,
    causalityValid: false,
    violations: ['SEMANTIC_CAUSALITY_BREAK']
  };

  describe('mapToCosmologyViolations', () => {
    it('returns empty for valid cube and semantic', () => {
      const violations = mapToCosmologyViolations(validCube, validSemantic);
      expect(violations).toHaveLength(0);
    });

    it('maps cube twist to COSMO_SPIN_INVARIANT', () => {
      const violations = mapToCosmologyViolations(twistViolationCube, validSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_SPIN_INVARIANT');
      expect(violations[0].source).toBe('CUBE');
    });

    it('maps semantic coherence to COSMO_SPIN_INVARIANT', () => {
      const violations = mapToCosmologyViolations(validCube, coherenceViolationSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_SPIN_INVARIANT');
      expect(violations[0].source).toBe('SEMANTIC');
    });

    it('maps both twist and coherence to BOTH source', () => {
      const violations = mapToCosmologyViolations(twistViolationCube, coherenceViolationSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_SPIN_INVARIANT');
      expect(violations[0].source).toBe('BOTH');
    });

    it('maps cube flip to COSMO_FLIP_INVARIANT', () => {
      const violations = mapToCosmologyViolations(flipViolationCube, validSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_FLIP_INVARIANT');
      expect(violations[0].source).toBe('CUBE');
    });

    it('maps semantic truth to COSMO_FLIP_INVARIANT', () => {
      const violations = mapToCosmologyViolations(validCube, truthViolationSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_FLIP_INVARIANT');
      expect(violations[0].source).toBe('SEMANTIC');
    });

    it('maps cube parity to COSMO_PARITY_INVARIANT', () => {
      const violations = mapToCosmologyViolations(parityViolationCube, validSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_PARITY_INVARIANT');
      expect(violations[0].source).toBe('CUBE');
    });

    it('maps semantic causality to COSMO_PARITY_INVARIANT', () => {
      const violations = mapToCosmologyViolations(validCube, causalityViolationSemantic);
      expect(violations).toHaveLength(1);
      expect(violations[0].code).toBe('COSMO_PARITY_INVARIANT');
      expect(violations[0].source).toBe('SEMANTIC');
    });

    it('produces multiple violations for multiple issues', () => {
      const multiCube: CubeInvariantResult = {
        valid: false,
        violations: [
          { code: 'COSMO_TWIST_PARITY', message: '', details: {} },
          { code: 'COSMO_FLIP_PARITY', message: '', details: {} }
        ]
      };
      const violations = mapToCosmologyViolations(multiCube, validSemantic);
      expect(violations).toHaveLength(2);
      expect(violations.map(v => v.code)).toContain('COSMO_SPIN_INVARIANT');
      expect(violations.map(v => v.code)).toContain('COSMO_FLIP_INVARIANT');
    });
  });

  describe('hasAnyCosmologyViolation', () => {
    it('returns false for valid states', () => {
      expect(hasAnyCosmologyViolation(validCube, validSemantic)).toBe(false);
    });

    it('returns true for cube violation', () => {
      expect(hasAnyCosmologyViolation(twistViolationCube, validSemantic)).toBe(true);
    });

    it('returns true for semantic violation', () => {
      expect(hasAnyCosmologyViolation(validCube, coherenceViolationSemantic)).toBe(true);
    });
  });

  describe('getViolationSeverity', () => {
    it('returns NONE for empty violations', () => {
      expect(getViolationSeverity([])).toBe('NONE');
    });

    it('returns MINOR for single violation', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'CUBE', message: '' }
      ];
      expect(getViolationSeverity(violations)).toBe('MINOR');
    });

    it('returns MINOR for two violations without BOTH source', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'CUBE', message: '' },
        { code: 'COSMO_FLIP_INVARIANT', source: 'SEMANTIC', message: '' }
      ];
      expect(getViolationSeverity(violations)).toBe('MINOR');
    });

    it('returns MAJOR for one BOTH violation', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'BOTH', message: '' }
      ];
      expect(getViolationSeverity(violations)).toBe('MAJOR');
    });

    it('returns MAJOR for three violations', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'CUBE', message: '' },
        { code: 'COSMO_FLIP_INVARIANT', source: 'CUBE', message: '' },
        { code: 'COSMO_PARITY_INVARIANT', source: 'CUBE', message: '' }
      ];
      expect(getViolationSeverity(violations)).toBe('MAJOR');
    });

    it('returns CRITICAL for two BOTH violations', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'BOTH', message: '' },
        { code: 'COSMO_FLIP_INVARIANT', source: 'BOTH', message: '' }
      ];
      expect(getViolationSeverity(violations)).toBe('CRITICAL');
    });
  });

  describe('createCosmologySummary', () => {
    it('returns preserved message for no violations', () => {
      const summary = createCosmologySummary([]);
      expect(summary).toBe('All cosmological invariants preserved');
    });

    it('includes severity and codes for violations', () => {
      const violations: CosmologyViolation[] = [
        { code: 'COSMO_SPIN_INVARIANT', source: 'CUBE', message: '' }
      ];
      const summary = createCosmologySummary(violations);
      expect(summary).toContain('MINOR');
      expect(summary).toContain('COSMO_SPIN_INVARIANT');
    });
  });
});
