/**
 * SOFT NAVIGATION - Step 2
 * 
 * Computes probability distributions over neighborhoods using:
 * 1. Distance weighting (Gaussian falloff from center)
 * 2. Signature similarity (dot product with cached embeddings if available)
 * 
 * Phase 1: Integrates with neighborhood.ts and embedding_cache.ts
 */

import { getNeighborhood, getWeightedNeighborhood, computeNeighborhoodEntropy, NeighborCell } from './neighborhood';
import { encodeBabelAddress } from './babel-address';
import { EmbeddingCache } from '../decoder/embedding_cache';
import { semanticMassRegistry } from './semantic-mass';

// Shared cache instance (will be set by init or passed in)
let sharedCache: EmbeddingCache | null = null;

export function setSharedCache(cache: EmbeddingCache): void {
  sharedCache = cache;
}

export interface AddressProbability {
  address: string;
  probability: number;
  u: number;
  v: number;
  hilbert: number;
  hasSignature: boolean;
  signatureSimilarity?: number;
  distanceWeight: number;
  gravityBoost: number;  // Phase 2: gravitational pull from nearby masses
}

export interface ProbabilityDistribution {
  center: { u: number; v: number; address: string };
  distribution: AddressProbability[];
  entropy: number;
  totalWithSignatures: number;
  topAddress: string;
  topProbability: number;
}

/**
 * Compute probability distribution over neighborhood addresses.
 * 
 * Combines:
 * - Distance weighting: closer neighbors get higher base weight
 * - Signature similarity: if address has cached embedding, boost by dot(genes, signature)
 * 
 * @param geneActivations - Current gene activation pattern (22-dim from semantic workspace)
 * @param centralU - Center u coordinate
 * @param centralV - Center v coordinate
 * @param topK - Number of addresses to return (default 15)
 */
export function computeNeighborhoodProbabilities(
  geneActivations: Float32Array,
  centralU: number,
  centralV: number,
  topK: number = 15
): ProbabilityDistribution {
  // Get neighborhood (already sorted by distance)
  const neighborhood = getNeighborhood(centralU, centralV, 3, topK);
  
  // Get center address
  const centerBabel = encodeBabelAddress(centralU, centralV);
  
  // Compute scores for each neighbor
  const scores: Array<{
    neighbor: NeighborCell;
    address: string;
    distanceWeight: number;
    signatureSimilarity: number;
    hasSignature: boolean;
    gravityBoost: number;
    totalScore: number;
  }> = [];
  
  let signaturesFound = 0;
  
  // Gravity boost scale factor (tunable)
  const GRAVITY_SCALE = 0.5;
  
  for (const neighbor of neighborhood) {
    const babel = encodeBabelAddress(neighbor.u, neighbor.v);
    const address = babel.short;
    
    // Distance weight: Gaussian falloff (sigma = 0.05)
    const sigma = 0.05;
    const distanceWeight = Math.exp(-Math.pow(neighbor.distance, 2) / (2 * Math.pow(sigma, 2)));
    
    // Check for signature in cache
    let signatureSimilarity = 0;
    let hasSignature = false;
    
    if (sharedCache) {
      const cached = sharedCache.get(address);
      if (cached && cached.embedding) {
        hasSignature = true;
        signaturesFound++;
        
        // Compute dot product similarity
        signatureSimilarity = dotProduct(geneActivations, cached.embedding);
        
        // Normalize to [0, 1] range (assuming embeddings are normalized)
        signatureSimilarity = Math.max(0, signatureSimilarity);
      }
    }
    
    // Phase 2: Gravitational boost from nearby masses
    // Calculate field at this neighbor's location - higher mass = stronger pull
    const field = semanticMassRegistry.calculateFieldForce(neighbor.u, neighbor.v, 0.3);
    const gravityBoost = field.totalInfluence * GRAVITY_SCALE;
    
    // Combine: distance weight * (1 + signature boost) + gravity boost
    // Gravity is ADDITIVE, not multiplicative
    const signatureBoost = hasSignature ? (1 + signatureSimilarity) : 1;
    const totalScore = (distanceWeight * signatureBoost) + gravityBoost;
    
    scores.push({
      neighbor,
      address,
      distanceWeight,
      signatureSimilarity,
      hasSignature,
      gravityBoost,
      totalScore
    });
  }
  
  // Apply softmax to get probabilities
  const maxScore = Math.max(...scores.map(s => s.totalScore));
  const expScores = scores.map(s => Math.exp(s.totalScore - maxScore)); // Subtract max for numerical stability
  const sumExp = expScores.reduce((a, b) => a + b, 0);
  
  const distribution: AddressProbability[] = scores.map((s, i) => ({
    address: s.address,
    probability: expScores[i] / sumExp,
    u: s.neighbor.u,
    v: s.neighbor.v,
    hilbert: s.neighbor.hilbert,
    hasSignature: s.hasSignature,
    signatureSimilarity: s.hasSignature ? s.signatureSimilarity : undefined,
    distanceWeight: s.distanceWeight,
    gravityBoost: s.gravityBoost
  }));
  
  // Sort by probability (highest first)
  distribution.sort((a, b) => b.probability - a.probability);
  
  // Compute entropy
  const entropy = computeNeighborhoodEntropy(distribution.map(d => d.probability));
  
  return {
    center: { u: centralU, v: centralV, address: centerBabel.short },
    distribution,
    entropy,
    totalWithSignatures: signaturesFound,
    topAddress: distribution[0].address,
    topProbability: distribution[0].probability
  };
}

/**
 * Dot product of two vectors
 */
function dotProduct(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

/**
 * Get soft navigation result for a query's gene activations.
 * Combines with recursive dialogue to get real coordinates.
 */
export async function softNavigate(
  query: string,
  options: { topK?: number; verbose?: boolean } = {}
): Promise<ProbabilityDistribution | null> {
  const { topK = 15, verbose = false } = options;
  
  try {
    // Import recursive dialogue to get gene activations and coordinates
    const { recursiveDialogue } = await import('../dialogue/recursive-dialogue');
    
    const result = await recursiveDialogue(query, { maxPasses: 5, verbose });
    
    if (!result.passes || result.passes.length === 0) {
      return null;
    }
    
    // Get final pass coordinates
    const lastPass = result.passes[result.passes.length - 1];
    const u = lastPass.babelCoord?.u || 2.0;
    const v = lastPass.babelCoord?.v || 1.0;
    
    // Extract gene activations from workspace state
    // The semantic workspace produces a 22-dim state vector
    const geneActivations = new Float32Array(22);
    
    // If we have pool activations, use them (cast to any for optional property)
    const passAny = lastPass as any;
    if (passAny.poolBreakdown) {
      const pools = ['SENSORY', 'CRITIC', 'INTEGRATOR', 'VALIDATOR', 'MEMORY', 'RELAY', 'OUTPUT'];
      pools.forEach((pool, i) => {
        if (i < 22) {
          geneActivations[i] = passAny.poolBreakdown[pool] || 0;
        }
      });
      // Fill remaining with small random for diversity
      for (let i = pools.length; i < 22; i++) {
        geneActivations[i] = Math.random() * 0.1;
      }
    }
    
    return computeNeighborhoodProbabilities(geneActivations, u, v, topK);
  } catch (err) {
    console.error('Soft navigation error:', err);
    return null;
  }
}

/**
 * Quick test function for Step 2 verification
 */
export function testSoftNavigation(u: number, v: number): ProbabilityDistribution {
  // Create mock gene activations (22-dim)
  const geneActivations = new Float32Array(22);
  for (let i = 0; i < 22; i++) {
    geneActivations[i] = Math.random() * 0.5 + 0.25; // Random 0.25-0.75
  }
  
  return computeNeighborhoodProbabilities(geneActivations, u, v);
}
