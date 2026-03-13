/**
 * L5 TRAJECTORY SIMULATOR — Forward Pass with Composite Gravity
 * 
 * Simulates query navigation through the semantic manifold using
 * hierarchical basin gravity. Child basins inherit pull from parents.
 * 
 * Based on Poggio et al.: Compositional functions avoid curse of dimensionality.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import {
  type BabelCoordinate,
  type BabelVector,
  type HierarchicalBasin,
  type TrajectoryStep,
  type NavigationTrajectory,
  type TrainingExample,
  BPTT_CONFIG,
  DEPTH_PARAMETERS,
  babelVectorAdd,
  babelVectorScale,
  babelVectorMagnitude,
  babelVectorNormalize,
  babelCoordinateSubtract,
  babelCoordinateAdd,
  babelDistance,
  computeMedianMass,
  capMassToMedian,
} from './learning-types';

/** Yield to event loop so Express can handle HTTP between simulation phases. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

// =============================================================================
// COMPOSITE GRAVITY COMPUTATION
// =============================================================================

/**
 * Compute gravitational pull from a basin, including inherited gravity from parents.
 * 
 * Formula (Ridge Function):
 *   childBasin.pull(query) = 
 *     α₁ × parent₁.pull(query) + 
 *     α₂ × parent₂.pull(query) + 
 *     (1 - inheritanceFactor) × self.pull(query)
 */
export function computeCompositeGravity(
  basin: HierarchicalBasin,
  queryPosition: BabelCoordinate,
  allBasins: Map<string, HierarchicalBasin>,
  depth: number = 0,
  medianMass?: number
): BabelVector {
  // Prevent infinite recursion
  if (depth > BPTT_CONFIG.MAX_PROPAGATION_DEPTH + 2) {
    return { du: 0, dv: 0, dw: 0 };
  }
  
  // Expression bias fix: compute median mass once at top level, pass through recursion
  if (medianMass === undefined) {
    const masses: number[] = [];
    for (const [, b] of allBasins) {
      masses.push(b.effectiveMass ?? b.mass ?? 1);
    }
    medianMass = computeMedianMass(masses);
  }
  
  // Direction from query to basin center
  const direction = babelCoordinateSubtract(basin.center, queryPosition);
  const distance = babelVectorMagnitude(direction) + BPTT_CONFIG.EPSILON;
  
  // Get depth-dependent parameters (use hierarchyLevel or depth as fallback)
  const hierarchyLevel = basin.hierarchyLevel ?? basin.depth ?? 1;
  const depthParams = DEPTH_PARAMETERS[hierarchyLevel] ?? DEPTH_PARAMETERS[1];
  
  // Self-gravity: F = G × M / r² (with softening)
  const rawMass = (basin.effectiveMass ?? basin.mass) * depthParams.massMultiplier;
  // Expression bias fix: cap at 3x median to prevent monopoly feedback loop
  const effectiveMass = capMassToMedian(rawMass, medianMass);
  const selfMagnitude = (BPTT_CONFIG.G * effectiveMass) / (distance * distance + BPTT_CONFIG.EPSILON);
  const selfGravity = babelVectorScale(
    babelVectorNormalize(direction),
    selfMagnitude * (1 - basin.inheritanceFactor)
  );
  
  // Inherited gravity (recursive from parents)
  let inheritedGravity: BabelVector = { du: 0, dv: 0, dw: 0 };
  
  if (basin.parentIds && basin.parentIds.length > 0 && basin.inheritanceFactor > 0) {
    for (let i = 0; i < basin.parentIds.length; i++) {
      const parentId = basin.parentIds[i];
      const parentWeight = basin.parentWeights[i] ?? 0.5;
      const parent = allBasins.get(parentId);
      
      if (parent) {
        // Recursive: Parent may also have inherited gravity (pass medianMass through)
        const parentGravity = computeCompositeGravity(
          parent,
          queryPosition,
          allBasins,
          depth + 1,
          medianMass
        );
        
        inheritedGravity = babelVectorAdd(
          inheritedGravity,
          babelVectorScale(parentGravity, parentWeight * basin.inheritanceFactor)
        );
      }
    }
  }
  
  // Total gravity = self + inherited
  return babelVectorAdd(selfGravity, inheritedGravity);
}

/**
 * Compute total gravitational force at a position from all basins.
 */
export function computeTotalGravity(
  position: BabelCoordinate,
  basins: Map<string, HierarchicalBasin>
): { totalForce: BabelVector; activeBasins: TrajectoryStep['activeBasins'] } {
  let totalForce: BabelVector = { du: 0, dv: 0, dw: 0 };
  const activeBasins: TrajectoryStep['activeBasins'] = [];
  
  for (const basin of basins.values()) {
    const hierarchyLevel = basin.hierarchyLevel ?? basin.depth ?? 1;
    const depthParams = DEPTH_PARAMETERS[hierarchyLevel] ?? DEPTH_PARAMETERS[1];
    const distance = babelDistance(position, basin.center);
    
    // Skip basins too far away
    if (distance > depthParams.captureRadius * 3) continue;
    
    const forceVector = computeCompositeGravity(basin, position, basins);
    const forceMagnitude = babelVectorMagnitude(forceVector);
    
    // Skip negligible forces
    if (forceMagnitude < 0.001) continue;
    
    activeBasins.push({
      basinId: basin.id,
      basinCenter: basin.center,
      distanceToQuery: distance,
      forceVector,
      forceMagnitude,
    });
    
    totalForce = babelVectorAdd(totalForce, forceVector);
  }
  
  // Sort by force magnitude (strongest first)
  activeBasins.sort((a, b) => b.forceMagnitude - a.forceMagnitude);
  
  return { totalForce, activeBasins };
}

// =============================================================================
// TRAJECTORY SIMULATION
// =============================================================================

/**
 * Simulate query trajectory through the semantic manifold.
 * Returns the full path from start to final resting position.
 */
export async function simulateTrajectory(
  example: TrainingExample,
  basins: Map<string, HierarchicalBasin>,
  config: Partial<typeof BPTT_CONFIG> = {}
): Promise<NavigationTrajectory> {
  const cfg = { ...BPTT_CONFIG, ...config };
  const startTime = Date.now();
  const startTick = 0; // Would be injected from tick clock
  
  const steps: TrajectoryStep[] = [];
  let currentPosition = { ...example.queryVector };
  let velocity: BabelVector = { du: 0, dv: 0, dw: 0 };
  
  for (let step = 0; step < cfg.TRAJECTORY_STEPS; step++) {
    const { totalForce, activeBasins } = computeTotalGravity(currentPosition, basins);
    
    // Apply acceleration to velocity
    velocity = babelVectorAdd(velocity, babelVectorScale(totalForce, cfg.DELTA_T));
    
    // Apply drag (energy dissipation)
    velocity = babelVectorScale(velocity, 0.85);
    
    // Clamp velocity
    const velMag = babelVectorMagnitude(velocity);
    if (velMag > 10.0) {
      velocity = babelVectorScale(babelVectorNormalize(velocity), 10.0);
    }
    
    // Apply displacement
    const newPosition = babelCoordinateAdd(currentPosition, babelVectorScale(velocity, cfg.DELTA_T));
    
    steps.push({
      stepIndex: step,
      position: { ...currentPosition },
      activeBasins,
      totalForce,
      newPosition,
    });
    
    currentPosition = newPosition;
  }
  
  // Yield after simulation loop before nearest-basin search
  await yieldToEventLoop();

  // Find nearest basin at final position
  let nearestBasin: HierarchicalBasin | null = null;
  let nearestDistance = Infinity;
  
  for (const basin of basins.values()) {
    const dist = babelDistance(currentPosition, basin.center);
    if (dist < nearestDistance) {
      nearestDistance = dist;
      nearestBasin = basin;
    }
  }
  
  const trajectory: NavigationTrajectory = {
    example,
    steps,
    finalPosition: currentPosition,
    finalBasinId: nearestBasin?.id ?? null,
    finalDistance: nearestDistance,
    startTick,
    endTick: startTick + cfg.TRAJECTORY_STEPS,
    durationMs: Date.now() - startTime,
  };
  
  // ── LANGFUSE: Lightweight trajectory metadata ──────────────────
  try {
    const { createBioLLMTrace } = require('../observability/langfuse');
    const trace = createBioLLMTrace('trajectory-simulation', {
      queryLabel: example.articleTitle,
      recursionSteps: cfg.TRAJECTORY_STEPS,
      basinCount: basins.size,
      finalBasinId: trajectory.finalBasinId,
      finalDistance: nearestDistance,
      durationMs: trajectory.durationMs,
    });
    if (trace) trace.update({ output: { finalBasinId: trajectory.finalBasinId, finalDistance: nearestDistance } });
  } catch { /* non-fatal */ }
  
  return trajectory;
}

/**
 * Check if a trajectory arrived at the correct target.
 */
export function isTrajectoryCorrect(
  trajectory: NavigationTrajectory,
  basins: Map<string, HierarchicalBasin>
): boolean {
  if (!trajectory.example.targetBasinId) {
    // No explicit target - check distance to target coordinate
    const distToTarget = babelDistance(
      trajectory.finalPosition,
      trajectory.example.targetCoordinate
    );
    return distToTarget < 15; // Within 15 units is "correct"
  }
  
  return trajectory.finalBasinId === trajectory.example.targetBasinId;
}

/**
 * Find basins within capture radius of a position.
 */
export function findCapturedBasins(
  position: BabelCoordinate,
  basins: Map<string, HierarchicalBasin>
): HierarchicalBasin[] {
  const captured: HierarchicalBasin[] = [];
  
  for (const basin of basins.values()) {
    const hierarchyLevel = basin.hierarchyLevel ?? basin.depth ?? 1;
    const depthParams = DEPTH_PARAMETERS[hierarchyLevel] ?? DEPTH_PARAMETERS[1];
    const dist = babelDistance(position, basin.center);
    
    if (dist <= depthParams.captureRadius) {
      captured.push(basin);
    }
  }
  
  // Sort by depth (deepest first) then by distance
  return captured.sort((a, b) => {
    const aLevel = a.hierarchyLevel ?? a.depth ?? 1;
    const bLevel = b.hierarchyLevel ?? b.depth ?? 1;
    if (bLevel !== aLevel) {
      return bLevel - aLevel;
    }
    return babelDistance(position, a.center) - babelDistance(position, b.center);
  });
}
