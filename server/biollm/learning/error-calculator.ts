/**
 * L5 ERROR CALCULATOR — Category-Supervised Error Measurement
 * 
 * Computes routing errors by comparing actual trajectory endpoints
 * to expected targets derived from Wikipedia category supervision.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import {
  type BabelCoordinate,
  type BabelVector,
  type HierarchicalBasin,
  type NavigationTrajectory,
  type TrainingExample,
  type RoutingError,
  BPTT_CONFIG,
  babelCoordinateSubtract,
  babelVectorMagnitude,
  babelVectorNormalize,
  babelDot,
  babelDistance,
} from './learning-types';
import { mapCategoryToTarget } from './category-mapping';

// =============================================================================
// ERROR CALCULATION
// =============================================================================

/**
 * Compute the routing error for a completed trajectory.
 * Uses Wikipedia categories as supervision signal.
 */
export function computeRoutingError(
  trajectory: NavigationTrajectory,
  basins: Map<string, HierarchicalBasin>
): RoutingError {
  const example = trajectory.example;
  
  // Determine expected target from categories
  const categoryMapping = mapCategoryToTarget(example.categories);
  const targetCoordinate = categoryMapping.coordinate;
  
  // Find expected basin (closest to target coordinate)
  let expectedBasin: HierarchicalBasin | null = null;
  let expectedDistance = Infinity;
  
  for (const basin of basins.values()) {
    const dist = babelDistance(targetCoordinate, basin.center);
    if (dist < expectedDistance) {
      expectedDistance = dist;
      expectedBasin = basin;
    }
  }
  
  // Compute error vector (from actual to expected)
  const errorVector = babelCoordinateSubtract(targetCoordinate, trajectory.finalPosition);
  const errorMagnitude = babelVectorMagnitude(errorVector);
  
  // Check if routing was correct
  const isCorrect = trajectory.finalBasinId === expectedBasin?.id ||
    errorMagnitude < 15; // Within 15 units is acceptable
  
  // Compute per-step alignment analysis
  const stepErrors = computeStepErrors(trajectory, targetCoordinate);
  
  return {
    trajectory,
    expectedBasinId: expectedBasin?.id ?? null,
    actualBasinId: trajectory.finalBasinId,
    isCorrect,
    errorVector,
    errorMagnitude,
    stepErrors,
  };
}

/**
 * Compute alignment scores for each step of the trajectory.
 * alignment = dot(idealDirection, actualDirection) / |ideal||actual|
 */
function computeStepErrors(
  trajectory: NavigationTrajectory,
  targetCoordinate: BabelCoordinate
): RoutingError['stepErrors'] {
  const stepErrors: RoutingError['stepErrors'] = [];
  
  for (let i = 0; i < trajectory.steps.length; i++) {
    const step = trajectory.steps[i];
    
    // Ideal direction: from current position toward target
    const idealDirection = babelCoordinateSubtract(targetCoordinate, step.position);
    const idealMagnitude = babelVectorMagnitude(idealDirection);
    
    // Actual direction: the force applied at this step
    const actualDirection = step.totalForce;
    const actualMagnitude = babelVectorMagnitude(actualDirection);
    
    // Alignment score: cosine similarity
    let alignmentScore = 0;
    if (idealMagnitude > 0.001 && actualMagnitude > 0.001) {
      const dotProduct = babelDot(idealDirection, actualDirection);
      alignmentScore = dotProduct / (idealMagnitude * actualMagnitude);
    }
    
    stepErrors.push({
      stepIndex: i,
      position: step.position,
      idealDirection,
      actualDirection,
      alignmentScore,
    });
  }
  
  return stepErrors;
}

/**
 * Classify basins based on their contribution to the error.
 * Returns which basins helped vs hindered correct routing.
 */
export function classifyBasinContributions(
  error: RoutingError
): {
  repulsionCandidates: Array<{ basinId: string; avgAlignment: number; stepCount: number }>;
  reinforcementCandidates: Array<{ basinId: string; avgAlignment: number; stepCount: number }>;
  neutralBasins: Array<{ basinId: string; avgAlignment: number; stepCount: number }>;
} {
  // Track alignment scores per basin
  const basinAlignments: Map<string, { sum: number; count: number }> = new Map();
  
  for (const stepError of error.stepErrors) {
    const step = error.trajectory.steps[stepError.stepIndex];
    
    for (const activeBasin of step.activeBasins) {
      // Compute this basin's contribution to alignment
      const basinDirection = activeBasin.forceVector;
      const idealDirection = stepError.idealDirection;
      
      const idealMag = babelVectorMagnitude(idealDirection);
      const basinMag = babelVectorMagnitude(basinDirection);
      
      let alignment = 0;
      if (idealMag > 0.001 && basinMag > 0.001) {
        alignment = babelDot(basinDirection, idealDirection) / (idealMag * basinMag);
      }
      
      // Weight by force magnitude (stronger influence = more responsibility)
      const weightedAlignment = alignment * (activeBasin.forceMagnitude / (step.activeBasins[0]?.forceMagnitude || 1));
      
      const existing = basinAlignments.get(activeBasin.basinId) ?? { sum: 0, count: 0 };
      existing.sum += weightedAlignment;
      existing.count += 1;
      basinAlignments.set(activeBasin.basinId, existing);
    }
  }
  
  // Classify basins
  const repulsionCandidates: Array<{ basinId: string; avgAlignment: number; stepCount: number }> = [];
  const reinforcementCandidates: Array<{ basinId: string; avgAlignment: number; stepCount: number }> = [];
  const neutralBasins: Array<{ basinId: string; avgAlignment: number; stepCount: number }> = [];
  
  for (const [basinId, { sum, count }] of basinAlignments) {
    const avgAlignment = sum / count;
    const entry = { basinId, avgAlignment, stepCount: count };
    
    if (avgAlignment < BPTT_CONFIG.REPULSION_THRESHOLD) {
      repulsionCandidates.push(entry);
    } else if (avgAlignment > BPTT_CONFIG.REINFORCEMENT_THRESHOLD) {
      reinforcementCandidates.push(entry);
    } else {
      neutralBasins.push(entry);
    }
  }
  
  // Sort by magnitude of alignment (most extreme first)
  repulsionCandidates.sort((a, b) => a.avgAlignment - b.avgAlignment);
  reinforcementCandidates.sort((a, b) => b.avgAlignment - a.avgAlignment);
  
  return { repulsionCandidates, reinforcementCandidates, neutralBasins };
}

/**
 * Get summary statistics for a batch of errors.
 */
export function summarizeErrors(errors: RoutingError[]): {
  totalExamples: number;
  correctCount: number;
  incorrectCount: number;
  accuracyRate: number;
  avgErrorMagnitude: number;
  avgAlignmentScore: number;
} {
  const correctCount = errors.filter(e => e.isCorrect).length;
  const avgErrorMagnitude = errors.reduce((sum, e) => sum + e.errorMagnitude, 0) / (errors.length || 1);
  
  const allAlignments = errors.flatMap(e => e.stepErrors.map(s => s.alignmentScore));
  const avgAlignmentScore = allAlignments.reduce((a, b) => a + b, 0) / (allAlignments.length || 1);
  
  return {
    totalExamples: errors.length,
    correctCount,
    incorrectCount: errors.length - correctCount,
    accuracyRate: correctCount / (errors.length || 1),
    avgErrorMagnitude,
    avgAlignmentScore,
  };
}
