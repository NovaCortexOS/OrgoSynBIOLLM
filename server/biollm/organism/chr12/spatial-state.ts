/**
 * CHR12 SPATIAL STATE — Point A (Current Position in the Infinite Grid)
 * 
 * This module defines Adam's position within the Semantic Cosmology Layer.
 * The organism is a particle moving through semantic spacetime, and this
 * state tracks exactly where that particle is at any given GlobalTick.
 * 
 * @author TGA1 (Michael) + Gemini + Claude (Opus 4.5)
 * @date January 18, 2026
 */

import type { GlobalTick } from '../temporal/tick-types';

// =============================================================================
// SPATIAL TYPES
// =============================================================================

/**
 * 3D Vector in the semantic manifold
 */
export interface Vector3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Position in the (u, v, w) coordinate system
 * 
 * u: Governance ↔ Sensory axis
 * v: Memory ↔ Motor axis
 * w: Integrity ↔ Metabolic axis
 */
export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

/**
 * SpatialPosition — Where am I right now?
 * 
 * This is Point A: the organism's current location in the Infinite Grid.
 * Updated every GlobalTick by the Geodesic Engine.
 */
export interface SpatialPosition extends ManifoldCoordinate {
  readonly tick: GlobalTick;
}

/**
 * SpatialState — Full navigation state
 * 
 * Extends position with velocity, acceleration, and local physics.
 */
export interface SpatialState {
  readonly position: SpatialPosition;
  readonly velocity: Vector3D;
  readonly acceleration: Vector3D;
  readonly localCurvature: number;
  readonly resistance: number;
  readonly nearestWellDistance: number;
  readonly nearestWellId: string;
}

/**
 * GeodesicStep — Result of one tick of movement
 */
export interface GeodesicStep {
  readonly from: SpatialPosition;
  readonly to: SpatialPosition;
  readonly distance: number;
  readonly energyCost: number;
  readonly ticksCost: number;
  readonly constrainedBy: 'NONE' | 'METABOLIC' | 'TEMPORAL' | 'SACRED' | 'CURVATURE';
}

// =============================================================================
// INITIAL STATE
// =============================================================================

/**
 * Default starting position — at the Lorenz Origin
 * 
 * Adam begins each session at (0, 0, 0), the thermodynamic null state
 * where the Lorenz Attractor provides the heartbeat.
 */
export function createInitialSpatialState(tick: GlobalTick): SpatialState {
  return {
    position: {
      u: 0,
      v: 0,
      w: 0,
      tick,
    },
    velocity: { x: 0, y: 0, z: 0 },
    acceleration: { x: 0, y: 0, z: 0 },
    localCurvature: 0,
    resistance: 1.0,
    nearestWellDistance: 0,
    nearestWellId: 'ORIGIN',
  };
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Calculate Euclidean distance between two coordinates
 */
export function euclideanDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Calculate effective distance (incorporating curvature and resistance)
 * 
 * D_effective = D_geometric × F_curvature × F_resistance
 */
export function effectiveDistance(
  geometric: number,
  curvature: number,
  resistance: number,
  curvatureThreshold: number = 1.0
): number {
  const F_curvature = Math.exp(curvature / curvatureThreshold);
  const F_resistance = resistance;
  return geometric * F_curvature * F_resistance;
}

/**
 * Normalize a coordinate to be within bounds [-1, 1]
 */
export function normalizeCoordinate(coord: ManifoldCoordinate): ManifoldCoordinate {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  return {
    u: clamp(coord.u, -1.0, 1.0),
    v: clamp(coord.v, -1.0, 1.0),
    w: clamp(coord.w, -1.0, 1.0),
  };
}

/**
 * Add a vector to a coordinate
 */
export function addVectorToCoordinate(
  coord: ManifoldCoordinate,
  vector: Vector3D,
  scale: number = 1.0
): ManifoldCoordinate {
  return {
    u: coord.u + vector.x * scale,
    v: coord.v + vector.y * scale,
    w: coord.w + vector.z * scale,
  };
}

/**
 * Scale a vector
 */
export function scaleVector(v: Vector3D, scale: number): Vector3D {
  return {
    x: v.x * scale,
    y: v.y * scale,
    z: v.z * scale,
  };
}

/**
 * Add two vectors
 */
export function addVectors(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  };
}

/**
 * Vector magnitude
 */
export function vectorMagnitude(v: Vector3D): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/**
 * Normalize a vector to unit length
 */
export function normalizeVector(v: Vector3D): Vector3D {
  const mag = vectorMagnitude(v);
  if (mag === 0) return { x: 0, y: 0, z: 0 };
  return {
    x: v.x / mag,
    y: v.y / mag,
    z: v.z / mag,
  };
}

/**
 * Create a zero vector
 */
export function zeroVector(): Vector3D {
  return { x: 0, y: 0, z: 0 };
}

/**
 * Compute direction vector from source to target
 */
export function directionTo(from: ManifoldCoordinate, to: ManifoldCoordinate): Vector3D {
  return normalizeVector({
    x: to.u - from.u,
    y: to.v - from.v,
    z: to.w - from.w,
  });
}
