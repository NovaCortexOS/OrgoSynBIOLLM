/**
 * ATP Budget Manager (C.4.4)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';

/**
 * @domain atp_budget
 * ATP operation types for metabolic cost tracking.
 * Distinct from core/gene.ts OperationType which defines gene computation operations.
 */
export enum AtpOperationType {
  READ_STATE = 'READ_STATE',
  READ_MEMORY = 'READ_MEMORY',
  READ_CONFIG = 'READ_CONFIG',
  INFERENCE = 'INFERENCE',
  TRAJECTORY_COMPUTE = 'TRAJECTORY_COMPUTE',
  CURVATURE_SAMPLE = 'CURVATURE_SAMPLE',
  WRITE_MEMORY = 'WRITE_MEMORY',
  UPDATE_MASS = 'UPDATE_MASS',
  FORM_PROTEIN = 'FORM_PROTEIN',
  TOPOLOGY_MUTATION = 'TOPOLOGY_MUTATION',
  COORDINATE_REMAP = 'COORDINATE_REMAP',
  EM_UPDATE = 'EM_UPDATE',
  EM_COUPLING_CHANGE = 'EM_COUPLING_CHANGE',
  MODE_TRANSITION = 'MODE_TRANSITION',
  WORM_EMIT = 'WORM_EMIT',
  REPAIR_EXECUTE = 'REPAIR_EXECUTE',
  ESCALATION = 'ESCALATION',
}

export interface OperationCost {
  baseCost: number;
  riskMultiplier: number;
  blockable: boolean;
  minBudgetRequired: number;
}

export interface SubsystemBudget {
  subsystem: SubsystemClass;
  available: number;
  quota: number;
  consumedThisCycle: number;
  totalConsumed: number;
  blockedCount: number;
  lastOperationAt: EpochMs;
}

export interface BudgetTransaction {
  transactionId: UniqueId;
  subsystem: SubsystemClass;
  operationType: AtpOperationType;
  cost: number;
  budgetBefore: number;
  budgetAfter: number;
  timestamp: EpochMs;
  blocked: boolean;
  blockedReason?: string;
}

export interface ExhaustionEvent {
  eventId: UniqueId;
  subsystem: SubsystemClass;
  triggeredAt: EpochMs;
  budgetAtTrigger: number;
  operationAttempted: AtpOperationType;
  recoveredAt?: EpochMs;
}

export interface ATPConfig {
  globalPoolSize: number;
  regenerationRate: number;
  regenerationIntervalMs: number;
  subsystemQuotas: Record<SubsystemClass, number>;
  warningThreshold: number;
  criticalThreshold: number;
  allowBorrowing: boolean;
  maxBorrowFraction: number;
}

const DEFAULT_OPERATION_COSTS: Record<AtpOperationType, OperationCost> = {
  [AtpOperationType.READ_STATE]: { baseCost: 1, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [AtpOperationType.READ_MEMORY]: { baseCost: 2, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [AtpOperationType.READ_CONFIG]: { baseCost: 1, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [AtpOperationType.INFERENCE]: { baseCost: 10, riskMultiplier: 1.2, blockable: true, minBudgetRequired: 15 },
  [AtpOperationType.TRAJECTORY_COMPUTE]: { baseCost: 5, riskMultiplier: 1.1, blockable: true, minBudgetRequired: 8 },
  [AtpOperationType.CURVATURE_SAMPLE]: { baseCost: 3, riskMultiplier: 1.0, blockable: true, minBudgetRequired: 5 },
  [AtpOperationType.WRITE_MEMORY]: { baseCost: 20, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 30 },
  [AtpOperationType.UPDATE_MASS]: { baseCost: 15, riskMultiplier: 1.3, blockable: true, minBudgetRequired: 20 },
  [AtpOperationType.FORM_PROTEIN]: { baseCost: 25, riskMultiplier: 1.4, blockable: true, minBudgetRequired: 35 },
  [AtpOperationType.TOPOLOGY_MUTATION]: { baseCost: 100, riskMultiplier: 2.0, blockable: true, minBudgetRequired: 150 },
  [AtpOperationType.COORDINATE_REMAP]: { baseCost: 80, riskMultiplier: 1.8, blockable: true, minBudgetRequired: 120 },
  [AtpOperationType.EM_UPDATE]: { baseCost: 5, riskMultiplier: 1.2, blockable: true, minBudgetRequired: 8 },
  [AtpOperationType.EM_COUPLING_CHANGE]: { baseCost: 50, riskMultiplier: 2.0, blockable: true, minBudgetRequired: 75 },
  [AtpOperationType.MODE_TRANSITION]: { baseCost: 30, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 45 },
  [AtpOperationType.WORM_EMIT]: { baseCost: 5, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [AtpOperationType.REPAIR_EXECUTE]: { baseCost: 40, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 60 },
  [AtpOperationType.ESCALATION]: { baseCost: 20, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
};

const DEFAULT_CONFIG: ATPConfig = {
  globalPoolSize: 1000,
  regenerationRate: 10,
  regenerationIntervalMs: 1000,
  subsystemQuotas: {
    [SubsystemClass.COGNITION]: 0.40,
    [SubsystemClass.MEMORY]: 0.20,
    [SubsystemClass.EXECUTIVE]: 0.20,
    [SubsystemClass.IMMUNE]: 0.10,
    [SubsystemClass.SECURITY]: 0.05,
    [SubsystemClass.GOVERNANCE]: 0.05,
  },
  warningThreshold: 0.3,
  criticalThreshold: 0.1,
  allowBorrowing: true,
  maxBorrowFraction: 0.2,
};

let config: ATPConfig = { ...DEFAULT_CONFIG };
let operationCosts: Record<AtpOperationType, OperationCost> = { ...DEFAULT_OPERATION_COSTS };
let initialized = false;
let globalPool: number = 0;
let globalConsumed: number = 0;
let subsystemBudgets: Map<SubsystemClass, SubsystemBudget> = new Map();
let transactionHistory: BudgetTransaction[] = [];
let exhaustionEvents: ExhaustionEvent[] = [];
let activeExhaustions: Map<SubsystemClass, ExhaustionEvent> = new Map();
let regenerationInterval: ReturnType<typeof setInterval> | null = null;
let feverCallback: ((subsystem: SubsystemClass, level: number) => Promise<void>) | null = null;
let blockedTransactionCount = 0;

const MAX_TRANSACTION_HISTORY = 1000;

export function initATP(
  userConfig: Partial<ATPConfig> = {},
  customCosts?: Partial<Record<AtpOperationType, Partial<OperationCost>>>
): void {
  if (initialized) {
    return;
  }

  config = { ...DEFAULT_CONFIG, ...userConfig };

  if (customCosts) {
    for (const [op, cost] of Object.entries(customCosts)) {
      operationCosts[op as AtpOperationType] = {
        ...operationCosts[op as AtpOperationType],
        ...cost,
      };
    }
  }

  globalPool = config.globalPoolSize;
  globalConsumed = 0;

  for (const [subsystem, quotaFraction] of Object.entries(config.subsystemQuotas)) {
    const quota = Math.floor(config.globalPoolSize * quotaFraction);
    subsystemBudgets.set(subsystem as SubsystemClass, {
      subsystem: subsystem as SubsystemClass,
      available: quota,
      quota,
      consumedThisCycle: 0,
      totalConsumed: 0,
      blockedCount: 0,
      lastOperationAt: createEpochMs(Date.now()),
    });
  }

  initialized = true;
}

export function isATPInitialized(): boolean {
  return initialized;
}

export function startRegeneration(): void {
  if (!initialized) throw new Error('ATP Manager not initialized');
  if (regenerationInterval) return;

  regenerationInterval = setInterval(regenerate, config.regenerationIntervalMs);
}

export function stopRegeneration(): void {
  if (regenerationInterval) {
    clearInterval(regenerationInterval);
    regenerationInterval = null;
  }
}

export function setFeverCallback(callback: (subsystem: SubsystemClass, level: number) => Promise<void>): void {
  feverCallback = callback;
}

function regenerate(): void {
  const regenPerSubsystem = config.regenerationRate / Object.keys(config.subsystemQuotas).length;

  for (const budget of subsystemBudgets.values()) {
    budget.available = Math.min(budget.quota, budget.available + regenPerSubsystem);
    budget.consumedThisCycle = 0;

    const active = activeExhaustions.get(budget.subsystem);
    if (active && budget.available > budget.quota * 0.2) {
      active.recoveredAt = createEpochMs(Date.now());
      activeExhaustions.delete(budget.subsystem);
    }
  }
}

async function checkThresholds(subsystem: SubsystemClass, budget: SubsystemBudget): Promise<void> {
  const ratio = budget.available / budget.quota;
  const csn1 = getCSN1();

  if (ratio < config.criticalThreshold) {
    if (!activeExhaustions.has(subsystem)) {
      const event: ExhaustionEvent = {
        eventId: generateId('exhaust'),
        subsystem,
        triggeredAt: createEpochMs(Date.now()),
        budgetAtTrigger: budget.available,
        operationAttempted: AtpOperationType.READ_STATE,
      };
      exhaustionEvents.push(event);
      activeExhaustions.set(subsystem, event);

      if (csn1) {
        await csn1.emit(
          WORMEventType.ATP_EXHAUSTION,
          { eventType: WORMEventType.ATP_EXHAUSTION, message: `ATP exhaustion: ${subsystem}`, data: { subsystem, available: budget.available } } as GenericPayload,
          GovernanceTier.TIER_II
        );
      }

      if (feverCallback) {
        await feverCallback(subsystem, 3);
      }
    }
  } else if (ratio < config.warningThreshold) {
    if (csn1) {
      await csn1.emit(
        WORMEventType.ATP_BUDGET_WARNING,
        { eventType: WORMEventType.ATP_BUDGET_WARNING, message: `ATP warning: ${subsystem}`, data: { subsystem, ratio } } as GenericPayload,
        GovernanceTier.TIER_I
      );
    }
  }
}

export async function requestATP(
  subsystem: SubsystemClass,
  operationType: AtpOperationType,
  customCost?: number
): Promise<{ granted: boolean; cost: number; reason?: string; transactionId: UniqueId }> {
  if (!initialized) throw new Error('ATP Manager not initialized');

  const transactionId = generateId('atp');
  const costDef = operationCosts[operationType];
  const cost = customCost ?? Math.ceil(costDef.baseCost * costDef.riskMultiplier);

  const budget = subsystemBudgets.get(subsystem);
  if (!budget) throw new Error(`Unknown subsystem: ${subsystem}`);

  const now = createEpochMs(Date.now());

  if (budget.available < cost && costDef.blockable) {
    budget.blockedCount++;
    blockedTransactionCount++;

    const transaction: BudgetTransaction = {
      transactionId,
      subsystem,
      operationType,
      cost,
      budgetBefore: budget.available,
      budgetAfter: budget.available,
      timestamp: now,
      blocked: true,
      blockedReason: 'Insufficient budget',
    };
    addTransaction(transaction);

    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.ATP_BUDGET_DENIED,
        { eventType: WORMEventType.ATP_BUDGET_DENIED, message: `ATP denied: ${operationType} for ${subsystem}`, data: { subsystem, operationType, cost, available: budget.available, transactionId } } as GenericPayload,
        GovernanceTier.TIER_I
      );
    }

    return { granted: false, cost, reason: 'Insufficient budget', transactionId };
  }

  const budgetBefore = budget.available;
  budget.available = Math.max(0, budget.available - cost);
  budget.consumedThisCycle += cost;
  budget.totalConsumed += cost;
  budget.lastOperationAt = now;
  globalConsumed += cost;

  await checkThresholds(subsystem, budget);

  const transaction: BudgetTransaction = {
    transactionId,
    subsystem,
    operationType,
    cost,
    budgetBefore,
    budgetAfter: budget.available,
    timestamp: now,
    blocked: false,
  };
  addTransaction(transaction);

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.ATP_BUDGET_GRANTED,
      { eventType: WORMEventType.ATP_BUDGET_GRANTED, message: `ATP granted: ${operationType} for ${subsystem}`, data: { subsystem, operationType, cost, remaining: budget.available, transactionId } } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }

  return { granted: true, cost, transactionId };
}

function addTransaction(transaction: BudgetTransaction): void {
  transactionHistory.push(transaction);
  if (transactionHistory.length > MAX_TRANSACTION_HISTORY) {
    transactionHistory.shift();
  }
}

export function adjustBudget(subsystem: SubsystemClass, amount: number): void {
  const budget = subsystemBudgets.get(subsystem);
  if (budget) {
    budget.available = Math.max(0, Math.min(budget.quota, budget.available + amount));
  }
}

export function getBudget(subsystem: SubsystemClass): SubsystemBudget | undefined {
  return subsystemBudgets.get(subsystem);
}

export function getAllBudgets(): SubsystemBudget[] {
  return Array.from(subsystemBudgets.values());
}

export function getOperationCost(operationType: AtpOperationType): OperationCost {
  return operationCosts[operationType];
}

export function getTransactionHistory(limit?: number): BudgetTransaction[] {
  const history = [...transactionHistory].reverse();
  return limit ? history.slice(0, limit) : history;
}

export function getExhaustionEvents(): ExhaustionEvent[] {
  return [...exhaustionEvents];
}

export function getActiveExhaustions(): ExhaustionEvent[] {
  return Array.from(activeExhaustions.values());
}

export function getATPStatus(): {
  initialized: boolean;
  globalPool: number;
  globalConsumed: number;
  globalAvailable: number;
  subsystemCount: number;
  totalTransactions: number;
  blockedTransactions: number;
  activeExhaustions: number;
  isRegenerating: boolean;
} {
  // Compute actual available ATP by summing per-subsystem available budgets
  // This reflects regeneration (unlike globalConsumed which only grows)
  let totalAvailable = 0;
  for (const budget of subsystemBudgets.values()) {
    totalAvailable += budget.available;
  }
  
  return {
    initialized,
    globalPool: config.globalPoolSize,
    globalConsumed,
    globalAvailable: totalAvailable,
    subsystemCount: subsystemBudgets.size,
    totalTransactions: transactionHistory.length,
    blockedTransactions: blockedTransactionCount,
    activeExhaustions: activeExhaustions.size,
    isRegenerating: regenerationInterval !== null,
  };
}

export function resetATP(): void {
  stopRegeneration();
  initialized = false;
  globalPool = 0;
  globalConsumed = 0;
  subsystemBudgets.clear();
  transactionHistory = [];
  exhaustionEvents = [];
  activeExhaustions.clear();
  blockedTransactionCount = 0;
  feverCallback = null;
  config = { ...DEFAULT_CONFIG };
  operationCosts = { ...DEFAULT_OPERATION_COSTS };
}
