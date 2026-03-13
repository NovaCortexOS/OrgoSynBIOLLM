/**
 * KURAMOTO DYNAMICS — Phase Evolution
 * Spec Reference: §8
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * P1-D: With NaN/∞ guards
 */

import type { EnsembleState } from '../../../shared/ensemble-types';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';
import { guardFinite, guardFiniteArray } from './numeric-guards';

const { couplingStrength, kuramotoTimestep, kuramotoStepsPerEvent } = ENSEMBLE_CONSTITUTION;

function seededRandom(seed: number | string): () => number {
  let state = typeof seed === 'string' ? hashString(seed) : seed;
  return function() {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * §8.1 — Phase Evolution Equation
 * dθ_j/dt = ω_j + (κ/N) Σ_{k=1}^{N} sin(θ_k - θ_j)
 * P1-D: With NaN/∞ guards
 */
export function evolvePhases(state: EnsembleState): number[] {
  const N = state.cardinality;
  const κ = couplingStrength;
  const dt = kuramotoTimestep;
  const steps = kuramotoStepsPerEvent;
  
  let phases = [...state.phases];
  const frequencies = state.units.map(u => u.naturalFrequency);
  
  guardFiniteArray(phases, 'initial_phases');
  guardFiniteArray(frequencies, 'natural_frequencies');
  
  for (let step = 0; step < steps; step++) {
    const newPhases = phases.map((θ_j, j) => {
      let coupling = 0;
      for (let k = 0; k < N; k++) {
        const sinTerm = Math.sin(phases[k] - θ_j);
        
        if (!Number.isFinite(sinTerm)) {
          throw new Error(`NON_FINITE: sin(θ[${k}] - θ[${j}]) with phases [${phases[k]}, ${θ_j}]`);
        }
        
        coupling += sinTerm;
      }
      coupling *= (κ / N);
      
      const dθ = frequencies[j] + coupling;
      
      guardFinite(dθ, `dθ[${j}]/dt`);
      
      let newPhase = θ_j + dθ * dt;
      
      while (newPhase < 0) newPhase += 2 * Math.PI;
      while (newPhase >= 2 * Math.PI) newPhase -= 2 * Math.PI;
      
      return newPhase;
    });
    
    phases = newPhases;
  }
  
  guardFiniteArray(phases, 'evolved_phases');
  
  return phases;
}

/**
 * §8.4 — Natural Frequency Assignment
 * ω_j = 0.9 + 0.2*j/(N-1)
 * 
 * Note: Natural frequency represents the intrinsic "cognitive rhythm" of each unit.
 * Units with higher indices have slightly faster natural frequencies, creating
 * controlled heterogeneity that enables diversity while allowing synchronization.
 */
export function assignNaturalFrequencies(N: number): number[] {
  const frequencies: number[] = [];
  for (let j = 0; j < N; j++) {
    const ω = N > 1 ? 0.9 + (0.2 * j) / (N - 1) : 1.0;
    frequencies.push(ω);
  }
  return frequencies;
}

/**
 * §7.2 — Phase Initialization
 * θ_i = 2πi/N + ε_i where ε_i ~ Uniform(-0.01, +0.01)
 */
export function initializePhases(N: number, seed: number | string): number[] {
  const phases: number[] = [];
  const rng = seededRandom(seed);
  
  for (let i = 0; i < N; i++) {
    const base = (2 * Math.PI * i) / N;
    const perturbation = (rng() - 0.5) * 0.02;
    let phase = base + perturbation;
    
    while (phase < 0) phase += 2 * Math.PI;
    while (phase >= 2 * Math.PI) phase -= 2 * Math.PI;
    
    phases.push(phase);
  }
  
  return phases;
}

/**
 * §8.3 — Barrier Synchronization
 * ALL_UNITS_COMPLETE barrier before phase update
 */
export interface PhaseUpdateResult {
  phases: number[];
  barrierSatisfied: boolean;
  unitsComplete: number;
  totalUnits: number;
}

export function evolveWithBarrier(
  state: EnsembleState,
  unitsComplete: boolean[]
): PhaseUpdateResult {
  const allComplete = unitsComplete.every(complete => complete);
  
  if (!allComplete) {
    return {
      phases: state.phases,
      barrierSatisfied: false,
      unitsComplete: unitsComplete.filter(c => c).length,
      totalUnits: state.cardinality
    };
  }
  
  const newPhases = evolvePhases(state);
  
  return {
    phases: newPhases,
    barrierSatisfied: true,
    unitsComplete: state.cardinality,
    totalUnits: state.cardinality
  };
}
