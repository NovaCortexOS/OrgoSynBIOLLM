import { describe, it, expect } from 'vitest';
import {
  SemanticNavigator,
  navigateSemantic,
  SemanticNavigatorConfig
} from '../semantic-navigator';
import { createSemanticCoordinate, SEMANTIC_ORIGIN, SEMANTIC_IDEAL, semanticDistance } from '../semantic-cube';

describe('SemanticNavigator', () => {
  const defaultConfig: SemanticNavigatorConfig = {
    maxDepth: 20,
    maxBranches: 10,
    atpBudget: 50,
    horizonRadius: 1000
  };

  describe('navigate', () => {
    it('succeeds when already at target', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const result = navigator.navigate(SEMANTIC_ORIGIN, SEMANTIC_ORIGIN, 0.1);
      
      expect(result.success).toBe(true);
      expect(result.terminationReason).toBe('REACHED_TARGET');
      expect(result.solution).toEqual([]);
    });

    it('finds path to nearby target', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const target = createSemanticCoordinate(0.65, 0.6, 0.55);
      const result = navigator.navigate(SEMANTIC_ORIGIN, target, 0.18);
      
      expect(result.success).toBe(true);
      expect(result.terminationReason).toBe('REACHED_TARGET');
      expect(result.solution).toBeDefined();
      expect(semanticDistance(result.finalCoordinate, target)).toBeLessThanOrEqual(0.18);
    });

    it('respects ATP budget', () => {
      const lowBudgetConfig: SemanticNavigatorConfig = {
        ...defaultConfig,
        atpBudget: 2
      };
      const navigator = new SemanticNavigator(lowBudgetConfig);
      const target = createSemanticCoordinate(0.9, 0.9, 0.9);
      const result = navigator.navigate(SEMANTIC_ORIGIN, target, 0.1);
      
      expect(result.success).toBe(false);
      expect(result.terminationReason).toBe('ATP_EXHAUSTED');
      expect(result.atpUsed).toBeLessThanOrEqual(3);
    });

    it('respects horizon radius', () => {
      const lowHorizonConfig: SemanticNavigatorConfig = {
        ...defaultConfig,
        horizonRadius: 5
      };
      const navigator = new SemanticNavigator(lowHorizonConfig);
      const target = SEMANTIC_IDEAL;
      const result = navigator.navigate(SEMANTIC_ORIGIN, target, 0.05);
      
      if (!result.success) {
        expect(['HORIZON_EXCEEDED', 'NO_PATH_FOUND', 'ATP_EXHAUSTED']).toContain(result.terminationReason);
      }
    });

    it('includes critic evaluation on success', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const target = createSemanticCoordinate(0.8, 0.7, 0.6);
      const result = navigator.navigate(SEMANTIC_ORIGIN, target, 0.15);
      
      if (result.success && result.solution && result.solution.length > 0) {
        expect(result.criticEvaluation).toBeDefined();
        expect(result.criticEvaluation!.evaluation.score).toBeGreaterThanOrEqual(0);
        expect(result.criticEvaluation!.evaluation.score).toBeLessThanOrEqual(1);
      }
    });

    it('tracks visited states', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const target = createSemanticCoordinate(0.7, 0.7, 0.7);
      navigator.navigate(SEMANTIC_ORIGIN, target, 0.1);
      
      const stats = navigator.getStats();
      expect(stats.visitedCount).toBeGreaterThan(0);
    });
  });

  describe('navigateSemantic', () => {
    it('provides quick navigation with defaults', () => {
      const target = createSemanticCoordinate(0.6, 0.6, 0.5);
      const result = navigateSemantic(SEMANTIC_ORIGIN, target, 50, 0.15);
      
      expect(result.success).toBe(true);
      expect(result.solution).toBeDefined();
    });

    it('fails gracefully for unreachable targets', () => {
      const result = navigateSemantic(SEMANTIC_ORIGIN, SEMANTIC_IDEAL, 5, 0.01);
      expect(result.success).toBe(false);
    });
  });

  describe('with Lorenz chaos', () => {
    it('uses deterministic move ordering with Lorenz state', () => {
      const lorenzConfig: SemanticNavigatorConfig = {
        ...defaultConfig,
        lorenzState: { x: 1, y: 2, z: 3 }
      };
      
      const navigator1 = new SemanticNavigator(lorenzConfig);
      const navigator2 = new SemanticNavigator(lorenzConfig);
      
      const target = createSemanticCoordinate(0.6, 0.6, 0.5);
      
      const result1 = navigator1.navigate(SEMANTIC_ORIGIN, target, 0.15);
      const result2 = navigator2.navigate(SEMANTIC_ORIGIN, target, 0.15);
      
      expect(result1.statesExplored).toBe(result2.statesExplored);
    });
  });

  describe('path properties', () => {
    it('path starts at source', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const result = navigator.navigate(SEMANTIC_ORIGIN, createSemanticCoordinate(0.6, 0.5, 0.5), 0.15);
      
      expect(result.path[0]).toEqual(SEMANTIC_ORIGIN);
    });

    it('path is continuous (each step differs by one move)', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      const result = navigator.navigate(SEMANTIC_ORIGIN, createSemanticCoordinate(0.6, 0.6, 0.5), 0.15);
      
      for (let i = 1; i < result.path.length; i++) {
        const dist = semanticDistance(result.path[i - 1], result.path[i]);
        expect(dist).toBeLessThan(0.25);
      }
    });
  });

  describe('getStats', () => {
    it('returns navigation statistics', () => {
      const navigator = new SemanticNavigator(defaultConfig);
      navigator.navigate(SEMANTIC_ORIGIN, createSemanticCoordinate(0.7, 0.7, 0.5), 0.1);
      
      const stats = navigator.getStats();
      expect(stats.statesExplored).toBeGreaterThan(0);
      expect(stats.atpUsed).toBeGreaterThan(0);
      expect(stats.visitedCount).toBeGreaterThan(0);
    });
  });
});
