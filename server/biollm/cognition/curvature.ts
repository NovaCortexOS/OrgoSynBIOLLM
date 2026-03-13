/**
 * CURVATURE CALCULATION - The Seat of Cognition
 * 
 * K(P) = √[ Σᵢ∈N(P) (Eᵢ × D(P, Sᵢ)) / γ ] + Ω(t)
 * 
 * WHERE:
 *   K(P)     = Curvature (tension) at point P
 *   N(P)     = Neighborhood of P (masses within radius r)
 *   Eᵢ       = Entropy at mass i (CRITIC score variance)
 *   D(P,Sᵢ)  = Weighted distance from P to stability anchor Sᵢ
 *   γ        = Compression constant (increases with Logic Proteins)
 *   Ω(t)     = Adaptive noise (prevents stagnation)
 * 
 * INTERPRETATION:
 *   K → 0    : Equilibrium (stable basin)
 *   K < 0.3  : Reflex territory
 *   K 0.3-1.0: Heuristic territory  
 *   K >= 1.0 : Creative territory
 * 
 * TGA1 AMENDMENT: January 17, 2026 - κ threshold upgraded from 0.7 to 1.0
 */

import { semanticMassRegistry, MassEntry } from '../topology/semantic-mass';

export type CognitiveTier = 'reflex' | 'heuristic' | 'creative' | 'self-awareness';

export interface CurvatureResult {
  K: number;
  tier: CognitiveTier;
  components: {
    entropySum: number;
    weightedDistanceSum: number;
    gamma: number;
    omega: number;
    neighborCount: number;
    anchorCount: number;
  };
  nearestAttractor: {
    address: string;
    mass: number;
    distance: number;
  } | null;
}

export const CURVATURE_CONFIG = {
  neighborhoodRadius: 0.5,
  tau_low: 0.3,
  tau_high: 1.0,  // TGA1 AMENDMENT: Jan 17, 2026 (upgraded from 0.7)
  minMassForAnchor: 0.5,
  defaultKForEmpty: 1.0
};

let omegaState = {
  base: 0.05,
  alpha: 0.1,
  epochsWithoutReduction: 0,
  lastK: Infinity
};

let proteinCount = 0;

export function setProteinCount(count: number): void {
  proteinCount = count;
}

export function getProteinCount(): number {
  return proteinCount;
}

function computeEntropy(entry: MassEntry): number {
  const criticHistory = (entry as any).criticHistory as number[] | undefined;
  
  if (!criticHistory || criticHistory.length < 2) {
    return 0.01;
  }
  
  const mean = criticHistory.reduce((a, b) => a + b, 0) / criticHistory.length;
  const variance = criticHistory.reduce((sum, s) => sum + (s - mean) ** 2, 0) / criticHistory.length;
  
  return variance + 0.01;
}

function computeWeightedDistance(
  point: { u: number; v: number },
  anchor: MassEntry
): number {
  const euclidean = Math.sqrt(
    (point.u - anchor.coordinates.u) ** 2 +
    (point.v - anchor.coordinates.v) ** 2
  );
  
  const massWeight = 1 / Math.max(anchor.mass, 0.01);
  
  return euclidean * massWeight;
}

function computeGamma(proteinCount: number): number {
  return 1 + Math.log(1 + proteinCount);
}

function computeOmega(currentK: number): number {
  if (currentK < omegaState.lastK - 0.01) {
    omegaState.epochsWithoutReduction = 0;
  } else {
    omegaState.epochsWithoutReduction++;
  }
  omegaState.lastK = currentK;
  
  const stagnationFactor = omegaState.epochsWithoutReduction / 10;
  return omegaState.base * (1 + omegaState.alpha * stagnationFactor);
}

export function calculateCurvature(
  point: { u: number; v: number }
): CurvatureResult {
  const masses = semanticMassRegistry.getRawMasses();
  
  const neighbors = masses.filter(m => {
    const d = Math.sqrt(
      (m.coordinates.u - point.u) ** 2 +
      (m.coordinates.v - point.v) ** 2
    );
    return d <= CURVATURE_CONFIG.neighborhoodRadius;
  });
  
  const anchors = masses
    .filter(m => m.mass >= CURVATURE_CONFIG.minMassForAnchor)
    .sort((a, b) => b.mass - a.mass);
  
  let sumED = 0;
  let entropySum = 0;
  let nearestAnchor: { address: string; mass: number; distance: number } | null = null;
  let nearestDistance = Infinity;
  
  for (const neighbor of neighbors) {
    const E_i = computeEntropy(neighbor);
    entropySum += E_i;
    
    let D_i: number;
    
    if (anchors.length > 0) {
      let minD = Infinity;
      for (const anchor of anchors) {
        const d = computeWeightedDistance(neighbor.coordinates, anchor);
        if (d < minD) {
          minD = d;
        }
        
        const rawDist = Math.sqrt(
          (point.u - anchor.coordinates.u) ** 2 +
          (point.v - anchor.coordinates.v) ** 2
        );
        if (rawDist < nearestDistance) {
          nearestDistance = rawDist;
          nearestAnchor = {
            address: anchor.address,
            mass: anchor.mass,
            distance: rawDist
          };
        }
      }
      D_i = minD;
    } else {
      D_i = Math.sqrt(
        (neighbor.coordinates.u - point.u) ** 2 +
        (neighbor.coordinates.v - point.v) ** 2
      ) + 0.1;
    }
    
    sumED += E_i * D_i;
  }
  
  const gamma = computeGamma(proteinCount);
  
  let baseK: number;
  if (neighbors.length > 0) {
    baseK = Math.sqrt(sumED / gamma);
  } else {
    baseK = CURVATURE_CONFIG.defaultKForEmpty;
  }
  
  const omega = computeOmega(baseK);
  const K = baseK + omega;
  
  let tier: CognitiveTier;
  if (K < CURVATURE_CONFIG.tau_low) {
    tier = 'reflex';
  } else if (K < CURVATURE_CONFIG.tau_high) {
    tier = 'heuristic';
  } else {
    tier = 'creative';
  }
  
  return {
    K,
    tier,
    components: {
      entropySum,
      weightedDistanceSum: sumED,
      gamma,
      omega,
      neighborCount: neighbors.length,
      anchorCount: anchors.length
    },
    nearestAttractor: nearestAnchor
  };
}

export function getTierForPoint(u: number, v: number): CognitiveTier {
  return calculateCurvature({ u, v }).tier;
}

export function resetOmegaState(): void {
  omegaState = {
    base: 0.05,
    alpha: 0.1,
    epochsWithoutReduction: 0,
    lastK: Infinity
  };
}
