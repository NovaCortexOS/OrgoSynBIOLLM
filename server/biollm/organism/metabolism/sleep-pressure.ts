// ═══════════════════════════════════════════════════════════════
// SLEEP PRESSURE CALCULATION (Hybrid Model)
// "Adam will not sleep because we tell him to — he will sleep 
// because the geometry makes wakefulness impossible."
// ═══════════════════════════════════════════════════════════════

import { 
  MetabolicState, 
  AdamState,
  METABOLIC_CONSTANTS as MC 
} from './metabolic-state';

// ═══════════════════════════════════════════════════════════════
// SLEEP PRESSURE RESULT
// ═══════════════════════════════════════════════════════════════

export interface SleepPressureResult {
  total: number;              // 0-1, combined pressure
  circadian: number;          // 0-1, time-based component
  metabolic: number;          // 0-1, energy-based component
  critic: number;             // 0-1, fatigue-based component
  dominant: 'CIRCADIAN' | 'METABOLIC' | 'CRITIC' | 'BALANCED';
}

// ═══════════════════════════════════════════════════════════════
// HYBRID PRESSURE CALCULATION
// ═══════════════════════════════════════════════════════════════

export function calculateSleepPressure(state: MetabolicState): SleepPressureResult {
  // CIRCADIAN PRESSURE (time-based, inevitable)
  // Time advances → sleep pressure accumulates
  // Even with perfect ATP, prolonged wake = instability
  const circadianProgress = state.ticksSinceWake / state.circadianPeriod;
  const circadian = Math.min(1, circadianProgress);
  
  // METABOLIC PRESSURE (energy-based, situational)
  // ATP debt can force sleep early
  // Sustained activity without consolidation → impossible
  const atpDeficit = 1 - (state.atp / state.maxAtp);
  const debtPressure = state.atpDebt / state.maxAtp;
  const metabolic = Math.min(1, (atpDeficit + debtPressure) / 2);
  
  // CRITIC FATIGUE (intensity-based)
  // High CRITIC density accelerates fatigue
  const critic = Math.min(1, state.criticDensity / MC.CRITIC_FATIGUE_THRESHOLD);
  
  // HYBRID COMBINATION
  // Base pressure is the MAX of either drive
  const basePressure = Math.max(circadian, metabolic);
  
  // Synergy bonus when BOTH are high (compounds fatigue)
  const synergy = circadian * metabolic * 0.3;
  
  // Critic adds on top
  const criticBonus = critic * 0.2;
  
  const total = Math.min(1, basePressure + synergy + criticBonus);
  
  // Determine dominant factor
  let dominant: SleepPressureResult['dominant'] = 'BALANCED';
  if (circadian > metabolic + 0.2 && circadian > critic + 0.2) {
    dominant = 'CIRCADIAN';
  } else if (metabolic > circadian + 0.2 && metabolic > critic + 0.2) {
    dominant = 'METABOLIC';
  } else if (critic > circadian + 0.2 && critic > metabolic + 0.2) {
    dominant = 'CRITIC';
  }
  
  return { total, circadian, metabolic, critic, dominant };
}

// ═══════════════════════════════════════════════════════════════
// STATE DETERMINATION
// ═══════════════════════════════════════════════════════════════

export function determineState(pressure: SleepPressureResult): AdamState {
  if (pressure.total >= MC.DEEP_SLEEP_THRESHOLD) {
    return 'DEEP_SLEEP';
  } else if (pressure.total >= MC.SLEEP_THRESHOLD) {
    return 'SLEEPING';
  } else if (pressure.total >= MC.DROWSY_THRESHOLD) {
    return 'DROWSY';
  } else {
    return 'AWAKE';
  }
}

export function shouldTransitionToSleep(state: MetabolicState): boolean {
  const pressure = calculateSleepPressure(state);
  return pressure.total >= MC.SLEEP_THRESHOLD;
}

export function getSleepDepth(state: MetabolicState): 'LIGHT' | 'DEEP' {
  const pressure = calculateSleepPressure(state);
  const bothHigh = pressure.circadian > 0.7 && pressure.metabolic > 0.5;
  
  return (pressure.total >= MC.DEEP_SLEEP_THRESHOLD || bothHigh) ? 'DEEP' : 'LIGHT';
}

// ═══════════════════════════════════════════════════════════════
// PRESSURE VISUALIZATION HELPERS
// ═══════════════════════════════════════════════════════════════

export function getPressureDescription(pressure: SleepPressureResult): string {
  if (pressure.total < 0.3) {
    return 'Alert and energized';
  } else if (pressure.total < 0.5) {
    return 'Functioning normally';
  } else if (pressure.total < 0.75) {
    return 'Becoming fatigued';
  } else if (pressure.total < 0.9) {
    return 'Sleep imminent';
  } else {
    return 'Cannot maintain wakefulness';
  }
}

export function getDominantPressureIcon(dominant: SleepPressureResult['dominant']): string {
  switch (dominant) {
    case 'CIRCADIAN': return 'clock';
    case 'METABOLIC': return 'battery-low';
    case 'CRITIC': return 'brain';
    case 'BALANCED': return 'scale';
  }
}
