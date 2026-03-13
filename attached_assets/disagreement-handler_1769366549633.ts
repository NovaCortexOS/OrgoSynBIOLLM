/**
 * DISAGREEMENT HANDLER — Agreement Thresholds
 * Spec Reference: §10
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * P0-C: Includes Persistent Deferral Chain Tracking
 */

import type { 
  ClassifiedAction, 
  DisagreementResponse,
  DeferralChain,
  EnsembleId,
  PersistentDeferralRecord,
  DeferralStore
} from '../../../shared/ensemble-types';
import { computeAgreement } from './action-classifier';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';

const { unanimityHigh, unanimityMedium, unanimityLow, maxDeferralChain } = ENSEMBLE_CONSTITUTION;

/**
 * P0-C: In-memory deferral store 
 * 
 * PRODUCTION MIGRATION NOTE:
 * This MVP uses in-memory storage. For production deployment:
 * 1. Call setDeferralStore() at startup with a PostgreSQL-backed implementation
 * 2. The DeferralStore interface is designed for easy swap
 * 3. Use WORM (Write-Once Read-Many) storage for audit compliance
 * 
 * The constitutional enforcement works correctly regardless of backing store
 * since all logic uses the DeferralStore interface.
 */
class InMemoryDeferralStore implements DeferralStore {
  private records: Map<EnsembleId, PersistentDeferralRecord> = new Map();
  private readonly storeType = 'IN_MEMORY';
  
  async get(ensembleId: EnsembleId): Promise<PersistentDeferralRecord | null> {
    return this.records.get(ensembleId) || null;
  }
  
  async set(record: PersistentDeferralRecord): Promise<void> {
    this.records.set(record.ensembleId, record);
    console.log(`[DEFERRAL:${this.storeType}] Persisted: ${record.ensembleId} chain ${record.chainId}`);
  }
  
  async delete(ensembleId: EnsembleId): Promise<void> {
    this.records.delete(ensembleId);
  }
  
  async getAll(): Promise<PersistentDeferralRecord[]> {
    return Array.from(this.records.values());
  }
  
  getStoreType(): string {
    return this.storeType;
  }
}

let deferralStore: DeferralStore = new InMemoryDeferralStore();

/**
 * P0-C: Swap deferral store implementation at runtime
 * Call this at application startup to inject a persistent store
 */
export function setDeferralStore(store: DeferralStore): void {
  console.log(`[DEFERRAL] Store implementation swapped`);
  deferralStore = store;
}

/**
 * P0-C: Get current store for inspection/testing
 */
export function getDeferralStore(): DeferralStore {
  return deferralStore;
}

function generateChainId(ensembleId: EnsembleId): string {
  return `CHAIN_${ensembleId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * P0-C: Record a deferral action with persistence
 */
export async function recordDeferral(
  ensembleId: EnsembleId,
  requestedInfo: string[] = []
): Promise<{
  exhausted: boolean;
  consecutiveDeferrals: number;
  escalateToTGA1: boolean;
  chainId: string;
}> {
  const now = Date.now();
  let record = await deferralStore.get(ensembleId);
  
  if (!record) {
    record = {
      ensembleId,
      chainId: generateChainId(ensembleId),
      startedAt: now,
      lastDeferralAt: now,
      consecutiveDeferrals: 1,
      requestedInfoHistory: [requestedInfo],
      exhausted: false
    };
  } else if (record.exhausted || record.resolvedAt) {
    record = {
      ensembleId,
      chainId: generateChainId(ensembleId),
      startedAt: now,
      lastDeferralAt: now,
      consecutiveDeferrals: 1,
      requestedInfoHistory: [requestedInfo],
      exhausted: false
    };
  } else {
    record.consecutiveDeferrals++;
    record.lastDeferralAt = now;
    record.requestedInfoHistory.push(requestedInfo);
    
    if (record.consecutiveDeferrals >= maxDeferralChain) {
      record.exhausted = true;
      record.escalatedAt = now;
      console.warn(`[DEFERRAL] Chain ${record.chainId} EXHAUSTED at ${record.consecutiveDeferrals} deferrals`);
    }
  }
  
  await deferralStore.set(record);
  
  console.log(`[DEFERRAL] ${ensembleId}: ${record.consecutiveDeferrals}/${maxDeferralChain} deferrals`);
  
  return {
    exhausted: record.exhausted,
    consecutiveDeferrals: record.consecutiveDeferrals,
    escalateToTGA1: record.exhausted,
    chainId: record.chainId
  };
}

/**
 * P0-C: Reset deferral chain when action changes from DEFER
 */
export async function resolveDeferralChain(
  ensembleId: EnsembleId,
  resolvedBy: 'ACTION_CHANGE' | 'TGA1_OVERRIDE' | 'TIMEOUT'
): Promise<void> {
  const record = await deferralStore.get(ensembleId);
  
  if (record && !record.resolvedAt) {
    record.resolvedAt = Date.now();
    record.resolvedBy = resolvedBy;
    await deferralStore.set(record);
    console.log(`[DEFERRAL] Chain ${record.chainId} resolved by ${resolvedBy}`);
  }
}

/**
 * P0-C: Get current deferral state
 */
export async function getDeferralState(ensembleId: EnsembleId): Promise<{
  active: boolean;
  consecutiveDeferrals: number;
  exhausted: boolean;
  chainId?: string;
}> {
  const record = await deferralStore.get(ensembleId);
  
  if (!record || record.resolvedAt) {
    return {
      active: false,
      consecutiveDeferrals: 0,
      exhausted: false
    };
  }
  
  return {
    active: true,
    consecutiveDeferrals: record.consecutiveDeferrals,
    exhausted: record.exhausted,
    chainId: record.chainId
  };
}

/**
 * P0-C: Handle deferral with persistence integration
 */
export async function handlePersistentDeferral(
  ensembleId: EnsembleId,
  currentAction: ClassifiedAction
): Promise<{
  shouldEscalate: boolean;
  deferralCount: number;
  exhausted: boolean;
  chainId?: string;
}> {
  if (currentAction.action !== 'DEFER') {
    await resolveDeferralChain(ensembleId, 'ACTION_CHANGE');
    return {
      shouldEscalate: false,
      deferralCount: 0,
      exhausted: false
    };
  }
  
  const result = await recordDeferral(ensembleId, currentAction.requestedInfo);
  
  return {
    shouldEscalate: result.escalateToTGA1,
    deferralCount: result.consecutiveDeferrals,
    exhausted: result.exhausted,
    chainId: result.chainId
  };
}

/**
 * P0-C: Get all active deferral chains (for TGA1 dashboard)
 */
export async function getActiveDeferralChains(): Promise<PersistentDeferralRecord[]> {
  const all = await deferralStore.getAll();
  return all.filter(r => !r.resolvedAt);
}

/**
 * P0-C: TGA1 override to resolve a deferral chain
 */
export async function tga1OverrideDeferral(ensembleId: EnsembleId): Promise<boolean> {
  const record = await deferralStore.get(ensembleId);
  
  if (!record) {
    return false;
  }
  
  await resolveDeferralChain(ensembleId, 'TGA1_OVERRIDE');
  return true;
}

/**
 * §10.1 — Agreement Thresholds
 * ≥ 0.90 → CONSOLIDATE_HIGH
 * ≥ 0.66 → CONSOLIDATE_MEDIUM
 * ≥ 0.50 → ESCALATE_TGA1
 * < 0.50 → HALT
 */
export function evaluateDisagreement(
  actions: ClassifiedAction[]
): DisagreementResponse {
  if (actions.length === 0) {
    return {
      action: 'HALT',
      requireHumanResolution: true
    };
  }
  
  const { classUnanimity, mode } = computeAgreement(actions);
  
  if (classUnanimity >= unanimityHigh) {
    return {
      action: 'CONSOLIDATE_HIGH',
      confidence: 'HIGH',
      flagDissent: false
    };
  }
  
  if (classUnanimity >= unanimityMedium) {
    const dissenterIndex = actions.findIndex(a => a.action !== mode);
    return {
      action: 'CONSOLIDATE_MEDIUM',
      confidence: 'MEDIUM',
      flagDissent: true,
      dissenter: `unit_${dissenterIndex}`
    };
  }
  
  if (classUnanimity >= unanimityLow) {
    return {
      action: 'ESCALATE_TGA1',
      allOutputsVisible: true
    };
  }
  
  return {
    action: 'HALT',
    requireHumanResolution: true
  };
}

/**
 * §5.1.1 — Deferral Chain Exhaustion
 * After 3 consecutive deferrals → ESCALATE_TGA1
 */
export function checkDeferralChain(
  chain: DeferralChain,
  currentAction: ClassifiedAction
): { exhausted: boolean; chain: DeferralChain } {
  if (currentAction.action !== 'DEFER') {
    return {
      exhausted: false,
      chain: {
        consecutiveDeferrals: 0,
        requestedInfoHistory: [],
        maxChain: maxDeferralChain
      }
    };
  }
  
  const newChain: DeferralChain = {
    consecutiveDeferrals: chain.consecutiveDeferrals + 1,
    requestedInfoHistory: [
      ...chain.requestedInfoHistory,
      currentAction.requestedInfo || []
    ],
    maxChain: maxDeferralChain
  };
  
  if (newChain.consecutiveDeferrals >= maxDeferralChain) {
    return { exhausted: true, chain: newChain };
  }
  
  return { exhausted: false, chain: newChain };
}

/**
 * Create initial deferral chain state
 */
export function createDeferralChain(): DeferralChain {
  return {
    consecutiveDeferrals: 0,
    requestedInfoHistory: [],
    maxChain: maxDeferralChain
  };
}

/**
 * §10.2 — Disagreement Response Interpretation
 */
export function interpretDisagreement(response: DisagreementResponse): {
  canProceed: boolean;
  requiresTGA1: boolean;
  halted: boolean;
  explanation: string;
} {
  switch (response.action) {
    case 'CONSOLIDATE_HIGH':
      return {
        canProceed: true,
        requiresTGA1: false,
        halted: false,
        explanation: 'High agreement (≥90%) - proceed with consolidation'
      };
      
    case 'CONSOLIDATE_MEDIUM':
      return {
        canProceed: true,
        requiresTGA1: false,
        halted: false,
        explanation: `Medium agreement (≥66%) - proceed with dissent flag for ${response.dissenter}`
      };
      
    case 'ESCALATE_TGA1':
      return {
        canProceed: false,
        requiresTGA1: true,
        halted: false,
        explanation: 'Low agreement (≥50%) - escalate to TGA1 with all outputs visible'
      };
      
    case 'HALT':
      return {
        canProceed: false,
        requiresTGA1: true,
        halted: true,
        explanation: 'No agreement (<50%) - halt and require human resolution'
      };
  }
}
