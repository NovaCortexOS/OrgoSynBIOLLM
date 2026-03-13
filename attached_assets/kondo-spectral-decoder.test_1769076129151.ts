/**
 * SPECTRAL DECODER TESTS
 * 
 * Validates the Kondo-inspired screening behavior
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeScreeningFactor,
  computeEffectiveKondoTemp,
  spectralDecode,
  InterferenceTracker,
  DEFAULT_KONDO_PARAMS,
} from './kondo-spectral-decoder';

// Mock types (replace with actual imports in real codebase)
interface CubeState {
  corners: Array<{ position: number; orientation: number }>;
  edges: Array<{ position: number; orientation: number }>;
}

interface LorenzState {
  x: number;
  y: number;
  z: number;
}

function createSolvedState(): CubeState {
  return {
    corners: Array.from({ length: 8 }, (_, i) => ({ position: i, orientation: 0 })),
    edges: Array.from({ length: 12 }, (_, i) => ({ position: i, orientation: 0 })),
  };
}

function createScrambledState(): CubeState {
  return {
    corners: Array.from({ length: 8 }, (_, i) => ({ 
      position: (i + 3) % 8, 
      orientation: i % 3 
    })),
    edges: Array.from({ length: 12 }, (_, i) => ({ 
      position: (i + 5) % 12, 
      orientation: i % 2 
    })),
  };
}

describe('Kondo Spectral Decoder', () => {
  
  // =========================================================================
  // Screening Factor Tests
  // =========================================================================
  
  describe('computeScreeningFactor', () => {
    
    it('returns 1.0 at distance 0', () => {
      const screening = computeScreeningFactor(0, 5.0);
      expect(screening).toBe(1.0);
    });
    
    it('returns ~0.5 at distance equal to Kondo temp', () => {
      const screening = computeScreeningFactor(5.0, 5.0);
      expect(screening).toBeCloseTo(0.5, 2);
    });
    
    it('approaches 0 at high distances', () => {
      const screening = computeScreeningFactor(50, 5.0);
      expect(screening).toBeLessThan(0.1);
    });
    
    it('screening decreases monotonically with distance', () => {
      const s1 = computeScreeningFactor(5, 5.0);
      const s2 = computeScreeningFactor(10, 5.0);
      const s3 = computeScreeningFactor(15, 5.0);
      
      expect(s1).toBeGreaterThan(s2);
      expect(s2).toBeGreaterThan(s3);
    });
    
    it('higher Kondo temp extends screening range', () => {
      const lowTemp = computeScreeningFactor(10, 5.0);
      const highTemp = computeScreeningFactor(10, 15.0);
      
      expect(highTemp).toBeGreaterThan(lowTemp);
    });
    
    it('rgExponent controls screening curve steepness', () => {
      const gentle = computeScreeningFactor(10, 5.0, 0.5);
      const steep = computeScreeningFactor(10, 5.0, 2.0);
      
      // Steeper exponent means faster falloff
      expect(gentle).toBeGreaterThan(steep);
    });
  });
  
  // =========================================================================
  // Lorenz Modulation Tests
  // =========================================================================
  
  describe('computeEffectiveKondoTemp', () => {
    
    it('returns base temp when no Lorenz state', () => {
      const temp = computeEffectiveKondoTemp(5.0, null, 0.2);
      expect(temp).toBe(5.0);
    });
    
    it('returns base temp when amplitude is 0', () => {
      const lorenz: LorenzState = { x: 1, y: 1, z: 30 };
      const temp = computeEffectiveKondoTemp(5.0, lorenz, 0);
      expect(temp).toBe(5.0);
    });
    
    it('modulates temperature based on Lorenz z', () => {
      const lowZ: LorenzState = { x: 0, y: 0, z: 5 };   // z < 25
      const highZ: LorenzState = { x: 0, y: 0, z: 45 }; // z > 25
      
      const tempLowZ = computeEffectiveKondoTemp(5.0, lowZ, 0.3);
      const tempHighZ = computeEffectiveKondoTemp(5.0, highZ, 0.3);
      
      // Higher z → lower effective T_K → easier screening
      expect(tempHighZ).toBeLessThan(tempLowZ);
    });
  });
  
  // =========================================================================
  // Spectral Decode Tests
  // =========================================================================
  
  describe('spectralDecode', () => {
    const targetText = 'hello';
    
    it('produces fully aligned output at distance 0 with solved cube', () => {
      const solved = createSolvedState();
      const result = spectralDecode(solved, solved, targetText, 0);
      
      expect(result.screeningFactor).toBe(1.0);
      expect(result.output).toBe(targetText);
      expect(result.alignments.every(a => a === 'ALIGNED')).toBe(true);
    });
    
    it('produces scrambled output at high distance', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      const result = spectralDecode(current, target, targetText, 30);
      
      expect(result.screeningFactor).toBeLessThan(0.2);
      expect(result.output).not.toBe(targetText);
    });
    
    it('produces intermediate output at medium distance', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      const result = spectralDecode(current, target, targetText, 5);
      
      expect(result.screeningFactor).toBeGreaterThan(0.3);
      expect(result.screeningFactor).toBeLessThan(0.7);
    });
    
    it('expression rate correlates with screening factor', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      
      const highD = spectralDecode(current, target, targetText, 20);
      const lowD = spectralDecode(current, target, targetText, 3);
      
      expect(lowD.expressionRate).toBeGreaterThan(highD.expressionRate);
    });
    
    it('is deterministic - same inputs produce same output', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      const lorenz: LorenzState = { x: 1.5, y: -2.3, z: 28.7 };
      
      const result1 = spectralDecode(current, target, targetText, 10, lorenz);
      const result2 = spectralDecode(current, target, targetText, 10, lorenz);
      
      expect(result1.output).toBe(result2.output);
      expect(result1.screeningFactor).toBe(result2.screeningFactor);
    });
    
    it('returns valid interference signature', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      const result = spectralDecode(current, target, targetText, 15, null, 'basin_123');
      
      expect(result.interferenceSignature).toBeDefined();
      expect(result.interferenceSignature.distance).toBe(15);
      expect(result.interferenceSignature.basinId).toBe('basin_123');
      expect(result.interferenceSignature.outputHash).toMatch(/^[0-9a-f]{8}$/);
    });
    
    it('ATP cost scales with transparency', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      
      const highD = spectralDecode(current, target, targetText, 20);
      const lowD = spectralDecode(current, target, targetText, 2);
      
      expect(lowD.atpCost).toBeGreaterThan(highD.atpCost);
    });
  });
  
  // =========================================================================
  // Interference Tracker Tests
  // =========================================================================
  
  describe('InterferenceTracker', () => {
    let tracker: InterferenceTracker;
    
    beforeEach(() => {
      tracker = new InterferenceTracker();
    });
    
    it('starts with no observations', () => {
      const stats = tracker.getStats();
      expect(stats.totalObservations).toBe(0);
      expect(stats.uniqueNodes).toBe(0);
    });
    
    it('records signatures', () => {
      tracker.record({
        distance: 14.5,
        basinId: 'basin_1',
        rawOutput: 'YOcVT',
        outputHash: 'a3f7c2d1',
        timestamp: Date.now(),
      });
      
      const stats = tracker.getStats();
      expect(stats.totalObservations).toBe(1);
      expect(stats.uniqueNodes).toBe(1);
    });
    
    it('identifies interference nodes after repeated observations', () => {
      const signature = {
        distance: 14.5,
        basinId: null,
        rawOutput: 'YOcVT',
        outputHash: 'a3f7c2d1',
        timestamp: Date.now(),
      };
      
      // Record same signature 5 times
      for (let i = 0; i < 5; i++) {
        tracker.record({ ...signature, timestamp: Date.now() + i });
      }
      
      expect(tracker.isInterferenceNode(14.5, null)).toBe(true);
    });
    
    it('does not identify nodes without repeated observations', () => {
      tracker.record({
        distance: 14.5,
        basinId: null,
        rawOutput: 'YOcVT',
        outputHash: 'a3f7c2d1',
        timestamp: Date.now(),
      });
      
      expect(tracker.isInterferenceNode(14.5, null)).toBe(false);
    });
    
    it('distinguishes different distance bins', () => {
      const sig1 = {
        distance: 14.5,
        basinId: null,
        rawOutput: 'YOcVT',
        outputHash: 'a3f7c2d1',
        timestamp: Date.now(),
      };
      
      const sig2 = {
        distance: 10.5,
        basinId: null,
        rawOutput: 'XzKpL',
        outputHash: 'b4e8d3c2',
        timestamp: Date.now(),
      };
      
      tracker.record(sig1);
      tracker.record(sig2);
      
      const stats = tracker.getStats();
      expect(stats.uniqueNodes).toBe(2);
    });
  });
  
  // =========================================================================
  // Kondo Parameter Tuning Tests
  // =========================================================================
  
  describe('Kondo Parameter Tuning', () => {
    
    it('lower T_kondo produces earlier screening', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      
      const lowTParams = { ...DEFAULT_KONDO_PARAMS, T_kondo: 3.0 };
      const highTParams = { ...DEFAULT_KONDO_PARAMS, T_kondo: 10.0 };
      
      const lowT = spectralDecode(current, target, 'hello', 8, null, null, lowTParams);
      const highT = spectralDecode(current, target, 'hello', 8, null, null, highTParams);
      
      // Lower T_kondo → higher screening at same distance
      expect(lowT.screeningFactor).toBeGreaterThan(highT.screeningFactor);
    });
    
    it('alignment weights affect per-character transparency', () => {
      const current = createScrambledState();
      const target = createSolvedState();
      
      // Weight MISPLACED higher
      const params = { 
        ...DEFAULT_KONDO_PARAMS, 
        alignmentWeights: {
          ALIGNED: 1.0,
          POSITION_OK: 0.8,
          ORIENTATION_OK: 0.6,
          MISPLACED: 0.3, // Higher than default 0.0
        }
      };
      
      const result = spectralDecode(current, target, 'hello', 10, null, null, params);
      
      // With MISPLACED having weight > 0, even misaligned chars get some transparency
      expect(result.transparency.some(t => t > 0)).toBe(true);
    });
  });
});

// =============================================================================
// Crystallization Behavior Tests (Integration-level)
// =============================================================================

describe('Crystallization Behavior', () => {
  
  it('text gradually emerges as distance decreases', () => {
    const target = createSolvedState();
    const current = createScrambledState();
    const text = 'hello';
    
    const distances = [20, 15, 10, 7, 5, 3, 1];
    const results = distances.map(d => spectralDecode(current, target, text, d));
    
    // Screening should monotonically increase
    for (let i = 1; i < results.length; i++) {
      expect(results[i].screeningFactor).toBeGreaterThanOrEqual(
        results[i - 1].screeningFactor
      );
    }
    
    // Expression rate should increase
    for (let i = 1; i < results.length; i++) {
      expect(results[i].expressionRate).toBeGreaterThanOrEqual(
        results[i - 1].expressionRate
      );
    }
  });
  
  it('phase transition occurs around T_kondo', () => {
    const target = createSolvedState();
    const current = createScrambledState();
    const text = 'hello';
    const T_k = DEFAULT_KONDO_PARAMS.T_kondo; // 5.0
    
    // Below T_kondo: high screening
    const belowTk = spectralDecode(current, target, text, T_k * 0.5);
    // At T_kondo: ~50% screening
    const atTk = spectralDecode(current, target, text, T_k);
    // Above T_kondo: low screening
    const aboveTk = spectralDecode(current, target, text, T_k * 2);
    
    expect(belowTk.screeningFactor).toBeGreaterThan(0.6);
    expect(atTk.screeningFactor).toBeCloseTo(0.5, 1);
    expect(aboveTk.screeningFactor).toBeLessThan(0.4);
  });
});
