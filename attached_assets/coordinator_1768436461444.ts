/**
 * MutL Coordinator (C.4.3)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * MutL (Mismatch Repair Protein L) orchestrates repair of detected mismatches.
 * Named after the biological DNA repair mechanism.
 * 
 * MutL receives notifications from MutS and:
 * 1. Evaluates repair feasibility
 * 2. Checks sacred boundary (self-repair vs TGA1)
 * 3. Executes permitted repairs
 * 4. Escalates forbidden repairs to TGA1
 * 5. Records all actions in WORM
 * 
 * Sacred Boundary:
 * - SELF_REPAIR: Reset state, reload config, restart subsystem, damp EM
 * - FORBIDDEN: Patch code, modify constitution, escalate privilege
 * 
 * @module csn2/mutl/coordinator
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchType,
  MismatchSeverity,
  SelfRepairAction,
  ForbiddenAction,
  generateId,
  nowMs,
  isWithinSacredBoundary,
  isForbiddenAction,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  emitBoundaryEnforced,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import { MutSMismatch, updateMismatchStatus } from '../muts';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Repair action definition
 */
export interface RepairAction {
  /** Action type */
  action: SelfRepairAction;
  
  /** Human-readable description */
  description: string;
  
  /** Parameters for the action */
  params?: Record<string, unknown>;
  
  /** Whether this requires confirmation */
  requiresConfirmation: boolean;
  
  /** Estimated duration (ms) */
  estimatedDurationMs: number;
}

/**
 * Repair result
 */
export interface RepairResult {
  /** Repair identifier */
  repairId: UniqueId;
  
  /** The mismatch being repaired */
  mismatchId: UniqueId;
  
  /** Action taken */
  action: string;
  
  /** Whether repair succeeded */
  success: boolean;
  
  /** When repair started */
  startedAt: EpochMs;
  
  /** When repair completed */
  completedAt: EpochMs;
  
  /** Duration in milliseconds */
  durationMs: number;
  
  /** Previous value (if applicable) */
  previousValue?: unknown;
  
  /** New value (if applicable) */
  newValue?: unknown;
  
  /** Failure reason (if failed) */
  failureReason?: string;
  
  /** WORM receipt ID */
  wormReceiptId?: UniqueId;
}

/**
 * Escalation record
 */
export interface EscalationRecord {
  /** Escalation identifier */
  escalationId: UniqueId;
  
  /** The mismatch being escalated */
  mismatchId: UniqueId;
  
  /** Why escalation is needed */
  reason: string;
  
  /** What action was requested but forbidden */
  requestedAction: string;
  
  /** When escalated */
  escalatedAt: EpochMs;
  
  /** Escalation status */
  status: 'PENDING' | 'ACKNOWLEDGED' | 'RESOLVED' | 'EXPIRED';
  
  /** When expires */
  expiresAt: EpochMs;
  
  /** Resolution (if resolved) */
  resolution?: string;
  
  /** Who resolved (if resolved) */
  resolvedBy?: string;
  
  /** WORM receipt ID */
  wormReceiptId?: UniqueId;
}

/**
 * Repair handler function
 */
export type RepairHandler = (
  mismatch: MutSMismatch,
  params?: Record<string, unknown>
) => Promise<{ success: boolean; previousValue?: unknown; newValue?: unknown; error?: string }>;

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * MutL configuration
 */
export interface MutLConfig {
  /** Maximum concurrent repairs */
  maxConcurrentRepairs: number;
  
  /** Repair timeout (ms) */
  repairTimeoutMs: number;
  
  /** Escalation expiry (ms) */
  escalationExpiryMs: number;
  
  /** Maximum repair attempts per mismatch */
  maxRepairAttempts: number;
  
  /** Cooldown between repair attempts (ms) */
  repairCooldownMs: number;
}

const DEFAULT_CONFIG: MutLConfig = {
  maxConcurrentRepairs: 3,
  repairTimeoutMs: 30000,      // 30 seconds
  escalationExpiryMs: 3600000, // 1 hour
  maxRepairAttempts: 3,
  repairCooldownMs: 5000,      // 5 seconds
};

// =============================================================================
// STATE
// =============================================================================

let config: MutLConfig = { ...DEFAULT_CONFIG };
let initialized = false;

// Repair tracking
let activeRepairs: Map<UniqueId, { mismatchId: UniqueId; startedAt: EpochMs }> = new Map();
let repairHistory: RepairResult[] = [];
let repairAttempts: Map<UniqueId, number> = new Map(); // mismatchId -> attempts

// Escalation tracking
let pendingEscalations: Map<UniqueId, EscalationRecord> = new Map();
let escalationHistory: EscalationRecord[] = [];

// Repair handlers (injected by application)
const repairHandlers: Map<SelfRepairAction, RepairHandler> = new Map();

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize MutL Coordinator
 */
export function initMutL(userConfig: Partial<MutLConfig> = {}): void {
  if (initialized) {
    throw new Error('MutL Coordinator already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  
  // Register default repair handlers
  registerDefaultHandlers();
  
  initialized = true;
}

/**
 * Register default repair handlers
 */
function registerDefaultHandlers(): void {
  // RESET_STATE
  repairHandlers.set('RESET_STATE', async (mismatch) => {
    // Default: log and return success
    console.log(`[MutL] Executing RESET_STATE for ${mismatch.target.path}`);
    return { success: true };
  });
  
  // RELOAD_CONFIG
  repairHandlers.set('RELOAD_CONFIG', async (mismatch) => {
    console.log(`[MutL] Executing RELOAD_CONFIG for ${mismatch.target.path}`);
    return { success: true };
  });
  
  // CLEAR_CACHE
  repairHandlers.set('CLEAR_CACHE', async (mismatch) => {
    console.log(`[MutL] Executing CLEAR_CACHE for ${mismatch.target.path}`);
    return { success: true };
  });
  
  // ENTER_SAFE_MODE
  repairHandlers.set('ENTER_SAFE_MODE', async (mismatch) => {
    console.log(`[MutL] Executing ENTER_SAFE_MODE`);
    return { success: true };
  });
  
  // DAMP_EM_COUPLING
  repairHandlers.set('DAMP_EM_COUPLING', async (mismatch, params) => {
    console.log(`[MutL] Executing DAMP_EM_COUPLING`);
    // In production: reduce alpha by 50%
    return { success: true, previousValue: params?.currentAlpha, newValue: (params?.currentAlpha as number || 0) * 0.5 };
  });
  
  // FORCE_CONSOLIDATE
  repairHandlers.set('FORCE_CONSOLIDATE', async (mismatch) => {
    console.log(`[MutL] Executing FORCE_CONSOLIDATE`);
    // In production: force mode to CONSOLIDATE
    return { success: true, previousValue: 'DIFFUSE', newValue: 'CONSOLIDATE' };
  });
}

/**
 * Register a custom repair handler
 */
export function registerRepairHandler(action: SelfRepairAction, handler: RepairHandler): void {
  repairHandlers.set(action, handler);
}

// =============================================================================
// REPAIR OPERATIONS
// =============================================================================

/**
 * Handle a mismatch notification from MutS
 * 
 * This is the main entry point for MutL.
 */
export async function handleMismatch(mismatch: MutSMismatch): Promise<void> {
  if (!initialized) {
    throw new Error('MutL Coordinator not initialized');
  }
  
  // Check if already being repaired
  for (const [repairId, repair] of activeRepairs) {
    if (repair.mismatchId === mismatch.mismatchId) {
      return; // Already in progress
    }
  }
  
  // Check repair attempts
  const attempts = repairAttempts.get(mismatch.mismatchId) || 0;
  if (attempts >= config.maxRepairAttempts) {
    // Too many attempts - escalate
    await escalateMismatch(mismatch, `Exceeded max repair attempts (${attempts})`);
    return;
  }
  
  // Check concurrent repair limit
  if (activeRepairs.size >= config.maxConcurrentRepairs) {
    // Queue for later (in production, use actual queue)
    console.log(`[MutL] Repair queue full, deferring ${mismatch.mismatchId}`);
    return;
  }
  
  // Determine repair action
  const action = determineRepairAction(mismatch);
  
  if (!action) {
    // No repair action determined - escalate
    await escalateMismatch(mismatch, 'No repair action available');
    return;
  }
  
  // Check sacred boundary
  if (isForbiddenAction(action.action)) {
    // Forbidden action - escalate
    await escalateMismatch(mismatch, `Repair requires forbidden action: ${action.action}`);
    
    // Record boundary enforcement
    if (isWORMInitialized()) {
      await emitBoundaryEnforced(action.action, SubsystemClass.SECURITY, 'MutL repair blocked');
    }
    return;
  }
  
  // Execute repair
  await executeRepair(mismatch, action);
}

/**
 * Determine the appropriate repair action for a mismatch
 */
function determineRepairAction(mismatch: MutSMismatch): RepairAction | null {
  // Use suggested action if provided
  if (mismatch.suggestedAction && isWithinSacredBoundary(mismatch.suggestedAction)) {
    return {
      action: mismatch.suggestedAction as SelfRepairAction,
      description: `Suggested repair: ${mismatch.suggestedAction}`,
      requiresConfirmation: false,
      estimatedDurationMs: 1000,
    };
  }
  
  // Determine based on mismatch type
  switch (mismatch.type) {
    case MismatchType.CONFIG_DRIFT:
      return {
        action: 'RELOAD_CONFIG',
        description: 'Reload configuration from manifest',
        requiresConfirmation: false,
        estimatedDurationMs: 1000,
      };
      
    case MismatchType.EM_DRIFT:
      return {
        action: 'DAMP_EM_COUPLING',
        description: 'Reduce EM coupling to safe level',
        requiresConfirmation: false,
        estimatedDurationMs: 100,
      };
      
    case MismatchType.LORENZ_DIVERGENCE:
      return {
        action: 'FORCE_CONSOLIDATE',
        description: 'Force CONSOLIDATE mode to stabilize',
        requiresConfirmation: false,
        estimatedDurationMs: 100,
      };
      
    case MismatchType.INVARIANT_VIOLATION:
      if (mismatch.selfRepairable) {
        return {
          action: 'RESET_STATE',
          description: 'Reset state to known-good',
          requiresConfirmation: false,
          estimatedDurationMs: 2000,
        };
      }
      return null; // Escalate
      
    case MismatchType.CODE_DRIFT:
    case MismatchType.CONSTITUTIONAL_DRIFT:
    case MismatchType.HOX_DRIFT:
      // These require TGA1 - cannot self-repair
      return null;
      
    default:
      return null;
  }
}

/**
 * Execute a repair action
 */
async function executeRepair(
  mismatch: MutSMismatch,
  action: RepairAction
): Promise<RepairResult> {
  const repairId = generateId();
  const startedAt = nowMs();
  
  // Track active repair
  activeRepairs.set(repairId, { mismatchId: mismatch.mismatchId, startedAt });
  updateMismatchStatus(mismatch.mismatchId, 'REPAIRING');
  
  // Increment attempt count
  repairAttempts.set(mismatch.mismatchId, (repairAttempts.get(mismatch.mismatchId) || 0) + 1);
  
  // Emit repair attempt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.REPAIR_ATTEMPTED,
      GovernanceTier.TIER_II,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(`repair:${repairId}:${action.action}`),
        description: `MutL repair attempted: ${action.description}`,
        repairId,
        mismatchId: mismatch.mismatchId,
        action: action.action,
      }
    );
  }
  
  let result: RepairResult;
  
  try {
    // Get handler
    const handler = repairHandlers.get(action.action);
    if (!handler) {
      throw new Error(`No handler for action: ${action.action}`);
    }
    
    // Execute with timeout
    const handlerResult = await Promise.race([
      handler(mismatch, action.params),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Repair timeout')), config.repairTimeoutMs)
      ),
    ]);
    
    const completedAt = nowMs();
    
    result = {
      repairId,
      mismatchId: mismatch.mismatchId,
      action: action.action,
      success: handlerResult.success,
      startedAt,
      completedAt,
      durationMs: completedAt - startedAt,
      previousValue: handlerResult.previousValue,
      newValue: handlerResult.newValue,
      failureReason: handlerResult.error,
    };
    
    // Update mismatch status
    updateMismatchStatus(
      mismatch.mismatchId,
      handlerResult.success ? 'REPAIRED' : 'NOTIFIED'
    );
    
  } catch (error) {
    const completedAt = nowMs();
    
    result = {
      repairId,
      mismatchId: mismatch.mismatchId,
      action: action.action,
      success: false,
      startedAt,
      completedAt,
      durationMs: completedAt - startedAt,
      failureReason: (error as Error).message,
    };
    
    // Update mismatch status
    updateMismatchStatus(mismatch.mismatchId, 'NOTIFIED');
  }
  
  // Remove from active repairs
  activeRepairs.delete(repairId);
  
  // Store in history
  repairHistory.push(result);
  
  // Emit result
  if (isWORMInitialized()) {
    const receipt = await emitReceipt(
      result.success ? WORMEventType.REPAIR_SUCCEEDED : WORMEventType.REPAIR_FAILED,
      GovernanceTier.TIER_II,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(`repair:${repairId}:${result.success}`),
        description: result.success 
          ? `MutL repair succeeded: ${action.description}`
          : `MutL repair failed: ${result.failureReason}`,
        repairId,
        mismatchId: mismatch.mismatchId,
        action: action.action,
        success: result.success,
        durationMs: result.durationMs,
        failureReason: result.failureReason,
      }
    );
    result.wormReceiptId = receipt.receiptId;
  }
  
  // If failed and more attempts available, it will retry on next MutS notification
  // If max attempts reached, escalate
  if (!result.success) {
    const attempts = repairAttempts.get(mismatch.mismatchId) || 0;
    if (attempts >= config.maxRepairAttempts) {
      await escalateMismatch(mismatch, `Repair failed after ${attempts} attempts: ${result.failureReason}`);
    }
  }
  
  return result;
}

// =============================================================================
// ESCALATION
// =============================================================================

/**
 * Escalate a mismatch to TGA1
 */
async function escalateMismatch(mismatch: MutSMismatch, reason: string): Promise<EscalationRecord> {
  const escalationId = generateId();
  const now = nowMs();
  
  const escalation: EscalationRecord = {
    escalationId,
    mismatchId: mismatch.mismatchId,
    reason,
    requestedAction: mismatch.suggestedAction || 'UNKNOWN',
    escalatedAt: now,
    status: 'PENDING',
    expiresAt: now + config.escalationExpiryMs,
  };
  
  // Store escalation
  pendingEscalations.set(escalationId, escalation);
  
  // Update mismatch status
  updateMismatchStatus(mismatch.mismatchId, 'ESCALATED');
  
  // Emit to WORM
  if (isWORMInitialized()) {
    const receipt = await emitReceipt(
      WORMEventType.ESCALATION_INITIATED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`escalation:${escalationId}:${reason}`),
        description: `MutL escalation to TGA1: ${reason}`,
        escalationId,
        mismatchId: mismatch.mismatchId,
        mismatchType: mismatch.type,
        reason,
        expiresAt: escalation.expiresAt,
      }
    );
    escalation.wormReceiptId = receipt.receiptId;
  }
  
  return escalation;
}

/**
 * Acknowledge an escalation (TGA1 has seen it)
 */
export async function acknowledgeEscalation(
  escalationId: UniqueId,
  acknowledgedBy: string
): Promise<boolean> {
  const escalation = pendingEscalations.get(escalationId);
  if (!escalation) {
    return false;
  }
  
  escalation.status = 'ACKNOWLEDGED';
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.ESCALATION_ACKNOWLEDGED,
      GovernanceTier.TIER_II,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`ack:${escalationId}:${acknowledgedBy}`),
        description: `Escalation acknowledged by ${acknowledgedBy}`,
        escalationId,
        acknowledgedBy,
      }
    );
  }
  
  return true;
}

/**
 * Resolve an escalation (TGA1 has fixed it)
 */
export async function resolveEscalation(
  escalationId: UniqueId,
  resolvedBy: string,
  resolution: string
): Promise<boolean> {
  const escalation = pendingEscalations.get(escalationId);
  if (!escalation) {
    return false;
  }
  
  escalation.status = 'RESOLVED';
  escalation.resolvedBy = resolvedBy;
  escalation.resolution = resolution;
  
  // Move to history
  pendingEscalations.delete(escalationId);
  escalationHistory.push(escalation);
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.ESCALATION_RESOLVED,
      GovernanceTier.TIER_II,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`resolve:${escalationId}:${resolution}`),
        description: `Escalation resolved: ${resolution}`,
        escalationId,
        resolvedBy,
        resolution,
      }
    );
  }
  
  return true;
}

/**
 * Check for expired escalations
 */
export async function checkEscalationExpiry(): Promise<UniqueId[]> {
  const now = nowMs();
  const expired: UniqueId[] = [];
  
  for (const [escalationId, escalation] of pendingEscalations) {
    if (escalation.status === 'PENDING' && now > escalation.expiresAt) {
      escalation.status = 'EXPIRED';
      expired.push(escalationId);
      
      // Move to history
      pendingEscalations.delete(escalationId);
      escalationHistory.push(escalation);
      
      if (isWORMInitialized()) {
        await emitReceipt(
          WORMEventType.ESCALATION_EXPIRED,
          GovernanceTier.TIER_II,
          SubsystemClass.GOVERNANCE,
          {
            evidenceHash: await sha256(`expired:${escalationId}`),
            description: `Escalation expired without resolution`,
            escalationId,
            mismatchId: escalation.mismatchId,
          }
        );
      }
    }
  }
  
  return expired;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get active repairs
 */
export function getActiveRepairs(): Map<UniqueId, { mismatchId: UniqueId; startedAt: EpochMs }> {
  return new Map(activeRepairs);
}

/**
 * Get repair history
 */
export function getRepairHistory(): RepairResult[] {
  return [...repairHistory];
}

/**
 * Get pending escalations
 */
export function getPendingEscalations(): EscalationRecord[] {
  return Array.from(pendingEscalations.values());
}

/**
 * Get escalation history
 */
export function getEscalationHistory(): EscalationRecord[] {
  return [...escalationHistory];
}

/**
 * Get MutL status
 */
export function getMutLStatus(): {
  initialized: boolean;
  activeRepairCount: number;
  totalRepairs: number;
  successfulRepairs: number;
  failedRepairs: number;
  pendingEscalationCount: number;
  totalEscalations: number;
} {
  const successful = repairHistory.filter(r => r.success).length;
  
  return {
    initialized,
    activeRepairCount: activeRepairs.size,
    totalRepairs: repairHistory.length,
    successfulRepairs: successful,
    failedRepairs: repairHistory.length - successful,
    pendingEscalationCount: pendingEscalations.size,
    totalEscalations: escalationHistory.length + pendingEscalations.size,
  };
}

/**
 * Check if initialized
 */
export function isMutLInitialized(): boolean {
  return initialized;
}
