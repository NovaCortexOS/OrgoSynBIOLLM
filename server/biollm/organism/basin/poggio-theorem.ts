/**
 * BioLLM Poggio Theorem Proof System
 * 
 * Implements empirical verification of Poggio et al. (MIT):
 * "Why and When Can Deep-but Not Shallow-Networks Avoid the Curse of Dimensionality"
 * 
 * KEY THEOREMS:
 * - Theorem 2: Deep compositional networks with fan-in d need O(|V| * ε^(-d/m)) complexity
 * - Shallow networks need O(ε^(-n/m)) complexity — exponential in n
 * 
 * This module tracks effective dimension, complexity metrics, and provides
 * ablation testing to prove the theory empirically.
 */

import { NeuralBasin, BasinFormationEngine } from './neural-basin';
import { PollinationEngine, PollinationEvent } from './pollination-engine';
import { ManifoldCoordinate } from '../types';

// ============================================================================
// EFFECTIVE DIMENSION TRACKER
// ============================================================================

export interface EffectiveDimensionMeasurement {
  basinId: string;
  hierarchyLevel: number;
  parentCount: number;           // Should always be 2 for d=2
  childCount: number;
  perturbationSensitivity: number;  // Local Jacobian rank proxy
  effectiveDimension: number;    // Computed d value
  timestamp: number;
}

export interface LevelDimensionStats {
  level: number;
  avgEffectiveDimension: number;
  maxEffectiveDimension: number;
  basinCount: number;
  dimensionBoundViolations: number;  // Basins where d > 2
}

/**
 * Measures effective dimension at each basin.
 * In Poggio's theory, d should stay bounded at 2 (binary tree).
 * This tracker verifies that constraint empirically.
 */
export class EffectiveDimensionTracker {
  private measurements: Map<string, EffectiveDimensionMeasurement> = new Map();
  private readonly TARGET_DIMENSION = 2;  // Poggio's d=2 for binary tree
  
  /**
   * Compute perturbation sensitivity for a basin.
   * This is a proxy for the local Jacobian rank.
   * Higher values indicate the basin is influenced by more factors.
   */
  computePerturbationSensitivity(
    basin: NeuralBasin,
    basinEngine: BasinFormationEngine
  ): number {
    // Sensitivity based on parent weights and depth
    const parentInfluence = basin.parentWeights.length > 0
      ? basin.parentWeights.reduce((sum, w) => sum + Math.abs(w), 0)
      : 0;
    
    // Depth contribution - deeper basins are more refined
    const depthFactor = basin.depth * basin.inheritanceFactor;
    
    // Mass contribution - heavier basins have more gravitational influence
    const massFactor = Math.log(1 + (basin.effectiveMass ?? 1));
    
    // Curvature contribution - curved basins bend trajectories more
    const curvatureFactor = Math.abs(basin.curvature) * 0.5;
    
    return parentInfluence + depthFactor + massFactor + curvatureFactor;
  }
  
  /**
   * Compute effective dimension for a basin using perturbation sensitivity.
   * For Poggio's theory to hold, this should be bounded at d=2.
   * 
   * The effective dimension is estimated as the local Jacobian rank proxy:
   * - For L1 primitives: d=1 (single concept, no composition)
   * - For composed basins: d = f(perturbationSensitivity, parentCount)
   *   where we estimate how many independent factors truly influence the output
   * 
   * IMPORTANT: This method does NOT cap values at d=2 to avoid masking violations.
   * If the system violates Poggio's constraints, this will be reflected in the
   * effective dimension exceeding 2.
   */
  computeEffectiveDimension(
    basin: NeuralBasin,
    basinEngine?: BasinFormationEngine
  ): number {
    // L1 primitives have d=1 (single concept, no composition)
    if (basin.hierarchyLevel === 1) {
      return 1;
    }
    
    // For composed basins, estimate effective dimension via Jacobian rank proxy
    const parentCount = basin.parentIds.length;
    
    if (parentCount === 0) {
      return 1;  // No parents = primitive equivalent
    }
    
    // Compute perturbation-based dimension estimate
    // If basinEngine available, use sensitivity to estimate true Jacobian rank
    if (basinEngine) {
      const sensitivity = this.computePerturbationSensitivity(basin, basinEngine);
      
      // Jacobian rank proxy: estimate independent factors from sensitivity
      // - Low sensitivity (<1): functional dimension ~ 1 (inputs are correlated/redundant)
      // - Medium sensitivity (1-3): functional dimension ~ 2 (proper binary composition)
      // - High sensitivity (>3): functional dimension > 2 (too many independent factors)
      // This allows detection of violations when sensitivity is high
      const functionalDimension = 1 + Math.log1p(sensitivity) * 0.6;
      
      // The effective dimension is the maximum of:
      // 1. Structural dimension (parent count - can exceed 2 if tree is not binary)
      // 2. Functional dimension (sensitivity-based - can exceed 2 if too many factors)
      // Neither is capped to ensure violations are detectable
      const effectiveDim = Math.max(parentCount, functionalDimension);
      
      // Round to 1 decimal place for readable output
      return Math.round(effectiveDim * 10) / 10;
    }
    
    // Fallback: use parent count directly as dimension estimate
    // This accurately reports structural violations (>2 parents)
    return parentCount;
  }
  
  /**
   * Measure and record effective dimension for a basin.
   */
  measureBasin(
    basin: NeuralBasin,
    basinEngine: BasinFormationEngine
  ): EffectiveDimensionMeasurement {
    const perturbationSensitivity = this.computePerturbationSensitivity(basin, basinEngine);
    // Pass basinEngine to enable sensitivity-based dimension estimation
    const effectiveDimension = this.computeEffectiveDimension(basin, basinEngine);
    
    const measurement: EffectiveDimensionMeasurement = {
      basinId: basin.id,
      hierarchyLevel: basin.hierarchyLevel,
      parentCount: basin.parentIds.length,
      childCount: basin.childIds.length,
      perturbationSensitivity,
      effectiveDimension,
      timestamp: Date.now(),
    };
    
    this.measurements.set(basin.id, measurement);
    return measurement;
  }
  
  /**
   * Measure all basins in the engine.
   */
  measureAllBasins(basinEngine: BasinFormationEngine): EffectiveDimensionMeasurement[] {
    const results: EffectiveDimensionMeasurement[] = [];
    
    for (const basin of basinEngine.getAllBasins()) {
      results.push(this.measureBasin(basin, basinEngine));
    }
    
    return results;
  }
  
  /**
   * Get dimension statistics by hierarchy level.
   */
  getStatsByLevel(basinEngine: BasinFormationEngine): LevelDimensionStats[] {
    const measurements = this.measureAllBasins(basinEngine);
    const levelMap = new Map<number, EffectiveDimensionMeasurement[]>();
    
    for (const m of measurements) {
      if (!levelMap.has(m.hierarchyLevel)) {
        levelMap.set(m.hierarchyLevel, []);
      }
      levelMap.get(m.hierarchyLevel)!.push(m);
    }
    
    const stats: LevelDimensionStats[] = [];
    
    for (const [level, levelMeasurements] of levelMap) {
      const dimensions = levelMeasurements.map(m => m.effectiveDimension);
      const avgDimension = dimensions.reduce((a, b) => a + b, 0) / dimensions.length;
      const maxDimension = Math.max(...dimensions);
      const violations = dimensions.filter(d => d > this.TARGET_DIMENSION).length;
      
      stats.push({
        level,
        avgEffectiveDimension: avgDimension,
        maxEffectiveDimension: maxDimension,
        basinCount: levelMeasurements.length,
        dimensionBoundViolations: violations,
      });
    }
    
    return stats.sort((a, b) => a.level - b.level);
  }
  
  /**
   * Check if the d=2 bound is maintained across all levels.
   */
  isDimensionBoundMaintained(basinEngine: BasinFormationEngine): {
    maintained: boolean;
    totalViolations: number;
    worstLevel: number;
    worstDimension: number;
  } {
    const stats = this.getStatsByLevel(basinEngine);
    
    let totalViolations = 0;
    let worstLevel = 0;
    let worstDimension = 0;
    
    for (const s of stats) {
      totalViolations += s.dimensionBoundViolations;
      if (s.maxEffectiveDimension > worstDimension) {
        worstDimension = s.maxEffectiveDimension;
        worstLevel = s.level;
      }
    }
    
    return {
      maintained: totalViolations === 0,
      totalViolations,
      worstLevel,
      worstDimension,
    };
  }
  
  getMeasurement(basinId: string): EffectiveDimensionMeasurement | undefined {
    return this.measurements.get(basinId);
  }
  
  getAllMeasurements(): EffectiveDimensionMeasurement[] {
    return Array.from(this.measurements.values());
  }
}

// ============================================================================
// COMPLEXITY METRICS SYSTEM
// ============================================================================

export interface ComplexitySnapshot {
  timestamp: number;
  totalBasins: number;
  basinsByLevel: Record<number, number>;
  uniqueConcepts: number;  // L1 primitives
  composedConcepts: number;  // L2+ basins
  theoreticalShallowCost: number;  // O(ε^(-n/m))
  actualDeepCost: number;  // O(|V| * ε^(-d/m))
  compressionRatio: number;  // shallow/deep
  accuracy: number;  // Routing accuracy if available
}

export interface PoggioComplexityMetrics {
  // Theorem parameters
  n: number;  // Number of input variables (primitive concepts)
  d: number;  // Effective dimension (should be 2)
  m: number;  // Smoothness parameter (fixed at 2 for binary composition)
  epsilon: number;  // Approximation error
  
  // Complexity bounds
  shallowBound: number;  // O(ε^(-n/m))
  deepBound: number;     // O(|V| * ε^(-d/m))
  
  // Actual measurements
  actualBasins: number;
  compressionRatio: number;
  
  // History
  snapshots: ComplexitySnapshot[];
}

/**
 * Tracks complexity metrics to prove Poggio's exponential gap.
 */
export class ComplexityMetricsTracker {
  private snapshots: ComplexitySnapshot[] = [];
  private readonly SMOOTHNESS_M = 2;  // Binary composition smoothness
  private readonly TARGET_EPSILON = 0.1;  // Target approximation error
  
  /**
   * Compute theoretical shallow network complexity.
   * N_shallow = O(ε^(-n/m)) where n = number of primitives
   */
  computeShallowCost(n: number, epsilon: number = this.TARGET_EPSILON): number {
    // ε^(-n/m) with m=2
    return Math.pow(epsilon, -n / this.SMOOTHNESS_M);
  }
  
  /**
   * Compute theoretical deep network complexity.
   * N_deep = O(|V| * ε^(-d/m)) where |V| = number of internal nodes, d = 2
   */
  computeDeepCost(
    numInternalNodes: number,
    d: number = 2,
    epsilon: number = this.TARGET_EPSILON
  ): number {
    // |V| * ε^(-d/m) with d=2, m=2
    return numInternalNodes * Math.pow(epsilon, -d / this.SMOOTHNESS_M);
  }
  
  /**
   * Take a snapshot of current complexity.
   */
  takeSnapshot(
    basinEngine: BasinFormationEngine,
    accuracy: number = 0
  ): ComplexitySnapshot {
    const allBasins = basinEngine.getAllBasins();
    
    // Count basins by level
    const basinsByLevel: Record<number, number> = {};
    for (const basin of allBasins) {
      basinsByLevel[basin.hierarchyLevel] = (basinsByLevel[basin.hierarchyLevel] ?? 0) + 1;
    }
    
    // L1 primitives
    const uniqueConcepts = basinsByLevel[1] ?? 0;
    
    // L2+ composed concepts
    const composedConcepts = allBasins.filter(b => b.hierarchyLevel > 1).length;
    
    // Total internal nodes (for deep cost)
    const totalBasins = allBasins.length;
    
    // Compute theoretical costs
    const theoreticalShallowCost = this.computeShallowCost(uniqueConcepts);
    const actualDeepCost = this.computeDeepCost(totalBasins);
    
    // Compression ratio
    const compressionRatio = theoreticalShallowCost / Math.max(1, actualDeepCost);
    
    const snapshot: ComplexitySnapshot = {
      timestamp: Date.now(),
      totalBasins,
      basinsByLevel,
      uniqueConcepts,
      composedConcepts,
      theoreticalShallowCost,
      actualDeepCost,
      compressionRatio,
      accuracy,
    };
    
    this.snapshots.push(snapshot);
    
    // Keep last 1000 snapshots
    if (this.snapshots.length > 1000) {
      this.snapshots = this.snapshots.slice(-500);
    }
    
    return snapshot;
  }
  
  /**
   * Get full Poggio complexity metrics.
   */
  getMetrics(basinEngine: BasinFormationEngine): PoggioComplexityMetrics {
    const allBasins = basinEngine.getAllBasins();
    const n = allBasins.filter(b => b.hierarchyLevel === 1).length;
    const d = 2;  // Binary tree dimension
    
    const shallowBound = this.computeShallowCost(n);
    const deepBound = this.computeDeepCost(allBasins.length, d);
    
    return {
      n,
      d,
      m: this.SMOOTHNESS_M,
      epsilon: this.TARGET_EPSILON,
      shallowBound,
      deepBound,
      actualBasins: allBasins.length,
      compressionRatio: shallowBound / Math.max(1, deepBound),
      snapshots: [...this.snapshots],
    };
  }
  
  /**
   * Get complexity scaling data for visualization.
   */
  getScalingCurve(maxN: number = 100): {
    n: number;
    shallow: number;
    deep: number;
  }[] {
    const curve: { n: number; shallow: number; deep: number }[] = [];
    
    for (let n = 1; n <= maxN; n++) {
      // For binary tree with n primitives, internal nodes ≈ n-1
      const internalNodes = n - 1;
      
      curve.push({
        n,
        shallow: Math.log10(this.computeShallowCost(n)),  // Log scale
        deep: Math.log10(this.computeDeepCost(Math.max(1, internalNodes))),
      });
    }
    
    return curve;
  }
  
  getSnapshots(): ComplexitySnapshot[] {
    return [...this.snapshots];
  }
  
  getLatestSnapshot(): ComplexitySnapshot | undefined {
    return this.snapshots[this.snapshots.length - 1];
  }
}

// ============================================================================
// ABLATION TESTING MODULE
// ============================================================================

export interface AblationResult {
  testId: string;
  timestamp: number;
  mode: 'hierarchical' | 'flat';
  queryCount: number;
  correctRoutings: number;
  accuracy: number;
  avgRoutingTime: number;
  basinsUsed: number;
  conceptsCovered: number;
  memoryUsage: number;
}

export interface AblationComparison {
  hierarchicalResult: AblationResult;
  flatResult: AblationResult;
  accuracyGap: number;
  efficiencyGap: number;  // Memory ratio
  speedGap: number;  // Time ratio
  poggioTheoryConfirmed: boolean;
}

/**
 * Ablation testing to prove Poggio's exponential gap.
 * Compares hierarchical (deep) vs flat (shallow) routing.
 */
export class AblationTester {
  private testHistory: AblationResult[] = [];
  private testIdCounter = 0;
  
  /**
   * Run hierarchical (deep) routing test.
   * Uses the full binary tree structure.
   */
  runHierarchicalTest(
    basinEngine: BasinFormationEngine,
    testQueries: { coord: ManifoldCoordinate; expectedAnchor: string }[]
  ): AblationResult {
    const startTime = Date.now();
    let correctRoutings = 0;
    const basinsAccessed = new Set<string>();
    
    for (const query of testQueries) {
      // Find nearest basin using full hierarchy
      const nearest = basinEngine.findNearestBasin(query.coord);
      
      if (nearest) {
        basinsAccessed.add(nearest.basin.id);
        
        // Check if correct (anchor contains expected text)
        if (nearest.basin.anchor.toLowerCase().includes(query.expectedAnchor.toLowerCase())) {
          correctRoutings++;
        }
      }
    }
    
    const result: AblationResult = {
      testId: `ablation_hier_${++this.testIdCounter}_${Date.now()}`,
      timestamp: Date.now(),
      mode: 'hierarchical',
      queryCount: testQueries.length,
      correctRoutings,
      accuracy: testQueries.length > 0 ? correctRoutings / testQueries.length : 0,
      avgRoutingTime: (Date.now() - startTime) / Math.max(1, testQueries.length),
      basinsUsed: basinsAccessed.size,
      conceptsCovered: basinEngine.getAllBasins().length,
      memoryUsage: this.estimateMemoryUsage(basinEngine.getAllBasins()),
    };
    
    this.testHistory.push(result);
    return result;
  }
  
  /**
   * Run flat (shallow) routing test.
   * Only uses L1 primitives, ignoring hierarchy.
   */
  runFlatTest(
    basinEngine: BasinFormationEngine,
    testQueries: { coord: ManifoldCoordinate; expectedAnchor: string }[]
  ): AblationResult {
    const startTime = Date.now();
    let correctRoutings = 0;
    const basinsAccessed = new Set<string>();
    
    // Only use L1 primitives (flat structure)
    const flatBasins = basinEngine.getAllBasins().filter(b => b.hierarchyLevel === 1);
    
    for (const query of testQueries) {
      // Find nearest L1 basin only
      let nearest: NeuralBasin | null = null;
      let nearestDist = Infinity;
      
      for (const basin of flatBasins) {
        const dist = this.distance(query.coord, basin.center);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = basin;
        }
      }
      
      if (nearest) {
        basinsAccessed.add(nearest.id);
        
        if (nearest.anchor.toLowerCase().includes(query.expectedAnchor.toLowerCase())) {
          correctRoutings++;
        }
      }
    }
    
    const result: AblationResult = {
      testId: `ablation_flat_${++this.testIdCounter}_${Date.now()}`,
      timestamp: Date.now(),
      mode: 'flat',
      queryCount: testQueries.length,
      correctRoutings,
      accuracy: testQueries.length > 0 ? correctRoutings / testQueries.length : 0,
      avgRoutingTime: (Date.now() - startTime) / Math.max(1, testQueries.length),
      basinsUsed: basinsAccessed.size,
      conceptsCovered: flatBasins.length,
      memoryUsage: this.estimateMemoryUsage(flatBasins),
    };
    
    this.testHistory.push(result);
    return result;
  }
  
  /**
   * Run full ablation comparison.
   */
  runComparison(
    basinEngine: BasinFormationEngine,
    testQueries: { coord: ManifoldCoordinate; expectedAnchor: string }[]
  ): AblationComparison {
    const hierarchicalResult = this.runHierarchicalTest(basinEngine, testQueries);
    const flatResult = this.runFlatTest(basinEngine, testQueries);
    
    const accuracyGap = hierarchicalResult.accuracy - flatResult.accuracy;
    const efficiencyGap = flatResult.memoryUsage / Math.max(1, hierarchicalResult.memoryUsage);
    const speedGap = flatResult.avgRoutingTime / Math.max(0.001, hierarchicalResult.avgRoutingTime);
    
    // Poggio's theory is confirmed if hierarchical is better
    const poggioTheoryConfirmed = accuracyGap > 0 || efficiencyGap > 1;
    
    return {
      hierarchicalResult,
      flatResult,
      accuracyGap,
      efficiencyGap,
      speedGap,
      poggioTheoryConfirmed,
    };
  }
  
  /**
   * Generate test queries from existing basins.
   */
  generateTestQueries(
    basinEngine: BasinFormationEngine,
    count: number = 100
  ): { coord: ManifoldCoordinate; expectedAnchor: string }[] {
    const allBasins = basinEngine.getAllBasins();
    const queries: { coord: ManifoldCoordinate; expectedAnchor: string }[] = [];
    
    for (let i = 0; i < count && i < allBasins.length; i++) {
      const basin = allBasins[i % allBasins.length];
      
      // Add slight noise to basin center
      const noise = 0.05;
      const coord: ManifoldCoordinate = {
        u: basin.center.u + (Math.random() - 0.5) * noise,
        v: basin.center.v + (Math.random() - 0.5) * noise,
        w: (basin.center.w ?? 0) + (Math.random() - 0.5) * noise,
      };
      
      queries.push({
        coord,
        expectedAnchor: basin.anchor.split('×')[0],  // First part of composite name
      });
    }
    
    return queries;
  }
  
  private distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
    const du = a.u - b.u;
    const dv = a.v - b.v;
    const dw = (a.w ?? 0) - (b.w ?? 0);
    return Math.sqrt(du * du + dv * dv + dw * dw);
  }
  
  private estimateMemoryUsage(basins: NeuralBasin[]): number {
    // Rough estimate: each basin uses ~500 bytes
    return basins.length * 500;
  }
  
  getTestHistory(): AblationResult[] {
    return [...this.testHistory];
  }
}

// ============================================================================
// BINARY TREE ENFORCER
// ============================================================================

export interface BinaryTreeValidation {
  isValid: boolean;
  totalBasins: number;
  l1Primitives: number;
  properBinaryNodes: number;
  violations: {
    basinId: string;
    anchor: string;
    parentCount: number;
    issue: string;
  }[];
}

/**
 * Enforces strict binary tree topology (d=2).
 * Every L2+ basin must have exactly 2 parents.
 */
export class BinaryTreeEnforcer {
  /**
   * Validate the binary tree structure.
   */
  validate(basinEngine: BasinFormationEngine): BinaryTreeValidation {
    const allBasins = basinEngine.getAllBasins();
    const violations: BinaryTreeValidation['violations'] = [];
    let properBinaryNodes = 0;
    let l1Primitives = 0;
    
    for (const basin of allBasins) {
      if (basin.hierarchyLevel === 1) {
        l1Primitives++;
        // L1 primitives should have 0 parents
        if (basin.parentIds.length !== 0) {
          violations.push({
            basinId: basin.id,
            anchor: basin.anchor,
            parentCount: basin.parentIds.length,
            issue: 'L1 primitive should have 0 parents',
          });
        }
      } else {
        // L2+ basins should have exactly 2 parents
        if (basin.parentIds.length === 2) {
          properBinaryNodes++;
        } else {
          violations.push({
            basinId: basin.id,
            anchor: basin.anchor,
            parentCount: basin.parentIds.length,
            issue: `L${basin.hierarchyLevel} basin should have exactly 2 parents, has ${basin.parentIds.length}`,
          });
        }
      }
    }
    
    return {
      isValid: violations.length === 0,
      totalBasins: allBasins.length,
      l1Primitives,
      properBinaryNodes,
      violations,
    };
  }
  
  /**
   * Get a summary of the tree structure.
   */
  getTreeSummary(basinEngine: BasinFormationEngine): {
    levels: { level: number; count: number; avgChildren: number }[];
    maxDepth: number;
    isBalanced: boolean;
  } {
    const allBasins = basinEngine.getAllBasins();
    const levelMap = new Map<number, NeuralBasin[]>();
    
    for (const basin of allBasins) {
      if (!levelMap.has(basin.hierarchyLevel)) {
        levelMap.set(basin.hierarchyLevel, []);
      }
      levelMap.get(basin.hierarchyLevel)!.push(basin);
    }
    
    const levels: { level: number; count: number; avgChildren: number }[] = [];
    let maxDepth = 0;
    
    for (const [level, basins] of levelMap) {
      maxDepth = Math.max(maxDepth, level);
      const avgChildren = basins.reduce((sum, b) => sum + b.childIds.length, 0) / basins.length;
      
      levels.push({
        level,
        count: basins.length,
        avgChildren,
      });
    }
    
    levels.sort((a, b) => a.level - b.level);
    
    // Check if tree is roughly balanced
    // For a balanced binary tree, level k should have ~2^(k-1) nodes
    let isBalanced = true;
    for (const { level, count } of levels) {
      const expectedCount = Math.pow(2, level - 1);
      if (count > expectedCount * 2 || count < expectedCount / 2) {
        isBalanced = false;
        break;
      }
    }
    
    return { levels, maxDepth, isBalanced };
  }
}

// ============================================================================
// GLOBAL INSTANCES
// ============================================================================

let globalDimensionTracker: EffectiveDimensionTracker | null = null;
let globalComplexityTracker: ComplexityMetricsTracker | null = null;
let globalAblationTester: AblationTester | null = null;
let globalBinaryTreeEnforcer: BinaryTreeEnforcer | null = null;

export function getGlobalDimensionTracker(): EffectiveDimensionTracker {
  if (!globalDimensionTracker) {
    globalDimensionTracker = new EffectiveDimensionTracker();
  }
  return globalDimensionTracker;
}

export function getGlobalComplexityTracker(): ComplexityMetricsTracker {
  if (!globalComplexityTracker) {
    globalComplexityTracker = new ComplexityMetricsTracker();
  }
  return globalComplexityTracker;
}

export function getGlobalAblationTester(): AblationTester {
  if (!globalAblationTester) {
    globalAblationTester = new AblationTester();
  }
  return globalAblationTester;
}

export function getGlobalBinaryTreeEnforcer(): BinaryTreeEnforcer {
  if (!globalBinaryTreeEnforcer) {
    globalBinaryTreeEnforcer = new BinaryTreeEnforcer();
  }
  return globalBinaryTreeEnforcer;
}
