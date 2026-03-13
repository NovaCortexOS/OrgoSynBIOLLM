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
  createChromosome,
  executeChromosome,
  serializeChromosome,
  deserializeChromosome,
  getChromosomeFilename,
  condenseChromatin,
  decondenseChromatin,
} from './chromosome';
import { Gene, OperationType } from './gene';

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
 * The BioNeuron class
 */
export class BioNeuron {
  /**
   * Unique identifier
   */
  public readonly id: string;
  
  /**
   * The 23 chromosomes (core genetic material)
   */
  private chromosomes: Map<ChromosomeType, Chromosome>;
  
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
   * Metadata for tracking
   */
  public metadata: {
    generation: number;
    parentId?: string;
    fitness: number;
    totalConnections: number;
  };

  constructor(id: string, generation: number = 0) {
    this.id = id;
    this.chromosomes = new Map();
    this.state = NeuronState.RESTING;
    this.membranePotential = 0;
    this.sharedWeight = 1.0;  // Default weight
    this.transcriptionFactors = new Set();
    this.inhibitorSignals = new Map();
    this.synapses = [];
    this.shortTermMemory = new Float32Array(64);
    this.longTermMemory = new Float32Array(256);
    this.clock = 0;
    this.metadata = {
      generation,
      fitness: 0,
      totalConnections: 0,
    };
    
    // Initialize all 23 chromosomes
    this.initializeChromosomes();
  }
  
  /**
   * Create all 23 chromosomes with default genes
   */
  private initializeChromosomes(): void {
    for (let i = 1; i <= 23; i++) {
      const chrType = i as ChromosomeType;
      const chr = createChromosome(chrType, this.id);
      this.chromosomes.set(chrType, chr);
    }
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
   * Forward pass: process input through all chromosomes
   */
  public forward(input: Float32Array): Float32Array {
    this.state = NeuronState.DEPOLARIZING;
    this.clock++;
    
    let signal = input;
    
    // Phase 1: Input Processing (Chromosomes 1-3)
    signal = this.processInputPhase(signal);
    
    // Phase 2: Core Computation (Chromosomes 4-7)
    signal = this.processCorePhase(signal);
    
    // Phase 3: Memory Integration (Chromosomes 8-9)
    signal = this.processMemoryPhase(signal);
    
    // Phase 4: Attention (Chromosomes 10-15)
    signal = this.processAttentionPhase(signal);
    
    // Phase 5: Output Formation (Chromosomes 16-18)
    signal = this.processOutputPhase(signal);
    
    // Phase 6: Ensemble Effects (Chromosomes 19-20)
    signal = this.processEnsemblePhase(signal);
    
    // Phase 7: Self-Repair Check (Chromosomes 21-22)
    signal = this.processRepairPhase(signal);
    
    // Phase 8: Master Regulation (Chromosome 23)
    signal = this.processMasterRegulation(signal);
    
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
  
  private processInputPhase(signal: Float32Array): Float32Array {
    // Chromosome 1: Input collection (dendritic tree)
    const chr1 = this.chromosomes.get(ChromosomeType.INPUT_DENDRITE)!;
    signal = executeChromosome(chr1, signal, this.sharedWeight, 
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 2: Weight scaling
    const chr2 = this.chromosomes.get(ChromosomeType.INPUT_WEIGHTS)!;
    signal = executeChromosome(chr2, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 3: Threshold gating
    const chr3 = this.chromosomes.get(ChromosomeType.INPUT_THRESHOLD)!;
    signal = executeChromosome(chr3, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    return signal;
  }
  
  private processCorePhase(signal: Float32Array): Float32Array {
    // Chromosome 4: Linear transformations
    const chr4 = this.chromosomes.get(ChromosomeType.CORE_LINEAR)!;
    const linear = executeChromosome(chr4, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 5: Nonlinear activations
    const chr5 = this.chromosomes.get(ChromosomeType.CORE_NONLINEAR)!;
    const nonlinear = executeChromosome(chr5, linear, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 6: Recurrent connections (mix with memory)
    const chr6 = this.chromosomes.get(ChromosomeType.CORE_RECURRENT)!;
    const mixedWithMemory = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      mixedWithMemory[i] = nonlinear[i] + 0.1 * (this.shortTermMemory[i % this.shortTermMemory.length] || 0);
    }
    const recurrent = executeChromosome(chr6, mixedWithMemory, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 7: Skip connections (residual)
    const chr7 = this.chromosomes.get(ChromosomeType.CORE_SKIP)!;
    const skip = executeChromosome(chr7, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Combine: recurrent + skip
    const combined = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      combined[i] = recurrent[i] + 0.5 * skip[i];
    }
    
    return combined;
  }
  
  private processMemoryPhase(signal: Float32Array): Float32Array {
    // Chromosome 8: Short-term memory
    const chr8 = this.chromosomes.get(ChromosomeType.MEMORY_SHORT)!;
    const shortTerm = executeChromosome(chr8, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Update short-term memory buffer
    for (let i = 0; i < Math.min(shortTerm.length, this.shortTermMemory.length); i++) {
      this.shortTermMemory[i] = 0.9 * this.shortTermMemory[i] + 0.1 * shortTerm[i];
    }
    
    // Chromosome 9: Long-term memory encoding
    const chr9 = this.chromosomes.get(ChromosomeType.MEMORY_LONG)!;
    const longTerm = executeChromosome(chr9, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Update long-term memory (slower)
    for (let i = 0; i < Math.min(longTerm.length, this.longTermMemory.length); i++) {
      this.longTermMemory[i] = 0.99 * this.longTermMemory[i] + 0.01 * longTerm[i];
    }
    
    return shortTerm;
  }
  
  private processAttentionPhase(signal: Float32Array): Float32Array {
    // Chromosome 10: Query generation
    const chr10 = this.chromosomes.get(ChromosomeType.ATTENTION_QUERY)!;
    const query = executeChromosome(chr10, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 11: Key generation
    const chr11 = this.chromosomes.get(ChromosomeType.ATTENTION_KEY)!;
    const key = executeChromosome(chr11, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 12: Value generation
    const chr12 = this.chromosomes.get(ChromosomeType.ATTENTION_VALUE)!;
    const value = executeChromosome(chr12, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 13: Attention mask (chromatin-based gating)
    const chr13 = this.chromosomes.get(ChromosomeType.ATTENTION_MASK)!;
    const mask = executeChromosome(chr13, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Simple self-attention: softmax(Q·K^T) · V
    const attention = this.computeAttention(query, key, value, mask);
    
    // Chromosome 14: Local context
    const chr14 = this.chromosomes.get(ChromosomeType.CONTEXT_LOCAL)!;
    const local = executeChromosome(chr14, attention, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 15: Global context
    const chr15 = this.chromosomes.get(ChromosomeType.CONTEXT_GLOBAL)!;
    const global = executeChromosome(chr15, local, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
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
    // Chromosome 16: Output projection (axon)
    const chr16 = this.chromosomes.get(ChromosomeType.OUTPUT_AXON)!;
    const projected = executeChromosome(chr16, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 17: Output scaling
    const chr17 = this.chromosomes.get(ChromosomeType.OUTPUT_SCALE)!;
    const scaled = executeChromosome(chr17, projected, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 18: Timing modulation
    const chr18 = this.chromosomes.get(ChromosomeType.OUTPUT_TIMING)!;
    const timed = executeChromosome(chr18, scaled, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    return timed;
  }
  
  private processEnsemblePhase(signal: Float32Array): Float32Array {
    // Chromosome 19: Synchronization signals
    const chr19 = this.chromosomes.get(ChromosomeType.ENSEMBLE_SYNC)!;
    const sync = executeChromosome(chr19, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Chromosome 20: Inhibitory output
    const chr20 = this.chromosomes.get(ChromosomeType.ENSEMBLE_INHIBIT)!;
    const inhibit = executeChromosome(chr20, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Combine
    const combined = new Float32Array(signal.length);
    for (let i = 0; i < signal.length; i++) {
      combined[i] = sync[i] * (1 - Math.abs(inhibit[i]) * 0.1);
    }
    
    return combined;
  }
  
  private processRepairPhase(signal: Float32Array): Float32Array {
    // Chromosome 21: Proofreading (error detection)
    const chr21 = this.chromosomes.get(ChromosomeType.REPAIR_PROOFREAD)!;
    const proofread = executeChromosome(chr21, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Check for NaN or Inf
    for (let i = 0; i < proofread.length; i++) {
      if (!isFinite(proofread[i])) {
        proofread[i] = 0;  // Repair
      }
    }
    
    // Chromosome 22: Apoptosis check (extreme error = cell death)
    const chr22 = this.chromosomes.get(ChromosomeType.REPAIR_APOPTOSIS)!;
    const apoptosis = executeChromosome(chr22, proofread, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // If apoptosis signal is high, this neuron should be removed
    const apoptosisLevel = apoptosis.reduce((a, b) => a + b, 0) / apoptosis.length;
    if (apoptosisLevel > 0.9) {
      console.warn(`Neuron ${this.id}: Apoptosis triggered!`);
      // In a real system, this would signal for neuron removal
    }
    
    return proofread;
  }
  
  private processMasterRegulation(signal: Float32Array): Float32Array {
    // Chromosome 23: Master regulation (like X/Y determining cell fate)
    const chr23 = this.chromosomes.get(ChromosomeType.REGULATORY_MASTER)!;
    const regulated = executeChromosome(chr23, signal, this.sharedWeight,
      this.transcriptionFactors, this.inhibitorSignals);
    
    // Master switch can modulate overall output
    return regulated;
  }
  
  /**
   * Add a synapse to another neuron
   */
  public addSynapse(synapse: Synapse): void {
    this.synapses.push(synapse);
    this.metadata.totalConnections++;
  }
  
  /**
   * Get chromosome by type
   */
  public getChromosome(type: ChromosomeType): Chromosome | undefined {
    return this.chromosomes.get(type);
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
   * Count total genes across all chromosomes
   */
  public countGenes(): number {
    let count = 0;
    for (const chr of this.chromosomes.values()) {
      count += chr.genes.length;
    }
    return count;
  }
  
  /**
   * Count total connections (gene-to-gene links)
   */
  public countConnections(): number {
    let count = 0;
    for (const chr of this.chromosomes.values()) {
      for (const gene of chr.genes) {
        // Each gene has implicit input/output connections
        count += gene.codingSequence.inputIndices?.length || 1;
        count += gene.codingSequence.outputIndices?.length || 1;
        count += gene.regulatory.feedbackTargets.length;
      }
    }
    return count;
  }
  
  /**
   * Save neuron to 23 chromosome files
   */
  public async saveToDirectory(dir: string): Promise<void> {
    const neuronDir = path.join(dir, this.id);
    
    // Create directory if needed
    if (!fs.existsSync(neuronDir)) {
      fs.mkdirSync(neuronDir, { recursive: true });
    }
    
    // Save each chromosome as a separate file
    for (const [type, chr] of this.chromosomes) {
      const filename = getChromosomeFilename(type);
      const filepath = path.join(neuronDir, filename);
      const json = serializeChromosome(chr);
      fs.writeFileSync(filepath, json);
    }
    
    // Save neuron metadata
    const metaPath = path.join(neuronDir, "neuron_meta.json");
    fs.writeFileSync(metaPath, JSON.stringify({
      id: this.id,
      metadata: this.metadata,
      synapses: this.synapses,
      sharedWeight: this.sharedWeight,
    }, null, 2));
  }
  
  /**
   * Load neuron from 23 chromosome files
   */
  public static async loadFromDirectory(dir: string, neuronId: string): Promise<BioNeuron> {
    const neuronDir = path.join(dir, neuronId);
    
    // Load metadata
    const metaPath = path.join(neuronDir, "neuron_meta.json");
    const metaJson = fs.readFileSync(metaPath, 'utf-8');
    const meta = JSON.parse(metaJson);
    
    // Create neuron
    const neuron = new BioNeuron(meta.id, meta.metadata.generation);
    neuron.metadata = meta.metadata;
    neuron.synapses = meta.synapses;
    neuron.sharedWeight = meta.sharedWeight;
    
    // Load each chromosome
    for (let i = 1; i <= 23; i++) {
      const type = i as ChromosomeType;
      const filename = getChromosomeFilename(type);
      const filepath = path.join(neuronDir, filename);
      const json = fs.readFileSync(filepath, 'utf-8');
      const chr = deserializeChromosome(json);
      neuron.chromosomes.set(type, chr);
    }
    
    return neuron;
  }
  
  /**
   * Clone this neuron (for evolution)
   */
  public clone(newId: string): BioNeuron {
    const clone = new BioNeuron(newId, this.metadata.generation + 1);
    clone.metadata.parentId = this.id;
    clone.sharedWeight = this.sharedWeight;
    
    // Deep copy chromosomes
    for (const [type, chr] of this.chromosomes) {
      const clonedChr: Chromosome = {
        ...chr,
        neuronId: newId,
        genes: chr.genes.map(g => ({ ...g, metadata: { ...g.metadata } })),
        chromatinState: new Map(chr.chromatinState),
        metadata: { ...chr.metadata, mutationHistory: [...chr.metadata.mutationHistory] },
      };
      clone.chromosomes.set(type, clonedChr);
    }
    
    return clone;
  }
}
