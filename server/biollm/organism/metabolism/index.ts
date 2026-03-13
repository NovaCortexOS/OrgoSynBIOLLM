// ═══════════════════════════════════════════════════════════════
// ADAM'S COGNITIVE METABOLISM
// "Adam eats to store potential, sleeps to convert it, and wakes to spend it."
// ═══════════════════════════════════════════════════════════════

// Types
export type { 
  MetabolicState, 
  AdamState, 
  IngestedMaterial, 
  SemanticPayload, 
  CriticEpisode 
} from './metabolic-state';
export { 
  METABOLIC_CONSTANTS,
  createInitialMetabolicState 
} from './metabolic-state';

// Sleep Pressure
export type { SleepPressureResult } from './sleep-pressure';
export { 
  calculateSleepPressure, 
  determineState, 
  shouldTransitionToSleep,
  getSleepDepth,
  getPressureDescription,
  getDominantPressureIcon
} from './sleep-pressure';

// Ingestion
export type { NutritionAnalysis, IngestResult } from './ingestion';
export { 
  evaluateNutrition, 
  ingest,
  getBufferSummary 
} from './ingestion';

// Sleep Cycle
export type { DigestionResult, DreamResult, SleepCycleResult } from './sleep-cycle';
export { 
  SLEEP_PERMISSIONS,
  digestIngestionBuffer,
  replayHighCriticEpisodes,
  executeSleepCycle,
  getSleepDescription,
  canPerformAction
} from './sleep-cycle';

// Engine
export type { MetabolicEvent, MetabolicEventType, TickResult } from './metabolic-engine';
export { 
  MetabolicEngine,
  getMetabolicEngine,
  resetMetabolicEngine
} from './metabolic-engine';
