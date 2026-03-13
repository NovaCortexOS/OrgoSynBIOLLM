/**
 * Semantic Evaluation
 * Critic integration for semantic paths
 */

import { SemanticCoordinate, semanticDistance, semanticQuality, semanticToManifold } from './semantic-cube';
import { SemanticMoveName, moveSequenceCost } from './semantic-moves';
import { CriticResult, evaluatePath } from '../critic/path-critic';
import { OAMInput } from '../routing/tier-governor';

/**
 * Semantic path evaluation
 */
export interface SemanticPathEvaluation {
  overallScore: number;
  qualityGain: number;
  efficiency: number;
  distanceCovered: number;
  energyUsed: number;
  criticResult: CriticResult;
}

/**
 * Evaluate a semantic path
 */
export function evaluateSemanticPath(
  path: SemanticCoordinate[],
  moves: SemanticMoveName[],
  targetQuality: number = 1.0
): SemanticPathEvaluation {
  if (path.length < 2) {
    return {
      overallScore: 0,
      qualityGain: 0,
      efficiency: 0,
      distanceCovered: 0,
      energyUsed: 0,
      criticResult: {
        evaluation: { score: 0, efficiency: 0, directness: 0, stability: 0 },
        curvatureGradient: [],
        crystallizationCandidate: false
      }
    };
  }

  const startQuality = semanticQuality(path[0]);
  const endQuality = semanticQuality(path[path.length - 1]);
  const qualityGain = endQuality - startQuality;
  
  const distanceCovered = semanticDistance(path[0], path[path.length - 1]);
  const energyUsed = moveSequenceCost(moves);
  
  const efficiency = energyUsed > 0 ? distanceCovered / energyUsed : 0;
  
  const manifoldPath = path.map(semanticToManifold);
  const oamHistory: OAMInput[] = path.map(() => ({ l: 1, state: 'FLOWING' as const }));
  const criticResult = evaluatePath(manifoldPath, energyUsed, oamHistory, endQuality >= targetQuality);
  
  const qualityScore = Math.max(0, qualityGain) / targetQuality;
  const overallScore = 0.4 * qualityScore + 0.3 * efficiency + 0.3 * criticResult.evaluation.score;

  return {
    overallScore: Math.min(1, Math.max(0, overallScore)),
    qualityGain,
    efficiency,
    distanceCovered,
    energyUsed,
    criticResult
  };
}

/**
 * Compare two semantic paths
 */
export function compareSemanticPaths(
  path1: SemanticCoordinate[],
  moves1: SemanticMoveName[],
  path2: SemanticCoordinate[],
  moves2: SemanticMoveName[]
): { winner: 1 | 2 | 0; eval1: SemanticPathEvaluation; eval2: SemanticPathEvaluation } {
  const eval1 = evaluateSemanticPath(path1, moves1);
  const eval2 = evaluateSemanticPath(path2, moves2);
  
  let winner: 1 | 2 | 0 = 0;
  if (eval1.overallScore > eval2.overallScore + 0.01) {
    winner = 1;
  } else if (eval2.overallScore > eval1.overallScore + 0.01) {
    winner = 2;
  }
  
  return { winner, eval1, eval2 };
}

/**
 * Compute semantic path quality statistics
 */
export function computeSemanticStats(path: SemanticCoordinate[]): {
  minQuality: number;
  maxQuality: number;
  avgQuality: number;
  qualityVariance: number;
  monotonic: boolean;
} {
  if (path.length === 0) {
    return { minQuality: 0, maxQuality: 0, avgQuality: 0, qualityVariance: 0, monotonic: true };
  }
  
  const qualities = path.map(semanticQuality);
  const minQuality = Math.min(...qualities);
  const maxQuality = Math.max(...qualities);
  const avgQuality = qualities.reduce((a, b) => a + b, 0) / qualities.length;
  
  const variance = qualities.reduce((acc, q) => acc + Math.pow(q - avgQuality, 2), 0) / qualities.length;
  
  let monotonic = true;
  for (let i = 1; i < qualities.length; i++) {
    if (qualities[i] < qualities[i - 1] - 0.001) {
      monotonic = false;
      break;
    }
  }
  
  return { minQuality, maxQuality, avgQuality, qualityVariance: variance, monotonic };
}

/**
 * Check if path is crystallization candidate
 */
export function isCrystallizationCandidate(
  path: SemanticCoordinate[],
  moves: SemanticMoveName[],
  threshold: number = 0.85
): boolean {
  const evaluation = evaluateSemanticPath(path, moves);
  return evaluation.overallScore >= threshold && evaluation.criticResult.crystallizationCandidate;
}
