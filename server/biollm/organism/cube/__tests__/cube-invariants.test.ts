import { describe, it, expect } from 'vitest';
import { createSolvedState, CubeState } from '../cube-state';
import { applyMove, applyMoveSequence, ALL_MOVES, MoveName } from '../cube-moves';
import { 
  checkTwistParity, 
  checkFlipParity, 
  checkPermutationParity,
  validateInvariants,
  isReachable 
} from '../cube-invariants';

describe('CubeInvariants', () => {
  describe('checkTwistParity', () => {
    it('solved state has valid twist parity', () => {
      const solved = createSolvedState();
      const result = checkTwistParity(solved);
      expect(result.valid).toBe(true);
      expect(result.sum).toBe(0);
    });

    it('single corner twist violates parity', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      const result = checkTwistParity(state);
      expect(result.valid).toBe(false);
    });

    it('two complementary twists preserve parity', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      state.corners[1].orientation = 2;
      const result = checkTwistParity(state);
      expect(result.valid).toBe(true);
    });
  });

  describe('checkFlipParity', () => {
    it('solved state has valid flip parity', () => {
      const solved = createSolvedState();
      const result = checkFlipParity(solved);
      expect(result.valid).toBe(true);
      expect(result.sum).toBe(0);
    });

    it('single edge flip violates parity', () => {
      const state = createSolvedState();
      state.edges[0].orientation = 1;
      const result = checkFlipParity(state);
      expect(result.valid).toBe(false);
    });

    it('two edge flips preserve parity', () => {
      const state = createSolvedState();
      state.edges[0].orientation = 1;
      state.edges[1].orientation = 1;
      const result = checkFlipParity(state);
      expect(result.valid).toBe(true);
    });
  });

  describe('checkPermutationParity', () => {
    it('solved state has matching parity', () => {
      const solved = createSolvedState();
      const result = checkPermutationParity(solved);
      expect(result.valid).toBe(true);
      expect(result.cornerParity).toBe(result.edgeParity);
    });

    it('swapping two corners only violates parity', () => {
      const state = createSolvedState();
      state.corners[0].position = 1;
      state.corners[1].position = 0;
      const result = checkPermutationParity(state);
      expect(result.valid).toBe(false);
    });

    it('swapping both corners and edges preserves parity', () => {
      const state = createSolvedState();
      state.corners[0].position = 1;
      state.corners[1].position = 0;
      state.edges[0].position = 1;
      state.edges[1].position = 0;
      const result = checkPermutationParity(state);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateInvariants', () => {
    it('solved state passes all invariants', () => {
      const solved = createSolvedState();
      const result = validateInvariants(solved);
      expect(result.valid).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it('returns all violations when multiple fail', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      state.edges[0].orientation = 1;
      state.corners[1].position = 2;
      state.corners[2].position = 1;
      
      const result = validateInvariants(state);
      expect(result.valid).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
    });

    it('returns correct violation codes', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      
      const result = validateInvariants(state);
      expect(result.violations[0].code).toBe('COSMO_TWIST_PARITY');
    });
  });

  describe('isReachable', () => {
    it('solved state is reachable', () => {
      expect(isReachable(createSolvedState())).toBe(true);
    });

    it('any move sequence produces reachable state', () => {
      const solved = createSolvedState();
      for (const move of ALL_MOVES) {
        const afterMove = applyMove(solved, move);
        expect(isReachable(afterMove)).toBe(true);
      }
    });

    it('random 20-move scramble is reachable', () => {
      const solved = createSolvedState();
      const scramble: MoveName[] = [];
      for (let i = 0; i < 20; i++) {
        scramble.push(ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]);
      }
      const scrambled = applyMoveSequence(solved, scramble);
      expect(isReachable(scrambled)).toBe(true);
    });

    it('impossible state (single corner twist) is not reachable', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      expect(isReachable(state)).toBe(false);
    });

    it('impossible state (single edge flip) is not reachable', () => {
      const state = createSolvedState();
      state.edges[0].orientation = 1;
      expect(isReachable(state)).toBe(false);
    });

    it('impossible state (corner swap only) is not reachable', () => {
      const state = createSolvedState();
      state.corners[0].position = 1;
      state.corners[1].position = 0;
      expect(isReachable(state)).toBe(false);
    });
  });
});
