/**
 * Curvature Gradient - The Learning Step
 * Computes how the manifold should be reshaped based on path performance
 * 
 * Biological analogs:
 * - LTP (Long-Term Potentiation): Good paths → reduced curvature
 * - LTD (Long-Term Depression): Bad paths → increased curvature
 */

import { ManifoldCoordinate } from '../chr12/spatial-state';

/**
 * A single curvature update instruction
 */
export interface CurvatureUpdate {
  coord: ManifoldCoordinate;
  deltaKappa: number;  // Positive = harder, Negative = easier
}

/**
 * Configuration for gradient computation
 */
export interface GradientConfig {
  highScoreThreshold: number;      // Default 0.8
  lowScoreThreshold: number;       // Default 0.5
  highScoreMultiplier: number;     // Default -0.1 (flatten)
  lowScoreMultiplier: number;      // Default -0.02 (mild flatten)
  failurePenalty: number;          // Default +0.15 (steepen)
}

const DEFAULT_GRADIENT_CONFIG: GradientConfig = {
  highScoreThreshold: 0.8,
  lowScoreThreshold: 0.5,
  highScoreMultiplier: -0.1,
  lowScoreMultiplier: -0.02,
  failurePenalty: 0.15
};

/**
 * Compute curvature updates based on path performance
 * 
 * Rules:
 * - Success + high score: Flatten entire path (easier next time)
 * - Success + low score: Mild flattening
 * - Failure: Steepen at failure point (harder to go there)
 */
export function computeCurvatureUpdate(
  path: ManifoldCoordinate[],
  score: number,
  success: boolean,
  config: GradientConfig = DEFAULT_GRADIENT_CONFIG
): CurvatureUpdate[] {
  if (path.length === 0) return [];

  // Failure case: Increase curvature at failure point
  if (!success) {
    const failurePoint = path[path.length - 1];
    return [{
      coord: failurePoint,
      deltaKappa: config.failurePenalty
    }];
  }

  // High-quality success: Flatten entire path
  if (score >= config.highScoreThreshold) {
    return path.map(coord => ({
      coord,
      deltaKappa: config.highScoreMultiplier * score
    }));
  }

  // Low-quality success: Mild flattening
  if (score < config.lowScoreThreshold) {
    return path.map(coord => ({
      coord,
      deltaKappa: config.lowScoreMultiplier * score
    }));
  }

  // Medium-quality success: No update (neutral zone)
  return [];
}

/**
 * Aggregate multiple gradient updates at the same coordinate
 */
export function aggregateUpdates(updates: CurvatureUpdate[]): Map<string, CurvatureUpdate> {
  const aggregated = new Map<string, CurvatureUpdate>();
  
  for (const update of updates) {
    const key = `${update.coord.u.toFixed(6)},${update.coord.v.toFixed(6)},${update.coord.w.toFixed(6)}`;
    
    if (aggregated.has(key)) {
      const existing = aggregated.get(key)!;
      existing.deltaKappa += update.deltaKappa;
    } else {
      aggregated.set(key, { ...update });
    }
  }
  
  return aggregated;
}

/**
 * Compute the total magnitude of curvature change
 */
export function gradientMagnitude(updates: CurvatureUpdate[]): number {
  return updates.reduce((sum, u) => sum + Math.abs(u.deltaKappa), 0);
}

/**
 * Clamp curvature updates to prevent extreme changes
 */
export function clampGradient(
  updates: CurvatureUpdate[],
  maxDelta: number = 0.5
): CurvatureUpdate[] {
  return updates.map(u => ({
    coord: u.coord,
    deltaKappa: Math.max(-maxDelta, Math.min(maxDelta, u.deltaKappa))
  }));
}
