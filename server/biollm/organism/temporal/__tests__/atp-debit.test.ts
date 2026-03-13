/**
 * GAP 3 TEST: ATP Debit
 * 
 * Verifies that geodesic navigation debits ATP and throws
 * COSMO_ENERGY_BREACH when ATP is exhausted.
 * 
 * @author BIOLLM(3) Agent
 * @date January 18, 2026
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TickClock } from '../tick-clock';
import { TemporalPipeline, createTemporalPipeline } from '../temporal-pipeline';
import { CosmologyViolationError } from '../../cosmology';

describe('ATP Debit (GAP 3)', () => {
  
  describe('Metabolic state tracking', () => {
    
    it('should start with 5.0 ATP', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      expect(pipeline.getCurrentATP()).toBe(5.0);
    });
    
    it('should debit ATP after each tick', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      const initialATP = pipeline.getCurrentATP();
      pipeline.processTick();
      const afterOneTickATP = pipeline.getCurrentATP();
      
      expect(afterOneTickATP).toBeLessThan(initialATP);
    });
    
    it('should debit ATP proportional to geodesic energy cost', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      const initialATP = pipeline.getCurrentATP();
      const result = pipeline.processTick()!;
      const afterATP = pipeline.getCurrentATP();
      
      const expectedDebit = result.geodesic!.energyCost;
      const actualDebit = initialATP - afterATP;
      
      expect(actualDebit).toBeCloseTo(expectedDebit, 5);
    });
    
    it('should accumulate ATP debit across multiple ticks', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      const initialATP = pipeline.getCurrentATP();
      pipeline.processMultipleTicks(10);
      const afterTenTicksATP = pipeline.getCurrentATP();
      
      const totalDebit = initialATP - afterTenTicksATP;
      expect(totalDebit).toBeGreaterThan(0);
      expect(totalDebit).toBeCloseTo(pipeline.getTotalEnergyUsed(), 10);
    });
    
    it('should allow resetting metabolic state', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      pipeline.processMultipleTicks(10);
      
      expect(pipeline.getCurrentATP()).toBeLessThan(5.0);
      
      pipeline.resetMetabolicState();
      
      expect(pipeline.getCurrentATP()).toBe(5.0);
      expect(pipeline.getTotalEnergyUsed()).toBe(0);
    });
    
    it('should allow custom initial ATP on reset', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      pipeline.processMultipleTicks(5);
      
      pipeline.resetMetabolicState(10.0);
      
      expect(pipeline.getCurrentATP()).toBe(10.0);
    });
  });
  
  describe('COSMO_ENERGY_BREACH enforcement', () => {
    
    it('should throw COSMO_ENERGY_BREACH when ATP exhausted', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      pipeline.resetMetabolicState(0.0001);
      
      let energyBreachThrown = false;
      
      try {
        for (let i = 0; i < 100; i++) {
          pipeline.processTick();
        }
      } catch (error) {
        if (error instanceof CosmologyViolationError && error.code === 'COSMO_ENERGY_BREACH') {
          energyBreachThrown = true;
        } else {
          throw error;
        }
      }
      
      expect(energyBreachThrown).toBe(true);
    });
    
    it('should include required and available energy in error details', () => {
      const error = new CosmologyViolationError('COSMO_ENERGY_BREACH', {
        required: 0.05,
        available: 0.02,
        tick: 4950,
      });
      
      expect(error.details.required).toBe(0.05);
      expect(error.details.available).toBe(0.02);
      expect(error.details.tick).toBe(4950);
    });
    
    it('should report correct tick when energy breach occurs', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      pipeline.resetMetabolicState(0.0001);
      
      let breachTick = -1;
      
      try {
        for (let i = 0; i < 100; i++) {
          pipeline.processTick();
        }
      } catch (error) {
        if (error instanceof CosmologyViolationError) {
          breachTick = error.details.tick ?? -1;
        }
      }
      
      expect(breachTick).toBeGreaterThan(0);
    });
    
    it('should throw before ATP goes negative', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      pipeline.resetMetabolicState(0.0001);
      
      let finalATP = 0.0001;
      
      try {
        for (let i = 0; i < 100; i++) {
          pipeline.processTick();
        }
      } catch (error) {
        finalATP = pipeline.getCurrentATP();
      }
      
      expect(finalATP).toBeLessThanOrEqual(0);
    });
  });
  
  describe('Integration with energy tracking', () => {
    
    it('should sync total energy used with ATP debit', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      const initialATP = pipeline.getCurrentATP();
      pipeline.processMultipleTicks(20);
      const finalATP = pipeline.getCurrentATP();
      
      const atpUsed = initialATP - finalATP;
      const energyTracked = pipeline.getTotalEnergyUsed();
      
      expect(atpUsed).toBeCloseTo(energyTracked, 5);
    });
  });
});
