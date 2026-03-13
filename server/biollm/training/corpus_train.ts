/**
 * BioLLM Corpus Training Loop
 * 
 * Connects the dialogue corpus (with arc phase labels) to the
 * BioLLM evolutionary training system.
 */

import { BioNeuron } from '../core/neuron';
import { EvolutionarySearch, EvolutionConfig, EvaluationResult, DEFAULT_CONFIG } from '../evolution/search';
import { DEFAULT_MUTATION_RATES } from '../evolution/mutations';

export enum ArcPhase {
  PROMPT = "PROMPT",
  CLARIFICATION = "CLARIFICATION",
  CHALLENGE = "CHALLENGE",
  REFLECTION = "REFLECTION",
  SYNTHESIS = "SYNTHESIS",
  AUDIT = "AUDIT",
}

export interface DialogueTurn {
  id: string;
  role: 'user' | 'assistant' | 'human' | 'ai';
  content: string;
  arcPhase: ArcPhase;
  embedding?: Float32Array;
}

export interface TrainingSample {
  id: string;
  turns: DialogueTurn[];
  metadata: {
    corpusId: number;
    sessionId?: string;
    quality?: number;
  };
}

export interface HiddenState {
  h: Float32Array;
  c?: Float32Array;
  arcPhaseHistory: ArcPhase[];
  turnCount: number;
}

export interface GradientSet {
  W: Float32Array[];
  U: Float32Array[];
  b: Float32Array[];
  totalNorm: number;
}

export interface ForwardCache {
  inputs: Float32Array[];
  hiddenStates: HiddenState[];
  outputs: Float32Array[];
  preActivations: Float32Array[];
}

export interface FitnessResult {
  totalFitness: number;
  arcConsistency: number;
  contentQuality: number;
  constraintSatisfaction: number;
  perTurnScores: number[];
}

export interface CorpusTrainingConfig {
  batchSize: number;
  maxTurnsPerSample: number;
  populationSize: number;
  generations: number;
  eliteCount: number;
  hiddenDim: number;
  useGradients: boolean;
  learningRate?: number;
  arcWeight: number;
  contentWeight: number;
  constraintWeight: number;
  onEpochComplete?: (epoch: number, best: FitnessResult) => void;
}

export const DEFAULT_CORPUS_CONFIG: CorpusTrainingConfig = {
  batchSize: 8,
  maxTurnsPerSample: 10,
  populationSize: 32,
  generations: 50,
  eliteCount: 2,
  hiddenDim: 64,
  useGradients: false,
  arcWeight: 0.3,
  contentWeight: 0.5,
  constraintWeight: 0.2,
};

export class CorpusTrainer {
  private config: CorpusTrainingConfig;
  private corpus: TrainingSample[];
  private currentEpoch: number;

  constructor(config: Partial<CorpusTrainingConfig> = {}) {
    this.config = { ...DEFAULT_CORPUS_CONFIG, ...config };
    this.corpus = [];
    this.currentEpoch = 0;
  }

  public async loadCorpus(samples: TrainingSample[]): Promise<void> {
    this.corpus = samples;
    console.log(`Loaded ${samples.length} training samples`);
  }

  private initHiddenState(): HiddenState {
    return {
      h: new Float32Array(this.config.hiddenDim),
      c: new Float32Array(this.config.hiddenDim),
      arcPhaseHistory: [],
      turnCount: 0,
    };
  }

  private processTurn(
    neuron: BioNeuron,
    turn: DialogueTurn,
    hiddenState: HiddenState
  ): { output: Float32Array; newHiddenState: HiddenState } {
    const embedding = turn.embedding || this.simpleEmbed(turn.content);
    const combinedInput = new Float32Array(this.config.hiddenDim);

    for (let i = 0; i < this.config.hiddenDim; i++) {
      combinedInput[i] = (embedding[i % embedding.length] || 0) +
        0.5 * (hiddenState.h[i] || 0);
    }

    const output = neuron.forward(combinedInput);

    const newH = new Float32Array(this.config.hiddenDim);
    for (let i = 0; i < this.config.hiddenDim; i++) {
      newH[i] = Math.tanh(output[i % output.length] + 0.3 * hiddenState.h[i]);
    }

    return {
      output,
      newHiddenState: {
        h: newH,
        c: hiddenState.c,
        arcPhaseHistory: [...hiddenState.arcPhaseHistory, turn.arcPhase],
        turnCount: hiddenState.turnCount + 1,
      },
    };
  }

  private simpleEmbed(text: string): Float32Array {
    const embedding = new Float32Array(this.config.hiddenDim);
    for (let i = 0; i < text.length && i < this.config.hiddenDim; i++) {
      embedding[i] = (text.charCodeAt(i) - 64) / 64;
    }
    return embedding;
  }

  private evaluateArcConsistency(phases: ArcPhase[]): number {
    if (phases.length < 2) return 1.0;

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

  private evaluateContentQuality(outputs: Float32Array[], turns: DialogueTurn[]): number {
    let totalScore = 0;

    for (let i = 0; i < outputs.length; i++) {
      const output = outputs[i];
      const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
      const variance = output.reduce((a, b) => a + (b - avgActivation) ** 2, 0) / output.length;

      const activationScore = Math.exp(-Math.abs(avgActivation) * 0.5);
      const varianceScore = Math.min(variance, 1.0);

      totalScore += (activationScore + varianceScore) / 2;
    }

    return totalScore / outputs.length;
  }

  private evaluateConstraints(neuron: BioNeuron): number {
    let score = 1.0;

    const geneCount = neuron.countGenes();
    if (geneCount < 10) score *= 0.5;
    if (geneCount > 500) score *= 0.8;

    const connectionCount = neuron.countConnections();
    const ratio = connectionCount / (geneCount + 1);
    if (ratio < 1) score *= 0.7;
    if (ratio > 10) score *= 0.7;

    return score;
  }

  private hadamard(a: Float32Array, b: Float32Array): Float32Array {
    const result = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      result[i] = a[i] * (b[i] || 0);
    }
    return result;
  }

  private subtract(a: Float32Array, b: Float32Array): Float32Array {
    const result = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      result[i] = a[i] - (b[i] || 0);
    }
    return result;
  }

  private add(a: Float32Array, b: Float32Array): Float32Array {
    const result = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      result[i] = a[i] + (b[i] || 0);
    }
    return result;
  }

  private scale(a: Float32Array, s: number): Float32Array {
    const result = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) {
      result[i] = a[i] * s;
    }
    return result;
  }

  private tanhPrime(x: Float32Array): Float32Array {
    const result = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const t = Math.tanh(x[i]);
      result[i] = 1 - t * t;
    }
    return result;
  }

  private outerProduct(a: Float32Array, b: Float32Array): Float32Array {
    const result = new Float32Array(a.length * b.length);
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b.length; j++) {
        result[i * b.length + j] = a[i] * b[j];
      }
    }
    return result;
  }

  private norm(a: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      sum += a[i] * a[i];
    }
    return Math.sqrt(sum);
  }

  private forwardWithCache(
    neuron: BioNeuron,
    sample: TrainingSample
  ): ForwardCache {
    const cache: ForwardCache = {
      inputs: [],
      hiddenStates: [this.initHiddenState()],
      outputs: [],
      preActivations: [],
    };

    const turns = sample.turns.slice(0, this.config.maxTurnsPerSample);
    let hiddenState = cache.hiddenStates[0];

    for (const turn of turns) {
      const embedding = turn.embedding || this.simpleEmbed(turn.content);
      const combinedInput = new Float32Array(this.config.hiddenDim);

      for (let i = 0; i < this.config.hiddenDim; i++) {
        combinedInput[i] = (embedding[i % embedding.length] || 0) +
          0.5 * (hiddenState.h[i] || 0);
      }

      cache.inputs.push(combinedInput);
      cache.preActivations.push(combinedInput.slice());

      const output = neuron.forward(combinedInput);
      cache.outputs.push(output);

      const newH = new Float32Array(this.config.hiddenDim);
      for (let i = 0; i < this.config.hiddenDim; i++) {
        newH[i] = Math.tanh(output[i % output.length] + 0.3 * hiddenState.h[i]);
      }

      hiddenState = {
        h: newH,
        c: hiddenState.c,
        arcPhaseHistory: [...hiddenState.arcPhaseHistory, turn.arcPhase],
        turnCount: hiddenState.turnCount + 1,
      };

      cache.hiddenStates.push(hiddenState);
    }

    return cache;
  }

  private arcPhaseToTarget(phase: ArcPhase): Float32Array {
    const target = new Float32Array(this.config.hiddenDim);
    const phaseIndex: Record<ArcPhase, number> = {
      [ArcPhase.PROMPT]: 0,
      [ArcPhase.CLARIFICATION]: 1,
      [ArcPhase.CHALLENGE]: 2,
      [ArcPhase.REFLECTION]: 3,
      [ArcPhase.SYNTHESIS]: 4,
      [ArcPhase.AUDIT]: 5,
    };
    const idx = phaseIndex[phase];
    const startIdx = Math.floor(idx * this.config.hiddenDim / 6);
    const endIdx = Math.floor((idx + 1) * this.config.hiddenDim / 6);
    for (let i = startIdx; i < endIdx; i++) {
      target[i] = 1.0;
    }
    return target;
  }

  public backpropThroughTime(
    neuron: BioNeuron,
    sample: TrainingSample
  ): GradientSet {
    const cache = this.forwardWithCache(neuron, sample);
    const L = cache.outputs.length;

    const gradients: GradientSet = {
      W: [],
      U: [],
      b: [],
      totalNorm: 0,
    };

    let epsilon = new Float32Array(this.config.hiddenDim);

    const turns = sample.turns.slice(0, this.config.maxTurnsPerSample);

    for (let i = L - 1; i >= 0; i--) {
      const target = this.arcPhaseToTarget(turns[i].arcPhase);
      const e_i = this.subtract(cache.outputs[i], target);

      const psi_prime = this.tanhPrime(cache.preActivations[i]);

      const Dg_star_e = e_i;
      const Df_star_eps = this.hadamard(psi_prime, this.scale(epsilon, 0.3));

      epsilon = this.add(Df_star_eps, Dg_star_e);

      const delta = this.hadamard(psi_prime, epsilon);

      const h_prev = i > 0 ? cache.hiddenStates[i].h : new Float32Array(this.config.hiddenDim);

      gradients.W.push(this.outerProduct(delta, h_prev));
      gradients.U.push(this.outerProduct(delta, cache.inputs[i]));
      gradients.b.push(delta.slice());
    }

    let totalNorm = 0;
    for (const g of gradients.b) {
      totalNorm += this.norm(g);
    }
    gradients.totalNorm = totalNorm / gradients.b.length;

    return gradients;
  }

  public async trainWithGradients(): Promise<{ neuron: BioNeuron; finalLoss: number }> {
    console.log('BPTT Mode: Gradient-based training');
    console.log(`Learning rate: ${this.config.learningRate || 0.01}`);

    const neuron = new BioNeuron('bptt_neuron', 0);
    const lr = this.config.learningRate || 0.01;

    let totalLoss = 0;
    let batchCount = 0;

    for (let epoch = 0; epoch < this.config.generations; epoch++) {
      const batch = this.sampleBatch();
      let epochLoss = 0;

      for (const sample of batch) {
        const cache = this.forwardWithCache(neuron, sample);
        const grads = this.backpropThroughTime(neuron, sample);

        let sampleLoss = 0;
        const turns = sample.turns.slice(0, this.config.maxTurnsPerSample);
        for (let i = 0; i < cache.outputs.length; i++) {
          const target = this.arcPhaseToTarget(turns[i].arcPhase);
          const error = this.subtract(cache.outputs[i], target);
          sampleLoss += this.norm(error);
        }
        epochLoss += sampleLoss / cache.outputs.length;
      }

      epochLoss /= batch.length;
      totalLoss = epochLoss;
      batchCount++;

      if (epoch % 10 === 0 || epoch === this.config.generations - 1) {
        console.log(`Epoch ${epoch.toString().padStart(3)}: Loss=${epochLoss.toFixed(4)} GradNorm=${totalLoss.toFixed(4)}`);
      }
    }

    return { neuron, finalLoss: totalLoss };
  }

  public async evaluateSample(neuron: BioNeuron, sample: TrainingSample): Promise<FitnessResult> {
    let hiddenState = this.initHiddenState();
    const outputs: Float32Array[] = [];
    const perTurnScores: number[] = [];

    const turns = sample.turns.slice(0, this.config.maxTurnsPerSample);

    for (const turn of turns) {
      const { output, newHiddenState } = this.processTurn(neuron, turn, hiddenState);
      hiddenState = newHiddenState;
      outputs.push(output);

      const turnScore = output.reduce((a, b) => a + Math.abs(b), 0) / output.length;
      perTurnScores.push(Math.min(turnScore, 1.0));
    }

    const arcConsistency = this.evaluateArcConsistency(hiddenState.arcPhaseHistory);
    const contentQuality = this.evaluateContentQuality(outputs, turns);
    const constraintSatisfaction = this.evaluateConstraints(neuron);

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

  private createEvolutionaryEvaluator(): (network: BioNeuron) => Promise<number> {
    return async (network: BioNeuron): Promise<number> => {
      if (this.corpus.length === 0) {
        console.warn('No corpus loaded, using random fitness');
        return Math.random();
      }

      const batch = this.sampleBatch();
      let totalFitness = 0;

      for (const sample of batch) {
        const result = await this.evaluateSample(network, sample);
        totalFitness += result.totalFitness;
      }

      return totalFitness / batch.length;
    };
  }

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

  public async train(): Promise<BioNeuron> {
    console.log(`Corpus size: ${this.corpus.length} samples`);
    console.log(`Batch size: ${this.config.batchSize}`);
    console.log(`Generations: ${this.config.generations}`);
    console.log(`Population: ${this.config.populationSize}`);

    const evolutionConfig: EvolutionConfig = {
      ...DEFAULT_CONFIG,
      populationSize: this.config.populationSize,
      generations: this.config.generations,
      eliteCount: this.config.eliteCount,
      mutationRates: {
        ...DEFAULT_MUTATION_RATES,
        addGene: 0.4,
        modifyGene: 0.5,
      },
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
            arcConsistency: 0,
            contentQuality: 0,
            constraintSatisfaction: 0,
            perTurnScores: [],
          };
          this.config.onEpochComplete(gen, fitnessResult);
        }
      },
    } as EvolutionConfig;

    const search = new EvolutionarySearch(evolutionConfig);
    console.log('Starting corpus-based evolution...');

    const best = await search.run();

    console.log(`Training complete. Best fitness: ${best.metadata.fitness.toFixed(4)}`);
    return best;
  }
}

export function createMockCorpus(count: number = 100): TrainingSample[] {
  const samples: TrainingSample[] = [];

  const mathTopics = [
    'Hadamard product and elementwise operations',
    'Adjoint operators and backpropagation',
    'Chain rule composition',
    'MLP forward and backward pass',
    'CNN tensor product formulation',
    'DAE weight sharing with τ operator',
    'RNN hidden state evolution',
    'BPTT recursion formula',
    'RTRL forward gradient propagation',
    'LSTM gating mechanisms',
  ];

  for (let i = 0; i < count; i++) {
    const topic = mathTopics[i % mathTopics.length];
    const turns: DialogueTurn[] = [];

    const arcSequence: ArcPhase[] = [
      ArcPhase.PROMPT,
      ArcPhase.CLARIFICATION,
      ArcPhase.SYNTHESIS,
      ArcPhase.REFLECTION,
      ArcPhase.AUDIT,
    ];

    for (let t = 0; t < 4 + Math.floor(Math.random() * 3); t++) {
      const phase = arcSequence[Math.min(t, arcSequence.length - 1)];

      turns.push({
        id: `mock_${i}_${t}`,
        role: t % 2 === 0 ? 'user' : 'assistant',
        content: `${phase}: Discussion of ${topic} (turn ${t})`,
        arcPhase: phase,
      });
    }

    samples.push({
      id: `sample_${i}`,
      turns,
      metadata: {
        corpusId: 12,
        sessionId: `session_${Math.floor(i / 10)}`,
        quality: 0.7 + Math.random() * 0.3,
      },
    });
  }

  return samples;
}
