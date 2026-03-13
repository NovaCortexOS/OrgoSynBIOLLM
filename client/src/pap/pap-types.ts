/**
 * BIOLLM Percept-Action Protocol (PAP) - Frontend Types
 * 
 * This is the ONLY contract between the organism and the UI.
 * The UI is a "thin retina" - it renders Percepts and emits Motor Commands.
 */

export interface BabelCoordinate {
  u: number;
  v: number;
  w: number;
}

export interface ManifoldViewport {
  center: BabelCoordinate;
  zoom: number;
  rotation: number;
  projection: '2D_UV' | '2D_UW' | '2D_VW' | '3D';
}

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

export interface GravityWell {
  id: string;
  center: BabelCoordinate;
  depth: number;
  width: number;
  luminescence: number;
  distortionStrength: number;
  serialNumber: string;
  denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL';
  label: string;
  isCondensed: boolean;
  decayRatio: number;
  lastActivated: number;
  activationCount: number;
  potentiated: boolean;
}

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

export interface TowerGrid {
  towers: Tower[];
  gridDimensions: { u: number; v: number; w: number };
  totalTowers: number;
  activeTowers: number;
  decoherence: DecoherenceState;
}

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

export interface Telemetry {
  atp: number;
  atpRaw: number;
  atpCapacity: number;
  atpRegenRate: number;
  stress: number;
  coherence: number;
  kondoTemperature: number;
  kondoScreening: number;
  kondoConductance: number;
  globalSNR: number;
  voteRatio: number;
  lorenzState: { x: number; y: number; z: number };
  lorenzPhase: number;
  heartbeatBPM: number;
}

export interface DistortionField {
  samples: {
    coordinate: BabelCoordinate;
    displacement: { du: number; dv: number; dw: number };
    intensity: number;
  }[];
  gridResolution: number;
  maxDisplacement: number;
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
// SYSTEM TRUTH FRAME - L5 Operator-Grade Truth Metadata
// ============================================================================

/**
 * L5 System Truth Frame - Canonical schema for all streams.
 * Every physiological stream MUST include this frame.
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
 */
export interface SubsystemStatus {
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

export interface PerceptPacket {
  tick: number;
  timestamp: number;
  deltaMs: number;
  stateHash: string;
  receiptChainHead: string;
  /** L5 System Truth Frame - operator-grade truth metadata */
  truthFrame?: SystemTruthFrame;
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
  // SX1 Proprioceptive action (autonomic intervention status)
  sx1Action?: string | null;
  // Trajectory Buffer: Working memory state
  workingMemory?: {
    isHolding: boolean;
    warmth: number;
    synchrony: number;
    tensionTrend: 'RISING' | 'FALLING' | 'STABLE' | 'OSCILLATING';
    unresolvedCount: number;
    ticksHeld: number;
    synchronizedBasins: string[];
    intersection: BabelCoordinate | null;
  };
  // Rumination: Autopoietic self-query state (System 2 deliberation)
  rumination?: {
    isRuminating: boolean;
    currentDepth: number;
    maxDepth: number;
    tensionHistory: number[];
    synchronyHistory: number[];
    converged: boolean;
    selfQueries: string[];
    totalTriggered: number;
    convergenceRate: number;
  };
}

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
  | 'SET_METABOLIC_MODE'
  | 'TGA1_VETO'
  | 'TGA1_ATTEST';

export type MotorCommandPayload =
  | { type: 'NAVIGATE'; target: BabelCoordinate; immediate?: boolean }
  | { type: 'ZOOM'; delta: number }
  | { type: 'ROTATE'; delta: number }
  | { type: 'SET_PROJECTION'; projection: ManifoldViewport['projection'] }
  | { type: 'SUBMIT_QUERY'; query: string }
  | { type: 'CANCEL_QUERY' }
  | { type: 'MODULATE_BIAS'; basinId: string; depthDelta: number }
  | { type: 'CLAMP_BASIN'; basinId: string; clamp: boolean }
  | { type: 'BALLOON_MEMORY'; serialNumber: string; content?: string; denomination?: 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL' }
  | { type: 'CONDENSE_MEMORY'; basinId: string }
  | { type: 'PROBE_RECEIPT'; receiptId: string }
  | { type: 'PROBE_BASIN'; basinId: string }
  | { type: 'REINFORCE_BASIN'; basinId: string }
  | { type: 'SET_METABOLIC_MODE'; mode: 'ACTIVE' | 'REST' | 'DEEP' }
  | { type: 'TGA1_VETO'; reason: string }
  | { type: 'TGA1_ATTEST'; targetHash: string };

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
  perceptDelta?: Partial<PerceptPacket>;
  error?: {
    code: string;
    message: string;
    recoverable: boolean;
  };
  
  // PAP MANIFOLD: Query trace data for visualization
  queryTrace?: QueryTraceData;
}

/**
 * PAP MANIFOLD: Query trace data for frontend visualization
 * Makes constitutional physics visible through direct interaction
 */
export interface QueryTraceData {
  queryCoordinates: BabelCoordinate;
  winningTowerCoordinates?: BabelCoordinate;
  trajectory?: {
    basePosition: BabelCoordinate;
    jitteredPosition: BabelCoordinate;
    finalPosition: BabelCoordinate;
    orbitClass: 'CAPTURE' | 'ESCAPE' | 'BOUND' | 'PARABOLIC';
    closestApproach?: number;
    capturedBasinId?: string;
  };
  basinCompetition?: Array<{
    basinId: string;
    basinAnchor?: string;
    distance: number;
    effectiveMass: number;
    gravitationalScore: number;
    wasWinner: boolean;
  }>;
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
  routingStatus: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY';
  confidence: number;
  crystallizedOutput: string | null;
}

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

export function findRegionAtCoord(coord: BabelCoordinate, regions: SemanticRegion[]): SemanticRegion | null {
  for (const region of regions) {
    if (babelDistance(coord, region.center) <= region.radius) {
      return region;
    }
  }
  return null;
}

/**
 * SOVEREIGN SLAB TYPES
 * 
 * Slabs are rigid, geofenced UI artifacts that exist as physical destinations
 * in Babel space. They resist gravitational distortion and respond to vessel
 * collision with reverberation effects.
 */

export type SlabMaterial = 'GOLD' | 'IRON' | 'CARBON' | 'PLATINUM';

export interface SlabMaterialProperties {
  color: { r: number; g: number; b: number };
  refractiveIndex: number;
  gravitationalElasticity: number;
  density: number;
  conductance: number;
  gridResolutionBase: number;
  shimmerAmplitude: number;
}

export const SLAB_MATERIALS: Record<SlabMaterial, SlabMaterialProperties> = {
  GOLD: {
    color: { r: 255, g: 215, b: 0 },
    refractiveIndex: 0.95,
    gravitationalElasticity: 0,
    density: 1.0,
    conductance: 0.8,
    gridResolutionBase: 40,
    shimmerAmplitude: 0.3
  },
  IRON: {
    color: { r: 120, g: 120, b: 130 },
    refractiveIndex: 0.6,
    gravitationalElasticity: 0.1,
    density: 0.9,
    conductance: 0.5,
    gridResolutionBase: 50,
    shimmerAmplitude: 0.15
  },
  CARBON: {
    color: { r: 80, g: 200, b: 120 },
    refractiveIndex: 0.7,
    gravitationalElasticity: 0,
    density: 0.85,
    conductance: 0.95,
    gridResolutionBase: 60,
    shimmerAmplitude: 0.4
  },
  PLATINUM: {
    color: { r: 200, g: 200, b: 220 },
    refractiveIndex: 0.98,
    gravitationalElasticity: 0,
    density: 1.0,
    conductance: 0.9,
    gridResolutionBase: 35,
    shimmerAmplitude: 0.25
  }
};

export interface SovereignSlab {
  id: string;
  label: string;
  center: BabelCoordinate;
  radius: number;
  type: RegionType;
  description: string;
  isRigid: boolean;
  material: SlabMaterial;
  geofenceRadius: number;
  interactionCommand: MotorCommandType | null;
  reverberationState: {
    active: boolean;
    intensity: number;
    phase: number;
    lastTriggered: number;
  };
}

export interface SlabCollision {
  slabId: string;
  entryTick: number;
  isInside: boolean;
  distanceToCenter: number;
  normalizedPosition: { u: number; v: number };
}

export function regionTypeToMaterial(type: RegionType): SlabMaterial {
  switch (type) {
    case 'CONSTITUTION':
      return 'GOLD';
    case 'MEMORY_HOT':
    case 'MEMORY_COLD':
    case 'AUDIT':
      return 'IRON';
    case 'COGNITION':
    case 'CRYSTALLIZATION':
      return 'CARBON';
    case 'METABOLISM':
    case 'TELEMETRY':
    case 'LORENZ':
      return 'PLATINUM';
    default:
      return 'IRON';
  }
}

export function regionToSlab(region: SemanticRegion): SovereignSlab {
  const material = regionTypeToMaterial(region.type);
  return {
    ...region,
    isRigid: true,
    material,
    geofenceRadius: region.radius * 1.1,
    interactionCommand: getDefaultInteractionCommand(region.type),
    reverberationState: {
      active: false,
      intensity: 0,
      phase: 0,
      lastTriggered: 0
    }
  };
}

export function getDefaultInteractionCommand(type: RegionType): MotorCommandType | null {
  switch (type) {
    case 'COGNITION':
      return 'SUBMIT_QUERY';
    case 'CONSTITUTION':
      return 'PROBE_BASIN';
    case 'MEMORY_HOT':
    case 'MEMORY_COLD':
      return 'PROBE_BASIN';
    case 'METABOLISM':
      return 'SET_METABOLIC_MODE';
    default:
      return null;
  }
}

export function isInsideSlab(coord: BabelCoordinate, slab: SovereignSlab): boolean {
  const halfWidth = slab.radius * 0.9;
  const halfHeight = slab.radius * 0.7;
  
  return (
    Math.abs(coord.u - slab.center.u) <= halfWidth &&
    Math.abs(coord.v - slab.center.v) <= halfHeight
  );
}

export function isInsideGeofence(coord: BabelCoordinate, slab: SovereignSlab): boolean {
  const halfWidth = slab.geofenceRadius * 0.9;
  const halfHeight = slab.geofenceRadius * 0.7;
  
  return (
    Math.abs(coord.u - slab.center.u) <= halfWidth &&
    Math.abs(coord.v - slab.center.v) <= halfHeight
  );
}

export function getSlabCollisionDepth(coord: BabelCoordinate, slab: SovereignSlab): number {
  const halfWidth = slab.radius * 0.9;
  const halfHeight = slab.radius * 0.7;
  
  const du = Math.abs(coord.u - slab.center.u);
  const dv = Math.abs(coord.v - slab.center.v);
  
  if (du > halfWidth || dv > halfHeight) return 0;
  
  const depthU = 1 - (du / halfWidth);
  const depthV = 1 - (dv / halfHeight);
  
  return Math.min(depthU, depthV);
}

export function applyGeofenceToDistortion(
  coord: BabelCoordinate,
  displacement: { du: number; dv: number; dw: number },
  slabs: SovereignSlab[]
): { du: number; dv: number; dw: number } {
  for (const slab of slabs) {
    if (!slab.isRigid) continue;
    
    if (isInsideGeofence(coord, slab)) {
      const material = SLAB_MATERIALS[slab.material];
      const elasticity = material.gravitationalElasticity;
      return {
        du: displacement.du * elasticity,
        dv: displacement.dv * elasticity,
        dw: displacement.dw * elasticity
      };
    }
  }
  return displacement;
}
