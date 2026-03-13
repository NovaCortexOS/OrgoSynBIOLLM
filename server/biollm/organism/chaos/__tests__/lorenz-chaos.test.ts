import { describe, it, expect } from 'vitest';
import { 
  normalizeLorenz, 
  chaosValue, 
  chaosSequence, 
  chaosShuffle,
  chaosBias,
  LorenzState
} from '../lorenz-chaos';

describe('LorenzChaos', () => {
  const sampleState: LorenzState = { x: 10, y: 15, z: 25, t: 100 as any, alpha: 0.5 };
  const originState: LorenzState = { x: 0, y: 0, z: 25, t: 0 as any, alpha: 0 };
  const extremeState: LorenzState = { x: -20, y: -30, z: 0, t: 0 as any, alpha: 0 };

  describe('normalizeLorenz', () => {
    it('normalizes sample state to [0, 1] range', () => {
      const { nx, ny, nz } = normalizeLorenz(sampleState);
      expect(nx).toBeGreaterThanOrEqual(0);
      expect(nx).toBeLessThanOrEqual(1);
      expect(ny).toBeGreaterThanOrEqual(0);
      expect(ny).toBeLessThanOrEqual(1);
      expect(nz).toBeGreaterThanOrEqual(0);
      expect(nz).toBeLessThanOrEqual(1);
    });

    it('origin state normalizes to middle values', () => {
      const { nx, ny, nz } = normalizeLorenz(originState);
      expect(nx).toBeCloseTo(0.5, 5);
      expect(ny).toBeCloseTo(0.5, 5);
      expect(nz).toBeCloseTo(0.5, 5);
    });

    it('extreme negative state normalizes to 0', () => {
      const { nx, ny, nz } = normalizeLorenz(extremeState);
      expect(nx).toBeCloseTo(0, 5);
      expect(ny).toBeCloseTo(0, 5);
      expect(nz).toBeCloseTo(0, 5);
    });
  });

  describe('chaosValue', () => {
    it('returns value in [0, 1] range', () => {
      const value = chaosValue(sampleState);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    });

    it('same state produces same value (deterministic)', () => {
      const value1 = chaosValue(sampleState);
      const value2 = chaosValue(sampleState);
      expect(value1).toBe(value2);
    });

    it('different states produce different values', () => {
      const value1 = chaosValue(sampleState);
      const value2 = chaosValue(originState);
      expect(value1).not.toBe(value2);
    });
  });

  describe('chaosSequence', () => {
    it('produces requested number of values', () => {
      const seq = chaosSequence(sampleState, 10);
      expect(seq).toHaveLength(10);
    });

    it('all values in [0, 1] range', () => {
      const seq = chaosSequence(sampleState, 100);
      seq.forEach(v => {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      });
    });

    it('same state produces same sequence (deterministic)', () => {
      const seq1 = chaosSequence(sampleState, 20);
      const seq2 = chaosSequence(sampleState, 20);
      expect(seq1).toEqual(seq2);
    });

    it('different states produce different sequences', () => {
      const seq1 = chaosSequence(sampleState, 20);
      const seq2 = chaosSequence(originState, 20);
      expect(seq1).not.toEqual(seq2);
    });

    it('values are well-distributed (not clustered)', () => {
      const seq = chaosSequence(sampleState, 1000);
      const buckets = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      seq.forEach(v => {
        const bucket = Math.min(9, Math.floor(v * 10));
        buckets[bucket]++;
      });
      buckets.forEach(count => {
        expect(count).toBeGreaterThan(50);
        expect(count).toBeLessThan(150);
      });
    });
  });

  describe('chaosShuffle', () => {
    const items = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

    it('returns array of same length', () => {
      const shuffled = chaosShuffle(items, sampleState);
      expect(shuffled).toHaveLength(items.length);
    });

    it('contains all original elements', () => {
      const shuffled = chaosShuffle(items, sampleState);
      expect(shuffled.sort()).toEqual([...items].sort());
    });

    it('same state produces same shuffle (deterministic)', () => {
      const shuffle1 = chaosShuffle(items, sampleState);
      const shuffle2 = chaosShuffle(items, sampleState);
      expect(shuffle1).toEqual(shuffle2);
    });

    it('different states produce different shuffles', () => {
      const shuffle1 = chaosShuffle(items, sampleState);
      const shuffle2 = chaosShuffle(items, originState);
      expect(shuffle1).not.toEqual(shuffle2);
    });

    it('does not modify original array', () => {
      const original = [...items];
      chaosShuffle(items, sampleState);
      expect(items).toEqual(original);
    });

    it('actually shuffles (not identity for typical states)', () => {
      let shuffleCount = 0;
      for (let i = 0; i < 10; i++) {
        const state: LorenzState = { x: i * 2, y: i * 3, z: i * 5, t: i as any, alpha: 0 };
        const shuffled = chaosShuffle(items, state);
        if (shuffled.join('') !== items.join('')) {
          shuffleCount++;
        }
      }
      expect(shuffleCount).toBeGreaterThan(5);
    });
  });

  describe('chaosBias', () => {
    it('returns values in [-1, 1] range', () => {
      const bias = chaosBias(sampleState);
      expect(bias.u).toBeGreaterThanOrEqual(-1);
      expect(bias.u).toBeLessThanOrEqual(1);
      expect(bias.v).toBeGreaterThanOrEqual(-1);
      expect(bias.v).toBeLessThanOrEqual(1);
      expect(bias.w).toBeGreaterThanOrEqual(-1);
      expect(bias.w).toBeLessThanOrEqual(1);
    });

    it('origin state produces zero bias', () => {
      const bias = chaosBias(originState);
      expect(bias.u).toBeCloseTo(0, 5);
      expect(bias.v).toBeCloseTo(0, 5);
      expect(bias.w).toBeCloseTo(0, 5);
    });

    it('same state produces same bias (deterministic)', () => {
      const bias1 = chaosBias(sampleState);
      const bias2 = chaosBias(sampleState);
      expect(bias1).toEqual(bias2);
    });
  });
});
