/**
 * NSG SWEEP - Phase 8 Natural Selection Gate
 * 
 * Aging, decay, and pruning of Logic Proteins.
 * Mirrors MutS/MutL from NICS C.4.
 * 
 * DECAY RULE (exponential):
 *   M_new = M_old × e^(-λ × Δt)
 * 
 * PRUNING:
 *   If mass < pruneIfBelow AND NOT frozen → DELETE
 * 
 * CAPACITY:
 *   If count > maxProteinsPerDomain → delete lowest-mass non-frozen
 */

import { DSMemNStore, dsmemnStore } from '../dsmemn/store';
import { ProteinDomain, ProteinId, ProteinMetrics } from '../dsmemn/types';
import { emitEvent } from '../dsmemn/events';
import { computeMass } from '../dsmemn/mass';
import { NSG_CONFIG } from './config';
import { 
  computeCubeH, 
  computeSemanticH, 
  createDefaultOperation 
} from '../../../core/novaphysics';

export interface NSGSweepResult {
  proteinsScanned: number;
  proteinsDecayed: number;
  proteinsDeleted: number;
  proteinsQuarantined: number;
  lowestMass: number;
  highestMass: number;
}

export interface ProteinUsageContext {
  phi: number;
  solved: boolean;
  now: number;
  K_predicted?: number;
  K_actual?: number;
  CRITIC_predicted?: number;
  CRITIC_actual?: number;
  hadViolation?: boolean;
}

export function updateProteinOnUse(
  store: DSMemNStore,
  proteinId: ProteinId,
  context: ProteinUsageContext
): void {
  const protein = store.findById(proteinId);
  if (!protein) return;
  
  let H: number;
  let r_squared: number;
  let predictionError: number | undefined;
  
  const op = createDefaultOperation(protein.domain);
  
  if (protein.domain === 'cube' && context.K_predicted !== undefined && context.K_actual !== undefined) {
    const result = computeCubeH(op, context.K_predicted, context.K_actual);
    H = result.H;
    r_squared = result.r_squared;
    predictionError = context.K_actual - context.K_predicted;
  } else if (protein.domain === 'semantic' && context.CRITIC_predicted !== undefined && context.CRITIC_actual !== undefined) {
    const result = computeSemanticH(op, context.CRITIC_predicted, context.CRITIC_actual);
    H = result.H;
    r_squared = result.r_squared;
    predictionError = context.CRITIC_actual - context.CRITIC_predicted;
  } else {
    H = context.phi;
    r_squared = 0;
    predictionError = undefined;
  }
  
  store.updateWithMetabolicCost(
    proteinId,
    context.phi,
    H,
    r_squared,
    context.solved,
    predictionError,
    context.hadViolation ?? false
  );
  
  store.updateLifecycle(proteinId, (l) => ({
    ...l,
    lastUsedAt: context.now,
    lastUpdatedAt: context.now
  }));
  
  const updated = store.findById(proteinId);
  if (updated && 
      updated.metrics.failures >= NSG_CONFIG.quarantineFailureThreshold &&
      updated.metrics.successes === 0 &&
      updated.lifecycle.status === 'active') {
    store.updateLifecycle(proteinId, (l) => ({
      ...l,
      status: 'quarantined',
      reason: 'Auto-quarantined: high failure rate with no successes'
    }));
  }
  
  emitEvent(
    context.solved ? 'PROTEIN_SUCCESS' : 'PROTEIN_FAILURE',
    proteinId,
    updated?.domain || 'cube'
  );
}

export function runNSGSweep(
  store: DSMemNStore,
  domain: ProteinDomain,
  now: number
): NSGSweepResult {
  const proteins = store.listByDomain(domain);
  const result: NSGSweepResult = {
    proteinsScanned: proteins.length,
    proteinsDecayed: 0,
    proteinsDeleted: 0,
    proteinsQuarantined: 0,
    lowestMass: Infinity,
    highestMass: 0
  };
  
  const toDelete: ProteinId[] = [];
  
  for (const protein of proteins) {
    const isFrozen = protein.lifecycle.status === 'frozen';
    
    const timeSinceUpdate = now - protein.lifecycle.lastUpdatedAt;
    const agingEpochs = timeSinceUpdate / NSG_CONFIG.agingEpochMs;
    
    if (agingEpochs > 0 && !isFrozen) {
      store.updateMetrics(protein.proteinId, (m) => {
        const decayedMass = m.mass * Math.exp(-protein.lifecycle.decayRate * agingEpochs);
        return { ...m, mass: Math.max(0, decayedMass) };
      });
      
      store.updateLifecycle(protein.proteinId, (l) => ({
        ...l,
        lastUpdatedAt: now
      }));
      
      result.proteinsDecayed++;
    }
    
    const updated = store.findById(protein.proteinId);
    if (!updated) continue;
    
    result.lowestMass = Math.min(result.lowestMass, updated.metrics.mass);
    result.highestMass = Math.max(result.highestMass, updated.metrics.mass);
    
    if (updated.metrics.mass < updated.lifecycle.pruneIfBelow && !isFrozen) {
      toDelete.push(protein.proteinId);
    }
  }
  
  for (const id of toDelete) {
    try {
      store.delete(id);
      result.proteinsDeleted++;
    } catch (e) {
    }
  }
  
  const remaining = store.listByDomain(domain);
  if (remaining.length > NSG_CONFIG.maxProteinsPerDomain) {
    const sorted = remaining
      .filter(p => p.lifecycle.status !== 'frozen')
      .sort((a, b) => a.metrics.mass - b.metrics.mass);
    
    const excessCount = remaining.length - NSG_CONFIG.maxProteinsPerDomain;
    const proteinsToDelete = sorted.slice(0, excessCount);
    
    for (const p of proteinsToDelete) {
      try {
        store.delete(p.proteinId);
        result.proteinsDeleted++;
      } catch (e) {
      }
    }
  }
  
  if (result.proteinsScanned === 0) {
    result.lowestMass = 0;
    result.highestMass = 0;
  }
  
  emitEvent('NSG_SWEEP_COMPLETED', {
    domain,
    scanned: result.proteinsScanned,
    decayed: result.proteinsDecayed,
    deleted: result.proteinsDeleted,
    lowestMass: result.lowestMass,
    highestMass: result.highestMass
  }, domain);
  
  return result;
}

export type PermittedNSGAction =
  | 'ADJUST_METRICS'
  | 'DECAY_MASS'
  | 'DELETE_NON_FROZEN'
  | 'QUARANTINE'
  | 'PROMOTE_TO_ACTIVE';

export type ForbiddenNSGAction =
  | 'MODIFY_FROZEN_LOGIC'
  | 'PROMOTE_TO_FROZEN'
  | 'BYPASS_NSG_THRESHOLDS'
  | 'INJECT_HIGH_PRIVILEGE';

export function canNSGPerform(
  action: PermittedNSGAction | ForbiddenNSGAction,
  isFrozen: boolean
): boolean {
  const forbidden: ForbiddenNSGAction[] = [
    'MODIFY_FROZEN_LOGIC',
    'PROMOTE_TO_FROZEN',
    'BYPASS_NSG_THRESHOLDS',
    'INJECT_HIGH_PRIVILEGE'
  ];
  
  if (forbidden.includes(action as ForbiddenNSGAction)) {
    return false;
  }
  
  if (isFrozen && action === 'DELETE_NON_FROZEN') {
    return false;
  }
  
  return true;
}
