/**
 * WORM Module Index
 * BioLLM Single-Node Governance Layer
 * 
 * The WORM (Write-Once Read-Many) system is the foundation of trust
 * in single-node operation. It provides:
 * 
 * 1. Immutable audit trail (receipts cannot be modified or deleted)
 * 2. Tamper-evident chain (each receipt links to previous via hash)
 * 3. Temporal witness (time becomes the quorum in single-node)
 * 4. Fail-closed persistence (Tier II/III events require successful write)
 * 
 * Usage:
 * ```typescript
 * import { initializeWORM, emitReceipt, WORMEventType } from './worm';
 * 
 * // Initialize with persistence
 * await initializeWORM({
 *   constitutionHash: '...',
 *   hoxHash: '...',
 *   configHash: '...',
 *   tga1Id: 'TGA1',
 *   systemId: 'biollm-001',
 *   persistFn: persistReceipt,
 *   recoverFn: recoverReceipts,
 * });
 * 
 * // Emit events
 * await emitReceipt(
 *   WORMEventType.AUTH_GRANTED,
 *   GovernanceTier.TIER_II,
 *   SubsystemClass.GOVERNANCE,
 *   { ... }
 * );
 * ```
 * 
 * @module csn1/worm
 * @version 1.0.0
 */

// Re-export WORM types for convenience
export {
  WORMEventType,
  WORMReceipt,
  WORMPayload,
  WORMPayloadBase,
  WORMChainStatus,
  EmissionStatus,
  ChainVerificationResult,
  GenesisPayload,
  GENESIS_PREV_HASH,
} from '../types/worm';

export {
  GovernanceTier,
  SubsystemClass,
} from '../types/primitives';

// Cryptographic utilities
export {
  sha256,
  sha256Sync,
  hashReceipt,
  hashReceiptSync,
  sign,
  signSync,
  verify,
  verifySync,
  generateKeyPair,
  getKeyPair,
  generateSecureRandom,
  generateNonce,
  isNonceUsed,
  markNonceUsed,
  verifyReceiptHash,
  SigningKeyPair,
} from './crypto';

// WORM Store (core functionality)
export {
  // Initialization
  initializeWORM,
  initializeWORM as initWORM, // Alias
  isInitialized,
  
  // Emission
  emitReceipt,
  emitTFACommitment,
  emitTFAValidation,
  emitMismatch,
  emitStateChange,
  emitBoundaryEnforced,
  
  // Verification
  verifyChain,
  verifyReceipt,
  
  // Queries
  getChainStatus,
  getReceipt,
  getReceiptBySequence,
  getReceiptsByType,
  getReceiptsByEmitter,
  getReceiptsByTimeRange,
  getRecentReceipts,
  getReceiptsByCorrelation,
  getFullChain,
  getHeadHash,
  getCurrentSequence,
} from './store';

// Persistence layer
export {
  initPersistence,
  persistReceipt,
  persistReceiptsBatch,
  recoverReceipts,
  recoverReceiptsByTimeRange,
  recoverRecentReceipts,
  verifyJournalIntegrity,
  getJournalStats,
  archiveOldJournals,
  exportReceipts,
  importReceipts,
  createCheckpoint,
  PersistenceConfig,
} from './persistence';
