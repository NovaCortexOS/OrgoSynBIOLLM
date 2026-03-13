export * from './types/receipt';
export * from './types/events';
export * from './types/state';
export * from './types/witness';
export * from './constants';

export { BioMemoryStore, getGlobalStore, resetGlobalStore } from './store/memory-store';
export { bioMemoryReducer, pushBounded } from './store/reducer';
export { hashReceipt, appendReceiptToChain, verifyChainIntegrity, type ChainIntegrityResult } from './store/chain';

export { buildReceipt, buildErrorReceipt } from './worm/receipt-builder';
export { validateChain, type ChainValidationReport } from './worm/chain-validator';
export { getReceiptById, getReceiptByHash, getReceiptByReceiptId, getEventsByEpisode, getLatestReceipt } from './worm/never-fabricate';

export { witnessReceipt, getWitnessForReceipt } from './witness/local-witness';
export { verifyWitnessOrFail, hasWitness, WitnessFailureError } from './witness/witness-verifier';

export { 
  ConsolidationPhase, 
  PhaseViolationType,
  ConsolidationLifecycle, 
  getConsolidationLifecycle, 
  resetConsolidationLifecycle,
  PHASE_CONSTRAINTS,
  PHASE_DESCRIPTIONS,
  PHASE_ORDER,
  VALID_TRANSITIONS,
  type ConsolidationState,
  type PhaseConstraints,
  type PhaseTransitionResult,
  type PhaseViolation
} from './consolidation-phases';

export { 
  BoundaryDaemon, 
  getBoundaryDaemon, 
  resetBoundaryDaemon,
  DEFAULT_DAEMON_CONFIG,
  type BoundaryAlert,
  type BoundaryDaemonConfig,
  type BoundaryDaemonState,
  type BoundaryShiftEvent
} from './boundary-daemon';

export { 
  SealStage, 
  StagedSealingManager, 
  getStagedSealingManager, 
  resetStagedSealingManager,
  STAGE_DESCRIPTIONS,
  VALID_STAGE_TRANSITIONS,
  type StagedReceipt,
  type StageTransitionResult
} from './worm/staged-sealing';

export { 
  GenesisAnchorRegistry, 
  ReplayValidator, 
  getGenesisAnchorRegistry, 
  getReplayValidator, 
  resetGenesisAnchorRegistry,
  type GenesisAnchor,
  type ReplayResult,
  type ReplayStep
} from './worm/genesis-anchor';
