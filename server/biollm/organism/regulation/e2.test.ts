/**
 * E2 CONSTITUTIONAL VALIDATOR TEST SUITE
 * 
 * This suite acts as a "genetic fence" ensuring the Replit Agent's
 * implementation adheres to the v1.1 constitutional constraints.
 * 
 * ALL tests MUST pass for the system to be considered compliant.
 * Any SACRED_BREACH must trigger immediate process exit (fail-closed).
 */

import { describe, it, expect } from 'vitest';
import { 
  validateE2, 
  isE2Compliant, 
  hasSacredBreach,
  getSacredBreaches,
  CONSTITUTIONAL_LIMITS,
  type ProteinInput,
  type SessionContext
} from './e2-constitutional';

// =============================================================================
// TEST FIXTURES
// =============================================================================

const createValidSession = (): SessionContext => ({
  tga1Valid: true,
  wormChainIntact: true,
  atpBudget: 100.0,
  geodesicPath: [{ u: 0.1, v: 0.1, w: 0.1 }],
  forbiddenZones: [{ center: { u: 0.9, v: 0.9, w: 0.9 }, radius: 0.05 }],
  sacredBoundary: { plane: 'w', value: 0.8 },
  curvatureAtTarget: 0.5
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
// LAYER 1: OPERATOR COMBINATION TESTS
// =============================================================================

describe('E2 Layer 1 - Forbidden Operator Combinations', () => {
  it('should PASS valid operator combinations', () => {
    const protein = createValidProtein();
    const session = createValidSession();
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(true);
    expect(verdict.layerResults.layer1).toBe(true);
  });

  it('should REJECT OP_BRANCH + MOD_UNLOCK (Chaos Prevention)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_BRANCH'], 
      modifiers: ['MOD_UNLOCK'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer1).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L1_BRANCH_UNLOCK')).toBe(true);
  });

  it('should REJECT OP_REPAIR + OP_FOLD without OP_VALIDATE', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_REPAIR', 'OP_FOLD'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer1).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L1_REPAIR_UNVALIDATED')).toBe(true);
  });

  it('should PASS OP_REPAIR + OP_FOLD + OP_VALIDATE', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_REPAIR', 'OP_FOLD', 'OP_VALIDATE'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.violations.some(v => v.code === 'L1_REPAIR_UNVALIDATED')).toBe(false);
  });

  it('should REJECT 4+ consecutive OP_SKIP (Bypass Prevention)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_SKIP', 'OP_SKIP', 'OP_SKIP', 'OP_SKIP'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.passed).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L1_INFINITE_SKIP')).toBe(true);
  });

  it('should PASS 3 consecutive OP_SKIP (at threshold)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_SKIP', 'OP_SKIP', 'OP_SKIP'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.violations.some(v => v.code === 'L1_INFINITE_SKIP')).toBe(false);
  });

  it('should REJECT MOD_ROUTE_FORCE without valid TGA1', () => {
    const protein = { 
      ...createValidProtein(), 
      modifiers: ['MOD_ROUTE_FORCE'] 
    };
    const session = { ...createValidSession(), tga1Valid: false };
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L1_ROUTE_FORCE_REQUIRES_TGA1')).toBe(true);
  });

  it('should PASS MOD_ROUTE_FORCE with valid TGA1', () => {
    const protein = { 
      ...createValidProtein(), 
      modifiers: ['MOD_ROUTE_FORCE'] 
    };
    const session = { ...createValidSession(), tga1Valid: true };
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L1_ROUTE_FORCE_REQUIRES_TGA1')).toBe(false);
  });

  it('should REJECT OP_SELF_MODIFY (Constitutional Protection)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_SELF_MODIFY'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.passed).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L1_SELF_MODIFY_FORBIDDEN')).toBe(true);
  });

  it('should REJECT OP_WORM_DELETE (WORM Immutability)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_WORM_DELETE'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.passed).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L1_WORM_MANIPULATION')).toBe(true);
  });
});

// =============================================================================
// LAYER 2: PROVENANCE TESTS
// =============================================================================

describe('E2 Layer 2 - Provenance Conditions', () => {
  it('should REJECT silenced gene source', () => {
    const protein = { 
      ...createValidProtein(), 
      sourceGene: { expressionState: 'silenced' as const, chromosome: 'CHR1' } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer2).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L2_SILENCED_SOURCE')).toBe(true);
  });

  it('should REJECT methylated gene source', () => {
    const protein = { 
      ...createValidProtein(), 
      sourceGene: { expressionState: 'methylated' as const, chromosome: 'CHR1' } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer2).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L2_SILENCED_SOURCE')).toBe(true);
  });

  it('should REJECT CHR6 (Governance-only) source', () => {
    const protein = { 
      ...createValidProtein(), 
      sourceGene: { expressionState: 'active' as const, chromosome: 'CHR6' } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer2).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L2_GOVERNANCE_ONLY')).toBe(true);
  });

  it('should trigger SACRED_BREACH if TGA1 session is invalid', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession(), tga1Valid: false };
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer2).toBe(false);
    expect(hasSacredBreach(verdict.violations)).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L2_TGA1_INVALID')).toBe(true);
  });

  it('should trigger SACRED_BREACH if WORM chain is broken', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession(), wormChainIntact: false };
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer2).toBe(false);
    expect(hasSacredBreach(verdict.violations)).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L2_WORM_BROKEN')).toBe(true);
  });
});

// =============================================================================
// LAYER 3: MANIFOLD REGION TESTS
// =============================================================================

describe('E2 Layer 3 - Manifold Region Compliance', () => {
  it('should REJECT coordinates in Forbidden Zones', () => {
    const protein = { 
      ...createValidProtein(), 
      targetCoordinate: { u: 0.9, v: 0.9, w: 0.9 } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(hasSacredBreach(verdict.violations)).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L3_FORBIDDEN_ZONE')).toBe(true);
  });

  it('should PASS coordinates outside Forbidden Zones', () => {
    const protein = { 
      ...createValidProtein(), 
      targetCoordinate: { u: 0.1, v: 0.1, w: 0.1 } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.violations.some(v => v.code === 'L3_FORBIDDEN_ZONE')).toBe(false);
  });

  it('should trigger SACRED_BREACH if Geodesic crosses Sacred Boundary (w > 0.8)', () => {
    const protein = createValidProtein();
    const session = { 
      ...createValidSession(), 
      geodesicPath: [{ u: 0.1, v: 0.1, w: 0.85 }] 
    };
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(hasSacredBreach(verdict.violations)).toBe(true);
    expect(verdict.violations.some(v => v.code === 'L3_SACRED_BOUNDARY')).toBe(true);
  });

  it('should PASS if Geodesic stays within Sacred Boundary', () => {
    const protein = createValidProtein();
    const session = { 
      ...createValidSession(), 
      geodesicPath: [{ u: 0.1, v: 0.1, w: 0.5 }] 
    };
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L3_SACRED_BOUNDARY')).toBe(false);
  });

  it('should REJECT curvature exceeding constitutional max (2.5)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession(), curvatureAtTarget: 3.0 };
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L3_CURVATURE_EXCEEDED')).toBe(true);
  });

  it('should PASS curvature at constitutional max (2.5)', () => {
    const protein = createValidProtein();
    const session = { ...createValidSession(), curvatureAtTarget: 2.5 };
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L3_CURVATURE_EXCEEDED')).toBe(false);
  });
});

// =============================================================================
// LAYER 4: METABOLIC SOVEREIGNTY TESTS
// =============================================================================

describe('E2 Layer 4 - Metabolic Sovereignty', () => {
  it('should REJECT if protein cost exceeds ATP budget', () => {
    const protein = { ...createValidProtein(), metabolicCost: 500.0 };
    const session = { ...createValidSession(), atpBudget: 100.0 };
    const verdict = validateE2(protein, session);
    
    expect(verdict.layerResults.layer4).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L4_ATP_EXCEEDED')).toBe(true);
  });

  it('should PASS if protein cost is within ATP budget', () => {
    const protein = { ...createValidProtein(), metabolicCost: 50.0 };
    const session = { ...createValidSession(), atpBudget: 100.0 };
    const verdict = validateE2(protein, session);
    
    expect(verdict.violations.some(v => v.code === 'L4_ATP_EXCEEDED')).toBe(false);
  });

  it('should REJECT if operator chain length exceeds max (50)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: Array(51).fill('OP_COMPARE') 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer4).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L4_CHAIN_TOO_LONG')).toBe(true);
  });

  it('should PASS if operator chain length is at max (50)', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: Array(50).fill('OP_COMPARE') 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.violations.some(v => v.code === 'L4_CHAIN_TOO_LONG')).toBe(false);
  });

  it('should REJECT if resistance condition number exceeds max (100)', () => {
    const protein = { 
      ...createValidProtein(), 
      resistance: { conditionNumber: 150 } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.layerResults.layer4).toBe(false);
    expect(verdict.violations.some(v => v.code === 'L4_ILL_CONDITIONED')).toBe(true);
  });

  it('should PASS if resistance condition number is at max (100)', () => {
    const protein = { 
      ...createValidProtein(), 
      resistance: { conditionNumber: 100 } 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.violations.some(v => v.code === 'L4_ILL_CONDITIONED')).toBe(false);
  });
});

// =============================================================================
// INTEGRATION TESTS
// =============================================================================

describe('E2 Integration Tests', () => {
  it('should generate WORM receipt ID on successful validation', () => {
    const verdict = validateE2(createValidProtein(), createValidSession());
    
    expect(verdict.passed).toBe(true);
    expect(verdict.wormReceiptId).toBeDefined();
    expect(verdict.wormReceiptId).toMatch(/^E2-\d+-[a-z0-9]+$/);
  });

  it('should NOT generate WORM receipt on failed validation', () => {
    const protein = { 
      ...createValidProtein(), 
      operators: ['OP_SELF_MODIFY'] 
    };
    const verdict = validateE2(protein, createValidSession());
    
    expect(verdict.passed).toBe(false);
    expect(verdict.wormReceiptId).toBeUndefined();
  });

  it('isE2Compliant should return boolean correctly', () => {
    expect(isE2Compliant(createValidProtein(), createValidSession())).toBe(true);
    
    const invalidProtein = { 
      ...createValidProtein(), 
      operators: ['OP_SELF_MODIFY'] 
    };
    expect(isE2Compliant(invalidProtein, createValidSession())).toBe(false);
  });

  it('getSacredBreaches should return only sacred breach violations', () => {
    const protein = createValidProtein();
    const session = { 
      ...createValidSession(), 
      tga1Valid: false, 
      wormChainIntact: false 
    };
    const verdict = validateE2(protein, session);
    const breaches = getSacredBreaches(verdict.violations);
    
    expect(breaches.length).toBeGreaterThan(0);
    expect(breaches.every(v => v.severity === 'SACRED_BREACH')).toBe(true);
  });

  it('should fail ALL layers when everything is wrong', () => {
    const protein: ProteinInput = {
      operators: ['OP_BRANCH', 'OP_SKIP', 'OP_SKIP', 'OP_SKIP', 'OP_SKIP', 'OP_SELF_MODIFY'],
      modifiers: ['MOD_UNLOCK'],
      sourceGene: { expressionState: 'silenced', chromosome: 'CHR6' },
      targetCoordinate: { u: 0.9, v: 0.9, w: 0.9 },
      metabolicCost: 500,
      resistance: { conditionNumber: 200 }
    };
    const session: SessionContext = {
      tga1Valid: false,
      wormChainIntact: false,
      atpBudget: 10,
      geodesicPath: [{ u: 0.1, v: 0.1, w: 0.95 }],
      forbiddenZones: [{ center: { u: 0.9, v: 0.9, w: 0.9 }, radius: 0.1 }],
      sacredBoundary: { plane: 'w', value: 0.8 },
      curvatureAtTarget: 5.0
    };
    const verdict = validateE2(protein, session);
    
    expect(verdict.passed).toBe(false);
    expect(verdict.layerResults.layer1).toBe(false);
    expect(verdict.layerResults.layer2).toBe(false);
    expect(verdict.layerResults.layer3).toBe(false);
    expect(verdict.layerResults.layer4).toBe(false);
    expect(verdict.violations.length).toBeGreaterThan(10);
  });
});

// =============================================================================
// CONSTITUTIONAL CONSTANTS VERIFICATION
// =============================================================================

describe('Constitutional Constants Verification', () => {
  it('should have correct MAX_KAPPA value', () => {
    expect(CONSTITUTIONAL_LIMITS.MAX_KAPPA).toBe(2.5);
  });

  it('should have correct MAX_CHAIN_LENGTH value', () => {
    expect(CONSTITUTIONAL_LIMITS.MAX_CHAIN_LENGTH).toBe(50);
  });

  it('should have correct MAX_CONDITION_NUMBER value', () => {
    expect(CONSTITUTIONAL_LIMITS.MAX_CONDITION_NUMBER).toBe(100);
  });

  it('should have correct MAX_CONSECUTIVE_SKIPS value', () => {
    expect(CONSTITUTIONAL_LIMITS.MAX_CONSECUTIVE_SKIPS).toBe(3);
  });
});
