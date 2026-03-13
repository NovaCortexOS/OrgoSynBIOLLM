/**
 * BioLLM Corpus Training Loop
 * 
 * This connects the dialogue corpus (with arc phase labels) to the
 * BioLLM evolutionary/gradient training system.
 * 
 * Based on the mathematical framework from Chapters 2-6:
 * - RNN hidden state evolution (Chapter 5)
 * - DAE homolog weight sharing (Chapter 4)
 * - Backpropagation through arc phases (BPTT)
 */

import { BioNeuron } from '../core/neuron';
import { EvolutionarySearch, EvolutionConfig, EvaluationResult } from '../evolution/search';

/**
 * Arc phases from the dialogic training framework
 */
export enum ArcPhase {
  PROMPT = "PROMPT",
  CLARIFICATION = "CLARIFICATION",
  CHALLENGE = "CHALLENGE",
  REFLECTION = "REFLECTION",
  SYNTHESIS = "SYNTHESIS",
  AUDIT = "AUDIT",
}

/**
 * A single turn in a dialogue
 */
export interface DialogueTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  arcPhase: ArcPhase;
  embedding?: Float32Array;  // Pre-computed embedding
}

/**
 * A training sample from the corpus
 */
export interface TrainingSample {
  id: string;
  turns: DialogueTurn[];
  metadata: {
    corpusId: number;
    sessionId?: string;
    quality?: number;  // Human-rated quality if available
  };
}

/**
 * Hidden state for RNN-style processing
 * This persists across dialogue turns
 */
export interface HiddenState {
  h: Float32Array;           // Main hidden state
  c?: Float32Array;          // Cell state (LSTM-like)
  arcPhaseHistory: ArcPhase[];
  turnCount: number;
}

/**
 * Fitness evaluation result
 */
export interface FitnessResult {
  totalFitness: number;
  arcConsistency: number;     // Did phases progress correctly?
  contentQuality: number;     // How well does output match expected?
  constraintSatisfaction: number;  // Homolog consistency, etc.
  perTurnScores: number[];
}

/**
 * Corpus Training Configuration
 */
export interface CorpusTrainingConfig {
  // Corpus connection
  corpusQuery?: string;       // SQL or filter for corpus sampling
  batchSize: number;          // Samples per batch
  maxTurnsPerSample: number;  // Truncate long dialogues
  
  // Evolution parameters
  populationSize: number;
  generations: number;
  eliteCount: number;
  
  // Learning parameters
  hiddenDim: number;          // Hidden state dimension
  useGradients: boolean;      // Use BPTT (true) or pure evolution (false)
  learningRate?: number;      // For gradient mode
  
  // Fitness weights
  arcWeight: number;          // Weight for arc consistency
  contentWeight: number;      // Weight for content quality
  constraintWeight: number;   // Weight for constraint satisfaction
  
  // Callbacks
  onEpochComplete?: (epoch: number, best: FitnessResult) => void;
  onSampleProcessed?: (sample: TrainingSample, fitness: FitnessResult) => void;
}

/**
 * Default configuration
 */
export const DEFAULT_CORPUS_CONFIG: CorpusTrainingConfig = {
  batchSize: 8,
  maxTurnsPerSample: 10,
  populationSize: 32,
  generations: 50,
  eliteCount: 2,
  hiddenDim: 64,
  useGradients: false,  // Start with evolution
  arcWeight: 0.3,
  contentWeight: 0.5,
  constraintWeight: 0.2,
};

/**
 * The main Corpus Training Loop
 */
export class CorpusTrainer {
  private config: CorpusTrainingConfig;
  private corpus: TrainingSample[];
  private currentEpoch: number;
  
  constructor(config: Partial<CorpusTrainingConfig> = {}) {
    this.config = { ...DEFAULT_CORPUS_CONFIG, ...config };
    this.corpus = [];
    this.currentEpoch = 0;
  }
  
  /**
   * Load corpus samples from database or file
   */
  public async loadCorpus(samples: TrainingSample[]): Promise<void> {
    this.corpus = samples;
    console.log(`Loaded ${samples.length} training samples`);
  }
  
  /**
   * Initialize hidden state for a new dialogue
   */
  private initHiddenState(): HiddenState {
    return {
      h: new Float32Array(this.config.hiddenDim),
      c: new Float32Array(this.config.hiddenDim),
      arcPhaseHistory: [],
      turnCount: 0,
    };
  }
  
  /**
   * Process a single turn through the network
   * Returns updated hidden state and output
   */
  private processTurn(
    neuron: BioNeuron,
    turn: DialogueTurn,
    hiddenState: HiddenState
  ): { output: Float32Array; newHiddenState: HiddenState } {
    // Combine input embedding with hidden state
    const embedding = turn.embedding || this.simpleEmbed(turn.content);
    const combinedInput = new Float32Array(this.config.hiddenDim);
    
    // RNN-style combination: input + hidden
    for (let i = 0; i < this.config.hiddenDim; i++) {
      combinedInput[i] = (embedding[i % embedding.length] || 0) + 
                         0.5 * (hiddenState.h[i] || 0);
    }
    
    // Forward pass through BioNeuron
    const output = neuron.forward(combinedInput);
    
    // Update hidden state (simplified RNN update)
    const newH = new Float32Array(this.config.hiddenDim);
    for (let i = 0; i < this.config.hiddenDim; i++) {
      // tanh(output + previous hidden)
      newH[i] = Math.tanh(output[i % output.length] + 0.3 * hiddenState.h[i]);
    }
    
    return {
      output,
      newHiddenState: {
        h: newH,
        c: hiddenState.c,  // For future LSTM extension
        arcPhaseHistory: [...hiddenState.arcPhaseHistory, turn.arcPhase],
        turnCount: hiddenState.turnCount + 1,
      },
    };
  }
  
  /**
   * Simple embedding for testing (replace with real embeddings)
   */
  private simpleEmbed(text: string): Float32Array {
    const embedding = new Float32Array(this.config.hiddenDim);
    for (let i = 0; i < text.length && i < this.config.hiddenDim; i++) {
      embedding[i] = (text.charCodeAt(i) - 64) / 64;  // Normalize to ~[-1, 1]
    }
    return embedding;
  }
  
  /**
   * Evaluate arc phase consistency
   */
  private evaluateArcConsistency(phases: ArcPhase[]): number {
    if (phases.length < 2) return 1.0;
    
    // Expected progression: PROMPT → CLARIFICATION → CHALLENGE → REFLECTION → SYNTHESIS → AUDIT
    const phaseOrder: Record<ArcPhase, number> = {
      [ArcPhase.PROMPT]: 0,
      [ArcPhase.CLARIFICATION]: 1,
      [ArcPhase.CHALLENGE]: 2,
      [ArcPhase.REFLECTION]: 3,
      [ArcPhase.SYNTHESIS]: 4,
      [ArcPhase.AUDIT]: 5,
    };
    
    let progressions = 0;
    let regressions = 0;
    
    for (let i = 1; i < phases.length; i++) {
      const prev = phaseOrder[phases[i - 1]];
      const curr = phaseOrder[phases[i]];
      
      if (curr >= prev) {
        progressions++;
      } else {
        regressions++;
      }
    }
    
    return progressions / (progressions + regressions + 1);
  }
  
  /**
   * Evaluate content quality (simplified)
   */
  private evaluateContentQuality(
    outputs: Float32Array[],
    turns: DialogueTurn[]
  ): number {
    // Compare output patterns to expected patterns
    let totalScore = 0;
    
    for (let i = 0; i < outputs.length; i++) {
      const output = outputs[i];
      const turn = turns[i];
      
      // Simple heuristic: good outputs should have reasonable activation
      const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
      const variance = output.reduce((a, b) => a + (b - avgActivation) ** 2, 0) / output.length;
      
      // Reward moderate activation and variance (not dead, not exploding)
      const activationScore = Math.exp(-Math.abs(avgActivation) * 0.5);
      const varianceScore = Math.min(variance, 1.0);
      
      totalScore += (activationScore + varianceScore) / 2;
    }
    
    return totalScore / outputs.length;
  }
  
  /**
   * Evaluate constraint satisfaction
   */
  private evaluateConstraints(neuron: BioNeuron): number {
    // Check for biological constraints
    let score = 1.0;
    
    // 1. Gene count should be reasonable
    const geneCount = neuron.countGenes();
    if (geneCount < 10) score *= 0.5;  // Too few genes
    if (geneCount > 500) score *= 0.8;  // Too complex
    
    // 2. Connections should be balanced
    const connectionCount = neuron.countConnections();
    const ratio = connectionCount / (geneCount + 1);
    if (ratio < 1) score *= 0.7;   // Underconnected
    if (ratio > 10) score *= 0.7;  // Overconnected
    
    return score;
  }
  
  /**
   * Evaluate a neuron on a training sample
   */
  public async evaluateSample(
    neuron: BioNeuron,
    sample: TrainingSample
  ): Promise<FitnessResult> {
    let hiddenState = this.initHiddenState();
    const outputs: Float32Array[] = [];
    const perTurnScores: number[] = [];
    
    // Truncate if needed
    const turns = sample.turns.slice(0, this.config.maxTurnsPerSample);
    
    // Process each turn sequentially (RNN style)
    for (const turn of turns) {
      const { output, newHiddenState } = this.processTurn(neuron, turn, hiddenState);
      hiddenState = newHiddenState;
      outputs.push(output);
      
      // Per-turn score (for debugging)
      const turnScore = output.reduce((a, b) => a + Math.abs(b), 0) / output.length;
      perTurnScores.push(Math.min(turnScore, 1.0));
    }
    
    // Calculate fitness components
    const arcConsistency = this.evaluateArcConsistency(hiddenState.arcPhaseHistory);
    const contentQuality = this.evaluateContentQuality(outputs, turns);
    const constraintSatisfaction = this.evaluateConstraints(neuron);
    
    // Weighted total
    const totalFitness = 
      this.config.arcWeight * arcConsistency +
      this.config.contentWeight * contentQuality +
      this.config.constraintWeight * constraintSatisfaction;
    
    return {
      totalFitness,
      arcConsistency,
      contentQuality,
      constraintSatisfaction,
      perTurnScores,
    };
  }
  
  /**
   * Create evaluator function for evolutionary search
   */
  private createEvolutionaryEvaluator(): (network: BioNeuron) => Promise<number> {
    return async (network: BioNeuron): Promise<number> => {
      if (this.corpus.length === 0) {
        console.warn('No corpus loaded, using random fitness');
        return Math.random();
      }
      
      // Evaluate on a random batch
      const batch = this.sampleBatch();
      let totalFitness = 0;
      
      for (const sample of batch) {
        const result = await this.evaluateSample(network, sample);
        totalFitness += result.totalFitness;
      }
      
      return totalFitness / batch.length;
    };
  }
  
  /**
   * Sample a batch from the corpus
   */
  private sampleBatch(): TrainingSample[] {
    const batch: TrainingSample[] = [];
    const indices = new Set<number>();
    
    while (batch.length < this.config.batchSize && indices.size < this.corpus.length) {
      const idx = Math.floor(Math.random() * this.corpus.length);
      if (!indices.has(idx)) {
        indices.add(idx);
        batch.push(this.corpus[idx]);
      }
    }
    
    return batch;
  }
  
  /**
   * Run the training loop
   */
  public async train(): Promise<BioNeuron> {
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  BioLLM Corpus Training                                   ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log(`Corpus size: ${this.corpus.length} samples`);
    console.log(`Batch size: ${this.config.batchSize}`);
    console.log(`Generations: ${this.config.generations}`);
    console.log(`Population: ${this.config.populationSize}`);
    console.log();
    
    // Create evolutionary search config
    const evolutionConfig: EvolutionConfig = {
      populationSize: this.config.populationSize,
      generations: this.config.generations,
      eliteCount: this.config.eliteCount,
      tournamentSize: 4,
      crossoverRate: 0.3,
      complexityWeight: 0.0001,
      sharedWeightValues: [-2, -1, -0.5, 0.5, 1, 2],
      evaluateNetwork: this.createEvolutionaryEvaluator(),
      onGeneration: (gen: number, best: EvaluationResult) => {
        if (gen % 5 === 0 || gen === this.config.generations - 1) {
          console.log(
            `Gen ${gen.toString().padStart(3)}: ` +
            `Fitness=${best.meanScore.toFixed(4).padStart(8)} ` +
            `Genes=${best.network.countGenes().toString().padStart(3)}`
          );
        }
        
        if (this.config.onEpochComplete) {
          const fitnessResult: FitnessResult = {
            totalFitness: best.meanScore,
            arcConsistency: 0,  // Would need to track these
            contentQuality: 0,
            constraintSatisfaction: 0,
            perTurnScores: [],
          };
          this.config.onEpochComplete(gen, fitnessResult);
        }
      },
    };
    
    // Run evolution
    const search = new EvolutionarySearch(evolutionConfig);
    console.log('Starting corpus-based evolution...');
    console.log('-'.repeat(60));
    
    const best = await search.run();
    
    console.log('-'.repeat(60));
    console.log();
    console.log('Training complete!');
    console.log(`Best fitness: ${best.metadata.fitness.toFixed(6)}`);
    console.log(`Total genes: ${best.countGenes()}`);
    
    return best;
  }
}

/**
 * Create mock training samples for testing
 */
export function createMockCorpus(count: number): TrainingSample[] {
  const samples: TrainingSample[] = [];
  const phases = Object.values(ArcPhase);
  
  for (let i = 0; i < count; i++) {
    const turnCount = 3 + Math.floor(Math.random() * 5);
    const turns: DialogueTurn[] = [];
    
    for (let t = 0; t < turnCount; t++) {
      turns.push({
        id: `turn_${i}_${t}`,
        role: t % 2 === 0 ? 'user' : 'assistant',
        content: `Mock content for turn ${t} of sample ${i}`,
        arcPhase: phases[Math.min(t, phases.length - 1)],
      });
    }
    
    samples.push({
      id: `sample_${i}`,
      turns,
      metadata: { corpusId: 12 },  // Math corpus ID
    });
  }
  
  return samples;
}

/**
 * Test the corpus trainer
 */
async function testCorpusTrainer(): Promise<void> {
  console.log('Testing Corpus Trainer...\n');
  
  // Create mock corpus
  const corpus = createMockCorpus(50);
  
  // Create trainer
  const trainer = new CorpusTrainer({
    batchSize: 4,
    populationSize: 16,
    generations: 20,
    hiddenDim: 32,
  });
  
  // Load corpus
  await trainer.loadCorpus(corpus);
  
  // Run training
  const best = await trainer.train();
  
  console.log('\nTesting best neuron on new sample...');
  const testSample = createMockCorpus(1)[0];
  const result = await trainer.evaluateSample(best, testSample);
  console.log('Fitness result:', result);
}

// Run test if executed directly
if (require.main === module) {
  testCorpusTrainer().catch(console.error);
}
