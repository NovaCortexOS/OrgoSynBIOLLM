/**
 * Staged WORM Sealing - L5 Compliant Receipt Lifecycle
 * 
 * @provenance server/xi/worm/staged-sealing.ts
 * @l5-compliant Observer-only state tracking - sealing is recorded but never forced
 * 
 * Implements a three-stage lifecycle for WORM receipts:
 * 1. PENDING: Receipt created but not yet finalized
 * 2. SEALED: Receipt finalized, content hash locked
 * 3. CANONICAL: Receipt verified and incorporated into canonical chain
 * 
 * L5 Invariant: Stage transitions are tracked but never enforced.
 * Rollback Strategy: Clear pending queue → reverts to last sealed state
 */

import { canonicalHash, createChainLink, GENESIS_HASH, type HashChainLink } from '../../utils/canonical-hash';

/**
 * Sealing stages for WORM receipts
 */
export enum SealStage {
  /** Receipt created but not yet finalized */
  PENDING = 'PENDING',
  /** Receipt finalized, content hash locked */
  SEALED = 'SEALED',
  /** Receipt verified and incorporated into canonical chain */
  CANONICAL = 'CANONICAL'
}

/**
 * Stage descriptions
 */
export const STAGE_DESCRIPTIONS: Record<SealStage, string> = {
  [SealStage.PENDING]: 'Created, awaiting finalization',
  [SealStage.SEALED]: 'Finalized, content locked',
  [SealStage.CANONICAL]: 'Verified, in canonical chain'
};

/**
 * A staged receipt wrapper
 */
export interface StagedReceipt {
  /** Unique receipt ID */
  readonly receiptId: string;
  /** Current stage */
  readonly stage: SealStage;
  /** Content hash (stable after SEALED) */
  readonly contentHash: string;
  /** Chain link for canonical ordering */
  readonly chainLink?: HashChainLink;
  /** Tick when created */
  readonly createdAtTick: number;
  /** Tick when sealed (if sealed) */
  readonly sealedAtTick?: number;
  /** Tick when canonicalized (if canonical) */
  readonly canonicalAtTick?: number;
  /** Timestamp when created */
  readonly createdAt: number;
  /** Timestamp when sealed */
  readonly sealedAt?: number;
  /** Timestamp when canonicalized */
  readonly canonicalAt?: number;
  /** Original receipt content (removed after canonical) */
  readonly content?: unknown;
}

/**
 * Transition result
 */
export interface StageTransitionResult {
  readonly success: boolean;
  readonly fromStage: SealStage;
  readonly toStage: SealStage;
  readonly receiptId: string;
  readonly reason?: string;
}

/**
 * Valid stage transitions
 */
export const VALID_STAGE_TRANSITIONS: ReadonlyMap<SealStage, readonly SealStage[]> = new Map([
  [SealStage.PENDING, [SealStage.SEALED]],
  [SealStage.SEALED, [SealStage.CANONICAL]],
  [SealStage.CANONICAL, []]
]);

/**
 * Staged Sealing Manager
 * 
 * @provenance server/xi/worm/staged-sealing.ts::SealingManager
 * @l5-compliant Tracks stages but never forces transitions
 */
export class StagedSealingManager {
  private pendingReceipts: Map<string, StagedReceipt> = new Map();
  private sealedReceipts: Map<string, StagedReceipt> = new Map();
  private canonicalReceipts: StagedReceipt[] = [];
  private lastCanonicalHash: string | null = null;
  private readonly maxPending: number;
  private readonly maxSealed: number;
  
  constructor(maxPending: number = 1000, maxSealed: number = 10000) {
    this.maxPending = maxPending;
    this.maxSealed = maxSealed;
  }
  
  /**
   * Create a pending receipt
   * 
   * @l5-compliant Creates receipt but doesn't force any state
   */
  createPending(
    receiptId: string,
    content: unknown,
    tick: number,
    timestamp: number
  ): StagedReceipt {
    const contentHash = canonicalHash(content);
    
    const receipt: StagedReceipt = {
      receiptId,
      stage: SealStage.PENDING,
      contentHash,
      createdAtTick: tick,
      createdAt: timestamp,
      content
    };
    
    this.pendingReceipts.set(receiptId, receipt);
    this.prunePending();
    
    return receipt;
  }
  
  /**
   * Seal a pending receipt
   * 
   * @l5-compliant Transitions stage but doesn't enforce any invariants
   */
  seal(receiptId: string, tick: number, timestamp: number): StageTransitionResult {
    const pending = this.pendingReceipts.get(receiptId);
    
    if (!pending) {
      return {
        success: false,
        fromStage: SealStage.PENDING,
        toStage: SealStage.SEALED,
        receiptId,
        reason: 'Receipt not found in pending'
      };
    }
    
    if (pending.stage !== SealStage.PENDING) {
      return {
        success: false,
        fromStage: pending.stage,
        toStage: SealStage.SEALED,
        receiptId,
        reason: `Invalid transition from ${pending.stage}`
      };
    }
    
    const sealed: StagedReceipt = {
      ...pending,
      stage: SealStage.SEALED,
      sealedAtTick: tick,
      sealedAt: timestamp
    };
    
    this.pendingReceipts.delete(receiptId);
    this.sealedReceipts.set(receiptId, sealed);
    this.pruneSealed();
    
    return {
      success: true,
      fromStage: SealStage.PENDING,
      toStage: SealStage.SEALED,
      receiptId
    };
  }
  
  /**
   * Canonicalize a sealed receipt
   * 
   * @l5-compliant Adds to canonical chain but doesn't enforce ordering
   */
  canonicalize(receiptId: string, tick: number, timestamp: number): StageTransitionResult {
    const sealed = this.sealedReceipts.get(receiptId);
    
    if (!sealed) {
      return {
        success: false,
        fromStage: SealStage.SEALED,
        toStage: SealStage.CANONICAL,
        receiptId,
        reason: 'Receipt not found in sealed'
      };
    }
    
    if (sealed.stage !== SealStage.SEALED) {
      return {
        success: false,
        fromStage: sealed.stage,
        toStage: SealStage.CANONICAL,
        receiptId,
        reason: `Invalid transition from ${sealed.stage}`
      };
    }
    
    const chainLink = createChainLink(
      sealed.contentHash,
      this.lastCanonicalHash ?? GENESIS_HASH,
      this.canonicalReceipts.length
    );
    
    const canonical: StagedReceipt = {
      receiptId: sealed.receiptId,
      stage: SealStage.CANONICAL,
      contentHash: sealed.contentHash,
      chainLink,
      createdAtTick: sealed.createdAtTick,
      sealedAtTick: sealed.sealedAtTick,
      canonicalAtTick: tick,
      createdAt: sealed.createdAt,
      sealedAt: sealed.sealedAt,
      canonicalAt: timestamp
    };
    
    this.sealedReceipts.delete(receiptId);
    this.canonicalReceipts.push(canonical);
    this.lastCanonicalHash = chainLink.hash;
    
    return {
      success: true,
      fromStage: SealStage.SEALED,
      toStage: SealStage.CANONICAL,
      receiptId
    };
  }
  
  /**
   * Batch seal and canonicalize
   * 
   * @l5-compliant Convenience method for atomic seal+canonicalize
   */
  sealAndCanonicalize(
    receiptId: string,
    tick: number,
    timestamp: number
  ): StageTransitionResult {
    const sealResult = this.seal(receiptId, tick, timestamp);
    if (!sealResult.success) return sealResult;
    
    return this.canonicalize(receiptId, tick, timestamp);
  }
  
  /**
   * Get receipt by ID (searches all stages)
   * 
   * @l5-compliant Pure accessor
   */
  getReceipt(receiptId: string): StagedReceipt | null {
    return this.pendingReceipts.get(receiptId) 
        ?? this.sealedReceipts.get(receiptId)
        ?? this.canonicalReceipts.find(r => r.receiptId === receiptId)
        ?? null;
  }
  
  /**
   * Get all pending receipts
   * 
   * @l5-compliant Pure accessor
   */
  getPending(): readonly StagedReceipt[] {
    return Array.from(this.pendingReceipts.values());
  }
  
  /**
   * Get all sealed receipts
   * 
   * @l5-compliant Pure accessor
   */
  getSealed(): readonly StagedReceipt[] {
    return Array.from(this.sealedReceipts.values());
  }
  
  /**
   * Get canonical chain
   * 
   * @l5-compliant Pure accessor
   */
  getCanonicalChain(): readonly StagedReceipt[] {
    return [...this.canonicalReceipts];
  }
  
  /**
   * Get last canonical hash
   * 
   * @l5-compliant Pure accessor
   */
  getLastCanonicalHash(): string | null {
    return this.lastCanonicalHash;
  }
  
  /**
   * Get canonical chain length
   * 
   * @l5-compliant Pure accessor
   */
  getCanonicalLength(): number {
    return this.canonicalReceipts.length;
  }
  
  /**
   * Verify canonical chain integrity
   * 
   * @l5-compliant Pure verification, no modifications
   * 
   * Verification includes:
   * 1. Previous hash linkage
   * 2. Sequence number ordering
   * 3. Hash recomputation (verifies contentHash was used to derive link hash)
   */
  verifyCanonicalChain(): { valid: boolean; brokenAt?: number; reason?: string } {
    if (this.canonicalReceipts.length === 0) {
      return { valid: true };
    }
    
    for (let i = 0; i < this.canonicalReceipts.length; i++) {
      const receipt = this.canonicalReceipts[i];
      
      if (!receipt.chainLink) {
        return { valid: false, brokenAt: i, reason: 'Missing chain link' };
      }
      
      const expectedPrev = i === 0 ? GENESIS_HASH : this.canonicalReceipts[i - 1].chainLink?.hash;
      
      if (receipt.chainLink.previousHash !== expectedPrev) {
        return { valid: false, brokenAt: i, reason: `Previous hash mismatch at index ${i}` };
      }
      
      if (receipt.chainLink.sequence !== i) {
        return { valid: false, brokenAt: i, reason: `Sequence mismatch: expected ${i}, got ${receipt.chainLink.sequence}` };
      }
      
      const expectedLink = createChainLink(
        receipt.contentHash,
        expectedPrev ?? GENESIS_HASH,
        i
      );
      
      if (receipt.chainLink.hash !== expectedLink.hash) {
        return { valid: false, brokenAt: i, reason: `Hash recomputation failed at index ${i}` };
      }
    }
    
    return { valid: true };
  }
  
  /**
   * Clear all pending receipts
   * 
   * @l5-compliant Clears pending queue only, doesn't affect sealed/canonical
   */
  clearPending(): void {
    this.pendingReceipts.clear();
  }
  
  /**
   * Prune pending if over limit
   */
  private prunePending(): void {
    if (this.pendingReceipts.size <= this.maxPending) return;
    
    const sorted = Array.from(this.pendingReceipts.entries())
      .sort((a, b) => a[1].createdAt - b[1].createdAt);
    
    while (this.pendingReceipts.size > this.maxPending && sorted.length > 0) {
      const oldest = sorted.shift();
      if (oldest) this.pendingReceipts.delete(oldest[0]);
    }
  }
  
  /**
   * Prune sealed if over limit
   */
  private pruneSealed(): void {
    if (this.sealedReceipts.size <= this.maxSealed) return;
    
    const sorted = Array.from(this.sealedReceipts.entries())
      .sort((a, b) => (a[1].sealedAt ?? 0) - (b[1].sealedAt ?? 0));
    
    while (this.sealedReceipts.size > this.maxSealed && sorted.length > 0) {
      const oldest = sorted.shift();
      if (oldest) this.sealedReceipts.delete(oldest[0]);
    }
  }
  
  /**
   * Get manager state for persistence
   * 
   * @l5-compliant Pure accessor
   */
  getState(): {
    pendingCount: number;
    sealedCount: number;
    canonicalCount: number;
    lastCanonicalHash: string | null;
  } {
    return {
      pendingCount: this.pendingReceipts.size,
      sealedCount: this.sealedReceipts.size,
      canonicalCount: this.canonicalReceipts.length,
      lastCanonicalHash: this.lastCanonicalHash
    };
  }
  
  /**
   * Reset manager (for testing)
   */
  reset(): void {
    this.pendingReceipts.clear();
    this.sealedReceipts.clear();
    this.canonicalReceipts = [];
    this.lastCanonicalHash = null;
  }
}

/**
 * Singleton manager instance
 */
let managerInstance: StagedSealingManager | null = null;

/**
 * Get the global staged sealing manager
 */
export function getStagedSealingManager(): StagedSealingManager {
  if (!managerInstance) {
    managerInstance = new StagedSealingManager();
  }
  return managerInstance;
}

/**
 * Reset the global manager (for testing)
 */
export function resetStagedSealingManager(): void {
  if (managerInstance) {
    managerInstance.reset();
  }
  managerInstance = null;
}
