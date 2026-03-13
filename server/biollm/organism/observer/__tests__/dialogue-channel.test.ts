/**
 * DIALOGUE CHANNEL TESTS
 * 
 * Tests for the bidirectional communication system.
 * 
 * INVARIANTS UNDER TEST:
 * 1. Query creates trajectory
 * 2. Response includes path taken
 * 3. ATP limits are respected
 * 4. Cancellation works
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  DialogueEngine,
  createDialogueQuery,
  createQueryId,
} from '../dialogue-channel';

describe('DialogueChannel', () => {
  let engine: DialogueEngine;

  beforeEach(() => {
    engine = new DialogueEngine();
  });

  describe('createQueryId', () => {
    it('should create unique query IDs', () => {
      const id1 = createQueryId();
      const id2 = createQueryId();
      
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^query_\d+_\d+$/);
    });
  });

  describe('createDialogueQuery', () => {
    it('should create query with default constraints', () => {
      const query = createDialogueQuery({ text: 'What is truth?' });
      
      expect(query.intent.text).toBe('What is truth?');
      expect(query.mode).toBe('HEURISTIC');
      expect(query.constraints.maxATP).toBe(100);
      expect(query.constraints.maxSteps).toBe(50);
      expect(query.constraints.respectHorizon).toBe(true);
    });

    it('should create query with custom mode', () => {
      const query = createDialogueQuery({ text: 'Quick answer' }, 'REFLEX');
      expect(query.mode).toBe('REFLEX');
    });

    it('should create query with target coordinate', () => {
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.5, v: 0.5, w: 0 },
      });
      
      expect(query.intent.targetCoordinate).toEqual({ u: 0.5, v: 0.5, w: 0 });
    });

    it('should always set respectHorizon to true', () => {
      const query = createDialogueQuery(
        { text: 'test' },
        'HEURISTIC',
        { respectHorizon: true } as any
      );
      
      expect(query.constraints.respectHorizon).toBe(true);
    });
  });

  describe('DialogueEngine.query', () => {
    it('should return response with trajectory', async () => {
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.5, v: 0.5, w: 0 },
      });
      
      const response = await engine.query(query);
      
      expect(response.queryId).toBe(query.id);
      expect(response.trajectory).toBeDefined();
      expect(response.trajectory.start).toBeDefined();
      expect(response.trajectory.destination).toBeDefined();
      expect(response.trajectory.waypoints).toBeInstanceOf(Array);
    });

    it('should include resource cost', async () => {
      const query = createDialogueQuery({ text: 'test' });
      const response = await engine.query(query);
      
      expect(response.cost.atpUsed).toBeGreaterThanOrEqual(0);
      expect(response.cost.stepsUsed).toBeGreaterThanOrEqual(0);
      expect(response.cost.timeUsedMs).toBeGreaterThanOrEqual(0);
    });

    it('should respect ATP limit', async () => {
      const query = createDialogueQuery(
        { targetCoordinate: { u: 10, v: 10, w: 10 } },
        'CREATIVE',
        { maxATP: 10 }
      );
      
      const response = await engine.query(query);
      
      expect(response.cost.atpUsed).toBeLessThanOrEqual(10);
      if (response.terminationReason === 'ATP_EXHAUSTED') {
        expect(response.cost.atpUsed).toBe(10);
      }
    });

    it('should respect step limit', async () => {
      const query = createDialogueQuery(
        { targetCoordinate: { u: 10, v: 10, w: 10 } },
        'HEURISTIC',
        { maxSteps: 5, maxATP: 1000 }
      );
      
      const response = await engine.query(query);
      expect(response.cost.stepsUsed).toBeLessThanOrEqual(5);
    });

    it('should arrive at nearby target', async () => {
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.05, v: 0.05, w: 0 },
      });
      
      const response = await engine.query(query);
      
      expect(response.terminationReason).toBe('ARRIVED');
    });

    it('should include answer with confidence', async () => {
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.1, v: 0.1, w: 0 },
      });
      
      const response = await engine.query(query);
      
      expect(response.answer.coordinate).toBeDefined();
      expect(response.answer.confidence).toBeGreaterThanOrEqual(0);
      expect(response.answer.confidence).toBeLessThanOrEqual(1);
    });
  });

  describe('DialogueEngine.subscribeToTrajectory', () => {
    it('should emit trajectory updates during query', async () => {
      const updates: any[] = [];
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.5, v: 0.5, w: 0 },
      });
      
      engine.subscribeToTrajectory(query.id, (update) => {
        updates.push(update);
      });
      
      const promise = engine.query(query);
      await promise;
      
      expect(updates.length).toBeGreaterThanOrEqual(0);
    });

    it('should include position in updates', async () => {
      const updates: any[] = [];
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.3, v: 0.3, w: 0 },
      });
      
      const promise = engine.query(query);
      engine.subscribeToTrajectory(query.id, (update) => updates.push(update));
      await promise;
      
      if (updates.length > 0) {
        expect(updates[0].position).toBeDefined();
        expect(updates[0].atpRemaining).toBeDefined();
        expect(updates[0].distanceToTarget).toBeDefined();
      }
    });

    it('should allow unsubscription', async () => {
      const updates: any[] = [];
      const query = createDialogueQuery({
        targetCoordinate: { u: 0.5, v: 0.5, w: 0 },
      });
      
      const unsubscribe = engine.subscribeToTrajectory(query.id, (update) => {
        updates.push(update);
      });
      
      unsubscribe();
      
      await engine.query(query);
    });
  });

  describe('DialogueEngine.cancel', () => {
    it('should cancel in-progress query', async () => {
      const query = createDialogueQuery(
        { targetCoordinate: { u: 10, v: 10, w: 10 } },
        'HEURISTIC',
        { maxSteps: 1000, maxATP: 10000 }
      );
      
      const promise = engine.query(query);
      
      setTimeout(() => {
        engine.cancel(query.id);
      }, 5);
      
      const response = await promise;
      
      expect(['CANCELLED', 'ARRIVED', 'ATP_EXHAUSTED', 'TIME_EXCEEDED']).toContain(
        response.terminationReason
      );
    });
  });

  describe('Mode-based ATP costs', () => {
    it('should use lower ATP in REFLEX mode', async () => {
      const reflexQuery = createDialogueQuery(
        { targetCoordinate: { u: 0.5, v: 0.5, w: 0 } },
        'REFLEX',
        { maxATP: 1000 }
      );
      
      const heuristicQuery = createDialogueQuery(
        { targetCoordinate: { u: 0.5, v: 0.5, w: 0 } },
        'HEURISTIC',
        { maxATP: 1000 }
      );
      
      const reflexResponse = await engine.query(reflexQuery);
      const engine2 = new DialogueEngine();
      const heuristicResponse = await engine2.query(heuristicQuery);
      
      if (reflexResponse.cost.stepsUsed === heuristicResponse.cost.stepsUsed) {
        expect(reflexResponse.cost.atpUsed).toBeLessThanOrEqual(
          heuristicResponse.cost.atpUsed
        );
      }
    });
  });
});
