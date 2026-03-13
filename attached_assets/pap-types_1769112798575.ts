/**
 * BIOLLM Percept-Action Protocol (PAP) - Core Types
 * 
 * This is the ONLY contract between the organism and the UI.
 * The UI is a "thin retina" - it renders Percepts and emits Motor Commands.
 * 
 * PARADIGM:
 * - The backend EMITS truth (Percept Packets)
 * - The frontend RENDERS truth (no interpretation)
 * - User interactions are MOTOR COMMANDS (not UI events)
 * - Every state change produces a WORM RECEIPT
 * 
 * There are NO floating panels. The manifold IS the UI.
 * Navigation through Babel space IS the interaction model.
 */

// ============================================================================
// BABEL COORDINATE SYSTEM
// ============================================================================

/**
 * Position in the semantic manifold (Library of Babel)
 * This is the ONLY coordinate system. Everything exists here.
 */
export interface BabelCoordinate {
  u: number;  // 0-255: Abstract ↔ Concrete
  v: number;  // 0-255: Emotional ↔ Logical  
  w: number;  // 0-255: Temporal ↔ Eternal
}

/**
 * Viewport into the manifold - what the retina currently sees
 */
export interface ManifoldViewport {
  center: BabelCoordinate;        // Where you ARE
  zoom: number;                   // 0.1 - 10.0 (1.0 = default)
  rotation: number;               // Radians, for 2D projection
  projection: '2D_UV' | '2D_UW' | '2D_VW' | '3D';
}

// ============================================================================
// SEMANTIC REGIONS - Fixed locations in Babel space
// ============================================================================

/**
 * Semantic regions are FIXED locations in Babel space.
 * They are not "panels" - they are places you navigate to.
 * Each region has gravitational pull that affects nearby trajectories.
 */
export interface SemanticRegion {
  id: string;
  label: string;
  center: BabelCoordinate;
  radius: number;                 // Gravitational influence radius
  type: RegionType;
  description: string;
}

export type RegionType = 
  | 'METABOLISM'      // ATP, stress, homeostasis
  | 'MEMORY_HOT'      // Active basins
  | 'MEMORY_COLD'     // Archived memories
  | 'CONSTITUTION'    // Sovereign principles
  | 'COGNITION'       // Query processing, phase-lock
  | 'CRYSTALLIZATION' // Output formation
  | 'AUDIT'           // WORM receipts, lineage
  | 'TELEMETRY'       // Kondo, SNR, conduction
  | 'LORENZ'          // Chaotic heartbeat
  | 'CUSTOM';

/**
 * The fixed semantic regions of the BioLLM manifold
 * These coordinates are CONSTITUTIONAL - they do not change.
 */
export const SEMANTIC_REGIONS: SemanticRegion[] = [
  {
    id: 'region_metabolism',
    label: 'Metabolism',
    center: { u: 30, v: 30, w: 128 },
    radius: 25,
    type: 'METABOLISM',
    description: 'ATP budget, stress levels, homeostatic signals'
  },
  {
    id: 'region_memory_hot',
    label: 'Active Memory',
    center: { u: 200, v: 128, w: 128 },
    radius: 40,
    type: 'MEMORY_HOT',
    description: 'Currently active basins (hot memory)'
  },
  {
    id: 'region_memory_cold',
    label: 'Memory Archive',
    center: { u: 230, v: 128, w: 60 },
    radius: 30,
    type: 'MEMORY_COLD',
    description: 'Condensed memories (cold storage)'
  },
  {
    id: 'region_constitution',
    label: 'Constitution',
    center: { u: 128, v: 220, w: 220 },
    radius: 35,
    type: 'CONSTITUTION',
    description: 'Sovereign principles, TGA1 authority'
  },
  {
    id: 'region_cognition',
    label: 'Cognition',
    center: { u: 128, v: 128, w: 128 },
    radius: 50,
    type: 'COGNITION',
    description: 'Query processing, semantic tower grid'
  },
  {
    id: 'region_crystallization',
    label: 'Crystallization',
    center: { u: 128, v: 60, w: 128 },
    radius: 30,
    type: 'CRYSTALLIZATION',
    description: 'Output formation, text emergence'
  },
  {
    id: 'region_audit',
    label: 'Audit Trail',
    center: { u: 60, v: 200, w: 128 },
    radius: 25,
    type: 'AUDIT',
    description: 'WORM receipts, state lineage, provenance'
  },
  {
    id: 'region_telemetry',
    label: 'Telemetry',
    center: { u: 60, v: 128, w: 200 },
    radius: 25,
    type: 'TELEMETRY',
    description: 'Kondo conduction, SNR, phase coherence'
  },
  {
    id: 'region_lorenz',
    label: 'Lorenz Heart',
    center: { u: 128, v: 128, w: 30 },
    radius: 20,
    type: 'LORENZ',
    description: 'Chaotic heartbeat, temporal dynamics'
  }
];

// ============================================================================
// GRAVITY WELLS (Basins)
// ============================================================================

/**
 * A gravity well in the manifold - attracts trajectories
 * These are the basins from the memory system
 */
export interface GravityWell {
  id: string;
  center: BabelCoordinate;
  depth: number;                  // α - strength (0-10)
  width: number;                  // σ - abstraction radius
  
  // Visual properties (computed by backend)
  luminescence: number;           // 0-1, based on recent activity
  distortionStrength: number;     // How much it bends nearby grid lines
  
  // Metadata
  serialNumber: string;
  denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL';
  label: string;
  isCondensed: boolean;
  decayRatio: number;             // 1.0 = fresh, 0.0 = fully decayed
  
  // Audit
  lastActivated: number;
  activationCount: number;
  potentiated: boolean;
}

// ============================================================================
// TOWER GRID (Semantic Towers / Phased Array)
// ============================================================================

/**
 * A single tower in the semantic grid
 */
export interface Tower {
  id: string;
  index: number;
  coordinate: BabelCoordinate;
  
  // Current state
  signalStrength: number;         // 0-1, current activity
  phaseCoherence: number;         // 0-1, alignment with query
  snr: number;                    // Signal-to-noise ratio
  
  // Phase-lock status
  isCandidate: boolean;
  isWinner: boolean;
  alignmentScore: number;
  
  // Visual
  luminescence: number;           // For rendering
}

/**
 * The complete tower grid state
 */
export interface TowerGrid {
  towers: Tower[];
  gridDimensions: { u: number; v: number; w: number };
  totalTowers: number;
  activeTowers: number;           // Towers with signalStrength > threshold
}

// ============================================================================
// PHASE-LOCK STATE
// ============================================================================

/**
 * Current phase-lock status
 * This is the "winner" of the phased array search
 */
export interface PhaseLockState {
  active: boolean;
  
  // Candidates
  candidates: {
    towerId: string;
    coordinate: BabelCoordinate;
    alignment: number;
    snr: number;
  }[];
  
  // Winner (if locked)
  winner: {
    towerId: string;
    coordinate: BabelCoordinate;
    alignment: number;
    margin: number;               // A₁ - A₂ (how much better than runner-up)
  } | null;
  
  // Lock parameters
  lockThreshold: number;
  lockAchievedAt: number | null;
  
  // Evidence for why it locked
  evidence: {
    queryHash: string;
    basinId: string | null;
    kondoScreening: number;
    voteRatio: number;
  };
}

// ============================================================================
// TELEMETRY (Organism Vitals)
// ============================================================================

/**
 * Real-time organism telemetry
 * These are homeostatic signals, not "metrics"
 */
export interface Telemetry {
  // Energy
  atp: number;                    // 0-1 normalized
  atpRaw: number;                 // Actual value
  atpCapacity: number;
  atpRegenRate: number;
  
  // Stress
  stress: number;                 // 0-1 (0 = calm, 1 = overload)
  coherence: number;              // 0-1 global coherence
  
  // Kondo physics
  kondoTemperature: number;
  kondoScreening: number;         // Z(d) value
  kondoConductance: number;
  
  // Signal quality
  globalSNR: number;
  voteRatio: number;              // From ensemble decoder
  
  // Lorenz dynamics
  lorenzState: { x: number; y: number; z: number };
  lorenzPhase: number;            // 0-2π
  heartbeatBPM: number;           // Metaphorical "pulse"
}

// ============================================================================
// WORM RECEIPTS (Audit Trail)
// ============================================================================

/**
 * Write-Once-Read-Many receipt for state transitions
 * Every percept change has a receipt. This is non-negotiable.
 */
export interface WORMReceipt {
  id: string;
  tick: number;
  timestamp: number;
  
  // State transition
  previousStateHash: string;
  currentStateHash: string;
  transitionType: TransitionType;
  
  // Evidence
  evidence: {
    trigger: string;              // What caused this
    payload: any;                 // Relevant data
    authorityContext: 'TGA1' | 'AUXILIARY' | 'SYSTEM';
  };
  
  // Integrity
  signature: string;              // Hash of receipt contents
  chainPointer: string | null;    // Previous receipt ID
}

export type TransitionType = 
  | 'TICK_ADVANCE'
  | 'NAVIGATION'
  | 'BASIN_FORMED'
  | 'BASIN_ACTIVATED'
  | 'BASIN_CONDENSED'
  | 'BASIN_RETRIEVED'
  | 'PHASE_LOCK_ACQUIRED'
  | 'PHASE_LOCK_RELEASED'
  | 'CRYSTALLIZATION'
  | 'ATP_DEBIT'
  | 'ATP_CREDIT'
  | 'MOTOR_COMMAND'
  | 'CONSTITUTION_INVOKED';

// ============================================================================
// DISTORTION FIELD (Visual Topology)
// ============================================================================

/**
 * How gravity wells distort the visible grid
 * This is computed by the backend, not the frontend
 */
export interface DistortionField {
  // Grid distortion at sample points
  samples: {
    coordinate: BabelCoordinate;
    displacement: { du: number; dv: number; dw: number };
    intensity: number;
  }[];
  
  // For rendering efficiency
  gridResolution: number;         // Samples per axis
  maxDisplacement: number;        // For normalization
}

// ============================================================================
// THE PERCEPT PACKET - The ONLY thing the UI receives
// ============================================================================

/**
 * The complete Percept Packet
 * This is the organism's "visual cortex output"
 * The UI renders EXACTLY this, nothing more, nothing less
 */
export interface PerceptPacket {
  // === TEMPORAL ===
  tick: number;                   // Universal heartbeat (monotonic)
  timestamp: number;              // Unix ms
  deltaMs: number;                // Time since last percept
  
  // === INTEGRITY ===
  stateHash: string;              // Hash of entire organism state
  receiptChainHead: string;       // Latest WORM receipt ID
  
  // === SPATIAL ===
  viewport: ManifoldViewport;     // Current view into manifold
  regions: SemanticRegion[];      // Fixed semantic regions
  
  // === MANIFOLD SCENE ===
  gravityWells: GravityWell[];    // All visible basins
  towerGrid: TowerGrid;           // Semantic tower states
  distortionField: DistortionField;
  
  // === COGNITION ===
  phaseLock: PhaseLockState;
  currentQuery: {
    text: string | null;
    semanticPosition: BabelCoordinate | null;
    processingState: 'IDLE' | 'NAVIGATING' | 'LOCKED' | 'CRYSTALLIZING';
  };
  
  // === CRYSTALLIZATION ===
  crystallization: {
    active: boolean;
    progress: number;             // 0-1
    partialOutput: string;
    confidence: number;
    stepsCompleted: number;
    stepsTotal: number;
  };
  
  // === TELEMETRY ===
  telemetry: Telemetry;
  
  // === AUDIT ===
  recentReceipts: WORMReceipt[];  // Last N receipts for UI display
  
  // === ALERTS ===
  alerts: {
    level: 'INFO' | 'WARNING' | 'CRITICAL';
    message: string;
    regionId: string | null;      // Which region to highlight
    timestamp: number;
  }[];
}

// ============================================================================
// MOTOR COMMANDS - The ONLY way to interact
// ============================================================================

/**
 * Motor command types
 * These are the ONLY interactions the UI can perform
 */
export type MotorCommandType =
  | 'NAVIGATE'              // Move through Babel space
  | 'ZOOM'                  // Change viewport zoom
  | 'ROTATE'                // Change viewport rotation
  | 'SET_PROJECTION'        // Change 2D/3D projection
  | 'SUBMIT_QUERY'          // Start a query
  | 'CANCEL_QUERY'          // Abort current query
  | 'MODULATE_BIAS'         // Manually adjust a basin's depth
  | 'CLAMP_BASIN'           // Force a basin to stay active
  | 'BALLOON_MEMORY'        // Promote cold → hot
  | 'CONDENSE_MEMORY'       // Demote hot → cold
  | 'PROBE_RECEIPT'         // Request full receipt details
  | 'PROBE_BASIN'           // Request full basin details
  | 'REINFORCE_BASIN'       // Strengthen a basin (LTP)
  | 'TGA1_VETO'             // Sovereign override
  | 'TGA1_ATTEST';          // Sovereign attestation

/**
 * A motor command from the UI to the organism
 */
export interface MotorCommand {
  id: string;                     // Unique command ID
  type: MotorCommandType;
  payload: MotorCommandPayload;
  authorityContext: 'TGA1' | 'AUXILIARY';
  timestamp: number;
}

/**
 * Payloads for each command type
 */
export type MotorCommandPayload =
  | { type: 'NAVIGATE'; target: BabelCoordinate; immediate?: boolean }
  | { type: 'ZOOM'; delta: number }  // Positive = zoom in
  | { type: 'ROTATE'; delta: number }
  | { type: 'SET_PROJECTION'; projection: ManifoldViewport['projection'] }
  | { type: 'SUBMIT_QUERY'; query: string }
  | { type: 'CANCEL_QUERY' }
  | { type: 'MODULATE_BIAS'; basinId: string; depthDelta: number }
  | { type: 'CLAMP_BASIN'; basinId: string; clamp: boolean }
  | { type: 'BALLOON_MEMORY'; serialNumber: string }
  | { type: 'CONDENSE_MEMORY'; basinId: string }
  | { type: 'PROBE_RECEIPT'; receiptId: string }
  | { type: 'PROBE_BASIN'; basinId: string }
  | { type: 'REINFORCE_BASIN'; basinId: string }
  | { type: 'TGA1_VETO'; reason: string }
  | { type: 'TGA1_ATTEST'; targetHash: string };

/**
 * Response to a motor command
 * Always includes a receipt - no exceptions
 */
export interface MotorCommandResponse {
  commandId: string;
  success: boolean;
  receipt: WORMReceipt;
  
  // Optional: immediate percept update (for responsiveness)
  perceptDelta?: Partial<PerceptPacket>;
  
  // If failed
  error?: {
    code: string;
    message: string;
    recoverable: boolean;
  };
}

// ============================================================================
// STREAM EVENTS (Real-time updates)
// ============================================================================

/**
 * Events streamed from organism to UI
 * Used for SSE/WebSocket real-time updates
 */
export type StreamEvent =
  | { type: 'TICK'; tick: number; timestamp: number }
  | { type: 'PERCEPT_FULL'; percept: PerceptPacket }
  | { type: 'PERCEPT_DELTA'; delta: Partial<PerceptPacket>; tick: number }
  | { type: 'RECEIPT_EMITTED'; receipt: WORMReceipt }
  | { type: 'PHASE_LOCK_CHANGED'; phaseLock: PhaseLockState }
  | { type: 'BASIN_CHANGED'; well: GravityWell; changeType: 'FORMED' | 'ACTIVATED' | 'DECAYED' | 'CONDENSED' }
  | { type: 'ALERT'; alert: PerceptPacket['alerts'][0] }
  | { type: 'CRYSTALLIZATION_PROGRESS'; progress: PerceptPacket['crystallization'] };

// ============================================================================
// UTILITY TYPES
// ============================================================================

/**
 * Distance between two Babel coordinates
 */
export function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Check if a coordinate is within a region
 */
export function isInRegion(coord: BabelCoordinate, region: SemanticRegion): boolean {
  return babelDistance(coord, region.center) <= region.radius;
}

/**
 * Find which region a coordinate is in (if any)
 */
export function findRegion(coord: BabelCoordinate): SemanticRegion | null {
  for (const region of SEMANTIC_REGIONS) {
    if (isInRegion(coord, region)) {
      return region;
    }
  }
  return null;
}

/**
 * Get gravitational pull from a well at a given coordinate
 */
export function getGravitationalPull(coord: BabelCoordinate, well: GravityWell): number {
  const dist = babelDistance(coord, well.center);
  return well.depth * Math.exp(-(dist * dist) / (2 * well.width * well.width));
}
