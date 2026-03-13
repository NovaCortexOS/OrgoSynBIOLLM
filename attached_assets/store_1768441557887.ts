/**
 * WORM Store — Append-Only Constitutional Memory
 * BioLLM Single-Node Governance Layer
 * 
 * This is the foundation of trust in single-node operation.
 * The WORM chain becomes the incorruptible witness that replaces physical quorum.
 * 
 * CRITICAL INVARIANTS:
 * 1. Receipts are append-only (never modified or deleted)
 * 2. Each receipt chains to the previous via prevReceiptHash
 * 3. Persistence happens BEFORE memory update (fail-closed)
 * 4. Tier II/III events are non-binding if receipt emission fails
 * 
 * @module csn1/worm/store
 * @version 1.0.0
 */

import {
  Hash256,
  Signature,
  EpochMs,
  UniqueId,
  GovernanceTier,
  SubsystemClass,
  generateId,
  nowMs,
} from '../types';

import {
  WORMReceipt,
  WORMEventType,
  WORMPayload,
  WORMChainStatus,
  ChainVerificationResult,
  EmissionStatus,
  GenesisPayload,
  GENESIS_PREV_HASH,
  MIN_RECEIPT_INTERVAL_MS,
  MAX_MEMORY_RECEIPTS,
} from '../types/worm';

import {
  sha256,
  sha256Sync,
  hashReceipt,
  hashReceiptSync,
  sign,
  signSync,
  verify,
  generateKeyPair,
  getKeyPair,
} from './crypto';

// =============================================================================
// WORM STORE STATE
// =============================================================================

/**
 * In-memory receipt chain
 */
let receiptChain: WORMReceipt[] = [];

/**
 * Current sequence number
 */
let currentSequence = 0;

/**
 * Hash of the most recent receipt
 */
let headHash: Hash256 = GENESIS_PREV_HASH;

/**
 * Whether the chain has been initialized
 */
let initialized = false;

/**
 * When the chain was created
 */
let createdAt: EpochMs = 0;

/**
 * When the last receipt was added
 */
let lastReceiptAt: EpochMs = 0;

/**
 * Persistence callback (injected by application)
 */
let persistenceCallback: ((receipt: WORMReceipt) => Promise<boolean>) | null = null;

/**
 * Recovery callback (injected by application)
 */
let recoveryCallback: (() => Promise<WORMReceipt[]>) | null = null;

/**
 * Signing key ID for this WORM store
 */
const WORM_KEY_ID = 'worm-primary';

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the WORM store with genesis receipt.
 * This MUST be called before any other operations.
 */
export async function initializeWORM(config: {
  constitutionHash: Hash256;
  hoxHash: Hash256;
  configHash: Hash256;
  tga1Id: string;
  systemId: string;
  persistFn?: (receipt: WORMReceipt) => Promise<boolean>;
  recoverFn?: () => Promise<WORMReceipt[]>;
}): Promise<WORMChainStatus> {
  if (initialized) {
    throw new Error('WORM store already initialized');
  }
  
  // Store callbacks
  persistenceCallback = config.persistFn || null;
  recoveryCallback = config.recoverFn || null;
  
  // Generate signing key
  generateKeyPair(WORM_KEY_ID);
  
  // Try to recover existing chain
  if (recoveryCallback) {
    try {
      const recovered = await recoveryCallback();
      if (recovered.length > 0) {
        return recoverChain(recovered);
      }
    } catch (error) {
      console.warn('WORM recovery failed, creating new chain:', error);
    }
  }
  
  // Create genesis receipt
  const genesisPayload: GenesisPayload = {
    version: '1.0.0',
    constitutionHash: config.constitutionHash,
    hoxHash: config.hoxHash,
    configHash: config.configHash,
    tga1Id: config.tga1Id,
    systemId: config.systemId,
    evidenceHash: await sha256(JSON.stringify({
      constitutionHash: config.constitutionHash,
      hoxHash: config.hoxHash,
      configHash: config.configHash,
    })),
    description: 'WORM chain genesis - BioLLM single-node initialization',
  };
  
  const genesis = await createReceipt(
    WORMEventType.CHAIN_GENESIS,
    GovernanceTier.TIER_III,
    SubsystemClass.GOVERNANCE,
    genesisPayload
  );
  
  // Persist genesis
  if (persistenceCallback) {
    const persisted = await persistenceCallback(genesis);
    if (!persisted) {
      throw new Error('Failed to persist genesis receipt - WORM initialization aborted');
    }
  }
  
  // Commit to memory
  receiptChain.push(genesis);
  currentSequence = genesis.sequence;
  headHash = genesis.contentHash;
  createdAt = genesis.timestamp;
  lastReceiptAt = genesis.timestamp;
  initialized = true;
  
  return getChainStatus();
}

/**
 * Recover chain from persisted receipts
 */
async function recoverChain(receipts: WORMReceipt[]): Promise<WORMChainStatus> {
  // Sort by sequence
  receipts.sort((a, b) => a.sequence - b.sequence);
  
  // Verify chain integrity
  const verification = await verifyChain(receipts);
  if (!verification.valid) {
    throw new Error(`Chain verification failed: ${verification.issues.map(i => i.issue).join(', ')}`);
  }
  
  // Restore state
  receiptChain = receipts;
  const lastReceipt = receipts[receipts.length - 1];
  currentSequence = lastReceipt.sequence;
  headHash = lastReceipt.contentHash;
  createdAt = receipts[0].timestamp;
  lastReceiptAt = lastReceipt.timestamp;
  initialized = true;
  
  // Emit recovery receipt
  await emitReceipt(
    WORMEventType.CHAIN_RECOVERED,
    GovernanceTier.TIER_I,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`recovered:${receipts.length}:${headHash}`),
      description: `WORM chain recovered with ${receipts.length} receipts`,
      correlationId: receipts[0].receiptId,
    }
  );
  
  return getChainStatus();
}

// =============================================================================
// RECEIPT EMISSION
// =============================================================================

/**
 * Emit a new receipt to the WORM chain.
 * 
 * CRITICAL: This is the primary interface for audit logging.
 * 
 * For Tier II/III events, this function will throw if persistence fails,
 * ensuring that high-importance events are never "lost".
 */
export async function emitReceipt(
  eventType: WORMEventType,
  tier: GovernanceTier,
  emitter: SubsystemClass,
  payload: WORMPayload
): Promise<WORMReceipt> {
  if (!initialized) {
    throw new Error('WORM store not initialized');
  }
  
  // Enforce minimum interval
  const now = nowMs();
  if (now - lastReceiptAt < MIN_RECEIPT_INTERVAL_MS) {
    await sleep(MIN_RECEIPT_INTERVAL_MS - (now - lastReceiptAt));
  }
  
  // Create receipt
  const receipt = await createReceipt(eventType, tier, emitter, payload);
  
  // CRITICAL: Persist BEFORE memory update (fail-closed)
  if (persistenceCallback) {
    const persisted = await persistenceCallback(receipt);
    if (!persisted) {
      receipt.emissionStatus = EmissionStatus.FAILED;
      
      // For Tier II/III, this is fatal
      if (tier !== GovernanceTier.TIER_I) {
        throw new Error(`Failed to persist ${tier} receipt - event is non-binding`);
      }
      
      // For Tier I, warn but continue
      console.warn(`Failed to persist Tier I receipt: ${receipt.receiptId}`);
    } else {
      receipt.emissionStatus = EmissionStatus.EMITTED;
    }
  } else {
    // No persistence configured - mark as emitted to memory only
    receipt.emissionStatus = EmissionStatus.EMITTED;
  }
  
  // Commit to memory
  receiptChain.push(receipt);
  currentSequence = receipt.sequence;
  headHash = receipt.contentHash;
  lastReceiptAt = receipt.timestamp;
  
  // Trim old receipts if needed
  if (receiptChain.length > MAX_MEMORY_RECEIPTS) {
    receiptChain = receiptChain.slice(-MAX_MEMORY_RECEIPTS);
  }
  
  return receipt;
}

/**
 * Create a receipt (without emitting it)
 */
async function createReceipt(
  eventType: WORMEventType,
  tier: GovernanceTier,
  emitter: SubsystemClass,
  payload: WORMPayload
): Promise<WORMReceipt> {
  const receiptId = generateId();
  const sequence = currentSequence + 1;
  const timestamp = nowMs();
  const prevReceiptHash = headHash;
  
  // Compute content hash
  const contentHash = await hashReceipt({
    receiptId,
    eventType,
    sequence,
    timestamp,
    prevReceiptHash,
    payload,
  });
  
  // Sign the receipt
  const signature = await sign(contentHash, WORM_KEY_ID);
  
  return {
    receiptId,
    eventType,
    tier,
    emitter,
    sequence,
    timestamp,
    prevReceiptHash,
    contentHash,
    payload,
    signature,
    emissionStatus: EmissionStatus.PENDING,
  };
}

// =============================================================================
// CHAIN VERIFICATION
// =============================================================================

/**
 * Verify the integrity of a receipt chain
 */
export async function verifyChain(
  receipts: WORMReceipt[] = receiptChain
): Promise<ChainVerificationResult> {
  const issues: ChainVerificationResult['issues'] = [];
  let receiptsValid = 0;
  
  for (let i = 0; i < receipts.length; i++) {
    const receipt = receipts[i];
    const isGenesis = i === 0;
    
    // Check sequence
    if (isGenesis) {
      if (receipt.sequence !== 1) {
        issues.push({
          sequence: receipt.sequence,
          receiptId: receipt.receiptId,
          issue: `Genesis receipt should have sequence 1, got ${receipt.sequence}`,
        });
        continue;
      }
    } else {
      const expectedSeq = receipts[i - 1].sequence + 1;
      if (receipt.sequence !== expectedSeq) {
        issues.push({
          sequence: receipt.sequence,
          receiptId: receipt.receiptId,
          issue: `Expected sequence ${expectedSeq}, got ${receipt.sequence}`,
        });
        continue;
      }
    }
    
    // Check prev hash linkage
    if (isGenesis) {
      if (receipt.prevReceiptHash !== GENESIS_PREV_HASH) {
        issues.push({
          sequence: receipt.sequence,
          receiptId: receipt.receiptId,
          issue: 'Genesis receipt has incorrect prevReceiptHash',
        });
        continue;
      }
    } else {
      const expectedPrevHash = receipts[i - 1].contentHash;
      if (receipt.prevReceiptHash !== expectedPrevHash) {
        issues.push({
          sequence: receipt.sequence,
          receiptId: receipt.receiptId,
          issue: `prevReceiptHash mismatch: expected ${expectedPrevHash.slice(0, 16)}..., got ${receipt.prevReceiptHash.slice(0, 16)}...`,
        });
        continue;
      }
    }
    
    // Verify content hash
    const computedHash = await hashReceipt({
      receiptId: receipt.receiptId,
      eventType: receipt.eventType,
      sequence: receipt.sequence,
      timestamp: receipt.timestamp,
      prevReceiptHash: receipt.prevReceiptHash,
      payload: receipt.payload,
    });
    
    if (computedHash !== receipt.contentHash) {
      issues.push({
        sequence: receipt.sequence,
        receiptId: receipt.receiptId,
        issue: `Content hash mismatch: computed ${computedHash.slice(0, 16)}..., stored ${receipt.contentHash.slice(0, 16)}...`,
      });
      continue;
    }
    
    // Verify signature
    const sigValid = await verify(receipt.contentHash, receipt.signature, WORM_KEY_ID);
    if (!sigValid) {
      issues.push({
        sequence: receipt.sequence,
        receiptId: receipt.receiptId,
        issue: 'Invalid signature',
      });
      continue;
    }
    
    receiptsValid++;
  }
  
  return {
    valid: issues.length === 0,
    receiptsChecked: receipts.length,
    receiptsValid,
    firstInvalidSequence: issues.length > 0 ? issues[0].sequence : undefined,
    issues,
  };
}

/**
 * Verify a single receipt
 */
export async function verifyReceipt(receiptId: UniqueId): Promise<{
  found: boolean;
  valid: boolean;
  issues: string[];
}> {
  const receipt = receiptChain.find(r => r.receiptId === receiptId);
  if (!receipt) {
    return { found: false, valid: false, issues: ['Receipt not found'] };
  }
  
  const issues: string[] = [];
  
  // Verify content hash
  const computedHash = await hashReceipt({
    receiptId: receipt.receiptId,
    eventType: receipt.eventType,
    sequence: receipt.sequence,
    timestamp: receipt.timestamp,
    prevReceiptHash: receipt.prevReceiptHash,
    payload: receipt.payload,
  });
  
  if (computedHash !== receipt.contentHash) {
    issues.push('Content hash mismatch');
  }
  
  // Verify signature
  const sigValid = await verify(receipt.contentHash, receipt.signature, WORM_KEY_ID);
  if (!sigValid) {
    issues.push('Invalid signature');
  }
  
  return {
    found: true,
    valid: issues.length === 0,
    issues,
  };
}

// =============================================================================
// CHAIN QUERIES
// =============================================================================

/**
 * Get current chain status
 */
export function getChainStatus(): WORMChainStatus {
  return {
    initialized,
    receiptCount: receiptChain.length,
    currentSequence,
    headHash,
    createdAt,
    lastReceiptAt,
    integrityVerified: false, // Set by explicit verification
    integrityIssues: [],
  };
}

/**
 * Get receipt by ID
 */
export function getReceipt(receiptId: UniqueId): WORMReceipt | undefined {
  return receiptChain.find(r => r.receiptId === receiptId);
}

/**
 * Get receipt by sequence number
 */
export function getReceiptBySequence(sequence: number): WORMReceipt | undefined {
  return receiptChain.find(r => r.sequence === sequence);
}

/**
 * Get receipts by event type
 */
export function getReceiptsByType(eventType: WORMEventType): WORMReceipt[] {
  return receiptChain.filter(r => r.eventType === eventType);
}

/**
 * Get receipts by emitter subsystem
 */
export function getReceiptsByEmitter(emitter: SubsystemClass): WORMReceipt[] {
  return receiptChain.filter(r => r.emitter === emitter);
}

/**
 * Get receipts in time range
 */
export function getReceiptsByTimeRange(startMs: EpochMs, endMs: EpochMs): WORMReceipt[] {
  return receiptChain.filter(r => r.timestamp >= startMs && r.timestamp <= endMs);
}

/**
 * Get the most recent N receipts
 */
export function getRecentReceipts(count: number = 10): WORMReceipt[] {
  return receiptChain.slice(-count);
}

/**
 * Get receipts by correlation ID
 */
export function getReceiptsByCorrelation(correlationId: UniqueId): WORMReceipt[] {
  return receiptChain.filter(r => 
    r.payload && 
    'correlationId' in r.payload && 
    r.payload.correlationId === correlationId
  );
}

/**
 * Get the full chain (use with caution - can be large)
 */
export function getFullChain(): WORMReceipt[] {
  return [...receiptChain];
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Sleep helper
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if WORM is initialized
 */
export function isInitialized(): boolean {
  return initialized;
}

/**
 * Get the head hash (for chaining external systems)
 */
export function getHeadHash(): Hash256 {
  return headHash;
}

/**
 * Get current sequence number
 */
export function getCurrentSequence(): number {
  return currentSequence;
}

// =============================================================================
// SPECIALIZED EMISSION HELPERS
// =============================================================================

/**
 * Emit a 2FA commitment (hash before reveal)
 * This is the first step in the temporal binding protocol.
 */
export async function emitTFACommitment(
  proposalHash: Hash256,
  nonce: string,
  expiresAt: EpochMs,
  proposer: SubsystemClass
): Promise<WORMReceipt> {
  return emitReceipt(
    WORMEventType.TFA_COMMITMENT,
    GovernanceTier.TIER_II,
    proposer,
    {
      proposalHash,
      nonce,
      expiresAt,
      evidenceHash: await sha256(`commit:${proposalHash}:${nonce}`),
      description: 'Bidirectional 2FA commitment - hash before reveal',
    }
  );
}

/**
 * Emit a 2FA validation result
 * This is the second step in the temporal binding protocol.
 */
export async function emitTFAValidation(
  commitmentReceiptId: UniqueId,
  revealedHash: Hash256,
  hashMatch: boolean,
  valid: boolean,
  validator: SubsystemClass
): Promise<WORMReceipt> {
  return emitReceipt(
    WORMEventType.TFA_VALIDATED,
    GovernanceTier.TIER_II,
    validator,
    {
      commitmentReceiptId,
      revealedHash,
      hashMatch,
      valid,
      evidenceHash: await sha256(`validate:${commitmentReceiptId}:${revealedHash}:${valid}`),
      description: `Bidirectional 2FA validation - ${valid ? 'APPROVED' : 'REJECTED'}`,
      correlationId: commitmentReceiptId,
    }
  );
}

/**
 * Emit a mismatch detection
 */
export async function emitMismatch(
  mismatchId: UniqueId,
  mismatchType: string,
  severity: string,
  target: { path: string; expectedHash?: Hash256; actualHash?: Hash256 },
  selfRepairable: boolean,
  detector: SubsystemClass
): Promise<WORMReceipt> {
  return emitReceipt(
    WORMEventType.MISMATCH_DETECTED,
    GovernanceTier.TIER_II,
    detector,
    {
      mismatchId,
      mismatchType,
      severity,
      target,
      selfRepairable,
      evidenceHash: await sha256(`mismatch:${mismatchId}:${mismatchType}:${target.path}`),
      description: `Mismatch detected: ${mismatchType} at ${target.path}`,
    }
  );
}

/**
 * Emit a state change
 */
export async function emitStateChange(
  subsystem: SubsystemClass,
  previousState: string,
  newState: string,
  trigger: string
): Promise<WORMReceipt> {
  return emitReceipt(
    WORMEventType.SUBSYSTEM_STATUS_CHANGE,
    GovernanceTier.TIER_I,
    subsystem,
    {
      subsystem,
      previousState,
      newState,
      trigger,
      evidenceHash: await sha256(`state:${subsystem}:${previousState}:${newState}`),
      description: `Subsystem ${subsystem} state changed: ${previousState} → ${newState}`,
    }
  );
}

/**
 * Emit a sacred boundary enforcement (blocked forbidden action)
 */
export async function emitBoundaryEnforced(
  attemptedAction: string,
  attemptingSubsystem: SubsystemClass,
  reason: string
): Promise<WORMReceipt> {
  return emitReceipt(
    WORMEventType.BOUNDARY_ENFORCED,
    GovernanceTier.TIER_III,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`boundary:${attemptedAction}:${attemptingSubsystem}`),
      description: `Sacred boundary enforced: ${attemptedAction} blocked from ${attemptingSubsystem}`,
      attemptedAction,
      attemptingSubsystem,
      reason,
    }
  );
}
