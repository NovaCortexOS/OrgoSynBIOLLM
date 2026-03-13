/**
 * NSG CONFIGURATION - Phase 8 Natural Selection Gate
 * 
 * Mirrors NICS C.4 patterns:
 * - MutS: NSG metrics monitor
 * - MutL: NSG pruning & transitions
 * 
 * Parameters locked per GPT-5 recommendation:
 * - Sweep every 100 cycles (deterministic, scales with usage)
 * - Exponential decay: M_new = M_old × e^(-λΔt)
 * - Prune threshold: 0.05 mass
 */

export const NSG_CONFIG = {
  sweepsEveryNCycles: 100,
  minIntervalMs: 60_000,
  
  maxProteinsPerDomain: 500,
  
  defaultDecayRate: 0.01,
  agingEpochMs: 3600_000,
  
  defaultPruneThreshold: 0.05,
  quarantineFailureThreshold: 3,
  
  frozenProteinsImmune: true
};

export interface CognitionEngineState {
  cycleCount: number;
  lastSweepTime: number;
}

export function createEngineState(): CognitionEngineState {
  return {
    cycleCount: 0,
    lastSweepTime: Date.now()
  };
}

export function shouldRunSweep(state: CognitionEngineState): boolean {
  const cycleTrigger = state.cycleCount % NSG_CONFIG.sweepsEveryNCycles === 0;
  const timeTrigger = Date.now() - state.lastSweepTime >= NSG_CONFIG.minIntervalMs;
  return cycleTrigger && timeTrigger;
}
