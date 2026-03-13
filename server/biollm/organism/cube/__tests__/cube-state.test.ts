import { describe, it, expect } from 'vitest';
import { createSolvedState, cloneState, isSolved, encodeState, CubeState } from '../cube-state';

describe('CubeState', () => {
  describe('createSolvedState', () => {
    it('creates state with 8 corners', () => {
      const state = createSolvedState();
      expect(state.corners).toHaveLength(8);
    });

    it('creates state with 12 edges', () => {
      const state = createSolvedState();
      expect(state.edges).toHaveLength(12);
    });

    it('all corners in home position with orientation 0', () => {
      const state = createSolvedState();
      state.corners.forEach((corner, i) => {
        expect(corner.position).toBe(i);
        expect(corner.orientation).toBe(0);
      });
    });

    it('all edges in home position with orientation 0', () => {
      const state = createSolvedState();
      state.edges.forEach((edge, i) => {
        expect(edge.position).toBe(i);
        expect(edge.orientation).toBe(0);
      });
    });
  });

  describe('isSolved', () => {
    it('returns true for solved state', () => {
      const state = createSolvedState();
      expect(isSolved(state)).toBe(true);
    });

    it('returns false when corner is twisted', () => {
      const state = createSolvedState();
      state.corners[0].orientation = 1;
      expect(isSolved(state)).toBe(false);
    });

    it('returns false when edge is flipped', () => {
      const state = createSolvedState();
      state.edges[0].orientation = 1;
      expect(isSolved(state)).toBe(false);
    });

    it('returns false when corner is permuted', () => {
      const state = createSolvedState();
      state.corners[0].position = 1;
      state.corners[1].position = 0;
      expect(isSolved(state)).toBe(false);
    });
  });

  describe('cloneState', () => {
    it('creates independent copy', () => {
      const original = createSolvedState();
      const clone = cloneState(original);
      clone.corners[0].orientation = 2;
      expect(original.corners[0].orientation).toBe(0);
    });

    it('preserves all values', () => {
      const original = createSolvedState();
      original.corners[3].orientation = 1;
      original.edges[5].orientation = 1;
      const clone = cloneState(original);
      expect(clone.corners[3].orientation).toBe(1);
      expect(clone.edges[5].orientation).toBe(1);
    });
  });

  describe('encodeState', () => {
    it('produces consistent encoding for same state', () => {
      const state1 = createSolvedState();
      const state2 = createSolvedState();
      expect(encodeState(state1)).toBe(encodeState(state2));
    });

    it('produces different encoding for different states', () => {
      const state1 = createSolvedState();
      const state2 = createSolvedState();
      state2.corners[0].orientation = 1;
      expect(encodeState(state1)).not.toBe(encodeState(state2));
    });
  });
});
