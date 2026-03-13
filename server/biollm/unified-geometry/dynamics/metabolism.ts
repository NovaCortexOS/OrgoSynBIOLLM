/**
 * BioLLM — Metabolic System
 * ATP (energy), Sleep/Wake cycles, and homeostatic regulation
 */

import { MetabolicState, MetabolicPhase, TangentVector } from '../types';
import { magnitude } from '../manifold/vector-math';

const ATP_MAX = 100;
const ATP_INITIAL = 100;
const MOVEMENT_COST = 0.01; // v1.1: linear cost, 10x more efficient
const COGNITIVE_COST = 0.005; // v1.1: 10x more efficient
const FEEDING_RATE = 0.5; // v1.1: increased recovery
const SLEEP_THRESHOLD = 0.8;
const ATP_THRESHOLD = 10; // v1.1: lowered to allow more operation
const CIRCADIAN_PERIOD = 24 * 60 * 60 * 1000;
const CONSTITUTIONAL_EFFICIENCY_BONUS = 0.5; // 50% reduced cost when aligned

export function createMetabolicState(): MetabolicState {
  return {
    atp: ATP_MAX,
    atpMax: ATP_MAX,
    sleepPressure: 0,
    isAwake: true,
    lastSleepTime: Date.now(),
    lastFeedTime: Date.now(),
  };
}

export function computeCircadianPressure(state: MetabolicState): number {
  const elapsed = Date.now() - state.lastSleepTime;
  const phase = (elapsed % CIRCADIAN_PERIOD) / CIRCADIAN_PERIOD;
  return Math.sin(phase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
}

export function computeAtpDebt(state: MetabolicState): number {
  return state.atpMax - state.atp;
}

export function shouldSleep(state: MetabolicState): boolean {
  const circadian = computeCircadianPressure(state);
  const atpDebt = computeAtpDebt(state);
  return circadian > SLEEP_THRESHOLD || atpDebt > (ATP_MAX - ATP_THRESHOLD);
}

export function shouldWake(state: MetabolicState): boolean {
  const circadian = computeCircadianPressure(state);
  return state.atp > ATP_MAX * 0.8 && circadian < 0.3;
}

export interface MetabolicSystem {
  state: MetabolicState;
  phase: MetabolicPhase;
  consumeMovement(velocity: TangentVector, constitutionalAlignment?: number): void;
  consumeCognitive(load: number): void;
  feed(nutrition: number): void;
  tick(dt: number): void;
  getEffectiveSigma(): number;
  getEffectiveRho(): number;
  canNavigate(): boolean;
}

export function createMetabolicSystem(): MetabolicSystem {
  let state = createMetabolicState();
  let phase: MetabolicPhase = 'AWAKE';
  
  function updatePhase() {
    switch (phase) {
      case 'AWAKE':
        if (shouldSleep(state)) phase = 'DROWSY';
        break;
      case 'DROWSY':
        if (state.atp < ATP_THRESHOLD * 0.5 || computeCircadianPressure(state) > 0.9) {
          phase = 'SLEEPING';
          state = { ...state, isAwake: false };
        } else if (state.atp > ATP_MAX * 0.6) {
          phase = 'AWAKE';
        }
        break;
      case 'SLEEPING':
        if (shouldWake(state)) phase = 'WAKING';
        break;
      case 'WAKING':
        state = { ...state, isAwake: true, lastSleepTime: Date.now() };
        phase = 'AWAKE';
        break;
    }
  }
  
  return {
    get state() { return state; },
    get phase() { return phase; },
    
    consumeMovement(velocity: TangentVector, constitutionalAlignment: number = 0) {
      if (!state.isAwake) return;
      const speed = magnitude(velocity);
      const baseCost = MOVEMENT_COST * speed; // v1.1: linear, not quadratic
      const efficiencyMultiplier = 1 - (constitutionalAlignment * CONSTITUTIONAL_EFFICIENCY_BONUS);
      const cost = baseCost * efficiencyMultiplier;
      state = { ...state, atp: Math.max(0, state.atp - cost) };
    },
    
    consumeCognitive(load: number) {
      if (!state.isAwake) return;
      const cost = COGNITIVE_COST * load;
      state = { ...state, atp: Math.max(0, state.atp - cost) };
    },
    
    feed(nutrition: number) {
      const gain = FEEDING_RATE * nutrition;
      state = { 
        ...state, 
        atp: Math.min(state.atpMax, state.atp + gain),
        lastFeedTime: Date.now(),
      };
    },
    
    tick(dt: number) {
      const sleepPressure = computeCircadianPressure(state);
      state = { ...state, sleepPressure };
      
      if (phase === 'SLEEPING') {
        const recovery = dt * 0.5;
        state = { ...state, atp: Math.min(state.atpMax, state.atp + recovery) };
      }
      
      if (state.isAwake) {
        state = { ...state, atp: Math.max(0, state.atp - dt * 0.01) };
      }
      
      updatePhase();
    },
    
    getEffectiveSigma(): number {
      return (state.atp / state.atpMax);
    },
    
    getEffectiveRho(): number {
      return Math.sqrt(state.atp / state.atpMax);
    },
    
    canNavigate(): boolean {
      return state.isAwake && state.atp > ATP_THRESHOLD * 0.3;
    },
  };
}

export function coupledLorenzParams(metabolic: MetabolicSystem, baseSigma: number, baseRho: number, baseBeta: number) {
  return {
    sigma: baseSigma * metabolic.getEffectiveSigma(),
    rho: baseRho * metabolic.getEffectiveRho(),
    beta: baseBeta * (1 + metabolic.state.sleepPressure),
  };
}

/**
 * Compute movement cost with constitutional alignment efficiency bonus.
 * v1.1: Linear scaling (not quadratic) for sustainable training.
 */
export function computeMovementCost(
  speed: number,
  constitutionalAlignment: number = 0
): number {
  const baseCost = MOVEMENT_COST * speed;
  // Clamp alignment to [0, 1] to prevent negative costs
  const clampedAlignment = Math.max(0, Math.min(1, constitutionalAlignment));
  const efficiencyMultiplier = 1 - (clampedAlignment * CONSTITUTIONAL_EFFICIENCY_BONUS);
  return baseCost * efficiencyMultiplier;
}

/**
 * Compute cognitive cost for processing load.
 */
export function computeCognitiveCost(load: number): number {
  return COGNITIVE_COST * load;
}

/**
 * Get metabolic constants for external reference.
 */
export const METABOLIC_CONSTANTS = {
  ATP_MAX,
  ATP_INITIAL,
  MOVEMENT_COST,
  COGNITIVE_COST,
  FEEDING_RATE,
  ATP_THRESHOLD,
  CONSTITUTIONAL_EFFICIENCY_BONUS,
} as const;
