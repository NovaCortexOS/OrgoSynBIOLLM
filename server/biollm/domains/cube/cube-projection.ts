/**
 * CUBE PROJECTION - Phase 8
 * 
 * Π_cube: Project cube state into cognitive engine.
 * 
 * The cube domain uses K directly as the curvature metric.
 * Synthetic (u, v) coordinates are provided for API compatibility.
 */

import { CubeState, hashCubeState } from './cube-state';
import { computeCubeManifold, ManifoldSensorResult } from './manifold-sensor';
import { CubeThreshold } from './constants';

export interface CubeProjection {
  domain: 'cube';
  address: string;
  coordinates: { u: number; v: number };
  curvature: number;
  threshold: CubeThreshold;
  sensor: ManifoldSensorResult;
}

export function projectCubeToManifold(state: CubeState): CubeProjection {
  const sensor = computeCubeManifold(state);
  const stateHash = hashCubeState(state);
  
  return {
    domain: 'cube',
    address: `cube:${stateHash}`,
    coordinates: {
      u: sensor.K,
      v: sensor.perFace.F.E
    },
    curvature: sensor.K,
    threshold: sensor.threshold,
    sensor
  };
}

export function getCubeTier(K: number): 'reflex' | 'heuristic' | 'creative' {
  if (K < 0.05) return 'reflex';
  if (K < 0.40) return 'heuristic';
  return 'creative';
}
