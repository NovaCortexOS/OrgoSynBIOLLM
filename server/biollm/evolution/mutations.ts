/**
 * BioLLM Mutation Operators
 * 
 * These operators modify chromosome and gene structures to search
 * for optimal architectures. Inspired by biological mutation mechanisms
 * and the NEAT algorithm's topology search.
 */

import { BioNeuron } from '../core/neuron';
import {
  Chromosome,
  ChromosomeType,
  addGene,
  removeGene,
} from '../core/chromosome';
import { Gene, OperationType, createGene } from '../core/gene';

/**
 * Mutation rates for different operators
 */
export interface MutationRates {
  // Gene-level mutations
  addGene: number;           // 0.3 - Add new gene to chromosome
  removeGene: number;        // 0.1 - Remove existing gene
  modifyGene: number;        // 0.4 - Change gene operation
  
  // Gene parameter mutations
  modifyParameters: number;  // 0.5 - Tweak operation parameters
  modifyPromoter: number;    // 0.2 - Change activation conditions
  modifyRegulatory: number;  // 0.2 - Change feedback/inhibition
  
  // Chromatin mutations
  modifyChromatin: number;   // 0.3 - Change gene accessibility
  
  // Structural mutations
  duplicateGene: number;     // 0.1 - Duplicate a gene
  moveGene: number;          // 0.1 - Change gene position
  swapGenes: number;         // 0.05 - Swap two genes
  
  // Connection mutations
  addConnection: number;     // 0.2 - Add gene feedback target
  removeConnection: number;  // 0.1 - Remove gene feedback
}

/**
 * Default mutation rates (tuned for exploration/exploitation balance)
 */
export const DEFAULT_MUTATION_RATES: MutationRates = {
  addGene: 0.3,
  removeGene: 0.1,
  modifyGene: 0.4,
  modifyParameters: 0.5,
  modifyPromoter: 0.2,
  modifyRegulatory: 0.2,
  modifyChromatin: 0.3,
  duplicateGene: 0.1,
  moveGene: 0.1,
  swapGenes: 0.05,
  addConnection: 0.2,
  removeConnection: 0.1,
};

/**
 * All available operation types for mutation
 */
const OPERATION_TYPES: OperationType[] = [
  "LINEAR", "GAUSSIAN", "SIGMOID", "TANH", "RELU",
  "SIN", "COS", "STEP", "INVERT", "ABS",
  "SQUARE", "SQRT", "LOG", "EXP", "IDENTITY",
];

/**
 * Generate a unique gene ID
 */
let geneCounter = 0;
function generateGeneId(chromosomeId: number): string {
  geneCounter++;
  return `G${chromosomeId}_${String(geneCounter).padStart(4, '0')}`;
}

/**
 * Apply mutations to a neuron (DIPLOID VERSION)
 * 
 * Mutations are applied to both homologs in each chromosome pair,
 * with independent mutation events on each homolog.
 */
export function mutateNeuron(
  neuron: BioNeuron,
  rates: MutationRates = DEFAULT_MUTATION_RATES,
  generation: number = 0
): void {
  // Iterate through each chromosome pair and mutate both homologs
  for (let chrId = 1; chrId <= 23; chrId++) {
    const chrType = chrId as ChromosomeType;
    const pair = neuron.getChromosomePair(chrType);
    if (!pair) continue;
    
    // Apply independent mutations to each homolog
    mutateChromosome(pair.maternal, rates, generation);
    mutateChromosome(pair.paternal, rates, generation);
  }
}

/**
 * Apply mutations to a single chromosome
 */
export function mutateChromosome(
  chromosome: Chromosome,
  rates: MutationRates,
  generation: number
): void {
  // Gene-level mutations
  if (Math.random() < rates.addGene) {
    addRandomGene(chromosome, generation);
  }
  
  if (Math.random() < rates.removeGene && chromosome.genes.length > 1) {
    removeRandomGene(chromosome);
  }
  
  // Per-gene mutations
  for (const gene of chromosome.genes) {
    if (Math.random() < rates.modifyGene) {
      modifyGeneOperation(gene);
    }
    
    if (Math.random() < rates.modifyParameters) {
      modifyGeneParameters(gene);
    }
    
    if (Math.random() < rates.modifyPromoter) {
      modifyGenePromoter(gene);
    }
    
    if (Math.random() < rates.modifyRegulatory) {
      modifyGeneRegulatory(gene, chromosome);
    }
  }
  
  // Chromatin mutations
  if (Math.random() < rates.modifyChromatin) {
    modifyChromatin(chromosome);
  }
  
  // Structural mutations
  if (Math.random() < rates.duplicateGene && chromosome.genes.length > 0) {
    duplicateRandomGene(chromosome, generation);
  }
  
  if (Math.random() < rates.moveGene && chromosome.genes.length > 1) {
    moveRandomGene(chromosome);
  }
  
  if (Math.random() < rates.swapGenes && chromosome.genes.length >= 2) {
    swapRandomGenes(chromosome);
  }
  
  // Connection mutations
  if (Math.random() < rates.addConnection) {
    addRandomConnection(chromosome);
  }
  
  if (Math.random() < rates.removeConnection) {
    removeRandomConnection(chromosome);
  }
  
  // Update metadata
  chromosome.metadata.generation = generation;
}

/**
 * Add a new random gene to the chromosome
 */
function addRandomGene(chromosome: Chromosome, generation: number): void {
  const operation = OPERATION_TYPES[Math.floor(Math.random() * OPERATION_TYPES.length)];
  const geneId = generateGeneId(chromosome.id);
  
  const newGene = createGene(geneId, `evolved_${geneId}`, operation);
  newGene.position = Math.random();
  newGene.metadata.generation = generation;
  newGene.metadata.mutationType = "ADD_GENE";
  
  // Random parameters
  newGene.codingSequence.parameters = generateRandomParameters(operation);
  
  // Random promoter settings
  newGene.promoter.threshold = Math.random() * 0.5;
  newGene.promoter.chromatinAccessibility = 0.5 + Math.random() * 0.5;
  
  addGene(chromosome, newGene);
}

/**
 * Remove a random gene from the chromosome
 */
function removeRandomGene(chromosome: Chromosome): void {
  if (chromosome.genes.length <= 1) return;
  
  const index = Math.floor(Math.random() * chromosome.genes.length);
  const gene = chromosome.genes[index];
  removeGene(chromosome, gene.id);
}

/**
 * Modify a gene's operation type
 */
function modifyGeneOperation(gene: Gene): void {
  const newOperation = OPERATION_TYPES[Math.floor(Math.random() * OPERATION_TYPES.length)];
  gene.codingSequence.operation = newOperation;
  gene.codingSequence.parameters = generateRandomParameters(newOperation);
  gene.metadata.mutationType = "MODIFY_OPERATION";
}

/**
 * Modify a gene's parameters
 */
function modifyGeneParameters(gene: Gene): void {
  const params = gene.codingSequence.parameters;
  
  if (params.length === 0) {
    // Add a parameter
    params.push(Math.random() * 2 - 1);
  } else {
    // Mutate existing parameter
    const index = Math.floor(Math.random() * params.length);
    params[index] += (Math.random() * 0.4 - 0.2);  // ±0.2 mutation
  }
  
  gene.metadata.mutationType = "MODIFY_PARAMETERS";
}

/**
 * Modify a gene's promoter region
 */
function modifyGenePromoter(gene: Gene): void {
  const r = Math.random();
  
  if (r < 0.33) {
    // Modify threshold
    gene.promoter.threshold = Math.random() * 0.8;
  } else if (r < 0.66) {
    // Modify chromatin accessibility
    gene.promoter.chromatinAccessibility = Math.random();
  } else {
    // Add/remove transcription factor
    if (gene.promoter.transcriptionFactors.length > 0 && Math.random() < 0.5) {
      gene.promoter.transcriptionFactors.pop();
    } else {
      gene.promoter.transcriptionFactors.push(`TF_${Math.floor(Math.random() * 100)}`);
    }
  }
  
  gene.metadata.mutationType = "MODIFY_PROMOTER";
}

/**
 * Modify a gene's regulatory region
 */
function modifyGeneRegulatory(gene: Gene, chromosome: Chromosome): void {
  const r = Math.random();
  
  if (r < 0.33) {
    // Modify decay rate
    gene.regulatory.decayRate = Math.random();
  } else if (r < 0.66) {
    // Add/remove feedback target
    if (gene.regulatory.feedbackTargets.length > 0 && Math.random() < 0.5) {
      gene.regulatory.feedbackTargets.pop();
    } else if (chromosome.genes.length > 1) {
      const otherGene = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
      if (otherGene.id !== gene.id) {
        gene.regulatory.feedbackTargets.push(otherGene.id);
      }
    }
  } else {
    // Add/remove inhibitor
    if (gene.regulatory.inhibitors.length > 0 && Math.random() < 0.5) {
      gene.regulatory.inhibitors.pop();
    } else if (chromosome.genes.length > 1) {
      const otherGene = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
      if (otherGene.id !== gene.id) {
        gene.regulatory.inhibitors.push(otherGene.id);
      }
    }
  }
  
  gene.metadata.mutationType = "MODIFY_REGULATORY";
}

/**
 * Modify chromatin state for genes
 */
function modifyChromatin(chromosome: Chromosome): void {
  const geneId = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)].id;
  const currentState = chromosome.chromatinState.get(geneId) || 1.0;
  
  // Random walk on accessibility
  const newState = Math.max(0, Math.min(1, currentState + (Math.random() - 0.5) * 0.4));
  chromosome.chromatinState.set(geneId, newState);
}

/**
 * Duplicate a random gene
 */
function duplicateRandomGene(chromosome: Chromosome, generation: number): void {
  const sourceGene = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
  const newId = generateGeneId(chromosome.id);
  
  const duplicatedGene: Gene = {
    ...sourceGene,
    id: newId,
    name: `dup_${sourceGene.name}`,
    position: sourceGene.position + (Math.random() - 0.5) * 0.1,
    codingSequence: { ...sourceGene.codingSequence, parameters: [...sourceGene.codingSequence.parameters] },
    promoter: { ...sourceGene.promoter, transcriptionFactors: [...sourceGene.promoter.transcriptionFactors] },
    regulatory: {
      ...sourceGene.regulatory,
      feedbackTargets: [...sourceGene.regulatory.feedbackTargets],
      inhibitors: [...sourceGene.regulatory.inhibitors],
    },
    metadata: {
      generation,
      parentGene: sourceGene.id,
      mutationType: "DUPLICATE",
    },
  };
  
  addGene(chromosome, duplicatedGene);
}

/**
 * Move a gene to a new position
 */
function moveRandomGene(chromosome: Chromosome): void {
  const gene = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
  gene.position = Math.random();
}

/**
 * Swap positions of two random genes
 */
function swapRandomGenes(chromosome: Chromosome): void {
  const i1 = Math.floor(Math.random() * chromosome.genes.length);
  let i2 = Math.floor(Math.random() * chromosome.genes.length);
  while (i2 === i1 && chromosome.genes.length > 1) {
    i2 = Math.floor(Math.random() * chromosome.genes.length);
  }
  
  const pos1 = chromosome.genes[i1].position;
  chromosome.genes[i1].position = chromosome.genes[i2].position;
  chromosome.genes[i2].position = pos1;
}

/**
 * Add a random feedback connection between genes
 */
function addRandomConnection(chromosome: Chromosome): void {
  if (chromosome.genes.length < 2) return;
  
  const source = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
  const target = chromosome.genes[Math.floor(Math.random() * chromosome.genes.length)];
  
  if (source.id !== target.id && !source.regulatory.feedbackTargets.includes(target.id)) {
    source.regulatory.feedbackTargets.push(target.id);
  }
}

/**
 * Remove a random feedback connection
 */
function removeRandomConnection(chromosome: Chromosome): void {
  for (const gene of chromosome.genes) {
    if (gene.regulatory.feedbackTargets.length > 0) {
      const index = Math.floor(Math.random() * gene.regulatory.feedbackTargets.length);
      gene.regulatory.feedbackTargets.splice(index, 1);
      return;
    }
  }
}

/**
 * Generate random parameters for an operation type
 */
function generateRandomParameters(operation: OperationType): number[] {
  switch (operation) {
    case "LINEAR":
      return [Math.random() * 2 - 1];  // bias
    case "GAUSSIAN":
      return [0.5 + Math.random()];    // sigma
    case "STEP":
      return [Math.random() * 2 - 1];  // threshold
    default:
      return [];
  }
}

/**
 * Crossover: combine genes from two parent chromosomes
 */
export function crossoverChromosomes(
  parent1: Chromosome,
  parent2: Chromosome,
  childNeuronId: string,
  generation: number
): Chromosome {
  // Create child chromosome with mixed genes
  const child: Chromosome = {
    id: parent1.id,
    name: parent1.name,
    neuronId: childNeuronId,
    telomeres: Math.random() < 0.5 ? { ...parent1.telomeres } : { ...parent2.telomeres },
    centromerePosition: (parent1.centromerePosition + parent2.centromerePosition) / 2,
    genes: [],
    chromatinState: new Map(),
    metadata: {
      generation,
      fitnessContribution: 0,
      mutationHistory: [{
        generation,
        type: "CROSSOVER",
        details: `Crossover of ${parent1.neuronId} and ${parent2.neuronId}`,
      }],
    },
  };
  
  // Combine genes: take some from each parent
  const allGenes = [...parent1.genes, ...parent2.genes];
  const seen = new Set<string>();
  
  for (const gene of allGenes) {
    // Probabilistically include gene
    if (Math.random() < 0.5 && !seen.has(gene.name)) {
      const newGene = {
        ...gene,
        id: generateGeneId(child.id),
        metadata: {
          generation,
          parentGene: gene.id,
          mutationType: "CROSSOVER",
        },
      };
      child.genes.push(newGene);
      child.chromatinState.set(newGene.id, 1.0);
      seen.add(gene.name);
    }
  }
  
  // Ensure at least one gene
  if (child.genes.length === 0) {
    const source = Math.random() < 0.5 ? parent1.genes[0] : parent2.genes[0];
    const newGene = {
      ...source,
      id: generateGeneId(child.id),
      metadata: { generation, parentGene: source.id, mutationType: "CROSSOVER" },
    };
    child.genes.push(newGene);
    child.chromatinState.set(newGene.id, 1.0);
  }
  
  return child;
}

/**
 * Crossover two neurons (DIPLOID VERSION)
 * 
 * Creates offspring by crossing over chromosome pairs from both parents.
 * For each of the 23 chromosome types, crosses maternal and paternal homologs.
 */
export function crossoverNeurons(
  parent1: BioNeuron,
  parent2: BioNeuron,
  childId: string,
  generation: number
): BioNeuron {
  const child = new BioNeuron(childId, generation);
  child.metadata.parentId = `${parent1.id}+${parent2.id}`;
  
  // Crossover each chromosome pair
  for (let i = 1; i <= 23; i++) {
    const chrType = i as ChromosomeType;
    const pair1 = parent1.getChromosomePair(chrType);
    const pair2 = parent2.getChromosomePair(chrType);
    
    if (pair1 && pair2) {
      // Cross maternal homologs from both parents
      const newMaternal = crossoverChromosomes(
        pair1.maternal, pair2.maternal, childId, generation
      );
      // Cross paternal homologs from both parents
      const newPaternal = crossoverChromosomes(
        pair1.paternal, pair2.paternal, childId, generation
      );
      
      // Create new chromosome pair for offspring
      child.setChromosomePair(chrType, {
        type: chrType,
        maternal: newMaternal,
        paternal: newPaternal,
        metadata: { generation },
      });
    }
  }
  
  // Inherit shared weight from fitter parent (or average)
  child.setSharedWeight((parent1.getSharedWeight() + parent2.getSharedWeight()) / 2);
  
  return child;
}
