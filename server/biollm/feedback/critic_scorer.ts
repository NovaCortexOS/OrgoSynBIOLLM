/**
 * Critic Scorer - Phase 4
 * 
 * Extracts quality scores from CRITIC and VALIDATOR pool activations.
 * The network evaluates its own output - no external loss function needed.
 * 
 * PRINCIPLES:
 * 1. CRITIC IS THE TEACHER - network evaluates its own output
 * 2. Higher CRITIC activation = better response
 * 3. Self-supervised through internal coherence
 */

import { WorkspaceState } from '../workspace/semantic_workspace';
import { NeuronPool, PoolActivation } from '../training/network_training';

export interface CriticScore {
  coherenceScore: number;
  validityScore: number;
  combinedScore: number;
  criticActivation: number;
  validatorActivation: number;
  confidence: number;
}

export interface ScoringConfig {
  criticWeight: number;
  validatorWeight: number;
  coherenceWeight: number;
  activationThreshold: number;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  criticWeight: 0.4,
  validatorWeight: 0.4,
  coherenceWeight: 0.2,
  activationThreshold: 0.1,
};

export class CriticScorer {
  private config: ScoringConfig;

  constructor(config: Partial<ScoringConfig> = {}) {
    this.config = { ...DEFAULT_SCORING_CONFIG, ...config };
  }

  /**
   * Score a workspace state using CRITIC and VALIDATOR pool activations
   */
  public scoreWorkspace(state: WorkspaceState): CriticScore {
    const criticActivations = state.poolSignatures.CRITIC || [];
    const validatorActivations = state.poolSignatures.VALIDATOR || [];

    const criticActivation = this.meanActivation(criticActivations);
    const validatorActivation = this.meanActivation(validatorActivations);

    const coherenceScore = state.coherence;

    const combinedScore = 
      this.config.criticWeight * criticActivation +
      this.config.validatorWeight * validatorActivation +
      this.config.coherenceWeight * coherenceScore;

    const confidence = this.computeConfidence(criticActivations, validatorActivations);

    return {
      coherenceScore,
      validityScore: validatorActivation,
      combinedScore: Math.max(0, Math.min(1, combinedScore)),
      criticActivation,
      validatorActivation,
      confidence,
    };
  }

  /**
   * Score from raw pool activations (before workspace binding)
   */
  public scorePoolActivations(poolActivations: PoolActivation[]): CriticScore {
    const critic = poolActivations.find(p => p.pool === NeuronPool.CRITIC);
    const validator = poolActivations.find(p => p.pool === NeuronPool.VALIDATOR);

    const criticActivation = critic ? this.meanActivation(critic.activations) : 0;
    const validatorActivation = validator ? this.meanActivation(validator.activations) : 0;

    const combinedScore = 
      this.config.criticWeight * criticActivation +
      this.config.validatorWeight * validatorActivation;

    const confidence = this.computeConfidence(
      critic?.activations || [],
      validator?.activations || []
    );

    return {
      coherenceScore: 0,
      validityScore: validatorActivation,
      combinedScore: Math.max(0, Math.min(1, combinedScore)),
      criticActivation,
      validatorActivation,
      confidence,
    };
  }

  /**
   * Compare two scores - returns positive if first is better
   */
  public compareScores(a: CriticScore, b: CriticScore): number {
    return a.combinedScore - b.combinedScore;
  }

  /**
   * Check if score meets quality threshold
   */
  public meetsThreshold(score: CriticScore, threshold: number = 0.3): boolean {
    return score.combinedScore >= threshold && score.confidence > 0.1;
  }

  private meanActivation(activations: number[]): number {
    if (activations.length === 0) return 0;
    
    const sum = activations.reduce((acc, val) => acc + Math.abs(val), 0);
    return sum / activations.length;
  }

  private computeConfidence(criticActs: number[], validatorActs: number[]): number {
    const criticActive = criticActs.filter(a => Math.abs(a) > this.config.activationThreshold).length;
    const validatorActive = validatorActs.filter(a => Math.abs(a) > this.config.activationThreshold).length;
    
    const totalPossible = criticActs.length + validatorActs.length;
    if (totalPossible === 0) return 0;
    
    return (criticActive + validatorActive) / totalPossible;
  }

  public getConfig(): ScoringConfig {
    return { ...this.config };
  }
}

export const globalCriticScorer = new CriticScorer();
