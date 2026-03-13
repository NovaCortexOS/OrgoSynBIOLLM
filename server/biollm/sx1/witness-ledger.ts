/**
 * WITNESS LEDGER — Iconic Memory
 * 
 * L5 DIRECTIVE COMPLIANCE:
 * - Receipt construction with provenance anchor
 * - Hash chain integrity (WORM-compatible)
 * - Bounded window (prevents memory competition)
 * - Replay hook from canonical sources
 * 
 * CRITICAL: Receipts are DERIVATIVES of canonical state.
 * If canonical chain can't reproduce it, it's rejected.
 */

import * as crypto from 'crypto';

import {
  WitnessReceipt,
  ProprioceptiveVector,
  ZoneLensResult,
  ProvenanceAnchor,
  ChainIntegrity,
  PainSignal,
  PainKind,
  PainSeverity,
  HashHex,
  ReceiptId,
  Tick,
  EpochMs,
  MAX_WITNESS_RECEIPTS,
  GENESIS_WITNESS_HASH,
  CanonicalSource,
} from './sx1-types';

import { deriveLenses } from './lens-projector';

// =============================================================================
// INTERNAL STATE (Bounded ledger)
// =============================================================================

let ledger: WitnessReceipt[] = [];
let lastWitnessHash: HashHex = GENESIS_WITNESS_HASH;
let genesisReceipt: WitnessReceipt | null = null;

// Window start hash: the prevHash that ledger[0] should reference
// This is updated when the ring buffer truncates to maintain verifiability
let windowStartPrevHash: HashHex = GENESIS_WITNESS_HASH;

// =============================================================================
// HASH COMPUTATION
// =============================================================================

/**
 * Compute deterministic hash of receipt components.
 */
function computeWitnessHash(
  previousHash: HashHex,
  vector: ProprioceptiveVector,
  provenance: ProvenanceAnchor
): HashHex {
  const payload = JSON.stringify({
    previous: previousHash,
    vector,
    provenance,
  });
  
  const hash = crypto
    .createHash('sha256')
    .update(payload)
    .digest('hex');
  
  return `0x${hash}` as HashHex;
}

/**
 * Generate unique receipt ID.
 */
function generateReceiptId(): ReceiptId {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(8).toString('hex');
  return `sx1-${timestamp}-${random}` as ReceiptId;
}

/**
 * Compute canonical state hash from vector.
 * 
 * This hashes the canonical homeostasis values that the vector was derived from.
 * These are the raw inputs from TelemetrySpine, not derived values.
 * 
 * For full derivability:
 * - Hash only the canonical input values (atpFraction, coherence, stress, inhibition)
 * - Derived values (gradients, entropy, tension) are recomputable from these
 * - Tick comes from canonical history length
 */
function computeCanonicalStateHash(vector: ProprioceptiveVector): HashHex {
  // Hash only the canonical inputs - derived values are recomputable
  const canonicalInputs = {
    // Version for schema evolution
    schemaVersion: vector.sx1Version,
    // Canonical tick (from telemetry history length)
    tick: vector.tick,
    // Raw homeostasis packet values (direct from TelemetrySpine)
    atpFraction: vector.atpFraction,
    coherence: vector.coherence,
    stress: vector.stress,
    inhibition: vector.inhibition,
    // Derivative window for gradient recomputation
    derivativeWindowTicks: vector.derivativeWindowTicks,
  };
  
  const payload = JSON.stringify(canonicalInputs);
  
  const hash = crypto
    .createHash('sha256')
    .update(payload)
    .digest('hex');
  
  return `0x${hash}` as HashHex;
}

// =============================================================================
// PAIN SIGNAL CREATION
// =============================================================================

/**
 * Create a pain signal for integrity violations.
 */
function createPainSignal(
  kind: PainKind,
  severity: PainSeverity,
  location: string,
  message: string,
  vector: ProprioceptiveVector,
  meta?: Record<string, unknown>
): PainSignal {
  return {
    kind,
    severity,
    location,
    message,
    vectorSnapshot: vector,
    meta,
  };
}

// =============================================================================
// PROVENANCE ANCHOR CREATION
// =============================================================================

/**
 * Build provenance anchor from canonical sources.
 */
function buildProvenanceAnchor(
  vector: ProprioceptiveVector,
  sourceReceiptIds: ReceiptId[] = []
): ProvenanceAnchor {
  return {
    sourceStateHash: computeCanonicalStateHash(vector),
    sourceReceiptIds,
    sources: ['TELEMETRY_SPINE', 'CSN1_WORM'] as CanonicalSource[],
    canonicalHeight: vector.tick,
  };
}

// =============================================================================
// CHAIN INTEGRITY
// =============================================================================

/**
 * Build chain integrity structure.
 */
function buildChainIntegrity(
  previousHash: HashHex,
  vector: ProprioceptiveVector,
  provenance: ProvenanceAnchor
): ChainIntegrity {
  const witnessHash = computeWitnessHash(previousHash, vector, provenance);
  
  return {
    previousWitnessHash: previousHash,
    witnessHash,
  };
}

/**
 * Verify hash chain integrity.
 */
function verifyChainIntegrity(receipt: WitnessReceipt): boolean {
  const expectedHash = computeWitnessHash(
    receipt.integrity.previousWitnessHash,
    receipt.vector,
    receipt.provenance
  );
  
  return expectedHash === receipt.integrity.witnessHash;
}

// =============================================================================
// WITNESS RECEIPT CREATION
// =============================================================================

/**
 * Create a new witness receipt from a proprioceptive vector.
 * 
 * This is the core ledger function. It:
 * 1. Derives lenses from the vector
 * 2. Builds provenance anchor
 * 3. Computes hash chain link
 * 4. Stores in bounded ledger
 */
export function createWitnessReceipt(
  vector: ProprioceptiveVector,
  sourceReceiptIds: ReceiptId[] = []
): WitnessReceipt {
  const receiptId = generateReceiptId();
  const provenance = buildProvenanceAnchor(vector, sourceReceiptIds);
  const lenses = deriveLenses(vector);
  const integrity = buildChainIntegrity(lastWitnessHash, vector, provenance);
  
  const receipt: WitnessReceipt = {
    receiptId,
    tick: vector.tick,
    timestampMs: vector.timestampMs,
    provenance,
    vector,
    lenses,
    integrity,
  };
  
  // Update chain state
  lastWitnessHash = integrity.witnessHash;
  
  // Store in bounded ledger
  ledger.push(receipt);
  if (ledger.length > MAX_WITNESS_RECEIPTS) {
    // Before truncating, capture the prevHash that the NEW first entry references
    // This is the witnessHash of the entry we're about to remove
    const entryBeingRemoved = ledger[0];
    windowStartPrevHash = entryBeingRemoved.integrity.witnessHash;
    ledger = ledger.slice(-MAX_WITNESS_RECEIPTS);
  }
  
  return receipt;
}

/**
 * Create genesis witness receipt at boot.
 * Anchored to constitutional hash.
 */
export function createGenesisReceipt(
  vector: ProprioceptiveVector,
  constitutionalHash: HashHex
): WitnessReceipt {
  // Reset chain to genesis
  lastWitnessHash = constitutionalHash;
  windowStartPrevHash = constitutionalHash; // Genesis prevHash is constitutional hash
  ledger = [];
  
  const receipt = createWitnessReceipt(vector);
  genesisReceipt = receipt;
  
  return receipt;
}

// =============================================================================
// LEDGER QUERIES (Read-only)
// =============================================================================

/**
 * Get the most recent witness receipt.
 */
export function getLatestReceipt(): WitnessReceipt | null {
  return ledger.length > 0 ? ledger[ledger.length - 1] : null;
}

/**
 * Get witness receipt by tick.
 */
export function getReceiptByTick(tick: Tick): WitnessReceipt | null {
  return ledger.find(r => r.tick === tick) ?? null;
}

/**
 * Get all receipts in the ledger.
 */
export function getAllReceipts(): WitnessReceipt[] {
  return [...ledger];
}

/**
 * Get genesis receipt.
 */
export function getGenesisReceipt(): WitnessReceipt | null {
  return genesisReceipt;
}

/**
 * Get current ledger length.
 */
export function getLedgerLength(): number {
  return ledger.length;
}

/**
 * Get last witness hash.
 */
export function getLastWitnessHash(): HashHex {
  return lastWitnessHash;
}

// =============================================================================
// VERIFICATION & REPLAY
// =============================================================================

/**
 * Verify the entire ledger chain integrity.
 * Returns pain signal if any break is detected.
 * 
 * WINDOWED VERIFICATION: After ring buffer truncation, we verify:
 * - ledger[0].previousWitnessHash === windowStartPrevHash (the hash of the removed entry)
 * - ledger[i].previousWitnessHash === ledger[i-1].witnessHash for i > 0
 * - Each receipt's witnessHash matches recomputed hash
 */
export function verifyLedgerIntegrity(): PainSignal | null {
  if (ledger.length === 0) return null;
  
  // For windowed verification:
  // - If genesis exists and is in ledger, use genesis.previousWitnessHash
  // - Otherwise use windowStartPrevHash (set during truncation)
  const isGenesisInLedger = genesisReceipt && ledger[0].receiptId === genesisReceipt.receiptId;
  let expectedPrevHash = isGenesisInLedger 
    ? (genesisReceipt?.integrity.previousWitnessHash ?? GENESIS_WITNESS_HASH)
    : windowStartPrevHash;
  
  for (const receipt of ledger) {
    // Check previous hash link
    if (receipt.integrity.previousWitnessHash !== expectedPrevHash) {
      return createPainSignal(
        'CHAIN_INTEGRITY_BREAK',
        'AGONY',
        'witness-ledger',
        `Chain break at tick ${receipt.tick}: expected prev ${expectedPrevHash}, got ${receipt.integrity.previousWitnessHash}`,
        receipt.vector,
        { expectedPrevHash, actualPrevHash: receipt.integrity.previousWitnessHash }
      );
    }
    
    // Verify hash computation
    if (!verifyChainIntegrity(receipt)) {
      return createPainSignal(
        'CHAIN_INTEGRITY_BREAK',
        'AGONY',
        'witness-ledger',
        `Hash mismatch at tick ${receipt.tick}`,
        receipt.vector
      );
    }
    
    expectedPrevHash = receipt.integrity.witnessHash;
  }
  
  return null; // No pain, chain is intact
}

/**
 * Verify derivability of a receipt from canonical sources.
 * In production, this would actually query CSN-1.
 */
export function verifyDerivability(receipt: WitnessReceipt): PainSignal | null {
  // Recompute canonical hash
  const expectedHash = computeCanonicalStateHash(receipt.vector);
  
  if (expectedHash !== receipt.provenance.sourceStateHash) {
    return createPainSignal(
      'DERIVABILITY_FAILURE',
      'DISTRESS',
      'witness-ledger',
      `Receipt ${receipt.receiptId} cannot be derived from canonical state`,
      receipt.vector,
      { expectedHash, actualHash: receipt.provenance.sourceStateHash }
    );
  }
  
  return null;
}

/**
 * Reset the ledger (for testing or catastrophic recovery).
 */
export function resetLedger(): void {
  ledger = [];
  lastWitnessHash = GENESIS_WITNESS_HASH;
  windowStartPrevHash = GENESIS_WITNESS_HASH;
  genesisReceipt = null;
}

/**
 * Replay receipts from canonical chain (boot recovery).
 * In production, this would query CSN-1 for recent receipts.
 */
export function replayFromCanonical(
  canonicalReceipts: WitnessReceipt[],
  startHash: HashHex = GENESIS_WITNESS_HASH
): PainSignal | null {
  resetLedger();
  lastWitnessHash = startHash;
  windowStartPrevHash = startHash; // The first replayed entry should chain from startHash
  
  for (const receipt of canonicalReceipts) {
    // Verify each receipt
    const pain = verifyDerivability(receipt);
    if (pain) return pain;
    
    // Add to ledger
    ledger.push(receipt);
    lastWitnessHash = receipt.integrity.witnessHash;
  }
  
  // Set genesis from first receipt
  if (ledger.length > 0) {
    genesisReceipt = ledger[0];
  }
  
  return verifyLedgerIntegrity();
}
