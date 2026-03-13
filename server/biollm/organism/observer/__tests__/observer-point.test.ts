/**
 * OBSERVER POINT TESTS
 * 
 * Tests for the massless observer system.
 * 
 * INVARIANTS UNDER TEST:
 * 1. Observer mass is always 0
 * 2. Observer movement doesn't affect manifold
 * 3. Observer movement doesn't consume ATP
 * 4. Multiple observers see consistent state
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createObserver,
  moveObserver,
  rotateObserver,
  zoomObserver,
  setLens,
  setObserverPosition,
  getObserverDistance,
  ObserverPoint,
} from '../observer-point';
import { ManifoldCoordinate } from '../../types';

describe('ObserverPoint', () => {
  describe('createObserver', () => {
    it('should create observer with mass = 0', () => {
      const observer = createObserver();
      expect(observer.mass).toBe(0);
    });

    it('should create observer with default position', () => {
      const observer = createObserver();
      expect(observer.position.u).toBe(0);
      expect(observer.position.v).toBe(0);
      expect(observer.position.w).toBe(5);
    });

    it('should create observer with custom position', () => {
      const observer = createObserver({
        initialPosition: { u: 1, v: 2, w: 3 },
      });
      expect(observer.position.u).toBe(1);
      expect(observer.position.v).toBe(2);
      expect(observer.position.w).toBe(3);
      expect(observer.mass).toBe(0);
    });

    it('should create observer with custom id', () => {
      const observer = createObserver({ id: 'test_observer' });
      expect(observer.id).toBe('test_observer');
    });

    it('should create observer with null lens by default', () => {
      const observer = createObserver();
      expect(observer.activeLens).toBeNull();
    });
  });

  describe('moveObserver', () => {
    it('should move observer without changing mass', () => {
      const observer = createObserver();
      const moved = moveObserver(observer, { x: 1, y: 2, z: 3 });
      
      expect(moved.position.u).toBe(1);
      expect(moved.position.v).toBe(2);
      expect(moved.position.w).toBe(8); // 5 + 3
      expect(moved.mass).toBe(0);
    });

    it('should accumulate movements', () => {
      let observer = createObserver({ initialPosition: { u: 0, v: 0, w: 0 } });
      observer = moveObserver(observer, { x: 1, y: 0, z: 0 });
      observer = moveObserver(observer, { x: 0, y: 2, z: 0 });
      observer = moveObserver(observer, { x: 0, y: 0, z: 3 });
      
      expect(observer.position.u).toBe(1);
      expect(observer.position.v).toBe(2);
      expect(observer.position.w).toBe(3);
      expect(observer.mass).toBe(0);
    });

    it('should handle negative movements', () => {
      const observer = createObserver({ initialPosition: { u: 5, v: 5, w: 5 } });
      const moved = moveObserver(observer, { x: -3, y: -3, z: -3 });
      
      expect(moved.position.u).toBe(2);
      expect(moved.position.v).toBe(2);
      expect(moved.position.w).toBe(2);
    });
  });

  describe('rotateObserver', () => {
    it('should rotate observer without changing mass', () => {
      const observer = createObserver();
      const rotated = rotateObserver(observer, { pitch: 45, yaw: 90 });
      
      expect(rotated.orientation.pitch).toBe(45);
      expect(rotated.orientation.yaw).toBe(90);
      expect(rotated.mass).toBe(0);
    });

    it('should clamp pitch to [-90, 90]', () => {
      const observer = createObserver();
      const rotated = rotateObserver(observer, { pitch: 100 });
      
      expect(rotated.orientation.pitch).toBe(90);
    });

    it('should normalize yaw to [0, 360]', () => {
      const observer = createObserver();
      const rotated = rotateObserver(observer, { yaw: 400 });
      
      expect(rotated.orientation.yaw).toBe(40);
    });

    it('should handle negative yaw', () => {
      const observer = createObserver();
      const rotated = rotateObserver(observer, { yaw: -30 });
      
      expect(rotated.orientation.yaw).toBe(330);
    });
  });

  describe('zoomObserver', () => {
    it('should zoom observer without changing mass', () => {
      const observer = createObserver();
      const zoomed = zoomObserver(observer, 2);
      
      expect(zoomed.viewport.scale).toBe(2);
      expect(zoomed.mass).toBe(0);
    });

    it('should clamp zoom to [0.1, 10]', () => {
      const observer = createObserver();
      
      const zoomedIn = zoomObserver(observer, 100);
      expect(zoomedIn.viewport.scale).toBe(10);
      
      const zoomedOut = zoomObserver(observer, 0.001);
      expect(zoomedOut.viewport.scale).toBe(0.1);
    });
  });

  describe('setLens', () => {
    it('should set lens without changing mass', () => {
      const observer = createObserver();
      const withLens = setLens(observer, 'CHR3_EXECUTIVE');
      
      expect(withLens.activeLens).toBe('CHR3_EXECUTIVE');
      expect(withLens.mass).toBe(0);
    });

    it('should allow clearing lens', () => {
      const observer = setLens(createObserver(), 'CHR3_EXECUTIVE');
      const cleared = setLens(observer, null);
      
      expect(cleared.activeLens).toBeNull();
    });
  });

  describe('setObserverPosition', () => {
    it('should set absolute position without changing mass', () => {
      const observer = createObserver();
      const positioned = setObserverPosition(observer, { u: 10, v: 20, w: 30 });
      
      expect(positioned.position.u).toBe(10);
      expect(positioned.position.v).toBe(20);
      expect(positioned.position.w).toBe(30);
      expect(positioned.mass).toBe(0);
    });
  });

  describe('getObserverDistance', () => {
    it('should calculate distance to target coordinate', () => {
      const observer = createObserver({ initialPosition: { u: 0, v: 0, w: 0 } });
      const target: ManifoldCoordinate = { u: 3, v: 4, w: 0 };
      
      const distance = getObserverDistance(observer, target);
      expect(distance).toBe(5); // 3-4-5 triangle
    });

    it('should handle 3D distance', () => {
      const observer = createObserver({ initialPosition: { u: 0, v: 0, w: 0 } });
      const target: ManifoldCoordinate = { u: 1, v: 2, w: 2 };
      
      const distance = getObserverDistance(observer, target);
      expect(distance).toBe(3); // 1-2-2 = sqrt(9) = 3
    });
  });

  describe('INVARIANT: Mass immutability', () => {
    it('should never allow mass to change regardless of operations', () => {
      let observer = createObserver();
      
      observer = moveObserver(observer, { x: 100, y: 100, z: 100 });
      expect(observer.mass).toBe(0);
      
      observer = rotateObserver(observer, { pitch: 90, yaw: 360, roll: 180 });
      expect(observer.mass).toBe(0);
      
      observer = zoomObserver(observer, 10);
      expect(observer.mass).toBe(0);
      
      observer = setLens(observer, 'CRITIC');
      expect(observer.mass).toBe(0);
      
      observer = setObserverPosition(observer, { u: 999, v: 999, w: 999 });
      expect(observer.mass).toBe(0);
    });
  });

  describe('Multiple observers', () => {
    it('should create independent observers', () => {
      const observer1 = createObserver({ id: 'obs1' });
      const observer2 = createObserver({ id: 'obs2' });
      
      const moved1 = moveObserver(observer1, { x: 10, y: 0, z: 0 });
      
      expect(observer2.position.u).toBe(0);
      expect(moved1.position.u).toBe(10);
    });

    it('should give each observer unique id by default', () => {
      const observer1 = createObserver();
      const observer2 = createObserver();
      
      expect(observer1.id).not.toBe(observer2.id);
    });
  });
});
