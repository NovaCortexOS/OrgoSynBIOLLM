/**
 * BioLLM Unified Geometry — Vector Mathematics
 * 
 * Core mathematical operations for manifold coordinates,
 * tangent vectors, and tensor operations.
 */

import { ManifoldCoordinate, TangentVector, SymmetricTensor3 } from '../types';

// ═══════════════════════════════════════════════════════════════════════════
// COORDINATE OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a coordinate from components.
 */
export function coord(u: number, v: number, w: number): ManifoldCoordinate {
  return { u, v, w };
}

/**
 * The constitutional center — heart of the manifold.
 */
export const CONSTITUTIONAL_CENTER: ManifoldCoordinate = coord(0.5, 0.5, 0.5);

/**
 * Add two coordinates (vector addition).
 */
export function addCoord(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u + b.u,
    v: a.v + b.v,
    w: a.w + b.w,
  };
}

/**
 * Subtract coordinates (a - b).
 */
export function subCoord(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u - b.u,
    v: a.v - b.v,
    w: a.w - b.w,
  };
}

/**
 * Scale a coordinate by a scalar.
 */
export function scaleCoord(x: ManifoldCoordinate, s: number): ManifoldCoordinate {
  return {
    u: x.u * s,
    v: x.v * s,
    w: x.w * s,
  };
}

/**
 * Linear interpolation between two coordinates.
 */
export function lerpCoord(a: ManifoldCoordinate, b: ManifoldCoordinate, t: number): ManifoldCoordinate {
  return {
    u: a.u + (b.u - a.u) * t,
    v: a.v + (b.v - a.v) * t,
    w: a.w + (b.w - a.w) * t,
  };
}

/**
 * Clamp a coordinate to the unit cube [0, 1]³.
 */
export function clampCoord(x: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: Math.max(0, Math.min(1, x.u)),
    v: Math.max(0, Math.min(1, x.v)),
    w: Math.max(0, Math.min(1, x.w)),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// DISTANCE FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Euclidean distance between two coordinates.
 */
export function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Squared Euclidean distance (faster when only comparing).
 */
export function distanceSquared(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return du * du + dv * dv + dw * dw;
}

/**
 * Distance from a point to the constitutional center.
 */
export function distanceToCenter(x: ManifoldCoordinate): number {
  return distance(x, CONSTITUTIONAL_CENTER);
}

// ═══════════════════════════════════════════════════════════════════════════
// TANGENT VECTOR OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a tangent vector from components.
 */
export function tangent(du: number, dv: number, dw: number): TangentVector {
  return { du, dv, dw };
}

/**
 * Zero tangent vector.
 */
export const ZERO_TANGENT: TangentVector = tangent(0, 0, 0);

/**
 * Add two tangent vectors.
 */
export function addTangent(a: TangentVector, b: TangentVector): TangentVector {
  return {
    du: a.du + b.du,
    dv: a.dv + b.dv,
    dw: a.dw + b.dw,
  };
}

/**
 * Subtract tangent vectors (a - b).
 */
export function subTangent(a: TangentVector, b: TangentVector): TangentVector {
  return {
    du: a.du - b.du,
    dv: a.dv - b.dv,
    dw: a.dw - b.dw,
  };
}

/**
 * Scale a tangent vector.
 */
export function scaleTangent(v: TangentVector, s: number): TangentVector {
  return {
    du: v.du * s,
    dv: v.dv * s,
    dw: v.dw * s,
  };
}

/**
 * Negate a tangent vector.
 */
export function negateTangent(v: TangentVector): TangentVector {
  return scaleTangent(v, -1);
}

/**
 * Magnitude (length) of a tangent vector.
 */
export function magnitude(v: TangentVector): number {
  return Math.sqrt(v.du * v.du + v.dv * v.dv + v.dw * v.dw);
}

/**
 * Squared magnitude (faster for comparisons).
 */
export function magnitudeSquared(v: TangentVector): number {
  return v.du * v.du + v.dv * v.dv + v.dw * v.dw;
}

/**
 * Normalize a tangent vector to unit length.
 * Returns zero vector if input is zero.
 */
export function normalize(v: TangentVector): TangentVector {
  const mag = magnitude(v);
  if (mag < 1e-10) {
    return ZERO_TANGENT;
  }
  return scaleTangent(v, 1 / mag);
}

/**
 * Dot product of two tangent vectors.
 */
export function dot(a: TangentVector, b: TangentVector): number {
  return a.du * b.du + a.dv * b.dv + a.dw * b.dw;
}

/**
 * Cross product of two tangent vectors.
 */
export function cross(a: TangentVector, b: TangentVector): TangentVector {
  return {
    du: a.dv * b.dw - a.dw * b.dv,
    dv: a.dw * b.du - a.du * b.dw,
    dw: a.du * b.dv - a.dv * b.du,
  };
}

/**
 * Convert a coordinate difference to a tangent vector.
 */
export function coordToTangent(diff: ManifoldCoordinate): TangentVector {
  return { du: diff.u, dv: diff.v, dw: diff.w };
}

/**
 * Apply a tangent vector to a coordinate.
 */
export function applyTangent(x: ManifoldCoordinate, v: TangentVector, dt: number = 1): ManifoldCoordinate {
  return {
    u: x.u + v.du * dt,
    v: x.v + v.dv * dt,
    w: x.w + v.dw * dt,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// TENSOR OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create an identity tensor (metric for flat space).
 */
export function identityTensor(): SymmetricTensor3 {
  return {
    uu: 1, uv: 0, uw: 0,
    vv: 1, vw: 0,
    ww: 1,
  };
}

/**
 * Apply a symmetric tensor to a vector: T·v.
 */
export function applyTensor(T: SymmetricTensor3, v: TangentVector): TangentVector {
  return {
    du: T.uu * v.du + T.uv * v.dv + T.uw * v.dw,
    dv: T.uv * v.du + T.vv * v.dv + T.vw * v.dw,
    dw: T.uw * v.du + T.vw * v.dv + T.ww * v.dw,
  };
}

/**
 * Compute v^T · T · v (quadratic form).
 */
export function quadraticForm(T: SymmetricTensor3, v: TangentVector): number {
  return dot(v, applyTensor(T, v));
}

/**
 * Scale a tensor by a scalar.
 */
export function scaleTensor(T: SymmetricTensor3, s: number): SymmetricTensor3 {
  return {
    uu: T.uu * s, uv: T.uv * s, uw: T.uw * s,
    vv: T.vv * s, vw: T.vw * s,
    ww: T.ww * s,
  };
}

/**
 * Add two tensors.
 */
export function addTensor(A: SymmetricTensor3, B: SymmetricTensor3): SymmetricTensor3 {
  return {
    uu: A.uu + B.uu, uv: A.uv + B.uv, uw: A.uw + B.uw,
    vv: A.vv + B.vv, vw: A.vw + B.vw,
    ww: A.ww + B.ww,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// NUMERICAL GRADIENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute numerical gradient of a scalar field.
 */
export function numericalGradient(
  field: (x: ManifoldCoordinate) => number,
  x: ManifoldCoordinate,
  epsilon: number = 0.001
): TangentVector {
  const pu = field({ ...x, u: x.u + epsilon });
  const mu = field({ ...x, u: x.u - epsilon });
  const pv = field({ ...x, v: x.v + epsilon });
  const mv = field({ ...x, v: x.v - epsilon });
  const pw = field({ ...x, w: x.w + epsilon });
  const mw = field({ ...x, w: x.w - epsilon });
  
  return {
    du: (pu - mu) / (2 * epsilon),
    dv: (pv - mv) / (2 * epsilon),
    dw: (pw - mw) / (2 * epsilon),
  };
}

/**
 * Compute numerical Hessian of a scalar field.
 */
export function numericalHessian(
  field: (x: ManifoldCoordinate) => number,
  x: ManifoldCoordinate,
  epsilon: number = 0.001
): SymmetricTensor3 {
  const f0 = field(x);
  
  // Second partial derivatives (diagonal)
  const fuu = (field({ ...x, u: x.u + epsilon }) + field({ ...x, u: x.u - epsilon }) - 2 * f0) / (epsilon * epsilon);
  const fvv = (field({ ...x, v: x.v + epsilon }) + field({ ...x, v: x.v - epsilon }) - 2 * f0) / (epsilon * epsilon);
  const fww = (field({ ...x, w: x.w + epsilon }) + field({ ...x, w: x.w - epsilon }) - 2 * f0) / (epsilon * epsilon);
  
  // Mixed partial derivatives (off-diagonal)
  const fuv = (
    field({ ...x, u: x.u + epsilon, v: x.v + epsilon }) -
    field({ ...x, u: x.u + epsilon, v: x.v - epsilon }) -
    field({ ...x, u: x.u - epsilon, v: x.v + epsilon }) +
    field({ ...x, u: x.u - epsilon, v: x.v - epsilon })
  ) / (4 * epsilon * epsilon);
  
  const fuw = (
    field({ ...x, u: x.u + epsilon, w: x.w + epsilon }) -
    field({ ...x, u: x.u + epsilon, w: x.w - epsilon }) -
    field({ ...x, u: x.u - epsilon, w: x.w + epsilon }) +
    field({ ...x, u: x.u - epsilon, w: x.w - epsilon })
  ) / (4 * epsilon * epsilon);
  
  const fvw = (
    field({ ...x, v: x.v + epsilon, w: x.w + epsilon }) -
    field({ ...x, v: x.v + epsilon, w: x.w - epsilon }) -
    field({ ...x, v: x.v - epsilon, w: x.w + epsilon }) +
    field({ ...x, v: x.v - epsilon, w: x.w - epsilon })
  ) / (4 * epsilon * epsilon);
  
  return {
    uu: fuu, uv: fuv, uw: fuw,
    vv: fvv, vw: fvw,
    ww: fww,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// GEOMETRIC UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Project a point onto a sphere centered at origin.
 */
export function projectToSphere(x: ManifoldCoordinate, center: ManifoldCoordinate, radius: number): ManifoldCoordinate {
  const diff = subCoord(x, center);
  const dist = distance(x, center);
  
  if (dist < 1e-10) {
    // At center, project to arbitrary point on sphere
    return addCoord(center, coord(radius, 0, 0));
  }
  
  const scale = radius / dist;
  return addCoord(center, scaleCoord(diff, scale));
}

/**
 * Reflect a vector off a surface with given normal.
 */
export function reflect(v: TangentVector, normal: TangentVector): TangentVector {
  const n = normalize(normal);
  const d = 2 * dot(v, n);
  return subTangent(v, scaleTangent(n, d));
}

/**
 * Compute the angle between two vectors (radians).
 */
export function angle(a: TangentVector, b: TangentVector): number {
  const magA = magnitude(a);
  const magB = magnitude(b);
  
  if (magA < 1e-10 || magB < 1e-10) {
    return 0;
  }
  
  const cosAngle = dot(a, b) / (magA * magB);
  return Math.acos(Math.max(-1, Math.min(1, cosAngle)));
}

/**
 * Compute alignment (cosine of angle) between two vectors.
 * Returns 1 for parallel, 0 for perpendicular, -1 for anti-parallel.
 */
export function alignment(a: TangentVector, b: TangentVector): number {
  const magA = magnitude(a);
  const magB = magnitude(b);
  
  if (magA < 1e-10 || magB < 1e-10) {
    return 0;
  }
  
  return dot(a, b) / (magA * magB);
}
