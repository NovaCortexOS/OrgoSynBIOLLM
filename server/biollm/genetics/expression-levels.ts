/**
 * GENETIC EXPRESSION LEVELS
 * 
 * Lightweight expression level system for the genetic architecture.
 * These are the OUTPUTS of the genetic architecture — the numbers that
 * modulate existing behaviors. Eventually they'll be computed from gene
 * expression (codons → proteins → expression); for now they're computed
 * from organism state directly.
 * 
 * The organism doesn't need genes to think. It needs genes to think
 * ABOUT how it thinks and adjust accordingly. That's what CHR9
 * learning rate annealing IS — the organism observing its own manifold
 * density and deciding to learn slower.
 * 
 * @see GENETIC-ARCHITECTURE-BRIDGE for full specification
 */

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Expression levels for the key chromosomes.
 * Each is a 0-1 multiplier that modulates system behavior.
 */
export interface ExpressionLevels {
  /** CHR7: Metabolic efficiency - ATP regen rate multiplier */
  chr7_metabolic: number;
  
  /** CHR9: Growth/Learning - learning rate multiplier (anneals with manifold density) */
  chr9_growth: number;
  
  /** CHR12: Death/Pruning - pruning aggressiveness (increases with basin count) */
  chr12_death: number;
  
  /** CHR3: Executive - routing complexity threshold (for future three-tier) */
  chr3_executive: number;
  
  /** CHR6: Governance - constitutional strictness (always 1.0, never changes) */
  chr6_governance: number;
}

/**
 * Organism state used to compute expression levels.
 */
export interface OrganismState {
  /** Total weight across all Hebbian corridors */
  totalCorridorWeight: number;
  
  /** Moving average of synthesis rate (syntheses per dialogue) */
  synthesisRate: number;
  
  /** Moving average of aporia rate (aporias per dialogue) */
  aporiaRate: number;
  
  /** Total number of basins in the manifold */
  basinCount: number;
  
  /** Moving average of dialogue coherence */
  averageCoherence: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Configuration for expression level computation.
 */
export interface ExpressionConfig {
  /** CHR9: Corridor weight at which expression reaches minimum */
  chr9_saturationWeight: number;
  
  /** CHR9: Minimum expression level (learning never stops entirely) */
  chr9_minExpression: number;
  
  /** CHR12: Basin count at which pruning reaches maximum */
  chr12_saturationBasins: number;
  
  /** CHR12: Minimum pruning aggressiveness */
  chr12_minPruning: number;
  
  /** CHR12: Maximum pruning aggressiveness */
  chr12_maxPruning: number;
  
  /** CHR7: Synthesis rate for full metabolic health */
  chr7_healthySynthesisRate: number;
}

const DEFAULT_CONFIG: ExpressionConfig = {
  chr9_saturationWeight: 100,   // Full annealing at 100 total corridor weight
  chr9_minExpression: 0.1,      // Never goes below 10% learning rate
  chr12_saturationBasins: 200,  // Full pruning at 200 basins
  chr12_minPruning: 0.3,        // Start at 30% pruning
  chr12_maxPruning: 0.9,        // Cap at 90% pruning
  chr7_healthySynthesisRate: 0.7, // 70% synthesis rate = full metabolic health
};

// ═══════════════════════════════════════════════════════════════════════════════
// EXPRESSION CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Controls gene expression levels based on organism state.
 * 
 * This is the bridge between the genetic specification and the running system.
 * Instead of implementing the full codon → protein → expression pipeline,
 * we compute expression levels directly from organism state. The effect is
 * the same: the organism's behavior adapts to its cognitive health.
 */
export class ExpressionController {
  private levels: ExpressionLevels;
  private config: ExpressionConfig;
  private lastUpdate: number = 0;
  private updateCount: number = 0;

  constructor(config?: Partial<ExpressionConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Initialize at full expression
    this.levels = {
      chr7_metabolic: 1.0,
      chr9_growth: 1.0,
      chr12_death: this.config.chr12_minPruning,
      chr3_executive: 1.0,
      chr6_governance: 1.0,  // Never changes — constitutional
    };
    
    console.log('[EXPRESSION] ExpressionController initialized with full expression levels');
  }

  /**
   * Update expression levels from organism state.
   * Should be called periodically (every N ticks from heartbeat).
   */
  public update(state: OrganismState): void {
    const prevChr9 = this.levels.chr9_growth;
    
    // ── CHR9: Learning rate anneals with manifold density ────────────────
    // Early in training: high expression → large deposits, rapid learning
    // As corridors fill: expression decreases → smaller deposits, selective
    // This is biological learning rate annealing.
    this.levels.chr9_growth = Math.max(
      this.config.chr9_minExpression,
      1.0 - (state.totalCorridorWeight / this.config.chr9_saturationWeight)
    );

    // ── CHR7: Metabolic health tracks cognitive health ───────────────────
    // High synthesis rate → upregulate metabolism → faster ATP regen
    // High aporia rate → downregulate → slower regen, conserve resources
    const cognitiveHealth = Math.max(0, state.synthesisRate - state.aporiaRate);
    this.levels.chr7_metabolic = Math.min(1.0,
      0.5 + (cognitiveHealth / this.config.chr7_healthySynthesisRate) * 0.5
    );

    // ── CHR12: Pruning aggressiveness increases with basin count ─────────
    // Few basins → low pruning (let them grow)
    // Many basins → high pruning (prevent bloat)
    const basinDensity = state.basinCount / this.config.chr12_saturationBasins;
    this.levels.chr12_death = Math.min(
      this.config.chr12_maxPruning,
      this.config.chr12_minPruning + basinDensity * (this.config.chr12_maxPruning - this.config.chr12_minPruning)
    );

    // ── CHR3: Routing complexity (placeholder for three-tier) ────────────
    // High coherence → can use simpler routing (reflexes)
    // Low coherence → need full processing (exploration)
    this.levels.chr3_executive = state.averageCoherence > 0.8 ? 0.5 : 1.0;

    // CHR6 never changes — constitutional strictness is absolute
    this.levels.chr6_governance = 1.0;

    this.lastUpdate = Date.now();
    this.updateCount++;

    // Log significant CHR9 changes (learning rate annealing is the main feature)
    if (Math.abs(this.levels.chr9_growth - prevChr9) > 0.05) {
      console.log(
        `[EXPRESSION] CHR9 annealing: ${prevChr9.toFixed(3)} → ${this.levels.chr9_growth.toFixed(3)} ` +
        `(corridor weight: ${state.totalCorridorWeight.toFixed(1)})`
      );
    }
  }

  /**
   * Get a specific expression level.
   */
  public get(chr: keyof ExpressionLevels): number {
    return this.levels[chr];
  }

  /**
   * Get all expression levels.
   */
  public getAll(): ExpressionLevels {
    return { ...this.levels };
  }

  /**
   * Get stats for monitoring.
   */
  public getStats() {
    return {
      levels: this.getAll(),
      lastUpdate: this.lastUpdate,
      updateCount: this.updateCount,
      config: this.config,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════════════════

let globalExpressionController: ExpressionController | null = null;

export function getExpressionController(): ExpressionController {
  if (!globalExpressionController) {
    globalExpressionController = new ExpressionController();
    console.log('[EXPRESSION] Created global ExpressionController');
  }
  return globalExpressionController;
}

export function resetExpressionController(): void {
  globalExpressionController = null;
}
