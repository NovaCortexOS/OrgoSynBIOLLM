/**
 * Xi Memory Architecture — Module Exports
 * 
 * The epistemic core of NovaCortexOS.
 * How the organism learns without mutating itself.
 * 
 * ARCHITECTURAL INVARIANTS:
 * 1. Memory = Stabilization, NOT Mutation
 * 2. Derivability: Every belief traces to experience
 * 3. Unidirectional Flow: Sensory -> Experience -> Cognition
 * 4. Regime Separation: No cross-contamination
 * 
 * @module server/xi
 */

// ============================================================================
// Type Exports
// ============================================================================

export type {
  // Regime & Context
  MacroRegime,
  VolatilityBucket,
  LiquidityRegime,
  MacroContextSnapshot,
  XiWorldState,
  
  // Decision & Outcome
  XiDecision,
  XiOutcome,
  
  // Layer 1: Experience (Immutable)
  XiExperienceTrace,
  
  // Layer 2: Cognition (Derived)
  GammaEvidence,
  ConvictionCalibration,
  ExpectedRewardDistribution,
  VolatilityAdjustmentMatrix,
  StabilityMatrix,
  XiCognitionSummary,
  
  // Proofs & Audit
  DerivabilityProof,
  
  // Similarity Search
  SimilarityQuery,
  SimilarityResult,
  
  // Consolidation
  ConsolidationType,
  ConsolidationPhase,
  ConsolidationEvent,
  ConsolidationState,
  
  // NSE Integration
  NSEExecutionTelemetry,
} from './xiTypes';

// ============================================================================
// Gamma Utilities
// ============================================================================

export {
  computeTracesMerkleRoot,
  computeDerivationHash,
  computeSampleEvidence,
  computeExpectedReward,
  computeConvictionCalibration,
  applyConvictionCalibration,
  computeVolatilityAdjustment,
  computeStabilityMatrix,
  partitionByPatternAndRegime,
  parsePartitionKey,
  computeOverallCalibrationFactor,
} from './gammaUtils';

// ============================================================================
// Core Classes
// ============================================================================

export { XiMemoryBank, XI_MEMORY_BANK } from './XiMemoryBank';
export { XiBoundaryDaemon, createBoundaryDaemon } from './XiBoundaryDaemon';
export type { ValidationResult, BoundaryDaemonReport } from './XiBoundaryDaemon';
export { XiConsolidationScheduler } from './XiConsolidationScheduler';
export type { XiConsolidationSchedulerConfig, XiNodeController } from './XiConsolidationScheduler';

// ============================================================================
// Default Export: Complete Xi System
// ============================================================================

import { XI_MEMORY_BANK } from './XiMemoryBank';
import { createBoundaryDaemon } from './XiBoundaryDaemon';
import { XiConsolidationScheduler } from './XiConsolidationScheduler';

/**
 * Creates a complete Xi memory system with all components wired together.
 */
export function createXiSystem(config?: {
  memoryVerbose?: boolean;
  schedulerConfig?: Partial<import('./XiConsolidationScheduler').XiConsolidationSchedulerConfig>;
}) {
  const memory = XI_MEMORY_BANK;
  const boundary = createBoundaryDaemon(memory, config?.memoryVerbose ?? true);
  const scheduler = new XiConsolidationScheduler(
    memory,
    boundary,
    config?.schedulerConfig
  );
  
  return {
    memory,
    boundary,
    scheduler,
  };
}

export default {
  memory: XI_MEMORY_BANK,
  createXiSystem,
};
