/**
 * BioLLM Interneuron Protocol
 * 
 * Defines how BioNeurons communicate with each other via synapses.
 * 
 * Key Principles:
 * 1. Signals propagate through typed synapses (EXCITATORY/INHIBITORY)
 * 2. Communication has delays (simulating axon propagation)
 * 3. Integration ≠ Collapse (individual neuron outputs remain addressable)
 * 4. All signal flows are logged for audit/debugging
 */

import { BioNeuron, Synapse, NeuronState } from './neuron';
import { wannController } from './wann';

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 1: SIGNAL TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface NeuralSignal {
  signalId: string;
  timestamp: number;
  sourceNeuronId: string;
  sourceChromosomePhase: string;
  targetNeuronId: string;
  synapseId: string;
  payload: Float32Array;
  signalType: SignalType;
  strength: number;
  delay: number;
  deliveryTimestep: number;
  metadata: {
    firingRate: number;
    confidence: number;
    generation: number;
  };
}

export enum SignalType {
  EXCITATORY = "EXCITATORY",
  INHIBITORY = "INHIBITORY",
  MODULATORY = "MODULATORY",
  SYNCHRONIZING = "SYNCHRONIZING",
}

export interface IntegrationResult {
  targetNeuronId: string;
  timestep: number;
  signalsReceived: number;
  excitatorySum: number;
  inhibitorySum: number;
  netInput: Float32Array;
  integrationMethod: IntegrationMethod;
  thresholdReached: boolean;
  willFire: boolean;
}

export enum IntegrationMethod {
  SUMMATION = "SUMMATION",
  WEIGHTED_AVERAGE = "WEIGHTED_AVERAGE",
  MAX_POOLING = "MAX_POOLING",
  GATING = "GATING",
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 2: SYNAPSE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

export interface ProtocolSynapse extends Synapse {
  synapseId: string;
  plasticityEnabled: boolean;
  lastActivity: number;
  activityCount: number;
  reliability: number;
  failureCount: number;
  presynapticTrace: number;
  postsynapticTrace: number;
}

export function createProtocolSynapse(
  sourceNeuronId: string,
  targetNeuronId: string,
  type: "EXCITATORY" | "INHIBITORY" = "EXCITATORY",
  _strength: number = 1.0, // Ignored per WANN - use shared weight
  delay: number = 0
): ProtocolSynapse {
  // WANN: All synapses have fixed strength of 1.0
  // Actual weight scaling comes from wannController.getSharedWeight()
  return {
    synapseId: `syn_${sourceNeuronId}_${targetNeuronId}_${Date.now()}`,
    targetNeuronId,
    strength: 1.0, // Fixed per WANN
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

export class InterneuronBus {
  private pendingSignals: Map<number, NeuralSignal[]>;
  private deliveredSignals: NeuralSignal[];
  private currentTimestep: number;
  private signalLog: SignalLogEntry[];
  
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
  
  public tick(): void {
    this.currentTimestep++;
    this.deliveredSignals = [];
    
    const scheduled = this.pendingSignals.get(this.currentTimestep) || [];
    for (const signal of scheduled) {
      this.deliveredSignals.push(signal);
      this.logSignal(signal, 'DELIVERED');
    }
    this.pendingSignals.delete(this.currentTimestep);
  }
  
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
      sourceChromosomePhase: 'OUTPUT',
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
    
    if (!this.pendingSignals.has(signal.deliveryTimestep)) {
      this.pendingSignals.set(signal.deliveryTimestep, []);
    }
    this.pendingSignals.get(signal.deliveryTimestep)!.push(signal);
    
    this.stats.totalSignals++;
    if (signal.signalType === SignalType.EXCITATORY) {
      this.stats.excitatorySent++;
    } else {
      this.stats.inhibitorySent++;
    }
    if (synapse.delay > 0) {
      this.stats.delayed++;
    }
    
    synapse.lastActivity = this.currentTimestep;
    synapse.activityCount++;
    
    this.logSignal(signal, 'SENT');
    return signal;
  }
  
  private applyStrength(payload: Float32Array, synapse: ProtocolSynapse): Float32Array {
    const result = new Float32Array(payload.length);
    const multiplier = synapse.type === "INHIBITORY" ? -1 : 1;
    
    // WANN: Use global shared weight instead of per-synapse strength
    const sharedWeight = wannController.getSharedWeight();
    
    for (let i = 0; i < payload.length; i++) {
      result[i] = payload[i] * sharedWeight * multiplier;
    }
    
    return result;
  }
  
  public getSignalsFor(neuronId: string): NeuralSignal[] {
    return this.deliveredSignals.filter(s => s.targetNeuronId === neuronId);
  }
  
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
    
    if (this.signalLog.length > 10000) {
      this.signalLog = this.signalLog.slice(-5000);
    }
  }
  
  public getTimestep(): number {
    return this.currentTimestep;
  }
  
  public getStats(): typeof this.stats {
    return { ...this.stats };
  }
  
  public getRecentLog(count: number = 100): SignalLogEntry[] {
    return this.signalLog.slice(-count);
  }
  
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

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 4: PROTOCOL NETWORK
// ═══════════════════════════════════════════════════════════════════════════

export interface ProtocolNetworkConfig {
  integrationMethod?: IntegrationMethod;
  firingThreshold?: number;
  refractoryPeriod?: number;
  logAllSignals?: boolean;
}

export interface BilateralPair {
  pairId: string;
  proposerNeuronId: string;
  criticNeuronId: string;
  maxRounds: number;
  agreementThreshold: number;
  status: 'ACTIVE' | 'INACTIVE';
  lastExchange: number;
  agreementRate: number;
}

export interface BilateralExchangeResult {
  pairId: string;
  rounds: number;
  agreed: boolean;
  agreementScore: number;
  resolutionMethod: 'AGREED' | 'AVERAGED' | 'PROPOSER' | 'CRITIC';
  finalOutput: Float32Array;
  exchangeLog: {
    round: number;
    proposerOutput: Float32Array;
    criticOutput: Float32Array;
    agreementScore: number;
    action: string;
  }[];
}

export class ProtocolNetwork {
  private neurons: Map<string, BioNeuron>;
  private synapses: Map<string, ProtocolSynapse[]>;
  private bus: InterneuronBus;
  private config: ProtocolNetworkConfig;
  private bilateralPairs: Map<string, BilateralPair>;
  private signalHistory: SignalLogEntry[];
  
  constructor(config: ProtocolNetworkConfig = {}) {
    this.neurons = new Map();
    this.synapses = new Map();
    this.bus = new InterneuronBus();
    this.config = {
      integrationMethod: config.integrationMethod || IntegrationMethod.SUMMATION,
      firingThreshold: config.firingThreshold || 0.5,
      refractoryPeriod: config.refractoryPeriod || 1,
      logAllSignals: config.logAllSignals || false,
    };
    this.bilateralPairs = new Map();
    this.signalHistory = [];
  }
  
  public addNeuron(neuron: BioNeuron): void {
    this.neurons.set(neuron.id, neuron);
    this.synapses.set(neuron.id, []);
  }
  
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
  
  public step(externalInputs: Map<string, Float32Array>): Map<string, Float32Array> {
    this.bus.tick();
    
    const outputs = new Map<string, Float32Array>();
    
    for (const [neuronId, neuron] of Array.from(this.neurons.entries())) {
      const integration = this.bus.integrateSignals(neuronId, this.config.integrationMethod);
      
      let input: Float32Array;
      if (externalInputs.has(neuronId)) {
        input = externalInputs.get(neuronId)!;
        if (integration.signalsReceived > 0) {
          for (let i = 0; i < input.length; i++) {
            input[i] += integration.netInput[i % integration.netInput.length];
          }
        }
      } else if (integration.signalsReceived > 0 && integration.willFire) {
        input = integration.netInput;
      } else {
        continue;
      }
      
      const output = neuron.forward(input);
      outputs.set(neuronId, output);
      
      const synapses = this.synapses.get(neuronId) || [];
      for (const synapse of synapses) {
        this.bus.sendSignal(neuron, synapse, output);
      }
    }
    
    if (this.config.logAllSignals) {
      this.signalHistory.push(...this.bus.getRecentLog(100));
    }
    
    return outputs;
  }
  
  public registerBilateralPair(
    proposerId: string,
    criticId: string,
    options: Partial<BilateralPair> = {}
  ): BilateralPair {
    const pair: BilateralPair = {
      pairId: `pair_${proposerId}_${criticId}`,
      proposerNeuronId: proposerId,
      criticNeuronId: criticId,
      maxRounds: options.maxRounds || 3,
      agreementThreshold: options.agreementThreshold || 0.9,
      status: 'ACTIVE',
      lastExchange: 0,
      agreementRate: 1.0,
    };
    
    this.bilateralPairs.set(pair.pairId, pair);
    return pair;
  }
  
  public async runBilateralExchange(
    pairId: string,
    input: Float32Array
  ): Promise<BilateralExchangeResult | null> {
    const pair = this.bilateralPairs.get(pairId);
    if (!pair) return null;
    
    const proposer = this.neurons.get(pair.proposerNeuronId);
    const critic = this.neurons.get(pair.criticNeuronId);
    if (!proposer || !critic) return null;
    
    return executeBilateralExchange(proposer, critic, input, pair);
  }
  
  public getStats(): {
    neurons: number;
    synapses: number;
    bilateralPairs: number;
    busStats: ReturnType<InterneuronBus['getStats']>;
  } {
    let synapseCount = 0;
    for (const syns of Array.from(this.synapses.values())) {
      synapseCount += syns.length;
    }
    
    return {
      neurons: this.neurons.size,
      synapses: synapseCount,
      bilateralPairs: this.bilateralPairs.size,
      busStats: this.bus.getStats(),
    };
  }
  
  public querySignalHistory(
    sourceId?: string,
    targetId?: string
  ): SignalLogEntry[] {
    return this.signalHistory.filter(entry => {
      if (sourceId && entry.sourceNeuronId !== sourceId) return false;
      if (targetId && entry.targetNeuronId !== targetId) return false;
      return true;
    });
  }
  
  public reset(): void {
    this.bus.reset();
    for (const neuron of Array.from(this.neurons.values())) {
      neuron.reset();
    }
    this.signalHistory = [];
  }
  
  public getBus(): InterneuronBus {
    return this.bus;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 5: BILATERAL EXCHANGE
// ═══════════════════════════════════════════════════════════════════════════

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

export async function executeBilateralExchange(
  proposer: BioNeuron,
  critic: BioNeuron,
  input: Float32Array,
  pairConfig: BilateralPair
): Promise<BilateralExchangeResult> {
  const exchangeLog: BilateralExchangeResult['exchangeLog'] = [];
  let currentInput = input;
  let agreed = false;
  let finalAgreementScore = 0;
  let finalOutput = new Float32Array(input.length);
  let resolutionMethod: BilateralExchangeResult['resolutionMethod'] = 'AVERAGED';
  
  for (let round = 1; round <= pairConfig.maxRounds; round++) {
    const proposerOutput = proposer.forward(currentInput);
    const criticOutput = critic.forward(currentInput);
    
    const agreementScore = Math.abs(cosineSimilarity(proposerOutput, criticOutput));
    
    exchangeLog.push({
      round,
      proposerOutput: proposerOutput.slice(),
      criticOutput: criticOutput.slice(),
      agreementScore,
      action: agreementScore >= pairConfig.agreementThreshold ? 'AGREED' : 'CONTINUE',
    });
    
    if (agreementScore >= pairConfig.agreementThreshold) {
      agreed = true;
      finalAgreementScore = agreementScore;
      finalOutput = proposerOutput;
      resolutionMethod = 'AGREED';
      break;
    }
    
    finalAgreementScore = agreementScore;
    
    for (let i = 0; i < currentInput.length; i++) {
      currentInput[i] = (proposerOutput[i % proposerOutput.length] + criticOutput[i % criticOutput.length]) / 2;
    }
  }
  
  if (!agreed) {
    for (let i = 0; i < finalOutput.length; i++) {
      const pOut = exchangeLog[exchangeLog.length - 1].proposerOutput;
      const cOut = exchangeLog[exchangeLog.length - 1].criticOutput;
      finalOutput[i] = (pOut[i % pOut.length] + cOut[i % cOut.length]) / 2;
    }
  }
  
  return {
    pairId: pairConfig.pairId,
    rounds: exchangeLog.length,
    agreed,
    agreementScore: finalAgreementScore,
    resolutionMethod,
    finalOutput,
    exchangeLog,
  };
}
