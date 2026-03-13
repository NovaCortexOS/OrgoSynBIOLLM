/**
 * DSMemN STORE - Phase 8 Logic Protein Registry
 * 
 * In-memory store with:
 * - Exact trigger matching for cube domain
 * - Frozen protein guards (NICS C.4 sacred boundary)
 * - Lifecycle and metrics management
 * 
 * CRITICAL: delete() MUST throw if protein is frozen.
 */

import {
  DSMemNProtein,
  ProteinId,
  ProteinDomain,
  ProteinMetrics,
  ProteinLifecycle,
  CubeTriggerSignature,
  TriggerSignature,
  serializeProteinId,
  hashTrigger
} from './types';
import { emitEvent } from './events';

export interface DSMemNStore {
  upsert(protein: DSMemNProtein): void;
  findById(id: ProteinId): DSMemNProtein | null;
  findByExactTrigger(trigger: CubeTriggerSignature): DSMemNProtein | null;
  findByApproximateTrigger(
    embedding: number[],
    threshold?: number
  ): DSMemNProtein | null;
  findKNearestProteins(
    embedding: number[],
    k: number,
    domain: ProteinDomain
  ): DSMemNProtein[];
  listByDomain(domain: ProteinDomain): DSMemNProtein[];
  updateMetrics(id: ProteinId, updater: (m: ProteinMetrics) => ProteinMetrics): void;
  updateWithMetabolicCost(
    id: ProteinId,
    phi: number,
    H: number,
    r_squared: number,
    solved: boolean,
    predictionError?: number,
    hadViolation?: boolean
  ): void;
  updateLifecycle(id: ProteinId, updater: (l: ProteinLifecycle) => ProteinLifecycle): void;
  delete(id: ProteinId): void;
  count(domain: ProteinDomain): number;
  clear(): void;
}

class InMemoryDSMemNStore implements DSMemNStore {
  private proteins = new Map<string, DSMemNProtein>();
  private triggerIndex = new Map<string, string>();
  
  upsert(protein: DSMemNProtein): void {
    const key = serializeProteinId(protein.proteinId);
    const existing = this.proteins.get(key);
    
    this.proteins.set(key, protein);
    
    const triggerHash = hashTrigger(protein.trigger);
    this.triggerIndex.set(triggerHash, key);
    
    if (!existing) {
      emitEvent('PROTEIN_CREATED', protein.proteinId, protein.domain);
    }
  }
  
  findById(id: ProteinId): DSMemNProtein | null {
    const key = serializeProteinId(id);
    return this.proteins.get(key) || null;
  }
  
  findByExactTrigger(trigger: CubeTriggerSignature): DSMemNProtein | null {
    const triggerHash = hashTrigger(trigger);
    const proteinKey = this.triggerIndex.get(triggerHash);
    
    if (!proteinKey) return null;
    
    const protein = this.proteins.get(proteinKey);
    if (!protein) return null;
    
    if (protein.trigger.type === 'cube') {
      const stored = protein.trigger.scrambleMoves.join(',');
      const query = trigger.scrambleMoves.join(',');
      if (stored === query) {
        return protein;
      }
    }
    
    return null;
  }
  
  findByApproximateTrigger(
    embedding: number[],
    threshold: number = 0.85
  ): DSMemNProtein | null {
    const semanticProteins = this.listByDomain('semantic');
    
    let bestMatch: DSMemNProtein | null = null;
    let bestSimilarity = 0;
    
    for (const protein of semanticProteins) {
      if (protein.trigger.type !== 'semantic') continue;
      if (protein.lifecycle.status === 'quarantined') continue;
      
      const similarity = this.cosineSimilarity(embedding, protein.trigger.embedding);
      
      if (similarity > threshold && similarity > bestSimilarity) {
        bestMatch = protein;
        bestSimilarity = similarity;
      }
    }
    
    return bestMatch;
  }
  
  findKNearestProteins(
    embedding: number[],
    k: number,
    domain: ProteinDomain
  ): DSMemNProtein[] {
    const proteins = this.listByDomain(domain)
      .filter(p => p.lifecycle.status !== 'quarantined');
    
    const scored: { protein: DSMemNProtein; similarity: number }[] = [];
    
    for (const protein of proteins) {
      if (protein.trigger.type === 'semantic') {
        const similarity = this.cosineSimilarity(embedding, protein.trigger.embedding);
        scored.push({ protein, similarity });
      }
    }
    
    scored.sort((a, b) => b.similarity - a.similarity);
    
    return scored.slice(0, k).map(s => s.protein);
  }
  
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] ** 2;
      normB += b[i] ** 2;
    }
    
    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;
    
    return dot / denominator;
  }
  
  listByDomain(domain: ProteinDomain): DSMemNProtein[] {
    return Array.from(this.proteins.values())
      .filter(p => p.domain === domain);
  }
  
  updateMetrics(id: ProteinId, updater: (m: ProteinMetrics) => ProteinMetrics): void {
    const protein = this.findById(id);
    if (!protein) return;
    
    if (protein.lifecycle.status === 'frozen') {
      console.warn(`[DSMemN] Warning: Updating metrics on frozen protein ${id.id}`);
    }
    
    protein.metrics = updater(protein.metrics);
    emitEvent('PROTEIN_METRICS_UPDATED', id, protein.domain);
  }
  
  updateWithMetabolicCost(
    id: ProteinId,
    phi: number,
    H: number,
    r_squared: number,
    solved: boolean,
    predictionError?: number,
    hadViolation: boolean = false
  ): void {
    const protein = this.findById(id);
    if (!protein) return;
    
    if (protein.lifecycle.status === 'frozen') {
      console.warn(`[DSMemN] Warning: Updating metrics on frozen protein ${id.id}`);
    }
    
    const m = protein.metrics;
    const newUses = m.uses + 1;
    const newSuccesses = solved ? m.successes + 1 : m.successes;
    const newFailures = solved ? m.failures : m.failures + 1;
    
    const newAvgPhi = (m.avgPhi * m.uses + phi) / newUses;
    const currentAvgH = m.avgH ?? phi;
    const newAvgH = (currentAvgH * m.uses + H) / newUses;
    const currentAvgR = m.avgResistance ?? 0;
    const newAvgResistance = (currentAvgR * m.uses + r_squared) / newUses;
    
    let newAvgPredictionError = m.avgPredictionError ?? 0;
    let newPredictionCount = m.predictionCount ?? 0;
    
    if (predictionError !== undefined) {
      newPredictionCount = (m.predictionCount ?? 0) + 1;
      newAvgPredictionError = ((m.avgPredictionError ?? 0) * (m.predictionCount ?? 0) + Math.abs(predictionError)) / newPredictionCount;
    }
    
    const newConstitutionalViolations = hadViolation 
      ? (m.constitutionalViolations ?? 0) + 1 
      : (m.constitutionalViolations ?? 0);
    
    const newDistinctPatterns = solved 
      ? m.distinctPatternsSolved + 1 
      : m.distinctPatternsSolved;
    
    const successRate = newUses > 0 ? newSuccesses / newUses : 0.5;
    const efficiency = 1 / (1 + newAvgPhi);
    const versatility = 1 + Math.log(1 + newDistinctPatterns);
    // Documented scaling constants from NovaPhysics: 0.1 for avgH, 2.0 for avgResistance, 0.5 for violations
    const metabolicEfficiency = 1 / (1 + newAvgH * 0.1);
    const predictionAccuracy = newPredictionCount > 0 
      ? 1 / (1 + newAvgPredictionError * 2.0) 
      : 1.0;
    const compliance = newConstitutionalViolations === 0 
      ? 1.0 
      : Math.max(0.01, 1.0 / (1 + newConstitutionalViolations * 0.5));
    
    const newMass = successRate * efficiency * versatility * metabolicEfficiency * predictionAccuracy * compliance;
    
    protein.metrics = {
      uses: newUses,
      successes: newSuccesses,
      failures: newFailures,
      avgPhi: newAvgPhi,
      distinctPatternsSolved: newDistinctPatterns,
      mass: newMass,
      avgH: newAvgH,
      avgResistance: newAvgResistance,
      constitutionalViolations: newConstitutionalViolations,
      avgPredictionError: newAvgPredictionError,
      predictionCount: newPredictionCount
    };
    
    protein.lifecycle.lastUsedAt = Date.now();
    
    emitEvent('PROTEIN_METRICS_UPDATED', id, protein.domain);
  }
  
  updateLifecycle(id: ProteinId, updater: (l: ProteinLifecycle) => ProteinLifecycle): void {
    const protein = this.findById(id);
    if (!protein) return;
    
    if (protein.lifecycle.status === 'frozen') {
      const newLifecycle = updater(protein.lifecycle);
      if (newLifecycle.status !== 'frozen') {
        throw new Error(`[DSMemN] FORBIDDEN: Cannot change status of frozen protein ${id.id}`);
      }
      protein.lifecycle = newLifecycle;
      return;
    }
    
    const newLifecycle = updater(protein.lifecycle);
    protein.lifecycle = newLifecycle;
    
    if (newLifecycle.status === 'quarantined') {
      emitEvent('PROTEIN_QUARANTINED', id, protein.domain);
    } else if (newLifecycle.status === 'frozen') {
      emitEvent('PROTEIN_FROZEN', id, protein.domain);
    }
  }
  
  delete(id: ProteinId): void {
    const protein = this.findById(id);
    if (!protein) return;
    
    if (protein.lifecycle.status === 'frozen') {
      throw new Error(`[DSMemN] FORBIDDEN: Cannot delete frozen protein ${id.id}`);
    }
    
    const key = serializeProteinId(id);
    const triggerHash = hashTrigger(protein.trigger);
    
    this.proteins.delete(key);
    this.triggerIndex.delete(triggerHash);
    
    emitEvent('PROTEIN_DELETED', id, protein.domain);
  }
  
  count(domain: ProteinDomain): number {
    return this.listByDomain(domain).length;
  }
  
  clear(): void {
    this.proteins.clear();
    this.triggerIndex.clear();
  }
}

export const dsmemnStore: DSMemNStore = new InMemoryDSMemNStore();
