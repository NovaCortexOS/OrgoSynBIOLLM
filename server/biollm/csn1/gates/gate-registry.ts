/**
 * Gate Registry & Trace Records - L5 Compliant Hash-Chained Audit Trail
 * 
 * @provenance server/novaoracle/enforcement/gate-trace.ts
 * @l5-compliant Observer-only, no actuation - records gate evaluations without affecting execution
 * 
 * The gate registry maintains a hash-chained sequence of gate evaluation records,
 * enabling replay verification and deterministic audit trails.
 * 
 * L5 Invariant: All records are derivable from canonical organism state.
 * Rollback Strategy: Clear trace chain → lose audit trail but cognition unaffected
 */

import { 
  canonicalHash, 
  createChainLink, 
  createGenesisLink,
  verifyChainLink,
  HashChainLink,
  GENESIS_HASH
} from '../../utils/canonical-hash';
import {
  M0Gate,
  GateResult,
  M0EvaluationResult,
  GateStatus,
  GateSeverity
} from './gate-types';

/**
 * A single gate trace record in the chain
 * 
 * @l5-compliant Immutable, hash-linked
 */
export interface GateTraceRecord {
  /** Unique record ID */
  readonly id: string;
  /** Sequence number in the chain */
  readonly sequence: number;
  /** Tick number when recorded */
  readonly tick: number;
  /** Timestamp when recorded */
  readonly timestamp: number;
  /** The gate that was evaluated */
  readonly gate: M0Gate;
  /** Evaluation status */
  readonly status: GateStatus;
  /** Severity if failed */
  readonly severity?: GateSeverity;
  /** Human-readable message */
  readonly message?: string;
  /** Hash of this record's content */
  readonly contentHash: string;
  /** Chain link connecting to previous record */
  readonly chainLink: HashChainLink;
}

/**
 * Full evaluation trace record (all gates at once)
 */
export interface M0TraceRecord {
  /** Unique record ID */
  readonly id: string;
  /** Sequence number in the chain */
  readonly sequence: number;
  /** Tick number when recorded */
  readonly tick: number;
  /** Timestamp when recorded */
  readonly timestamp: number;
  /** Full evaluation result */
  readonly evaluation: M0EvaluationResult;
  /** Hash of this record's content */
  readonly contentHash: string;
  /** Chain link connecting to previous record */
  readonly chainLink: HashChainLink;
}

/**
 * Registry state for persistence
 */
export interface GateRegistryState {
  readonly lastSequence: number;
  readonly lastHash: string;
  readonly recordCount: number;
  readonly genesisTimestamp: number;
}

/**
 * Gate Registry - Maintains hash-chained trace records
 * 
 * @provenance server/novaoracle/enforcement/gate-trace.ts::GateRegistry
 * @l5-compliant Observer-only, records but never blocks or modifies execution
 */
export class GateRegistry {
  private records: GateTraceRecord[] = [];
  private m0Records: M0TraceRecord[] = [];
  private sequence: number = 0;
  private lastHash: string = GENESIS_HASH;
  private readonly genesisTimestamp: number;
  private readonly maxRecords: number;
  
  constructor(maxRecords: number = 10000) {
    this.genesisTimestamp = Date.now();
    this.maxRecords = maxRecords;
  }
  
  /**
   * Record a single gate evaluation result
   * 
   * @l5-compliant Creates immutable record, does not affect gate operation
   */
  recordGateResult(result: GateResult): GateTraceRecord {
    const content = {
      gate: result.gate,
      status: result.status,
      severity: result.severity,
      message: result.message,
      tick: result.tick,
      timestamp: result.timestamp
    };
    
    const contentHash = canonicalHash(content);
    const chainLink = this.sequence === 0
      ? createGenesisLink(content)
      : createChainLink(content, this.lastHash, this.sequence);
    
    const record: GateTraceRecord = {
      id: `gate-${this.sequence}-${result.gate}`,
      sequence: this.sequence,
      tick: result.tick,
      timestamp: result.timestamp,
      gate: result.gate,
      status: result.status,
      severity: result.severity,
      message: result.message,
      contentHash,
      chainLink
    };
    
    this.records.push(record);
    this.lastHash = chainLink.hash;
    this.sequence++;
    
    this.pruneIfNeeded();
    
    return record;
  }
  
  /**
   * Record a full M0 evaluation result
   * 
   * @l5-compliant Creates immutable record, does not affect gate operation
   */
  recordM0Evaluation(evaluation: M0EvaluationResult): M0TraceRecord {
    const content = {
      tick: evaluation.tick,
      timestamp: evaluation.timestamp,
      passCount: evaluation.passCount,
      failCount: evaluation.failCount,
      unknownCount: evaluation.unknownCount,
      maxSeverity: evaluation.maxSeverity,
      allPassed: evaluation.allPassed
    };
    
    const contentHash = canonicalHash(content);
    const chainLink = this.sequence === 0
      ? createGenesisLink(content)
      : createChainLink(content, this.lastHash, this.sequence);
    
    const record: M0TraceRecord = {
      id: `m0-${this.sequence}`,
      sequence: this.sequence,
      tick: evaluation.tick,
      timestamp: evaluation.timestamp,
      evaluation,
      contentHash,
      chainLink
    };
    
    this.m0Records.push(record);
    this.lastHash = chainLink.hash;
    this.sequence++;
    
    this.pruneIfNeeded();
    
    return record;
  }
  
  /**
   * Verify chain integrity from genesis
   * 
   * @l5-compliant Pure verification, no side effects - verifies both content hashes and chain links
   */
  verifyChain(): { valid: boolean; invalidAt?: number; reason?: string } {
    if (this.records.length === 0 && this.m0Records.length === 0) {
      return { valid: true };
    }
    
    const allRecords = [...this.records, ...this.m0Records]
      .sort((a, b) => a.sequence - b.sequence);
    
    if (allRecords.length === 0) {
      return { valid: true };
    }
    
    const first = allRecords[0];
    if (first.chainLink.previousHash !== GENESIS_HASH) {
      return {
        valid: false,
        invalidAt: 0,
        reason: 'First record does not chain to genesis'
      };
    }
    
    // Verify first record's chainLink - verifyChainLink returns boolean
    const firstContent = 'gate' in first ? {
      gate: (first as GateTraceRecord).gate,
      status: (first as GateTraceRecord).status,
      severity: (first as GateTraceRecord).severity,
      message: (first as GateTraceRecord).message,
      tick: (first as GateTraceRecord).tick,
      timestamp: (first as GateTraceRecord).timestamp
    } : 'evaluation' in first ? {
      tick: (first as M0TraceRecord).evaluation.tick,
      timestamp: (first as M0TraceRecord).evaluation.timestamp,
      passCount: (first as M0TraceRecord).evaluation.passCount,
      failCount: (first as M0TraceRecord).evaluation.failCount,
      unknownCount: (first as M0TraceRecord).evaluation.unknownCount,
      maxSeverity: (first as M0TraceRecord).evaluation.maxSeverity,
      allPassed: (first as M0TraceRecord).evaluation.allPassed
    } : {};
    const firstVerify = verifyChainLink(firstContent, first.chainLink);
    if (!firstVerify) {
      return {
        valid: false,
        invalidAt: 0,
        reason: `Invalid chain link at record 0`
      };
    }
    
    // Verify first record's content hash for gate records
    if ('gate' in first && 'status' in first) {
      const gateRecord = first as GateTraceRecord;
      const reconstructedContent = {
        gate: gateRecord.gate,
        status: gateRecord.status,
        severity: gateRecord.severity,
        message: gateRecord.message,
        tick: gateRecord.tick,
        timestamp: gateRecord.timestamp
      };
      const expectedHash = canonicalHash(reconstructedContent);
      if (gateRecord.contentHash !== expectedHash) {
        return {
          valid: false,
          invalidAt: 0,
          reason: 'Content hash mismatch at record 0'
        };
      }
    }
    
    // Verify first record's content hash for M0 evaluation records
    if ('evaluation' in first) {
      const m0Record = first as M0TraceRecord;
      const reconstructedContent = {
        tick: m0Record.evaluation.tick,
        timestamp: m0Record.evaluation.timestamp,
        passCount: m0Record.evaluation.passCount,
        failCount: m0Record.evaluation.failCount,
        unknownCount: m0Record.evaluation.unknownCount,
        maxSeverity: m0Record.evaluation.maxSeverity,
        allPassed: m0Record.evaluation.allPassed
      };
      const expectedHash = canonicalHash(reconstructedContent);
      if (m0Record.contentHash !== expectedHash) {
        return {
          valid: false,
          invalidAt: 0,
          reason: 'Content hash mismatch at M0 record 0'
        };
      }
    }
    
    let expectedPrevHash = first.chainLink.hash;
    for (let i = 1; i < allRecords.length; i++) {
      const record = allRecords[i];
      
      if (record.chainLink.previousHash !== expectedPrevHash) {
        return {
          valid: false,
          invalidAt: i,
          reason: `Record ${i} does not chain correctly`
        };
      }
      
      // Verify chain link integrity - verifyChainLink returns boolean
      const recordContent = 'gate' in record ? {
        gate: (record as GateTraceRecord).gate,
        status: (record as GateTraceRecord).status,
        severity: (record as GateTraceRecord).severity,
        message: (record as GateTraceRecord).message,
        tick: (record as GateTraceRecord).tick,
        timestamp: (record as GateTraceRecord).timestamp
      } : 'evaluation' in record ? {
        tick: (record as M0TraceRecord).evaluation.tick,
        timestamp: (record as M0TraceRecord).evaluation.timestamp,
        passCount: (record as M0TraceRecord).evaluation.passCount,
        failCount: (record as M0TraceRecord).evaluation.failCount,
        unknownCount: (record as M0TraceRecord).evaluation.unknownCount,
        maxSeverity: (record as M0TraceRecord).evaluation.maxSeverity,
        allPassed: (record as M0TraceRecord).evaluation.allPassed
      } : {};
      const chainVerify = verifyChainLink(recordContent, record.chainLink);
      if (!chainVerify) {
        return {
          valid: false,
          invalidAt: i,
          reason: `Invalid chain link at record ${i}`
        };
      }
      
      // Verify content hash for gate records
      if ('gate' in record && 'status' in record) {
        const gateRecord = record as GateTraceRecord;
        const reconstructedContent = {
          gate: gateRecord.gate,
          status: gateRecord.status,
          severity: gateRecord.severity,
          message: gateRecord.message,
          tick: gateRecord.tick,
          timestamp: gateRecord.timestamp
        };
        const expectedHash = canonicalHash(reconstructedContent);
        if (gateRecord.contentHash !== expectedHash) {
          return {
            valid: false,
            invalidAt: i,
            reason: `Content hash mismatch at record ${i}`
          };
        }
      }
      
      // Verify content hash for M0 evaluation records
      if ('evaluation' in record) {
        const m0Record = record as M0TraceRecord;
        const reconstructedContent = {
          tick: m0Record.evaluation.tick,
          timestamp: m0Record.evaluation.timestamp,
          passCount: m0Record.evaluation.passCount,
          failCount: m0Record.evaluation.failCount,
          unknownCount: m0Record.evaluation.unknownCount,
          maxSeverity: m0Record.evaluation.maxSeverity,
          allPassed: m0Record.evaluation.allPassed
        };
        const expectedHash = canonicalHash(reconstructedContent);
        if (m0Record.contentHash !== expectedHash) {
          return {
            valid: false,
            invalidAt: i,
            reason: `Content hash mismatch at M0 record ${i}`
          };
        }
      }
      
      expectedPrevHash = record.chainLink.hash;
    }
    
    return { valid: true };
  }
  
  /**
   * Get the latest hash in the chain
   * 
   * @l5-compliant Pure accessor
   */
  getLatestHash(): string {
    return this.lastHash;
  }
  
  /**
   * Get the current sequence number
   * 
   * @l5-compliant Pure accessor
   */
  getSequence(): number {
    return this.sequence;
  }
  
  /**
   * Get recent gate records
   * 
   * @l5-compliant Pure accessor
   */
  getRecentGateRecords(count: number = 100): readonly GateTraceRecord[] {
    return this.records.slice(-count);
  }
  
  /**
   * Get recent M0 evaluation records
   * 
   * @l5-compliant Pure accessor
   */
  getRecentM0Records(count: number = 100): readonly M0TraceRecord[] {
    return this.m0Records.slice(-count);
  }
  
  /**
   * Get records by gate type
   * 
   * @l5-compliant Pure accessor
   */
  getRecordsByGate(gate: M0Gate, count: number = 100): readonly GateTraceRecord[] {
    return this.records
      .filter(r => r.gate === gate)
      .slice(-count);
  }
  
  /**
   * Get records by status
   * 
   * @l5-compliant Pure accessor
   */
  getRecordsByStatus(status: GateStatus, count: number = 100): readonly GateTraceRecord[] {
    return this.records
      .filter(r => r.status === status)
      .slice(-count);
  }
  
  /**
   * Get failed records only
   * 
   * @l5-compliant Pure accessor
   */
  getFailedRecords(count: number = 100): readonly GateTraceRecord[] {
    return this.getRecordsByStatus(GateStatus.FAIL, count);
  }
  
  /**
   * Get registry state for persistence
   * 
   * @l5-compliant Pure accessor
   */
  getState(): GateRegistryState {
    return {
      lastSequence: this.sequence,
      lastHash: this.lastHash,
      recordCount: this.records.length + this.m0Records.length,
      genesisTimestamp: this.genesisTimestamp
    };
  }
  
  /**
   * Get statistics about gate evaluations
   * 
   * @l5-compliant Pure accessor
   */
  getStatistics(): {
    totalRecords: number;
    gateRecords: number;
    m0Records: number;
    passRate: number;
    failRate: number;
    unknownRate: number;
  } {
    const gateRecords = this.records.length;
    const passCount = this.records.filter(r => r.status === GateStatus.PASS).length;
    const failCount = this.records.filter(r => r.status === GateStatus.FAIL).length;
    const unknownCount = this.records.filter(r => r.status === GateStatus.UNKNOWN).length;
    
    return {
      totalRecords: gateRecords + this.m0Records.length,
      gateRecords,
      m0Records: this.m0Records.length,
      passRate: gateRecords > 0 ? passCount / gateRecords : 0,
      failRate: gateRecords > 0 ? failCount / gateRecords : 0,
      unknownRate: gateRecords > 0 ? unknownCount / gateRecords : 0
    };
  }
  
  /**
   * Prune old records if over limit
   */
  private pruneIfNeeded(): void {
    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(-this.maxRecords);
    }
    if (this.m0Records.length > this.maxRecords) {
      this.m0Records = this.m0Records.slice(-this.maxRecords);
    }
  }
  
  /**
   * Clear all records (for testing/reset)
   * 
   * @l5-compliant Does not affect organism state, only audit trail
   */
  clear(): void {
    this.records = [];
    this.m0Records = [];
    this.sequence = 0;
    this.lastHash = GENESIS_HASH;
  }
}

/**
 * Singleton registry instance
 */
let registryInstance: GateRegistry | null = null;

/**
 * Get the global gate registry instance
 */
export function getGateRegistry(): GateRegistry {
  if (!registryInstance) {
    registryInstance = new GateRegistry();
  }
  return registryInstance;
}

/**
 * Reset the global registry (for testing)
 */
export function resetGateRegistry(): void {
  if (registryInstance) {
    registryInstance.clear();
  }
  registryInstance = null;
}
