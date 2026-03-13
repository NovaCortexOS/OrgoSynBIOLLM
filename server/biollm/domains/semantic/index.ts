/**
 * SEMANTIC DOMAIN - Phase 9
 * 
 * Public API for semantic manifold operations.
 */

export { SEMANTIC_CONSTANTS, getSemanticThreshold, type SemanticThreshold } from './constants';

export type {
  SemanticRegion,
  SemanticAttractor,
  SemanticManifoldResult,
  RegionMetrics,
  SemanticTrigger,
  SemanticPattern,
  SemanticContext
} from './types';

export {
  createDefaultSemanticContext,
  createSemanticTrigger
} from './types';

export {
  computeCriticEntropy,
  computeEmbeddingEntropy,
  computeSemanticEntropy,
  computeTopicEntropy
} from './entropy';

export {
  euclideanDistance,
  cosineSimilarity,
  computeSemanticDisplacement,
  findNearestAttractor,
  computeRegionCentroid,
  normalizeDisplacement
} from './displacement';

export {
  computeSemanticManifold,
  createSemanticRegion,
  createSemanticAttractor,
  generateRandomEmbedding,
  perturbEmbedding
} from './manifold-sensor';

export {
  createSemanticProtein,
  findSemanticProtein,
  findKNearestSemanticProteins,
  activateSemanticProtein,
  listSemanticProteins,
  getSemanticProteinStats,
  type SemanticProteinSpec
} from './protein-factory';

export { attractorStore } from './attractor-store';
