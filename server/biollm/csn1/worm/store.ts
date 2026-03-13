/**
 * WORM Store - Append-Only Constitutional Memory
 * ================================================
 * 
 * CRITICAL INVARIANTS:
 * 1. Receipts are append-only (never modified or deleted)
 * 2. Each receipt chains to the previous via prevReceiptHash
 * 3. Persistence happens BEFORE memory update (fail-closed)
 * 4. Tier II/III events are non-binding if receipt emission fails
 */

import {
  Hash256,
  UniqueId,
  EpochMs,
  GovernanceTier,
  createEpochMs,
  createHash256,
} from '../types/primitives';
import {
  WORMReceipt,
  WORMEventType,
  WORMPayload,
  EmissionStatus,
  ReceiptQuery,
  ChainSummary,
  ChainVerificationResult,
  ReceiptChainLink,
} from './types';
import { sha256, sha256Object, hmacSha256, generateId, generateNonce } from '../crypto';

// ============================================================================
// GENESIS HASH
// ============================================================================

/**
 * The genesis hash - the root of the WORM chain.
 * This is a well-known constant that bootstraps the chain.
 */
export const GENESIS_HASH: Hash256 = createHash256(
  '0000000000000000000000000000000000000000000000000000000000000000'
);

// ============================================================================
// PERSISTENCE CALLBACK
// ============================================================================

/**
 * Callback for persisting receipts to disk.
 * Returns true if persistence succeeded.
 */
export type PersistenceCallback = (receipt: WORMReceipt) => Promise<boolean>;

// ============================================================================
// WORM STORE
// ============================================================================

export class WORMStore {
  private receipts: Map<UniqueId, WORMReceipt> = new Map();
  private chain: ReceiptChainLink[] = [];
  private currentSequence: number = 0;
  private lastHash: Hash256 = GENESIS_HASH;
  private constitutionHash: Hash256;
  private signingKey: string;
  private persistenceCallback?: PersistenceCallback;
  private initialized: boolean = false;

  constructor(
    constitutionHash: Hash256,
    signingKey: string,
    persistenceCallback?: PersistenceCallback
  ) {
    this.constitutionHash = constitutionHash;
    this.signingKey = signingKey;
    this.persistenceCallback = persistenceCallback;
  }

  // ==========================================================================
  // INITIALIZATION
  // ==========================================================================

  /**
   * Initialize the store, optionally loading from persisted state.
   */
  async initialize(
    existingReceipts?: WORMReceipt[]
  ): Promise<{ success: boolean; error?: string }> {
    if (this.initialized) {
      return { success: true };
    }

    try {
      if (existingReceipts && existingReceipts.length > 0) {
        // Verify chain integrity of loaded receipts
        const verification = this.verifyReceiptChain(existingReceipts);
        if (!verification.valid) {
          return { success: false, error: verification.error };
        }

        // Load receipts in order
        for (const receipt of existingReceipts) {
          this.receipts.set(receipt.id, receipt);
          this.chain.push({
            id: receipt.id,
            sequenceNumber: receipt.sequenceNumber,
            receiptHash: receipt.receiptHash,
            prevReceiptHash: receipt.prevReceiptHash,
            emittedAt: receipt.emittedAt,
          });
        }

        const lastReceipt = existingReceipts[existingReceipts.length - 1];
        this.currentSequence = lastReceipt.sequenceNumber;
        this.lastHash = lastReceipt.receiptHash;
      }

      this.initialized = true;
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown initialization error' 
      };
    }
  }

  // ==========================================================================
  // RECEIPT EMISSION
  // ==========================================================================

  /**
   * Emit a receipt to the WORM chain.
   * 
   * CRITICAL: This is the only way to add entries to the chain.
   * - Tier I events are logged but can fail silently
   * - Tier II/III events MUST be persisted or the action is non-binding
   */
  async emit(
    eventType: WORMEventType,
    payload: WORMPayload,
    tier: GovernanceTier = GovernanceTier.TIER_I
  ): Promise<{ receipt?: WORMReceipt; error?: string }> {
    if (!this.initialized) {
      return { error: 'WORM store not initialized' };
    }

    try {
      const now = createEpochMs(Date.now());
      const id = generateId('worm');
      const nonce = generateNonce();
      const sequenceNumber = ++this.currentSequence;

      // Create receipt content for hashing
      const receiptContent = {
        id,
        sequenceNumber,
        prevReceiptHash: this.lastHash,
        tier,
        constitutionHash: this.constitutionHash,
        nonce,
        emittedAt: now,
        eventType,
        payload,
      };

      // Compute receipt hash
      const receiptHash = sha256Object(receiptContent);

      // Sign the receipt
      const signature = hmacSha256(this.signingKey, receiptHash);

      // Create the receipt
      const receipt: WORMReceipt = {
        ...receiptContent,
        receiptHash,
        signature,
        emissionStatus: EmissionStatus.PENDING,
      };

      // CRITICAL: Persist BEFORE memory update (fail-closed)
      if (this.persistenceCallback) {
        const persisted = await this.persistenceCallback(receipt);
        if (!persisted) {
          receipt.emissionStatus = EmissionStatus.FAILED;
          
          // For Tier II/III, this is fatal - the action is non-binding
          if (tier !== GovernanceTier.TIER_I) {
            return { 
              error: `Failed to persist ${tier} receipt - event is non-binding`,
              receipt 
            };
          }
          // For Tier I, we log the failure but continue
        } else {
          receipt.emissionStatus = EmissionStatus.PERSISTED;
        }
      } else {
        receipt.emissionStatus = EmissionStatus.EMITTED;
      }

      // Update in-memory state
      this.receipts.set(id, receipt);
      this.chain.push({
        id: receipt.id,
        sequenceNumber: receipt.sequenceNumber,
        receiptHash: receipt.receiptHash,
        prevReceiptHash: receipt.prevReceiptHash,
        emittedAt: receipt.emittedAt,
      });
      this.lastHash = receiptHash;

      return { receipt };
    } catch (error) {
      return { 
        error: error instanceof Error ? error.message : 'Unknown emission error' 
      };
    }
  }

  // ==========================================================================
  // CHAIN VERIFICATION
  // ==========================================================================

  /**
   * Verify the integrity of a chain of receipts.
   */
  verifyReceiptChain(receipts: WORMReceipt[]): ChainVerificationResult {
    if (receipts.length === 0) {
      return { valid: true, receiptCount: 0 };
    }

    // Sort by sequence number
    const sorted = [...receipts].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

    // First receipt should chain from genesis
    if (sorted[0].prevReceiptHash !== GENESIS_HASH && sorted[0].sequenceNumber === 1) {
      return {
        valid: false,
        receiptCount: sorted.length,
        brokenAt: 0,
        error: 'First receipt does not chain from genesis',
      };
    }

    // Verify chain links
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].prevReceiptHash !== sorted[i - 1].receiptHash) {
        return {
          valid: false,
          receiptCount: sorted.length,
          firstReceipt: sorted[0].id,
          lastReceipt: sorted[sorted.length - 1].id,
          brokenAt: i,
          error: `Chain broken at sequence ${sorted[i].sequenceNumber}`,
        };
      }
    }

    return {
      valid: true,
      receiptCount: sorted.length,
      firstReceipt: sorted[0].id,
      lastReceipt: sorted[sorted.length - 1].id,
    };
  }

  /**
   * Verify the current in-memory chain.
   */
  verifyCurrentChain(): ChainVerificationResult {
    const allReceipts = Array.from(this.receipts.values());
    return this.verifyReceiptChain(allReceipts);
  }

  // ==========================================================================
  // QUERIES
  // ==========================================================================

  /**
   * Get a receipt by ID.
   */
  getReceipt(id: UniqueId): WORMReceipt | undefined {
    return this.receipts.get(id);
  }

  /**
   * Get receipts matching a query.
   */
  query(params: ReceiptQuery): WORMReceipt[] {
    let results = Array.from(this.receipts.values());

    if (params.eventTypes && params.eventTypes.length > 0) {
      results = results.filter(r => params.eventTypes!.includes(r.eventType));
    }

    if (params.tiers && params.tiers.length > 0) {
      results = results.filter(r => params.tiers!.includes(r.tier));
    }

    if (params.fromSequence !== undefined) {
      results = results.filter(r => r.sequenceNumber >= params.fromSequence!);
    }

    if (params.toSequence !== undefined) {
      results = results.filter(r => r.sequenceNumber <= params.toSequence!);
    }

    if (params.fromTime !== undefined) {
      results = results.filter(r => r.emittedAt >= params.fromTime!);
    }

    if (params.toTime !== undefined) {
      results = results.filter(r => r.emittedAt <= params.toTime!);
    }

    // Sort by sequence number
    results.sort((a, b) => a.sequenceNumber - b.sequenceNumber);

    if (params.limit !== undefined && params.limit > 0) {
      results = results.slice(0, params.limit);
    }

    return results;
  }

  /**
   * Get chain summary statistics.
   */
  getSummary(): ChainSummary {
    const receipts = Array.from(this.receipts.values());
    
    const eventTypeCounts: Record<WORMEventType, number> = {} as Record<WORMEventType, number>;
    const tierCounts: Record<GovernanceTier, number> = {} as Record<GovernanceTier, number>;

    for (const eventType of Object.values(WORMEventType)) {
      eventTypeCounts[eventType] = 0;
    }
    for (const tier of Object.values(GovernanceTier)) {
      tierCounts[tier] = 0;
    }

    for (const receipt of receipts) {
      eventTypeCounts[receipt.eventType]++;
      tierCounts[receipt.tier]++;
    }

    const verification = this.verifyCurrentChain();

    return {
      totalReceipts: receipts.length,
      firstReceiptAt: this.chain[0]?.emittedAt,
      lastReceiptAt: this.chain[this.chain.length - 1]?.emittedAt,
      eventTypeCounts,
      tierCounts,
      chainIntegrity: verification.valid ? 'VERIFIED' : 'CORRUPTED',
    };
  }

  // ==========================================================================
  // ACCESSORS
  // ==========================================================================

  get receiptCount(): number {
    return this.receipts.size;
  }

  get lastReceiptHash(): Hash256 {
    return this.lastHash;
  }

  get isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get all receipts (for export/backup).
   */
  getAllReceipts(): WORMReceipt[] {
    return Array.from(this.receipts.values())
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  }

  /**
   * Update constitution hash (requires TGA1 authority - external enforcement).
   */
  updateConstitutionHash(newHash: Hash256): void {
    this.constitutionHash = newHash;
  }
}

// ============================================================================
// FACTORY
// ============================================================================

/**
 * Create a WORM store with standard configuration.
 */
export function createWORMStore(
  constitutionHash: Hash256,
  signingKey: string,
  persistenceCallback?: PersistenceCallback
): WORMStore {
  return new WORMStore(constitutionHash, signingKey, persistenceCallback);
}
