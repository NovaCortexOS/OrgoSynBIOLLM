/**
 * CURVATURE KERNEL — Golden Tests
 * 
 * These tests verify the curvature kernel behaves correctly.
 * Phase 2.4d: 6 golden tests
 */

import { describe, it, expect } from 'vitest';
import {
  getUnifiedCurvature,
  getNavigationPotential,
  getSemanticCurvature,
  isInBasin,
  setPhysicsMode,
  getPhysicsMode,
} from '../kernel';

describe('CurvatureKernel', () => {
  const testCoord = { u: 0.5, v: 0.5, w: 0.5 };

  it('same coordinate returns similar value (stable within adaptive noise)', () => {
    const a = getNavigationPotential(testCoord);
    const b = getNavigationPotential(testCoord);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
  });

  it('semantic tier routing returns valid tier', () => {
    const result = getSemanticCurvature(testCoord);
    expect(['reflex', 'heuristic', 'creative']).toContain(result.tier);
    expect(typeof result.K).toBe('number');
  });

  it('getNavigationPotential returns finite number', () => {
    const result = getNavigationPotential(testCoord);
    expect(Number.isFinite(result)).toBe(true);
  });

  it('isInBasin returns boolean', () => {
    const result = isInBasin(testCoord);
    expect(typeof result).toBe('boolean');
  });

  it('getUnifiedCurvature returns complete structure', () => {
    const result = getUnifiedCurvature(testCoord);
    expect(result).toHaveProperty('total');
    expect(result).toHaveProperty('components');
    expect(result).toHaveProperty('tier');
    expect(result).toHaveProperty('inBasin');
    expect(result).toHaveProperty('nearestBasin');
    expect(result.components).toHaveProperty('semantic');
    expect(result.components).toHaveProperty('basinPotential');
  });

  it('mode switching does not crash', () => {
    const originalMode = getPhysicsMode();
    expect(() => setPhysicsMode('SEMANTIC')).not.toThrow();
    expect(getPhysicsMode()).toBe('SEMANTIC');
    expect(() => setPhysicsMode('POTENTIAL')).not.toThrow();
    expect(getPhysicsMode()).toBe('POTENTIAL');
    setPhysicsMode(originalMode);
  });
});
