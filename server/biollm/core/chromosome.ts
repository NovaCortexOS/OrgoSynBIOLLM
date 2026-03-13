/**
 * @domain neuron_level
 * BioLLM Chromosome Definition
 * 
 * A chromosome is a collection of genes that together encode
 * a functional module of neural computation. Each BioLLM neuron
 * has exactly 23 PAIRS of chromosomes (diploid), mirroring human cell biology.
 * Each pair consists of a maternal and paternal homolog.
 * 
 * NOTE: This ChromosomeType enum defines the 23 neuron-level chromosome pairs,
 * which is DISTINCT from ChromosomeId in organism/genome/chromosome-map.ts 
 * which defines the 12 organism-level subsystem chromosomes (CHR1-CHR12).
 * 
 * - ChromosomeType (here): Individual neuron's 23 diploid pairs
 * - ChromosomeId (chromosome-map.ts): Organism subsystem chromosomes (CHR_COGNITION, etc.)
 */

import { Gene, createGene, executeGene, shouldExpress, OperationType } from './gene';

/**
 * Homolog side indicates whether a chromosome came from maternal or paternal lineage
 */
export enum HomologSide {
  MATERNAL = 'MATERNAL',
  PATERNAL = 'PATERNAL',
}

/**
 * A ChromosomePair represents homologous chromosomes (one from each parent).
 * This is the diploid representation: 23 pairs = 46 total chromosomes.
 */
export interface ChromosomePair {
  /**
   * Chromosome type (1-23)
   */
  type: ChromosomeType;
  
  /**
   * Maternal homolog
   */
  maternal: Chromosome;
  
  /**
   * Paternal homolog
   */
  paternal: Chromosome;
  
  /**
   * Metadata for the pair
   */
  metadata: {
    generation: number;
    maternalOrigin?: string;  // Parent neuron ID that contributed maternal
    paternalOrigin?: string;  // Parent neuron ID that contributed paternal
  };
}

/**
 * Chromosome type definitions matching the 23-chromosome model.
 */
export enum ChromosomeType {
  // Input Processing (Dendritic)
  INPUT_DENDRITE = 1,
  INPUT_WEIGHTS = 2,
  INPUT_THRESHOLD = 3,
  
  // Core Computation
  CORE_LINEAR = 4,
  CORE_NONLINEAR = 5,
  CORE_RECURRENT = 6,
  CORE_SKIP = 7,
  
  // Memory Systems
  MEMORY_SHORT = 8,
  MEMORY_LONG = 9,
  
  // Attention Mechanisms
  ATTENTION_QUERY = 10,
  ATTENTION_KEY = 11,
  ATTENTION_VALUE = 12,
  ATTENTION_MASK = 13,
  
  // Context Processing
  CONTEXT_LOCAL = 14,
  CONTEXT_GLOBAL = 15,
  
  // Output Formation (Axonal)
  OUTPUT_AXON = 16,
  OUTPUT_SCALE = 17,
  OUTPUT_TIMING = 18,
  
  // Ensemble Coordination
  ENSEMBLE_SYNC = 19,
  ENSEMBLE_INHIBIT = 20,
  
  // Self-Repair
  REPAIR_PROOFREAD = 21,
  REPAIR_APOPTOSIS = 22,
  
  // Master Regulation
  REGULATORY_MASTER = 23,
}

export const CHROMOSOME_NAMES: Record<ChromosomeType, string> = {
  [ChromosomeType.INPUT_DENDRITE]: "Input Dendrite",
  [ChromosomeType.INPUT_WEIGHTS]: "Input Weights",
  [ChromosomeType.INPUT_THRESHOLD]: "Input Threshold",
  [ChromosomeType.CORE_LINEAR]: "Core Linear",
  [ChromosomeType.CORE_NONLINEAR]: "Core Nonlinear",
  [ChromosomeType.CORE_RECURRENT]: "Core Recurrent",
  [ChromosomeType.CORE_SKIP]: "Core Skip",
  [ChromosomeType.MEMORY_SHORT]: "Memory Short",
  [ChromosomeType.MEMORY_LONG]: "Memory Long",
  [ChromosomeType.ATTENTION_QUERY]: "Attention Query",
  [ChromosomeType.ATTENTION_KEY]: "Attention Key",
  [ChromosomeType.ATTENTION_VALUE]: "Attention Value",
  [ChromosomeType.ATTENTION_MASK]: "Attention Mask",
  [ChromosomeType.CONTEXT_LOCAL]: "Context Local",
  [ChromosomeType.CONTEXT_GLOBAL]: "Context Global",
  [ChromosomeType.OUTPUT_AXON]: "Output Axon",
  [ChromosomeType.OUTPUT_SCALE]: "Output Scale",
  [ChromosomeType.OUTPUT_TIMING]: "Output Timing",
  [ChromosomeType.ENSEMBLE_SYNC]: "Ensemble Sync",
  [ChromosomeType.ENSEMBLE_INHIBIT]: "Ensemble Inhibit",
  [ChromosomeType.REPAIR_PROOFREAD]: "Repair Proofread",
  [ChromosomeType.REPAIR_APOPTOSIS]: "Repair Apoptosis",
  [ChromosomeType.REGULATORY_MASTER]: "Regulatory Master",
};

export interface Chromosome {
  /**
   * Chromosome number (1-23)
   */
  id: ChromosomeType;
  
  /**
   * Human-readable name
   */
  name: string;
  
  /**
   * Owning neuron ID
   */
  neuronId: string;
  
  /**
   * Telomere sequences (protect chromosome ends)
   * In BioLLM: validation hashes for data integrity
   */
  telomeres: {
    start: string;
    end: string;
  };
  
  /**
   * Centromere position (0-1 normalized)
   * Division point for chromosome replication
   */
  centromerePosition: number;
  
  /**
   * All genes on this chromosome
   */
  genes: Gene[];
  
  /**
   * Chromatin state for each gene
   * Controls which genes can be expressed
   */
  chromatinState: Map<string, number>;  // geneId -> accessibility (0-1)
  
  /**
   * Metadata for evolution tracking
   */
  metadata: {
    generation: number;
    fitnessContribution: number;
    mutationHistory: Array<{
      generation: number;
      type: string;
      details: string;
    }>;
  };
}

/**
 * Create a minimal chromosome with default genes based on type.
 */
export function createChromosome(
  id: ChromosomeType,
  neuronId: string
): Chromosome {
  const genes = createDefaultGenes(id);
  const chromatinState = new Map<string, number>();
  
  // Initialize all genes as accessible by default
  for (const gene of genes) {
    chromatinState.set(gene.id, 1.0);
  }
  
  return {
    id,
    name: CHROMOSOME_NAMES[id],
    neuronId,
    telomeres: {
      start: generateTelomere(),
      end: generateTelomere(),
    },
    centromerePosition: 0.4 + Math.random() * 0.2,  // 0.4-0.6
    genes,
    chromatinState,
    metadata: {
      generation: 0,
      fitnessContribution: 0,
      mutationHistory: [],
    },
  };
}

/**
 * Create default genes for a chromosome type.
 * These provide minimal functionality that evolution can build upon.
 */
function createDefaultGenes(chrType: ChromosomeType): Gene[] {
  const prefix = `G${chrType}_`;
  
  switch (chrType) {
    case ChromosomeType.INPUT_DENDRITE:
      return [
        createGene(`${prefix}001`, "input_collector", "IDENTITY"),
      ];
      
    case ChromosomeType.INPUT_WEIGHTS:
      return [
        createGene(`${prefix}001`, "weight_scale", "LINEAR", [0]),
      ];
      
    case ChromosomeType.INPUT_THRESHOLD:
      return [
        createGene(`${prefix}001`, "threshold_gate", "STEP", [0]),
      ];
      
    case ChromosomeType.CORE_LINEAR:
      return [
        createGene(`${prefix}001`, "linear_transform", "LINEAR", [0]),
      ];
      
    case ChromosomeType.CORE_NONLINEAR:
      return [
        createGene(`${prefix}001`, "primary_activation", "GAUSSIAN"),
        createGene(`${prefix}002`, "secondary_activation", "TANH"),
      ];
      
    case ChromosomeType.CORE_RECURRENT:
      return [
        createGene(`${prefix}001`, "recurrent_gate", "SIGMOID"),
      ];
      
    case ChromosomeType.CORE_SKIP:
      return [
        createGene(`${prefix}001`, "skip_connection", "IDENTITY"),
      ];
      
    case ChromosomeType.MEMORY_SHORT:
      return [
        createGene(`${prefix}001`, "short_term_store", "TANH"),
      ];
      
    case ChromosomeType.MEMORY_LONG:
      return [
        createGene(`${prefix}001`, "long_term_encode", "LINEAR", [0]),
      ];
      
    case ChromosomeType.ATTENTION_QUERY:
      return [
        createGene(`${prefix}001`, "query_projection", "LINEAR", [0]),
      ];
      
    case ChromosomeType.ATTENTION_KEY:
      return [
        createGene(`${prefix}001`, "key_projection", "LINEAR", [0]),
      ];
      
    case ChromosomeType.ATTENTION_VALUE:
      return [
        createGene(`${prefix}001`, "value_projection", "LINEAR", [0]),
      ];
      
    case ChromosomeType.ATTENTION_MASK:
      return [
        createGene(`${prefix}001`, "attention_mask", "SIGMOID"),
      ];
      
    case ChromosomeType.CONTEXT_LOCAL:
      return [
        createGene(`${prefix}001`, "local_context", "GAUSSIAN"),
      ];
      
    case ChromosomeType.CONTEXT_GLOBAL:
      return [
        createGene(`${prefix}001`, "global_context", "LINEAR", [0]),
      ];
      
    case ChromosomeType.OUTPUT_AXON:
      return [
        createGene(`${prefix}001`, "output_projection", "LINEAR", [0]),
      ];
      
    case ChromosomeType.OUTPUT_SCALE:
      return [
        createGene(`${prefix}001`, "output_scale", "LINEAR", [0]),
      ];
      
    case ChromosomeType.OUTPUT_TIMING:
      return [
        createGene(`${prefix}001`, "timing_control", "SIN"),
      ];
      
    case ChromosomeType.ENSEMBLE_SYNC:
      return [
        createGene(`${prefix}001`, "synchronization", "COS"),
      ];
      
    case ChromosomeType.ENSEMBLE_INHIBIT:
      return [
        createGene(`${prefix}001`, "inhibition", "INVERT"),
      ];
      
    case ChromosomeType.REPAIR_PROOFREAD:
      return [
        createGene(`${prefix}001`, "proofreader", "ABS"),
      ];
      
    case ChromosomeType.REPAIR_APOPTOSIS:
      return [
        createGene(`${prefix}001`, "death_signal", "STEP", [0.9]),
      ];
      
    case ChromosomeType.REGULATORY_MASTER:
      return [
        createGene(`${prefix}001`, "master_switch", "SIGMOID"),
      ];
      
    default:
      return [createGene(`${prefix}001`, "default", "IDENTITY")];
  }
}

/**
 * Generate a telomere-like validation string.
 * In biology: TTAGGG repeats protect chromosome ends.
 * In BioLLM: Hash-like strings for data validation.
 */
function generateTelomere(): string {
  const repeats = 3 + Math.floor(Math.random() * 3);
  const units = ["TTAGGG", "CCCTAA"];
  let telomere = "";
  for (let i = 0; i < repeats; i++) {
    telomere += units[i % 2] + "_";
  }
  return telomere.slice(0, -1);
}

/**
 * Execute all expressed genes in a chromosome.
 * 
 * @param chromosome - The chromosome to execute
 * @param input - Input signal array
 * @param sharedWeight - WANN shared weight
 * @param transcriptionFactors - Active transcription factors
 * @param inhibitorSignals - Inhibitor signal levels
 * @param queryEmbedding - Optional query embedding for input-dependent gene modulation
 * @param chromosomeIndex - Optional chromosome index (0-45) for gene modulation lookup
 */
export function executeChromosome(
  chromosome: Chromosome,
  input: Float32Array,
  sharedWeight: number,
  transcriptionFactors: Set<string>,
  inhibitorSignals: Map<string, number>,
  queryEmbedding?: Float32Array,
  chromosomeIndex: number = 0
): Float32Array {
  let signal = input;
  
  // Sort genes by position (execution order)
  const sortedGenes = [...chromosome.genes].sort((a, b) => a.position - b.position);
  
  let geneCounter = 0;
  for (const gene of sortedGenes) {
    // Check chromatin accessibility
    const accessibility = chromosome.chromatinState.get(gene.id) || 0;
    if (accessibility < 0.1) continue;  // Gene is locked
    
    // Check if gene should be expressed
    if (!shouldExpress(gene, transcriptionFactors, inhibitorSignals)) {
      continue;
    }
    
    // Compute gene modulation based on query embedding
    let modulation = 1.0;
    if (queryEmbedding) {
      // Global gene index across all chromosomes
      const globalGeneIndex = chromosomeIndex + geneCounter;
      modulation = computeGeneModulationFromEmbedding(queryEmbedding, globalGeneIndex);
    }
    
    // Execute gene with shared weight and modulation
    signal = executeGene(gene, signal, sharedWeight, modulation);
    geneCounter++;
  }
  
  return signal;
}

/**
 * Compute gene modulation from query embedding.
 * Inline implementation to avoid circular dependencies.
 */
function computeGeneModulationFromEmbedding(
  queryEmbedding: Float32Array,
  geneIndex: number
): number {
  // Gene embeddings are 64-dimensional with domain biases
  const EMBEDDING_DIM = 64;
  const NUM_GENES = 46;
  
  if (geneIndex < 0 || geneIndex >= NUM_GENES) {
    return 1.0;
  }
  
  // Generate gene embedding deterministically based on index
  const seededRandom = (seed: number): number => {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };
  
  // Compute dot product with gene embedding
  let dot = 0;
  for (let j = 0; j < Math.min(EMBEDDING_DIM, queryEmbedding.length); j++) {
    let geneVal = (seededRandom(geneIndex * EMBEDDING_DIM + j + 42) - 0.5) * 2;
    
    // Domain bias
    if (geneIndex < 15 && j < 20) geneVal += 0.5;
    else if (geneIndex >= 15 && geneIndex < 30 && j >= 20 && j < 40) geneVal += 0.5;
    else if (geneIndex >= 30 && j >= 40) geneVal += 0.5;
    
    dot += queryEmbedding[j] * geneVal;
  }
  
  // Sigmoid to keep in [0.1, 2.0] range
  return 0.1 + 1.9 / (1 + Math.exp(-dot * 0.5));
}

/**
 * Condense chromatin (lock genes).
 * Analogous to histone binding that silences genes.
 */
export function condenseChromatin(
  chromosome: Chromosome,
  geneIds: string[] = []
): void {
  if (geneIds.length === 0) {
    // Condense all
    for (const gene of chromosome.genes) {
      chromosome.chromatinState.set(gene.id, 0);
    }
  } else {
    // Condense specific genes
    for (const id of geneIds) {
      chromosome.chromatinState.set(id, 0);
    }
  }
}

/**
 * Decondense chromatin (unlock genes).
 * Analogous to transcription factor binding that activates genes.
 */
export function decondenseChromatin(
  chromosome: Chromosome,
  geneIds: string[] = [],
  accessibility: number = 1.0
): void {
  if (geneIds.length === 0) {
    // Open all
    for (const gene of chromosome.genes) {
      chromosome.chromatinState.set(gene.id, accessibility);
    }
  } else {
    // Open specific genes
    for (const id of geneIds) {
      chromosome.chromatinState.set(id, accessibility);
    }
  }
}

/**
 * Add a new gene to the chromosome (mutation).
 */
export function addGene(
  chromosome: Chromosome,
  gene: Gene
): void {
  chromosome.genes.push(gene);
  chromosome.chromatinState.set(gene.id, 1.0);
  chromosome.metadata.mutationHistory.push({
    generation: gene.metadata.generation,
    type: "ADD_GENE",
    details: `Added gene ${gene.id} (${gene.name})`,
  });
}

/**
 * Remove a gene from the chromosome (mutation).
 */
export function removeGene(
  chromosome: Chromosome,
  geneId: string
): boolean {
  const index = chromosome.genes.findIndex(g => g.id === geneId);
  if (index === -1) return false;
  
  chromosome.genes.splice(index, 1);
  chromosome.chromatinState.delete(geneId);
  chromosome.metadata.mutationHistory.push({
    generation: chromosome.metadata.generation,
    type: "REMOVE_GENE",
    details: `Removed gene ${geneId}`,
  });
  
  return true;
}

/**
 * Serialize chromosome to JSON for file storage.
 */
export function serializeChromosome(chromosome: Chromosome): string {
  return JSON.stringify({
    chromosome_id: chromosome.id,
    chromosome_name: chromosome.name,
    neuron_id: chromosome.neuronId,
    telomere_start: chromosome.telomeres.start,
    telomere_end: chromosome.telomeres.end,
    centromere_position: chromosome.centromerePosition,
    genes: chromosome.genes,
    chromatin_state: Object.fromEntries(chromosome.chromatinState),
    metadata: chromosome.metadata,
  }, null, 2);
}

/**
 * Deserialize chromosome from JSON.
 */
export function deserializeChromosome(json: string): Chromosome {
  const data = JSON.parse(json);
  return {
    id: data.chromosome_id,
    name: data.chromosome_name,
    neuronId: data.neuron_id,
    telomeres: {
      start: data.telomere_start,
      end: data.telomere_end,
    },
    centromerePosition: data.centromere_position,
    genes: data.genes,
    chromatinState: new Map(Object.entries(data.chromatin_state)),
    metadata: data.metadata,
  };
}

/**
 * Get chromosome filename for file-based storage.
 */
export function getChromosomeFilename(chrType: ChromosomeType): string {
  const name = CHROMOSOME_NAMES[chrType].toLowerCase().replace(/ /g, "_");
  const num = String(chrType).padStart(2, "0");
  return `chr${num}_${name}.json`;
}

/**
 * Create a chromosome pair with identical homologs (for initial population).
 * Later differentiation comes from mutations.
 */
export function createChromosomePair(
  type: ChromosomeType,
  neuronId: string,
  generation: number = 0
): ChromosomePair {
  const maternal = createChromosome(type, neuronId);
  maternal.neuronId = `${neuronId}_maternal`;
  
  const paternal = createChromosome(type, neuronId);
  paternal.neuronId = `${neuronId}_paternal`;
  
  return {
    type,
    maternal,
    paternal,
    metadata: {
      generation,
    },
  };
}

/**
 * Execute both homologs of a chromosome pair and combine their outputs.
 * Default behavior: average the signals (codominance).
 * This can be extended to support dominance patterns.
 * 
 * @param queryEmbedding - Optional query embedding for input-dependent gene modulation
 * @param chromosomeIndex - Optional chromosome pair index (0-22) for gene modulation lookup
 */
export function executeChromosomePair(
  pair: ChromosomePair,
  input: Float32Array,
  sharedWeight: number,
  transcriptionFactors: Set<string>,
  inhibitorSignals: Map<string, number>,
  dominance: 'CODOMINANT' | 'MATERNAL_DOMINANT' | 'PATERNAL_DOMINANT' = 'CODOMINANT',
  queryEmbedding?: Float32Array,
  chromosomeIndex: number = 0
): Float32Array {
  // Each chromosome pair contributes 2 chromosomes (maternal + paternal)
  // Gene indices: maternal uses chromosomeIndex*2, paternal uses chromosomeIndex*2+1
  const maternalSignal = executeChromosome(
    pair.maternal, input, sharedWeight, transcriptionFactors, inhibitorSignals,
    queryEmbedding, chromosomeIndex * 2
  );
  const paternalSignal = executeChromosome(
    pair.paternal, input, sharedWeight, transcriptionFactors, inhibitorSignals,
    queryEmbedding, chromosomeIndex * 2 + 1
  );
  
  const output = new Float32Array(input.length);
  
  switch (dominance) {
    case 'MATERNAL_DOMINANT':
      for (let i = 0; i < output.length; i++) {
        output[i] = maternalSignal[i];
      }
      break;
    case 'PATERNAL_DOMINANT':
      for (let i = 0; i < output.length; i++) {
        output[i] = paternalSignal[i];
      }
      break;
    case 'CODOMINANT':
    default:
      for (let i = 0; i < output.length; i++) {
        output[i] = (maternalSignal[i] + paternalSignal[i]) / 2;
      }
      break;
  }
  
  return output;
}

/**
 * Serialize a chromosome pair to JSON.
 */
export function serializeChromosomePair(pair: ChromosomePair): string {
  return JSON.stringify({
    type: pair.type,
    maternal: JSON.parse(serializeChromosome(pair.maternal)),
    paternal: JSON.parse(serializeChromosome(pair.paternal)),
    metadata: pair.metadata,
  }, null, 2);
}

/**
 * Deserialize a chromosome pair from JSON.
 */
export function deserializeChromosomePair(json: string): ChromosomePair {
  const data = JSON.parse(json);
  return {
    type: data.type,
    maternal: deserializeChromosome(JSON.stringify(data.maternal)),
    paternal: deserializeChromosome(JSON.stringify(data.paternal)),
    metadata: data.metadata,
  };
}
