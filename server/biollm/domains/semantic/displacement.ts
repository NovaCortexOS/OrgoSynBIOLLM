/**
 * SEMANTIC DISPLACEMENT - Phase 9
 * 
 * Measures distance from current position to nearest attractor.
 * 
 * D_semantic = 0 when at attractor (aligned with expectation)
 * D_semantic = high when far from attractors (novel territory)
 */

import { SEMANTIC_CONSTANTS } from './constants';
import { SemanticAttractor } from './types';

export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Dimension mismatch: ${a.length} vs ${b.length}`);
  }
  
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Dimension mismatch: ${a.length} vs ${b.length}`);
  }
  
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

export function computeSemanticDisplacement(
  currentEmbedding: number[],
  attractor: SemanticAttractor
): number {
  return euclideanDistance(currentEmbedding, attractor.centroid);
}

export function findNearestAttractor(
  embedding: number[],
  attractors: SemanticAttractor[]
): SemanticAttractor | null {
  if (attractors.length === 0) return null;
  
  let nearest: SemanticAttractor | null = null;
  let minDist = Infinity;
  
  for (const attractor of attractors) {
    const dist = euclideanDistance(embedding, attractor.centroid);
    if (dist < minDist) {
      minDist = dist;
      nearest = attractor;
    }
  }
  
  return nearest;
}

export function computeRegionCentroid(embeddings: number[][]): number[] {
  if (embeddings.length === 0) {
    return Array(SEMANTIC_CONSTANTS.EMBEDDING_DIM).fill(0);
  }
  
  const dim = embeddings[0].length;
  const centroid = Array(dim).fill(0);
  
  for (const emb of embeddings) {
    for (let i = 0; i < dim; i++) {
      centroid[i] += emb[i] / embeddings.length;
    }
  }
  
  return centroid;
}

export function normalizeDisplacement(d: number): number {
  return Math.min(d / SEMANTIC_CONSTANTS.D_MAX, 1.0);
}
