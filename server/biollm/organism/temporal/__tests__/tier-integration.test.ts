/**
 * Tier Integration Tests
 * 
 * Verifies that the temporal pipeline correctly computes and exposes
 * tier constraints based on OAM state.
 * 
 * Step 5B-1: Temporal Pipeline Integration Hook
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TemporalPipeline, TemporalStepResult } from '../temporal-pipeline';
import { TickClock } from '../tick-clock';
import { ReasoningTier } from '../../routing/tier-governor';

describe('tier-integration', () => {
  let clock: TickClock;
  let pipeline: TemporalPipeline;

  beforeEach(() => {
    clock = new TickClock();
    clock.start();
    pipeline = new TemporalPipeline(clock);
  });

  describe('tierConstraints in TemporalStepResult', () => {
    it('should include tierConstraints when OAM is present', () => {
      let result;
      for (let i = 0; i < 10; i++) {
        result = pipeline.processTick();
      }

      if (result?.oam) {
        expect(result.tierConstraints).toBeDefined();
        expect(result.tierConstraints?.tier).toBeDefined();
        expect(result.tierConstraints?.tierName).toBeDefined();
        expect(result.tierConstraints?.maxChainDepth).toBeGreaterThan(0);
      }
    });

    it('should map OAM l=0 (CAPTURED) to CREATIVE tier', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.oam?.l === 0) {
          expect(result.tierConstraints?.tier).toBe(ReasoningTier.CREATIVE);
          expect(result.tierConstraints?.tierName).toBe('CREATIVE');
          return;
        }
      }
    });

    it('should map OAM l=1 (FLOWING) to CREATIVE tier', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.oam?.l === 1) {
          expect(result.tierConstraints?.tier).toBe(ReasoningTier.CREATIVE);
          expect(result.tierConstraints?.tierName).toBe('CREATIVE');
          return;
        }
      }
    });

    it('should map OAM l=2 (DRIFTING) to HEURISTIC tier', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.oam?.l === 2) {
          expect(result.tierConstraints?.tier).toBe(ReasoningTier.HEURISTIC);
          expect(result.tierConstraints?.tierName).toBe('HEURISTIC');
          expect(result.tierConstraints?.maxChainDepth).toBe(3);
          return;
        }
      }
    });

    it('should map OAM l=3 (UNSTABLE) to REFLEX tier', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.oam?.l === 3) {
          expect(result.tierConstraints?.tier).toBe(ReasoningTier.REFLEX);
          expect(result.tierConstraints?.tierName).toBe('REFLEX');
          expect(result.tierConstraints?.maxChainDepth).toBe(1);
          return;
        }
      }
    });

    it('should have consistent tier constraints across multiple ticks', () => {
      const results: TemporalStepResult[] = [];
      for (let i = 0; i < 50; i++) {
        const result = pipeline.processTick();
        if (result?.tierConstraints) {
          results.push(result);
        }
      }

      for (const result of results) {
        expect(result.tierConstraints!.tier).toBeGreaterThanOrEqual(0);
        expect(result.tierConstraints!.tier).toBeLessThanOrEqual(2);
        expect(['REFLEX', 'HEURISTIC', 'CREATIVE']).toContain(result.tierConstraints!.tierName);
        expect(result.tierConstraints!.maxChainDepth).toBeGreaterThan(0);
        expect(result.tierConstraints!.atpBudgetMultiplier).toBeGreaterThan(0);
        expect(result.tierConstraints!.atpBudgetMultiplier).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('graceful degradation', () => {
    it('should not crash if OAM computation fails', () => {
      for (let i = 0; i < 100; i++) {
        expect(() => pipeline.processTick()).not.toThrow();
      }
    });

    it('should produce valid step results regardless of tier computation', () => {
      let validResults = 0;
      for (let i = 0; i < 50; i++) {
        const result = pipeline.processTick();
        
        if (result !== null) {
          validResults++;
          expect(result.tick).toBeDefined();
          expect(result.lorenzState).toBeDefined();
          
          if (result.tierConstraints) {
            expect(result.tierConstraints.tier).toBeDefined();
            expect(result.tierConstraints.tierName).toBeDefined();
          }
        }
      }
      expect(validResults).toBeGreaterThan(0);
    });
  });

  describe('tier constraint properties', () => {
    it('should expose explorationAllowed flag', () => {
      for (let i = 0; i < 50; i++) {
        const result = pipeline.processTick();
        if (result?.tierConstraints) {
          expect(typeof result.tierConstraints.explorationAllowed).toBe('boolean');
        }
      }
    });

    it('should expose crystallizationAllowed flag', () => {
      for (let i = 0; i < 50; i++) {
        const result = pipeline.processTick();
        if (result?.tierConstraints) {
          expect(typeof result.tierConstraints.crystallizationAllowed).toBe('boolean');
        }
      }
    });

    it('should have CREATIVE tier allow crystallization', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.tierConstraints?.tier === ReasoningTier.CREATIVE) {
          expect(result.tierConstraints.crystallizationAllowed).toBe(true);
          return;
        }
      }
    });

    it('should have REFLEX tier disallow crystallization', () => {
      for (let i = 0; i < 100; i++) {
        const result = pipeline.processTick();
        if (result?.tierConstraints?.tier === ReasoningTier.REFLEX) {
          expect(result.tierConstraints.crystallizationAllowed).toBe(false);
          return;
        }
      }
    });
  });
});
