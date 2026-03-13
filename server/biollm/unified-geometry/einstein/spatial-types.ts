/**
 * SPATIAL TYPES — Shared Type Definitions for Einstein Geodesics
 * 
 * Common types used across the geodesic system:
 * - ManifoldCoordinate: Position in (u, v, w) space
 * - Vector3D: Velocity, acceleration, gradients
 * - GlobalTick: Discrete time (from CHR11)
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

export interface Vector3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MutableVector3D {
  x: number;
  y: number;
  z: number;
}

export type GlobalTick = number & { readonly __brand: 'GlobalTick' };

export function createGlobalTick(value: number): GlobalTick {
  return value as GlobalTick;
}

export interface MetricTensor {
  readonly g00: number;
  readonly g01: number;
  readonly g02: number;
  readonly g10: number;
  readonly g11: number;
  readonly g12: number;
  readonly g20: number;
  readonly g21: number;
  readonly g22: number;
}

export interface ChristoffelSymbols {
  readonly gamma0: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  readonly gamma1: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  readonly gamma2: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
}

export interface SpatialState {
  readonly position: ManifoldCoordinate;
  readonly velocity: Vector3D;
  readonly acceleration: Vector3D;
  readonly tick: GlobalTick;
}

export interface GeodesicStepResult {
  readonly from: ManifoldCoordinate;
  readonly to: ManifoldCoordinate;
  readonly velocity: Vector3D;
  readonly acceleration: Vector3D;
  readonly distance: number;
  readonly energyCost: number;
  readonly tick: GlobalTick;
  readonly warpFactor: number;
  readonly density: number;
}

export function zeroVector(): Vector3D {
  return { x: 0, y: 0, z: 0 };
}

export function addVectors(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  };
}

export function subtractVectors(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
  };
}

export function scaleVector(v: Vector3D, scale: number): Vector3D {
  return {
    x: v.x * scale,
    y: v.y * scale,
    z: v.z * scale,
  };
}

export function vectorMagnitude(v: Vector3D): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

export function normalizeVector(v: Vector3D): Vector3D {
  const mag = vectorMagnitude(v);
  if (mag < 1e-10) return zeroVector();
  return scaleVector(v, 1 / mag);
}

export function dotProduct(a: Vector3D, b: Vector3D): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function crossProduct(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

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

export function clampCoordinate(coord: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: Math.max(-1, Math.min(1, coord.u)),
    v: Math.max(-1, Math.min(1, coord.v)),
    w: Math.max(-1, Math.min(1, coord.w)),
  };
}

export function directionBetween(from: ManifoldCoordinate, to: ManifoldCoordinate): Vector3D {
  return normalizeVector({
    x: to.u - from.u,
    y: to.v - from.v,
    z: to.w - from.w,
  });
}

export function coordinateDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export function coordinateToVector(coord: ManifoldCoordinate): Vector3D {
  return { x: coord.u, y: coord.v, z: coord.w };
}

export function vectorToCoordinate(v: Vector3D): ManifoldCoordinate {
  return { u: v.x, v: v.y, w: v.z };
}

export function identityMetric(): MetricTensor {
  return {
    g00: 1, g01: 0, g02: 0,
    g10: 0, g11: 1, g12: 0,
    g20: 0, g21: 0, g22: 1,
  };
}

export function diagonalMetric(lambda: number): MetricTensor {
  return {
    g00: lambda, g01: 0, g02: 0,
    g10: 0, g11: lambda, g12: 0,
    g20: 0, g21: 0, g22: lambda,
  };
}

export function metricDeterminant(g: MetricTensor): number {
  return (
    g.g00 * (g.g11 * g.g22 - g.g12 * g.g21) -
    g.g01 * (g.g10 * g.g22 - g.g12 * g.g20) +
    g.g02 * (g.g10 * g.g21 - g.g11 * g.g20)
  );
}

export function zeroChristoffel(): ChristoffelSymbols {
  const zero: readonly [number, number, number] = [0, 0, 0] as const;
  const zeroMatrix = [zero, zero, zero] as const;
  return {
    gamma0: zeroMatrix,
    gamma1: zeroMatrix,
    gamma2: zeroMatrix,
  };
}
