/**
 * NAVIGATION LAYER
 * 
 * Implements manifold navigation and Lorenz temporal core.
 * "Navigation not prediction" - cognition as movement through semantic space.
 */

import { ManifoldCoordinate, LorenzState, EpochMs, UniqueId } from '../types';

// =============================================================================
// MANIFOLD STATE
// =============================================================================

interface ManifoldPoint {
  id: string;
  coord: ManifoldCoordinate;
  mass: number;
  createdAt: EpochMs;
}

interface ManifoldEdge {
  from: string;
  to: string;
  weight: number;
}

const manifoldPoints = new Map<string, ManifoldPoint>();
const manifoldEdges: ManifoldEdge[] = [];

// =============================================================================
// LORENZ STATE
// =============================================================================

const LORENZ_PARAMS = {
  sigma: 10.0,
  rho: 28.0,
  beta: 8.0 / 3.0,
  dt: 0.01,
};

const ATTRACTOR_BOUNDS = {
  maxX: 50,
  maxY: 50,
  maxZ: 50,
};

let lorenzState: LorenzState = { x: 0, y: 0, z: 0, t: 0 };

// =============================================================================
// MANIFOLD OPERATIONS
// =============================================================================

export function addManifoldPoint(id: string, coord: ManifoldCoordinate, mass: number = 1.0): ManifoldPoint {
  const point: ManifoldPoint = { id, coord, mass, createdAt: Date.now() };
  manifoldPoints.set(id, point);
  return point;
}

export function connectPoints(fromId: string, toId: string, weight: number = 1.0): boolean {
  if (!manifoldPoints.has(fromId) || !manifoldPoints.has(toId)) return false;
  manifoldEdges.push({ from: fromId, to: toId, weight });
  return true;
}

export function getManifoldPoint(id: string): ManifoldPoint | undefined {
  return manifoldPoints.get(id);
}

export function computeMassPotentialProxy(coord: ManifoldCoordinate): number {
  let totalCurvature = 0;
  let count = 0;
  
  for (const point of manifoldPoints.values()) {
    const dist = euclideanDistance(coord, point.coord);
    if (dist > 0 && dist < 2.0) {
      totalCurvature += point.mass / (dist * dist);
      count++;
    }
  }
  
  return count > 0 ? totalCurvature / count : 0;
}

/** @deprecated Use computeMassPotentialProxy - this is potential, not curvature */
export const computeCurvature = computeMassPotentialProxy;

export function euclideanDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export function findGeodesic(fromId: string, toId: string): string[] | null {
  const start = manifoldPoints.get(fromId);
  const end = manifoldPoints.get(toId);
  if (!start || !end) return null;

  // Simple direct path for now
  return [fromId, toId];
}

// =============================================================================
// LORENZ OPERATIONS
// =============================================================================

export function initLorenz(initial?: Partial<LorenzState>): void {
  lorenzState = {
    x: initial?.x ?? 0.1,
    y: initial?.y ?? 0,
    z: initial?.z ?? 0,
    t: Date.now(),
  };
}

export function lorenzStep(): LorenzState {
  const { sigma, rho, beta, dt } = LORENZ_PARAMS;
  const { x, y, z } = lorenzState;
  
  const dx = sigma * (y - x) * dt;
  const dy = (x * (rho - z) - y) * dt;
  const dz = (x * y - beta * z) * dt;
  
  lorenzState = {
    x: x + dx,
    y: y + dy,
    z: z + dz,
    t: Date.now(),
  };
  
  return { ...lorenzState };
}

export function getLorenzState(): LorenzState {
  return { ...lorenzState };
}

export function isWithinAttractor(): boolean {
  const { x, y, z } = lorenzState;
  return (
    Math.abs(x) < ATTRACTOR_BOUNDS.maxX &&
    Math.abs(y) < ATTRACTOR_BOUNDS.maxY &&
    Math.abs(z) < ATTRACTOR_BOUNDS.maxZ
  );
}

// =============================================================================
// METABOLIC COST
// =============================================================================

export function calculateH(mass: number, velocity: number): number {
  return mass * velocity * velocity;
}

export function isTruthAttractor(coord: ManifoldCoordinate): boolean {
  const truthPoint = manifoldPoints.get('truth_attractor');
  if (!truthPoint) return false;
  return euclideanDistance(coord, truthPoint.coord) < 0.5;
}

export function getTemporalVelocity(): number {
  const { x, y, z } = lorenzState;
  return Math.sqrt(x * x + y * y + z * z);
}

// =============================================================================
// RESET
// =============================================================================

export function resetNavigation(): void {
  manifoldPoints.clear();
  manifoldEdges.length = 0;
  lorenzState = { x: 0, y: 0, z: 0, t: 0 };
}
