/**
 * TRAJECTORY BUFFER — BioLLM Working Memory
 * ==========================================
 *
 * The missing piece between reflexive and deliberative cognition.
 *
 * Traditional LLMs hold attention state in KV-cache.
 * BioLLM holds trajectory state — where the system was vibrating,
 * where both perspectives landed, and how much tension remains unresolved.
 *
 * This is not episodic memory (what happened).
 * This is not semantic memory (what things mean).
 * This is DYNAMIC memory — the shape of unfinished thinking.
 *
 * Architecture:
 *   Query arrives → buffer provides context (previous thought still warm)
 *     → REASONER at (u,v,w) + buffer bias
 *     → REFLECTOR at (1-u, 1-v, 1-w) + mirror bias
 *     → Orbital dynamics with initial velocity from buffer
 *     → Basin resolution (or deliberate NON-resolution)
 *     → Update buffer: new landings, new tension, reset decay
 *     → Kuramoto sync maintains coherence across ticks
 *     → Buffer decays if unreinforced
 *
 * @author TGA1
 * @system BioLLM Cognitive Architecture
 * @layer Working Memory / Global Workspace
 */

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

export interface BabelCoordinate {
  u: number; // 0-255: Abstract ↔ Concrete
  v: number; // 0-255: Emotional ↔ Logical
  w: number; // 0-255: Ephemeral ↔ Eternal
}

export interface BabelVector {
  du: number;
  dv: number;
  dw: number;
}

/**
 * A basin candidate that almost won during collapse.
 * These are the "unfinished thoughts" — the roads not taken
 * that still exert influence on the next query.
 */
export interface UnresolvedCandidate {
  basinId: string;
  center: BabelCoordinate;
  distance: number;        // How far the trajectory was from capture
  alignmentScore: number;  // How well it matched semantically
  perspective: 'REASONER' | 'REFLECTOR' | 'BOTH';
  tickRecorded: number;
}

/**
 * Kuramoto oscillator state for a single basin.
 * Phase synchronization between basins IS the mechanism
 * for "holding a thought" — co-activated basins maintain
 * coherent representation across ticks.
 */
export interface KuramotoOscillator {
  basinId: string;
  phase: number;           // Current phase angle [0, 2π)
  naturalFrequency: number; // ω_i — intrinsic oscillation rate
  amplitude: number;        // Activation strength [0, 1]
  lastCoupled: number;      // Tick when last coupled to another oscillator
}

/**
 * The Trajectory Buffer itself.
 * This is BioLLM's working memory — the global workspace
 * where the current thought is held until resolved or displaced.
 */
export interface TrajectoryState {
  // ── Dual trajectory landings ──
  reasonerLanding: BabelCoordinate | null;
  reflectorLanding: BabelCoordinate | null;

  // ── Mirror geometry ──
  intersection: BabelCoordinate | null;  // Where both perspectives agree (midpoint of convergence)
  divergenceAxis: BabelVector | null;    // Direction of maximum disagreement

  // ── Tension metrics ──
  activeTension: number;       // JSD between REASONER and REFLECTOR distributions [0, 1]
  tensionHistory: number[];    // Rolling window of JSD values (last N queries)
  tensionTrend: 'RISING' | 'FALLING' | 'STABLE' | 'OSCILLATING';

  // ── Unresolved candidates ──
  unresolvedCandidates: UnresolvedCandidate[];

  // ── Velocity state (conversational inertia) ──
  currentVelocity: BabelVector;
  velocityMagnitude: number;

  // ── Temporal persistence ──
  ticksHeld: number;          // How long this thought has been active
  tickCreated: number;        // When this thought was born
  lastReinforced: number;     // Last tick where a query touched this thought
  decayRate: number;          // How fast the thought fades

  // ── Winning basin (if resolved) ──
  resolvedBasinId: string | null;
  resolutionPolicy: 'SSOT' | 'INFORMATIONAL' | 'PHATIC' | 'REFERENCE' | null;

  // ── Phase coherence ──
  activeSynchrony: number;    // Kuramoto order parameter r ∈ [0, 1]
  synchronizedBasins: string[]; // Which basins are currently phase-locked
}

/**
 * Configuration for buffer behavior.
 * These are the "physics constants" of working memory.
 */
export interface TrajectoryBufferConfig {
  maxUnresolved: number;        // Max candidates to hold (working memory capacity)
  decayBaseRate: number;        // Base decay per tick when unreinforced
  reinforcementBoost: number;   // How much a related query extends the thought
  tensionHistoryLength: number; // Rolling window size for JSD history
  flushThreshold: number;       // Tension level that forces a new thought
  kuramotoCoupling: number;     // K — global coupling strength for phase sync
  kuramotoDamping: number;      // How fast desynchronized oscillators lose amplitude
  velocityInheritance: number;  // How much previous velocity carries to next query [0, 1]
  proximityBonusRadius: number; // Distance within which unresolved candidates get a bonus
  proximityBonusStrength: number; // Strength of the proximity bonus
}

const DEFAULT_CONFIG: TrajectoryBufferConfig = {
  maxUnresolved: 7,              // Miller's number: 7 ± 2
  decayBaseRate: 0.05,           // Lose 5% per tick when unreinforced
  reinforcementBoost: 0.3,      // Related query restores 30% of decay
  tensionHistoryLength: 10,     // Track last 10 JSD values
  flushThreshold: 0.85,         // Very high tension = new thought (displacement)
  kuramotoCoupling: 0.3,        // Moderate coupling — not too rigid
  kuramotoDamping: 0.1,         // Slow desynchronization
  velocityInheritance: 0.4,     // 40% of previous velocity carries over
  proximityBonusRadius: 30,     // 30 units in Babel space
  proximityBonusStrength: 0.15, // 15% scoring bonus for near-miss candidates
};


// ─────────────────────────────────────────────
// KURAMOTO SYNCHRONIZATION ENGINE
// ─────────────────────────────────────────────

/**
 * Implements Kuramoto phase synchronization for basin co-activation.
 *
 * The Kuramoto model:
 *   dθ_i/dt = ω_i + (K/N) Σ sin(θ_j - θ_i)
 *
 * When basins synchronize (phases align), they represent a coherent thought.
 * When they desynchronize, the thought dissolves.
 *
 * The ORDER PARAMETER r measures global coherence:
 *   r = (1/N) |Σ e^(iθ_j)|
 *   r = 1 → perfect synchrony (thought firmly held)
 *   r = 0 → complete incoherence (thought dissolved)
 */
export class KuramotoSyncEngine {
  private oscillators: Map<string, KuramotoOscillator> = new Map();
  private coupling: number;
  private damping: number;

  constructor(coupling: number = 0.3, damping: number = 0.1) {
    this.coupling = coupling;
    this.damping = damping;
  }

  /**
   * Register a basin as an active oscillator in the working memory.
   * Called when a basin is activated by REASONER or REFLECTOR.
   */
  activate(basinId: string, naturalFrequency?: number, initialPhase?: number): void {
    const existing = this.oscillators.get(basinId);

    if (existing) {
      // Reinforce: boost amplitude, don't reset phase
      existing.amplitude = Math.min(1.0, existing.amplitude + 0.3);
      existing.lastCoupled = Date.now();
    } else {
      // New oscillator
      this.oscillators.set(basinId, {
        basinId,
        phase: initialPhase ?? Math.random() * 2 * Math.PI,
        naturalFrequency: naturalFrequency ?? 0.5 + Math.random() * 0.5, // 0.5-1.0 Hz
        amplitude: 0.7, // Start strong
        lastCoupled: Date.now(),
      });
    }
  }

  /**
   * Deactivate a basin oscillator.
   * Called when a thought is flushed or a basin falls out of working memory.
   */
  deactivate(basinId: string): void {
    this.oscillators.delete(basinId);
  }

  /**
   * Advance the Kuramoto system by one tick.
   *
   * Each oscillator:
   *   1. Advances by its natural frequency
   *   2. Gets pulled toward other oscillators (coupling)
   *   3. Loses amplitude if not recently reinforced (damping)
   *
   * @param dt — time step (typically 1 tick)
   * @returns Order parameter r ∈ [0, 1]
   */
  tick(dt: number = 1.0): number {
    const oscillatorList = Array.from(this.oscillators.values());
    const N = oscillatorList.length;

    if (N === 0) return 0;
    if (N === 1) return oscillatorList[0].amplitude;

    // Phase updates
    const phaseDeltas = new Map<string, number>();

    for (const osc of oscillatorList) {
      // Natural frequency contribution
      let dTheta = osc.naturalFrequency * dt;

      // Coupling: pull toward mean phase
      for (const other of oscillatorList) {
        if (other.basinId === osc.basinId) continue;
        dTheta += (this.coupling / N) * Math.sin(other.phase - osc.phase) * dt;
      }

      phaseDeltas.set(osc.basinId, dTheta);
    }

    // Apply phase updates and damping
    for (const osc of oscillatorList) {
      const delta = phaseDeltas.get(osc.basinId) || 0;
      osc.phase = (osc.phase + delta) % (2 * Math.PI);

      // Amplitude damping: unreinforced oscillators fade
      osc.amplitude *= (1 - this.damping * dt);

      // Remove dead oscillators
      if (osc.amplitude < 0.01) {
        this.oscillators.delete(osc.basinId);
      }
    }

    // Compute order parameter r = |1/N Σ e^(iθ)|
    return this.computeOrderParameter();
  }

  /**
   * Compute the Kuramoto order parameter r.
   * r → 1: perfect phase synchrony (coherent thought)
   * r → 0: complete incoherence (thought dissolving)
   */
  computeOrderParameter(): number {
    const oscillatorList = Array.from(this.oscillators.values());
    const N = oscillatorList.length;
    if (N === 0) return 0;

    let realSum = 0;
    let imagSum = 0;

    for (const osc of oscillatorList) {
      // Weight by amplitude: stronger activations count more
      realSum += osc.amplitude * Math.cos(osc.phase);
      imagSum += osc.amplitude * Math.sin(osc.phase);
    }

    return Math.sqrt(realSum ** 2 + imagSum ** 2) / N;
  }

  /**
   * Get the IDs of basins that are currently phase-synchronized.
   * Two oscillators are "synchronized" if their phase difference < π/4.
   */
  getSynchronizedBasins(): string[] {
    const oscillatorList = Array.from(this.oscillators.values())
      .filter(o => o.amplitude > 0.1); // Only consider active oscillators

    if (oscillatorList.length < 2) {
      return oscillatorList.map(o => o.basinId);
    }

    // Find the dominant phase (phase with most weight)
    const meanPhase = Math.atan2(
      oscillatorList.reduce((s, o) => s + o.amplitude * Math.sin(o.phase), 0),
      oscillatorList.reduce((s, o) => s + o.amplitude * Math.cos(o.phase), 0),
    );

    // Basins within π/4 of the mean phase are "synchronized"
    return oscillatorList
      .filter(o => {
        let diff = Math.abs(o.phase - meanPhase);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        return diff < Math.PI / 4;
      })
      .map(o => o.basinId);
  }

  /**
   * Get the current state of all oscillators for diagnostics.
   */
  getState(): Map<string, KuramotoOscillator> {
    return new Map(this.oscillators);
  }

  /**
   * Clear all oscillators. Used when a thought is completely displaced.
   */
  flush(): void {
    this.oscillators.clear();
  }

  /**
   * Get the number of active oscillators.
   */
  get activeCount(): number {
    return this.oscillators.size;
  }
}


// ─────────────────────────────────────────────
// TRAJECTORY BUFFER — THE WORKING MEMORY
// ─────────────────────────────────────────────

/**
 * The Trajectory Buffer is BioLLM's global workspace.
 *
 * It holds the current "thought" — not as content, but as geometry:
 * - Where did the REASONER land?
 * - Where did the REFLECTOR land?
 * - How much tension exists between them?
 * - Which basins almost captured the query?
 * - What velocity should the next query inherit?
 *
 * The thought persists across ticks but decays without reinforcement.
 * When a new query arrives, it enters a WARM manifold — not a cold one.
 *
 * This is the piece that turns query-response into deliberation.
 */
export class TrajectoryBuffer {
  private state: TrajectoryState;
  private config: TrajectoryBufferConfig;
  private kuramotoEngine: KuramotoSyncEngine;
  private currentTick: number = 0;

  constructor(config: Partial<TrajectoryBufferConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.kuramotoEngine = new KuramotoSyncEngine(
      this.config.kuramotoCoupling,
      this.config.kuramotoDamping,
    );
    this.state = this.createEmptyState();
  }

  // ── CORE API ──────────────────────────────

  /**
   * Record the result of a dual-trajectory collapse.
   *
   * Called after REASONER and REFLECTOR have both processed a query.
   * This is the "write" to working memory.
   *
   * @param reasonerLanding  Where the REASONER's trajectory ended
   * @param reflectorLanding Where the REFLECTOR's trajectory ended
   * @param jsd             Jensen-Shannon Divergence between their distributions
   * @param candidates      All basins that were within capture range
   * @param winnerId        The basin that actually won (null if no capture)
   * @param policy          How the response was generated
   * @param tick            Current global tick
   */
  record(
    reasonerLanding: BabelCoordinate,
    reflectorLanding: BabelCoordinate,
    jsd: number,
    candidates: UnresolvedCandidate[],
    winnerId: string | null,
    policy: 'SSOT' | 'INFORMATIONAL' | 'PHATIC' | 'REFERENCE',
    tick: number,
  ): void {
    this.currentTick = tick;

    // ── Should we flush or accumulate? ──
    const shouldFlush = this.shouldDisplaceThought(jsd, reasonerLanding);

    if (shouldFlush) {
      this.flush(tick);
    }

    // ── Update trajectory landings ──
    this.state.reasonerLanding = reasonerLanding;
    this.state.reflectorLanding = reflectorLanding;

    // ── Compute intersection (where both agree) ──
    this.state.intersection = midpoint(reasonerLanding, reflectorLanding);

    // ── Compute divergence axis (direction of maximum disagreement) ──
    this.state.divergenceAxis = {
      du: reflectorLanding.u - reasonerLanding.u,
      dv: reflectorLanding.v - reasonerLanding.v,
      dw: reflectorLanding.w - reasonerLanding.w,
    };

    // ── Update tension ──
    this.state.activeTension = jsd;
    this.state.tensionHistory.push(jsd);
    if (this.state.tensionHistory.length > this.config.tensionHistoryLength) {
      this.state.tensionHistory.shift();
    }
    this.state.tensionTrend = this.computeTensionTrend();

    // ── Update unresolved candidates ──
    // Remove the winner from candidates, keep the rest as "roads not taken"
    const unresolved = candidates
      .filter(c => c.basinId !== winnerId)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, this.config.maxUnresolved);

    // Merge with existing unresolved, preferring newer entries
    this.state.unresolvedCandidates = this.mergeUnresolved(
      this.state.unresolvedCandidates,
      unresolved,
    );

    // ── Compute velocity for next query ──
    if (this.state.currentVelocity.du === 0 &&
        this.state.currentVelocity.dv === 0 &&
        this.state.currentVelocity.dw === 0) {
      // First query: no inherited velocity
      this.state.currentVelocity = { du: 0, dv: 0, dw: 0 };
    } else {
      // Inherit velocity with decay
      const inherit = this.config.velocityInheritance;
      const prevLanding = this.state.reasonerLanding;
      if (prevLanding) {
        this.state.currentVelocity = {
          du: (reasonerLanding.u - prevLanding.u) * inherit,
          dv: (reasonerLanding.v - prevLanding.v) * inherit,
          dw: (reasonerLanding.w - prevLanding.w) * inherit,
        };
      }
    }
    this.state.velocityMagnitude = vectorMagnitude(this.state.currentVelocity);

    // ── Update temporal state ──
    if (this.state.tickCreated === 0) {
      this.state.tickCreated = tick;
    }
    this.state.ticksHeld = tick - this.state.tickCreated;
    this.state.lastReinforced = tick;

    // ── Update resolution ──
    this.state.resolvedBasinId = winnerId;
    this.state.resolutionPolicy = policy;

    // ── Update Kuramoto oscillators ──
    // Activate oscillators for all candidates + winner
    for (const candidate of candidates) {
      this.kuramotoEngine.activate(candidate.basinId);
    }
    if (winnerId) {
      this.kuramotoEngine.activate(winnerId); // Double-activate winner for stronger signal
    }

    // Tick the Kuramoto engine
    this.state.activeSynchrony = this.kuramotoEngine.tick();
    this.state.synchronizedBasins = this.kuramotoEngine.getSynchronizedBasins();
  }

  /**
   * Get the context bias for the next query.
   *
   * Called before REASONER and REFLECTOR process a new query.
   * Returns the "warmth" of the manifold — the residual state
   * from the previous thought.
   *
   * This is the "read" from working memory.
   */
  getContextBias(currentTick: number): ContextBias {
    this.currentTick = currentTick;

    // Apply decay
    this.applyDecay(currentTick);

    // Tick Kuramoto to advance phase synchronization
    this.state.activeSynchrony = this.kuramotoEngine.tick();
    this.state.synchronizedBasins = this.kuramotoEngine.getSynchronizedBasins();

    // Compute the warmth of the buffer (0 = cold, 1 = hot)
    const warmth = this.computeWarmth();

    // If buffer is cold, return no bias
    if (warmth < 0.05) {
      return {
        hasContext: false,
        velocity: { du: 0, dv: 0, dw: 0 },
        proximityBonuses: [],
        tensionBias: 0,
        warmth: 0,
        synchrony: 0,
        synchronizedBasins: [],
        previousIntersection: null,
        divergenceHint: null,
      };
    }

    // Build proximity bonuses for unresolved candidates
    const proximityBonuses = this.state.unresolvedCandidates
      .filter(c => {
        // Only candidates from recent ticks
        const age = currentTick - c.tickRecorded;
        return age < 50; // ~50 ticks of relevance
      })
      .map(c => ({
        basinId: c.basinId,
        center: c.center,
        bonus: this.config.proximityBonusStrength * (1 - c.distance / this.config.proximityBonusRadius),
        perspective: c.perspective,
      }))
      .filter(b => b.bonus > 0);

    return {
      hasContext: true,
      velocity: {
        du: this.state.currentVelocity.du * warmth,
        dv: this.state.currentVelocity.dv * warmth,
        dw: this.state.currentVelocity.dw * warmth,
      },
      proximityBonuses,
      tensionBias: this.state.activeTension * warmth,
      warmth,
      synchrony: this.state.activeSynchrony,
      synchronizedBasins: [...this.state.synchronizedBasins],
      previousIntersection: this.state.intersection,
      divergenceHint: this.state.divergenceAxis
        ? {
            du: this.state.divergenceAxis.du * warmth,
            dv: this.state.divergenceAxis.dv * warmth,
            dw: this.state.divergenceAxis.dw * warmth,
          }
        : null,
    };
  }

  /**
   * Advance the buffer by one tick without a new query.
   * The thought decays. Oscillators drift. Working memory fades.
   */
  tick(currentTick: number): void {
    this.currentTick = currentTick;
    this.applyDecay(currentTick);
    this.state.activeSynchrony = this.kuramotoEngine.tick();
    this.state.synchronizedBasins = this.kuramotoEngine.getSynchronizedBasins();
    this.state.ticksHeld = currentTick - this.state.tickCreated;
  }

  /**
   * Completely flush the buffer. A new thought displaces the old one.
   * The manifold goes cold.
   */
  flush(tick: number): void {
    this.kuramotoEngine.flush();
    this.state = this.createEmptyState();
    this.state.tickCreated = tick;
    this.currentTick = tick;
  }

  // ── QUERY INTERFACE ───────────────────────

  /**
   * Get the full trajectory state for diagnostics / WORM logging.
   */
  getState(): Readonly<TrajectoryState> {
    return { ...this.state };
  }

  /**
   * Is the buffer currently holding a thought?
   */
  isHolding(): boolean {
    return this.computeWarmth() > 0.05;
  }

  /**
   * Get the current Kuramoto order parameter.
   * r → 1: strong coherent thought
   * r → 0: thought dissolving
   */
  getSynchrony(): number {
    return this.state.activeSynchrony;
  }

  /**
   * Get the tension trend — is the system converging or diverging?
   */
  getTensionTrend(): string {
    return this.state.tensionTrend;
  }

  /**
   * Get the Kuramoto engine state for external inspection.
   */
  getKuramotoState(): Map<string, KuramotoOscillator> {
    return this.kuramotoEngine.getState();
  }

  // ── INTERNAL MECHANICS ────────────────────

  /**
   * Apply temporal decay to the buffer.
   * Thoughts fade without reinforcement.
   */
  private applyDecay(currentTick: number): void {
    const ticksSinceReinforcement = currentTick - this.state.lastReinforced;

    if (ticksSinceReinforcement <= 0) return;

    // Exponential decay: warmth = e^(-λt)
    const decayFactor = Math.exp(-this.state.decayRate * ticksSinceReinforcement);

    // Decay velocity
    this.state.currentVelocity.du *= decayFactor;
    this.state.currentVelocity.dv *= decayFactor;
    this.state.currentVelocity.dw *= decayFactor;
    this.state.velocityMagnitude = vectorMagnitude(this.state.currentVelocity);

    // Decay tension
    this.state.activeTension *= decayFactor;

    // Age out unresolved candidates
    this.state.unresolvedCandidates = this.state.unresolvedCandidates.filter(c => {
      const age = currentTick - c.tickRecorded;
      return age < 100; // Hard cutoff at 100 ticks
    });
  }

  /**
   * Compute how "warm" the buffer is.
   * Combines: recency, synchrony, tension, candidate count.
   */
  private computeWarmth(): number {
    const ticksSinceReinforcement = this.currentTick - this.state.lastReinforced;
    const recency = Math.exp(-this.state.decayRate * ticksSinceReinforcement);
    const synchrony = this.state.activeSynchrony;
    const candidateSignal = Math.min(this.state.unresolvedCandidates.length / this.config.maxUnresolved, 1);
    const tensionSignal = this.state.activeTension;

    // Weighted combination
    return (
      recency * 0.4 +
      synchrony * 0.3 +
      candidateSignal * 0.15 +
      tensionSignal * 0.15
    );
  }

  /**
   * Should a new query displace the current thought?
   *
   * Displacement happens when:
   *   1. New JSD is very high (radically different topic)
   *   2. New landing is very far from current intersection
   *   3. Buffer is already cold (nothing to preserve)
   */
  private shouldDisplaceThought(
    newJsd: number,
    newReasonerLanding: BabelCoordinate,
  ): boolean {
    // Buffer is empty — nothing to displace
    if (!this.state.reasonerLanding) return false;

    // Buffer is cold — displacement is free
    if (this.computeWarmth() < 0.1) return true;

    // Very high tension = radically new topic
    if (newJsd > this.config.flushThreshold) return true;

    // Very far from current intersection = different territory
    if (this.state.intersection) {
      const distance = babelDistance(newReasonerLanding, this.state.intersection);
      if (distance > 80) return true; // More than ~30% of Babel space
    }

    return false;
  }

  /**
   * Compute whether tension is rising, falling, stable, or oscillating.
   */
  private computeTensionTrend(): 'RISING' | 'FALLING' | 'STABLE' | 'OSCILLATING' {
    const history = this.state.tensionHistory;
    if (history.length < 3) return 'STABLE';

    const recent = history.slice(-3);
    const diffs = [recent[1] - recent[0], recent[2] - recent[1]];

    const allRising = diffs.every(d => d > 0.02);
    const allFalling = diffs.every(d => d < -0.02);
    const signChanges = diffs[0] * diffs[1] < 0;

    if (allRising) return 'RISING';
    if (allFalling) return 'FALLING';
    if (signChanges) return 'OSCILLATING';
    return 'STABLE';
  }

  /**
   * Merge old and new unresolved candidates.
   * Newer entries for the same basin replace older ones.
   * Total capped at maxUnresolved (Miller's number: 7 ± 2).
   */
  private mergeUnresolved(
    existing: UnresolvedCandidate[],
    incoming: UnresolvedCandidate[],
  ): UnresolvedCandidate[] {
    const merged = new Map<string, UnresolvedCandidate>();

    // Old candidates
    for (const c of existing) {
      merged.set(c.basinId, c);
    }

    // New candidates override old ones for same basin
    for (const c of incoming) {
      merged.set(c.basinId, c);
    }

    // Sort by distance (closest first) and cap
    return Array.from(merged.values())
      .sort((a, b) => a.distance - b.distance)
      .slice(0, this.config.maxUnresolved);
  }

  /**
   * Create a clean empty state.
   */
  private createEmptyState(): TrajectoryState {
    return {
      reasonerLanding: null,
      reflectorLanding: null,
      intersection: null,
      divergenceAxis: null,
      activeTension: 0,
      tensionHistory: [],
      tensionTrend: 'STABLE',
      unresolvedCandidates: [],
      currentVelocity: { du: 0, dv: 0, dw: 0 },
      velocityMagnitude: 0,
      ticksHeld: 0,
      tickCreated: 0,
      lastReinforced: 0,
      decayRate: this.config.decayBaseRate,
      resolvedBasinId: null,
      resolutionPolicy: null,
      activeSynchrony: 0,
      synchronizedBasins: [],
    };
  }
}


// ─────────────────────────────────────────────
// CONTEXT BIAS — OUTPUT TO NAVIGATION SYSTEM
// ─────────────────────────────────────────────

/**
 * The context bias produced by the trajectory buffer.
 * This is consumed by the orbital navigator and the REASONER/REFLECTOR
 * to shape how the next query is processed.
 *
 * A cold buffer returns hasContext: false.
 * A warm buffer returns velocity, proximity bonuses, tension bias,
 * and the previous intersection point.
 */
export interface ContextBias {
  hasContext: boolean;

  // Inherited velocity from previous trajectory (conversational inertia)
  velocity: BabelVector;

  // Scoring bonuses for basins that almost won last time
  proximityBonuses: {
    basinId: string;
    center: BabelCoordinate;
    bonus: number;
    perspective: 'REASONER' | 'REFLECTOR' | 'BOTH';
  }[];

  // How much the previous thought's tension should influence divergence
  tensionBias: number;

  // Overall warmth of the buffer [0, 1]
  warmth: number;

  // Kuramoto order parameter — coherence of held thought
  synchrony: number;

  // Which basins are currently phase-locked
  synchronizedBasins: string[];

  // Where REASONER and REFLECTOR agreed last time
  previousIntersection: BabelCoordinate | null;

  // Direction of maximum disagreement (hints at where to look for tension)
  divergenceHint: BabelVector | null;
}


// ─────────────────────────────────────────────
// INTEGRATION: WIRING INTO REFLECTIVE-ROUTES
// ─────────────────────────────────────────────

/**
 * Integration point: How the trajectory buffer connects to the
 * existing BioLLM processing pipeline.
 *
 * In reflective-routes.ts, the flow becomes:
 *
 *   1. Query arrives
 *   2. const bias = trajectoryBuffer.getContextBias(currentTick);
 *   3. REASONER processes at (u, v, w) with bias.velocity added to initial conditions
 *   4. REFLECTOR processes at (1-u, 1-v, 1-w) with mirror bias
 *   5. JSD computed between distributions
 *   6. Orbital navigation runs with bias.velocity as initial velocity
 *   7. Basin scoring includes bias.proximityBonuses for unresolved candidates
 *   8. Winner selected (or REFERENCE if no domination)
 *   9. trajectoryBuffer.record(reasonerLanding, reflectorLanding, jsd, candidates, winner, policy, tick)
 *  10. Response emitted
 *
 * The heartbeat (organism-heartbeat.ts) calls trajectoryBuffer.tick()
 * on every Lorenz tick to advance decay and Kuramoto synchronization
 * even when no queries are arriving.
 */


// ─────────────────────────────────────────────
// UTILITY FUNCTIONS
// ─────────────────────────────────────────────

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  return Math.sqrt(
    (a.u - b.u) ** 2 +
    (a.v - b.v) ** 2 +
    (a.w - b.w) ** 2,
  );
}

function midpoint(a: BabelCoordinate, b: BabelCoordinate): BabelCoordinate {
  return {
    u: (a.u + b.u) / 2,
    v: (a.v + b.v) / 2,
    w: (a.w + b.w) / 2,
  };
}

function vectorMagnitude(v: BabelVector): number {
  return Math.sqrt(v.du ** 2 + v.dv ** 2 + v.dw ** 2);
}


// ─────────────────────────────────────────────
// SINGLETON + FACTORY
// ─────────────────────────────────────────────

let globalBuffer: TrajectoryBuffer | null = null;

/**
 * Get or create the global trajectory buffer singleton.
 * The organism has one working memory, shared across all processing.
 */
export function getTrajectoryBuffer(
  config?: Partial<TrajectoryBufferConfig>,
): TrajectoryBuffer {
  if (!globalBuffer) {
    globalBuffer = new TrajectoryBuffer(config);
  }
  return globalBuffer;
}

/**
 * Reset the global buffer. Used in testing and organism restart.
 */
export function resetTrajectoryBuffer(): void {
  globalBuffer?.flush(0);
  globalBuffer = null;
}
