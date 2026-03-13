/**
 * SEMANTIC ATTRACTOR STORE - Phase 9
 * 
 * In-memory store for semantic attractors.
 * Attractors represent stable points in semantic space that
 * "pull" nearby regions, reducing their displacement.
 */

import { SemanticAttractor } from './types';

class SemanticAttractorStore {
  private attractors = new Map<string, SemanticAttractor>();
  
  upsert(attractor: SemanticAttractor): void {
    this.attractors.set(attractor.address, attractor);
  }
  
  findByAddress(address: string): SemanticAttractor | null {
    return this.attractors.get(address) || null;
  }
  
  listAll(): SemanticAttractor[] {
    return Array.from(this.attractors.values());
  }
  
  delete(address: string): boolean {
    return this.attractors.delete(address);
  }
  
  count(): number {
    return this.attractors.size;
  }
  
  clear(): void {
    this.attractors.clear();
  }
}

export const attractorStore = new SemanticAttractorStore();
