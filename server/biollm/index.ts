/**
 * BioLLM - Biological Language Model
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
  findOptimalWeight,
  createSimpleEvaluator,
} from './evolution/search';
