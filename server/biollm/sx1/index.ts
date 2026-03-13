/**
 * SX1 — PROPRIOCEPTIVE WITNESS LAYER
 * 
 * L5 DIRECTIVE: The organism's internal sense organ for self-awareness.
 * 
 * Module Hierarchy:
 * - sx1-types.ts           → Constitutional type foundation
 * - proprioceptive-nerve.ts → Read-only sensory taps (CHR9)
 * - lens-projector.ts      → Derived views from raw vectors
 * - witness-ledger.ts      → Hash-chained receipt storage (CHR8)
 * - sx1-feedback.ts        → Somatic state & autonomic regulation (NEW)
 * - sx1-telemetry-bridge.ts → Tower grid → SX1 bridge (NEW)
 * - sx1-motor-integration.ts → Motor handler integration (NEW)
 * 
 * INVARIANTS:
 * - NO PAP IMPORTS
 * - NO ACTUATION (read-only, recommendations only)
 * - ALL RECEIPTS DERIVABLE FROM CANONICAL STATE
 */

// Types
export * from './sx1-types';

// Sensory
export {
  sampleProprioception,
  getCurrentTick,
  enrichWithBasin,
} from './proprioceptive-nerve';

// Lenses
export {
  deriveZoneLens,
  deriveLenses,
  verifyLensDerivability,
  ZONE_LENS_VERSION,
} from './lens-projector';

// Ledger
export {
  createWitnessReceipt,
  createGenesisReceipt,
  getLatestReceipt,
  getReceiptByTick,
  getAllReceipts,
  getGenesisReceipt,
  getLedgerLength,
  getLastWitnessHash,
  verifyLedgerIntegrity,
  verifyDerivability,
  resetLedger,
  replayFromCanonical,
} from './witness-ledger';

// =============================================================================
// SOMATIC FEEDBACK SYSTEM (NEW)
// =============================================================================

export {
  buildSomaticState,
  injectSomaticFeedback,
  autonomicRegulation,
  getLastSomaticState,
  resetFeedbackState,
} from './sx1-feedback';

// =============================================================================
// TELEMETRY BRIDGE (NEW)
// =============================================================================

export {
  buildTelemetrySnapshot,
  processTelemetryForSX1,
  createSnapshot,
  logSX1State,
  type SX1ProcessingResult,
} from './sx1-telemetry-bridge';

// =============================================================================
// MOTOR INTEGRATION (NEW)
// =============================================================================

export {
  injectProprioception,
  handleAutonomicAction,
  generateClarificationPrompt,
  type SomaticEnrichedContext,
  type AutonomicResponse,
} from './sx1-motor-integration';

// =============================================================================
// DMN (Default Mode Network) Broadcaster (NEW)
// =============================================================================

export {
  generateDMNActivity,
  broadcastDMN,
  addDMNClient,
  getDMNClientCount,
  type DMNActivityType,
  type DMNActivityPacket,
  type DMNPacket,
} from './dmn-broadcaster';

// =============================================================================
// INTRA-LEARNING BRIDGE: DMN → Basin Learning (NEW)
// =============================================================================

export {
  processThoughtForLearning,
  getIntraLearningState,
  getIntraLearningConfig,
  setIntraLearningConfig,
  resetIntraLearningState,
  getFailureClusterState,
  clearFailureClusters,
  proposeCandidateFromFailure,
  // PATCH 2.5: Candidate overlay
  registerCandidateInOverlay,
  tryCandidateOverlayRouting,
  getPromotedCandidates,
  acknowledgePromotion,
  getCandidateOverlayState,
  // ASSOCIATIVE TRAIL ENGINE
  recordBasinActivation,
  strengthenAssociation,
  decayAssociations,
  getAssociatedBasins,
  followAssociativeTrail,
  getAssociativeTrailStats,
  getAssociativeEdges,
  type IntraLearningEvent,
  type InternalRoutingResult,
  type IntraLearningConfig,
  type CandidateBasinProposal,
  type CandidateOverlayResult,
  type FailureMode,
} from './intra-learning-bridge';

// =============================================================================
// CONVENIENCE: Full witness cycle
// =============================================================================

import { sampleProprioception } from './proprioceptive-nerve';
import { 
  createWitnessReceipt, 
  getLatestReceipt, 
  resetLedger, 
  createGenesisReceipt, 
  verifyLedgerIntegrity 
} from './witness-ledger';
import type { WitnessReceipt, PainSignal } from './sx1-types';
import { GENESIS_WITNESS_HASH } from './sx1-types';

/**
 * Perform a complete witness cycle:
 * 1. Sample proprioceptive vector
 * 2. Derive lenses
 * 3. Create witness receipt
 * 4. Return receipt or null if sampling failed
 */
export function witnessCurrentState(): WitnessReceipt | null {
  const vector = sampleProprioception();
  if (!vector) return null;
  
  return createWitnessReceipt(vector);
}

/**
 * Boot sequence: Initialize SX1 with genesis receipt.
 * 
 * Note: No local state to reset - proprioceptive nerve is stateless.
 * If canonical sources are unavailable, returns deferred initialization.
 */
export function initializeSX1(constitutionalHash?: string): {
  success: boolean;
  genesisReceipt: WitnessReceipt | null;
  painSignal: PainSignal | null;
  deferred: boolean;
} {
  // Functions imported from witness-ledger and sx1-types above
  
  // Reset ledger for fresh start
  resetLedger();
  
  // Sample initial state from canonical sources
  const vector = sampleProprioception();
  if (!vector) {
    // Canonical sources not yet available - defer initialization
    // This is not a pain signal, just a deferral
    return {
      success: false,
      genesisReceipt: null,
      painSignal: null, // No pain - sources just not ready yet
      deferred: true,
    };
  }
  
  // Create genesis receipt anchored to constitutional hash
  const hash = (constitutionalHash ?? GENESIS_WITNESS_HASH) as any;
  const genesisReceipt = createGenesisReceipt(vector, hash);
  
  // Verify chain integrity
  const painSignal = verifyLedgerIntegrity();
  
  return {
    success: painSignal === null,
    genesisReceipt,
    painSignal,
    deferred: false,
  };
}
