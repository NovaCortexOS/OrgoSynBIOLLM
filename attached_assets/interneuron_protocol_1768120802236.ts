/**
 * BioLLM Interneuron Protocol
 * 
 * Defines how BioNeurons communicate with each other via synapses.
 * Adapted from NovaCortexOS Interneuron Protocol for biological neural networks.
 * 
 * Key Principles:
 * 1. Signals propagate through typed synapses (EXCITATORY/INHIBITORY)
 * 2. Communication has delays (simulating axon propagation)
 * 3. Integration ≠ Collapse (individual neuron outputs remain addressable)
 * 4. All signal flows are logged for audit/debugging
 * 
 * Biological Parallel:
 * - Synapse → Axon terminal + synaptic cleft + dendrite receptor
 * - Signal → Neurotransmitter release
 * - Excitatory → Glutamate (depolarizing)
 * - Inhibitory → GABA (hyperpolarizing)
 */

import { BioNeuron, Synapse, NeuronState } from './neuron';

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 1: SIGNAL TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A signal packet transmitted between neurons
 */
export interface NeuralSignal {
  // Identity
  signalId: string;
  timestamp: number;
  
  // Source
  sourceNeuronId: string;
  sourceChromosomePhase: string;  // Which processing phase generated this
  
  // Target
  targetNeuronId: string;
  synapseId: string;
  
  // Signal content
  payload: Float32Array;
  signalType: SignalType;
  strength: number;               // Synapse weight applied
  
  // Timing
  delay: number;                  // Timesteps until delivery
  deliveryTimestep: number;       // When to deliver
  
  // Metadata
  metadata: {
    firingRate: number;           // Source neuron's firing rate
    confidence: number;           // Signal confidence (0-1)
    generation: number;           // Network generation
  };
}

export enum SignalType {
  EXCITATORY = "EXCITATORY",      // Increases target activation
  INHIBITORY = "INHIBITORY",      // Decreases target activation
  MODULATORY = "MODULATORY",      // Modifies gain/sensitivity
  SYNCHRONIZING = "SYNCHRONIZING", // Phase-locks neurons
}

/**
 * Signal integration result at target neuron
 */
export interface IntegrationResult {
  targetNeuronId: string;
  timestep: number;
  
  // Incoming signals
  signalsReceived: number;
  excitatorySum: number;
  inhibitorySum: number;
  
  // Integration
  netInput: Float32Array;
  integrationMethod: IntegrationMethod;
  
  // Decision
  thresholdReached: boolean;
  willFire: boolean;
}

export enum IntegrationMethod {
  SUMMATION = "SUMMATION",        // Simple sum of inputs
  WEIGHTED_AVERAGE = "WEIGHTED_AVERAGE",
  MAX_POOLING = "MAX_POOLING",    // Take strongest signal
  GATING = "GATING",              // Multiplicative gating
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 2: SYNAPSE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Extended synapse with protocol metadata
 */
export interface ProtocolSynapse extends Synapse {
  synapseId: string;
  
  // Plasticity
  plasticityEnabled: boolean;
  lastActivity: number;
  activityCount: number;
  
  // Health
  reliability: number;            // 0-1, successful transmissions
  failureCount: number;
  
  // Learning
  presynapticTrace: number;       // For STDP
  postsynapticTrace: number;
}

/**
 * Create a protocol-compliant synapse
 */
export function createProtocolSynapse(
  sourceNeuronId: string,
  targetNeuronId: string,
  type: "EXCITATORY" | "INHIBITORY" = "EXCITATORY",
  strength: number = 1.0,
  delay: number = 0
): ProtocolSynapse {
  return {
    synapseId: `syn_${sourceNeuronId}_${targetNeuronId}_${Date.now()}`,
    targetNeuronId,
    strength,
    type,
    delay,
    plasticityEnabled: true,
    lastActivity: 0,
    activityCount: 0,
    reliability: 1.0,
    failureCount: 0,
    presynapticTrace: 0,
    postsynapticTrace: 0,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 3: SIGNAL BUS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The Interneuron Bus handles signal routing between neurons
 */
export class InterneuronBus {
  private pendingSignals: Map<number, NeuralSignal[]>;  // timestep -> signals
  private deliveredSignals: NeuralSignal[];
  private currentTimestep: number;
  private signalLog: SignalLogEntry[];
  
  // Statistics
  private stats: {
    totalSignals: number;
    excitatorySent: number;
    inhibitorySent: number;
    dropped: number;
    delayed: number;
  };
  
  constructor() {
    this.pendingSignals = new Map();
    this.deliveredSignals = [];
    this.currentTimestep = 0;
    this.signalLog = [];
    this.stats = {
      totalSignals: 0,
      excitatorySent: 0,
      inhibitorySent: 0,
      dropped: 0,
      delayed: 0,
    };
  }
  
  /**
   * Advance the bus by one timestep
   */
  public tick(): void {
    this.currentTimestep++;
    this.deliveredSignals = [];
    
    // Deliver signals scheduled for this timestep
    const scheduled = this.pendingSignals.get(this.currentTimestep) || [];
    for (const signal of scheduled) {
      this.deliveredSignals.push(signal);
      this.logSignal(signal, 'DELIVERED');
    }
    this.pendingSignals.delete(this.currentTimestep);
  }
  
  /**
   * Send a signal from one neuron to another
   */
  public sendSignal(
    sourceNeuron: BioNeuron,
    synapse: ProtocolSynapse,
    payload: Float32Array,
    metadata?: Partial<NeuralSignal['metadata']>
  ): NeuralSignal {
    const signal: NeuralSignal = {
      signalId: `sig_${this.stats.totalSignals}_${Date.now()}`,
      timestamp: Date.now(),
      sourceNeuronId: sourceNeuron.id,
      sourceChromosomePhase: 'OUTPUT',  // Could be more specific
      targetNeuronId: synapse.targetNeuronId,
      synapseId: synapse.synapseId,
      payload: this.applyStrength(payload, synapse),
      signalType: synapse.type === "EXCITATORY" ? SignalType.EXCITATORY : SignalType.INHIBITORY,
      strength: synapse.strength,
      delay: synapse.delay,
      deliveryTimestep: this.currentTimestep + synapse.delay + 1,
      metadata: {
        firingRate: 0,
        confidence: 1.0,
        generation: sourceNeuron.metadata.generation,
        ...metadata,
      },
    };
    
    // Schedule delivery
    if (!this.pendingSignals.has(signal.deliveryTimestep)) {
      this.pendingSignals.set(signal.deliveryTimestep, []);
    }
    this.pendingSignals.get(signal.deliveryTimestep)!.push(signal);
    
    // Update stats
    this.stats.totalSignals++;
    if (signal.signalType === SignalType.EXCITATORY) {
      this.stats.excitatorySent++;
    } else {
      this.stats.inhibitorySent++;
    }
    if (synapse.delay > 0) {
      this.stats.delayed++;
    }
    
    // Update synapse activity
    synapse.lastActivity = this.currentTimestep;
    synapse.activityCount++;
    
    this.logSignal(signal, 'SENT');
    return signal;
  }
  
  /**
   * Apply synapse strength to payload
   */
  private applyStrength(payload: Float32Array, synapse: ProtocolSynapse): Float32Array {
    const result = new Float32Array(payload.length);
    const multiplier = synapse.type === "INHIBITORY" ? -1 : 1;
    
    for (let i = 0; i < payload.length; i++) {
      result[i] = payload[i] * synapse.strength * multiplier;
    }
    
    return result;
  }
  
  /**
   * Get signals delivered this timestep for a specific neuron
   */
  public getSignalsFor(neuronId: string): NeuralSignal[] {
    return this.deliveredSignals.filter(s => s.targetNeuronId === neuronId);
  }
  
  /**
   * Integrate signals for a target neuron
   */
  public integrateSignals(
    neuronId: string,
    method: IntegrationMethod = IntegrationMethod.SUMMATION
  ): IntegrationResult {
    const signals = this.getSignalsFor(neuronId);
    
    let excitatorySum = 0;
    let inhibitorySum = 0;
    const payloadLength = signals[0]?.payload.length || 8;
    const netInput = new Float32Array(payloadLength);
    
    for (const signal of signals) {
      if (signal.signalType === SignalType.EXCITATORY) {
        excitatorySum += signal.strength;
      } else {
        inhibitorySum += signal.strength;
      }
      
      // Integrate payload based on method
      switch (method) {
        case IntegrationMethod.SUMMATION:
          for (let i = 0; i < netInput.length; i++) {
            netInput[i] += signal.payload[i % signal.payload.length];
          }
          break;
          
        case IntegrationMethod.WEIGHTED_AVERAGE:
          for (let i = 0; i < netInput.length; i++) {
            netInput[i] += signal.payload[i % signal.payload.length] / signals.length;
          }
          break;
          
        case IntegrationMethod.MAX_POOLING:
          for (let i = 0; i < netInput.length; i++) {
            const val = signal.payload[i % signal.payload.length];
            if (Math.abs(val) > Math.abs(netInput[i])) {
              netInput[i] = val;
            }
          }
          break;
          
        case IntegrationMethod.GATING:
          // First signal sets base, subsequent modulate
          if (signals.indexOf(signal) === 0) {
            for (let i = 0; i < netInput.length; i++) {
              netInput[i] = signal.payload[i % signal.payload.length];
            }
          } else {
            for (let i = 0; i < netInput.length; i++) {
              netInput[i] *= (1 + signal.payload[i % signal.payload.length] * 0.1);
            }
          }
          break;
      }
    }
    
    // Check threshold
    const avgActivation = netInput.reduce((a, b) => a + Math.abs(b), 0) / netInput.length;
    const thresholdReached = avgActivation > 0.5;
    const willFire = thresholdReached && (excitatorySum > inhibitorySum);
    
    return {
      targetNeuronId: neuronId,
      timestep: this.currentTimestep,
      signalsReceived: signals.length,
      excitatorySum,
      inhibitorySum,
      netInput,
      integrationMethod: method,
      thresholdReached,
      willFire,
    };
  }
  
  /**
   * Log a signal event
   */
  private logSignal(signal: NeuralSignal, event: 'SENT' | 'DELIVERED' | 'DROPPED'): void {
    this.signalLog.push({
      timestamp: Date.now(),
      timestep: this.currentTimestep,
      signalId: signal.signalId,
      event,
      sourceNeuronId: signal.sourceNeuronId,
      targetNeuronId: signal.targetNeuronId,
      signalType: signal.signalType,
      strength: signal.strength,
    });
    
    // Keep log bounded
    if (this.signalLog.length > 10000) {
      this.signalLog = this.signalLog.slice(-5000);
    }
  }
  
  /**
   * Get current timestep
   */
  public getTimestep(): number {
    return this.currentTimestep;
  }
  
  /**
   * Get statistics
   */
  public getStats(): typeof this.stats {
    return { ...this.stats };
  }
  
  /**
   * Get recent signal log
   */
  public getRecentLog(count: number = 100): SignalLogEntry[] {
    return this.signalLog.slice(-count);
  }
  
  /**
   * Query signals between specific neurons
   */
  public querySignals(
    sourceNeuronId?: string,
    targetNeuronId?: string,
    timestepStart?: number,
    timestepEnd?: number
  ): SignalLogEntry[] {
    return this.signalLog.filter(entry => {
      if (sourceNeuronId && entry.sourceNeuronId !== sourceNeuronId) return false;
      if (targetNeuronId && entry.targetNeuronId !== targetNeuronId) return false;
      if (timestepStart && entry.timestep < timestepStart) return false;
      if (timestepEnd && entry.timestep > timestepEnd) return false;
      return true;
    });
  }
  
  /**
   * Reset the bus
   */
  public reset(): void {
    this.pendingSignals.clear();
    this.deliveredSignals = [];
    this.currentTimestep = 0;
    this.signalLog = [];
    this.stats = {
      totalSignals: 0,
      excitatorySent: 0,
      inhibitorySent: 0,
      dropped: 0,
      delayed: 0,
    };
  }
}

interface SignalLogEntry {
  timestamp: number;
  timestep: number;
  signalId: string;
  event: 'SENT' | 'DELIVERED' | 'DROPPED';
  sourceNeuronId: string;
  targetNeuronId: string;
  signalType: SignalType;
  strength: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 4: BILATERAL COMMUNICATION (Neuron-to-Neuron Validation)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * For specialized bilateral pairs that validate each other's outputs
 * Similar to NovaCortexOS Propose-Critique-Synthesize
 */
export interface BilateralPair {
  pairId: string;
  
  proposerNeuronId: string;
  criticNeuronId: string;
  
  // Communication config
  maxRounds: number;
  agreementThreshold: number;     // 0-1, how similar outputs must be to agree
  
  // Status
  status: 'ACTIVE' | 'SUSPENDED' | 'CALIBRATING';
  lastExchange: number;
  agreementRate: number;          // Historical agreement rate
}

/**
 * Result of bilateral exchange
 */
export interface BilateralExchangeResult {
  pairId: string;
  timestep: number;
  
  // Proposals
  proposerOutput: Float32Array;
  criticOutput: Float32Array;
  
  // Agreement
  agreementScore: number;         // 0-1, how similar
  agreed: boolean;
  
  // Resolution
  rounds: number;
  finalOutput: Float32Array;
  resolutionMethod: 'AGREED' | 'PROPOSER_ACCEPTED' | 'CRITIC_ACCEPTED' | 'AVERAGED' | 'ESCALATED';
  
  // Audit
  exchangeLog: BilateralExchangeStep[];
}

interface BilateralExchangeStep {
  round: number;
  proposerOutput: Float32Array;
  criticOutput: Float32Array;
  agreementScore: number;
  action: string;
}

/**
 * Execute a bilateral exchange between two neurons
 */
export async function executeBilateralExchange(
  proposer: BioNeuron,
  critic: BioNeuron,
  input: Float32Array,
  config: BilateralPair
): Promise<BilateralExchangeResult> {
  const exchangeLog: BilateralExchangeStep[] = [];
  let proposerOutput = proposer.forward(input);
  let criticOutput = critic.forward(input);
  let round = 0;
  
  while (round < config.maxRounds) {
    round++;
    
    // Calculate agreement
    const agreementScore = calculateAgreement(proposerOutput, criticOutput);
    
    exchangeLog.push({
      round,
      proposerOutput: proposerOutput.slice(),
      criticOutput: criticOutput.slice(),
      agreementScore,
      action: agreementScore >= config.agreementThreshold ? 'AGREED' : 'CRITIQUING',
    });
    
    // Check if agreed
    if (agreementScore >= config.agreementThreshold) {
      return {
        pairId: config.pairId,
        timestep: Date.now(),
        proposerOutput,
        criticOutput,
        agreementScore,
        agreed: true,
        rounds: round,
        finalOutput: proposerOutput,  // Use proposer's output on agreement
        resolutionMethod: 'AGREED',
        exchangeLog,
      };
    }
    
    // Critic modulates proposer's output
    const modulation = new Float32Array(input.length);
    for (let i = 0; i < modulation.length; i++) {
      // Blend proposer with critic feedback
      modulation[i] = proposerOutput[i] * 0.7 + criticOutput[i] * 0.3;
    }
    
    // Proposer re-processes with critic's feedback
    proposerOutput = proposer.forward(modulation);
    // Critic re-evaluates
    criticOutput = critic.forward(proposerOutput);
  }
  
  // Max rounds reached - need to resolve
  const finalAgreement = calculateAgreement(proposerOutput, criticOutput);
  let finalOutput: Float32Array;
  let resolutionMethod: BilateralExchangeResult['resolutionMethod'];
  
  if (finalAgreement >= config.agreementThreshold * 0.8) {
    // Close enough - average
    finalOutput = new Float32Array(proposerOutput.length);
    for (let i = 0; i < finalOutput.length; i++) {
      finalOutput[i] = (proposerOutput[i] + criticOutput[i]) / 2;
    }
    resolutionMethod = 'AVERAGED';
  } else {
    // Use higher confidence (lower variance) output
    const proposerVar = variance(proposerOutput);
    const criticVar = variance(criticOutput);
    
    if (proposerVar < criticVar) {
      finalOutput = proposerOutput;
      resolutionMethod = 'PROPOSER_ACCEPTED';
    } else {
      finalOutput = criticOutput;
      resolutionMethod = 'CRITIC_ACCEPTED';
    }
  }
  
  return {
    pairId: config.pairId,
    timestep: Date.now(),
    proposerOutput,
    criticOutput,
    agreementScore: finalAgreement,
    agreed: false,
    rounds: round,
    finalOutput,
    resolutionMethod,
    exchangeLog,
  };
}

/**
 * Calculate agreement between two outputs (cosine similarity)
 */
function calculateAgreement(a: Float32Array, b: Float32Array): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  
  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  return (similarity + 1) / 2;  // Map from [-1,1] to [0,1]
}

/**
 * Calculate variance of an array
 */
function variance(arr: Float32Array): number {
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 5: NETWORK-LEVEL PROTOCOL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Protocol configuration for a network
 */
export interface NetworkProtocolConfig {
  // Signal propagation
  integrationMethod: IntegrationMethod;
  maxSignalDelay: number;
  
  // Bilateral pairs (optional)
  bilateralPairs: BilateralPair[];
  
  // Logging
  logAllSignals: boolean;
  logRetention: number;           // Max log entries
  
  // Plasticity
  plasticityEnabled: boolean;
  learningRate: number;
  
  // Thresholds
  firingThreshold: number;        // 0-1
  refractoryPeriod: number;       // Timesteps
}

export const DEFAULT_PROTOCOL_CONFIG: NetworkProtocolConfig = {
  integrationMethod: IntegrationMethod.SUMMATION,
  maxSignalDelay: 5,
  bilateralPairs: [],
  logAllSignals: true,
  logRetention: 10000,
  plasticityEnabled: true,
  learningRate: 0.01,
  firingThreshold: 0.5,
  refractoryPeriod: 1,
};

/**
 * Protocol-aware network wrapper
 */
export class ProtocolNetwork {
  private neurons: Map<string, BioNeuron>;
  private synapses: Map<string, ProtocolSynapse[]>;
  private bus: InterneuronBus;
  private config: NetworkProtocolConfig;
  private bilateralPairs: Map<string, BilateralPair>;
  
  // Neuron state tracking
  private refractoryUntil: Map<string, number>;
  
  constructor(config: Partial<NetworkProtocolConfig> = {}) {
    this.neurons = new Map();
    this.synapses = new Map();
    this.bus = new InterneuronBus();
    this.config = { ...DEFAULT_PROTOCOL_CONFIG, ...config };
    this.bilateralPairs = new Map();
    this.refractoryUntil = new Map();
  }
  
  /**
   * Add a neuron to the network
   */
  public addNeuron(neuron: BioNeuron): void {
    this.neurons.set(neuron.id, neuron);
    this.synapses.set(neuron.id, []);
    this.refractoryUntil.set(neuron.id, 0);
  }
  
  /**
   * Connect two neurons with a synapse
   */
  public connect(
    sourceId: string,
    targetId: string,
    type: "EXCITATORY" | "INHIBITORY" = "EXCITATORY",
    strength: number = 1.0,
    delay: number = 0
  ): ProtocolSynapse {
    const synapse = createProtocolSynapse(sourceId, targetId, type, strength, delay);
    
    if (!this.synapses.has(sourceId)) {
      this.synapses.set(sourceId, []);
    }
    this.synapses.get(sourceId)!.push(synapse);
    
    return synapse;
  }
  
  /**
   * Register a bilateral pair
   */
  public registerBilateralPair(
    proposerId: string,
    criticId: string,
    config?: Partial<BilateralPair>
  ): BilateralPair {
    const pair: BilateralPair = {
      pairId: `pair_${proposerId}_${criticId}`,
      proposerNeuronId: proposerId,
      criticNeuronId: criticId,
      maxRounds: 3,
      agreementThreshold: 0.8,
      status: 'ACTIVE',
      lastExchange: 0,
      agreementRate: 1.0,
      ...config,
    };
    
    this.bilateralPairs.set(pair.pairId, pair);
    return pair;
  }
  
  /**
   * Process one timestep of the network
   */
  public step(externalInputs: Map<string, Float32Array>): Map<string, Float32Array> {
    const outputs = new Map<string, Float32Array>();
    
    // Advance the bus
    this.bus.tick();
    const timestep = this.bus.getTimestep();
    
    // Process each neuron
    for (const [neuronId, neuron] of this.neurons) {
      // Check refractory period
      if (this.refractoryUntil.get(neuronId)! > timestep) {
        continue;  // Neuron is in refractory period
      }
      
      // Get inputs
      let input: Float32Array;
      
      if (externalInputs.has(neuronId)) {
        // External input (e.g., for input layer neurons)
        input = externalInputs.get(neuronId)!;
      } else {
        // Integrate signals from other neurons
        const integration = this.bus.integrateSignals(neuronId, this.config.integrationMethod);
        
        if (!integration.willFire) {
          continue;  // Not enough input to fire
        }
        
        input = integration.netInput;
      }
      
      // Forward pass through neuron
      const output = neuron.forward(input);
      outputs.set(neuronId, output);
      
      // Set refractory period
      this.refractoryUntil.set(neuronId, timestep + this.config.refractoryPeriod);
      
      // Send signals to connected neurons
      const outgoingSynapses = this.synapses.get(neuronId) || [];
      for (const synapse of outgoingSynapses) {
        this.bus.sendSignal(neuron, synapse, output);
      }
    }
    
    return outputs;
  }
  
  /**
   * Run a bilateral exchange for a registered pair
   */
  public async runBilateralExchange(
    pairId: string,
    input: Float32Array
  ): Promise<BilateralExchangeResult | null> {
    const pair = this.bilateralPairs.get(pairId);
    if (!pair) return null;
    
    const proposer = this.neurons.get(pair.proposerNeuronId);
    const critic = this.neurons.get(pair.criticNeuronId);
    if (!proposer || !critic) return null;
    
    const result = await executeBilateralExchange(proposer, critic, input, pair);
    
    // Update pair stats
    pair.lastExchange = Date.now();
    pair.agreementRate = pair.agreementRate * 0.9 + (result.agreed ? 0.1 : 0);
    
    return result;
  }
  
  /**
   * Get network statistics
   */
  public getStats(): {
    neurons: number;
    synapses: number;
    bilateralPairs: number;
    busStats: ReturnType<InterneuronBus['getStats']>;
  } {
    let synapseCount = 0;
    for (const synapses of this.synapses.values()) {
      synapseCount += synapses.length;
    }
    
    return {
      neurons: this.neurons.size,
      synapses: synapseCount,
      bilateralPairs: this.bilateralPairs.size,
      busStats: this.bus.getStats(),
    };
  }
  
  /**
   * Get the interneuron bus for direct access
   */
  public getBus(): InterneuronBus {
    return this.bus;
  }
  
  /**
   * Query signal history
   */
  public querySignalHistory(
    sourceNeuronId?: string,
    targetNeuronId?: string
  ): SignalLogEntry[] {
    return this.bus.querySignals(sourceNeuronId, targetNeuronId);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 6: EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  SignalLogEntry,
};
