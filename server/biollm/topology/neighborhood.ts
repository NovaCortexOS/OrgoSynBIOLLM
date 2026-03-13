/**
 * SOFT NEIGHBORHOOD NAVIGATION - Step 1
 * 
 * Computes Euclidean neighborhoods around a central (u,v) coordinate.
 * Returns nearby cells sorted by distance for probabilistic retrieval.
 * 
 * Phase 1: Pure neighborhood computation (no modification to existing systems)
 */

import { encodeBabelAddress } from './babel-address';

export interface NeighborCell {
  u: number;
  v: number;
  hilbert: number;
  distance: number;
}

/**
 * Get neighborhood of cells around a central coordinate.
 * Uses Euclidean distance in (u,v) space for semantic adjacency.
 * 
 * @param centralU - Central u coordinate
 * @param centralV - Central v coordinate  
 * @param radius - Search radius in grid steps (default 3 = 7x7 grid)
 * @param maxNeighbors - Maximum neighbors to return (default 15)
 * @returns Array of neighbor cells sorted by distance from center
 */
export function getNeighborhood(
  centralU: number,
  centralV: number,
  radius: number = 3,
  maxNeighbors: number = 15
): NeighborCell[] {
  const neighbors: NeighborCell[] = [];
  
  // Grid step size (256x256 grid in u,v space of ~4x4)
  // Each step is 1/64 of the coordinate space
  const step = 4 / 256;  // ~0.0156
  
  // Generate candidate neighbors in a (2*radius+1) x (2*radius+1) grid
  for (let du = -radius; du <= radius; du++) {
    for (let dv = -radius; dv <= radius; dv++) {
      const u = centralU + (du * step);
      const v = centralV + (dv * step);
      
      // Bounds check (u,v typically in [0,4] range based on existing code)
      if (u < 0 || u > 4 || v < 0 || v > 4) {
        continue;
      }
      
      // Euclidean distance from center
      const distance = Math.sqrt(
        Math.pow(u - centralU, 2) + 
        Math.pow(v - centralV, 2)
      );
      
      // Get Hilbert index for this cell via encodeBabelAddress
      const babelAddr = encodeBabelAddress(u, v);
      
      neighbors.push({
        u,
        v,
        hilbert: babelAddr.hilbert,
        distance
      });
    }
  }
  
  // Sort by distance (closest first)
  neighbors.sort((a, b) => a.distance - b.distance);
  
  // Return top-k neighbors
  return neighbors.slice(0, maxNeighbors);
}

/**
 * Get neighborhood with probability weights based on distance.
 * Uses Gaussian falloff: closer = higher probability.
 * 
 * @param centralU - Central u coordinate
 * @param centralV - Central v coordinate
 * @param sigma - Standard deviation for Gaussian (default 0.05)
 * @returns Neighbors with probability weights (sum to 1.0)
 */
export function getWeightedNeighborhood(
  centralU: number,
  centralV: number,
  sigma: number = 0.05
): Array<NeighborCell & { probability: number }> {
  const neighbors = getNeighborhood(centralU, centralV);
  
  // Compute Gaussian weights
  const weights = neighbors.map(n => 
    Math.exp(-Math.pow(n.distance, 2) / (2 * Math.pow(sigma, 2)))
  );
  
  // Normalize to sum to 1.0 (softmax-like)
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  
  return neighbors.map((n, i) => ({
    ...n,
    probability: weights[i] / totalWeight
  }));
}

/**
 * Compute entropy of neighborhood probability distribution.
 * Lower entropy = more concentrated (precise query)
 * Higher entropy = more diffuse (ambiguous query)
 */
export function computeNeighborhoodEntropy(
  probabilities: number[]
): number {
  let entropy = 0;
  for (const p of probabilities) {
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  }
  return entropy;
}

/**
 * Check if two neighborhoods overlap (shared addresses).
 * Used to detect semantic similarity between queries.
 */
export function neighborhoodOverlap(
  neighborhood1: NeighborCell[],
  neighborhood2: NeighborCell[]
): {
  sharedCount: number;
  sharedHilberts: number[];
  overlapRatio: number;
} {
  const hilberts1 = new Set(neighborhood1.map(n => n.hilbert));
  const hilberts2 = new Set(neighborhood2.map(n => n.hilbert));
  
  const shared: number[] = [];
  Array.from(hilberts1).forEach(h => {
    if (hilberts2.has(h)) {
      shared.push(h);
    }
  });
  
  const allHilberts = [...Array.from(hilberts1), ...Array.from(hilberts2)];
  const totalUnique = new Set(allHilberts).size;
  
  return {
    sharedCount: shared.length,
    sharedHilberts: shared,
    overlapRatio: shared.length / totalUnique
  };
}
