import { describe, it, expect } from 'vitest';
import {
  SEMANTIC_MOVES,
  applySemanticMove,
  applySemanticMoveSequence,
  moveSequenceCost,
  inverseSemanticMove,
  ALL_SEMANTIC_MOVES,
  getInvariantPreservingMoves,
  getBestMoveToward,
  SemanticMoveName
} from '../semantic-moves';
import { createSemanticCoordinate, semanticDistance, SEMANTIC_ORIGIN } from '../semantic-cube';

describe('SemanticMoves', () => {
  describe('SEMANTIC_MOVES', () => {
    it('contains all 10 move types', () => {
      expect(Object.keys(SEMANTIC_MOVES)).toHaveLength(10);
    });

    it('each move has required properties', () => {
      for (const move of ALL_SEMANTIC_MOVES) {
        const spec = SEMANTIC_MOVES[move];
        expect(spec.name).toBe(move);
        expect(spec.delta).toBeDefined();
        expect(typeof spec.cost).toBe('number');
        expect(typeof spec.preservesCoherence).toBe('boolean');
        expect(typeof spec.preservesTruth).toBe('boolean');
        expect(typeof spec.preservesCausality).toBe('boolean');
      }
    });

    it('CONTRAST only modifies coherence', () => {
      const move = SEMANTIC_MOVES.CONTRAST;
      expect(move.delta.coherence).toBeGreaterThan(0);
      expect(move.delta.truth).toBe(0);
      expect(move.delta.causality).toBe(0);
    });

    it('CLARIFY only modifies truth', () => {
      const move = SEMANTIC_MOVES.CLARIFY;
      expect(move.delta.coherence).toBe(0);
      expect(move.delta.truth).toBeGreaterThan(0);
      expect(move.delta.causality).toBe(0);
    });

    it('EXPLAIN only modifies causality', () => {
      const move = SEMANTIC_MOVES.EXPLAIN;
      expect(move.delta.coherence).toBe(0);
      expect(move.delta.truth).toBe(0);
      expect(move.delta.causality).toBeGreaterThan(0);
    });
  });

  describe('applySemanticMove', () => {
    it('applies CONTRAST move forward', () => {
      const result = applySemanticMove(SEMANTIC_ORIGIN, 'CONTRAST');
      expect(result.coherence).toBeGreaterThan(SEMANTIC_ORIGIN.coherence);
      expect(result.truth).toBe(SEMANTIC_ORIGIN.truth);
      expect(result.causality).toBe(SEMANTIC_ORIGIN.causality);
    });

    it('applies move in reverse with direction=-1', () => {
      const forward = applySemanticMove(SEMANTIC_ORIGIN, 'CONTRAST', 1);
      const reverse = applySemanticMove(SEMANTIC_ORIGIN, 'CONTRAST', -1);
      
      expect(forward.coherence).toBeGreaterThan(SEMANTIC_ORIGIN.coherence);
      expect(reverse.coherence).toBeLessThan(SEMANTIC_ORIGIN.coherence);
    });

    it('clamps result to [0, 1] range', () => {
      const lowCoord = createSemanticCoordinate(0.02, 0.5, 0.5);
      const result = applySemanticMove(lowCoord, 'WEAKEN');
      expect(result.coherence).toBeGreaterThanOrEqual(0);
    });
  });

  describe('applySemanticMoveSequence', () => {
    it('applies empty sequence returns original', () => {
      const result = applySemanticMoveSequence(SEMANTIC_ORIGIN, []);
      expect(result).toEqual(SEMANTIC_ORIGIN);
    });

    it('applies sequence in order', () => {
      const moves: SemanticMoveName[] = ['CONTRAST', 'CLARIFY', 'EXPLAIN'];
      const result = applySemanticMoveSequence(SEMANTIC_ORIGIN, moves);
      
      expect(result.coherence).toBeGreaterThan(SEMANTIC_ORIGIN.coherence);
      expect(result.truth).toBeGreaterThan(SEMANTIC_ORIGIN.truth);
      expect(result.causality).toBeGreaterThan(SEMANTIC_ORIGIN.causality);
    });

    it('GENERALIZE + SPECIALIZE approximately cancels out', () => {
      const result = applySemanticMoveSequence(SEMANTIC_ORIGIN, ['GENERALIZE', 'SPECIALIZE']);
      expect(semanticDistance(result, SEMANTIC_ORIGIN)).toBeLessThan(0.01);
    });
  });

  describe('moveSequenceCost', () => {
    it('returns 0 for empty sequence', () => {
      expect(moveSequenceCost([])).toBe(0);
    });

    it('sums costs correctly', () => {
      const moves: SemanticMoveName[] = ['CONTRAST', 'CLARIFY'];
      const expectedCost = SEMANTIC_MOVES.CONTRAST.cost + SEMANTIC_MOVES.CLARIFY.cost;
      expect(moveSequenceCost(moves)).toBe(expectedCost);
    });
  });

  describe('inverseSemanticMove', () => {
    it('GENERALIZE inverse is SPECIALIZE', () => {
      expect(inverseSemanticMove('GENERALIZE')).toBe('SPECIALIZE');
    });

    it('SPECIALIZE inverse is GENERALIZE', () => {
      expect(inverseSemanticMove('SPECIALIZE')).toBe('GENERALIZE');
    });

    it('STRENGTHEN inverse is WEAKEN', () => {
      expect(inverseSemanticMove('STRENGTHEN')).toBe('WEAKEN');
    });

    it('self-inverse moves return themselves', () => {
      expect(inverseSemanticMove('CONTRAST')).toBe('CONTRAST');
      expect(inverseSemanticMove('CLARIFY')).toBe('CLARIFY');
    });
  });

  describe('getInvariantPreservingMoves', () => {
    it('returns moves that preserve coherence', () => {
      const moves = getInvariantPreservingMoves(true, false, false);
      for (const move of moves) {
        expect(SEMANTIC_MOVES[move].preservesCoherence).toBe(true);
      }
    });

    it('returns moves that preserve truth', () => {
      const moves = getInvariantPreservingMoves(false, true, false);
      for (const move of moves) {
        expect(SEMANTIC_MOVES[move].preservesTruth).toBe(true);
      }
    });

    it('returns moves that preserve causality', () => {
      const moves = getInvariantPreservingMoves(false, false, true);
      for (const move of moves) {
        expect(SEMANTIC_MOVES[move].preservesCausality).toBe(true);
      }
    });

    it('preserving all three is most restrictive', () => {
      const all = getInvariantPreservingMoves(true, true, true);
      const none = getInvariantPreservingMoves(false, false, false);
      expect(all.length).toBeLessThanOrEqual(none.length);
    });
  });

  describe('getBestMoveToward', () => {
    it('returns CONTRAST when coherence gap is largest', () => {
      const current = createSemanticCoordinate(0.2, 0.5, 0.5);
      const target = createSemanticCoordinate(0.8, 0.5, 0.5);
      expect(getBestMoveToward(current, target)).toBe('CONTRAST');
    });

    it('returns CLARIFY when truth gap is largest', () => {
      const current = createSemanticCoordinate(0.5, 0.2, 0.5);
      const target = createSemanticCoordinate(0.5, 0.8, 0.5);
      expect(getBestMoveToward(current, target)).toBe('CLARIFY');
    });

    it('returns EXPLAIN when causality gap is largest', () => {
      const current = createSemanticCoordinate(0.5, 0.5, 0.2);
      const target = createSemanticCoordinate(0.5, 0.5, 0.8);
      expect(getBestMoveToward(current, target)).toBe('EXPLAIN');
    });
  });
});
