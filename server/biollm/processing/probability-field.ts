/**
 * PROBABILITY FIELD ENGINE
 * 
 * The Missing Dynamical Layer: Decisions Through Distribution Collapse
 * 
 * This replaces deterministic argmax basin selection with thermodynamic sampling.
 * Instead of always picking the highest-scored basin, we:
 * 1. Convert scores into a probability distribution (softmax with temperature)
 * 2. Allow the Reflector to shape the distribution before collapse
 * 3. Sample from the distribution (genuine choice, genuine regret)
 * 4. Track competitive collapses for branching opportunities
 * 
 * Temperature adapts to somatic state:
 * - Stuck (low routing diversity) → heat up → explore
 * - High stress → cool down → focus
 * - High coherence → cool down → exploit
 */

// Import orbital propagation engine for wave shape through tower geometry
import { getOrbitalEngine, type PropagationResult } from './orbital-propagation';
// Import constitutional silencing for gene-controlled prohibition
import { isConstitutionallySilenced, SILENCED_LOGIT } from '../genetics/constitutional-silence';
import { testEntropyRatio } from './max-of-n-null';

/** Yield to the event loop so Express can handle queued HTTP requests.
 *  The organism processes 6,000+ basins per collapse — without yields,
 *  health checks and diagnostic endpoints time out indefinitely. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ProbabilityField {
  entries: BasinProbability[];
  temperature: number;
  entropy: number;
  peakCount: number;
  isCollapsed: boolean;
  collapsedBasinId: string | null;
  snapshots: FieldSnapshot[];
  cycleId: string;
  createdAt: number;
  collapsedAt: number | null;
}

export interface BasinProbability {
  basinId: string;
  label: string;
  proximityScore: number;
  hebbianWeight: number;
  constitutionalPermitted: boolean;
  logit: number;
  probability: number;
  reflectorAdjustment: number;
}

export interface FieldSnapshot {
  step: number;
  label: string;
  temperature: number;
  entropy: number;
  topBasin: { id: string; probability: number };
  secondBasin: { id: string; probability: number } | null;
  peakCount: number;
  timestamp: number;
}

export interface SomaticInput {
  kuramotoOrder: number;
  recentRoutingDiversity: number;
  dialecticPressure: number;
  stress: number;
  novelty: number;
}

export interface CollapseResult {
  selectedBasinId: string;
  selectedLabel: string;
  probability: number;
  wasCompetitive: boolean;
  competitorId: string | null;
  competitorProbability: number;
  temperature: number;
  entropy: number;
  totalSteps: number;
  branchSuggested: boolean;
  genuineCollapse: boolean;
  entropyRatio: number;
}

export interface ProbabilityFieldConfig {
  baseTemperature: number;
  minTemperature: number;
  maxTemperature: number;
  annealingRate: number;
  stuckDetectionThreshold: number;
  stuckTemperatureBoost: number;
  scatterDetectionThreshold: number;
  scatterTemperatureDrop: number;
  collapseThreshold: number;
  maxEvolutionSteps: number;
  competitiveThreshold: number;
  forbiddenBasinPenalty: number;
  reflectorMaxAdjustment: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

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
  private recentCollapses: Array<{
    basinId: string;
    timestamp: number;
    temperature: number;
    entropy: number;
  }> = [];
  private maxRecentHistory: number = 50;

  // Stats for monitoring
  private totalCollapses: number = 0;
  private totalBranchSuggestions: number = 0;
  private averageCollapseEntropy: number = 0;
  private averageCollapseTemperature: number = 0;

  constructor(config?: Partial<ProbabilityFieldConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // CREATE FIELD: Convert basin scores into probability distribution
  //
  // v2: Now accepts optional logitWeights for voice-specific routing:
  //   REASONER  → proximity-dominant (2.5/1.0/0.5)
  //   REFLECTOR → meta-dominant (0.5/1.5/2.5)
  //
  // Same basins, same manifold, same Hebbian corridors. Different gravity.
  // ─────────────────────────────────────────────────────────────────────────────

  public createField(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
      metaBasinScore?: number;
      modeBoost?: number;
    }>,
    somaticInput: SomaticInput,
    options?: { 
      logitWeights?: { proximity: number; hebbian: number; meta: number };
      temperatureDriver?: 'novelty' | 'dialecticPressure';
    },
  ): ProbabilityField {
    const cycleId = `field_${this.cycleCounter++}_${Date.now()}`;
    const temperature = this.computeAdaptiveTemperature(somaticInput, options?.temperatureDriver);

    // Use voice-specific weights if provided, otherwise use defaults
    const weights = options?.logitWeights || { proximity: 2.0, hebbian: 1.5, meta: 0.5 };

    // Convert scores to logits with voice-specific weighting
    const entries: BasinProbability[] = basinScores.map(b => {
      // ── CONSTITUTIONAL SILENCING: Gene-controlled prohibition ────────────
      // Silenced basins get -Infinity logits — they cannot be selected under
      // any circumstances. This is prohibition by non-existence, the first
      // and strongest layer of the constitutional framework.
      if (isConstitutionallySilenced(b.basinId)) {
        return {
          basinId: b.basinId,
          label: b.label,
          proximityScore: b.proximityScore,
          hebbianWeight: b.hebbianWeight,
          constitutionalPermitted: false, // Silenced = not permitted
          logit: SILENCED_LOGIT, // -Infinity
          probability: 0,
          reflectorAdjustment: 0,
        };
      }

      // Logit = weighted combination of proximity, Hebbian strength, meta-cognitive score,
      // and cognitive mode modulation.
      //   REASONER: proximity * 2.5 + hebbian * 1.0 + meta * 0.5 (pulled by location)
      //   REFLECTOR: proximity * 0.5 + hebbian * 1.5 + meta * 2.5 (pulled by meaning)
      //
      // Mode Layer v1: w_eff = w_hebb + g(mode) * w_mode
      // The modeBoost (0–1) is added to the effective Hebbian weight, scaled by 0.3.
      // This means mode-matching basins get up to 0.3 extra Hebbian equivalent,
      // enough to shift rankings without dominating proximity or meta signals.
      const MODE_WEIGHT = 0.3;
      const effectiveHebbian = b.hebbianWeight + (b.modeBoost ?? 0) * MODE_WEIGHT;
      let logit = 
        b.proximityScore * weights.proximity + 
        effectiveHebbian * weights.hebbian +
        (b.metaBasinScore || 0) * weights.meta;

      // Constitutional penalty: forbidden basins (runtime check) get massive negative logit
      // Note: This is softer than silencing — silenced basins are physically unreachable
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
        probability: 0, // Will be computed by softmax
        reflectorAdjustment: 0,
      };
    });

    // Apply softmax with temperature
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

    this.recordSnapshot(field, 0, 'Initial distribution');

    console.log(`[PROB_FIELD] Created field ${cycleId} with T=${temperature.toFixed(3)}, ` +
      `entropy=${field.entropy.toFixed(3)}, peaks=${field.peakCount}`);

    return field;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SHAPE FIELD: Reflector adjusts logits before collapse
  // ─────────────────────────────────────────────────────────────────────────────

  public shapeField(
    field: ProbabilityField,
    adjustments: Array<{ basinId: string; adjustment: number; reason: string }>,
  ): void {
    if (field.isCollapsed) {
      console.warn(`[PROB_FIELD] Cannot shape collapsed field ${field.cycleId}`);
      return;
    }

    for (const adj of adjustments) {
      const entry = field.entries.find(e => e.basinId === adj.basinId);
      if (!entry) continue;

      // Don't adjust constitutionally forbidden basins
      if (!entry.constitutionalPermitted) continue;

      // Clamp adjustment to prevent extreme swings
      const clamped = Math.max(
        -this.config.reflectorMaxAdjustment,
        Math.min(this.config.reflectorMaxAdjustment, adj.adjustment),
      );

      entry.logit += clamped;
      entry.reflectorAdjustment += clamped;

      console.log(`[PROB_FIELD] Shaped ${entry.label}: ${adj.reason} (Δ=${clamped.toFixed(2)})`);
    }

    // Re-normalize after adjustments
    this.applyTemperatureAndNormalize(field.entries, field.temperature);
    field.entropy = this.computeEntropy(field.entries);
    field.peakCount = this.countPeaks(field.entries);

    this.recordSnapshot(field, field.snapshots.length, 'After Reflector shaping');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // EVOLVE FIELD: Anneal temperature, check if ready to collapse
  // ─────────────────────────────────────────────────────────────────────────────

  public evolveField(field: ProbabilityField): boolean {
    if (field.isCollapsed) return true;

    // Anneal: reduce temperature
    field.temperature = Math.max(
      this.config.minTemperature,
      field.temperature * this.config.annealingRate,
    );

    // Re-normalize with new temperature
    this.applyTemperatureAndNormalize(field.entries, field.temperature);
    field.entropy = this.computeEntropy(field.entries);
    field.peakCount = this.countPeaks(field.entries);

    this.recordSnapshot(
      field,
      field.snapshots.length,
      `Annealing step (T=${field.temperature.toFixed(3)})`,
    );

    // Check if ready to collapse
    const sorted = [...field.entries].sort((a, b) => b.probability - a.probability);
    if (sorted.length > 0 && sorted[0].probability >= this.config.collapseThreshold) {
      return true; // Ready to collapse
    }

    // Also collapse if we've reached max steps
    if (field.snapshots.length >= this.config.maxEvolutionSteps) {
      return true;
    }

    return false;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // COLLAPSE: Sample from the distribution (THE GOD DICE)
  // ─────────────────────────────────────────────────────────────────────────────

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

    // THE GOD DICE: Sample from distribution, not argmax
    const selected = this.sampleFromDistribution(field.entries);

    field.isCollapsed = true;
    field.collapsedBasinId = selected.basinId;
    field.collapsedAt = Date.now();

    // Determine if this was a competitive collapse
    const winner = selected;
    const runnerUp = sorted.find(e => e.basinId !== winner.basinId) || null;
    const wasCompetitive =
      runnerUp !== null &&
      winner.probability - runnerUp.probability < this.config.competitiveThreshold;

    this.recordSnapshot(
      field,
      field.snapshots.length,
      `COLLAPSED → ${winner.label} (p=${winner.probability.toFixed(3)})`,
    );

    // Track for diversity calculation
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
    if (wasCompetitive) this.totalBranchSuggestions++;
    this.averageCollapseEntropy =
      this.averageCollapseEntropy * 0.95 + field.entropy * 0.05;
    this.averageCollapseTemperature =
      this.averageCollapseTemperature * 0.95 + field.temperature * 0.05;

    const permittedCount = field.entries.filter(e => e.constitutionalPermitted).length;
    const entropyTest = testEntropyRatio(field.entropy, permittedCount);

    const result: CollapseResult = {
      selectedBasinId: winner.basinId,
      selectedLabel: winner.label,
      probability: winner.probability,
      wasCompetitive,
      competitorId: runnerUp?.basinId || null,
      competitorProbability: runnerUp?.probability || 0,
      temperature: field.temperature,
      entropy: field.entropy,
      totalSteps: field.snapshots.length,
      branchSuggested: wasCompetitive,
      genuineCollapse: entropyTest.genuine,
      entropyRatio: entropyTest.ratio,
    };

    console.log(
      `[PROB_FIELD] Collapsed ${field.cycleId} → ${winner.label} ` +
        `(p=${winner.probability.toFixed(3)}, competitive=${wasCompetitive}, ` +
        `T=${field.temperature.toFixed(3)}, entropy=${field.entropy.toFixed(3)}, ` +
        `genuine=${entropyTest.genuine}, entropyRatio=${entropyTest.ratio.toFixed(3)})`,
    );
    if (!entropyTest.genuine) {
      console.log(
        `[NULL-HYPOTHESIS] FIELD FLAT: ratio=${entropyTest.ratio.toFixed(3)} > ${entropyTest.threshold} ` +
        `(N=${permittedCount}, maxH=${entropyTest.maxEntropy.toFixed(2)}) — collapse from noise`
      );
    }

    return result;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PROCESS QUERY: Full pipeline (create → PROPAGATE → shape → evolve → collapse)
  //
  // v2: Now accepts optional logitWeights and temperatureDriver for voice-specific routing
  // v3: Now accepts optional queryOrigin and kuramotoPhases for orbital propagation
  //
  // THE THREE DEGREES OF FREEDOM:
  //   1. CHARGE: proximityScore, hebbianWeight (in logits)
  //   2. SPIN: kuramotoPhases (tower synchronization)
  //   3. ORBITAL: wave propagation shape through tower geometry
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Sync version — preserved for callers that need synchronous results.
   * Delegates to the same logic but without event loop yields.
   */
  public processQuery(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
      metaBasinScore?: number;
      towerX?: number;
      towerY?: number;
      zLevel?: number;
      mass?: number;
    }>,
    somaticInput: SomaticInput,
    options?: {
      reflectorAdjustments?: Array<{ basinId: string; adjustment: number; reason: string }>;
      logitWeights?: { proximity: number; hebbian: number; meta: number };
      temperatureDriver?: 'novelty' | 'dialecticPressure';
      queryOrigin?: {
        u: number;
        v: number;
        w: number;
        entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
        sourceVoice: 'REASONER' | 'REFLECTOR';
      };
      kuramotoPhases?: Map<string, number>;
      orbitalWeight?: number;
    },
  ): { field: ProbabilityField; result: CollapseResult; propagation?: PropagationResult } {
    return this._processQueryCore(basinScores, somaticInput, options);
  }

  /**
   * Async version — yields to event loop between major steps so Express
   * can service health checks and diagnostic endpoints while the organism
   * processes 6,000+ basins. Same cognitive output, just polite about
   * sharing the thread.
   */
  public async processQueryAsync(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
      metaBasinScore?: number;
      towerX?: number;
      towerY?: number;
      zLevel?: number;
      mass?: number;
    }>,
    somaticInput: SomaticInput,
    options?: {
      reflectorAdjustments?: Array<{ basinId: string; adjustment: number; reason: string }>;
      logitWeights?: { proximity: number; hebbian: number; meta: number };
      temperatureDriver?: 'novelty' | 'dialecticPressure';
      queryOrigin?: {
        u: number;
        v: number;
        w: number;
        entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
        sourceVoice: 'REASONER' | 'REFLECTOR';
      };
      kuramotoPhases?: Map<string, number>;
      orbitalWeight?: number;
    },
  ): Promise<{ field: ProbabilityField; result: CollapseResult; propagation?: PropagationResult }> {
    return this._processQueryCoreAsync(basinScores, somaticInput, options);
  }

  /**
   * Core implementation shared by sync and async versions.
   */
  private _processQueryCore(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
      metaBasinScore?: number;
      towerX?: number;
      towerY?: number;
      zLevel?: number;
      mass?: number;
    }>,
    somaticInput: SomaticInput,
    options?: {
      reflectorAdjustments?: Array<{ basinId: string; adjustment: number; reason: string }>;
      logitWeights?: { proximity: number; hebbian: number; meta: number };
      temperatureDriver?: 'novelty' | 'dialecticPressure';
      queryOrigin?: {
        u: number;
        v: number;
        w: number;
        entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
        sourceVoice: 'REASONER' | 'REFLECTOR';
      };
      kuramotoPhases?: Map<string, number>;
      orbitalWeight?: number;
    },
  ): { field: ProbabilityField; result: CollapseResult; propagation?: PropagationResult } {
    // 1. Create field with voice-specific weights
    const field = this.createField(basinScores, somaticInput, {
      logitWeights: options?.logitWeights,
      temperatureDriver: options?.temperatureDriver,
    });

    // 2. ORBITAL PROPAGATION: Wave shape through tower geometry
    //    This is the third degree of freedom.
    //    The wave moves through the tower lattice, creating interference patterns.
    //    Basins interact through RKKY oscillations and Kondo screening.
    let propagation: PropagationResult | undefined;
    
    if (options?.queryOrigin && options?.kuramotoPhases) {
      try {
        const orbitalEngine = getOrbitalEngine();
        
        // Check if orbital engine is initialized
        if (orbitalEngine.getStats().totalBasins > 0) {
          // Propagate wave through tower geometry
          propagation = orbitalEngine.propagate(
            options.queryOrigin,
            field.entries.map(e => ({
              basinId: e.basinId,
              logit: e.logit,
              probability: e.probability,
            })),
            field.temperature,
            options.kuramotoPhases,
          );

          // Apply orbital adjustments to logits
          const orbitalWeight = options.orbitalWeight ?? 1.0;
          const adjustments = orbitalEngine.applyToField(field.entries, propagation, orbitalWeight);

          // Log orbital adjustment magnitudes for diagnostics
          const maxAdj = Math.max(...adjustments.map(a => a.orbitalAdjustment));
          const minAdj = Math.min(...adjustments.map(a => a.orbitalAdjustment));
          const avgAdj = adjustments.reduce((s, a) => s + a.orbitalAdjustment, 0) / adjustments.length;
          
          console.log(
            `[PROB_FIELD] Orbital adjustments: voice=${options.queryOrigin?.sourceVoice}, ` +
            `weight=${orbitalWeight}, max=${maxAdj.toFixed(3)}, min=${minAdj.toFixed(3)}, avg=${avgAdj.toFixed(3)}`
          );

          // Re-normalize after orbital adjustment
          this.applyTemperatureAndNormalize(field.entries, field.temperature);
          field.entropy = this.computeEntropy(field.entries);
          field.peakCount = this.countPeaks(field.entries);

          this.recordSnapshot(field, field.snapshots.length, 
            `After orbital propagation (${propagation.dominantDirection}, ` +
            `+${propagation.totalConstructiveNodes}/-${propagation.totalDestructiveNodes} nodes)`);
          
          console.log(
            `[PROB_FIELD] Orbital: ${propagation.dominantDirection} dominant, ` +
            `${propagation.totalConstructiveNodes} constructive / ` +
            `${propagation.totalDestructiveNodes} destructive, ` +
            `reach=${propagation.wavefrontReach.toFixed(1)}`
          );
        }
      } catch (err) {
        // Orbital engine not available or not initialized — continue without it
        console.log('[PROB_FIELD] Orbital propagation skipped (engine not ready):', err);
      }
    }

    // 3. Apply Reflector shaping if provided
    const reflectorAdjustments = options?.reflectorAdjustments;
    if (reflectorAdjustments && reflectorAdjustments.length > 0) {
      this.shapeField(field, reflectorAdjustments);
    }

    // 4. Evolve until ready to collapse
    let ready = false;
    while (!ready) {
      ready = this.evolveField(field);
    }

    // 5. Collapse (sample from distribution)
    const result = this.collapse(field);

    return { field, result, propagation };
  }

  /**
   * Async core — same logic as _processQueryCore but yields between the
   * three heavy phases (create → evolve → collapse). Each phase iterates
   * all 6,600+ entries. The yields let Express service HTTP requests
   * between phases instead of blocking for the entire pipeline.
   */
  private async _processQueryCoreAsync(
    basinScores: Array<{
      basinId: string;
      label: string;
      proximityScore: number;
      hebbianWeight: number;
      constitutionalPermitted: boolean;
      metaBasinScore?: number;
      towerX?: number;
      towerY?: number;
      zLevel?: number;
      mass?: number;
    }>,
    somaticInput: SomaticInput,
    options?: {
      reflectorAdjustments?: Array<{ basinId: string; adjustment: number; reason: string }>;
      logitWeights?: { proximity: number; hebbian: number; meta: number };
      temperatureDriver?: 'novelty' | 'dialecticPressure';
      queryOrigin?: {
        u: number;
        v: number;
        w: number;
        entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
        sourceVoice: 'REASONER' | 'REFLECTOR';
      };
      kuramotoPhases?: Map<string, number>;
      orbitalWeight?: number;
    },
  ): Promise<{ field: ProbabilityField; result: CollapseResult; propagation?: PropagationResult }> {
    // Yield before creating field (6,600+ basin .map + softmax)
    await yieldToEventLoop();

    // 1. Create field
    const field = this.createField(basinScores, somaticInput, {
      logitWeights: options?.logitWeights,
      temperatureDriver: options?.temperatureDriver,
    });

    // 2. Orbital propagation (if configured)
    let propagation: PropagationResult | undefined;
    if (options?.queryOrigin && options?.kuramotoPhases) {
      try {
        const orbitalEngine = getOrbitalEngine();
        if (orbitalEngine.getStats().totalBasins > 0) {
          propagation = orbitalEngine.propagate(
            options.queryOrigin,
            field.entries.map(e => ({
              basinId: e.basinId,
              logit: e.logit,
              probability: e.probability,
            })),
            field.temperature,
            options.kuramotoPhases,
          );
          const orbitalWeight = options.orbitalWeight ?? 1.0;
          orbitalEngine.applyToField(field.entries, propagation, orbitalWeight);
          this.applyTemperatureAndNormalize(field.entries, field.temperature);
          field.entropy = this.computeEntropy(field.entries);
          field.peakCount = this.countPeaks(field.entries);
          this.recordSnapshot(field, field.snapshots.length,
            `After orbital propagation (${propagation.dominantDirection}, ` +
            `+${propagation.totalConstructiveNodes}/-${propagation.totalDestructiveNodes} nodes)`);
        }
      } catch {
        // Orbital engine not available — continue without it
      }
    }

    // 3. Reflector shaping
    const reflectorAdjustments = options?.reflectorAdjustments;
    if (reflectorAdjustments && reflectorAdjustments.length > 0) {
      this.shapeField(field, reflectorAdjustments);
    }

    // Yield before evolution loop (up to 8 rounds × softmax + entropy + sort)
    await yieldToEventLoop();

    // 4. Evolve until ready to collapse (yield between rounds — each round
    // does softmax + entropy + sort over 12K entries)
    let ready = false;
    while (!ready) {
      ready = this.evolveField(field);
      if (!ready) await yieldToEventLoop();
    }

    // Yield before collapse (sort + sample over all entries)
    await yieldToEventLoop();

    // 5. Collapse
    const result = this.collapse(field);

    return { field, result, propagation };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADAPTIVE TEMPERATURE: Somatic state drives exploration/exploitation
  //
  // v2: temperatureDriver selects which somatic signal primarily influences T:
  //   'novelty' (REASONER): T rises with novelty, falls with stress
  //   'dialecticPressure' (REFLECTOR): T rises with dialectic pressure, rises with diversity
  // ─────────────────────────────────────────────────────────────────────────────

  private computeAdaptiveTemperature(
    somatic: SomaticInput,
    temperatureDriver?: 'novelty' | 'dialecticPressure',
  ): number {
    let temperature = this.config.baseTemperature;

    // STUCK DETECTION: If routing diversity is low, heat up to break loops
    // This is THE FIX for the overnight run problem
    if (somatic.recentRoutingDiversity < this.config.stuckDetectionThreshold) {
      temperature += this.config.stuckTemperatureBoost;
      console.log(
        `[PROB_FIELD] Stuck detected (diversity=${somatic.recentRoutingDiversity.toFixed(2)}), ` +
          `boosting temperature by ${this.config.stuckTemperatureBoost}`,
      );
    }

    // SCATTER DETECTION: If entropy is too high, cool down to force decisions
    const normalizedEntropy =
      this.recentCollapses.length > 0
        ? this.averageCollapseEntropy / Math.log(20) // Normalize by max entropy for ~20 basins
        : 0.5;
    if (normalizedEntropy > this.config.scatterDetectionThreshold) {
      temperature -= this.config.scatterTemperatureDrop;
    }

    // Voice-specific temperature modulation
    if (temperatureDriver === 'dialecticPressure') {
      // REFLECTOR: Temperature driven by dialectic pressure and routing diversity
      // More pressure = more exploration, more diversity = higher T (keep exploring)
      temperature += (somatic.dialecticPressure / 100) * 0.5;
      temperature += somatic.recentRoutingDiversity * 0.3;
      // Stress has less effect on Reflector (it thinks under pressure)
      temperature -= somatic.stress * 0.15;
    } else {
      // REASONER (default): Temperature driven by novelty
      // More novelty = more exploration, stress cools down for focus
      temperature += somatic.novelty * 0.5;
      temperature -= somatic.stress * 0.3;
      // Dialectic pressure has less effect on Reasoner
      temperature += (somatic.dialecticPressure / 100) * 0.15;
    }

    // Clamp to valid range
    return Math.max(
      this.config.minTemperature,
      Math.min(this.config.maxTemperature, temperature),
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SOFTMAX WITH TEMPERATURE
  // ─────────────────────────────────────────────────────────────────────────────

  private applyTemperatureAndNormalize(
    entries: BasinProbability[],
    temperature: number,
  ): void {
    if (entries.length === 0) return;

    // Scale logits by temperature
    const scaledLogits = entries.map(e => e.logit / temperature);

    // Subtract max for numerical stability
    const maxLogit = Math.max(...scaledLogits);
    const expValues = scaledLogits.map(l => Math.exp(l - maxLogit));
    const sumExp = expValues.reduce((sum, v) => sum + v, 0);

    // Normalize to probabilities
    for (let i = 0; i < entries.length; i++) {
      entries[i].probability = sumExp > 0 ? expValues[i] / sumExp : 1 / entries.length;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SAMPLE FROM DISTRIBUTION (Not argmax!)
  // ─────────────────────────────────────────────────────────────────────────────

  private sampleFromDistribution(entries: BasinProbability[]): BasinProbability {
    const permitted = entries.filter(e => e.constitutionalPermitted);
    if (permitted.length === 0) {
      throw new Error('No constitutionally permitted basins');
    }

    const totalProb = permitted.reduce((sum, e) => sum + e.probability, 0);
    const roll = Math.random() * totalProb;

    let cumulative = 0;
    for (const entry of permitted) {
      cumulative += entry.probability;
      if (roll <= cumulative) {
        return entry;
      }
    }

    // Fallback to last entry (shouldn't happen with proper probabilities)
    return permitted[permitted.length - 1];
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ENTROPY: Measure of decision uncertainty
  // ─────────────────────────────────────────────────────────────────────────────

  private computeEntropy(entries: BasinProbability[]): number {
    let entropy = 0;
    for (const entry of entries) {
      if (entry.probability > 0) {
        entropy -= entry.probability * Math.log(entry.probability);
      }
    }
    return entropy;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PEAK COUNT: How many significant probability peaks
  // ─────────────────────────────────────────────────────────────────────────────

  private countPeaks(entries: BasinProbability[]): number {
    if (entries.length === 0) return 0;

    const probs = entries.map(e => e.probability);
    const mean = probs.reduce((s, p) => s + p, 0) / probs.length;
    const variance = probs.reduce((s, p) => s + (p - mean) ** 2, 0) / probs.length;
    const stdDev = Math.sqrt(variance);

    // Count entries more than 1 std dev above mean
    return probs.filter(p => p > mean + stdDev).length;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RECORD SNAPSHOT: Track field evolution for debugging
  // ─────────────────────────────────────────────────────────────────────────────

  private recordSnapshot(field: ProbabilityField, step: number, label: string): void {
    const sorted = [...field.entries].sort((a, b) => b.probability - a.probability);

    field.snapshots.push({
      step,
      label,
      temperature: field.temperature,
      entropy: field.entropy,
      topBasin:
        sorted.length > 0
          ? { id: sorted[0].basinId, probability: sorted[0].probability }
          : { id: 'NONE', probability: 0 },
      secondBasin:
        sorted.length > 1
          ? { id: sorted[1].basinId, probability: sorted[1].probability }
          : null,
      peakCount: field.peakCount,
      timestamp: Date.now(),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ROUTING DIVERSITY: Track how varied recent collapses are
  // ─────────────────────────────────────────────────────────────────────────────

  public computeRoutingDiversity(): number {
    if (this.recentCollapses.length < 2) return 0.5; // Neutral when no history

    const uniqueBasins = new Set(this.recentCollapses.map(c => c.basinId));
    return uniqueBasins.size / this.recentCollapses.length;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // GET STATS: For monitoring endpoint
  // ─────────────────────────────────────────────────────────────────────────────

  public getStats() {
    return {
      totalCollapses: this.totalCollapses,
      totalBranchSuggestions: this.totalBranchSuggestions,
      branchSuggestionRate:
        this.totalCollapses > 0
          ? this.totalBranchSuggestions / this.totalCollapses
          : 0,
      averageCollapseEntropy: this.averageCollapseEntropy,
      averageCollapseTemperature: this.averageCollapseTemperature,
      routingDiversity: this.computeRoutingDiversity(),
      recentCollapsesCount: this.recentCollapses.length,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RESET STATS: For testing
  // ─────────────────────────────────────────────────────────────────────────────

  public resetStats(): void {
    this.totalCollapses = 0;
    this.totalBranchSuggestions = 0;
    this.averageCollapseEntropy = 0;
    this.averageCollapseTemperature = 0;
    this.recentCollapses = [];
    this.cycleCounter = 0;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════════════════

let globalProbabilityFieldEngine: ProbabilityFieldEngine | null = null;

export function getProbabilityFieldEngine(): ProbabilityFieldEngine {
  if (!globalProbabilityFieldEngine) {
    globalProbabilityFieldEngine = new ProbabilityFieldEngine();
    console.log('[PROB_FIELD] Initialized global ProbabilityFieldEngine');
  }
  return globalProbabilityFieldEngine;
}

export function resetProbabilityFieldEngine(): void {
  if (globalProbabilityFieldEngine) {
    globalProbabilityFieldEngine.resetStats();
  }
  globalProbabilityFieldEngine = null;
}
