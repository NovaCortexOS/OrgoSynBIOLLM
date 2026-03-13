/**
 * BioLLM Network
 * 
 * A network of BioNeurons connected by synapses.
 * Scaling principle: more parameters = more cells, not bigger cells.
 * 
 * Each neuron has 46 chromosomes (23 pairs).
 * Complexity emerges from inter-neuron connections.
 */

import { BioNeuron, NeuronState, Synapse } from './neuron';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Network topology types
 */
export enum TopologyType {
  FEEDFORWARD = "FEEDFORWARD",     // Layered, no cycles
  RECURRENT = "RECURRENT",         // Allows cycles
  FULLY_CONNECTED = "FULLY_CONNECTED", // All-to-all
  SPARSE = "SPARSE",               // Random sparse connections
}

/**
 * Layer definition for feedforward networks
 */
export interface LayerDef {
  name: string;
  neuronCount: number;
}

/**
 * Network configuration
 */
export interface NetworkConfig {
  topology: TopologyType;
  layers?: LayerDef[];           // For feedforward
  neuronCount?: number;          // For non-layered
  connectionDensity?: number;    // 0-1, for sparse
  sharedWeight: number;          // WANN principle
  allowSelfConnections: boolean;
}

/**
 * Network execution result
 */
export interface NetworkOutput {
  outputs: Map<string, Float32Array>;  // Output per neuron
  finalOutput: Float32Array;           // Aggregated output
  activationHistory: Map<string, number[]>;  // For debugging
}

/**
 * The BioNetwork class
 */
export class BioNetwork {
  public readonly id: string;
  
  /**
   * All neurons in the network
   */
  private neurons: Map<string, BioNeuron>;
  
  /**
   * Synaptic connections (source -> targets)
   */
  private connections: Map<string, Synapse[]>;
  
  /**
   * Layer assignments (for feedforward)
   */
  private layers: Map<string, string[]>;  // layer name -> neuron ids
  
  /**
   * Input neurons (receive external input)
   */
  private inputNeuronIds: string[];
  
  /**
   * Output neurons (produce final output)
   */
  private outputNeuronIds: string[];
  
  /**
   * Network configuration
   */
  private config: NetworkConfig;
  
  /**
   * Current timestep
   */
  private timestep: number;
  
  /**
   * Activation buffer for recurrent processing
   */
  private activationBuffer: Map<string, Float32Array>;
  
  /**
   * Metadata for tracking
   */
  public metadata: {
    generation: number;
    parentId?: string;
    fitness: number;
    totalNeurons: number;
    totalSynapses: number;
    totalGenes: number;
  };

  constructor(id: string, config: NetworkConfig) {
    this.id = id;
    this.config = config;
    this.neurons = new Map();
    this.connections = new Map();
    this.layers = new Map();
    this.inputNeuronIds = [];
    this.outputNeuronIds = [];
    this.timestep = 0;
    this.activationBuffer = new Map();
    this.metadata = {
      generation: 0,
      fitness: 0,
      totalNeurons: 0,
      totalSynapses: 0,
      totalGenes: 0,
    };
    
    // Build network based on topology
    this.buildNetwork();
  }
  
  /**
   * Build the network structure
   */
  private buildNetwork(): void {
    switch (this.config.topology) {
      case TopologyType.FEEDFORWARD:
        this.buildFeedforward();
        break;
      case TopologyType.FULLY_CONNECTED:
        this.buildFullyConnected();
        break;
      case TopologyType.SPARSE:
        this.buildSparse();
        break;
      case TopologyType.RECURRENT:
        this.buildRecurrent();
        break;
    }
    
    this.updateMetadata();
  }
  
  /**
   * Build feedforward layered network
   */
  private buildFeedforward(): void {
    if (!this.config.layers || this.config.layers.length === 0) {
      throw new Error('Feedforward topology requires layers definition');
    }
    
    let neuronIndex = 0;
    const layerNames = this.config.layers.map(l => l.name);
    
    // Create neurons for each layer
    for (const layerDef of this.config.layers) {
      const layerNeuronIds: string[] = [];
      
      for (let i = 0; i < layerDef.neuronCount; i++) {
        const neuronId = `${this.id}_${layerDef.name}_n${i}`;
        const neuron = new BioNeuron(neuronId);
        neuron.setSharedWeight(this.config.sharedWeight);
        
        this.neurons.set(neuronId, neuron);
        this.connections.set(neuronId, []);
        layerNeuronIds.push(neuronId);
        neuronIndex++;
      }
      
      this.layers.set(layerDef.name, layerNeuronIds);
    }
    
    // Set input/output neurons
    const firstLayer = this.config.layers[0].name;
    const lastLayer = this.config.layers[this.config.layers.length - 1].name;
    this.inputNeuronIds = this.layers.get(firstLayer) || [];
    this.outputNeuronIds = this.layers.get(lastLayer) || [];
    
    // Create connections between adjacent layers
    for (let l = 0; l < this.config.layers.length - 1; l++) {
      const sourceLayer = this.config.layers[l].name;
      const targetLayer = this.config.layers[l + 1].name;
      
      const sourceNeurons = this.layers.get(sourceLayer) || [];
      const targetNeurons = this.layers.get(targetLayer) || [];
      
      // Connect each source to each target (dense)
      for (const sourceId of sourceNeurons) {
        for (const targetId of targetNeurons) {
          const synapse: Synapse = {
            targetNeuronId: targetId,
            strength: this.config.sharedWeight,
            type: Math.random() > 0.2 ? "EXCITATORY" : "INHIBITORY",
            delay: 0,
          };
          this.connections.get(sourceId)!.push(synapse);
        }
      }
    }
  }
  
  /**
   * Build fully connected network
   */
  private buildFullyConnected(): void {
    const count = this.config.neuronCount || 10;
    
    // Create neurons
    for (let i = 0; i < count; i++) {
      const neuronId = `${this.id}_n${i}`;
      const neuron = new BioNeuron(neuronId);
      neuron.setSharedWeight(this.config.sharedWeight);
      
      this.neurons.set(neuronId, neuron);
      this.connections.set(neuronId, []);
    }
    
    const neuronIds = Array.from(this.neurons.keys());
    
    // First 20% are inputs, last 20% are outputs
    const inputCount = Math.max(1, Math.floor(count * 0.2));
    const outputCount = Math.max(1, Math.floor(count * 0.2));
    
    this.inputNeuronIds = neuronIds.slice(0, inputCount);
    this.outputNeuronIds = neuronIds.slice(count - outputCount);
    
    // Connect all to all
    for (const sourceId of neuronIds) {
      for (const targetId of neuronIds) {
        if (!this.config.allowSelfConnections && sourceId === targetId) {
          continue;
        }
        
        const synapse: Synapse = {
          targetNeuronId: targetId,
          strength: this.config.sharedWeight,
          type: Math.random() > 0.2 ? "EXCITATORY" : "INHIBITORY",
          delay: Math.random() > 0.8 ? 1 : 0,
        };
        this.connections.get(sourceId)!.push(synapse);
      }
    }
  }
  
  /**
   * Build sparse random network
   */
  private buildSparse(): void {
    const count = this.config.neuronCount || 10;
    const density = this.config.connectionDensity || 0.3;
    
    // Create neurons
    for (let i = 0; i < count; i++) {
      const neuronId = `${this.id}_n${i}`;
      const neuron = new BioNeuron(neuronId);
      neuron.setSharedWeight(this.config.sharedWeight);
      
      this.neurons.set(neuronId, neuron);
      this.connections.set(neuronId, []);
    }
    
    const neuronIds = Array.from(this.neurons.keys());
    
    // First 20% are inputs, last 20% are outputs
    const inputCount = Math.max(1, Math.floor(count * 0.2));
    const outputCount = Math.max(1, Math.floor(count * 0.2));
    
    this.inputNeuronIds = neuronIds.slice(0, inputCount);
    this.outputNeuronIds = neuronIds.slice(count - outputCount);
    
    // Random sparse connections
    for (const sourceId of neuronIds) {
      for (const targetId of neuronIds) {
        if (!this.config.allowSelfConnections && sourceId === targetId) {
          continue;
        }
        
        if (Math.random() < density) {
          const synapse: Synapse = {
            targetNeuronId: targetId,
            strength: this.config.sharedWeight,
            type: Math.random() > 0.2 ? "EXCITATORY" : "INHIBITORY",
            delay: Math.random() > 0.9 ? 1 : 0,
          };
          this.connections.get(sourceId)!.push(synapse);
        }
      }
    }
  }
  
  /**
   * Build recurrent network (feedforward + recurrent connections)
   */
  private buildRecurrent(): void {
    // Start with feedforward
    this.buildFeedforward();
    
    // Add recurrent connections within layers
    for (const [layerName, neuronIds] of this.layers) {
      for (const sourceId of neuronIds) {
        for (const targetId of neuronIds) {
          if (sourceId === targetId && !this.config.allowSelfConnections) {
            continue;
          }
          
          // 30% chance of recurrent connection
          if (Math.random() < 0.3) {
            const synapse: Synapse = {
              targetNeuronId: targetId,
              strength: this.config.sharedWeight * 0.5,
              type: Math.random() > 0.3 ? "EXCITATORY" : "INHIBITORY",
              delay: 1,  // Recurrent connections have delay
            };
            this.connections.get(sourceId)!.push(synapse);
          }
        }
      }
    }
    
    this.updateMetadata();
  }
  
  /**
   * Update metadata counts
   */
  private updateMetadata(): void {
    this.metadata.totalNeurons = this.neurons.size;
    
    let synapseCount = 0;
    for (const synapses of this.connections.values()) {
      synapseCount += synapses.length;
    }
    this.metadata.totalSynapses = synapseCount;
    
    let geneCount = 0;
    for (const neuron of this.neurons.values()) {
      geneCount += neuron.countGenes();
    }
    this.metadata.totalGenes = geneCount;
  }
  
  /**
   * Forward pass through the network
   */
  public forward(input: Float32Array): NetworkOutput {
    this.timestep++;
    
    const outputs = new Map<string, Float32Array>();
    const activationHistory = new Map<string, number[]>();
    
    // Initialize activation buffer
    for (const neuronId of this.neurons.keys()) {
      if (!this.activationBuffer.has(neuronId)) {
        this.activationBuffer.set(neuronId, new Float32Array(input.length));
      }
    }
    
    // Feed input to input neurons
    for (const inputNeuronId of this.inputNeuronIds) {
      this.activationBuffer.set(inputNeuronId, input.slice());
    }
    
    // Process based on topology
    if (this.config.topology === TopologyType.FEEDFORWARD ||
        this.config.topology === TopologyType.RECURRENT) {
      this.processLayered(outputs, activationHistory);
    } else {
      this.processIterative(outputs, activationHistory, 3);  // 3 iterations for settling
    }
    
    // Aggregate final output from output neurons
    const finalOutput = this.aggregateOutputs(outputs);
    
    return { outputs, finalOutput, activationHistory };
  }
  
  /**
   * Process network layer by layer
   */
  private processLayered(
    outputs: Map<string, Float32Array>,
    activationHistory: Map<string, number[]>
  ): void {
    if (!this.config.layers) return;
    
    for (const layerDef of this.config.layers) {
      const layerNeuronIds = this.layers.get(layerDef.name) || [];
      
      for (const neuronId of layerNeuronIds) {
        const neuron = this.neurons.get(neuronId)!;
        const input = this.activationBuffer.get(neuronId)!;
        
        // Forward pass through neuron's 23 chromosomes
        const output = neuron.forward(input);
        outputs.set(neuronId, output);
        
        // Track activation
        const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
        if (!activationHistory.has(neuronId)) {
          activationHistory.set(neuronId, []);
        }
        activationHistory.get(neuronId)!.push(avgActivation);
        
        // Propagate to connected neurons
        const synapses = this.connections.get(neuronId) || [];
        for (const synapse of synapses) {
          if (synapse.delay > 0) continue;  // Handle delayed separately
          
          const targetBuffer = this.activationBuffer.get(synapse.targetNeuronId);
          if (targetBuffer) {
            const multiplier = synapse.type === "EXCITATORY" ? 1 : -1;
            for (let i = 0; i < targetBuffer.length; i++) {
              targetBuffer[i] += output[i % output.length] * synapse.strength * multiplier;
            }
          }
        }
      }
    }
  }
  
  /**
   * Process network iteratively (for non-layered topologies)
   */
  private processIterative(
    outputs: Map<string, Float32Array>,
    activationHistory: Map<string, number[]>,
    iterations: number
  ): void {
    for (let iter = 0; iter < iterations; iter++) {
      const newActivations = new Map<string, Float32Array>();
      
      for (const [neuronId, neuron] of this.neurons) {
        const input = this.activationBuffer.get(neuronId)!;
        const output = neuron.forward(input);
        
        outputs.set(neuronId, output);
        newActivations.set(neuronId, new Float32Array(input.length));
        
        // Track activation
        const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
        if (!activationHistory.has(neuronId)) {
          activationHistory.set(neuronId, []);
        }
        activationHistory.get(neuronId)!.push(avgActivation);
        
        // Propagate to connected neurons
        const synapses = this.connections.get(neuronId) || [];
        for (const synapse of synapses) {
          const targetBuffer = newActivations.get(synapse.targetNeuronId);
          if (targetBuffer) {
            const multiplier = synapse.type === "EXCITATORY" ? 1 : -1;
            for (let i = 0; i < targetBuffer.length; i++) {
              targetBuffer[i] += output[i % output.length] * synapse.strength * multiplier;
            }
          }
        }
      }
      
      // Update activation buffer
      for (const [neuronId, activation] of newActivations) {
        const existing = this.activationBuffer.get(neuronId)!;
        for (let i = 0; i < existing.length; i++) {
          existing[i] = activation[i];
        }
      }
    }
  }
  
  /**
   * Aggregate outputs from output neurons
   */
  private aggregateOutputs(outputs: Map<string, Float32Array>): Float32Array {
    if (this.outputNeuronIds.length === 0) {
      return new Float32Array(0);
    }
    
    const firstOutput = outputs.get(this.outputNeuronIds[0]);
    if (!firstOutput) return new Float32Array(0);
    
    const result = new Float32Array(firstOutput.length);
    
    // Average outputs from all output neurons
    for (const outputNeuronId of this.outputNeuronIds) {
      const output = outputs.get(outputNeuronId);
      if (output) {
        for (let i = 0; i < result.length; i++) {
          result[i] += output[i] / this.outputNeuronIds.length;
        }
      }
    }
    
    return result;
  }
  
  /**
   * Get a specific neuron
   */
  public getNeuron(id: string): BioNeuron | undefined {
    return this.neurons.get(id);
  }
  
  /**
   * Get all neurons
   */
  public getAllNeurons(): BioNeuron[] {
    return Array.from(this.neurons.values());
  }
  
  /**
   * Get neuron count
   */
  public getNeuronCount(): number {
    return this.neurons.size;
  }
  
  /**
   * Get synapse count
   */
  public getSynapseCount(): number {
    let count = 0;
    for (const synapses of this.connections.values()) {
      count += synapses.length;
    }
    return count;
  }
  
  /**
   * Get total gene count across all neurons
   */
  public getTotalGenes(): number {
    let count = 0;
    for (const neuron of this.neurons.values()) {
      count += neuron.countGenes();
    }
    return count;
  }
  
  /**
   * Set shared weight for all neurons
   */
  public setSharedWeight(weight: number): void {
    this.config.sharedWeight = weight;
    for (const neuron of this.neurons.values()) {
      neuron.setSharedWeight(weight);
    }
    // Update synapse strengths
    for (const synapses of this.connections.values()) {
      for (const synapse of synapses) {
        synapse.strength = weight;
      }
    }
  }
  
  /**
   * Clone the network
   */
  public clone(newId: string): BioNetwork {
    const clone = new BioNetwork(newId, { ...this.config });
    clone.metadata = {
      ...this.metadata,
      generation: this.metadata.generation + 1,
      parentId: this.id,
    };
    
    // Deep clone neurons
    clone.neurons.clear();
    for (const [id, neuron] of this.neurons) {
      const newNeuronId = id.replace(this.id, newId);
      clone.neurons.set(newNeuronId, neuron.clone(newNeuronId));
    }
    
    // Deep clone connections
    clone.connections.clear();
    for (const [sourceId, synapses] of this.connections) {
      const newSourceId = sourceId.replace(this.id, newId);
      clone.connections.set(newSourceId, synapses.map(s => ({
        ...s,
        targetNeuronId: s.targetNeuronId.replace(this.id, newId),
      })));
    }
    
    // Update layer references
    clone.layers.clear();
    for (const [layerName, neuronIds] of this.layers) {
      clone.layers.set(layerName, neuronIds.map(id => id.replace(this.id, newId)));
    }
    
    // Update input/output references
    clone.inputNeuronIds = this.inputNeuronIds.map(id => id.replace(this.id, newId));
    clone.outputNeuronIds = this.outputNeuronIds.map(id => id.replace(this.id, newId));
    
    return clone;
  }
  
  /**
   * Save network to directory
   */
  public async saveToDirectory(dir: string): Promise<void> {
    const networkDir = path.join(dir, this.id);
    
    if (!fs.existsSync(networkDir)) {
      fs.mkdirSync(networkDir, { recursive: true });
    }
    
    // Save each neuron
    for (const neuron of this.neurons.values()) {
      await neuron.saveToDirectory(networkDir);
    }
    
    // Save network metadata
    const metaPath = path.join(networkDir, 'network_meta.json');
    fs.writeFileSync(metaPath, JSON.stringify({
      id: this.id,
      config: this.config,
      metadata: this.metadata,
      layers: Object.fromEntries(this.layers),
      inputNeuronIds: this.inputNeuronIds,
      outputNeuronIds: this.outputNeuronIds,
      connections: Object.fromEntries(this.connections),
    }, null, 2));
  }
  
  /**
   * Print network summary
   */
  public printSummary(): void {
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  BioNetwork Summary                                       ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log(`Network ID:     ${this.id}`);
    console.log(`Topology:       ${this.config.topology}`);
    console.log(`Neurons:        ${this.metadata.totalNeurons}`);
    console.log(`Synapses:       ${this.metadata.totalSynapses}`);
    console.log(`Total Genes:    ${this.metadata.totalGenes}`);
    console.log(`Chromosomes:    ${this.metadata.totalNeurons * 46}`);
    console.log();
    
    if (this.config.layers) {
      console.log('Layers:');
      for (const layer of this.config.layers) {
        const neuronIds = this.layers.get(layer.name) || [];
        console.log(`  ${layer.name}: ${neuronIds.length} neurons`);
      }
      console.log();
    }
    
    console.log(`Input neurons:  ${this.inputNeuronIds.length}`);
    console.log(`Output neurons: ${this.outputNeuronIds.length}`);
  }
}

/**
 * Create a simple feedforward network
 */
export function createFeedforwardNetwork(
  id: string,
  layerSizes: number[],
  sharedWeight: number = 1.0
): BioNetwork {
  const layers: LayerDef[] = layerSizes.map((size, i) => ({
    name: i === 0 ? 'input' : i === layerSizes.length - 1 ? 'output' : `hidden_${i}`,
    neuronCount: size,
  }));
  
  return new BioNetwork(id, {
    topology: TopologyType.FEEDFORWARD,
    layers,
    sharedWeight,
    allowSelfConnections: false,
  });
}

/**
 * Create a sparse network
 */
export function createSparseNetwork(
  id: string,
  neuronCount: number,
  connectionDensity: number = 0.3,
  sharedWeight: number = 1.0
): BioNetwork {
  return new BioNetwork(id, {
    topology: TopologyType.SPARSE,
    neuronCount,
    connectionDensity,
    sharedWeight,
    allowSelfConnections: false,
  });
}
