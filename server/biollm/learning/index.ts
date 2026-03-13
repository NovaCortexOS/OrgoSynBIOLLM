/**
 * L5 LEARNING MODULE — Autonomous Semantic Learning System
 * 
 * Exports all learning components for use by the organism.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

// Types and coordinate utilities
export {
  // Types
  type BabelCoordinate,
  type BabelVector,
  type HierarchicalBasin,
  type TrainingExample,
  type RoutingError,
  type BasinCorrection,
  type CorrectionBatch,
  type LearningTelemetry,
  type LearningWORMReceipt,
  // Coordinate conversion utilities
  manifoldToBabel,
  babelToManifold,
  applyBabelDelta,
  babelDistance,
  // Configuration
  BPTT_CONFIG,
  POLLINATION_CONFIG,
  PROTECTED_BASINS,
} from './learning-types';

export * from './category-mapping';

// Core T-BPTT
export * from './trajectory-simulator';
export * from './error-calculator';
export * from './gradient-propagator';
export * from './correction-applicator';

// Orchestration
export * from './learning-loop';

// Self-Awareness System
export * from './self-awareness';
