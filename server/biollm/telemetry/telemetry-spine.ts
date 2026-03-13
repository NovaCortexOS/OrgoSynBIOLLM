/**
 * TELEMETRY SPINE — Central Coordination Module
 * 
 * The autonomic nervous system of the BioLLM organism.
 * 
 * TelemetrySpine coordinates:
 * - Event Store (GTE collection and query)
 * - Fluorescent Tracker (gene expression monitoring)
 * - Telemetry Adapter Layer (metrics → homeostasis signals)
 * - WebSocket broadcasting (real-time UI updates)
 * - Anomaly detection
 * 
 * The Telemetry Spine OBSERVES and REPORTS.
 * It does NOT enforce, govern, or render verdicts.
 */

import {
  GTEEvent,
  GTECategory,
  GTESeverity,
  HomeostasisPacket,
  MeshMetrics,
  Anomaly,
  FluorescentProbe,
  NavigationLogEntry,
  LorenzTelemetry,
  WORMReceipt,
  TelemetrySSEEvent,
  MoodStateTelemetry,
} from './types';
import { EpochMs, GeneId, ProteinId, LorenzState } from './organism-types';

// Import sub-modules
import {
  initEventStore,
  storeEvent,
  queryEvents,
  getRecentEvents,
  getStats,
  getNodeStats,
  getErrorRate,
  shutdownEventStore,
  resetEventStore,
  EventQueryFilters,
} from './event-store';

import {
  updateProbeIntensity,
  getActiveProbes,
  getActivelyExpressingProbes,
  getChromosomeVisualization,
  getAllChromosomesVisualization,
  initializeStandardProbes,
  initializeStandardLoci,
  analyzeExpressionTrend,
  resetFluorescentTracker,
} from './fluorescent-tracker';

import {
  initTAL,
  computeHomeostasisPacket,
  getCurrentPacket,
  getPacketHistory,
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
  detectAnomalies,
  checkLorenzBounds,
  updateNodeHealth,
  getNodeHealth,
  getAllNodeHealth,
  computeMeshMetricsFromHealth,
  resetTAL,
  TALConfig,
} from './telemetry-adapter';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface TelemetrySpineConfig {
  /** Event store configuration */
  eventStore?: {
    maxEvents?: number;
    retentionHours?: number;
    cleanupIntervalMs?: number;
  };
  
  /** TAL configuration */
  tal?: Partial<TALConfig>;
  
  /** Homeostasis update interval (ms) */
  homeostasisIntervalMs?: number;
  
  /** Enable standard probes on init */
  initializeStandardProbes?: boolean;
}

const DEFAULT_CONFIG: Required<TelemetrySpineConfig> = {
  eventStore: {
    maxEvents: 10000,
    retentionHours: 24,
    cleanupIntervalMs: 60000,
  },
  tal: {},
  homeostasisIntervalMs: 5000,
  initializeStandardProbes: true,
};

// =============================================================================
// STATE
// =============================================================================

let isInitialized = false;
let homeostasisTimer: ReturnType<typeof setInterval> | null = null;

/** Subscribers for real-time events */
type EventCallback = (event: TelemetrySSEEvent) => void;
const subscribers: Set<EventCallback> = new Set();

/** Navigation log */
const navigationLog: NavigationLogEntry[] = [];
const MAX_NAVIGATION_LOG = 500;

/** WORM receipt cache (for quick access) */
const wormReceiptCache: WORMReceipt[] = [];
const MAX_WORM_CACHE = 100;

/** Current Lorenz telemetry */
let currentLorenzTelemetry: LorenzTelemetry | null = null;

/** Current mesh metrics */
let currentMeshMetrics: MeshMetrics | null = null;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the Telemetry Spine
 */
export function initTelemetrySpine(userConfig?: TelemetrySpineConfig): void {
  const config = { ...DEFAULT_CONFIG, ...userConfig };
  
  console.log('[TelemetrySpine] Initializing...');
  
  // Initialize sub-modules
  initEventStore(config.eventStore);
  initTAL(config.tal);
  
  // Initialize standard probes and loci
  if (config.initializeStandardProbes) {
    initializeStandardProbes();
    initializeStandardLoci();
  }
  
  // Start homeostasis loop
  if (homeostasisTimer) {
    clearInterval(homeostasisTimer);
  }
  homeostasisTimer = setInterval(updateHomeostasis, config.homeostasisIntervalMs);
  
  isInitialized = true;
  
  // Emit lifecycle event
  emitLifecycleEvent('TELEMETRY_SPINE_INITIALIZED', {
    config: config,
    probeCount: getActiveProbes().length,
  });
  
  console.log('[TelemetrySpine] Initialized');
}

/**
 * Shutdown the Telemetry Spine
 */
export function shutdownTelemetrySpine(): void {
  console.log('[TelemetrySpine] Shutting down...');
  
  if (homeostasisTimer) {
    clearInterval(homeostasisTimer);
    homeostasisTimer = null;
  }
  
  shutdownEventStore();
  
  isInitialized = false;
  
  console.log('[TelemetrySpine] Shutdown complete');
}

/**
 * Reset all telemetry state
 */
export function resetTelemetrySpine(): void {
  resetEventStore();
  resetFluorescentTracker();
  resetTAL();
  
  navigationLog.length = 0;
  wormReceiptCache.length = 0;
  currentLorenzTelemetry = null;
  currentMeshMetrics = null;
  
  subscribers.clear();
}

// =============================================================================
// EVENT EMISSION HELPERS
// =============================================================================

/**
 * Emit a lifecycle event
 */
export function emitLifecycleEvent(
  eventType: string,
  payload?: Record<string, unknown>
): GTEEvent {
  return emitEvent({
    eventType,
    category: 'LIFECYCLE',
    severity: 'INFO',
    message: eventType,
    payload,
  });
}

/**
 * Emit a governance event
 */
export function emitGovernanceEvent(
  eventType: string,
  message: string,
  payload?: Record<string, unknown>,
  options?: {
    severity?: GTESeverity;
    constitutionalRelevance?: boolean;
    policyViolation?: boolean;
  }
): GTEEvent {
  return emitEvent({
    eventType,
    category: 'GOVERNANCE',
    severity: options?.severity ?? 'INFO',
    message,
    payload,
    constitutionalRelevance: options?.constitutionalRelevance ?? true,
    policyViolation: options?.policyViolation,
  });
}

/**
 * Emit a cognition event
 */
export function emitCognitionEvent(
  eventType: string,
  message: string,
  payload?: Record<string, unknown>
): GTEEvent {
  return emitEvent({
    eventType,
    category: 'COGNITION',
    severity: 'INFO',
    message,
    payload,
  });
}

/**
 * Emit a security event
 */
export function emitSecurityEvent(
  eventType: string,
  message: string,
  severity: GTESeverity = 'WARNING',
  payload?: Record<string, unknown>
): GTEEvent {
  return emitEvent({
    eventType,
    category: 'SECURITY',
    severity,
    message,
    payload,
    constitutionalRelevance: severity === 'ERROR' || severity === 'CRITICAL',
  });
}

/**
 * Emit a performance event
 */
export function emitPerformanceEvent(
  eventType: string,
  message: string,
  payload?: Record<string, unknown>
): GTEEvent {
  return emitEvent({
    eventType,
    category: 'PERFORMANCE',
    severity: 'INFO',
    message,
    payload,
  });
}

/**
 * Emit a raw event
 */
export function emitEvent(event: {
  eventType: string;
  category: GTECategory;
  severity: GTESeverity;
  message: string;
  nodeId?: string;
  nodeType?: string;
  payload?: Record<string, unknown>;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  constitutionalRelevance?: boolean;
  policyViolation?: boolean;
  tags?: string[];
}): GTEEvent {
  const gteEvent = storeEvent({
    nodeId: event.nodeId ?? 'ORGANISM',
    nodeType: event.nodeType ?? 'cognitive',
    eventType: event.eventType,
    category: event.category,
    severity: event.severity,
    message: event.message,
    payload: event.payload,
    traceId: event.traceId,
    spanId: event.spanId,
    parentSpanId: event.parentSpanId,
    constitutionalRelevance: event.constitutionalRelevance,
    policyViolation: event.policyViolation,
    timestamp: Date.now(),
    tags: event.tags,
  });
  
  // Broadcast to subscribers
  broadcast({ type: 'organism_state', state: event.eventType, timestamp: Date.now() });
  
  return gteEvent;
}

// =============================================================================
// SPECIFIC EVENT EMITTERS
// =============================================================================

/**
 * Record protein crystallization
 */
export function recordProteinCrystallization(
  proteinId: ProteinId,
  geneId: GeneId,
  details?: Record<string, unknown>
): void {
  emitCognitionEvent('PROTEIN_CRYSTALLIZED', `Protein ${proteinId} crystallized from ${geneId}`, {
    proteinId,
    geneId,
    ...details,
  });
  
  // Update fluorescent probe
  updateProbeIntensity(geneId, 1.0);
  
  // Broadcast
  broadcast({ type: 'protein_crystallized', proteinId, geneId });
}

/**
 * Record E2 validation
 */
export function recordE2Validation(
  proteinId: ProteinId,
  passed: boolean,
  violations?: string[]
): void {
  if (passed) {
    emitGovernanceEvent('E2_VALIDATION_PASSED', `Protein ${proteinId} passed E2 validation`, {
      proteinId,
    });
  } else {
    emitGovernanceEvent(
      'E2_VALIDATION_FAILED',
      `Protein ${proteinId} failed E2 validation: ${violations?.join(', ')}`,
      { proteinId, violations },
      { severity: 'WARNING', policyViolation: true }
    );
  }
  
  // Update fluorescent probe
  updateProbeIntensity('GENE_E2_CONSTITUTIONAL', passed ? 0.3 : 1.0);
}

/**
 * Record WORM receipt
 */
export function recordWORMReceipt(receipt: WORMReceipt): void {
  emitGovernanceEvent('WORM_RECEIPT_EMITTED', `WORM receipt: ${receipt.eventType}`, {
    receiptId: receipt.receiptId,
    tier: receipt.tier,
    eventType: receipt.eventType,
    isViolation: receipt.isViolation,
  });
  
  // Cache receipt
  wormReceiptCache.push(receipt);
  if (wormReceiptCache.length > MAX_WORM_CACHE) {
    wormReceiptCache.shift();
  }
  
  // Update fluorescent probe
  updateProbeIntensity('GENE_WORM_STORE', 0.8);
  
  // Broadcast
  broadcast({ type: 'worm_receipt', receipt });
}

/**
 * Record navigation query
 */
export function recordNavigationQuery(entry: NavigationLogEntry): void {
  navigationLog.push(entry);
  if (navigationLog.length > MAX_NAVIGATION_LOG) {
    navigationLog.shift();
  }
  
  emitCognitionEvent('NAVIGATION_QUERY', `Query navigated to ${entry.centerAddress}`, {
    query: entry.query,
    address: entry.centerAddress,
    entropy: entry.entropy,
    atpConsumed: entry.atpConsumed,
  });
  
  // Broadcast
  broadcast({ type: 'navigation_query', entry });
}

/**
 * Record Lorenz state update
 */
export function recordLorenzStep(
  state: LorenzState,
  params: { sigma: number; rho: number; beta: number }
): void {
  // Compute telemetry
  const distanceFromCenter = Math.sqrt(
    state.x * state.x + state.y * state.y + (state.z - params.rho + 1) * (state.z - params.rho + 1)
  );
  
  const energy = Math.sqrt(state.x * state.x + state.y * state.y + state.z * state.z);
  
  currentLorenzTelemetry = {
    state,
    parameters: params,
    withinBounds: Math.abs(state.x) < 30 && Math.abs(state.y) < 30 && state.z > 0 && state.z < 50,
    distanceFromCenter,
    currentWing: state.x > 0 ? 'positive' : state.x < 0 ? 'negative' : 'transition',
    energy,
    stepsSinceSwitch: 0,
  };
  
  // Update fluorescent probe
  updateProbeIntensity('GENE_LORENZ_CORE', Math.min(1.0, energy / 50));
  
  // Check for anomalies
  const driftAnomaly = checkLorenzBounds(state);
  if (driftAnomaly) {
    emitEvent({
      eventType: 'LORENZ_DRIFT_DETECTED',
      category: 'PERFORMANCE',
      severity: 'WARNING',
      message: driftAnomaly.message,
      payload: driftAnomaly.metrics,
    });
  }
  
  // Broadcast
  broadcast({ type: 'lorenz_step', state: currentLorenzTelemetry });
}

/**
 * Record gene expression change
 */
export function recordGeneExpression(geneId: GeneId, intensity: number): void {
  updateProbeIntensity(geneId, intensity);
  
  emitCognitionEvent('GENE_EXPRESSION', `Gene ${geneId} expression: ${(intensity * 100).toFixed(1)}%`, {
    geneId,
    intensity,
  });
  
  // Broadcast
  broadcast({ type: 'gene_expression', geneId, intensity });
}

// =============================================================================
// MOOD STATE TELEMETRY
// =============================================================================

let currentMoodState: MoodStateTelemetry | null = null;

/**
 * Compute circadian phase from current time
 */
function computeCircadianPhase(): number {
  const now = new Date();
  const hours = now.getHours() + now.getMinutes() / 60;
  const phase = (hours / 24) * 2 * Math.PI;
  return Math.sin(phase);
}

/**
 * Compute mood state from accumulated Berry phase and temporal seed
 */
export function computeMoodState(
  accumulatedBerryPhase: number,
  temporalSeed: number
): MoodStateTelemetry {
  const now = new Date();
  const hourOfDay = now.getHours() + now.getMinutes() / 60;
  const circadianPhase = computeCircadianPhase();
  
  const arousal = circadianPhase;
  const valence = Math.sin(accumulatedBerryPhase) * 0.5;
  const focus = Math.abs(Math.cos(accumulatedBerryPhase));
  
  return {
    circadianPhase,
    hourOfDay,
    accumulatedBerryPhase,
    temporalSeed,
    timestamp: Date.now() as EpochMs,
    moodVector: { arousal, valence, focus },
  };
}

/**
 * Record and broadcast mood state update
 */
export function recordMoodState(
  accumulatedBerryPhase: number,
  temporalSeed: number
): void {
  currentMoodState = computeMoodState(accumulatedBerryPhase, temporalSeed);
  
  emitEvent({
    eventType: 'MOOD_STATE_UPDATE',
    category: 'COGNITION',
    severity: 'INFO',
    message: `Mood update: arousal=${currentMoodState.moodVector.arousal.toFixed(2)}, valence=${currentMoodState.moodVector.valence.toFixed(2)}`,
    payload: {
      circadianPhase: currentMoodState.circadianPhase,
      accumulatedBerryPhase: currentMoodState.accumulatedBerryPhase,
      moodVector: currentMoodState.moodVector,
    },
  });
  
  broadcast({ type: 'mood_state', mood: currentMoodState });
}

/**
 * Get current mood state
 */
export function getCurrentMoodState(): MoodStateTelemetry | null {
  return currentMoodState;
}

// =============================================================================
// HOMEOSTASIS LOOP
// =============================================================================

/**
 * Update homeostasis (called periodically)
 */
function updateHomeostasis(): void {
  // Compute mesh metrics
  const healthMetrics = computeMeshMetricsFromHealth();
  const eventStats = getStats();
  
  currentMeshMetrics = {
    timestamp: Date.now(),
    totalNodes: healthMetrics.totalNodes ?? 1,
    healthyNodes: healthMetrics.healthyNodes ?? 1,
    degradedNodes: healthMetrics.degradedNodes ?? 0,
    offlineNodes: healthMetrics.offlineNodes ?? 0,
    totalEvents: eventStats.totalEvents,
    eventsLast5Min: eventStats.totalEvents,
    eventsLast1Hr: eventStats.totalEvents,
    totalErrors: eventStats.eventsBySeverity.ERROR + eventStats.eventsBySeverity.CRITICAL,
    errorsLast5Min: eventStats.eventsBySeverity.ERROR,
    totalAtp: healthMetrics.totalAtp ?? 100,
    usedAtp: healthMetrics.usedAtp ?? 0,
    avgSScore: healthMetrics.avgSScore ?? 100,
    avgLatency: healthMetrics.avgLatency ?? 0,
    anomalyCount: 0,
    constitutionalEvents: eventStats.constitutionalEvents,
    policyViolations: eventStats.policyViolations,
  };
  
  // Compute homeostasis packet
  const packet = computeHomeostasisPacket(currentMeshMetrics);
  
  // Detect anomalies
  const anomalies = detectAnomalies(currentMeshMetrics);
  currentMeshMetrics.anomalyCount = anomalies.length;
  
  // Emit anomaly events
  for (const anomaly of anomalies) {
    emitEvent({
      eventType: `ANOMALY_${anomaly.type}`,
      category: 'PERFORMANCE',
      severity: anomaly.severity,
      message: anomaly.message,
      nodeId: anomaly.nodeId,
      payload: anomaly.metrics,
    });
    
    broadcast({ type: 'anomaly_detected', anomaly });
  }
  
  // Broadcast homeostasis packet
  broadcast({ type: 'homeostasis', packet });
  
  // Broadcast mesh metrics
  broadcast({ type: 'mesh_metrics', metrics: currentMeshMetrics });
}

// =============================================================================
// SUBSCRIPTION & BROADCASTING
// =============================================================================

/**
 * Subscribe to telemetry events
 */
export function subscribe(callback: EventCallback): () => void {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}

/**
 * Broadcast event to all subscribers
 */
function broadcast(event: TelemetrySSEEvent): void {
  for (const callback of subscribers) {
    try {
      callback(event);
    } catch (error) {
      console.error('[TelemetrySpine] Subscriber error:', error);
    }
  }
}

/**
 * Get subscriber count
 */
export function getSubscriberCount(): number {
  return subscribers.size;
}

// =============================================================================
// QUERY FUNCTIONS
// =============================================================================

/**
 * Query events
 */
export function queryGTEEvents(filters: EventQueryFilters): GTEEvent[] {
  return queryEvents(filters);
}

/**
 * Get recent events
 */
export function getRecentGTEEvents(limit: number = 100): GTEEvent[] {
  return getRecentEvents(limit);
}

/**
 * Get event statistics
 */
export function getEventStats() {
  return getStats();
}

/**
 * Get statistics for a specific node
 */
export function getNodeEventStats(nodeId: string) {
  return getNodeStats(nodeId);
}

/**
 * Get current homeostasis packet
 */
export function getHomeostasisPacket(): HomeostasisPacket | null {
  return getCurrentPacket();
}

/**
 * Get homeostasis history
 */
export function getHomeostasisHistory(): HomeostasisPacket[] {
  return getPacketHistory();
}

/**
 * Get current mesh metrics
 */
export function getMeshMetrics(): MeshMetrics | null {
  return currentMeshMetrics;
}

/**
 * Get current Lorenz telemetry
 */
export function getLorenzTelemetry(): LorenzTelemetry | null {
  return currentLorenzTelemetry;
}

/**
 * Get navigation log
 */
export function getNavigationLog(limit?: number): NavigationLogEntry[] {
  return limit ? navigationLog.slice(-limit) : [...navigationLog];
}

/**
 * Get navigation statistics
 */
export function getNavigationStats() {
  if (navigationLog.length === 0) {
    return {
      totalQueries: 0,
      avgEntropy: 0,
      avgAtpConsumed: 0,
      avgNeighborCount: 0,
    };
  }
  
  const total = navigationLog.length;
  const avgEntropy = navigationLog.reduce((sum, e) => sum + e.entropy, 0) / total;
  const avgAtp = navigationLog.reduce((sum, e) => sum + e.atpConsumed, 0) / total;
  const avgNeighbors = navigationLog.reduce((sum, e) => sum + e.neighborCount, 0) / total;
  
  return {
    totalQueries: total,
    avgEntropy,
    avgAtpConsumed: avgAtp,
    avgNeighborCount: avgNeighbors,
  };
}

/**
 * Get WORM receipt cache
 */
export function getWORMReceipts(limit?: number): WORMReceipt[] {
  return limit ? wormReceiptCache.slice(-limit) : [...wormReceiptCache];
}

/**
 * Get fluorescent probes
 */
export function getProbes(): FluorescentProbe[] {
  return getActiveProbes();
}

/**
 * Get chromosome visualization
 */
export { getChromosomeVisualization, getAllChromosomesVisualization };

/**
 * Get expression trend for a gene
 */
export { analyzeExpressionTrend };

// =============================================================================
// PHYSICS MODULATION EXPORTS
// =============================================================================

export {
  computeModulatedLorenzParams,
  computeModulatedResistance,
  computeModulatedCurvatureThreshold,
  computeModulatedE2Strictness,
};

// =============================================================================
// NODE HEALTH EXPORTS
// =============================================================================

export {
  updateNodeHealth,
  getNodeHealth,
  getAllNodeHealth,
};

// =============================================================================
// STATUS
// =============================================================================

/**
 * Get comprehensive telemetry status
 */
export function getTelemetryStatus() {
  const eventStats = getStats();
  
  return {
    initialized: isInitialized,
    eventStore: {
      totalEvents: eventStats.totalEvents,
      constitutionalEvents: eventStats.constitutionalEvents,
      policyViolations: eventStats.policyViolations,
    },
    probes: {
      count: getActiveProbes().length,
      activelyExpressing: getActivelyExpressingProbes().length,
    },
    homeostasis: getCurrentPacket(),
    meshMetrics: currentMeshMetrics,
    lorenzTelemetry: currentLorenzTelemetry,
    navigationLog: {
      entries: navigationLog.length,
      stats: getNavigationStats(),
    },
    wormReceipts: wormReceiptCache.length,
    subscribers: subscribers.size,
  };
}

/**
 * Check if telemetry spine is initialized
 */
export function isSpineInitialized(): boolean {
  return isInitialized;
}
