/**
 * Integration Compatibility Tests
 * 
 * Verifies that the tier-governor can consume OAM data
 * from the temporal pipeline WITHOUT modifying any existing code.
 * 
 * This is a READ-ONLY compatibility check.
 * 
 * Step 5A: Interface Compatibility Verification
 */

import { describe, it, expect } from 'vitest';
import { determineTier, OAMInput, TierConstraints, ReasoningTier } from '../tier-governor';

/**
 * Mock TemporalStepResult structure
 * This mirrors what temporal-pipeline.ts produces
 * WITHOUT importing from it (to prove interface compatibility)
 */
interface MockTemporalStepResult {
  tick: number;
  position: { u: number; v: number; w: number };
  velocity: { u: number; v: number; w: number };
  energy: { consumed: number; remaining: number };
  oam: {
    l: 0 | 1 | 2 | 3;
    state: 'CAPTURED' | 'FLOWING' | 'DRIFTING' | 'UNSTABLE';
  };
}

/**
 * Adapter function that extracts OAMInput from TemporalStepResult
 * This is the "glue" that would connect the two systems
 */
function extractOAMInput(result: MockTemporalStepResult): OAMInput {
  return {
    l: result.oam.l,
    state: result.oam.state,
  };
}

describe('integration-compatibility', () => {
  describe('OAM extraction from TemporalStepResult', () => {
    it('should extract OAMInput from CAPTURED state', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 100,
        position: { u: 0.1, v: 0.05, w: 0.02 },
        velocity: { u: 0.001, v: 0.0005, w: 0.0002 },
        energy: { consumed: 0.5, remaining: 4.5 },
        oam: { l: 0, state: 'CAPTURED' },
      };

      const oamInput = extractOAMInput(mockResult);
      
      expect(oamInput.l).toBe(0);
      expect(oamInput.state).toBe('CAPTURED');
    });

    it('should extract OAMInput from FLOWING state', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 200,
        position: { u: 0.3, v: 0.2, w: 0.1 },
        velocity: { u: 0.01, v: 0.005, w: 0.002 },
        energy: { consumed: 1.0, remaining: 4.0 },
        oam: { l: 1, state: 'FLOWING' },
      };

      const oamInput = extractOAMInput(mockResult);
      
      expect(oamInput.l).toBe(1);
      expect(oamInput.state).toBe('FLOWING');
    });

    it('should extract OAMInput from DRIFTING state', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 300,
        position: { u: 0.5, v: 0.4, w: 0.3 },
        velocity: { u: 0.05, v: 0.03, w: 0.02 },
        energy: { consumed: 2.0, remaining: 3.0 },
        oam: { l: 2, state: 'DRIFTING' },
      };

      const oamInput = extractOAMInput(mockResult);
      
      expect(oamInput.l).toBe(2);
      expect(oamInput.state).toBe('DRIFTING');
    });

    it('should extract OAMInput from UNSTABLE state', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 400,
        position: { u: 0.8, v: 0.7, w: 0.6 },
        velocity: { u: 0.1, v: 0.08, w: 0.06 },
        energy: { consumed: 3.5, remaining: 1.5 },
        oam: { l: 3, state: 'UNSTABLE' },
      };

      const oamInput = extractOAMInput(mockResult);
      
      expect(oamInput.l).toBe(3);
      expect(oamInput.state).toBe('UNSTABLE');
    });
  });

  describe('end-to-end data flow simulation', () => {
    it('should route CAPTURED state to CREATIVE tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 100,
        position: { u: 0.1, v: 0.05, w: 0.02 },
        velocity: { u: 0.001, v: 0.0005, w: 0.0002 },
        energy: { consumed: 0.5, remaining: 4.5 },
        oam: { l: 0, state: 'CAPTURED' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      expect(constraints.tier).toBe(ReasoningTier.CREATIVE);
      expect(constraints.maxChainDepth).toBe(10);
      expect(constraints.explorationAllowed).toBe(true);
    });

    it('should route FLOWING state to CREATIVE tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 200,
        position: { u: 0.3, v: 0.2, w: 0.1 },
        velocity: { u: 0.01, v: 0.005, w: 0.002 },
        energy: { consumed: 1.0, remaining: 4.0 },
        oam: { l: 1, state: 'FLOWING' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      expect(constraints.tier).toBe(ReasoningTier.CREATIVE);
    });

    it('should route DRIFTING state to HEURISTIC tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 300,
        position: { u: 0.5, v: 0.4, w: 0.3 },
        velocity: { u: 0.05, v: 0.03, w: 0.02 },
        energy: { consumed: 2.0, remaining: 3.0 },
        oam: { l: 2, state: 'DRIFTING' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      expect(constraints.tier).toBe(ReasoningTier.HEURISTIC);
      expect(constraints.maxChainDepth).toBe(3);
      expect(constraints.explorationAllowed).toBe(false);
    });

    it('should route UNSTABLE state to REFLEX tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 400,
        position: { u: 0.8, v: 0.7, w: 0.6 },
        velocity: { u: 0.1, v: 0.08, w: 0.06 },
        energy: { consumed: 3.5, remaining: 1.5 },
        oam: { l: 3, state: 'UNSTABLE' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      expect(constraints.tier).toBe(ReasoningTier.REFLEX);
      expect(constraints.maxChainDepth).toBe(1);
      expect(constraints.explorationAllowed).toBe(false);
    });
  });

  describe('constraint application simulation', () => {
    it('should allow deep chains in CREATIVE tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 100,
        position: { u: 0.1, v: 0.05, w: 0.02 },
        velocity: { u: 0.001, v: 0.0005, w: 0.0002 },
        energy: { consumed: 0.5, remaining: 4.5 },
        oam: { l: 1, state: 'FLOWING' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      const proposedChainDepth = 8;
      const chainAllowed = proposedChainDepth <= constraints.maxChainDepth;

      expect(chainAllowed).toBe(true);
    });

    it('should block deep chains in REFLEX tier', () => {
      const mockResult: MockTemporalStepResult = {
        tick: 400,
        position: { u: 0.8, v: 0.7, w: 0.6 },
        velocity: { u: 0.1, v: 0.08, w: 0.06 },
        energy: { consumed: 3.5, remaining: 1.5 },
        oam: { l: 3, state: 'UNSTABLE' },
      };

      const oamInput = extractOAMInput(mockResult);
      const constraints = determineTier(oamInput);

      const proposedChainDepth = 3;
      const chainAllowed = proposedChainDepth <= constraints.maxChainDepth;

      expect(chainAllowed).toBe(false);
    });

    it('should apply ATP budget multiplier correctly', () => {
      const baseBudget = 4.0;

      const creativeConstraints = determineTier({ l: 1, state: 'FLOWING' });
      const creativeBudget = baseBudget * creativeConstraints.atpBudgetMultiplier;
      expect(creativeBudget).toBe(4.0);

      const heuristicConstraints = determineTier({ l: 2, state: 'DRIFTING' });
      const heuristicBudget = baseBudget * heuristicConstraints.atpBudgetMultiplier;
      expect(heuristicBudget).toBe(2.0);

      const reflexConstraints = determineTier({ l: 3, state: 'UNSTABLE' });
      const reflexBudget = baseBudget * reflexConstraints.atpBudgetMultiplier;
      expect(reflexBudget).toBe(1.0);
    });
  });

  describe('type compatibility verification', () => {
    it('should have compatible OAM l-value types', () => {
      const validLValues: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];
      
      for (const l of validLValues) {
        const oamInput: OAMInput = { l, state: 'CAPTURED' };
        const constraints = determineTier(oamInput);
        expect(constraints.tier).toBeDefined();
      }
    });

    it('should have compatible OAM state types', () => {
      const validStates: Array<'CAPTURED' | 'FLOWING' | 'DRIFTING' | 'UNSTABLE'> = [
        'CAPTURED', 'FLOWING', 'DRIFTING', 'UNSTABLE'
      ];
      
      for (const state of validStates) {
        const oamInput: OAMInput = { l: 0, state };
        const constraints = determineTier(oamInput);
        expect(constraints.tier).toBeDefined();
      }
    });
  });
});
