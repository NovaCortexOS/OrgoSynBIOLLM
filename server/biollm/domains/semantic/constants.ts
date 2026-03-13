/**
 * SEMANTIC MANIFOLD CONSTANTS - Phase 9
 * 
 * Parallels cube constants but for semantic space.
 * 
 * K = Σ(E_r × D_r) / γ_semantic
 * 
 * D_MAX_SEMANTIC calibrated for embedding space (typical range ~2.0)
 * GAMMA_SEMANTIC normalizes K to [0, 1]
 */

export const SEMANTIC_CONSTANTS = {
  D_MAX: 2.0,
  
  GAMMA: 6 * 2.0,
  
  K_EUCLIDEAN: 0.05,
  K_QUASI: 0.40,
  
  EMBEDDING_DIM: 64,
  
  MAX_CRITIC_VARIANCE: 0.25,
  
  MAX_EMBEDDING_SPREAD: 2.0,
  
  W_CRITIC: 0.4,
  W_EMBEDDING: 0.6,
  
  SIMILARITY_THRESHOLD: 0.85,
  
  K_NEAREST_DEFAULT: 5
};

export type SemanticThreshold = 'euclidean' | 'quasi' | 'riemannian';

export function getSemanticThreshold(K: number): SemanticThreshold {
  if (K < SEMANTIC_CONSTANTS.K_EUCLIDEAN) return 'euclidean';
  if (K < SEMANTIC_CONSTANTS.K_QUASI) return 'quasi';
  return 'riemannian';
}
