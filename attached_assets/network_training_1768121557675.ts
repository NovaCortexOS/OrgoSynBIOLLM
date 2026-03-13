/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                                                                              ║
 * ║                    BIOLLM NETWORK TRAINING SYSTEM                            ║
 * ║                                                                              ║
 * ║  Implements GPT-5's three paths:                                             ║
 * ║    A) Make it alive - routing, diversity penalties, anti-collapse            ║
 * ║    B) Make it evolvable - synapse mutations, topology evolution              ║
 * ║    C) Make it learn - corpus training on BioNetwork (not BioNeuron)          ║
 * ║                                                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { BioNeuron } from '../core/neuron';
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

/**
 * Neuron pool assignments for differentiated routing
 */
export enum NeuronPool {
  SENSORY = "SENSORY",           // Receives PROMPT inputs
  CRITIC = "CRITIC",             // Receives CHALLENGE inputs  
  INTEGRATOR = "INTEGRATOR",     // Receives SYNTHESIS inputs
  VALIDATOR = "VALIDATOR",       // Receives AUDIT inputs
  MEMORY = "MEMORY",             // Receives REFLECTION inputs
  RELAY = "RELAY",               // Internal only (no external input)
  OUTPUT = "OUTPUT",             // Final output neurons
}

/**
 * Maps arc phases to neuron pools for routing
 */
const ARC_PHASE_ROUTING: Record<ArcPhase, NeuronPool[]> = {
  [ArcPhase.PROMPT]: [NeuronPool.SENSORY],
  [ArcPhase.CLARIFICATION]: [NeuronPool.SENSORY, NeuronPool.MEMORY],
  [ArcPhase.CHALLENGE]: [NeuronPool.CRITIC],
  [ArcPhase.REFLECTION]: [NeuronPool.MEMORY, NeuronPool.INTEGRATOR],
  [ArcPhase.SYNTHESIS]: [NeuronPool.INTEGRATOR],
  [ArcPhase.AUDIT]: [NeuronPool.VALIDATOR],
};

/**
 * Network configuration with pool assignments
 */
export interface LiveNetworkConfig {
  // Pool sizes
  sensoryCount: number;
  criticCount: number;
  integratorCount: number;
  validatorCount: number;
  memoryCount: number;
  relayCount: number;
  outputCount: number;
  
  // Dynamics
  timestepsPerTurn: number;
  integrationMethod: IntegrationMethod;
  
  // Anti-collapse
  diversityWeight: number;
  inhibitoryBalanceWeight: number;
  
  // Shared weight (WANN)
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

/**
 * A "live" network with pool-based routing and dynamics
 */
export class LiveBioNetwork {
  public readonly id: string;
  private protocol: ProtocolNetwork;
  private config: LiveNetworkConfig;
  
  // Pool membership
  private pools: Map<NeuronPool, string[]>;
  private neuronToPool: Map<string, NeuronPool>;
  
  // All neurons and synapses (for evolution)
  private allNeuronIds: string[];
  private allSynapses: ProtocolSynapse[];
  
  // Metadata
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
      logAllSignals: true,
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
  
  /**
   * Build the network with pool-based structure
   */
  private buildNetwork(): void {
    // Initialize pools
    for (const pool of Object.values(NeuronPool)) {
      this.pools.set(pool, []);
    }
    
    // Create neurons for each pool
    this.createPool(NeuronPool.SENSORY, this.config.sensoryCount);
    this.createPool(NeuronPool.CRITIC, this.config.criticCount);
    this.createPool(NeuronPool.INTEGRATOR, this.config.integratorCount);
    this.createPool(NeuronPool.VALIDATOR, this.config.validatorCount);
    this.createPool(NeuronPool.MEMORY, this.config.memoryCount);
    this.createPool(NeuronPool.RELAY, this.config.relayCount);
    this.createPool(NeuronPool.OUTPUT, this.config.outputCount);
    
    // Create initial connectivity
    this.createInitialSynapses();
    
    this.updateMetadata();
  }
  
  /**
   * Create neurons for a pool
   */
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
  
  /**
   * Create initial synaptic connections
   */
  private createInitialSynapses(): void {
    // Sensory → Relay, Memory
    this.connectPools(NeuronPool.SENSORY, NeuronPool.RELAY, 0.6, 0.8);
    this.connectPools(NeuronPool.SENSORY, NeuronPool.MEMORY, 0.4, 0.7);
    
    // Critic → Integrator (inhibitory)
    this.connectPools(NeuronPool.CRITIC, NeuronPool.INTEGRATOR, 0.5, 0.8, 0.7);
    
    // Memory → Integrator, Relay
    this.connectPools(NeuronPool.MEMORY, NeuronPool.INTEGRATOR, 0.5, 0.6);
    this.connectPools(NeuronPool.MEMORY, NeuronPool.RELAY, 0.3, 0.5);
    
    // Relay → Integrator, Output
    this.connectPools(NeuronPool.RELAY, NeuronPool.INTEGRATOR, 0.6, 0.7);
    this.connectPools(NeuronPool.RELAY, NeuronPool.OUTPUT, 0.4, 0.6);
    
    // Integrator → Output
    this.connectPools(NeuronPool.INTEGRATOR, NeuronPool.OUTPUT, 0.8, 0.9);
    
    // Validator → Integrator (inhibitory feedback)
    this.connectPools(NeuronPool.VALIDATOR, NeuronPool.INTEGRATOR, 0.4, 0.5, 0.8);
    
    // Output → Validator (feedback loop)
    this.connectPools(NeuronPool.OUTPUT, NeuronPool.VALIDATOR, 0.6, 0.7);
    
    // Self-recurrence in Memory
    this.connectPools(NeuronPool.MEMORY, NeuronPool.MEMORY, 0.3, 0.4, 0.1);
  }
  
  /**
   * Connect two pools with given density and strength
   */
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
          const synapse = this.protocol.connect(
            sourceId,
            targetId,
            type as any,
            strength * (0.8 + Math.random() * 0.4),
            Math.random() < 0.2 ? 1 : 0  // 20% have delay
          );
          this.allSynapses.push(synapse);
        }
      }
    }
  }
  
  /**
   * Route input to appropriate neuron pools based on arc phase
   */
  public routeInput(input: Float32Array, arcPhase: ArcPhase): Map<string, Float32Array> {
    const externalInputs = new Map<string, Float32Array>();
    const targetPools = ARC_PHASE_ROUTING[arcPhase];
    
    for (const pool of targetPools) {
      const poolNeurons = this.pools.get(pool) || [];
      
      for (const neuronId of poolNeurons) {
        // Add some noise for differentiation
        const noisyInput = new Float32Array(input.length);
        for (let i = 0; i < input.length; i++) {
          noisyInput[i] = input[i] + (Math.random() - 0.5) * 0.1;
        }
        externalInputs.set(neuronId, noisyInput);
      }
    }
    
    return externalInputs;
  }
  
  /**
   * Process a single turn with multiple timesteps
   */
  public processTurn(input: Float32Array, arcPhase: ArcPhase): TurnResult {
    const externalInputs = this.routeInput(input, arcPhase);
    const allOutputs: Map<string, Float32Array>[] = [];
    
    // Run for multiple timesteps
    for (let t = 0; t < this.config.timestepsPerTurn; t++) {
      // Only provide external input on first timestep
      const inputs = t === 0 ? externalInputs : new Map<string, Float32Array>();
      const outputs = this.protocol.step(inputs);
      allOutputs.push(outputs);
    }
    
    // Collect output neuron activations
    const outputNeurons = this.pools.get(NeuronPool.OUTPUT) || [];
    const finalOutput = this.aggregateOutputs(allOutputs, outputNeurons);
    
    // Calculate diversity metrics
    const diversity = this.calculateDiversity(allOutputs);
    const inhibitoryBalance = this.calculateInhibitoryBalance();
    
    return {
      finalOutput,
      diversity,
      inhibitoryBalance,
      neuronsActivated: this.countActivatedNeurons(allOutputs),
      timesteps: this.config.timestepsPerTurn,
    };
  }
  
  /**
   * Aggregate outputs from output neurons
   */
  private aggregateOutputs(
    allOutputs: Map<string, Float32Array>[],
    outputNeurons: string[]
  ): Float32Array {
    const result = new Float32Array(64);
    let count = 0;
    
    // Average across timesteps and output neurons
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
  
  /**
   * Calculate diversity across neuron outputs (anti-collapse metric)
   */
  private calculateDiversity(allOutputs: Map<string, Float32Array>[]): number {
    if (allOutputs.length === 0) return 0;
    
    const lastOutputs = allOutputs[allOutputs.length - 1];
    const outputs: Float32Array[] = [];
    
    for (const output of lastOutputs.values()) {
      outputs.push(output);
    }
    
    if (outputs.length < 2) return 1.0;
    
    // Calculate pairwise dissimilarity
    let totalDissimilarity = 0;
    let pairs = 0;
    
    for (let i = 0; i < outputs.length; i++) {
      for (let j = i + 1; j < outputs.length; j++) {
        const dissim = 1 - cosineSimilarity(outputs[i], outputs[j]);
        totalDissimilarity += dissim;
        pairs++;
      }
    }
    
    return pairs > 0 ? totalDissimilarity / pairs : 0;
  }
  
  /**
   * Calculate excitatory/inhibitory balance
   */
  private calculateInhibitoryBalance(): number {
    const stats = this.protocol.getStats();
    const busStats = stats.busStats;
    
    const total = busStats.excitatorySent + busStats.inhibitorySent;
    if (total === 0) return 0.5;
    
    const exRatio = busStats.excitatorySent / total;
    const inRatio = busStats.inhibitorySent / total;
    
    // Ideal ratio is around 80% excitatory, 20% inhibitory
    // Return how close we are to ideal
    const idealEx = 0.8;
    const deviation = Math.abs(exRatio - idealEx);
    
    return 1 - deviation;  // 1.0 = perfect balance
  }
  
  /**
   * Count how many neurons activated (non-zero output)
   */
  private countActivatedNeurons(allOutputs: Map<string, Float32Array>[]): number {
    const activated = new Set<string>();
    
    for (const outputs of allOutputs) {
      for (const [neuronId, output] of outputs) {
        const avg = Math.abs(output.reduce((a, b) => a + b, 0) / output.length);
        if (avg > 0.01) {
          activated.add(neuronId);
        }
      }
    }
    
    return activated.size;
  }
  
  /**
   * Get all synapses (for evolution)
   */
  public getSynapses(): ProtocolSynapse[] {
    return [...this.allSynapses];
  }
  
  /**
   * Get all neuron IDs (for evolution)
   */
  public getNeuronIds(): string[] {
    return [...this.allNeuronIds];
  }
  
  /**
   * Get neurons in a specific pool
   */
  public getPool(pool: NeuronPool): string[] {
    return [...(this.pools.get(pool) || [])];
  }
  
  /**
   * Add a synapse (for evolution)
   */
  public addSynapse(
    sourceId: string,
    targetId: string,
    type: 'EXCITATORY' | 'INHIBITORY',
    strength: number,
    delay: number = 0
  ): ProtocolSynapse | null {
    if (!this.neuronToPool.has(sourceId) || !this.neuronToPool.has(targetId)) {
      return null;
    }
    
    const synapse = this.protocol.connect(sourceId, targetId, type as any, strength, delay);
    this.allSynapses.push(synapse);
    this.updateMetadata();
    return synapse;
  }
  
  /**
   * Remove a synapse (for evolution)
   */
  public removeSynapse(index: number): boolean {
    if (index < 0 || index >= this.allSynapses.length) return false;
    this.allSynapses.splice(index, 1);
    // Note: actual removal from protocol would need protocol modification
    this.updateMetadata();
    return true;
  }
  
  /**
   * Update metadata
   */
  private updateMetadata(): void {
    this.metadata.totalNeurons = this.allNeuronIds.length;
    this.metadata.totalSynapses = this.allSynapses.length;
  }
  
  /**
   * Clone for evolution
   */
  public clone(newId: string): LiveBioNetwork {
    const clone = new LiveBioNetwork(newId, this.config);
    clone.metadata = {
      ...this.metadata,
      generation: this.metadata.generation + 1,
      parentId: this.id,
    };
    return clone;
  }
  
  /**
   * Get config
   */
  public getConfig(): LiveNetworkConfig {
    return { ...this.config };
  }
  
  /**
   * Reset network state (between samples)
   */
  public reset(): void {
    // Reset the protocol's internal bus
    this.protocol.getBus().reset();
  }
  
  /**
   * Print summary
   */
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
    for (const [pool, neurons] of this.pools) {
      console.log(`  ${pool.padEnd(12)}: ${neurons.length} neurons`);
    }
  }
}

interface TurnResult {
  finalOutput: Float32Array;
  diversity: number;
  inhibitoryBalance: number;
  neuronsActivated: number;
  timesteps: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATH B: MAKE IT EVOLVABLE - Synapse Mutations
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Synapse mutation rates
 */
export interface SynapseMutationRates {
  addSynapse: number;
  removeSynapse: number;
  flipType: number;         // E ↔ I
  perturbStrength: number;
  perturbDelay: number;
}

export const DEFAULT_SYNAPSE_MUTATION_RATES: SynapseMutationRates = {
  addSynapse: 0.15,
  removeSynapse: 0.05,
  flipType: 0.1,
  perturbStrength: 0.3,
  perturbDelay: 0.1,
};

/**
 * Mutate a network's synaptic topology
 */
export function mutateSynapses(
  network: LiveBioNetwork,
  rates: SynapseMutationRates = DEFAULT_SYNAPSE_MUTATION_RATES
): void {
  const synapses = network.getSynapses();
  const neuronIds = network.getNeuronIds();
  
  // Add synapse
  if (Math.random() < rates.addSynapse && neuronIds.length >= 2) {
    const sourceIdx = Math.floor(Math.random() * neuronIds.length);
    let targetIdx = Math.floor(Math.random() * neuronIds.length);
    while (targetIdx === sourceIdx) {
      targetIdx = Math.floor(Math.random() * neuronIds.length);
    }
    
    const type = Math.random() < 0.2 ? 'INHIBITORY' : 'EXCITATORY';
    const strength = 0.5 + Math.random() * 0.5;
    const delay = Math.random() < 0.2 ? 1 : 0;
    
    network.addSynapse(neuronIds[sourceIdx], neuronIds[targetIdx], type, strength, delay);
  }
  
  // Remove synapse
  if (Math.random() < rates.removeSynapse && synapses.length > 10) {
    const idx = Math.floor(Math.random() * synapses.length);
    network.removeSynapse(idx);
  }
  
  // Mutate existing synapses
  for (const synapse of synapses) {
    // Flip type
    if (Math.random() < rates.flipType) {
      synapse.type = synapse.type === 'EXCITATORY' ? 'INHIBITORY' : 'EXCITATORY';
    }
    
    // Perturb strength
    if (Math.random() < rates.perturbStrength) {
      synapse.strength += (Math.random() - 0.5) * 0.2;
      synapse.strength = Math.max(0.1, Math.min(2.0, synapse.strength));
    }
    
    // Perturb delay
    if (Math.random() < rates.perturbDelay) {
      synapse.delay = Math.random() < 0.5 ? 0 : 1;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATH C: MAKE IT LEARN - Network Corpus Training
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Fitness result for a network
 */
export interface NetworkFitnessResult {
  totalFitness: number;
  
  // Component scores
  arcConsistency: number;
  contentQuality: number;
  diversity: number;
  inhibitoryBalance: number;
  
  // Diagnostics
  avgNeuronsActivated: number;
  collapseDetected: boolean;
  
  // Per-turn details
  turnScores: number[];
}

/**
 * Network training configuration
 */
export interface NetworkTrainingConfig {
  // Population
  populationSize: number;
  generations: number;
  eliteCount: number;
  
  // Fitness weights
  arcWeight: number;
  contentWeight: number;
  diversityWeight: number;
  balanceWeight: number;
  
  // Anti-collapse
  collapseThreshold: number;     // Diversity below this = collapsed
  collapsePenalty: number;       // Fitness penalty for collapse
  
  // Mutation
  synapseMutationRates: SynapseMutationRates;
  
  // Corpus
  batchSize: number;
  
  // Callbacks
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

/**
 * Network Corpus Trainer
 */
export class NetworkCorpusTrainer {
  private config: NetworkTrainingConfig;
  private corpus: TrainingSample[];
  
  constructor(config: Partial<NetworkTrainingConfig> = {}) {
    this.config = { ...DEFAULT_NETWORK_TRAINING_CONFIG, ...config };
    this.corpus = [];
  }
  
  /**
   * Load corpus samples
   */
  public loadCorpus(samples: TrainingSample[]): void {
    this.corpus = samples;
  }
  
  /**
   * Evaluate a network on corpus samples
   */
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
        // Create input from turn content
        const input = this.turnToInput(turn);
        
        // Process turn
        const result = network.processTurn(input, turn.arcPhase);
        
        // Accumulate metrics
        totalDiversity += result.diversity;
        totalBalance += result.inhibitoryBalance;
        totalActivated += result.neuronsActivated;
        
        // Check arc progression
        if (prevPhase !== null) {
          totalTransitions++;
          if (arcOrder[turn.arcPhase] >= arcOrder[prevPhase]) {
            arcProgressions++;
          }
        }
        prevPhase = turn.arcPhase;
        
        // Content quality (output not saturated/dead)
        const avgOutput = Math.abs(
          result.finalOutput.reduce((a, b) => a + b, 0) / result.finalOutput.length
        );
        const contentScore = avgOutput > 0.01 && avgOutput < 0.99 ? 1.0 : 0.5;
        turnScores.push(contentScore);
      }
    }
    
    const totalTurns = turnScores.length;
    
    // Calculate component scores
    const arcConsistency = totalTransitions > 0 ? arcProgressions / totalTransitions : 1.0;
    const contentQuality = turnScores.reduce((a, b) => a + b, 0) / Math.max(1, totalTurns);
    const diversity = totalDiversity / Math.max(1, totalTurns);
    const inhibitoryBalance = totalBalance / Math.max(1, totalTurns);
    const avgNeuronsActivated = totalActivated / Math.max(1, totalTurns);
    
    // Check for collapse
    const collapseDetected = diversity < this.config.collapseThreshold;
    
    // Calculate total fitness
    let totalFitness = 
      this.config.arcWeight * arcConsistency +
      this.config.contentWeight * contentQuality +
      this.config.diversityWeight * diversity +
      this.config.balanceWeight * inhibitoryBalance;
    
    // Apply collapse penalty
    if (collapseDetected) {
      totalFitness *= (1 - this.config.collapsePenalty);
    }
    
    return {
      totalFitness,
      arcConsistency,
      contentQuality,
      diversity,
      inhibitoryBalance,
      avgNeuronsActivated,
      collapseDetected,
      turnScores,
    };
  }
  
  /**
   * Convert a dialogue turn to network input
   */
  private turnToInput(turn: DialogueTurn): Float32Array {
    const input = new Float32Array(64);
    
    // Simple encoding: character codes normalized
    for (let i = 0; i < Math.min(turn.content.length, 64); i++) {
      input[i] = (turn.content.charCodeAt(i) - 64) / 64;
    }
    
    // Add arc phase encoding in last few dimensions
    const phaseIndex = Object.values(ArcPhase).indexOf(turn.arcPhase);
    if (phaseIndex >= 0 && phaseIndex < 6) {
      input[58 + phaseIndex] = 1.0;
    }
    
    return input;
  }
  
  /**
   * Create initial population
   */
  private createPopulation(size: number): LiveBioNetwork[] {
    const population: LiveBioNetwork[] = [];
    
    for (let i = 0; i < size; i++) {
      const network = new LiveBioNetwork(`net_gen0_${i}`);
      population.push(network);
    }
    
    return population;
  }
  
  /**
   * Select parents via tournament
   */
  private selectParent(
    population: LiveBioNetwork[],
    fitnesses: Map<string, NetworkFitnessResult>,
    tournamentSize: number = 4
  ): LiveBioNetwork {
    const tournament: LiveBioNetwork[] = [];
    
    for (let i = 0; i < tournamentSize; i++) {
      const idx = Math.floor(Math.random() * population.length);
      tournament.push(population[idx]);
    }
    
    tournament.sort((a, b) => {
      const fa = fitnesses.get(a.id)?.totalFitness || 0;
      const fb = fitnesses.get(b.id)?.totalFitness || 0;
      return fb - fa;
    });
    
    return tournament[0];
  }
  
  /**
   * Main training loop
   */
  public async train(): Promise<{
    bestNetwork: LiveBioNetwork;
    bestFitness: NetworkFitnessResult;
    history: NetworkFitnessResult[];
  }> {
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  Network Corpus Training                                 ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log(`Population:  ${this.config.populationSize}`);
    console.log(`Generations: ${this.config.generations}`);
    console.log(`Batch size:  ${this.config.batchSize}`);
    console.log(`Corpus size: ${this.corpus.length}`);
    console.log();
    
    let population = this.createPopulation(this.config.populationSize);
    const history: NetworkFitnessResult[] = [];
    
    let bestNetwork = population[0];
    let bestFitness: NetworkFitnessResult = {
      totalFitness: 0,
      arcConsistency: 0,
      contentQuality: 0,
      diversity: 0,
      inhibitoryBalance: 0,
      avgNeuronsActivated: 0,
      collapseDetected: true,
      turnScores: [],
    };
    
    for (let gen = 0; gen < this.config.generations; gen++) {
      // Sample batch
      const batch = this.sampleBatch(this.config.batchSize);
      
      // Evaluate population
      const fitnesses = new Map<string, NetworkFitnessResult>();
      
      for (const network of population) {
        const fitness = this.evaluateNetwork(network, batch);
        fitnesses.set(network.id, fitness);
        
        if (fitness.totalFitness > bestFitness.totalFitness) {
          bestFitness = fitness;
          bestNetwork = network;
        }
      }
      
      history.push(bestFitness);
      
      // Callback
      if (this.config.onGeneration) {
        this.config.onGeneration(gen, bestFitness, bestNetwork);
      }
      
      // Sort by fitness
      population.sort((a, b) => {
        const fa = fitnesses.get(a.id)?.totalFitness || 0;
        const fb = fitnesses.get(b.id)?.totalFitness || 0;
        return fb - fa;
      });
      
      // Create next generation
      const nextGen: LiveBioNetwork[] = [];
      
      // Elite preservation
      for (let i = 0; i < this.config.eliteCount && i < population.length; i++) {
        nextGen.push(population[i]);
      }
      
      // Create offspring
      while (nextGen.length < this.config.populationSize) {
        const parent = this.selectParent(population, fitnesses);
        const child = parent.clone(`net_gen${gen + 1}_${nextGen.length}`);
        
        // Mutate synapses
        mutateSynapses(child, this.config.synapseMutationRates);
        
        nextGen.push(child);
      }
      
      population = nextGen;
    }
    
    return { bestNetwork, bestFitness, history };
  }
  
  /**
   * Sample a batch from corpus
   */
  private sampleBatch(size: number): TrainingSample[] {
    const indices = new Set<number>();
    while (indices.size < Math.min(size, this.corpus.length)) {
      indices.add(Math.floor(Math.random() * this.corpus.length));
    }
    
    return Array.from(indices).map(i => this.corpus[i]);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Cosine similarity between two vectors
 */
function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export {
  TurnResult,
  cosineSimilarity,
};
