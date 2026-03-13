import { describe, it, expect } from 'vitest';
import { createSolvedState, isSolved } from '../cube-state';
import { applyMove, applyMoveSequence, inverseMove, moveCost, ALL_MOVES, MoveName } from '../cube-moves';

describe('CubeMoves', () => {
  describe('applyMove', () => {
    it('single move changes state', () => {
      const solved = createSolvedState();
      const afterU = applyMove(solved, 'U');
      expect(isSolved(afterU)).toBe(false);
    });

    it('four identical moves returns to solved', () => {
      const solved = createSolvedState();
      let state = solved;
      for (let i = 0; i < 4; i++) {
        state = applyMove(state, 'U');
      }
      expect(isSolved(state)).toBe(true);
    });

    it('U2 equals two U moves', () => {
      const solved = createSolvedState();
      const afterU2 = applyMove(solved, 'U2');
      let afterUU = applyMove(solved, 'U');
      afterUU = applyMove(afterUU, 'U');
      expect(afterU2.corners).toEqual(afterUU.corners);
      expect(afterU2.edges).toEqual(afterUU.edges);
    });

    it("U' equals three U moves", () => {
      const solved = createSolvedState();
      const afterUPrime = applyMove(solved, "U'");
      let afterUUU = solved;
      for (let i = 0; i < 3; i++) {
        afterUUU = applyMove(afterUUU, 'U');
      }
      expect(afterUPrime.corners).toEqual(afterUUU.corners);
      expect(afterUPrime.edges).toEqual(afterUUU.edges);
    });
  });

  describe('applyMoveSequence', () => {
    it('empty sequence returns same state', () => {
      const solved = createSolvedState();
      const result = applyMoveSequence(solved, []);
      expect(isSolved(result)).toBe(true);
    });

    it("move and inverse returns to solved", () => {
      const solved = createSolvedState();
      const result = applyMoveSequence(solved, ['R', "R'"]);
      expect(isSolved(result)).toBe(true);
    });

    it('superflip sequence is valid (known 20-move sequence)', () => {
      const solved = createSolvedState();
      const superflip: MoveName[] = ['U', 'R2', 'F', 'B', 'R', 'B2', 'R', 'U2', 'L', 'B2', 'R', "U'", "D'", 'R2', 'F', "R'", 'L', 'B2', 'U2', 'F2'];
      const result = applyMoveSequence(solved, superflip);
      expect(isSolved(result)).toBe(false);
    });
  });

  describe('inverseMove', () => {
    it('inverse of U is U\'', () => {
      expect(inverseMove('U')).toBe("U'");
    });

    it('inverse of U\' is U', () => {
      expect(inverseMove("U'")).toBe('U');
    });

    it('inverse of U2 is U2', () => {
      expect(inverseMove('U2')).toBe('U2');
    });
  });

  describe('moveCost', () => {
    it('single moves cost 1.0', () => {
      expect(moveCost('U')).toBe(1.0);
      expect(moveCost("R'")).toBe(1.0);
    });

    it('double moves cost 1.5', () => {
      expect(moveCost('U2')).toBe(1.5);
      expect(moveCost('R2')).toBe(1.5);
    });
  });

  describe('ALL_MOVES', () => {
    it('contains 18 moves', () => {
      expect(ALL_MOVES).toHaveLength(18);
    });

    it('all moves preserve solvability (4x returns to solved)', () => {
      const solved = createSolvedState();
      for (const move of ALL_MOVES) {
        let state = solved;
        const times = move.endsWith('2') ? 2 : 4;
        for (let i = 0; i < times; i++) {
          state = applyMove(state, move);
        }
        expect(isSolved(state)).toBe(true);
      }
    });
  });
});
