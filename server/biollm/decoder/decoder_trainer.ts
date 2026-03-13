/**
 * Decoder Trainer - Phase 3
 * 
 * Training loop that teaches the decoder to map workspace states to embeddings.
 * 
 * TRAINING LOOP:
 * 1. Process input → get WorkspaceState
 * 2. Decode state → get embedding
 * 3. Compare to target embedding (cosine similarity)
 * 4. Update decoder weights (gradient step)
 */

import { LinearDecoder, globalDecoder } from './linear_decoder';
import { EmbeddingCache, globalEmbeddingCache } from './embedding_cache';
import { SemanticWorkspace, globalWorkspace, WorkspaceState } from '../workspace/semantic_workspace';
import { LiveBioNetwork } from '../training/network_training';
import { ArcPhase } from '../training/corpus_train';

export interface TrainingExample {
  input: string;
  targetResponse: string;
  arcPhase: ArcPhase;
}

export interface TrainingResult {
  epochs: number;
  finalLoss: number;
  cacheSize: number;
  examples: number;
}

export class DecoderTrainer {
  private decoder: LinearDecoder;
  private cache: EmbeddingCache;
  private workspace: SemanticWorkspace;
  private network: LiveBioNetwork;

  constructor(
    network: LiveBioNetwork,
    decoder: LinearDecoder = globalDecoder,
    cache: EmbeddingCache = globalEmbeddingCache,
    workspace: SemanticWorkspace = globalWorkspace
  ) {
    this.network = network;
    this.decoder = decoder;
    this.cache = cache;
    this.workspace = workspace;
  }

  /**
   * Train the decoder on a batch of examples
   */
  public train(examples: TrainingExample[], epochs: number = 10): TrainingResult {
    let totalLoss = 0;
    let lossCount = 0;

    for (let epoch = 0; epoch < epochs; epoch++) {
      for (const example of examples) {
        const input = this.textToInput(example.input);
        const result = this.network.processTurn(input, example.arcPhase, true);
        
        if (!result.poolActivations) continue;
        
        const state = this.workspace.bind(result.poolActivations, ArcPhase[example.arcPhase]);
        const targetEmbedding = this.responseToEmbedding(example.targetResponse);
        const loss = this.decoder.trainStep(state.stateVector, targetEmbedding);
        
        totalLoss += loss;
        lossCount++;
        
        if (epoch === epochs - 1) {
          const embedding = this.decoder.decode(state);
          this.cache.store(
            state.babelCoordinate,
            embedding,
            example.targetResponse,
            ArcPhase[example.arcPhase]
          );
        }
      }
    }

    return {
      epochs,
      finalLoss: lossCount > 0 ? totalLoss / lossCount : 0,
      cacheSize: this.cache.getStats().size,
      examples: examples.length,
    };
  }

  /**
   * Infer response from input
   */
  public infer(inputText: string, arcPhase: ArcPhase): { response: string; similarity: number; babelCoordinate: string } | null {
    const input = this.textToInput(inputText);
    const result = this.network.processTurn(input, arcPhase, true);
    
    if (!result.poolActivations) {
      return null;
    }
    
    const state = this.workspace.bind(result.poolActivations, ArcPhase[arcPhase]);
    const embedding = this.decoder.decode(state);
    
    const exact = this.cache.get(state.babelCoordinate);
    if (exact) {
      return {
        response: exact.response,
        similarity: 1.0,
        babelCoordinate: state.babelCoordinate,
      };
    }
    
    const nearest = this.cache.findNearest(embedding, 1);
    if (nearest.length > 0) {
      return {
        response: nearest[0].response,
        similarity: nearest[0].similarity || 0,
        babelCoordinate: state.babelCoordinate,
      };
    }
    
    return {
      response: `[No cached response for Babel coordinate ${state.babelCoordinate}]`,
      similarity: 0,
      babelCoordinate: state.babelCoordinate,
    };
  }

  /**
   * Convert text to network input
   */
  private textToInput(text: string): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(text.length, 64); i++) {
      input[i] = text.charCodeAt(i) / 255;
    }
    return input;
  }

  /**
   * Convert response to target embedding (simple hash-based for now)
   */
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
