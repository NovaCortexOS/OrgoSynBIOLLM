/**
 * SEMANTIC ENTROPY - Phase 9
 * 
 * Hybrid entropy calculation combining:
 * - CRITIC variance (quality signal)
 * - Embedding spread (coherence)
 * 
 * E_semantic = w_critic × E_critic + w_embedding × E_embedding
 */

import { SEMANTIC_CONSTANTS } from './constants';
import { SemanticRegion } from './types';

export function computeCriticEntropy(criticHistory: number[]): number {
  if (criticHistory.length < 2) return 1.0;
  
  const mean = criticHistory.reduce((a, b) => a + b, 0) / criticHistory.length;
  const variance = criticHistory.reduce((a, s) => a + (s - mean) ** 2, 0) / criticHistory.length;
  
  const normalizedVariance = Math.min(variance / SEMANTIC_CONSTANTS.MAX_CRITIC_VARIANCE, 1.0);
  
  return normalizedVariance;
}

export function computeEmbeddingEntropy(embeddings: number[][]): number {
  if (embeddings.length < 2) return 1.0;
  
  const dim = embeddings[0].length;
  const centroid = Array(dim).fill(0);
  
  for (const emb of embeddings) {
    for (let i = 0; i < dim; i++) {
      centroid[i] += emb[i] / embeddings.length;
    }
  }
  
  let totalDist = 0;
  for (const emb of embeddings) {
    let dist = 0;
    for (let i = 0; i < dim; i++) {
      dist += (emb[i] - centroid[i]) ** 2;
    }
    totalDist += Math.sqrt(dist);
  }
  const avgDist = totalDist / embeddings.length;
  
  return Math.min(avgDist / SEMANTIC_CONSTANTS.MAX_EMBEDDING_SPREAD, 1.0);
}

export function computeSemanticEntropy(region: SemanticRegion): {
  E: number;
  E_critic: number;
  E_embedding: number;
} {
  const E_critic = computeCriticEntropy(region.criticHistory);
  const E_embedding = computeEmbeddingEntropy(region.embeddings);
  
  const E = SEMANTIC_CONSTANTS.W_CRITIC * E_critic + 
            SEMANTIC_CONSTANTS.W_EMBEDDING * E_embedding;
  
  return { E, E_critic, E_embedding };
}

export function computeTopicEntropy(topicDistribution: number[]): number {
  if (topicDistribution.length === 0) return 0;
  
  let H = 0;
  for (const prob of topicDistribution) {
    if (prob > 0) {
      H -= prob * Math.log(prob);
    }
  }
  
  const K = topicDistribution.length;
  const H_max = Math.log(K);
  
  return H_max > 0 ? H / H_max : 0;
}
