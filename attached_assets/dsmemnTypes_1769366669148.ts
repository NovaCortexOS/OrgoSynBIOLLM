/**
 * DSMemN Types
 * 
 * Canonical WORM (Write Once, Read Many) data structures for NovaCortexOS.
 * These types define the immutable records stored in the constitutional memory.
 * 
 * @module server/nics/dsmemnTypes
 */

// ============================================================================
// SECTION 1: Core WORM Data Interfaces
// ============================================================================

/**
 * ExecutionReceipt - Immutable proof of execution or rejection from NICS
 * 
 * Every operation that passes through NICS generates one of these,
 * regardless of whether it was approved or rejected.
 */
export interface ExecutionReceipt {
  /** Unique receipt identifier */
  receiptId: string;
  
  /** The operation ID this receipt is for */
  operationId: string;
  
  /** Which node submitted the operation */
  sourceNode: 'FORGE' | 'ORACLE' | 'NSE' | 'NICS_REPAIR' | 'SYSTEM';
  
  /** The NICS decision */
  decision: 'EXECUTED' | 'REJECTED';
  
  /** Node Integrity Confidence Check Score at decision time */
  niccScore: number;
  
  /** The constitutional hash active at decision time */
  constitutionalHash: string;
  
  /** Receipt from the underlying runtime (or rejection code) */
  runtimeReceipt: string;
  
  /** When this receipt was created */
  timestamp: number;
  
  /** Optional: reason for rejection */
  rejectionReason?: string;
}

/**
 * GovernanceTrace - Record of reasoning and state changes from GTE/X1.7
 * 
 * Captures the "why" behind decisions, separate from the "what" (ExecutionReceipt).
 */
export interface GovernanceTrace {
  /** Unique trace identifier */
  traceId: string;
  
  /** Which node generated this trace */
  nodeId: string;
  
  /** Which architectural layer */
  layer: 'X1.7' | 'XT' | 'EMACI' | 'NICS' | 'DMA' | 'GTE' | 'XI' | 'ORACLE';
  
  /** Severity level */
  severity: 'DEBUG' | 'INFO' | 'WARN' | 'CRITICAL';
  
  /** Human-readable message */
  message: string;
  
  /** Links to an ExecutionReceipt if this trace is related to a decision */
  linkedReceiptId?: string;
  
  /** Additional structured context */
  context?: Record<string, unknown>;
  
  /** When this trace was created */
  timestamp: number;
}

/**
 * StateCheckpoint - Minimal survivability snapshot
 * 
 * Taken at critical moments (startup, shutdown, quarantine, violations).
 * Contains only what's needed to understand system state at that moment.
 */
export interface StateCheckpoint {
  /** Unique checkpoint identifier */
  checkpointId: string;
  
  /** Which node this checkpoint is for */
  nodeId: string;
  
  /** Hash of the node's code at checkpoint time */
  codeHash: string;
  
  /** Hash of the node's configuration at checkpoint time */
  configHash: string;
  
  /** ATP (energy) balance at checkpoint time */
  atpBalance: number;
  
  /** Whether the system was quarantined */
  quarantined: boolean;
  
  /** What triggered this checkpoint */
  trigger: 'STARTUP' | 'SHUTDOWN' | 'QUARANTINE' | 'VIOLATION' | 'SCHEDULED' | 'MANUAL';
  
  /** When this checkpoint was created */
  timestamp: number;
}

// ============================================================================
// SECTION 2: Unified Entry Types
// ============================================================================

/**
 * Union type for all DSMemN entry data
 */
export type DSMemNEntryData = ExecutionReceipt | GovernanceTrace | StateCheckpoint;

/**
 * Entry type discriminator
 */
export type DSMemNEntryType = 'RECEIPT' | 'TRACE' | 'CHECKPOINT';

/**
 * The final structure of an entry in the Append-Only Log
 * Includes cryptographic chaining fields for tamper detection
 */
export interface DSMemNLogEntry {
  /** Unique entry identifier */
  entryId: string;
  
  /** What type of data this entry contains */
  dataType: DSMemNEntryType;
  
  /** The actual data (Receipt, Trace, or Checkpoint) */
  data: DSMemNEntryData;
  
  /** When this entry was appended */
  timestamp: number;
  
  // ─────────────────────────────────────────────────────────────────────────
  // CRYPTOGRAPHIC CHAINING FIELDS
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Hash of the previous entry in the chain */
  previousHash: string;
  
  /** Hash of this entry: SHA-256(previousHash + dataType + JSON(data) + timestamp) */
  currentHash: string;
  
  /** Sequence number in the chain (for ordering verification) */
  sequenceNumber: number;
}

// ============================================================================
// SECTION 3: Type Guards
// ============================================================================

export function isExecutionReceipt(data: DSMemNEntryData): data is ExecutionReceipt {
  return 'receiptId' in data && 'decision' in data;
}

export function isGovernanceTrace(data: DSMemNEntryData): data is GovernanceTrace {
  return 'traceId' in data && 'layer' in data;
}

export function isStateCheckpoint(data: DSMemNEntryData): data is StateCheckpoint {
  return 'checkpointId' in data && 'trigger' in data;
}

// ============================================================================
// SECTION 4: Exports
// ============================================================================

export default {
  isExecutionReceipt,
  isGovernanceTrace,
  isStateCheckpoint
};
