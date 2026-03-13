/**
 * ATP Budget Manager (C.4.4)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * ATP (Adenosine Triphosphate) is the "energy currency" of biological cells.
 * In BioLLM, ATP represents cognitive budget - the computational/operational
 * resources available for thinking, learning, and acting.
 * 
 * The ATP Manager:
 * 1. Tracks resource consumption per operation
 * 2. Enforces budget limits
 * 3. Manages subsystem quotas
 * 4. Triggers fever on exhaustion
 * 5. Regenerates budget over time
 * 
 * Operations that exceed budget are blocked until resources regenerate.
 * This prevents runaway computation and ensures fair resource allocation.
 * 
 * @module csn2/atp/manager
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Operation types with associated costs
 */
export enum OperationType {
  // Read operations (low cost)
  READ_STATE = 'READ_STATE',
  READ_MEMORY = 'READ_MEMORY',
  READ_CONFIG = 'READ_CONFIG',
  
  // Compute operations (medium cost)
  INFERENCE = 'INFERENCE',
  TRAJECTORY_COMPUTE = 'TRAJECTORY_COMPUTE',
  CURVATURE_SAMPLE = 'CURVATURE_SAMPLE',
  
  // Write operations (higher cost)
  WRITE_MEMORY = 'WRITE_MEMORY',
  UPDATE_MASS = 'UPDATE_MASS',
  FORM_PROTEIN = 'FORM_PROTEIN',
  
  // Structural operations (high cost)
  TOPOLOGY_MUTATION = 'TOPOLOGY_MUTATION',
  COORDINATE_REMAP = 'COORDINATE_REMAP',
  
  // EM operations (variable cost)
  EM_UPDATE = 'EM_UPDATE',
  EM_COUPLING_CHANGE = 'EM_COUPLING_CHANGE',
  MODE_TRANSITION = 'MODE_TRANSITION',
  
  // Governance operations (high cost)
  WORM_EMIT = 'WORM_EMIT',
  REPAIR_EXECUTE = 'REPAIR_EXECUTE',
  ESCALATION = 'ESCALATION',
}

/**
 * Cost definition for an operation type
 */
export interface OperationCost {
  /** Base ATP cost */
  baseCost: number;
  
  /** Risk multiplier (1.0 = normal, >1.0 = risky) */
  riskMultiplier: number;
  
  /** Whether this operation can be blocked on insufficient budget */
  blockable: boolean;
  
  /** Minimum budget required to start (may exceed actual cost) */
  minBudgetRequired: number;
}

/**
 * Subsystem budget allocation
 */
export interface SubsystemBudget {
  /** Subsystem identifier */
  subsystem: SubsystemClass;
  
  /** Current ATP available */
  available: number;
  
  /** Maximum ATP (quota) */
  quota: number;
  
  /** ATP consumed this cycle */
  consumedThisCycle: number;
  
  /** Total ATP consumed all time */
  totalConsumed: number;
  
  /** Number of blocked operations */
  blockedCount: number;
  
  /** Last operation timestamp */
  lastOperationAt: EpochMs;
}

/**
 * Budget transaction record
 */
export interface BudgetTransaction {
  /** Transaction ID */
  transactionId: UniqueId;
  
  /** Subsystem that performed the operation */
  subsystem: SubsystemClass;
  
  /** Operation type */
  operationType: OperationType;
  
  /** ATP consumed */
  cost: number;
  
  /** Budget before transaction */
  budgetBefore: number;
  
  /** Budget after transaction */
  budgetAfter: number;
  
  /** When transaction occurred */
  timestamp: EpochMs;
  
  /** Whether operation was blocked */
  blocked: boolean;
  
  /** Reason if blocked */
  blockedReason?: string;
}

/**
 * Budget exhaustion event
 */
export interface ExhaustionEvent {
  eventId: UniqueId;
  subsystem: SubsystemClass;
  triggeredAt: EpochMs;
  budgetAtTrigger: number;
  operationAttempted: OperationType;
  recoveredAt?: EpochMs;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * ATP Manager configuration
 */
export interface ATPConfig {
  /** Global ATP pool size */
  globalPoolSize: number;
  
  /** Regeneration rate (ATP per second) */
  regenerationRate: number;
  
  /** Regeneration interval (ms) */
  regenerationIntervalMs: number;
  
  /** Subsystem quota percentages (must sum to 1.0) */
  subsystemQuotas: Record<SubsystemClass, number>;
  
  /** Warning threshold (fraction of quota) */
  warningThreshold: number;
  
  /** Critical threshold (fraction of quota) */
  criticalThreshold: number;
  
  /** Whether to allow borrowing from global pool */
  allowBorrowing: boolean;
  
  /** Maximum borrow amount (fraction of global pool) */
  maxBorrowFraction: number;
}

const DEFAULT_OPERATION_COSTS: Record<OperationType, OperationCost> = {
  // Read operations
  [OperationType.READ_STATE]: { baseCost: 1, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [OperationType.READ_MEMORY]: { baseCost: 2, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [OperationType.READ_CONFIG]: { baseCost: 1, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  
  // Compute operations
  [OperationType.INFERENCE]: { baseCost: 10, riskMultiplier: 1.2, blockable: true, minBudgetRequired: 15 },
  [OperationType.TRAJECTORY_COMPUTE]: { baseCost: 5, riskMultiplier: 1.1, blockable: true, minBudgetRequired: 8 },
  [OperationType.CURVATURE_SAMPLE]: { baseCost: 3, riskMultiplier: 1.0, blockable: true, minBudgetRequired: 5 },
  
  // Write operations
  [OperationType.WRITE_MEMORY]: { baseCost: 20, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 30 },
  [OperationType.UPDATE_MASS]: { baseCost: 15, riskMultiplier: 1.3, blockable: true, minBudgetRequired: 20 },
  [OperationType.FORM_PROTEIN]: { baseCost: 25, riskMultiplier: 1.4, blockable: true, minBudgetRequired: 35 },
  
  // Structural operations
  [OperationType.TOPOLOGY_MUTATION]: { baseCost: 100, riskMultiplier: 2.0, blockable: true, minBudgetRequired: 150 },
  [OperationType.COORDINATE_REMAP]: { baseCost: 80, riskMultiplier: 1.8, blockable: true, minBudgetRequired: 120 },
  
  // EM operations
  [OperationType.EM_UPDATE]: { baseCost: 5, riskMultiplier: 1.2, blockable: true, minBudgetRequired: 8 },
  [OperationType.EM_COUPLING_CHANGE]: { baseCost: 50, riskMultiplier: 2.0, blockable: true, minBudgetRequired: 75 },
  [OperationType.MODE_TRANSITION]: { baseCost: 30, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 45 },
  
  // Governance operations
  [OperationType.WORM_EMIT]: { baseCost: 5, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
  [OperationType.REPAIR_EXECUTE]: { baseCost: 40, riskMultiplier: 1.5, blockable: true, minBudgetRequired: 60 },
  [OperationType.ESCALATION]: { baseCost: 20, riskMultiplier: 1.0, blockable: false, minBudgetRequired: 0 },
};

const DEFAULT_CONFIG: ATPConfig = {
  globalPoolSize: 1000,
  regenerationRate: 10, // 10 ATP per second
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

// =============================================================================
// STATE
// =============================================================================

let config: ATPConfig = { ...DEFAULT_CONFIG };
let operationCosts: Record<OperationType, OperationCost> = { ...DEFAULT_OPERATION_COSTS };
let initialized = false;

// Global pool
let globalPool: number = 0;
let globalConsumed: number = 0;

// Subsystem budgets
let subsystemBudgets: Map<SubsystemClass, SubsystemBudget> = new Map();

// Transaction history
let transactionHistory: BudgetTransaction[] = [];
const MAX_TRANSACTION_HISTORY = 1000;

// Exhaustion events
let exhaustionEvents: ExhaustionEvent[] = [];
let activeExhaustions: Map<SubsystemClass, ExhaustionEvent> = new Map();

// Regeneration
let regenerationInterval: ReturnType<typeof setInterval> | null = null;

// Fever callback (injected)
let feverCallback: ((subsystem: SubsystemClass, level: number) => Promise<void>) | null = null;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize ATP Manager
 */
export function initATP(
  userConfig: Partial<ATPConfig> = {},
  customCosts?: Partial<Record<OperationType, Partial<OperationCost>>>
): void {
  if (initialized) {
    throw new Error('ATP Manager already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  
  // Apply custom costs
  if (customCosts) {
    for (const [op, cost] of Object.entries(customCosts)) {
      operationCosts[op as OperationType] = {
        ...operationCosts[op as OperationType],
        ...cost,
      };
    }
  }
  
  // Initialize global pool
  globalPool = config.globalPoolSize;
  globalConsumed = 0;
  
  // Initialize subsystem budgets
  for (const [subsystem, quotaFraction] of Object.entries(config.subsystemQuotas)) {
    const quota = Math.floor(config.globalPoolSize * quotaFraction);
    subsystemBudgets.set(subsystem as SubsystemClass, {
      subsystem: subsystem as SubsystemClass,
      available: quota,
      quota,
      consumedThisCycle: 0,
      totalConsumed: 0,
      blockedCount: 0,
      lastOperationAt: nowMs(),
    });
  }
  
  initialized = true;
}

/**
 * Start regeneration
 */
export function startRegeneration(): void {
  if (!initialized) {
    throw new Error('ATP Manager not initialized');
  }
  
  if (regenerationInterval) {
    return; // Already running
  }
  
  regenerationInterval = setInterval(regenerate, config.regenerationIntervalMs);
}

/**
 * Stop regeneration
 */
export function stopRegeneration(): void {
  if (regenerationInterval) {
    clearInterval(regenerationInterval);
    regenerationInterval = null;
  }
}

/**
 * Set fever callback
 */
export function setFeverCallback(callback: (subsystem: SubsystemClass, level: number) => Promise<void>): void {
  feverCallback = callback;
}

// =============================================================================
// BUDGET OPERATIONS
// =============================================================================

/**
 * Request ATP for an operation
 * 
 * Returns true if budget available, false if blocked.
 */
export async function requestATP(
  subsystem: SubsystemClass,
  operationType: OperationType,
  customCost?: number
): Promise<{ granted: boolean; cost: number; reason?: string; transactionId: UniqueId }> {
  if (!initialized) {
    throw new Error('ATP Manager not initialized');
  }
  
  const transactionId = generateId();
  const costDef = operationCosts[operationType];
  const cost = customCost ?? Math.ceil(costDef.baseCost * costDef.riskMultiplier);
  
  const budget = subsystemBudgets.get(subsystem);
  if (!budget) {
    throw new Error(`Unknown subsystem: ${subsystem}`);
  }
  
  const now = nowMs();
  
  // Check minimum budget requirement
  if (budget.available < costDef.minBudgetRequired && costDef.blockable) {
    // Try borrowing from global pool
    if (config.allowBorrowing) {
      const borrowed = await borrowFromGlobal(subsystem, costDef.minBudgetRequired - budget.available);
      if (!borrowed) {
        return recordTransaction(transactionId, subsystem, operationType, cost, budget, false, 'Insufficient budget and borrow failed');
      }
    } else {
      return recordTransaction(transactionId, subsystem, operationType, cost, budget, false, 'Insufficient budget');
    }
  }
  
  // Check if we have enough for the operation
  if (budget.available < cost && costDef.blockable) {
    // Try borrowing
    if (config.allowBorrowing) {
      const borrowed = await borrowFromGlobal(subsystem, cost - budget.available);
      if (!borrowed) {
        return recordTransaction(transactionId, subsystem, operationType, cost, budget, false, 'Insufficient budget');
      }
    } else {
      return recordTransaction(transactionId, subsystem, operationType, cost, budget, false, 'Insufficient budget');
    }
  }
  
  // Deduct cost
  const budgetBefore = budget.available;
  budget.available = Math.max(0, budget.available - cost);
  budget.consumedThisCycle += cost;
  budget.totalConsumed += cost;
  budget.lastOperationAt = now;
  globalConsumed += cost;
  
  // Check thresholds
  await checkThresholds(subsystem, budget);
  
  // Record transaction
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
  
  return { granted: true, cost, transactionId };
}

/**
 * Record a blocked transaction
 */
function recordTransaction(
  transactionId: UniqueId,
  subsystem: SubsystemClass,
  operationType: OperationType,
  cost: number,
  budget: SubsystemBudget,
  granted: boolean,
  reason?: string
): { granted: boolean; cost: number; reason?: string; transactionId: UniqueId } {
  budget.blockedCount++;
  
  const transaction: BudgetTransaction = {
    transactionId,
    subsystem,
    operationType,
    cost,
    budgetBefore: budget.available,
    budgetAfter: budget.available,
    timestamp: nowMs(),
    blocked: true,
    blockedReason: reason,
  };
  
  addTransaction(transaction);
  
  // Trigger exhaustion event
  triggerExhaustion(subsystem, operationType, budget.available);
  
  return { granted: false, cost, reason, transactionId };
}

/**
 * Borrow from global pool
 */
async function borrowFromGlobal(subsystem: SubsystemClass, amount: number): Promise<boolean> {
  const maxBorrow = Math.floor(config.globalPoolSize * config.maxBorrowFraction);
  
  if (amount > maxBorrow) {
    return false;
  }
  
  // Check if global pool has enough
  const availableGlobal = globalPool - globalConsumed;
  if (availableGlobal < amount) {
    return false;
  }
  
  // Borrow
  const budget = subsystemBudgets.get(subsystem);
  if (!budget) {
    return false;
  }
  
  budget.available += amount;
  
  // Log borrow
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.ATP_WARNING,
      GovernanceTier.TIER_I,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`borrow:${subsystem}:${amount}`),
        description: `ATP borrowed from global pool: ${amount}`,
        subsystem,
        amount,
        budgetAfter: budget.available,
      }
    );
  }
  
  return true;
}

/**
 * Check thresholds and trigger alerts
 */
async function checkThresholds(subsystem: SubsystemClass, budget: SubsystemBudget): Promise<void> {
  const fraction = budget.available / budget.quota;
  
  if (fraction <= config.criticalThreshold) {
    // Critical - trigger fever
    if (feverCallback) {
      await feverCallback(subsystem, 0.8); // High fever
    }
    
    if (isWORMInitialized()) {
      await emitReceipt(
        WORMEventType.ATP_EXHAUSTED,
        GovernanceTier.TIER_II,
        SubsystemClass.GOVERNANCE,
        {
          evidenceHash: await sha256(`critical:${subsystem}:${budget.available}`),
          description: `ATP critical for ${subsystem}: ${budget.available}/${budget.quota}`,
          subsystem,
          available: budget.available,
          quota: budget.quota,
          fraction,
        }
      );
    }
  } else if (fraction <= config.warningThreshold) {
    // Warning
    if (feverCallback) {
      await feverCallback(subsystem, 0.4); // Moderate fever
    }
    
    if (isWORMInitialized()) {
      await emitReceipt(
        WORMEventType.ATP_WARNING,
        GovernanceTier.TIER_I,
        SubsystemClass.GOVERNANCE,
        {
          evidenceHash: await sha256(`warning:${subsystem}:${budget.available}`),
          description: `ATP warning for ${subsystem}: ${budget.available}/${budget.quota}`,
          subsystem,
          available: budget.available,
          quota: budget.quota,
          fraction,
        }
      );
    }
  }
}

// =============================================================================
// REGENERATION
// =============================================================================

/**
 * Regenerate ATP for all subsystems
 */
async function regenerate(): Promise<void> {
  const regenPerSubsystem = config.regenerationRate / Object.keys(config.subsystemQuotas).length;
  
  for (const [subsystem, budget] of subsystemBudgets) {
    const oldAvailable = budget.available;
    budget.available = Math.min(budget.quota, budget.available + regenPerSubsystem);
    budget.consumedThisCycle = 0; // Reset cycle counter
    
    // Check if recovered from exhaustion
    if (activeExhaustions.has(subsystem)) {
      const fraction = budget.available / budget.quota;
      if (fraction > config.warningThreshold) {
        const event = activeExhaustions.get(subsystem)!;
        event.recoveredAt = nowMs();
        activeExhaustions.delete(subsystem);
        
        if (isWORMInitialized()) {
          await emitReceipt(
            WORMEventType.ATP_RECOVERED,
            GovernanceTier.TIER_I,
            SubsystemClass.GOVERNANCE,
            {
              evidenceHash: await sha256(`recovered:${subsystem}:${budget.available}`),
              description: `ATP recovered for ${subsystem}`,
              subsystem,
              available: budget.available,
              quota: budget.quota,
            }
          );
        }
      }
    }
  }
}

/**
 * Trigger exhaustion event
 */
function triggerExhaustion(subsystem: SubsystemClass, operation: OperationType, budgetAtTrigger: number): void {
  if (activeExhaustions.has(subsystem)) {
    return; // Already tracking
  }
  
  const event: ExhaustionEvent = {
    eventId: generateId(),
    subsystem,
    triggeredAt: nowMs(),
    budgetAtTrigger,
    operationAttempted: operation,
  };
  
  exhaustionEvents.push(event);
  activeExhaustions.set(subsystem, event);
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get budget for a subsystem
 */
export function getBudget(subsystem: SubsystemClass): SubsystemBudget | undefined {
  return subsystemBudgets.get(subsystem);
}

/**
 * Get all budgets
 */
export function getAllBudgets(): Map<SubsystemClass, SubsystemBudget> {
  return new Map(subsystemBudgets);
}

/**
 * Get operation cost
 */
export function getOperationCost(operationType: OperationType): OperationCost {
  return operationCosts[operationType];
}

/**
 * Get transaction history
 */
export function getTransactionHistory(): BudgetTransaction[] {
  return [...transactionHistory];
}

/**
 * Get exhaustion events
 */
export function getExhaustionEvents(): ExhaustionEvent[] {
  return [...exhaustionEvents];
}

/**
 * Get active exhaustions
 */
export function getActiveExhaustions(): SubsystemClass[] {
  return Array.from(activeExhaustions.keys());
}

/**
 * Get ATP status
 */
export function getATPStatus(): {
  initialized: boolean;
  globalPool: number;
  globalConsumed: number;
  globalAvailable: number;
  subsystemBudgets: Array<{
    subsystem: SubsystemClass;
    available: number;
    quota: number;
    fraction: number;
  }>;
  activeExhaustionCount: number;
  totalTransactions: number;
  blockedTransactions: number;
} {
  const budgetSummaries = Array.from(subsystemBudgets.values()).map(b => ({
    subsystem: b.subsystem,
    available: b.available,
    quota: b.quota,
    fraction: b.available / b.quota,
  }));
  
  const blockedCount = transactionHistory.filter(t => t.blocked).length;
  
  return {
    initialized,
    globalPool,
    globalConsumed,
    globalAvailable: globalPool - globalConsumed,
    subsystemBudgets: budgetSummaries,
    activeExhaustionCount: activeExhaustions.size,
    totalTransactions: transactionHistory.length,
    blockedTransactions: blockedCount,
  };
}

/**
 * Check if initialized
 */
export function isATPInitialized(): boolean {
  return initialized;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Add transaction to history
 */
function addTransaction(transaction: BudgetTransaction): void {
  transactionHistory.push(transaction);
  
  // Trim history
  if (transactionHistory.length > MAX_TRANSACTION_HISTORY) {
    transactionHistory = transactionHistory.slice(-MAX_TRANSACTION_HISTORY);
  }
}

/**
 * Manual budget adjustment (for testing/admin)
 */
export function adjustBudget(subsystem: SubsystemClass, amount: number): void {
  const budget = subsystemBudgets.get(subsystem);
  if (!budget) {
    throw new Error(`Unknown subsystem: ${subsystem}`);
  }
  
  budget.available = Math.max(0, Math.min(budget.quota, budget.available + amount));
}
