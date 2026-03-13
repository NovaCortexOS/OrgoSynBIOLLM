/**
 * CHR9 SENSORY SUBSYSTEM
 * 
 * Input → Manifold Coordinate transformation pipeline.
 * Converts raw user input into precise (u, v, w) coordinates for navigation.
 * 
 * Pipeline: Raw Input → SENSORY_PARSE → TOKEN_EMBED → COORD_GENERATE → Query Coordinate
 * 
 * @version 1.1
 * @authority TGA1 (Michael)
 */

import type { ManifoldCoordinate } from '../types';

// =============================================================================
// TYPES
// =============================================================================

export interface SensoryToken {
  id: string;
  content: string;
  salience: number;
  embedding?: number[];
  position: number;
}

export interface SensoryOutput {
  tokens: SensoryToken[];
  queryCoordinate: ManifoldCoordinate;
  parseTime: number;
  embedTime: number;
  coordTime: number;
  totalTime: number;
  inputLength: number;
}

export interface EmbeddingConfig {
  dimensions: 3;
  normalizationFactor: number;
  salienceDecayRate: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const DEFAULT_CONFIG: EmbeddingConfig = {
  dimensions: 3,
  normalizationFactor: 100,
  salienceDecayRate: 0.1
};

// Stop words to filter out (low information content)
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'shall', 'can', 'of', 'at', 'by', 'for', 'with',
  'about', 'to', 'from', 'in', 'on', 'and', 'or', 'but', 'if', 'then', 'else'
]);

// =============================================================================
// GENE_SENSORY_PARSE - Tokenization
// =============================================================================

/**
 * GENE_SENSORY_PARSE implementation
 * Tokenizes raw input into semantic chunks with salience weighting.
 * 
 * Earlier tokens have higher salience (primacy effect).
 * Stop words are filtered to reduce noise.
 */
export function sensoryParse(rawInput: string): SensoryToken[] {
  if (!rawInput || typeof rawInput !== 'string') {
    return [];
  }
  
  // Normalize and tokenize
  const normalized = rawInput
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  if (normalized.length === 0) {
    return [];
  }
  
  const words = normalized.split(' ');
  const tokens: SensoryToken[] = [];
  let position = 0;
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    
    // Skip very short words and stop words
    if (word.length <= 1 || STOP_WORDS.has(word)) {
      continue;
    }
    
    // Salience decays with position (primacy effect)
    const baseSalience = 1.0 / (1 + position * DEFAULT_CONFIG.salienceDecayRate);
    
    // Longer words get slight salience boost (more information content)
    const lengthBonus = Math.min(word.length / 10, 0.2);
    
    tokens.push({
      id: `tok_${position}`,
      content: word,
      salience: Math.min(1.0, baseSalience + lengthBonus),
      position
    });
    
    position++;
  }
  
  return tokens;
}

// =============================================================================
// GENE_TOKEN_EMBED - Manifold Projection
// =============================================================================

/**
 * Simple hash function for deterministic embedding
 */
function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * GENE_TOKEN_EMBED implementation
 * Projects tokens into initial manifold neighborhood using hash-based embedding.
 * 
 * Each token gets a deterministic 3D embedding based on its content.
 * Same content → same embedding (reproducibility).
 */
export function tokenEmbed(tokens: SensoryToken[]): SensoryToken[] {
  return tokens.map(token => {
    const hash = simpleHash(token.content);
    const norm = DEFAULT_CONFIG.normalizationFactor;
    
    // Distribute hash bits across three dimensions
    const embedding = [
      (hash % norm) / norm,                    // u component
      ((hash >> 8) % norm) / norm,             // v component
      ((hash >> 16) % norm) / norm             // w component
    ];
    
    return { ...token, embedding };
  });
}

// =============================================================================
// GENE_COORD_GENERATE - Final Coordinate Computation
// =============================================================================

/**
 * GENE_COORD_GENERATE implementation
 * Produces final (u, v, w) Babel coordinates from embedded tokens.
 * 
 * Uses salience-weighted centroid algorithm:
 * Truth as a geometric center of meaning.
 */
export function coordGenerate(embeddedTokens: SensoryToken[]): ManifoldCoordinate {
  if (embeddedTokens.length === 0) {
    // Default to manifold center when no input
    return { u: 0.5, v: 0.5, w: 0.5 };
  }
  
  let totalWeight = 0;
  let u = 0, v = 0, w = 0;
  
  for (const token of embeddedTokens) {
    if (token.embedding && token.embedding.length >= 3) {
      const weight = token.salience;
      totalWeight += weight;
      u += token.embedding[0] * weight;
      v += token.embedding[1] * weight;
      w += token.embedding[2] * weight;
    }
  }
  
  if (totalWeight === 0) {
    return { u: 0.5, v: 0.5, w: 0.5 };
  }
  
  return {
    u: u / totalWeight,
    v: v / totalWeight,
    w: w / totalWeight
  };
}

// =============================================================================
// SENSORY FILTER
// =============================================================================

/**
 * GENE_ATTENTION_FILTER implementation
 * Removes semantic noise before coordinate projection.
 * Returns cleaned token list for downstream processing.
 */
export function applySensoryFilter(
  tokens: SensoryToken[], 
  salienceThreshold: number = 0.2
): SensoryToken[] {
  return tokens.filter(t => t.salience >= salienceThreshold);
}

// =============================================================================
// FULL SENSORY PIPELINE
// =============================================================================

/**
 * Full sensory pipeline - transforms raw input to manifold coordinate.
 * 
 * This is the main entry point for CHR9 processing.
 * Wire this into harness/stages/helicase.ts for TGA1 input mapping.
 */
export function processSensoryInput(rawInput: string): SensoryOutput {
  const startTime = Date.now();
  
  // Stage 1: Parse
  const t1 = Date.now();
  const tokens = sensoryParse(rawInput);
  const parseTime = Date.now() - t1;
  
  // Stage 2: Embed
  const t2 = Date.now();
  const embeddedTokens = tokenEmbed(tokens);
  const embedTime = Date.now() - t2;
  
  // Stage 3: Generate coordinate
  const t3 = Date.now();
  const queryCoordinate = coordGenerate(embeddedTokens);
  const coordTime = Date.now() - t3;
  
  const totalTime = Date.now() - startTime;
  
  return {
    tokens: embeddedTokens,
    queryCoordinate,
    parseTime,
    embedTime,
    coordTime,
    totalTime,
    inputLength: rawInput.length
  };
}

// =============================================================================
// TELEMETRY HELPERS
// =============================================================================

export interface SensoryTelemetry {
  inputHash: number;
  tokenCount: number;
  avgSalience: number;
  queryCoordinate: ManifoldCoordinate;
  processingTimeMs: number;
}

/**
 * Generate telemetry packet for sensory processing
 */
export function getSensoryTelemetry(output: SensoryOutput): SensoryTelemetry {
  const avgSalience = output.tokens.length > 0
    ? output.tokens.reduce((sum, t) => sum + t.salience, 0) / output.tokens.length
    : 0;
  
  return {
    inputHash: simpleHash(output.tokens.map(t => t.content).join('|')),
    tokenCount: output.tokens.length,
    avgSalience,
    queryCoordinate: output.queryCoordinate,
    processingTimeMs: output.totalTime
  };
}
