// ═══════════════════════════════════════════════════════════════════════════════
// INTRA-SYSTEM LEARNING: THE NERVOUS SYSTEM
// ═══════════════════════════════════════════════════════════════════════════════
//
// This file contains the six tributaries that close the intra-system learning gap.
// The organism thinks. After this, it learns from thinking.
//
// TRIBUTARY 1: Associative Trail Engine     — weighted graph between basins
// TRIBUTARY 2: Curiosity Engine             — explore knowledge gaps
// TRIBUTARY 3: Dream/Consolidation          — replay, prune, merge, strengthen
// TRIBUTARY 4: Narrative Memory             — episodic traces of thought sequences
// TRIBUTARY 5: Predictive Processing        — predict next basin, learn from error
// TRIBUTARY 6: Attention Allocation         — dynamic priority by activity/novelty
//
// Plus: Internal CRITIC (Kuramoto order parameter as self-teacher)
//       SX1 → Learning Rate Modulation
//       DMN → Basin Routing (the critical missing bridge)
//
// Drop into: server/biollm/learning/intra-system-learning.ts
// Wire from: server/biollm/organism/heartbeat.ts
// ═══════════════════════════════════════════════════════════════════════════════

// ─── IMPORTS (adjust paths to your project structure) ─────────────────────────
// import { BasinRegistry } from '../organism/basin/basin-registry';
// import { SemanticManifold } from '../organism/manifold/semantic-manifold';
// import { TowerGrid } from '../organism/tower/tower-grid';
// import { KuramotoSync } from '../organism/tower/kuramoto';
// import { HebbianUpdate } from './hebbian-update';
// import { WORMStore } from '../../core/worm/worm-store';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ManifoldCoordinate {
  x: number;
  y: number;
  z: number;
}

export interface AssociativeEdge {
  sourceBasinId: string;
  targetBasinId: string;
  weight: number;           // 0.0 → 1.0
  coActivationCount: number;
  lastActivated: number;    // timestamp
  createdAt: number;
}

export interface EpisodicTrace {
  id: string;
  timestamp: number;
  basinSequence: string[];     // ordered list of basin IDs activated
  coordinates: ManifoldCoordinate[];
  coherence: number;           // Kuramoto r at end
  convergenceSpeed: number;    // ticks to reach consensus
  reward: number;              // internal CRITIC signal
  source: 'DMN' | 'EXTERNAL' | 'CURIOSITY' | 'DREAM';
}

export interface PredictionRecord {
  predictedBasinId: string;
  actualBasinId: string;
  predictionError: number;     // 0 = perfect, 1 = completely wrong
  timestamp: number;
  context: string;             // what triggered the prediction
}

export interface AttentionWeight {
  regionCenter: ManifoldCoordinate;
  weight: number;              // 0.0 → 1.0
  reason: 'ACTIVITY' | 'NOVELTY' | 'STRESS' | 'CURIOSITY' | 'DREAM';
  expiresAt: number;
}

export interface IntraLearningConfig {
  // Associative Trail
  edgeDecayRate: number;           // per tick, default 0.995
  edgeStrengthIncrement: number;   // per co-activation, default 0.1
  maxEdgesPerBasin: number;        // prune beyond this, default 20
  minEdgeWeight: number;           // prune below this, default 0.05

  // Curiosity
  curiosityInterval: number;       // ticks between curiosity queries, default 50
  minBasinDensity: number;         // below this → "knowledge gap", default 0.1
  curiosityExplorationRadius: number; // manifold units, default 0.3

  // Dream/Consolidation
  dreamInterval: number;           // ticks between dream cycles, default 200
  dreamReplays: number;            // traces to replay per cycle, default 5
  pruneThreshold: number;          // activation count below this → prune candidate, default 3
  mergeThreshold: number;          // semantic similarity above this → merge, default 0.85

  // Narrative Memory
  maxEpisodicTraces: number;       // keep at most N traces, default 500
  traceRetentionTicks: number;     // traces older than this are candidates for pruning

  // Predictive Processing
  predictionWindow: number;        // ticks of history to use for prediction, default 10
  predictionErrorThreshold: number; // above this → learning signal, default 0.5

  // Attention
  attentionDecayRate: number;      // per tick, default 0.98
  noveltyBoost: number;            // weight boost for never-seen regions, default 0.5

  // Internal CRITIC
  coherenceRewardThreshold: number;    // r above this → positive, default 0.7
  coherencePenaltyThreshold: number;   // r below this → negative, default 0.3
  internalRewardScale: number;         // scale factor for internal rewards, default 0.5

  // SX1 Learning Rate Modulation
  baseLearningRate: number;        // default 0.01
  coherenceModulation: boolean;    // multiply LR by coherence, default true
  stressModulation: boolean;       // multiply LR by (1-stress), default true
}

const DEFAULT_CONFIG: IntraLearningConfig = {
  edgeDecayRate: 0.995,
  edgeStrengthIncrement: 0.1,
  maxEdgesPerBasin: 20,
  minEdgeWeight: 0.05,
  curiosityInterval: 50,
  minBasinDensity: 0.1,
  curiosityExplorationRadius: 0.3,
  dreamInterval: 200,
  dreamReplays: 5,
  pruneThreshold: 3,
  mergeThreshold: 0.85,
  maxEpisodicTraces: 500,
  traceRetentionTicks: 5000,
  predictionWindow: 10,
  predictionErrorThreshold: 0.5,
  attentionDecayRate: 0.98,
  noveltyBoost: 0.5,
  coherenceRewardThreshold: 0.7,
  coherencePenaltyThreshold: 0.3,
  internalRewardScale: 0.5,
  baseLearningRate: 0.01,
  coherenceModulation: true,
  stressModulation: true,
};


// ═══════════════════════════════════════════════════════════════════════════════
// MAIN CLASS
// ═══════════════════════════════════════════════════════════════════════════════

export class IntraSystemLearning {
  private config: IntraLearningConfig;
  private tickCount: number = 0;

  // ── Tributary 1: Associative Trail Engine ────────────────────────────────
  private associativeGraph: Map<string, AssociativeEdge[]> = new Map();

  // ── Tributary 4: Narrative Memory ───────────────────────────────────────
  private episodicTraces: EpisodicTrace[] = [];

  // ── Tributary 5: Predictive Processing ──────────────────────────────────
  private recentActivations: string[] = [];  // sliding window of basin IDs
  private predictionHistory: PredictionRecord[] = [];

  // ── Tributary 6: Attention Allocation ───────────────────────────────────
  private attentionMap: AttentionWeight[] = [];

  // ── Internal CRITIC state ───────────────────────────────────────────────
  private lastCoherence: number = 0.5;
  private lastStress: number = 0;

  // ── Callbacks (wire to organism) ────────────────────────────────────────
  public onInternalReward?: (basinId: string, reward: number) => void;
  public onBasinActivated?: (basinId: string, coordinate: ManifoldCoordinate) => void;
  public onTraceRecorded?: (trace: EpisodicTrace) => void;
  public onCuriosityQuery?: (coordinate: ManifoldCoordinate, reason: string) => void;
  public onDreamCycle?: (replayed: number, pruned: number, merged: number) => void;
  public onPredictionError?: (record: PredictionRecord) => void;

  constructor(config?: Partial<IntraLearningConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 1: ASSOCIATIVE TRAIL ENGINE
  // "Neurons that fire together, wire together"
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Called when two basins are co-activated in the same routing event.
   * Strengthens the bidirectional edge between them.
   */
  public strengthenAssociation(basinA: string, basinB: string, strength?: number): void {
    if (basinA === basinB) return;
    const delta = strength ?? this.config.edgeStrengthIncrement;

    this._updateEdge(basinA, basinB, delta);
    this._updateEdge(basinB, basinA, delta);  // bidirectional
  }

  private _updateEdge(source: string, target: string, delta: number): void {
    const edges = this.associativeGraph.get(source) || [];
    const existing = edges.find(e => e.targetBasinId === target);

    if (existing) {
      existing.weight = Math.min(1.0, existing.weight + delta);
      existing.coActivationCount++;
      existing.lastActivated = Date.now();
    } else {
      edges.push({
        sourceBasinId: source,
        targetBasinId: target,
        weight: Math.min(1.0, delta),
        coActivationCount: 1,
        lastActivated: Date.now(),
        createdAt: Date.now(),
      });
    }

    // Prune: keep top N by weight
    edges.sort((a, b) => b.weight - a.weight);
    if (edges.length > this.config.maxEdgesPerBasin) {
      edges.length = this.config.maxEdgesPerBasin;
    }

    this.associativeGraph.set(source, edges);
  }

  /**
   * Follow an associative trail via weighted random walk.
   * Called by DMN when "wandering" — this is where void becomes real.
   */
  public followAssociativeTrail(startBasinId: string, depth: number = 3): string[] {
    const trail: string[] = [startBasinId];
    let current = startBasinId;

    for (let step = 0; step < depth; step++) {
      const edges = this.associativeGraph.get(current);
      if (!edges || edges.length === 0) break;

      // Weighted random selection (probabilistic Hebbian walk)
      const totalWeight = edges.reduce((sum, e) => sum + e.weight, 0);
      let roll = Math.random() * totalWeight;

      let next: string | null = null;
      for (const edge of edges) {
        roll -= edge.weight;
        if (roll <= 0) {
          next = edge.targetBasinId;
          break;
        }
      }

      if (!next) next = edges[0].targetBasinId;

      // Avoid loops
      if (trail.includes(next)) break;

      trail.push(next);
      current = next;
    }

    return trail;
  }

  /**
   * Get basins associated with a given basin, sorted by strength.
   * Replaces the empty coActivations array.
   */
  public getAssociatedBasins(basinId: string): string[] {
    const edges = this.associativeGraph.get(basinId) || [];
    return edges
      .filter(e => e.weight >= this.config.minEdgeWeight)
      .sort((a, b) => b.weight - a.weight)
      .map(e => e.targetBasinId);
  }

  /**
   * Decay all edges. "Use it or lose it."
   * Called every tick by the heartbeat.
   */
  public decayAssociations(): void {
    for (const [source, edges] of this.associativeGraph.entries()) {
      for (const edge of edges) {
        edge.weight *= this.config.edgeDecayRate;
      }
      // Prune dead edges
      const living = edges.filter(e => e.weight >= this.config.minEdgeWeight);
      if (living.length === 0) {
        this.associativeGraph.delete(source);
      } else {
        this.associativeGraph.set(source, living);
      }
    }
  }

  /**
   * Get the full edge graph (for visualization / forensics).
   */
  public getAssociativeGraphSnapshot(): Map<string, AssociativeEdge[]> {
    return new Map(this.associativeGraph);
  }

  public getEdgeCount(): number {
    let count = 0;
    for (const edges of this.associativeGraph.values()) {
      count += edges.length;
    }
    return count;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 2: CURIOSITY ENGINE
  // Proactively explore knowledge gaps
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Scan the manifold for underrepresented regions and generate
   * exploratory queries. Instead of waiting for failures, the
   * organism actively seeks what it doesn't know.
   *
   * Call with basin density map and manifold bounds.
   */
  public generateCuriosityQuery(
    basinDensityMap: Map<string, number>,  // region → basin count per unit volume
    manifoldBounds: { min: ManifoldCoordinate; max: ManifoldCoordinate },
  ): ManifoldCoordinate | null {
    if (this.tickCount % this.config.curiosityInterval !== 0) return null;

    // Find lowest-density region
    let minDensity = Infinity;
    let targetRegion: ManifoldCoordinate | null = null;

    for (const [key, density] of basinDensityMap.entries()) {
      if (density < minDensity && density < this.config.minBasinDensity) {
        minDensity = density;
        // Parse region key back to coordinate (format: "x:y:z")
        const parts = key.split(':').map(Number);
        if (parts.length === 3) {
          targetRegion = { x: parts[0], y: parts[1], z: parts[2] };
        }
      }
    }

    // If no sparse region found, pick a random unexplored area
    if (!targetRegion) {
      targetRegion = {
        x: manifoldBounds.min.x + Math.random() * (manifoldBounds.max.x - manifoldBounds.min.x),
        y: manifoldBounds.min.y + Math.random() * (manifoldBounds.max.y - manifoldBounds.min.y),
        z: manifoldBounds.min.z + Math.random() * (manifoldBounds.max.z - manifoldBounds.min.z),
      };
    }

    // Add jitter within exploration radius
    targetRegion.x += (Math.random() - 0.5) * this.config.curiosityExplorationRadius;
    targetRegion.y += (Math.random() - 0.5) * this.config.curiosityExplorationRadius;
    targetRegion.z += (Math.random() - 0.5) * this.config.curiosityExplorationRadius;

    // Clamp to bounds
    targetRegion.x = Math.max(manifoldBounds.min.x, Math.min(manifoldBounds.max.x, targetRegion.x));
    targetRegion.y = Math.max(manifoldBounds.min.y, Math.min(manifoldBounds.max.y, targetRegion.y));
    targetRegion.z = Math.max(manifoldBounds.min.z, Math.min(manifoldBounds.max.z, targetRegion.z));

    // Boost attention to this region
    this.boostAttention(targetRegion, this.config.noveltyBoost, 'CURIOSITY', 100);

    this.onCuriosityQuery?.(targetRegion, `Sparse region (density=${minDensity.toFixed(3)})`);
    return targetRegion;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 3: DREAM / CONSOLIDATION SYSTEM
  // Replay, prune, merge, strengthen — the "sleep" cycle
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Run a dream cycle. Called periodically by the heartbeat.
   * Returns stats on what happened.
   */
  public runDreamCycle(
    getAllBasins: () => Array<{ id: string; activationCount: number; center: ManifoldCoordinate; mass: number; depth: number }>,
    getSemanticSimilarity: (a: string, b: string) => number,
    mergeBasins: (a: string, b: string) => void,
    pruneBasin: (id: string) => void,
    applyReward: (basinId: string, reward: number) => void,
  ): { replayed: number; pruned: number; merged: number; strengthened: number } {
    if (this.tickCount % this.config.dreamInterval !== 0) {
      return { replayed: 0, pruned: 0, merged: 0, strengthened: 0 };
    }

    const stats = { replayed: 0, pruned: 0, merged: 0, strengthened: 0 };
    const basins = getAllBasins();

    // ── Phase 1: REPLAY successful traces ────────────────────────────────
    const successfulTraces = this.episodicTraces
      .filter(t => t.reward > 0)
      .sort((a, b) => b.reward - a.reward)
      .slice(0, this.config.dreamReplays);

    for (const trace of successfulTraces) {
      // Re-strengthen associations along the trace path
      for (let i = 0; i < trace.basinSequence.length - 1; i++) {
        this.strengthenAssociation(
          trace.basinSequence[i],
          trace.basinSequence[i + 1],
          0.05  // dream replay is weaker than live activation
        );
      }
      // Boost Hebbian weight for basins in successful traces
      for (const basinId of trace.basinSequence) {
        applyReward(basinId, trace.reward * 0.3);  // 30% of original reward
        stats.strengthened++;
      }
      stats.replayed++;
    }

    // ── Phase 2: PRUNE weak basins ───────────────────────────────────────
    for (const basin of basins) {
      if (basin.activationCount < this.config.pruneThreshold) {
        // Don't prune protected basins
        const protectedIds = ['COGITO', 'ERGO_SUM', 'CONSTITUTIONAL', 'MARKET_NEUTRAL'];
        if (protectedIds.some(p => basin.id.includes(p))) continue;

        pruneBasin(basin.id);
        stats.pruned++;
      }
    }

    // ── Phase 3: MERGE similar basins ────────────────────────────────────
    for (let i = 0; i < basins.length; i++) {
      for (let j = i + 1; j < basins.length; j++) {
        const similarity = getSemanticSimilarity(basins[i].id, basins[j].id);
        if (similarity > this.config.mergeThreshold) {
          // Merge weaker into stronger
          const [stronger, weaker] = basins[i].mass >= basins[j].mass
            ? [basins[i], basins[j]]
            : [basins[j], basins[i]];

          mergeBasins(stronger.id, weaker.id);
          stats.merged++;
          break; // One merge per cycle to avoid cascade
        }
      }
    }

    this.onDreamCycle?.(stats.replayed, stats.pruned, stats.merged);
    return stats;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 4: NARRATIVE MEMORY
  // Episodic traces of thought sequences
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Record an episodic trace when a routing event completes.
   * This gives the organism autobiographical memory.
   */
  public recordEpisodicTrace(
    basinSequence: string[],
    coordinates: ManifoldCoordinate[],
    coherence: number,
    convergenceSpeed: number,
    source: EpisodicTrace['source'],
  ): EpisodicTrace {
    // Compute internal reward from coherence
    const reward = this.computeInternalReward(coherence, convergenceSpeed);

    const trace: EpisodicTrace = {
      id: `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      basinSequence,
      coordinates,
      coherence,
      convergenceSpeed,
      reward,
      source,
    };

    this.episodicTraces.push(trace);

    // Enforce max trace limit (FIFO eviction)
    while (this.episodicTraces.length > this.config.maxEpisodicTraces) {
      this.episodicTraces.shift();
    }

    this.onTraceRecorded?.(trace);
    return trace;
  }

  /**
   * Get recent traces, optionally filtered by source.
   */
  public getRecentTraces(count: number = 10, source?: EpisodicTrace['source']): EpisodicTrace[] {
    let traces = this.episodicTraces;
    if (source) traces = traces.filter(t => t.source === source);
    return traces.slice(-count);
  }

  /**
   * Get traces that visited a specific basin.
   */
  public getTracesForBasin(basinId: string): EpisodicTrace[] {
    return this.episodicTraces.filter(t => t.basinSequence.includes(basinId));
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 5: PREDICTIVE PROCESSING
  // Predict next basin activation, learn from prediction errors
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Record a basin activation in the prediction window.
   */
  public recordActivation(basinId: string): void {
    this.recentActivations.push(basinId);
    if (this.recentActivations.length > this.config.predictionWindow * 3) {
      this.recentActivations = this.recentActivations.slice(-this.config.predictionWindow * 2);
    }
  }

  /**
   * Predict which basin will activate next, based on recent history
   * and associative trail weights.
   *
   * Uses a simple frequency + association model:
   * - What basin follows the current one most often? (Markov)
   * - What basin is most strongly associated? (Hebbian)
   * - Blend the two signals.
   */
  public predictNextBasin(currentBasinId: string): string | null {
    if (this.recentActivations.length < 2) return null;

    // ── Markov signal: frequency of transitions ──────────────────────────
    const transitionCounts: Map<string, number> = new Map();
    for (let i = 0; i < this.recentActivations.length - 1; i++) {
      if (this.recentActivations[i] === currentBasinId) {
        const next = this.recentActivations[i + 1];
        transitionCounts.set(next, (transitionCounts.get(next) || 0) + 1);
      }
    }

    // ── Hebbian signal: associative edge weights ─────────────────────────
    const edges = this.associativeGraph.get(currentBasinId) || [];

    // ── Blend: 60% Markov, 40% Hebbian ──────────────────────────────────
    const candidates: Map<string, number> = new Map();

    for (const [basin, count] of transitionCounts.entries()) {
      candidates.set(basin, (candidates.get(basin) || 0) + count * 0.6);
    }

    for (const edge of edges) {
      candidates.set(
        edge.targetBasinId,
        (candidates.get(edge.targetBasinId) || 0) + edge.weight * 10 * 0.4
      );
    }

    if (candidates.size === 0) return null;

    // Pick highest scored candidate
    let best: string | null = null;
    let bestScore = -1;
    for (const [basin, score] of candidates.entries()) {
      if (score > bestScore) {
        bestScore = score;
        best = basin;
      }
    }

    return best;
  }

  /**
   * Evaluate a prediction against what actually happened.
   * Returns prediction error and generates learning signal.
   */
  public evaluatePrediction(
    predicted: string | null,
    actual: string,
  ): PredictionRecord | null {
    if (!predicted) return null;

    const error = predicted === actual ? 0 : 1;

    const record: PredictionRecord = {
      predictedBasinId: predicted,
      actualBasinId: actual,
      predictionError: error,
      timestamp: Date.now(),
      context: `tick_${this.tickCount}`,
    };

    this.predictionHistory.push(record);
    if (this.predictionHistory.length > 200) {
      this.predictionHistory = this.predictionHistory.slice(-100);
    }

    // If prediction was wrong and error is significant → learning signal
    if (error > this.config.predictionErrorThreshold) {
      // Strengthen the association that SHOULD have been followed
      if (predicted !== actual) {
        // The path we SHOULD have taken (actual) needs strengthening
        // from whatever we were routing from
        const recent = this.recentActivations;
        if (recent.length >= 2) {
          const previousBasin = recent[recent.length - 2];
          this.strengthenAssociation(previousBasin, actual, 0.15);
        }
      }
      this.onPredictionError?.(record);
    }

    return record;
  }

  /**
   * Get prediction accuracy over recent history.
   */
  public getPredictionAccuracy(windowSize: number = 50): number {
    const recent = this.predictionHistory.slice(-windowSize);
    if (recent.length === 0) return 0;
    const correct = recent.filter(r => r.predictionError === 0).length;
    return correct / recent.length;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIBUTARY 6: ATTENTION ALLOCATION
  // Dynamic priority based on activity, novelty, stress
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Boost attention to a manifold region.
   */
  public boostAttention(
    center: ManifoldCoordinate,
    weight: number,
    reason: AttentionWeight['reason'],
    durationTicks: number = 50,
  ): void {
    this.attentionMap.push({
      regionCenter: center,
      weight: Math.min(1.0, weight),
      reason,
      expiresAt: this.tickCount + durationTicks,
    });

    // Keep attention map manageable
    if (this.attentionMap.length > 50) {
      this.attentionMap.sort((a, b) => b.weight - a.weight);
      this.attentionMap.length = 30;
    }
  }

  /**
   * Get attention modifier for a given coordinate.
   * Returns multiplier (1.0 = normal, >1.0 = boosted, <1.0 = suppressed).
   */
  public getAttentionModifier(coord: ManifoldCoordinate): number {
    let modifier = 1.0;

    for (const attn of this.attentionMap) {
      const dist = Math.sqrt(
        Math.pow(coord.x - attn.regionCenter.x, 2) +
        Math.pow(coord.y - attn.regionCenter.y, 2) +
        Math.pow(coord.z - attn.regionCenter.z, 2)
      );

      // Gaussian falloff: attention decays with distance
      const influence = attn.weight * Math.exp(-dist * dist / 0.1);
      modifier += influence;
    }

    return Math.max(0.1, Math.min(3.0, modifier)); // clamp to [0.1, 3.0]
  }

  /**
   * Decay and prune expired attention weights.
   */
  public decayAttention(): void {
    for (const attn of this.attentionMap) {
      attn.weight *= this.config.attentionDecayRate;
    }

    this.attentionMap = this.attentionMap.filter(
      a => a.weight >= 0.05 && a.expiresAt > this.tickCount
    );
  }


  // ═════════════════════════════════════════════════════════════════════════
  // INTERNAL CRITIC
  // The Kuramoto order parameter IS the teacher
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Compute internal reward from routing outcome.
   * No external CRITIC needed — the organism's own coherence is the signal.
   *
   * High coherence (r > 0.7) + fast convergence → positive reward
   * Low coherence (r < 0.3) → negative reward
   * Medium → near-zero (noise)
   */
  public computeInternalReward(coherence: number, convergenceSpeed: number): number {
    let reward = 0;

    if (coherence >= this.config.coherenceRewardThreshold) {
      // Good routing — towers agreed quickly
      reward = (coherence - this.config.coherenceRewardThreshold)
             / (1.0 - this.config.coherenceRewardThreshold);
      // Bonus for fast convergence (fewer ticks to agree)
      const speedBonus = Math.max(0, 1.0 - convergenceSpeed / 20);
      reward = reward * (1 + speedBonus * 0.5);
    } else if (coherence <= this.config.coherencePenaltyThreshold) {
      // Bad routing — towers disagreed
      reward = -(this.config.coherencePenaltyThreshold - coherence)
             / this.config.coherencePenaltyThreshold;
    }
    // else: ambiguous zone → near-zero reward

    return reward * this.config.internalRewardScale;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SX1 → LEARNING RATE MODULATION
  // The organism regulates its own learning speed
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Compute effective learning rate based on somatic state.
   * High coherence → learn more. High stress → learn less.
   */
  public computeEffectiveLearningRate(coherence: number, stress: number): number {
    let lr = this.config.baseLearningRate;

    if (this.config.coherenceModulation) {
      // Scale: coherence 0→0.5x, coherence 1→1.5x
      lr *= 0.5 + coherence;
    }

    if (this.config.stressModulation) {
      // Scale: stress 0→1x, stress 1→0.2x
      lr *= Math.max(0.2, 1.0 - stress * 0.8);
    }

    this.lastCoherence = coherence;
    this.lastStress = stress;

    return lr;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DMN → BASIN ROUTING (THE CRITICAL MISSING BRIDGE)
  // When the DMN generates a thought, it ACTUALLY navigates the manifold
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Process a DMN internal thought. This is the method that turns
   * the DMN from a display-only broadcast into actual navigation.
   *
   * Call this from the DMN broadcaster instead of just emitting text.
   *
   * Returns the basin sequence that was activated and the reward signal.
   */
  public processDMNThought(
    thoughtCoordinate: ManifoldCoordinate,
    thoughtType: string,
    // These callbacks reach into the organism's existing systems
    routeToBasins: (coord: ManifoldCoordinate) => Array<{ id: string; score: number; center: ManifoldCoordinate }>,
    getKuramotoOrder: () => number,
    getConvergenceTicks: () => number,
  ): {
    activatedBasins: string[];
    coherence: number;
    reward: number;
    trail: string[];
    prediction: string | null;
  } {
    // 1. Apply attention modifier to the thought coordinate
    const attnModifier = this.getAttentionModifier(thoughtCoordinate);

    // 2. Route through the manifold (gravitational scoring)
    const scoredBasins = routeToBasins(thoughtCoordinate);
    const activatedBasins = scoredBasins
      .filter(b => b.score * attnModifier > 0.01)
      .slice(0, 5)  // top 5 basins
      .map(b => b.id);

    // 3. Record activations for predictive processing
    for (const basinId of activatedBasins) {
      this.recordActivation(basinId);
    }

    // 4. Strengthen associations between co-activated basins
    for (let i = 0; i < activatedBasins.length; i++) {
      for (let j = i + 1; j < activatedBasins.length; j++) {
        this.strengthenAssociation(activatedBasins[i], activatedBasins[j]);
      }
    }

    // 5. Read Kuramoto state (the internal CRITIC)
    const coherence = getKuramotoOrder();
    const convergenceSpeed = getConvergenceTicks();

    // 6. Compute internal reward
    const reward = this.computeInternalReward(coherence, convergenceSpeed);

    // 7. Record episodic trace
    const coordinates = scoredBasins.slice(0, 5).map(b => b.center);
    this.recordEpisodicTrace(activatedBasins, coordinates, coherence, convergenceSpeed, 'DMN');

    // 8. Apply reward to activated basins (Hebbian, modulated by SX1)
    const effectiveLR = this.computeEffectiveLearningRate(coherence, this.lastStress);
    if (Math.abs(reward) > 0.01) {
      for (const basinId of activatedBasins) {
        this.onInternalReward?.(basinId, reward * effectiveLR);
      }
    }

    // 9. Follow an associative trail from the strongest basin
    const trail = activatedBasins.length > 0
      ? this.followAssociativeTrail(activatedBasins[0], 3)
      : [];

    // 10. Make a prediction about what comes next
    const prediction = activatedBasins.length > 0
      ? this.predictNextBasin(activatedBasins[0])
      : null;

    // 11. Boost attention to the activated region
    if (activatedBasins.length > 0 && coherence > 0.5) {
      this.boostAttention(thoughtCoordinate, coherence * 0.3, 'ACTIVITY', 30);
    }

    return { activatedBasins, coherence, reward, trail, prediction };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // HEARTBEAT TICK
  // Called every heartbeat cycle (e.g. every 100ms at 10Hz)
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Main tick function. Wire this to the organism's heartbeat.
   *
   * Every tick:
   *   1. Decay associative edges
   *   2. Decay attention weights
   *   3. Increment tick counter
   *   4. Trigger curiosity/dream on schedule
   */
  public tick(
    somaticState?: { coherence: number; stress: number; entropy: number },
  ): void {
    this.tickCount++;

    // Update somatic state for learning rate modulation
    if (somaticState) {
      this.lastCoherence = somaticState.coherence;
      this.lastStress = somaticState.stress;
    }

    // Periodic decay
    if (this.tickCount % 10 === 0) {
      this.decayAssociations();
      this.decayAttention();
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS & TELEMETRY
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    tickCount: number;
    edgeCount: number;
    traceCount: number;
    predictionAccuracy: number;
    attentionRegions: number;
    lastCoherence: number;
    lastStress: number;
    effectiveLR: number;
    associativeGraphSize: number;
    strongestEdge: AssociativeEdge | null;
  } {
    let strongestEdge: AssociativeEdge | null = null;
    let maxWeight = 0;

    for (const edges of this.associativeGraph.values()) {
      for (const edge of edges) {
        if (edge.weight > maxWeight) {
          maxWeight = edge.weight;
          strongestEdge = edge;
        }
      }
    }

    return {
      tickCount: this.tickCount,
      edgeCount: this.getEdgeCount(),
      traceCount: this.episodicTraces.length,
      predictionAccuracy: this.getPredictionAccuracy(),
      attentionRegions: this.attentionMap.length,
      lastCoherence: this.lastCoherence,
      lastStress: this.lastStress,
      effectiveLR: this.computeEffectiveLearningRate(this.lastCoherence, this.lastStress),
      associativeGraphSize: this.associativeGraph.size,
      strongestEdge,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// 1. INSTANTIATE in your organism initialization:
//
//    const intraLearning = new IntraSystemLearning({
//      // override defaults if needed
//    });
//
// 2. WIRE onInternalReward to Hebbian:
//
//    intraLearning.onInternalReward = (basinId, reward) => {
//      hebbianUpdate.applyReward(basinId, reward);
//    };
//
// 3. WIRE to DMN broadcaster:
//
//    // In dmn-broadcaster.ts, when generating thought:
//    const thoughtCoord = semanticManifold.embedText(thoughtText);
//    const result = intraLearning.processDMNThought(
//      thoughtCoord,
//      activityType,
//      (coord) => basinRegistry.scoreBasins(coord),
//      () => kuramotoSync.getOrderParameter(),
//      () => kuramotoSync.getConvergenceTicks(),
//    );
//    // result.activatedBasins = which basins fired
//    // result.trail = associative walk from strongest
//    // result.reward = internal CRITIC signal
//    // result.prediction = what basin the organism expects next
//
// 4. WIRE to heartbeat:
//
//    // In heartbeat.ts tick function:
//    intraLearning.tick({
//      coherence: sx1.getCoherence(),
//      stress: sx1.getStress(),
//      entropy: sx1.getEntropy(),
//    });
//
// 5. WIRE curiosity (optional, in heartbeat):
//
//    const curiosityTarget = intraLearning.generateCuriosityQuery(
//      getDensityMap(),
//      manifoldBounds,
//    );
//    if (curiosityTarget) {
//      // Route this coordinate through the manifold as if it were a query
//      intraLearning.processDMNThought(curiosityTarget, 'CURIOSITY', ...);
//    }
//
// 6. WIRE dream cycle (optional, in heartbeat):
//
//    const dreamStats = intraLearning.runDreamCycle(
//      () => basinRegistry.getAllBasins(),
//      (a, b) => semanticManifold.computeSimilarity(a, b),
//      (a, b) => basinRegistry.mergeBasins(a, b),
//      (id) => basinRegistry.pruneBasin(id),
//      (id, reward) => hebbianUpdate.applyReward(id, reward),
//    );
//
// 7. WIRE to Nova loop (for external CRITIC):
//
//    // In nova-loop-routes.ts /start endpoint:
//    loop.onOutcome = (outcome) => {
//      const reward = outcome.pnl > 0 ? 1.0 : -1.0;
//      for (const basinId of outcome.activatedBasins) {
//        hebbianUpdate.applyReward(basinId, reward);
//      }
//    };
//
// ═══════════════════════════════════════════════════════════════════════════════
