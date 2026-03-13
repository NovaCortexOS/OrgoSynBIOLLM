/**
 * Linear Decoder - Phase 3
 * 
 * The "dumb reader" that maps workspace state vectors to semantic embeddings.
 * 
 * PRINCIPLES:
 * 1. Decoder is DUMB - single linear projection only
 * 2. If decoder needs to be smart, the network isn't doing enough
 * 3. All intelligence is in the chromosome topology, decoder just reads
 */

import { WorkspaceState } from '../workspace/semantic_workspace';

export interface DecoderConfig {
  inputDim: number;
  outputDim: number;
  learningRate: number;
}

export const DEFAULT_DECODER_CONFIG: DecoderConfig = {
  inputDim: 22,
  outputDim: 128,
  learningRate: 0.01,
};

export class LinearDecoder {
  private weights: Float32Array;
  private bias: Float32Array;
  private config: DecoderConfig;

  constructor(config: Partial<DecoderConfig> = {}) {
    this.config = { ...DEFAULT_DECODER_CONFIG, ...config };
    
    this.weights = new Float32Array(this.config.inputDim * this.config.outputDim);
    this.bias = new Float32Array(this.config.outputDim);
    
    this.initializeWeights();
  }

  private initializeWeights(): void {
    const scale = Math.sqrt(2.0 / this.config.inputDim);
    for (let i = 0; i < this.weights.length; i++) {
      this.weights[i] = (Math.random() - 0.5) * scale;
    }
    for (let i = 0; i < this.bias.length; i++) {
      this.bias[i] = 0;
    }
  }

  /**
   * Decode workspace state into semantic embedding
   * Simple linear projection: output = input * weights + bias
   */
  public decode(state: WorkspaceState): Float32Array {
    return this.forward(state.stateVector);
  }

  /**
   * Forward pass: linear projection
   */
  public forward(input: Float32Array): Float32Array {
    const output = new Float32Array(this.config.outputDim);
    
    for (let j = 0; j < this.config.outputDim; j++) {
      let sum = this.bias[j];
      for (let i = 0; i < this.config.inputDim; i++) {
        sum += input[i] * this.weights[i * this.config.outputDim + j];
      }
      output[j] = sum;
    }
    
    return this.normalize(output);
  }

  /**
   * L2 normalize embedding (for cosine similarity)
   */
  private normalize(vec: Float32Array): Float32Array {
    let norm = 0;
    for (let i = 0; i < vec.length; i++) {
      norm += vec[i] * vec[i];
    }
    norm = Math.sqrt(norm);
    
    if (norm > 0) {
      for (let i = 0; i < vec.length; i++) {
        vec[i] /= norm;
      }
    }
    
    return vec;
  }

  /**
   * Compute cosine similarity between two embeddings
   */
  public cosineSimilarity(a: Float32Array, b: Float32Array): number {
    let dot = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      dot += a[i] * b[i];
    }
    return dot;
  }

  /**
   * Train step: update weights to minimize 1 - cosine_similarity
   * @param learningRateOverride Optional learning rate (for CRITIC-guided training)
   */
  public trainStep(input: Float32Array, targetEmbedding: Float32Array, learningRateOverride?: number): number {
    const predicted = this.forward(input);
    const loss = 1 - this.cosineSimilarity(predicted, targetEmbedding);
    
    const lr = learningRateOverride ?? this.config.learningRate;
    
    for (let j = 0; j < this.config.outputDim; j++) {
      const grad = -targetEmbedding[j];
      
      for (let i = 0; i < this.config.inputDim; i++) {
        this.weights[i * this.config.outputDim + j] -= lr * grad * input[i];
      }
      this.bias[j] -= lr * grad;
    }
    
    return loss;
  }

  /**
   * Get config for serialization
   */
  public getConfig(): DecoderConfig {
    return { ...this.config };
  }

  /**
   * Export weights for persistence
   */
  public exportWeights(): { weights: number[]; bias: number[] } {
    return {
      weights: Array.from(this.weights),
      bias: Array.from(this.bias),
    };
  }

  /**
   * Import weights from persistence
   */
  public importWeights(data: { weights: number[]; bias: number[] }): void {
    this.weights = new Float32Array(data.weights);
    this.bias = new Float32Array(data.bias);
  }
}

export const globalDecoder = new LinearDecoder();
