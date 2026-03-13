/**
 * BioLLM - Biological Language Model
 * 
 * A neural network framework that replaces traditional weight matrices
 * with chromosome-based encoding. Each neuron has 23 chromosomes,
 * and computation is encoded in the topology, not learned weights.
 * 
 * Based on:
 * - NovaCortexOS biological architecture principles
 * - Weight-Agnostic Neural Networks (Gaier & Ha, NeurIPS 2019)
 */

// Core exports
export { Gene, OperationType, createGene, executeGene, shouldExpress } from './core/gene';
export {
  Chromosome,
  ChromosomeType,
  CHROMOSOME_NAMES,
  createChromosome,
  executeChromosome,
  condenseChromatin,
  decondenseChromatin,
  serializeChromosome,
  deserializeChromosome,
  getChromosomeFilename,
} from './core/chromosome';
export { BioNeuron, NeuronState, Synapse } from './core/neuron';

// Evolution exports
export {
  mutateNeuron,
  crossoverNeurons,
  MutationRates,
  DEFAULT_MUTATION_RATES,
} from './evolution/mutations';
export {
  EvolutionarySearch,
  EvolutionConfig,
  EvaluationResult,
  paretoRank,
  findOptimalWeight,
  createSimpleEvaluator,
} from './evolution/search';

/**
 * Quick start: Create a minimal BioLLM network
 */
export function createMinimalNetwork(id: string = 'bio_network'): BioNeuron {
  return new BioNeuron(id, 0);
}

/**
 * Demo: Create a network and run forward pass
 */
export async function demo(): Promise<void> {
  console.log('='.repeat(60));
  console.log('BioLLM Demo: Chromosome-Based Neural Computation');
  console.log('='.repeat(60));
  console.log();
  
  // Create a neuron
  const neuron = new BioNeuron('demo_neuron', 0);
  
  console.log(`Created neuron with ${neuron.countGenes()} genes across 23 chromosomes`);
  console.log(`Total connections: ${neuron.countConnections()}`);
  console.log();
  
  // Test with different shared weights (WANN principle)
  const weights = [-2, -1, 0, 1, 2];
  const input = new Float32Array([0.5, -0.3, 0.8, 0.1, -0.6]);
  
  console.log('Input:', Array.from(input));
  console.log();
  console.log('Outputs with different shared weights:');
  console.log('-'.repeat(40));
  
  for (const w of weights) {
    neuron.setSharedWeight(w);
    const output = neuron.forward(input);
    console.log(`Weight ${w.toString().padStart(2)}: [${Array.from(output).map(x => x.toFixed(4)).join(', ')}]`);
  }
  
  console.log();
  console.log('Notice: Different weights produce different outputs, but the');
  console.log('ARCHITECTURE (chromosome structure) encodes the computation.');
  console.log();
  
  // Save to disk
  console.log('Saving neuron to ./neurons/demo_neuron/...');
  await neuron.saveToDirectory('./neurons');
  console.log('Saved 23 chromosome files + metadata');
  console.log();
  
  console.log('='.repeat(60));
  console.log('Demo complete. Ready for evolution!');
  console.log('='.repeat(60));
}

// Run demo if executed directly
if (require.main === module) {
  demo().catch(console.error);
}
