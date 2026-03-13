/**
 * DSMemN Append-Only Log
 * 
 * The immutable memory of NovaCortexOS.
 * Implements WORM (Write Once, Read Many) semantics with cryptographic chaining.
 * 
 * If any record is mutated, inserted, or deleted, the entire chain breaks
 * and the system can detect the tampering.
 * 
 * @module server/nics/appendOnlyLog
 */

import { createHash, randomUUID } from 'crypto';
import type {
  DSMemNLogEntry,
  DSMemNEntryData,
  DSMemNEntryType,
  ExecutionReceipt,
  GovernanceTrace,
  StateCheckpoint,
} from './dsmemnTypes';

// ============================================================================
// SECTION 1: Constants
// ============================================================================

/** The genesis hash - immutable start of the memory chain */
const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

// ============================================================================
// SECTION 2: DSMemN Store Class
// ============================================================================

/**
 * The persistent, append-only memory for NovaCortexOS.
 * 
 * In production, this would be backed by:
 * - PostgreSQL with append-only constraints
 * - A distributed ledger
 * - An immutable log service (e.g., AWS QLDB)
 * 
 * For now, this is an in-memory implementation with full chain semantics.
 */
class DSMemNStore {
  private log: DSMemNLogEntry[] = [];
  private lastHash: string = GENESIS_HASH;
  private sequenceCounter: number = 0;
  
  constructor() {
    console.log(`[DSMemN] 💾 Append-Only Store Initialized`);
    console.log(`[DSMemN] 🔗 Genesis Hash: ${GENESIS_HASH.slice(0, 16)}...`);
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PRIVATE: Cryptographic Hashing
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Generates a cryptographic hash for an entry, creating the chain link.
   * Hash = SHA-256(PreviousHash + DataType + Data + Timestamp)
   */
  private generateEntryHash(
    previousHash: string,
    dataType: DSMemNEntryType,
    data: DSMemNEntryData,
    timestamp: number
  ): string {
    const dataString = JSON.stringify(data);
    const input = `${previousHash}|${dataType}|${dataString}|${timestamp}`;
    return createHash('sha256').update(input).digest('hex');
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Write Operations (WORM)
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * The single authorized method for writing to the DSMemN Log.
   * This is an append-only (WORM) operation.
   * 
   * @param type - The type of entry being appended
   * @param data - The entry data (Receipt, Trace, or Checkpoint)
   * @returns The newly created log entry with chain hashes
   */
  public async append(
    type: DSMemNEntryType,
    data: DSMemNEntryData
  ): Promise<DSMemNLogEntry> {
    const timestamp = Date.now();
    const previousHash = this.lastHash;
    const currentHash = this.generateEntryHash(previousHash, type, data, timestamp);
    
    this.sequenceCounter++;
    
    const newEntry: DSMemNLogEntry = {
      entryId: randomUUID(),
      dataType: type,
      data: data,
      timestamp: timestamp,
      previousHash: previousHash,
      currentHash: currentHash,
      sequenceNumber: this.sequenceCounter
    };
    
    // APPEND to Log (WORM - no mutation possible after this)
    this.log.push(newEntry);
    
    // UPDATE Chain State
    this.lastHash = currentHash;
    
    console.log(`[DSMemN] 🔗 Entry #${this.sequenceCounter} [${type}] appended. Hash: ${currentHash.slice(0, 12)}...`);
    
    return newEntry;
  }
  
  /**
   * Convenience method for appending an ExecutionReceipt
   */
  public async appendReceipt(receipt: ExecutionReceipt): Promise<DSMemNLogEntry> {
    return this.append('RECEIPT', receipt);
  }
  
  /**
   * Convenience method for appending a GovernanceTrace
   */
  public async appendTrace(trace: GovernanceTrace): Promise<DSMemNLogEntry> {
    return this.append('TRACE', trace);
  }
  
  /**
   * Convenience method for appending a StateCheckpoint
   */
  public async appendCheckpoint(checkpoint: StateCheckpoint): Promise<DSMemNLogEntry> {
    return this.append('CHECKPOINT', checkpoint);
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Read Operations
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Retrieves the full, cryptographically-chained log.
   * Returns a copy to prevent external mutation.
   */
  public getFullLog(): DSMemNLogEntry[] {
    return [...this.log];
  }
  
  /**
   * Get entries by type
   */
  public getEntriesByType(type: DSMemNEntryType): DSMemNLogEntry[] {
    return this.log.filter(entry => entry.dataType === type);
  }
  
  /**
   * Get entries within a time range
   */
  public getEntriesInRange(startTime: number, endTime: number): DSMemNLogEntry[] {
    return this.log.filter(entry => 
      entry.timestamp >= startTime && entry.timestamp <= endTime
    );
  }
  
  /**
   * Get the most recent N entries
   */
  public getRecentEntries(count: number): DSMemNLogEntry[] {
    return this.log.slice(-count);
  }
  
  /**
   * Get current chain length
   */
  public getChainLength(): number {
    return this.log.length;
  }
  
  /**
   * Get the latest hash (for verification)
   */
  public getLatestHash(): string {
    return this.lastHash;
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Integrity Verification
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Validates the integrity of the entire log chain.
   * 
   * This detects:
   * - Ordering attacks
   * - Data mutation
   * - Record insertion
   * - Record deletion/truncation
   * 
   * @returns true if chain is intact, false if tampered
   */
  public validateChainIntegrity(): boolean {
    console.log('[DSMemN] 🔒 Initiating full chain integrity check...');
    
    if (this.log.length === 0) {
      console.log('[DSMemN] ✅ Chain empty, integrity trivially valid.');
      return true;
    }
    
    let expectedHash = GENESIS_HASH;
    let expectedSequence = 0;
    
    for (const entry of this.log) {
      expectedSequence++;
      
      // Check sequence continuity
      if (entry.sequenceNumber !== expectedSequence) {
        console.error(`[DSMemN] 🚨 INTEGRITY VIOLATION: Sequence break at entry ${entry.entryId}. Expected #${expectedSequence}, got #${entry.sequenceNumber}`);
        return false;
      }
      
      // Check hash chain continuity
      if (entry.previousHash !== expectedHash) {
        console.error(`[DSMemN] 🚨 INTEGRITY VIOLATION: Broken chain at entry ${entry.entryId}. Expected prev hash ${expectedHash.slice(0, 12)}..., got ${entry.previousHash.slice(0, 12)}...`);
        return false;
      }
      
      // Recalculate and verify current hash
      const recalculatedHash = this.generateEntryHash(
        entry.previousHash,
        entry.dataType,
        entry.data,
        entry.timestamp
      );
      
      if (entry.currentHash !== recalculatedHash) {
        console.error(`[DSMemN] 🚨 INTEGRITY VIOLATION: Tampered data in entry ${entry.entryId}. Hash mismatch.`);
        return false;
      }
      
      expectedHash = entry.currentHash;
    }
    
    console.log(`[DSMemN] ✅ Chain integrity verified. ${this.log.length} records intact.`);
    return true;
  }
  
  /**
   * Get integrity report
   */
  public getIntegrityReport(): {
    valid: boolean;
    chainLength: number;
    latestHash: string;
    genesisHash: string;
    oldestEntry?: number;
    newestEntry?: number;
  } {
    const valid = this.validateChainIntegrity();
    
    return {
      valid,
      chainLength: this.log.length,
      latestHash: this.lastHash,
      genesisHash: GENESIS_HASH,
      oldestEntry: this.log.length > 0 ? this.log[0].timestamp : undefined,
      newestEntry: this.log.length > 0 ? this.log[this.log.length - 1].timestamp : undefined
    };
  }
}

// ============================================================================
// SECTION 3: Singleton Export
// ============================================================================

/** The singleton DSMemN Store Node */
export const DSMEMN_STORE = new DSMemNStore();

// Re-export types for convenience
export type {
  ExecutionReceipt,
  GovernanceTrace,
  StateCheckpoint,
  DSMemNLogEntry,
  DSMemNEntryData,
  DSMemNEntryType
};

export default DSMEMN_STORE;
