/**
 * WORM (Write-Once Read-Many) Receipt Types
 * BioLLM Single-Node Governance Layer
 * 
 * The WORM journal is the foundation of trust in single-node operation.
 * Since there is no physical quorum, the WORM chain becomes the incorruptible witness.
 * 
 * Key Invariant: Time replaces topology as the separation mechanism.
 * 
 * @module csn1/types/worm
 * @version 1.0.0
 * @author TGA1 (Michael)
 */

import {
  Hash256,
  Signature,
  EpochMs,
  UniqueId,
  GovernanceTier,
  SubsystemClass,
  MismatchType,
  MismatchSeverity,
} from './primitives';

// =============================================================================
// WORM RECEIPT CORE
// =============================================================================

/**
 * Emission status for WORM receipts
 */
export enum EmissionStatus {
  /** Receipt created but not yet persisted */
  PENDING = 'PENDING',
  
  /** Receipt successfully persisted */
  EMITTED = 'EMITTED',
  
  /** Receipt persistence failed */
  FAILED = 'FAILED',
}

/**
 * Core WORM Receipt structure.
 * This is the fundamental unit of the audit trail.
 * 
 * CRITICAL: Once emitted, a receipt cannot be modified or deleted.
 * The prevReceiptHash creates a tamper-evident chain.
 */
export interface WORMReceipt {
  /** Unique identifier for this receipt */
  receiptId: UniqueId;
  
  /** Type of event this receipt records */
  eventType: WORMEventType;
  
  /** Governance tier of the recorded action */
  tier: GovernanceTier;
  
  /** Which subsystem emitted this receipt */
  emitter: SubsystemClass;
  
  /** Sequence number in the chain (monotonically increasing) */
  sequence: number;
  
  /** When this receipt was created */
  timestamp: EpochMs;
  
  /** Hash of the previous receipt in chain (creates tamper-evidence) */
  prevReceiptHash: Hash256;
  
  /** Hash of this receipt's content (for verification) */
  contentHash: Hash256;
  
  /** The actual event payload */
  payload: WORMPayload;
  
  /** Ed25519 signature over the receipt */
  signature: Signature;
  
  /** Current emission status */
  emissionStatus: EmissionStatus;
}

/**
 * WORM event types - comprehensive taxonomy of auditable events
 */
export enum WORMEventType {
  // === CHAIN MANAGEMENT ===
  /** Chain initialized (genesis receipt) */
  CHAIN_GENESIS = 'CHAIN_GENESIS',
  /** Chain recovered from persistence */
  CHAIN_RECOVERED = 'CHAIN_RECOVERED',
  /** Chain integrity verified */
  CHAIN_VERIFIED = 'CHAIN_VERIFIED',
  
  // === AUTHORIZATION ===
  /** Authorization requested */
  AUTH_REQUESTED = 'AUTH_REQUESTED',
  /** Authorization granted */
  AUTH_GRANTED = 'AUTH_GRANTED',
  /** Authorization denied */
  AUTH_DENIED = 'AUTH_DENIED',
  /** 2FA commitment (hash before reveal) */
  TFA_COMMITMENT = 'TFA_COMMITMENT',
  /** 2FA validation complete */
  TFA_VALIDATED = 'TFA_VALIDATED',
  
  // === INTEGRITY ===
  /** MutS scan started */
  MUTS_SCAN_START = 'MUTS_SCAN_START',
  /** MutS scan completed */
  MUTS_SCAN_COMPLETE = 'MUTS_SCAN_COMPLETE',
  /** Mismatch detected */
  MISMATCH_DETECTED = 'MISMATCH_DETECTED',
  /** Self-repair attempted */
  REPAIR_ATTEMPTED = 'REPAIR_ATTEMPTED',
  /** Self-repair succeeded */
  REPAIR_SUCCEEDED = 'REPAIR_SUCCEEDED',
  /** Self-repair failed */
  REPAIR_FAILED = 'REPAIR_FAILED',
  /** Sacred boundary enforced (forbidden action blocked) */
  BOUNDARY_ENFORCED = 'BOUNDARY_ENFORCED',
  
  // === STATE CHANGES ===
  /** Subsystem status changed */
  SUBSYSTEM_STATUS_CHANGE = 'SUBSYSTEM_STATUS_CHANGE',
  /** Health state changed */
  HEALTH_STATE_CHANGE = 'HEALTH_STATE_CHANGE',
  /** Fever level changed */
  FEVER_CHANGE = 'FEVER_CHANGE',
  /** Quarantine triggered */
  QUARANTINE_TRIGGERED = 'QUARANTINE_TRIGGERED',
  /** Quarantine released */
  QUARANTINE_RELEASED = 'QUARANTINE_RELEASED',
  /** Halt initiated */
  HALT_INITIATED = 'HALT_INITIATED',
  /** Halt released */
  HALT_RELEASED = 'HALT_RELEASED',
  /** Skeleton mode entered */
  SKELETON_ENTERED = 'SKELETON_ENTERED',
  /** Skeleton mode exited */
  SKELETON_EXITED = 'SKELETON_EXITED',
  
  // === RESOURCES ===
  /** ATP budget warning */
  ATP_WARNING = 'ATP_WARNING',
  /** ATP exhaustion */
  ATP_EXHAUSTED = 'ATP_EXHAUSTED',
  /** ATP recovered */
  ATP_RECOVERED = 'ATP_RECOVERED',
  
  // === HOX ===
  /** HOX directive violated */
  HOX_VIOLATION = 'HOX_VIOLATION',
  /** HOX block applied */
  HOX_BLOCK = 'HOX_BLOCK',
  
  // === EM/LORENZ ===
  /** EM coupling changed */
  EM_COUPLING_CHANGE = 'EM_COUPLING_CHANGE',
  /** EM state reset (safety action) */
  EM_RESET = 'EM_RESET',
  /** Cognitive mode changed */
  MODE_CHANGE = 'MODE_CHANGE',
  
  // === SIGNALING ===
  /** Autocrine signal emitted */
  SIGNAL_AUTOCRINE = 'SIGNAL_AUTOCRINE',
  /** Paracrine signal emitted */
  SIGNAL_PARACRINE = 'SIGNAL_PARACRINE',
  /** Endocrine broadcast emitted */
  SIGNAL_ENDOCRINE = 'SIGNAL_ENDOCRINE',
  /** Synaptic (point-to-point) signal emitted */
  SIGNAL_SYNAPTIC = 'SIGNAL_SYNAPTIC',
  
  // === LOCKDOWN (Multi-2FA Sentinel) ===
  /** Lockdown sequence initiated */
  LOCKDOWN_INITIATED = 'LOCKDOWN_INITIATED',
  /** Encrypted challenge issued to TGA1 */
  LOCKDOWN_CHALLENGE_ISSUED = 'LOCKDOWN_CHALLENGE_ISSUED',
  /** TGA1 confirmed lockdown with correct pre-image */
  LOCKDOWN_CONFIRMED = 'LOCKDOWN_CONFIRMED',
  /** Failsafe door sealed - terminal safe mode */
  LOCKDOWN_SEALED = 'LOCKDOWN_SEALED',
  /** Chain locked pending TGA1 authorization */
  CHAIN_LOCKDOWN = 'CHAIN_LOCKDOWN',
  
  // === GATE OPERATIONS ===
  /** Gate token issued for authorized operation */
  GATE_TOKEN_ISSUED = 'GATE_TOKEN_ISSUED',
  /** Gate token denied - unauthorized */
  GATE_TOKEN_DENIED = 'GATE_TOKEN_DENIED',
  /** Sacred boundary violation blocked */
  BOUNDARY_VIOLATION_BLOCKED = 'BOUNDARY_VIOLATION_BLOCKED',
  
  // === ATP BUDGET ===
  /** ATP budget granted to subsystem */
  ATP_BUDGET_GRANTED = 'ATP_BUDGET_GRANTED',
  /** ATP budget denied to subsystem */
  ATP_BUDGET_DENIED = 'ATP_BUDGET_DENIED',
  /** 2FA validation taxed ATP */
  ATP_2FA_TAX = 'ATP_2FA_TAX',
  
  // === DRIFT DETECTION ===
  /** Constitutional drift detected */
  CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT',
  /** Code/component drift detected */
  CODE_DRIFT = 'CODE_DRIFT',
  /** HOX spatial drift detected */
  HOX_DRIFT = 'HOX_DRIFT',
  /** Chain verification failed */
  CHAIN_VERIFICATION_FAILED = 'CHAIN_VERIFICATION_FAILED',
  
  // === REPAIR ORCHESTRATION ===
  /** MutL repair applied */
  MUTL_REPAIR_APPLIED = 'MUTL_REPAIR_APPLIED',
  /** Repair requires TGA1 escalation */
  REPAIR_ESCALATION_REQUIRED = 'REPAIR_ESCALATION_REQUIRED',
  
  // === CASCADE ===
  /** Cascade recovery failure */
  CASCADE_RECOVERY_FAILURE = 'CASCADE_RECOVERY_FAILURE',
  /** Chemotaxis gradient decayed */
  GRADIENT_DECAY = 'GRADIENT_DECAY',
  
  // === COGNITION ===
  /** Inference started */
  INFERENCE_START = 'INFERENCE_START',
  /** Inference completed */
  INFERENCE_COMPLETE = 'INFERENCE_COMPLETE',
  /** Inference failed */
  INFERENCE_FAILED = 'INFERENCE_FAILED',
  
  // === MANIFEST ===
  /** Manifest loaded */
  MANIFEST_LOADED = 'MANIFEST_LOADED',
  /** Manifest verified */
  MANIFEST_VERIFIED = 'MANIFEST_VERIFIED',
  /** Manifest verification failed */
  MANIFEST_FAILED = 'MANIFEST_FAILED',
  
  // === ESCALATION ===
  /** Escalation to TGA1 initiated */
  ESCALATION_INITIATED = 'ESCALATION_INITIATED',
  /** Escalation acknowledged */
  ESCALATION_ACKNOWLEDGED = 'ESCALATION_ACKNOWLEDGED',
  /** Escalation resolved */
  ESCALATION_RESOLVED = 'ESCALATION_RESOLVED',
  /** Escalation expired */
  ESCALATION_EXPIRED = 'ESCALATION_EXPIRED',
}

// =============================================================================
// WORM PAYLOAD TYPES
// =============================================================================

/**
 * Base payload interface - all payloads must include evidence hash
 * Additional properties are allowed for specific event types.
 */
export interface WORMPayloadBase {
  /** Hash of the evidence/data being recorded */
  evidenceHash: Hash256;
  
  /** Human-readable description */
  description: string;
  
  /** Optional correlation ID for related events */
  correlationId?: UniqueId;
  
  /** Allow additional properties for flexibility */
  [key: string]: unknown;
}

/**
 * Authorization request payload
 */
export interface AuthRequestPayload extends WORMPayloadBase {
  requestedOperation: string;
  requestedScope: string;
  requestingSubsystem: SubsystemClass;
  targetSubsystem: SubsystemClass;
}

/**
 * Authorization decision payload
 */
export interface AuthDecisionPayload extends WORMPayloadBase {
  requestReceiptId: UniqueId;
  decision: 'GRANTED' | 'DENIED';
  reason: string;
  expiresAt?: EpochMs;
}

/**
 * 2FA commitment payload (hash before reveal)
 */
export interface TFACommitmentPayload extends WORMPayloadBase {
  /** Hash of the proposal (content not yet revealed) */
  proposalHash: Hash256;
  
  /** Nonce for this authorization */
  nonce: string;
  
  /** When this commitment expires */
  expiresAt: EpochMs;
}

/**
 * 2FA validation payload
 */
export interface TFAValidationPayload extends WORMPayloadBase {
  /** Reference to the commitment receipt */
  commitmentReceiptId: UniqueId;
  
  /** The revealed proposal content hash (must match commitment) */
  revealedHash: Hash256;
  
  /** Whether hashes matched */
  hashMatch: boolean;
  
  /** Validation result */
  valid: boolean;
}

/**
 * Mismatch detection payload
 */
export interface MismatchPayload extends WORMPayloadBase {
  mismatchId: UniqueId;
  mismatchType: MismatchType;
  severity: MismatchSeverity;
  target: {
    path: string;
    expectedHash?: Hash256;
    actualHash?: Hash256;
  };
  selfRepairable: boolean;
}

/**
 * Repair action payload
 */
export interface RepairPayload extends WORMPayloadBase {
  mismatchId: UniqueId;
  action: string;
  success: boolean;
  previousValue?: unknown;
  newValue?: unknown;
  failureReason?: string;
}

/**
 * State change payload
 */
export interface StateChangePayload extends WORMPayloadBase {
  subsystem: SubsystemClass;
  previousState: string;
  newState: string;
  trigger: string;
}

/**
 * Fever change payload
 */
export interface FeverPayload extends WORMPayloadBase {
  previousLevel: number;
  newLevel: number;
  previousMode: string;
  newMode: string;
  triggers: string[];
}

/**
 * EM/Lorenz state payload
 */
export interface EMStatePayload extends WORMPayloadBase {
  lorenzX: number;
  lorenzY: number;
  lorenzZ: number;
  alpha: number;
  cognitiveMode: string;
  stabilityScore: number;
}

/**
 * Signal payload (autocrine/paracrine/endocrine)
 */
export interface SignalPayload extends WORMPayloadBase {
  signalType: 'AUTOCRINE' | 'PARACRINE' | 'ENDOCRINE';
  source: SubsystemClass;
  target?: SubsystemClass | 'ALL';
  threatType?: string;
  threatLevel?: number;
  instruction?: string;
  ttlMs?: number;
}

/**
 * Escalation payload
 */
export interface EscalationPayload extends WORMPayloadBase {
  escalationId: UniqueId;
  reason: string;
  escalatedTo: 'TGA1';
  relatedMismatchId?: UniqueId;
  expiresAt: EpochMs;
  status: 'PENDING' | 'ACKNOWLEDGED' | 'RESOLVED' | 'EXPIRED';
}

/**
 * Union type for all WORM payloads
 */
export type WORMPayload =
  | WORMPayloadBase
  | AuthRequestPayload
  | AuthDecisionPayload
  | TFACommitmentPayload
  | TFAValidationPayload
  | MismatchPayload
  | RepairPayload
  | StateChangePayload
  | FeverPayload
  | EMStatePayload
  | SignalPayload
  | EscalationPayload;

// =============================================================================
// WORM CHAIN STATUS
// =============================================================================

/**
 * Status of the WORM chain
 */
export interface WORMChainStatus {
  /** Whether the chain has been initialized */
  initialized: boolean;
  
  /** Total number of receipts in chain */
  receiptCount: number;
  
  /** Current sequence number */
  currentSequence: number;
  
  /** Hash of the most recent receipt */
  headHash: Hash256;
  
  /** When the chain was created */
  createdAt: EpochMs;
  
  /** When the last receipt was added */
  lastReceiptAt: EpochMs;
  
  /** Whether chain integrity has been verified */
  integrityVerified: boolean;
  
  /** When integrity was last verified */
  lastVerifiedAt?: EpochMs;
  
  /** Any integrity issues found */
  integrityIssues: string[];
}

/**
 * Result of chain verification
 */
export interface ChainVerificationResult {
  valid: boolean;
  receiptsChecked: number;
  receiptsValid: number;
  firstInvalidSequence?: number;
  issues: Array<{
    sequence: number;
    receiptId: UniqueId;
    issue: string;
  }>;
}

// =============================================================================
// GENESIS RECEIPT
// =============================================================================

/**
 * Genesis payload for chain initialization
 */
export interface GenesisPayload extends WORMPayloadBase {
  /** Version of the WORM system */
  version: string;
  
  /** Hash of the initial constitution */
  constitutionHash: Hash256;
  
  /** Hash of the HOX directives */
  hoxHash: Hash256;
  
  /** TGA1 identifier */
  tga1Id: string;
  
  /** System identifier */
  systemId: string;
  
  /** Initial configuration hash */
  configHash: Hash256;
}

/**
 * Create the special "null hash" for genesis receipt
 * The genesis receipt has no previous receipt, so it uses this sentinel value.
 */
export const GENESIS_PREV_HASH: Hash256 = 
  '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Minimum time between receipts to prevent race conditions (ms)
 */
export const MIN_RECEIPT_INTERVAL_MS = 1;

/**
 * Maximum receipts to keep in memory before forcing persistence
 */
export const MAX_MEMORY_RECEIPTS = 10000;
