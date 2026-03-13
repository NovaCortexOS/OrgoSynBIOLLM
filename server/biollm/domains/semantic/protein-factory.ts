/**
 * SEMANTIC PROTEIN FACTORY - Phase 9
 * 
 * Creates and manages semantic proteins in DSMemN.
 * Unlike cube proteins (exact trigger match), semantic proteins
 * use approximate matching via cosine similarity.
 */

import { dsmemnStore } from '../../cognition/dsmemn/store';
import {
  DSMemNProtein,
  createProteinId,
  SemanticTriggerSignature
} from '../../cognition/dsmemn/types';
import { SEMANTIC_CONSTANTS } from './constants';

export interface SemanticProteinSpec {
  address: string;
  embedding: number[];
  radius?: number;
  responseTemplate: string;
  transformType: 'reflex' | 'template' | 'procedure';
  description?: string;
}

export function createSemanticProtein(spec: SemanticProteinSpec): DSMemNProtein {
  const proteinId = createProteinId('semantic', spec.address.slice(0, 8));
  
  const trigger: SemanticTriggerSignature = {
    type: 'semantic',
    address: spec.address,
    embedding: spec.embedding,
    radius: spec.radius ?? SEMANTIC_CONSTANTS.SIMILARITY_THRESHOLD
  };
  
  const now = Date.now();
  
  const protein: DSMemNProtein = {
    proteinId,
    domain: 'semantic',
    trigger,
    moves: [spec.responseTemplate],
    description: spec.description ?? `Semantic protein: ${spec.transformType}`,
    metrics: {
      uses: 0,
      successes: 0,
      failures: 0,
      avgPhi: 0,
      distinctPatternsSolved: 0,
      mass: 1.0
    },
    lifecycle: {
      createdAt: now,
      lastUsedAt: now,
      lastUpdatedAt: now,
      decayRate: 0.01,
      pruneIfBelow: 0.05,
      status: 'active'
    }
  };
  
  dsmemnStore.upsert(protein);
  
  return protein;
}

export function findSemanticProtein(
  embedding: number[],
  threshold?: number
): DSMemNProtein | null {
  return dsmemnStore.findByApproximateTrigger(
    embedding,
    threshold ?? SEMANTIC_CONSTANTS.SIMILARITY_THRESHOLD
  );
}

export function findKNearestSemanticProteins(
  embedding: number[],
  k: number = SEMANTIC_CONSTANTS.K_NEAREST_DEFAULT
): DSMemNProtein[] {
  return dsmemnStore.findKNearestProteins(embedding, k, 'semantic');
}

export function activateSemanticProtein(
  protein: DSMemNProtein,
  success: boolean,
  phi: number = 0.1
): void {
  dsmemnStore.updateMetrics(protein.proteinId, (m) => ({
    ...m,
    uses: m.uses + 1,
    successes: success ? m.successes + 1 : m.successes,
    failures: success ? m.failures : m.failures + 1,
    avgPhi: (m.avgPhi * m.uses + phi) / (m.uses + 1),
    mass: success ? m.mass * 1.1 : m.mass * 0.95
  }));
  
  dsmemnStore.updateLifecycle(protein.proteinId, (l) => ({
    ...l,
    lastUsedAt: Date.now()
  }));
}

export function listSemanticProteins(): DSMemNProtein[] {
  return dsmemnStore.listByDomain('semantic');
}

export function getSemanticProteinStats(): {
  total: number;
  active: number;
  quarantined: number;
  frozen: number;
  avgMass: number;
} {
  const proteins = listSemanticProteins();
  
  const active = proteins.filter(p => p.lifecycle.status === 'active').length;
  const quarantined = proteins.filter(p => p.lifecycle.status === 'quarantined').length;
  const frozen = proteins.filter(p => p.lifecycle.status === 'frozen').length;
  
  const avgMass = proteins.length > 0
    ? proteins.reduce((sum, p) => sum + p.metrics.mass, 0) / proteins.length
    : 0;
  
  return { total: proteins.length, active, quarantined, frozen, avgMass };
}
