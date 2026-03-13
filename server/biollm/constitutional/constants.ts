export const PHASE_12_CONSTANTS = {
  repulsiveDecayPerStep: 0.02,
  repulsiveLifetimeSteps: 50,
  gamma_repulsiveCoupling: 0.5,
  
  LOOP_WINDOW_CUBE: 12,
  LOOP_WINDOW_SEMANTIC_SHORT: 12,
  LOOP_WINDOW_SEMANTIC_LONG: 64,
  
  POSITION_THRESHOLD_SEMANTIC: 0.08,
  
  E2_WEIGHTS: {
    constraints: 0.35,
    noLoops: 0.25,
    progress: 0.25,
    safety: 0.15,
  },
  
  NGCN_VETO_THRESHOLD: 0.3,
  NGCN_MAX_VETOES_BEFORE_FALLBACK: 5,
  
  TRANSPARENCY_THRESHOLD: 0.5,
  
  INFINITE_REPULSIVE_MASS: Number.MAX_SAFE_INTEGER,
  INFINITE_DECAY_STEPS: Number.MAX_SAFE_INTEGER,
} as const;

export type Phase12Constants = typeof PHASE_12_CONSTANTS;
