import { describe, it, expect } from 'vitest';
import {
  computeCurvatureUpdate,
  aggregateUpdates,
  gradientMagnitude,
  clampGradient,
  CurvatureUpdate
} from '../curvature-gradient';
import { ManifoldCoordinate } from '../../chr12/spatial-state';

describe('CurvatureGradient', () => {
  const samplePath: ManifoldCoordinate[] = [
    { u: 0, v: 0, w: 0 },
    { u: 0.5, v: 0.5, w: 0.5 },
    { u: 1, v: 1, w: 1 }
  ];

  describe('computeCurvatureUpdate', () => {
    it('failure produces positive curvature at failure point', () => {
      const updates = computeCurvatureUpdate(samplePath, 0.5, false);
      expect(updates).toHaveLength(1);
      expect(updates[0].deltaKappa).toBeGreaterThan(0);
      expect(updates[0].coord).toEqual(samplePath[samplePath.length - 1]);
    });

    it('high-score success produces negative curvature along path', () => {
      const updates = computeCurvatureUpdate(samplePath, 0.9, true);
      expect(updates).toHaveLength(samplePath.length);
      updates.forEach(u => {
        expect(u.deltaKappa).toBeLessThan(0);
      });
    });

    it('low-score success produces mild negative curvature', () => {
      const updates = computeCurvatureUpdate(samplePath, 0.3, true);
      expect(updates).toHaveLength(samplePath.length);
      updates.forEach(u => {
        expect(u.deltaKappa).toBeLessThan(0);
        expect(u.deltaKappa).toBeGreaterThan(-0.05);  // Mild
      });
    });

    it('medium-score success produces no updates', () => {
      const updates = computeCurvatureUpdate(samplePath, 0.6, true);
      expect(updates).toHaveLength(0);
    });

    it('empty path produces no updates', () => {
      const updates = computeCurvatureUpdate([], 0.9, true);
      expect(updates).toHaveLength(0);
    });

    it('higher score produces stronger flattening', () => {
      const updates09 = computeCurvatureUpdate(samplePath, 0.9, true);
      const updates08 = computeCurvatureUpdate(samplePath, 0.8, true);
      
      const mag09 = gradientMagnitude(updates09);
      const mag08 = gradientMagnitude(updates08);
      
      expect(mag09).toBeGreaterThan(mag08);
    });
  });

  describe('aggregateUpdates', () => {
    it('combines updates at same coordinate', () => {
      const updates: CurvatureUpdate[] = [
        { coord: { u: 0, v: 0, w: 0 }, deltaKappa: -0.1 },
        { coord: { u: 0, v: 0, w: 0 }, deltaKappa: -0.1 },
        { coord: { u: 1, v: 1, w: 1 }, deltaKappa: -0.05 }
      ];
      
      const aggregated = aggregateUpdates(updates);
      expect(aggregated.size).toBe(2);
      
      const originKey = '0.000000,0.000000,0.000000';
      expect(aggregated.get(originKey)?.deltaKappa).toBeCloseTo(-0.2, 5);
    });
  });

  describe('gradientMagnitude', () => {
    it('computes sum of absolute deltas', () => {
      const updates: CurvatureUpdate[] = [
        { coord: { u: 0, v: 0, w: 0 }, deltaKappa: -0.1 },
        { coord: { u: 1, v: 1, w: 1 }, deltaKappa: 0.2 }
      ];
      
      const magnitude = gradientMagnitude(updates);
      expect(magnitude).toBeCloseTo(0.3, 5);
    });

    it('returns 0 for empty updates', () => {
      expect(gradientMagnitude([])).toBe(0);
    });
  });

  describe('clampGradient', () => {
    it('clamps extreme values', () => {
      const updates: CurvatureUpdate[] = [
        { coord: { u: 0, v: 0, w: 0 }, deltaKappa: -1.0 },
        { coord: { u: 1, v: 1, w: 1 }, deltaKappa: 1.0 }
      ];
      
      const clamped = clampGradient(updates, 0.5);
      expect(clamped[0].deltaKappa).toBe(-0.5);
      expect(clamped[1].deltaKappa).toBe(0.5);
    });

    it('preserves values within range', () => {
      const updates: CurvatureUpdate[] = [
        { coord: { u: 0, v: 0, w: 0 }, deltaKappa: -0.1 }
      ];
      
      const clamped = clampGradient(updates, 0.5);
      expect(clamped[0].deltaKappa).toBe(-0.1);
    });
  });
});
