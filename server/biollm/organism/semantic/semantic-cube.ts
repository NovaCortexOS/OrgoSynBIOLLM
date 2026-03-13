/**
 * Semantic Cube - The Conceptual Manifold
 * 
 * Three axes of meaning:
 * - Coherence (C): Internal consistency [0, 1]
 * - Truth (T): Factual alignment [0, 1]
 * - Causality (A): Causal consistency [0, 1]
 * 
 * Maps directly to cube invariants:
 * - Coherence ↔ Twist parity
 * - Truth ↔ Flip parity
 * - Causality ↔ Permutation parity
 */

import { ManifoldCoordinate } from '../chr12/spatial-state';

/**
 * A point in semantic space
 */
export interface SemanticCoordinate {
  coherence: number;  // C-axis [0, 1]
  truth: number;      // T-axis [0, 1]
  causality: number;  // A-axis [0, 1]
}

/**
 * A concept with semantic coordinates and content
 */
export interface Concept {
  id: string;
  content: string;
  coordinate: SemanticCoordinate;
  confidence: number;  // [0, 1]
  timestamp: number;   // Tick when created
}

/**
 * Helper: Clamp value to range
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Create a semantic coordinate
 */
export function createSemanticCoordinate(
  coherence: number,
  truth: number,
  causality: number
): SemanticCoordinate {
  return {
    coherence: clamp(coherence, 0, 1),
    truth: clamp(truth, 0, 1),
    causality: clamp(causality, 0, 1)
  };
}

/**
 * Convert semantic coordinate to manifold coordinate
 * Maps [0, 1] semantic space to [-1, 1] manifold space
 */
export function semanticToManifold(semantic: SemanticCoordinate): ManifoldCoordinate {
  return {
    u: semantic.coherence * 2 - 1,   // [0,1] → [-1,1]
    v: semantic.truth * 2 - 1,
    w: semantic.causality * 2 - 1
  };
}

/**
 * Convert manifold coordinate to semantic coordinate
 * Maps [-1, 1] manifold space to [0, 1] semantic space
 */
export function manifoldToSemantic(manifold: ManifoldCoordinate): SemanticCoordinate {
  return {
    coherence: clamp((manifold.u + 1) / 2, 0, 1),
    truth: clamp((manifold.v + 1) / 2, 0, 1),
    causality: clamp((manifold.w + 1) / 2, 0, 1)
  };
}

/**
 * Euclidean distance between two semantic coordinates
 */
export function semanticDistance(a: SemanticCoordinate, b: SemanticCoordinate): number {
  return Math.sqrt(
    Math.pow(a.coherence - b.coherence, 2) +
    Math.pow(a.truth - b.truth, 2) +
    Math.pow(a.causality - b.causality, 2)
  );
}

/**
 * Compute semantic quality score
 * Higher coherence, truth, and causality = higher quality
 */
export function semanticQuality(coord: SemanticCoordinate): number {
  return 0.3 * coord.coherence + 0.4 * coord.truth + 0.3 * coord.causality;
}

/**
 * Check if coordinate is in valid semantic space
 */
export function isValidSemantic(coord: SemanticCoordinate): boolean {
  return (
    coord.coherence >= 0 && coord.coherence <= 1 &&
    coord.truth >= 0 && coord.truth <= 1 &&
    coord.causality >= 0 && coord.causality <= 1
  );
}

/**
 * Create a concept
 */
export function createConcept(
  id: string,
  content: string,
  coordinate: SemanticCoordinate,
  confidence: number,
  timestamp: number
): Concept {
  return {
    id,
    content,
    coordinate,
    confidence: clamp(confidence, 0, 1),
    timestamp
  };
}

/**
 * Semantic origin (neutral concept)
 */
export const SEMANTIC_ORIGIN: SemanticCoordinate = {
  coherence: 0.5,
  truth: 0.5,
  causality: 0.5
};

/**
 * Semantic ideal (perfect concept)
 */
export const SEMANTIC_IDEAL: SemanticCoordinate = {
  coherence: 1.0,
  truth: 1.0,
  causality: 1.0
};

/**
 * Encode semantic coordinate to string
 */
export function encodeSemanticCoordinate(coord: SemanticCoordinate): string {
  return `S[${coord.coherence.toFixed(4)},${coord.truth.toFixed(4)},${coord.causality.toFixed(4)}]`;
}

/**
 * Interpolate between two semantic coordinates
 */
export function interpolateSemantic(
  a: SemanticCoordinate,
  b: SemanticCoordinate,
  t: number
): SemanticCoordinate {
  const clamped_t = clamp(t, 0, 1);
  return {
    coherence: a.coherence + (b.coherence - a.coherence) * clamped_t,
    truth: a.truth + (b.truth - a.truth) * clamped_t,
    causality: a.causality + (b.causality - a.causality) * clamped_t
  };
}

/**
 * Compute dot product of two semantic coordinates
 */
export function semanticDot(a: SemanticCoordinate, b: SemanticCoordinate): number {
  return a.coherence * b.coherence + a.truth * b.truth + a.causality * b.causality;
}

/**
 * Compute magnitude of semantic coordinate from origin
 */
export function semanticMagnitude(coord: SemanticCoordinate): number {
  return Math.sqrt(
    coord.coherence * coord.coherence +
    coord.truth * coord.truth +
    coord.causality * coord.causality
  );
}
