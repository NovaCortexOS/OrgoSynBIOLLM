// ═══════════════════════════════════════════════════════════════
// ADAM'S COGNITIVE METABOLISM - STATE TYPES
// "Adam eats to store potential, sleeps to convert it, and wakes to spend it."
// ═══════════════════════════════════════════════════════════════

import type { ManifoldCoordinate } from '../types';

// ═══════════════════════════════════════════════════════════════
// CORE METABOLIC STATE
// ═══════════════════════════════════════════════════════════════

export type AdamState = 'AWAKE' | 'DROWSY' | 'SLEEPING' | 'DEEP_SLEEP';

export interface MetabolicState {
  // ENERGY
  atp: number;              // Current usable energy (0-100)
  maxAtp: number;           // Maximum ATP capacity (default 100)
  potentialEnergy: number;  // Stored from ingestion, not yet ATP
  
  // CIRCADIAN (Time-based pressure)
  ticksSinceWake: number;   // Ticks since last wake
  circadianPhase: number;   // 0-1, where 1 = peak sleep pressure
  circadianPeriod: number;  // Ticks per full cycle (default ~1000)
  
  // METABOLIC DEBT (Energy-based pressure)
  atpDebt: number;          // Accumulated deficit from overspending
  criticDensity: number;    // Recent high-CRITIC episodes (causes fatigue)
  
  // STATE
  state: AdamState;
  lastStateChange: number;  // Tick when state last changed
  position: ManifoldCoordinate;  // Where Adam is in the manifold
  sleepPosition: ManifoldCoordinate | null;  // Where Adam fell asleep
  
  // BUFFERS
  ingestionBuffer: IngestedMaterial[];  // Pre-digest queue
  dreamReplayQueue: CriticEpisode[];    // High-CRITIC episodes to replay
}

// ═══════════════════════════════════════════════════════════════
// INGESTED MATERIAL (Food)
// ═══════════════════════════════════════════════════════════════

export interface IngestedMaterial {
  id: string;
  content: SemanticPayload;
  provenance: string;           // Where did this come from?
  confidence: number;           // 0-1, how reliable?
  criticScore: number;          // CRITIC evaluation
  ingestedAt: number;           // Tick when ingested
  nutritionEstimate: number;    // 0-1, how useful?
  validated: boolean;           // Has this been verified?
}

export interface SemanticPayload {
  type: 'QUERY' | 'STATEMENT' | 'OBSERVATION' | 'FEEDBACK';
  text: string;
  sourceRegion?: string;        // Which region did this come from?
  coordinate?: ManifoldCoordinate;
  metadata?: Record<string, unknown>;
}

// ═══════════════════════════════════════════════════════════════
// CRITIC EPISODE (For dream replay)
// ═══════════════════════════════════════════════════════════════

export interface CriticEpisode {
  id: string;
  query: string;
  trajectory: ManifoldCoordinate[];
  destination: string;
  criticScore: number;          // Why this needs replay
  atpCost: number;
  timestamp: number;
  replayCount: number;          // How many times replayed
}

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════

export const METABOLIC_CONSTANTS = {
  // ATP — scaled for cognitive exploration budget
  // At 2000 capacity, 80 full Socratic cycles (25 ATP each) before exhaustion.
  // At DEEP regen (90/tick, 0.2Hz), full recharge from 0 in ~2 minutes.
  DEFAULT_MAX_ATP: 2000,
  ATP_WARNING_THRESHOLD: 400,
  ATP_CRITICAL_THRESHOLD: 100,
  
  // Circadian
  DEFAULT_CIRCADIAN_PERIOD: 1000,  // Ticks per cycle
  CIRCADIAN_SLEEP_THRESHOLD: 0.7,  // Phase at which sleep pressure is high
  
  // Sleep pressure thresholds
  DROWSY_THRESHOLD: 0.5,
  SLEEP_THRESHOLD: 0.75,
  DEEP_SLEEP_THRESHOLD: 0.9,
  
  // Nutrition
  NUTRITION_THRESHOLD: 0.3,        // Below this, material is discarded
  ASSIMILATION_THRESHOLD: 0.7,     // Above this, material becomes memory
  
  // Recovery rates
  LIGHT_SLEEP_RECOVERY: 0.5,       // Recover 50% ATP
  DEEP_SLEEP_RECOVERY: 1.0,        // Recover 100% ATP
  POTENTIAL_TO_ATP_RATIO: 0.8,     // Efficiency of digestion
  
  // Fatigue
  CRITIC_FATIGUE_THRESHOLD: 5,     // Episodes before fatigue sets in
  CRITIC_FATIGUE_DECAY: 0.1,       // How fast critic fatigue fades
};

// ═══════════════════════════════════════════════════════════════
// FACTORY
// ═══════════════════════════════════════════════════════════════

export function createInitialMetabolicState(
  position: ManifoldCoordinate = { u: 0, v: 0, w: 0 }
): MetabolicState {
  return {
    atp: METABOLIC_CONSTANTS.DEFAULT_MAX_ATP,
    maxAtp: METABOLIC_CONSTANTS.DEFAULT_MAX_ATP,
    potentialEnergy: 0,
    ticksSinceWake: 0,
    circadianPhase: 0,
    circadianPeriod: METABOLIC_CONSTANTS.DEFAULT_CIRCADIAN_PERIOD,
    atpDebt: 0,
    criticDensity: 0,
    state: 'AWAKE',
    lastStateChange: 0,
    position,
    sleepPosition: null,
    ingestionBuffer: [],
    dreamReplayQueue: []
  };
}
