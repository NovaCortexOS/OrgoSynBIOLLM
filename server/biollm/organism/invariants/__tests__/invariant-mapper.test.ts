import { describe, it, expect } from 'vitest';
import {
  mapInvariants,
  isValid,
  checkCubeOnly,
  checkSemanticOnly,
  transformationPreservesInvariants,
  enforceInvariants,
  getInvariantStats
} from '../invariant-mapper';
import { createSolvedState } from '../../cube/cube-state';
import { 
  createValidSemanticState, 
  createCoherenceViolation, 
  createTruthViolation,
  createCausalityViolation
} from '../semantic-invariants';

describe('InvariantMapper', () => {
  const validCubeState = createSolvedState();
  const validSemanticState = createValidSemanticState();

  describe('mapInvariants', () => {
    it('returns valid for valid cube and semantic states', () => {
      const result = mapInvariants(validCubeState, validSemanticState);
      
      expect(result.valid).toBe(true);
      expect(result.cube.valid).toBe(true);
      expect(result.semantic.valid).toBe(true);
      expect(result.cosmologyViolations).toHaveLength(0);
      expect(result.severity).toBe('NONE');
    });

    it('detects cube violation and maps to cosmology', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;  // Twist violation
      
      const result = mapInvariants(invalidCube, validSemanticState);
      
      expect(result.valid).toBe(false);
      expect(result.cube.valid).toBe(false);
      expect(result.cosmologyViolations.some(v => v.code === 'COSMO_SPIN_INVARIANT')).toBe(true);
    });

    it('detects semantic coherence violation and maps to cosmology', () => {
      const result = mapInvariants(validCubeState, createCoherenceViolation());
      
      expect(result.valid).toBe(false);
      expect(result.semantic.coherenceValid).toBe(false);
      expect(result.cosmologyViolations.some(v => v.code === 'COSMO_SPIN_INVARIANT')).toBe(true);
    });

    it('detects semantic truth violation and maps to cosmology', () => {
      const result = mapInvariants(validCubeState, createTruthViolation());
      
      expect(result.valid).toBe(false);
      expect(result.semantic.truthValid).toBe(false);
      expect(result.cosmologyViolations.some(v => v.code === 'COSMO_FLIP_INVARIANT')).toBe(true);
    });

    it('detects semantic causality violation and maps to cosmology', () => {
      const result = mapInvariants(validCubeState, createCausalityViolation());
      
      expect(result.valid).toBe(false);
      expect(result.semantic.causalityValid).toBe(false);
      expect(result.cosmologyViolations.some(v => v.code === 'COSMO_PARITY_INVARIANT')).toBe(true);
    });

    it('produces summary string', () => {
      const result = mapInvariants(validCubeState, validSemanticState);
      expect(result.summary).toBe('All cosmological invariants preserved');
    });
  });

  describe('isValid', () => {
    it('returns true for valid states', () => {
      expect(isValid(validCubeState, validSemanticState)).toBe(true);
    });

    it('returns false for invalid cube', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      expect(isValid(invalidCube, validSemanticState)).toBe(false);
    });

    it('returns false for invalid semantic', () => {
      expect(isValid(validCubeState, createCoherenceViolation())).toBe(false);
    });
  });

  describe('checkCubeOnly', () => {
    it('checks only cube invariants', () => {
      const result = checkCubeOnly(validCubeState);
      expect(result.valid).toBe(true);
    });

    it('detects cube violations', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      const result = checkCubeOnly(invalidCube);
      expect(result.valid).toBe(false);
    });
  });

  describe('checkSemanticOnly', () => {
    it('checks only semantic invariants', () => {
      const result = checkSemanticOnly(validSemanticState);
      expect(result.valid).toBe(true);
    });

    it('detects semantic violations', () => {
      const result = checkSemanticOnly(createTruthViolation());
      expect(result.valid).toBe(false);
    });
  });

  describe('transformationPreservesInvariants', () => {
    it('reports preserved when both before and after are valid', () => {
      const result = transformationPreservesInvariants(
        validCubeState,
        validCubeState,
        validSemanticState,
        validSemanticState
      );
      
      expect(result.preserved).toBe(true);
    });

    it('reports preserved when both are invalid', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const result = transformationPreservesInvariants(
        invalidCube,
        invalidCube,
        createCoherenceViolation(),
        createCoherenceViolation()
      );
      
      expect(result.preserved).toBe(true);
    });

    it('reports not preserved when valid becomes invalid', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const result = transformationPreservesInvariants(
        validCubeState,
        invalidCube,
        validSemanticState,
        createCoherenceViolation()
      );
      
      expect(result.preserved).toBe(false);
    });
  });

  describe('enforceInvariants', () => {
    it('accepts valid states', () => {
      const result = enforceInvariants(validCubeState, validSemanticState);
      expect(result.accepted).toBe(true);
      expect(result.rejectReason).toBeUndefined();
    });

    it('rejects cube violation', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const result = enforceInvariants(invalidCube, validSemanticState);
      expect(result.accepted).toBe(false);
      expect(result.rejectReason).toContain('Cube invariant violation');
    });

    it('rejects semantic violation', () => {
      const result = enforceInvariants(validCubeState, createCoherenceViolation());
      expect(result.accepted).toBe(false);
      expect(result.rejectReason).toContain('Semantic invariant violation');
    });

    it('respects configuration to not reject cube violations', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const result = enforceInvariants(invalidCube, validSemanticState, {
        rejectOnCubeViolation: false,
        rejectOnSemanticViolation: true,
        rejectOnCosmologyViolation: false,
        minSeverityToReject: 'MINOR'
      });
      expect(result.accepted).toBe(true);
    });

    it('respects minimum severity threshold', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const result = enforceInvariants(invalidCube, validSemanticState, {
        rejectOnCubeViolation: false,
        rejectOnSemanticViolation: false,
        rejectOnCosmologyViolation: true,
        minSeverityToReject: 'CRITICAL'  // Higher threshold
      });
      // MINOR severity < CRITICAL threshold, so accepted
      expect(result.accepted).toBe(true);
    });
  });

  describe('getInvariantStats', () => {
    it('returns stats for valid result', () => {
      const mappingResult = mapInvariants(validCubeState, validSemanticState);
      const stats = getInvariantStats(mappingResult);
      
      expect(stats.cubeViolationCount).toBe(0);
      expect(stats.semanticViolationCount).toBe(0);
      expect(stats.cosmologyViolationCount).toBe(0);
      expect(stats.isValid).toBe(true);
      expect(stats.severity).toBe('NONE');
    });

    it('returns stats for invalid result', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const mappingResult = mapInvariants(invalidCube, createCoherenceViolation());
      const stats = getInvariantStats(mappingResult);
      
      expect(stats.cubeViolationCount).toBe(1);
      expect(stats.semanticViolationCount).toBe(1);
      expect(stats.cosmologyViolationCount).toBe(1);  // Both map to same SPIN
      expect(stats.isValid).toBe(false);
    });
  });

  describe('cross-domain invariant alignment', () => {
    it('cube twist and semantic coherence map to same cosmology code', () => {
      const invalidCube = createSolvedState();
      invalidCube.corners[0].orientation = 1;
      
      const cubeResult = mapInvariants(invalidCube, validSemanticState);
      const semanticResult = mapInvariants(validCubeState, createCoherenceViolation());
      
      expect(cubeResult.cosmologyViolations[0].code).toBe('COSMO_SPIN_INVARIANT');
      expect(semanticResult.cosmologyViolations[0].code).toBe('COSMO_SPIN_INVARIANT');
    });

    it('cube flip and semantic truth map to same cosmology code', () => {
      const invalidCube = createSolvedState();
      invalidCube.edges[0].orientation = 1;
      
      const cubeResult = mapInvariants(invalidCube, validSemanticState);
      const semanticResult = mapInvariants(validCubeState, createTruthViolation());
      
      expect(cubeResult.cosmologyViolations[0].code).toBe('COSMO_FLIP_INVARIANT');
      expect(semanticResult.cosmologyViolations[0].code).toBe('COSMO_FLIP_INVARIANT');
    });
  });
});
