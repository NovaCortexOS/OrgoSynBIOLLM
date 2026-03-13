/**
 * HIERARCHICAL PROBABILISTIC BABEL ADDRESSING
 * 
 * Extends the flat 256×256 grid into a hierarchical structure:
 * Hexagon → Wall → Shelf → Volume → Page
 * 
 * Each level can have a probability distribution, enabling:
 * - Fuzzy navigation (approximate matches)
 * - Semantic similarity = address overlap
 * - Uncertainty quantification (entropy)
 * - Multi-resolution queries
 */

import { computeQueryEmbedding, computeGeneModulation, GENE_EMBEDDINGS } from '../chromosome/gene-embeddings';

// Babel-style alphabet (lowercase + digits, no confusing chars)
const BABEL_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const BASE = BABEL_ALPHABET.length; // 36

// ============================================
// HIERARCHICAL ADDRESS STRUCTURE
// ============================================

export interface HierarchicalAddress {
  // Level 1: Hexagon (coarse region) - 36×36 = 1296 hexagons
  hexagon: string;        // e.g., "3k"
  hexagonCoord: { row: number; col: number };
  
  // Level 2: Wall (1-4, like cardinal directions)
  wall: number;           // 1-4
  
  // Level 3: Shelf (within wall) - 36 shelves per wall
  shelf: string;          // e.g., "r"
  
  // Level 4: Volume (book on shelf) - 36×36 = 1296 volumes
  volume: string;         // e.g., "gz"
  
  // Level 5: Page (within volume) - 410 pages per volume (Babel standard)
  page: number;           // 1-410
  
  // Full hierarchical string
  full: string;           // "hex:3k-wall:2-shelf:r-vol:gz-page:42"
  
  // Original flat address for compatibility
  flatAddress: string;    // "197rgz"
  
  // Original coordinates
  coordinates: { u: number; v: number };
}

// ============================================
// PROBABILISTIC ADDRESS DISTRIBUTION
// ============================================

export interface AddressProbability {
  address: string;
  hierarchical: HierarchicalAddress;
  probability: number;
  distance: number;  // semantic distance from query center
}

export interface ProbabilisticAddress {
  // Primary (most likely) address
  primary: HierarchicalAddress;
  primaryProbability: number;
  
  // Top-k addresses with probabilities
  distribution: AddressProbability[];
  
  // Probability mass at each hierarchical level
  hexagonDistribution: Map<string, number>;
  wallDistribution: Map<number, number>;
  shelfDistribution: Map<string, number>;
  
  // Uncertainty metrics
  entropy: number;           // Higher = more uncertain
  concentration: number;     // Higher = more focused
  
  // Semantic cloud metrics
  cloudRadius: number;       // Spread of probability mass
  cloudCenter: { u: number; v: number };
}

// ============================================
// HIERARCHICAL ENCODING
// ============================================

/**
 * Encode (u,v) coordinates into hierarchical Babel address
 */
export function encodeHierarchical(u: number, v: number): HierarchicalAddress {
  // Normalize to [0, 1] range (assuming u,v typically in [0, 4])
  const normU = Math.max(0, Math.min(1, u / 4));
  const normV = Math.max(0, Math.min(1, v / 4));
  
  // Level 1: Hexagon (36×36 grid)
  const hexRow = Math.floor(normU * 36);
  const hexCol = Math.floor(normV * 36);
  const hexagon = BABEL_ALPHABET[hexRow % 36] + BABEL_ALPHABET[hexCol % 36];
  
  // Remainder after hexagon
  const remU1 = (normU * 36) - hexRow;
  const remV1 = (normV * 36) - hexCol;
  
  // Level 2: Wall (4 quadrants within hexagon)
  const wallRow = Math.floor(remU1 * 2);
  const wallCol = Math.floor(remV1 * 2);
  const wall = wallRow * 2 + wallCol + 1;  // 1-4
  
  // Remainder after wall
  const remU2 = (remU1 * 2) - wallRow;
  const remV2 = (remV1 * 2) - wallCol;
  
  // Level 3: Shelf (36 shelves within wall)
  const shelfIdx = Math.floor(remU2 * 36);
  const shelf = BABEL_ALPHABET[shelfIdx % 36];
  
  // Remainder after shelf
  const remU3 = (remU2 * 36) - shelfIdx;
  
  // Level 4: Volume (36×36 within shelf)
  const volRow = Math.floor(remU3 * 36);
  const volCol = Math.floor(remV2 * 36);
  const volume = BABEL_ALPHABET[volRow % 36] + BABEL_ALPHABET[volCol % 36];
  
  // Remainder after volume
  const remU4 = (remU3 * 36) - volRow;
  const remV4 = (remV2 * 36) - volCol;
  
  // Level 5: Page (410 pages, Babel standard)
  const page = Math.floor(remU4 * 410) + 1;  // 1-410
  
  // Flat address (for compatibility)
  const flatAddress = encodeFlat(u, v);
  
  return {
    hexagon,
    hexagonCoord: { row: hexRow, col: hexCol },
    wall,
    shelf,
    volume,
    page,
    full: `hex:${hexagon}-wall:${wall}-shelf:${shelf}-vol:${volume}-page:${page}`,
    flatAddress,
    coordinates: { u, v }
  };
}

/**
 * Simple flat address encoding (existing format)
 */
function encodeFlat(u: number, v: number): string {
  const normU = Math.max(0, Math.min(1, u / 4));
  const normV = Math.max(0, Math.min(1, v / 4));
  
  const gridU = Math.floor(normU * 256);
  const gridV = Math.floor(normV * 256);
  const combined = gridU * 256 + gridV;
  
  let address = '';
  let value = combined;
  for (let i = 0; i < 6; i++) {
    address = BABEL_ALPHABET[value % 36] + address;
    value = Math.floor(value / 36);
  }
  
  return address;
}

// ============================================
// PROBABILISTIC DISTRIBUTION
// ============================================

/**
 * Compute probability distribution over addresses for a query
 * Creates a "semantic cloud" around the primary address
 */
export function computeAddressDistribution(
  query: string,
  numSamples: number = 16
): ProbabilisticAddress {
  
  const queryEmbed = computeQueryEmbedding(query);
  
  // Compute gene activations
  const geneActivations = new Float32Array(46);
  let totalActivation = 0;
  for (let i = 0; i < 46; i++) {
    geneActivations[i] = computeGeneModulation(queryEmbed, i);
    totalActivation += geneActivations[i];
  }
  
  // Compute primary (u,v) from gene activations
  const { u: primaryU, v: primaryV } = computeCoordinatesFromGenes(geneActivations);
  const primary = encodeHierarchical(primaryU, primaryV);
  
  // Sample nearby addresses to build probability cloud
  const distribution: AddressProbability[] = [];
  const hexagonCounts = new Map<string, number>();
  const wallCounts = new Map<number, number>();
  const shelfCounts = new Map<string, number>();
  
  // Add primary address
  distribution.push({
    address: primary.flatAddress,
    hierarchical: primary,
    probability: 0,  // Will be computed
    distance: 0
  });
  hexagonCounts.set(primary.hexagon, 1);
  wallCounts.set(primary.wall, 1);
  shelfCounts.set(primary.shelf, 1);
  
  // Sample perturbations to explore the probability cloud
  const perturbations: Array<{ du: number; dv: number }> = [];
  const radius = 0.15;  // Sampling radius
  
  for (let i = 0; i < numSamples; i++) {
    const angle = (2 * Math.PI * i) / numSamples;
    const r = radius * (0.5 + 0.5 * Math.random());
    perturbations.push({
      du: r * Math.cos(angle),
      dv: r * Math.sin(angle)
    });
  }
  
  // Compute probability for each sample
  let totalWeight = 1.0;  // Primary gets weight 1
  
  for (const { du, dv } of perturbations) {
    const sampleU = primaryU + du;
    const sampleV = primaryV + dv;
    const sampleAddr = encodeHierarchical(sampleU, sampleV);
    
    // Weight based on distance (Gaussian falloff)
    const dist = Math.sqrt(du * du + dv * dv);
    const weight = Math.exp(-dist * dist / (2 * 0.05 * 0.05));
    
    // Check if this is a new address
    const existing = distribution.find(d => d.address === sampleAddr.flatAddress);
    if (existing) {
      existing.probability += weight;
    } else {
      distribution.push({
        address: sampleAddr.flatAddress,
        hierarchical: sampleAddr,
        probability: weight,
        distance: dist
      });
    }
    
    // Count hierarchical components
    hexagonCounts.set(sampleAddr.hexagon, (hexagonCounts.get(sampleAddr.hexagon) || 0) + 1);
    wallCounts.set(sampleAddr.wall, (wallCounts.get(sampleAddr.wall) || 0) + 1);
    shelfCounts.set(sampleAddr.shelf, (shelfCounts.get(sampleAddr.shelf) || 0) + 1);
    
    totalWeight += weight;
  }
  
  // Normalize probabilities
  for (const d of distribution) {
    d.probability = d.probability / totalWeight;
  }
  
  // Sort by probability
  distribution.sort((a, b) => b.probability - a.probability);
  
  // Convert counts to probabilities
  const hexagonDistribution = new Map<string, number>();
  const totalHex = Array.from(hexagonCounts.values()).reduce((a, b) => a + b, 0);
  Array.from(hexagonCounts.entries()).forEach(([hex, count]) => {
    hexagonDistribution.set(hex, count / totalHex);
  });
  
  const wallDistribution = new Map<number, number>();
  const totalWall = Array.from(wallCounts.values()).reduce((a, b) => a + b, 0);
  Array.from(wallCounts.entries()).forEach(([wall, count]) => {
    wallDistribution.set(wall, count / totalWall);
  });
  
  const shelfDistribution = new Map<string, number>();
  const totalShelf = Array.from(shelfCounts.values()).reduce((a, b) => a + b, 0);
  Array.from(shelfCounts.entries()).forEach(([shelf, count]) => {
    shelfDistribution.set(shelf, count / totalShelf);
  });
  
  // Compute entropy
  let entropy = 0;
  for (const d of distribution) {
    if (d.probability > 0) {
      entropy -= d.probability * Math.log2(d.probability);
    }
  }
  
  // Concentration = 1 / entropy (higher = more focused)
  const concentration = entropy > 0 ? 1 / entropy : 10;
  
  // Cloud radius = weighted average distance
  let cloudRadius = 0;
  for (const d of distribution) {
    cloudRadius += d.distance * d.probability;
  }
  
  return {
    primary,
    primaryProbability: distribution[0]?.probability || 1,
    distribution: distribution.slice(0, 10),  // Top 10
    hexagonDistribution,
    wallDistribution,
    shelfDistribution,
    entropy,
    concentration,
    cloudRadius,
    cloudCenter: { u: primaryU, v: primaryV }
  };
}

/**
 * Compute (u,v) coordinates from gene activations
 */
function computeCoordinatesFromGenes(geneActivations: Float32Array): { u: number; v: number } {
  // Domain biases from gene activations
  let mathBias = 0, neuroBias = 0;
  for (let i = 0; i < 15; i++) {
    mathBias += geneActivations[i];
  }
  for (let i = 15; i < 30; i++) {
    neuroBias += geneActivations[i];
  }
  mathBias /= 15;
  neuroBias /= 15;
  
  // Compute weighted sum of gene embeddings
  let sumX = 0, sumY = 0;
  for (let i = 0; i < 46; i++) {
    const emb = GENE_EMBEDDINGS[i];
    if (emb) {
      sumX += emb[0] * geneActivations[i];
      sumY += emb[1] * geneActivations[i];
    }
  }
  
  // Normalize and apply domain biases
  const u = 2.0 + sumX * 0.5 + (mathBias - 1.0) * 0.5;
  const v = 1.0 + sumY * 0.5 + (neuroBias - 1.0) * 0.5;
  
  return { u, v };
}

// ============================================
// SEMANTIC SIMILARITY FROM ADDRESS OVERLAP
// ============================================

/**
 * Compute semantic similarity between two queries based on address overlap
 */
export function addressOverlapSimilarity(
  dist1: ProbabilisticAddress,
  dist2: ProbabilisticAddress
): number {
  // Compute overlap of probability distributions
  let overlap = 0;
  
  for (const d1 of dist1.distribution) {
    for (const d2 of dist2.distribution) {
      if (d1.address === d2.address) {
        overlap += Math.sqrt(d1.probability * d2.probability);
      }
    }
  }
  
  // Hexagon-level overlap
  let hexOverlap = 0;
  Array.from(dist1.hexagonDistribution.entries()).forEach(([hex, p1]) => {
    const p2 = dist2.hexagonDistribution.get(hex) || 0;
    hexOverlap += Math.sqrt(p1 * p2);
  });
  
  // Combine with weights
  return 0.6 * overlap + 0.4 * hexOverlap;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Format hierarchical address for display
 */
export function formatHierarchical(addr: HierarchicalAddress): string {
  return `Hexagon ${addr.hexagon.toUpperCase()} → Wall ${addr.wall} → Shelf ${addr.shelf.toUpperCase()} → Volume ${addr.volume.toUpperCase()} → Page ${addr.page}`;
}

/**
 * Get address depth description
 */
export function getAddressDepth(addr: HierarchicalAddress): {
  levels: number;
  totalSpace: number;
  position: string;
} {
  // Total addressable space at each level
  const hexSpace = 36 * 36;                    // 1,296
  const wallSpace = hexSpace * 4;               // 5,184
  const shelfSpace = wallSpace * 36;            // 186,624
  const volumeSpace = shelfSpace * 36 * 36;     // 241,864,704
  const pageSpace = volumeSpace * 410;          // 99,164,528,640 (~99 billion)
  
  return {
    levels: 5,
    totalSpace: pageSpace,
    position: `${addr.hexagon}:${addr.wall}:${addr.shelf}:${addr.volume}:${addr.page}`
  };
}

/**
 * Compute entropy of a probability distribution
 */
export function distributionEntropy(dist: ProbabilisticAddress): number {
  return dist.entropy;
}

/**
 * Get semantic cloud description
 */
export function describeSemanticCloud(dist: ProbabilisticAddress): string {
  const primaryProb = (dist.primaryProbability * 100).toFixed(1);
  const entropyDesc = dist.entropy < 1 ? 'focused' : dist.entropy < 2 ? 'moderate' : 'diffuse';
  const addressCount = dist.distribution.length;
  
  return `${entropyDesc} cloud (${primaryProb}% at primary, ${addressCount} addresses, entropy=${dist.entropy.toFixed(2)})`;
}
