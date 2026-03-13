/**
 * SEMANTIC MANIFOLD SENSOR - Phase 9
 * 
 * Computes curvature K for semantic manifold using:
 * 
 * Per-region entropy:
 *   E_r = w_critic × E_critic + w_embedding × E_embedding
 * 
 * Per-region displacement:
 *   D_r = distance to nearest attractor
 * 
 * Global curvature:
 *   K_raw = Σ_r (E_r × D_r)
 *   K = K_raw / γ_semantic
 * 
 * K ∈ [0, 1] by construction
 */

import { SEMANTIC_CONSTANTS, getSemanticThreshold } from './constants';
import { SemanticRegion, SemanticAttractor, SemanticManifoldResult, RegionMetrics } from './types';
import { computeSemanticEntropy } from './entropy';
import { computeRegionCentroid, findNearestAttractor, computeSemanticDisplacement } from './displacement';

export function computeSemanticManifold(
  regions: SemanticRegion[],
  attractors: SemanticAttractor[]
): SemanticManifoldResult {
  const perRegion: Record<string, RegionMetrics> = {};
  let K_raw = 0;
  
  for (const region of regions) {
    const { E, E_critic, E_embedding } = computeSemanticEntropy(region);
    
    const regionCentroid = computeRegionCentroid(region.embeddings);
    const nearestAttractor = findNearestAttractor(regionCentroid, attractors);
    
    let D: number;
    if (nearestAttractor) {
      D = computeSemanticDisplacement(regionCentroid, nearestAttractor);
      D = Math.min(D / SEMANTIC_CONSTANTS.D_MAX, 1.0);
    } else {
      D = 1.0;
    }
    
    perRegion[region.address] = { E, D, E_critic, E_embedding };
    K_raw += E * D;
  }
  
  const K = regions.length > 0 ? K_raw / SEMANTIC_CONSTANTS.GAMMA : 0;
  const threshold = getSemanticThreshold(K);
  
  return {
    K,
    K_raw,
    perRegion,
    threshold,
    regionCount: regions.length
  };
}

export function createSemanticRegion(
  address: string,
  criticHistory: number[] = [],
  embeddings: number[][] = []
): SemanticRegion {
  return { address, criticHistory, embeddings };
}

export function createSemanticAttractor(
  address: string,
  centroid: number[],
  mass: number = 1.0,
  topicLabel?: string
): SemanticAttractor {
  return { address, centroid, mass, topicLabel };
}

export function generateRandomEmbedding(dim: number = SEMANTIC_CONSTANTS.EMBEDDING_DIM): number[] {
  const embedding = [];
  for (let i = 0; i < dim; i++) {
    embedding.push((Math.random() - 0.5) * 2);
  }
  
  const norm = Math.sqrt(embedding.reduce((a, b) => a + b * b, 0));
  return embedding.map(x => x / norm);
}

export function perturbEmbedding(
  embedding: number[],
  magnitude: number = 0.1
): number[] {
  const perturbed = embedding.map(x => x + (Math.random() - 0.5) * magnitude);
  
  const norm = Math.sqrt(perturbed.reduce((a, b) => a + b * b, 0));
  return perturbed.map(x => x / norm);
}
