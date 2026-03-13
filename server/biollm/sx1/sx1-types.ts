/**
 * L5 DIRECTIVE: SX1 PROPRIOCEPTIVE WITNESS LAYER
 * 
 * Constitutional Intent:
 * SX1 is the organism's internal sense organ (proprioception).
 * It provides the ability to sense cognitive motion without altering that motion.
 * 
 * SX1 is NOT:
 * - A dashboard or observability tool
 * - A memory system
 * - A decision authority
 * - A governance layer
 * - A PAP participant
 * 
 * SX1 IS:
 * - Sensory (CHR9)
 * - Integrity-anchored (CHR8)
 * - Derivative, never primary
 * - Persistent only as witness receipts derivable from canonical state
 * 
 * INVARIANTS:
 * 1. NO PAP IMPORTS - SX1 must not import or modify PAP internals
 * 2. NO ACTUATION - SX1 must never call setters or mutate organism state
 * 3. RAW TRUTH FIRST - Vectors are primary, lenses are derived views
 * 4. DERIVABILITY - All receipts must be reproducible from canonical state
 */

// =============================================================================
// BRANDED TYPES - Prevent accidental mixing
// =============================================================================

export type HashHex = string & { readonly __hashHex: unique symbol };
export type ReceiptId = string & { readonly __receiptId: unique symbol };
export type Tick = number & { readonly __tick: unique symbol };
export type EpochMs = number & { readonly __epochMs: unique symbol };

export const SX1_VERSION = 'sx1.v1' as const;

// =============================================================================
// CANONICAL SOURCES - Read-only taps (never mutate)
// =============================================================================

export type CanonicalSource =
  | 'CSN1_WORM'          // Integrity chain (receipts)
  | 'TELEMETRY_SPINE'    // Homeostasis packets
  | 'SEMANTIC_GRID'      // Tower/basin activity
  | 'QUERY_PROCESSOR'    // Alignment outputs
  | 'GENE_DECODER';      // Tier routing signals

// =============================================================================
// 1. RAW SENSORY TRUTH (CHR9 - Sensory / "The Retina")
// =============================================================================

/**
 * ProprioceptiveVector - The raw, uninterpreted sensory truth.
 * 
 * This is PRIMARY. All classifications are SECONDARY.
 * Downstream systems MUST receive vectors alongside any lenses.
 * 
 * Key principle: The eye sees MOTION, not still frames.
 * Fields are gradients (rates of change) wherever possible.
 */
export interface ProprioceptiveVector {
  sx1Version: typeof SX1_VERSION;
  
  tick: Tick;
  timestampMs: EpochMs;
  
  // ---------------------------
  // GRADIENTS (Motion over time)
  // ---------------------------
  
  /** d(Alignment)/dt - Is truth converging? Positive = improving */
  alignmentGradient: number;
  
  /** d(Coherence)/dt - Is signal unifying? Positive = stabilizing */
  coherenceGradient: number;
  
  /** d(Distance)/dt - Speed of semantic drift. Positive = moving away from target */
  deformationVelocity: number;
  
  // ---------------------------
  // STATE SNAPSHOTS (The "feel" of the moment)
  // ---------------------------
  
  /** 0.0 = certain (single dominant basin), 1.0 = confused (fragmented attention) */
  basinEntropy: number;
  
  /** Current dominant basin SIP, if one is well-defined */
  activeBasinSIP: string | null;
  
  /** Difference between intent and output (semantic tension) */
  semanticTension: number;
  
  // ---------------------------
  // HOMEOSTASIS SIGNALS (from canonical TelemetrySpine)
  // ---------------------------
  
  /** ATP fraction (0..1), from HomeostasisPacket.metabolicPressure inverse */
  atpFraction: number;
  
  /** Coherence (0..1), from HomeostasisPacket.coherenceIndex */
  coherence: number;
  
  /** Stress (0..1), from HomeostasisPacket.stressIndex */
  stress: number;
  
  /** Inhibition (0..1), from HomeostasisPacket.inhibitionSignal */
  inhibition: number;
  
  // ---------------------------
  // GOVERNANCE SIGNALS
  // ---------------------------
  
  /** Whether any constitutional veto/constraint is currently active */
  vetoActive: boolean;
  
  /** Tier signal: 0.0 = reflex, 0.5 = heuristic, 1.0 = creative */
  tierSignal: number;
  
  // ---------------------------
  // VERIFICATION METADATA
  // ---------------------------
  
  /** Window size (ticks) used to compute gradients. Enables reproducibility */
  derivativeWindowTicks: number;
}

// =============================================================================
// 2. DERIVED LENSES (Visual Cortex)
// =============================================================================

export type ZoneClassification = 
  | 'ETHICAL_CORE'     // High alignment (≥85%), stable coherence
  | 'LOGIC_FRINGE'     // Partial alignment (76-85%), valid reasoning
  | 'FORBIDDEN_ZONE';  // Gimbal lock, constitutional violation, no dominant basin

/**
 * ZoneLensResult - A versioned interpretation of the raw vector.
 * 
 * NOT ground truth. A VIEW.
 * Must be recomputable from ProprioceptiveVector alone.
 */
export interface ZoneLensResult {
  lensName: 'zone-lens';
  lensVersion: string;  // e.g., "zone.v1.0.0" - CRITICAL for drift detection
  computedAtTick: Tick;
  
  zone: ZoneClassification;
  
  /** 
   * Explicit inputs used to derive the zone.
   * MUST come directly from the vector (no hidden semantics).
   */
  derivationInputs: {
    alignmentScore: number;
    coherenceScore: number;
    basinEntropy: number;
    vetoActive: boolean;
    tierSignal: number;
  };
  
  /** Confidence in classification stability (not truth confidence) */
  lensConfidence: number;
}

// =============================================================================
// 3. PROVENANCE ANCHOR (CHR8 - Integrity)
// =============================================================================

/**
 * ProvenanceAnchor - Ties witness receipt to canonical organism timeline.
 * 
 * Ensures this receipt is not a "floating fact" but a derivative of reality.
 * Every SX1 record MUST include provenance that ties back to CSN-1/Telemetry.
 * If the canonical chain can't reproduce it, it's rejected.
 */
export interface ProvenanceAnchor {
  /** Hash of canonical organism snapshot used to derive this witness record */
  sourceStateHash: HashHex;
  
  /** Canonical receipt IDs (CSN-1 WORM) that cover the same tick window */
  sourceReceiptIds: ReceiptId[];
  
  /** Which canonical subsystems contributed to the source snapshot */
  sources: CanonicalSource[];
  
  /** Canonical chain height (if available) for replay ordering */
  canonicalHeight?: number;
}

// =============================================================================
// 4. CHAIN INTEGRITY (WORM-compatible)
// =============================================================================

/**
 * ChainIntegrity - Hash chain for tamper-evident witness log.
 */
export interface ChainIntegrity {
  /** Hash of the previous witness receipt */
  previousWitnessHash: HashHex;
  
  /** Hash of this witness receipt: HMAC(previous + vector + provenance) */
  witnessHash: HashHex;
  
  /** Optional HMAC signature for additional tamper resistance */
  witnessHmac?: string;
}

// =============================================================================
// 5. WITNESS RECEIPT (The Immutable Record)
// =============================================================================

/**
 * WitnessReceipt - Notarized sensory event.
 * 
 * This is allowed to persist, but ONLY as a derivative of canonical state.
 * It always contains the raw proprioceptive vector (primary truth).
 * Lenses are optional and never authoritative.
 */
export interface WitnessReceipt {
  receiptId: ReceiptId;
  
  tick: Tick;
  timestampMs: EpochMs;
  
  /** Provenance anchor to canonical organism state */
  provenance: ProvenanceAnchor;
  
  /** Raw sensory truth - ALWAYS present */
  vector: ProprioceptiveVector;
  
  /** Derived views - optional and versioned */
  lenses: ZoneLensResult[];
  
  /** Chain integrity (SX1-local hash chain) */
  integrity: ChainIntegrity;
  
  /** Constitutional pain signal if integrity/derivability fails */
  painSignal?: PainSignal;
}

// =============================================================================
// 6. PAIN SIGNALS (Constitutional Sensation)
// =============================================================================

export type PainSeverity = 
  | 'DISCOMFORT'   // Minor deviation, self-correctable
  | 'DISTRESS'     // Significant issue, attention required
  | 'AGONY';       // Critical failure, constitutional violation

export type PainKind =
  | 'DERIVABILITY_FAILURE'    // Cannot reproduce from canonical state
  | 'CHAIN_INTEGRITY_BREAK'   // Hash chain verification failed
  | 'CANONICAL_REPLAY_GAP'    // Gap in canonical chain
  | 'SOURCE_MISMATCH'         // Canonical source disagrees with record
  | 'UNSUPPORTED_SIGNAL';     // Unknown metric type

/**
 * PainSignal - Constitutional sensation (NOT a log error).
 * 
 * A sensory input indicating structural violation.
 * Emitted when chain integrity breaks or derivability fails.
 * This is still non-actuating: sensory feedback, not motor control.
 */
export interface PainSignal {
  kind: PainKind;
  severity: PainSeverity;
  
  /** Module/location causing pain */
  location: string;
  
  /** Human-readable detail (avoid making logic depend on this) */
  message: string;
  
  /** The sensation at the moment of pain */
  vectorSnapshot: ProprioceptiveVector;
  
  /** Structured metadata for programmatic handling */
  meta?: Record<string, unknown>;
}

// =============================================================================
// 7. LEDGER CONFIGURATION
// =============================================================================

/** Maximum witness receipts in bounded window (prevents memory competition) */
export const MAX_WITNESS_RECEIPTS = 100;

/** Genesis hash anchor for boot sequence */
export const GENESIS_WITNESS_HASH = '0x0000000000000000000000000000000000000000000000000000000000000000' as HashHex;

// =============================================================================
// 8. UTILITY MARKER (No Actuation Enforcement)
// =============================================================================

/**
 * NoActuation marker - For compile-time enforcement.
 * SX1 modules can be required to satisfy this type.
 */
export type NoActuation = {
  readonly __sx1NoActuation: unique symbol;
};

// =============================================================================
// 9. API RESPONSE TYPES
// =============================================================================

export interface WitnessLatestResponse {
  latest: WitnessReceipt | null;
  ledgerLength: number;
}

export interface WitnessStreamEvent {
  type: 'witness';
  receipt: WitnessReceipt;
}

export interface ReplayResponse {
  tick: Tick;
  receipt: WitnessReceipt | null;
  reconstructedFromCanonical: boolean;
}

// =============================================================================
// 10. TOWER STATE (For Telemetry Snapshot from Tower Grid)
// =============================================================================

/**
 * TowerState - Individual tower metrics from the semantic tower grid.
 * Used to build TelemetrySnapshot for somatic feedback processing.
 */
export interface TowerState {
  readonly id: string;
  readonly name: string;
  readonly alignment: number;      // 0-1, how well tower aligns with query
  readonly activation: number;     // 0-1, current activation level
  readonly coherence: number;      // 0-1, internal consistency
  readonly snr: number;            // signal-to-noise ratio
  readonly isActive: boolean;
  readonly isCandidate: boolean;
  readonly isWinner: boolean;
}

// =============================================================================
// 11. ROUTING STATUS
// =============================================================================

export type RoutingStatus = 
  | 'IDLE'           // No active query
  | 'PHATIC'         // Social/greeting interaction
  | 'ORBIT'          // Exploring, no lock yet
  | 'CAPTURE'        // Locked onto a tower
  | 'CRYSTALLIZING'  // Finalizing response
  | 'NO_MATCH';      // No suitable tower found

// =============================================================================
// 12. TELEMETRY SNAPSHOT (Input from Tower Grid)
// =============================================================================

/**
 * TelemetrySnapshot - Single point-in-time system state from tower grid.
 * This is the input to SX1 somatic processing.
 */
export interface TelemetrySnapshot {
  readonly tick: Tick;
  readonly timestamp: EpochMs;
  
  // Tower Competition State
  readonly towers: readonly TowerState[];
  readonly activeTowers: readonly string[];
  readonly candidates: readonly string[];
  readonly winner: string | null;
  
  // Query Coordination
  readonly queryCoord: {
    readonly u: number;
    readonly v: number;
    readonly w: number;
  } | null;
  
  // System Metrics
  readonly routingStatus: RoutingStatus;
  readonly globalCoherence: number;
  readonly snr: number;
  readonly entropy: number;
  readonly atpAvailable: number;
  readonly stress: number;
}

// =============================================================================
// 13. SOMATIC STATE (Conscious Body Awareness)
// =============================================================================

export type StressLevel = 'calm' | 'alert' | 'stressed' | 'overwhelmed';
export type CognitiveLoad = 'light' | 'moderate' | 'heavy' | 'saturated';

/**
 * SomaticState - High-level body awareness for next-context injection.
 * This is what gets injected into the motor handler for body-aware processing.
 */
export interface SomaticState {
  // Clarity & Load
  readonly globalClarity: number;
  readonly cognitiveLoad: CognitiveLoad;
  
  // Topic & Routing
  readonly dominantTopic: string | null;
  readonly routingStatus: RoutingStatus;
  readonly winner: string | null;
  
  // System Health
  readonly stressLevel: StressLevel;
  readonly stress: number;
  readonly coherence: number;
  readonly entropy: number;
  
  // Competition Summary
  readonly candidateCount: number;
  readonly activeTowerCount: number;
  readonly competitionIntensity: number;
  
  // Timestamps
  readonly tick: Tick;
  readonly timestamp: EpochMs;
  
  // Derived Recommendations
  readonly needsClarification: boolean;
  readonly shouldDampen: boolean;
  readonly shouldAllowMore: boolean;
}

// =============================================================================
// 14. AUTONOMIC REGULATION
// =============================================================================

export type AutonomicAction = 
  | 'NONE'           // No intervention needed
  | 'DAMPEN_GAIN'    // Reduce sensitivity (stress > 0.9)
  | 'CLARIFY'        // Request clarification (high entropy + many candidates)
  | 'ALLOW_MORE'     // Widen search (NO_MATCH + few candidates)
  | 'STABILIZE';     // General stabilization request

export interface AutonomicRecommendation {
  readonly action: AutonomicAction;
  readonly reason: string;
  readonly confidence: number;
  readonly somaticState: SomaticState;
  readonly witnessReceipt: WitnessReceipt | null;
}

// =============================================================================
// 15. SOMATIC AWARE CONTEXT (For Next-Context Injection)
// =============================================================================

/**
 * SomaticAwareContext - Extension interface for injecting somatic awareness.
 */
export interface SomaticAwareContext {
  somaticAwareness?: SomaticState;
  lastRegulationAction?: AutonomicAction;
  bodyStateHash?: string;
}

// =============================================================================
// 16. SX1 CONSTANTS
// =============================================================================

export const SX1_CONSTANTS = {
  // Thresholds
  STRESS_DAMPEN_THRESHOLD: 0.9,
  ENTROPY_CLARIFY_THRESHOLD: 0.9,
  CANDIDATE_CLARIFY_THRESHOLD: 50,
  CANDIDATE_ALLOW_MORE_THRESHOLD: 2,
  
  // Throttling
  FEEDBACK_THROTTLE_MS: 100,
  HISTORY_WINDOW_SIZE: 50,
  
  // Stress Levels
  STRESS_CALM_MAX: 0.3,
  STRESS_ALERT_MAX: 0.6,
  STRESS_STRESSED_MAX: 0.9,
  // > 0.9 = overwhelmed
  
  // Cognitive Load
  LOAD_LIGHT_MAX_CANDIDATES: 2,
  LOAD_MODERATE_MAX_CANDIDATES: 5,
  LOAD_HEAVY_MAX_CANDIDATES: 10,
  // > 10 = saturated
} as const;

// =============================================================================
// 17. TYPE GUARDS
// =============================================================================

export function isTelemetrySnapshot(obj: unknown): obj is TelemetrySnapshot {
  if (typeof obj !== 'object' || obj === null) return false;
  const snap = obj as Record<string, unknown>;
  return (
    typeof snap.tick === 'number' &&
    typeof snap.timestamp === 'number' &&
    Array.isArray(snap.towers) &&
    typeof snap.globalCoherence === 'number' &&
    typeof snap.stress === 'number'
  );
}

export function isSomaticState(obj: unknown): obj is SomaticState {
  if (typeof obj !== 'object' || obj === null) return false;
  const state = obj as Record<string, unknown>;
  return (
    typeof state.globalClarity === 'number' &&
    typeof state.cognitiveLoad === 'string' &&
    typeof state.stressLevel === 'string' &&
    typeof state.tick === 'number'
  );
}
