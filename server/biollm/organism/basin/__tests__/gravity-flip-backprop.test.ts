/**
 * Gravity Flip Backpropagation Tests
 * 
 * Tests the topological backpropagation mechanism that shifts basin
 * centers when routing errors are detected.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  GravityFlipEngine,
  computeErrorVector,
  computeSemanticMass,
  applyGravityFlip,
} from '../gravity-flip-backprop';
import { BasinFormationEngine, NeuralBasin } from '../neural-basin';
import { ManifoldCoordinate } from '../../types';

describe('GravityFlipEngine', () => {
  let basinEngine: BasinFormationEngine;
  let flipEngine: GravityFlipEngine;

  beforeEach(() => {
    basinEngine = new BasinFormationEngine();
    flipEngine = new GravityFlipEngine();
  });

  describe('computeErrorVector', () => {
    it('should compute direction from wrong to correct basin', () => {
      const wrong: ManifoldCoordinate = { u: 0.2, v: 0.3, w: 0.4 };
      const correct: ManifoldCoordinate = { u: 0.6, v: 0.7, w: 0.8 };
      
      const errorVec = computeErrorVector(wrong, correct);
      
      expect(errorVec.u).toBeCloseTo(0.4);
      expect(errorVec.v).toBeCloseTo(0.4);
      expect(errorVec.w).toBeCloseTo(0.4);
    });
  });

  describe('computeSemanticMass', () => {
    it('should calculate mass based on basin properties', () => {
      const basin: NeuralBasin = {
        id: 'test_basin',
        center: { u: 0.5, v: 0.5, w: 0.5 },
        radius: 0.1,
        depth: 0.5,
        region: 'OPERATIONAL',
        anchor: 'test',
        afferentPathways: [],
        efferentPathways: [],
        formedAt: Date.now(),
        lastActivation: Date.now(),
        activationCount: 10,
        stability: 0.8,
        isPotentiated: false,
        isDepressed: false,
        curvature: -50,
        berryPhaseAccumulated: 0,
      };

      const mass = computeSemanticMass(basin);
      
      expect(mass).toBeGreaterThan(0);
      expect(mass).toBeLessThan(10);
    });

    it('should give higher mass to potentiated basins', () => {
      const regularBasin: NeuralBasin = {
        id: 'regular',
        center: { u: 0.5, v: 0.5, w: 0.5 },
        radius: 0.1,
        depth: 0.5,
        region: 'OPERATIONAL',
        anchor: 'test',
        afferentPathways: [],
        efferentPathways: [],
        formedAt: Date.now(),
        lastActivation: Date.now(),
        activationCount: 10,
        stability: 0.8,
        isPotentiated: false,
        isDepressed: false,
        curvature: -50,
        berryPhaseAccumulated: 0,
      };

      const potentiatedBasin: NeuralBasin = {
        ...regularBasin,
        id: 'potentiated',
        isPotentiated: true,
      };

      const regularMass = computeSemanticMass(regularBasin);
      const potentiatedMass = computeSemanticMass(potentiatedBasin);

      expect(potentiatedMass).toBeGreaterThan(regularMass);
    });
  });

  describe('applyGravityFlip', () => {
    it('should shift basin centers in opposite directions', () => {
      const wrongBasin: NeuralBasin = {
        id: 'wrong',
        center: { u: 0.3, v: 0.3, w: 0.3 },
        radius: 0.1,
        depth: 0.2,
        region: 'OPERATIONAL',
        anchor: 'wrong',
        afferentPathways: [],
        efferentPathways: [],
        formedAt: Date.now(),
        lastActivation: Date.now(),
        activationCount: 5,
        stability: 0.7,
        isPotentiated: false,
        isDepressed: false,
        curvature: -20,
        berryPhaseAccumulated: 0,
      };

      const correctBasin: NeuralBasin = {
        id: 'correct',
        center: { u: 0.7, v: 0.7, w: 0.7 },
        radius: 0.1,
        depth: 0.2,
        region: 'OPERATIONAL',
        anchor: 'correct',
        afferentPathways: [],
        efferentPathways: [],
        formedAt: Date.now(),
        lastActivation: Date.now(),
        activationCount: 5,
        stability: 0.7,
        isPotentiated: false,
        isDepressed: false,
        curvature: -20,
        berryPhaseAccumulated: 0,
      };

      const queryCoord: ManifoldCoordinate = { u: 0.4, v: 0.4, w: 0.4 };

      const { wrongShift, correctShift } = applyGravityFlip(
        wrongBasin,
        correctBasin,
        queryCoord
      );

      expect(wrongShift.u).not.toBe(0);
      expect(correctShift.u).not.toBe(0);
    });
  });

  describe('reportRoutingError', () => {
    it('should create test basins and flip gravity', () => {
      for (let i = 0; i < 3; i++) {
        basinEngine.seedBasin({
          coordinate: { u: 0.3, v: 0.3, w: 0.3 },
          anchor: 'physics',
          region: 'OPERATIONAL',
          pathwayIds: [],
          queryText: 'physics query',
          timestamp: Date.now(),
        });
      }

      for (let i = 0; i < 3; i++) {
        basinEngine.seedBasin({
          coordinate: { u: 0.7, v: 0.7, w: 0.7 },
          anchor: 'philosophy',
          region: 'OPERATIONAL',
          pathwayIds: [],
          queryText: 'philosophy query',
          timestamp: Date.now(),
        });
      }

      const basins = basinEngine.getAllBasins();
      expect(basins.length).toBe(2);

      const wrongBasin = basins.find(b => b.anchor === 'physics')!;
      const correctBasin = basins.find(b => b.anchor === 'philosophy')!;

      const originalWrongCenter = { ...wrongBasin.center };
      const originalCorrectCenter = { ...correctBasin.center };

      const flipEvent = flipEngine.reportRoutingError(
        basinEngine,
        wrongBasin.id,
        correctBasin.id,
        { u: 0.35, v: 0.35, w: 0.35 },
        'What is the meaning of existence?'
      );

      expect(flipEvent).not.toBeNull();
      expect(flipEvent!.wrongBasinId).toBe(wrongBasin.id);
      expect(flipEvent!.correctBasinId).toBe(correctBasin.id);

      const updatedWrong = basinEngine.getAllBasins().find(b => b.id === wrongBasin.id)!;
      const updatedCorrect = basinEngine.getAllBasins().find(b => b.id === correctBasin.id)!;

      const wrongMoved = 
        updatedWrong.center.u !== originalWrongCenter.u ||
        updatedWrong.center.v !== originalWrongCenter.v ||
        updatedWrong.center.w !== originalWrongCenter.w;

      const correctMoved = 
        updatedCorrect.center.u !== originalCorrectCenter.u ||
        updatedCorrect.center.v !== originalCorrectCenter.v ||
        updatedCorrect.center.w !== originalCorrectCenter.w;

      expect(wrongMoved || correctMoved).toBe(true);
    });

    it('should not flip constitutional basins', () => {
      for (let i = 0; i < 3; i++) {
        basinEngine.seedBasin({
          coordinate: { u: 0.5, v: 0.5, w: 0.5 },
          anchor: 'constitution',
          region: 'CONSTITUTIONAL',
          pathwayIds: [],
          queryText: 'constitutional query',
          timestamp: Date.now(),
        });
      }

      for (let i = 0; i < 3; i++) {
        basinEngine.seedBasin({
          coordinate: { u: 0.7, v: 0.7, w: 0.7 },
          anchor: 'operational',
          region: 'OPERATIONAL',
          pathwayIds: [],
          queryText: 'operational query',
          timestamp: Date.now(),
        });
      }

      const basins = basinEngine.getAllBasins();
      const constitutional = basins.find(b => b.region === 'CONSTITUTIONAL')!;
      const operational = basins.find(b => b.region === 'OPERATIONAL')!;

      const flipEvent = flipEngine.reportRoutingError(
        basinEngine,
        constitutional.id,
        operational.id,
        { u: 0.5, v: 0.5, w: 0.5 },
        'test'
      );

      expect(flipEvent).toBeNull();
    });
  });

  describe('getFlipStats', () => {
    it('should track flip statistics', () => {
      for (let i = 0; i < 3; i++) {
        basinEngine.seedBasin({
          coordinate: { u: 0.3, v: 0.3, w: 0.3 },
          anchor: 'A',
          region: 'OPERATIONAL',
          pathwayIds: [],
          queryText: 'A',
          timestamp: Date.now(),
        });
        basinEngine.seedBasin({
          coordinate: { u: 0.7, v: 0.7, w: 0.7 },
          anchor: 'B',
          region: 'OPERATIONAL',
          pathwayIds: [],
          queryText: 'B',
          timestamp: Date.now(),
        });
      }

      const basins = basinEngine.getAllBasins();
      const [basinA, basinB] = basins;

      flipEngine.reportRoutingError(
        basinEngine,
        basinA.id,
        basinB.id,
        { u: 0.4, v: 0.4, w: 0.4 },
        'test1'
      );

      flipEngine.reportRoutingError(
        basinEngine,
        basinA.id,
        basinB.id,
        { u: 0.35, v: 0.35, w: 0.35 },
        'test2'
      );

      const stats = flipEngine.getFlipStats();

      expect(stats.totalFlips).toBe(2);
      expect(stats.avgErrorMagnitude).toBeGreaterThan(0);
      expect(stats.flipsPerBasin.get(basinA.id)).toBe(2);
    });
  });
});
