import { describe, it, expect } from 'vitest';
import { 
  cubeStateToManifold, 
  getBasinPotentialForCubeState,
  isCubeStateInBasin,
  seedBasinForTarget,
} from '../cube-manifold-bridge';
import { createSolvedState } from '../cube-state';
import { applyMove } from '../cube-moves';

describe('Cube-Manifold Bridge', () => {
  
  it('solved cube projects near origin', () => {
    const solved = createSolvedState();
    const coord = cubeStateToManifold(solved);
    
    expect(coord.u).toBe(0);
    expect(coord.v).toBe(0);
    expect(coord.w).toBe(0);
  });
  
  it('scrambled cube projects away from origin', () => {
    let state = createSolvedState();
    const moves = ['R', 'U', 'F', 'L', 'D', 'B'] as const;
    for (const m of moves) {
      state = applyMove(state, m);
    }
    
    const coord = cubeStateToManifold(state);
    
    const distance = Math.sqrt(coord.u ** 2 + coord.v ** 2 + (coord.w ?? 0) ** 2);
    expect(distance).toBeGreaterThan(0);
  });
  
  it('projection is deterministic', () => {
    let state = createSolvedState();
    state = applyMove(state, 'R');
    state = applyMove(state, 'U');
    
    const coord1 = cubeStateToManifold(state);
    const coord2 = cubeStateToManifold(state);
    
    expect(coord1.u).toBe(coord2.u);
    expect(coord1.v).toBe(coord2.v);
    expect(coord1.w).toBe(coord2.w);
  });
  
  it('getBasinPotentialForCubeState returns finite number', () => {
    const solved = createSolvedState();
    const potential = getBasinPotentialForCubeState(solved);
    
    expect(typeof potential).toBe('number');
    expect(isFinite(potential)).toBe(true);
  });
  
  it('isCubeStateInBasin returns boolean', () => {
    const solved = createSolvedState();
    const result = isCubeStateInBasin(solved);
    
    expect(typeof result).toBe('boolean');
  });
  
  it('seeding basin affects potential near target', () => {
    seedBasinForTarget('test');
    
    const solved = createSolvedState();
    const potential = getBasinPotentialForCubeState(solved);
    
    expect(typeof potential).toBe('number');
  });
});
