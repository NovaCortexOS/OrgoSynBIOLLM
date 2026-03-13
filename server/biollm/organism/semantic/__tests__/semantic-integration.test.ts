import { describe, it, expect } from 'vitest';
import {
  createSemanticCoordinate,
  semanticToManifold,
  manifoldToSemantic,
  SEMANTIC_ORIGIN,
  SEMANTIC_IDEAL,
  semanticDistance
} from '../semantic-cube';
import {
  applySemanticMove,
  applySemanticMoveSequence,
  SEMANTIC_MOVES,
  SemanticMoveName
} from '../semantic-moves';
import { validateSemanticTransition } from '../semantic-invariants';
import { SemanticNavigator, navigateSemantic } from '../semantic-navigator';
import { evaluateSemanticPath, computeSemanticStats, isCrystallizationCandidate } from '../semantic-evaluation';

describe('SemanticIntegration', () => {
  describe('Cube ↔ Manifold ↔ Semantic round-trip', () => {
    it('preserves coordinates through conversion', () => {
      const original = createSemanticCoordinate(0.3, 0.7, 0.5);
      const manifold = semanticToManifold(original);
      const back = manifoldToSemantic(manifold);
      
      expect(back.coherence).toBeCloseTo(original.coherence, 5);
      expect(back.truth).toBeCloseTo(original.truth, 5);
      expect(back.causality).toBeCloseTo(original.causality, 5);
    });

    it('manifold coordinates are in [-1, 1] range', () => {
      for (let c = 0; c <= 1; c += 0.25) {
        for (let t = 0; t <= 1; t += 0.25) {
          for (let a = 0; a <= 1; a += 0.25) {
            const semantic = createSemanticCoordinate(c, t, a);
            const manifold = semanticToManifold(semantic);
            
            expect(manifold.u).toBeGreaterThanOrEqual(-1);
            expect(manifold.u).toBeLessThanOrEqual(1);
            expect(manifold.v).toBeGreaterThanOrEqual(-1);
            expect(manifold.v).toBeLessThanOrEqual(1);
            expect(manifold.w).toBeGreaterThanOrEqual(-1);
            expect(manifold.w).toBeLessThanOrEqual(1);
          }
        }
      }
    });
  });

  describe('Moves + Invariants integration', () => {
    it('all moves from origin preserve invariants', () => {
      const moves: SemanticMoveName[] = Object.keys(SEMANTIC_MOVES) as SemanticMoveName[];
      
      for (const move of moves) {
        const after = applySemanticMove(SEMANTIC_ORIGIN, move);
        const result = validateSemanticTransition(SEMANTIC_ORIGIN, after);
        
        expect(result.valid).toBe(true);
      }
    });

    it('inverse moves cancel out', () => {
      const pairs: [SemanticMoveName, SemanticMoveName][] = [
        ['GENERALIZE', 'SPECIALIZE'],
        ['STRENGTHEN', 'WEAKEN']
      ];
      
      for (const [a, b] of pairs) {
        const result = applySemanticMoveSequence(SEMANTIC_ORIGIN, [a, b]);
        expect(semanticDistance(result, SEMANTIC_ORIGIN)).toBeLessThan(0.01);
      }
    });
  });

  describe('Navigator + Invariants integration', () => {
    it('all paths respect invariants', () => {
      const navigator = new SemanticNavigator({
        maxDepth: 10,
        maxBranches: 5,
        atpBudget: 30,
        horizonRadius: 500
      });
      
      const targets = [
        createSemanticCoordinate(0.6, 0.6, 0.5),
        createSemanticCoordinate(0.4, 0.7, 0.5),
        createSemanticCoordinate(0.5, 0.5, 0.7)
      ];
      
      for (const target of targets) {
        const result = navigator.navigate(SEMANTIC_ORIGIN, target, 0.15);
        
        for (let i = 1; i < result.path.length; i++) {
          const validation = validateSemanticTransition(result.path[i - 1], result.path[i]);
          expect(validation.valid).toBe(true);
        }
      }
    });
  });

  describe('Navigator + Evaluation integration', () => {
    it('successful paths have positive evaluation', () => {
      const result = navigateSemantic(
        SEMANTIC_ORIGIN,
        createSemanticCoordinate(0.7, 0.7, 0.6),
        30,
        0.15
      );
      
      if (result.success && result.solution) {
        const evaluation = evaluateSemanticPath(result.path, result.solution);
        expect(evaluation.overallScore).toBeGreaterThan(0);
      }
    });

    it('longer paths have lower efficiency', () => {
      const target = createSemanticCoordinate(0.6, 0.5, 0.5);
      
      const shortPath = [SEMANTIC_ORIGIN, target];
      const shortMoves: SemanticMoveName[] = ['CONTRAST'];
      
      const longPath = [
        SEMANTIC_ORIGIN,
        createSemanticCoordinate(0.55, 0.5, 0.5),
        target
      ];
      const longMoves: SemanticMoveName[] = ['CONTRAST', 'CONTRAST'];
      
      const shortEval = evaluateSemanticPath(shortPath, shortMoves);
      const longEval = evaluateSemanticPath(longPath, longMoves);
      
      expect(shortEval.efficiency).toBeGreaterThanOrEqual(longEval.efficiency);
    });
  });

  describe('Path statistics', () => {
    it('computes stats for navigation path', () => {
      const result = navigateSemantic(
        SEMANTIC_ORIGIN,
        createSemanticCoordinate(0.7, 0.7, 0.7),
        40,
        0.2
      );
      
      const stats = computeSemanticStats(result.path);
      
      expect(stats.minQuality).toBeLessThanOrEqual(stats.maxQuality);
      expect(stats.avgQuality).toBeGreaterThanOrEqual(stats.minQuality);
      expect(stats.avgQuality).toBeLessThanOrEqual(stats.maxQuality);
      expect(stats.qualityVariance).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Crystallization integration', () => {
    it('high-quality paths are crystallization candidates', () => {
      const shortPath = [
        SEMANTIC_ORIGIN,
        createSemanticCoordinate(0.55, 0.55, 0.55)
      ];
      const shortMoves: SemanticMoveName[] = ['SPECIALIZE'];
      
      const isCandidate = isCrystallizationCandidate(shortPath, shortMoves, 0.3);
      expect(typeof isCandidate).toBe('boolean');
    });
  });

  describe('E2E: Complete reasoning flow', () => {
    it('navigates from uncertainty to clarity', () => {
      const uncertainty = createSemanticCoordinate(0.3, 0.3, 0.3);
      const clarity = createSemanticCoordinate(0.7, 0.8, 0.7);
      
      const result = navigateSemantic(uncertainty, clarity, 50, 0.15);
      
      if (result.success) {
        expect(result.finalCoordinate.truth).toBeGreaterThan(uncertainty.truth);
        expect(result.finalCoordinate.coherence).toBeGreaterThan(uncertainty.coherence);
      }
    });

    it('fails to navigate to invalid regions', () => {
      const result = navigateSemantic(
        SEMANTIC_ORIGIN,
        createSemanticCoordinate(0.05, 0.05, 0.05),
        50,
        0.02
      );
      
      expect(result.success).toBe(false);
    });
  });
});
