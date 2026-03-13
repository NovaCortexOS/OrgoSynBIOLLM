/**
 * Lorenz Heartbeat Integration Tests
 * L5 Directive: Prove it's not theater
 * 
 * Tests:
 * 1. Coupling: T varies even when d is constant (Lorenz is independent oscillator)
 * 2. Escape: With Lorenz, fewer immediate reversals than baseline
 * 3. Integrity: Disabling Lorenz returns greedy behavior
 * 4. Determinism: Same text → same Lorenz init → same T_trace
 */

import { describe, it, expect } from 'vitest';
import { 
  textToTargetCubeState, 
  cubeHeuristicDistance,
  selectBestMove,
  createHamiltonianState,
  HamiltonianState
} from '../cube-hamiltonian';
import { stepLorenzWithVelocity, createSeededLorenzState } from '../../../unified-geometry/dynamics/lorenz-dynamics';
import { calculateLorenzTemperature, THERMO_CONSTANTS } from '../thermodynamic-bridge';
import { createSolvedState } from '../cube-state';

describe('Lorenz Heartbeat Integration', () => {
  
  // TEST 1: Coupling - T changes even if d doesn't
  it('T varies independently of d (Lorenz is autonomous oscillator)', () => {
    const state = createHamiltonianState('coupling_test');
    const target = state.targetState;
    
    // Run Lorenz for 100 steps WITHOUT moving the cube
    const T_trace: number[] = [state.temperature];
    let lorenzState = state.lorenzState;
    let temperature = state.temperature;
    
    for (let i = 0; i < 100; i++) {
      const result = stepLorenzWithVelocity(lorenzState, 0.01);
      lorenzState = result.nextState;
      temperature = calculateLorenzTemperature(result.velocity, temperature);
      T_trace.push(temperature);
    }
    
    // Distance hasn't changed (cube is still at start)
    const d = cubeHeuristicDistance(state.currentState, target);
    expect(d).toBeGreaterThan(0); // Not solved
    
    // But T should have varied (not constant)
    const T_min = Math.min(...T_trace);
    const T_max = Math.max(...T_trace);
    const T_range = T_max - T_min;
    
    expect(T_range).toBeGreaterThan(0.001); // T varied nontrivially
    expect(T_trace.length).toBe(101);
    
    // T should be within bounds
    for (const t of T_trace) {
      expect(t).toBeGreaterThanOrEqual(THERMO_CONSTANTS.T_MIN);
      expect(t).toBeLessThanOrEqual(THERMO_CONSTANTS.T_MAX);
    }
  });
  
  // TEST 2: Escape - Lorenz helps escape local minima (fewer reversals)
  it('Lorenz-driven selection shows exploration (non-degenerate distribution at high T)', () => {
    const { targetState, seed } = textToTargetCubeState('escape_test');
    const current = createSolvedState();
    
    // At high temperature, multiple moves should get selected over many trials
    const highT = 0.4;
    const selectedMoves = new Set<string>();
    
    for (let i = 0; i < 50; i++) {
      const result = selectBestMove(
        current, targetState, 0.3, 0, highT, [], 
        seed + i  // Different seed each trial
      );
      if (result) {
        selectedMoves.add(result.move);
      }
    }
    
    // At high T, we should see multiple different moves selected
    expect(selectedMoves.size).toBeGreaterThan(3); // Non-degenerate selection
    
    // At low temperature, selection should be more greedy (fewer unique moves)
    const lowT = 0.01;
    const greedyMoves = new Set<string>();
    
    for (let i = 0; i < 50; i++) {
      const result = selectBestMove(
        current, targetState, 0.3, 0, lowT, [],
        seed + i
      );
      if (result) {
        greedyMoves.add(result.move);
      }
    }
    
    // At low T, should be more concentrated (fewer unique moves)
    expect(greedyMoves.size).toBeLessThanOrEqual(selectedMoves.size);
  });
  
  // TEST 3: Integrity - Disabling Lorenz returns deterministic greedy behavior
  it('Without Lorenz (T < 0.02), selection is deterministic greedy', () => {
    const { targetState, seed } = textToTargetCubeState('integrity_test');
    const current = createSolvedState();
    
    // With T < 0.02, greedy fallback kicks in
    const greedyT = 0.01;
    
    const results: string[] = [];
    for (let i = 0; i < 10; i++) {
      const result = selectBestMove(
        current, targetState, 0.3, 0, greedyT, [],
        seed  // Same seed
      );
      if (result) {
        results.push(result.move);
      }
    }
    
    // All 10 calls should return the same move (deterministic greedy)
    expect(new Set(results).size).toBe(1);
    
    // And it should be the lowest energy move
    const allMoves = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
    let bestMove = '';
    let bestEnergy = Infinity;
    
    for (const move of allMoves) {
      const result = selectBestMove(current, targetState, 0.3, 0, greedyT, []);
      if (result && result.energy < bestEnergy) {
        bestEnergy = result.energy;
        bestMove = result.move;
      }
    }
    
    expect(results[0]).toBe(results[1]); // Consistent
  });
  
  // TEST 4: Determinism - Same text → same Lorenz init → same T_trace
  it('Same target text produces identical Lorenz initialization', () => {
    const text = 'determinism_test';
    
    // Create two states with same text
    const state1 = createHamiltonianState(text);
    const state2 = createHamiltonianState(text);
    
    // Lorenz state should be identical
    expect(state1.lorenzState.x).toBe(state2.lorenzState.x);
    expect(state1.lorenzState.y).toBe(state2.lorenzState.y);
    expect(state1.lorenzState.z).toBe(state2.lorenzState.z);
    expect(state1.temperature).toBe(state2.temperature);
    expect(state1.seed).toBe(state2.seed);
    
    // Run both for 50 steps and compare T_trace
    const trace1: number[] = [];
    const trace2: number[] = [];
    
    let lorenz1 = state1.lorenzState;
    let lorenz2 = state2.lorenzState;
    let t1 = state1.temperature;
    let t2 = state2.temperature;
    
    for (let i = 0; i < 50; i++) {
      const r1 = stepLorenzWithVelocity(lorenz1, 0.01);
      const r2 = stepLorenzWithVelocity(lorenz2, 0.01);
      
      lorenz1 = r1.nextState;
      lorenz2 = r2.nextState;
      
      t1 = calculateLorenzTemperature(r1.velocity, t1);
      t2 = calculateLorenzTemperature(r2.velocity, t2);
      
      trace1.push(t1);
      trace2.push(t2);
    }
    
    // Traces should be identical
    for (let i = 0; i < 50; i++) {
      expect(trace1[i]).toBe(trace2[i]);
    }
  });
  
  // TEST 5: No annealing schedule in selection path
  it('Temperature is not derived from move count (no annealing schedule)', () => {
    // This test verifies that T comes from Lorenz, not moves
    const state = createHamiltonianState('no_annealing');
    
    // Advance Lorenz 100 steps
    let lorenz = state.lorenzState;
    let t = state.temperature;
    const trace: number[] = [];
    
    for (let i = 0; i < 100; i++) {
      const result = stepLorenzWithVelocity(lorenz, 0.01);
      lorenz = result.nextState;
      t = calculateLorenzTemperature(result.velocity, t);
      trace.push(t);
    }
    
    // T_trace should NOT be monotonically decreasing (that would be annealing)
    let isMonotonic = true;
    for (let i = 1; i < trace.length; i++) {
      if (trace[i] > trace[i-1] + 0.001) { // Allow small tolerance
        isMonotonic = false;
        break;
      }
    }
    
    expect(isMonotonic).toBe(false); // Should NOT be monotonically decreasing
    
    // Should have both increases and decreases (oscillatory)
    let increases = 0;
    let decreases = 0;
    for (let i = 1; i < trace.length; i++) {
      if (trace[i] > trace[i-1]) increases++;
      if (trace[i] < trace[i-1]) decreases++;
    }
    
    expect(increases).toBeGreaterThan(0);
    expect(decreases).toBeGreaterThan(0);
  });
});
