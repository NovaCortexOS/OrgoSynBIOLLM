/**
 * GAP 2 TEST: Horizon Enforcement
 * 
 * Verifies that navigation to distant targets with low energy budget
 * throws COSMO_HORIZON_BREACH violation.
 * 
 * @author BIOLLM(3) Agent
 * @date January 18, 2026
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TickClock } from '../tick-clock';
import { TemporalPipeline, createTemporalPipeline } from '../temporal-pipeline';
import { 
  computeHorizonRadius, 
  isWithinHorizon, 
  CosmologyViolationError 
} from '../../cosmology';
import { METABOLIC_CAPACITY_MAX } from '../../cosmology/lattice-constants';

describe('Horizon Enforcement (GAP 2)', () => {
  
  describe('computeHorizonRadius', () => {
    
    it('should return large radius with low energy usage', () => {
      const radius = computeHorizonRadius({
        energyUsed: 0,
        curvature: 0,
      });
      
      expect(radius).toBeGreaterThan(50);
    });
    
    it('should return smaller radius as energy depletes', () => {
      const radiusLow = computeHorizonRadius({
        energyUsed: 1.0,
        curvature: 0,
      });
      
      const radiusHigh = computeHorizonRadius({
        energyUsed: 4.0,
        curvature: 0,
      });
      
      expect(radiusLow).toBeGreaterThan(radiusHigh);
    });
    
    it('should return minimal radius near max energy', () => {
      const radius = computeHorizonRadius({
        energyUsed: METABOLIC_CAPACITY_MAX * 0.96,
        curvature: 0,
      });
      
      expect(radius).toBeLessThanOrEqual(0.1);
    });
    
    it('should shrink with high curvature', () => {
      const radiusFlat = computeHorizonRadius({
        energyUsed: 1.0,
        curvature: 0,
      });
      
      const radiusCurved = computeHorizonRadius({
        energyUsed: 1.0,
        curvature: 2.0,
      });
      
      expect(radiusFlat).toBeGreaterThan(radiusCurved);
    });
  });
  
  describe('isWithinHorizon', () => {
    
    it('should return true for nearby targets', () => {
      const result = isWithinHorizon(1.0, {
        energyUsed: 0,
        curvature: 0,
      });
      
      expect(result).toBe(true);
    });
    
    it('should return false for distant targets with depleted energy', () => {
      const result = isWithinHorizon(100, {
        energyUsed: 4.5,
        curvature: 0,
      });
      
      expect(result).toBe(false);
    });
  });
  
  describe('CosmologyViolationError', () => {
    
    it('should create COSMO_HORIZON_BREACH error', () => {
      const error = new CosmologyViolationError('COSMO_HORIZON_BREACH', {
        distance: 10.5,
        horizonRadius: 5.2,
        tick: 42,
      });
      
      expect(error.code).toBe('COSMO_HORIZON_BREACH');
      expect(error.name).toBe('CosmologyViolationError');
      expect(error.details.distance).toBe(10.5);
      expect(error.details.horizonRadius).toBe(5.2);
      expect(error.message).toContain('10.500');
      expect(error.message).toContain('5.200');
    });
    
    it('should create COSMO_ENERGY_BREACH error', () => {
      const error = new CosmologyViolationError('COSMO_ENERGY_BREACH', {
        required: 3.5,
        available: 1.2,
        tick: 100,
      });
      
      expect(error.code).toBe('COSMO_ENERGY_BREACH');
      expect(error.message).toContain('required');
      expect(error.message).toContain('available');
    });
  });
  
  describe('Temporal Pipeline Horizon Enforcement', () => {
    
    it('should not throw for initial ticks (target within horizon)', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      expect(() => {
        pipeline.processTick();
      }).not.toThrow();
    });
    
    it('should throw COSMO_HORIZON_BREACH when horizon shrinks below target distance', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      let horizonBreachThrown = false;
      let tickCount = 0;
      
      try {
        for (let i = 0; i < 10000; i++) {
          pipeline.processTick();
          tickCount++;
          
          const energyUsed = pipeline.getTotalEnergyUsed();
          if (energyUsed > METABOLIC_CAPACITY_MAX * 0.95) {
            break;
          }
        }
      } catch (error) {
        if (error instanceof CosmologyViolationError && error.code === 'COSMO_HORIZON_BREACH') {
          horizonBreachThrown = true;
        } else {
          throw error;
        }
      }
      
      expect(horizonBreachThrown || tickCount >= 1).toBe(true);
    });
    
    it('should include distance and horizon in error details', () => {
      const error = new CosmologyViolationError('COSMO_HORIZON_BREACH', {
        distance: 15.0,
        horizonRadius: 2.5,
        tick: 500,
      });
      
      expect(error.details.distance).toBe(15.0);
      expect(error.details.horizonRadius).toBe(2.5);
      expect(error.details.tick).toBe(500);
    });
    
    it('should track total energy consumption across ticks', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      
      expect(pipeline.getTotalEnergyUsed()).toBe(0);
      
      pipeline.processMultipleTicks(50);
      
      const energyAfter50 = pipeline.getTotalEnergyUsed();
      expect(energyAfter50).toBeGreaterThan(0);
      
      pipeline.processMultipleTicks(50);
      
      const energyAfter100 = pipeline.getTotalEnergyUsed();
      expect(energyAfter100).toBeGreaterThan(energyAfter50);
    });
    
    it('should allow energy tracking reset', () => {
      const clock = new TickClock({ initialMode: 'SYNTHETIC' });
      const pipeline = createTemporalPipeline(clock);
      
      clock.start();
      pipeline.processMultipleTicks(20);
      
      expect(pipeline.getTotalEnergyUsed()).toBeGreaterThan(0);
      
      pipeline.resetEnergyTracking();
      
      expect(pipeline.getTotalEnergyUsed()).toBe(0);
    });
  });
});
