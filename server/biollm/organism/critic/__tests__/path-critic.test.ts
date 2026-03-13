import { describe, it, expect } from 'vitest';
import {
  computeEfficiency,
  computeDirectness,
  computeStability,
  evaluatePath,
  quickEvaluate,
  PathEvaluation,
  CriticResult
} from '../path-critic';
import { ManifoldCoordinate } from '../../chr12/spatial-state';
import { OAMInput } from '../../routing/tier-governor';

describe('PathCritic', () => {
  describe('computeEfficiency', () => {
    it('returns 1.0 for optimal energy usage', () => {
      const efficiency = computeEfficiency(1.0, 10, 0.1);
      expect(efficiency).toBe(1.0);
    });

    it('returns < 1.0 for wasteful energy usage', () => {
      const efficiency = computeEfficiency(2.0, 10, 0.1);
      expect(efficiency).toBe(0.5);
    });

    it('returns 1.0 for zero energy used', () => {
      const efficiency = computeEfficiency(0, 10, 0.1);
      expect(efficiency).toBe(1.0);
    });

    it('returns 0.0 for zero path length', () => {
      const efficiency = computeEfficiency(1.0, 0, 0.1);
      expect(efficiency).toBe(0.0);
    });

    it('caps at 1.0 for better-than-optimal', () => {
      const efficiency = computeEfficiency(0.5, 10, 0.1);
      expect(efficiency).toBe(1.0);
    });
  });

  describe('computeDirectness', () => {
    it('returns 1.0 for straight path', () => {
      const path: ManifoldCoordinate[] = [
        { u: 0, v: 0, w: 0 },
        { u: 1, v: 0, w: 0 }
      ];
      const directness = computeDirectness(path);
      expect(directness).toBeCloseTo(1.0, 5);
    });

    it('returns < 1.0 for curved path', () => {
      const path: ManifoldCoordinate[] = [
        { u: 0, v: 0, w: 0 },
        { u: 0.5, v: 0.5, w: 0 },
        { u: 1, v: 0, w: 0 }
      ];
      const directness = computeDirectness(path);
      expect(directness).toBeLessThan(1.0);
    });

    it('returns 1.0 for single point', () => {
      const path: ManifoldCoordinate[] = [{ u: 0, v: 0, w: 0 }];
      const directness = computeDirectness(path);
      expect(directness).toBe(1.0);
    });

    it('returns 1.0 for empty path', () => {
      const directness = computeDirectness([]);
      expect(directness).toBe(1.0);
    });
  });

  describe('computeStability', () => {
    it('returns 1.0 for constant OAM', () => {
      const oamHistory: OAMInput[] = [
        { l: 1, state: 'FLOWING' },
        { l: 1, state: 'FLOWING' },
        { l: 1, state: 'FLOWING' }
      ];
      const stability = computeStability(oamHistory);
      expect(stability).toBe(1.0);
    });

    it('returns < 1.0 for varying OAM', () => {
      const oamHistory: OAMInput[] = [
        { l: 0, state: 'CAPTURED' },
        { l: 2, state: 'DRIFTING' },
        { l: 3, state: 'UNSTABLE' }
      ];
      const stability = computeStability(oamHistory);
      expect(stability).toBeLessThan(1.0);
    });

    it('returns 1.0 for single OAM', () => {
      const oamHistory: OAMInput[] = [{ l: 2, state: 'DRIFTING' }];
      const stability = computeStability(oamHistory);
      expect(stability).toBe(1.0);
    });

    it('returns value in [0, 1] range', () => {
      const oamHistory: OAMInput[] = [
        { l: 0, state: 'CAPTURED' },
        { l: 3, state: 'UNSTABLE' },
        { l: 0, state: 'CAPTURED' },
        { l: 3, state: 'UNSTABLE' }
      ];
      const stability = computeStability(oamHistory);
      expect(stability).toBeGreaterThanOrEqual(0);
      expect(stability).toBeLessThanOrEqual(1);
    });
  });

  describe('evaluatePath', () => {
    const straightPath: ManifoldCoordinate[] = [
      { u: 0, v: 0, w: 0 },
      { u: 0.5, v: 0, w: 0 },
      { u: 1, v: 0, w: 0 }
    ];
    const stableOAM: OAMInput[] = [
      { l: 1, state: 'FLOWING' },
      { l: 1, state: 'FLOWING' },
      { l: 1, state: 'FLOWING' }
    ];

    it('produces score in [0, 1] range', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, true);
      expect(result.evaluation.score).toBeGreaterThanOrEqual(0);
      expect(result.evaluation.score).toBeLessThanOrEqual(1);
    });

    it('successful high-quality path is crystallization candidate', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, true);
      expect(result.evaluation.score).toBeGreaterThan(0.85);
      expect(result.crystallizationCandidate).toBe(true);
    });

    it('failed path is not crystallization candidate', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, false);
      expect(result.crystallizationCandidate).toBe(false);
    });

    it('produces curvature gradient', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, true);
      expect(result.curvatureGradient).toBeDefined();
      expect(Array.isArray(result.curvatureGradient)).toBe(true);
    });

    it('high-quality success produces negative curvature (flattening)', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, true);
      if (result.curvatureGradient.length > 0) {
        expect(result.curvatureGradient[0].deltaKappa).toBeLessThan(0);
      }
    });

    it('failure produces positive curvature (steepening)', () => {
      const result = evaluatePath(straightPath, 0.3, stableOAM, false);
      expect(result.curvatureGradient.length).toBe(1);
      expect(result.curvatureGradient[0].deltaKappa).toBeGreaterThan(0);
    });
  });

  describe('quickEvaluate', () => {
    it('returns 0 for failure', () => {
      expect(quickEvaluate(false, 1.0, 10)).toBe(0);
    });

    it('returns efficiency for success', () => {
      const score = quickEvaluate(true, 1.0, 10);
      expect(score).toBe(1.0);
    });
  });
});
