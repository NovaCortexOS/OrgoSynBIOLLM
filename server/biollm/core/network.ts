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

/**
 * Network topology types
 */
export enum TopologyType {
  FEEDFORWARD = "FEEDFORWARD",
  RECURRENT = "RECURRENT",
  FULLY_CONNECTED = "FULLY_CONNECTED",
  SPARSE = "SPARSE",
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
  layers?: LayerDef[];
  neuronCount?: number;
  connectionDensity?: number;
  sharedWeight: number;
  allowSelfConnections: boolean;
}

/**
 * Network execution result
 */
export interface NetworkOutput {
  outputs: Map<string, Float32Array>;
  finalOutput: Float32Array;
  activationHistory: Map<string, number[]>;
}

/**
 * The BioNetwork class
 */
export class BioNetwork {
  public readonly id: string;
  private neurons: Map<string, BioNeuron>;
  private connections: Map<string, Synapse[]>;
  private layers: Map<string, string[]>;
  private inputNeuronIds: string[];
  private outputNeuronIds: string[];
  private config: NetworkConfig;
  private timestep: number;
  private activationBuffer: Map<string, Float32Array>;
  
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
    
    this.buildNetwork();
  }
  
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
  
  private buildFeedforward(): void {
    if (!this.config.layers || this.config.layers.length === 0) {
      throw new Error('Feedforward topology requires layers definition');
    }
    
    let neuronIndex = 0;
    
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
    
    const firstLayer = this.config.layers[0].name;
    const lastLayer = this.config.layers[this.config.layers.length - 1].name;
    this.inputNeuronIds = this.layers.get(firstLayer) || [];
    this.outputNeuronIds = this.layers.get(lastLayer) || [];
    
    for (let l = 0; l < this.config.layers.length - 1; l++) {
      const sourceLayer = this.config.layers[l].name;
      const targetLayer = this.config.layers[l + 1].name;
      
      const sourceNeurons = this.layers.get(sourceLayer) || [];
      const targetNeurons = this.layers.get(targetLayer) || [];
      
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
  
  private buildFullyConnected(): void {
    const count = this.config.neuronCount || 10;
    
    for (let i = 0; i < count; i++) {
      const neuronId = `${this.id}_n${i}`;
      const neuron = new BioNeuron(neuronId);
      neuron.setSharedWeight(this.config.sharedWeight);
      
      this.neurons.set(neuronId, neuron);
      this.connections.set(neuronId, []);
    }
    
    const neuronIds = Array.from(this.neurons.keys());
    const inputCount = Math.max(1, Math.floor(count * 0.2));
    const outputCount = Math.max(1, Math.floor(count * 0.2));
    
    this.inputNeuronIds = neuronIds.slice(0, inputCount);
    this.outputNeuronIds = neuronIds.slice(count - outputCount);
    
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
  
  private buildSparse(): void {
    const count = this.config.neuronCount || 10;
    const density = this.config.connectionDensity || 0.3;
    
    for (let i = 0; i < count; i++) {
      const neuronId = `${this.id}_n${i}`;
      const neuron = new BioNeuron(neuronId);
      neuron.setSharedWeight(this.config.sharedWeight);
      
      this.neurons.set(neuronId, neuron);
      this.connections.set(neuronId, []);
    }
    
    const neuronIds = Array.from(this.neurons.keys());
    const inputCount = Math.max(1, Math.floor(count * 0.2));
    const outputCount = Math.max(1, Math.floor(count * 0.2));
    
    this.inputNeuronIds = neuronIds.slice(0, inputCount);
    this.outputNeuronIds = neuronIds.slice(count - outputCount);
    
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
  
  private buildRecurrent(): void {
    this.buildFeedforward();
    
    for (const [layerName, neuronIds] of Array.from(this.layers.entries())) {
      for (const sourceId of neuronIds) {
        for (const targetId of neuronIds) {
          if (sourceId === targetId && !this.config.allowSelfConnections) {
            continue;
          }
          
          if (Math.random() < 0.3) {
            const synapse: Synapse = {
              targetNeuronId: targetId,
              strength: this.config.sharedWeight * 0.5,
              type: Math.random() > 0.3 ? "EXCITATORY" : "INHIBITORY",
              delay: 1,
            };
            this.connections.get(sourceId)!.push(synapse);
          }
        }
      }
    }
    
    this.updateMetadata();
  }
  
  private updateMetadata(): void {
    this.metadata.totalNeurons = this.neurons.size;
    
    let synapseCount = 0;
    for (const synapses of Array.from(this.connections.values())) {
      synapseCount += synapses.length;
    }
    this.metadata.totalSynapses = synapseCount;
    
    let geneCount = 0;
    for (const neuron of Array.from(this.neurons.values())) {
      geneCount += neuron.countGenes();
    }
    this.metadata.totalGenes = geneCount;
  }
  
  public forward(input: Float32Array): NetworkOutput {
    this.timestep++;
    
    const outputs = new Map<string, Float32Array>();
    const activationHistory = new Map<string, number[]>();
    
    for (const neuronId of Array.from(this.neurons.keys())) {
      if (!this.activationBuffer.has(neuronId)) {
        this.activationBuffer.set(neuronId, new Float32Array(input.length));
      }
    }
    
    for (const inputNeuronId of this.inputNeuronIds) {
      this.activationBuffer.set(inputNeuronId, input.slice());
    }
    
    if (this.config.topology === TopologyType.FEEDFORWARD ||
        this.config.topology === TopologyType.RECURRENT) {
      this.processLayered(outputs, activationHistory);
    } else {
      this.processIterative(outputs, activationHistory, 3);
    }
    
    const finalOutput = this.aggregateOutputs(outputs);
    
    return { outputs, finalOutput, activationHistory };
  }
  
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
        
        const output = neuron.forward(input);
        outputs.set(neuronId, output);
        
        const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
        if (!activationHistory.has(neuronId)) {
          activationHistory.set(neuronId, []);
        }
        activationHistory.get(neuronId)!.push(avgActivation);
        
        const synapses = this.connections.get(neuronId) || [];
        for (const synapse of synapses) {
          if (synapse.delay > 0) continue;
          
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
  
  private processIterative(
    outputs: Map<string, Float32Array>,
    activationHistory: Map<string, number[]>,
    iterations: number
  ): void {
    for (let iter = 0; iter < iterations; iter++) {
      for (const [neuronId, neuron] of Array.from(this.neurons.entries())) {
        const input = this.activationBuffer.get(neuronId)!;
        const output = neuron.forward(input);
        outputs.set(neuronId, output);
        
        const avgActivation = output.reduce((a, b) => a + b, 0) / output.length;
        if (!activationHistory.has(neuronId)) {
          activationHistory.set(neuronId, []);
        }
        activationHistory.get(neuronId)!.push(avgActivation);
      }
      
      const newBuffer = new Map<string, Float32Array>();
      for (const neuronId of Array.from(this.neurons.keys())) {
        newBuffer.set(neuronId, new Float32Array(this.activationBuffer.get(neuronId)!.length));
      }
      
      for (const [sourceId, synapses] of Array.from(this.connections.entries())) {
        const output = outputs.get(sourceId);
        if (!output) continue;
        
        for (const synapse of synapses) {
          const targetBuffer = newBuffer.get(synapse.targetNeuronId);
          if (targetBuffer) {
            const multiplier = synapse.type === "EXCITATORY" ? 1 : -1;
            for (let i = 0; i < targetBuffer.length; i++) {
              targetBuffer[i] += output[i % output.length] * synapse.strength * multiplier;
            }
          }
        }
      }
      
      this.activationBuffer = newBuffer;
    }
  }
  
  private aggregateOutputs(outputs: Map<string, Float32Array>): Float32Array {
    if (this.outputNeuronIds.length === 0) {
      return new Float32Array(8);
    }
    
    const firstOutput = outputs.get(this.outputNeuronIds[0]);
    if (!firstOutput) return new Float32Array(8);
    
    const result = new Float32Array(firstOutput.length);
    
    for (const outputId of this.outputNeuronIds) {
      const output = outputs.get(outputId);
      if (output) {
        for (let i = 0; i < result.length; i++) {
          result[i] += output[i] / this.outputNeuronIds.length;
        }
      }
    }
    
    return result;
  }
  
  public getNeuron(id: string): BioNeuron | undefined {
    return this.neurons.get(id);
  }
  
  public getNeuronIds(): string[] {
    return Array.from(this.neurons.keys());
  }
  
  public getInputNeuronIds(): string[] {
    return [...this.inputNeuronIds];
  }
  
  public getOutputNeuronIds(): string[] {
    return [...this.outputNeuronIds];
  }
  
  public getSynapses(neuronId: string): Synapse[] {
    return this.connections.get(neuronId) || [];
  }
  
  public getLayerNames(): string[] {
    return Array.from(this.layers.keys());
  }
  
  public getLayerNeurons(layerName: string): string[] {
    return this.layers.get(layerName) || [];
  }
  
  public reset(): void {
    this.timestep = 0;
    this.activationBuffer.clear();
    for (const neuron of Array.from(this.neurons.values())) {
      neuron.reset();
    }
  }
  
  public getSummary(): string {
    const lines = [
      '╔══════════════════════════════════════════════════════════╗',
      '║  BioNetwork Summary                                       ║',
      '╚══════════════════════════════════════════════════════════╝',
      '',
      `Network ID:     ${this.id}`,
      `Topology:       ${this.config.topology}`,
      `Neurons:        ${this.metadata.totalNeurons}`,
      `Synapses:       ${this.metadata.totalSynapses}`,
      `Total Genes:    ${this.metadata.totalGenes}`,
      `Chromosomes:    ${this.metadata.totalNeurons * 46}`,
      '',
      'Layers:',
    ];
    
    for (const [name, neurons] of Array.from(this.layers.entries())) {
      lines.push(`  ${name}: ${neurons.length} neurons`);
    }
    
    lines.push('');
    lines.push(`Input neurons:  ${this.inputNeuronIds.length}`);
    lines.push(`Output neurons: ${this.outputNeuronIds.length}`);
    
    return lines.join('\n');
  }
}

/**
 * Factory function to create feedforward networks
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
