/**
 * CURVATURE KERNEL — Single Source of Truth
 * 
 * Routes curvature/potential queries to appropriate sources.
 * DO NOT compute curvature elsewhere - import from this kernel.
 * 
 * TWO DISTINCT QUANTITIES:
 * 1. SEMANTIC CURVATURE — Cognitive tension for tier routing (from cognition/curvature.ts)
 * 2. NAVIGATION POTENTIAL — Energy landscape for navigation (includes basin contribution)
 * 
 * These are different by design. Do not conflate them.
 * 
 * @author Claude (Opus 4.5) for TGA1
 * @date January 22, 2026
 */

import type { ManifoldCoordinate } from '../../organism/types';
import { getGlobalBasinEngine } from '../../organism/basin/neural-basin';
import { calculateCurvature as calculateSemanticCurvature } from '../../cognition/curvature';

export type PhysicsMode = 'SEMANTIC' | 'POTENTIAL';

export interface UnifiedCurvatureResult {
  total: number;
  components: {
    semantic: number;
    basinPotential: number;
  };
  tier: 'reflex' | 'heuristic' | 'creative' | 'self-awareness';
  inBasin: boolean;
  nearestBasin: { id: string; distance: number } | null;
}

let physicsMode: PhysicsMode = 'POTENTIAL';

export function setPhysicsMode(mode: PhysicsMode): void {
  physicsMode = mode;
}

export function getPhysicsMode(): PhysicsMode {
  return physicsMode;
}

/**
 * Get unified curvature at a position
 * Combines semantic curvature with basin potential
 */
export function getUnifiedCurvature(coord: ManifoldCoordinate): UnifiedCurvatureResult {
  const semantic = calculateSemanticCurvature({ u: coord.u, v: coord.v });
  const basinEngine = getGlobalBasinEngine();
  const basinPotential = basinEngine.getBasinPotential(coord);
  const nearestBasinData = basinEngine.findNearestBasin(coord);
  const currentBasin = basinEngine.findBasinAt(coord);
  
  return {
    total: semantic.K + basinPotential,
    components: { semantic: semantic.K, basinPotential },
    tier: semantic.tier,
    inBasin: currentBasin !== null,
    nearestBasin: nearestBasinData 
      ? { id: nearestBasinData.basin.id, distance: nearestBasinData.distance }
      : null,
  };
}

/**
 * Get navigation potential at a position
 * This is what the cube Hamiltonian should use.
 * Returns the combined energy landscape value.
 */
export function getNavigationPotential(coord: ManifoldCoordinate): number {
  return getUnifiedCurvature(coord).total;
}

/**
 * Get semantic curvature for tier routing
 * Used for three-tier cognitive routing (reflex/heuristic/creative)
 */
export function getSemanticCurvature(coord: ManifoldCoordinate): { 
  K: number; 
  tier: 'reflex' | 'heuristic' | 'creative' | 'self-awareness';
} {
  const result = calculateSemanticCurvature({ u: coord.u, v: coord.v });
  return { K: result.K, tier: result.tier };
}

/**
 * Check if a coordinate is inside any basin
 */
export function isInBasin(coord: ManifoldCoordinate): boolean {
  return getGlobalBasinEngine().findBasinAt(coord) !== null;
}

/**
 * Get the nearest basin to a coordinate
 */
export function getNearestBasin(coord: ManifoldCoordinate): { 
  id: string; 
  distance: number;
  depth: number;
} | null {
  const result = getGlobalBasinEngine().findNearestBasin(coord);
  if (!result) return null;
  return {
    id: result.basin.id,
    distance: result.distance,
    depth: result.basin.depth,
  };
}
