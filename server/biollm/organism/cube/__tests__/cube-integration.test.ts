import { describe, it, expect } from 'vitest';
import { createSolvedState, isSolved } from '../cube-state';
import { applyMoveSequence, ALL_MOVES, MoveName } from '../cube-moves';
import { validateInvariants, isReachable } from '../cube-invariants';
import { CubeNavigator, CubeNavigatorConfig } from '../cube-navigator';

describe('Cube Integration Tests', () => {
  describe('Invariant preservation under all moves', () => {
    it('50 random scrambles all preserve invariants', () => {
      for (let trial = 0; trial < 50; trial++) {
        const solved = createSolvedState();
        const scrambleLength = Math.floor(Math.random() * 20) + 5;
        const scramble: MoveName[] = [];
        
        for (let i = 0; i < scrambleLength; i++) {
          scramble.push(ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]);
        }
        
        const scrambled = applyMoveSequence(solved, scramble);
        const validation = validateInvariants(scrambled);
        
        expect(validation.valid).toBe(true);
        expect(isReachable(scrambled)).toBe(true);
      }
    });
  });

  describe('Navigator stress test', () => {
    it('solves 20 random 2-move scrambles', () => {
      const config: CubeNavigatorConfig = {
        maxDepth: 8,
        maxBranches: 18,
        atpBudget: 500,
        horizonRadius: 50000,
        lorenzBias: 0
      };

      let solved = 0;
      for (let i = 0; i < 20; i++) {
        const navigator = new CubeNavigator(config);
        const scramble: MoveName[] = [
          ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)],
          ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]
        ];
        const scrambled = applyMoveSequence(createSolvedState(), scramble);
        const result = navigator.solve(scrambled);
        
        if (result.success) {
          solved++;
          const finalState = applyMoveSequence(scrambled, result.solution!);
          expect(isSolved(finalState)).toBe(true);
        }
      }
      
      expect(solved).toBeGreaterThanOrEqual(10);
    });

    it('all terminations are valid', () => {
      const config: CubeNavigatorConfig = {
        maxDepth: 4,
        maxBranches: 10,
        atpBudget: 50,
        horizonRadius: 500,
        lorenzBias: 0.2
      };

      const validReasons = ['SOLVED', 'ATP_EXHAUSTED', 'HORIZON_EXCEEDED', 'DEPTH_EXCEEDED', 'NO_SOLUTION_FOUND'];

      for (let i = 0; i < 30; i++) {
        const navigator = new CubeNavigator(config);
        const scrambleLength = Math.floor(Math.random() * 6) + 1;
        const scramble: MoveName[] = [];
        
        for (let j = 0; j < scrambleLength; j++) {
          scramble.push(ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]);
        }
        
        const scrambled = applyMoveSequence(createSolvedState(), scramble);
        const result = navigator.solve(scrambled);
        
        expect(validReasons).toContain(result.terminationReason);
        
        expect(result.terminationReason).not.toBe('INVARIANT_VIOLATION');
      }
    });
  });

  describe('Chaos stability', () => {
    it('high Lorenz bias still preserves invariants', () => {
      const config: CubeNavigatorConfig = {
        maxDepth: 5,
        maxBranches: 18,
        atpBudget: 100,
        horizonRadius: 5000,
        lorenzBias: 0.8
      };

      for (let i = 0; i < 20; i++) {
        const navigator = new CubeNavigator(config);
        const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R']);
        const result = navigator.solve(scrambled);
        
        expect(result.terminationReason).not.toBe('INVARIANT_VIOLATION');
      }
    });
  });

  describe('Energy-limited solving', () => {
    it('harder scrambles exhaust more ATP', () => {
      const config: CubeNavigatorConfig = {
        maxDepth: 8,
        maxBranches: 18,
        atpBudget: 1000,
        horizonRadius: 50000,
        lorenzBias: 0
      };

      const navigator1 = new CubeNavigator(config);
      const easy = applyMoveSequence(createSolvedState(), ['U']);
      const result1 = navigator1.solve(easy);

      const navigator2 = new CubeNavigator(config);
      const harder = applyMoveSequence(createSolvedState(), ['U', 'R', 'F']);
      const result2 = navigator2.solve(harder);

      if (result1.success && result2.success) {
        expect(result2.statesExplored).toBeGreaterThanOrEqual(result1.statesExplored);
      }
    });
  });
});
