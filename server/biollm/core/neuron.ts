/**
 * BioLLM Neuron
 * 
 * A BioNeuron is the fundamental computational unit in BioLLM.
 * Each neuron contains exactly 23 chromosomes, mirroring human cells.
 * Computation is encoded in the chromosome/gene structure, not weights.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  Chromosome,
  ChromosomeType,
  ChromosomePair,
  HomologSide,
  createChromosome,
  createChromosomePair,
  executeChromosome,
  executeChromosomePair,
  serializeChromosome,
  serializeChromosomePair,
  deserializeChromosome,
  deserializeChromosomePair,
  getChromosomeFilename,
  condenseChromatin,
  decondenseChromatin,
} from './chromosome';
import { Gene, OperationType } from './gene';
import { 
  ReasoningTrace, 
  PhaseTrace, 
  ArcStage, 
  traceChromosomeExecution, 
  generatePhaseNarrative, 
  PHASE_TO_ARC 
} from './reasoning-trace';

/**
 * Neuron state enumeration (biological analog to action potential states)
 */
export enum NeuronState {
  RESTING = "RESTING",           // Ready to fire
  DEPOLARIZING = "DEPOLARIZING", // Receiving input
  FIRING = "FIRING",             // Generating output
  REFRACTORY = "REFRACTORY",     // Cannot fire (cooldown)
}

/**
 * Connection to another neuron
 */
export interface Synapse {
  targetNeuronId: string;
  strength: number;  // Will use shared weight
  type: "EXCITATORY" | "INHIBITORY";
  delay: number;  // Timesteps of delay
}

/**
 * The BioNeuron class (DIPLOID)
 * 
 * Each neuron contains 23 PAIRS of chromosomes (46 total),
 * mirroring the diploid nature of human somatic cells.
 */
export class BioNeuron {
  /**
   * Unique identifier
   */
  public readonly id: string;
  
  /**
   * The 23 chromosome PAIRS (diploid - 46 total chromosomes)
   */
  private chromosomePairs: Map<ChromosomeType, ChromosomePair>;
  
  /**
   * Current neuron state
   */
  private state: NeuronState;
  
  /**
   * Membrane potential (activation level)
   */
  private membranePotential: number;
  
  /**
   * Current shared weight value (WANN principle)
   */
  private sharedWeight: number;
  
  /**
   * Active transcription factors
   */
  private transcriptionFactors: Set<string>;
  
  /**
   * Inhibitor signals
   */
  private inhibitorSignals: Map<string, number>;
  
  /**
   * Output synapses to other neurons
   */
  private synapses: Synapse[];
  
  /**
   * Short-term memory buffer
   */
  private shortTermMemory: Float32Array;
  
  /**
   * Long-term memory buffer
   */
  private longTermMemory: Float32Array;
  
  /**
   * Internal clock for timing
   */
  private clock: number;
  
  /**
   * Last time this neuron fired (for refractory period tracking)
   */
  private lastFiringTime: number;
  
  /**
   * Refractory period counter
   */
  private refractoryCount: number;
  
  /**
   * Metadata for tracking
   */
  public metadata: {
    generation: number;
    parentId?: string;
    maternalParentId?: string;
    paternalParentId?: string;
    fitness: number;
    totalConnections: number;
  };

  constructor(id: string, generation: number = 0) {
    this.id = id;
    this.chromosomePairs = new Map();
    this.state = NeuronState.RESTING;
    this.membranePotential = 0;
    this.sharedWeight = 1.0;  // Default weight
    this.transcriptionFactors = new Set();
    this.inhibitorSignals = new Map();
    this.synapses = [];
    this.shortTermMemory = new Float32Array(64);
    this.longTermMemory = new Float32Array(256);
    this.clock = 0;
    this.lastFiringTime = 0;
    this.refractoryCount = 0;
    this.metadata = {
      generation,
      fitness: 0,
      totalConnections: 0,
    };
    
    // Initialize all 23 chromosome PAIRS
    this.initializeChromosomePairs();
  }
  
  /**
   * Create all 23 chromosome pairs with default genes (diploid initialization)
   */
  private initializeChromosomePairs(): void {
    for (let i = 1; i <= 23; i++) {
      const chrType = i as ChromosomeType;
      const pair = createChromosomePair(chrType, this.id, this.metadata.generation);
      this.chromosomePairs.set(chrType, pair);
    }
  }
  
  /**
   * Get a chromosome pair by type
   */
  public getChromosomePair(type: ChromosomeType): ChromosomePair | undefined {
    return this.chromosomePairs.get(type);
  }
  
  /**
   * Set a chromosome pair (used by reproduction system)
   */
  public setChromosomePair(type: ChromosomeType, pair: ChromosomePair): void {
    this.chromosomePairs.set(type, pair);
  }
  
  /**
   * Get a specific homolog from a chromosome pair
   */
  public getHomolog(type: ChromosomeType, side: HomologSide): Chromosome | undefined {
    const pair = this.chromosomePairs.get(type);
    if (!pair) return undefined;
    return side === HomologSide.MATERNAL ? pair.maternal : pair.paternal;
  }
  
  /**
   * Legacy compatibility: Get chromosome (returns maternal homolog by default)
   * @deprecated Use getChromosomePair() or getHomolog() instead
   */
  public getChromosome(type: ChromosomeType): Chromosome | undefined {
    const pair = this.chromosomePairs.get(type);
    return pair?.maternal;
  }
  
  /**
   * Set the shared weight value (WANN principle)
   */
  public setSharedWeight(weight: number): void {
    this.sharedWeight = weight;
  }
  
  /**
   * Get current shared weight
   */
  public getSharedWeight(): number {
    return this.sharedWeight;
  }
  
  /**
   * Current query embedding for input-dependent gene modulation
   */
  private currentQueryEmbedding?: Float32Array;
  
  /**
   * Set the query embedding for input-dependent gene modulation
   */
  public setQueryEmbedding(embedding: Float32Array): void {
    this.currentQueryEmbedding = embedding;
  }
  
  /**
   * Forward pass: process input through all chromosomes
   * INPUT-DEPENDENT GATING: Each phase blends chromosome output with original input
   * to ensure different inputs produce different outputs (not just topology-dominated)
   */
  public forward(input: Float32Array, queryEmbedding?: Float32Array): Float32Array {
    // Store query embedding for use in executePair
    if (queryEmbedding) {
      this.currentQueryEmbedding = queryEmbedding;
    }
    
    this.state = NeuronState.DEPOLARIZING;
    this.clock++;
    
    const inputMagnitude = Math.sqrt(input.reduce((a, b) => a + b * b, 0));
    const inputHash = this.computeInputHash(input);
    const alpha = 0.3 + 0.4 * Math.abs(Math.sin(inputHash));
    
    let signal = input;
    
    // Phase 1: Input Processing (Chromosomes 1-3)
    signal = this.blendWithInput(this.processInputPhase(signal), input, alpha);
    
    // Phase 2: Core Computation (Chromosomes 4-7)
    signal = this.blendWithInput(this.processCorePhase(signal), input, alpha * 0.8);
    
    // Phase 3: Memory Integration (Chromosomes 8-9)
    signal = this.blendWithInput(this.processMemoryPhase(signal), input, alpha * 0.6);
    
    // Phase 4: Attention (Chromosomes 10-15)
    signal = this.processAttentionPhase(signal);
    
    // Phase 5: Output Formation (Chromosomes 16-18)
    signal = this.blendWithInput(this.processOutputPhase(signal), input, alpha * 0.4);
    
    // Phase 6: Ensemble Effects (Chromosomes 19-20)
    signal = this.processEnsemblePhase(signal);
    
    // Phase 7: Self-Repair Check (Chromosomes 21-22)
    signal = this.processRepairPhase(signal);
    
    // Phase 8: Master Regulation (Chromosome 23)
    signal = this.processMasterRegulation(signal);
    
    for (let i = 0; i < signal.length; i++) {
      signal[i] = signal[i] * (1 + 0.1 * input[i % input.length]);
    }
    
    // Update membrane potential
    this.membranePotential = signal.reduce((a, b) => a + b, 0) / signal.length;
    
    // Check firing threshold
    if (this.membranePotential > 0.5) {
      this.state = NeuronState.FIRING;
    } else {
      this.state = NeuronState.RESTING;
    }
    
    return signal;
  }
  
  private computeInputHash(input: Float32Array): number {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      hash = ((hash << 5) - hash) + Math.floor(input[i] * 10000);
      hash = hash & hash;
    }
    return hash;
  }
  
  private blendWithInput(chromosomeOutput: Float32Array, originalInput: Float32Array, alpha: number): Float32Array {
    const result = new Float32Array(chromosomeOutput.length);
    for (let i = 0; i < chromosomeOutput.length; i++) {
      const inputVal = originalInput[i % originalInput.length];
      result[i] = (1 - alpha) * chromosomeOutput[i] + alpha * inputVal * chromosomeOutput[i];
    }
    return result;
  }
  
  /**
   * Helper: Execute a chromosome pair (both homologs) with codominant expression
   * Now includes query embedding for input-dependent gene modulation
   */
  private executePair(type: ChromosomeType, input: Float32Array): Float32Array {
    const pair = this.chromosomePairs.get(type)!;
    // Convert ChromosomeType enum to index (0-22)
    const chromosomeIndex = type - 1;
    return executeChromosomePair(
      pair, input, this.sharedWeight, 
      this.transcriptionFactors, this.inhibitorSignals, 'CODOMINANT',
      this.currentQueryEmbedding, chromosomeIndex
    );
  }
  
  private processInputPhase(signal: Float32Array): Float32Array {
    // Chromosome pair 1: Input collection (dendritic tree)
    signal = this.executePair(ChromosomeType.INPUT_DENDRITE, signal);
    
    // Chromosome pair 2: Weight scaling
    signal = this.executePair(ChromosomeType.INPUT_WEIGHTS, signal);
    
    // Chromosome pair 3: Threshold gating
    signal = this.executePair(ChromosomeType.INPUT_THRESHOLD, signal);
    
    return signal;
  }
  
  private processCorePhase(signal: Float32Array): Float32Array {
    // Chromosome pair 4: Linear transformations
    const linear = this.executePair(ChromosomeType.CORE_LINEAR, signal);
    
    // Chromosome pair 5: Nonlinear activations
    const nonlinear = this.executePair(ChromosomeType.CORE_NONLINEAR, linear);
    
    // Chromosome pair 6: Recurrent connections (mix with memory)
    const mixedWithMemory = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      mixedWithMemory[i] = nonlinear[i] + 0.1 * (this.shortTermMemory[i % this.shortTermMemory.length] || 0);
    }
    const recurrent = this.executePair(ChromosomeType.CORE_RECURRENT, mixedWithMemory);
    
    // Chromosome pair 7: Skip connections (residual)
    const skip = this.executePair(ChromosomeType.CORE_SKIP, signal);
    
    // Combine: recurrent + skip
    const combined = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      combined[i] = recurrent[i] + 0.5 * skip[i];
    }
    
    return combined;
  }
  
  private processMemoryPhase(signal: Float32Array): Float32Array {
    // Chromosome pair 8: Short-term memory
    const shortTerm = this.executePair(ChromosomeType.MEMORY_SHORT, signal);
    
    // Update short-term memory buffer
    for (let i = 0; i < Math.min(shortTerm.length, this.shortTermMemory.length); i++) {
      this.shortTermMemory[i] = 0.9 * this.shortTermMemory[i] + 0.1 * shortTerm[i];
    }
    
    // Chromosome pair 9: Long-term memory encoding
    const longTerm = this.executePair(ChromosomeType.MEMORY_LONG, signal);
    
    // Update long-term memory (slower)
    for (let i = 0; i < Math.min(longTerm.length, this.longTermMemory.length); i++) {
      this.longTermMemory[i] = 0.99 * this.longTermMemory[i] + 0.01 * longTerm[i];
    }
    
    return shortTerm;
  }
  
  private processAttentionPhase(signal: Float32Array): Float32Array {
    // Chromosome pair 10: Query generation
    const query = this.executePair(ChromosomeType.ATTENTION_QUERY, signal);
    
    // Chromosome pair 11: Key generation
    const key = this.executePair(ChromosomeType.ATTENTION_KEY, signal);
    
    // Chromosome pair 12: Value generation
    const value = this.executePair(ChromosomeType.ATTENTION_VALUE, signal);
    
    // Chromosome pair 13: Attention mask (chromatin-based gating)
    const mask = this.executePair(ChromosomeType.ATTENTION_MASK, signal);
    
    // Simple self-attention: softmax(Q·K^T) · V
    const attention = this.computeAttention(query, key, value, mask);
    
    // Chromosome pair 14: Local context
    const local = this.executePair(ChromosomeType.CONTEXT_LOCAL, attention);
    
    // Chromosome pair 15: Global context
    const global = this.executePair(ChromosomeType.CONTEXT_GLOBAL, local);
    
    return global;
  }
  
  private computeAttention(
    query: Float32Array,
    key: Float32Array,
    value: Float32Array,
    mask: Float32Array
  ): Float32Array {
    const n = query.length;
    
    // Compute attention scores
    let score = 0;
    for (let i = 0; i < n; i++) {
      score += query[i] * key[i] * mask[i];
    }
    score /= Math.sqrt(n);
    
    // Apply softmax-like normalization
    const weight = 1 / (1 + Math.exp(-score));  // Sigmoid approximation
    
    // Weight values
    const output = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      output[i] = weight * value[i];
    }
    
    return output;
  }
  
  private processOutputPhase(signal: Float32Array): Float32Array {
    // Chromosome pair 16: Output projection (axon)
    const projected = this.executePair(ChromosomeType.OUTPUT_AXON, signal);
    
    // Chromosome pair 17: Output scaling
    const scaled = this.executePair(ChromosomeType.OUTPUT_SCALE, projected);
    
    // Chromosome pair 18: Timing modulation
    const timed = this.executePair(ChromosomeType.OUTPUT_TIMING, scaled);
    
    return timed;
  }
  
  private processEnsemblePhase(signal: Float32Array): Float32Array {
    // Chromosome pair 19: Synchronization signals
    const sync = this.executePair(ChromosomeType.ENSEMBLE_SYNC, signal);
    
    // Chromosome pair 20: Inhibitory output
    const inhibit = this.executePair(ChromosomeType.ENSEMBLE_INHIBIT, signal);
    
    // Combine
    const combined = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      combined[i] = sync[i] * (1 - Math.abs(inhibit[i]) * 0.1);
    }
    
    return combined;
  }
  
  private processRepairPhase(signal: Float32Array): Float32Array {
    // Chromosome pair 21: Proofreading (error detection)
    const proofread = this.executePair(ChromosomeType.REPAIR_PROOFREAD, signal);
    
    // Check for NaN or Inf
    for (let i = 0; i < proofread.length; i++) {
      if (!isFinite(proofread[i])) {
        proofread[i] = 0;  // Repair
      }
    }
    
    // Chromosome pair 22: Apoptosis check (extreme error = cell death)
    const apoptosis = this.executePair(ChromosomeType.REPAIR_APOPTOSIS, proofread);
    
    // If apoptosis signal is high, this neuron should be removed
    const apoptosisLevel = apoptosis.reduce((a, b) => a + b, 0) / apoptosis.length;
    if (apoptosisLevel > 0.9) {
      // Apoptosis triggered - logged silently (was very noisy)
      // In a real system, this would signal for neuron removal
    }
    
    return proofread;
  }
  
  private processMasterRegulation(signal: Float32Array): Float32Array {
    // Chromosome pair 23: Master regulation (like X/Y determining cell fate)
    const regulated = this.executePair(ChromosomeType.REGULATORY_MASTER, signal);
    
    // Master switch can modulate overall output
    return regulated;
  }
  
  /**
   * Forward pass with reasoning trace - shows HOW the neuron thinks
   * Maps processing phases to dialogic arc stages:
   *   Input → PROMPT, Core → REFLECTION, Memory → CHALLENGE,
   *   Attention → CLARIFICATION, Output → SYNTHESIS, Ensemble/Repair/Master → AUDIT
   */
  public forwardWithTrace(input: Float32Array): {
    output: Float32Array;
    trace: ReasoningTrace;
  } {
    this.state = NeuronState.DEPOLARIZING;
    this.clock++;
    
    let signal = input;
    const phases: PhaseTrace[] = [];
    const arcProgression: ArcStage[] = [];
    let totalActiveGenes = 0;
    let maternalExpression = 0;
    let paternalExpression = 0;
    
    const capturePhase = (
      phaseName: string,
      chromosomeTypes: ChromosomeType[],
      inputSig: Float32Array,
      outputSig: Float32Array
    ) => {
      const arcStage = PHASE_TO_ARC[phaseName] || 'AUDIT';
      const activations: any[] = [];
      
      for (const type of chromosomeTypes) {
        const pair = this.chromosomePairs.get(type);
        if (pair) {
          const mTrace = traceChromosomeExecution(pair.maternal, 'maternal', inputSig, outputSig);
          const pTrace = traceChromosomeExecution(pair.paternal, 'paternal', inputSig, outputSig);
          activations.push(mTrace, pTrace);
          totalActiveGenes += mTrace.activeGenes + pTrace.activeGenes;
          maternalExpression += mTrace.totalExpression;
          paternalExpression += pTrace.totalExpression;
        }
      }
      
      const inputMean = inputSig.reduce((a: number, b: number) => a + b, 0) / inputSig.length;
      const outputMean = outputSig.reduce((a: number, b: number) => a + b, 0) / outputSig.length;
      
      const phase = {
        phaseName,
        arcStage,
        chromosomesInvolved: chromosomeTypes,
        inputSignalMean: inputMean,
        outputSignalMean: outputMean,
        signalDelta: outputMean - inputMean,
        activations,
        processingNarrative: '',
      };
      phase.processingNarrative = generatePhaseNarrative(phase);
      phases.push(phase);
      
      if (!arcProgression.includes(arcStage)) {
        arcProgression.push(arcStage);
      }
    };
    
    // Phase 1: Input Processing (PROMPT)
    let prevSignal = signal.slice();
    signal = this.processInputPhase(signal);
    capturePhase('Input', [
      ChromosomeType.INPUT_DENDRITE,
      ChromosomeType.INPUT_WEIGHTS,
      ChromosomeType.INPUT_THRESHOLD
    ], prevSignal, signal);
    
    // Phase 2: Core Computation (REFLECTION)
    prevSignal = signal.slice();
    signal = this.processCorePhase(signal);
    capturePhase('Core', [
      ChromosomeType.CORE_LINEAR,
      ChromosomeType.CORE_NONLINEAR,
      ChromosomeType.CORE_RECURRENT,
      ChromosomeType.CORE_SKIP
    ], prevSignal, signal);
    
    // Phase 3: Memory Integration (CHALLENGE)
    prevSignal = signal.slice();
    signal = this.processMemoryPhase(signal);
    capturePhase('Memory', [
      ChromosomeType.MEMORY_SHORT,
      ChromosomeType.MEMORY_LONG
    ], prevSignal, signal);
    
    // Phase 4: Attention (CLARIFICATION)
    prevSignal = signal.slice();
    signal = this.processAttentionPhase(signal);
    capturePhase('Attention', [
      ChromosomeType.ATTENTION_QUERY,
      ChromosomeType.ATTENTION_KEY,
      ChromosomeType.ATTENTION_VALUE,
      ChromosomeType.ATTENTION_MASK,
      ChromosomeType.CONTEXT_LOCAL,
      ChromosomeType.CONTEXT_GLOBAL
    ], prevSignal, signal);
    
    // Phase 5: Output Formation (SYNTHESIS)
    prevSignal = signal.slice();
    signal = this.processOutputPhase(signal);
    capturePhase('Output', [
      ChromosomeType.OUTPUT_AXON,
      ChromosomeType.OUTPUT_SCALE,
      ChromosomeType.OUTPUT_TIMING
    ], prevSignal, signal);
    
    // Phase 6: Ensemble Effects (AUDIT)
    prevSignal = signal.slice();
    signal = this.processEnsemblePhase(signal);
    capturePhase('Ensemble', [
      ChromosomeType.ENSEMBLE_SYNC,
      ChromosomeType.ENSEMBLE_INHIBIT
    ], prevSignal, signal);
    
    // Phase 7: Self-Repair Check (AUDIT)
    prevSignal = signal.slice();
    signal = this.processRepairPhase(signal);
    capturePhase('Repair', [
      ChromosomeType.REPAIR_PROOFREAD,
      ChromosomeType.REPAIR_APOPTOSIS
    ], prevSignal, signal);
    
    // Phase 8: Master Regulation (AUDIT)
    prevSignal = signal.slice();
    signal = this.processMasterRegulation(signal);
    capturePhase('Master', [
      ChromosomeType.REGULATORY_MASTER
    ], prevSignal, signal);
    
    // Update membrane potential
    this.membranePotential = signal.reduce((a, b) => a + b, 0) / signal.length;
    const fired = this.membranePotential > 0.5;
    
    if (fired) {
      this.state = NeuronState.FIRING;
    } else {
      this.state = NeuronState.RESTING;
    }
    
    // Determine dominant homolog
    let dominantHomolog: 'maternal' | 'paternal' | 'balanced' = 'balanced';
    if (maternalExpression > paternalExpression * 1.2) {
      dominantHomolog = 'maternal';
    } else if (paternalExpression > maternalExpression * 1.2) {
      dominantHomolog = 'paternal';
    }
    
    const trace: ReasoningTrace = {
      inputText: '',
      phases,
      arcProgression,
      totalActiveGenes,
      totalChromosomesUsed: this.chromosomePairs.size * 2,
      dominantHomolog,
      firingThresholdReached: fired,
      membranePotential: this.membranePotential,
      synthesisNarrative: '',
      generatedResponse: '',
    };
    
    return { output: signal, trace };
  }
  
  /**
   * Add a synapse to another neuron
   */
  public addSynapse(synapse: Synapse): void {
    this.synapses.push(synapse);
    this.metadata.totalConnections++;
  }
  
  /**
   * Set a transcription factor (activates genes)
   */
  public setTranscriptionFactor(tf: string): void {
    this.transcriptionFactors.add(tf);
  }
  
  /**
   * Clear a transcription factor
   */
  public clearTranscriptionFactor(tf: string): void {
    this.transcriptionFactors.delete(tf);
  }
  
  /**
   * Count total genes across all chromosomes (both homologs)
   */
  public countGenes(): number {
    let count = 0;
    this.chromosomePairs.forEach((pair) => {
      count += pair.maternal.genes.length;
      count += pair.paternal.genes.length;
    });
    return count;
  }
  
  /**
   * Count total connections (gene-to-gene links across both homologs)
   */
  public countConnections(): number {
    let count = 0;
    this.chromosomePairs.forEach((pair) => {
      for (const chr of [pair.maternal, pair.paternal]) {
        for (const gene of chr.genes) {
          count += gene.codingSequence.inputIndices?.length || 1;
          count += gene.codingSequence.outputIndices?.length || 1;
          count += gene.regulatory.feedbackTargets.length;
        }
      }
    });
    return count;
  }
  
  /**
   * Reset neuron state to initial values
   */
  public reset(): void {
    this.state = NeuronState.RESTING;
    this.membranePotential = 0;
    this.lastFiringTime = 0;
    this.refractoryCount = 0;
  }
  
  /**
   * Save neuron to chromosome pair files
   */
  public async saveToDirectory(dir: string): Promise<void> {
    const neuronDir = path.join(dir, this.id);
    
    if (!fs.existsSync(neuronDir)) {
      fs.mkdirSync(neuronDir, { recursive: true });
    }
    
    // Save each chromosome pair as a separate file
    this.chromosomePairs.forEach((pair, type) => {
      const filename = getChromosomeFilename(type).replace('.json', '_pair.json');
      const filepath = path.join(neuronDir, filename);
      const json = serializeChromosomePair(pair);
      fs.writeFileSync(filepath, json);
    });
    
    const metaPath = path.join(neuronDir, "neuron_meta.json");
    fs.writeFileSync(metaPath, JSON.stringify({
      id: this.id,
      metadata: this.metadata,
      synapses: this.synapses,
      sharedWeight: this.sharedWeight,
      diploid: true,
    }, null, 2));
  }
  
  /**
   * Load neuron from chromosome pair files
   */
  public static async loadFromDirectory(dir: string, neuronId: string): Promise<BioNeuron> {
    const neuronDir = path.join(dir, neuronId);
    
    const metaPath = path.join(neuronDir, "neuron_meta.json");
    const metaJson = fs.readFileSync(metaPath, 'utf-8');
    const meta = JSON.parse(metaJson);
    
    const neuron = new BioNeuron(meta.id, meta.metadata.generation);
    neuron.metadata = meta.metadata;
    neuron.synapses = meta.synapses;
    neuron.sharedWeight = meta.sharedWeight;
    
    // Load each chromosome pair
    for (let i = 1; i <= 23; i++) {
      const type = i as ChromosomeType;
      const filename = getChromosomeFilename(type).replace('.json', '_pair.json');
      const filepath = path.join(neuronDir, filename);
      
      if (fs.existsSync(filepath)) {
        const json = fs.readFileSync(filepath, 'utf-8');
        const pair = deserializeChromosomePair(json);
        neuron.chromosomePairs.set(type, pair);
      }
    }
    
    return neuron;
  }
  
  /**
   * Clone this neuron (for evolution) - deep copies all chromosome pairs
   */
  public clone(newId: string): BioNeuron {
    const clone = new BioNeuron(newId, this.metadata.generation + 1);
    clone.metadata.parentId = this.id;
    clone.sharedWeight = this.sharedWeight;
    
    // Deep copy chromosome pairs
    this.chromosomePairs.forEach((pair, type) => {
      const cloneHomolog = (chr: Chromosome): Chromosome => ({
        ...chr,
        neuronId: newId,
        genes: chr.genes.map(g => ({ 
          ...g, 
          metadata: { ...g.metadata },
          codingSequence: { ...g.codingSequence, parameters: [...g.codingSequence.parameters] },
          promoter: { ...g.promoter, epigeneticMarks: g.promoter.epigeneticMarks ? { ...g.promoter.epigeneticMarks } : undefined },
          regulatory: { ...g.regulatory, feedbackTargets: [...g.regulatory.feedbackTargets] },
        })),
        chromatinState: new Map(chr.chromatinState),
        metadata: { ...chr.metadata, mutationHistory: [...chr.metadata.mutationHistory] },
        telomeres: { ...chr.telomeres },
      });
      
      const clonedPair: ChromosomePair = {
        type,
        maternal: cloneHomolog(pair.maternal),
        paternal: cloneHomolog(pair.paternal),
        metadata: { ...pair.metadata },
      };
      clone.chromosomePairs.set(type, clonedPair);
    });
    
    return clone;
  }

  /**
   * Serialize to JSON object (for DB storage) - diploid format
   */
  public toJSON(): any {
    const pairsObj: any = {};
    this.chromosomePairs.forEach((pair, type) => {
      pairsObj[type] = JSON.parse(serializeChromosomePair(pair));
    });
    return {
      id: this.id,
      metadata: this.metadata,
      synapses: this.synapses,
      sharedWeight: this.sharedWeight,
      chromosomePairs: pairsObj,
      diploid: true,
    };
  }

  /**
   * Load from JSON object - supports both diploid and legacy haploid formats
   */
  public static fromJSON(data: any): BioNeuron {
    const neuron = new BioNeuron(data.id, data.metadata.generation);
    neuron.metadata = data.metadata;
    neuron.synapses = data.synapses || [];
    neuron.sharedWeight = data.sharedWeight;
    
    if (data.diploid && data.chromosomePairs) {
      // New diploid format
      for (let i = 1; i <= 23; i++) {
        const type = i as ChromosomeType;
        if (data.chromosomePairs[type]) {
          const pair = deserializeChromosomePair(JSON.stringify(data.chromosomePairs[type]));
          neuron.chromosomePairs.set(type, pair);
        }
      }
    } else if (data.chromosomes) {
      // Legacy haploid format - upgrade to diploid by duplicating
      for (let i = 1; i <= 23; i++) {
        const type = i as ChromosomeType;
        if (data.chromosomes[type]) {
          const chrData = data.chromosomes[type];
          const chr: Chromosome = {
            ...chrData,
            chromatinState: new Map(Object.entries(chrData.chromatin_state || chrData.chromatinState || {}))
          };
          // Upgrade: create pair from single chromosome
          neuron.chromosomePairs.set(type, {
            type,
            maternal: chr,
            paternal: { ...chr, neuronId: `${chr.neuronId}_paternal` },
            metadata: { generation: data.metadata.generation },
          });
        }
      }
    }
    
    return neuron;
  }
}
