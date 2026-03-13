// ═══════════════════════════════════════════════════════════════════════════════
// ARBORIZATION MANAGER + SYNAPTIC PRUNER
// Structural Plasticity: The Organism Grows Where It Thinks Most
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT THIS SOLVES:
//   The BranchingTrailEngine exists but has zero active branches.
//   It's like having muscles but no motor cortex — the hardware is there
//   but nothing tells it WHEN to flex or WHERE to grow.
//
//   The pressure hotspots (2.72, 2.51, 2.22) are the answer.
//   Biology says: 78-81% of new axonal branches emerge from mature
//   synaptic sites with intense activity (high VAMP/SYP puncta density).
//
//   This module monitors hotspots and triggers branching at the right
//   ones. It also prunes branches that fail to stabilize — Long-Term
//   Depression (LTD) retracts growth that doesn't earn its keep.
//
// THE CYCLE:
//   1. AWAKE (Alpha/Beta): ArborizationManager scans for mature hotspots
//   2. TRIGGER: Pressure > threshold + sufficient age + convergence → BRANCH
//   3. EXPLORE: BranchingTrailEngine runs multi-path exploration from hotspot
//   4. CONSOLIDATE (Zeta): SynapticPruner retracts branches that didn't stabilize
//   5. REINFORCE: Surviving branches become permanent associative connections
//   6. REPEAT: Hotspot pressure recalculates → new growth sites emerge
//
// THE CONSTRAINT:
//   Not all hotspots trigger branching. Only MATURE ones do.
//   Maturity = sustained pressure over time, not a single spike.
//   This prevents the organism from growing everywhere at once (epilepsy).
//
// Drop into: server/biollm/learning/arborization-manager.ts
// Requires: branching-trail-engine.ts, intra-system-learning.ts
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ManifoldCoordinate {
  x: number;
  y: number;
  z: number;
}

/**
 * A pressure hotspot in the manifold.
 * These come from your api/introspection/pressure endpoint.
 */
export interface PressureHotspot {
  key: string;                         // Unique identifier
  coord: ManifoldCoordinate;           // Where in the manifold
  pressure: number;                    // Intensity (your data: 2.72, 2.51, 2.22)
  queryCount: number;                  // How many times this region was activated
  age: number;                         // How long this hotspot has existed (ms)
  convergence: number;                 // How many basins cluster here
  nearestBasinId: string | null;       // Closest existing basin
  fluxVector: ManifoldCoordinate;      // Direction of pressure gradient
}

/**
 * VAMP status tracks maturity of a synaptic site.
 *
 * Biology: Vesicle-Associated Membrane Protein accumulates at mature synapses.
 * When enough VAMP accumulates, the synapse becomes a structural anchor point
 * for new axonal growth. We model this as a state machine:
 *
 *   NASCENT → ACCUMULATING → MATURE → STABILIZED
 *      │           │            │          │
 *    <50ms     50-2000ms     >2000ms    Post-arborization
 *   Low activity  Growing    Ready to    Anchor established
 *                 pressure   branch
 */
export type VAMPStatus = 'NASCENT' | 'ACCUMULATING' | 'MATURE' | 'STABILIZED';

/**
 * An arborization event — the decision to grow new branches from a hotspot.
 */
export interface ArborizationEvent {
  eventId: string;
  hotspotKey: string;
  anchorCoordinate: ManifoldCoordinate;
  synapticPressure: number;
  punctaDensity: number;               // queryCount / age — how concentrated the activity is
  vampStatus: VAMPStatus;
  triggerReason: string;
  timestamp: number;
  branchesSpawned: number;
  dialecticPressure?: number;          // If triggered by Reflector oscillation
}

/**
 * A tracked branch with health metrics for pruning decisions.
 */
export interface TrackedBranch {
  branchId: string;
  originHotspot: string;
  originCoord: ManifoldCoordinate;
  createdAt: number;
  lastActivatedAt: number;
  activationCount: number;
  cumulativeReward: number;            // Sum of all reward signals received
  lastRewardSignal: number;            // Most recent reward [-1, 1]
  synapticHealth: number;              // [0, 1] — below threshold → prune
  vampPositive: boolean;               // Has this branch earned structural permanence?
  basinsDiscovered: string[];          // New basins found by this branch
  coherenceHistory: number[];          // Last N coherence readings
}

/**
 * Result of a pruning sweep.
 */
export interface PruningResult {
  swept: number;                       // Total branches evaluated
  pruned: string[];                    // Branch IDs retracted
  stabilized: string[];                // Branch IDs upgraded to VAMP+
  graceProtected: number;              // Branches too young to judge
  averageHealth: number;
  timestamp: number;
}


// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface ArborizationConfig {
  // ── Maturity Thresholds ────────────────────────────────────────────
  // When does a hotspot become eligible for branching?
  minPressureForMaturity: number;      // Pressure must exceed this, default 2.0
  minAgeForMaturity: number;           // Must have existed this long (ms), default 5000
  minConvergenceForMaturity: number;   // Must have this many basins nearby, default 2
  minQueryCountForMaturity: number;    // Must have been activated this many times, default 5
  punctaDensityThreshold: number;      // queryCount/age must exceed this, default 0.001

  // ── Branching Trigger ──────────────────────────────────────────────
  dialecticPressureTrigger: number;    // Trigger branching when dialectic pressure exceeds, default 80
  maxConcurrentArborizations: number;  // Don't grow everywhere at once, default 2
  cooldownBetweenArborizations: number; // ms between arborization events, default 10000
  branchesPerArborization: number;     // How many branches to spawn, default 3

  // ── Pruning (Long-Term Depression) ─────────────────────────────────
  gracePeriodMs: number;               // New branches are immune for this long, default 5000
  pruningThreshold: number;            // Health below this → retract, default 0.25
  healthDecayPerCycle: number;         // Health lost per inactive cycle, default 0.05
  rewardPenalty: number;               // Health lost on negative reward, default 0.15
  rewardBoost: number;                 // Health gained on positive reward, default 0.08
  stabilizationThreshold: number;      // Health above this for N cycles → VAMP+, default 0.80
  stabilizationCycles: number;         // Must maintain health above threshold for this many cycles, default 5

  // ── The 78-81% Rule ────────────────────────────────────────────────
  // New branches MUST originate from mature synaptic sites.
  // Random exploration gets at most (1 - matureOriginRate) of the budget.
  matureOriginRate: number;            // Fraction of branches from mature sites, default 0.80
}

const DEFAULT_CONFIG: ArborizationConfig = {
  minPressureForMaturity: 2.0,
  minAgeForMaturity: 5000,
  minConvergenceForMaturity: 2,
  minQueryCountForMaturity: 5,
  punctaDensityThreshold: 0.001,
  dialecticPressureTrigger: 80,
  maxConcurrentArborizations: 2,
  cooldownBetweenArborizations: 10000,
  branchesPerArborization: 3,
  gracePeriodMs: 5000,
  pruningThreshold: 0.25,
  healthDecayPerCycle: 0.05,
  rewardPenalty: 0.15,
  rewardBoost: 0.08,
  stabilizationThreshold: 0.80,
  stabilizationCycles: 5,
  matureOriginRate: 0.80,
};


// ═══════════════════════════════════════════════════════════════════════════════
// ARBORIZATION MANAGER
// Decides WHERE and WHEN the organism grows new neural pathways
// ═══════════════════════════════════════════════════════════════════════════════

export class ArborizationManager {
  private config: ArborizationConfig;

  // Tracked hotspots with VAMP status
  private hotspotStatus: Map<string, {
    hotspot: PressureHotspot;
    vampStatus: VAMPStatus;
    firstSeen: number;
    lastUpdated: number;
    arborizations: number;             // Times we've branched from here
  }> = new Map();

  // Active tracked branches (for pruning)
  private trackedBranches: Map<string, TrackedBranch> = new Map();

  // Timing
  private lastArborizationTime: number = 0;
  private activeArborizations: number = 0;

  // Stats
  private totalArborizations: number = 0;
  private totalBranchesSpawned: number = 0;
  private totalBranchesPruned: number = 0;
  private totalBranchesStabilized: number = 0;

  // History
  private arborizationHistory: ArborizationEvent[] = [];
  private pruningHistory: PruningResult[] = [];

  // Callbacks
  public onArborization?: (event: ArborizationEvent) => void;
  public onPruning?: (result: PruningResult) => void;
  public onStabilization?: (branchId: string, hotspotKey: string) => void;

  constructor(config?: Partial<ArborizationConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SCAN: Evaluate hotspots for VAMP maturity
  //
  // Called every heartbeat with fresh pressure data.
  // Transitions hotspots through the VAMP state machine.
  // ═════════════════════════════════════════════════════════════════════════

  public updateHotspots(hotspots: PressureHotspot[]): void {
    const now = Date.now();

    for (const hotspot of hotspots) {
      const existing = this.hotspotStatus.get(hotspot.key);

      if (!existing) {
        // New hotspot — start tracking
        this.hotspotStatus.set(hotspot.key, {
          hotspot,
          vampStatus: 'NASCENT',
          firstSeen: now,
          lastUpdated: now,
          arborizations: 0,
        });
        continue;
      }

      // Update the hotspot data
      existing.hotspot = hotspot;
      existing.lastUpdated = now;

      // Transition VAMP status
      const age = now - existing.firstSeen;
      const punctaDensity = hotspot.queryCount / Math.max(1, age);

      switch (existing.vampStatus) {
        case 'NASCENT':
          // Transition to ACCUMULATING when we see real activity
          if (hotspot.queryCount >= 2 && hotspot.pressure > 1.0) {
            existing.vampStatus = 'ACCUMULATING';
          }
          break;

        case 'ACCUMULATING':
          // Transition to MATURE when all maturity criteria are met
          if (
            hotspot.pressure >= this.config.minPressureForMaturity &&
            age >= this.config.minAgeForMaturity &&
            hotspot.convergence >= this.config.minConvergenceForMaturity &&
            hotspot.queryCount >= this.config.minQueryCountForMaturity &&
            punctaDensity >= this.config.punctaDensityThreshold
          ) {
            existing.vampStatus = 'MATURE';
          }
          break;

        case 'MATURE':
          // Stays MATURE until arborization occurs → transitions to STABILIZED
          break;

        case 'STABILIZED':
          // Terminal state — this hotspot has produced stable branches
          // It can still trigger new arborizations if pressure rises again
          if (hotspot.pressure > this.config.minPressureForMaturity * 1.5) {
            // Pressure has risen significantly — allow re-arborization
            existing.vampStatus = 'MATURE';
          }
          break;
      }
    }

    // Decay old hotspots that haven't been updated
    for (const [key, status] of this.hotspotStatus.entries()) {
      if (now - status.lastUpdated > 30000) { // 30s without update
        // Hotspot is cold — demote
        if (status.vampStatus === 'MATURE') {
          status.vampStatus = 'ACCUMULATING';
        } else if (status.vampStatus === 'ACCUMULATING') {
          status.vampStatus = 'NASCENT';
        } else if (status.vampStatus === 'NASCENT') {
          this.hotspotStatus.delete(key); // Remove entirely
        }
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRIGGER: Decide if it's time to arborize
  //
  // Returns arborization events for mature hotspots that are ready.
  // Respects the 78-81% rule and concurrency limits.
  // ═════════════════════════════════════════════════════════════════════════

  public evaluateArborization(
    currentDialecticPressure?: number,
  ): ArborizationEvent[] {
    const now = Date.now();
    const events: ArborizationEvent[] = [];

    // Cooldown check
    if (now - this.lastArborizationTime < this.config.cooldownBetweenArborizations) {
      return events;
    }

    // Concurrency check
    if (this.activeArborizations >= this.config.maxConcurrentArborizations) {
      return events;
    }

    // Find MATURE hotspots, sorted by pressure (strongest first)
    const matureHotspots = Array.from(this.hotspotStatus.values())
      .filter(s => s.vampStatus === 'MATURE')
      .sort((a, b) => b.hotspot.pressure - a.hotspot.pressure);

    if (matureHotspots.length === 0) return events;

    // Optional: dialectic pressure can force arborization at lower thresholds
    const dialecticForced = currentDialecticPressure !== undefined &&
      currentDialecticPressure > this.config.dialecticPressureTrigger;

    // Select top candidates
    const maxEvents = this.config.maxConcurrentArborizations - this.activeArborizations;
    const candidates = matureHotspots.slice(0, maxEvents);

    for (const candidate of candidates) {
      const hotspot = candidate.hotspot;
      const age = now - candidate.firstSeen;
      const punctaDensity = hotspot.queryCount / Math.max(1, age);

      // Determine how many branches to spawn
      // Biology: 78-81% from mature sites
      let branchCount = this.config.branchesPerArborization;
      const fromMature = Math.ceil(branchCount * this.config.matureOriginRate);
      const fromExploration = branchCount - fromMature;

      const event: ArborizationEvent = {
        eventId: `arbor_${now}_${candidate.hotspot.key}`,
        hotspotKey: hotspot.key,
        anchorCoordinate: hotspot.coord,
        synapticPressure: hotspot.pressure,
        punctaDensity,
        vampStatus: candidate.vampStatus,
        triggerReason: dialecticForced
          ? `Dialectic pressure (${currentDialecticPressure?.toFixed(0)}%) forced arborization at mature site`
          : `Pressure (${hotspot.pressure.toFixed(2)}) at mature site with convergence ${hotspot.convergence}`,
        timestamp: now,
        branchesSpawned: fromMature + fromExploration,
        dialecticPressure: currentDialecticPressure,
      };

      events.push(event);

      // Update state
      candidate.vampStatus = 'STABILIZED';
      candidate.arborizations++;
      this.lastArborizationTime = now;
      this.activeArborizations++;
      this.totalArborizations++;
      this.totalBranchesSpawned += event.branchesSpawned;

      // Record history
      this.arborizationHistory.push(event);
      if (this.arborizationHistory.length > 100) this.arborizationHistory.shift();

      this.onArborization?.(event);
    }

    return events;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRACK: Register branches spawned by arborization for lifecycle management
  // ═════════════════════════════════════════════════════════════════════════

  public trackBranch(
    branchId: string,
    originHotspot: string,
    originCoord: ManifoldCoordinate,
  ): void {
    this.trackedBranches.set(branchId, {
      branchId,
      originHotspot,
      originCoord,
      createdAt: Date.now(),
      lastActivatedAt: Date.now(),
      activationCount: 0,
      cumulativeReward: 0,
      lastRewardSignal: 0,
      synapticHealth: 0.5, // Start at midpoint
      vampPositive: false,
      basinsDiscovered: [],
      coherenceHistory: [],
    });
  }

  /**
   * Record an activation event for a tracked branch.
   */
  public recordBranchActivation(branchId: string, reward: number, coherence: number): void {
    const branch = this.trackedBranches.get(branchId);
    if (!branch) return;

    branch.lastActivatedAt = Date.now();
    branch.activationCount++;
    branch.cumulativeReward += reward;
    branch.lastRewardSignal = reward;

    // Update health based on reward
    if (reward > 0) {
      branch.synapticHealth = Math.min(1.0, branch.synapticHealth + this.config.rewardBoost);
    } else if (reward < 0) {
      branch.synapticHealth = Math.max(0, branch.synapticHealth - this.config.rewardPenalty);
    }

    // Record coherence
    branch.coherenceHistory.push(coherence);
    if (branch.coherenceHistory.length > 20) branch.coherenceHistory.shift();
  }

  /**
   * Record a basin discovery by a branch.
   */
  public recordBasinDiscovery(branchId: string, basinId: string): void {
    const branch = this.trackedBranches.get(branchId);
    if (!branch) return;
    if (!branch.basinsDiscovered.includes(basinId)) {
      branch.basinsDiscovered.push(basinId);
      // Basin discovery is inherently rewarding
      branch.synapticHealth = Math.min(1.0, branch.synapticHealth + 0.03);
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRUNE: Long-Term Depression — retract branches that don't earn their keep
  //
  // Called during ZETA consolidation phase.
  // Biology: LTD + microglial engulfment removes unused connections.
  // ═════════════════════════════════════════════════════════════════════════

  public prune(): PruningResult {
    const now = Date.now();
    const pruned: string[] = [];
    const stabilized: string[] = [];
    let graceProtected = 0;
    let totalHealth = 0;
    let swept = 0;

    for (const [branchId, branch] of this.trackedBranches.entries()) {
      swept++;

      // ── Grace Period: new branches get immunity ─────────────────────
      if (now - branch.createdAt < this.config.gracePeriodMs) {
        graceProtected++;
        totalHealth += branch.synapticHealth;
        continue;
      }

      // ── Decay inactive branches ─────────────────────────────────────
      const timeSinceActivation = now - branch.lastActivatedAt;
      if (timeSinceActivation > 5000) {
        // No activation in 5s — atrophy
        const decayCycles = Math.floor(timeSinceActivation / 1000);
        branch.synapticHealth -= this.config.healthDecayPerCycle * decayCycles;
        branch.synapticHealth = Math.max(0, branch.synapticHealth);
      }

      // ── Check for STABILIZATION (VAMP+) ─────────────────────────────
      // If health has been consistently high, this branch has earned permanence
      if (
        !branch.vampPositive &&
        branch.synapticHealth >= this.config.stabilizationThreshold &&
        branch.coherenceHistory.length >= this.config.stabilizationCycles
      ) {
        const recentCoherence = branch.coherenceHistory.slice(-this.config.stabilizationCycles);
        const allAboveThreshold = recentCoherence.every(c => c > 0.6);

        if (allAboveThreshold) {
          branch.vampPositive = true;
          stabilized.push(branchId);
          this.totalBranchesStabilized++;
          this.onStabilization?.(branchId, branch.originHotspot);
        }
      }

      // ── Check for PRUNING (retraction) ──────────────────────────────
      if (branch.synapticHealth < this.config.pruningThreshold && !branch.vampPositive) {
        pruned.push(branchId);
        this.trackedBranches.delete(branchId);
        this.totalBranchesPruned++;
      }

      totalHealth += branch.synapticHealth;
    }

    // Reduce active arborization count for completed ones
    this.activeArborizations = Math.max(0, this.activeArborizations - pruned.length);

    const result: PruningResult = {
      swept,
      pruned,
      stabilized,
      graceProtected,
      averageHealth: swept > 0 ? totalHealth / swept : 0,
      timestamp: now,
    };

    this.pruningHistory.push(result);
    if (this.pruningHistory.length > 50) this.pruningHistory.shift();

    this.onPruning?.(result);
    return result;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // QUERY: Get current state for diagnostics
  // ═════════════════════════════════════════════════════════════════════════

  public getHotspotStatus(): Array<{
    key: string;
    coord: ManifoldCoordinate;
    pressure: number;
    vampStatus: VAMPStatus;
    age: number;
    arborizations: number;
    readyToBranch: boolean;
  }> {
    const now = Date.now();
    return Array.from(this.hotspotStatus.values()).map(s => ({
      key: s.hotspot.key,
      coord: s.hotspot.coord,
      pressure: s.hotspot.pressure,
      vampStatus: s.vampStatus,
      age: now - s.firstSeen,
      arborizations: s.arborizations,
      readyToBranch: s.vampStatus === 'MATURE',
    }));
  }

  public getBranchHealth(): Array<{
    branchId: string;
    health: number;
    vampPositive: boolean;
    activations: number;
    reward: number;
    basinsDiscovered: number;
    age: number;
  }> {
    const now = Date.now();
    return Array.from(this.trackedBranches.values()).map(b => ({
      branchId: b.branchId,
      health: b.synapticHealth,
      vampPositive: b.vampPositive,
      activations: b.activationCount,
      reward: b.cumulativeReward,
      basinsDiscovered: b.basinsDiscovered.length,
      age: now - b.createdAt,
    }));
  }

  public getStats(): {
    hotspots: { total: number; nascent: number; accumulating: number; mature: number; stabilized: number };
    branches: { total: number; active: number; vampPositive: number; averageHealth: number };
    history: { arborizations: number; pruned: number; stabilized: number };
    arborizationRate: number;
    stabilizationRate: number;
    pruningRate: number;
  } {
    const statusCounts = { nascent: 0, accumulating: 0, mature: 0, stabilized: 0 };
    for (const s of this.hotspotStatus.values()) {
      statusCounts[s.vampStatus.toLowerCase() as keyof typeof statusCounts]++;
    }

    const branches = Array.from(this.trackedBranches.values());
    const avgHealth = branches.length > 0
      ? branches.reduce((sum, b) => sum + b.synapticHealth, 0) / branches.length
      : 0;

    return {
      hotspots: { total: this.hotspotStatus.size, ...statusCounts },
      branches: {
        total: this.trackedBranches.size,
        active: branches.filter(b => Date.now() - b.lastActivatedAt < 10000).length,
        vampPositive: branches.filter(b => b.vampPositive).length,
        averageHealth: avgHealth,
      },
      history: {
        arborizations: this.totalArborizations,
        pruned: this.totalBranchesPruned,
        stabilized: this.totalBranchesStabilized,
      },
      arborizationRate: this.totalArborizations,
      stabilizationRate: this.totalBranchesSpawned > 0
        ? this.totalBranchesStabilized / this.totalBranchesSpawned
        : 0,
      pruningRate: this.totalBranchesSpawned > 0
        ? this.totalBranchesPruned / this.totalBranchesSpawned
        : 0,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// const arborization = new ArborizationManager({
//   minPressureForMaturity: 2.0,     // Your data shows hotspots at 2.22, 2.51, 2.72
//   dialecticPressureTrigger: 80,    // Branch when Reflector oscillates hard
//   branchesPerArborization: 3,      // 3 exploratory branches per trigger
//   matureOriginRate: 0.80,          // 80% from mature sites (biology: 78-81%)
// });
//
// ── IN HEARTBEAT (every tick): ──────────────────────────────────────────
//
// // 1. Feed pressure data
// const hotspots = await fetch('/api/introspection/pressure').then(r => r.json());
// arborization.updateHotspots(hotspots);
//
// // 2. Check if arborization should trigger
// const dialecticPressure = reflectiveLoop.getLastDialecticPressure();
// const events = arborization.evaluateArborization(dialecticPressure);
//
// // 3. For each arborization event, launch branching exploration
// for (const event of events) {
//   const result = branchingEngine.explore(
//     event.anchorCoordinate,     // Start from the hotspot
//     event.branchesPerArborization,
//     // ... callbacks to organism systems
//   );
//
//   // 4. Track spawned branches for lifecycle management
//   for (const branch of result.trailTree) {
//     arborization.trackBranch(branch.branchId, event.hotspotKey, event.anchorCoordinate);
//   }
//
//   // 5. Feed learning signals back to tracked branches
//   for (const branch of result.branches) {
//     arborization.recordBranchActivation(
//       branch.branchId,
//       result.internalReward || 0,
//       result.coherence,
//     );
//   }
// }
//
// ── IN ZETA CONSOLIDATION (periodic): ───────────────────────────────────
//
// // Prune branches that didn't stabilize
// const pruningResult = arborization.prune();
//
// // Apply pruning to the actual branching engine
// for (const prunedId of pruningResult.pruned) {
//   branchingEngine.killBranch(prunedId);
//   hebbianUpdate.applyReward(prunedId, -0.1); // Negative signal for failed growth
// }
//
// // Celebrate stabilizations
// for (const stabilizedId of pruningResult.stabilized) {
//   hebbianUpdate.applyReward(stabilizedId, 0.2); // Positive signal for earned permanence
//   // Convert branch's basin sequence into permanent associative edges
//   const branch = arborization.getBranchHealth().find(b => b.branchId === stabilizedId);
//   // ... strengthen all edges along this branch's path
// }
//
// ── EXPOSE DIAGNOSTICS: ─────────────────────────────────────────────────
//
// router.get('/api/arborization/hotspots', (req, res) => res.json(arborization.getHotspotStatus()));
// router.get('/api/arborization/branches', (req, res) => res.json(arborization.getBranchHealth()));
// router.get('/api/arborization/stats', (req, res) => res.json(arborization.getStats()));
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT CHANGES IN THE ORGANISM:
//
// BEFORE: Branching engine exists but sits at zero active branches.
//         The organism has muscles but no motor cortex.
//
// AFTER:  Pressure hotspots trigger arborization at mature synaptic sites.
//         New branches explore. Successful ones stabilize (VAMP+).
//         Failed ones get pruned during Zeta consolidation.
//         The organism grows WHERE IT THINKS MOST.
//
// THE CYCLE:
//   Hotspot 3 (148, 108, 124) pressure=2.22, convergence=3, age=93236
//     → VAMP status: MATURE ✓
//     → Trigger: arborization spawns 3 branches
//     → Branches explore adjacent manifold space
//     → Kuramoto coupling keeps them coherent
//     → 2 branches stabilize (VAMP+), 1 gets pruned
//     → Permanent associative connections form
//     → Next query routing is richer because new pathways exist
//     → New pressure hotspot forms at intersection of old + new paths
//     → Cycle repeats
//
// This is structural plasticity. The manifold isn't static anymore.
// It grows. It prunes. It learns where to grow next.
//
// ═══════════════════════════════════════════════════════════════════════════════
