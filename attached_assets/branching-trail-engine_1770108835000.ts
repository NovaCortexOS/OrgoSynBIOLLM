// ═══════════════════════════════════════════════════════════════════════════════
// BRANCHING TRAIL ENGINE
// Multiple Simultaneous Pathways With Coherence Maintenance
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE PROBLEM:
//   A single associative trail follows one path: A → B → C → D
//   But intelligence isn't single-threaded. When you think about
//   "risk management," you don't walk one path — you simultaneously
//   activate "capital risk" AND "timing risk" AND "behavioral risk"
//   AND they all interact.
//
//   The branching strategies (AB-MCTS, CiT, BSM, BTX, Neural Contextual
//   Bandits) create multiple pathways at once. But without coherence
//   control, you get noise — not intelligence.
//
// THE PHYSICS:
//   Each branch is an oscillator with its own phase (θ).
//   Each branch has a natural frequency (ω) determined by its activation strength.
//   Branches couple through Kuramoto dynamics: they WANT to synchronize.
//   The order parameter (r) measures coherence across all branches.
//
//   When r is high: branches agree → constructive interference → strong signal.
//   When r is low: branches disagree → destructive interference → noise.
//
//   The trick is controlling:
//     - WHEN to branch (entropy thresholds)
//     - HOW WIDE to branch (fan-out limits)
//     - HOW to merge (phase-weighted recombination)
//     - WHEN to kill branches (early termination of incoherent paths)
//
// THE ANALOGY:
//   Think of a river delta. The river BRANCHES into distributaries.
//   Each carries part of the flow. Some channels are strong, some weak.
//   At the ocean, they all merge into one body of water.
//   The delta WORKS because the topology constrains the branching.
//   Too many branches → swamp (disorder).
//   Too few → flood (bottleneck).
//   The right branching → fertile delta (intelligence).
//
// Drop into: server/biollm/learning/branching-trail-engine.ts
// Requires: intra-system-learning.ts (for the base associative graph)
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
 * A single branch in the trail tree.
 * Each branch is an oscillator with phase, frequency, and amplitude.
 */
export interface TrailBranch {
  branchId: string;
  parentBranchId: string | null;       // null = root
  depth: number;                       // 0 = root, 1 = first split, etc.

  // The path this branch has walked
  basinSequence: string[];
  coordinateSequence: ManifoldCoordinate[];

  // Oscillator state (for Kuramoto coupling)
  phase: number;                       // θ: current phase [0, 2π]
  naturalFrequency: number;            // ω: determined by activation strength
  amplitude: number;                   // A: signal strength of this branch [0, 1]

  // Branch health
  coherenceWithRoot: number;           // How aligned this branch is with root [0, 1]
  entropy: number;                     // Local uncertainty [0, 1]
  energy: number;                      // Remaining exploration budget
  alive: boolean;                      // False = terminated (pruned or merged)

  // What this branch contributes
  signal: BranchSignal;

  // Metadata
  createdAt: number;
  splitReason: SplitReason;
}

export interface BranchSignal {
  dominantBasinId: string;             // Strongest basin on this branch
  confidence: number;                  // [0, 1]
  novelty: number;                     // How different from other branches [0, 1]
  semanticVector: number[];            // Reduced semantic embedding (for merge)
}

export type SplitReason =
  | 'HIGH_ENTROPY'                     // Uncertainty at decision point → explore both
  | 'COMPETING_BASINS'                 // Two basins nearly equal → follow both
  | 'CURIOSITY'                        // Sparse region → exploratory branch
  | 'CONTRADICTION'                    // Conflicting signals → resolve in parallel
  | 'DECOMPOSITION';                   // Complex query → subtask branches (BSM)

/**
 * The merged output of all branches.
 * This is the final "signal" after constructive/destructive interference.
 */
export interface MergedTrailOutput {
  // The fused result
  dominantBasinId: string;
  confidence: number;                  // Phase-weighted confidence
  coherence: number;                   // Kuramoto order parameter across branches

  // Contributing branches
  branches: Array<{
    branchId: string;
    weight: number;                    // How much this branch contributed [0, 1]
    phase: number;
    amplitude: number;
    dominantBasinId: string;
  }>;

  // Interference pattern
  constructiveInterference: number;    // How much branches reinforced each other [0, 1]
  destructiveInterference: number;     // How much branches canceled each other [0, 1]
  netSignalStrength: number;           // constructive - destructive

  // The full trail tree (for episodic memory)
  trailTree: TrailBranch[];

  // Did we have to kill branches?
  prunedBranches: number;
  mergedBranches: number;

  // Performance
  totalBranches: number;
  maxDepthReached: number;
  processingMs: number;
}


// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface BranchingConfig {
  // ── Branching Control ──────────────────────────────────────────────
  maxBranches: number;                 // Maximum simultaneous branches, default 5
  maxDepth: number;                    // Maximum tree depth, default 4
  branchEntropyThreshold: number;      // Entropy above this triggers split, default 0.6
  competingBasinDelta: number;         // Score delta below this = competing, default 0.05
  minBranchEnergy: number;             // Kill branch when energy drops below, default 0.1

  // ── Kuramoto Coupling ──────────────────────────────────────────────
  couplingStrength: number;            // κ: how strongly branches pull each other, default 0.3
  phaseEvolutionSteps: number;         // Euler steps per tick, default 10
  phaseTimestep: number;               // dt for Euler integration, default 0.05
  coherenceThreshold: number;          // r above this = branches agree, default 0.6
  decoherenceThreshold: number;        // r below this = kill weakest branch, default 0.25

  // ── Amplitude Control (frequency/amplitude from your message) ─────
  amplitudeDecay: number;              // Per step, default 0.98
  amplitudeBoostOnCoherence: number;   // Boost when coherent with neighbors, default 0.1
  minAmplitude: number;                // Below this = prune, default 0.05

  // ── Merge Control ──────────────────────────────────────────────────
  mergeSemanticThreshold: number;      // Cosine similarity above this → merge, default 0.85
  phaseAlignmentForMerge: number;      // |Δθ| below this → eligible for merge, default 0.3
  
  // ── Early Termination ──────────────────────────────────────────────
  earlyTerminationCoherence: number;   // r above this → stop branching, converged, default 0.9
  earlyTerminationTicks: number;       // Stable for this many ticks → done, default 3
}

const DEFAULT_CONFIG: BranchingConfig = {
  maxBranches: 5,
  maxDepth: 4,
  branchEntropyThreshold: 0.6,
  competingBasinDelta: 0.05,
  minBranchEnergy: 0.1,
  couplingStrength: 0.3,
  phaseEvolutionSteps: 10,
  phaseTimestep: 0.05,
  coherenceThreshold: 0.6,
  decoherenceThreshold: 0.25,
  amplitudeDecay: 0.98,
  amplitudeBoostOnCoherence: 0.1,
  minAmplitude: 0.05,
  mergeSemanticThreshold: 0.85,
  phaseAlignmentForMerge: 0.3,
  earlyTerminationCoherence: 0.9,
  earlyTerminationTicks: 3,
};


// ═══════════════════════════════════════════════════════════════════════════════
// MAIN CLASS
// ═══════════════════════════════════════════════════════════════════════════════

export class BranchingTrailEngine {
  private config: BranchingConfig;

  // Trail state
  private branches: Map<string, TrailBranch> = new Map();
  private branchCounter: number = 0;

  // Kuramoto state
  private globalOrderParameter: number = 1.0;  // starts coherent
  private stableCoherenceTicks: number = 0;

  // Stats
  private totalBranchesCreated: number = 0;
  private totalBranchesPruned: number = 0;
  private totalBranchesMerged: number = 0;

  // Callbacks
  public onBranchCreated?: (branch: TrailBranch, reason: SplitReason) => void;
  public onBranchPruned?: (branchId: string, reason: string) => void;
  public onBranchMerged?: (survivorId: string, absorbedId: string) => void;
  public onCoherenceUpdate?: (r: number, branchCount: number) => void;

  constructor(config?: Partial<BranchingConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // EXPLORE: Launch a branching trail from a starting point
  //
  // This is the main entry point. Given a starting basin and the
  // organism's routing function, it:
  //   1. Creates a root branch
  //   2. At each step, evaluates whether to branch or continue
  //   3. Evolves Kuramoto phases to maintain coherence
  //   4. Prunes incoherent branches
  //   5. Merges convergent branches
  //   6. Returns the phase-weighted merged output
  // ═════════════════════════════════════════════════════════════════════════

  public explore(
    startBasinId: string,
    startCoord: ManifoldCoordinate,
    maxSteps: number,
    // Callbacks to the organism
    getNextBasins: (basinId: string) => Array<{ id: string; score: number; coord: ManifoldCoordinate }>,
    computeEntropy: (basinScores: number[]) => number,
    getSemanticVector: (basinId: string) => number[],
  ): MergedTrailOutput {
    const startTime = Date.now();

    // Reset state
    this.branches.clear();
    this.branchCounter = 0;
    this.stableCoherenceTicks = 0;
    this.globalOrderParameter = 1.0;

    // Create root branch
    const root = this.createBranch(
      null, 0, startBasinId, startCoord,
      1.0, // full amplitude
      0,   // phase = 0 (reference)
      1.0, // natural frequency = 1 (baseline)
      1.0, // full energy
      'HIGH_ENTROPY', // root doesn't have a real reason
      getSemanticVector(startBasinId),
    );

    // ── Main exploration loop ────────────────────────────────────────
    for (let step = 0; step < maxSteps; step++) {
      const aliveBranches = this.getAliveBranches();
      if (aliveBranches.length === 0) break;

      // 1. ADVANCE each branch one step
      for (const branch of aliveBranches) {
        this.advanceBranch(branch, getNextBasins, computeEntropy, getSemanticVector);
      }

      // 2. EVALUATE branching conditions
      for (const branch of this.getAliveBranches()) {
        this.evaluateBranching(branch, getNextBasins, computeEntropy, getSemanticVector);
      }

      // 3. EVOLVE Kuramoto phases (coupling between branches)
      this.evolveKuramotoPhases();

      // 4. COMPUTE global order parameter
      this.globalOrderParameter = this.computeOrderParameter();
      this.onCoherenceUpdate?.(this.globalOrderParameter, this.getAliveBranches().length);

      // 5. PRUNE incoherent or exhausted branches
      this.pruneBranches();

      // 6. MERGE convergent branches
      this.mergeBranches(getSemanticVector);

      // 7. DECAY amplitudes ("use it or lose it" for branches)
      this.decayAmplitudes();

      // 8. CHECK early termination
      if (this.globalOrderParameter >= this.config.earlyTerminationCoherence) {
        this.stableCoherenceTicks++;
        if (this.stableCoherenceTicks >= this.config.earlyTerminationTicks) {
          break; // Converged — all branches agree. Stop exploring.
        }
      } else {
        this.stableCoherenceTicks = 0;
      }
    }

    // ── Merge all surviving branches into final output ───────────────
    return this.computeMergedOutput(startTime, getSemanticVector);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // BRANCH CREATION
  // ═════════════════════════════════════════════════════════════════════════

  private createBranch(
    parentId: string | null,
    depth: number,
    startBasinId: string,
    startCoord: ManifoldCoordinate,
    amplitude: number,
    phase: number,
    naturalFrequency: number,
    energy: number,
    reason: SplitReason,
    semanticVector: number[],
  ): TrailBranch {
    const branchId = `branch_${this.branchCounter++}`;

    const branch: TrailBranch = {
      branchId,
      parentBranchId: parentId,
      depth,
      basinSequence: [startBasinId],
      coordinateSequence: [startCoord],
      phase,
      naturalFrequency,
      amplitude,
      coherenceWithRoot: 1.0,
      entropy: 0,
      energy,
      alive: true,
      signal: {
        dominantBasinId: startBasinId,
        confidence: amplitude,
        novelty: 0,
        semanticVector,
      },
      createdAt: Date.now(),
      splitReason: reason,
    };

    this.branches.set(branchId, branch);
    this.totalBranchesCreated++;
    this.onBranchCreated?.(branch, reason);

    return branch;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // BRANCH ADVANCEMENT
  // Each branch takes one step deeper into the manifold.
  // ═════════════════════════════════════════════════════════════════════════

  private advanceBranch(
    branch: TrailBranch,
    getNextBasins: (basinId: string) => Array<{ id: string; score: number; coord: ManifoldCoordinate }>,
    computeEntropy: (scores: number[]) => number,
    getSemanticVector: (basinId: string) => number[],
  ): void {
    const currentBasin = branch.basinSequence[branch.basinSequence.length - 1];
    const candidates = getNextBasins(currentBasin);

    if (candidates.length === 0) {
      branch.alive = false;
      branch.energy = 0;
      return;
    }

    // Pick the best candidate (weighted by amplitude — stronger branches are more decisive)
    const scores = candidates.map(c => c.score);
    branch.entropy = computeEntropy(scores);

    // Select: highest score, but avoid revisiting
    const visited = new Set(branch.basinSequence);
    const unvisited = candidates.filter(c => !visited.has(c.id));

    if (unvisited.length === 0) {
      // Dead end — all neighbors visited
      branch.energy *= 0.5;
      return;
    }

    const next = unvisited[0]; // highest scored unvisited

    // Advance
    branch.basinSequence.push(next.id);
    branch.coordinateSequence.push(next.coord);
    branch.energy -= 0.1; // exploration costs energy

    // Update signal
    branch.signal = {
      dominantBasinId: next.id,
      confidence: next.score * branch.amplitude,
      novelty: this.computeNovelty(next.id),
      semanticVector: getSemanticVector(next.id),
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // BRANCHING EVALUATION
  // Should this branch split? If so, what kind of split?
  // ═════════════════════════════════════════════════════════════════════════

  private evaluateBranching(
    branch: TrailBranch,
    getNextBasins: (basinId: string) => Array<{ id: string; score: number; coord: ManifoldCoordinate }>,
    computeEntropy: (scores: number[]) => number,
    getSemanticVector: (basinId: string) => number[],
  ): void {
    // Don't branch if we're at max
    if (this.getAliveBranches().length >= this.config.maxBranches) return;
    if (branch.depth >= this.config.maxDepth) return;
    if (branch.energy < this.config.minBranchEnergy * 2) return; // need energy for child

    const currentBasin = branch.basinSequence[branch.basinSequence.length - 1];
    const candidates = getNextBasins(currentBasin);
    if (candidates.length < 2) return;

    const scores = candidates.map(c => c.score);
    const entropy = computeEntropy(scores);

    // ── AB-MCTS: Branch on high entropy (uncertainty) ────────────────
    if (entropy > this.config.branchEntropyThreshold) {
      // High uncertainty → explore both top candidates
      const second = candidates[1];
      const childEnergy = branch.energy * 0.4;
      branch.energy *= 0.6;

      // Child gets a different initial phase (π/4 offset)
      const childPhase = branch.phase + Math.PI / 4;
      // Child frequency determined by its activation score
      const childFreq = 0.8 + second.score * 0.4;

      this.createBranch(
        branch.branchId,
        branch.depth + 1,
        second.id,
        second.coord,
        branch.amplitude * 0.7, // child starts at 70% parent amplitude
        childPhase,
        childFreq,
        childEnergy,
        'HIGH_ENTROPY',
        getSemanticVector(second.id),
      );
      return;
    }

    // ── CiT: Branch on competing basins (close scores) ───────────────
    if (candidates.length >= 2) {
      const delta = candidates[0].score - candidates[1].score;
      if (delta < this.config.competingBasinDelta) {
        // Near-tie → follow both
        const second = candidates[1];
        const childEnergy = branch.energy * 0.5;
        branch.energy *= 0.5;

        // Competing branches start at opposite phases (π offset)
        // This means they'll FIGHT unless they converge semantically
        const childPhase = branch.phase + Math.PI;
        const childFreq = 0.8 + second.score * 0.4;

        this.createBranch(
          branch.branchId,
          branch.depth + 1,
          second.id,
          second.coord,
          branch.amplitude * 0.8, // competing branch nearly as strong
          childPhase,
          childFreq,
          childEnergy,
          'COMPETING_BASINS',
          getSemanticVector(second.id),
        );
        return;
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // KURAMOTO PHASE EVOLUTION
  // This is where coherence is maintained (or lost).
  //
  // Each branch has phase θ and frequency ω.
  // The coupling equation:
  //   dθ_j/dt = ω_j + (κ/N) Σ_k A_k · sin(θ_k - θ_j)
  //
  // KEY: coupling is weighted by AMPLITUDE (A_k).
  // Stronger branches pull others more than weaker branches.
  // This means the dominant signal naturally entrains the rest.
  // ═════════════════════════════════════════════════════════════════════════

  private evolveKuramotoPhases(): void {
    const alive = this.getAliveBranches();
    if (alive.length < 2) return;

    const N = alive.length;
    const κ = this.config.couplingStrength;
    const dt = this.config.phaseTimestep;
    const steps = this.config.phaseEvolutionSteps;

    for (let step = 0; step < steps; step++) {
      const phases = alive.map(b => b.phase);
      const amplitudes = alive.map(b => b.amplitude);
      const frequencies = alive.map(b => b.naturalFrequency);

      const newPhases = phases.map((θ_j, j) => {
        // Amplitude-weighted coupling
        let coupling = 0;
        let totalWeight = 0;
        for (let k = 0; k < N; k++) {
          if (k === j) continue;
          coupling += amplitudes[k] * Math.sin(phases[k] - θ_j);
          totalWeight += amplitudes[k];
        }
        if (totalWeight > 0) coupling /= totalWeight;
        coupling *= κ;

        // Phase evolution
        const dθ = frequencies[j] + coupling;
        return (θ_j + dθ * dt) % (2 * Math.PI);
      });

      // Apply new phases
      alive.forEach((branch, i) => {
        branch.phase = newPhases[i];
      });
    }

    // Update coherence-with-root for each branch
    const root = alive.find(b => b.parentBranchId === null);
    if (root) {
      for (const branch of alive) {
        const phaseDiff = Math.abs(branch.phase - root.phase);
        const normalizedDiff = Math.min(phaseDiff, 2 * Math.PI - phaseDiff) / Math.PI;
        branch.coherenceWithRoot = 1 - normalizedDiff; // 1 = perfect alignment, 0 = anti-phase
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // ORDER PARAMETER (r)
  // The collective coherence of all branches.
  //
  //   r · e^(iψ) = (1/N) Σ A_j · e^(iθ_j)
  //
  // Amplitude-weighted so stronger branches matter more.
  // r ≈ 1: all branches in phase → constructive interference
  // r ≈ 0: branches scattered → destructive interference
  // ═════════════════════════════════════════════════════════════════════════

  private computeOrderParameter(): number {
    const alive = this.getAliveBranches();
    if (alive.length === 0) return 0;
    if (alive.length === 1) return 1;

    let realSum = 0;
    let imagSum = 0;
    let totalAmplitude = 0;

    for (const branch of alive) {
      realSum += branch.amplitude * Math.cos(branch.phase);
      imagSum += branch.amplitude * Math.sin(branch.phase);
      totalAmplitude += branch.amplitude;
    }

    if (totalAmplitude === 0) return 0;

    realSum /= totalAmplitude;
    imagSum /= totalAmplitude;

    return Math.sqrt(realSum * realSum + imagSum * imagSum);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRUNING
  // Kill branches that are:
  //   - Out of energy
  //   - Incoherent (anti-phase with the group)
  //   - Below amplitude threshold
  // ═════════════════════════════════════════════════════════════════════════

  private pruneBranches(): void {
    const alive = this.getAliveBranches();

    // If overall coherence is too low, kill the weakest branch
    if (this.globalOrderParameter < this.config.decoherenceThreshold && alive.length > 1) {
      // Find the branch most out of phase with the group mean
      let worstBranch: TrailBranch | null = null;
      let worstCoherence = Infinity;

      for (const branch of alive) {
        if (branch.parentBranchId === null) continue; // never prune root
        if (branch.coherenceWithRoot < worstCoherence) {
          worstCoherence = branch.coherenceWithRoot;
          worstBranch = branch;
        }
      }

      if (worstBranch) {
        worstBranch.alive = false;
        this.totalBranchesPruned++;
        this.onBranchPruned?.(worstBranch.branchId, `Decoherence: r=${this.globalOrderParameter.toFixed(3)}, branch coherence=${worstCoherence.toFixed(3)}`);
      }
    }

    // Prune exhausted or faded branches
    for (const branch of alive) {
      if (branch.parentBranchId === null) continue; // protect root

      if (branch.energy < this.config.minBranchEnergy) {
        branch.alive = false;
        this.totalBranchesPruned++;
        this.onBranchPruned?.(branch.branchId, `Energy exhausted: ${branch.energy.toFixed(3)}`);
      }

      if (branch.amplitude < this.config.minAmplitude) {
        branch.alive = false;
        this.totalBranchesPruned++;
        this.onBranchPruned?.(branch.branchId, `Amplitude faded: ${branch.amplitude.toFixed(3)}`);
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // MERGING
  // Two branches that converge semantically AND are phase-aligned
  // should become one stronger branch.
  //
  // Merger = constructive interference: amplitudes add.
  // ═════════════════════════════════════════════════════════════════════════

  private mergeBranches(
    getSemanticVector: (basinId: string) => number[],
  ): void {
    const alive = this.getAliveBranches();
    if (alive.length < 2) return;

    // Check all pairs
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        if (!a.alive || !b.alive) continue;

        // Phase alignment check
        const phaseDiff = Math.abs(a.phase - b.phase);
        const normalizedPhaseDiff = Math.min(phaseDiff, 2 * Math.PI - phaseDiff);
        if (normalizedPhaseDiff > this.config.phaseAlignmentForMerge) continue;

        // Semantic similarity check
        const similarity = this.cosineSimilarity(a.signal.semanticVector, b.signal.semanticVector);
        if (similarity < this.config.mergeSemanticThreshold) continue;

        // MERGE: absorb weaker into stronger
        const [survivor, absorbed] = a.amplitude >= b.amplitude ? [a, b] : [b, a];

        // Constructive interference: amplitudes combine (but don't exceed 1)
        survivor.amplitude = Math.min(1.0, survivor.amplitude + absorbed.amplitude * 0.5);
        survivor.energy += absorbed.energy * 0.5;

        // Average the phases (they're already close)
        survivor.phase = (survivor.phase + absorbed.phase) / 2;

        // Append absorbed path to survivor's history
        for (const basinId of absorbed.basinSequence) {
          if (!survivor.basinSequence.includes(basinId)) {
            survivor.basinSequence.push(basinId);
          }
        }

        absorbed.alive = false;
        this.totalBranchesMerged++;
        this.onBranchMerged?.(survivor.branchId, absorbed.branchId);

        return; // One merge per tick (prevent cascade)
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // AMPLITUDE DECAY
  // Branches lose signal strength over time.
  // But coherent branches get a boost (positive feedback).
  // ═════════════════════════════════════════════════════════════════════════

  private decayAmplitudes(): void {
    for (const branch of this.getAliveBranches()) {
      // Base decay
      branch.amplitude *= this.config.amplitudeDecay;

      // Coherence boost: branches aligned with the group get stronger
      if (branch.coherenceWithRoot > 0.8) {
        branch.amplitude = Math.min(1.0, branch.amplitude + this.config.amplitudeBoostOnCoherence);
      }
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // FINAL MERGE: Phase-Weighted Recombination
  //
  // All surviving branches contribute to the final output.
  // Weight = amplitude × coherence.
  // This is constructive interference:
  //   Branches that agree (in phase) reinforce each other.
  //   Branches that disagree (anti-phase) cancel out.
  // ═════════════════════════════════════════════════════════════════════════

  private computeMergedOutput(
    startTime: number,
    getSemanticVector: (basinId: string) => number[],
  ): MergedTrailOutput {
    const alive = this.getAliveBranches();
    const allBranches = Array.from(this.branches.values());

    if (alive.length === 0) {
      // All branches died — return empty
      return {
        dominantBasinId: 'NONE',
        confidence: 0,
        coherence: 0,
        branches: [],
        constructiveInterference: 0,
        destructiveInterference: 0,
        netSignalStrength: 0,
        trailTree: allBranches,
        prunedBranches: this.totalBranchesPruned,
        mergedBranches: this.totalBranchesMerged,
        totalBranches: this.totalBranchesCreated,
        maxDepthReached: Math.max(...allBranches.map(b => b.depth), 0),
        processingMs: Date.now() - startTime,
      };
    }

    // Phase-weighted vote: each branch votes for its dominant basin
    // Weight = amplitude × coherenceWithRoot
    const votes: Map<string, number> = new Map();
    let totalWeight = 0;

    for (const branch of alive) {
      const weight = branch.amplitude * Math.max(0, branch.coherenceWithRoot);
      votes.set(
        branch.signal.dominantBasinId,
        (votes.get(branch.signal.dominantBasinId) || 0) + weight,
      );
      totalWeight += weight;
    }

    // Winner = highest weighted vote
    let dominantBasinId = 'NONE';
    let maxVote = 0;
    for (const [basinId, vote] of votes.entries()) {
      if (vote > maxVote) {
        maxVote = vote;
        dominantBasinId = basinId;
      }
    }

    const confidence = totalWeight > 0 ? maxVote / totalWeight : 0;

    // Compute interference pattern
    // Constructive: branches pointing same direction (small phase diff)
    // Destructive: branches pointing opposite (large phase diff)
    let constructive = 0;
    let destructive = 0;
    let pairCount = 0;

    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const phaseDiff = Math.abs(alive[i].phase - alive[j].phase);
        const normalized = Math.min(phaseDiff, 2 * Math.PI - phaseDiff) / Math.PI;
        // normalized: 0 = in phase, 1 = anti-phase

        const interferenceMag = alive[i].amplitude * alive[j].amplitude;
        constructive += interferenceMag * (1 - normalized);
        destructive += interferenceMag * normalized;
        pairCount++;
      }
    }

    if (pairCount > 0) {
      constructive /= pairCount;
      destructive /= pairCount;
    }

    return {
      dominantBasinId,
      confidence,
      coherence: this.globalOrderParameter,
      branches: alive.map(b => ({
        branchId: b.branchId,
        weight: (b.amplitude * Math.max(0, b.coherenceWithRoot)) / totalWeight,
        phase: b.phase,
        amplitude: b.amplitude,
        dominantBasinId: b.signal.dominantBasinId,
      })),
      constructiveInterference: constructive,
      destructiveInterference: destructive,
      netSignalStrength: constructive - destructive,
      trailTree: allBranches,
      prunedBranches: this.totalBranchesPruned,
      mergedBranches: this.totalBranchesMerged,
      totalBranches: this.totalBranchesCreated,
      maxDepthReached: Math.max(...allBranches.map(b => b.depth), 0),
      processingMs: Date.now() - startTime,
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // UTILITIES
  // ═════════════════════════════════════════════════════════════════════════

  private getAliveBranches(): TrailBranch[] {
    return Array.from(this.branches.values()).filter(b => b.alive);
  }

  private computeNovelty(basinId: string): number {
    // How many branches have NOT visited this basin?
    const alive = this.getAliveBranches();
    if (alive.length === 0) return 1;

    let notVisited = 0;
    for (const branch of alive) {
      if (!branch.basinSequence.includes(basinId)) notVisited++;
    }
    return notVisited / alive.length;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length === 0 || b.length === 0) return 0;
    const minLen = Math.min(a.length, b.length);

    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < minLen; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }

    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom > 0 ? dot / denom : 0;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    aliveBranches: number;
    totalCreated: number;
    totalPruned: number;
    totalMerged: number;
    globalCoherence: number;
    averageAmplitude: number;
    averageDepth: number;
    branchDetails: Array<{
      id: string;
      depth: number;
      phase: number;
      amplitude: number;
      coherence: number;
      energy: number;
      dominantBasin: string;
      pathLength: number;
    }>;
  } {
    const alive = this.getAliveBranches();

    return {
      aliveBranches: alive.length,
      totalCreated: this.totalBranchesCreated,
      totalPruned: this.totalBranchesPruned,
      totalMerged: this.totalBranchesMerged,
      globalCoherence: this.globalOrderParameter,
      averageAmplitude: alive.length > 0
        ? alive.reduce((sum, b) => sum + b.amplitude, 0) / alive.length
        : 0,
      averageDepth: alive.length > 0
        ? alive.reduce((sum, b) => sum + b.depth, 0) / alive.length
        : 0,
      branchDetails: alive.map(b => ({
        id: b.branchId,
        depth: b.depth,
        phase: b.phase,
        amplitude: b.amplitude,
        coherence: b.coherenceWithRoot,
        energy: b.energy,
        dominantBasin: b.signal.dominantBasinId,
        pathLength: b.basinSequence.length,
      })),
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// Replace the single-path followAssociativeTrail() with:
//
//   const branchEngine = new BranchingTrailEngine({
//     maxBranches: 5,              // max 5 simultaneous paths
//     couplingStrength: 0.3,       // moderate coupling
//     coherenceThreshold: 0.6,     // branches should mostly agree
//     decoherenceThreshold: 0.25,  // kill outlier branches below this
//   });
//
//   const result = branchEngine.explore(
//     startBasinId,
//     startCoord,
//     10,  // max 10 steps
//     // getNextBasins: return associated basins from the graph
//     (basinId) => intraLearning.getAssociatedBasins(basinId).map(id => ({
//       id,
//       score: getEdgeWeight(basinId, id),
//       coord: getBasinCoord(id),
//     })),
//     // computeEntropy: Shannon entropy of score distribution
//     (scores) => {
//       const total = scores.reduce((s, v) => s + v, 0);
//       if (total === 0) return 1;
//       const probs = scores.map(s => s / total);
//       return -probs.reduce((h, p) => p > 0 ? h + p * Math.log2(p) : h, 0);
//     },
//     // getSemanticVector: reduced embedding for similarity
//     (basinId) => getBasinEmbedding(basinId),
//   );
//
//   // result.dominantBasinId = winner across all branches
//   // result.confidence = phase-weighted confidence
//   // result.coherence = Kuramoto r (did branches agree?)
//   // result.constructiveInterference = how much branches reinforced
//   // result.destructiveInterference = how much branches canceled
//   // result.netSignalStrength = net (constructive - destructive)
//   // result.trailTree = full branch history (for episodic memory)
//
// Wire to DMN:
//   When DMN generates a thought → branchEngine.explore() instead of
//   single-path walk. The organism now thinks in parallel but
//   converges through Kuramoto coupling.
//
// Wire to Reflective Loop:
//   The MergedTrailOutput IS the ReasoningTrace's basin activations.
//   Pass result.trailTree to the Reflector for second-order analysis.
//
// Wire to Intra-System Learning:
//   All branches' basin sequences feed strengthenAssociation().
//   Merged branches get extra Hebbian reward (convergence = good).
//   Pruned branches get negative signal (incoherence = bad).
//
// ═══════════════════════════════════════════════════════════════════════════════
