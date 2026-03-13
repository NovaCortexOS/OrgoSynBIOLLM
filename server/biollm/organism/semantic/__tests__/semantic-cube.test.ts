import { describe, it, expect } from 'vitest';
import {
  createSemanticCoordinate,
  semanticToManifold,
  manifoldToSemantic,
  semanticDistance,
  semanticQuality,
  isValidSemantic,
  createConcept,
  SEMANTIC_ORIGIN,
  SEMANTIC_IDEAL,
  encodeSemanticCoordinate,
  interpolateSemantic,
  semanticDot,
  semanticMagnitude,
  SemanticCoordinate
} from '../semantic-cube';

describe('SemanticCube', () => {
  describe('createSemanticCoordinate', () => {
    it('creates coordinate with valid values', () => {
      const coord = createSemanticCoordinate(0.5, 0.7, 0.3);
      expect(coord.coherence).toBe(0.5);
      expect(coord.truth).toBe(0.7);
      expect(coord.causality).toBe(0.3);
    });

    it('clamps values above 1', () => {
      const coord = createSemanticCoordinate(1.5, 2.0, 1.1);
      expect(coord.coherence).toBe(1);
      expect(coord.truth).toBe(1);
      expect(coord.causality).toBe(1);
    });

    it('clamps values below 0', () => {
      const coord = createSemanticCoordinate(-0.5, -1.0, -0.1);
      expect(coord.coherence).toBe(0);
      expect(coord.truth).toBe(0);
      expect(coord.causality).toBe(0);
    });
  });

  describe('semanticToManifold', () => {
    it('maps origin [0.5, 0.5, 0.5] to [0, 0, 0]', () => {
      const manifold = semanticToManifold(SEMANTIC_ORIGIN);
      expect(manifold.u).toBeCloseTo(0);
      expect(manifold.v).toBeCloseTo(0);
      expect(manifold.w).toBeCloseTo(0);
    });

    it('maps [0, 0, 0] to [-1, -1, -1]', () => {
      const coord = createSemanticCoordinate(0, 0, 0);
      const manifold = semanticToManifold(coord);
      expect(manifold.u).toBe(-1);
      expect(manifold.v).toBe(-1);
      expect(manifold.w).toBe(-1);
    });

    it('maps [1, 1, 1] to [1, 1, 1]', () => {
      const manifold = semanticToManifold(SEMANTIC_IDEAL);
      expect(manifold.u).toBe(1);
      expect(manifold.v).toBe(1);
      expect(manifold.w).toBe(1);
    });
  });

  describe('manifoldToSemantic', () => {
    it('maps [0, 0, 0] to [0.5, 0.5, 0.5]', () => {
      const semantic = manifoldToSemantic({ u: 0, v: 0, w: 0 });
      expect(semantic.coherence).toBe(0.5);
      expect(semantic.truth).toBe(0.5);
      expect(semantic.causality).toBe(0.5);
    });

    it('is inverse of semanticToManifold', () => {
      const original = createSemanticCoordinate(0.3, 0.7, 0.5);
      const manifold = semanticToManifold(original);
      const back = manifoldToSemantic(manifold);
      
      expect(back.coherence).toBeCloseTo(original.coherence);
      expect(back.truth).toBeCloseTo(original.truth);
      expect(back.causality).toBeCloseTo(original.causality);
    });
  });

  describe('semanticDistance', () => {
    it('returns 0 for same coordinate', () => {
      const coord = createSemanticCoordinate(0.5, 0.5, 0.5);
      expect(semanticDistance(coord, coord)).toBe(0);
    });

    it('returns correct Euclidean distance', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 0, 0);
      expect(semanticDistance(a, b)).toBe(1);
    });

    it('returns correct 3D distance', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 1, 1);
      expect(semanticDistance(a, b)).toBeCloseTo(Math.sqrt(3));
    });
  });

  describe('semanticQuality', () => {
    it('returns 1 for ideal coordinate', () => {
      expect(semanticQuality(SEMANTIC_IDEAL)).toBe(1);
    });

    it('returns 0.5 for origin', () => {
      expect(semanticQuality(SEMANTIC_ORIGIN)).toBe(0.5);
    });

    it('weights truth higher than coherence and causality', () => {
      const highTruth = createSemanticCoordinate(0, 1, 0);
      const highCoherence = createSemanticCoordinate(1, 0, 0);
      expect(semanticQuality(highTruth)).toBeGreaterThan(semanticQuality(highCoherence));
    });
  });

  describe('isValidSemantic', () => {
    it('returns true for valid coordinate', () => {
      expect(isValidSemantic(SEMANTIC_ORIGIN)).toBe(true);
      expect(isValidSemantic(SEMANTIC_IDEAL)).toBe(true);
    });

    it('returns false for out-of-bounds values', () => {
      expect(isValidSemantic({ coherence: -0.1, truth: 0.5, causality: 0.5 })).toBe(false);
      expect(isValidSemantic({ coherence: 0.5, truth: 1.1, causality: 0.5 })).toBe(false);
    });
  });

  describe('createConcept', () => {
    it('creates concept with all properties', () => {
      const coord = createSemanticCoordinate(0.8, 0.9, 0.7);
      const concept = createConcept('c1', 'Test content', coord, 0.95, 100);
      
      expect(concept.id).toBe('c1');
      expect(concept.content).toBe('Test content');
      expect(concept.coordinate).toEqual(coord);
      expect(concept.confidence).toBe(0.95);
      expect(concept.timestamp).toBe(100);
    });

    it('clamps confidence to [0, 1]', () => {
      const coord = SEMANTIC_ORIGIN;
      const concept1 = createConcept('c1', '', coord, 1.5, 0);
      const concept2 = createConcept('c2', '', coord, -0.5, 0);
      
      expect(concept1.confidence).toBe(1);
      expect(concept2.confidence).toBe(0);
    });
  });

  describe('encodeSemanticCoordinate', () => {
    it('encodes coordinate to string', () => {
      const coord = createSemanticCoordinate(0.1234, 0.5678, 0.9012);
      const encoded = encodeSemanticCoordinate(coord);
      
      expect(encoded).toBe('S[0.1234,0.5678,0.9012]');
    });

    it('produces unique strings for different coordinates', () => {
      const a = createSemanticCoordinate(0.1, 0.2, 0.3);
      const b = createSemanticCoordinate(0.3, 0.2, 0.1);
      
      expect(encodeSemanticCoordinate(a)).not.toBe(encodeSemanticCoordinate(b));
    });
  });

  describe('interpolateSemantic', () => {
    it('returns start at t=0', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 1, 1);
      const result = interpolateSemantic(a, b, 0);
      
      expect(result.coherence).toBe(0);
      expect(result.truth).toBe(0);
      expect(result.causality).toBe(0);
    });

    it('returns end at t=1', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 1, 1);
      const result = interpolateSemantic(a, b, 1);
      
      expect(result.coherence).toBe(1);
      expect(result.truth).toBe(1);
      expect(result.causality).toBe(1);
    });

    it('returns midpoint at t=0.5', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 1, 1);
      const result = interpolateSemantic(a, b, 0.5);
      
      expect(result.coherence).toBe(0.5);
      expect(result.truth).toBe(0.5);
      expect(result.causality).toBe(0.5);
    });

    it('clamps t to [0, 1]', () => {
      const a = createSemanticCoordinate(0, 0, 0);
      const b = createSemanticCoordinate(1, 1, 1);
      
      const below = interpolateSemantic(a, b, -1);
      const above = interpolateSemantic(a, b, 2);
      
      expect(below.coherence).toBe(0);
      expect(above.coherence).toBe(1);
    });
  });

  describe('semanticDot', () => {
    it('computes dot product', () => {
      const a = createSemanticCoordinate(1, 0, 0);
      const b = createSemanticCoordinate(0, 1, 0);
      expect(semanticDot(a, b)).toBe(0);
    });

    it('equals magnitude squared for self', () => {
      const a = createSemanticCoordinate(0.5, 0.5, 0.5);
      const dot = semanticDot(a, a);
      const mag = semanticMagnitude(a);
      expect(dot).toBeCloseTo(mag * mag);
    });
  });

  describe('semanticMagnitude', () => {
    it('returns 0 for origin coordinate [0,0,0]', () => {
      const coord = createSemanticCoordinate(0, 0, 0);
      expect(semanticMagnitude(coord)).toBe(0);
    });

    it('returns sqrt(3) for [1,1,1]', () => {
      expect(semanticMagnitude(SEMANTIC_IDEAL)).toBeCloseTo(Math.sqrt(3));
    });
  });
});
