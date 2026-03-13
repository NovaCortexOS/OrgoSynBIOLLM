/**
 * BioLLM Sexual Reproduction System
 * 
 * Implements true eukaryotic meiotic principles:
 * - Meiosis I: Homologous chromosome separation with crossing over
 * - Meiosis II: Sister chromatid separation
 * - Crossing Over: Segment exchange between homologous chromosomes
 * - Fertilization: Gamete fusion to produce diploid offspring
 * 
 * This replaces gradient descent with combinatorial topology search.
 * 70 trillion possible offspring from two parents.
 */

import { 
  Chromosome, 
  ChromosomeType, 
  createChromosome,
  serializeChromosome,
  deserializeChromosome 
} from './chromosome';
import { Gene, createGene, OperationType } from './gene';
import { BioNeuron } from './neuron';

// ============================================================================
// TYPES
// ============================================================================

/**
 * A gamete is a haploid cell with 23 single chromosomes (not pairs)
 * Produced by meiosis, used in fertilization
 */
export interface Gamete {
  id: string;
  parentId: string;
  chromosomes: Chromosome[];  // Exactly 23, one of each type
  meiosisGeneration: number;
  crossoverEvents: CrossoverEvent[];
}

/**
 * Records where crossing over occurred during meiosis
 */
export interface CrossoverEvent {
  chromosomeType: ChromosomeType;
  position: number;  // 0-1 normalized position on chromosome
  genesExchanged: number;
}

/**
 * A homologous pair during meiosis I
 * In diploid organisms, we have two copies of each chromosome
 */
export interface HomologousPair {
  chromosomeType: ChromosomeType;
  maternal: Chromosome;  // From one parent
  paternal: Chromosome;  // From other parent
}

/**
 * Configuration for meiosis process
 */
export interface MeiosisConfig {
  crossoverRate: number;        // Probability of crossing over per chromosome (0-1)
  crossoverPoints: number;      // Max number of crossover points per chromosome
  chiasmaInterference: boolean; // If true, crossovers inhibit nearby crossovers
  interferenceDistance: number; // Minimum distance between crossovers (0-1)
}

/**
 * Configuration for population dynamics
 */
export interface PopulationConfig {
  size: number;                    // Population size
  eliteCount: number;              // Top performers preserved unchanged
  tournamentSize: number;          // Selection tournament size
  mutationRate: number;            // Post-fertilization mutation rate
  crossoverRate: number;           // Meiotic crossover rate
  generationLimit: number;         // Max generations
  targetFitness: number;           // Stop if fitness reached
  diversityThreshold: number;      // Minimum genetic diversity to maintain
}

// ============================================================================
// DEFAULT CONFIGURATIONS
// ============================================================================

export const DEFAULT_MEIOSIS_CONFIG: MeiosisConfig = {
  crossoverRate: 0.7,        // 70% chance of crossover per chromosome
  crossoverPoints: 2,        // Up to 2 crossover points (like human meiosis)
  chiasmaInterference: true, // Realistic interference
  interferenceDistance: 0.2, // Crossovers must be 20% apart
};

export const DEFAULT_POPULATION_CONFIG: PopulationConfig = {
  size: 100,
  eliteCount: 5,
  tournamentSize: 5,
  mutationRate: 0.1,
  crossoverRate: 0.7,
  generationLimit: 1000,
  targetFitness: 0.95,
  diversityThreshold: 0.3,
};

// ============================================================================
// CROSSING OVER
// ============================================================================

/**
 * Perform crossing over between homologous chromosomes
 * This is the key to genetic diversity - swaps SEGMENTS, not just genes
 * 
 * @param maternal Chromosome from one parent
 * @param paternal Chromosome from other parent
 * @param config Meiosis configuration
 * @returns Two recombinant chromosomes and crossing over events
 */
export function crossingOver(
  maternal: Chromosome,
  paternal: Chromosome,
  config: MeiosisConfig
): { recombinant1: Chromosome; recombinant2: Chromosome; events: CrossoverEvent[] } {
  
  // Check if crossing over occurs
  if (Math.random() > config.crossoverRate) {
    // No crossing over - return copies
    return {
      recombinant1: deepCopyChromosome(maternal),
      recombinant2: deepCopyChromosome(paternal),
      events: [],
    };
  }
  
  // Determine number of crossover points
  const numCrossovers = 1 + Math.floor(Math.random() * config.crossoverPoints);
  
  // Generate crossover positions with interference
  const positions = generateCrossoverPositions(
    numCrossovers,
    config.chiasmaInterference,
    config.interferenceDistance
  );
  
  // Sort genes by position for both chromosomes
  const maternalGenes = [...maternal.genes].sort((a, b) => a.position - b.position);
  const paternalGenes = [...paternal.genes].sort((a, b) => a.position - b.position);
  
  // Perform segment exchange at each crossover point
  const recombinant1Genes: Gene[] = [];
  const recombinant2Genes: Gene[] = [];
  const events: CrossoverEvent[] = [];
  
  let useMaternal = true;  // Start with maternal for recombinant1
  let lastPosition = 0;
  
  for (const crossoverPos of positions) {
    // Add genes from current source up to crossover point
    if (useMaternal) {
      recombinant1Genes.push(
        ...maternalGenes.filter(g => g.position >= lastPosition && g.position < crossoverPos)
      );
      recombinant2Genes.push(
        ...paternalGenes.filter(g => g.position >= lastPosition && g.position < crossoverPos)
      );
    } else {
      recombinant1Genes.push(
        ...paternalGenes.filter(g => g.position >= lastPosition && g.position < crossoverPos)
      );
      recombinant2Genes.push(
        ...maternalGenes.filter(g => g.position >= lastPosition && g.position < crossoverPos)
      );
    }
    
    // Record crossover event
    events.push({
      chromosomeType: maternal.id,
      position: crossoverPos,
      genesExchanged: recombinant1Genes.length,
    });
    
    // Switch source
    useMaternal = !useMaternal;
    lastPosition = crossoverPos;
  }
  
  // Add remaining genes
  if (useMaternal) {
    recombinant1Genes.push(...maternalGenes.filter(g => g.position >= lastPosition));
    recombinant2Genes.push(...paternalGenes.filter(g => g.position >= lastPosition));
  } else {
    recombinant1Genes.push(...paternalGenes.filter(g => g.position >= lastPosition));
    recombinant2Genes.push(...maternalGenes.filter(g => g.position >= lastPosition));
  }
  
  // Create recombinant chromosomes
  const recombinant1 = createRecombinantChromosome(maternal, recombinant1Genes);
  const recombinant2 = createRecombinantChromosome(paternal, recombinant2Genes);
  
  return { recombinant1, recombinant2, events };
}

/**
 * Generate crossover positions with optional chiasma interference
 */
function generateCrossoverPositions(
  count: number,
  interference: boolean,
  minDistance: number
): number[] {
  const positions: number[] = [];
  
  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let position: number;
    
    do {
      position = Math.random();
      attempts++;
    } while (
      interference &&
      attempts < 100 &&
      positions.some(p => Math.abs(p - position) < minDistance)
    );
    
    positions.push(position);
  }
  
  return positions.sort((a, b) => a - b);
}

/**
 * Create a recombinant chromosome from exchanged genes
 */
function createRecombinantChromosome(template: Chromosome, genes: Gene[]): Chromosome {
  return {
    ...template,
    genes: genes.map(g => ({ ...g, id: generateGeneId() })),
    chromatinState: new Map(genes.map(g => [g.id, 1.0])),
    metadata: {
      ...template.metadata,
      mutationHistory: [
        ...template.metadata.mutationHistory,
        {
          generation: template.metadata.generation,
          type: 'CROSSING_OVER',
          details: `Recombinant chromosome created`,
        },
      ],
    },
  };
}

// ============================================================================
// MEIOSIS
// ============================================================================

/**
 * Perform complete meiosis on a diploid neuron to produce 4 haploid gametes
 * 
 * MEIOSIS I:
 *   - Homologous chromosomes pair up
 *   - Crossing over occurs
 *   - Homologous pairs separate
 *   - Result: 2 cells with 23 chromosomes each
 * 
 * MEIOSIS II:
 *   - Sister chromatids separate
 *   - Result: 4 haploid gametes with 23 chromosomes each
 * 
 * @param neuron The diploid parent neuron
 * @param config Meiosis configuration
 * @returns Four unique gametes
 */
export function meiosis(
  neuron: BioNeuron,
  config: MeiosisConfig = DEFAULT_MEIOSIS_CONFIG
): Gamete[] {
  const gametes: Gamete[] = [];
  const allCrossoverEvents: CrossoverEvent[] = [];
  
  // For BioLLM, each neuron has 23 chromosomes (haploid representation)
  // To simulate diploid meiosis, we create a "virtual pair" by duplicating
  // and then allowing crossing over to create variation
  
  // MEIOSIS I: Create homologous pairs and perform crossing over
  const meiosisIProducts: Chromosome[][] = [[], []];
  
  for (let chrType = 1; chrType <= 23; chrType++) {
    const chromosome = neuron.getChromosome(chrType as ChromosomeType);
    if (!chromosome) continue;
    
    // Create a slightly mutated "homolog" to simulate diploid state
    const homolog = createHomolog(chromosome);
    
    // Perform crossing over
    const { recombinant1, recombinant2, events } = crossingOver(
      chromosome,
      homolog,
      config
    );
    
    allCrossoverEvents.push(...events);
    
    // Randomly assign to meiosis I products
    if (Math.random() < 0.5) {
      meiosisIProducts[0].push(recombinant1);
      meiosisIProducts[1].push(recombinant2);
    } else {
      meiosisIProducts[0].push(recombinant2);
      meiosisIProducts[1].push(recombinant1);
    }
  }
  
  // MEIOSIS II: Each meiosis I product divides again
  // In true meiosis, this separates sister chromatids
  // Here we create slight variations to simulate this
  
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const gameteChromosomes = meiosisIProducts[i].map(chr => {
        // Small chance of introducing variation (simulating sister chromatid differences)
        if (Math.random() < 0.05) {
          return createSisterChromatidVariant(chr);
        }
        return deepCopyChromosome(chr);
      });
      
      gametes.push({
        id: `gamete_${neuron.id}_${i}_${j}_${Date.now()}`,
        parentId: neuron.id,
        chromosomes: gameteChromosomes,
        meiosisGeneration: neuron.metadata.generation,
        crossoverEvents: allCrossoverEvents,
      });
    }
  }
  
  return gametes;
}

/**
 * Create a homologous chromosome (slightly different version)
 * In real biology, this would come from the other parent
 * Here we simulate it for the crossing over process
 */
function createHomolog(chromosome: Chromosome): Chromosome {
  const homolog = deepCopyChromosome(chromosome);
  
  // Introduce slight variations to simulate allelic differences
  for (const gene of homolog.genes) {
    if (Math.random() < 0.2) {  // 20% chance of allelic variation
      // Modify parameters slightly
      gene.codingSequence.parameters = gene.codingSequence.parameters.map(
        p => p + (Math.random() - 0.5) * 0.2
      );
    }
  }
  
  return homolog;
}

/**
 * Create a sister chromatid variant (very minor differences)
 */
function createSisterChromatidVariant(chromosome: Chromosome): Chromosome {
  const variant = deepCopyChromosome(chromosome);
  
  // Very minor variations (replication errors)
  if (variant.genes.length > 0 && Math.random() < 0.1) {
    const geneIndex = Math.floor(Math.random() * variant.genes.length);
    variant.genes[geneIndex].codingSequence.parameters = 
      variant.genes[geneIndex].codingSequence.parameters.map(
        p => p + (Math.random() - 0.5) * 0.05
      );
  }
  
  return variant;
}

// ============================================================================
// FERTILIZATION
// ============================================================================

/**
 * Combine two gametes to produce a diploid offspring neuron
 * 
 * In BioLLM, we represent this as a single set of 23 chromosomes
 * where each chromosome is a fusion of maternal and paternal contributions
 * 
 * @param gamete1 First gamete (e.g., from parent A)
 * @param gamete2 Second gamete (e.g., from parent B)
 * @param offspringId ID for the new neuron
 * @param generation Generation number
 * @returns New diploid offspring neuron
 */
export function fertilization(
  gamete1: Gamete,
  gamete2: Gamete,
  offspringId: string,
  generation: number
): BioNeuron {
  const offspring = new BioNeuron(offspringId, generation);
  
  // Combine chromosomes from both gametes
  for (let chrType = 1; chrType <= 23; chrType++) {
    const chr1 = gamete1.chromosomes.find(c => c.id === chrType);
    const chr2 = gamete2.chromosomes.find(c => c.id === chrType);
    
    if (chr1 && chr2) {
      // Fuse the two chromosomes into one
      const fusedChromosome = fuseChromosomes(chr1, chr2, offspringId, generation);
      
      // Replace the default chromosome in offspring
      setChromosome(offspring, chrType as ChromosomeType, fusedChromosome);
    }
  }
  
  // Record parentage
  offspring.metadata.parentId = `${gamete1.parentId}+${gamete2.parentId}`;
  
  return offspring;
}

/**
 * Fuse two chromosomes from gametes into single offspring chromosome
 * Takes genes from both parents based on dominance/position
 */
function fuseChromosomes(
  maternal: Chromosome,
  paternal: Chromosome,
  neuronId: string,
  generation: number
): Chromosome {
  // Combine genes from both, resolving overlaps
  const allGenes: Gene[] = [];
  const positions = new Map<number, Gene[]>();
  
  // Group genes by approximate position
  const positionBucketSize = 0.1;
  
  for (const gene of [...maternal.genes, ...paternal.genes]) {
    const bucket = Math.floor(gene.position / positionBucketSize);
    if (!positions.has(bucket)) {
      positions.set(bucket, []);
    }
    positions.get(bucket)!.push(gene);
  }
  
  // For each position bucket, select genes
  for (const [bucket, genes] of positions) {
    if (genes.length === 1) {
      allGenes.push({ ...genes[0], id: generateGeneId() });
    } else {
      // Multiple genes at same position - apply dominance
      // For now, randomly select or combine
      if (Math.random() < 0.5) {
        // Co-dominance: keep both
        allGenes.push(...genes.map(g => ({ ...g, id: generateGeneId() })));
      } else {
        // Complete dominance: pick one
        const dominant = genes[Math.floor(Math.random() * genes.length)];
        allGenes.push({ ...dominant, id: generateGeneId() });
      }
    }
  }
  
  return {
    id: maternal.id,
    name: maternal.name,
    neuronId,
    telomeres: maternal.telomeres,  // Inherit telomeres
    centromerePosition: (maternal.centromerePosition + paternal.centromerePosition) / 2,
    genes: allGenes,
    chromatinState: new Map(allGenes.map(g => [g.id, 1.0])),
    metadata: {
      generation,
      fitnessContribution: 0,
      mutationHistory: [{
        generation,
        type: 'FERTILIZATION',
        details: `Fused from ${maternal.neuronId} + ${paternal.neuronId}`,
      }],
    },
  };
}

// ============================================================================
// MATE SELECTION
// ============================================================================

/**
 * Select two parents for reproduction based on fitness
 */
export function selectMates(
  population: BioNeuron[],
  fitnesses: Map<string, number>,
  config: PopulationConfig
): [BioNeuron, BioNeuron] {
  const parent1 = tournamentSelect(population, fitnesses, config.tournamentSize);
  
  // Ensure different parent
  let parent2 = tournamentSelect(population, fitnesses, config.tournamentSize);
  let attempts = 0;
  while (parent2.id === parent1.id && attempts < 10) {
    parent2 = tournamentSelect(population, fitnesses, config.tournamentSize);
    attempts++;
  }
  
  return [parent1, parent2];
}

/**
 * Tournament selection: pick best from random subset
 */
function tournamentSelect(
  population: BioNeuron[],
  fitnesses: Map<string, number>,
  tournamentSize: number
): BioNeuron {
  let best: BioNeuron | null = null;
  let bestFitness = -Infinity;
  
  for (let i = 0; i < tournamentSize; i++) {
    const candidate = population[Math.floor(Math.random() * population.length)];
    const fitness = fitnesses.get(candidate.id) || 0;
    
    if (fitness > bestFitness) {
      best = candidate;
      bestFitness = fitness;
    }
  }
  
  return best!;
}

/**
 * Fitness-proportionate selection (roulette wheel)
 */
export function rouletteSelect(
  population: BioNeuron[],
  fitnesses: Map<string, number>
): BioNeuron {
  const totalFitness = Array.from(fitnesses.values()).reduce((a, b) => a + Math.max(0, b), 0);
  
  if (totalFitness === 0) {
    return population[Math.floor(Math.random() * population.length)];
  }
  
  let threshold = Math.random() * totalFitness;
  
  for (const neuron of population) {
    const fitness = Math.max(0, fitnesses.get(neuron.id) || 0);
    threshold -= fitness;
    if (threshold <= 0) {
      return neuron;
    }
  }
  
  return population[population.length - 1];
}

// ============================================================================
// POPULATION DYNAMICS
// ============================================================================

/**
 * Evolve a population for one generation using sexual reproduction
 */
export async function evolveGeneration(
  population: BioNeuron[],
  fitnesses: Map<string, number>,
  generation: number,
  config: PopulationConfig,
  meiosisConfig: MeiosisConfig = DEFAULT_MEIOSIS_CONFIG
): Promise<BioNeuron[]> {
  const nextGeneration: BioNeuron[] = [];
  
  // Sort by fitness (descending)
  const sorted = [...population].sort((a, b) => {
    const fitnessA = fitnesses.get(a.id) || 0;
    const fitnessB = fitnesses.get(b.id) || 0;
    return fitnessB - fitnessA;
  });
  
  // Elitism: preserve top performers unchanged
  for (let i = 0; i < config.eliteCount && i < sorted.length; i++) {
    nextGeneration.push(sorted[i]);
  }
  
  // Fill rest through sexual reproduction
  while (nextGeneration.length < config.size) {
    // Select parents
    const [parent1, parent2] = selectMates(population, fitnesses, config);
    
    // Meiosis: each parent produces gametes
    const gametes1 = meiosis(parent1, meiosisConfig);
    const gametes2 = meiosis(parent2, meiosisConfig);
    
    // Randomly select one gamete from each parent
    const gamete1 = gametes1[Math.floor(Math.random() * gametes1.length)];
    const gamete2 = gametes2[Math.floor(Math.random() * gametes2.length)];
    
    // Fertilization: combine gametes
    const offspringId = `neuron_g${generation}_${nextGeneration.length}`;
    const offspring = fertilization(gamete1, gamete2, offspringId, generation);
    
    // Optional: post-fertilization mutation
    if (Math.random() < config.mutationRate) {
      applyPostFertilizationMutation(offspring);
    }
    
    nextGeneration.push(offspring);
  }
  
  return nextGeneration;
}

/**
 * Apply small mutations after fertilization (simulates developmental variation)
 */
function applyPostFertilizationMutation(neuron: BioNeuron): void {
  // Small chance to modify a gene parameter
  for (let chrType = 1; chrType <= 23; chrType++) {
    const chr = neuron.getChromosome(chrType as ChromosomeType);
    if (!chr || Math.random() > 0.1) continue;
    
    for (const gene of chr.genes) {
      if (Math.random() < 0.05) {
        gene.codingSequence.parameters = gene.codingSequence.parameters.map(
          p => p + (Math.random() - 0.5) * 0.1
        );
      }
    }
  }
}

/**
 * Calculate population genetic diversity
 */
export function calculateDiversity(population: BioNeuron[]): number {
  if (population.length < 2) return 0;
  
  // Compare gene compositions across population
  const geneSignatures = population.map(n => getGeneSignature(n));
  
  let totalDistance = 0;
  let comparisons = 0;
  
  for (let i = 0; i < geneSignatures.length; i++) {
    for (let j = i + 1; j < geneSignatures.length; j++) {
      totalDistance += hammingDistance(geneSignatures[i], geneSignatures[j]);
      comparisons++;
    }
  }
  
  return comparisons > 0 ? totalDistance / comparisons : 0;
}

/**
 * Get a simplified gene signature for diversity calculation
 */
function getGeneSignature(neuron: BioNeuron): string {
  const parts: string[] = [];
  
  for (let chrType = 1; chrType <= 23; chrType++) {
    const chr = neuron.getChromosome(chrType as ChromosomeType);
    if (chr) {
      parts.push(chr.genes.map(g => g.codingSequence.operation).join(','));
    }
  }
  
  return parts.join('|');
}

/**
 * Hamming distance between two signatures
 */
function hammingDistance(sig1: string, sig2: string): number {
  const len = Math.max(sig1.length, sig2.length);
  let distance = 0;
  
  for (let i = 0; i < len; i++) {
    if (sig1[i] !== sig2[i]) distance++;
  }
  
  return distance / len;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

let geneIdCounter = 0;
function generateGeneId(): string {
  return `gene_${Date.now()}_${geneIdCounter++}`;
}

function deepCopyChromosome(chr: Chromosome): Chromosome {
  return {
    ...chr,
    genes: chr.genes.map(g => ({
      ...g,
      codingSequence: {
        ...g.codingSequence,
        parameters: [...g.codingSequence.parameters],
      },
      promoter: {
        ...g.promoter,
        transcriptionFactors: [...g.promoter.transcriptionFactors],
      },
      regulatory: {
        ...g.regulatory,
        feedbackTargets: [...g.regulatory.feedbackTargets],
        inhibitors: [...g.regulatory.inhibitors],
      },
      metadata: { ...g.metadata },
    })),
    chromatinState: new Map(chr.chromatinState),
    metadata: {
      ...chr.metadata,
      mutationHistory: [...chr.metadata.mutationHistory],
    },
  };
}

/**
 * Helper to set chromosome on neuron (accessing private map)
 */
function setChromosome(neuron: BioNeuron, type: ChromosomeType, chr: Chromosome): void {
  (neuron as any).chromosomes.set(type, chr);
}

// ============================================================================
// COMPLETE EVOLUTION LOOP
// ============================================================================

/**
 * Run complete evolutionary training with sexual reproduction
 */
export async function runSexualEvolution(
  initialPopulation: BioNeuron[],
  evaluateFitness: (neuron: BioNeuron) => Promise<number>,
  config: PopulationConfig = DEFAULT_POPULATION_CONFIG,
  meiosisConfig: MeiosisConfig = DEFAULT_MEIOSIS_CONFIG,
  onGeneration?: (gen: number, bestFitness: number, diversity: number) => void
): Promise<{ best: BioNeuron; finalPopulation: BioNeuron[]; generations: number }> {
  
  let population = [...initialPopulation];
  let generation = 0;
  let bestOverall: BioNeuron = population[0];
  let bestFitness = -Infinity;
  
  while (generation < config.generationLimit) {
    // Evaluate all neurons
    const fitnesses = new Map<string, number>();
    
    for (const neuron of population) {
      const fitness = await evaluateFitness(neuron);
      fitnesses.set(neuron.id, fitness);
      
      if (fitness > bestFitness) {
        bestFitness = fitness;
        bestOverall = neuron;
      }
    }
    
    // Calculate diversity
    const diversity = calculateDiversity(population);
    
    // Callback
    if (onGeneration) {
      onGeneration(generation, bestFitness, diversity);
    }
    
    // Check termination
    if (bestFitness >= config.targetFitness) {
      console.log(`Target fitness reached at generation ${generation}`);
      break;
    }
    
    // Check diversity (avoid convergence to single genotype)
    if (diversity < config.diversityThreshold) {
      console.log(`Diversity low (${diversity.toFixed(3)}), injecting variation`);
      injectDiversity(population, Math.floor(config.size * 0.1));
    }
    
    // Evolve next generation
    population = await evolveGeneration(
      population,
      fitnesses,
      generation + 1,
      config,
      meiosisConfig
    );
    
    generation++;
  }
  
  return {
    best: bestOverall,
    finalPopulation: population,
    generations: generation,
  };
}

/**
 * Inject random neurons to maintain diversity
 */
function injectDiversity(population: BioNeuron[], count: number): void {
  for (let i = 0; i < count && i < population.length; i++) {
    const index = population.length - 1 - i;  // Replace worst performers
    population[index] = new BioNeuron(
      `diverse_${Date.now()}_${i}`,
      population[index].metadata.generation
    );
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  Gamete,
  CrossoverEvent,
  HomologousPair,
  MeiosisConfig,
  PopulationConfig,
};
