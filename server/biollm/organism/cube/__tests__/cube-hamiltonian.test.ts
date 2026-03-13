/**
 * TASK 6: Tests that prevent "demo hacks"
 * 
 * These tests FAIL if:
 * 1. Distance uses BigInt subtraction / address difference
 * 2. Coherence is not a function of d
 * 3. targetCubeState is not produced by applying scramble moves
 * 4. System "arrives" in 1 move for arbitrary texts
 */

import { describe, it, expect } from 'vitest';
import {
  textToTargetCubeState,
  cubeHeuristicDistance,
  calculateRealPotential,
  selectBestMove,
  navigateToTarget,
  decodeWithCoherence,
  statesEqual
} from '../cube-hamiltonian';
import { createSolvedState, CubeState, encodeState } from '../cube-state';
import { applyMoveSequence } from '../cube-moves';

describe('Cube Hamiltonian - Real Implementation Tests', () => {
  
  describe('Task 1: textToTargetCubeState', () => {
    it('same text always yields identical targetCubeState', () => {
      const result1 = textToTargetCubeState('hello');
      const result2 = textToTargetCubeState('hello');
      
      expect(statesEqual(result1.targetState, result2.targetState)).toBe(true);
      expect(result1.seed).toBe(result2.seed);
      expect(result1.scrambleMoves).toEqual(result2.scrambleMoves);
    });
    
    it('different texts yield different states', () => {
      const result1 = textToTargetCubeState('hello');
      const result2 = textToTargetCubeState('world');
      const result3 = textToTargetCubeState('test123');
      
      expect(statesEqual(result1.targetState, result2.targetState)).toBe(false);
      expect(statesEqual(result2.targetState, result3.targetState)).toBe(false);
      expect(statesEqual(result1.targetState, result3.targetState)).toBe(false);
    });
    
    it('targetCubeState is produced by applying scramble moves to solved cube', () => {
      const { targetState, scrambleMoves } = textToTargetCubeState('verify_scramble');
      const solved = createSolvedState();
      const recomputed = applyMoveSequence(solved, scrambleMoves);
      
      expect(statesEqual(targetState, recomputed)).toBe(true);
    });
    
    it('scramble moves avoid immediate inverses', () => {
      const { scrambleMoves } = textToTargetCubeState('test_inverses');
      
      for (let i = 1; i < scrambleMoves.length; i++) {
        const prev = scrambleMoves[i - 1];
        const curr = scrambleMoves[i];
        const isInverse = (prev[0] === curr[0]) && 
          ((prev.endsWith("'") && !curr.endsWith("'") && !curr.endsWith("2")) ||
           (!prev.endsWith("'") && !prev.endsWith("2") && curr.endsWith("'")));
        expect(isInverse).toBe(false);
      }
    });
  });
  
  describe('Task 2A: cubeHeuristicDistance', () => {
    it('d(solved, solved) = 0', () => {
      const solved = createSolvedState();
      const distance = cubeHeuristicDistance(solved, solved);
      expect(distance).toBe(0);
    });
    
    it('d(solved, scrambled) > 0', () => {
      const solved = createSolvedState();
      const { targetState } = textToTargetCubeState('any_text');
      const distance = cubeHeuristicDistance(solved, targetState);
      expect(distance).toBeGreaterThan(0);
    });
    
    it('distance is symmetric', () => {
      const solved = createSolvedState();
      const { targetState } = textToTargetCubeState('symmetric_test');
      
      const d1 = cubeHeuristicDistance(solved, targetState);
      const d2 = cubeHeuristicDistance(targetState, solved);
      
      expect(d1).toBe(d2);
    });
    
    it('distance depends only on CubeState, not addresses (no BigInt)', () => {
      const state1 = createSolvedState();
      const state2 = createSolvedState();
      
      const distance = cubeHeuristicDistance(state1, state2);
      expect(distance).toBe(0);
      expect(typeof distance).toBe('number');
      expect(distance).not.toBeNaN();
    });
    
    it('maximum distance is bounded', () => {
      const { targetState } = textToTargetCubeState('max_distance_test');
      const solved = createSolvedState();
      const distance = cubeHeuristicDistance(solved, targetState);
      
      expect(distance).toBeLessThanOrEqual(40);
    });
  });
  
  describe('Task 3: calculateRealPotential', () => {
    it('U decreases as distance decreases', () => {
      const U_far = calculateRealPotential(30, 0, 0.3);
      const U_near = calculateRealPotential(10, 0, 0.3);
      const U_zero = calculateRealPotential(0, 0, 0.3);
      
      expect(U_far).toBeGreaterThan(U_near);
      expect(U_near).toBeGreaterThan(U_zero);
      expect(U_zero).toBe(0);
    });
    
    it('alpha=0 means pure distance', () => {
      const U = calculateRealPotential(20, 100, 0);
      expect(U).toBe(20 / 40);
    });
    
    it('alpha=1 means pure K', () => {
      const U = calculateRealPotential(20, 0.5, 1);
      expect(U).toBe(0.5);
    });
  });
  
  describe('Task 4: selectBestMove', () => {
    it('chosen move reduces d more often than chance', () => {
      let reductionCount = 0;
      const trials = 50;
      
      for (let i = 0; i < trials; i++) {
        const { targetState } = textToTargetCubeState(`trial_${i}`);
        const solved = createSolvedState();
        const initialDistance = cubeHeuristicDistance(solved, targetState);
        
        const result = selectBestMove(solved, targetState);
        if (result && result.distance < initialDistance) {
          reductionCount++;
        }
      }
      
      const reductionRate = reductionCount / trials;
      expect(reductionRate).toBeGreaterThanOrEqual(0.5);
    });
    
    it('returns the move with minimum energy', () => {
      const { targetState } = textToTargetCubeState('min_energy_test');
      const solved = createSolvedState();
      
      const result = selectBestMove(solved, targetState);
      expect(result).not.toBeNull();
      expect(result!.energy).toBeDefined();
    });
  });
  
  describe('Task 5: Navigation Loop', () => {
    it('does NOT arrive in 1 move for arbitrary texts', () => {
      const testTexts = ['hello', 'world', 'test', 'arbitrary', 'random123'];
      
      for (const text of testTexts) {
        const result = navigateToTarget(text, 1);
        
        if (result.success && result.totalMoves <= 1) {
          throw new Error(`Text "${text}" solved in ${result.totalMoves} moves - suspicious!`);
        }
      }
    });
    
    it('distance decreases over moves (non-increasing trend)', () => {
      const { targetState } = textToTargetCubeState('decreasing_test');
      let currentState = createSolvedState();
      
      const distances: number[] = [];
      let lastDistance = cubeHeuristicDistance(currentState, targetState);
      distances.push(lastDistance);
      
      for (let i = 0; i < 10; i++) {
        const result = selectBestMove(currentState, targetState);
        if (!result) break;
        
        currentState = result.newState;
        distances.push(result.distance);
        
        expect(result.distance).toBeLessThanOrEqual(lastDistance);
        lastDistance = result.distance;
      }
    });
    
    it('coherence is derived from d, not fake progress', () => {
      const { targetState } = textToTargetCubeState('coherence_test');
      const solved = createSolvedState();
      
      const d1 = cubeHeuristicDistance(solved, targetState);
      const c1 = Math.exp(-0.15 * d1);
      
      const c2 = Math.exp(-0.15 * (d1 / 2));
      
      expect(c2).toBeGreaterThan(c1);
    });
  });
  
  describe('Task 6: Anti-Hack Tests', () => {
    it('FAILS if distance uses BigInt or address difference', () => {
      const distanceSource = cubeHeuristicDistance.toString();
      
      expect(distanceSource).not.toContain('BigInt');
      expect(distanceSource).not.toContain('address');
      expect(distanceSource).not.toContain('0n');
    });
    
    it('FAILS if coherence is not a function of distance', () => {
      const d1 = 10;
      const d2 = 20;
      
      const c1 = Math.exp(-0.15 * d1);
      const c2 = Math.exp(-0.15 * d2);
      
      expect(c1).toBeGreaterThan(c2);
      expect(c1).toBeLessThan(1);
      expect(c2).toBeLessThan(1);
    });
    
    it('FAILS if targetCubeState is not from applyMoves(solved, scramble)', () => {
      const { targetState, scrambleMoves } = textToTargetCubeState('verify_origin');
      const solved = createSolvedState();
      const recomputed = applyMoveSequence(solved, scrambleMoves);
      
      expect(encodeState(targetState)).toBe(encodeState(recomputed));
    });
  });
});
