/**
 * Path Critic - The Value Function of BioLLM
 * Evaluates navigation paths and produces learning signals
 */

import { ManifoldCoordinate } from '../chr12/spatial-state';
import { OAMInput } from '../routing/tier-governor';
import { CurvatureUpdate, computeCurvatureUpdate } from './curvature-gradient';

/**
 * Path evaluation metrics
 */
export interface PathEvaluation {
  score: number;         // Combined quality score [0, 1]
  efficiency: number;    // Energy optimality [0, 1]
  directness: number;    // Geodesic alignment [0, 1]
  stability: number;     // OAM consistency [0, 1]
}

/**
 * Full critic result with learning signals
 */
export interface CriticResult {
  evaluation: PathEvaluation;
  curvatureGradient: CurvatureUpdate[];
  crystallizationCandidate: boolean;
}

/**
 * Configuration for critic weights
 */
export interface CriticConfig {
  efficiencyWeight: number;   // Default 0.4
  directnessWeight: number;   // Default 0.4
  stabilityWeight: number;    // Default 0.2
  crystallizationThreshold: number;  // Default 0.85
}

const DEFAULT_CONFIG: CriticConfig = {
  efficiencyWeight: 0.4,
  directnessWeight: 0.4,
  stabilityWeight: 0.2,
  crystallizationThreshold: 0.85
};

/**
 * Compute efficiency: How well did we use our energy budget?
 * optimal = minimal energy for path length
 * efficiency = optimal / actual (capped at 1.0)
 */
export function computeEfficiency(
  energyUsed: number,
  pathLength: number,
  energyPerStep: number = 0.1
): number {
  if (energyUsed <= 0) return 1.0;
  if (pathLength <= 0) return 0.0;
  
  const optimalEnergy = pathLength * energyPerStep;
  const efficiency = optimalEnergy / energyUsed;
  
  return Math.min(1.0, Math.max(0.0, efficiency));
}

/**
 * Compute directness: How straight was our path?
 * Compares geodesic distance to actual path length
 */
export function computeDirectness(path: ManifoldCoordinate[]): number {
  if (path.length < 2) return 1.0;
  
  const start = path[0];
  const end = path[path.length - 1];
  
  // Euclidean distance (geodesic approximation in flat regions)
  const geodesicDistance = Math.sqrt(
    Math.pow(end.u - start.u, 2) +
    Math.pow(end.v - start.v, 2) +
    Math.pow(end.w - start.w, 2)
  );
  
  // Actual path length
  let pathLength = 0;
  for (let i = 1; i < path.length; i++) {
    pathLength += Math.sqrt(
      Math.pow(path[i].u - path[i-1].u, 2) +
      Math.pow(path[i].v - path[i-1].v, 2) +
      Math.pow(path[i].w - path[i-1].w, 2)
    );
  }
  
  if (pathLength <= 0) return 1.0;
  
  const directness = geodesicDistance / pathLength;
  return Math.min(1.0, Math.max(0.0, directness));
}

/**
 * Compute stability: How consistent was OAM during traversal?
 * Lower variance = higher stability
 */
export function computeStability(oamHistory: OAMInput[]): number {
  if (oamHistory.length < 2) return 1.0;
  
  // Extract l values as numbers
  const lValues: number[] = oamHistory.map(oam => oam.l as number);
  
  // Compute mean
  const mean = lValues.reduce((a, b) => a + b, 0) / lValues.length;
  
  // Compute variance
  const variance = lValues.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0) / lValues.length;
  
  // Max possible variance for l ∈ [0, 3] is ~2.25
  const maxVariance = 2.25;
  const normalizedVariance = variance / maxVariance;
  
  // Stability = 1 - normalized variance
  return Math.max(0.0, 1.0 - normalizedVariance);
}

/**
 * Main evaluation function
 * Computes path quality and produces learning signals
 */
export function evaluatePath(
  path: ManifoldCoordinate[],
  energyUsed: number,
  oamHistory: OAMInput[],
  success: boolean,
  config: CriticConfig = DEFAULT_CONFIG
): CriticResult {
  // Compute individual metrics
  const efficiency = computeEfficiency(energyUsed, path.length);
  const directness = computeDirectness(path);
  const stability = computeStability(oamHistory);
  
  // Weighted combination
  const score = (
    config.efficiencyWeight * efficiency +
    config.directnessWeight * directness +
    config.stabilityWeight * stability
  );
  
  // Clamp to [0, 1]
  const clampedScore = Math.min(1.0, Math.max(0.0, score));
  
  // Compute curvature gradient (learning signal)
  const curvatureGradient = computeCurvatureUpdate(path, clampedScore, success);
  
  // Check crystallization eligibility
  const crystallizationCandidate = success && clampedScore >= config.crystallizationThreshold;
  
  return {
    evaluation: {
      score: clampedScore,
      efficiency,
      directness,
      stability
    },
    curvatureGradient,
    crystallizationCandidate
  };
}

/**
 * Quick evaluation for simple pass/fail scenarios
 */
export function quickEvaluate(success: boolean, energyUsed: number, pathLength: number): number {
  if (!success) return 0.0;
  return computeEfficiency(energyUsed, pathLength);
}
