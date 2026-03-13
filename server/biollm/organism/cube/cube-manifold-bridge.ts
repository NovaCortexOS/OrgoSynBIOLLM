/**
 * CUBE-MANIFOLD BRIDGE
 * 
 * Projects CubeState into ManifoldCoordinate space so the Physics Kernel
 * can compute basin potential for navigation.
 * 
 * Key insight: Solved cube → origin (0,0,0), scrambled → farther out
 * This aligns with basin centers being near the constitutional center.
 */

import { CubeState, createSolvedState } from './cube-state';
import { cubeHeuristicDistance } from './cube-hamiltonian';
import type { ManifoldCoordinate } from '../types';
import { getNavigationPotential, isInBasin, getUnifiedCurvature } from '../../physics/curvature';
import { getGlobalBasinEngine } from '../basin/neural-basin';
import { textToTargetCubeState } from './cube-hamiltonian';

/**
 * Project a CubeState into ManifoldCoordinate space.
 * 
 * Projection logic:
 * - u: Corner disorder (sum of position + orientation mismatches)
 * - v: Edge disorder (sum of position + orientation mismatches)
 * - w: Total distance from solved state
 * 
 * All values normalized to [0, 1] range.
 * Solved cube → (0, 0, 0)
 * Maximally scrambled → approaches (1, 1, 1)
 */
export function cubeStateToManifold(state: CubeState): ManifoldCoordinate {
  const solved = createSolvedState();
  
  // Separate position errors from orientation errors
  let cornerPositionError = 0;
  let cornerOrientationError = 0;
  for (let i = 0; i < 8; i++) {
    const corner = state.corners[i];
    cornerPositionError += Math.abs(corner.position - i);
    cornerOrientationError += corner.orientation;
  }
  
  let edgePositionError = 0;
  let edgeOrientationError = 0;
  for (let i = 0; i < 12; i++) {
    const edge = state.edges[i];
    edgePositionError += Math.abs(edge.position - i);
    edgeOrientationError += edge.orientation;
  }
  
  // Normalize: max corner pos = 56, max edge pos = 132
  const positionDisorder = (cornerPositionError / 56 + edgePositionError / 132) / 2;
  
  // Normalize: max corner orient = 16, max edge orient = 12
  const orientationDisorder = (cornerOrientationError / 16 + edgeOrientationError / 12) / 2;
  
  // Adaptive weighting: emphasize orientation when positions are mostly correct
  let orientationWeight: number;
  if (positionDisorder < 0.2) {
    orientationWeight = 0.7;  // Fine tuning phase
  } else if (positionDisorder < 0.4) {
    orientationWeight = 0.5;  // Mixed phase
  } else {
    orientationWeight = 0.3;  // Coarse positioning phase
  }
  
  const positionWeight = 1 - orientationWeight;
  
  // u: Position-weighted component
  const u = positionDisorder * positionWeight + orientationDisorder * (1 - positionWeight);
  
  // v: Orientation-weighted component
  const v = orientationDisorder * orientationWeight + positionDisorder * (1 - orientationWeight);
  
  // w: Total heuristic distance (unchanged)
  const totalDistance = cubeHeuristicDistance(state, solved);
  const w = Math.min(1, totalDistance / 40);
  
  return { u, v, w };
}

/**
 * Get the basin potential for a cube state.
 * Uses the Physics Kernel to query the unified curvature.
 * 
 * Returns negative values near basin centers (attractive).
 */
export function getBasinPotentialForCubeState(state: CubeState): number {
  const coord = cubeStateToManifold(state);
  return getNavigationPotential(coord);
}

/**
 * Check if a cube state is inside a basin.
 */
export function isCubeStateInBasin(state: CubeState): boolean {
  const coord = cubeStateToManifold(state);
  return isInBasin(coord);
}

/**
 * Get full curvature info for a cube state.
 */
export function getCubeStateCurvatureInfo(state: CubeState): {
  coord: ManifoldCoordinate;
  potential: number;
  inBasin: boolean;
  tier: 'reflex' | 'heuristic' | 'creative' | 'self-awareness';
  nearestBasin: { id: string; distance: number } | null;
} {
  const coord = cubeStateToManifold(state);
  const result = getUnifiedCurvature(coord);
  return {
    coord,
    potential: result.total,
    inBasin: result.inBasin,
    tier: result.tier,
    nearestBasin: result.nearestBasin,
  };
}

/**
 * Seed a basin for a target text.
 * Creates a basin at the manifold coordinate corresponding to the target's cube state.
 */
export function seedBasinForTarget(text: string): void {
  const { targetState } = textToTargetCubeState(text);
  const coord = cubeStateToManifold(targetState);
  
  const basinEngine = getGlobalBasinEngine();
  
  for (let i = 0; i < 5; i++) {
    basinEngine.seedBasin({
      coordinate: coord,
      anchor: text,
      region: 'OPERATIONAL',
      pathwayIds: [],
      queryText: text,
      timestamp: Date.now() + i,
    });
  }
}
