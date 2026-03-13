/**
 * WORM (Write-Once Read-Many) Types
 * ==================================
 * 
 * Defines the immutable audit trail structure.
 * "Time replaces topology as the separation mechanism."
 * 
 * Since there is no physical quorum, the WORM chain becomes the incorruptible witness.
 */

import {
  Hash256,
  Signature,
  EpochMs,
  UniqueId,
  GovernanceTier,
  SubsystemClass,
  HealthState,
  CognitiveMode,
} from '../types/primitives';

// ============================================================================
// EVENT TYPES
// ============================================================================

/**
 * All possible event types that can be logged to the WORM chain.
 */
export enum WORMEventType {
  // === GOVERNANCE ===
  SYSTEM_START = 'SYSTEM_START',
  SYSTEM_SHUTDOWN = 'SYSTEM_SHUTDOWN',
  CONFIG_CHANGE = 'CONFIG_CHANGE',
  CONSTITUTION_VERIFIED = 'CONSTITUTION_VERIFIED',
  TGA1_AUTHORIZATION = 'TGA1_AUTHORIZATION',
  
  // === HEALTH ===
  HEALTH_STATE_CHANGE = 'HEALTH_STATE_CHANGE',
  MISMATCH_DETECTED = 'MISMATCH_DETECTED',
  MISMATCH_RESOLVED = 'MISMATCH_RESOLVED',
  INTEGRITY_SCAN = 'INTEGRITY_SCAN',
  
  // === EMERGENCY ===
  SKELETON_ENTER = 'SKELETON_ENTER',
  SKELETON_EXIT = 'SKELETON_EXIT',
  HALT_ENTER = 'HALT_ENTER',
  HALT_EXIT = 'HALT_EXIT',
  EMERGENCY_ESCALATION = 'EMERGENCY_ESCALATION',
  
  // === SELF-REPAIR ===
  SELF_REPAIR_INITIATED = 'SELF_REPAIR_INITIATED',
  SELF_REPAIR_COMPLETED = 'SELF_REPAIR_COMPLETED',
  SELF_REPAIR_FAILED = 'SELF_REPAIR_FAILED',
  
  // === COGNITIVE ===
  PIPELINE_STARTED = 'PIPELINE_STARTED',
  PIPELINE_COMPLETED = 'PIPELINE_COMPLETED',
  PIPELINE_FAILED = 'PIPELINE_FAILED',
  MEMORY_WRITE = 'MEMORY_WRITE',
  
  // === EM/LORENZ ===
  EM_COUPLING_CHANGE = 'EM_COUPLING_CHANGE',
  EM_RESET = 'EM_RESET',
  MODE_CHANGE = 'MODE_CHANGE',
  LORENZ_SNAPSHOT = 'LORENZ_SNAPSHOT',
  
  // === AUDIT ===
  AUDIT_REQUESTED = 'AUDIT_REQUESTED',
  CHAIN_VERIFIED = 'CHAIN_VERIFIED',
  CHAIN_CORRUPTION_DETECTED = 'CHAIN_CORRUPTION_DETECTED',
  
  // === CSN-2 MANIFEST ===
  MANIFEST_LOADED = 'MANIFEST_LOADED',
  MANIFEST_VERIFIED = 'MANIFEST_VERIFIED',
  MANIFEST_FAILED = 'MANIFEST_FAILED',
  
  // === CSN-2 MUTS/MUTL ===
  MUTS_SCAN_START = 'MUTS_SCAN_START',
  MUTS_SCAN_COMPLETE = 'MUTS_SCAN_COMPLETE',
  REPAIR_ATTEMPTED = 'REPAIR_ATTEMPTED',
  REPAIR_SUCCEEDED = 'REPAIR_SUCCEEDED',
  REPAIR_FAILED = 'REPAIR_FAILED',
  ESCALATION_CREATED = 'ESCALATION_CREATED',
  
  // === CSN-2 ATP ===
  ATP_BUDGET_WARNING = 'ATP_BUDGET_WARNING',
  ATP_BUDGET_CRITICAL = 'ATP_BUDGET_CRITICAL',
  ATP_EXHAUSTION = 'ATP_EXHAUSTION',
  ATP_FEVER = 'ATP_FEVER',
  ATP_BUDGET_GRANTED = 'ATP_BUDGET_GRANTED',
  ATP_BUDGET_DENIED = 'ATP_BUDGET_DENIED',
  
  // === CSN-2 HOX ===
  HOX_VIOLATION = 'HOX_VIOLATION',
  
  // === CSN-2 GATE ===
  AUTH_GRANTED = 'AUTH_GRANTED',
  AUTH_DENIED = 'AUTH_DENIED',
  BOUNDARY_ENFORCED = 'BOUNDARY_ENFORCED',
  SACRED_BOUNDARY_VIOLATION = 'SACRED_BOUNDARY_VIOLATION',
  GATE_TOKEN_ISSUED = 'GATE_TOKEN_ISSUED',
  GATE_TOKEN_DENIED = 'GATE_TOKEN_DENIED',
  BOUNDARY_VIOLATION_BLOCKED = 'BOUNDARY_VIOLATION_BLOCKED',
  
  // === CSN-3 LOCKDOWN PROTOCOL ===
  LOCKDOWN_INITIATED = 'LOCKDOWN_INITIATED',
  LOCKDOWN_CHALLENGE_ISSUED = 'LOCKDOWN_CHALLENGE_ISSUED',
  LOCKDOWN_CONFIRMED = 'LOCKDOWN_CONFIRMED',
  LOCKDOWN_SEALED = 'LOCKDOWN_SEALED',
  CHAIN_LOCKDOWN = 'CHAIN_LOCKDOWN',
  
  // === CSN-3 ATP BUDGET ===
  ATP_2FA_TAX = 'ATP_2FA_TAX',
  
  // === CSN-3 DRIFT DETECTION ===
  CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT',
  CODE_DRIFT = 'CODE_DRIFT',
  HOX_DRIFT = 'HOX_DRIFT',
  CHAIN_VERIFICATION_FAILED = 'CHAIN_VERIFICATION_FAILED',
  
  // === CSN-3 REPAIR ORCHESTRATION ===
  MUTL_REPAIR_APPLIED = 'MUTL_REPAIR_APPLIED',
  REPAIR_ESCALATION_REQUIRED = 'REPAIR_ESCALATION_REQUIRED',
  
  // === CSN-3 CASCADE ===
  CASCADE_STARTED = 'CASCADE_STARTED',
  CASCADE_COMPLETED = 'CASCADE_COMPLETED',
  CASCADE_ABORTED = 'CASCADE_ABORTED',
  CASCADE_SPIRAL_DETECTED = 'CASCADE_SPIRAL_DETECTED',
  CASCADE_RECOVERY_FAILURE = 'CASCADE_RECOVERY_FAILURE',
  GRADIENT_DECAY = 'GRADIENT_DECAY',
  
  // === CSN-3 SIGNALING ===
  SIGNAL_EMITTED = 'SIGNAL_EMITTED',
  SIGNAL_DELIVERED = 'SIGNAL_DELIVERED',
  SIGNAL_EXPIRED = 'SIGNAL_EXPIRED',
  SIGNAL_AUTOCRINE = 'SIGNAL_AUTOCRINE',
  SIGNAL_PARACRINE = 'SIGNAL_PARACRINE',
  SIGNAL_ENDOCRINE = 'SIGNAL_ENDOCRINE',
  SIGNAL_SYNAPTIC = 'SIGNAL_SYNAPTIC',
  
  // === CSN-3 FEVER ===
  FEVER_TRIGGER_ADDED = 'FEVER_TRIGGER_ADDED',
  FEVER_TRIGGER_RESOLVED = 'FEVER_TRIGGER_RESOLVED',
  FEVER_MODE_CHANGE = 'FEVER_MODE_CHANGE',
  FEVER_SKELETON_TRIGGERED = 'FEVER_SKELETON_TRIGGERED',
  
  // === CHR11 TICK CLOCK ===
  TICK_CLOCK_INIT = 'TICK_CLOCK_INIT',
  TICK_CLOCK_START = 'TICK_CLOCK_START',
  TICK_CLOCK_STOP = 'TICK_CLOCK_STOP',
  TICK_CLOCK_HALT = 'TICK_CLOCK_HALT',
  TICK_CLOCK_RESUME = 'TICK_CLOCK_RESUME',
  TICK_ADVANCE = 'TICK_ADVANCE',
  TICK_RATE_CHANGE = 'TICK_RATE_CHANGE',
  TICK_MODE_CHANGE = 'TICK_MODE_CHANGE',
  TICK_TIMEOUT = 'TICK_TIMEOUT',
  TICK_GATE_DENIAL = 'TICK_GATE_DENIAL',
  TICK_LAMBDA_CHANGE = 'TICK_LAMBDA_CHANGE',
  
  // === L5 GAP RESOLUTION OBSERVERS ===
  QUERY_NORMALIZED = 'QUERY_NORMALIZED',
  PHATIC_CLASSIFIED = 'PHATIC_CLASSIFIED',
  FALLBACK_TRIGGERED = 'FALLBACK_TRIGGERED',
  DOF_SNAPSHOT = 'DOF_SNAPSHOT',
  WING_TRANSITION = 'WING_TRANSITION',
  NEAR_MISS_LOGGED = 'NEAR_MISS_LOGGED',
  POTENTIATION_CANDIDATE_FLAGGED = 'POTENTIATION_CANDIDATE_FLAGGED',
  POTENTIATION_APPROVED = 'POTENTIATION_APPROVED',
  POTENTIATION_REJECTED = 'POTENTIATION_REJECTED',
  IDENTITY_SEED_ACTIVATED = 'IDENTITY_SEED_ACTIVATED',
}

// ============================================================================
// EMISSION STATUS
// ============================================================================

/**
 * Status of a receipt emission.
 */
export enum EmissionStatus {
  PENDING = 'PENDING',     // Not yet emitted
  EMITTED = 'EMITTED',     // Successfully emitted
  PERSISTED = 'PERSISTED', // Written to disk
  FAILED = 'FAILED',       // Emission failed
}

// ============================================================================
// PAYLOAD TYPES
// ============================================================================

/**
 * Base interface for all WORM payloads.
 */
export interface WORMPayloadBase {
  eventType: WORMEventType;
  message?: string;
}

/**
 * Health state change payload.
 */
export interface HealthChangePayload extends WORMPayloadBase {
  eventType: WORMEventType.HEALTH_STATE_CHANGE;
  previousState: HealthState;
  newState: HealthState;
  reason: string;
}

/**
 * EM state change payload.
 */
export interface EMStatePayload extends WORMPayloadBase {
  eventType: WORMEventType.EM_COUPLING_CHANGE | WORMEventType.EM_RESET | WORMEventType.LORENZ_SNAPSHOT;
  lorenzX: number;
  lorenzY: number;
  lorenzZ: number;
  alpha: number;
  cognitiveMode: CognitiveMode;
  stabilityScore: number;
}

/**
 * Mode change payload.
 */
export interface ModeChangePayload extends WORMPayloadBase {
  eventType: WORMEventType.MODE_CHANGE;
  previousMode: CognitiveMode;
  newMode: CognitiveMode;
  trigger: string;
}

/**
 * Pipeline event payload.
 */
export interface PipelinePayload extends WORMPayloadBase {
  eventType: WORMEventType.PIPELINE_STARTED | WORMEventType.PIPELINE_COMPLETED | WORMEventType.PIPELINE_FAILED;
  pipelineId: string;
  stage?: string;
  durationMs?: number;
  error?: string;
}

/**
 * Self-repair payload.
 */
export interface SelfRepairPayload extends WORMPayloadBase {
  eventType: WORMEventType.SELF_REPAIR_INITIATED | WORMEventType.SELF_REPAIR_COMPLETED | WORMEventType.SELF_REPAIR_FAILED;
  action: string;
  subsystem: SubsystemClass;
  result?: string;
  error?: string;
}

/**
 * Generic payload for simple events.
 */
export interface GenericPayload extends WORMPayloadBase {
  data?: Record<string, unknown>;
}

/**
 * Union of all payload types.
 */
export type WORMPayload =
  | HealthChangePayload
  | EMStatePayload
  | ModeChangePayload
  | PipelinePayload
  | SelfRepairPayload
  | GenericPayload;

// ============================================================================
// WORM RECEIPT
// ============================================================================

/**
 * An immutable receipt in the WORM chain.
 * Once emitted, cannot be modified or deleted.
 */
/**
 * GlobalTick branded type for discrete organismic time
 * CHR11 TEMPORAL - The organism's heartbeat
 */
export type GlobalTick = number & { readonly __brand: 'GlobalTick' };

export interface WORMReceipt {
  // === IDENTITY ===
  id: UniqueId;
  sequenceNumber: number;
  
  // === CHAIN ===
  prevReceiptHash: Hash256;
  receiptHash: Hash256;
  
  // === AUTHORIZATION ===
  tier: GovernanceTier;
  constitutionHash: Hash256;
  nonce: string;
  
  // === TEMPORAL ===
  emittedAt: EpochMs;
  /** Discrete organismic time - CHR11 TICK authority */
  tick?: GlobalTick;
  
  // === CONTENT ===
  eventType: WORMEventType;
  payload: WORMPayload;
  
  // === ATTESTATION ===
  signature: Signature;
  emissionStatus: EmissionStatus;
}

/**
 * Minimal receipt for chain verification.
 */
export interface ReceiptChainLink {
  id: UniqueId;
  sequenceNumber: number;
  receiptHash: Hash256;
  prevReceiptHash: Hash256;
  emittedAt: EpochMs;
}

// ============================================================================
// CHAIN VERIFICATION
// ============================================================================

/**
 * Result of chain verification.
 */
export interface ChainVerificationResult {
  valid: boolean;
  receiptCount: number;
  firstReceipt?: UniqueId;
  lastReceipt?: UniqueId;
  brokenAt?: number;
  error?: string;
}

// ============================================================================
// QUERY TYPES
// ============================================================================

/**
 * Query parameters for receipt retrieval.
 */
export interface ReceiptQuery {
  eventTypes?: WORMEventType[];
  tiers?: GovernanceTier[];
  fromSequence?: number;
  toSequence?: number;
  fromTime?: EpochMs;
  toTime?: EpochMs;
  limit?: number;
}

/**
 * Summary statistics for the WORM chain.
 */
export interface ChainSummary {
  totalReceipts: number;
  firstReceiptAt?: EpochMs;
  lastReceiptAt?: EpochMs;
  eventTypeCounts: Record<WORMEventType, number>;
  tierCounts: Record<GovernanceTier, number>;
  chainIntegrity: 'VERIFIED' | 'UNVERIFIED' | 'CORRUPTED';
}
