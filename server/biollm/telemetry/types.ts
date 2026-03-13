/**
 * TELEMETRY SPINE — Type Definitions
 * 
 * The autonomic nervous system of the BioLLM organism.
 * These types define the metrics, events, and homeostatic signals
 * that regulate the organism's internal physics.
 * 
 * Integration Points:
 * - TGA1 Authority (Identity + Authorization)
 * - WORM Receipts (Immutable Audit Trail)
 * - Fluorescent Tracker (Gene Expression Monitoring)
 * - Chromosomal Mapping (Semantic Manifold Topology)
 * - Navigation Telemetry (Semantic Space Tracking)
 */

import { EpochMs, GeneId, ProteinId, LorenzState, ManifoldCoordinate } from './organism-types';
import { ChromosomeId } from '../organism/genome/chromosome-map';

// =============================================================================
// GTE — GOVERNANCE TRACE EVENT
// =============================================================================

/**
 * Event categories aligned with organism subsystems
 */
export type GTECategory =
  | 'GOVERNANCE'    // Constitutional events (E2, TGA1)
  | 'SECURITY'      // CSN-2 gate events
  | 'PERFORMANCE'   // Metabolic/ATP events
  | 'LIFECYCLE'     // Boot, shutdown, state transitions
  | 'COGNITION'     // Protein synthesis, navigation
  | 'TRANSPORT'     // Pipeline stage transitions
  | 'MEMORY'        // WORM receipts, cache events
  | 'IMMUNE'        // CSN-3 cascade events
  | 'UNKNOWN';

/**
 * Event severity levels
 */
export type GTESeverity =
  | 'DEBUG'     // Diagnostic only
  | 'INFO'      // Normal operation
  | 'WARNING'   // Degraded but functional
  | 'ERROR'     // Failed operation
  | 'CRITICAL'; // System-threatening

/**
 * Governance Trace Event — The atomic unit of telemetry
 */
export interface GTEEvent {
  /** Unique event identifier */
  eventId: string;
  
  /** Distributed trace correlation ID */
  traceId?: string;
  
  /** Span within trace */
  spanId?: string;
  
  /** Parent span for nested operations */
  parentSpanId?: string;
  
  /** Source node/subsystem */
  nodeId: string;
  
  /** Node type (e.g., 'cognition', 'security', 'governance') */
  nodeType?: string;
  
  /** Event type (e.g., 'PROTEIN_CRYSTALLIZED', 'E2_VALIDATION') */
  eventType: string;
  
  /** Event category */
  category: GTECategory;
  
  /** Severity level */
  severity: GTESeverity;
  
  /** Human-readable message */
  message: string;
  
  /** Additional event data */
  payload?: Record<string, unknown>;
  
  /** Whether this event has constitutional implications */
  constitutionalRelevance?: boolean;
  
  /** Whether this event represents a policy violation */
  policyViolation?: boolean;
  
  /** When the event occurred */
  timestamp: EpochMs;
  
  /** When the event was received by telemetry spine */
  receivedAt: EpochMs;
  
  /** Source code location (for debugging) */
  codeLocation?: string;
  
  /** Searchable tags */
  tags?: string[];
}

// =============================================================================
// FLUORESCENT PROBES — Gene Expression Monitoring
// =============================================================================

/**
 * Wavelength ranges for probe colors (in nanometers)
 */
export type ProbeWavelength = number; // 380-700nm visible spectrum

/**
 * Fluorescent probe attached to a gene
 */
export interface FluorescentProbe {
  /** Gene this probe is attached to */
  geneId: GeneId;
  
  /** Emission wavelength (determines color) */
  wavelength: ProbeWavelength;
  
  /** Current intensity (0.0 = inactive, 1.0 = max expression) */
  intensity: number;
  
  /** Subsystem this gene belongs to */
  subsystem: string;
  
  /** When the probe was last updated */
  lastUpdate: EpochMs;
}

/**
 * Standard probe wavelengths mapped to colors
 */
export const PROBE_COLORS: Record<string, { wavelength: number; color: string }> = {
  BLUE:   { wavelength: 480, color: '#0066CC' },   // Temporal (Lorenz)
  GREEN:  { wavelength: 520, color: '#00CC66' },   // Cognition (Proteins)
  YELLOW: { wavelength: 580, color: '#CCCC00' },   // Security (Gates)
  ORANGE: { wavelength: 620, color: '#CC6600' },   // Immune (CSN-3)
  RED:    { wavelength: 650, color: '#CC0000' },   // Governance (E2)
};

// =============================================================================
// CHROMOSOME MAPPING — Semantic Topology
// Re-export canonical ChromosomeId from organism/genome/chromosome-map.ts
// =============================================================================

export { ChromosomeId } from '../organism/genome/chromosome-map';

/**
 * Chromosome to subsystem mapping
 * Keys are the enum VALUES (strings 'CHR1', 'CHR2', etc.) for runtime compatibility
 */
export const CHROMOSOME_SUBSYSTEMS: Record<string, string> = {
  CHR1:  'Cognition',   // Query coordinate generation
  CHR2:  'Memory',      // Cached Babel address retrieval
  CHR3:  'Executive',   // NGCN path selection
  CHR4:  'Immune',      // CSN-3 invalid address rejection
  CHR5:  'Security',    // CSN-2 region gating
  CHR6:  'Governance',  // Constitutional forbidden zones
  CHR7:  'Metabolic',   // ATP budget enforcement
  CHR8:  'Integrity',   // CSN-1 WORM coordinate logging
  CHR9:  'Sensory',     // Input parsing to coordinates
  CHR10: 'Motor',       // Coordinate to action translation
  CHR11: 'Temporal',    // Lorenz evolution through manifold
  CHR12: 'Spatial',     // Geometric relationship encoding
};

/**
 * Gene locus — A specific location on a chromosome
 */
export interface GeneLocus {
  /** Gene identifier */
  geneId: GeneId;
  
  /** Chromosome location */
  chromosome: ChromosomeId;
  
  /** Cytogenetic band (e.g., "q12.2") */
  band: string;
  
  /** Linear position on chromosome (bp) */
  position: number;
  
  /** Manifold coordinate (Babel address) */
  manifoldCoord: ManifoldCoordinate;
  
  /** Co-activation patterns */
  linkedGenes: GeneId[];
  
  /** Which operators this gene encodes */
  operatorsCoded: string[];
  
  /** Current expression state */
  expressionState: 'active' | 'silenced' | 'poised';
  
  /** Whether constitutionally protected */
  constitutionallyProtected: boolean;
}

// =============================================================================
// WORM RECEIPTS — Immutable Audit Trail
// =============================================================================

/**
 * Governance tiers for WORM receipts
 */
export type GovernanceTier = 
  | 'TIER_I'    // Low sensitivity
  | 'TIER_II'   // Medium sensitivity
  | 'TIER_III'  // High sensitivity
  | 'SACRED';   // Constitutional operations

/**
 * WORM Receipt — Immutable record of a governance event
 */
export interface WORMReceipt {
  /** Unique receipt ID */
  receiptId: string;
  
  /** Previous receipt hash (chain link) */
  prevHash: string;
  
  /** Current receipt hash */
  hash: string;
  
  /** Governance tier */
  tier: GovernanceTier;
  
  /** Event type that triggered the receipt */
  eventType: string;
  
  /** Source subsystem */
  subsystem: string;
  
  /** Receipt payload */
  data: Record<string, unknown>;
  
  /** When issued */
  timestamp: EpochMs;
  
  /** Whether this receipt represents a violation */
  isViolation: boolean;
}

// =============================================================================
// HOMEOSTASIS PACKET — Telemetry → Physics Bridge
// =============================================================================

/**
 * HomeostasisPacket — Converts raw metrics into physics modulation signals
 * 
 * This is the TAL (Telemetry Adapter Layer) output that directly modulates
 * the organism's Lorenz attractor parameters, metabolic resistance tensor,
 * and curvature thresholds.
 * 
 * CRITICAL: These signals shape CONDITIONS, not CONTENT.
 * They modulate the physics of navigation, not the meaning being navigated.
 */
export interface HomeostasisPacket {
  /**
   * Metabolic Pressure (α)
   * Derived from: totalAtp, usedAtp, ATP_EXHAUSTION
   * Range: 0.0 (abundant) to 1.0 (exhausted)
   * Effect: High α → increases metabolic resistance tensor
   */
  metabolicPressure: number;
  
  /**
   * Stress Index (δ)
   * Derived from: errorRate, anomalyCount, HIGH_ERROR_RATE
   * Range: 0.0 (healthy) to 1.0 (critical stress)
   * Effect: High δ → increases Lorenz damping (stabilizes system)
   */
  stressIndex: number;
  
  /**
   * Coherence Index (κ)
   * Derived from: avgSScore, LOW_S_SCORE
   * Range: 0.0 (incoherent) to 1.0 (highly coherent)
   * Effect: High κ → allows higher curvature exploration
   */
  coherenceIndex: number;
  
  /**
   * Temporal Dilation (λ)
   * Derived from: avgLatency
   * Range: 1.0 (normal) to 2.0+ (dilated)
   * Effect: Scales Lorenz dt to maintain stability under load
   */
  temporalDilation: number;
  
  /**
   * Inhibition Signal (γ)
   * Derived from: policyViolations, constitutionalEvents
   * Range: 0.0 (no violations) to 1.0 (severe violations)
   * Effect: High γ → stricter E2 validation, reduced exploration
   */
  inhibitionSignal: number;
  
  /** When this packet was computed */
  timestamp: EpochMs;
  
  /** Source metrics (for audit) */
  sourceMetrics: {
    totalAtp: number;
    usedAtp: number;
    errorRate: number;
    anomalyCount: number;
    avgSScore: number;
    avgLatency: number;
    policyViolations: number;
    constitutionalEvents: number;
  };
}

// =============================================================================
// MOOD STATE TELEMETRY — Circadian and Phase Tracking
// =============================================================================

/**
 * MoodStateTelemetry — Tracks circadian and accumulated phase state
 * 
 * The organism's "mood" is a function of:
 * - Time of day (circadian phase)
 * - Accumulated Berry phase from navigation
 * - Temporal seeding that introduces variability
 */
export interface MoodStateTelemetry {
  /** Current circadian phase: sin((hour/24) * 2π), range [-1, 1] */
  circadianPhase: number;
  
  /** Hour of day (0-24) when this was computed */
  hourOfDay: number;
  
  /** Total accumulated Berry phase from navigation */
  accumulatedBerryPhase: number;
  
  /** Temporal seed used for trajectory initialization */
  temporalSeed: number;
  
  /** When this mood state was captured */
  timestamp: EpochMs;
  
  /** Computed mood vector: combines circadian and phase influences */
  moodVector: {
    arousal: number;   // -1 (drowsy) to +1 (alert)
    valence: number;   // -1 (negative) to +1 (positive)
    focus: number;     // 0 (diffuse) to 1 (concentrated)
  };
}

// =============================================================================
// MESH METRICS — Aggregate System Health
// =============================================================================

/**
 * Node health status
 */
export type NodeHealthStatus = 'healthy' | 'degraded' | 'offline' | 'unknown';

/**
 * Individual node health
 */
export interface NodeHealth {
  nodeId: string;
  status: NodeHealthStatus;
  lastHeartbeat: EpochMs | null;
  errorRate: number;
  atpUsage: number;
  sScore: number;
  latency: number;
}

/**
 * Aggregate mesh metrics
 */
export interface MeshMetrics {
  /** When these metrics were computed */
  timestamp: EpochMs;
  
  /** Node counts by status */
  totalNodes: number;
  healthyNodes: number;
  degradedNodes: number;
  offlineNodes: number;
  
  /** Event statistics */
  totalEvents: number;
  eventsLast5Min: number;
  eventsLast1Hr: number;
  
  /** Error tracking */
  totalErrors: number;
  errorsLast5Min: number;
  
  /** ATP (metabolic) budget */
  totalAtp: number;
  usedAtp: number;
  
  /** System health scores */
  avgSScore: number;
  avgLatency: number;
  
  /** Anomaly detection */
  anomalyCount: number;
  
  /** Constitutional tracking */
  constitutionalEvents: number;
  policyViolations: number;
}

// =============================================================================
// ANOMALY DETECTION
// =============================================================================

/**
 * Anomaly types detected by telemetry spine
 */
export type AnomalyType =
  | 'HIGH_ERROR_RATE'    // >20% errors (threshold: 10+ events)
  | 'LOW_S_SCORE'        // S-Score < 50
  | 'ATP_EXHAUSTION'     // ATP usage > 90%
  | 'STALE_NODE'         // No heartbeat > 5 minutes
  | 'LORENZ_DRIFT'       // Trajectory outside bounded attractor
  | 'CURVATURE_SPIKE'    // κ exceeds safety threshold
  | 'CONSTITUTIONAL_BREACH'; // Policy violation detected

/**
 * Detected anomaly
 */
export interface Anomaly {
  type: AnomalyType;
  severity: GTESeverity;
  nodeId: string;
  message: string;
  detectedAt: EpochMs;
  metrics: Record<string, number>;
}

// =============================================================================
// NAVIGATION TELEMETRY
// =============================================================================

/**
 * Navigation log entry — Tracks semantic space traversal
 */
export interface NavigationLogEntry {
  /** Input query */
  query: string;
  
  /** Primary Babel address */
  centerAddress: string;
  
  /** Manifold coordinates */
  centerU: number;
  centerV: number;
  centerW?: number;
  
  /** Confidence in this address */
  centerProbability: number;
  
  /** Uncertainty measure (Shannon entropy) */
  entropy: number;
  
  /** Semantic context size */
  neighborCount: number;
  
  /** Whether significant neighbors were found */
  hasSignificantNeighbors: boolean;
  
  /** Top probability addresses */
  topAddresses: Array<{
    address: string;
    probability: number;
  }>;
  
  /** Lorenz state at navigation time */
  lorenzState: LorenzState;
  
  /** ATP consumed for this navigation */
  atpConsumed: number;
  
  /** Timestamp */
  timestamp: EpochMs;
}

// =============================================================================
// LORENZ TELEMETRY
// =============================================================================

/**
 * Lorenz telemetry — Tracks attractor dynamics
 */
export interface LorenzTelemetry {
  /** Current state */
  state: LorenzState;
  
  /** Attractor parameters (may be modulated by homeostasis) */
  parameters: {
    sigma: number;  // σ — Prandtl number (sensitivity)
    rho: number;    // ρ — Rayleigh number (drive/excitation)
    beta: number;   // β — Aspect ratio (dissipation)
  };
  
  /** Whether within bounded attractor */
  withinBounds: boolean;
  
  /** Distance from attractor center */
  distanceFromCenter: number;
  
  /** Current "wing" of the attractor */
  currentWing: 'positive' | 'negative' | 'transition';
  
  /** Energy level (velocity magnitude) */
  energy: number;
  
  /** Steps since last wing switch */
  stepsSinceSwitch: number;
}

// =============================================================================
// SSE EVENT TYPES — Frontend Integration
// =============================================================================

/**
 * Server-Sent Event types for real-time updates
 */
export type TelemetrySSEEvent =
  | { type: 'organism_state'; state: string; timestamp: EpochMs }
  | { type: 'lorenz_step'; state: LorenzTelemetry }
  | { type: 'probe_update'; probes: FluorescentProbe[] }
  | { type: 'worm_receipt'; receipt: WORMReceipt }
  | { type: 'protein_crystallized'; proteinId: ProteinId; geneId: GeneId }
  | { type: 'navigation_query'; entry: NavigationLogEntry }
  | { type: 'homeostasis'; packet: HomeostasisPacket }
  | { type: 'anomaly_detected'; anomaly: Anomaly }
  | { type: 'mesh_metrics'; metrics: MeshMetrics }
  | { type: 'gene_expression'; geneId: GeneId; intensity: number }
  | { type: 'mood_state'; mood: MoodStateTelemetry };

// =============================================================================
// SUBSCRIPTION FILTERS — WebSocket Client Filtering
// =============================================================================

/**
 * Subscription filter for WebSocket clients
 */
export interface SubscriptionFilter {
  /** Filter by node IDs */
  nodeIds?: string[];
  
  /** Filter by event types */
  eventTypes?: string[];
  
  /** Minimum severity level */
  minSeverity?: GTESeverity;
  
  /** Only constitutional events */
  constitutionalOnly?: boolean;
  
  /** Only events from specific chromosomes */
  chromosomes?: ChromosomeId[];
  
  /** Only events from specific subsystems */
  subsystems?: string[];
}
