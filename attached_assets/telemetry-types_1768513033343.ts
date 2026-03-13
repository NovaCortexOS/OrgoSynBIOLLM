/**
 * BioLLM Telemetry API Types
 * 
 * Shared type definitions for frontend-backend contract.
 * These types define the shape of data flowing across the wire.
 * 
 * Usage:
 * - Backend: Ensure API responses conform to these types
 * - Frontend: Use these types for TypeScript type safety
 */

// =============================================================================
// PRIMITIVE TYPES
// =============================================================================

/** Milliseconds since Unix epoch */
export type EpochMs = number;

/** Unique gene identifier */
export type GeneId = string;

/** Unique protein identifier */
export type ProteinId = string;

/** Node identifier in the mesh */
export type NodeId = string;

/** Trace/correlation identifier */
export type TraceId = string;

/** WORM receipt identifier */
export type ReceiptId = string;

// =============================================================================
// LORENZ ATTRACTOR
// =============================================================================

/** Lorenz attractor state vector */
export interface LorenzState {
  x: number;
  y: number;
  z: number;
  t: number; // Temporal parameter
}

/** Lorenz attractor parameters */
export interface LorenzParams {
  sigma: number;
  rho: number;
  beta: number;
  dt: number;
}

/** Full Lorenz telemetry response */
export interface LorenzTelemetryResponse {
  currentState: LorenzState;
  params: LorenzParams;
  stats: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    stepCount: number;
    leftWingTime: number;
    rightWingTime: number;
  };
  trajectory: LorenzState[];
}

// =============================================================================
// MANIFOLD COORDINATES
// =============================================================================

/** Point in the semantic manifold */
export interface ManifoldCoordinate {
  u: number;
  v: number;
  w?: number;
}

/** Resistance tensor for manifold navigation */
export interface ResistanceTensor {
  ru: number;
  rv: number;
  rw: number;
  conditionNumber: number;
}

// =============================================================================
// HOMEOSTASIS
// =============================================================================

/** Homeostasis packet - the core feedback signal */
export interface HomeostasisPacket {
  /** α: ATP exhaustion level (0.0-1.0) */
  metabolicPressure: number;
  
  /** δ: Error/anomaly stress (0.0-1.0) */
  stressIndex: number;
  
  /** κ: S-Score coherence (0.0-1.0) */
  coherenceIndex: number;
  
  /** λ: Latency dilation factor (≥1.0) */
  temporalDilation: number;
  
  /** γ: Constitutional violation pressure (0.0-1.0) */
  inhibitionSignal: number;
  
  /** Packet generation timestamp */
  timestamp: EpochMs;
  
  /** Source metrics for audit trail */
  sourceMetrics: {
    atpUsed: number;
    atpBudget: number;
    avgErrorRate: number;
    avgSScore: number;
    avgLatencyMs: number;
    e2ViolationRate: number;
  } | null;
}

// =============================================================================
// FLUORESCENT PROBES
// =============================================================================

/** Individual fluorescent probe attached to a gene */
export interface FluorescentProbe {
  geneId: GeneId;
  wavelength: number; // nm (480-650 visible spectrum)
  intensity: number;  // 0.0-1.0 normalized expression
  lastUpdated: EpochMs;
}

/** Gene locus information */
export interface GeneLocus {
  geneId: GeneId;
  chromosome: ChromosomeId;
  position: number;
  manifoldCoords: ManifoldCoordinate;
}

/** Expression trend analysis */
export interface ExpressionTrend {
  geneId: GeneId;
  trend: 'increasing' | 'decreasing' | 'stable';
  volatility: number;
  recentAverage: number;
}

/** Chromosome visualization data */
export interface ChromosomeVisualization {
  chromosomeId: ChromosomeId;
  name: string;
  subsystems: string[];
  genes: Array<{
    geneId: GeneId;
    position: number;
    intensity: number;
    wavelength: number;
  }>;
  totalExpression: number;
}

/** Valid chromosome identifiers */
export type ChromosomeId = 
  | 'CHR1'  // Core Operations
  | 'CHR2'  // Memory Management
  | 'CHR3'  // Reasoning
  | 'CHR4'  // Communication
  | 'CHR5'  // Adaptation
  | 'CHR6'  // Governance
  | 'CHR7'  // Security
  | 'CHR8'  // Integrity
  | 'CHR9'  // Navigation
  | 'CHR10'; // Metabolism

// =============================================================================
// EVENT STORE
// =============================================================================

/** Event category classification */
export type EventCategory = 
  | 'lifecycle'
  | 'governance'
  | 'cognition'
  | 'security'
  | 'performance';

/** Event severity levels */
export type EventSeverity = 
  | 'info'
  | 'warning'
  | 'critical'
  | 'fatal';

/** Generic Telemetry Event */
export interface GenericTelemetryEvent {
  eventId: string;
  eventType: string;
  category: EventCategory;
  severity: EventSeverity;
  timestamp: EpochMs;
  nodeId?: NodeId;
  traceId?: TraceId;
  data: Record<string, unknown>;
}

/** Query parameters for event retrieval */
export interface EventQueryParams {
  nodeId?: NodeId;
  eventType?: string;
  category?: EventCategory;
  severity?: EventSeverity;
  traceId?: TraceId;
  timeRange?: {
    start: EpochMs;
    end: EpochMs;
  };
}

// =============================================================================
// NODE HEALTH & MESH METRICS
// =============================================================================

/** Individual node health data */
export interface NodeHealth {
  nodeId: NodeId;
  lastSeen: EpochMs;
  errorRate: number;
  sScore: number;
  latencyMs: number;
  status: 'healthy' | 'degraded' | 'stale' | 'offline';
}

/** Aggregated mesh metrics */
export interface MeshMetrics {
  totalNodes: number;
  healthyNodes: number;
  avgErrorRate: number;
  avgSScore: number;
  avgLatencyMs: number;
  atpUsed: number;
  atpBudget: number;
  e2ViolationCount: number;
  e2TotalChecks: number;
  timestamp: EpochMs;
}

// =============================================================================
// WORM RECEIPTS
// =============================================================================

/** WORM (Write Once Read Many) receipt */
export interface WORMReceipt {
  receiptId: ReceiptId;
  prevHash: string | null;
  hash: string;
  tier: 1 | 2 | 3;
  eventType: string;
  subsystem: string;
  data: Record<string, unknown>;
  isViolation: boolean;
  timestamp: EpochMs;
}

// =============================================================================
// ANOMALY DETECTION
// =============================================================================

/** Detected anomaly types */
export type AnomalyType =
  | 'HIGH_ERROR_RATE'
  | 'LOW_S_SCORE'
  | 'ATP_EXHAUSTION'
  | 'STALE_NODE'
  | 'LORENZ_DRIFT';

/** Detected anomaly */
export interface DetectedAnomaly {
  type: AnomalyType;
  severity: 'warning' | 'critical';
  message: string;
  nodeId?: NodeId;
  value?: number;
  threshold?: number;
  timestamp: EpochMs;
}

// =============================================================================
// ORGANISM STATUS
// =============================================================================

/** Organism lifecycle state */
export type OrganismState =
  | 'DORMANT'
  | 'GENOME_LOADED'
  | 'CHROMATIN_SET'
  | 'TRANSCRIBING'
  | 'TRANSLATING'
  | 'NAVIGATING'
  | 'LIVE';

/** Overall telemetry status response */
export interface TelemetryStatus {
  state: OrganismState;
  bootStage: number;
  proteinsAvailable: number;
  atpBudget: number;
  totalEvents: number;
  activeProbes: number;
  connectedSubscribers: number;
  uptime: number;
  timestamp: EpochMs;
}

// =============================================================================
// PHYSICS MODULATION
// =============================================================================

/** Modulated Lorenz parameters */
export interface ModulatedLorenzParams {
  sigma: number;
  rho: number;
  beta: number;
  dt: number;
}

/** Full modulation state response */
export interface ModulationState {
  lorenzParams: ModulatedLorenzParams | null;
  resistance: ResistanceTensor | null;
  curvatureThreshold: number | null;
  e2Strictness: number | null;
}

// =============================================================================
// SSE EVENT TYPES
// =============================================================================

/** Organism state change event */
export interface OrganismStateEvent {
  type: 'organism_state';
  state: OrganismState;
  stage: number;
  timestamp: EpochMs;
}

/** Lorenz step event */
export interface LorenzStepEvent {
  type: 'lorenz_step';
  state: LorenzState;
  params?: LorenzParams;
  timestamp: EpochMs;
}

/** Probe update event */
export interface ProbeUpdateEvent {
  type: 'probe_update';
  geneId: GeneId;
  intensity: number;
  wavelength: number;
  timestamp: EpochMs;
}

/** WORM receipt event */
export interface WORMReceiptEvent {
  type: 'worm_receipt';
  receipt: WORMReceipt;
  timestamp: EpochMs;
}

/** Protein crystallization event */
export interface ProteinCrystallizedEvent {
  type: 'protein_crystallized';
  proteinId: ProteinId;
  geneId: GeneId;
  operatorCount: number;
  energy: number;
  timestamp: EpochMs;
}

/** Navigation query event */
export interface NavigationQueryEvent {
  type: 'navigation_query';
  query: string;
  address: string;
  coordinates: ManifoldCoordinate;
  probability: number;
  entropy: number;
  atpConsumed: number;
  timestamp: EpochMs;
}

/** Homeostasis packet event */
export interface HomeostasisEvent {
  type: 'homeostasis';
  packet: HomeostasisPacket;
  timestamp: EpochMs;
}

/** Anomaly detection event */
export interface AnomalyDetectedEvent {
  type: 'anomaly_detected';
  anomaly: DetectedAnomaly;
  timestamp: EpochMs;
}

/** Heartbeat event (connection keepalive) */
export interface HeartbeatEvent {
  type: 'heartbeat';
  timestamp: EpochMs;
}

/** Connection established event */
export interface ConnectedEvent {
  type: 'connected';
  timestamp: EpochMs;
}

/** Union of all SSE event types */
export type TelemetrySSEEvent =
  | OrganismStateEvent
  | LorenzStepEvent
  | ProbeUpdateEvent
  | WORMReceiptEvent
  | ProteinCrystallizedEvent
  | NavigationQueryEvent
  | HomeostasisEvent
  | AnomalyDetectedEvent
  | HeartbeatEvent
  | ConnectedEvent;

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

/** Generic API error response */
export interface APIError {
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

/** Navigation log entry */
export interface NavigationLogEntry {
  query: string;
  address: string;
  coordinates: ManifoldCoordinate;
  probability: number;
  entropy: number;
  neighbors: string[];
  atpConsumed: number;
  lorenzState: LorenzState;
  timestamp: EpochMs;
}
