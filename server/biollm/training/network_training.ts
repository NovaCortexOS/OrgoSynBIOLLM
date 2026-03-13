/**
 * BioLLM Network Training System
 * 
 * Implements GPT-5's three paths:
 *   A) Make it alive - routing, diversity penalties, anti-collapse
 *   B) Make it evolvable - synapse mutations, topology evolution
 *   C) Make it learn - corpus training on BioNetwork (not BioNeuron)
 */

import { BioNeuron } from '../core/neuron';
import { wannController, WANN_WEIGHT_VALUES_FAST } from '../core/wann';
import {
  ProtocolNetwork,
  InterneuronBus,
  IntegrationMethod,
  createProtocolSynapse,
  ProtocolSynapse,
  SignalType,
} from '../core/interneuron_protocol';
import { ArcPhase, TrainingSample, DialogueTurn } from './corpus_train';

// ═══════════════════════════════════════════════════════════════════════════════
// PATH A: MAKE IT ALIVE - Input Routing & Anti-Collapse
// ═══════════════════════════════════════════════════════════════════════════════

export enum NeuronPool {
  SENSORY = "SENSORY",
  CRITIC = "CRITIC",
  INTEGRATOR = "INTEGRATOR",
  VALIDATOR = "VALIDATOR",
  MEMORY = "MEMORY",
  RELAY = "RELAY",
  OUTPUT = "OUTPUT",
}

const ARC_PHASE_ROUTING: Record<ArcPhase, NeuronPool[]> = {
  [ArcPhase.PROMPT]: [NeuronPool.SENSORY],
  [ArcPhase.CLARIFICATION]: [NeuronPool.SENSORY, NeuronPool.MEMORY],
  [ArcPhase.CHALLENGE]: [NeuronPool.CRITIC],
  [ArcPhase.REFLECTION]: [NeuronPool.MEMORY, NeuronPool.INTEGRATOR],
  [ArcPhase.SYNTHESIS]: [NeuronPool.INTEGRATOR],
  [ArcPhase.AUDIT]: [NeuronPool.VALIDATOR],
};

export interface LiveNetworkConfig {
  sensoryCount: number;
  criticCount: number;
  integratorCount: number;
  validatorCount: number;
  memoryCount: number;
  relayCount: number;
  outputCount: number;
  timestepsPerTurn: number;
  integrationMethod: IntegrationMethod;
  diversityWeight: number;
  inhibitoryBalanceWeight: number;
  sharedWeight: number;
}

export const DEFAULT_LIVE_CONFIG: LiveNetworkConfig = {
  sensoryCount: 4,
  criticCount: 3,
  integratorCount: 4,
  validatorCount: 2,
  memoryCount: 3,
  relayCount: 4,
  outputCount: 2,
  timestepsPerTurn: 3,
  integrationMethod: IntegrationMethod.SUMMATION,
  diversityWeight: 0.2,
  inhibitoryBalanceWeight: 0.1,
  sharedWeight: 1.0,
};

export interface PoolActivation {
  pool: NeuronPool;
  activations: number[];
  meanActivation: number;
  neuronsActive: number;
}

export interface TurnResult {
  finalOutput: Float32Array;
  diversity: number;
  inhibitoryBalance: number;
  neuronsActivated: number;
  timesteps: number;
  poolActivations?: PoolActivation[];
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class LiveBioNetwork {
  public readonly id: string;
  private protocol: ProtocolNetwork;
  private config: LiveNetworkConfig;
  private pools: Map<NeuronPool, string[]>;
  private neuronToPool: Map<string, NeuronPool>;
  private allNeuronIds: string[];
  private allSynapses: ProtocolSynapse[];
  
  public metadata: {
    generation: number;
    parentId?: string;
    fitness: number;
    totalNeurons: number;
    totalSynapses: number;
  };
  
  constructor(id: string, config: Partial<LiveNetworkConfig> = {}) {
    this.id = id;
    this.config = { ...DEFAULT_LIVE_CONFIG, ...config };
    this.protocol = new ProtocolNetwork({
      integrationMethod: this.config.integrationMethod,
      firingThreshold: 0.4,
      refractoryPeriod: 1,
      logAllSignals: false,
    });
    
    this.pools = new Map();
    this.neuronToPool = new Map();
    this.allNeuronIds = [];
    this.allSynapses = [];
    
    this.metadata = {
      generation: 0,
      fitness: 0,
      totalNeurons: 0,
      totalSynapses: 0,
    };
    
    this.buildNetwork();
  }
  
  private buildNetwork(): void {
    for (const pool of Object.values(NeuronPool)) {
      this.pools.set(pool as NeuronPool, []);
    }
    
    this.createPool(NeuronPool.SENSORY, this.config.sensoryCount);
    this.createPool(NeuronPool.CRITIC, this.config.criticCount);
    this.createPool(NeuronPool.INTEGRATOR, this.config.integratorCount);
    this.createPool(NeuronPool.VALIDATOR, this.config.validatorCount);
    this.createPool(NeuronPool.MEMORY, this.config.memoryCount);
    this.createPool(NeuronPool.RELAY, this.config.relayCount);
    this.createPool(NeuronPool.OUTPUT, this.config.outputCount);
    
    this.createInitialSynapses();
    this.updateMetadata();
  }
  
  private createPool(pool: NeuronPool, count: number): void {
    const poolNeurons = this.pools.get(pool)!;
    
    for (let i = 0; i < count; i++) {
      const neuronId = `${this.id}_${pool.toLowerCase()}_${i}`;
      const neuron = new BioNeuron(neuronId);
      neuron.setSharedWeight(this.config.sharedWeight);
      
      this.protocol.addNeuron(neuron);
      poolNeurons.push(neuronId);
      this.neuronToPool.set(neuronId, pool);
      this.allNeuronIds.push(neuronId);
    }
  }
  
  private createInitialSynapses(): void {
    this.connectPools(NeuronPool.SENSORY, NeuronPool.RELAY, 0.6, 0.8);
    this.connectPools(NeuronPool.SENSORY, NeuronPool.MEMORY, 0.4, 0.7);
    this.connectPools(NeuronPool.CRITIC, NeuronPool.INTEGRATOR, 0.5, 0.8, 0.7);
    this.connectPools(NeuronPool.MEMORY, NeuronPool.INTEGRATOR, 0.5, 0.6);
    this.connectPools(NeuronPool.MEMORY, NeuronPool.RELAY, 0.3, 0.5);
    this.connectPools(NeuronPool.RELAY, NeuronPool.INTEGRATOR, 0.6, 0.7);
    this.connectPools(NeuronPool.RELAY, NeuronPool.OUTPUT, 0.4, 0.6);
    this.connectPools(NeuronPool.INTEGRATOR, NeuronPool.OUTPUT, 0.8, 0.9);
    this.connectPools(NeuronPool.VALIDATOR, NeuronPool.INTEGRATOR, 0.4, 0.5, 0.8);
    this.connectPools(NeuronPool.OUTPUT, NeuronPool.VALIDATOR, 0.6, 0.7);
    this.connectPools(NeuronPool.MEMORY, NeuronPool.MEMORY, 0.3, 0.4, 0.1);
  }
  
  private connectPools(
    sourcePool: NeuronPool,
    targetPool: NeuronPool,
    density: number,
    strength: number,
    inhibitoryRatio: number = 0.2
  ): void {
    const sourceNeurons = this.pools.get(sourcePool) || [];
    const targetNeurons = this.pools.get(targetPool) || [];
    
    for (const sourceId of sourceNeurons) {
      for (const targetId of targetNeurons) {
        if (sourceId === targetId) continue;
        
        if (Math.random() < density) {
          const type = Math.random() < inhibitoryRatio ? 'INHIBITORY' : 'EXCITATORY';
          // WANN: Use fixed strength of 1.0 - actual weight comes from shared controller
          const synapse = this.protocol.connect(
            sourceId,
            targetId,
            type as "EXCITATORY" | "INHIBITORY",
            1.0, // Synapse strength fixed at 1.0 per WANN
            Math.random() < 0.2 ? 1 : 0
          );
          this.allSynapses.push(synapse);
        }
      }
    }
  }
  
  public routeInput(input: Float32Array, arcPhase: ArcPhase): Map<string, Float32Array> {
    const externalInputs = new Map<string, Float32Array>();
    const targetPools = ARC_PHASE_ROUTING[arcPhase];
    
    let inputHash = 0;
    for (let i = 0; i < input.length; i++) {
      inputHash = ((inputHash << 5) - inputHash) + Math.floor(input[i] * 1000);
      inputHash = inputHash & inputHash;
    }
    
    let neuronIdx = 0;
    for (const pool of targetPools) {
      const poolNeurons = this.pools.get(pool) || [];
      
      for (const neuronId of poolNeurons) {
        const noisyInput = new Float32Array(input.length);
        for (let i = 0; i < input.length; i++) {
          const seed = inputHash + neuronIdx * 1000 + i;
          const noise = (Math.sin(seed) * 10000) % 1 - 0.5;
          noisyInput[i] = input[i] + noise * 0.05;
        }
        externalInputs.set(neuronId, noisyInput);
        neuronIdx++;
      }
    }
    
    return externalInputs;
  }
  
  public processTurn(input: Float32Array, arcPhase: ArcPhase, capturePoolActivations: boolean = false): TurnResult {
    this.protocol.reset();
    
    const externalInputs = this.routeInput(input, arcPhase);
    const allOutputs: Map<string, Float32Array>[] = [];
    
    for (let t = 0; t < this.config.timestepsPerTurn; t++) {
      const inputs = t === 0 ? externalInputs : new Map<string, Float32Array>();
      const outputs = this.protocol.step(inputs);
      allOutputs.push(outputs);
    }
    
    const outputNeurons = this.pools.get(NeuronPool.OUTPUT) || [];
    const finalOutput = this.aggregateOutputs(allOutputs, outputNeurons);
    const diversity = this.calculateDiversity(allOutputs);
    const inhibitoryBalance = this.calculateInhibitoryBalance();
    
    let poolActivations: PoolActivation[] | undefined;
    if (capturePoolActivations) {
      poolActivations = this.computePoolActivations(allOutputs);
    }
    
    return {
      finalOutput,
      diversity,
      inhibitoryBalance,
      neuronsActivated: this.countActivatedNeurons(allOutputs),
      timesteps: this.config.timestepsPerTurn,
      poolActivations,
    };
  }
  
  private computePoolActivations(allOutputs: Map<string, Float32Array>[]): PoolActivation[] {
    const poolActivations: PoolActivation[] = [];
    
    const aggregatedOutputs = new Map<string, Float32Array>();
    const firingCounts = new Map<string, number>();
    
    for (const stepOutputs of allOutputs) {
      for (const [neuronId, output] of stepOutputs.entries()) {
        if (!aggregatedOutputs.has(neuronId)) {
          aggregatedOutputs.set(neuronId, new Float32Array(output.length));
          firingCounts.set(neuronId, 0);
        }
        const existing = aggregatedOutputs.get(neuronId)!;
        for (let i = 0; i < output.length; i++) {
          existing[i] += output[i];
        }
        firingCounts.set(neuronId, (firingCounts.get(neuronId) || 0) + 1);
      }
    }
    
    for (const pool of Object.values(NeuronPool)) {
      const poolNeuronIds = this.pools.get(pool as NeuronPool) || [];
      const activations: number[] = [];
      let neuronsActive = 0;
      
      for (const neuronId of poolNeuronIds) {
        const output = aggregatedOutputs.get(neuronId);
        const count = firingCounts.get(neuronId) || 0;
        if (output && count > 0) {
          const normalized = new Float32Array(output.length);
          for (let i = 0; i < output.length; i++) {
            normalized[i] = output[i] / count;
          }
          activations.push(normalized[0], normalized[1], normalized[2]);
          neuronsActive++;
        } else {
          activations.push(0, 0, 0);
        }
      }
      
      const meanActivation = activations.length > 0 
        ? activations.reduce((a, b) => a + b, 0) / activations.length 
        : 0;
      
      poolActivations.push({
        pool: pool as NeuronPool,
        activations,
        meanActivation,
        neuronsActive,
      });
    }
    
    return poolActivations;
  }
  
  private aggregateOutputs(
    allOutputs: Map<string, Float32Array>[],
    outputNeurons: string[]
  ): Float32Array {
    const result = new Float32Array(64);
    let count = 0;
    
    for (const outputs of allOutputs) {
      for (const neuronId of outputNeurons) {
        const output = outputs.get(neuronId);
        if (output) {
          for (let i = 0; i < Math.min(output.length, 64); i++) {
            result[i] += output[i];
          }
          count++;
        }
      }
    }
    
    if (count > 0) {
      for (let i = 0; i < result.length; i++) {
        result[i] /= count;
      }
    }
    
    return result;
  }
  
  private calculateDiversity(allOutputs: Map<string, Float32Array>[]): number {
    if (allOutputs.length === 0) return 0;
    
    const lastOutputs = allOutputs[allOutputs.length - 1];
    const outputs: Float32Array[] = [];
    
    for (const output of Array.from(lastOutputs.values())) {
      outputs.push(output);
    }
    
    if (outputs.length < 2) return 1.0;
    
    let totalDissimilarity = 0;
    let pairs = 0;
    
    for (let i = 0; i < outputs.length; i++) {
      for (let j = i + 1; j < outputs.length; j++) {
        const dissim = 1 - Math.abs(cosineSimilarity(outputs[i], outputs[j]));
        totalDissimilarity += dissim;
        pairs++;
      }
    }
    
    return pairs > 0 ? totalDissimilarity / pairs : 0;
  }
  
  private calculateInhibitoryBalance(): number {
    const stats = this.protocol.getStats();
    const busStats = stats.busStats;
    
    const total = busStats.excitatorySent + busStats.inhibitorySent;
    if (total === 0) return 0.5;
    
    const exRatio = busStats.excitatorySent / total;
    const idealEx = 0.8;
    const deviation = Math.abs(exRatio - idealEx);
    
    return 1 - deviation;
  }
  
  private countActivatedNeurons(allOutputs: Map<string, Float32Array>[]): number {
    const activated = new Set<string>();
    
    for (const outputs of allOutputs) {
      for (const [neuronId, output] of Array.from(outputs.entries())) {
        const avg = Math.abs(output.reduce((a: number, b: number) => a + b, 0) / output.length);
        if (avg > 0.01) {
          activated.add(neuronId);
        }
      }
    }
    
    return activated.size;
  }
  
  public getSynapses(): ProtocolSynapse[] {
    return [...this.allSynapses];
  }
  
  public getNeuronIds(): string[] {
    return [...this.allNeuronIds];
  }
  
  public getPool(pool: NeuronPool): string[] {
    return [...(this.pools.get(pool) || [])];
  }
  
  public addSynapse(
    sourceId: string,
    targetId: string,
    type: 'EXCITATORY' | 'INHIBITORY',
    _strength: number, // Ignored per WANN
    delay: number = 0
  ): ProtocolSynapse | null {
    if (!this.neuronToPool.has(sourceId) || !this.neuronToPool.has(targetId)) {
      return null;
    }
    
    // WANN: Always use fixed strength of 1.0 - actual weight from wannController
    const synapse = this.protocol.connect(sourceId, targetId, type, 1.0, delay);
    this.allSynapses.push(synapse);
    this.updateMetadata();
    return synapse;
  }
  
  public removeSynapse(index: number): boolean {
    if (index < 0 || index >= this.allSynapses.length) return false;
    this.allSynapses.splice(index, 1);
    this.updateMetadata();
    return true;
  }
  
  private updateMetadata(): void {
    this.metadata.totalNeurons = this.allNeuronIds.length;
    this.metadata.totalSynapses = this.allSynapses.length;
  }
  
  public clone(newId: string): LiveBioNetwork {
    const clone = new LiveBioNetwork(newId, this.config);
    clone.metadata = {
      ...this.metadata,
      generation: this.metadata.generation + 1,
      parentId: this.id,
    };
    return clone;
  }
  
  public getConfig(): LiveNetworkConfig {
    return { ...this.config };
  }
  
  public reset(): void {
    this.protocol.getBus().reset();
  }
  
  public printSummary(): void {
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  LiveBioNetwork Summary                                  ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log(`Network ID:     ${this.id}`);
    console.log(`Total neurons:  ${this.metadata.totalNeurons}`);
    console.log(`Total synapses: ${this.metadata.totalSynapses}`);
    console.log();
    console.log('Pool sizes:');
    for (const [pool, neurons] of Array.from(this.pools.entries())) {
      console.log(`  ${String(pool).padEnd(12)}: ${neurons.length} neurons`);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATH B: MAKE IT EVOLVABLE - Synapse Mutations
// ═══════════════════════════════════════════════════════════════════════════════

export interface SynapseMutationRates {
  addSynapse: number;
  removeSynapse: number;
  flipType: number;
  perturbDelay: number;
  // NOTE: perturbStrength removed per WANN - topology, not weights, encodes solution
}

export const DEFAULT_SYNAPSE_MUTATION_RATES: SynapseMutationRates = {
  addSynapse: 0.15,
  removeSynapse: 0.05,
  flipType: 0.1,
  perturbDelay: 0.1,
  // WANN: No weight perturbation - all connections share one weight
};

export function mutateSynapses(
  network: LiveBioNetwork,
  rates: SynapseMutationRates = DEFAULT_SYNAPSE_MUTATION_RATES
): void {
  const synapses = network.getSynapses();
  const neuronIds = network.getNeuronIds();
  
  if (Math.random() < rates.addSynapse && neuronIds.length >= 2) {
    const sourceIdx = Math.floor(Math.random() * neuronIds.length);
    let targetIdx = Math.floor(Math.random() * neuronIds.length);
    while (targetIdx === sourceIdx) {
      targetIdx = Math.floor(Math.random() * neuronIds.length);
    }
    
    const type = Math.random() < 0.2 ? 'INHIBITORY' : 'EXCITATORY';
    const delay = Math.random() < 0.2 ? 1 : 0;
    
    // WANN: Use fixed strength - actual weight comes from shared controller
    network.addSynapse(neuronIds[sourceIdx], neuronIds[targetIdx], type, 1.0, delay);
  }
  
  if (Math.random() < rates.removeSynapse && synapses.length > 10) {
    const idx = Math.floor(Math.random() * synapses.length);
    network.removeSynapse(idx);
  }
  
  for (const synapse of synapses) {
    if (Math.random() < rates.flipType) {
      synapse.type = synapse.type === 'EXCITATORY' ? 'INHIBITORY' : 'EXCITATORY';
    }
    
    // WANN: No weight perturbation - topology encodes the solution, not weights
    // Synapse strength is ignored; all connections use global shared weight
    
    if (Math.random() < rates.perturbDelay) {
      synapse.delay = Math.random() < 0.5 ? 0 : 1;
    }
  }
}

/**
 * WANN Evaluation: Process input across multiple shared weight values
 * Returns the mean output and best performing weight
 */
export function wannEvaluate(
  network: LiveBioNetwork,
  input: Float32Array,
  arcPhase: ArcPhase
): { meanOutput: Float32Array; bestWeight: number; robustness: number } {
  const outputs: Float32Array[] = [];
  const scores: number[] = [];
  
  for (const weight of WANN_WEIGHT_VALUES_FAST) {
    wannController.setSharedWeight(weight);
    const result = network.processTurn(input, arcPhase, false);
    outputs.push(result.finalOutput);
    
    // Score = activation magnitude (non-zero output is good)
    const score = result.finalOutput.reduce((sum, v) => sum + Math.abs(v), 0);
    scores.push(score);
  }
  
  // Reset to default weight
  wannController.setSharedWeight(1.0);
  
  // Compute mean output across all weights
  const meanOutput = new Float32Array(outputs[0]?.length || 8);
  for (const out of outputs) {
    for (let i = 0; i < meanOutput.length; i++) {
      meanOutput[i] += out[i] / outputs.length;
    }
  }
  
  // Find best weight
  const bestIdx = scores.indexOf(Math.max(...scores));
  const bestWeight = WANN_WEIGHT_VALUES_FAST[bestIdx];
  
  // Robustness: how consistent across weights (lower variance = higher robustness)
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  const robustness = 1 / (1 + Math.sqrt(variance));
  
  return { meanOutput, bestWeight, robustness };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATH C: MAKE IT LEARN - Network Corpus Training
// ═══════════════════════════════════════════════════════════════════════════════

export interface NetworkFitnessResult {
  totalFitness: number;
  arcConsistency: number;
  contentQuality: number;
  diversity: number;
  inhibitoryBalance: number;
  avgNeuronsActivated: number;
  collapseDetected: boolean;
  turnScores: number[];
}

export interface NetworkTrainingConfig {
  populationSize: number;
  generations: number;
  eliteCount: number;
  arcWeight: number;
  contentWeight: number;
  diversityWeight: number;
  balanceWeight: number;
  collapseThreshold: number;
  collapsePenalty: number;
  synapseMutationRates: SynapseMutationRates;
  batchSize: number;
  onGeneration?: (gen: number, best: NetworkFitnessResult, bestNetwork: LiveBioNetwork) => void;
}

export const DEFAULT_NETWORK_TRAINING_CONFIG: NetworkTrainingConfig = {
  populationSize: 24,
  generations: 50,
  eliteCount: 2,
  arcWeight: 0.3,
  contentWeight: 0.3,
  diversityWeight: 0.25,
  balanceWeight: 0.15,
  collapseThreshold: 0.1,
  collapsePenalty: 0.5,
  synapseMutationRates: DEFAULT_SYNAPSE_MUTATION_RATES,
  batchSize: 8,
};

export class NetworkCorpusTrainer {
  private config: NetworkTrainingConfig;
  private corpus: TrainingSample[];
  
  constructor(config: Partial<NetworkTrainingConfig> = {}) {
    this.config = { ...DEFAULT_NETWORK_TRAINING_CONFIG, ...config };
    this.corpus = [];
  }
  
  public loadCorpus(samples: TrainingSample[]): void {
    this.corpus = samples;
  }
  
  public evaluateNetwork(
    network: LiveBioNetwork,
    samples: TrainingSample[]
  ): NetworkFitnessResult {
    const turnScores: number[] = [];
    let totalDiversity = 0;
    let totalBalance = 0;
    let totalActivated = 0;
    let arcProgressions = 0;
    let totalTransitions = 0;
    let turnCount = 0;
    
    const arcOrder: Record<ArcPhase, number> = {
      [ArcPhase.PROMPT]: 0,
      [ArcPhase.CLARIFICATION]: 1,
      [ArcPhase.CHALLENGE]: 2,
      [ArcPhase.REFLECTION]: 3,
      [ArcPhase.SYNTHESIS]: 4,
      [ArcPhase.AUDIT]: 5,
    };
    
    for (const sample of samples) {
      network.reset();
      let prevPhase: ArcPhase | null = null;
      
      for (const turn of sample.turns) {
        const input = this.turnToInput(turn);
        const result = network.processTurn(input, turn.arcPhase);
        
        totalDiversity += result.diversity;
        totalBalance += result.inhibitoryBalance;
        totalActivated += result.neuronsActivated;
        turnCount++;
        
        if (prevPhase !== null) {
          if (arcOrder[turn.arcPhase] >= arcOrder[prevPhase]) {
            arcProgressions++;
          }
          totalTransitions++;
        }
        
        const outputMean = result.finalOutput.reduce((a: number, b: number) => a + b, 0) / result.finalOutput.length;
        turnScores.push(Math.abs(outputMean));
        
        prevPhase = turn.arcPhase;
      }
    }
    
    const avgDiversity = turnCount > 0 ? totalDiversity / turnCount : 0;
    const avgBalance = turnCount > 0 ? totalBalance / turnCount : 0.5;
    const avgActivated = turnCount > 0 ? totalActivated / turnCount : 0;
    const arcConsistency = totalTransitions > 0 ? arcProgressions / totalTransitions : 1;
    
    const collapseDetected = avgDiversity < this.config.collapseThreshold;
    
    const contentQuality = turnScores.length > 0 
      ? turnScores.reduce((a, b) => a + b, 0) / turnScores.length 
      : 0;
    
    let totalFitness = 
      this.config.arcWeight * arcConsistency +
      this.config.contentWeight * Math.min(1, contentQuality) +
      this.config.diversityWeight * avgDiversity +
      this.config.balanceWeight * avgBalance;
    
    if (collapseDetected) {
      totalFitness *= (1 - this.config.collapsePenalty);
    }
    
    return {
      totalFitness,
      arcConsistency,
      contentQuality: Math.min(1, contentQuality),
      diversity: avgDiversity,
      inhibitoryBalance: avgBalance,
      avgNeuronsActivated: avgActivated,
      collapseDetected,
      turnScores,
    };
  }
  
  private turnToInput(turn: DialogueTurn): Float32Array {
    const input = new Float32Array(64);
    const content = turn.content;
    
    for (let i = 0; i < Math.min(content.length, 64); i++) {
      input[i] = (content.charCodeAt(i) - 64) / 64;
    }
    
    return input;
  }
  
  public async train(
    generations?: number,
    populationSize?: number,
    _samples?: number,
    corpusId?: number
  ): Promise<{
    bestNetwork: LiveBioNetwork;
    bestFitness: NetworkFitnessResult;
    history: NetworkFitnessResult[];
    arcConsistency: number;
  }> {
    if (generations) this.config.generations = generations;
    if (populationSize) this.config.populationSize = populationSize;
    
    if (corpusId && this.corpus.length === 0) {
      const { db } = await import('../../db');
      const { dialogueTurns } = await import('../../../shared/schema');
      const { eq } = await import('drizzle-orm');
      
      const turns = await db.select().from(dialogueTurns).where(eq(dialogueTurns.corpusId, corpusId));
      console.log(`[TRAINING] Loaded ${turns.length} turns from corpus ${corpusId}`);
      this.corpus = [{
        id: `corpus_${corpusId}`,
        turns: turns.map((t, idx) => ({
          id: `turn_${idx}`,
          role: t.role as 'human' | 'ai',
          content: t.content,
          arcPhase: this.parseArcPhase(t.turnFunction),
        })),
        metadata: { corpusId },
      }];
      console.log(`[TRAINING] Corpus has ${this.corpus.length} samples with ${this.corpus[0]?.turns.length || 0} turns`);
    }
    
    console.log(`[TRAINING] Creating population of ${this.config.populationSize} networks...`);
    let population: LiveBioNetwork[] = [];
    
    for (let i = 0; i < this.config.populationSize; i++) {
      population.push(new LiveBioNetwork(`net_gen0_${i}`));
    }
    console.log(`[TRAINING] Population created. Starting ${this.config.generations} generations...`);
    
    let bestNetwork = population[0];
    let bestFitness: NetworkFitnessResult = {
      totalFitness: 0,
      arcConsistency: 0,
      contentQuality: 0,
      diversity: 0,
      inhibitoryBalance: 0.5,
      avgNeuronsActivated: 0,
      collapseDetected: false,
      turnScores: [],
    };
    const history: NetworkFitnessResult[] = [];
    
    for (let gen = 0; gen < this.config.generations; gen++) {
      console.log(`[TRAINING] Starting generation ${gen}...`);
      // Yield to event loop every generation so server stays responsive
      await new Promise(resolve => setImmediate(resolve));
      
      // Sample a small subset of turns for this generation (not all 3225!)
      const maxTurnsPerGen = 50; // Process only 50 turns per generation for speed
      const batch: TrainingSample[] = [];
      
      if (this.corpus.length > 0 && this.corpus[0].turns.length > 0) {
        const allTurns = this.corpus[0].turns;
        const startIdx = (gen * maxTurnsPerGen) % allTurns.length;
        const sampledTurns = allTurns.slice(startIdx, startIdx + maxTurnsPerGen);
        batch.push({
          id: `batch_gen${gen}`,
          turns: sampledTurns.length > 0 ? sampledTurns : allTurns.slice(0, maxTurnsPerGen),
          metadata: { corpusId: 0 },
        });
      }
      
      const evaluated: { network: LiveBioNetwork; fitness: NetworkFitnessResult }[] = [];
      
      for (let i = 0; i < population.length; i++) {
        const network = population[i];
        // Yield 10ms between networks to keep server responsive
        await new Promise(resolve => setTimeout(resolve, 10));
        const fitness = this.evaluateNetwork(network, batch);
        network.metadata.fitness = fitness.totalFitness;
        evaluated.push({ network, fitness });
        if (i % 10 === 0) {
          console.log(`[TRAINING] Gen ${gen} - evaluated ${i+1}/${population.length} networks`);
        }
      }
      
      evaluated.sort((a, b) => b.fitness.totalFitness - a.fitness.totalFitness);
      
      if (evaluated[0].fitness.totalFitness > bestFitness.totalFitness) {
        bestNetwork = evaluated[0].network;
        bestFitness = evaluated[0].fitness;
      }
      
      history.push(evaluated[0].fitness);
      
      if (this.config.onGeneration) {
        console.log(`[TRAINING] Generation ${gen} complete, fitness: ${evaluated[0].fitness.totalFitness}`);
        this.config.onGeneration(gen, evaluated[0].fitness, evaluated[0].network);
      }
      
      const elites = evaluated.slice(0, this.config.eliteCount).map(e => e.network);
      const nextPopulation: LiveBioNetwork[] = [...elites];
      
      while (nextPopulation.length < this.config.populationSize) {
        const parentIdx = Math.floor(Math.random() * Math.min(10, evaluated.length));
        const parent = evaluated[parentIdx].network;
        
        const childId = `net_gen${gen + 1}_${nextPopulation.length}`;
        const child = parent.clone(childId);
        
        mutateSynapses(child, this.config.synapseMutationRates);
        
        nextPopulation.push(child);
      }
      
      population = nextPopulation;
    }
    
    return { bestNetwork, bestFitness, history, arcConsistency: bestFitness.arcConsistency };
  }
  
  private parseArcPhase(turnFunction: string | null): ArcPhase {
    if (!turnFunction) return ArcPhase.PROMPT;
    const upper = turnFunction.toUpperCase();
    if (upper in ArcPhase) {
      return ArcPhase[upper as keyof typeof ArcPhase];
    }
    return ArcPhase.PROMPT;
  }
}
