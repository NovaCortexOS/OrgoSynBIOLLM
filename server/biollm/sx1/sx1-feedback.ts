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
  SomaticAwareContext,
  AutonomicAction,
  AutonomicRecommendation,
  StressLevel,
  CognitiveLoad,
  WitnessReceipt,
  Tick,
  EpochMs,
  SX1_CONSTANTS,
} from './sx1-types';

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

let lastSomaticState: SomaticState | null = null;
let lastFeedbackTimestamp = 0;

// =============================================================================
// SOMATIC STATE BUILDER
// =============================================================================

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

function computeCompetitionIntensity(snapshot: TelemetrySnapshot): number {
  if (snapshot.candidates.length <= 1) return 0;
  
  const candidateTowers = snapshot.towers.filter(t => 
    snapshot.candidates.includes(t.id)
  );
  
  const countContrib = Math.min(1, snapshot.candidates.length / 8);
  
  const sortedByAlignment = [...candidateTowers].sort((a, b) => b.alignment - a.alignment);
  let closenessContrib = 0;
  if (sortedByAlignment.length >= 2) {
    const gap = sortedByAlignment[0].alignment - sortedByAlignment[1].alignment;
    closenessContrib = 1 - Math.min(1, gap * 5);
  }
  
  const noWinnerContrib = snapshot.winner ? 0 : 0.3;
  
  return Math.min(1, countContrib * 0.4 + closenessContrib * 0.4 + noWinnerContrib);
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
 */
export function buildSomaticState(snapshot: TelemetrySnapshot): SomaticState {
  const candidateCount = snapshot.candidates.length;
  const activeTowerCount = snapshot.activeTowers.length;
  
  const state: SomaticState = {
    globalClarity: computeGlobalClarity(snapshot),
    cognitiveLoad: classifyCognitiveLoad(candidateCount, activeTowerCount),
    
    dominantTopic: determineDominantTopic(snapshot),
    routingStatus: snapshot.routingStatus,
    winner: snapshot.winner,
    
    stressLevel: classifyStressLevel(snapshot.stress),
    stress: snapshot.stress,
    coherence: snapshot.globalCoherence,
    entropy: snapshot.entropy,
    
    candidateCount,
    activeTowerCount,
    competitionIntensity: computeCompetitionIntensity(snapshot),
    
    tick: snapshot.tick,
    timestamp: snapshot.timestamp,
    
    needsClarification: shouldNeedClarification(snapshot),
    shouldDampen: shouldDampen(snapshot),
    shouldAllowMore: shouldAllowMore(snapshot),
  };
  
  lastSomaticState = state;
  
  return Object.freeze(state);
}

// =============================================================================
// FEEDBACK INJECTION
// =============================================================================

function computeBodyStateHash(state: SomaticState): string {
  const key = `${state.tick}-${state.routingStatus}-${state.winner}-${state.stress.toFixed(2)}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const char = key.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

function determineLastAction(state: SomaticState): AutonomicAction {
  if (state.shouldDampen) return 'DAMPEN_GAIN';
  if (state.needsClarification) return 'CLARIFY';
  if (state.shouldAllowMore) return 'ALLOW_MORE';
  return 'NONE';
}

/**
 * injectSomaticFeedback - Inject somatic state into next input context
 * Throttled to 100ms minimum between injections.
 */
export function injectSomaticFeedback(
  somaticState: SomaticState,
  nextInputContext: SomaticAwareContext
): boolean {
  const now = Date.now();
  
  if (now - lastFeedbackTimestamp < SX1_CONSTANTS.FEEDBACK_THROTTLE_MS) {
    return false;
  }
  
  (nextInputContext as { somaticAwareness?: SomaticState }).somaticAwareness = somaticState;
  (nextInputContext as { lastRegulationAction?: AutonomicAction }).lastRegulationAction = 
    determineLastAction(somaticState);
  (nextInputContext as { bodyStateHash?: string }).bodyStateHash = 
    computeBodyStateHash(somaticState);
  
  lastFeedbackTimestamp = now;
  return true;
}

// =============================================================================
// AUTONOMIC REGULATION
// =============================================================================

/**
 * autonomicRegulation - Determine if regulatory intervention is needed
 * 
 * Rules:
 * - stress > 0.9 → DAMPEN_GAIN
 * - high entropy + many candidates → CLARIFY
 * - NO_MATCH + few candidates → ALLOW_MORE
 */
export function autonomicRegulation(snapshot: TelemetrySnapshot): AutonomicRecommendation {
  const somaticState = buildSomaticState(snapshot);
  
  // Rule 1: High stress → DAMPEN_GAIN
  if (snapshot.stress > SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD) {
    const reason = `Stress level ${(snapshot.stress * 100).toFixed(1)}% exceeds threshold ${(SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD * 100)}%`;
    
    return {
      action: 'DAMPEN_GAIN',
      reason,
      confidence: Math.min(1, (snapshot.stress - SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD) * 10 + 0.7),
      somaticState,
      witnessReceipt: null, // Witness receipt created by caller if needed
    };
  }
  
  // Rule 2: High entropy + many candidates → CLARIFY
  if (
    snapshot.entropy > SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD &&
    snapshot.candidates.length >= SX1_CONSTANTS.CANDIDATE_CLARIFY_THRESHOLD
  ) {
    const reason = `High entropy (${(snapshot.entropy * 100).toFixed(1)}%) with ${snapshot.candidates.length} candidates competing`;
    
    return {
      action: 'CLARIFY',
      reason,
      confidence: 0.7 + (snapshot.entropy - SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD) * 0.3,
      somaticState,
      witnessReceipt: null,
    };
  }
  
  // Rule 3: NO_MATCH + few candidates → ALLOW_MORE
  if (
    snapshot.routingStatus === 'NO_MATCH' &&
    snapshot.candidates.length < SX1_CONSTANTS.CANDIDATE_ALLOW_MORE_THRESHOLD
  ) {
    const reason = `No match found with only ${snapshot.candidates.length} candidate(s) available`;
    
    return {
      action: 'ALLOW_MORE',
      reason,
      confidence: 0.8,
      somaticState,
      witnessReceipt: null,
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

// =============================================================================
// STATE ACCESSORS
// =============================================================================

/**
 * getLastSomaticState - Get the most recent somatic state
 */
export function getLastSomaticState(): SomaticState | null {
  return lastSomaticState;
}

/**
 * resetFeedbackState - Reset internal state (for testing)
 */
export function resetFeedbackState(): void {
  lastSomaticState = null;
  lastFeedbackTimestamp = 0;
}
