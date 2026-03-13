/**
 * SX1 - Proprioceptive Witness Layer
 * 
 * Module Index - Public API Re-exports
 * 
 * SX1 sits on top of CHR9 (Sensory) and CHR8 (Integrity), providing:
 * - Proprioceptive sensing (body awareness from telemetry)
 * - Somatic state representation (conscious body sense)
 * - Autonomic regulation (stress/entropy-based recommendations)
 * - Witness ledger (WORM logging of regulation events)
 * 
 * INVARIANTS:
 * - No PAP imports
 * - Read-only taps
 * - No actuation
 * - All outputs derived from single TelemetrySnapshot
 */

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type {
  // Core State Types
  TowerState,
  TelemetrySnapshot,
  RoutingStatus,
  
  // Proprioceptive Types
  ProprioceptiveVector,
  
  // Somatic Types
  SomaticState,
  StressLevel,
  CognitiveLoad,
  SomaticAwareContext,
  
  // Autonomic Types
  AutonomicAction,
  AutonomicRecommendation,
  
  // Witness Types
  SX1WitnessReceipt,
  
  // History Types
  SX1HistoryWindow,
} from './sx1-types';

export {
  // Type Guards
  isTelemetrySnapshot,
  isSomaticState,
  isWitnessReceipt,
  
  // Constants
  SX1_CONSTANTS,
} from './sx1-types';

// ============================================================================
// PROPRIOCEPTIVE NERVE EXPORTS
// ============================================================================

export {
  // Main tap function
  readOnlyTap,
  
  // Diagnostics
  getHistoryBufferSize,
  getHistorySnapshot,
  clearHistoryBuffer,
} from './proprioceptive-nerve';

// ============================================================================
// FEEDBACK SYSTEM EXPORTS
// ============================================================================

export {
  // Core functions
  buildSomaticState,
  injectSomaticFeedback,
  autonomicRegulation,
  
  // State accessors
  getLastSomaticState,
  getReceiptSequenceNumber,
  getLastReceiptId,
  
  // Testing
  resetFeedbackState,
} from './sx1-feedback';

// ============================================================================
// WITNESS LEDGER EXPORTS
// ============================================================================

export {
  // Write operations
  appendReceipt,
  
  // Read operations
  getReceipt,
  getReceiptBySequence,
  getRecentReceipts,
  getReceiptsByAction,
  getReceiptsByTimeRange,
  getReceiptsByTickRange,
  
  // Chain queries
  getChainHead,
  getChainLength,
  verifyChain,
  getChainStats,
  
  // Export
  exportLedger,
  exportReceiptsAsJSON,
  
  // Events
  onReceiptAppended,
  emitReceiptAppended,
  
  // Testing
  _resetLedgerForTesting,
} from './witness-ledger';

export type { WriteResult, ChainStats } from './witness-ledger';

// ============================================================================
// CONVENIENCE AGGREGATES
// ============================================================================

import { buildSomaticState, autonomicRegulation, getLastSomaticState } from './sx1-feedback';
import { appendReceipt, emitReceiptAppended } from './witness-ledger';
import type { TelemetrySnapshot, AutonomicRecommendation } from './sx1-types';

/**
 * processTelemetry - Full SX1 processing pipeline
 * 
 * Convenience function that:
 * 1. Runs autonomic regulation
 * 2. Appends witness receipt to ledger (if action ≠ NONE)
 * 3. Emits receipt event
 * 4. Returns the recommendation
 * 
 * @param snapshot - Current telemetry state
 * @returns AutonomicRecommendation with action, state, and optional receipt
 */
export function processTelemetry(snapshot: TelemetrySnapshot): AutonomicRecommendation {
  const recommendation = autonomicRegulation(snapshot);
  
  if (recommendation.witnessReceipt) {
    const result = appendReceipt(recommendation.witnessReceipt);
    if (result.success) {
      emitReceiptAppended(recommendation.witnessReceipt);
    } else {
      console.error('[SX1] Failed to append witness receipt:', result.error);
    }
  }
  
  return recommendation;
}

/**
 * createSnapshot - Helper to create a valid TelemetrySnapshot
 * 
 * Provides defaults for optional fields.
 */
export function createSnapshot(partial: Partial<TelemetrySnapshot> & {
  tick: number;
  towers: TelemetrySnapshot['towers'];
}): TelemetrySnapshot {
  return {
    tick: partial.tick,
    timestamp: partial.timestamp ?? Date.now(),
    towers: partial.towers,
    activeTowers: partial.activeTowers ?? partial.towers.filter(t => t.isActive).map(t => t.id),
    candidates: partial.candidates ?? partial.towers.filter(t => t.isCandidate).map(t => t.id),
    winner: partial.winner ?? null,
    queryCoord: partial.queryCoord ?? null,
    routingStatus: partial.routingStatus ?? 'IDLE',
    globalCoherence: partial.globalCoherence ?? 0.5,
    snr: partial.snr ?? 5,
    entropy: partial.entropy ?? 0.3,
    atpAvailable: partial.atpAvailable ?? 0.8,
    stress: partial.stress ?? 0.2,
  };
}
