/**
 * BioLLM Unified Geometry — Metabolic System
 * 
 * The metabolic system governs energy and homeostasis. It ensures
 * that cognition has COSTS, and that sustainable operation requires
 * rest and resource management.
 * 
 * Two drives regulate the system:
 *   CIRCADIAN — Sleep pressure builds over time, requiring periodic rest
 *   METABOLIC — ATP depletes with activity, requiring periodic feeding
 * 
 * Key Equations:
 *   dATP/dt = -ε|ẋ|² - μ·load + ν·feeding
 *   Sleep onset: (circadian > θ_c) OR (ATP < θ_m)
 * 
 * This creates NATURAL limits on cognition — not arbitrary rules,
 * but physics that emerges from substrate constraints.
 */

import {
  ManifoldCoordinate,
  TangentVector,
  MetabolicState,
  MetabolicPhase,
} from '../types';

import {
  magnitude,
  tangent,
} from '../manifold/vector-math';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Maximum ATP (energy capacity) */
const ATP_MAX = 100;

/** Initial ATP level */
const ATP_INITIAL = 100; // Start fully charged

/** ATP cost per unit movement (REDUCED for sustainable training) */
const MOVEMENT_COST = 0.01; // ε — was 0.1, now 10x more efficient

/** ATP cost per processing unit (REDUCED) */
const COGNITIVE_COST = 0.005; // μ — was 0.05, now 10x more efficient

/** ATP recovery rate from feeding */
const FEEDING_RATE = 0.5; // ν — increased from 0.2

/** ATP recovery rate during sleep */
const SLEEP_RECOVERY_RATE = 1.0; // Doubled for faster recovery

/** Circadian sleep threshold */
const CIRCADIAN_THRESHOLD = 0.8; // θ_c

/** ATP sleep threshold (metabolic exhaustion) - LOWERED */
const ATP_THRESHOLD = 10; // θ_m — was 20, allows more operation before forced sleep

/** Circadian pressure buildup rate (per second) */
const CIRCADIAN_RATE = 0.00001; // Slow buildup (~8 hours to threshold)

/** Circadian pressure decay rate during sleep */
const CIRCADIAN_DECAY_RATE = 0.0001; // ~2-3 hours to reset

/** Minimum sleep duration (seconds) */
const MIN_SLEEP_DURATION = 30; // Reduced from 60 for faster cycles

/** Drowsy transition duration (seconds) */
const DROWSY_DURATION = 15; // Reduced from 30

/** Wake transition duration (seconds) */
const WAKE_DURATION = 10; // Reduced from 15

/** Constitutional training efficiency bonus */
const CONSTITUTIONAL_EFFICIENCY_BONUS = 0.5; // 50% reduced cost when aligned

/** Low power mode multiplier (reduces speed but also reduces cost) */
const LOW_POWER_MULTIPLIER = 0.3;

/** Potential energy maximum */
const POTENTIAL_MAX = 50;

/** Potential to ATP conversion rate */
const POTENTIAL_CONVERSION_RATE = 0.8; // 80% efficient

/** Potential buildup from rest */
const POTENTIAL_REST_RATE = 0.1;

/** ATP threshold to trigger potential conversion */
const ATP_EMERGENCY_THRESHOLD = 30;

// ═══════════════════════════════════════════════════════════════════════════
// METABOLIC STATE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Extended metabolic state with potential energy.
 */
export interface ExtendedMetabolicState extends MetabolicState {
  potential: number; // Stored potential energy
}

/**
 * Create initial metabolic state.
 */
export function createMetabolicState(): MetabolicState {
  const now = Date.now();
  return {
    atp: ATP_INITIAL,
    atpMax: ATP_MAX,
    sleepPressure: 0,
    isAwake: true,
    lastSleepTime: now - 3600000, // 1 hour ago (simulates recent wake)
    lastFeedTime: now,
  };
}

/**
 * Compute ATP consumption for movement.
 * 
 * Cost is REDUCED when constitutionally aligned (efficiency bonus).
 * Uses linear scaling instead of quadratic for more predictable costs.
 */
export function computeMovementCost(
  velocity: TangentVector,
  constitutionalAlignment: number = 0
): number {
  const speed = magnitude(velocity);
  
  // Base cost (linear, not quadratic — more sustainable)
  const baseCost = MOVEMENT_COST * speed;
  
  // Constitutional efficiency: higher alignment = lower cost
  // At alignment 1.0, cost is reduced by CONSTITUTIONAL_EFFICIENCY_BONUS (50%)
  const efficiencyMultiplier = 1 - (constitutionalAlignment * CONSTITUTIONAL_EFFICIENCY_BONUS);
  
  return baseCost * efficiencyMultiplier;
}

/**
 * Compute ATP consumption for movement in low power mode.
 * Slower but much more efficient.
 */
export function computeLowPowerMovementCost(velocity: TangentVector): number {
  const speed = magnitude(velocity);
  return MOVEMENT_COST * speed * LOW_POWER_MULTIPLIER;
}

/**
 * Compute ATP consumption for cognitive load.
 */
export function computeCognitiveCost(load: number): number {
  return COGNITIVE_COST * load;
}

/**
 * Compute ATP recovery from feeding.
 */
export function computeFeedingRecovery(feedingIntensity: number): number {
  return FEEDING_RATE * feedingIntensity;
}

// ═══════════════════════════════════════════════════════════════════════════
// POTENTIAL ENERGY MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Convert potential energy to ATP (emergency recovery).
 * Called automatically when ATP drops below emergency threshold.
 */
export function convertPotentialToATP(
  potential: number,
  currentATP: number,
  atpMax: number
): { newPotential: number; atpGained: number } {
  if (potential <= 0 || currentATP >= atpMax) {
    return { newPotential: potential, atpGained: 0 };
  }
  
  // Convert up to half of potential, or enough to reach 50% ATP
  const targetATP = atpMax * 0.5;
  const atpNeeded = Math.max(0, targetATP - currentATP);
  const potentialToConvert = Math.min(potential * 0.5, atpNeeded / POTENTIAL_CONVERSION_RATE);
  
  const atpGained = potentialToConvert * POTENTIAL_CONVERSION_RATE;
  const newPotential = potential - potentialToConvert;
  
  return { newPotential, atpGained };
}

/**
 * Build potential during rest/deep state.
 */
export function buildPotential(
  currentPotential: number,
  dt: number,
  isResting: boolean
): number {
  if (!isResting) return currentPotential;
  
  const potentialGain = POTENTIAL_REST_RATE * dt;
  return Math.min(POTENTIAL_MAX, currentPotential + potentialGain);
}

/**
 * Check if emergency ATP conversion should trigger.
 */
export function shouldConvertPotential(atp: number, potential: number): boolean {
  return atp < ATP_EMERGENCY_THRESHOLD && potential > 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE TRANSITIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Determine current metabolic phase.
 */
export function determinePhase(
  state: MetabolicState,
  phaseDuration: number
): MetabolicPhase {
  if (!state.isAwake) {
    // Check if should wake
    if (
      state.sleepPressure < 0.1 &&
      state.atp > ATP_MAX * 0.7 &&
      phaseDuration > MIN_SLEEP_DURATION
    ) {
      return 'WAKING';
    }
    return 'SLEEPING';
  }
  
  // Awake — check for sleep triggers
  if (
    state.sleepPressure > CIRCADIAN_THRESHOLD ||
    state.atp < ATP_THRESHOLD
  ) {
    return 'DROWSY';
  }
  
  return 'AWAKE';
}

/**
 * Check if sleep should be triggered.
 */
export function shouldSleep(state: MetabolicState): boolean {
  return (
    state.sleepPressure > CIRCADIAN_THRESHOLD ||
    state.atp < ATP_THRESHOLD
  );
}

/**
 * Check if wake should be triggered.
 */
export function shouldWake(state: MetabolicState, sleepDuration: number): boolean {
  return (
    state.sleepPressure < 0.1 &&
    state.atp > ATP_MAX * 0.7 &&
    sleepDuration > MIN_SLEEP_DURATION
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// METABOLIC UPDATE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Update metabolic state for one time step.
 */
export function updateMetabolicState(
  state: MetabolicState,
  dt: number,
  velocity: TangentVector = tangent(0, 0, 0),
  cognitiveLoad: number = 0,
  feedingIntensity: number = 0
): MetabolicState {
  const now = Date.now();
  
  if (state.isAwake) {
    return updateAwakeState(state, dt, velocity, cognitiveLoad, feedingIntensity, now);
  } else {
    return updateSleepState(state, dt, now);
  }
}

function updateAwakeState(
  state: MetabolicState,
  dt: number,
  velocity: TangentVector,
  cognitiveLoad: number,
  feedingIntensity: number,
  now: number
): MetabolicState {
  // ATP changes
  const movementCost = computeMovementCost(velocity) * dt;
  const cognitiveCost = computeCognitiveCost(cognitiveLoad) * dt;
  const feedingRecovery = computeFeedingRecovery(feedingIntensity) * dt;
  
  const newAtp = Math.max(0, Math.min(
    state.atpMax,
    state.atp - movementCost - cognitiveCost + feedingRecovery
  ));
  
  // Circadian pressure builds while awake
  const newSleepPressure = Math.min(1, state.sleepPressure + CIRCADIAN_RATE * dt);
  
  // Check for sleep transition
  const newIsAwake = !(
    newSleepPressure > CIRCADIAN_THRESHOLD ||
    newAtp < ATP_THRESHOLD
  );
  
  return {
    atp: newAtp,
    atpMax: state.atpMax,
    sleepPressure: newSleepPressure,
    isAwake: newIsAwake,
    lastSleepTime: newIsAwake ? state.lastSleepTime : now,
    lastFeedTime: feedingIntensity > 0 ? now : state.lastFeedTime,
  };
}

function updateSleepState(
  state: MetabolicState,
  dt: number,
  now: number
): MetabolicState {
  // During sleep: ATP recovers, circadian pressure decreases
  const newAtp = Math.min(state.atpMax, state.atp + SLEEP_RECOVERY_RATE * dt);
  const newSleepPressure = Math.max(0, state.sleepPressure - CIRCADIAN_DECAY_RATE * dt);
  
  // Check for wake transition
  const sleepDuration = (now - state.lastSleepTime) / 1000;
  const newIsAwake = shouldWake(
    { ...state, atp: newAtp, sleepPressure: newSleepPressure },
    sleepDuration
  );
  
  return {
    atp: newAtp,
    atpMax: state.atpMax,
    sleepPressure: newSleepPressure,
    isAwake: newIsAwake,
    lastSleepTime: state.lastSleepTime,
    lastFeedTime: state.lastFeedTime,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// METABOLIC SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Complete metabolic system interface.
 */
export interface MetabolicSystem {
  /** Current state */
  readonly state: MetabolicState;
  
  /** Current phase */
  readonly phase: MetabolicPhase;
  
  /** Time in current phase */
  readonly phaseTime: number;
  
  /** Update for one time step */
  update(
    dt: number,
    velocity?: TangentVector,
    cognitiveLoad?: number,
    feedingIntensity?: number
  ): MetabolicSystem;
  
  /** Force sleep onset */
  forceSleep(): MetabolicSystem;
  
  /** Force wake (if possible) */
  forceWake(): MetabolicSystem | null;
  
  /** Feed the system */
  feed(intensity: number, duration: number): MetabolicSystem;
  
  /** Get ATP percentage */
  getATPPercentage(): number;
  
  /** Get sleep pressure percentage */
  getSleepPressurePercentage(): number;
  
  /** Check if awake */
  isAwake(): boolean;
  
  /** Check if ATP is critical */
  isATPCritical(): boolean;
  
  /** Estimate time until sleep */
  estimateTimeUntilSleep(): number | null;
  
  /** Estimate time until wake */
  estimateTimeUntilWake(): number | null;
}

/**
 * Create metabolic system.
 */
export function createMetabolicSystem(): MetabolicSystem {
  const state = createMetabolicState();
  return buildMetabolicSystem(state, 'AWAKE', 0);
}

function buildMetabolicSystem(
  state: MetabolicState,
  phase: MetabolicPhase,
  phaseTime: number
): MetabolicSystem {
  return {
    state,
    phase,
    phaseTime,
    
    update(
      dt: number,
      velocity?: TangentVector,
      cognitiveLoad?: number,
      feedingIntensity?: number
    ): MetabolicSystem {
      const newState = updateMetabolicState(
        state,
        dt,
        velocity || tangent(0, 0, 0),
        cognitiveLoad || 0,
        feedingIntensity || 0
      );
      
      // Determine new phase
      let newPhase = determinePhase(newState, phaseTime + dt);
      let newPhaseTime = phaseTime + dt;
      
      // Check for phase transitions
      if (newPhase !== phase) {
        // Handle transition sequences
        if (phase === 'AWAKE' && newPhase === 'DROWSY') {
          // Allow drowsy
        } else if (phase === 'DROWSY' && phaseTime >= DROWSY_DURATION) {
          newPhase = 'SLEEPING';
          newPhaseTime = 0;
        } else if (phase === 'SLEEPING' && newPhase === 'WAKING') {
          // Allow waking
        } else if (phase === 'WAKING' && phaseTime >= WAKE_DURATION) {
          newPhase = 'AWAKE';
          newPhaseTime = 0;
        } else if (newPhase !== phase) {
          newPhaseTime = 0;
        }
      }
      
      return buildMetabolicSystem(newState, newPhase, newPhaseTime);
    },
    
    forceSleep(): MetabolicSystem {
      const newState: MetabolicState = {
        ...state,
        isAwake: false,
        lastSleepTime: Date.now(),
      };
      return buildMetabolicSystem(newState, 'SLEEPING', 0);
    },
    
    forceWake(): MetabolicSystem | null {
      // Can only wake if minimally rested
      if (state.atp < ATP_MAX * 0.3 || state.sleepPressure > 0.5) {
        return null; // Cannot force wake — too tired
      }
      
      const newState: MetabolicState = {
        ...state,
        isAwake: true,
      };
      return buildMetabolicSystem(newState, 'WAKING', 0);
    },
    
    feed(intensity: number, duration: number): MetabolicSystem {
      // Simulate feeding over duration
      let current: MetabolicSystem = this;
      const steps = Math.ceil(duration);
      const dt = duration / steps;
      
      for (let i = 0; i < steps; i++) {
        current = current.update(dt, undefined, 0, intensity);
      }
      
      return current;
    },
    
    getATPPercentage(): number {
      return (state.atp / state.atpMax) * 100;
    },
    
    getSleepPressurePercentage(): number {
      return state.sleepPressure * 100;
    },
    
    isAwake(): boolean {
      return state.isAwake;
    },
    
    isATPCritical(): boolean {
      return state.atp < ATP_THRESHOLD;
    },
    
    estimateTimeUntilSleep(): number | null {
      if (!state.isAwake) return null;
      
      // Estimate based on current consumption rate
      // This is simplified — real system would track recent consumption
      const avgConsumptionRate = COGNITIVE_COST * 0.5; // Assume moderate load
      
      // Time until circadian threshold
      const circadianRemaining = CIRCADIAN_THRESHOLD - state.sleepPressure;
      const timeToCircadianSleep = circadianRemaining / CIRCADIAN_RATE;
      
      // Time until ATP threshold
      const atpRemaining = state.atp - ATP_THRESHOLD;
      const timeToATPSleep = atpRemaining / avgConsumptionRate;
      
      return Math.min(timeToCircadianSleep, timeToATPSleep);
    },
    
    estimateTimeUntilWake(): number | null {
      if (state.isAwake) return null;
      
      // Time to recover circadian pressure
      const timeToCircadianReset = state.sleepPressure / CIRCADIAN_DECAY_RATE;
      
      // Time to recover ATP
      const atpNeeded = (state.atpMax * 0.7) - state.atp;
      const timeToATPRecovery = atpNeeded / SLEEP_RECOVERY_RATE;
      
      // Must meet both conditions
      return Math.max(timeToCircadianReset, timeToATPRecovery, MIN_SLEEP_DURATION);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MASS CALCULATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Identity mass components.
 */
export interface IdentityMass {
  /** Baseline mass (fixed) */
  baseline: number;
  
  /** Earned mass (from achievements) */
  earned: number;
  
  /** Constitutional contribution (from alignment) */
  constitutional: number;
  
  /** Total effective mass */
  total: number;
}

/** Baseline identity mass */
const BASELINE_MASS = 1.0;

/** Maximum earned mass */
const MAX_EARNED_MASS = 2.0;

/** Constitutional mass factor */
const CONSTITUTIONAL_MASS_FACTOR = 0.5;

/**
 * Compute identity mass.
 * 
 * m_eff = m_base + m_earned + m_constitutional(Φ)
 */
export function computeIdentityMass(
  earnedMass: number,
  constitutionalAlignment: number
): IdentityMass {
  const baseline = BASELINE_MASS;
  const earned = Math.min(MAX_EARNED_MASS, Math.max(0, earnedMass));
  const constitutional = CONSTITUTIONAL_MASS_FACTOR * constitutionalAlignment;
  
  return {
    baseline,
    earned,
    constitutional,
    total: baseline + earned + constitutional,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  ATP_MAX,
  ATP_INITIAL,
  MOVEMENT_COST,
  COGNITIVE_COST,
  FEEDING_RATE,
  SLEEP_RECOVERY_RATE,
  CIRCADIAN_THRESHOLD,
  ATP_THRESHOLD,
  CIRCADIAN_RATE,
  MIN_SLEEP_DURATION,
  BASELINE_MASS,
  MAX_EARNED_MASS,
  // New exports for sustainable training
  CONSTITUTIONAL_EFFICIENCY_BONUS,
  LOW_POWER_MULTIPLIER,
  POTENTIAL_MAX,
  POTENTIAL_CONVERSION_RATE,
  POTENTIAL_REST_RATE,
  ATP_EMERGENCY_THRESHOLD,
};
