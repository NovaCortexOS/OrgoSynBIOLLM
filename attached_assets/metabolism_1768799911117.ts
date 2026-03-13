/**
 * BioLLM — Metabolic System
 * ATP (energy), Sleep/Wake cycles, and homeostatic regulation
 */

import { MetabolicState, MetabolicPhase, ManifoldCoordinate, TangentVector } from '../types';
import { magnitude } from '../manifold/vector-math';

// Constants
const ATP_MAX = 100;
const MOVEMENT_COST = 0.1;      // Energy per unit movement
const COGNITIVE_COST = 0.05;    // Energy per processing unit
const FEEDING_RATE = 0.2;       // Nutritive intake rate
const SLEEP_THRESHOLD = 0.8;    // Circadian trigger
const ATP_THRESHOLD = 20;       // Metabolic trigger
const CIRCADIAN_PERIOD = 24 * 60 * 60 * 1000; // 24 hours in ms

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
  // Sinusoidal pressure, peaks at 16 hours awake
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
  
  consumeMovement(velocity: TangentVector): void;
  consumeCognitive(load: number): void;
  feed(nutrition: number): void;
  tick(dt: number): void;
  
  getEffectiveSigma(): number;  // For Lorenz coupling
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
    
    consumeMovement(velocity: TangentVector) {
      if (!state.isAwake) return;
      const cost = MOVEMENT_COST * magnitude(velocity) * magnitude(velocity);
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
      // Update sleep pressure
      const sleepPressure = computeCircadianPressure(state);
      state = { ...state, sleepPressure };
      
      // Sleep recovery
      if (phase === 'SLEEPING') {
        const recovery = dt * 0.5; // Recover ATP during sleep
        state = { ...state, atp: Math.min(state.atpMax, state.atp + recovery) };
      }
      
      // Passive drain
      if (state.isAwake) {
        state = { ...state, atp: Math.max(0, state.atp - dt * 0.01) };
      }
      
      updatePhase();
    },
    
    getEffectiveSigma(): number {
      // Lorenz sigma scales with ATP
      return (state.atp / state.atpMax);
    },
    
    getEffectiveRho(): number {
      // Lorenz rho scales with sqrt(ATP)
      return Math.sqrt(state.atp / state.atpMax);
    },
    
    canNavigate(): boolean {
      return state.isAwake && state.atp > ATP_THRESHOLD * 0.3;
    },
  };
}

// Coupling to Lorenz parameters
export function coupledLorenzParams(metabolic: MetabolicSystem, baseSigma: number, baseRho: number, baseBeta: number) {
  return {
    sigma: baseSigma * metabolic.getEffectiveSigma(),
    rho: baseRho * metabolic.getEffectiveRho(),
    beta: baseBeta * (1 + metabolic.state.sleepPressure),
  };
}
