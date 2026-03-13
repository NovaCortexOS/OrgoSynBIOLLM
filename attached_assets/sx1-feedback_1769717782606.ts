/**
 * SX1 Feedback System - Somatic State & Autonomic Regulation
 * 
 * INVARIANTS:
 * - No PAP imports
 * - Read-only taps (no actuation, only recommendations)
 * - All outputs derived from single TelemetrySnapshot
 * - Throttled feedback injection (100ms minimum)
 * 
 * This module provides:
 * - buildSomaticState(): TelemetrySnapshot → SomaticState
 * - injectSomaticFeedback(): Inject somatic state into next input context
 * - autonomicRegulation(): Determine if intervention is needed
 * - getLastSomaticState(): For GET /api/somatic
 */

import {
  TelemetrySnapshot,
  SomaticState,
  SX1WitnessReceipt,
  AutonomicAction,
  AutonomicRecommendation,
  SomaticAwareContext,
  StressLevel,
  CognitiveLoad,
  SX1_CONSTANTS,
} from './sx1-types';
import { readOnlyTap } from './proprioceptive-nerve';

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

let lastSomaticState: SomaticState | null = null;
let lastFeedbackTimestamp = 0;
let receiptSequenceNumber = 0;
let lastReceiptId: string | null = null;

// ============================================================================
// SOMATIC STATE BUILDER
// ============================================================================

function classifyStressLevel(stress: number): StressLevel {
  if (stress <= SX1_CONSTANTS.STRESS_CALM_MAX) return 'calm';
  if (stress <= SX1_CONSTANTS.STRESS_ALERT_MAX) return 'alert';
  if (stress <= SX1_CONSTANTS.STRESS_STRESSED_MAX) return 'stressed';
  return 'overwhelmed';
}

function classifyCognitiveLoad(candidateCount: number, activeTowerCount: number): CognitiveLoad {
  const effectiveLoad = candidateCount + (activeTowerCount * 0.5);
  
  if (effectiveLoad <= SX1_CONSTANTS.LOAD_LIGHT_MAX_CANDIDATES) return 'light';
  if (effectiveLoad <= SX1_CONSTANTS.LOAD_MODERATE_MAX_CANDIDATES) return 'moderate';
  if (effectiveLoad <= SX1_CONSTANTS.LOAD_HEAVY_MAX_CANDIDATES) return 'heavy';
  return 'saturated';
}

function computeGlobalClarity(snapshot: TelemetrySnapshot): number {
  // Global clarity is high when:
  // - High coherence
  // - Low entropy
  // - Clear winner
  // - Low stress
  
  const coherenceContrib = snapshot.globalCoherence * 0.3;
  const entropyContrib = (1 - snapshot.entropy) * 0.25;
  const winnerContrib = snapshot.winner ? 0.25 : 0;
  const stressContrib = (1 - snapshot.stress) * 0.2;
  
  return coherenceContrib + entropyContrib + winnerContrib + stressContrib;
}

function determineDominantTopic(snapshot: TelemetrySnapshot): string | null {
  if (!snapshot.winner) return null;
  
  const winnerTower = snapshot.towers.find(t => t.id === snapshot.winner);
  return winnerTower?.name || snapshot.winner;
}

function shouldNeedClarification(snapshot: TelemetrySnapshot): boolean {
  return (
    snapshot.entropy > SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD &&
    snapshot.candidates.length >= SX1_CONSTANTS.CANDIDATE_CLARIFY_THRESHOLD
  );
}

function shouldDampen(snapshot: TelemetrySnapshot): boolean {
  return snapshot.stress > SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD;
}

function shouldAllowMore(snapshot: TelemetrySnapshot): boolean {
  return (
    snapshot.routingStatus === 'NO_MATCH' &&
    snapshot.candidates.length < SX1_CONSTANTS.CANDIDATE_ALLOW_MORE_THRESHOLD
  );
}

/**
 * buildSomaticState - Convert telemetry snapshot to high-level somatic state
 * 
 * This is the "conscious" representation of body state that can be
 * injected into the next input context.
 */
export function buildSomaticState(snapshot: TelemetrySnapshot): SomaticState {
  const candidateCount = snapshot.candidates.length;
  const activeTowerCount = snapshot.activeTowers.length;
  
  // Get proprioceptive data for competition intensity
  const proprioceptive = readOnlyTap(snapshot);
  
  const state: SomaticState = {
    // Clarity & Load
    globalClarity: computeGlobalClarity(snapshot),
    cognitiveLoad: classifyCognitiveLoad(candidateCount, activeTowerCount),
    
    // Topic & Routing
    dominantTopic: determineDominantTopic(snapshot),
    routingStatus: snapshot.routingStatus,
    winner: snapshot.winner,
    
    // System Health
    stressLevel: classifyStressLevel(snapshot.stress),
    stress: snapshot.stress,
    coherence: snapshot.globalCoherence,
    entropy: snapshot.entropy,
    
    // Competition Summary
    candidateCount,
    activeTowerCount,
    competitionIntensity: proprioceptive.competitionIntensity,
    
    // Timestamps
    tick: snapshot.tick,
    timestamp: snapshot.timestamp,
    
    // Derived Recommendations
    needsClarification: shouldNeedClarification(snapshot),
    shouldDampen: shouldDampen(snapshot),
    shouldAllowMore: shouldAllowMore(snapshot),
  };
  
  // Update last somatic state
  lastSomaticState = state;
  
  return Object.freeze(state);
}

// ============================================================================
// FEEDBACK INJECTION
// ============================================================================

/**
 * injectSomaticFeedback - Inject somatic state into next input context
 * 
 * This allows the next sensory packet to "feel" the system's body state
 * as proprioception, not as another user query.
 * 
 * Throttled to 100ms minimum between injections.
 * 
 * @param somaticState - The current somatic state
 * @param nextInputContext - The context object to inject into
 * @returns boolean - Whether injection occurred (may be throttled)
 */
export function injectSomaticFeedback(
  somaticState: SomaticState,
  nextInputContext: SomaticAwareContext
): boolean {
  const now = Date.now();
  
  // Throttle check
  if (now - lastFeedbackTimestamp < SX1_CONSTANTS.FEEDBACK_THROTTLE_MS) {
    return false; // Throttled
  }
  
  // Perform injection
  (nextInputContext as { somaticAwareness?: SomaticState }).somaticAwareness = somaticState;
  (nextInputContext as { lastRegulationAction?: AutonomicAction }).lastRegulationAction = 
    determineLastAction(somaticState);
  (nextInputContext as { bodyStateHash?: string }).bodyStateHash = 
    computeBodyStateHash(somaticState);
  
  lastFeedbackTimestamp = now;
  return true;
}

function determineLastAction(state: SomaticState): AutonomicAction {
  if (state.shouldDampen) return 'DAMPEN_GAIN';
  if (state.needsClarification) return 'CLARIFY';
  if (state.shouldAllowMore) return 'ALLOW_MORE';
  return 'NONE';
}

function computeBodyStateHash(state: SomaticState): string {
  // Simple hash for deduplication
  const key = `${state.tick}-${state.routingStatus}-${state.winner}-${state.stress.toFixed(2)}`;
  return hashString(key);
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

// ============================================================================
// AUTONOMIC REGULATION
// ============================================================================

function generateReceiptId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `SX1-${timestamp}-${random}`;
}

function createWitnessReceipt(
  trigger: AutonomicAction,
  reason: string,
  snapshot: TelemetrySnapshot
): SX1WitnessReceipt {
  const proprioceptive = readOnlyTap(snapshot);
  
  const receipt: SX1WitnessReceipt = {
    receiptId: generateReceiptId(),
    timestamp: Date.now(),
    tick: snapshot.tick,
    
    trigger,
    triggerReason: reason,
    
    snapshotDigest: {
      routingStatus: snapshot.routingStatus,
      stress: snapshot.stress,
      entropy: snapshot.entropy,
      coherence: snapshot.globalCoherence,
      candidateCount: snapshot.candidates.length,
      winner: snapshot.winner,
    },
    
    proprioceptiveDigest: {
      alignmentGradient: proprioceptive.alignmentGradient,
      coherenceGradient: proprioceptive.coherenceGradient,
      stressGradient: proprioceptive.stressGradient,
      inhibition: proprioceptive.inhibition,
    },
    
    previousReceiptId: lastReceiptId,
    sequenceNumber: ++receiptSequenceNumber,
  };
  
  lastReceiptId = receipt.receiptId;
  
  return Object.freeze(receipt);
}

/**
 * autonomicRegulation - Determine if regulatory intervention is needed
 * 
 * Rules:
 * - stress > 0.9 → DAMPEN_GAIN
 * - high entropy + many candidates → CLARIFY
 * - NO_MATCH + few candidates → ALLOW_MORE
 * 
 * When action ≠ NONE, a witness receipt is produced for WORM logging.
 * 
 * @param snapshot - Current telemetry state
 * @returns AutonomicRecommendation with action, reason, and optional receipt
 */
export function autonomicRegulation(snapshot: TelemetrySnapshot): AutonomicRecommendation {
  const somaticState = buildSomaticState(snapshot);
  
  // Rule 1: High stress → DAMPEN_GAIN
  if (snapshot.stress > SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD) {
    const reason = `Stress level ${(snapshot.stress * 100).toFixed(1)}% exceeds threshold ${(SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD * 100)}%`;
    const witnessReceipt = createWitnessReceipt('DAMPEN_GAIN', reason, snapshot);
    
    return {
      action: 'DAMPEN_GAIN',
      reason,
      confidence: Math.min(1, (snapshot.stress - SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD) * 10 + 0.7),
      somaticState,
      witnessReceipt,
    };
  }
  
  // Rule 2: High entropy + many candidates → CLARIFY
  if (
    snapshot.entropy > SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD &&
    snapshot.candidates.length >= SX1_CONSTANTS.CANDIDATE_CLARIFY_THRESHOLD
  ) {
    const reason = `High entropy (${(snapshot.entropy * 100).toFixed(1)}%) with ${snapshot.candidates.length} candidates competing`;
    const witnessReceipt = createWitnessReceipt('CLARIFY', reason, snapshot);
    
    return {
      action: 'CLARIFY',
      reason,
      confidence: 0.7 + (snapshot.entropy - SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD) * 0.3,
      somaticState,
      witnessReceipt,
    };
  }
  
  // Rule 3: NO_MATCH + few candidates → ALLOW_MORE
  if (
    snapshot.routingStatus === 'NO_MATCH' &&
    snapshot.candidates.length < SX1_CONSTANTS.CANDIDATE_ALLOW_MORE_THRESHOLD
  ) {
    const reason = `No match found with only ${snapshot.candidates.length} candidate(s) available`;
    const witnessReceipt = createWitnessReceipt('ALLOW_MORE', reason, snapshot);
    
    return {
      action: 'ALLOW_MORE',
      reason,
      confidence: 0.8,
      somaticState,
      witnessReceipt,
    };
  }
  
  // No intervention needed
  return {
    action: 'NONE',
    reason: 'System operating within normal parameters',
    confidence: 1.0,
    somaticState,
    witnessReceipt: null,
  };
}

// ============================================================================
// STATE ACCESSORS
// ============================================================================

/**
 * getLastSomaticState - Get the most recent somatic state
 * 
 * Used by GET /api/somatic endpoint.
 */
export function getLastSomaticState(): SomaticState | null {
  return lastSomaticState;
}

/**
 * getReceiptSequenceNumber - Get current receipt sequence number
 * 
 * For diagnostics and chain integrity verification.
 */
export function getReceiptSequenceNumber(): number {
  return receiptSequenceNumber;
}

/**
 * getLastReceiptId - Get the ID of the last witness receipt
 * 
 * For chain integrity verification.
 */
export function getLastReceiptId(): string | null {
  return lastReceiptId;
}

// ============================================================================
// RESET (for testing)
// ============================================================================

export function resetFeedbackState(): void {
  lastSomaticState = null;
  lastFeedbackTimestamp = 0;
  receiptSequenceNumber = 0;
  lastReceiptId = null;
}
