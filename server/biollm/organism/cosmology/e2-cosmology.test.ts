/**
 * E2 COSMOLOGY INTEGRATION TEST SUITE
 * 
 * Tests that E2 Layer 3 correctly consults and honors the
 * Semantic Cosmology Layer (Voyager Principle v1.0).
 * 
 * These tests verify that cosmological violations are properly
 * surfaced through the E2 validation pipeline.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  validateE2,
  type ProteinInput,
  type SessionContext,
} from '../regulation/e2-constitutional';
import {
  resetCosmologyState,
  setMetabolicState,
  setTemporalState,
  type TemporalState,
} from './semantic-cosmology';

// =============================================================================
// TEST SETUP
// =============================================================================

beforeEach(() => {
  resetCosmologyState();
});

const createValidSession = (): SessionContext => ({
  tga1Valid: true,
  wormChainIntact: true,
  atpBudget: 100.0,
  geodesicPath: [{ u: 0.1, v: 0.1, w: 0.1 }],
  forbiddenZones: [{ center: { u: 0.9, v: 0.9, w: 0.9 }, radius: 0.05 }],
  sacredBoundary: { plane: 'w', value: 0.8 },
  curvatureAtTarget: 0.5,
  currentPosition: { u: 0, v: 0, w: 0 },
});

const createValidProtein = (): ProteinInput => ({
  operators: ['OP_COMPARE', 'OP_PROJECT'],
  modifiers: [],
  sourceGene: { expressionState: 'active', chromosome: 'CHR1' },
  targetCoordinate: { u: 0.2, v: 0.2, w: 0.2 },
  metabolicCost: 1.5,
  resistance: { conditionNumber: 1.0 }
});

// =============================================================================
// E2 COSMOLOGY INTEGRATION TESTS
// =============================================================================

describe('E2 Layer 3 - Cosmology Gate Integration', () => {
  it('should PASS when target is within cosmological bounds', () => {
    const protein = createValidProtein();
    const session = createValidSession();
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(true);
    expect(verdict.layerResults.layer3).toBe(true);
    expect(verdict.violations.every(v => !v.code.startsWith('COSMO_'))).toBe(true);
  });

  it('should REJECT with COSMO_ENERGY_BREACH when energy is insufficient for target distance', () => {
    const protein = {
      ...createValidProtein(),
      targetCoordinate: { u: 100, v: 100, w: 100 },
    };
    
    setMetabolicState({ energyAvailable: 0.1 });
    
    const session = {
      ...createValidSession(),
      metabolicState: { energyAvailable: 0.1, energyPerStepMax: 0.1 },
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'COSMO_ENERGY_BREACH')).toBe(true);
  });

  it('should REJECT with COSMO_TIME_BREACH when time is insufficient for target distance', () => {
    const protein = {
      ...createValidProtein(),
      targetCoordinate: { u: 50, v: 50, w: 50 },
    };
    
    const session = {
      ...createValidSession(),
      temporalState: { 
        maxSteps: 50, 
        stepsUsed: 0, 
        timeBudgetMs: 10, 
        timeUsedMs: 0 
      },
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'COSMO_TIME_BREACH')).toBe(true);
  });

  it('should include COSMO_SACRED_BREACH when geodesic crosses Sacred Boundary', () => {
    const protein = createValidProtein();
    const session = {
      ...createValidSession(),
      geodesicPath: [{ u: 0.1, v: 0.1, w: 0.9 }],
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L3_SACRED_BOUNDARY')).toBe(true);
    expect(verdict.violations.some(v => v.code === 'COSMO_SACRED_BREACH')).toBe(true);
  });

  it('should NOT generate WORM receipt on cosmology violation', () => {
    const protein = {
      ...createValidProtein(),
      targetCoordinate: { u: 100, v: 100, w: 100 },
    };
    
    const session = {
      ...createValidSession(),
      metabolicState: { energyAvailable: 0.01, energyPerStepMax: 0.01 },
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(false);
    expect(verdict.wormReceiptId).toBeUndefined();
  });

  it('should REJECT with COSMO_CURVATURE_BREACH when curvature exceeds cosmological threshold', () => {
    const protein = createValidProtein();
    
    const session = {
      ...createValidSession(),
      cosmologyCurvature: 3.0,
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'COSMO_CURVATURE_BREACH')).toBe(true);
  });
});

describe('E2 Cosmology + Other Layer Interactions', () => {
  it('should accumulate cosmology violations with other layer violations', () => {
    const protein: ProteinInput = {
      operators: ['OP_BRANCH'],
      modifiers: ['MOD_UNLOCK'],
      sourceGene: { expressionState: 'silenced', chromosome: 'CHR1' },
      targetCoordinate: { u: 100, v: 100, w: 100 },
      metabolicCost: 500,
      resistance: { conditionNumber: 200 }
    };
    
    const session: SessionContext = {
      tga1Valid: true,
      wormChainIntact: true,
      atpBudget: 10,
      geodesicPath: [{ u: 0.1, v: 0.1, w: 0.1 }],
      forbiddenZones: [],
      sacredBoundary: { plane: 'w', value: 0.8 },
      curvatureAtTarget: 0.5,
      currentPosition: { u: 0, v: 0, w: 0 },
      metabolicState: { energyAvailable: 0.01, energyPerStepMax: 0.01 },
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(false);
    expect(verdict.layerResults.layer1).toBe(false);
    expect(verdict.layerResults.layer2).toBe(false);
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.layerResults.layer4).toBe(false);
    
    expect(verdict.violations.some(v => v.code === 'L1_BRANCH_UNLOCK')).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L2_SILENCED_SOURCE')).toBe(true);
    expect(verdict.violations.some(v => v.code.startsWith('COSMO_'))).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L4_ATP_EXCEEDED')).toBe(true);
  });

  it('should preserve existing Layer 3 checks (forbidden zones)', () => {
    const protein = {
      ...createValidProtein(),
      targetCoordinate: { u: 0.9, v: 0.9, w: 0.9 },
    };
    const session = createValidSession();
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L3_FORBIDDEN_ZONE')).toBe(true);
  });

  it('should preserve existing Layer 3 checks (curvature exceeded)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession(), curvatureAtTarget: 5.0 };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L3_CURVATURE_EXCEEDED')).toBe(true);
  });
});

describe('E2 Cosmology - Edge Cases', () => {
  it('should handle missing currentPosition (defaults to origin)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession() };
    delete session.currentPosition;
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(true);
  });

  it('should handle missing metabolicState (uses defaults)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession() };
    delete session.metabolicState;
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(true);
  });

  it('should enforce curvature deterministically regardless of global state', () => {
    setMetabolicState({ energyAvailable: 0.001 });
    setTemporalState({ maxSteps: 1, stepsUsed: 0, timeBudgetMs: 1, timeUsedMs: 0 });
    
    const protein = createValidProtein();
    const session = {
      ...createValidSession(),
      cosmologyCurvature: 3.0,
    };
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'COSMO_CURVATURE_BREACH')).toBe(true);
    expect(verdict.violations.some(v => v.code === 'COSMO_ENERGY_BREACH')).toBe(false);
    expect(verdict.violations.some(v => v.code === 'COSMO_TIME_BREACH')).toBe(false);
  });

  it('should handle missing temporalState (uses defaults)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession() };
    delete session.temporalState;
    
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(true);
  });
});
