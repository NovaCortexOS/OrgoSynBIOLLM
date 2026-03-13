/**
 * DSMemN TYPES - Phase 8 Logic Protein Registry
 * 
 * Domain-Scoped Memory for Neurons (DSMemN) stores Logic Proteins
 * with full lifecycle management and Natural Selection Gate (NSG) metrics.
 * 
 * This mirrors NICS C.4 patterns:
 * - MutS → NSG metrics monitor
 * - MutL → NSG pruning & transitions
 * - Manifest invariants → "Frozen" proteins
 * - Quarantine → Disable without delete
 */

export type ProteinDomain = 'cube' | 'semantic';

export interface ProteinId {
  domain: ProteinDomain;
  id: string;
}

export interface CubeTriggerSignature {
  type: 'cube';
  scrambleMoves: string[];
  stateHash?: string;
}

export interface SemanticTriggerSignature {
  type: 'semantic';
  address: string;
  embedding: number[];
  radius: number;
}

export type TriggerSignature = CubeTriggerSignature | SemanticTriggerSignature;

export interface ProteinMetrics {
  uses: number;
  successes: number;
  failures: number;
  avgPhi: number;
  distinctPatternsSolved: number;
  mass: number;
  
  avgH?: number;
  avgResistance?: number;
  constitutionalViolations?: number;
  avgPredictionError?: number;
  predictionCount?: number;
}

export type ProteinStatus = 'active' | 'quarantined' | 'frozen';

export interface ProteinLifecycle {
  createdAt: number;
  lastUsedAt: number;
  lastUpdatedAt: number;
  decayRate: number;
  pruneIfBelow: number;
  status: ProteinStatus;
  reason?: string;
}

export interface DSMemNProtein {
  proteinId: ProteinId;
  domain: ProteinDomain;
  trigger: TriggerSignature;
  moves: string[];
  description?: string;
  metrics: ProteinMetrics;
  lifecycle: ProteinLifecycle;
}

export function createProteinId(domain: ProteinDomain, suffix?: string): ProteinId {
  const id = suffix 
    ? `LP_${domain.toUpperCase()}_${suffix}_${Date.now().toString(36)}`
    : `LP_${domain.toUpperCase()}_${Date.now().toString(36)}`;
  return { domain, id };
}

export function serializeProteinId(id: ProteinId): string {
  return `${id.domain}:${id.id}`;
}

export function parseProteinId(serialized: string): ProteinId {
  const [domain, id] = serialized.split(':');
  return { domain: domain as ProteinDomain, id };
}

export function hashTrigger(trigger: TriggerSignature): string {
  if (trigger.type === 'cube') {
    const normalized = trigger.scrambleMoves.join(',');
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `cube:${Math.abs(hash).toString(16)}`;
  } else {
    return `semantic:${trigger.address}`;
  }
}
