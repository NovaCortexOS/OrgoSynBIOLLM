/**
 * NICS — Node Integrity Checking System v1.0
 * 
 * The Constitutional Gate: Only NICS may trigger execution.
 * 
 * BIOLOGICAL ANALOGUE: DNA Polymerase Proofreading + Mismatch Repair System
 * 
 * This module implements the single choke point for all execution in NovaCortexOS.
 * The Somatic Forge (and all other nodes) must submit operations through NICS.
 * NICS decides (allow/deny), executes (via Runtime), and remembers (via DSMemN).
 * 
 * CRITICAL INVARIANTS:
 * 1. NICS is a singleton — one authority, one gate
 * 2. Only NICS can call executeOperation
 * 3. Every decision (execute or reject) is written to DSMemN
 * 4. Quarantine is absolute — no bypass once triggered
 * 
 * @module server/nics/NICS
 */

import { randomUUID } from 'crypto';
import { executeOperation } from './runtimeExecutor';
import type { Operation, OperationResult, NICSProofreadResult } from './runtimeExecutor';
import { DSMEMN_STORE } from './appendOnlyLog';
import type { ExecutionReceipt, GovernanceTrace } from './appendOnlyLog';

// ============================================================================
// SECTION 1: NICS Configuration
// ============================================================================

interface NICSSConfig {
  /** The constitutional hash — changes require full system restart */
  constitutionalHash: string;
  
  /** Operations allowed without special approval */
  allowedOperations: Operation['type'][];
  
  /** Operations that require elevated approval */
  restrictedOperations: Operation['type'][];
  
  /** Operations that are always denied */
  forbiddenOperations: Operation['type'][];
}

const DEFAULT_CONFIG: NICSSConfig = {
  constitutionalHash: '460b8cab3093df4fb7a8a5be5901415d6ff29e858594dde2ecf7defcb9c59cff',
  allowedOperations: [
    'AGENT_CALL', 
    'CONFIG_UPDATE',
    'PROJECT_CREATE',
    'PROJECT_UPDATE',
    'PROCESS_STATE_SET',
    'AGENT_SESSION_CREATE',
    'AGENT_MESSAGE_ADD',
    'CHECKPOINT_ROLLBACK'
  ],
  restrictedOperations: ['FILE_WRITE', 'CODE_EXECUTE', 'PROJECT_DELETE'],
  forbiddenOperations: ['FILE_DELETE'],
};

// ============================================================================
// SECTION 2: NICS Class
// ============================================================================

class NICS {
  private isQuarantined: boolean = false;
  private quarantineReason: string = '';
  private config: NICSSConfig;
  private operationCount: number = 0;
  private rejectionCount: number = 0;
  
  constructor(config: NICSSConfig = DEFAULT_CONFIG) {
    this.config = config;
    
    console.log(`[NICS] 🧬 Node Integrity Checking System initialized`);
    console.log(`[NICS] 🔐 Constitutional Hash: ${this.config.constitutionalHash.slice(0, 16)}...`);
    console.log(`[NICS] ✅ Allowed: ${this.config.allowedOperations.join(', ')}`);
    console.log(`[NICS] ⚠️ Restricted: ${this.config.restrictedOperations.join(', ')}`);
    console.log(`[NICS] ❌ Forbidden: ${this.config.forbiddenOperations.join(', ')}`);
    
    // Log startup to DSMemN
    this.logStartup();
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PRIVATE: Startup Logging
  // ──────────────────────────────────────────────────────────────────────────
  
  private async logStartup(): Promise<void> {
    const trace: GovernanceTrace = {
      traceId: randomUUID(),
      nodeId: 'NICS',
      layer: 'NICS',
      severity: 'INFO',
      message: 'NICS Constitutional Gate initialized',
      context: {
        constitutionalHash: this.config.constitutionalHash,
        allowedOps: this.config.allowedOperations,
        restrictedOps: this.config.restrictedOperations
      },
      timestamp: Date.now()
    };
    
    await DSMEMN_STORE.appendTrace(trace);
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // LAYER 1: POLYMERASE (The Real-time Execution Gate)
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Executes the DNA Polymerase proofreading check on the operation.
   * Deny-by-default, EXONUCLEASE semantics.
   * 
   * @param operation - The operation to proofread
   * @returns ProofreadResult with validity and confidence score
   */
  private proofread(operation: Operation): NICSProofreadResult {
    // QUARANTINE CHECK — Absolute priority
    if (this.isQuarantined) {
      return {
        valid: false,
        reason: `SYSTEM QUARANTINED: ${this.quarantineReason}. EXONUCLEASE_REJECT.`,
        niccScore: 0.0
      };
    }
    
    // FORBIDDEN CHECK — Never allowed
    if (this.config.forbiddenOperations.includes(operation.type)) {
      return {
        valid: false,
        reason: `FORBIDDEN_OPERATION: ${operation.type} is constitutionally prohibited`,
        niccScore: 0.0
      };
    }
    
    // ALLOWED CHECK — Standard operations
    if (this.config.allowedOperations.includes(operation.type)) {
      return {
        valid: true,
        reason: `ALLOWED_OPERATION: ${operation.type} permitted by policy`,
        niccScore: 0.95
      };
    }
    
    // RESTRICTED CHECK — Requires additional validation
    if (this.config.restrictedOperations.includes(operation.type)) {
      // For now, allow restricted operations with lower confidence
      // In production, this would check additional constraints
      const isFromTrustedSource = ['FORGE', 'SYSTEM'].includes(operation.sourceNode);
      
      if (isFromTrustedSource) {
        return {
          valid: true,
          reason: `RESTRICTED_OPERATION: ${operation.type} allowed from trusted source ${operation.sourceNode}`,
          niccScore: 0.75
        };
      } else {
        return {
          valid: false,
          reason: `RESTRICTED_OPERATION: ${operation.type} denied from untrusted source ${operation.sourceNode}`,
          niccScore: 0.0
        };
      }
    }
    
    // UNKNOWN — Deny by default
    return {
      valid: false,
      reason: `UNKNOWN_OPERATION: ${operation.type} not in any policy list. Deny by default.`,
      niccScore: 0.0
    };
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Main Entry Point
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * CRITICAL ENTRY POINT: The only authorized way to request an operation.
   * Enforces the invariant: Somatic Forge must submit, NICS must execute.
   * 
   * @param operation - The operation to submit
   * @returns OperationResult with success status and constitutional receipt
   */
  public async submitOperation(operation: Operation): Promise<OperationResult> {
    this.operationCount++;
    
    console.log(`[NICS] ➡️ Submission #${this.operationCount} from ${operation.sourceNode}: ${operation.type}`);
    
    // 1. Run Polymerase Proofreading
    const proof = this.proofread(operation);
    
    let finalResult: OperationResult;
    
    if (proof.valid) {
      console.log(`[NICS] ✅ Proofread VALID (Score: ${proof.niccScore.toFixed(3)}) — Proceeding to execution`);
      
      // 2. EXECUTE APPROVED OPERATION (The NICS-only call)
      finalResult = await executeOperation(operation);
      
    } else {
      this.rejectionCount++;
      console.warn(`[NICS] ❌ EXONUCLEASE_REJECT: ${proof.reason}`);
      
      // 3. Build rejection result
      finalResult = {
        success: false,
        operationId: operation.id,
        timestamp: Date.now(),
        constitutionalReceipt: `REJECT-${operation.id.slice(0, 8)}-NICS-${Date.now()}`,
        error: proof.reason
      };
    }
    
    // 4. DSMemN WORM WRITE — The Constitutional Lock
    // EVERY decision is archived, regardless of outcome
    const executionReceipt: ExecutionReceipt = {
      receiptId: randomUUID(),
      operationId: operation.id,
      sourceNode: operation.sourceNode,
      decision: finalResult.success ? 'EXECUTED' : 'REJECTED',
      niccScore: proof.niccScore,
      constitutionalHash: this.config.constitutionalHash,
      runtimeReceipt: finalResult.constitutionalReceipt,
      timestamp: finalResult.timestamp,
      rejectionReason: finalResult.success ? undefined : proof.reason
    };
    
    await DSMEMN_STORE.appendReceipt(executionReceipt);
    console.log(`[NICS] 💾 Execution receipt archived: ${executionReceipt.receiptId.slice(0, 8)}...`);
    
    return finalResult;
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // LAYER 2: MISMATCH REPAIR (Background Scanner)
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Activates the Mismatch Repair scanner.
   * This will periodically check for code drift, config drift, etc.
   * 
   * NOTE: Full implementation will include:
   * - Code hash verification
   * - Config hash verification
   * - Manifest checking
   * - CSN-2 escalation
   */
  public startMismatchRepair(intervalMs: number = 60000): void {
    console.log(`[NICS] 🔬 Mismatch Repair Scanner starting (interval: ${intervalMs}ms)`);
    
    // For now, just log that it's running
    // In production, this would be a setInterval that checks system integrity
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Quarantine Controls
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Triggers system quarantine. Once quarantined, NO operations are allowed.
   * This is a one-way operation — requires system restart to clear.
   */
  public async triggerQuarantine(reason: string): Promise<void> {
    console.error(`[NICS] 🚨 QUARANTINE TRIGGERED: ${reason}`);
    
    this.isQuarantined = true;
    this.quarantineReason = reason;
    
    // Log quarantine event to DSMemN
    const trace: GovernanceTrace = {
      traceId: randomUUID(),
      nodeId: 'NICS',
      layer: 'NICS',
      severity: 'CRITICAL',
      message: `QUARANTINE TRIGGERED: ${reason}`,
      context: {
        operationCount: this.operationCount,
        rejectionCount: this.rejectionCount,
        reason
      },
      timestamp: Date.now()
    };
    
    await DSMEMN_STORE.appendTrace(trace);
  }
  
  /**
   * Check if system is quarantined
   */
  public isSystemQuarantined(): boolean {
    return this.isQuarantined;
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC: Status & Stats
  // ──────────────────────────────────────────────────────────────────────────
  
  /**
   * Get NICS status report
   */
  public getStatus(): {
    quarantined: boolean;
    quarantineReason: string;
    operationCount: number;
    rejectionCount: number;
    approvalRate: number;
    constitutionalHash: string;
  } {
    const approvalRate = this.operationCount > 0
      ? ((this.operationCount - this.rejectionCount) / this.operationCount) * 100
      : 100;
    
    return {
      quarantined: this.isQuarantined,
      quarantineReason: this.quarantineReason,
      operationCount: this.operationCount,
      rejectionCount: this.rejectionCount,
      approvalRate: Math.round(approvalRate * 100) / 100,
      constitutionalHash: this.config.constitutionalHash
    };
  }
}

// ============================================================================
// SECTION 3: Singleton Export
// ============================================================================

/** The singleton NICS Core — one authority, one gate */
export const NICS_CORE = new NICS();

// Re-export types
export { Operation, OperationResult, NICSProofreadResult };

export default NICS_CORE;
