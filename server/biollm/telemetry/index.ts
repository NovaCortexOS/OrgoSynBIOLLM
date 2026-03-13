/**
 * TELEMETRY SPINE — Module Index
 * 
 * The autonomic nervous system of the BioLLM organism.
 * 
 * This module provides:
 * - GTE Event collection and querying
 * - Fluorescent probes for gene expression monitoring
 * - Homeostasis packet generation (TAL)
 * - Physics modulation based on system health
 * - Real-time event broadcasting
 * - Anomaly detection
 * 
 * Key Principle:
 * TelemetrySpine observes and reports. It does NOT enforce, govern, or render verdicts.
 * 
 * Integration:
 * ```typescript
 * import { initTelemetrySpine, subscribe, recordProteinCrystallization } from './telemetry';
 * 
 * // Initialize on organism boot
 * initTelemetrySpine();
 * 
 * // Subscribe to real-time events
 * subscribe(event => {
 *   if (event.type === 'homeostasis') {
 *     // Modulate physics based on homeostasis packet
 *     const lorenzParams = computeModulatedLorenzParams(event.packet);
 *   }
 * });
 * 
 * // Record events
 * recordProteinCrystallization('PROT_001', 'GENE_LOGIC_PROTEIN_FOLD');
 * ```
 */

// =============================================================================
// TYPES
// =============================================================================

export type {
  GTEEvent,
  GTECategory,
  GTESeverity,
  FluorescentProbe,
  ProbeWavelength,
  ChromosomeId,
  GeneLocus,
  WORMReceipt,
  GovernanceTier,
  HomeostasisPacket,
  MeshMetrics,
  NodeHealth,
  NodeHealthStatus,
  Anomaly,
  AnomalyType,
  NavigationLogEntry,
  LorenzTelemetry,
  TelemetrySSEEvent,
  SubscriptionFilter,
} from './types';

export { PROBE_COLORS, CHROMOSOME_SUBSYSTEMS } from './types';

// =============================================================================
// ORGANISM TYPES (Re-exported for convenience)
// =============================================================================

export type {
  EpochMs,
  GeneId,
  ProteinId,
  ManifoldCoordinate,
  LorenzState,
  CurvatureSignature,
  ResistanceTensor,
  MetabolicCost,
} from './organism-types';

// =============================================================================
// MAIN SPINE FUNCTIONS
// =============================================================================

export {
  // Initialization
  initTelemetrySpine,
  shutdownTelemetrySpine,
  resetTelemetrySpine,
  isSpineInitialized,
  
  // Event Emission
  emitEvent,
  emitLifecycleEvent,
  emitGovernanceEvent,
  emitCognitionEvent,
  emitSecurityEvent,
  emitPerformanceEvent,
  
  // Specific Event Recorders
  recordProteinCrystallization,
  recordE2Validation,
  recordWORMReceipt,
  recordNavigationQuery,
  recordLorenzStep,
  recordGeneExpression,
  
  // Subscription
  subscribe,
  getSubscriberCount,
  
  // Query Functions
  queryGTEEvents,
  getRecentGTEEvents,
  getEventStats,
  getNodeEventStats,
  getHomeostasisPacket,
  getHomeostasisHistory,
  getMeshMetrics,
  getLorenzTelemetry,
  getNavigationLog,
  getNavigationStats,
  getWORMReceipts,
  getProbes,
  getChromosomeVisualization,
  getAllChromosomesVisualization,
  analyzeExpressionTrend,
  
  // Physics Modulation
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
  
  // Node Health
  updateNodeHealth,
  getNodeHealth,
  getAllNodeHealth,
  
  // Status
  getTelemetryStatus,
} from './telemetry-spine';

export type { TelemetrySpineConfig } from './telemetry-spine';

// =============================================================================
// EVENT STORE (for direct access if needed)
// =============================================================================

export {
  initEventStore,
  storeEvent,
  storeEvents,
  queryEvents,
  getRecentEvents,
  getStats as getEventStoreStats,
  getNodeStats as getEventStoreNodeStats,
  getErrorRate,
  getEventsInWindow,
  getTrace,
  shutdownEventStore,
  resetEventStore,
} from './event-store';

export type { EventStoreConfig, EventStoreStats, NodeStats, EventQueryFilters } from './event-store';

// =============================================================================
// FLUORESCENT TRACKER (for direct access if needed)
// =============================================================================

export {
  attachProbe,
  detachProbe,
  updateProbeIntensity,
  getProbe,
  getActiveProbes,
  getProbesBySubsystem,
  getActivelyExpressingProbes,
  registerGeneLocus,
  getGeneLocus,
  getGenesOnChromosome,
  findNearestGeneLocus,
  getGeneManifoldCoord,
  calculateGeneticDistance,
  initializeStandardProbes,
  initializeStandardLoci,
  getUnusualExpressions,
  resetFluorescentTracker,
  getProbeCount,
  getLocusCount,
} from './fluorescent-tracker';

export type { ChromosomeVisualization, ExpressionTrend } from './fluorescent-tracker';

// =============================================================================
// TELEMETRY ADAPTER LAYER (for direct access if needed)
// =============================================================================

export {
  initTAL,
  computeHomeostasisPacket as computePacket,
  getCurrentPacket,
  getPacketHistory,
  detectAnomalies,
  checkLorenzBounds,
  computeMeshMetricsFromHealth,
  resetTAL,
  getTALConfig,
} from './telemetry-adapter';

export type { TALConfig, ModulatedLorenzParams } from './telemetry-adapter';

// =============================================================================
// ORGANISM INTEGRATION (convenience re-exports)
// =============================================================================

export {
  initOrganismTelemetry,
  shutdownOrganismTelemetry,
  onGenomeLoaded,
  onChromatinActivated,
  onTranscriptionStarted,
  onTranscriptionCompleted,
  onProteinFoldingStarted,
  onProteinCrystallized,
  onProteinMisfolded,
  onNavigationInitialized,
  onOrganismLive,
  onWORMReceiptEmitted,
  onE1Validation,
  onE2Validation,
  onGateCheck,
  onCascadeTriggered,
  onNavigationQuery,
  onLorenzStep,
  getModulatedLorenzParams,
  getModulatedResistance,
  getModulatedCurvatureThreshold,
  getModulatedE2Strictness,
  subscribeToHomeostasis,
  subscribeToTelemetry,
  getOrganismTelemetryStatus,
} from './organism-integration';
