/**
 * L5 GRADIENT PROPAGATOR — Backward Pass with Parent Propagation
 * 
 * Implements T-BPTT (Topological Backpropagation Through Time) by
 * computing basin corrections based on routing errors and propagating
 * corrections up the hierarchical lineage.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import { randomUUID } from 'crypto';
import {
  type BabelCoordinate,
  type BabelVector,
  type HierarchicalBasin,
  type RoutingError,
  type BasinCorrection,
  type CorrectionBatch,
  BPTT_CONFIG,
  PROTECTED_BASINS,
  babelVectorScale,
  babelVectorNormalize,
  babelVectorMagnitude,
  babelVectorAdd,
  babelCoordinateAdd,
} from './learning-types';
import { classifyBasinContributions } from './error-calculator';

// =============================================================================
// CORRECTION GENERATION
// =============================================================================

/**
 * Generate basin corrections from a routing error.
 * This is the "backward pass" of T-BPTT.
 */
export function generateCorrections(
  error: RoutingError,
  basins: Map<string, HierarchicalBasin>
): BasinCorrection[] {
  if (error.isCorrect) {
    return []; // No corrections needed for correct routings
  }
  
  const corrections: BasinCorrection[] = [];
  const { repulsionCandidates, reinforcementCandidates } = classifyBasinContributions(error);
  
  // Generate repulsion corrections (push bad basins away)
  for (const candidate of repulsionCandidates) {
    const basin = basins.get(candidate.basinId);
    if (!basin) continue;
    
    // Skip protected basins
    if (isProtected(basin)) continue;
    
    const correction = createRepulsionCorrection(
      basin,
      error,
      candidate.avgAlignment
    );
    
    if (correction) {
      corrections.push(correction);
    }
  }
  
  // Generate reinforcement corrections (strengthen good basins)
  for (const candidate of reinforcementCandidates) {
    const basin = basins.get(candidate.basinId);
    if (!basin) continue;
    
    // Skip protected basins
    if (isProtected(basin)) continue;
    
    const correction = createReinforcementCorrection(
      basin,
      error,
      candidate.avgAlignment
    );
    
    if (correction) {
      corrections.push(correction);
    }
  }
  
  return corrections;
}

/**
 * Create a repulsion correction - push basin away from query trajectory.
 */
function createRepulsionCorrection(
  basin: HierarchicalBasin,
  error: RoutingError,
  alignmentScore: number
): BasinCorrection | null {
  // Direction: away from the error (opposite of error vector)
  const repulsionDirection = babelVectorScale(error.errorVector, -1);
  const normalizedDirection = babelVectorNormalize(repulsionDirection);
  
  // Magnitude: based on alignment score and learning rate
  const magnitude = BPTT_CONFIG.LEARNING_RATE * Math.abs(alignmentScore);
  const clampedMagnitude = Math.min(magnitude, BPTT_CONFIG.MAX_CENTROID_SHIFT);
  
  const centroidDelta = babelVectorScale(normalizedDirection, clampedMagnitude);
  const newCentroid = babelCoordinateAdd(basin.center, centroidDelta);
  
  // Mass decay - use effectiveMass or fall back to mass
  const effectiveMass = basin.effectiveMass ?? basin.mass;
  const massDelta = -BPTT_CONFIG.MASS_DECAY_RATE * effectiveMass;
  const newMass = Math.max(
    BPTT_CONFIG.MIN_BASIN_MASS,
    effectiveMass + massDelta
  );
  
  return {
    basinId: basin.id,
    basinName: basin.topic || basin.anchor || basin.id,
    action: 'REPULSE',
    centroidDelta,
    newCentroid,
    massDelta,
    newMass,
    reason: `Misaligned routing (alignment=${alignmentScore.toFixed(3)})`,
    trajectoryStepIndex: -1, // Aggregate across steps
    alignmentScore,
    correctionId: randomUUID(),
    timestamp: Date.now(),
  };
}

/**
 * Create a reinforcement correction - strengthen helpful basin.
 */
function createReinforcementCorrection(
  basin: HierarchicalBasin,
  error: RoutingError,
  alignmentScore: number
): BasinCorrection | null {
  // Direction: toward the target (same as error vector)
  const reinforceDirection = babelVectorNormalize(error.errorVector);
  
  // Magnitude: smaller than repulsion (more conservative)
  const magnitude = BPTT_CONFIG.LEARNING_RATE * 0.5 * alignmentScore;
  const clampedMagnitude = Math.min(magnitude, BPTT_CONFIG.MAX_CENTROID_SHIFT * 0.5);
  
  const centroidDelta = babelVectorScale(reinforceDirection, clampedMagnitude);
  const newCentroid = babelCoordinateAdd(basin.center, centroidDelta);
  
  // Mass growth - use effectiveMass or fall back to mass
  const effectiveMass = basin.effectiveMass ?? basin.mass;
  const massDelta = BPTT_CONFIG.MASS_GROWTH_RATE * effectiveMass;
  const newMass = Math.min(
    BPTT_CONFIG.MAX_BASIN_MASS,
    effectiveMass + massDelta
  );
  
  return {
    basinId: basin.id,
    basinName: basin.topic || basin.anchor || basin.id,
    action: 'REINFORCE',
    centroidDelta,
    newCentroid,
    massDelta,
    newMass,
    reason: `Aligned routing (alignment=${alignmentScore.toFixed(3)})`,
    trajectoryStepIndex: -1,
    alignmentScore,
    correctionId: randomUUID(),
    timestamp: Date.now(),
  };
}

// =============================================================================
// PARENT PROPAGATION
// =============================================================================

/**
 * Propagate corrections to parent basins.
 * Parents receive attenuated corrections based on their weights.
 */
export function propagateToParents(
  corrections: BasinCorrection[],
  basins: Map<string, HierarchicalBasin>,
  depth: number = 0
): BasinCorrection[] {
  if (!BPTT_CONFIG.PROPAGATE_TO_PARENTS) {
    return corrections;
  }
  
  if (depth >= BPTT_CONFIG.MAX_PROPAGATION_DEPTH) {
    return corrections;
  }
  
  const parentCorrections: BasinCorrection[] = [];
  
  for (const correction of corrections) {
    const basin = basins.get(correction.basinId);
    if (!basin) continue;
    
    // Skip L1 primitives (no parents)
    const hierarchyLevel = basin.hierarchyLevel ?? basin.depth ?? 1;
    if (hierarchyLevel <= 1 || !basin.parentIds || basin.parentIds.length === 0) {
      continue;
    }
    
    for (let i = 0; i < basin.parentIds.length; i++) {
      const parentId = basin.parentIds[i];
      const parentWeight = basin.parentWeights[i] ?? 0.5;
      const parent = basins.get(parentId);
      
      if (!parent) continue;
      if (isProtected(parent)) continue;
      
      // Attenuate correction for parent
      const propagationFactor = BPTT_CONFIG.PARENT_PROPAGATION_FACTOR * parentWeight;
      
      const parentCentroidDelta = babelVectorScale(correction.centroidDelta, propagationFactor);
      const parentNewCentroid = babelCoordinateAdd(parent.center, parentCentroidDelta);
      const parentMassDelta = correction.massDelta * propagationFactor;
      
      const parentEffectiveMass = parent.effectiveMass ?? parent.mass;
      parentCorrections.push({
        basinId: parentId,
        basinName: parent.topic || parent.anchor || parent.id,
        action: correction.action,
        centroidDelta: parentCentroidDelta,
        newCentroid: parentNewCentroid,
        massDelta: parentMassDelta,
        newMass: Math.max(
          BPTT_CONFIG.MIN_BASIN_MASS,
          Math.min(BPTT_CONFIG.MAX_BASIN_MASS, parentEffectiveMass + parentMassDelta)
        ),
        reason: `Inherited from child ${basin.topic || basin.id}: ${correction.reason}`,
        trajectoryStepIndex: correction.trajectoryStepIndex,
        alignmentScore: correction.alignmentScore * parentWeight,
        correctionId: randomUUID(),
        timestamp: Date.now(),
      });
    }
  }
  
  // Recursively propagate to grandparents
  if (parentCorrections.length > 0) {
    const grandparentCorrections = propagateToParents(parentCorrections, basins, depth + 1);
    return [...corrections, ...parentCorrections, ...grandparentCorrections];
  }
  
  return [...corrections, ...parentCorrections];
}

/**
 * Full backward pass: generate corrections and propagate to parents.
 */
export function backpropagate(
  error: RoutingError,
  basins: Map<string, HierarchicalBasin>
): CorrectionBatch {
  const corrections = generateCorrections(error, basins);
  const allCorrections = propagateToParents(corrections, basins);
  
  // Deduplicate corrections for same basin
  const deduped = deduplicateCorrections(allCorrections);
  
  // Determine if TGA1 review is required
  const requiresTGA1Review = deduped.some(c => {
    const basin = basins.get(c.basinId);
    const hierarchyLevel = basin?.hierarchyLevel ?? basin?.depth ?? 1;
    return basin && hierarchyLevel > BPTT_CONFIG.MAX_PROPAGATION_DEPTH;
  });
  
  return {
    batchId: randomUUID(),
    trainingExampleId: error.trajectory.example.articleId,
    corrections: deduped,
    totalBasinsAffected: deduped.length,
    repulsions: deduped.filter(c => c.action === 'REPULSE').length,
    reinforcements: deduped.filter(c => c.action === 'REINFORCE').length,
    requiresTGA1Review,
    approvalStatus: requiresTGA1Review ? 'PENDING' : 'AUTO_APPROVED',
    approvedAt: requiresTGA1Review ? undefined : Date.now(),
    approvedBy: requiresTGA1Review ? undefined : 'AUTO',
  };
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Check if a basin is protected from auto-modification.
 */
function isProtected(basin: HierarchicalBasin): boolean {
  if (basin.isProtected) return true;
  if (basin.region === 'CONSTITUTIONAL') return true;
  
  // Check against protected basin names
  const topic = (basin.topic || basin.anchor || '').toUpperCase();
  return PROTECTED_BASINS.some(p => topic.includes(p));
}

/**
 * Deduplicate corrections for the same basin.
 * If multiple corrections exist for same basin, merge them.
 */
function deduplicateCorrections(corrections: BasinCorrection[]): BasinCorrection[] {
  const byBasin = new Map<string, BasinCorrection[]>();
  
  for (const correction of corrections) {
    const existing = byBasin.get(correction.basinId) ?? [];
    existing.push(correction);
    byBasin.set(correction.basinId, existing);
  }
  
  const deduped: BasinCorrection[] = [];
  
  for (const [basinId, basinCorrections] of byBasin) {
    if (basinCorrections.length === 1) {
      deduped.push(basinCorrections[0]);
      continue;
    }
    
    // Merge multiple corrections
    let totalCentroidDelta: BabelVector = { du: 0, dv: 0, dw: 0 };
    let totalMassDelta = 0;
    let avgAlignment = 0;
    let repulseCount = 0;
    let reinforceCount = 0;
    
    for (const c of basinCorrections) {
      totalCentroidDelta = babelVectorAdd(totalCentroidDelta, c.centroidDelta);
      totalMassDelta += c.massDelta;
      avgAlignment += c.alignmentScore;
      if (c.action === 'REPULSE') repulseCount++;
      else if (c.action === 'REINFORCE') reinforceCount++;
    }
    
    avgAlignment /= basinCorrections.length;
    
    // Determine action by majority
    const action = repulseCount > reinforceCount ? 'REPULSE' : 
                   reinforceCount > repulseCount ? 'REINFORCE' : 'NO_CHANGE';
    
    // Cap the total delta
    const magnitude = babelVectorMagnitude(totalCentroidDelta);
    if (magnitude > BPTT_CONFIG.MAX_CENTROID_SHIFT) {
      totalCentroidDelta = babelVectorScale(
        babelVectorNormalize(totalCentroidDelta),
        BPTT_CONFIG.MAX_CENTROID_SHIFT
      );
    }
    
    const first = basinCorrections[0];
    deduped.push({
      ...first,
      action,
      centroidDelta: totalCentroidDelta,
      newCentroid: babelCoordinateAdd(
        { u: first.newCentroid.u - first.centroidDelta.du,
          v: first.newCentroid.v - first.centroidDelta.dv,
          w: first.newCentroid.w - first.centroidDelta.dw },
        totalCentroidDelta
      ),
      massDelta: totalMassDelta,
      newMass: Math.max(
        BPTT_CONFIG.MIN_BASIN_MASS,
        Math.min(BPTT_CONFIG.MAX_BASIN_MASS, first.newMass + totalMassDelta - first.massDelta)
      ),
      alignmentScore: avgAlignment,
      reason: `Merged ${basinCorrections.length} corrections`,
    });
  }
  
  return deduped;
}
