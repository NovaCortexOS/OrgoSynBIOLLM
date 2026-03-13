/**
 * SEMANTIC DOMAIN TYPES - Phase 9
 * 
 * Types for semantic manifold operations and proteins.
 */

export interface SemanticRegion {
  address: string;
  criticHistory: number[];
  embeddings: number[][];
}

export interface SemanticAttractor {
  address: string;
  centroid: number[];
  mass: number;
  topicLabel?: string;
}

export interface RegionMetrics {
  E: number;
  D: number;
  E_critic: number;
  E_embedding: number;
}

export interface SemanticManifoldResult {
  K: number;
  K_raw: number;
  perRegion: Record<string, RegionMetrics>;
  threshold: 'euclidean' | 'quasi' | 'riemannian';
  regionCount: number;
}

export interface SemanticTrigger {
  type: 'semantic';
  address: string;
  embedding: number[];
  radius: number;
}

export interface SemanticPattern {
  inputSignature: string;
  outputTemplate: string;
  transformType: 'reflex' | 'template' | 'procedure';
}

export interface SemanticContext {
  minCRITIC: number;
  requiredTopics: string[];
  excludedTopics: string[];
}

export interface SemanticProteinData {
  trigger: SemanticTrigger;
  pattern: SemanticPattern;
  context: SemanticContext;
}

export function createDefaultSemanticContext(): SemanticContext {
  return {
    minCRITIC: 0.0,
    requiredTopics: [],
    excludedTopics: []
  };
}

export function createSemanticTrigger(
  address: string,
  embedding: number[],
  radius: number = 0.85
): SemanticTrigger {
  return {
    type: 'semantic',
    address,
    embedding,
    radius
  };
}
