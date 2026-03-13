/**
 * BioLLM Telemetry API Types
 * 
 * Shared type definitions for frontend-backend contract.
 * These types define the shape of data flowing across the wire.
 */

export type EpochMs = number;
export type GeneId = string;
export type ProteinId = string;
export type NodeId = string;
export type TraceId = string;
export type ReceiptId = string;

export interface LorenzState {
  x: number;
  y: number;
  z: number;
  t: number;
}

export interface LorenzParams {
  sigma: number;
  rho: number;
  beta: number;
  dt: number;
}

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

export interface ManifoldCoordinate {
  u: number;
  v: number;
  w?: number;
}

export interface ResistanceTensor {
  ru: number;
  rv: number;
  rw: number;
  conditionNumber: number;
}

export interface HomeostasisPacket {
  metabolicPressure: number;
  stressIndex: number;
  coherenceIndex: number;
  temporalDilation: number;
  inhibitionSignal: number;
  timestamp: EpochMs;
  sourceMetrics: {
    atpUsed: number;
    atpBudget: number;
    avgErrorRate: number;
    avgSScore: number;
    avgLatencyMs: number;
    e2ViolationRate: number;
  } | null;
}

export interface FluorescentProbe {
  geneId: GeneId;
  wavelength: number;
  intensity: number;
  lastUpdated: EpochMs;
}

export interface GeneLocus {
  geneId: GeneId;
  chromosome: ChromosomeId;
  position: number;
  manifoldCoords: ManifoldCoordinate;
}

export interface ExpressionTrend {
  geneId: GeneId;
  trend: 'increasing' | 'decreasing' | 'stable';
  volatility: number;
  recentAverage: number;
}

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

export type ChromosomeId = 
  | 'CHR1' | 'CHR2' | 'CHR3' | 'CHR4' | 'CHR5'
  | 'CHR6' | 'CHR7' | 'CHR8' | 'CHR9' | 'CHR10';

export type EventCategory = 
  | 'lifecycle' | 'governance' | 'cognition' | 'security' | 'performance';

export type EventSeverity = 'info' | 'warning' | 'critical' | 'fatal';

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

export interface NodeHealth {
  nodeId: NodeId;
  lastSeen: EpochMs;
  errorRate: number;
  sScore: number;
  latencyMs: number;
  status: 'healthy' | 'degraded' | 'stale' | 'offline';
}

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

export type AnomalyType =
  | 'HIGH_ERROR_RATE' | 'LOW_S_SCORE' | 'ATP_EXHAUSTION' | 'STALE_NODE' | 'LORENZ_DRIFT';

export interface DetectedAnomaly {
  type: AnomalyType;
  severity: 'warning' | 'critical';
  message: string;
  nodeId?: NodeId;
  value?: number;
  threshold?: number;
  timestamp: EpochMs;
}

export type OrganismState =
  | 'DORMANT' | 'GENOME_LOADED' | 'CHROMATIN_SET' | 'TRANSCRIBING'
  | 'TRANSLATING' | 'NAVIGATING' | 'LIVE';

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

export interface ModulatedLorenzParams {
  sigma: number;
  rho: number;
  beta: number;
  dt: number;
}

export interface ModulationState {
  lorenzParams: ModulatedLorenzParams | null;
  resistance: ResistanceTensor | null;
  curvatureThreshold: number | null;
  e2Strictness: number | null;
}

export interface OrganismStateEvent {
  type: 'organism_state';
  state: OrganismState;
  stage: number;
  timestamp: EpochMs;
}

export interface LorenzStepEvent {
  type: 'lorenz_step';
  state: LorenzState;
  params?: LorenzParams;
  timestamp: EpochMs;
}

export interface ProbeUpdateEvent {
  type: 'probe_update';
  geneId: GeneId;
  intensity: number;
  wavelength: number;
  timestamp: EpochMs;
}

export interface WORMReceiptEvent {
  type: 'worm_receipt';
  receipt: WORMReceipt;
  timestamp: EpochMs;
}

export interface ProteinCrystallizedEvent {
  type: 'protein_crystallized';
  proteinId: ProteinId;
  geneId: GeneId;
  operatorCount: number;
  energy: number;
  timestamp: EpochMs;
}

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

export interface HomeostasisEvent {
  type: 'homeostasis';
  packet: HomeostasisPacket;
  timestamp: EpochMs;
}

export interface AnomalyDetectedEvent {
  type: 'anomaly_detected';
  anomaly: DetectedAnomaly;
  timestamp: EpochMs;
}

export interface HeartbeatEvent {
  type: 'heartbeat';
  timestamp: EpochMs;
}

export interface ConnectedEvent {
  type: 'connected';
  timestamp: EpochMs;
}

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

export interface APIError {
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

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
