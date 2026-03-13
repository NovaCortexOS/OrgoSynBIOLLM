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

export interface BabelCoordinate {
  u: number;  // 0-255: Abstract ↔ Concrete
  v: number;  // 0-255: Emotional ↔ Logical  
  w: number;  // 0-255: Temporal ↔ Eternal
}

export interface ManifoldViewport {
  center: BabelCoordinate;
  zoom: number;                   // 0.1 - 10.0 (1.0 = default)
  rotation: number;               // Radians, for 2D projection
  projection: '2D_UV' | '2D_UW' | '2D_VW' | '3D';
}

// ============================================================================
// SEMANTIC REGIONS - Fixed locations in Babel space
// ============================================================================

export type RegionType = 
  | 'METABOLISM'
  | 'MEMORY_HOT'
  | 'MEMORY_COLD'
  | 'CONSTITUTION'
  | 'COGNITION'
  | 'CRYSTALLIZATION'
  | 'AUDIT'
  | 'TELEMETRY'
  | 'LORENZ'
  | 'CUSTOM';

export interface SemanticRegion {
  id: string;
  label: string;
  center: BabelCoordinate;
  radius: number;
  type: RegionType;
  description: string;
}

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

export interface GravityWell {
  id: string;
  center: BabelCoordinate;
  depth: number;                  // α - strength (0-10)
  width: number;                  // σ - abstraction radius
  luminescence: number;           // 0-1, based on recent activity
  distortionStrength: number;     // How much it bends nearby grid lines
  serialNumber: string;
  denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL';
  label: string;
  isCondensed: boolean;
  decayRatio: number;             // 1.0 = fresh, 0.0 = fully decayed
  lastActivated: number;
  activationCount: number;
  potentiated: boolean;
}

// ============================================================================
// TOWER GRID (Semantic Towers / Phased Array)
// ============================================================================

export interface Tower {
  id: string;
  index: number;
  coordinate: BabelCoordinate;
  signalStrength: number;
  phaseCoherence: number;
  snr: number;
  isCandidate: boolean;
  isWinner: boolean;
  alignmentScore: number;
  luminescence: number;
  // Decoherence mechanics
  amplitude: number;           // 0-1, decays during decoherence
  eigenfrequency: number;      // Tower's characteristic frequency
  phaseOffset: number;         // Current phase relative to query forcing
  forcingResponse: number;     // Response to query forcing function
}

// Query state for decoherence mechanics
export type QueryPhase = 'IDLE' | 'INJECTION' | 'DECOHERENCE' | 'CONVERGENCE' | 'RESOLUTION';

export interface QuerySpectralSignature {
  frequencies: number[];       // Spectral components
  phases: number[];            // Phase profile
  amplitude: number;           // Intent strength
}

export interface DecoherenceState {
  phase: QueryPhase;
  ticksInPhase: number;
  querySignature: QuerySpectralSignature | null;
  phaseThreshold: number;      // Δφ threshold for tower attenuation
  energyCap: number;           // Global ATP cap for tower competition
  convergenceTarget: BabelCoordinate | null;  // Emergent CB centroid
}

// ============================================================================
// L5 TOWER SEEDING PROTOCOL TYPES
// ============================================================================

/**
 * Seeded tower - deterministically generated from query hash.
 * All properties derived from SeededRNG, no Math.random().
 */
export interface SeededTower {
  id: string;
  position: BabelCoordinate;
  eigenfrequency: number;      // Resonant frequency near query dominant
  amplitude: number;           // Starts at 0.05 quiescent
  phaseOffset: number;         // 0 to 2π, deterministic from RNG
  isPhaseLocked: boolean;
}

/**
 * Multi-frequency query spectral decomposition.
 * A query is a chord, not a scalar.
 */
export interface QuerySpectrum {
  frequencies: [number, number, number, number, number];
  phases: [number, number, number, number, number];
  amplitude: number;
}

/**
 * L5 Evidence for WORM audit trail.
 * Documents the exact parameters used for phase-lock detection.
 */
export interface L5Evidence {
  snrMinimum: number;
  phaseLockThreshold: number;
  kondoCoupling: number;
  kondoDamping: number;
  basinsLoaded: boolean;
  winningTower: string | null;
  towersAligned: number;
  crystallizedOutput: string | null;
  decodeEvidence?: {
    expressionRate: number;
    alignedCount: number;
    totalChars: number;
    cubeDistance: number;
  };
}

/**
 * WORM receipt for tower lattice materialization.
 * Enables deterministic replay from receipts alone.
 */
export interface TowerGenesisReceipt {
  type: 'TOWER_GENESIS';
  queryHash: number;
  towerCount: number;
  energyCap: number;
  seed: number;
  prng: 'mulberry32' | 'semantic-tower-grid';
  querySpectrum: QuerySpectrum;
  seedingVersion: 'v1' | 'L5-integrated-v1';
  timestamp: number;
  l5Evidence?: L5Evidence;
}

/**
 * L5 Constants - The Rule of 2048 (Phased Array)
 */
export const TOWER_COUNT = 2048;

/**
 * L5 Phase-Lock Thresholds
 */
export const L5_PHASE_LOCK_THRESHOLDS = {
  SNR_MINIMUM: 3.0,              // Signal-to-noise ratio floor
  ALIGNMENT_THRESHOLD: 0.85,     // Semantic alignment requirement
  KONDO_COUPLING: 0.3,           // κ - resonance propagation strength
  KONDO_DAMPING: 0.1,            // γ - distance decay factor
  RESONANCE_THRESHOLD: 0.3,      // Minimum resonance for neighbor lock
} as const;
export const ENERGY_CAP = 100;
export const MAX_TICKS_PER_PHASE = 1000;

export interface TowerGrid {
  towers: Tower[];
  gridDimensions: { u: number; v: number; w: number };
  totalTowers: number;
  activeTowers: number;
  decoherence: DecoherenceState;
  globalCoherence: number;  // 0-1, mean alignment of top candidates
}

// ============================================================================
// PHASE-LOCK STATE
// ============================================================================

export interface PhaseLockState {
  active: boolean;
  candidates: {
    towerId: string;
    coordinate: BabelCoordinate;
    alignment: number;
    snr: number;
  }[];
  winner: {
    towerId: string;
    coordinate: BabelCoordinate;
    alignment: number;
    margin: number;
  } | null;
  lockThreshold: number;
  lockAchievedAt: number | null;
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

export interface Telemetry {
  atp: number;                    // 0-1 normalized
  atpRaw: number;
  atpCapacity: number;
  atpRegenRate: number;
  stress: number;                 // 0-1
  coherence: number;              // 0-1
  kondoTemperature: number;
  kondoScreening: number;
  kondoConductance: number;
  globalSNR: number;
  snr: number;                    // Alias for globalSNR (SX1 compatibility)
  voteRatio: number;
  lorenzState: { x: number; y: number; z: number };
  lorenzPhase: number;
  heartbeatBPM: number;
}

// ============================================================================
// DISTORTION FIELD
// ============================================================================

export interface DistortionField {
  samples: {
    coordinate: BabelCoordinate;
    displacement: { du: number; dv: number; dw: number };
    intensity: number;
  }[];
  gridResolution: number;
  maxDisplacement: number;
}

// ============================================================================
// WORM RECEIPTS
// ============================================================================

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
  | 'CONSTITUTION_INVOKED'
  | 'DIGEST_EXTERNAL';

export interface WORMReceipt {
  id: string;
  tick: number;
  timestamp: number;
  previousStateHash: string;
  currentStateHash: string;
  transitionType: TransitionType;
  evidence: {
    trigger: string;
    payload: any;
    authorityContext: 'TGA1' | 'AUXILIARY' | 'SYSTEM';
  };
  signature: string;
  chainPointer: string | null;
}

// ============================================================================
// THE PERCEPT PACKET - The ONLY thing the UI receives
// ============================================================================

export interface PerceptPacket {
  tick: number;
  timestamp: number;
  deltaMs: number;
  stateHash: string;
  receiptChainHead: string;
  /** L5 System Truth Frame - operator-grade truth metadata */
  truthFrame: SystemTruthFrame;
  viewport: ManifoldViewport;
  regions: SemanticRegion[];
  gravityWells: GravityWell[];
  towerGrid: TowerGrid;
  distortionField: DistortionField;
  phaseLock: PhaseLockState;
  currentQuery: {
    text: string | null;
    semanticPosition: BabelCoordinate | null;
    processingState: 'IDLE' | 'NAVIGATING' | 'LOCKED' | 'CRYSTALLIZING';
  };
  crystallization: {
    active: boolean;
    progress: number;
    partialOutput: string;
    confidence: number;
    stepsCompleted: number;
    stepsTotal: number;
  };
  telemetry: Telemetry;
  recentReceipts: WORMReceipt[];
  alerts: {
    level: 'INFO' | 'WARNING' | 'CRITICAL';
    message: string;
    regionId: string | null;
    timestamp: number;
  }[];
  l5Observers?: L5ObserverState;
  // SX1 Proprioceptive State (NEW)
  somaticState?: {
    globalClarity: number;
    cognitiveLoad: 'light' | 'moderate' | 'heavy' | 'saturated';
    dominantTopic: string | null;
    routingStatus: string;
    winner: string | null;
    stressLevel: 'calm' | 'alert' | 'stressed' | 'overwhelmed';
    stress: number;
    coherence: number;
    entropy: number;
    candidateCount: number;
    activeTowerCount: number;
    needsClarification: boolean;
    shouldDampen: boolean;
    shouldAllowMore: boolean;
  };
  sx1Action?: 'NONE' | 'DAMPEN_GAIN' | 'CLARIFY' | 'ALLOW_MORE' | 'STABILIZE';
  // Trajectory Buffer: Working memory state
  workingMemory?: {
    isHolding: boolean;
    warmth: number;              // 0 = cold, 1 = hot
    synchrony: number;           // Kuramoto order parameter r ∈ [0, 1]
    tensionTrend: 'RISING' | 'FALLING' | 'STABLE' | 'OSCILLATING';
    unresolvedCount: number;     // How many "roads not taken" are held
    ticksHeld: number;           // How long current thought has been active
    synchronizedBasins: string[]; // Which basins are phase-locked
    intersection: BabelCoordinate | null;  // Where REASONER and REFLECTOR agree
  };
  // Rumination: Autopoietic self-query state (System 2 deliberation)
  rumination?: {
    isRuminating: boolean;        // Currently in a rumination chain
    currentDepth: number;         // How many recursive passes so far
    maxDepth: number;             // Maximum allowed recursion depth
    tensionHistory: number[];     // JSD at each pass [initial, pass1, pass2, ...]
    synchronyHistory: number[];   // Kuramoto r at each pass
    converged: boolean;           // Did the last rumination converge?
    selfQueries: string[];        // Semantic inner speech (the "thoughts")
    totalTriggered: number;       // Lifetime ruminations triggered
    convergenceRate: number;      // Fraction that converged
  };
}

export interface L5ObserverState {
  dof: {
    cornerOrientationSum: number;
    edgeOrientationSum: number;
    isValid: boolean;
    violationType: string | null;
  } | null;
  wing: {
    currentWing: 'LEFT' | 'RIGHT' | 'TRANSITION';
    dwellTime: number;
    transitionCount: number;
    averageDwellLeft: number;
    averageDwellRight: number;
  } | null;
  nearMiss: {
    totalMisses: number;
    clusterCount: number;
    potentiationCandidates: number;
  } | null;
  potentiation: {
    pending: number;
    approved: number;
    rejected: number;
    candidates: {
      clusterId: string;
      centroid: BabelCoordinate;
      confidence: number;
      missCount: number;
      sampleQueries: string[];
    }[];
  } | null;
  identitySeeds: {
    total: number;
    dormant: number;
    active: number;
  } | null;
}

// ============================================================================
// SYSTEM TRUTH FRAME - L5 Operator-Grade Truth Metadata
// ============================================================================

/**
 * L5 System Truth Frame - Canonical schema for all streams.
 * Every physiological stream MUST include this frame.
 * If a stream cannot supply all fields, it declares truth: "DEGRADED".
 * 
 * V4 Audit Requirement (C0): Single source of truth for UI overlay.
 * V5 Audit Requirement (C0.1): instanceId/deployId for topology identity.
 */
export interface SystemTruthFrame {
  /** Unique instance identifier (stable across process lifetime) - V5 C0.1 */
  instanceId: string;
  /** Deployment identifier (Git SHA or Railway build ID) - V5 C0.1 */
  deployId: string;
  /** Current organism tick (monotonically increasing) */
  tickId: number;
  /** Frame timestamp (epoch ms) */
  timestamp: number;
  /** Hash of canonical state snapshot */
  stateHash: string;
  /** Head of WORM receipt chain */
  receiptChainHead: string;
  /** Position in WORM chain (0 = genesis) */
  chainIndex: number;
  /** Time since last frame (ms) */
  deltaMs: number;
  /** Subsystem activity status */
  subsystems: SubsystemStatus;
  /** Stream quality indicator */
  truthQuality: 'FULL' | 'DEGRADED' | 'OFFLINE';
}

/**
 * Subsystem Status - Tracks which L5 systems are wired and active.
 * V4 Audit: Gates, Ensemble, Socratic engines, WORM genesis.
 * V5 Phase 2: Added heartbeatActive for truth frame verification.
 */
export interface SubsystemStatus {
  /** Heartbeat system: organism heartbeat running - V5 Phase 2 */
  heartbeatActive: boolean;
  /** Gate system: evaluateAllGates() being called */
  gatesActive: boolean;
  /** Ensemble voting: metaBasinScore computed */
  ensembleActive: boolean;
  /** Old SocraticTrainingController (deprecated) */
  socraticV2Active: boolean;
  /** New SocraticDialogueEngine (canonical) */
  socraticV3Active: boolean;
  /** WORM genesis block exists */
  wormGenesis: boolean;
  /** Coherence propagation: tightening → selfCoherence wired */
  coherencePropagation: boolean;
  /** Last gate evaluation timestamp (0 if never) */
  lastGateEvaluation: number;
  /** Last ensemble computation timestamp (0 if never) */
  lastEnsembleComputation: number;
  /** Last Socratic dialogue completion timestamp (0 if never) */
  lastSocraticDialogue: number;
  /** Count of CRITICAL gate failures in current session */
  criticalGateFailures: number;
}

// ============================================================================
// MOTOR COMMANDS
// ============================================================================

export type MotorCommandType =
  | 'NAVIGATE'
  | 'ZOOM'
  | 'ROTATE'
  | 'SET_PROJECTION'
  | 'SUBMIT_QUERY'
  | 'CANCEL_QUERY'
  | 'MODULATE_BIAS'
  | 'CLAMP_BASIN'
  | 'BALLOON_MEMORY'
  | 'CONDENSE_MEMORY'
  | 'PROBE_RECEIPT'
  | 'PROBE_BASIN'
  | 'REINFORCE_BASIN'
  | 'TGA1_VETO'
  | 'TGA1_ATTEST'
  | 'DIGEST_EXTERNAL';  // Digest Librarian results into permanent basins

export type MotorCommandPayload =
  | { type: 'NAVIGATE'; target: BabelCoordinate; immediate?: boolean }
  | { type: 'ZOOM'; delta: number }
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
  | { type: 'TGA1_ATTEST'; targetHash: string }
  | { type: 'DIGEST_EXTERNAL'; searchId: string; resultIndex: number; title: string };

export interface MotorCommand {
  id: string;
  type: MotorCommandType;
  payload: MotorCommandPayload;
  authorityContext: 'TGA1' | 'AUXILIARY';
  timestamp: number;
}

export interface MotorCommandResponse {
  commandId: string;
  success: boolean;
  receipt: WORMReceipt;
  wormReceiptId?: string | null;
  perceptDelta?: Partial<PerceptPacket>;
  error?: {
    code: string;
    message: string;
    recoverable: boolean;
  };
  
  // PAP MANIFOLD ENHANCEMENT: Include query-specific data for visualization
  queryTrace?: QueryTraceData;
}

/**
 * PAP MANIFOLD: Query trace data for frontend visualization
 * Makes constitutional physics visible through direct interaction
 */
export interface QueryTraceData {
  // Semantic coordinates
  queryCoordinates: BabelCoordinate;           // Where query landed [u,v,w]
  winningTowerCoordinates?: BabelCoordinate;   // Winning tower position
  
  // Trajectory data
  trajectory?: {
    basePosition: BabelCoordinate;             // Before Lorenz jitter
    jitteredPosition: BabelCoordinate;         // After jitter
    finalPosition: BabelCoordinate;            // After orbital evolution
    orbitClass: 'CAPTURE' | 'ESCAPE' | 'BOUND' | 'PARABOLIC';
    closestApproach?: number;
    capturedBasinId?: string;
  };
  
  // Basin competition
  basinCompetition?: Array<{
    basinId: string;
    basinAnchor?: string;
    distance: number;
    effectiveMass: number;
    gravitationalScore: number;
    wasWinner: boolean;
  }>;
  
  // Constitutional processing transparency
  constitutional?: {
    sovereignty: {
      checked: boolean;
      violations: string[];
      constraintsApplied: string[];
    };
    trinity: {
      evidenceCount: number;
      riskLevel: string;
      forTGA1Review: boolean;
    };
    plasticity?: {
      atpLevel: number;
      coherenceScore: number;
      actionAllowed: boolean;
    };
    socratic: {
      challengeCount: number;
      challenges: string[];
    };
  };
  
  // Routing outcome
  routingStatus: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY' | 'LIBRARIAN_FALLBACK' | 'CONSENT_REQUIRED';
  confidence: number;
  crystallizedOutput: string | null;
}

// ============================================================================
// STREAM EVENTS
// ============================================================================

export type StreamEvent =
  | { type: 'TICK'; tick: number; timestamp: number }
  | { type: 'PERCEPT_FULL'; percept: PerceptPacket }
  | { type: 'PERCEPT_DELTA'; delta: Partial<PerceptPacket>; tick: number }
  | { type: 'RECEIPT_EMITTED'; receipt: WORMReceipt }
  | { type: 'ALERT'; alert: PerceptPacket['alerts'][0] };

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

export function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  return Math.sqrt(
    (a.u - b.u) ** 2 +
    (a.v - b.v) ** 2 +
    (a.w - b.w) ** 2
  );
}

export function getGravitationalPull(coord: BabelCoordinate, well: GravityWell): number {
  const dist = babelDistance(coord, well.center);
  if (dist < 0.1) return well.depth;
  return well.depth * Math.exp(-(dist * dist) / (2 * well.width * well.width));
}

export function findRegion(coord: BabelCoordinate): SemanticRegion | null {
  for (const region of SEMANTIC_REGIONS) {
    if (babelDistance(coord, region.center) <= region.radius) {
      return region;
    }
  }
  return null;
}

export function hashState(state: any): string {
  const str = JSON.stringify(state);
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
