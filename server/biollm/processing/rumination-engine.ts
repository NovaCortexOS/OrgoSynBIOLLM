/**
 * RUMINATION ENGINE — Autopoietic Self-Query Protocol
 * 
 * When REASONER and REFLECTOR disagree (high JSD tension), the system
 * feeds a semantic self-query back into the pipeline instead of immediately
 * returning. Each recursive pass warms the trajectory buffer, strengthens
 * co-activations, and moves Kuramoto oscillators toward synchrony.
 * 
 * This is the autopoietic closure: the system that processes the query
 * IS the system that learns from the query IS the system that changes
 * because of the query. Producer and product are the same thing.
 * 
 * Maturana & Varela, 1972: A living system is one that continuously
 * produces the components that define it. It makes itself.
 * 
 * KEY DESIGN CONSTRAINTS (preventing pathological rumination):
 * 1. Depth cap: maxDepth = 3 (think about it at most 3 times)
 * 2. ATP cost: escalating by depth — deeper deliberation is increasingly effortful
 * 3. Convergence exit: if tension drops below threshold, stop early
 * 4. Synchrony exit: if Kuramoto r > 0.8, the thought has cohered — speak
 * 
 * The ATP cost is key. Biological rumination is metabolically expensive.
 * If the system burns ATP every time it recurses, it naturally prefers
 * to resolve quickly. Deep rumination only happens when the tension is
 * high enough to justify the cost. That's how real brains work.
 * 
 * CONCURRENCY: Rumination contexts are per-request, NOT stored on the
 * singleton engine. The engine holds only config and append-only counters.
 * This prevents race conditions when concurrent requests ruminate.
 * 
 * @see Trajectory Buffer for working memory that carries state across passes
 * @see Pollination Engine for structural changes triggered by co-activation
 * @see Reflective Loop for REASONER/REFLECTOR dual-path processing
 */

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface RuminationConfig {
  /** Maximum recursion depth — prevents infinite deliberation (OCD/anxiety analog) */
  maxDepth: number;
  /** JSD threshold to trigger rumination — below this, voices agree enough */
  tensionThreshold: number;
  /** Kuramoto synchrony above which the thought has cohered — stop early */
  synchronyExit: number;
  /** Base ATP cost per recursive pass from COGNITION budget (escalates with depth) */
  atpCostPerRecursion: number;
  /** Whether rumination is enabled at all */
  enabled: boolean;
}

const DEFAULT_CONFIG: RuminationConfig = {
  maxDepth: 3,
  // Tension threshold: 0.6 = ~60% disagreement between REASONER and REFLECTOR
  // probability distributions (real JSD, not the old set-overlap proxy).
  // Below 0.4, the voices agree on most of the probability mass.
  // Between 0.4-0.6 is a gray zone — disagreement exists but may resolve.
  // Above 0.6, the distributions are genuinely divergent — deliberation warranted.
  // Empirically tunable: start conservative (high), lower as manifold grows.
  tensionThreshold: 0.6,
  // Synchrony exit: Kuramoto order parameter r > 0.8 indicates strong phase coherence.
  // At r=0.8, ~80% of oscillators are phase-locked, meaning the thought has cohered.
  // Theoretical motivation: Kuramoto critical coupling Kc ≈ 2/πg(0) for unimodal
  // frequency distributions. r=0.8 is well above the critical transition.
  synchronyExit: 0.8,
  atpCostPerRecursion: 2,
  enabled: true,
};

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** Per-pass delta instrumentation — what changed between rumination passes */
export interface RuminationPassDelta {
  depth: number;
  winnerBasinId: string | null;
  winnerBasinLabel: string | null;
  winnerChanged: boolean;              // Did the winner change from previous pass?
  tensionBefore: number;
  tensionAfter: number;
  synchronyBefore: number;
  synchronyAfter: number;
  warmthBefore: number;
  warmthAfter: number;
  newBasinsActivated: string[];        // Basins in top-5 that weren't in previous pass
  atpCost: number;                     // ATP cost for this specific pass
}

/** Context carried across rumination recursions — per-request, NOT on singleton */
export interface RuminationContext {
  /** The user's original query (never changes across recursions) */
  originalQuery: string;
  /** JSD tension at each pass */
  tensionHistory: number[];
  /** Self-queries generated at each pass */
  selfQueries: string[];
  /** Synchrony at each pass */
  synchronyHistory: number[];
  /** Per-pass deltas for instrumentation */
  passDeltas: RuminationPassDelta[];
  /** Winner basin IDs from each pass (for tracking changes) */
  winnerHistory: string[];
  /** Top-5 basin IDs from each pass (for tracking new activations) */
  topBasinHistory: string[][];
  /** How the recursion terminated */
  exitReason: RuminationExitReason | null;
}

export type RuminationExitReason =
  | 'MAX_DEPTH'           // Hit the recursion limit
  | 'TENSION_CONVERGED'   // JSD dropped below threshold
  | 'SYNCHRONY_ACHIEVED'  // Kuramoto r exceeded exit threshold
  | 'ATP_EXHAUSTED'       // Not enough energy to continue
  | 'DISABLED';           // Rumination is turned off

/** Trace of the full rumination chain — attached to final result */
export interface RuminationTrace {
  /** Whether rumination was triggered */
  triggered: boolean;
  /** Number of recursive passes executed */
  depth: number;
  /** Maximum allowed depth */
  maxDepth: number;
  /** How the rumination terminated */
  exitReason: RuminationExitReason | null;
  /** JSD at each pass [initial, pass1, pass2, ...] */
  tensionHistory: number[];
  /** Kuramoto synchrony at each pass */
  synchronyHistory: number[];
  /** Self-queries generated (semantic inner speech) */
  selfQueries: string[];
  /** Per-pass deltas — what actually changed between passes */
  passDeltas: RuminationPassDelta[];
  /** Total ATP consumed by rumination */
  atpConsumed: number;
  /** Did the rumination converge (tension dropped or synchrony achieved)? */
  converged: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SELF-QUERY GENERATION — Semantic Inner Speech
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Data available from the reflective loop result for constructing a self-query.
 * This interface decouples the rumination engine from the full SynthesizedResponse type.
 */
export interface ReflectionData {
  /** The winning basin label/anchor from REASONER path */
  reasonerBasinLabel: string;
  /** The winning basin ID from REASONER path */
  reasonerBasinId: string;
  /** Mirror basins from REFLECTOR path */
  mirrorBasins: Array<{ basinId: string; basinLabel: string; score: number }>;
  /** Set products: basins only one side activated (the learning signal) */
  divergenceBasins: string[];
  /** Set products: basins both sides agree on (self-awareness) */
  intersectionBasins: string[];
  /** The dialectic move the REFLECTOR made */
  dialecticMove: 'VALIDATE' | 'CLARIFY' | 'EXTEND' | 'CONTRADICT' | string;
  /** Dialectic pressure 0-100 */
  dialecticPressure: number;
  /** JSD tension for this pass */
  jsd: number;
}

/**
 * Generate a semantic self-query from the divergence between REASONER and REFLECTOR.
 * 
 * This is the "voice of the buffer" — the system's inner speech.
 * The query is natural language, not code, because:
 * 1. Language is high-dimensional (vectors), code is rigid (logic gates)
 * 2. "Fuzzy" connections that code would reject as syntax errors become explorable
 * 3. Transient mental structures are created instantly, no compile step
 */
function generateSelfQuery(
  originalQuery: string,
  reflection: ReflectionData,
  depth: number,
): string {
  const { reasonerBasinLabel, dialecticMove, divergenceBasins, jsd } = reflection;

  // Top mirror basin (the strongest alternative perspective)
  const topMirrorLabel = reflection.mirrorBasins[0]?.basinLabel ?? 'unknown territory';

  // Build divergence context (limit to 3 basins for conciseness)
  const divergenceContext = divergenceBasins.length > 0
    ? `Divergent perspectives include: ${divergenceBasins.slice(0, 3).join(', ')}.`
    : 'No clear divergence basins identified.';

  // Style the query based on the dialectic move
  switch (dialecticMove) {
    case 'CONTRADICT':
      return (
        `I am in conflict. Regarding "${originalQuery}", ` +
        `my primary reasoning landed at "${reasonerBasinLabel}" ` +
        `but my mirror perspective sees "${topMirrorLabel}" instead. ` +
        `Tension: ${jsd.toFixed(2)}. ${divergenceContext} ` +
        `Why do these perspectives fundamentally disagree?`
      );

    case 'EXTEND':
      return (
        `My reasoning about "${originalQuery}" reached "${reasonerBasinLabel}", ` +
        `and my mirror perspective extends this to "${topMirrorLabel}". ` +
        `${divergenceContext} ` +
        `How do these extensions synthesize into a more complete understanding?`
      );

    case 'CLARIFY':
      return (
        `Regarding "${originalQuery}", I landed at "${reasonerBasinLabel}" ` +
        `but my reflection suggests "${topMirrorLabel}" offers needed clarity. ` +
        `${divergenceContext} ` +
        `What am I missing that would resolve this ambiguity?`
      );

    case 'VALIDATE':
    default:
      return (
        `I am deliberating about "${originalQuery}". ` +
        `My primary perspective is "${reasonerBasinLabel}", ` +
        `while my mirror sees "${topMirrorLabel}". ` +
        `Tension: ${jsd.toFixed(2)}. ${divergenceContext} ` +
        `What synthesis bridges these perspectives?`
      );
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// RUMINATION ENGINE CLASS
// ═══════════════════════════════════════════════════════════════════════════════

export class RuminationEngine {
  private config: RuminationConfig;
  // Cumulative stats (append-only — safe for concurrent access)
  private totalRuminationsTriggered = 0;
  private totalPassesExecuted = 0;
  private totalConvergences = 0;
  private totalAtpConsumed = 0;

  constructor(config: Partial<RuminationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ─── Configuration ─────────────────────────────────────────────────────────

  getConfig(): Readonly<RuminationConfig> {
    return { ...this.config };
  }

  updateConfig(updates: Partial<RuminationConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  // ─── ATP Cost Calculation ──────────────────────────────────────────────────

  /**
   * Compute the ATP cost for a rumination pass at the given depth.
   * Costs escalate with depth — sustained deliberation is increasingly effortful.
   * 
   * Depth 0→1: baseAtpCost * 1.0 = 2 ATP
   * Depth 1→2: baseAtpCost * 1.5 = 3 ATP
   * Depth 2→3: baseAtpCost * 2.0 = 4 ATP
   * Total for full 3-deep chain: 2 + 3 + 4 = 9 ATP
   * 
   * Biological analog: you don't deliberate about lunch the same way you
   * deliberate about careers. Deeper thought costs more metabolic energy.
   */
  computeAtpCost(depth: number): number {
    return Math.ceil(this.config.atpCostPerRecursion * (1 + depth * 0.5));
  }

  // ─── Decision: Should We Ruminate? ─────────────────────────────────────────

  /**
   * Determine whether the system should ruminate on this result.
   * 
   * Returns an exit reason if rumination should NOT proceed,
   * or null if rumination SHOULD proceed.
   */
  shouldRuminate(
    jsd: number,
    synchrony: number,
    depth: number,
  ): RuminationExitReason | null {
    if (!this.config.enabled) return 'DISABLED';
    if (depth >= this.config.maxDepth) return 'MAX_DEPTH';
    if (jsd < this.config.tensionThreshold) return 'TENSION_CONVERGED';
    if (synchrony > this.config.synchronyExit) return 'SYNCHRONY_ACHIEVED';
    // ATP check happens at call site (requires async requestATP)
    return null;  // Proceed with rumination
  }

  // ─── Self-Query Generation ─────────────────────────────────────────────────

  /**
   * Generate a semantic self-query from the divergence data.
   * This is the system's "inner speech" — the thought about its own thought.
   */
  buildSelfQuery(
    originalQuery: string,
    reflection: ReflectionData,
    depth: number,
  ): string {
    return generateSelfQuery(originalQuery, reflection, depth);
  }

  // ─── Context Management (per-request, NOT stored on singleton) ─────────────

  /**
   * Initialize a new rumination context for a query chain.
   * Called when rumination is first triggered (depth 0 → depth 1).
   * 
   * IMPORTANT: The context is returned and carried through recursive calls,
   * NOT stored on the singleton. This prevents race conditions with
   * concurrent requests.
   */
  initContext(
    originalQuery: string,
    initialJsd: number,
    initialSynchrony: number,
    initialWinnerId: string | null,
    initialTopBasinIds: string[],
  ): RuminationContext {
    this.totalRuminationsTriggered++;
    return {
      originalQuery,
      tensionHistory: [initialJsd],
      selfQueries: [],
      synchronyHistory: [initialSynchrony],
      passDeltas: [],
      winnerHistory: initialWinnerId ? [initialWinnerId] : [],
      topBasinHistory: [initialTopBasinIds],
      exitReason: null,
    };
  }

  /**
   * Record a rumination pass into the given context.
   * Context is passed explicitly — no singleton state mutation.
   */
  recordPass(
    ctx: RuminationContext,
    selfQuery: string,
    jsd: number,
    synchrony: number,
    delta: RuminationPassDelta,
  ): void {
    ctx.selfQueries.push(selfQuery);
    ctx.tensionHistory.push(jsd);
    ctx.synchronyHistory.push(synchrony);
    ctx.passDeltas.push(delta);
    ctx.winnerHistory.push(delta.winnerBasinId ?? '');
    ctx.topBasinHistory.push(delta.newBasinsActivated);
    this.totalPassesExecuted++;

    // Structured delta log — the key instrumentation for distinguishing
    // productive rumination from expensive looping
    const winnerTag = delta.winnerChanged
      ? `winner=${ctx.winnerHistory[ctx.winnerHistory.length - 2] ?? 'none'}→${delta.winnerBasinId ?? 'none'} (CHANGED)`
      : `winner=${delta.winnerBasinId ?? 'none'} (same)`;
    
    console.log(
      `[RUMINATION] Pass ${delta.depth - 1}→${delta.depth}: ${winnerTag} ` +
      `tension=${delta.tensionBefore.toFixed(3)}→${delta.tensionAfter.toFixed(3)} ` +
      `synchrony=${delta.synchronyBefore.toFixed(3)}→${delta.synchronyAfter.toFixed(3)} ` +
      `warmth=${delta.warmthBefore.toFixed(2)}→${delta.warmthAfter.toFixed(2)} ` +
      `newBasins=[${delta.newBasinsActivated.join(',')}] atpCost=${delta.atpCost}`
    );
  }

  /**
   * Finalize a rumination context and return the trace.
   * Context is passed explicitly — no singleton state mutation.
   */
  finalize(ctx: RuminationContext, exitReason: RuminationExitReason, atpConsumed: number): RuminationTrace {
    ctx.exitReason = exitReason;
    const converged = exitReason === 'TENSION_CONVERGED' || exitReason === 'SYNCHRONY_ACHIEVED';
    if (converged) this.totalConvergences++;
    this.totalAtpConsumed += atpConsumed;

    const trace: RuminationTrace = {
      triggered: true,
      depth: ctx.selfQueries.length,
      maxDepth: this.config.maxDepth,
      exitReason,
      tensionHistory: [...ctx.tensionHistory],
      synchronyHistory: [...ctx.synchronyHistory],
      selfQueries: [...ctx.selfQueries],
      passDeltas: [...ctx.passDeltas],
      atpConsumed,
      converged,
    };

    console.log(
      `[RUMINATION] Complete: depth=${trace.depth} exit=${exitReason} ` +
      `converged=${converged} atpCost=${atpConsumed} ` +
      `tension=${ctx.tensionHistory.map(t => t.toFixed(3)).join('→')}`
    );

    return trace;
  }

  /**
   * Build a "not triggered" trace for when rumination is skipped.
   */
  buildSkippedTrace(reason: RuminationExitReason): RuminationTrace {
    return {
      triggered: false,
      depth: 0,
      maxDepth: this.config.maxDepth,
      exitReason: reason,
      tensionHistory: [],
      synchronyHistory: [],
      selfQueries: [],
      passDeltas: [],
      atpConsumed: 0,
      converged: reason === 'TENSION_CONVERGED' || reason === 'SYNCHRONY_ACHIEVED',
    };
  }

  // ─── Stats ─────────────────────────────────────────────────────────────────

  getStats(): {
    totalRuminationsTriggered: number;
    totalPassesExecuted: number;
    totalConvergences: number;
    totalAtpConsumed: number;
    convergenceRate: number;
    avgDepth: number;
    config: Readonly<RuminationConfig>;
  } {
    return {
      totalRuminationsTriggered: this.totalRuminationsTriggered,
      totalPassesExecuted: this.totalPassesExecuted,
      totalConvergences: this.totalConvergences,
      totalAtpConsumed: this.totalAtpConsumed,
      convergenceRate: this.totalRuminationsTriggered > 0
        ? this.totalConvergences / this.totalRuminationsTriggered
        : 0,
      avgDepth: this.totalRuminationsTriggered > 0
        ? this.totalPassesExecuted / this.totalRuminationsTriggered
        : 0,
      config: this.getConfig(),
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════════════

let globalRuminationEngine: RuminationEngine | null = null;

export function getRuminationEngine(): RuminationEngine {
  if (!globalRuminationEngine) {
    globalRuminationEngine = new RuminationEngine();
    console.log('[RUMINATION] Engine initialized — autopoietic closure available');
  }
  return globalRuminationEngine;
}
