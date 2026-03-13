/**
 * PROJECTION ENGINE TESTS
 * 
 * Tests for the manifold projection system.
 * 
 * INVARIANTS UNDER TEST:
 * 1. Projection is deterministic
 * 2. Same state + same observer = same frame
 * 3. Lens filtering works
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ProjectionEngine,
  createManifoldState,
  addManifoldPoint,
  updateAdamPosition,
  ManifoldState,
  ManifoldPoint,
} from '../projection';
import { createObserver, setLens } from '../observer-point';

describe('ProjectionEngine', () => {
  let engine: ProjectionEngine;
  let manifold: ManifoldState;

  beforeEach(() => {
    engine = new ProjectionEngine();
    manifold = createManifoldState();
  });

  describe('project', () => {
    it('should return render frame with observer id', () => {
      const observer = createObserver({ id: 'test_obs' });
      const frame = engine.project(manifold, observer);
      
      expect(frame.observerId).toBe('test_obs');
    });

    it('should include timestamp', () => {
      const observer = createObserver();
      const before = Date.now();
      const frame = engine.project(manifold, observer);
      const after = Date.now();
      
      expect(frame.timestamp).toBeGreaterThanOrEqual(before);
      expect(frame.timestamp).toBeLessThanOrEqual(after);
    });

    it('should include horizon', () => {
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      expect(frame.horizon).toBeDefined();
      expect(frame.horizon.radius).toBeGreaterThan(0);
      expect(frame.horizon.opacity).toBeGreaterThan(0);
    });

    it('should include active lens', () => {
      const observer = setLens(createObserver(), 'CHR3_EXECUTIVE');
      const frame = engine.project(manifold, observer);
      
      expect(frame.activeLens).toBe('CHR3_EXECUTIVE');
    });
  });

  describe('entity projection', () => {
    it('should project manifold points to entities', () => {
      const point: ManifoldPoint = {
        id: 'test_point',
        coord: { u: 0.5, v: 0.5, w: 0 },
        mass: 2,
        type: 'GRAVITY_WELL',
        label: 'Test',
      };
      
      manifold = addManifoldPoint(manifold, point);
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      const entity = frame.entities.find(e => e.id === 'test_point');
      expect(entity).toBeDefined();
      expect(entity!.screenPosition).toBeDefined();
      expect(entity!.type).toBe('GRAVITY_WELL');
    });

    it('should project Adam if present', () => {
      manifold = updateAdamPosition(
        manifold,
        { u: 0, v: 0, w: 0 },
        { u: 0, v: 0, w: 0 },
        'STABLE'
      );
      
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      const adam = frame.entities.find(e => e.id === 'adam');
      expect(adam).toBeDefined();
      expect(adam!.type).toBe('ADAM');
    });

    it('should include world position in entities', () => {
      const point: ManifoldPoint = {
        id: 'world_test',
        coord: { u: 1, v: 2, w: 3 },
        mass: 1,
        type: 'CONCEPT_ANCHOR',
      };
      
      manifold = addManifoldPoint(manifold, point);
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      const entity = frame.entities.find(e => e.id === 'world_test');
      expect(entity!.worldPosition.u).toBe(1);
      expect(entity!.worldPosition.v).toBe(2);
      expect(entity!.worldPosition.w).toBe(3);
    });
  });

  describe('determinism', () => {
    it('should produce identical frames for identical inputs', () => {
      const point: ManifoldPoint = {
        id: 'determinism_test',
        coord: { u: 0.5, v: 0.5, w: 0.5 },
        mass: 1.5,
        type: 'LOGIC_PROTEIN',
      };
      
      manifold = addManifoldPoint(manifold, point);
      manifold = updateAdamPosition(
        manifold, 
        { u: 0.1, v: 0.2, w: 0.3 },
        { u: 0, v: 0, w: 0 },
        'ORBITING'
      );
      
      const observer = createObserver({ id: 'fixed_obs' });
      
      const frame1 = engine.project(manifold, observer);
      const frame2 = engine.project(manifold, observer);
      
      expect(frame1.entities.length).toBe(frame2.entities.length);
      
      for (let i = 0; i < frame1.entities.length; i++) {
        expect(frame1.entities[i].screenPosition.x).toBe(frame2.entities[i].screenPosition.x);
        expect(frame1.entities[i].screenPosition.y).toBe(frame2.entities[i].screenPosition.y);
        expect(frame1.entities[i].screenPosition.z).toBe(frame2.entities[i].screenPosition.z);
      }
    });
  });

  describe('lens filtering', () => {
    it('should filter entities by chromosome lens', () => {
      const chr3Point: ManifoldPoint = {
        id: 'chr3_point',
        coord: { u: 0.3, v: 0.3, w: 0 },
        mass: 1,
        type: 'LOGIC_PROTEIN',
        chromosome: 'CHR3_EXECUTIVE',
      };
      
      const chr2Point: ManifoldPoint = {
        id: 'chr2_point',
        coord: { u: -0.3, v: -0.3, w: 0 },
        mass: 1,
        type: 'LOGIC_PROTEIN',
        chromosome: 'CHR2_MEMORY',
      };
      
      manifold = addManifoldPoint(manifold, chr3Point);
      manifold = addManifoldPoint(manifold, chr2Point);
      
      const observer = setLens(createObserver(), 'CHR3_EXECUTIVE');
      const frame = engine.project(manifold, observer);
      
      const chr3Entity = frame.entities.find(e => e.id === 'chr3_point');
      const chr2Entity = frame.entities.find(e => e.id === 'chr2_point');
      
      expect(chr3Entity).toBeDefined();
      expect(chr2Entity).toBeUndefined();
    });

    it('should show all entities when lens is null', () => {
      const chr3Point: ManifoldPoint = {
        id: 'chr3_all',
        coord: { u: 0.3, v: 0.3, w: 0 },
        mass: 1,
        type: 'LOGIC_PROTEIN',
        chromosome: 'CHR3_EXECUTIVE',
      };
      
      const chr2Point: ManifoldPoint = {
        id: 'chr2_all',
        coord: { u: -0.3, v: -0.3, w: 0 },
        mass: 1,
        type: 'LOGIC_PROTEIN',
        chromosome: 'CHR2_MEMORY',
      };
      
      manifold = addManifoldPoint(manifold, chr3Point);
      manifold = addManifoldPoint(manifold, chr2Point);
      
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      const chr3Entity = frame.entities.find(e => e.id === 'chr3_all');
      const chr2Entity = frame.entities.find(e => e.id === 'chr2_all');
      
      expect(chr3Entity).toBeDefined();
      expect(chr2Entity).toBeDefined();
    });

    it('should show all for CRITIC/OAM/ENERGY lenses', () => {
      const point: ManifoldPoint = {
        id: 'any_point',
        coord: { u: 0, v: 0, w: 0 },
        mass: 1,
        type: 'LOGIC_PROTEIN',
        chromosome: 'CHR3_EXECUTIVE',
      };
      
      manifold = addManifoldPoint(manifold, point);
      
      const criticObserver = setLens(createObserver(), 'CRITIC');
      const criticFrame = engine.project(manifold, criticObserver);
      
      expect(criticFrame.entities.find(e => e.id === 'any_point')).toBeDefined();
    });
  });

  describe('trajectory projection', () => {
    it('should include active trajectory', () => {
      manifold.activeTrajectory = {
        queryId: 'test_query',
        waypoints: [
          { u: 0, v: 0, w: 0 },
          { u: 0.5, v: 0.5, w: 0 },
        ],
        isActive: true,
      };
      
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      expect(frame.trajectory).not.toBeNull();
      expect(frame.trajectory!.queryId).toBe('test_query');
      expect(frame.trajectory!.points.length).toBe(2);
      expect(frame.trajectory!.isActive).toBe(true);
    });

    it('should return null trajectory when none active', () => {
      const observer = createObserver();
      const frame = engine.project(manifold, observer);
      
      expect(frame.trajectory).toBeNull();
    });
  });

  describe('observer position affects projection', () => {
    it('should change screen positions when observer moves', () => {
      const point: ManifoldPoint = {
        id: 'position_test',
        coord: { u: 1, v: 0, w: 0 },
        mass: 1,
        type: 'CONCEPT_ANCHOR',
      };
      
      manifold = addManifoldPoint(manifold, point);
      
      const observer1 = createObserver({ initialPosition: { u: 0, v: 0, w: 5 } });
      const observer2 = createObserver({ initialPosition: { u: 2, v: 0, w: 5 } });
      
      const frame1 = engine.project(manifold, observer1);
      const frame2 = engine.project(manifold, observer2);
      
      const entity1 = frame1.entities.find(e => e.id === 'position_test');
      const entity2 = frame2.entities.find(e => e.id === 'position_test');
      
      expect(entity1!.screenPosition.x).not.toBe(entity2!.screenPosition.x);
    });
  });
});

describe('ManifoldState helpers', () => {
  describe('createManifoldState', () => {
    it('should create empty state', () => {
      const state = createManifoldState();
      
      expect(state.points.size).toBe(0);
      expect(state.adam).toBeNull();
      expect(state.lorenz).toBeNull();
      expect(state.activeTrajectory).toBeNull();
      expect(state.atpLevel).toBe(100);
      expect(state.horizonRadius).toBe(5);
      expect(state.tick).toBe(0);
    });
  });

  describe('addManifoldPoint', () => {
    it('should add point to state', () => {
      let state = createManifoldState();
      const point: ManifoldPoint = {
        id: 'new_point',
        coord: { u: 1, v: 2, w: 3 },
        mass: 5,
        type: 'GRAVITY_WELL',
      };
      
      state = addManifoldPoint(state, point);
      
      expect(state.points.has('new_point')).toBe(true);
      expect(state.points.get('new_point')!.mass).toBe(5);
    });

    it('should not mutate original state', () => {
      const original = createManifoldState();
      const point: ManifoldPoint = {
        id: 'immut_test',
        coord: { u: 0, v: 0, w: 0 },
        mass: 1,
        type: 'CONCEPT_ANCHOR',
      };
      
      addManifoldPoint(original, point);
      
      expect(original.points.has('immut_test')).toBe(false);
    });
  });

  describe('updateAdamPosition', () => {
    it('should update Adam state', () => {
      let state = createManifoldState();
      state = updateAdamPosition(
        state,
        { u: 1, v: 2, w: 3 },
        { u: 0.1, v: 0.2, w: 0.3 },
        'EXPLORING'
      );
      
      expect(state.adam).not.toBeNull();
      expect(state.adam!.position.u).toBe(1);
      expect(state.adam!.velocity.u).toBe(0.1);
      expect(state.adam!.oamState).toBe('EXPLORING');
    });
  });
});
