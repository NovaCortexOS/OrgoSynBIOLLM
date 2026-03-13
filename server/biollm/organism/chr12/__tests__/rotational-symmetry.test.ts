/**
 * Rotational Symmetry Tests - Pure Math Verification
 * 
 * These tests verify the rotation helper works correctly.
 * They do NOT test OAM transitions, temporal pipeline, or physics.
 * 
 * Step 3: Orbital Spin / OAM Rotational Stability
 */

import { describe, it, expect } from 'vitest';
import {
  rotateManifoldCoordinate,
  NINETY_DEGREES,
  ManifoldCoordinate,
} from '../rotational-symmetry';

describe('rotational-symmetry', () => {
  const EPSILON = 1e-10;

  function expectClose(actual: number, expected: number): void {
    expect(Math.abs(actual - expected)).toBeLessThan(EPSILON);
  }

  function expectCoordClose(actual: ManifoldCoordinate, expected: ManifoldCoordinate): void {
    expectClose(actual.u, expected.u);
    expectClose(actual.v, expected.v);
    expectClose(actual.w, expected.w);
  }

  describe('NINETY_DEGREES constant', () => {
    it('should equal π/2', () => {
      expectClose(NINETY_DEGREES, Math.PI / 2);
    });
  });

  describe('rotateManifoldCoordinate', () => {
    describe('rotation around u-axis (v-w plane)', () => {
      it('should leave u unchanged', () => {
        const coord: ManifoldCoordinate = { u: 0.5, v: 0.3, w: 0.2 };
        const rotated = rotateManifoldCoordinate(coord, 'u', NINETY_DEGREES);
        expectClose(rotated.u, 0.5);
      });

      it('should rotate (0, 1, 0) to (0, 0, 1)', () => {
        const coord: ManifoldCoordinate = { u: 0, v: 1, w: 0 };
        const rotated = rotateManifoldCoordinate(coord, 'u', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: 0, w: 1 });
      });

      it('should rotate (0, 0, 1) to (0, -1, 0)', () => {
        const coord: ManifoldCoordinate = { u: 0, v: 0, w: 1 };
        const rotated = rotateManifoldCoordinate(coord, 'u', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: -1, w: 0 });
      });
    });

    describe('rotation around v-axis (u-w plane)', () => {
      it('should leave v unchanged', () => {
        const coord: ManifoldCoordinate = { u: 0.5, v: 0.3, w: 0.2 };
        const rotated = rotateManifoldCoordinate(coord, 'v', NINETY_DEGREES);
        expectClose(rotated.v, 0.3);
      });

      it('should rotate (1, 0, 0) to (0, 0, -1)', () => {
        const coord: ManifoldCoordinate = { u: 1, v: 0, w: 0 };
        const rotated = rotateManifoldCoordinate(coord, 'v', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: 0, w: -1 });
      });

      it('should rotate (0, 0, 1) to (1, 0, 0)', () => {
        const coord: ManifoldCoordinate = { u: 0, v: 0, w: 1 };
        const rotated = rotateManifoldCoordinate(coord, 'v', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 1, v: 0, w: 0 });
      });
    });

    describe('rotation around w-axis (u-v plane)', () => {
      it('should leave w unchanged', () => {
        const coord: ManifoldCoordinate = { u: 0.5, v: 0.3, w: 0.2 };
        const rotated = rotateManifoldCoordinate(coord, 'w', NINETY_DEGREES);
        expectClose(rotated.w, 0.2);
      });

      it('should rotate (1, 0, 0) to (0, 1, 0)', () => {
        const coord: ManifoldCoordinate = { u: 1, v: 0, w: 0 };
        const rotated = rotateManifoldCoordinate(coord, 'w', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: 1, w: 0 });
      });

      it('should rotate (0, 1, 0) to (-1, 0, 0)', () => {
        const coord: ManifoldCoordinate = { u: 0, v: 1, w: 0 };
        const rotated = rotateManifoldCoordinate(coord, 'w', NINETY_DEGREES);
        expectCoordClose(rotated, { u: -1, v: 0, w: 0 });
      });
    });

    describe('rotation preserves magnitude', () => {
      it('should preserve vector length for arbitrary rotations', () => {
        const coord: ManifoldCoordinate = { u: 0.6, v: 0.7, w: 0.8 };
        const originalMag = Math.sqrt(coord.u ** 2 + coord.v ** 2 + coord.w ** 2);

        for (const axis of ['u', 'v', 'w'] as const) {
          const rotated = rotateManifoldCoordinate(coord, axis, NINETY_DEGREES);
          const rotatedMag = Math.sqrt(rotated.u ** 2 + rotated.v ** 2 + rotated.w ** 2);
          expectClose(rotatedMag, originalMag);
        }
      });
    });

    describe('identity and inverse', () => {
      it('should return to original after 4x 90° rotations', () => {
        const coord: ManifoldCoordinate = { u: 0.3, v: 0.5, w: 0.7 };

        for (const axis of ['u', 'v', 'w'] as const) {
          let rotated = coord;
          for (let i = 0; i < 4; i++) {
            rotated = rotateManifoldCoordinate(rotated, axis, NINETY_DEGREES);
          }
          expectCoordClose(rotated, coord);
        }
      });

      it('should return original when rotating by 0', () => {
        const coord: ManifoldCoordinate = { u: 0.3, v: 0.5, w: 0.7 };
        for (const axis of ['u', 'v', 'w'] as const) {
          const rotated = rotateManifoldCoordinate(coord, axis, 0);
          expectCoordClose(rotated, coord);
        }
      });
    });

    describe('governance sector rotation', () => {
      it('should correctly rotate GOVERNANCE position (0.9, 0, 0) around w-axis', () => {
        const governance: ManifoldCoordinate = { u: 0.9, v: 0, w: 0 };
        const rotated = rotateManifoldCoordinate(governance, 'w', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: 0.9, w: 0 });
      });

      it('should correctly rotate GOVERNANCE position (0.9, 0, 0) around v-axis', () => {
        const governance: ManifoldCoordinate = { u: 0.9, v: 0, w: 0 };
        const rotated = rotateManifoldCoordinate(governance, 'v', NINETY_DEGREES);
        expectCoordClose(rotated, { u: 0, v: 0, w: -0.9 });
      });
    });
  });
});
