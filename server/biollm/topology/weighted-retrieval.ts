/**
 * WEIGHTED TEMPLATE RETRIEVAL - Step 3 (Option B)
 * 
 * Uses probability cloud to retrieve templates with neighbor logging.
 * Primary response from center address, with visibility into what neighbors had.
 * 
 * Phase 1: Log-only mode (doesn't change response behavior, just shows the cloud)
 */

import { computeNeighborhoodProbabilities, ProbabilityDistribution, AddressProbability } from './soft-navigation';
import { EmbeddingCache } from '../decoder/embedding_cache';
import { logNavigation } from './navigation-telemetry';

// Shared cache reference
let embeddingCache: EmbeddingCache | null = null;

export function setEmbeddingCache(cache: EmbeddingCache): void {
  embeddingCache = cache;
}

export interface NeighborContribution {
  address: string;
  probability: number;
  hasContent: boolean;
  content?: string;
  arcPhase?: string;
}

export interface WeightedRetrievalResult {
  response: string | null;
  centerAddress: string;
  centerProbability: number;
  centerCoordinates: { u: number; v: number };
  neighborContributions: NeighborContribution[];
  totalWithContent: number;
  probabilityMassWithContent: number;
  entropy: number;
}

/**
 * Retrieve template using probability cloud with neighbor logging.
 * Option B: Returns primary response, logs neighbor contributions.
 * 
 * @param geneActivations - Current gene activation pattern
 * @param centerU - Center u coordinate
 * @param centerV - Center v coordinate
 * @param probabilityThreshold - Minimum probability to log (default 0.05)
 */
export function weightedRetrieve(
  geneActivations: Float32Array,
  centerU: number,
  centerV: number,
  probabilityThreshold: number = 0.05
): WeightedRetrievalResult {
  // Get probability distribution
  const distribution = computeNeighborhoodProbabilities(
    geneActivations,
    centerU,
    centerV,
    15  // topK
  );
  
  const neighborContributions: NeighborContribution[] = [];
  let primaryResponse: string | null = null;
  let totalWithContent = 0;
  let probabilityMassWithContent = 0;
  
  // Check each address for content
  for (const addr of distribution.distribution) {
    // Only log neighbors above threshold
    if (addr.probability < probabilityThreshold) continue;
    
    let hasContent = false;
    let content: string | undefined;
    let arcPhase: string | undefined;
    
    // Check if this address has cached content
    if (embeddingCache) {
      const cached = embeddingCache.get(addr.address);
      if (cached) {
        hasContent = true;
        content = cached.response;
        arcPhase = cached.arcPhase;
        totalWithContent++;
        probabilityMassWithContent += addr.probability;
        
        // First content found = primary response (highest probability first)
        if (primaryResponse === null) {
          primaryResponse = cached.response;
        }
      }
    }
    
    neighborContributions.push({
      address: addr.address,
      probability: addr.probability,
      hasContent,
      content: hasContent ? content : undefined,
      arcPhase: hasContent ? arcPhase : undefined
    });
  }
  
  return {
    response: primaryResponse,
    centerAddress: distribution.center.address,
    centerProbability: distribution.topProbability,
    centerCoordinates: { u: centerU, v: centerV },
    neighborContributions,
    totalWithContent,
    probabilityMassWithContent,
    entropy: distribution.entropy
  };
}

/**
 * Weighted retrieve with telemetry logging.
 */
export function weightedRetrieveWithLogging(
  query: string,
  geneActivations: Float32Array,
  centerU: number,
  centerV: number,
  probabilityThreshold: number = 0.05
): WeightedRetrievalResult {
  const result = weightedRetrieve(geneActivations, centerU, centerV, probabilityThreshold);
  
  // Log to telemetry
  logNavigation(
    query,
    result.centerAddress,
    centerU,
    centerV,
    result.centerProbability,
    result.entropy,
    result.neighborContributions
  );
  
  return result;
}

/**
 * Full weighted retrieval from a query string.
 * Runs recursive dialogue to get coordinates, then retrieves.
 */
export async function weightedRetrieveFromQuery(
  query: string,
  options: { verbose?: boolean } = {}
): Promise<WeightedRetrievalResult | null> {
  const { verbose = false } = options;
  
  try {
    // Import recursive dialogue to get coordinates
    const { recursiveDialogue } = await import('../dialogue/recursive-dialogue');
    
    const result = await recursiveDialogue(query, { maxPasses: 5, verbose });
    
    if (!result.passes || result.passes.length === 0) {
      return null;
    }
    
    // Get final pass coordinates
    const lastPass = result.passes[result.passes.length - 1];
    const u = lastPass.babelCoord?.u || 2.0;
    const v = lastPass.babelCoord?.v || 1.0;
    
    // Build gene activations from pool breakdown
    const geneActivations = new Float32Array(22);
    const passAny = lastPass as any;
    if (passAny.poolBreakdown) {
      const pools = ['SENSORY', 'CRITIC', 'INTEGRATOR', 'VALIDATOR', 'MEMORY', 'RELAY', 'OUTPUT'];
      pools.forEach((pool, i) => {
        if (i < 22) {
          geneActivations[i] = passAny.poolBreakdown[pool] || 0;
        }
      });
      for (let i = pools.length; i < 22; i++) {
        geneActivations[i] = Math.random() * 0.1;
      }
    } else {
      // Fallback: use small random activations
      for (let i = 0; i < 22; i++) {
        geneActivations[i] = Math.random() * 0.5 + 0.25;
      }
    }
    
    return weightedRetrieveWithLogging(query, geneActivations, u, v);
  } catch (err) {
    console.error('Weighted retrieval error:', err);
    return null;
  }
}

/**
 * Get summary statistics for weighted retrieval diagnostics.
 */
export function getRetrievalStats(result: WeightedRetrievalResult): {
  hasResponse: boolean;
  coveragePercent: number;
  neighborsAboveThreshold: number;
  neighborsWithContent: number;
  entropyLevel: string;
} {
  const coveragePercent = result.probabilityMassWithContent * 100;
  const entropyLevel = result.entropy < 2.0 ? 'focused' :
                       result.entropy < 3.5 ? 'balanced' : 'diffuse';
  
  return {
    hasResponse: result.response !== null,
    coveragePercent,
    neighborsAboveThreshold: result.neighborContributions.length,
    neighborsWithContent: result.totalWithContent,
    entropyLevel
  };
}
