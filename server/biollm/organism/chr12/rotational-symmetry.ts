/**
 * CHR12 Rotational Symmetry - Pure Mathematics
 * 
 * This module provides coordinate rotation in the Babel manifold.
 * It is PURE MATH. No side effects. No imports from other BioLLM modules.
 * 
 * Step 3: Orbital Spin / OAM Rotational Stability
 */

/** 90 degrees in radians */
export const NINETY_DEGREES = Math.PI / 2;

/** Babel manifold coordinate */
export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

/** Rotation axis - determines which plane the rotation occurs in */
export type RotationAxis = 'u' | 'v' | 'w';

/**
 * Rotate a manifold coordinate around the specified axis.
 * 
 * - Axis 'u': rotation in the v-w plane (v and w change, u stays fixed)
 * - Axis 'v': rotation in the u-w plane (u and w change, v stays fixed)
 * - Axis 'w': rotation in the u-v plane (u and v change, w stays fixed)
 * 
 * @param coord - The coordinate to rotate
 * @param axis - The axis to rotate around
 * @param angleRad - The rotation angle in radians
 * @returns A new coordinate (never mutates input)
 */
export function rotateManifoldCoordinate(
  coord: ManifoldCoordinate,
  axis: RotationAxis,
  angleRad: number
): ManifoldCoordinate {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  switch (axis) {
    case 'u':
      // Rotate in v-w plane, u unchanged
      return {
        u: coord.u,
        v: coord.v * cos - coord.w * sin,
        w: coord.v * sin + coord.w * cos,
      };
    case 'v':
      // Rotate in u-w plane, v unchanged
      return {
        u: coord.u * cos + coord.w * sin,
        v: coord.v,
        w: -coord.u * sin + coord.w * cos,
      };
    case 'w':
      // Rotate in u-v plane, w unchanged
      return {
        u: coord.u * cos - coord.v * sin,
        v: coord.u * sin + coord.v * cos,
        w: coord.w,
      };
  }
}
