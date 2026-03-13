/**
 * CSN-1 Type System Index
 * BioLLM Single-Node Governance Layer
 * 
 * Clean exports for all CSN-1 types.
 * 
 * @module csn1/types
 * @version 1.0.0
 */

// Primitive types and classifications
export {
  // Cryptographic primitives
  Hash256,
  Signature,
  EpochMs,
  UniqueId,
  
  // Classifications
  SubsystemClass,
  GovernanceTier,
  AuthScope,
  RingLevel,
  
  // Sacred boundary
  SelfRepairAction,
  ForbiddenAction,
  
  // System states
  HealthState,
  SubsystemStatus,
  
  // Mismatch types
  MismatchType,
  MismatchSeverity,
  
  // Utility functions
  nowMs,
  generateId,
  isWithinSacredBoundary,
  isForbiddenAction,
  tierToMinRing,
  mismatchDefaultSeverity,
} from './primitives';

// WORM types
export {
  // Core receipt
  EmissionStatus,
  WORMReceipt,
  WORMEventType,
  
  // Payload types
  WORMPayloadBase,
  AuthRequestPayload,
  AuthDecisionPayload,
  TFACommitmentPayload,
  TFAValidationPayload,
  MismatchPayload,
  RepairPayload,
  StateChangePayload,
  FeverPayload,
  EMStatePayload,
  SignalPayload,
  EscalationPayload,
  WORMPayload,
  
  // Chain status
  WORMChainStatus,
  ChainVerificationResult,
  
  // Genesis
  GenesisPayload,
  GENESIS_PREV_HASH,
  MIN_RECEIPT_INTERVAL_MS,
  MAX_MEMORY_RECEIPTS,
} from './worm';
