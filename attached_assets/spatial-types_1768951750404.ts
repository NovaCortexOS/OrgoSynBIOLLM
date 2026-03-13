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

// =============================================================================
// COORDINATE TYPES
// =============================================================================

/**
 * Position in the (u, v, w) coordinate system
 * 
 * u: Governance ↔ Sensory axis      [-1, 1]
 * v: Memory ↔ Motor axis            [-1, 1]
 * w: Integrity ↔ Metabolic axis     [-1, 1]
 * 
 * Origin (0, 0, 0) = Lorenz Attractor (thermodynamic null state)
 */
export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

/**
 * 3D Vector for velocity, acceleration, gradients
 */
export interface Vector3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Mutable version for internal calculations
 */
export interface MutableVector3D {
  x: number;
  y: number;
  z: number;
}

// =============================================================================
// TIME TYPES
// =============================================================================

/**
 * GlobalTick — Discrete organismic time
 * 
 * Branded type to prevent mixing with regular numbers.
 * Only TickClock can create/increment these.
 */
export type GlobalTick = number & { readonly __brand: 'GlobalTick' };

/**
 * Create a GlobalTick (should only be used by TickClock)
 */
export function createGlobalTick(value: number): GlobalTick {
  return value as GlobalTick;
}

// =============================================================================
// TENSOR TYPES
// =============================================================================

/**
 * 3x3 Metric Tensor
 * 
 * In our conformally flat case: gᵢⱼ = λ(x) × δᵢⱼ
 * But we store the full tensor for generalization.
 */
export interface MetricTensor {
  readonly g00: number;  // g_uu
  readonly g01: number;  // g_uv
  readonly g02: number;  // g_uw
  readonly g10: number;  // g_vu
  readonly g11: number;  // g_vv
  readonly g12: number;  // g_vw
  readonly g20: number;  // g_wu
  readonly g21: number;  // g_wv
  readonly g22: number;  // g_ww
}

/**
 * Christoffel Symbols (connection coefficients)
 * 
 * Γᵢⱼᵏ where i, j are lower indices and k is upper
 * For 3D: 27 components (3 × 3 × 3)
 * 
 * Stored as nested arrays: Γ[k][i][j]
 */
export interface ChristoffelSymbols {
  /** Γᵢⱼ⁰ (u-component of acceleration) */
  readonly gamma0: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  
  /** Γᵢⱼ¹ (v-component of acceleration) */
  readonly gamma1: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  
  /** Γᵢⱼ² (w-component of acceleration) */
  readonly gamma2: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
}

// =============================================================================
// STATE TYPES
// =============================================================================

/**
 * Complete spatial state for Adam
 */
export interface SpatialState {
  readonly position: ManifoldCoordinate;
  readonly velocity: Vector3D;
  readonly acceleration: Vector3D;
  readonly tick: GlobalTick;
}

/**
 * Result of one geodesic step
 */
export interface GeodesicStepResult {
  readonly from: ManifoldCoordinate;
  readonly to: ManifoldCoordinate;
  readonly velocity: Vector3D;
  readonly acceleration: Vector3D;
  readonly distance: number;
  readonly energyCost: number;
  readonly tick: GlobalTick;
  readonly warpFactor: number;  // λ at destination
  readonly density: number;     // ρ at destination
}

// =============================================================================
// VECTOR OPERATIONS
// =============================================================================

/**
 * Create a zero vector
 */
export function zeroVector(): Vector3D {
  return { x: 0, y: 0, z: 0 };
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
 * Subtract vectors (a - b)
 */
export function subtractVectors(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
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
  if (mag < 1e-10) return zeroVector();
  return scaleVector(v, 1 / mag);
}

/**
 * Dot product
 */
export function dotProduct(a: Vector3D, b: Vector3D): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Cross product
 */
export function crossProduct(a: Vector3D, b: Vector3D): Vector3D {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

// =============================================================================
// COORDINATE OPERATIONS
// =============================================================================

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
 * Clamp coordinate to bounds [-1, 1]
 */
export function clampCoordinate(coord: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: Math.max(-1, Math.min(1, coord.u)),
    v: Math.max(-1, Math.min(1, coord.v)),
    w: Math.max(-1, Math.min(1, coord.w)),
  };
}

/**
 * Direction from one coordinate to another (as Vector3D)
 */
export function directionBetween(from: ManifoldCoordinate, to: ManifoldCoordinate): Vector3D {
  return normalizeVector({
    x: to.u - from.u,
    y: to.v - from.v,
    z: to.w - from.w,
  });
}

/**
 * Distance between coordinates
 */
export function coordinateDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Convert coordinate to vector (for calculations)
 */
export function coordinateToVector(coord: ManifoldCoordinate): Vector3D {
  return { x: coord.u, y: coord.v, z: coord.w };
}

/**
 * Convert vector to coordinate
 */
export function vectorToCoordinate(v: Vector3D): ManifoldCoordinate {
  return { u: v.x, v: v.y, w: v.z };
}

// =============================================================================
// METRIC TENSOR OPERATIONS
// =============================================================================

/**
 * Create identity metric (flat space)
 */
export function identityMetric(): MetricTensor {
  return {
    g00: 1, g01: 0, g02: 0,
    g10: 0, g11: 1, g12: 0,
    g20: 0, g21: 0, g22: 1,
  };
}

/**
 * Create diagonal metric from warp factor λ
 * 
 * gᵢⱼ = λ × δᵢⱼ
 */
export function diagonalMetric(lambda: number): MetricTensor {
  return {
    g00: lambda, g01: 0, g02: 0,
    g10: 0, g11: lambda, g12: 0,
    g20: 0, g21: 0, g22: lambda,
  };
}

/**
 * Get metric tensor determinant (for volume element)
 */
export function metricDeterminant(g: MetricTensor): number {
  // For 3x3 matrix
  return (
    g.g00 * (g.g11 * g.g22 - g.g12 * g.g21) -
    g.g01 * (g.g10 * g.g22 - g.g12 * g.g20) +
    g.g02 * (g.g10 * g.g21 - g.g11 * g.g20)
  );
}

/**
 * Create zero Christoffel symbols
 */
export function zeroChristoffel(): ChristoffelSymbols {
  const zero: readonly [number, number, number] = [0, 0, 0] as const;
  const zeroMatrix = [zero, zero, zero] as const;
  return {
    gamma0: zeroMatrix,
    gamma1: zeroMatrix,
    gamma2: zeroMatrix,
  };
}
