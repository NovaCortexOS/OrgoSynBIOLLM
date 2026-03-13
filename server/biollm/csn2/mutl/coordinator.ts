/**
 * MutL Coordinator (C.4.3)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchType,
  SelfRepairAction,
  isWithinSacredBoundary,
  isForbiddenAction,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { sha256, generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import { MutSMismatch, updateMismatchStatus } from '../muts';

export interface RepairAction {
  action: SelfRepairAction;
  description: string;
  params?: Record<string, unknown>;
  requiresConfirmation: boolean;
  estimatedDurationMs: number;
}

export interface RepairResult {
  repairId: UniqueId;
  mismatchId: UniqueId;
  action: string;
  success: boolean;
  startedAt: EpochMs;
  completedAt: EpochMs;
  durationMs: number;
  previousValue?: unknown;
  newValue?: unknown;
  failureReason?: string;
  wormReceiptId?: UniqueId;
}

export interface EscalationRecord {
  escalationId: UniqueId;
  mismatchId: UniqueId;
  reason: string;
  requestedAction: string;
  escalatedAt: EpochMs;
  status: 'PENDING' | 'ACKNOWLEDGED' | 'RESOLVED' | 'EXPIRED';
  expiresAt: EpochMs;
  resolution?: string;
  resolvedBy?: string;
  wormReceiptId?: UniqueId;
}

export type RepairHandler = (
  mismatch: MutSMismatch,
  params?: Record<string, unknown>
) => Promise<{ success: boolean; previousValue?: unknown; newValue?: unknown; error?: string }>;

export interface MutLConfig {
  maxConcurrentRepairs: number;
  repairTimeoutMs: number;
  escalationExpiryMs: number;
  maxRepairAttempts: number;
  repairCooldownMs: number;
}

const DEFAULT_CONFIG: MutLConfig = {
  maxConcurrentRepairs: 3,
  repairTimeoutMs: 30000,
  escalationExpiryMs: 3600000,
  maxRepairAttempts: 3,
  repairCooldownMs: 5000,
};

let config: MutLConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let activeRepairs: Map<UniqueId, { mismatchId: UniqueId; startedAt: EpochMs }> = new Map();
let repairHistory: RepairResult[] = [];
let repairAttempts: Map<UniqueId, number> = new Map();
let pendingEscalations: Map<UniqueId, EscalationRecord> = new Map();
let escalationHistory: EscalationRecord[] = [];
const repairHandlers: Map<SelfRepairAction, RepairHandler> = new Map();
let totalRepairs = 0;

function registerDefaultHandlers(): void {
  repairHandlers.set('RESET_STATE', async () => {
    console.log(`[MutL] Executing RESET_STATE`);
    return { success: true };
  });

  repairHandlers.set('RELOAD_CONFIG', async () => {
    console.log(`[MutL] Executing RELOAD_CONFIG`);
    return { success: true };
  });

  repairHandlers.set('CLEAR_CACHE', async () => {
    console.log(`[MutL] Executing CLEAR_CACHE`);
    return { success: true };
  });

  repairHandlers.set('ENTER_SAFE_MODE', async () => {
    console.log(`[MutL] Executing ENTER_SAFE_MODE`);
    return { success: true };
  });

  repairHandlers.set('DAMP_EM_COUPLING', async (_mismatch, params) => {
    console.log(`[MutL] Executing DAMP_EM_COUPLING`);
    const currentAlpha = (params?.currentAlpha as number) || 0.1;
    return { success: true, previousValue: currentAlpha, newValue: currentAlpha * 0.5 };
  });

  repairHandlers.set('FORCE_CONSOLIDATE', async () => {
    console.log(`[MutL] Executing FORCE_CONSOLIDATE`);
    return { success: true, previousValue: 'DIFFUSE', newValue: 'CONSOLIDATE' };
  });
}

export function initMutL(userConfig: Partial<MutLConfig> = {}): void {
  if (initialized) {
    return;
  }

  config = { ...DEFAULT_CONFIG, ...userConfig };
  registerDefaultHandlers();
  initialized = true;
}

export function registerRepairHandler(action: SelfRepairAction, handler: RepairHandler): void {
  repairHandlers.set(action, handler);
}

function determineRepairAction(mismatch: MutSMismatch): RepairAction | null {
  if (mismatch.suggestedAction && isWithinSacredBoundary(mismatch.suggestedAction)) {
    return {
      action: mismatch.suggestedAction as SelfRepairAction,
      description: `Suggested repair: ${mismatch.suggestedAction}`,
      requiresConfirmation: false,
      estimatedDurationMs: 1000,
    };
  }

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
      return null;

    case MismatchType.CODE_DRIFT:
    case MismatchType.CONSTITUTIONAL_DRIFT:
    case MismatchType.HOX_DRIFT:
      return null;

    default:
      return null;
  }
}

async function escalateMismatch(mismatch: MutSMismatch, reason: string): Promise<void> {
  const escalation: EscalationRecord = {
    escalationId: generateId('esc'),
    mismatchId: mismatch.mismatchId,
    reason,
    requestedAction: mismatch.suggestedAction || 'UNKNOWN',
    escalatedAt: createEpochMs(Date.now()),
    status: 'PENDING',
    expiresAt: createEpochMs(Date.now() + config.escalationExpiryMs),
  };

  pendingEscalations.set(escalation.escalationId, escalation);
  escalationHistory.push(escalation);
  updateMismatchStatus(mismatch.mismatchId, 'ESCALATED');

  const csn1 = getCSN1();
  if (csn1) {
    const result = await csn1.emit(
      WORMEventType.ESCALATION_CREATED,
      { eventType: WORMEventType.ESCALATION_CREATED, message: reason, data: { escalationId: escalation.escalationId, mismatchId: mismatch.mismatchId } } as GenericPayload,
      GovernanceTier.TIER_II
    );
    if (result.receipt) {
      escalation.wormReceiptId = result.receipt.id;
    }
  }
}

async function executeRepair(mismatch: MutSMismatch, action: RepairAction): Promise<RepairResult> {
  const repairId = generateId('repair');
  const startedAt = createEpochMs(Date.now());

  activeRepairs.set(repairId, { mismatchId: mismatch.mismatchId, startedAt });
  updateMismatchStatus(mismatch.mismatchId, 'REPAIRING');
  repairAttempts.set(mismatch.mismatchId, (repairAttempts.get(mismatch.mismatchId) || 0) + 1);

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.REPAIR_ATTEMPTED,
      { eventType: WORMEventType.REPAIR_ATTEMPTED, message: `MutL repair attempted: ${action.description}`, data: { repairId, mismatchId: mismatch.mismatchId, action: action.action } } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }

  let result: RepairResult;

  try {
    const handler = repairHandlers.get(action.action);
    if (!handler) {
      throw new Error(`No handler for action: ${action.action}`);
    }

    const handlerResult = await Promise.race([
      handler(mismatch, action.params),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Repair timeout')), config.repairTimeoutMs)
      ),
    ]);

    const completedAt = createEpochMs(Date.now());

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

    updateMismatchStatus(mismatch.mismatchId, handlerResult.success ? 'REPAIRED' : 'NOTIFIED');

    if (csn1) {
      const emitResult = await csn1.emit(
        handlerResult.success ? WORMEventType.REPAIR_SUCCEEDED : WORMEventType.REPAIR_FAILED,
        { eventType: handlerResult.success ? WORMEventType.REPAIR_SUCCEEDED : WORMEventType.REPAIR_FAILED, message: handlerResult.success ? 'Repair succeeded' : 'Repair failed', data: { repairId, success: handlerResult.success } } as GenericPayload,
        GovernanceTier.TIER_II
      );
      if (emitResult.receipt) {
        result.wormReceiptId = emitResult.receipt.id;
      }
    }
  } catch (error) {
    const completedAt = createEpochMs(Date.now());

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

    updateMismatchStatus(mismatch.mismatchId, 'NOTIFIED');
  }

  activeRepairs.delete(repairId);
  repairHistory.push(result);
  totalRepairs++;

  return result;
}

export async function handleMismatch(mismatch: MutSMismatch): Promise<void> {
  if (!initialized) {
    throw new Error('MutL Coordinator not initialized');
  }

  for (const [, repair] of activeRepairs) {
    if (repair.mismatchId === mismatch.mismatchId) {
      return;
    }
  }

  const attempts = repairAttempts.get(mismatch.mismatchId) || 0;
  if (attempts >= config.maxRepairAttempts) {
    await escalateMismatch(mismatch, `Exceeded max repair attempts (${attempts})`);
    return;
  }

  if (activeRepairs.size >= config.maxConcurrentRepairs) {
    console.log(`[MutL] Repair queue full, deferring ${mismatch.mismatchId}`);
    return;
  }

  const action = determineRepairAction(mismatch);

  if (!action) {
    await escalateMismatch(mismatch, 'No repair action available');
    return;
  }

  if (isForbiddenAction(action.action)) {
    await escalateMismatch(mismatch, `Repair requires forbidden action: ${action.action}`);

    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.BOUNDARY_ENFORCED,
        { eventType: WORMEventType.BOUNDARY_ENFORCED, message: 'MutL repair blocked at sacred boundary', data: { action: action.action } } as GenericPayload,
        GovernanceTier.TIER_II
      );
    }
    return;
  }

  await executeRepair(mismatch, action);
}

export function getPendingEscalations(): EscalationRecord[] {
  return Array.from(pendingEscalations.values());
}

export function getEscalationHistory(): EscalationRecord[] {
  return [...escalationHistory];
}

export function getRepairHistory(): RepairResult[] {
  return [...repairHistory];
}

export function getMutLStatus(): {
  initialized: boolean;
  activeRepairCount: number;
  totalRepairs: number;
  pendingEscalations: number;
} {
  return {
    initialized,
    activeRepairCount: activeRepairs.size,
    totalRepairs,
    pendingEscalations: pendingEscalations.size,
  };
}

export function resetMutL(): void {
  initialized = false;
  activeRepairs.clear();
  repairHistory = [];
  repairAttempts.clear();
  pendingEscalations.clear();
  escalationHistory = [];
  repairHandlers.clear();
  totalRepairs = 0;
  config = { ...DEFAULT_CONFIG };
}
