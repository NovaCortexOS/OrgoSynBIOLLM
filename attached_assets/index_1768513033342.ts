/**
 * BioLLM Telemetry Frontend Package
 * 
 * Complete frontend implementation for BioLLM organism telemetry dashboard.
 * 
 * This package provides:
 * - TelemetryDashboard: Main React component with full visualization
 * - React Hooks: Data access hooks with SSE and polling
 * - TypeScript Types: Full type definitions for API contract
 * - API Routes: Express router for backend wiring
 * 
 * @packageDocumentation
 */

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export { default as TelemetryDashboard } from './TelemetryDashboard';

// =============================================================================
// REACT HOOKS
// =============================================================================

export {
  // Base hooks
  usePolledData,
  useSSE,
  
  // Telemetry stream
  useTelemetryStream,
  
  // Data hooks
  useTelemetryStatus,
  useHomeostasis,
  useLorenz,
  useProbes,
  useEvents,
  useWORMReceipts,
  useNodeHealth,
  useMeshMetrics,
  useAnomalies,
  useChromosome,
  useModulation,
  useProteinEvents,
  useOrganismState,
  
  // Utility hooks
  useHomeostasisMetrics,
  useLorenzBounds,
  useTelemetryDashboard,
} from './telemetry-hooks';

// =============================================================================
// TYPES
// =============================================================================

export type {
  // Primitives
  EpochMs,
  GeneId,
  ProteinId,
  NodeId,
  TraceId,
  ReceiptId,
  
  // Lorenz
  LorenzState,
  LorenzParams,
  LorenzTelemetryResponse,
  
  // Manifold
  ManifoldCoordinate,
  ResistanceTensor,
  
  // Homeostasis
  HomeostasisPacket,
  
  // Probes
  FluorescentProbe,
  GeneLocus,
  ExpressionTrend,
  ChromosomeVisualization,
  ChromosomeId,
  
  // Events
  EventCategory,
  EventSeverity,
  GenericTelemetryEvent,
  EventQueryParams,
  
  // Health
  NodeHealth,
  MeshMetrics,
  
  // WORM
  WORMReceipt,
  
  // Anomalies
  AnomalyType,
  DetectedAnomaly,
  
  // Organism
  OrganismState,
  TelemetryStatus,
  
  // Modulation
  ModulatedLorenzParams,
  ModulationState,
  
  // SSE Events
  TelemetrySSEEvent,
  OrganismStateEvent,
  LorenzStepEvent,
  ProbeUpdateEvent,
  WORMReceiptEvent,
  ProteinCrystallizedEvent,
  NavigationQueryEvent,
  HomeostasisEvent,
  AnomalyDetectedEvent,
  HeartbeatEvent,
  ConnectedEvent,
  
  // API
  APIError,
  NavigationLogEntry,
} from './telemetry-types';
