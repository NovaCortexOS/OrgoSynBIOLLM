/**
 * Tier Governor Tests
 * 
 * Verifies OAM → Routing Tier mapping and constraint enforcement.
 * 
 * Step 4: OAM → Routing Tier Control
 */

import { describe, it, expect } from 'vitest';
import {
  determineTier,
  isActionAllowed,
  describeTierState,
  ReasoningTier,
  OAMInput,
  TierConstraints,
} from '../tier-governor';

describe('tier-governor', () => {
  describe('determineTier', () => {
    describe('OAM to Tier mapping', () => {
      it('should map l=0 (CAPTURED) to CREATIVE tier', () => {
        const oam: OAMInput = { l: 0, state: 'CAPTURED' };
        const result = determineTier(oam);
        expect(result.tier).toBe(ReasoningTier.CREATIVE);
        expect(result.tierName).toBe('CREATIVE');
      });

      it('should map l=1 (FLOWING) to CREATIVE tier', () => {
        const oam: OAMInput = { l: 1, state: 'FLOWING' };
        const result = determineTier(oam);
        expect(result.tier).toBe(ReasoningTier.CREATIVE);
        expect(result.tierName).toBe('CREATIVE');
      });

      it('should map l=2 (DRIFTING) to HEURISTIC tier', () => {
        const oam: OAMInput = { l: 2, state: 'DRIFTING' };
        const result = determineTier(oam);
        expect(result.tier).toBe(ReasoningTier.HEURISTIC);
        expect(result.tierName).toBe('HEURISTIC');
      });

      it('should map l=3 (UNSTABLE) to REFLEX tier', () => {
        const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
        const result = determineTier(oam);
        expect(result.tier).toBe(ReasoningTier.REFLEX);
        expect(result.tierName).toBe('REFLEX');
      });
    });

    describe('CREATIVE tier constraints', () => {
      it('should allow max chain depth of 10', () => {
        const oam: OAMInput = { l: 0, state: 'CAPTURED' };
        const result = determineTier(oam);
        expect(result.maxChainDepth).toBe(10);
      });

      it('should allow exploration', () => {
        const oam: OAMInput = { l: 1, state: 'FLOWING' };
        const result = determineTier(oam);
        expect(result.explorationAllowed).toBe(true);
      });

      it('should have full ATP budget (1.0 multiplier)', () => {
        const oam: OAMInput = { l: 0, state: 'CAPTURED' };
        const result = determineTier(oam);
        expect(result.atpBudgetMultiplier).toBe(1.0);
      });

      it('should allow crystallization', () => {
        const oam: OAMInput = { l: 1, state: 'FLOWING' };
        const result = determineTier(oam);
        expect(result.crystallizationAllowed).toBe(true);
      });
    });

    describe('HEURISTIC tier constraints', () => {
      it('should limit chain depth to 3', () => {
        const oam: OAMInput = { l: 2, state: 'DRIFTING' };
        const result = determineTier(oam);
        expect(result.maxChainDepth).toBe(3);
      });

      it('should disallow exploration', () => {
        const oam: OAMInput = { l: 2, state: 'DRIFTING' };
        const result = determineTier(oam);
        expect(result.explorationAllowed).toBe(false);
      });

      it('should have half ATP budget (0.5 multiplier)', () => {
        const oam: OAMInput = { l: 2, state: 'DRIFTING' };
        const result = determineTier(oam);
        expect(result.atpBudgetMultiplier).toBe(0.5);
      });

      it('should disallow crystallization', () => {
        const oam: OAMInput = { l: 2, state: 'DRIFTING' };
        const result = determineTier(oam);
        expect(result.crystallizationAllowed).toBe(false);
      });
    });

    describe('REFLEX tier constraints', () => {
      it('should limit chain depth to 1', () => {
        const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
        const result = determineTier(oam);
        expect(result.maxChainDepth).toBe(1);
      });

      it('should disallow exploration', () => {
        const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
        const result = determineTier(oam);
        expect(result.explorationAllowed).toBe(false);
      });

      it('should have quarter ATP budget (0.25 multiplier)', () => {
        const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
        const result = determineTier(oam);
        expect(result.atpBudgetMultiplier).toBe(0.25);
      });

      it('should disallow crystallization', () => {
        const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
        const result = determineTier(oam);
        expect(result.crystallizationAllowed).toBe(false);
      });
    });
  });

  describe('isActionAllowed', () => {
    const creativeConstraints: TierConstraints = {
      tier: ReasoningTier.CREATIVE,
      tierName: 'CREATIVE',
      maxChainDepth: 10,
      explorationAllowed: true,
      atpBudgetMultiplier: 1.0,
      crystallizationAllowed: true,
    };

    const heuristicConstraints: TierConstraints = {
      tier: ReasoningTier.HEURISTIC,
      tierName: 'HEURISTIC',
      maxChainDepth: 3,
      explorationAllowed: false,
      atpBudgetMultiplier: 0.5,
      crystallizationAllowed: false,
    };

    const reflexConstraints: TierConstraints = {
      tier: ReasoningTier.REFLEX,
      tierName: 'REFLEX',
      maxChainDepth: 1,
      explorationAllowed: false,
      atpBudgetMultiplier: 0.25,
      crystallizationAllowed: false,
    };

    describe('chain depth enforcement', () => {
      it('should allow depth 5 in CREATIVE tier', () => {
        expect(isActionAllowed(creativeConstraints, 5, false, 1.0, 5.0)).toBe(true);
      });

      it('should reject depth 5 in HEURISTIC tier', () => {
        expect(isActionAllowed(heuristicConstraints, 5, false, 1.0, 5.0)).toBe(false);
      });

      it('should allow depth 3 in HEURISTIC tier', () => {
        expect(isActionAllowed(heuristicConstraints, 3, false, 1.0, 5.0)).toBe(true);
      });

      it('should reject depth 2 in REFLEX tier', () => {
        expect(isActionAllowed(reflexConstraints, 2, false, 0.5, 5.0)).toBe(false);
      });

      it('should allow depth 1 in REFLEX tier', () => {
        expect(isActionAllowed(reflexConstraints, 1, false, 0.5, 5.0)).toBe(true);
      });
    });

    describe('exploration enforcement', () => {
      it('should allow exploration in CREATIVE tier', () => {
        expect(isActionAllowed(creativeConstraints, 1, true, 1.0, 5.0)).toBe(true);
      });

      it('should reject exploration in HEURISTIC tier', () => {
        expect(isActionAllowed(heuristicConstraints, 1, true, 1.0, 5.0)).toBe(false);
      });

      it('should reject exploration in REFLEX tier', () => {
        expect(isActionAllowed(reflexConstraints, 1, true, 0.5, 5.0)).toBe(false);
      });
    });

    describe('ATP budget enforcement', () => {
      const budget = 4.0; // 4.0 ATP available

      it('should allow 4.0 ATP action in CREATIVE tier (4.0 effective)', () => {
        expect(isActionAllowed(creativeConstraints, 1, false, 4.0, budget)).toBe(true);
      });

      it('should reject 3.0 ATP action in HEURISTIC tier (2.0 effective)', () => {
        expect(isActionAllowed(heuristicConstraints, 1, false, 3.0, budget)).toBe(false);
      });

      it('should allow 2.0 ATP action in HEURISTIC tier (2.0 effective)', () => {
        expect(isActionAllowed(heuristicConstraints, 1, false, 2.0, budget)).toBe(true);
      });

      it('should reject 1.5 ATP action in REFLEX tier (1.0 effective)', () => {
        expect(isActionAllowed(reflexConstraints, 1, false, 1.5, budget)).toBe(false);
      });

      it('should allow 1.0 ATP action in REFLEX tier (1.0 effective)', () => {
        expect(isActionAllowed(reflexConstraints, 1, false, 1.0, budget)).toBe(true);
      });
    });

    describe('combined constraint enforcement', () => {
      it('should reject action violating multiple constraints', () => {
        // Depth 5 + exploration + 3.0 ATP in HEURISTIC tier
        expect(isActionAllowed(heuristicConstraints, 5, true, 3.0, 4.0)).toBe(false);
      });

      it('should allow action meeting all constraints', () => {
        // Depth 2 + no exploration + 1.5 ATP in HEURISTIC tier
        expect(isActionAllowed(heuristicConstraints, 2, false, 1.5, 4.0)).toBe(true);
      });
    });
  });

  describe('describeTierState', () => {
    it('should produce readable description for CREATIVE tier', () => {
      const oam: OAMInput = { l: 1, state: 'FLOWING' };
      const constraints = determineTier(oam);
      const description = describeTierState(oam, constraints);
      
      expect(description).toContain('l=1');
      expect(description).toContain('FLOWING');
      expect(description).toContain('CREATIVE');
      expect(description).toContain('depth≤10');
      expect(description).toContain('explore=true');
    });

    it('should produce readable description for REFLEX tier', () => {
      const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
      const constraints = determineTier(oam);
      const description = describeTierState(oam, constraints);
      
      expect(description).toContain('l=3');
      expect(description).toContain('UNSTABLE');
      expect(description).toContain('REFLEX');
      expect(description).toContain('depth≤1');
      expect(description).toContain('explore=false');
    });
  });
});
