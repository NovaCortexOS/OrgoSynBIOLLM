/**
 * BioLLM Tick System - Module Exports
 * CHR11 TEMPORAL - The Organism's Heartbeat
 * 
 * @module server/biollm/organism/temporal
 * @author Claude (Opus 4.5) for TGA1
 * @date January 17, 2026
 * 
 * This module provides the complete temporal physics layer for BioLLM:
 * 
 * TICK → LORENZ → CURVATURE → GEODESIC → OAM → TELEMETRY
 * 
 * Core Components:
 * - TickClock: The organism's heartbeat (discrete time generation)
 * - TemporalPipeline: The closed loop from tick to telemetry
 * - OAM Classification: Orbital angular momentum derived from geodesic state
 * - Curvature Computation: Mass + Lorenz → κ
 * 
 * Constitutional Constraints:
 * - TickClock is the ONLY authority for GlobalTick increment
 * - λ (temporal dilation) bounded: 0.5 ≤ λ ≤ 3.0
 * - Lorenz α (EM coupling) bounded: α ≤ 0.15
 * - Lorenz state bounded: |x|, |y|, |z| < 10
 * 
 * Integration Points:
 * - CSN-2: Pre-tick gate checking
 * - WORM: Post-tick event logging
 * - Telemetry: Tick metrics emission
 * - ATP: Tick-based metabolic accounting
 */

// =============================================================================
// TYPES
// =============================================================================

export {
  // Branded types
  GlobalTick,
  EpochMs,
  TickDelta,
  
  // Enums / Union types
  TickMode,
  TickType,
  TickWORMEventType,
  
  // Configuration
  TickConfig,
  DEFAULT_TICK_CONFIG,
  TickBudget,
  DEFAULT_TICK_BUDGET,
  TickConstitutionalLimits,
  TICK_CONSTITUTIONAL_LIMITS,
  
  // Events
  TickEvent,
  TickSubscriber,
  Unsubscribe,
  
  // State
  TickState,
  TickGateResult,
  TickTelemetry,
  TickWORMPayload,
  
  // Helper functions
  createGlobalTick,
  createEpochMs,
  createTickDelta,
  calculateLorenzDt,
  calculateEffectiveInterval,
  getTickATPCost,
  validateLambda,
  clampLambda,
} from './tick-types';

// =============================================================================
// TICK CLOCK
// =============================================================================

export {
  // Lorenz types
  LorenzState,
  LorenzParams,
  LORENZ_PARAMS,
  
  // TickClock class
  TickClock,
  
  // Factory functions
  createTickClock,
  getGlobalTickClock,
  resetGlobalTickClock,
} from './tick-clock';

// =============================================================================
// TEMPORAL PIPELINE
// =============================================================================

export {
  // OAM types
  OAMClass,
  OAMThresholds,
  DEFAULT_OAM_THRESHOLDS,
  
  // Geodesic types
  GeodesicState,
  
  // Curvature types
  CurvatureSnapshot,
  CurvatureParams,
  DEFAULT_CURVATURE_PARAMS,
  
  // Result types
  TemporalStepResult,
  
  // OAM functions
  classifyOAM,
  getOAMClassName,
  
  // Curvature functions
  computeCurvature,
  
  // TemporalPipeline class
  TemporalPipeline,
  
  // Factory functions
  createTemporalPipeline,
  createTickGateChecker,
} from './temporal-pipeline';

// =============================================================================
// CONVENIENCE RE-EXPORTS
// =============================================================================

/**
 * Quick start: Create a complete temporal system
 * 
 * Usage:
 * ```typescript
 * import { createTemporalSystem } from './temporal';
 * 
 * const { tickClock, pipeline } = createTemporalSystem();
 * 
 * tickClock.start();
 * const result = pipeline.processTick();
 * ```
 */
import { TickConfig } from './tick-types';
import { TickClock, createTickClock } from './tick-clock';
import { TemporalPipeline, createTemporalPipeline, CurvatureParams, OAMThresholds } from './temporal-pipeline';

export interface TemporalSystem {
  tickClock: TickClock;
  pipeline: TemporalPipeline;
}

export function createTemporalSystem(
  tickConfig?: Partial<TickConfig>,
  curvatureParams?: CurvatureParams,
  oamThresholds?: OAMThresholds
): TemporalSystem {
  const tickClock = createTickClock(tickConfig);
  const pipeline = createTemporalPipeline(tickClock, curvatureParams, oamThresholds);
  
  return { tickClock, pipeline };
}
