/**
 * SEMANTIC COSMOLOGY LAYER TEST SUITE
 * 
 * Tests the Voyager Principle implementation:
 * - Metabolic horizon (energy breach)
 * - Temporal horizon (time breach)
 * - Sacred boundary (sacred breach)
 * - Pass cases (within all constraints)
 * 
 * These tests verify that physics bounds cognitive exploration.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeAstSnapshot,
  enforceCosmology,
  getMetabolicState,
  getTemporalState,
  setMetabolicState,
  setTemporalState,
  resetCosmologyState,
  isReachable,
  COSMOLOGY_CONSTANTS,
  type AccessibleSemanticsTensor,
  type MetabolicState,
  type TemporalState,
} from './semantic-cosmology';

// =============================================================================
// TEST SETUP
// =============================================================================

beforeEach(() => {
  resetCosmologyState();
});

// =============================================================================
// AST COMPUTATION TESTS
// =============================================================================

describe('Accessible Semantics Tensor (AST) Computation', () => {
  it('should compute AST with default values', () => {
    const ast = computeAstSnapshot();
    
    expect(ast).toBeDefined();
    expect(ast.wells).toHaveLength(3);
    expect(ast.budgets.energyAvailable).toBe(100.0);
    expect(ast.budgets.timeAvailableMs).toBe(10000);
    expect(ast.budgets.maxStepRadius).toBe(COSMOLOGY_CONSTANTS.MAX_STEP_RADIUS);
    expect(ast.horizon.reachableRadius).toBeGreaterThan(0);
    expect(ast.computedAt).toBeLessThanOrEqual(Date.now());
    expect(ast.validFor).toBe(1000);
  });

  it('should include CONSTITUTION, TRUTH, and SELF wells', () => {
    const ast = computeAstSnapshot();
    
    const wellTypes = ast.wells.map(w => w.type);
    expect(wellTypes).toContain('CONSTITUTION');
    expect(wellTypes).toContain('TRUTH');
    expect(wellTypes).toContain('SELF');
  });

  it('should compute energy-limited horizon when energy is low', () => {
    setMetabolicState({ energyAvailable: 0.5 });
    const ast = computeAstSnapshot();
    
    expect(ast.horizon.limitingFactor).toBe('ENERGY');
    expect(ast.horizon.reachableRadius).toBeLessThan(COSMOLOGY_CONSTANTS.MAX_STEP_RADIUS);
  });

  it('should compute time-limited horizon when time is low', () => {
    setTemporalState({ timeBudgetMs: 50, timeUsedMs: 0 });
    const ast = computeAstSnapshot();
    
    expect(ast.horizon.limitingFactor).toBe('TIME');
    expect(ast.horizon.reachableRadius).toBe(50 / COSMOLOGY_CONSTANTS.TIME_PER_UNIT_DISTANCE_MS);
  });

  it('should use provided context over global state', () => {
    const customMetabolic: MetabolicState = { energyAvailable: 5.0, energyPerStepMax: 1.0 };
    const customTemporal: TemporalState = { maxSteps: 10, stepsUsed: 0, timeBudgetMs: 500, timeUsedMs: 0 };
    
    const ast = computeAstSnapshot({
      metabolicState: customMetabolic,
      temporalState: customTemporal,
    });
    
    expect(ast.budgets.energyAvailable).toBe(5.0);
    expect(ast.budgets.timeAvailableMs).toBe(500);
  });
});

// =============================================================================
// METABOLIC STATE TESTS
// =============================================================================

describe('CHR7 Metabolic State', () => {
  it('should return default metabolic state', () => {
    const state = getMetabolicState();
    
    expect(state.energyAvailable).toBe(100.0);
    expect(state.energyPerStepMax).toBe(10.0);
  });

  it('should allow setting metabolic state', () => {
    setMetabolicState({ energyAvailable: 50.0 });
    const state = getMetabolicState();
    
    expect(state.energyAvailable).toBe(50.0);
    expect(state.energyPerStepMax).toBe(10.0);
  });

  it('should reset to defaults', () => {
    setMetabolicState({ energyAvailable: 1.0 });
    resetCosmologyState();
    const state = getMetabolicState();
    
    expect(state.energyAvailable).toBe(100.0);
  });
});

// =============================================================================
// TEMPORAL STATE TESTS
// =============================================================================

describe('CHR11 Temporal State', () => {
  it('should return default temporal state', () => {
    const state = getTemporalState();
    
    expect(state.maxSteps).toBe(50);
    expect(state.stepsUsed).toBe(0);
    expect(state.timeBudgetMs).toBe(10000);
    expect(state.timeUsedMs).toBe(0);
  });

  it('should allow setting temporal state', () => {
    setTemporalState({ stepsUsed: 10, timeUsedMs: 5000 });
    const state = getTemporalState();
    
    expect(state.stepsUsed).toBe(10);
    expect(state.timeUsedMs).toBe(5000);
  });
});

// =============================================================================
// COSMOLOGY ENFORCEMENT TESTS
// =============================================================================

describe('enforceCosmology - Energy Breach', () => {
  it('should REJECT when target exceeds energy horizon', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 1.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: 'ENERGY' },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 5.0, false);
    
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].code).toBe('COSMO_ENERGY_BREACH');
  });

  it('should PASS when target is within energy horizon', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 1.5, false);
    
    expect(result.ok).toBe(true);
    expect(result.violations).toHaveLength(0);
  });
});

describe('enforceCosmology - Time Breach', () => {
  it('should REJECT when target exceeds temporal horizon', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 100, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 1.0, limitingFactor: 'TIME' },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 3.0, false);
    
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].code).toBe('COSMO_TIME_BREACH');
  });

  it('should PASS when target is within temporal horizon', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 5000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 1.0, false);
    
    expect(result.ok).toBe(true);
  });
});

describe('enforceCosmology - Sacred Breach', () => {
  it('should REJECT when trajectory crosses Sacred Boundary', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 0.5, true);
    
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].code).toBe('COSMO_SACRED_BREACH');
    expect(result.violations[0].reason).toContain('Sacred Boundary');
  });

  it('should PASS when trajectory does not cross Sacred Boundary', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 0.5, false);
    
    expect(result.ok).toBe(true);
    expect(result.violations).toHaveLength(0);
  });
});

describe('enforceCosmology - Curvature Breach', () => {
  it('should REJECT when curvature exceeds threshold', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 0.5, false, 3.0);
    
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].code).toBe('COSMO_CURVATURE_BREACH');
  });

  it('should PASS when curvature is at threshold', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 0.5, false, 2.5);
    
    expect(result.ok).toBe(true);
  });

  it('should PASS when curvature is not provided (v1 stub behavior)', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 0.5, false);
    
    expect(result.ok).toBe(true);
  });
});

describe('enforceCosmology - Pass Cases', () => {
  it('should PASS when all constraints are satisfied', () => {
    const ast = computeAstSnapshot();
    
    const result = enforceCosmology(ast, 0.1, false);
    
    expect(result.ok).toBe(true);
    expect(result.violations).toHaveLength(0);
  });

  it('should PASS at exactly the horizon boundary', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 100.0, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 2.0, limitingFactor: null },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 2.0, false);
    
    expect(result.ok).toBe(true);
  });
});

describe('enforceCosmology - Multiple Violations', () => {
  it('should report SACRED_BREACH even with low energy', () => {
    const ast: AccessibleSemanticsTensor = {
      wells: [],
      budgets: { energyAvailable: 0.1, timeAvailableMs: 10000, maxStepRadius: 2.0, curvatureThreshold: 2.5 },
      horizon: { reachableRadius: 0.2, limitingFactor: 'ENERGY' },
      computedAt: Date.now(),
      validFor: 1000,
    };
    
    const result = enforceCosmology(ast, 5.0, true);
    
    expect(result.ok).toBe(false);
    expect(result.violations.length).toBeGreaterThanOrEqual(1);
    expect(result.violations.some(v => v.code === 'COSMO_SACRED_BREACH')).toBe(true);
  });
});

// =============================================================================
// CONVENIENCE FUNCTION TESTS
// =============================================================================

describe('isReachable helper', () => {
  it('should return ok=true for nearby coordinates', () => {
    const result = isReachable(
      { u: 0.1, v: 0.1, w: 0.1 },
      { u: 0, v: 0, w: 0 },
      false
    );
    
    expect(result.ok).toBe(true);
  });

  it('should return ok=false for distant coordinates with low energy', () => {
    setMetabolicState({ energyAvailable: 0.1 });
    
    const result = isReachable(
      { u: 10, v: 10, w: 10 },
      { u: 0, v: 0, w: 0 },
      false
    );
    
    expect(result.ok).toBe(false);
    expect(result.violations.some(v => v.code === 'COSMO_ENERGY_BREACH')).toBe(true);
  });
});

// =============================================================================
// CONSTANTS VERIFICATION
// =============================================================================

describe('Cosmology Constants', () => {
  it('should have expected MAX_STEP_RADIUS', () => {
    expect(COSMOLOGY_CONSTANTS.MAX_STEP_RADIUS).toBe(2.0);
  });

  it('should have expected ENERGY_PER_UNIT_DISTANCE', () => {
    expect(COSMOLOGY_CONSTANTS.ENERGY_PER_UNIT_DISTANCE).toBe(0.5);
  });

  it('should have expected TIME_PER_UNIT_DISTANCE_MS', () => {
    expect(COSMOLOGY_CONSTANTS.TIME_PER_UNIT_DISTANCE_MS).toBe(100);
  });
});
