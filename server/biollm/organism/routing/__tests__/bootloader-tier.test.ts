/**
 * Step 5B-2: Bootloader TierGovernor Hydration Tests
 * 
 * Verifies that:
 * 1. TierGovernor is instantiated during boot
 * 2. getTierGovernor() returns the hydrated instance
 * 3. TierGovernor class methods work correctly
 * 4. Global access pattern is functional
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  bootOrganism,
  shutdown,
  getTierGovernor,
  getOrganismState,
  isLive,
} from '../../bootloader';
import {
  TierGovernor,
  ReasoningTier,
  OAMInput,
} from '../tier-governor';

describe('Step 5B-2: Bootloader TierGovernor Hydration', () => {
  
  describe('Pre-boot state', () => {
    it('should return null for getTierGovernor before boot', () => {
      shutdown();
      const governor = getTierGovernor();
      expect(governor).toBeNull();
    });
  });

  describe('Post-boot hydration', () => {
    beforeAll(async () => {
      await bootOrganism({ silent: true });
    });

    afterAll(() => {
      shutdown();
    });

    it('should have organism in LIVE state after boot', () => {
      expect(isLive()).toBe(true);
      expect(getOrganismState()).toBe('LIVE');
    });

    it('should return TierGovernor instance after boot', () => {
      const governor = getTierGovernor();
      expect(governor).not.toBeNull();
      expect(governor).toBeInstanceOf(TierGovernor);
    });

    it('should have bootTime set on TierGovernor', () => {
      const governor = getTierGovernor();
      expect(governor).not.toBeNull();
      expect(governor!.getBootTime()).toBeGreaterThan(0);
      expect(governor!.getBootTime()).toBeLessThanOrEqual(Date.now());
    });

    it('should have zero query count initially', () => {
      const governor = getTierGovernor();
      expect(governor).not.toBeNull();
      expect(governor!.getQueryCount()).toBe(0);
    });

    it('should return null for last OAM before any queries', () => {
      const governor = getTierGovernor();
      expect(governor).not.toBeNull();
      expect(governor!.getLastOAM()).toBeNull();
      expect(governor!.getLastConstraints()).toBeNull();
    });
  });

  describe('TierGovernor class functionality', () => {
    let governor: TierGovernor;

    beforeAll(async () => {
      await bootOrganism({ silent: true });
      const g = getTierGovernor();
      if (!g) throw new Error('TierGovernor not hydrated');
      governor = g;
    });

    afterAll(() => {
      shutdown();
    });

    it('should determine CREATIVE tier for CAPTURED (l=0)', () => {
      const oam: OAMInput = { l: 0, state: 'CAPTURED' };
      const constraints = governor.determineTier(oam);
      
      expect(constraints.tier).toBe(ReasoningTier.CREATIVE);
      expect(constraints.tierName).toBe('CREATIVE');
      expect(constraints.maxChainDepth).toBe(10);
      expect(constraints.explorationAllowed).toBe(true);
      expect(constraints.crystallizationAllowed).toBe(true);
    });

    it('should determine CREATIVE tier for FLOWING (l=1)', () => {
      const oam: OAMInput = { l: 1, state: 'FLOWING' };
      const constraints = governor.determineTier(oam);
      
      expect(constraints.tier).toBe(ReasoningTier.CREATIVE);
      expect(constraints.tierName).toBe('CREATIVE');
    });

    it('should determine HEURISTIC tier for DRIFTING (l=2)', () => {
      const oam: OAMInput = { l: 2, state: 'DRIFTING' };
      const constraints = governor.determineTier(oam);
      
      expect(constraints.tier).toBe(ReasoningTier.HEURISTIC);
      expect(constraints.tierName).toBe('HEURISTIC');
      expect(constraints.maxChainDepth).toBe(3);
      expect(constraints.explorationAllowed).toBe(false);
    });

    it('should determine REFLEX tier for UNSTABLE (l=3)', () => {
      const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
      const constraints = governor.determineTier(oam);
      
      expect(constraints.tier).toBe(ReasoningTier.REFLEX);
      expect(constraints.tierName).toBe('REFLEX');
      expect(constraints.maxChainDepth).toBe(1);
      expect(constraints.crystallizationAllowed).toBe(false);
    });

    it('should track query count correctly', () => {
      const initialCount = governor.getQueryCount();
      
      governor.determineTier({ l: 0, state: 'CAPTURED' });
      governor.determineTier({ l: 1, state: 'FLOWING' });
      governor.determineTier({ l: 2, state: 'DRIFTING' });
      
      expect(governor.getQueryCount()).toBe(initialCount + 3);
    });

    it('should cache last OAM and constraints', () => {
      const oam: OAMInput = { l: 3, state: 'UNSTABLE' };
      const constraints = governor.determineTier(oam);
      
      expect(governor.getLastOAM()).toEqual(oam);
      expect(governor.getLastConstraints()).toEqual(constraints);
    });

    it('should check action allowed correctly', () => {
      const reflexConstraints = governor.determineTier({ l: 3, state: 'UNSTABLE' });
      
      expect(governor.isActionAllowed(reflexConstraints, 1, false, 10, 100)).toBe(true);
      expect(governor.isActionAllowed(reflexConstraints, 5, false, 10, 100)).toBe(false);
      expect(governor.isActionAllowed(reflexConstraints, 1, true, 10, 100)).toBe(false);
    });

    it('should describe tier state correctly', () => {
      const oam: OAMInput = { l: 2, state: 'DRIFTING' };
      const constraints = governor.determineTier(oam);
      const description = governor.describeTierState(oam, constraints);
      
      expect(description).toContain('l=2');
      expect(description).toContain('DRIFTING');
      expect(description).toContain('HEURISTIC');
    });

    it('should return valid status object', () => {
      const status = governor.getStatus();
      
      expect(status).toHaveProperty('bootTime');
      expect(status).toHaveProperty('uptime');
      expect(status).toHaveProperty('queryCount');
      expect(status).toHaveProperty('lastTier');
      expect(status.uptime).toBeGreaterThanOrEqual(0);
      expect(typeof status.queryCount).toBe('number');
    });
  });

  describe('Shutdown behavior', () => {
    it('should return null for getTierGovernor after shutdown', async () => {
      await bootOrganism({ silent: true });
      expect(getTierGovernor()).not.toBeNull();
      
      shutdown();
      expect(getTierGovernor()).toBeNull();
    });
  });
});
