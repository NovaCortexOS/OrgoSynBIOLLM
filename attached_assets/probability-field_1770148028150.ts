// ═══════════════════════════════════════════════════════════════════════════════
// PROBABILITY FIELD
// The Missing Dynamical Layer: Decisions Through Distribution Collapse
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE INSIGHT (from Michael):
//   "Humans have probabilities of actions... Our probabilities reduced to
//    near zero possibilities of anything but 1 choice as the moment comes
//    to its inflection point."
//
// THE PROBLEM:
//   BioLLM currently uses argmax routing: query → score basins → highest wins.
//   That's a lookup table, not a decision. Same input always produces same output.
//   The overnight run proved this: 1,071 cycles, identical routing every time.
//
// THE FIX:
//   Replace deterministic scoring with a probability distribution over basins
//   that EVOLVES during each processing cycle and COLLAPSES into a decision.
//
//   Before collapse: multiple basins are genuinely possible.
//   During processing: the distribution narrows as constraints accumulate.
//   At collapse: one basin activates, the decision is irreversible.
//   After collapse: the outcome reshapes the field for next time (Hebbian).
//
// THE PHYSICS:
//   Basin scores become unnormalized log-probabilities.
//   Temperature controls the sharpness of the distribution:
//     T → 0: deterministic (argmax, the overnight run problem)
//     T → ∞: uniform (hallucination, random walk)
//     T sweet spot: explores meaningfully, commits reliably
//
//   Temperature is ADAPTIVE — driven by the organism's own state:
//     High coherence + low novelty → temperature rises (explore, you're stuck)
//     Low coherence + high novelty → temperature drops (commit, you're scattered)
//
// THE CONSTRAINTS (Michael's mapping):
//   Physical laws    → Manifold geometry (what's reachable)
//   Governmental laws → Constitutional invariants (hard routing boundaries)
//   Personal beliefs  → Hebbian structure (corridors carved by experience)
//
// Drop into: server/biollm/processing/probability-field.ts
// Replaces: argmax basin selection in routing pipeline
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * A probability distribution over basins at a moment in time.
 * This is the "wave function" of possible routings.
 */
export interface ProbabilityField {
  // The distribution
  entries: BasinProbability[];

  // Field state
  temperature: number;                 // Current temperature [0.01, 5.0]
  entropy: number;                     // Shannon entropy of distribution [0, log(N)]
  peakCount: number;                   // Number of distinct probability peaks
  isCollapsed: boolean;                // True after decision is made
  collapsedBasinId: string | null;     // The winner after collapse

  // Evolution history (how the field changed during this cycle)
  snapshots: FieldSnapshot[];

  // Metadata
  cycleId: string;
  createdAt: number;
  collapsedAt: number | null;
}

export interface BasinProbability {
  basinId: string;
  label: string;

  // Raw inputs
  proximityScore: number;              // From gravitational scoring [0, 1]
  hebbianWeight: number;               // From prior traversals [0, 1]
  constitutionalPermitted: boolean;    // Hard boundary: false = probability forced to 0

  // Computed probability
  logit: number;                       // Raw log-probability (before temperature)
  probability: number;                 // Normalized probability after temperature [0, 1]

  // Reflector modification
  reflectorAdjustment: number;         // How much the Reflector boosted/suppressed [-1, 1]
}

export interface FieldSnapshot {
  step: number;                        // 0 = initial, 1 = after constraints, 2 = after Reflector, etc.
  label: string;
  temperature: number;
  entropy: number;
  topBasin: { id: string; probability: number };
  secondBasin: { id: string; probability: number } | null;
  peakCount: number;
  timestamp: number;
}

/**
 * The organism's somatic state, used to compute adaptive temperature.
 */
export interface SomaticInput {
  kuramotoOrder: number;               // [0, 1] — tower coherence
  recentRoutingDiversity: number;      // [0, 1] — how varied recent routings were
  dialecticPressure: number;           // [0, 100] — Reflector tension
  stress: number;                      // [0, 1] — from SX1 proprioception
  novelty: number;                     // [0, 1] — how novel the current query is
}

/**
 * Result of a field collapse — the decision.
 */
export interface CollapseResult {
  selectedBasinId: string;
  selectedLabel: string;
  probability: number;                 // Probability at moment of collapse
  wasCompetitive: boolean;             // Was there a close second?
  competitorId: string | null;         // Second-place basin if competitive
  competitorProbability: number;       // How close the competitor was
  temperature: number;                 // Temperature at collapse
  entropy: number;                     // Entropy at collapse
  totalSteps: number;                  // How many evolution steps before collapse
  branchSuggested: boolean;            // Should branching engine explore competitor?
}


// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface ProbabilityFieldConfig {
  // ── Temperature ────────────────────────────────────────────────────
  baseTemperature: number;             // Starting temperature, default 1.0
  minTemperature: number;              // Floor, default 0.05
  maxTemperature: number;              // Ceiling, default 3.0
  annealingRate: number;               // Per-step temperature reduction, default 0.85

  // ── Adaptive Temperature ───────────────────────────────────────────
  // Temperature rises when the system detects it's stuck
  stuckDetectionThreshold: number;     // Routing diversity below this = stuck, default 0.15
  stuckTemperatureBoost: number;       // How much to heat up when stuck, default 0.5
  // Temperature drops when the system is exploring too broadly
  scatterDetectionThreshold: number;   // Entropy above this = scattered, default 0.9
  scatterTemperatureDrop: number;      // How much to cool down when scattered, default 0.3

  // ── Collapse ───────────────────────────────────────────────────────
  collapseThreshold: number;           // Probability above this triggers collapse, default 0.65
  maxEvolutionSteps: number;           // Force collapse after this many steps, default 8
  competitiveThreshold: number;        // If 2nd place is within this of 1st, suggest branch, default 0.15

  // ── Constitutional Constraints ─────────────────────────────────────
  forbiddenBasinPenalty: number;       // Logit penalty for constitutionally forbidden, default -100

  // ── Reflector Integration ──────────────────────────────────────────
  reflectorMaxAdjustment: number;      // Max logit adjustment from Reflector, default 2.0
}

const DEFAULT_CONFIG: ProbabilityFieldConfig = {
  baseTemperature: 1.0,
  minTemperature: 0.05,
  maxTemperature: 3.0,
  annealingRate: 0.85,
  stuckDetectionThreshold: 0.15,
  stuckTemperatureBoost: 0.5,
  scatterDetectionThreshold: 0.9,
  scatterTemperatureDrop: 0.3,
  collapseThreshold: 0.65,
  maxEvolutionSteps: 8,
  competitiveThreshold: 0.15,
  forbiddenBasinPenalty: -100,
  reflectorMaxAdjustment: 2.0,
};


// ═══════════════════════════════════════════════════════════════════════════════
// PROBABILITY FIELD ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export class ProbabilityFieldEngine {
  private config: ProbabilityFieldConfig;
  private cycleCounter: number = 0;

  // Tracking for adaptive temperature
  private recentCollapses: Array<{
    basinId: string;
    timestamp: number;
    temperature: number;
    entropy: number;
  }> = [];
  private maxRecentHistory: number = 50;

  // Stats
  private totalCollapses: number = 0;
  private totalBranchSuggestions: number = 0;
  private averageCollapseEntropy: number = 0;
  private averageCollapseTemperature: number = 0;

  constructor(config?: Partial<ProbabilityFieldConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // CREATE FIELD: Initialize probability distribution from basin scores
  //
  // This is step 1: take the raw gravitational scores and Hebbian weights
  // and build an initial probability distribution.
  // ═════════════════════════════════════════════════════════════════════════

  public createField(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
    }>,
    somaticInput: SomaticInput,
  ): ProbabilityField {
    const cycleId = `field_${this.cycleCounter++}_${Date.now()}`;
    const temperature = this.computeAdaptiveTemperature(somaticInput);

    // Build initial logits from scores
    const entries: BasinProbability[] = basinScores.map(b => {
      // Logit = weighted combination of proximity and Hebbian
      // Proximity: how close this basin is to the query coordinate (geometry)
      // Hebbian: how well-traversed this path is (experience)
      let logit = b.proximityScore * 2.0 + b.hebbianWeight * 1.5;

      // Constitutional hard constraint
      if (!b.constitutionalPermitted) {
        logit = this.config.forbiddenBasinPenalty;
      }

      return {
        basinId: b.basinId,
        label: b.label,
        proximityScore: b.proximityScore,
        hebbianWeight: b.hebbianWeight,
        constitutionalPermitted: b.constitutionalPermitted,
        logit,
        probability: 0, // Computed below
        reflectorAdjustment: 0,
      };
    });

    // Apply temperature and normalize to probabilities
    this.applyTemperatureAndNormalize(entries, temperature);

    const field: ProbabilityField = {
      entries,
      temperature,
      entropy: this.computeEntropy(entries),
      peakCount: this.countPeaks(entries),
      isCollapsed: false,
      collapsedBasinId: null,
      snapshots: [],
      cycleId,
      createdAt: Date.now(),
      collapsedAt: null,
    };

    // Record initial snapshot
    this.recordSnapshot(field, 0, 'Initial distribution');

    return field;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SHAPE FIELD: The Reflector modifies the probability distribution
  //
  // This is step 2: Path B observes the field and reshapes it.
  // Instead of binary VALIDATE/REJECT, the Reflector adjusts logits:
  //   - Boost basins it thinks are relevant but underweighted
  //   - Suppress basins it thinks are irrelevant or dangerous
  //   - The field re-normalizes after each adjustment
  // ═════════════════════════════════════════════════════════════════════════

  public shapeField(
    field: ProbabilityField,
    adjustments: Array<{
      basinId: string;
      adjustment: number;              // Positive = boost, negative = suppress
      reason: string;
    }>,
  ): void {
    if (field.isCollapsed) return; // Can't reshape after collapse

    for (const adj of adjustments) {
      const entry = field.entries.find(e => e.basinId === adj.basinId);
      if (!entry) continue;
      if (!entry.constitutionalPermitted) continue; // Can't boost forbidden basins

      // Clamp adjustment
      const clamped = Math.max(
        -this.config.reflectorMaxAdjustment,
        Math.min(this.config.reflectorMaxAdjustment, adj.adjustment),
      );

      entry.logit += clamped;
      entry.reflectorAdjustment += clamped;
    }

    // Re-normalize after adjustments
    this.applyTemperatureAndNormalize(field.entries, field.temperature);
    field.entropy = this.computeEntropy(field.entries);
    field.peakCount = this.countPeaks(field.entries);

    this.recordSnapshot(field, field.snapshots.length, 'After Reflector shaping');
  }


  // ═════════════════════════════════════════════════════════════════════════
  // EVOLVE FIELD: Anneal temperature, letting the distribution sharpen
  //
  // This is step 3 (called repeatedly): the field evolves over time.
  // Temperature drops per step (annealing). The distribution sharpens.
  // Probabilities concentrate on fewer basins. Eventually one dominates
  // enough to trigger collapse.
  //
  // This is the "inflection point approaching" that Michael described —
  // the moment where "nearly unlimited possibilities" narrow to
  // "near zero possibilities of anything but 1 choice."
  // ═════════════════════════════════════════════════════════════════════════

  public evolveField(field: ProbabilityField): boolean {
    if (field.isCollapsed) return true;

    // Anneal temperature
    field.temperature = Math.max(
      this.config.minTemperature,
      field.temperature * this.config.annealingRate,
    );

    // Re-normalize with lower temperature (sharper distribution)
    this.applyTemperatureAndNormalize(field.entries, field.temperature);
    field.entropy = this.computeEntropy(field.entries);
    field.peakCount = this.countPeaks(field.entries);

    this.recordSnapshot(field, field.snapshots.length, `Annealing step (T=${field.temperature.toFixed(3)})`);

    // Check if any basin has crossed the collapse threshold
    const sorted = [...field.entries].sort((a, b) => b.probability - a.probability);
    if (sorted.length > 0 && sorted[0].probability >= this.config.collapseThreshold) {
      return true; // Ready to collapse
    }

    // Force collapse after max steps
    if (field.snapshots.length >= this.config.maxEvolutionSteps) {
      return true;
    }

    return false; // Keep evolving
  }


  // ═════════════════════════════════════════════════════════════════════════
  // COLLAPSE: The decision moment
  //
  // The probability distribution collapses to a single outcome.
  // This is irreversible — the decision is made.
  //
  // If there's a close competitor, we suggest branching:
  // the organism should explore the alternative path too,
  // because the decision was genuinely uncertain.
  // ═════════════════════════════════════════════════════════════════════════

  public collapse(field: ProbabilityField): CollapseResult {
    if (field.isCollapsed) {
      throw new Error(`Field ${field.cycleId} already collapsed`);
    }

    const sorted = [...field.entries]
      .filter(e => e.constitutionalPermitted)
      .sort((a, b) => b.probability - a.probability);

    if (sorted.length === 0) {
      throw new Error('No constitutionally permitted basins available');
    }

    // SAMPLE from the distribution (not argmax!)
    // This is where genuine non-determinism enters.
    // Even a basin with 0.7 probability doesn't always win.
    // A basin with 0.2 can win sometimes. That's exploration.
    const selected = this.sampleFromDistribution(field.entries);

    // Mark field as collapsed
    field.isCollapsed = true;
    field.collapsedBasinId = selected.basinId;
    field.collapsedAt = Date.now();

    // Check if there's a competitive alternative
    const winner = selected;
    const runnerUp = sorted.find(e => e.basinId !== winner.basinId) || null;

    const wasCompetitive = runnerUp !== null &&
      (winner.probability - runnerUp.probability) < this.config.competitiveThreshold;

    const branchSuggested = wasCompetitive;

    this.recordSnapshot(field, field.snapshots.length,
      `COLLAPSED → ${winner.label} (p=${winner.probability.toFixed(3)})`);

    // Record for adaptive temperature
    this.recentCollapses.push({
      basinId: winner.basinId,
      timestamp: Date.now(),
      temperature: field.temperature,
      entropy: field.entropy,
    });
    if (this.recentCollapses.length > this.maxRecentHistory) {
      this.recentCollapses.shift();
    }

    // Update stats
    this.totalCollapses++;
    if (branchSuggested) this.totalBranchSuggestions++;
    this.averageCollapseEntropy = this.averageCollapseEntropy * 0.95 + field.entropy * 0.05;
    this.averageCollapseTemperature = this.averageCollapseTemperature * 0.95 + field.temperature * 0.05;

    return {
      selectedBasinId: winner.basinId,
      selectedLabel: winner.label,
      probability: winner.probability,
      wasCompetitive,
      competitorId: runnerUp?.basinId || null,
      competitorProbability: runnerUp?.probability || 0,
      temperature: field.temperature,
      entropy: field.entropy,
      totalSteps: field.snapshots.length,
      branchSuggested,
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // THE FULL CYCLE: Create → Shape → Evolve → Collapse
  //
  // Convenience method that runs the complete probability field lifecycle.
  // This replaces the old argmax routing.
  // ═════════════════════════════════════════════════════════════════════════

  public processQuery(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
    }>,
    somaticInput: SomaticInput,
    reflectorAdjustments?: Array<{
      basinId: string;
      adjustment: number;
      reason: string;
    }>,
  ): { field: ProbabilityField; result: CollapseResult } {
    // 1. Create initial field
    const field = this.createField(basinScores, somaticInput);

    // 2. Let Reflector shape the field (if adjustments provided)
    if (reflectorAdjustments && reflectorAdjustments.length > 0) {
      this.shapeField(field, reflectorAdjustments);
    }

    // 3. Evolve until ready to collapse
    let ready = false;
    while (!ready) {
      ready = this.evolveField(field);
    }

    // 4. Collapse — the decision
    const result = this.collapse(field);

    return { field, result };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // ADAPTIVE TEMPERATURE
  //
  // Temperature is driven by the organism's own state:
  //   Stuck (low diversity, high coherence) → heat up → explore
  //   Scattered (high entropy, low coherence) → cool down → commit
  //   Stressed (high SX1 stress) → cool down → be conservative
  //   Novel query → heat up → explore unfamiliar territory
  // ═════════════════════════════════════════════════════════════════════════

  private computeAdaptiveTemperature(somatic: SomaticInput): number {
    let temperature = this.config.baseTemperature;

    // ── Stuck detection: low routing diversity ────────────────────────
    // If recent collapses all went to the same basin, the system is stuck.
    if (somatic.recentRoutingDiversity < this.config.stuckDetectionThreshold) {
      temperature += this.config.stuckTemperatureBoost;
      // The overnight run problem: 1,071 identical routings.
      // This would have heated the system up, forcing exploration.
    }

    // ── Scatter detection: high entropy ──────────────────────────────
    // If entropy is too high, the system can't commit.
    const normalizedEntropy = this.recentCollapses.length > 0
      ? this.averageCollapseEntropy / Math.log(20) // Normalize by log of typical basin count
      : 0.5;
    if (normalizedEntropy > this.config.scatterDetectionThreshold) {
      temperature -= this.config.scatterTemperatureDrop;
    }

    // ── Novelty: unfamiliar queries deserve exploration ───────────────
    temperature += somatic.novelty * 0.5; // Novel → hotter → explore

    // ── Stress: conservative under pressure ──────────────────────────
    temperature -= somatic.stress * 0.3; // Stressed → cooler → commit to known paths

    // ── Dialectic pressure: high pressure means uncertainty ──────────
    temperature += (somatic.dialecticPressure / 100) * 0.3;

    // Clamp to bounds
    temperature = Math.max(this.config.minTemperature, Math.min(this.config.maxTemperature, temperature));

    return temperature;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SOFTMAX WITH TEMPERATURE
  //
  // Standard softmax with temperature scaling:
  //   P(basin_i) = exp(logit_i / T) / Σ exp(logit_j / T)
  //
  // T → 0: argmax (deterministic, the old system)
  // T → ∞: uniform (random walk, hallucination)
  // T = 1: standard softmax (balanced)
  // ═════════════════════════════════════════════════════════════════════════

  private applyTemperatureAndNormalize(
    entries: BasinProbability[],
    temperature: number,
  ): void {
    if (entries.length === 0) return;

    // Compute scaled logits
    const scaledLogits = entries.map(e => e.logit / temperature);

    // Numerical stability: subtract max before exp
    const maxLogit = Math.max(...scaledLogits);
    const expValues = scaledLogits.map(l => Math.exp(l - maxLogit));
    const sumExp = expValues.reduce((sum, v) => sum + v, 0);

    // Normalize
    for (let i = 0; i < entries.length; i++) {
      entries[i].probability = sumExp > 0 ? expValues[i] / sumExp : 1 / entries.length;
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SAMPLING: Non-deterministic selection from the distribution
  //
  // This is where the organism makes a genuine choice.
  // Not argmax. Not random. Probabilistic.
  // The basin with 0.6 probability wins most of the time.
  // But the one with 0.25 wins sometimes. That's exploration.
  // ═════════════════════════════════════════════════════════════════════════

  private sampleFromDistribution(entries: BasinProbability[]): BasinProbability {
    const permitted = entries.filter(e => e.constitutionalPermitted);
    if (permitted.length === 0) {
      throw new Error('No constitutionally permitted basins');
    }

    // Renormalize permitted entries
    const totalProb = permitted.reduce((sum, e) => sum + e.probability, 0);
    if (totalProb === 0) return permitted[0]; // Fallback

    const roll = Math.random() * totalProb;
    let cumulative = 0;

    for (const entry of permitted) {
      cumulative += entry.probability;
      if (roll <= cumulative) {
        return entry;
      }
    }

    return permitted[permitted.length - 1]; // Fallback
  }


  // ═════════════════════════════════════════════════════════════════════════
  // ENTROPY: Measures how "spread out" the distribution is
  //
  // H = -Σ p_i * log(p_i)
  //
  // High entropy = many basins roughly equal (broad, uncertain)
  // Low entropy = one basin dominates (narrow, committed)
  // ═════════════════════════════════════════════════════════════════════════

  private computeEntropy(entries: BasinProbability[]): number {
    let entropy = 0;
    for (const entry of entries) {
      if (entry.probability > 0) {
        entropy -= entry.probability * Math.log(entry.probability);
      }
    }
    return entropy;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PEAK COUNTING: How many distinct modes in the distribution?
  //
  // A "peak" is a basin with probability > average + 1 stddev.
  // Multiple peaks = genuine uncertainty = branch point.
  // ═════════════════════════════════════════════════════════════════════════

  private countPeaks(entries: BasinProbability[]): number {
    if (entries.length === 0) return 0;

    const probs = entries.map(e => e.probability);
    const mean = probs.reduce((s, p) => s + p, 0) / probs.length;
    const variance = probs.reduce((s, p) => s + (p - mean) ** 2, 0) / probs.length;
    const stddev = Math.sqrt(variance);

    const peakThreshold = mean + stddev;
    return probs.filter(p => p > peakThreshold).length;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SNAPSHOT: Record field state for evolution history
  // ═════════════════════════════════════════════════════════════════════════

  private recordSnapshot(field: ProbabilityField, step: number, label: string): void {
    const sorted = [...field.entries].sort((a, b) => b.probability - a.probability);

    field.snapshots.push({
      step,
      label,
      temperature: field.temperature,
      entropy: field.entropy,
      topBasin: sorted.length > 0
        ? { id: sorted[0].basinId, probability: sorted[0].probability }
        : { id: 'NONE', probability: 0 },
      secondBasin: sorted.length > 1
        ? { id: sorted[1].basinId, probability: sorted[1].probability }
        : null,
      peakCount: field.peakCount,
      timestamp: Date.now(),
    });
  }


  // ═════════════════════════════════════════════════════════════════════════
  // ROUTING DIVERSITY: Measure how varied recent decisions have been
  //
  // Used by adaptive temperature to detect stuckness.
  // Returns [0, 1]: 0 = always same basin, 1 = perfectly distributed.
  // ═════════════════════════════════════════════════════════════════════════

  public computeRoutingDiversity(): number {
    if (this.recentCollapses.length < 2) return 0.5;

    const uniqueBasins = new Set(this.recentCollapses.map(c => c.basinId));
    return uniqueBasins.size / this.recentCollapses.length;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    totalCollapses: number;
    branchSuggestionRate: number;
    averageCollapseEntropy: number;
    averageCollapseTemperature: number;
    routingDiversity: number;
    recentDecisions: Array<{
      basinId: string;
      temperature: number;
      entropy: number;
      timestamp: number;
    }>;
  } {
    return {
      totalCollapses: this.totalCollapses,
      branchSuggestionRate: this.totalCollapses > 0
        ? this.totalBranchSuggestions / this.totalCollapses
        : 0,
      averageCollapseEntropy: this.averageCollapseEntropy,
      averageCollapseTemperature: this.averageCollapseTemperature,
      routingDiversity: this.computeRoutingDiversity(),
      recentDecisions: this.recentCollapses.slice(-10),
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// REPLACE the current argmax routing with probability field processing.
//
// BEFORE (deterministic):
//   const basins = scoreBasins(queryCoord);
//   const winner = basins.sort((a, b) => b.score - a.score)[0];
//   // Always the same winner for the same input.
//
// AFTER (probabilistic):
//   const probabilityEngine = new ProbabilityFieldEngine();
//
//   const { field, result } = probabilityEngine.processQuery(
//     basins.map(b => ({
//       basinId: b.id,
//       label: b.label,
//       proximityScore: b.score,
//       hebbianWeight: getHebbianWeight(b.id),
//       constitutionalPermitted: checkConstitutional(b.id),
//     })),
//     {
//       kuramotoOrder: kuramotoSync.getOrderParameter(),
//       recentRoutingDiversity: probabilityEngine.computeRoutingDiversity(),
//       dialecticPressure: lastDialecticPressure,
//       stress: sx1.getState().stress,
//       novelty: computeNovelty(queryCoord),
//     },
//     reflectorAdjustments, // Optional: Reflector shapes the field
//   );
//
//   // result.selectedBasinId = the winner (probabilistic, not deterministic)
//   // result.wasCompetitive = was it a close call?
//   // result.branchSuggested = should we explore the alternative?
//   // field.snapshots = how the distribution evolved (for inner monologue)
//
// ── Connect to Branching: ───────────────────────────────────────────────
//
//   if (result.branchSuggested) {
//     // The decision was genuinely uncertain — explore the alternative
//     branchingEngine.explore(
//       result.competitorId, // Start from the runner-up basin
//       competitorCoord,
//       5, // short exploration
//       ...callbacks,
//     );
//   }
//
// ── Connect to Inner Monologue: ─────────────────────────────────────────
//
//   for (const snapshot of field.snapshots) {
//     monologue.push(
//       `[FIELD] Step ${snapshot.step}: ${snapshot.label} ` +
//       `T=${snapshot.temperature.toFixed(2)} ` +
//       `H=${snapshot.entropy.toFixed(2)} ` +
//       `top=${snapshot.topBasin.id}(${snapshot.topBasin.probability.toFixed(2)})`
//     );
//   }
//   monologue.push(
//     `[COLLAPSE] → ${result.selectedLabel} ` +
//     `(p=${result.probability.toFixed(2)}, ` +
//     `T=${result.temperature.toFixed(2)}, ` +
//     `competitive=${result.wasCompetitive})`
//   );
//
// ── Connect to Reflector as Field Shaper: ────────────────────────────────
//
//   // Instead of binary VALIDATE/REJECT, the Reflector shapes the field:
//   const reflectorField = probabilityEngine.createField(metaBasinScores, somatic);
//
//   // Reflector sees the probability distribution and adjusts it:
//   // "This query seems overconfident" → suppress high-confidence basins
//   // "This query is missing risk assessment" → boost risk basins
//   // "This trace contradicts prior learning" → boost contradiction basins
//
//   probabilityEngine.shapeField(field, [
//     { basinId: 'META_OVERCONFIDENCE', adjustment: 0.8, reason: 'Trace shows high confidence without grounding' },
//     { basinId: 'RISK_ASSESSMENT', adjustment: 1.2, reason: 'No risk basins in initial distribution' },
//   ]);
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT CHANGES IN THE ORGANISM:
//
// BEFORE:
//   Query → Score basins → Highest wins → Same result every time
//   The overnight run: 1,071 identical routings. Deterministic.
//
// AFTER:
//   Query → Probability field created → Temperature set by organism state
//   → Reflector shapes distribution → Field anneals → Distribution sharpens
//   → One basin crosses collapse threshold → Decision made (probabilistic)
//   → If competitive, branching explores alternative
//   → Outcome feeds back into Hebbian structure
//   → Next query's field is different because the landscape changed
//
//   Same query at different times can route to different basins.
//   That's not noise. That's the system exploring its own landscape.
//   The Hebbian structure ensures good paths get more probable over time.
//   But they never reach probability 1.0 — there's always some exploration.
//   That's intelligence: exploit what works, explore what might work better.
//
// THE GROCERY STORE MOMENT:
//   You're choosing dinner. Three options are alive.
//   Pasta is most probable (you're tired). Fish is less probable (but fresh).
//   Salad is low probability (you want comfort food).
//   As you think, the distribution shifts. You remember you said you'd eat better.
//   Fish probability rises. Pasta drops. The distribution sharpens.
//   You grab the fish. The moment passes. Irreversible.
//   Tomorrow, "I ate fish last night" reshapes the distribution.
//   Pasta is more probable tomorrow. The landscape evolved.
//
// ═══════════════════════════════════════════════════════════════════════════════
