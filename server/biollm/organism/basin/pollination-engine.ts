/**
 * BioLLM Basin Cross-Pollination Engine
 * 
 * Implements hierarchical semantic structure through geometric compositionality.
 * Based on Poggio et al.: Deep networks avoid curse of dimensionality by
 * exploiting compositional structure - building complex functions from simple ones.
 * 
 * KEY PRINCIPLES:
 * 1. Co-activation tracking: Monitor which basins fire together
 * 2. Geometric triangulation: Calculate midpoint between parent centroids
 * 3. Child basin seeding: Create new basin at midpoint with depth+1
 * 4. Inheritance: Children link to parents, forming binary tree structure
 * 
 * This creates a "Deep Network" topology autonomously from flat basin maps.
 */

import { ManifoldCoordinate } from '../types';
import { updateCorridorWeight } from '../../learning/hebbian-convergence';
import { 
  NeuralBasin, 
  BasinFormationEngine, 
  classifyRegion,
  computeStability,
  computeBasinCurvature,
  type BasinLineage,
} from './neural-basin';
import { getHemisphereBridge } from '../../bridge/hemisphere-bridge';

// ============================================================================
// ATP GATING: Synchronous check + fire-and-forget spend via CSN2
// trackActivations() is called from synchronous contexts (reflective-routes.ts)
// so we use getBudget() for the sync check and requestATP() async for audit trail.
// ============================================================================
let _atpModule: any = null;
let _primitivesModule: any = null;

function getATPModules(): { getBudget: any; requestATP: any; isATPInitialized: any; AtpOperationType: any; SubsystemClass: any } | null {
  if (!_atpModule) {
    try {
      _atpModule = require('../../csn2/atp/manager');
      _primitivesModule = require('../../csn1/types/primitives');
    } catch { return null; }
  }
  if (!_atpModule.isATPInitialized()) return null;
  return { ..._atpModule, ..._primitivesModule };
}

function checkAndSpendATP(opType: string, cost: number): boolean {
  const mods = getATPModules();
  if (!mods) return true; // fail-open if ATP not initialized
  const budget = mods.getBudget(mods.SubsystemClass.COGNITION);
  if (!budget || budget.available < cost) return false;
  // Fire-and-forget: async spend for WORM audit trail
  mods.requestATP(mods.SubsystemClass.COGNITION, mods.AtpOperationType[opType], cost).catch(() => {});
  return true;
}

// ============================================================================
// EXPRESSION BIAS FIX: Dominant-parent lineage inheritance
// ============================================================================

/**
 * Compute the lineage a child basin should inherit from its parents.
 * 
 * Root cause fix for expression bias: L2+ basins must inherit lineage from
 * their dominant parent (higher effectiveMass) rather than defaulting to
 * GENERAL/NEUTRAL. Without this, all L2 basins get uniform decay that
 * preserves monopoly ratios — the structural condition for runaway growth.
 * 
 * Rules:
 *  - If both parents have lineage: child inherits from the dominant parent
 *    (higher effectiveMass; tie-break by activationCount, then parentA)
 *  - If one parent has lineage: child inherits it
 *  - If neither has lineage: child gets null (NEUTRAL — correct for non-lineage basins)
 */
export function computeChildLineage(parentA: NeuralBasin, parentB: NeuralBasin): BasinLineage {
  const aLineage = parentA.lineage ?? null;
  const bLineage = parentB.lineage ?? null;

  if (aLineage && bLineage) {
    // Both have lineage — pick the dominant parent
    const aMass = parentA.effectiveMass ?? 1;
    const bMass = parentB.effectiveMass ?? 1;
    if (aMass > bMass) return aLineage;
    if (bMass > aMass) return bLineage;
    // Tie on mass — break by activationCount
    const aAct = parentA.activationCount ?? 0;
    const bAct = parentB.activationCount ?? 0;
    return aAct >= bAct ? aLineage : bLineage;
  }

  // One parent has lineage — child inherits it
  if (aLineage) return aLineage;
  if (bLineage) return bLineage;

  // Neither parent has lineage
  return null;
}

export interface PollinationConfig {
  coActivationThreshold: number;
  maxHierarchyLevel: number;
  pollinationCooldown: number;
  minParentDepth: number;
  enableAutoPollinaion: boolean;
}

export interface PollinationEvent {
  id: string;
  timestamp: number;
  parentAId: string;
  parentBId: string;
  childId: string;
  childCenter: ManifoldCoordinate;
  hierarchyLevel: number;
  coActivationCount: number;
}

export interface CoActivationStats {
  pairKey: string;
  parentAId: string;
  parentBId: string;
  parentAName: string;
  parentBName: string;
  count: number;
  readyForPollination: boolean;
}

export const MAX_BASINS = 10000; // Global cap — raised for organisms with DB-persisted basins

const DEFAULT_CONFIG: PollinationConfig = {
  coActivationThreshold: process.env.NODE_ENV === 'production' ? 20 : 10,
  maxHierarchyLevel: 5,       // Maximum L5 basins (d=2^5 = 32 primitives composable)
  pollinationCooldown: 5000,  // 5s cooldown between pollinations of same pair
  minParentDepth: 0.1,        // Minimum basin depth to be eligible for pollination
  enableAutoPollinaion: true, // Auto-spawn when threshold reached
};

/**
 * ADAPTIVE GROWTH POLICY
 * 
 * When the manifold is sparse (< SPARSE_THRESHOLD basins), the system needs rapid
 * diversification to escape the chicken-and-egg density problem. Once dense enough,
 * cooldowns and thresholds increase to prevent combinatorial explosion.
 * 
 * Like a forest: scatter many seeds when the ground is bare, slow down when it's full.
 */
const SPARSE_THRESHOLD = 100;   // Below this, use accelerated growth
const DENSE_THRESHOLD = 5000;   // Above this, use conservative growth

function getAdaptiveThreshold(currentBasinCount: number, baseThreshold: number): number {
  if (currentBasinCount < SPARSE_THRESHOLD) {
    // Sparse manifold: aggressive growth — threshold scales down to 20% of base
    const sparsityFactor = Math.max(0.2, currentBasinCount / SPARSE_THRESHOLD);
    return Math.max(3, Math.floor(baseThreshold * sparsityFactor));
  }
  if (currentBasinCount > DENSE_THRESHOLD) {
    // Dense manifold: conservative growth — threshold scales up to 2x base
    const densityFactor = Math.min(2.0, currentBasinCount / DENSE_THRESHOLD);
    return Math.ceil(baseThreshold * densityFactor);
  }
  return baseThreshold;
}

function getAdaptiveCooldown(currentBasinCount: number, baseCooldown: number): number {
  if (currentBasinCount < SPARSE_THRESHOLD) {
    // Sparse: minimal cooldown (500ms minimum) to allow rapid seeding
    const sparsityFactor = Math.max(0.1, currentBasinCount / SPARSE_THRESHOLD);
    return Math.max(500, Math.floor(baseCooldown * sparsityFactor));
  }
  if (currentBasinCount > DENSE_THRESHOLD) {
    // Dense: extended cooldown to prevent explosion
    const densityFactor = Math.min(4.0, currentBasinCount / DENSE_THRESHOLD);
    return Math.ceil(baseCooldown * densityFactor);
  }
  return baseCooldown;
}

function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

function midpoint(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: (a.u + b.u) / 2,
    v: (a.v + b.v) / 2,
    w: ((a.w ?? 0) + (b.w ?? 0)) / 2,
  };
}

function makePairKey(idA: string, idB: string): string {
  return [idA, idB].sort().join('::');
}

/** Maximum children a single parent pair can produce per session.
 * Forces routing diversity: the system must find NEW pairs to pollinate,
 * not keep hammering the same dominant pair (e.g., COGITO x water). */
const MAX_BIRTHS_PER_PAIR = 3;

/** OOM guard: co-occurrence matrix cap. Prune lowest-count entries when exceeded. */
const CO_OCC_MAX = 50_000;
const CO_OCC_PRUNE_TO = 37_500; // 75% — avoid thrashing

export class PollinationEngine {
  private config: PollinationConfig;
  private coOccurrenceMatrix: Map<string, number> = new Map();
  private pollinationHistory: PollinationEvent[] = [];
  private lastPollinationTime: Map<string, number> = new Map();
  private pairBirthCount: Map<string, number> = new Map(); // Per-session birth limiter
  private pollinationIdCounter = 0;

  constructor(config: Partial<PollinationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  updateConfig(updates: Partial<PollinationConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  getConfig(): PollinationConfig {
    return { ...this.config };
  }

  /** OOM guard: prune lowest-count co-occurrence pairs when map exceeds cap. */
  private pruneCoOccurrenceIfNeeded(): void {
    if (this.coOccurrenceMatrix.size <= CO_OCC_MAX) return;
    const sorted = [...this.coOccurrenceMatrix.entries()].sort((a, b) => a[1] - b[1]);
    const toRemove = sorted.length - CO_OCC_PRUNE_TO;
    for (let i = 0; i < toRemove; i++) {
      this.coOccurrenceMatrix.delete(sorted[i][0]);
    }
    console.log(`[POLLINATION] OOM guard: pruned co-occurrence from ${sorted.length} to ${this.coOccurrenceMatrix.size} entries`);
  }

  /**
   * Track co-activations after a forward pass (query routing or Wikipedia article).
   * Called with all basins that "fired" for the current input.
   */
  trackActivations(
    activeBasins: NeuralBasin[],
    basinEngine: BasinFormationEngine
  ): { pollinationEvent: PollinationEvent | null; corridorsStrengthened: number } {
    // Filter out dedup-dormant basins before co-activation tracking
    const liveBasins = activeBasins.filter(b => !b.isDepressed);
    if (liveBasins.length < 2) return { pollinationEvent: null, corridorsStrengthened: 0 };

    const sortedBasins = [...liveBasins].sort((a, b) => a.id.localeCompare(b.id));
    let pollinationEvent: PollinationEvent | null = null;
    let corridorsStrengthened = 0;

    for (let i = 0; i < sortedBasins.length; i++) {
      for (let j = i + 1; j < sortedBasins.length; j++) {
        const parentA = sortedBasins[i];
        const parentB = sortedBasins[j];

        // Constitutional guard: prevent BOTH parents being constitutional (would create
        // constitutional child), but ALLOW one constitutional parent + one non-constitutional
        // parent. The child basin will be non-constitutional (midpoint placement).
        // This is critical for early growth when COGITO/ERGO_SUM are the dominant attractors.
        if (parentA.region === 'CONSTITUTIONAL' && parentB.region === 'CONSTITUTIONAL') {
          continue;
        }

        // Hierarchy level check: same-level pollination during normal growth.
        // During SPARSE phase, allow cross-level pollination to bootstrap the manifold.
        const currentBasinCountForLevel = basinEngine.getAllBasins().length;
        if (currentBasinCountForLevel >= SPARSE_THRESHOLD && 
            parentA.hierarchyLevel !== parentB.hierarchyLevel) {
          continue;
        }

        if (parentA.depth < this.config.minParentDepth || 
            parentB.depth < this.config.minParentDepth) {
          continue;
        }

        const pairKey = makePairKey(parentA.id, parentB.id);
        const currentCount = (this.coOccurrenceMatrix.get(pairKey) ?? 0) + 1;
        this.coOccurrenceMatrix.set(pairKey, currentCount);
        this.pruneCoOccurrenceIfNeeded();

        // ── Hebbian corridor strengthening: fire together → wire together ──
        // ATP gate: corridor strengthen costs 1 ATP (COGNITION/EM_COUPLING_CHANGE)
        if (!checkAndSpendATP('EM_COUPLING_CHANGE', 1)) {
          continue;
        }
        updateCorridorWeight(parentA.id, parentB.id, 0.001);
        corridorsStrengthened++;

        if (this.config.enableAutoPollinaion) {
          // MAX_BASINS cap: prevent combinatorial explosion
          const currentBasinCount = basinEngine.getAllBasins().length;
          if (currentBasinCount >= MAX_BASINS) {
            console.warn(`[Pollination] Manifold at capacity (${currentBasinCount}/${MAX_BASINS}) — skipping spawn`);
            continue;
          }

          // Adaptive growth: lower threshold when sparse, higher when dense
          const effectiveThreshold = getAdaptiveThreshold(currentBasinCount, this.config.coActivationThreshold);

          if (currentCount >= effectiveThreshold) {
            // Per-pair birth limiter: prevent same pair from spawning unlimited children
            const pairBirths = this.pairBirthCount.get(pairKey) ?? 0;
            if (pairBirths >= MAX_BIRTHS_PER_PAIR) {
              continue; // Pair exhausted — must find new pairings
            }

            // ATP gate: basin birth costs 5 ATP (COGNITION/FORM_PROTEIN)
            if (!checkAndSpendATP('FORM_PROTEIN', 5)) {
              continue;
            }
            const event = this.pollinate(parentA, parentB, basinEngine, currentCount);
            if (event) {
              pollinationEvent = event;
              this.coOccurrenceMatrix.set(pairKey, 0);
              this.pairBirthCount.set(pairKey, pairBirths + 1);
              console.log(`[Pollination] Adaptive threshold=${effectiveThreshold} (basins=${currentBasinCount}, base=${this.config.coActivationThreshold}, pairBirths=${pairBirths + 1}/${MAX_BIRTHS_PER_PAIR})`);
            }
          }
        }
      }
    }

    return { pollinationEvent, corridorsStrengthened };
  }

  /**
   * Create a child basin at the geometric midpoint of two parents.
   * This is the "new neuron" creation - adding topology, not just adjusting weights.
   */
  pollinate(
    parentA: NeuralBasin,
    parentB: NeuralBasin,
    basinEngine: BasinFormationEngine,
    coActivationCount: number = 0
  ): PollinationEvent | null {
    // Guard: never pollinate from dedup-dormant basins
    if (parentA.isDepressed || parentB.isDepressed) {
      return null;
    }

    const pairKey = makePairKey(parentA.id, parentB.id);
    const lastPollination = this.lastPollinationTime.get(pairKey) ?? 0;
    const now = Date.now();

    // Adaptive cooldown: short when sparse, long when dense
    const currentBasinCount = basinEngine.getAllBasins().length;
    const effectiveCooldown = getAdaptiveCooldown(currentBasinCount, this.config.pollinationCooldown);

    if (now - lastPollination < effectiveCooldown) {
      return null;
    }

    const newLevel = Math.max(parentA.hierarchyLevel, parentB.hierarchyLevel) + 1;
    if (newLevel > this.config.maxHierarchyLevel) {
      console.warn(`[Pollination] Max hierarchy level ${this.config.maxHierarchyLevel} reached`);
      return null;
    }

    // Allow pollination if at most ONE parent is constitutional
    if (parentA.region === 'CONSTITUTIONAL' && parentB.region === 'CONSTITUTIONAL') {
      console.warn('[Pollination] Cannot pollinate two constitutional basins');
      return null;
    }

    // 3D midpoint (for display/spatial indexing — towers are 3D)
    const childCenter = midpoint(parentA.center, parentB.center);

    // 16D midpoint (for high-fidelity semantic placement)
    // When both parents have vec16d, the child inherits a 16D position at their
    // semantic midpoint. This is more precise than the 3D midpoint because 16D
    // preserves distinctions that 3D Procrustes compression destroys.
    let childVec16d: Float32Array | undefined;
    if (parentA.vector16d && parentB.vector16d) {
      childVec16d = new Float32Array(parentA.vector16d.length);
      for (let i = 0; i < childVec16d.length; i++) {
        childVec16d[i] = (parentA.vector16d[i] + parentB.vector16d[i]) / 2;
      }
    }

    // ADAPTIVE SEPARATION + JITTER
    // Separation adapts to basin density using the SAME thresholds as growth policy.
    // With DB-persisted organisms having 2000+ basins, the average nearest-neighbor
    // distance in [0,1]³ is ~(1/(N*4π/3))^(1/3). At N=2000 that's ~0.048.
    // A fixed 0.05 separation means EVERY midpoint finds an existing neighbor
    // and pollination is silently rejected 100% of the time.
    // Scale separation inversely with sqrt(basin count) to maintain viability.
    const BASE_MIN_SEPARATION = 0.05;
    let effectiveSeparation: number;
    if (currentBasinCount < SPARSE_THRESHOLD) {
      effectiveSeparation = 0.01;
    } else if (currentBasinCount > DENSE_THRESHOLD) {
      // Very dense: tight separation but still allow new births
      effectiveSeparation = 0.005;
    } else {
      // NORMAL phase: scale separation inversely with sqrt(N)
      // At 100 basins: 0.05, at 500: 0.022, at 2000: 0.011, at 5000: 0.007
      effectiveSeparation = BASE_MIN_SEPARATION * Math.sqrt(SPARSE_THRESHOLD / currentBasinCount);
    }

    // Add jitter in 3D (for spatial indexing) and 16D (for semantic precision)
    const jitterScale = Math.max(effectiveSeparation * 0.5, 0.005);
    childCenter.u += (Math.random() - 0.5) * jitterScale;
    childCenter.v += (Math.random() - 0.5) * jitterScale;
    childCenter.w = (childCenter.w ?? 0) + (Math.random() - 0.5) * jitterScale;
    if (childVec16d) {
      const jitter16d = 0.02; // Small jitter in 16D space
      for (let i = 0; i < childVec16d.length; i++) {
        childVec16d[i] += (Math.random() - 0.5) * jitter16d;
      }
    }

    // Separation check: use 16D distance when available, fall back to 3D
    const nearestResult = basinEngine.findNearestBasin(childCenter);
    if (nearestResult) {
      let tooClose = false;
      if (childVec16d && nearestResult.basin.vector16d) {
        // 16D separation check — more accurate, prevents semantically redundant basins
        const { euclidean16d } = require('../manifold/jl-procrustes');
        const dist16d = euclidean16d(childVec16d, nearestResult.basin.vector16d);
        // 16D distances are larger than 3D — scale threshold accordingly.
        // Empirical: 16D distances for nearby basins are ~4x the 3D distance.
        tooClose = dist16d < effectiveSeparation * 4;
      } else {
        // 3D fallback
        tooClose = nearestResult.distance < effectiveSeparation;
      }

      if (tooClose) {
        // Activate existing basin instead of creating duplicate
        basinEngine.activateBasin(nearestResult.basin.id, 0);
        return null;
      }
    }

    const childAnchor = `${parentA.anchor}×${parentB.anchor}`;
    const childRegion = classifyRegion(childCenter);
    const stability = computeStability(childCenter);

    const inheritedRadius = (parentA.radius + parentB.radius) / 2 * 0.9;
    const inheritedDepth = (parentA.depth + parentB.depth) / 2 * 0.5;

    // L5: Compute inheritance factor based on depth (higher levels inherit more)
    const inheritanceFactor = Math.min(0.9, 0.5 + (newLevel - 1) * 0.1);
    
    // Expression bias fix: inherit lineage from dominant parent
    const childLineage = computeChildLineage(parentA, parentB);

    const childBasin: NeuralBasin = {
      id: `basin_poly_${++this.pollinationIdCounter}_${Date.now()}`,
      center: childCenter,
      radius: Math.max(0.05, inheritedRadius),
      depth: Math.max(0.05, inheritedDepth),
      region: childRegion,
      anchor: childAnchor,
      afferentPathways: [...parentA.afferentPathways, ...parentB.afferentPathways],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 1,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: newLevel,
      parentIds: [parentA.id, parentB.id],
      childIds: [],
      // L5 Hierarchical Basin Genetics
      topic: childAnchor,
      inheritanceFactor,
      parentWeights: [0.5, 0.5],  // Equal weights for both parents
      effectiveMass: ((parentA.effectiveMass ?? 1) + (parentB.effectiveMass ?? 1)) / 2,
      source: 'POLLINATION',
      createdBy: 'POLLINATION_ENGINE',
      isProtected: false,
      lineage: childLineage,  // Expression bias fix: inherit from dominant parent
      isBridgeBasin: childLineage === null && parentA.lineage !== parentB.lineage && parentA.lineage != null && parentB.lineage != null,
      vector16d: childVec16d,  // 16D placement at parents' semantic midpoint
    };

    childBasin.curvature = computeBasinCurvature(childBasin.depth, childBasin.radius);

    basinEngine.addBasin(childBasin);

    parentA.childIds.push(childBasin.id);
    parentB.childIds.push(childBasin.id);

    this.lastPollinationTime.set(pairKey, now);

    const event: PollinationEvent = {
      id: `pollinate_${this.pollinationIdCounter}_${now}`,
      timestamp: now,
      parentAId: parentA.id,
      parentBId: parentB.id,
      childId: childBasin.id,
      childCenter,
      hierarchyLevel: newLevel,
      coActivationCount,
    };

    this.pollinationHistory.push(event);

    if (this.pollinationHistory.length > 500) {
      this.pollinationHistory = this.pollinationHistory.slice(-250);
    }

    console.log(`[Pollination] Created L${newLevel} basin: "${childAnchor}" from "${parentA.anchor}" × "${parentB.anchor}"`);

    // ── LANGFUSE: Trace pollination event ───────────────────────────
    try {
      const { createBioLLMTrace } = require('../../observability/langfuse');
      const trace = createBioLLMTrace('pollination', {
        childId: childBasin.id,
        childAnchor,
        hierarchyLevel: newLevel,
        parentA: { id: parentA.id, anchor: parentA.anchor, mass: parentA.effectiveMass, lineage: parentA.lineage },
        parentB: { id: parentB.id, anchor: parentB.anchor, mass: parentB.effectiveMass, lineage: parentB.lineage },
        childLineage,
        coActivationCount,
        isBridgeBasin: childBasin.isBridgeBasin || false,
      });
      if (trace) trace.update({ output: { childId: childBasin.id, level: newLevel } });
    } catch { /* Langfuse not available */ }

    // Emit BASIN_BORN event to the bilateral bridge (fire-and-forget, non-blocking)
    try {
      const bridge = getHemisphereBridge();
      bridge.emitEvent({
        type: 'BASIN_BORN' as const,
        basinAnchor: childAnchor,
        coordinates: childCenter as any,
        hierarchyLevel: newLevel,
        parentAnchors: [parentA.anchor, parentB.anchor],
        thought: `New L${newLevel} basin: "${childAnchor}"`,
      }, Date.now()).catch(() => { /* non-fatal */ });
    } catch {
      // Bridge not available — that's fine
    }

    return event;
  }

  /**
   * Get current co-activation statistics for visualization/debugging.
   */
  getCoActivationStats(basinEngine: BasinFormationEngine): CoActivationStats[] {
    const allBasins = basinEngine.getAllBasins();
    const basinMap = new Map(allBasins.map(b => [b.id, b]));
    const stats: CoActivationStats[] = [];

    for (const [pairKey, count] of this.coOccurrenceMatrix.entries()) {
      const [idA, idB] = pairKey.split('::');
      const basinA = basinMap.get(idA);
      const basinB = basinMap.get(idB);

      if (basinA && basinB && count > 0) {
        stats.push({
          pairKey,
          parentAId: idA,
          parentBId: idB,
          parentAName: basinA.anchor,
          parentBName: basinB.anchor,
          count,
          readyForPollination: count >= this.config.coActivationThreshold,
        });
      }
    }

    return stats.sort((a, b) => b.count - a.count);
  }

  /**
   * Get the hierarchical tree structure for visualization.
   */
  getHierarchyTree(basinEngine: BasinFormationEngine): {
    levels: { level: number; basins: NeuralBasin[] }[];
    totalBasins: number;
    maxLevel: number;
  } {
    const allBasins = basinEngine.getAllBasins();
    const levelMap = new Map<number, NeuralBasin[]>();

    for (const basin of allBasins) {
      const level = basin.hierarchyLevel;
      if (!levelMap.has(level)) {
        levelMap.set(level, []);
      }
      levelMap.get(level)!.push(basin);
    }

    const levels = Array.from(levelMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([level, basins]) => ({ level, basins }));

    return {
      levels,
      totalBasins: allBasins.length,
      maxLevel: Math.max(...allBasins.map(b => b.hierarchyLevel), 0),
    };
  }

  getPollinationHistory(): PollinationEvent[] {
    return [...this.pollinationHistory];
  }

  getStats(basinEngine?: BasinFormationEngine): {
    totalPollinations: number;
    avgCoActivation: number;
    pairsTracked: number;
    readyForPollination: number;
    adaptivePolicy?: {
      currentBasinCount: number;
      effectiveThreshold: number;
      effectiveCooldownMs: number;
      baseThreshold: number;
      baseCooldownMs: number;
      growthPhase: 'SPARSE' | 'NORMAL' | 'DENSE';
    };
  } {
    const counts = Array.from(this.coOccurrenceMatrix.values());
    const nonZeroCounts = counts.filter(c => c > 0);

    const result: ReturnType<PollinationEngine['getStats']> = {
      totalPollinations: this.pollinationHistory.length,
      avgCoActivation: nonZeroCounts.length > 0 
        ? nonZeroCounts.reduce((a, b) => a + b, 0) / nonZeroCounts.length 
        : 0,
      pairsTracked: nonZeroCounts.length,
      readyForPollination: 0,
    };

    if (basinEngine) {
      const currentBasinCount = basinEngine.getAllBasins().length;
      const effectiveThreshold = getAdaptiveThreshold(currentBasinCount, this.config.coActivationThreshold);
      const effectiveCooldown = getAdaptiveCooldown(currentBasinCount, this.config.pollinationCooldown);

      result.readyForPollination = counts.filter(c => c >= effectiveThreshold).length;
      result.adaptivePolicy = {
        currentBasinCount,
        effectiveThreshold,
        effectiveCooldownMs: effectiveCooldown,
        baseThreshold: this.config.coActivationThreshold,
        baseCooldownMs: this.config.pollinationCooldown,
        growthPhase: currentBasinCount < SPARSE_THRESHOLD ? 'SPARSE' 
          : currentBasinCount > DENSE_THRESHOLD ? 'DENSE' 
          : 'NORMAL',
      };
    } else {
      result.readyForPollination = counts.filter(c => c >= this.config.coActivationThreshold).length;
    }

    return result;
  }

  resetCoOccurrence(): void {
    this.coOccurrenceMatrix.clear();
  }

  /**
   * Export co-occurrence matrix as a plain object for DB persistence.
   */
  exportCoOccurrence(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, count] of this.coOccurrenceMatrix) {
      if (count > 0) {
        result[key] = count;
      }
    }
    return result;
  }

  /**
   * Import co-occurrence matrix from DB restoration (used during boot).
   * Merges with any existing co-occurrence data (does not clear).
   */
  importCoOccurrence(matrix: Record<string, number>): void {
    for (const [key, count] of Object.entries(matrix)) {
      if (typeof count === 'number' && count > 0) {
        const existing = this.coOccurrenceMatrix.get(key) ?? 0;
        this.coOccurrenceMatrix.set(key, existing + count);
      }
    }
    console.log(`[POLLINATION] Imported ${Object.keys(matrix).length} co-occurrence pairs from DB`);
  }
}

let globalPollinationEngine: PollinationEngine | null = null;

export function getGlobalPollinationEngine(): PollinationEngine {
  if (!globalPollinationEngine) {
    globalPollinationEngine = new PollinationEngine();
  }
  return globalPollinationEngine;
}
