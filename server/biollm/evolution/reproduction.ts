/**
 * BioLLM Sexual Reproduction System (DIPLOID)
 * 
 * Implements true biological reproduction with diploid neurons:
 * - Meiosis: Separates actual chromosome pairs into haploid gametes
 * - Crossing Over: Segment-level recombination between homologs
 * - Fertilization: Combines two gametes into diploid offspring
 * - Mate Selection: Fitness-proportionate pairing
 * 
 * Key difference from haploid: Neurons now have REAL chromosome pairs,
 * so meiosis separates actual maternal/paternal homologs instead of
 * creating synthetic ones.
 * 
 * This replaces traditional weight learning with combinatorial topology search.
 */

import { BioNeuron } from '../core/neuron';
import { Chromosome, ChromosomeType, ChromosomePair, HomologSide, createChromosome, createChromosomePair } from '../core/chromosome';
import { Gene, createGene } from '../core/gene';

/**
 * A Gamete is a haploid cell containing 23 chromosomes.
 * During meiosis, homologous chromosome pairs separate, and one
 * chromosome from each pair goes to the gamete.
 * 
 * With 23 chromosome pairs, there are 2^23 = 8,388,608 possible combinations.
 */
export interface Gamete {
  id: string;
  parentNeuronId: string;
  chromosomes: Map<ChromosomeType, Chromosome>;
  generation: number;
  segregationId?: string;       // Unique ID for this meiotic segregation event
  segregationPattern?: string;  // 23-character pattern of O/H/R1/R2/N showing each coin flip
}

/**
 * Configuration for meiosis
 */
export interface MeiosisConfig {
  crossingOverRate: number;      // Probability of crossing over per chromosome (0.7-0.9 in humans)
  crossingOverPoints: number;    // Number of crossover points per chromosome (1-3 typical)
  inversionRate: number;         // Probability of chromosome segment inversion
  duplicationRate: number;       // Probability of segment duplication
  deletionRate: number;          // Probability of segment deletion
}

export const DEFAULT_MEIOSIS_CONFIG: MeiosisConfig = {
  crossingOverRate: 0.8,
  crossingOverPoints: 2,
  inversionRate: 0.05,
  duplicationRate: 0.03,
  deletionRate: 0.02,
};

let gameteCounter = 0;

/**
 * Generate a unique gamete ID
 */
function generateGameteId(parentId: string): string {
  gameteCounter++;
  return `gamete_${parentId}_${String(gameteCounter).padStart(6, '0')}`;
}

/**
 * Perform crossing over between two homologous chromosomes.
 * Swaps SEGMENTS at random crossover points.
 * 
 * This is the key mechanism that creates novel combinations:
 * Genes that were on the same chromosome get separated onto different chromosomes.
 * 
 * IMPORTANT: This creates TRUE recombinants where each output chromosome
 * contains genes from BOTH parents, separated at crossover points.
 */
function crossingOver(
  chr1: Chromosome,
  chr2: Chromosome,
  numPoints: number,
  generation: number
): [Chromosome, Chromosome] {
  // Deep clone genes to avoid mutation of originals
  const genes1 = chr1.genes.map(g => deepCloneGene(g, `r1_${g.id}`));
  const genes2 = chr2.genes.map(g => deepCloneGene(g, `r2_${g.id}`));
  
  // Sort by position
  genes1.sort((a, b) => a.position - b.position);
  genes2.sort((a, b) => a.position - b.position);
  
  // Generate random crossover points (positions between 0 and 1)
  const points: number[] = [];
  for (let i = 0; i < numPoints; i++) {
    points.push(Math.random());
  }
  points.sort((a, b) => a - b);
  
  // Recombinant chromosomes: each gets segments alternating between parents
  const recomb1Genes: Gene[] = [];
  const recomb2Genes: Gene[] = [];
  
  // Track which source we're taking from for each recombinant
  // recomb1 starts with chr1, recomb2 starts with chr2
  // At each crossover point, they swap sources
  
  for (const gene of genes1) {
    // Count how many crossover points this gene has passed
    const crossoversPassed = points.filter(p => gene.position > p).length;
    const swapped = crossoversPassed % 2 === 1;
    
    if (swapped) {
      recomb2Genes.push(gene);  // Gene from chr1 goes to recomb2
    } else {
      recomb1Genes.push(gene);  // Gene from chr1 stays in recomb1
    }
  }
  
  for (const gene of genes2) {
    const crossoversPassed = points.filter(p => gene.position > p).length;
    const swapped = crossoversPassed % 2 === 1;
    
    if (swapped) {
      recomb1Genes.push(gene);  // Gene from chr2 goes to recomb1
    } else {
      recomb2Genes.push(gene);  // Gene from chr2 stays in recomb2
    }
  }
  
  // Sort by position for proper execution order
  recomb1Genes.sort((a, b) => a.position - b.position);
  recomb2Genes.sort((a, b) => a.position - b.position);
  
  // Ensure at least one gene per chromosome
  if (recomb1Genes.length === 0) {
    recomb1Genes.push(genes1[0] || genes2[0]);
  }
  if (recomb2Genes.length === 0) {
    recomb2Genes.push(genes2[0] || genes1[0]);
  }
  
  // Create recombined chromosomes with fresh metadata
  const recombined1: Chromosome = {
    id: chr1.id,
    name: chr1.name,
    neuronId: chr1.neuronId,
    telomeres: { ...chr1.telomeres },
    centromerePosition: chr1.centromerePosition,
    genes: recomb1Genes,
    chromatinState: new Map(),
    metadata: {
      generation,
      fitnessContribution: 0,
      mutationHistory: [{
        generation,
        type: "CROSSING_OVER",
        details: `${numPoints} crossover points at ${points.map(p => p.toFixed(2)).join(', ')}`,
      }],
    },
  };
  
  const recombined2: Chromosome = {
    id: chr2.id,
    name: chr2.name,
    neuronId: chr2.neuronId,
    telomeres: { ...chr2.telomeres },
    centromerePosition: chr2.centromerePosition,
    genes: recomb2Genes,
    chromatinState: new Map(),
    metadata: {
      generation,
      fitnessContribution: 0,
      mutationHistory: [{
        generation,
        type: "CROSSING_OVER",
        details: `${numPoints} crossover points at ${points.map(p => p.toFixed(2)).join(', ')}`,
      }],
    },
  };
  
  // Set chromatin states for gene sets
  for (const gene of recomb1Genes) {
    recombined1.chromatinState.set(gene.id, 1.0);
  }
  for (const gene of recomb2Genes) {
    recombined2.chromatinState.set(gene.id, 1.0);
  }
  
  return [recombined1, recombined2];
}

/**
 * Deep clone a gene with a new ID to prevent shared references
 */
function deepCloneGene(gene: Gene, newId: string): Gene {
  return {
    id: newId,
    name: gene.name,
    position: gene.position,
    strand: gene.strand,
    promoter: {
      threshold: gene.promoter.threshold,
      chromatinAccessibility: gene.promoter.chromatinAccessibility,
      transcriptionFactors: [...gene.promoter.transcriptionFactors],
      epigeneticMarks: gene.promoter.epigeneticMarks ? {
        methylation: gene.promoter.epigeneticMarks.methylation,
        acetylation: gene.promoter.epigeneticMarks.acetylation,
      } : undefined,
    },
    codingSequence: {
      operation: gene.codingSequence.operation,
      parameters: [...gene.codingSequence.parameters],
      activation: gene.codingSequence.activation,
      inputIndices: gene.codingSequence.inputIndices ? [...gene.codingSequence.inputIndices] : undefined,
      outputIndices: gene.codingSequence.outputIndices ? [...gene.codingSequence.outputIndices] : undefined,
    },
    regulatory: {
      decayRate: gene.regulatory.decayRate,
      feedbackTargets: [...gene.regulatory.feedbackTargets],
      inhibitors: [...gene.regulatory.inhibitors],
      copyNumber: gene.regulatory.copyNumber,
    },
    metadata: {
      generation: gene.metadata.generation,
      parentGene: gene.id,
      mutationType: "RECOMBINED",
    },
  };
}

/**
 * Apply chromosomal inversion: flip a segment of the chromosome
 */
function applyInversion(chromosome: Chromosome): void {
  if (chromosome.genes.length < 2) return;
  
  const genes = chromosome.genes;
  const start = Math.floor(Math.random() * (genes.length - 1));
  const end = start + 1 + Math.floor(Math.random() * (genes.length - start - 1));
  
  // Reverse the segment
  const segment = genes.slice(start, end + 1);
  segment.reverse();
  
  // Flip positions within segment
  const minPos = segment[segment.length - 1].position;
  const maxPos = segment[0].position;
  for (let i = 0; i < segment.length; i++) {
    segment[i].position = minPos + (maxPos - minPos) * (i / (segment.length - 1 || 1));
  }
  
  // Replace segment
  genes.splice(start, segment.length, ...segment);
  
  chromosome.metadata.mutationHistory.push({
    generation: chromosome.metadata.generation,
    type: "INVERSION",
    details: `Inverted segment from index ${start} to ${end}`,
  });
}

/**
 * Apply segment duplication
 */
function applyDuplication(chromosome: Chromosome, generation: number): void {
  if (chromosome.genes.length === 0) return;
  
  const sourceIndex = Math.floor(Math.random() * chromosome.genes.length);
  const sourceGene = chromosome.genes[sourceIndex];
  
  const duplicatedGene: Gene = {
    ...sourceGene,
    id: `dup_${sourceGene.id}_${generation}`,
    name: `dup_${sourceGene.name}`,
    position: Math.min(1, sourceGene.position + 0.01 + Math.random() * 0.05),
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
      mutationType: "DUPLICATION",
    },
  };
  
  chromosome.genes.push(duplicatedGene);
  chromosome.chromatinState.set(duplicatedGene.id, 1.0);
  
  chromosome.metadata.mutationHistory.push({
    generation,
    type: "DUPLICATION",
    details: `Duplicated gene ${sourceGene.id}`,
  });
}

/**
 * Apply segment deletion
 */
function applyDeletion(chromosome: Chromosome): void {
  if (chromosome.genes.length <= 1) return;
  
  const deleteIndex = Math.floor(Math.random() * chromosome.genes.length);
  const deletedGene = chromosome.genes[deleteIndex];
  
  chromosome.genes.splice(deleteIndex, 1);
  chromosome.chromatinState.delete(deletedGene.id);
  
  chromosome.metadata.mutationHistory.push({
    generation: chromosome.metadata.generation,
    type: "DELETION",
    details: `Deleted gene ${deletedGene.id}`,
  });
}

/**
 * MEIOSIS (DIPLOID): Produce a gamete from a diploid parent neuron
 * 
 * Each diploid neuron has 23 chromosome PAIRS (maternal + paternal).
 * Meiosis segregates these pairs, selecting ONE homolog per type.
 * This is the source of 2^23 gamete diversity.
 * 
 * This is a simple interface to generateGamete() for backward compatibility.
 */
export function meiosis(
  parent: BioNeuron,
  config: MeiosisConfig = DEFAULT_MEIOSIS_CONFIG
): Gamete {
  const generation = parent.metadata.generation + 1;
  return generateGamete(parent, generation, config);
}

/**
 * Deep clone a chromosome - ensures NO shared references with original
 */
function deepCloneChromosome(chr: Chromosome): Chromosome {
  return {
    id: chr.id,
    name: chr.name,
    neuronId: chr.neuronId,
    telomeres: { start: chr.telomeres.start, end: chr.telomeres.end },
    centromerePosition: chr.centromerePosition,
    genes: chr.genes.map(gene => ({
      id: gene.id,
      name: gene.name,
      position: gene.position,
      strand: gene.strand,
      codingSequence: {
        operation: gene.codingSequence.operation,
        parameters: [...gene.codingSequence.parameters],
        activation: gene.codingSequence.activation,
        inputIndices: gene.codingSequence.inputIndices ? [...gene.codingSequence.inputIndices] : undefined,
        outputIndices: gene.codingSequence.outputIndices ? [...gene.codingSequence.outputIndices] : undefined,
      },
      promoter: {
        threshold: gene.promoter.threshold,
        chromatinAccessibility: gene.promoter.chromatinAccessibility,
        transcriptionFactors: [...gene.promoter.transcriptionFactors],
        epigeneticMarks: gene.promoter.epigeneticMarks ? {
          methylation: gene.promoter.epigeneticMarks.methylation,
          acetylation: gene.promoter.epigeneticMarks.acetylation,
        } : undefined,
      },
      regulatory: {
        decayRate: gene.regulatory.decayRate,
        feedbackTargets: [...gene.regulatory.feedbackTargets],
        inhibitors: [...gene.regulatory.inhibitors],
        copyNumber: gene.regulatory.copyNumber,
      },
      metadata: {
        generation: gene.metadata.generation,
        parentGene: gene.metadata.parentGene,
        mutationType: gene.metadata.mutationType,
        fitnessContribution: gene.metadata.fitnessContribution,
      },
    })),
    chromatinState: new Map(chr.chromatinState),
    metadata: {
      generation: chr.metadata.generation,
      fitnessContribution: chr.metadata.fitnessContribution,
      mutationHistory: chr.metadata.mutationHistory.map(h => ({
        generation: h.generation,
        type: h.type,
        details: h.details,
      })),
    },
  };
}

/**
 * FERTILIZATION (DIPLOID): Combine two gametes into a diploid offspring
 * 
 * Each gamete contributes 23 chromosomes (one per type).
 * The offspring gets PAIRS: maternal from gamete1, paternal from gamete2.
 * 
 * COMBINATORIAL DIVERSITY:
 * - Gamete1 had 2^23 possibilities during meiosis
 * - Gamete2 had 2^23 possibilities during meiosis
 * - Combined: 2^23 × 2^23 = 70 trillion possible offspring per mating pair
 * 
 * No merging - each chromosome in a pair comes from exactly one parent.
 * This preserves topology integrity and enables clean inheritance tracking.
 */
export function fertilize(
  gamete1: Gamete,
  gamete2: Gamete,
  offspringId: string,
  generation: number
): BioNeuron {
  const offspring = new BioNeuron(offspringId, generation);
  offspring.metadata.parentId = `${gamete1.parentNeuronId}+${gamete2.parentNeuronId}`;
  offspring.metadata.maternalParentId = gamete1.parentNeuronId;
  offspring.metadata.paternalParentId = gamete2.parentNeuronId;
  
  // Create chromosome PAIRS: gamete1 → maternal, gamete2 → paternal
  for (let i = 1; i <= 23; i++) {
    const chrType = i as ChromosomeType;
    const chr1 = gamete1.chromosomes.get(chrType);
    const chr2 = gamete2.chromosomes.get(chrType);
    
    // Get or create maternal homolog
    let maternal: Chromosome;
    if (chr1) {
      maternal = deepCloneChromosome(chr1);
      maternal.neuronId = `${offspringId}_maternal`;
      maternal.metadata.mutationHistory.push({
        generation,
        type: "INHERITED",
        details: `Maternal from ${chr1.neuronId}`,
      });
    } else {
      maternal = createChromosome(chrType, offspringId);
      maternal.neuronId = `${offspringId}_maternal`;
    }
    
    // Get or create paternal homolog
    let paternal: Chromosome;
    if (chr2) {
      paternal = deepCloneChromosome(chr2);
      paternal.neuronId = `${offspringId}_paternal`;
      paternal.metadata.mutationHistory.push({
        generation,
        type: "INHERITED",
        details: `Paternal from ${chr2.neuronId}`,
      });
    } else {
      paternal = createChromosome(chrType, offspringId);
      paternal.neuronId = `${offspringId}_paternal`;
    }
    
    // Create the chromosome pair
    const pair: ChromosomePair = {
      type: chrType,
      maternal,
      paternal,
      metadata: {
        generation,
        maternalOrigin: gamete1.parentNeuronId,
        paternalOrigin: gamete2.parentNeuronId,
      },
    };
    
    offspring.setChromosomePair(chrType, pair);
  }
  
  // Inherit shared weight
  offspring.setSharedWeight(1.0);
  
  return offspring;
}

/**
 * Merge genes from two chromosomes (one from each parent)
 * This simulates the diploid state where both alleles are present
 */
function mergeChromosomes(
  chr1: Chromosome,
  chr2: Chromosome,
  neuronId: string,
  generation: number
): Chromosome {
  const merged: Chromosome = {
    id: chr1.id,
    name: chr1.name,
    neuronId: neuronId,
    telomeres: Math.random() < 0.5 ? { ...chr1.telomeres } : { ...chr2.telomeres },
    centromerePosition: (chr1.centromerePosition + chr2.centromerePosition) / 2,
    genes: [],
    chromatinState: new Map(),
    metadata: {
      generation,
      fitnessContribution: 0,
      mutationHistory: [{
        generation,
        type: "FERTILIZATION",
        details: `Combined ${chr1.neuronId} and ${chr2.neuronId}`,
      }],
    },
  };
  
  // Combine genes from both parents
  // Use position-based matching for allelic genes
  const allGenes = [...chr1.genes, ...chr2.genes];
  
  // Group genes by approximate position (within 0.1 = same locus)
  const loci = new Map<number, Gene[]>();
  for (const gene of allGenes) {
    const locus = Math.round(gene.position * 10) / 10;  // Round to 0.1
    if (!loci.has(locus)) {
      loci.set(locus, []);
    }
    loci.get(locus)!.push(gene);
  }
  
  let geneCounter = 0;
  
  // For each locus, pick one or both alleles
  for (const [locus, genes] of Array.from(loci.entries())) {
    if (genes.length === 1) {
      // Only one allele - include it
      const gene = genes[0];
      const newGene = {
        ...gene,
        id: `G${chr1.id}_${generation}_${geneCounter++}`,
        metadata: {
          generation,
          parentGene: gene.id,
          mutationType: "INHERITED",
        },
      };
      merged.genes.push(newGene);
      merged.chromatinState.set(newGene.id, 1.0);
    } else {
      // Multiple alleles at locus - dominance selection or co-expression
      // For now: randomly pick dominant allele with 70% chance, or express both (30%)
      if (Math.random() < 0.7) {
        // Dominant allele wins
        const dominant = genes[Math.floor(Math.random() * genes.length)];
        const newGene = {
          ...dominant,
          id: `G${chr1.id}_${generation}_${geneCounter++}`,
          metadata: {
            generation,
            parentGene: dominant.id,
            mutationType: "DOMINANT",
          },
        };
        merged.genes.push(newGene);
        merged.chromatinState.set(newGene.id, 1.0);
      } else {
        // Co-dominance: blend parameters
        const blended = blendAlleles(genes, chr1.id, generation, geneCounter++);
        merged.genes.push(blended);
        merged.chromatinState.set(blended.id, 1.0);
      }
    }
  }
  
  // Ensure at least one gene
  if (merged.genes.length === 0) {
    const fallback = chr1.genes[0] || chr2.genes[0];
    if (fallback) {
      const newGene = {
        ...fallback,
        id: `G${chr1.id}_${generation}_${geneCounter++}`,
        metadata: { generation, parentGene: fallback.id, mutationType: "INHERITED" },
      };
      merged.genes.push(newGene);
      merged.chromatinState.set(newGene.id, 1.0);
    }
  }
  
  return merged;
}

/**
 * Blend multiple alleles into a single co-dominant expression
 */
function blendAlleles(genes: Gene[], chrId: ChromosomeType, generation: number, counter: number): Gene {
  const first = genes[0];
  
  // Average parameters from all alleles
  const paramLengths = genes.map(g => g.codingSequence.parameters.length);
  const maxParams = Math.max(...paramLengths, 0);
  const blendedParams: number[] = [];
  
  for (let i = 0; i < maxParams; i++) {
    let sum = 0;
    let count = 0;
    for (const gene of genes) {
      if (i < gene.codingSequence.parameters.length) {
        sum += gene.codingSequence.parameters[i];
        count++;
      }
    }
    blendedParams.push(count > 0 ? sum / count : 0);
  }
  
  return {
    ...first,
    id: `G${chrId}_${generation}_${counter}`,
    name: `blended_${first.name}`,
    codingSequence: {
      ...first.codingSequence,
      parameters: blendedParams,
    },
    metadata: {
      generation,
      parentGene: genes.map(g => g.id).join('+'),
      mutationType: "CO_DOMINANT",
    },
  };
}

/**
 * MATE SELECTION: Choose two parents based on fitness
 * 
 * Uses fitness-proportionate selection with slight randomness
 * to maintain genetic diversity.
 */
export function selectMates(
  population: BioNeuron[],
  fitnessScores: Map<string, number>,
  diversityBonus: number = 0.1
): [BioNeuron, BioNeuron] {
  if (population.length < 2) {
    throw new Error("Need at least 2 neurons for mate selection");
  }
  
  // Calculate selection probabilities
  const scored = population.map(n => ({
    neuron: n,
    fitness: fitnessScores.get(n.id) || 0,
  }));
  
  // Normalize and add diversity bonus
  const minFitness = Math.min(...scored.map(s => s.fitness));
  const maxFitness = Math.max(...scored.map(s => s.fitness));
  const range = maxFitness - minFitness || 1;
  
  const probabilities = scored.map(s => {
    const normalized = (s.fitness - minFitness) / range;
    return normalized + diversityBonus;  // Small chance for low-fitness individuals
  });
  
  const totalProb = probabilities.reduce((a, b) => a + b, 0);
  const normalizedProbs = probabilities.map(p => p / totalProb);
  
  // Select first parent
  const parent1 = weightedRandomSelect(population, normalizedProbs);
  
  // Select second parent (different from first)
  let parent2: BioNeuron;
  let attempts = 0;
  do {
    parent2 = weightedRandomSelect(population, normalizedProbs);
    attempts++;
  } while (parent2.id === parent1.id && attempts < 100);
  
  if (parent2.id === parent1.id) {
    // Fallback: pick any other neuron
    parent2 = population.find(n => n.id !== parent1.id) || parent1;
  }
  
  return [parent1, parent2];
}

/**
 * Weighted random selection from array
 */
function weightedRandomSelect<T>(items: T[], probabilities: number[]): T {
  const r = Math.random();
  let cumulative = 0;
  
  for (let i = 0; i < items.length; i++) {
    cumulative += probabilities[i];
    if (r < cumulative) {
      return items[i];
    }
  }
  
  return items[items.length - 1];
}

let segregationCounter = 0;

/**
 * SINGLE GAMETE GENERATION (DIPLOID): True 2^23 sampling from actual chromosome pairs
 * 
 * Generates ONE gamete by independently sampling all 23 chromosome segregations.
 * Each call produces a fresh random point in the 8,388,608 gamete space.
 * 
 * In diploid neurons, we now separate ACTUAL maternal/paternal homologs:
 * 1. Get the chromosome PAIR (maternal + paternal)
 * 2. Optionally perform crossing over between homologs
 * 3. COIN FLIP: independently choose maternal OR paternal for gamete
 * 
 * The 23 independent coin flips give 2^23 possible outcomes.
 * Each chromosome records which parent contributed for traceability.
 */
function generateGamete(
  parent: BioNeuron,
  generation: number,
  config: MeiosisConfig
): Gamete {
  segregationCounter++;
  const segregationId = `seg_${String(segregationCounter).padStart(8, '0')}`;
  
  // Track the 23 independent coin flips for this gamete
  const coinFlips: string[] = [];
  
  const gamete: Gamete = {
    id: generateGameteId(parent.id),
    parentNeuronId: parent.id,
    chromosomes: new Map(),
    generation,
    segregationId,
  };
  
  for (let i = 1; i <= 23; i++) {
    const chrType = i as ChromosomeType;
    const pair = parent.getChromosomePair(chrType);
    
    if (!pair) {
      const emptyChr = createChromosome(chrType, gamete.id);
      emptyChr.neuronId = `${segregationId}_chr${i}_empty`;
      gamete.chromosomes.set(chrType, emptyChr);
      coinFlips.push('N');  // No chromosome pair
      continue;
    }
    
    // Get the actual maternal and paternal homologs
    const maternal = pair.maternal;
    const paternal = pair.paternal;
    
    // Optionally perform crossing over between homologs
    let option1: Chromosome, option2: Chromosome;
    let crossedOver = false;
    if (Math.random() < config.crossingOverRate) {
      [option1, option2] = crossingOver(maternal, paternal, config.crossingOverPoints, generation);
      crossedOver = true;
    } else {
      option1 = deepCloneChromosome(maternal);
      option2 = deepCloneChromosome(paternal);
    }
    
    // INDEPENDENT COIN FLIP: Choose maternal OR paternal for gamete
    // This is the key to 2^23 diversity - each chromosome independently sampled
    const selectMaternal = Math.random() < 0.5;
    const gameteChr = selectMaternal ? option1 : option2;
    const flipCode = selectMaternal ? (crossedOver ? 'A' : 'M') : (crossedOver ? 'B' : 'P');
    coinFlips.push(flipCode);
    
    // Assign UNIQUE chromosome ID for traceability
    gameteChr.neuronId = `${segregationId}_chr${i}_${selectMaternal ? 'mat' : 'pat'}${crossedOver ? '_recomb' : ''}`;
    
    // Record provenance in mutation history
    gameteChr.metadata.generation = generation;
    gameteChr.metadata.mutationHistory.push({
      generation,
      type: 'SEGREGATION',
      details: `Chr${i}: selected ${selectMaternal ? 'MATERNAL' : 'PATERNAL'}${crossedOver ? ' (recombinant)' : ''} in ${segregationId}`,
    });
    
    // Apply chromosomal rearrangements with correct generation
    if (Math.random() < config.inversionRate) {
      applyInversion(gameteChr);
      gameteChr.metadata.mutationHistory.push({
        generation,
        type: 'INVERSION',
        details: `Chromosomal inversion during meiosis II`,
      });
    }
    if (Math.random() < config.duplicationRate) {
      applyDuplication(gameteChr, generation);
    }
    if (Math.random() < config.deletionRate) {
      applyDeletion(gameteChr);
    }
    
    gamete.chromosomes.set(chrType, gameteChr);
  }
  
  // Store the segregation pattern for verification of 2^23 sampling
  // Pattern codes: M=maternal, P=paternal, A=recombinant-from-maternal, B=recombinant-from-paternal, N=none
  gamete.segregationPattern = coinFlips.join('');
  
  return gamete;
}

/**
 * SEXUAL REPRODUCTION: True 70 trillion combinatorial sampling
 * 
 * 1. Each parent generates ONE gamete via independent sampling
 * 2. Fertilization combines the two gametes
 * 
 * COMBINATORIAL DIVERSITY:
 * - Each parent: 2^23 = 8,388,608 possible gametes (23 independent coin flips)
 * - Two parents: 8M × 8M = 70,368,744,177,664 possible offspring
 * - Each mating samples ONE point from this 70 trillion space
 * - Over many generations, evolution explores the full space
 */
export function sexualReproduction(
  parent1: BioNeuron,
  parent2: BioNeuron,
  offspringId: string,
  generation: number,
  config: MeiosisConfig = DEFAULT_MEIOSIS_CONFIG
): BioNeuron {
  // Each parent generates ONE gamete with independent chromosome sampling
  const gamete1 = generateGamete(parent1, generation, config);
  const gamete2 = generateGamete(parent2, generation, config);
  
  // Fertilization combines the two gametes
  const offspring = fertilize(gamete1, gamete2, offspringId, generation);
  
  return offspring;
}

/**
 * Statistics about reproduction
 * 
 * THEORETICAL COMBINATORIAL SPACE:
 * - Each parent: 2^23 = 8,388,608 possible gametes via independent assortment
 * - Two parents: 8M × 8M = 70,368,744,177,664 unique offspring combinations
 * 
 * PER-MATING SAMPLING:
 * - Each meiosis event samples ONE random point from the 8M gamete space
 * - Produces 4 gametes from that single segregation (biological fidelity)
 * - Each mating samples from the 70T theoretical space
 * 
 * EVOLUTIONARY EXPLORATION:
 * - Over many generations, many matings sample the full space
 * - Population size × generations = total exploration
 * - Selective pressure guides search toward fit regions
 * 
 * This is exactly how biological evolution works: each mating samples
 * the combinatorial space, and over time the population explores it.
 */
export function getReproductionStats(): {
  theoreticalGametesPerParent: number;
  theoreticalOffspringSpace: number;
  description: string;
} {
  const gametesPerParent = Math.pow(2, 23);  // 8,388,608
  const offspringSpace = gametesPerParent * gametesPerParent;  // ~70 trillion
  
  return {
    theoreticalGametesPerParent: gametesPerParent,
    theoreticalOffspringSpace: offspringSpace,
    description: `Theoretical space: ${offspringSpace.toExponential(2)} offspring combinations. Each mating samples this space via random meiotic segregation.`,
  };
}
