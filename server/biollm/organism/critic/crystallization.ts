/**
 * Logic Protein Crystallization
 * Paths that repeatedly perform well become O(1) shortcuts
 * 
 * This is the formation of:
 * - Reflexes
 * - Intuitions
 * - Cached solutions
 * - Semantic memory
 */

import { ManifoldCoordinate } from '../chr12/spatial-state';

/**
 * A candidate for crystallization
 */
export interface ProteinCandidate {
  id: string;
  triggerRegion: ManifoldCoordinate;
  targetRegion: ManifoldCoordinate;
  path: ManifoldCoordinate[];
  successCount: number;
  failureCount: number;
  scores: number[];
  lastUpdated: number;  // Tick number
}

/**
 * A crystallized Logic Protein
 */
export interface LogicProtein {
  id: string;
  triggerRegion: ManifoldCoordinate;
  targetRegion: ManifoldCoordinate;
  cachedPath: ManifoldCoordinate[];
  averageScore: number;
  crystallizedAt: number;  // Tick number
  usageCount: number;
}

/**
 * Crystallization thresholds
 */
export interface CrystallizationConfig {
  minSuccessCount: number;      // Default 10
  minAverageScore: number;      // Default 0.85
  maxVariance: number;          // Default 0.1
  maxFailureRatio: number;      // Default 0.1
}

const DEFAULT_CRYSTALLIZATION_CONFIG: CrystallizationConfig = {
  minSuccessCount: 10,
  minAverageScore: 0.85,
  maxVariance: 0.1,
  maxFailureRatio: 0.1
};

/**
 * Compute average score from history
 */
export function computeAverageScore(scores: number[]): number {
  if (scores.length === 0) return 0;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

/**
 * Compute variance of scores
 */
export function computeScoreVariance(scores: number[]): number {
  if (scores.length < 2) return 0;
  
  const mean = computeAverageScore(scores);
  const squaredDiffs = scores.map(s => Math.pow(s - mean, 2));
  return squaredDiffs.reduce((a, b) => a + b, 0) / scores.length;
}

/**
 * Check if a candidate should crystallize into a Logic Protein
 */
export function shouldCrystallize(
  candidate: ProteinCandidate,
  config: CrystallizationConfig = DEFAULT_CRYSTALLIZATION_CONFIG
): boolean {
  // Must have enough successful traversals
  if (candidate.successCount < config.minSuccessCount) {
    return false;
  }
  
  // Failure ratio must be low
  const totalAttempts = candidate.successCount + candidate.failureCount;
  const failureRatio = candidate.failureCount / totalAttempts;
  if (failureRatio > config.maxFailureRatio) {
    return false;
  }
  
  // Average score must be high
  const averageScore = computeAverageScore(candidate.scores);
  if (averageScore < config.minAverageScore) {
    return false;
  }
  
  // Variance must be low (consistent performance)
  const variance = computeScoreVariance(candidate.scores);
  if (variance > config.maxVariance) {
    return false;
  }
  
  return true;
}

/**
 * Crystallize a candidate into a Logic Protein
 */
export function crystallize(
  candidate: ProteinCandidate,
  currentTick: number
): LogicProtein {
  return {
    id: `protein_${candidate.id}`,
    triggerRegion: candidate.triggerRegion,
    targetRegion: candidate.targetRegion,
    cachedPath: [...candidate.path],
    averageScore: computeAverageScore(candidate.scores),
    crystallizedAt: currentTick,
    usageCount: 0
  };
}

/**
 * Check if a coordinate is within a trigger region
 */
export function isInTriggerRegion(
  coord: ManifoldCoordinate,
  trigger: ManifoldCoordinate,
  radius: number = 0.1
): boolean {
  const distance = Math.sqrt(
    Math.pow(coord.u - trigger.u, 2) +
    Math.pow(coord.v - trigger.v, 2) +
    Math.pow(coord.w - trigger.w, 2)
  );
  return distance <= radius;
}

/**
 * Create a new protein candidate
 */
export function createCandidate(
  id: string,
  triggerRegion: ManifoldCoordinate,
  targetRegion: ManifoldCoordinate,
  path: ManifoldCoordinate[],
  initialScore: number,
  currentTick: number
): ProteinCandidate {
  return {
    id,
    triggerRegion,
    targetRegion,
    path: [...path],
    successCount: 1,
    failureCount: 0,
    scores: [initialScore],
    lastUpdated: currentTick
  };
}

/**
 * Update a candidate with a new traversal result
 */
export function updateCandidate(
  candidate: ProteinCandidate,
  success: boolean,
  score: number,
  currentTick: number
): ProteinCandidate {
  return {
    ...candidate,
    successCount: success ? candidate.successCount + 1 : candidate.successCount,
    failureCount: success ? candidate.failureCount : candidate.failureCount + 1,
    scores: success ? [...candidate.scores, score] : candidate.scores,
    lastUpdated: currentTick
  };
}
