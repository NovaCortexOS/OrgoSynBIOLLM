/**
 * BioLLM Gene Mapping v1.1 — WORM Store
 * 
 * Write Once, Read Many (WORM) receipt chain for immutable audit trail.
 * Provides constitutional compliance logging with fail-closed semantics.
 * 
 * Features:
 * - Hash-chained receipts for tamper detection
 * - Tiered events (TIER_I, TIER_II, SACRED, TGA1)
 * - Fail-closed semantics on chain breaks
 * - Full event reconstruction capability
 * 
 * @version 1.1
 */

import {
  WORMReceipt,
  WORMTier,
  SubsystemId,
  LorenzState,
  EpochMs
} from '../types';

// ============================================================================
// WORM STORE STATE
// ============================================================================

/** Maximum receipts to keep in memory */
const MAX_RECEIPTS = 10000;

/** In-memory receipt chain */
let receiptChain: WORMReceipt[] = [];

/** Genesis hash (the root of the chain) */
const GENESIS_HASH = 'GENESIS_BIOLLM_V1.1_LIBRARY_OF_BABEL';

/** Current Lorenz state for context (set externally) */
let currentLorenzState: LorenzState | undefined;

// ============================================================================
// HASH FUNCTIONS (Browser-compatible)
// ============================================================================

/**
 * Simple hash function for browser/node compatibility
 * In production, use crypto.subtle or crypto.createHash
 */
function simpleHash(data: string): string {
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  // Convert to hex and pad
  const hex = Math.abs(hash).toString(16);
  return hex.padStart(16, '0') + simpleHash2(data).padStart(16, '0');
}

function simpleHash2(data: string): string {
  let hash = 5381;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5) + hash) ^ data.charCodeAt(i);
  }
  return Math.abs(hash).toString(16);
}

/**
 * Compute receipt hash including previous hash for chain integrity
 */
function computeReceiptHash(
  eventType: string,
  tier: WORMTier,
  subsystem: SubsystemId,
  timestamp: EpochMs,
  data: Record<string, unknown>,
  previousHash: string
): string {
  const payload = JSON.stringify({
    eventType,
    tier,
    subsystem,
    timestamp,
    data,
    previousHash
  });
  return simpleHash(payload);
}

/**
 * Generate unique receipt ID
 */
function generateReceiptId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `WORM_${timestamp}_${random}`;
}

// ============================================================================
// RECEIPT CREATION
// ============================================================================

export interface EmitReceiptParams {
  eventType: string;
  tier: WORMTier;
  subsystem: SubsystemId;
  data: Record<string, unknown>;
  isViolation: boolean;
  lorenzState?: LorenzState;
}

/**
 * Emit a new WORM receipt
 * 
 * This is the primary function for creating audit trail entries.
 * Every governance event, validation, and constitutional check should
 * emit a receipt.
 */
export function emitWORMReceipt(params: EmitReceiptParams): WORMReceipt {
  const timestamp = Date.now() as EpochMs;
  
  // Get previous hash (genesis if first receipt)
  const previousHash = receiptChain.length > 0 
    ? receiptChain[receiptChain.length - 1].hash 
    : GENESIS_HASH;

  // Compute new hash
  const hash = computeReceiptHash(
    params.eventType,
    params.tier,
    params.subsystem,
    timestamp,
    params.data,
    previousHash
  );

  // Create receipt
  const receipt: WORMReceipt = {
    receiptId: generateReceiptId(),
    tier: params.tier,
    eventType: params.eventType,
    subsystem: params.subsystem,
    timestamp,
    hash,
    previousHash,
    data: params.data,
    isViolation: params.isViolation,
    lorenzState: params.lorenzState ?? currentLorenzState
  };

  // Add to chain
  receiptChain.push(receipt);

  // Enforce maximum receipts (remove oldest if exceeded)
  if (receiptChain.length > MAX_RECEIPTS) {
    receiptChain = receiptChain.slice(-MAX_RECEIPTS);
  }

  return receipt;
}

// ============================================================================
// CHAIN VERIFICATION
// ============================================================================

/**
 * Verify the integrity of the WORM chain
 * Returns true if chain is intact, false if tampered
 */
export function verifyChainIntegrity(): {
  valid: boolean;
  brokenAt?: number;
  error?: string;
} {
  if (receiptChain.length === 0) {
    return { valid: true };
  }

  // Verify first receipt links to genesis
  if (receiptChain[0].previousHash !== GENESIS_HASH) {
    return {
      valid: false,
      brokenAt: 0,
      error: 'First receipt does not link to genesis'
    };
  }

  // Verify each subsequent receipt links correctly
  for (let i = 1; i < receiptChain.length; i++) {
    const current = receiptChain[i];
    const previous = receiptChain[i - 1];

    if (current.previousHash !== previous.hash) {
      return {
        valid: false,
        brokenAt: i,
        error: `Chain broken at index ${i}: receipt ${current.receiptId} previousHash does not match`
      };
    }

    // Verify the hash itself is correct
    const expectedHash = computeReceiptHash(
      current.eventType,
      current.tier,
      current.subsystem,
      current.timestamp,
      current.data,
      current.previousHash
    );

    if (current.hash !== expectedHash) {
      return {
        valid: false,
        brokenAt: i,
        error: `Hash mismatch at index ${i}: receipt ${current.receiptId} may have been tampered`
      };
    }
  }

  return { valid: true };
}

// ============================================================================
// RECEIPT QUERIES
// ============================================================================

/**
 * Get receipt by ID
 */
export function getReceipt(receiptId: string): WORMReceipt | undefined {
  return receiptChain.find(r => r.receiptId === receiptId);
}

/**
 * Get receipts by tier
 */
export function getReceiptsByTier(tier: WORMTier): WORMReceipt[] {
  return receiptChain.filter(r => r.tier === tier);
}

/**
 * Get receipts by subsystem
 */
export function getReceiptsBySubsystem(subsystem: SubsystemId): WORMReceipt[] {
  return receiptChain.filter(r => r.subsystem === subsystem);
}

/**
 * Get receipts by event type
 */
export function getReceiptsByEventType(eventType: string): WORMReceipt[] {
  return receiptChain.filter(r => r.eventType === eventType);
}

/**
 * Get receipts in time range
 */
export function getReceiptsInRange(start: EpochMs, end: EpochMs): WORMReceipt[] {
  return receiptChain.filter(r => r.timestamp >= start && r.timestamp <= end);
}

/**
 * Get violation receipts only
 */
export function getViolationReceipts(): WORMReceipt[] {
  return receiptChain.filter(r => r.isViolation);
}

/**
 * Get the full chain starting from a specific receipt
 */
export function getChainFrom(receiptId: string): WORMReceipt[] {
  const startIndex = receiptChain.findIndex(r => r.receiptId === receiptId);
  if (startIndex === -1) return [];
  return receiptChain.slice(startIndex);
}

/**
 * Get recent N receipts
 */
export function getRecentReceipts(n: number): WORMReceipt[] {
  return receiptChain.slice(-n);
}

// ============================================================================
// TGA1 SPECIFIC QUERIES
// ============================================================================

/**
 * Get all TGA1-tier receipts (learning events, authority actions)
 */
export function getTGA1Receipts(): WORMReceipt[] {
  return receiptChain.filter(r => r.tier === 'TGA1');
}

/**
 * Get TGA1 learning events for a specific protein
 */
export function getTGA1LearningReceipts(proteinId: string): WORMReceipt[] {
  return receiptChain.filter(r => 
    r.tier === 'TGA1' && 
    r.eventType === 'TGA1_LEARNING_EVENT' &&
    (r.data as Record<string, unknown>).proteinId === proteinId
  );
}

/**
 * Get chain of receipts for a specific protein
 */
export function getProteinReceiptChain(proteinId: string): WORMReceipt[] {
  return receiptChain.filter(r => 
    (r.data as Record<string, unknown>).proteinId === proteinId
  );
}

// ============================================================================
// CONTEXT MANAGEMENT
// ============================================================================

/**
 * Set the current Lorenz state for context tagging
 */
export function setLorenzContext(state: LorenzState): void {
  currentLorenzState = state;
}

/**
 * Get current Lorenz context
 */
export function getLorenzContext(): LorenzState | undefined {
  return currentLorenzState;
}

// ============================================================================
// STATISTICS
// ============================================================================

/**
 * Get WORM store statistics
 */
export function getWORMStats(): {
  totalReceipts: number;
  violationCount: number;
  receiptsByTier: Record<WORMTier, number>;
  receiptsBySubsystem: Partial<Record<SubsystemId, number>>;
  chainValid: boolean;
} {
  const byTier: Record<WORMTier, number> = {
    'TIER_I': 0,
    'TIER_II': 0,
    'SACRED': 0,
    'TGA1': 0
  };

  const bySubsystem: Partial<Record<SubsystemId, number>> = {};

  for (const receipt of receiptChain) {
    byTier[receipt.tier]++;
    bySubsystem[receipt.subsystem] = (bySubsystem[receipt.subsystem] ?? 0) + 1;
  }

  return {
    totalReceipts: receiptChain.length,
    violationCount: receiptChain.filter(r => r.isViolation).length,
    receiptsByTier: byTier,
    receiptsBySubsystem: bySubsystem,
    chainValid: verifyChainIntegrity().valid
  };
}

// ============================================================================
// INITIALIZATION & RESET
// ============================================================================

/**
 * Initialize WORM store (creates genesis receipt)
 */
export function initializeWORMStore(): WORMReceipt {
  // Clear existing chain
  receiptChain = [];

  // Create genesis receipt
  return emitWORMReceipt({
    eventType: 'WORM_GENESIS',
    tier: 'SACRED',
    subsystem: 'INTEGRITY',
    data: {
      version: '1.1',
      genesisHash: GENESIS_HASH,
      timestamp: Date.now()
    },
    isViolation: false
  });
}

/**
 * Reset WORM store (for testing only - should not be used in production)
 */
export function resetWORMStore(): void {
  receiptChain = [];
  currentLorenzState = undefined;
}

/**
 * Export entire chain (for backup/persistence)
 */
export function exportChain(): WORMReceipt[] {
  return [...receiptChain];
}

/**
 * Import chain (for restore)
 * WARNING: This will replace the current chain
 */
export function importChain(chain: WORMReceipt[]): boolean {
  // Temporarily set the chain
  const originalChain = receiptChain;
  receiptChain = chain;

  // Verify integrity
  const verification = verifyChainIntegrity();
  if (!verification.valid) {
    // Restore original chain
    receiptChain = originalChain;
    return false;
  }

  return true;
}
