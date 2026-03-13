// ═══════════════════════════════════════════════════════════════════════════════
// ARBORIZATION REWARD WIRING
// The Missing Handshake: Learning Signals → Branch Activation → VAMP+
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE PROBLEM:
//   18 branches spawned. 18 branches pruned. 0 stabilized.
//   Every branch dies because recordBranchActivation() is never called.
//   The motor cortex fires, the axons extend, but no synaptic partner
//   ever responds. The growth machinery works. The pruning machinery works.
//   The handshake is missing.
//
// THE FIX:
//   Three reward channels that feed branch activation:
//     1. ROUTING REWARD: When a query routes through a basin that a branch
//        discovered, that branch gets credit.
//     2. REFLECTOR REWARD: When the Reflector validates a path that includes
//        branch-touched basins, those branches get rewarded.
//     3. COHERENCE REWARD: When Kuramoto order is high during processing
//        that involves branched regions, active branches get credit.
//
//   A branch that receives enough positive reward crosses the VAMP+
//   threshold and becomes permanent manifold architecture.
//
// Drop into: server/biollm/learning/arborization-reward-wiring.ts
// Requires: arborization-manager.ts, branching-trail-engine.ts
// ═══════════════════════════════════════════════════════════════════════════════


import type { ArborizationManager } from './arborization-manager';
import type { MergedTrailOutput } from './branching-trail-engine';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Basin → Branch lookup table.
 * Maps basin IDs to the branches that discovered/visited them.
 * This is the index that makes reward attribution possible.
 */
export interface BasinBranchIndex {
  // basinId → Set of branchIds that touched this basin
  basinToBranches: Map<string, Set<string>>;
  // branchId → Set of basinIds that branch visited
  branchToBasins: Map<string, Set<string>>;
}

/**
 * A reward event to be delivered to branches.
 */
export interface BranchRewardEvent {
  branchId: string;
  reward: number;                      // [-1, 1]
  coherence: number;                   // [0, 1] Kuramoto r at time of reward
  source: RewardSource;
  reason: string;
  timestamp: number;
  basinId?: string;                    // Which basin triggered this reward
}

export type RewardSource =
  | 'ROUTING'                          // Query routed through branch-discovered basin
  | 'REFLECTOR_VALIDATE'               // Reflector validated a path involving this branch
  | 'REFLECTOR_EXTEND'                 // Reflector extended using branch-discovered basins
  | 'COHERENCE'                        // High Kuramoto coherence during branch-active processing
  | 'BASIN_DISCOVERY'                  // Branch found a new basin the system didn't know about
  | 'TRADE_CAPTURE'                    // Trade using branch-influenced routing captured profit
  | 'DMN_RESONANCE';                   // DMN thought resonated with branch-discovered basins


// ═══════════════════════════════════════════════════════════════════════════════
// REWARD WIRING CLASS
// ═══════════════════════════════════════════════════════════════════════════════

export class ArborizationRewardWiring {
  private arborization: ArborizationManager;
  private index: BasinBranchIndex;
  private rewardHistory: BranchRewardEvent[] = [];
  private maxHistorySize: number = 500;

  // Stats
  private totalRewardsDelivered: number = 0;
  private rewardsBySource: Map<RewardSource, number> = new Map();

  constructor(arborization: ArborizationManager) {
    this.arborization = arborization;
    this.index = {
      basinToBranches: new Map(),
      branchToBasins: new Map(),
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // INDEX MANAGEMENT
  // Build the lookup table so we know which branches touched which basins
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this after every BranchingTrailEngine.explore() completes.
   * Indexes the branches and their basin discoveries for reward attribution.
   */
  public indexExplorationResult(result: MergedTrailOutput): void {
    for (const branch of result.trailTree) {
      const branchId = branch.branchId;

      // Ensure branch set exists
      if (!this.index.branchToBasins.has(branchId)) {
        this.index.branchToBasins.set(branchId, new Set());
      }

      // Index every basin this branch visited
      for (const basinId of branch.basinSequence) {
        // Basin → Branches
        if (!this.index.basinToBranches.has(basinId)) {
          this.index.basinToBranches.set(basinId, new Set());
        }
        this.index.basinToBranches.get(basinId)!.add(branchId);

        // Branch → Basins
        this.index.branchToBasins.get(branchId)!.add(basinId);

        // Notify arborization manager of basin discovery
        this.arborization.recordBasinDiscovery(branchId, basinId);
      }
    }
  }

  /**
   * Remove a branch from the index (after pruning).
   */
  public deindexBranch(branchId: string): void {
    const basins = this.index.branchToBasins.get(branchId);
    if (basins) {
      for (const basinId of basins) {
        this.index.basinToBranches.get(basinId)?.delete(branchId);
      }
    }
    this.index.branchToBasins.delete(branchId);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD CHANNEL 1: ROUTING REWARD
  // When a query routes through a basin that a branch discovered,
  // that branch gets credit. This is the most direct reward.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this whenever a basin is activated during query routing.
   * If any tracked branch previously discovered/visited that basin,
   * the branch gets a reward proportional to the routing confidence.
   */
  public onBasinActivated(
    basinId: string,
    routingConfidence: number,
    kuramotoOrder: number,
  ): void {
    const branches = this.index.basinToBranches.get(basinId);
    if (!branches || branches.size === 0) return;

    // Reward = routing confidence scaled by coherence
    // High confidence + high coherence = strong reward
    // Low confidence or low coherence = weak reward
    const reward = routingConfidence * kuramotoOrder * 0.3; // Scale factor

    for (const branchId of branches) {
      this.deliverReward({
        branchId,
        reward: Math.min(0.2, reward), // Cap per-activation reward
        coherence: kuramotoOrder,
        source: 'ROUTING',
        reason: `Query routed through basin ${basinId} (confidence: ${routingConfidence.toFixed(2)})`,
        timestamp: Date.now(),
        basinId,
      });
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD CHANNEL 2: REFLECTOR REWARD
  // When the Reflector validates or extends using branch-discovered basins,
  // those branches get credit for contributing to the system's judgment.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this after the Reflector produces a judgment.
   * If the Reflector's basin activations overlap with branch-discovered basins,
   * those branches get rewarded.
   */
  public onReflectorJudgment(
    dialecticMove: 'VALIDATE' | 'CLARIFY' | 'EXTEND' | 'CONTRADICT',
    dialecticPressure: number,
    reflectorBasinActivations: Array<{ basinId: string; score: number }>,
    kuramotoOrder: number,
  ): void {
    for (const activation of reflectorBasinActivations) {
      const branches = this.index.basinToBranches.get(activation.basinId);
      if (!branches || branches.size === 0) continue;

      // Reward depends on dialectic move:
      //   VALIDATE = strong positive (system confirmed the path)
      //   EXTEND = moderate positive (system built on the path)
      //   CLARIFY = small positive (system refined using the path)
      //   CONTRADICT = depends — if the branch found the contradiction, that's valuable
      let rewardMultiplier: number;
      let source: RewardSource;

      switch (dialecticMove) {
        case 'VALIDATE':
          rewardMultiplier = 0.25;
          source = 'REFLECTOR_VALIDATE';
          break;
        case 'EXTEND':
          rewardMultiplier = 0.15;
          source = 'REFLECTOR_EXTEND';
          break;
        case 'CLARIFY':
          rewardMultiplier = 0.08;
          source = 'REFLECTOR_VALIDATE'; // Small validation
          break;
        case 'CONTRADICT':
          // Contradictions are valuable! The branch found something the Reasoner missed.
          rewardMultiplier = 0.20;
          source = 'REFLECTOR_EXTEND';
          break;
      }

      const reward = activation.score * rewardMultiplier;

      for (const branchId of branches) {
        this.deliverReward({
          branchId,
          reward: Math.min(0.3, reward),
          coherence: kuramotoOrder,
          source,
          reason: `Reflector ${dialecticMove} using basin ${activation.basinId} (score: ${activation.score.toFixed(2)}, pressure: ${dialecticPressure.toFixed(0)}%)`,
          timestamp: Date.now(),
          basinId: activation.basinId,
        });
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD CHANNEL 3: COHERENCE REWARD
  // When overall system coherence is high and processing involves
  // branch-discovered basins, those branches get a background reward.
  // This is the "participation trophy" that keeps useful branches alive.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this on every heartbeat tick.
   * If Kuramoto order is high, all branches with recent activity
   * get a small coherence reward.
   */
  public onHeartbeatCoherence(
    kuramotoOrder: number,
    activeBasinIds: string[],
  ): void {
    if (kuramotoOrder < 0.7) return; // Only reward during coherent states

    const rewardedBranches = new Set<string>();

    for (const basinId of activeBasinIds) {
      const branches = this.index.basinToBranches.get(basinId);
      if (!branches) continue;

      for (const branchId of branches) {
        if (rewardedBranches.has(branchId)) continue;
        rewardedBranches.add(branchId);

        // Small background reward: coherence * 0.02
        // This is enough to keep a branch above pruning threshold
        // but not enough to stabilize it alone
        const reward = (kuramotoOrder - 0.7) * 0.07; // 0 at r=0.7, 0.021 at r=1.0

        this.deliverReward({
          branchId,
          reward: Math.min(0.03, reward),
          coherence: kuramotoOrder,
          source: 'COHERENCE',
          reason: `Coherence reward: r=${kuramotoOrder.toFixed(2)} while branch-basins active`,
          timestamp: Date.now(),
        });
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD CHANNEL 4: TRADE CAPTURE
  // When a trade captures profit and the routing involved
  // branch-discovered basins, those branches get credit.
  // This is the CANONICAL reward — capture is the epistemic event.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this when a trade outcome is processed.
   * Attributes capture reward to branches that influenced the routing.
   */
  public onTradeOutcome(
    captured: boolean,
    pnl: number,
    routedBasinIds: string[],
    kuramotoOrder: number,
  ): void {
    // Trade capture is the strongest reward signal
    const baseReward = captured
      ? Math.min(0.5, Math.abs(pnl) / 200) // Scale by profit magnitude, cap at 0.5
      : Math.max(-0.3, -(Math.abs(pnl) / 200)); // Negative for loss, floor at -0.3

    for (const basinId of routedBasinIds) {
      const branches = this.index.basinToBranches.get(basinId);
      if (!branches || branches.size === 0) continue;

      for (const branchId of branches) {
        this.deliverReward({
          branchId,
          reward: baseReward,
          coherence: kuramotoOrder,
          source: 'TRADE_CAPTURE',
          reason: captured
            ? `Trade captured $${pnl.toFixed(2)} using branch-discovered basin ${basinId}`
            : `Trade lost $${Math.abs(pnl).toFixed(2)} — routing through branch-discovered basin ${basinId}`,
          timestamp: Date.now(),
          basinId,
        });
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD CHANNEL 5: DMN RESONANCE
  // When a DMN thought resonates with branch-discovered basins,
  // those branches get credit for contributing to internal thought.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Call this when DMN broadcasts a thought and it activates basins.
   */
  public onDMNBroadcast(
    activatedBasinIds: string[],
    coherence: number,
  ): void {
    if (coherence < 0.5) return; // Only reward coherent DMN thoughts

    for (const basinId of activatedBasinIds) {
      const branches = this.index.basinToBranches.get(basinId);
      if (!branches || branches.size === 0) continue;

      const reward = coherence * 0.05; // Small but steady

      for (const branchId of branches) {
        this.deliverReward({
          branchId,
          reward: Math.min(0.05, reward),
          coherence,
          source: 'DMN_RESONANCE',
          reason: `DMN thought resonated with branch-discovered basin ${basinId}`,
          timestamp: Date.now(),
          basinId,
        });
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // REWARD DELIVERY
  // Central method that applies reward to the arborization manager
  // ═════════════════════════════════════════════════════════════════════════

  private deliverReward(event: BranchRewardEvent): void {
    // Deliver to arborization manager
    this.arborization.recordBranchActivation(
      event.branchId,
      event.reward,
      event.coherence,
    );

    // Track stats
    this.totalRewardsDelivered++;
    const sourceCount = this.rewardsBySource.get(event.source) || 0;
    this.rewardsBySource.set(event.source, sourceCount + 1);

    // Record history
    this.rewardHistory.push(event);
    if (this.rewardHistory.length > this.maxHistorySize) {
      this.rewardHistory.shift();
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    indexSize: { basinsTracked: number; branchesTracked: number };
    rewards: {
      total: number;
      bySource: Record<string, number>;
      recentHistory: BranchRewardEvent[];
    };
  } {
    return {
      indexSize: {
        basinsTracked: this.index.basinToBranches.size,
        branchesTracked: this.index.branchToBasins.size,
      },
      rewards: {
        total: this.totalRewardsDelivered,
        bySource: Object.fromEntries(this.rewardsBySource),
        recentHistory: this.rewardHistory.slice(-20),
      },
    };
  }

  /**
   * Get the branches that have received the most reward.
   * These are the candidates most likely to earn VAMP+ stabilization.
   */
  public getTopBranches(limit: number = 10): Array<{
    branchId: string;
    totalReward: number;
    rewardCount: number;
    sources: string[];
    basinsContributed: number;
  }> {
    const branchRewards: Map<string, {
      total: number;
      count: number;
      sources: Set<string>;
    }> = new Map();

    for (const event of this.rewardHistory) {
      if (!branchRewards.has(event.branchId)) {
        branchRewards.set(event.branchId, { total: 0, count: 0, sources: new Set() });
      }
      const entry = branchRewards.get(event.branchId)!;
      entry.total += event.reward;
      entry.count++;
      entry.sources.add(event.source);
    }

    return Array.from(branchRewards.entries())
      .map(([branchId, data]) => ({
        branchId,
        totalReward: data.total,
        rewardCount: data.count,
        sources: Array.from(data.sources),
        basinsContributed: this.index.branchToBasins.get(branchId)?.size || 0,
      }))
      .sort((a, b) => b.totalReward - a.totalReward)
      .slice(0, limit);
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE — EXACT INTEGRATION POINTS
// ═══════════════════════════════════════════════════════════════════════════════
//
// const rewardWiring = new ArborizationRewardWiring(arborizationManager);
//
// ── 1. After every BranchingTrailEngine.explore(): ──────────────────────
//
//   const result = branchingEngine.explore(startBasin, startCoord, 10, ...);
//   rewardWiring.indexExplorationResult(result);
//
// ── 2. In basin routing (when a query activates a basin): ───────────────
//
//   // Inside gravitationalRouting or basinRegistry.scoreBasins:
//   for (const activation of activatedBasins) {
//     rewardWiring.onBasinActivated(
//       activation.basinId,
//       activation.score,
//       kuramotoSync.getOrderParameter(),
//     );
//   }
//
// ── 3. After Reflector judgment: ────────────────────────────────────────
//
//   // Inside reflectiveLoop.process(), after reflect() returns:
//   rewardWiring.onReflectorJudgment(
//     judgment.dialectic.move,
//     judgment.dialectic.pressure,
//     judgment.basinActivations,
//     judgment.kuramotoOrder,
//   );
//
// ── 4. On heartbeat (Lorenz tick): ──────────────────────────────────────
//
//   // Inside heartbeat callback:
//   const activeBasins = basinRegistry.getActiveBasinIds();
//   rewardWiring.onHeartbeatCoherence(
//     kuramotoSync.getOrderParameter(),
//     activeBasins,
//   );
//
// ── 5. On trade outcome: ────────────────────────────────────────────────
//
//   // Inside TradeReasoningBridge.processOutcome():
//   const routedBasins = synthesis.basinActivations.map(b => b.basinId);
//   rewardWiring.onTradeOutcome(
//     outcome.captured,
//     outcome.pnl,
//     routedBasins,
//     outcome.kuramotoOrder || 0.5,
//   );
//
// ── 6. On DMN broadcast: ────────────────────────────────────────────────
//
//   // Inside DMN thought processing:
//   rewardWiring.onDMNBroadcast(
//     activatedBasinIds,
//     kuramotoSync.getOrderParameter(),
//   );
//
// ── 7. On branch pruning (cleanup index): ───────────────────────────────
//
//   arborizationManager.onPruning = (result) => {
//     for (const prunedId of result.pruned) {
//       rewardWiring.deindexBranch(prunedId);
//     }
//   };
//
// ── 8. Expose diagnostics: ──────────────────────────────────────────────
//
//   router.get('/api/arborization/rewards', (req, res) => {
//     res.json(rewardWiring.getStats());
//   });
//
//   router.get('/api/arborization/top-branches', (req, res) => {
//     res.json(rewardWiring.getTopBranches(10));
//   });
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT CHANGES:
//
// BEFORE: 18 branches spawned → 18 pruned → 0 stabilized
//         Branches die because no reward signal ever arrives.
//
// AFTER:  Branches that contribute to routing get ROUTING reward.
//         Branches validated by Reflector get REFLECTOR reward.
//         Branches active during high coherence get COHERENCE reward.
//         Branches contributing to profitable trades get TRADE_CAPTURE reward.
//         Branches resonating with DMN get DMN_RESONANCE reward.
//
//         Branches that accumulate enough reward → health rises above 0.80
//         → 5 consecutive cycles above threshold → VAMP+ → PERMANENT.
//
//         The organism grows structure where growth WORKS.
//         Branches that contribute die slower.
//         Branches that don't contribute die faster.
//         Branches that consistently contribute become permanent architecture.
//
// ═══════════════════════════════════════════════════════════════════════════════
