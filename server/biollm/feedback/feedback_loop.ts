/**
 * Feedback Loop - Phase 4
 * 
 * Closes the loop: Response → CRITIC → Update → Better Response
 * This is how the system improves WITHOUT backprop.
 * 
 * ARCHITECTURE:
 * 1. Get response from decoder
 * 2. Feed response BACK through network (as new input)
 * 3. Measure CRITIC/VALIDATOR activation
 * 4. High score → reinforce this Babel coordinate
 * 5. Low score → suppress this coordinate
 */

import { CriticScorer, CriticScore, globalCriticScorer } from './critic_scorer';
import { globalReinforcementStore } from './reinforcement_store';
import { LinearDecoder, globalDecoder } from '../decoder/linear_decoder';
import { EmbeddingCache, globalEmbeddingCache, CacheEntry } from '../decoder/embedding_cache';
import { SemanticWorkspace, globalWorkspace, WorkspaceState } from '../workspace/semantic_workspace';
import { LiveBioNetwork } from '../training/network_training';
import { ArcPhase } from '../training/corpus_train';

export interface FeedbackResult {
  input: string;
  response: string;
  babelCoordinate: string;
  criticScore: CriticScore;
  reinforced: boolean;
  adjustment: number;
}

export class FeedbackLoop {
  private network: LiveBioNetwork;
  private decoder: LinearDecoder;
  private cache: EmbeddingCache;
  private workspace: SemanticWorkspace;
  private scorer: CriticScorer;
  
  private reinforcementThreshold: number;

  constructor(
    network: LiveBioNetwork,
    decoder: LinearDecoder = globalDecoder,
    cache: EmbeddingCache = globalEmbeddingCache,
    workspace: SemanticWorkspace = globalWorkspace,
    scorer: CriticScorer = globalCriticScorer
  ) {
    this.network = network;
    this.decoder = decoder;
    this.cache = cache;
    this.workspace = workspace;
    this.scorer = scorer;
    
    this.reinforcementThreshold = 0.3;
  }

  /**
   * Score a response by feeding it back through the network
   */
  public scoreResponse(input: string, response: string): CriticScore {
    const combined = `${input} → ${response}`;
    const inputArray = this.textToInput(combined);
    
    const result = this.network.processTurn(inputArray, ArcPhase.AUDIT, true);
    
    if (!result.poolActivations) {
      return {
        coherenceScore: 0,
        validityScore: 0,
        combinedScore: 0,
        criticActivation: 0,
        validatorActivation: 0,
        confidence: 0,
      };
    }
    
    const state = this.workspace.bind(result.poolActivations, 'AUDIT');
    return this.scorer.scoreWorkspace(state);
  }

  /**
   * Reinforce or suppress a Babel coordinate based on score
   */
  public reinforceCoordinate(babelCoord: string, score: number): void {
    globalReinforcementStore.reinforce(babelCoord, score);
  }

  /**
   * Get reinforcement weight for a coordinate
   */
  public getWeight(babelCoord: string): number {
    return globalReinforcementStore.get(babelCoord);
  }

  /**
   * Run a complete feedback step
   */
  public feedbackStep(input: string, response: string, babelCoord: string): FeedbackResult {
    const criticScore = this.scoreResponse(input, response);
    
    const previousWeight = this.getWeight(babelCoord);
    this.reinforceCoordinate(babelCoord, criticScore.combinedScore);
    const newWeight = this.getWeight(babelCoord);
    
    const reinforced = criticScore.combinedScore >= this.reinforcementThreshold;
    
    return {
      input,
      response,
      babelCoordinate: babelCoord,
      criticScore,
      reinforced,
      adjustment: newWeight - previousWeight,
    };
  }

  /**
   * Infer with CRITIC-weighted response selection
   */
  public inferWithFeedback(
    inputText: string,
    arcPhase: ArcPhase
  ): { response: string; babelCoordinate: string; criticScore: CriticScore; weight: number } | null {
    const input = this.textToInput(inputText);
    const result = this.network.processTurn(input, arcPhase, true);
    
    if (!result.poolActivations) {
      return null;
    }
    
    const phaseStr = ArcPhase[arcPhase];
    const state = this.workspace.bind(result.poolActivations, phaseStr);
    const embedding = this.decoder.decode(state);
    
    const exact = this.cache.get(state.babelCoordinate);
    if (exact) {
      const weight = this.getWeight(state.babelCoordinate);
      const criticScore = this.scoreResponse(inputText, exact.response);
      return {
        response: exact.response,
        babelCoordinate: state.babelCoordinate,
        criticScore,
        weight,
      };
    }
    
    const nearest = this.cache.findNearest(embedding, 5);
    if (nearest.length === 0) {
      return {
        response: `[No cached response for ${state.babelCoordinate}]`,
        babelCoordinate: state.babelCoordinate,
        criticScore: { coherenceScore: 0, validityScore: 0, combinedScore: 0, criticActivation: 0, validatorActivation: 0, confidence: 0 },
        weight: 1.0,
      };
    }
    
    let bestEntry = nearest[0];
    let bestScore = (bestEntry.similarity || 0) * this.getWeight(bestEntry.babelCoordinate);
    
    for (const entry of nearest.slice(1)) {
      const weight = this.getWeight(entry.babelCoordinate);
      const weightedScore = (entry.similarity || 0) * weight;
      if (weightedScore > bestScore) {
        bestScore = weightedScore;
        bestEntry = entry;
      }
    }
    
    const criticScore = this.scoreResponse(inputText, bestEntry.response);
    
    return {
      response: bestEntry.response,
      babelCoordinate: state.babelCoordinate,
      criticScore,
      weight: this.getWeight(bestEntry.babelCoordinate),
    };
  }

  /**
   * Train decoder with CRITIC-guided reinforcement
   */
  public trainWithCritic(
    input: string,
    targetResponse: string,
    arcPhase: ArcPhase
  ): { loss: number; criticScore: CriticScore; reinforced: boolean; effectiveLR: number } {
    const inputArray = this.textToInput(input);
    const result = this.network.processTurn(inputArray, arcPhase, true);
    
    if (!result.poolActivations) {
      return { loss: 1, criticScore: { coherenceScore: 0, validityScore: 0, combinedScore: 0, criticActivation: 0, validatorActivation: 0, confidence: 0 }, reinforced: false, effectiveLR: 0 };
    }
    
    const phaseStr = ArcPhase[arcPhase];
    const state = this.workspace.bind(result.poolActivations, phaseStr);
    const targetEmbedding = this.responseToEmbedding(targetResponse);
    
    const criticScore = this.scoreResponse(input, targetResponse);
    
    const baseLR = this.decoder.getConfig().learningRate;
    const effectiveLR = baseLR * (0.5 + criticScore.combinedScore);
    const loss = this.decoder.trainStep(state.stateVector, targetEmbedding, effectiveLR);
    
    const embedding = this.decoder.decode(state);
    this.cache.store(state.babelCoordinate, embedding, targetResponse, phaseStr);
    
    this.reinforceCoordinate(state.babelCoordinate, criticScore.combinedScore);
    
    return {
      loss,
      criticScore,
      reinforced: criticScore.combinedScore >= this.reinforcementThreshold,
      effectiveLR,
    };
  }

  /**
   * Get all reinforcement weights
   */
  public getReinforcementStats(): { weights: Record<string, number>; count: number; avgWeight: number } {
    return globalReinforcementStore.getStats();
  }

  private textToInput(text: string): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(text.length, 64); i++) {
      input[i] = text.charCodeAt(i) / 255;
    }
    return input;
  }

  private responseToEmbedding(response: string): Float32Array {
    const embedding = new Float32Array(128);
    
    let hash = 0;
    for (let i = 0; i < response.length; i++) {
      hash = ((hash << 5) - hash) + response.charCodeAt(i);
      hash = hash & hash;
    }
    
    const seed = Math.abs(hash);
    for (let i = 0; i < embedding.length; i++) {
      const x = Math.sin(seed * (i + 1)) * 10000;
      embedding[i] = x - Math.floor(x);
    }
    
    let norm = 0;
    for (let i = 0; i < embedding.length; i++) {
      norm += embedding[i] * embedding[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= norm;
      }
    }
    
    return embedding;
  }
}
