import { describe, it, expect } from 'vitest';
import {
  shouldCrystallize,
  crystallize,
  isInTriggerRegion,
  createCandidate,
  updateCandidate,
  computeAverageScore,
  computeScoreVariance,
  ProteinCandidate,
  LogicProtein
} from '../crystallization';
import { ManifoldCoordinate } from '../../chr12/spatial-state';

describe('Crystallization', () => {
  const triggerRegion: ManifoldCoordinate = { u: 0, v: 0, w: 0 };
  const targetRegion: ManifoldCoordinate = { u: 1, v: 1, w: 1 };
  const samplePath: ManifoldCoordinate[] = [
    triggerRegion,
    { u: 0.5, v: 0.5, w: 0.5 },
    targetRegion
  ];

  describe('computeAverageScore', () => {
    it('computes correct average', () => {
      expect(computeAverageScore([0.8, 0.9, 1.0])).toBeCloseTo(0.9, 5);
    });

    it('returns 0 for empty array', () => {
      expect(computeAverageScore([])).toBe(0);
    });
  });

  describe('computeScoreVariance', () => {
    it('returns 0 for constant scores', () => {
      expect(computeScoreVariance([0.9, 0.9, 0.9])).toBe(0);
    });

    it('returns positive variance for varying scores', () => {
      const variance = computeScoreVariance([0.7, 0.8, 0.9, 1.0]);
      expect(variance).toBeGreaterThan(0);
    });

    it('returns 0 for single score', () => {
      expect(computeScoreVariance([0.9])).toBe(0);
    });
  });

  describe('shouldCrystallize', () => {
    it('returns true for high-quality consistent candidate', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 15,
        failureCount: 0,
        scores: [0.9, 0.88, 0.91, 0.89, 0.9, 0.88, 0.91, 0.89, 0.9, 0.88],
        lastUpdated: 100
      };
      
      expect(shouldCrystallize(candidate)).toBe(true);
    });

    it('returns false for insufficient successes', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 5,  // Below threshold
        failureCount: 0,
        scores: [0.9, 0.9, 0.9, 0.9, 0.9],
        lastUpdated: 100
      };
      
      expect(shouldCrystallize(candidate)).toBe(false);
    });

    it('returns false for low average score', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 15,
        failureCount: 0,
        scores: [0.6, 0.65, 0.7, 0.6, 0.65, 0.7, 0.6, 0.65, 0.7, 0.6],  // Avg ~0.65
        lastUpdated: 100
      };
      
      expect(shouldCrystallize(candidate)).toBe(false);
    });

    it('returns false for high variance', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 15,
        failureCount: 0,
        scores: [0.5, 1.0, 0.5, 1.0, 0.5, 1.0, 0.5, 1.0, 0.5, 1.0],  // High variance
        lastUpdated: 100
      };
      
      expect(shouldCrystallize(candidate)).toBe(false);
    });

    it('returns false for high failure ratio', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 10,
        failureCount: 5,  // 33% failure rate
        scores: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9],
        lastUpdated: 100
      };
      
      expect(shouldCrystallize(candidate)).toBe(false);
    });
  });

  describe('crystallize', () => {
    it('creates Logic Protein from candidate', () => {
      const candidate: ProteinCandidate = {
        id: 'test',
        triggerRegion,
        targetRegion,
        path: samplePath,
        successCount: 15,
        failureCount: 0,
        scores: [0.9, 0.9, 0.9],
        lastUpdated: 100
      };
      
      const protein = crystallize(candidate, 200);
      
      expect(protein.id).toBe('protein_test');
      expect(protein.triggerRegion).toEqual(triggerRegion);
      expect(protein.targetRegion).toEqual(targetRegion);
      expect(protein.cachedPath).toEqual(samplePath);
      expect(protein.averageScore).toBeCloseTo(0.9, 5);
      expect(protein.crystallizedAt).toBe(200);
      expect(protein.usageCount).toBe(0);
    });
  });

  describe('isInTriggerRegion', () => {
    it('returns true for point within radius', () => {
      const coord: ManifoldCoordinate = { u: 0.05, v: 0.05, w: 0.05 };
      expect(isInTriggerRegion(coord, triggerRegion, 0.1)).toBe(true);
    });

    it('returns false for point outside radius', () => {
      const coord: ManifoldCoordinate = { u: 0.5, v: 0.5, w: 0.5 };
      expect(isInTriggerRegion(coord, triggerRegion, 0.1)).toBe(false);
    });

    it('returns true for exact match', () => {
      expect(isInTriggerRegion(triggerRegion, triggerRegion, 0.1)).toBe(true);
    });
  });

  describe('createCandidate', () => {
    it('creates candidate with initial values', () => {
      const candidate = createCandidate('test', triggerRegion, targetRegion, samplePath, 0.9, 100);
      
      expect(candidate.id).toBe('test');
      expect(candidate.successCount).toBe(1);
      expect(candidate.failureCount).toBe(0);
      expect(candidate.scores).toEqual([0.9]);
      expect(candidate.lastUpdated).toBe(100);
    });
  });

  describe('updateCandidate', () => {
    it('increments success count on success', () => {
      const candidate = createCandidate('test', triggerRegion, targetRegion, samplePath, 0.9, 100);
      const updated = updateCandidate(candidate, true, 0.88, 150);
      
      expect(updated.successCount).toBe(2);
      expect(updated.failureCount).toBe(0);
      expect(updated.scores).toEqual([0.9, 0.88]);
      expect(updated.lastUpdated).toBe(150);
    });

    it('increments failure count on failure', () => {
      const candidate = createCandidate('test', triggerRegion, targetRegion, samplePath, 0.9, 100);
      const updated = updateCandidate(candidate, false, 0, 150);
      
      expect(updated.successCount).toBe(1);
      expect(updated.failureCount).toBe(1);
      expect(updated.scores).toEqual([0.9]);  // Score not added on failure
    });
  });
});
