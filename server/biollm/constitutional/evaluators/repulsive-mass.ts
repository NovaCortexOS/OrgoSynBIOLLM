import { PHASE_12_CONSTANTS } from '../constants';

export interface RepulsiveMass {
  coordinates: number[];
  magnitude: number;
  remainingSteps: number;
  createdAtStep: number;
  invariantViolated?: string;
}

export interface RepulsiveMassStore {
  sessionId: string;
  masses: RepulsiveMass[];
  currentStep: number;
}

const sessionStores = new Map<string, RepulsiveMassStore>();

export function getOrCreateStore(sessionId: string): RepulsiveMassStore {
  let store = sessionStores.get(sessionId);
  if (!store) {
    store = {
      sessionId,
      masses: [],
      currentStep: 0,
    };
    sessionStores.set(sessionId, store);
  }
  return store;
}

export function addRepulsiveMass(
  sessionId: string,
  coordinates: number[],
  magnitude: number,
  lifetimeSteps: number = PHASE_12_CONSTANTS.repulsiveLifetimeSteps,
  invariantViolated?: string
): void {
  const store = getOrCreateStore(sessionId);
  
  const mass: RepulsiveMass = {
    coordinates,
    magnitude,
    remainingSteps: lifetimeSteps,
    createdAtStep: store.currentStep,
    invariantViolated,
  };
  
  store.masses.push(mass);
  console.log(`[REPULSIVE_MASS] Added mass: magnitude=${magnitude}, lifetime=${lifetimeSteps}, invariant=${invariantViolated || 'none'}`);
}

export function addInfiniteRepulsiveMass(
  sessionId: string,
  coordinates: number[],
  reason: string
): void {
  addRepulsiveMass(
    sessionId,
    coordinates,
    PHASE_12_CONSTANTS.INFINITE_REPULSIVE_MASS,
    PHASE_12_CONSTANTS.INFINITE_DECAY_STEPS,
    reason
  );
  console.log(`[REPULSIVE_MASS] APEX OVERRIDE: Infinite mass added at coordinates`);
}

export function decayMasses(sessionId: string): void {
  const store = getOrCreateStore(sessionId);
  store.currentStep++;
  
  const decayRate = PHASE_12_CONSTANTS.repulsiveDecayPerStep;
  
  store.masses = store.masses.filter(mass => {
    if (mass.remainingSteps === PHASE_12_CONSTANTS.INFINITE_DECAY_STEPS) {
      return true;
    }
    
    mass.remainingSteps--;
    mass.magnitude *= (1 - decayRate);
    
    return mass.remainingSteps > 0 && mass.magnitude > 0.01;
  });
}

export function computeRepulsivePenalty(
  sessionId: string,
  currentCoordinates: number[]
): number {
  const store = getOrCreateStore(sessionId);
  
  let totalPenalty = 0;
  
  for (const mass of store.masses) {
    const distance = euclideanDistance(currentCoordinates, mass.coordinates);
    const proximity = 1 / (1 + distance);
    totalPenalty += mass.magnitude * proximity;
  }
  
  return totalPenalty * PHASE_12_CONSTANTS.gamma_repulsiveCoupling;
}

function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    const minLen = Math.min(a.length, b.length);
    a = a.slice(0, minLen);
    b = b.slice(0, minLen);
  }
  
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function getActiveMasses(sessionId: string): RepulsiveMass[] {
  const store = sessionStores.get(sessionId);
  return store ? [...store.masses] : [];
}

export function getCurrentStep(sessionId: string): number {
  const store = sessionStores.get(sessionId);
  return store ? store.currentStep : 0;
}

export function clearSession(sessionId: string): void {
  sessionStores.delete(sessionId);
}

export function clearAllSessions(): void {
  sessionStores.clear();
}
