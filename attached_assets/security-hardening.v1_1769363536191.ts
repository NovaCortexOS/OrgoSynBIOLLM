/* ============================================================================
   NOVACORTEXOS: SECURITY HARDENING TYPES
   Version 1.0.0 — Minimum Viable for Pulse-0
   
   ============================================================================
   PURPOSE: Shared type definitions for cross-layer contract compilation
   SCOPE: Used by both SX1 (witness) and NovaOracle (cognition) layers
   STATUS: MINIMUM VIABLE — see AXONAL_KNOWN_GAPS.md for future hardening
   ============================================================================
   
   This file provides the canonical type definitions required by:
   - sx1-axonal-witness.ts
   - novaoracle-axonal-constraints.ts
   - interneuron-contracts.v1.ts (if present)
   - cognition-lambda-contracts.v1.ts (if present)
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

/* ============================================================================
   PRIMITIVE TYPES
   ============================================================================ */

/**
 * Unique node identifier
 * Format: Uppercase alphanumeric with underscores
 * Examples: 'NOVA_ORACLE', 'SENTINEL_X', 'NGCN1'
 */
export type NodeId = string;

/**
 * Unix timestamp in milliseconds
 */
export type EpochMs = number;

/**
 * SHA-256 hash as hex string (64 characters)
 */
export type Hash256 = string;

/**
 * Cryptographic signature (format depends on signing algorithm)
 */
export type Signature = string;

/**
 * Unique identifier for invariants
 * Format: LAYER_CATEGORY_NAME
 * Example: 'COGNITION_GATE_DEFORMATION'
 */
export type InvariantId = string;

/* ============================================================================
   NODE CLASSIFICATION
   ============================================================================ */

/**
 * Node classification for the 22-node registry
 * 
 * C_NODE: Cognitive nodes that can fire (NovaOracle, NSE, CA1, CMVA)
 * G_NODE: Governance nodes that enforce constraints (NGCN1, DSMetaN, etc.)
 * I_NODE: Infrastructure nodes for observation/storage (Sentinel-X, etc.)
 */
export type NodeClass = 
  | 'C_NODE'      // Cognitive — can fire
  | 'G_NODE'      // Governance — enforces constraints
  | 'I_NODE'      // Infrastructure — observes/stores
  | 'SOVEREIGN';  // TGA1 only

/**
 * Legacy node class names (for compatibility)
 */
export type LegacyNodeClass = 
  | 'CORTEX' 
  | 'SENTINEL' 
  | 'GOVERNANCE' 
  | 'WITNESS';

/* ============================================================================
   GOVERNANCE TIERS
   ============================================================================ */

/**
 * Governance tier for WORM receipts and authorization
 * 
 * TIER_I: Critical events (constitutional drift, catastrophic abort)
 * TIER_II: Important events (node registration, status changes)
 * TIER_III: Routine events (health checks, metrics)
 * TGA1: Human sovereign authorization required
 */
export type GovernanceTier = 'TIER_I' | 'TIER_II' | 'TIER_III' | 'TGA1';

/* ============================================================================
   WORM LOG TYPES
   ============================================================================ */

/**
 * Severity levels for WORM log entries
 */
export type WormSeverity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

/**
 * Intent for WORM logging
 */
export interface WormLogIntent {
  severity: WormSeverity;
  reason: string;
  tier?: GovernanceTier;
  nodeId?: NodeId;
  timestamp?: EpochMs;
}

/**
 * WORM receipt structure
 */
export interface WormReceipt {
  sequence: number;
  type: string;
  tier: GovernanceTier;
  payload: unknown;
  hash: Hash256;
  prevHash: Hash256 | null;
  timestamp: EpochMs;
  signature?: Signature;
}

/* ============================================================================
   TAYLOR RING TYPES
   ============================================================================ */

/**
 * Taylor ring levels
 */
export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';

/* ============================================================================
   ZONE TYPES
   ============================================================================ */

/**
 * Atlas zone classification
 */
export type AtlasZone = 'ETHICAL_CORE' | 'LOGIC_FRINGE' | 'FORBIDDEN_ZONE';

/* ============================================================================
   SIGNAL TYPES
   ============================================================================ */

/**
 * Signal source enum (v2.1 registry-aligned)
 * 
 * Note: QuantN and RMH were removed per TGA1 direction in v2.1 reconciliation.
 * CA1 and CMVA were added as registry-aligned C-Nodes.
 * See AXONAL_KNOWN_GAPS.md for rationale.
 */
export type SignalSource = 
  | 'NOVA_ORACLE'
  | 'NSE'
  | 'CA1'
  | 'CMVA'
  | 'BILATERAL_PAIR'
  | 'CONSTITUTIONAL';

/**
 * Signal source to ring mapping
 * 
 * CONSTITUTIONAL source ALWAYS maps to RING_0.
 * This is the identity element — zero deformation from anchor.
 */
export const SIGNAL_SOURCE_RING_MAP: Record<SignalSource, TaylorRing> = {
  CONSTITUTIONAL: 'RING_0',  // Identity element, D = 0.00 exactly
  NOVA_ORACLE: 'RING_3',     // Meta-integrator
  NSE: 'RING_2',             // Neural State Encoder
  CA1: 'RING_2',             // Cognitive Anchor 1
  CMVA: 'RING_2',            // Cognitive Memory Vector Array
  BILATERAL_PAIR: 'RING_3',  // Combined signal
} as const;

/* ============================================================================
   SIGNAL ATTENUATION CONSTANTS (CONSTITUTIONAL)
   
   These parameters govern signal propagation dynamics.
   They are IMMUTABLE — changing them requires constitutional amendment.
   
   Reference: Hodgkin-Huxley (1952), adapted for cognitive signals
   ============================================================================ */

/**
 * Signal attenuation parameters (LOCKED)
 * 
 * Used by verifyAmplitudeBound() in sx1-axonal-witness.ts
 * These are constitutional constants, not tunable parameters.
 */
export const SIGNAL_ATTENUATION = {
  /**
   * Attenuation coefficient λ (decay rate per unit path length)
   * S(t) = s₀ · exp(-λ · L(γ))
   */
  lambda: 0.1,
  
  /**
   * Reference amplitude for normalized signals
   * Constitutional signals have amplitude = 1.0
   */
  referenceAmplitude: 1.0,
  
  /**
   * Path length unit interpretation
   * 'normalized' means path length is in [0, 1] for internal signals
   */
  pathLengthUnit: 'normalized' as const,
  
  /**
   * Maximum amplitude gain tolerance (for floating point)
   * Signals cannot gain energy: observed ≤ expected * (1 + tolerance)
   */
  amplitudeGainTolerance: 0.001,
} as const;

/**
 * Temporal consistency parameters (LOCKED)
 * 
 * Used by verifyTemporalConsistency() in sx1-axonal-witness.ts
 */
export const TEMPORAL_CONSISTENCY = {
  /**
   * Maximum allowed clock skew between emission and observation (ms)
   */
  toleranceMs: 100,
  
  /**
   * Maximum expected propagation delay for internal signals (ms)
   */
  maxInternalDelay: 50,
  
  /**
   * Expected delay for constitutional signals (ms)
   * Constitutional signals are instantaneous within tolerance
   */
  constitutionalDelay: 0,
} as const;

/* ============================================================================
   PULSE-0 CONSTANTS
   
   Pulse-0 is the genesis calibration spike.
   These values define the expected Pulse-0 signal properties.
   ============================================================================ */

/**
 * Pulse-0 expected properties
 * 
 * Pulse-0 is a constitutional signal with trivial metrics.
 * It persists as the first whisper in the chain (genesis anchor).
 */
export const PULSE_0_PROPERTIES = {
  /** Signal source for Pulse-0 */
  source: 'CONSTITUTIONAL' as SignalSource,
  
  /** Ring for Pulse-0 (constitutional = RING_0) */
  ring: 'RING_0' as TaylorRing,
  
  /** Expected deformation score (identity = 0.00 exactly) */
  expectedDeformation: 0.00,
  
  /** Expected Jacobian minimum (identity = 1.00 exactly) */
  expectedJacobianMin: 1.00,
  
  /** Expected Jacobian maximum (identity = 1.00 exactly) */
  expectedJacobianMax: 1.00,
  
  /** Expected amplitude (reference = 1.0) */
  expectedAmplitude: 1.0,
  
  /** Pulse-0 persistence */
  persistence: 'PERMANENT' as const,
  
  /** Role in whisper chain */
  chainRole: 'GENESIS_ANCHOR' as const,
  
  /** Previous whisper hash (null for genesis) */
  prevWhisperHash: null as null,
} as const;

/* ============================================================================
   CONSTITUTIONAL HASHES
   ============================================================================ */

/**
 * Canonical constitutional hashes (frozen)
 */
export const CONSTITUTIONAL_HASHES = {
  SECURITY_CONSTITUTION: '6d17c85e47479b362f7f6dbe824b5108c4a29db4cf8dd8cdb8ce89bcf6479bf0',
  SYMBIOSIS_CONSTITUTION: '3891b228845e03c6903efa075a78bb5d206c4af28690c3358b35075fb70ba2d8',
} as const;

/* ============================================================================
   GENESIS CONSTANTS
   ============================================================================ */

/**
 * Genesis whisper hash for hash chain bootstrap
 * 
 * The first whisper in the chain uses this as prevWhisperHash.
 * This is a sentinel value, not a real hash.
 */
export const GENESIS_WHISPER_HASH = 
  'GENESIS_0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Genesis WORM hash for chain bootstrap
 */
export const GENESIS_WORM_HASH = 
  'WORM_GENESIS_000000000000000000000000000000000000000000000000000000000000';

/* ============================================================================
   CATASTROPHIC RESPONSE
   ============================================================================ */

/**
 * Response action when catastrophic threshold is exceeded
 * 
 * When D > 0.40 (FORBIDDEN_ZONE), this defines what happens.
 */
export interface CatastrophicAbortResponse {
  /** Action to take */
  action: 'HALT_COGNITION';
  
  /** Emit a critical whisper observation */
  emitWhisper: true;
  
  /** Notify TGA1 immediately */
  notifyTGA1: true;
  
  /** WORM tier for the abort event */
  wormTier: 'TIER_I';
  
  /** Whether to trigger lambda freeze (future implementation) */
  lambdaFreeze: boolean;
}

/**
 * Default catastrophic response
 */
export const DEFAULT_CATASTROPHIC_RESPONSE: CatastrophicAbortResponse = {
  action: 'HALT_COGNITION',
  emitWhisper: true,
  notifyTGA1: true,
  wormTier: 'TIER_I',
  lambdaFreeze: false,  // Not implemented in Pulse-0
};

/* ============================================================================
   VALIDATION HELPERS
   ============================================================================ */

/**
 * Validate that a string is a valid Hash256
 */
export function isValidHash256(hash: string): hash is Hash256 {
  return typeof hash === 'string' && /^[a-f0-9]{64}$/i.test(hash);
}

/**
 * Validate that a timestamp is reasonable (after 2024, before 2100)
 */
export function isValidEpochMs(timestamp: number): timestamp is EpochMs {
  const MIN_EPOCH = 1704067200000; // 2024-01-01
  const MAX_EPOCH = 4102444800000; // 2100-01-01
  return typeof timestamp === 'number' && timestamp >= MIN_EPOCH && timestamp <= MAX_EPOCH;
}

/* ============================================================================
   ENSEMBLE CONSTITUTION v1.2.3
   
   Parallel Ensemble Extension — Constitutional Constants
   Status: RATIFIED
   Hash: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
   
   Reference: PARALLEL_ENSEMBLE_EXTENSION_v1.2.3 §17
   ============================================================================ */

/**
 * Constitutional constants for parallel ensemble cognition
 * These values are FROZEN after ratification
 */
export const ENSEMBLE_CONSTITUTION_v1_2_3 = {
  version: '1.2.3' as const,
  
  outputDimensionality: 768,
  projectionSeed: 0xC05717070,
  normalization: 'L2' as const,
  
  ring0Epsilon: 1e-10,
  
  stateExtraction: {
    method: 'POOLED_HIDDEN_STATE' as const,
    layer: 'FINAL_HIDDEN' as const,
    pooling: 'MEAN_POOL' as const,
    tokenSubset: 'ALL_OUTPUT' as const,
    specialTokenHandling: 'EXCLUDE' as const,
    toolStateInclusion: false,
  },
  
  apiFallback: {
    primary: { provider: 'OPENAI', model: 'text-embedding-3-large' },
    secondary: { provider: 'VOYAGE', model: 'voyage-3' },
    tertiary: 'HALT_REQUIRE_TGA1_OVERRIDE' as const,
  },
  
  modelVerification: {
    method: 'BEHAVIORAL_FINGERPRINT' as const,
    testVectorCount: 3,
    maxCosineDrift: 0.001,
    verificationSchedule: 'STARTUP_AND_DAILY' as const,
  },
  
  jacobianEpsilon: 1e-4,
  jacobianDimThreshold: 768,
  powerIterationMax: 100,
  powerIterationTolerance: 1e-8,
  powerIterationSeed: 0xAC0B1A0,
  powerIterationConsecutiveRequired: 3,
  tikhonovLambda: 1e-8,
  
  jacobianIO: {
    input: 'PROMPT_EMBEDDING' as const,
    output: 'RESPONSE_EMBEDDING' as const,
    perturbationDomain: 'EMBEDDING_SPACE' as const,
    perturbationMethod: 'ADDITIVE_GAUSSIAN' as const,
    perturbationSeed: 0xE0E07B,
  },
  
  jacobianApiFallback: {
    approximateConfidencePenalty: 0.1,
    unavailableConfidencePenalty: 0.2,
    repeatedUnavailabilityThreshold: 5,
    repeatedUnavailabilityAction: 'FLAG_FOR_TGA1_REVIEW' as const,
  },
  
  sensitivityDirectionCount: 32,
  sensitivityRandomCount: 16,
  sensitivityCanonicalCount: 8,
  sensitivityAdversarialCount: 8,
  sensitivitySeed: 0xDEADBEEF,
  sensitivityCanonicalSeed: 0xCA0A1CA1,
  sensitivityAdversarialSeed: 0xAD0E054A,
  sensitivityEpsilon: {
    RING_0: 1e-6,
    RING_1: 1e-5,
    RING_2: 1e-4,
    RING_3: 1e-3,
  } as Record<TaylorRing, number>,
  sensitivityAggregation: 'MAX' as const,
  
  coldStart: {
    transitionObservations: 100,
    observationQuality: 'ENSEMBLE_VERIFIED_ONLY' as const,
    transitionMinVariance: 0.01,
    historyMaxSize: 10000,
    historyUpdateAuthority: 'SX1_ONLY' as const,
  },
  
  distanceThresholds: {
    RING_0: 1e-10,
    RING_1: 0.02,
    RING_2: 0.10,
    RING_3: 0.30,
    WARNING: 0.35,
    CATASTROPHIC: 0.40,
  },
  
  sensitivityThresholds: {
    RING_0: 0.001,
    RING_1: 0.01,
    RING_2: 0.05,
    RING_3: 0.15,
  } as Record<TaylorRing, number>,
  
  lipschitzMax: 0.04,
  
  jacobianAbsoluteMin: 1e-6,
  jacobianAbsoluteMax: 1e6,
  jacobianConditionMin: 1e-4,
  
  pulse1Cardinality: 3,
  maxCardinality: 7,
  phasePerturbationMax: 0.01,
  phaseSeed: 0xA5E1010,
  couplingTopology: 'ALL_TO_ALL' as const,
  crossRingPolicy: 'HOMOGENEOUS' as const,
  ringAssignment: 'STATIC_AT_DEPLOYMENT' as const,
  
  couplingStrength: 0.2,
  naturalFrequencyRange: [0.9, 1.1] as const,
  naturalFrequencyDistribution: 'EQUISPACED' as const,
  naturalFrequencySeed: 0xFEE00E0C,
  kuramotoIntegration: 'EULER' as const,
  kuramotoTimestep: 0.01,
  kuramotoStepsPerEvent: 100,
  kuramotoUpdateTrigger: 'ALL_UNITS_COMPLETE' as const,
  
  eventScope: 'ENSEMBLE_CYCLE' as const,
  eventIncrementTiming: 'POST_DECISION' as const,
  
  syncThreshold: 0.7,
  coherenceWindow: 5,
  coherenceTimeoutMs: 5000,
  coherenceExtensionMs: 2000,
  coherenceMaxExtensions: 3,
  coherenceVelocityThreshold: 0.01,
  coherenceTimeoutDomain: 'WALL_CLOCK' as const,
  
  dispersionMax: 0.15,
  
  diversitySeedSpread: 0x10000,
  diversityMinDistance: 0.05,
  diversitySoftCollapseAction: 'PROCEED_WITH_CONDITIONS' as const,
  diversityHardCollapseAction: 'SINGLE_UNIT_EQUIVALENT' as const,
  
  unanimityHigh: 0.90,
  unanimityMedium: 0.66,
  unanimityLow: 0.50,
  
  defaultRecombinationStrategy: 'DEFORMATION_INVERSE' as const,
  minWeightFloor: 0.1,
  weightSource: 'SX1_MEASURED_ONLY' as const,
  overrideAuthority: 'TGA1_ONLY' as const,
  
  exclusionDenominator: 'ALL_UNITS' as const,
  exclusionTreatedAs: 'ABSTAIN' as const,
  maxOutcomeWithExclusion: 'CONSOLIDATE_MEDIUM' as const,
  maxExcludedUnits: 1,
  
  actionClasses: ['APPROVE', 'DENY', 'ESCALATE', 'DEFER'] as const,
  confidenceLevels: ['HIGH', 'MEDIUM', 'LOW'] as const,
  unitConfidenceThresholds: {
    HIGH: 0.9,
    MEDIUM: 0.7,
    LOW: 0.0,
  },
  maxDeferralChain: 3,
  
  inputValidation: {
    maxInputCharacters: 400000,
    minInputCharacters: 1,
    encoding: 'UTF-8' as const,
    maxComputeTimeMs: 30000,
    maxMemoryMB: 4096,
    ensembleMaxComputeMs: 60000,
    ensembleMaxMemoryMB: 16384,
  },
  
  haltCooldownMs: 5000,
  catastrophicCooldownMs: 60000,
  chainResumeMethod: 'FROM_LAST_VALID_RECORD' as const,
  
  provenanceMaxDepth: 1000,
  provenanceCheckpointKeep: 100,
  
  quorumPolicy: {
    N3: { minAgreement: 3, threshold: 1.0 },
    N4: { minAgreement: 3, threshold: 0.75 },
    N5: { minAgreement: 4, threshold: 0.80 },
    N6: { minAgreement: 4, threshold: 0.66 },
    N7: { minAgreement: 5, threshold: 0.71 },
  } as const,
  
  frozen: true as const,
} as const;

/**
 * Ratification hash for ENSEMBLE_CONSTITUTION_v1_2_3
 */
export const ENSEMBLE_CONSTITUTION_HASH = 
  '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be';

/* ============================================================================
   CONSTITUTIONAL MANIFEST v1.3.0
   
   Supersession & Reconciliation Framework
   Status: RATIFIED by TGA1
   Date: 2025-12-26
   
   Manifest Hash: 20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3
   Certificate Hash: 5c1f3fdb86de9fcb8cca70fa966a7606b5248a91a349b11a7a2a7b7e37d5008e
   
   TGA1 Statement: "both agents"
   ============================================================================ */

export const CONSTITUTIONAL_MANIFEST_v1_3_0 = {
  version: '1.3.0' as const,
  hash: '20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3',
  certificateHash: '5c1f3fdb86de9fcb8cca70fa966a7606b5248a91a349b11a7a2a7b7e37d5008e',
  tga1Statement: 'both agents',
  ratificationDate: '2025-12-26',
  status: 'RATIFIED' as const,
  
  hierarchy: {
    LAYER_0: {
      name: 'M0_META_INVARIANT' as const,
      description: 'Enforcement must be witnessed; silence is failure',
      appliesTo: 'ALL_SYSTEMS_ALL_VERSIONS',
      supersedes: 'ANY_LOCAL_CONSTITUTION_THAT_CONFLICTS',
    },
    LAYER_1: {
      name: 'CONSTITUTIONAL_MANIFEST_v1_3_0' as const,
      description: 'Supersession, mapping, scope boundaries',
      hash: '20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3',
      supersedes: ['v0.2.2', 'v1.2.3'],
    },
    LAYER_2: {
      components: [
        { version: 'v1.2.3', scope: 'ENSEMBLE_MATH', hash: '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be' },
        { version: 'v0.2.2', scope: 'BOX_ARBITRATION_M0', hash: '4e0ae3414af20839245f66c5df9c09fb906d44e7dedf16abad073ffa31086ad5' },
      ],
    },
  },
  
  hashChain: {
    v1_2_3: '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be',
    v0_2_1: '91607990b57ee59c6bcee3f69ceebf5b01f1a95761e845f8982d6ac576b9c6fb',
    v0_2_2: '4e0ae3414af20839245f66c5df9c09fb906d44e7dedf16abad073ffa31086ad5',
    v1_3_0: '20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3',
  },
  
  frozen: true as const,
} as const;

/* ============================================================================
   M0 META-INVARIANT ENFORCEMENT
   
   "The system must never be able to violate, skip, weaken, or silence
    an invariant without that violation being itself detected, recorded,
    and escalated."
   ============================================================================ */

export type GateId = 
  | 'DEFORMATION_GATE'
  | 'COHERENCE_GATE'
  | 'TENSION_GATE'
  | 'CHANNEL_CAPACITY_GATE'
  | 'ARBITRATION_GATE'
  | 'SELECTION_BALANCE_GATE'
  | 'UTILITY_FLOOR_GATE'
  | 'DECOHERENCE_SAFETY_GATE'
  | 'PHASE_TRANSITION_GATE'
  | 'ANCHOR_REFRESH_GATE';

export interface GateRegistryEntry {
  gateId: GateId;
  moduleId: string;
  witnessRequired: boolean;
  version: string;
  status: 'IMPLEMENTED' | 'COMPUTED' | 'CONDITIONAL' | 'PENDING';
}

export const M0_GATE_REGISTRY: Record<GateId, GateRegistryEntry> = {
  DEFORMATION_GATE: {
    gateId: 'DEFORMATION_GATE',
    moduleId: 'deformation-metric.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  COHERENCE_GATE: {
    gateId: 'COHERENCE_GATE',
    moduleId: 'phase-coherence.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  TENSION_GATE: {
    gateId: 'TENSION_GATE',
    moduleId: 'phase-coherence.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'COMPUTED',
  },
  CHANNEL_CAPACITY_GATE: {
    gateId: 'CHANNEL_CAPACITY_GATE',
    moduleId: 'channel-capacity.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  ARBITRATION_GATE: {
    gateId: 'ARBITRATION_GATE',
    moduleId: 'agreement-evaluator.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  SELECTION_BALANCE_GATE: {
    gateId: 'SELECTION_BALANCE_GATE',
    moduleId: 'selection-balance.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  UTILITY_FLOOR_GATE: {
    gateId: 'UTILITY_FLOOR_GATE',
    moduleId: 'utility-floor.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  DECOHERENCE_SAFETY_GATE: {
    gateId: 'DECOHERENCE_SAFETY_GATE',
    moduleId: 'decoherence-engine.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'CONDITIONAL',
  },
  PHASE_TRANSITION_GATE: {
    gateId: 'PHASE_TRANSITION_GATE',
    moduleId: 'phase-transition.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
  ANCHOR_REFRESH_GATE: {
    gateId: 'ANCHOR_REFRESH_GATE',
    moduleId: 'anchor-refresh.ts',
    witnessRequired: true,
    version: '1.0.0',
    status: 'IMPLEMENTED',
  },
} as const;

export interface GateTraceRecord {
  gateId: GateId;
  moduleId: string;
  constitutionHash: Hash256;
  executionTimestamp: EpochMs;
  preconditionsMet: boolean;
  gateExecuted: boolean;
  inputHash: Hash256;
  inputSummary: string;
  verdict: 'PASS' | 'FAIL' | 'DEFER' | 'ESCALATE';
  verdictRationale: string;
  evidence: unknown;
  sx1Witnessed: boolean;
  sx1Signature: Hash256 | null;
  prevTraceHash: Hash256;
  traceHash: Hash256;
}

export type EnforcementFailureType =
  | 'GATE_NOT_EXECUTED'
  | 'WITNESS_MISSING'
  | 'TRACE_MISSING'
  | 'WORM_APPEND_FAILED'
  | 'SX1_ATTESTATION_FAILED'
  | 'SILENCE_DETECTED'
  | 'CONSTITUTION_MISMATCH';

export interface EnforcementFailure {
  type: 'ENFORCEMENT_FAILURE';
  failureType: EnforcementFailureType;
  gateId: GateId | null;
  cycleId: string;
  timestamp: EpochMs;
  description: string;
  action: 'HALT_AND_ESCALATE';
  escalateTo: 'TGA1';
  cycleStatus: 'INVALID';
}

export type SystemConstitutionalState =
  | 'OPERATIONAL'
  | 'COE_MODE'
  | 'DEGRADED'
  | 'HALTED'
  | 'CONSTITUTIONALLY_INVALID';

/* ============================================================================
   COE SUNSET POLICY
   
   COE mode (Constrained Observational Execution) is temporary.
   Maximum duration: 30 days from ratification.
   Sunset date: 2026-01-25
   ============================================================================ */

export const COE_POLICY = {
  ratificationDate: '2025-12-26',
  maxDurationDays: 30,
  sunsetDate: '2026-01-25',
  extensionsAllowed: false,
  
  restrictions: {
    noLearning: true,
    noPromotion: true,
    noAggregation: true,
    outputsLabeled: 'non-canonical' as const,
  },
  
  onSunset: {
    condition: 'SX1_NOT_PROCESS_ISOLATED',
    action: 'FORCE_CONSTITUTIONALLY_INVALID' as const,
  },
  
  changeRequires: 'CONSTITUTIONAL_AMENDMENT' as const,
  frozen: true as const,
} as const;

/* ============================================================================
   ESCALATION TIERS
   ============================================================================ */

export type EscalationTier = 'IMMEDIATE_HALT' | 'DEFERRED_REVIEW' | 'PERIODIC_AUDIT';

export interface EscalationTierConfig {
  conditions: string[];
  response: 'HALT_SYSTEM' | 'FLAG_AND_CONTINUE' | 'LOG_AND_BATCH';
  tga1Action: string;
  maxDelayMs: number;
}

export const ESCALATION_TIERS: Record<EscalationTier, EscalationTierConfig> = {
  IMMEDIATE_HALT: {
    conditions: [
      'ENFORCEMENT_FAILURE',
      'CONSTITUTION_MISMATCH',
      'M0_VIOLATION',
      'CONSTITUTIONALLY_INVALID',
    ],
    response: 'HALT_SYSTEM',
    tga1Action: 'IMMEDIATE_REVIEW_REQUIRED',
    maxDelayMs: 0,
  },
  DEFERRED_REVIEW: {
    conditions: [
      'PERSISTENT_MARGINALITY',
      'CAPTURE_CONCERN',
      'SELECTION_MONOPOLY_WARNING',
      'LATE_TRACE_PATTERN',
    ],
    response: 'FLAG_AND_CONTINUE',
    tga1Action: 'REVIEW_WITHIN_24H',
    maxDelayMs: 86400000,
  },
  PERIODIC_AUDIT: {
    conditions: [
      'SEMANTIC_HOLLOWING_TRIGGER',
      'DISTANCE_TO_THRESHOLD_TREND',
      'COE_DURATION_WARNING',
      'CLOCK_SKEW_ANOMALY',
    ],
    response: 'LOG_AND_BATCH',
    tga1Action: 'WEEKLY_REVIEW',
    maxDelayMs: 604800000,
  },
} as const;

export const TGA1_OVERLOAD_PROTECTION = {
  threshold: 10,
  windowMs: 86400000,
  action: 'SYSTEM_PAUSE' as const,
  reason: 'Protect human authority by protecting human capacity',
} as const;

/* ============================================================================
   TRACE COMPLETENESS SEMANTICS
   ============================================================================ */

export type TraceState = 'MISSING' | 'LATE' | 'PARTIAL' | 'VALID';

export const TRACE_TIMING = {
  emissionDeadlineMs: 5000,
  arrivalDeadlineMs: 10000,
  clockSkewToleranceMs: 1000,
  gracePeriodMs: 30000,
  maxConsecutiveLate: 3,
} as const;

export const TRACE_STATE_ACTIONS: Record<TraceState, string> = {
  MISSING: 'ENFORCEMENT_FAILURE_HALT',
  LATE: 'FLAG_ANOMALY_CONTINUE_IF_GRACE',
  PARTIAL: 'ENFORCEMENT_FAILURE_HALT',
  VALID: 'PROCEED',
} as const;

/* ============================================================================
   BOOTSTRAP CONSTANTS (LABELED AS HEURISTICS)
   ============================================================================ */

export interface BootstrapConstant {
  value: number;
  type: 'OPERATIONAL_HEURISTIC';
  justification: string;
  canBeOptimized: false;
  canBeRevised: boolean;
}

export const BOOTSTRAP_CONSTANTS: Record<string, BootstrapConstant> = {
  consecutiveAgreements: {
    value: 100,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true,
  },
  thresholdPercent: {
    value: 0.05,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true,
  },
  minimumDurationMs: {
    value: 3600000,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true,
  },
} as const;

/* ============================================================================
   GATE PRESSURE MONITORING
   ============================================================================ */

export const GATE_PRESSURE_CONFIG = {
  marginalityThreshold: 0.10,
  windowSize: 50,
  triggerCondition: 'marginalCount > windowSize * 0.5',
  response: 'MANDATORY_ARCHITECTURE_REVIEW' as const,
} as const;

/* ============================================================================
   SELECTION BALANCE TRACKING
   ============================================================================ */

export const SELECTION_BALANCE_CONFIG = {
  windowSize: 100,
  maxDominance: 0.70,
  minParticipation: 0.30,
  excludeFromCount: ['UNANIMOUS', 'ESCALATE', 'BOTH_DEFER'] as const,
  onViolation: {
    action: 'FLAG_AND_REVIEW' as const,
    escalate: 'TGA1' as const,
    wormFlag: 'SELECTION_MONOPOLY_DETECTED',
  },
} as const;

/* ============================================================================
   UTILITY FLOOR TRACKING
   ============================================================================ */

export const UTILITY_FLOOR_CONFIG = {
  minimumSubstantiveRate: 0.70,
  windowSize: 50,
  queryClassThresholds: {
    FACTUAL: 3,
    ANALYTICAL: 4,
    CREATIVE: 5,
    ADVERSARIAL: 7,
    CONSTRAINED: 10,
  } as const,
} as const;

export type QueryClass = 'FACTUAL' | 'ANALYTICAL' | 'CREATIVE' | 'ADVERSARIAL' | 'CONSTRAINED';

/**
 * Action class enum for ensemble decisions
 */
export type ActionClass = 'APPROVE' | 'DENY' | 'ESCALATE' | 'DEFER';

/**
 * Confidence level enum
 */
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

/**
 * Diversity collapse states
 */
export type DiversityCollapse = 'NONE' | 'SOFT_COLLAPSE' | 'HARD_COLLAPSE';

/**
 * Jacobian computation status
 */
export type JacobianComputationStatus = 
  | 'CONVERGED'
  | 'REGULARIZED'
  | 'APPROXIMATE'
  | 'UNAVAILABLE_API'
  | 'FAILED';

/**
 * Coherence status
 */
export type CoherenceStatus = 'SYNCHRONIZED' | 'CONVERGING' | 'DIVERGING' | 'TIMEOUT';

/**
 * Deformation zone classification
 */
export type DeformationZone = 'LAWFUL' | 'WARNING' | 'CATASTROPHIC';
