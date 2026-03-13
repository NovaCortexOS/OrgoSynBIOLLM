/**
 * ORGANISM INTEGRATION — Telemetry Spine Integration
 * 
 * This module integrates the Telemetry Spine into the BioLLM organism.
 * It provides hooks for the organism to emit events and receive
 * homeostasis feedback.
 * 
 * The integration follows the closed physiological loop:
 * 
 * 1. BioLLM generates cognitive activity
 * 2. Cognitive activity emits GTE events
 * 3. TelemetrySpine aggregates events, detects anomalies
 * 4. TAL converts metrics to HomeostasisPacket
 * 5. HomeostasisPacket modulates Lorenz/Curvature/Metabolic parameters
 * 6. Modified physics shapes next cognitive cycle
 * 7. REPEAT
 */

import {
  // Initialization
  initTelemetrySpine,
  shutdownTelemetrySpine,
  isSpineInitialized,
  
  // Event emission
  emitLifecycleEvent,
  emitGovernanceEvent,
  emitCognitionEvent,
  emitSecurityEvent,
  recordProteinCrystallization,
  recordE2Validation,
  recordWORMReceipt,
  recordNavigationQuery,
  recordLorenzStep,
  recordGeneExpression,
  
  // Subscription
  subscribe,
  
  // Queries
  getHomeostasisPacket,
  getLorenzTelemetry,
  getMeshMetrics,
  getTelemetryStatus,
  getProbes,
  getChromosomeVisualization,
  getAllChromosomesVisualization,
  getNavigationLog,
  getNavigationStats,
  getWORMReceipts,
  queryGTEEvents,
  getRecentGTEEvents,
  
  // Physics modulation
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
  
  // Node health
  updateNodeHealth,
} from './telemetry-spine';

import type {
  HomeostasisPacket,
  TelemetrySSEEvent,
  NavigationLogEntry,
  WORMReceipt,
} from './types';

import type { LorenzState } from './organism-types';

// =============================================================================
// ORGANISM HOOKS — Called by organism during lifecycle
// =============================================================================

/**
 * Initialize telemetry during organism boot
 * Called in Stage 1 of boot sequence
 */
export function initOrganismTelemetry(): void {
  if (isSpineInitialized()) {
    console.log('[OrganismIntegration] Telemetry already initialized');
    return;
  }
  
  initTelemetrySpine({
    homeostasisIntervalMs: 5000,
    initializeStandardProbes: true,
    eventStore: {
      maxEvents: 10000,
      retentionHours: 24,
    },
  });
  
  emitLifecycleEvent('ORGANISM_TELEMETRY_INITIALIZED');
}

/**
 * Shutdown telemetry during organism shutdown
 */
export function shutdownOrganismTelemetry(): void {
  emitLifecycleEvent('ORGANISM_TELEMETRY_SHUTTING_DOWN');
  shutdownTelemetrySpine();
}

// =============================================================================
// BOOT STAGE HOOKS
// =============================================================================

/**
 * Called when genome is loaded (Stage 1)
 */
export function onGenomeLoaded(stats: {
  codons: number;
  operators: number;
  modifiers: number;
  promoters: number;
}): void {
  emitLifecycleEvent('GENOME_LOADED', stats);
  recordGeneExpression('GENE_INTEGRITY_CHECK', 0.5);
}

/**
 * Called when chromatin is activated (Stage 2)
 */
export function onChromatinActivated(silencedGenes: string[]): void {
  emitLifecycleEvent('CHROMATIN_ACTIVATED', {
    silencedGenes,
    constitutionalProtection: true,
  });
}

/**
 * Called when transcription begins (Stage 3)
 */
export function onTranscriptionStarted(geneId: string): void {
  emitCognitionEvent('TRANSCRIPTION_STARTED', `Transcribing ${geneId}`, { geneId });
  recordGeneExpression(geneId, 0.7);
}

/**
 * Called when transcription completes
 */
export function onTranscriptionCompleted(geneId: string, codons: number): void {
  emitCognitionEvent('TRANSCRIPTION_COMPLETED', `Transcribed ${geneId} (${codons} codons)`, {
    geneId,
    codons,
  });
  recordGeneExpression(geneId, 0.3);
}

/**
 * Called when protein folding begins (Stage 4)
 */
export function onProteinFoldingStarted(proteinId: string, geneId: string): void {
  emitCognitionEvent('PROTEIN_FOLDING_STARTED', `Folding protein from ${geneId}`, {
    proteinId,
    geneId,
  });
  recordGeneExpression('GENE_LOGIC_PROTEIN_FOLD', 0.8);
}

/**
 * Called when protein crystallizes successfully
 */
export function onProteinCrystallized(
  proteinId: string,
  geneId: string,
  operators: number,
  energy: number
): void {
  recordProteinCrystallization(proteinId, geneId, {
    operators,
    energy,
  });
  recordGeneExpression('GENE_LOGIC_PROTEIN_FOLD', 0.2);
}

/**
 * Called when protein fails to fold
 */
export function onProteinMisfolded(proteinId: string, geneId: string, reason: string): void {
  emitCognitionEvent('PROTEIN_MISFOLDED', `Protein ${proteinId} misfolded: ${reason}`, {
    proteinId,
    geneId,
    reason,
  });
}

/**
 * Called when navigation engine initializes (Stage 5)
 */
export function onNavigationInitialized(lorenzState: LorenzState): void {
  emitLifecycleEvent('NAVIGATION_INITIALIZED', {
    x: lorenzState.x,
    y: lorenzState.y,
    z: lorenzState.z,
  });
  
  recordLorenzStep(lorenzState, { sigma: 10, rho: 28, beta: 8/3 });
}

/**
 * Called when organism enters LIVE state (Stage 6)
 */
export function onOrganismLive(stats: {
  proteinsAvailable: number;
  atpBudget: number;
}): void {
  emitLifecycleEvent('ORGANISM_LIVE', stats);
  
  // Update node health
  updateNodeHealth('ORGANISM', {
    atpUsage: 0,
    sScore: 100,
    latency: 0,
    errorRate: 0,
  });
}

// =============================================================================
// CSN INTEGRATION HOOKS
// =============================================================================

/**
 * Called when CSN-1 emits a WORM receipt
 */
export function onWORMReceiptEmitted(
  receiptId: string,
  prevHash: string,
  hash: string,
  tier: 'TIER_I' | 'TIER_II' | 'TIER_III' | 'SACRED',
  eventType: string,
  subsystem: string,
  data: Record<string, unknown>,
  isViolation: boolean = false
): void {
  const receipt: WORMReceipt = {
    receiptId,
    prevHash,
    hash,
    tier,
    eventType,
    subsystem,
    data,
    timestamp: Date.now(),
    isViolation,
  };
  
  recordWORMReceipt(receipt);
}

/**
 * Called when E1 validation occurs
 */
export function onE1Validation(
  proteinId: string,
  score: number,
  passed: boolean
): void {
  emitGovernanceEvent(
    passed ? 'E1_VALIDATION_PASSED' : 'E1_VALIDATION_FAILED',
    `E1 validation for ${proteinId}: score ${score}`,
    { proteinId, score, passed },
    { severity: passed ? 'INFO' : 'WARNING' }
  );
}

/**
 * Called when E2 validation occurs
 */
export function onE2Validation(
  proteinId: string,
  passed: boolean,
  violations?: string[]
): void {
  recordE2Validation(proteinId, passed, violations);
}

/**
 * Called when CSN-2 gate check occurs
 */
export function onGateCheck(
  operation: string,
  granted: boolean,
  reason?: string
): void {
  if (granted) {
    emitSecurityEvent('GATE_PASSED', `Gate passed: ${operation}`, 'INFO', { operation });
  } else {
    emitSecurityEvent('GATE_DENIED', `Gate denied: ${operation} - ${reason}`, 'WARNING', {
      operation,
      reason,
    });
  }
  
  recordGeneExpression('GENE_POLYMERASE_GATE', granted ? 0.3 : 0.9);
}

/**
 * Called when CSN-3 cascade is triggered
 */
export function onCascadeTriggered(
  cascadeType: string,
  source: string,
  severity: 'WARNING' | 'ERROR' | 'CRITICAL'
): void {
  emitSecurityEvent('CASCADE_TRIGGERED', `Cascade ${cascadeType} from ${source}`, severity, {
    cascadeType,
    source,
  });
  
  recordGeneExpression('GENE_IMMUNE_SCAN', 1.0);
}

// =============================================================================
// NAVIGATION HOOKS
// =============================================================================

/**
 * Called when a navigation query is processed
 */
export function onNavigationQuery(
  query: string,
  address: string,
  coords: { u: number; v: number; w?: number },
  probability: number,
  entropy: number,
  neighbors: number,
  atpConsumed: number,
  lorenzState: LorenzState
): void {
  const entry: NavigationLogEntry = {
    query,
    centerAddress: address,
    centerU: coords.u,
    centerV: coords.v,
    centerW: coords.w,
    centerProbability: probability,
    entropy,
    neighborCount: neighbors,
    hasSignificantNeighbors: neighbors > 0,
    topAddresses: [{ address, probability }],
    lorenzState,
    atpConsumed,
    timestamp: Date.now(),
  };
  
  recordNavigationQuery(entry);
}

/**
 * Called on each Lorenz step
 */
export function onLorenzStep(
  state: LorenzState,
  params: { sigma: number; rho: number; beta: number }
): void {
  recordLorenzStep(state, params);
}

// =============================================================================
// HOMEOSTASIS FEEDBACK — Physics Modulation
// =============================================================================

/**
 * Get modulated Lorenz parameters based on current homeostasis
 */
export function getModulatedLorenzParams(): {
  sigma: number;
  rho: number;
  beta: number;
  dt: number;
} | null {
  const packet = getHomeostasisPacket();
  if (!packet) return null;
  
  return computeModulatedLorenzParams(packet);
}

/**
 * Get modulated resistance tensor based on current homeostasis
 */
export function getModulatedResistance(): {
  ru: number;
  rv: number;
  rw: number;
  conditionNumber: number;
} | null {
  const packet = getHomeostasisPacket();
  if (!packet) return null;
  
  return computeModulatedResistance(packet);
}

/**
 * Get modulated curvature threshold based on current homeostasis
 */
export function getModulatedCurvatureThreshold(): number | null {
  const packet = getHomeostasisPacket();
  if (!packet) return null;
  
  return computeModulatedCurvatureThreshold(packet);
}

/**
 * Get modulated E2 strictness based on current homeostasis
 */
export function getModulatedE2Strictness(): number | null {
  const packet = getHomeostasisPacket();
  if (!packet) return null;
  
  return computeModulatedE2Strictness(packet);
}

// =============================================================================
// REAL-TIME SUBSCRIPTION
// =============================================================================

/**
 * Subscribe to homeostasis updates
 */
export function subscribeToHomeostasis(
  callback: (packet: HomeostasisPacket) => void
): () => void {
  return subscribe(event => {
    if (event.type === 'homeostasis') {
      callback(event.packet);
    }
  });
}

/**
 * Subscribe to all telemetry events
 */
export function subscribeToTelemetry(
  callback: (event: TelemetrySSEEvent) => void
): () => void {
  return subscribe(callback);
}

// =============================================================================
// STATUS QUERIES
// =============================================================================

/**
 * Get current organism telemetry status
 */
export function getOrganismTelemetryStatus() {
  return {
    ...getTelemetryStatus(),
    lorenz: getLorenzTelemetry(),
    mesh: getMeshMetrics(),
    homeostasis: getHomeostasisPacket(),
  };
}

// =============================================================================
// RE-EXPORTS FOR CONVENIENCE
// =============================================================================

export {
  // From telemetry module
  subscribe,
  getHomeostasisPacket,
  getLorenzTelemetry,
  getMeshMetrics,
  getProbes,
  getChromosomeVisualization,
  getAllChromosomesVisualization,
  getNavigationLog,
  getNavigationStats,
  getWORMReceipts,
  queryGTEEvents,
  getRecentGTEEvents,
};
