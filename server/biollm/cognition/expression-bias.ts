/**
 * EXPRESSION BIAS — Genetic Mass Modulation
 * 
 * Applies genetic expression state to basin gravitational mass.
 * This creates a dynamic routing landscape where the genetic state
 * influences which basins attract queries more strongly.
 * 
 * Key Concept:
 * - Each basin can have genetic tags that modulate its effective mass
 * - Active/expressed genes increase basin gravity
 * - Silenced genes decrease basin gravity
 * - This allows the organism to "learn" routing preferences
 * 
 * Formula:
 *   biasedMass = baseMass × expressionMultiplier × chromosomeFactor
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-28
 */

// =============================================================================
// EXPRESSION BIAS CONFIGURATION
// =============================================================================

export const EXPRESSION_BIAS_CONFIG = {
  // Expression level bounds
  MIN_EXPRESSION: 0.1,      // Minimum expression (never zero - prevents division issues)
  MAX_EXPRESSION: 3.0,      // Maximum expression multiplier
  NEUTRAL_EXPRESSION: 1.0,  // No effect
  
  // Chromosome influence weights
  CHR1_COGNITION_WEIGHT: 1.2,   // CHR1 (Cognition) has higher influence
  CHR3_EXECUTIVE_WEIGHT: 1.1,   // CHR3 (Executive) moderate influence
  DEFAULT_CHR_WEIGHT: 1.0,
  
  // Decay rate for expression levels
  EXPRESSION_DECAY_RATE: 0.001,  // Per tick
  
  // Minimum bias factor to apply
  MIN_BIAS_FACTOR: 0.5,
  MAX_BIAS_FACTOR: 2.0,
} as const;

// =============================================================================
// EXPRESSION STATE
// =============================================================================

export interface GeneticExpressionState {
  geneId: string;
  expressionLevel: number;  // 0.0 - 1.0
  isActive: boolean;
  chromosome: string;
  lastExpressed: number;
  decayRate: number;
}

export interface BasinExpressionBias {
  basinId: string;
  baseMass: number;
  biasedMass: number;
  expressionMultiplier: number;
  chromosomeFactor: number;
  activeGenes: string[];
}

// =============================================================================
// EXPRESSION BIAS ENGINE
// =============================================================================

export class ExpressionBiasEngine {
  private geneStates: Map<string, GeneticExpressionState> = new Map();
  private basinBiases: Map<string, BasinExpressionBias> = new Map();
  
  /**
   * Apply expression bias to basin mass.
   * This is the core function that should be called during gravity calculations.
   */
  applyMassBias(
    basinId: string,
    baseMass: number,
    basinGeneticTags?: string[]
  ): number {
    // If no genetic tags, return unmodified mass
    if (!basinGeneticTags || basinGeneticTags.length === 0) {
      return baseMass;
    }
    
    // Compute expression multiplier from active genes
    let expressionMultiplier: number = EXPRESSION_BIAS_CONFIG.NEUTRAL_EXPRESSION;
    let activeGeneCount = 0;
    const activeGenes: string[] = [];
    
    for (const geneTag of basinGeneticTags) {
      const state = this.geneStates.get(geneTag);
      if (state && state.isActive) {
        expressionMultiplier *= (1 + state.expressionLevel * 0.5);
        activeGeneCount++;
        activeGenes.push(geneTag);
      }
    }
    
    // Normalize by gene count to prevent explosion
    if (activeGeneCount > 1) {
      expressionMultiplier = Math.pow(expressionMultiplier, 1 / activeGeneCount);
    }
    
    // Clamp expression multiplier
    expressionMultiplier = Math.max(
      EXPRESSION_BIAS_CONFIG.MIN_EXPRESSION,
      Math.min(EXPRESSION_BIAS_CONFIG.MAX_EXPRESSION, expressionMultiplier)
    );
    
    // Compute chromosome factor (some chromosomes have more influence)
    const chromosomeFactor = this.computeChromosomeFactor(basinGeneticTags);
    
    // Final biased mass
    const biasedMass = baseMass * expressionMultiplier * chromosomeFactor;
    
    // Clamp final result
    const clampedBias = Math.max(
      baseMass * EXPRESSION_BIAS_CONFIG.MIN_BIAS_FACTOR,
      Math.min(baseMass * EXPRESSION_BIAS_CONFIG.MAX_BIAS_FACTOR, biasedMass)
    );
    
    // Cache the bias calculation
    this.basinBiases.set(basinId, {
      basinId,
      baseMass,
      biasedMass: clampedBias,
      expressionMultiplier,
      chromosomeFactor,
      activeGenes,
    });
    
    return clampedBias;
  }
  
  /**
   * Compute chromosome-specific influence factor
   */
  private computeChromosomeFactor(geneticTags: string[]): number {
    let factor = 1.0;
    
    for (const tag of geneticTags) {
      if (tag.includes('CHR1') || tag.includes('COGNITION')) {
        factor *= EXPRESSION_BIAS_CONFIG.CHR1_COGNITION_WEIGHT;
      } else if (tag.includes('CHR3') || tag.includes('EXECUTIVE')) {
        factor *= EXPRESSION_BIAS_CONFIG.CHR3_EXECUTIVE_WEIGHT;
      }
    }
    
    return factor;
  }
  
  /**
   * Register or update a gene's expression state
   */
  setGeneExpression(
    geneId: string,
    expressionLevel: number,
    chromosome: string = 'UNKNOWN'
  ): void {
    const existing = this.geneStates.get(geneId);
    
    this.geneStates.set(geneId, {
      geneId,
      expressionLevel: Math.max(0, Math.min(1, expressionLevel)),
      isActive: expressionLevel > 0.1,
      chromosome,
      lastExpressed: Date.now(),
      decayRate: existing?.decayRate ?? EXPRESSION_BIAS_CONFIG.EXPRESSION_DECAY_RATE,
    });
  }
  
  /**
   * Activate a gene (set expression to high)
   */
  activateGene(geneId: string, chromosome: string = 'UNKNOWN'): void {
    this.setGeneExpression(geneId, 0.8, chromosome);
  }
  
  /**
   * Silence a gene (set expression to low)
   */
  silenceGene(geneId: string): void {
    const existing = this.geneStates.get(geneId);
    if (existing) {
      this.setGeneExpression(geneId, 0.0, existing.chromosome);
    }
  }
  
  /**
   * Decay all gene expressions over time (called by heartbeat)
   */
  decayExpressions(): void {
    for (const [geneId, state] of this.geneStates) {
      if (state.isActive && state.expressionLevel > 0) {
        const newLevel = Math.max(0, state.expressionLevel - state.decayRate);
        this.geneStates.set(geneId, {
          ...state,
          expressionLevel: newLevel,
          isActive: newLevel > 0.1,
        });
      }
    }
  }
  
  /**
   * Get expression state for a gene
   */
  getGeneExpression(geneId: string): GeneticExpressionState | undefined {
    return this.geneStates.get(geneId);
  }
  
  /**
   * Get all active genes
   */
  getActiveGenes(): GeneticExpressionState[] {
    return Array.from(this.geneStates.values()).filter(g => g.isActive);
  }
  
  /**
   * Get bias calculation for a basin
   */
  getBasinBias(basinId: string): BasinExpressionBias | undefined {
    return this.basinBiases.get(basinId);
  }
  
  /**
   * Get statistics
   */
  getStats(): {
    totalGenes: number;
    activeGenes: number;
    avgExpressionLevel: number;
    cachedBiases: number;
  } {
    const genes = Array.from(this.geneStates.values());
    const active = genes.filter(g => g.isActive);
    const avgLevel = genes.length > 0 
      ? genes.reduce((sum, g) => sum + g.expressionLevel, 0) / genes.length 
      : 0;
    
    return {
      totalGenes: genes.length,
      activeGenes: active.length,
      avgExpressionLevel: avgLevel,
      cachedBiases: this.basinBiases.size,
    };
  }
  
  /**
   * Clear all state (for testing)
   */
  reset(): void {
    this.geneStates.clear();
    this.basinBiases.clear();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let globalExpressionBiasEngine: ExpressionBiasEngine | null = null;

export function getExpressionBiasEngine(): ExpressionBiasEngine {
  if (!globalExpressionBiasEngine) {
    globalExpressionBiasEngine = new ExpressionBiasEngine();
  }
  return globalExpressionBiasEngine;
}

export function initExpressionBiasEngine(): ExpressionBiasEngine {
  globalExpressionBiasEngine = new ExpressionBiasEngine();
  return globalExpressionBiasEngine;
}

/**
 * Convenience function for one-shot bias application.
 * Use this in gravity calculations.
 */
export function applyMassBias(
  basinId: string,
  baseMass: number,
  geneticTags?: string[]
): number {
  return getExpressionBiasEngine().applyMassBias(basinId, baseMass, geneticTags);
}
