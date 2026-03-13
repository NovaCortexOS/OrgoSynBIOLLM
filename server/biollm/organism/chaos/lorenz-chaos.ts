/**
 * Lorenz-Derived Deterministic Chaos
 * Converts Lorenz attractor state to reproducible pseudo-random values
 * 
 * CONTRACT 4: Same Lorenz state MUST produce same output.
 * This replaces Math.random() with deterministic chaos.
 */

import type { LorenzState } from '../temporal/tick-clock';

/**
 * Normalize Lorenz state components to [0, 1] range
 * Lorenz typical bounds: x ∈ [-20, 20], y ∈ [-30, 30], z ∈ [0, 50]
 */
export function normalizeLorenz(state: LorenzState): { nx: number; ny: number; nz: number } {
  return {
    nx: Math.max(0, Math.min(1, (state.x + 20) / 40)),
    ny: Math.max(0, Math.min(1, (state.y + 30) / 60)),
    nz: Math.max(0, Math.min(1, state.z / 50))
  };
}

/**
 * Generate a deterministic chaos value from Lorenz state
 * Uses fractional part of combined normalized components
 */
export function chaosValue(state: LorenzState): number {
  const { nx, ny, nz } = normalizeLorenz(state);
  const combined = (nx * 7919 + ny * 7927 + nz * 7933) % 1;
  return Math.abs(combined);
}

/**
 * Generate N deterministic chaos values from Lorenz state
 * Each value is derived by evolving the combination
 */
export function chaosSequence(state: LorenzState, n: number): number[] {
  const { nx, ny, nz } = normalizeLorenz(state);
  const sequence: number[] = [];
  
  let seed = nx * 7919 + ny * 7927 + nz * 7933;
  
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) % (1 << 31);
    sequence.push((seed >>> 16) / 32768);
  }
  
  return sequence;
}

/**
 * Deterministic shuffle using Lorenz-derived chaos
 * Fisher-Yates shuffle with Lorenz-seeded random
 * 
 * INVARIANT: Same Lorenz state → Same shuffle result
 */
export function chaosShuffle<T>(array: T[], state: LorenzState): T[] {
  const result = [...array];
  const randoms = chaosSequence(state, array.length);
  
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(randoms[i] * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  
  return result;
}

/**
 * Deterministic chaos bias for navigation
 * Returns a value that can be used to perturb direction
 */
export function chaosBias(state: LorenzState): { u: number; v: number; w: number } {
  const { nx, ny, nz } = normalizeLorenz(state);
  return {
    u: (nx - 0.5) * 2,
    v: (ny - 0.5) * 2,
    w: (nz - 0.5) * 2
  };
}

export type { LorenzState };
