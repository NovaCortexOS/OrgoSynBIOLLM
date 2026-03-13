// ═══════════════════════════════════════════════════════════════
// SLEEP CYCLE & DIGESTION
// "Sleep is when potential becomes ATP"
// ═══════════════════════════════════════════════════════════════

import { 
  MetabolicState, 
  IngestedMaterial, 
  CriticEpisode, 
  METABOLIC_CONSTANTS as MC 
} from './metabolic-state';
import { getSleepDepth } from './sleep-pressure';

// ═══════════════════════════════════════════════════════════════
// SLEEP PERMISSIONS (Constitutional constraints)
// ═══════════════════════════════════════════════════════════════

export const SLEEP_PERMISSIONS = {
  allowed: [
    'DIGEST_INGESTION_BUFFER',
    'CONSOLIDATE_MEMORY',
    'REPLAY_HIGH_CRITIC_EPISODES',
    'PRUNE_LOW_VALUE_PATHS',
    'REBALANCE_METABOLIC_STATE',
    'BATCH_WORM_WRITES',
  ],
  forbidden: [
    'NAVIGATE_MANIFOLD',
    'EMIT_EXTERNAL_ACTIONS',
    'MUTATE_GOVERNANCE',
    'RESPOND_TO_QUERIES',
    'ACQUIRE_NEW_INPUT',
  ]
} as const;

// ═══════════════════════════════════════════════════════════════
// DIGESTION (Converting potential to ATP)
// ═══════════════════════════════════════════════════════════════

export interface DigestionResult {
  materialsProcessed: number;
  materialsDiscarded: number;
  atpGained: number;
  memoriesCreated: number;
  logicProteinsFormed: number;
}

export function digestIngestionBuffer(state: MetabolicState): DigestionResult {
  const result: DigestionResult = {
    materialsProcessed: 0,
    materialsDiscarded: 0,
    atpGained: 0,
    memoriesCreated: 0,
    logicProteinsFormed: 0
  };
  
  for (const material of state.ingestionBuffer) {
    if (material.nutritionEstimate >= MC.NUTRITION_THRESHOLD) {
      // GOOD FOOD: Extract energy
      const atpGain = material.nutritionEstimate * 10 * MC.POTENTIAL_TO_ATP_RATIO;
      result.atpGained += atpGain;
      result.materialsProcessed++;
      
      // HIGH QUALITY: May crystallize into memory
      if (material.nutritionEstimate >= MC.ASSIMILATION_THRESHOLD) {
        // This would integrate with CHR2 memory system
        result.memoriesCreated++;
        
        // Very high quality + high critic = Logic Protein
        if (material.criticScore >= 0.8) {
          result.logicProteinsFormed++;
        }
      }
    } else {
      // BAD FOOD: Discard
      result.materialsDiscarded++;
    }
  }
  
  // Apply ATP gain (capped at max)
  state.atp = Math.min(state.maxAtp, state.atp + result.atpGained);
  
  // Reduce potential energy (it's been converted)
  state.potentialEnergy = Math.max(0, state.potentialEnergy - result.atpGained / MC.POTENTIAL_TO_ATP_RATIO);
  
  // Clear the buffer
  state.ingestionBuffer = [];
  
  return result;
}

// ═══════════════════════════════════════════════════════════════
// DREAM REPLAY (Processing high-CRITIC episodes)
// ═══════════════════════════════════════════════════════════════

export interface DreamResult {
  episodesReplayed: number;
  pathsOptimized: number;
  criticReduction: number;
}

export function replayHighCriticEpisodes(state: MetabolicState): DreamResult {
  const result: DreamResult = {
    episodesReplayed: 0,
    pathsOptimized: 0,
    criticReduction: 0
  };
  
  // Only replay during deep sleep
  if (state.state !== 'DEEP_SLEEP') {
    return result;
  }
  
  // Process dream queue
  for (const episode of state.dreamReplayQueue) {
    // Replay reduces future cost of this path
    episode.replayCount++;
    result.episodesReplayed++;
    
    // Each replay reduces the critic score slightly
    episode.criticScore *= 0.9;
    
    if (episode.replayCount >= 3) {
      // After enough replays, path is optimized
      result.pathsOptimized++;
    }
  }
  
  // Remove fully processed episodes
  state.dreamReplayQueue = state.dreamReplayQueue.filter(
    ep => ep.replayCount < 5 && ep.criticScore > 0.3
  );
  
  // Reduce critic density (fatigue recovery)
  result.criticReduction = state.criticDensity * 0.5;
  state.criticDensity -= result.criticReduction;
  
  return result;
}

// ═══════════════════════════════════════════════════════════════
// FULL SLEEP CYCLE
// ═══════════════════════════════════════════════════════════════

export interface SleepCycleResult {
  sleepType: 'LIGHT' | 'DEEP';
  duration: number;           // Ticks spent sleeping
  digestion: DigestionResult;
  dreams: DreamResult;
  atpBefore: number;
  atpAfter: number;
  positionRetained: boolean;  // Did Adam stay in place?
}

export async function executeSleepCycle(
  state: MetabolicState,
  currentTick: number
): Promise<SleepCycleResult> {
  const sleepType = getSleepDepth(state);
  const atpBefore = state.atp;
  
  // Record sleep position (Adam stays where he fell asleep)
  state.sleepPosition = { ...state.position };
  
  // Transition to sleep state
  state.state = sleepType === 'DEEP' ? 'DEEP_SLEEP' : 'SLEEPING';
  state.lastStateChange = currentTick;
  
  // PHASE 1: DIGEST INGESTION BUFFER
  const digestion = digestIngestionBuffer(state);
  
  // PHASE 2: DREAM REPLAY (Deep sleep only)
  const dreams = replayHighCriticEpisodes(state);
  
  // PHASE 3: ATP RECOVERY
  const recoveryRate = sleepType === 'DEEP' ? MC.DEEP_SLEEP_RECOVERY : MC.LIGHT_SLEEP_RECOVERY;
  const recoveryAmount = state.maxAtp * recoveryRate;
  state.atp = Math.min(state.maxAtp, state.atp + recoveryAmount);
  
  // PHASE 4: DEBT RECOVERY
  state.atpDebt = Math.max(0, state.atpDebt - recoveryAmount);
  
  // PHASE 5: RESET CIRCADIAN
  state.ticksSinceWake = 0;
  state.circadianPhase = 0;
  
  // PHASE 6: WAKE UP
  state.state = 'AWAKE';
  
  // Position decision:
  // - Light sleep = stay in place
  // - Deep sleep = option to return home (but default to staying)
  const positionRetained = true; // Always retain position now
  
  return {
    sleepType,
    duration: 1, // Simplified - could be multi-tick in full implementation
    digestion,
    dreams,
    atpBefore,
    atpAfter: state.atp,
    positionRetained
  };
}

// ═══════════════════════════════════════════════════════════════
// SLEEP STATUS HELPERS
// ═══════════════════════════════════════════════════════════════

export function getSleepDescription(state: MetabolicState): string {
  switch (state.state) {
    case 'DEEP_SLEEP':
      return 'Deep sleep: Digesting, dreaming, consolidating memories...';
    case 'SLEEPING':
      return 'Light sleep: Recovering ATP, processing buffer...';
    case 'DROWSY':
      return 'Drowsy: Sleep will onset soon...';
    case 'AWAKE':
      return 'Awake and alert';
  }
}

export function canPerformAction(state: MetabolicState, action: string): boolean {
  if (state.state === 'AWAKE' || state.state === 'DROWSY') {
    return !SLEEP_PERMISSIONS.forbidden.includes(action as any);
  }
  return SLEEP_PERMISSIONS.allowed.includes(action as any);
}
