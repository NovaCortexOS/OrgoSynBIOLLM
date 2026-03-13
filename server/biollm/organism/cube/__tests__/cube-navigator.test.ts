import { describe, it, expect } from 'vitest';
import { createSolvedState } from '../cube-state';
import { applyMoveSequence, MoveName } from '../cube-moves';
import { CubeNavigator, CubeNavigatorConfig } from '../cube-navigator';
import type { LorenzState } from '../../temporal/tick-clock';

describe('CubeNavigator', () => {
  const defaultConfig: CubeNavigatorConfig = {
    maxDepth: 8,
    maxBranches: 18,
    atpBudget: 500,
    horizonRadius: 50000
  };

  describe('solve', () => {
    it('solves already-solved cube', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const solved = createSolvedState();
      const result = navigator.solve(solved);

      expect(result.success).toBe(true);
      expect(result.solution).toEqual([]);
      expect(result.terminationReason).toBe('SOLVED');
    });

    it('solves 1-move scramble', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U']);
      const result = navigator.solve(scrambled);

      expect(result.success).toBe(true);
      expect(result.solution).toHaveLength(1);
      expect(result.terminationReason).toBe('SOLVED');
    });

    it('solves 2-move scramble', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R']);
      const result = navigator.solve(scrambled);

      expect(result.success).toBe(true);
      expect(result.solution!.length).toBeLessThanOrEqual(4);
      expect(result.terminationReason).toBe('SOLVED');
    });

    it('solves inverse scramble (undoes moves in order)', () => {
      const navigator = new CubeNavigator({ ...defaultConfig, maxDepth: 10, atpBudget: 5000, horizonRadius: 200000 });
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R', 'U']);
      const result = navigator.solve(scrambled);

      expect(result.success).toBe(true);
      expect(result.terminationReason).toBe('SOLVED');
    });

    it('rejects impossible state', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const impossible = createSolvedState();
      impossible.corners[0].orientation = 1;

      const result = navigator.solve(impossible);

      expect(result.success).toBe(false);
      expect(result.terminationReason).toBe('INVARIANT_VIOLATION');
      expect(result.violations.length).toBeGreaterThan(0);
    });
  });

  describe('ATP enforcement', () => {
    it('exhausts ATP on expensive search', () => {
      const lowATPConfig: CubeNavigatorConfig = {
        ...defaultConfig,
        atpBudget: 5,
        maxDepth: 10
      };
      const navigator = new CubeNavigator(lowATPConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R', 'F', 'B']);

      const result = navigator.solve(scrambled);

      expect(result.terminationReason).toBe('ATP_EXHAUSTED');
      expect(result.atpUsed).toBeLessThanOrEqual(5);
    });

    it('tracks ATP usage correctly', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U']);
      const result = navigator.solve(scrambled);

      expect(result.atpUsed).toBeGreaterThan(0);
    });
  });

  describe('depth enforcement', () => {
    it('respects max depth', () => {
      const shallowConfig: CubeNavigatorConfig = {
        ...defaultConfig,
        maxDepth: 2
      };
      const navigator = new CubeNavigator(shallowConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R', 'F', 'B']);

      const result = navigator.solve(scrambled);

      expect(result.depthReached).toBeLessThanOrEqual(2);
    });
  });

  describe('horizon enforcement', () => {
    it('stops at horizon limit', () => {
      const smallHorizonConfig: CubeNavigatorConfig = {
        ...defaultConfig,
        horizonRadius: 50
      };
      const navigator = new CubeNavigator(smallHorizonConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R', 'F', 'B']);

      const result = navigator.solve(scrambled);

      expect(result.statesExplored).toBeLessThanOrEqual(50);
      if (!result.success) {
        expect(result.terminationReason).toBe('HORIZON_EXCEEDED');
      }
    });
  });

  describe('Lorenz-derived chaos (Contract 4)', () => {
    const lorenzState: LorenzState = { x: 10, y: 15, z: 25, t: 100 as any, alpha: 0.5 };

    it('still finds solutions with chaos enabled', () => {
      const chaosConfig: CubeNavigatorConfig = {
        ...defaultConfig,
        lorenzState,
        maxDepth: 10,
        atpBudget: 2000,
        horizonRadius: 100000
      };
      const navigator = new CubeNavigator(chaosConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U']);

      const result = navigator.solve(scrambled);

      expect(result.success).toBe(true);
    });

    it('same Lorenz state produces same solution path (deterministic)', () => {
      const config1: CubeNavigatorConfig = { ...defaultConfig, lorenzState };
      const config2: CubeNavigatorConfig = { ...defaultConfig, lorenzState };
      
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R']);
      
      const navigator1 = new CubeNavigator(config1);
      const navigator2 = new CubeNavigator(config2);
      
      const result1 = navigator1.solve(scrambled);
      const result2 = navigator2.solve(scrambled);
      
      expect(result1.statesExplored).toBe(result2.statesExplored);
      expect(result1.solution).toEqual(result2.solution);
    });

    it('different Lorenz states may produce different exploration orders', () => {
      const state1: LorenzState = { x: 5, y: 10, z: 20, t: 50 as any, alpha: 0.5 };
      const state2: LorenzState = { x: -15, y: -20, z: 40, t: 200 as any, alpha: 0.5 };
      
      const config1: CubeNavigatorConfig = { ...defaultConfig, lorenzState: state1 };
      const config2: CubeNavigatorConfig = { ...defaultConfig, lorenzState: state2 };
      
      const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R']);
      
      const navigator1 = new CubeNavigator(config1);
      const navigator2 = new CubeNavigator(config2);
      
      const result1 = navigator1.solve(scrambled);
      const result2 = navigator2.solve(scrambled);
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
    });

    it('Lorenz chaos still preserves invariants', () => {
      const config: CubeNavigatorConfig = {
        ...defaultConfig,
        lorenzState,
        maxDepth: 6
      };
      
      for (let i = 0; i < 10; i++) {
        const navigator = new CubeNavigator(config);
        const scrambled = applyMoveSequence(createSolvedState(), ['U', 'R']);
        const result = navigator.solve(scrambled);
        
        expect(result.terminationReason).not.toBe('INVARIANT_VIOLATION');
      }
    });
  });

  describe('getStats', () => {
    it('returns current statistics', () => {
      const navigator = new CubeNavigator(defaultConfig);
      const scrambled = applyMoveSequence(createSolvedState(), ['U']);
      navigator.solve(scrambled);

      const stats = navigator.getStats();

      expect(stats.statesExplored).toBeGreaterThan(0);
      expect(stats.atpUsed).toBeGreaterThan(0);
      expect(stats.visitedCount).toBeGreaterThan(0);
    });
  });
});
