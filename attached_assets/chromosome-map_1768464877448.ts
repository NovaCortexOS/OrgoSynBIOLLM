/**
 * GENOME LAYER — Chromosome Mapping
 * 
 * Maps genes to physical loci on computational chromosomes.
 * 
 * In biology:
 * - Genome = all genetic material
 * - Chromosomes = discrete packages (humans have 23 pairs)
 * - Genes = sequences at specific loci
 * - Loci = physical positions (measured in base pairs or centimorgans)
 * 
 * In BioLLM:
 * - Each Subsystem = one Chromosome
 * - Each Gene = mapped to a locus span
 * - Linkage = how close genes are (affects co-activation)
 * - Centromere = regulatory center of chromosome
 * 
 * This enables:
 * - Fluorescent telemetry (visualize active loci)
 * - Linkage analysis (co-activated genes cluster)
 * - Recombination tracking (crossover during learning)
 * - Semantic topology mapping to physical positions
 */

import { GeneId, UniqueId, EpochMs, ManifoldCoordinate } from '../types';

// =============================================================================
// CHROMOSOME DEFINITIONS
// =============================================================================

/**
 * Chromosomes map 1:1 to Subsystems
 * This creates a physical topology for the cognitive architecture
 */
export enum ChromosomeId {
  CHR_COGNITION = 'CHR1',      // Reasoning and logic
  CHR_MEMORY = 'CHR2',         // Storage and retrieval
  CHR_EXECUTIVE = 'CHR3',      // Decision making (NGCN)
  CHR_IMMUNE = 'CHR4',         // Security and defense (CSN-3)
  CHR_SECURITY = 'CHR5',       // Gate and authentication (CSN-2)
  CHR_GOVERNANCE = 'CHR6',     // Constitutional control
  CHR_METABOLIC = 'CHR7',      // ATP and energy management
  CHR_INTEGRITY = 'CHR8',      // WORM and verification (CSN-1)
  CHR_SENSORY = 'CHR9',        // Input processing
  CHR_MOTOR = 'CHR10',         // Output generation
  CHR_TEMPORAL = 'CHR11',      // Lorenz core and time
  CHR_SPATIAL = 'CHR12',       // Manifold navigation
}

/**
 * Chromosome structure
 */
export interface Chromosome {
  id: ChromosomeId;
  name: string;
  subsystem: string;
  
  // Physical structure
  lengthBp: number;           // Total length in "base pairs" (computational units)
  centromerePosition: number; // Position of regulatory center (0.0 - 1.0)
  
  // Arms (relative to centromere)
  pArmLength: number;         // Short arm (p = petite)
  qArmLength: number;         // Long arm (q = queue)
  
  // Telomeres (chromosome ends - session continuity)
  telomere5Length: number;
  telomere3Length: number;
  
  // Gene count
  geneCount: number;
  
  // Activity state
  isActive: boolean;
  lastActiveAt?: EpochMs;
}

// =============================================================================
// LOCUS DEFINITIONS
// =============================================================================

/**
 * A locus is a specific position on a chromosome
 * Format: CHR1p12.3 means Chromosome 1, p arm, region 1, band 2, sub-band 3
 */
export interface Locus {
  chromosome: ChromosomeId;
  arm: 'p' | 'q';            // p = short arm, q = long arm
  region: number;            // Major region (1, 2, 3...)
  band: number;              // Band within region
  subBand?: number;          // Sub-band for fine resolution
  
  // Absolute positions
  startBp: number;           // Start position in base pairs
  endBp: number;             // End position in base pairs
  
  // Derived
  locusString: string;       // e.g., "CHR1p12.3"
}

/**
 * Gene-to-Locus mapping
 */
export interface GeneLocus {
  geneId: GeneId;
  locus: Locus;
  
  // Functional annotation
  function: string;
  operatorsCoded: string[];  // Which codon operators this gene produces
  
  // Expression state
  isExpressed: boolean;
  expressionLevel: number;   // 0.0 - 1.0
  
  // Linkage
  linkedGenes: GeneId[];     // Genes that co-activate (within 10 cM)
  
  // Manifold mapping
  manifoldCoord?: ManifoldCoordinate;
}

// =============================================================================
// CHROMOSOME REGISTRY
// =============================================================================

/**
 * The complete genome - all chromosomes
 */
export const GENOME: Chromosome[] = [
  {
    id: ChromosomeId.CHR_COGNITION,
    name: 'Chromosome 1 - Cognition',
    subsystem: 'COGNITION',
    lengthBp: 250_000_000,
    centromerePosition: 0.45,
    pArmLength: 112_500_000,
    qArmLength: 137_500_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 2000,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_MEMORY,
    name: 'Chromosome 2 - Memory',
    subsystem: 'MEMORY',
    lengthBp: 243_000_000,
    centromerePosition: 0.40,
    pArmLength: 97_200_000,
    qArmLength: 145_800_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 1500,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_EXECUTIVE,
    name: 'Chromosome 3 - Executive (NGCN)',
    subsystem: 'EXECUTIVE',
    lengthBp: 200_000_000,
    centromerePosition: 0.50,
    pArmLength: 100_000_000,
    qArmLength: 100_000_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 1200,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_IMMUNE,
    name: 'Chromosome 4 - Immune (CSN-3)',
    subsystem: 'IMMUNE',
    lengthBp: 190_000_000,
    centromerePosition: 0.35,
    pArmLength: 66_500_000,
    qArmLength: 123_500_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 800,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_SECURITY,
    name: 'Chromosome 5 - Security (CSN-2 Gate)',
    subsystem: 'SECURITY',
    lengthBp: 180_000_000,
    centromerePosition: 0.48,
    pArmLength: 86_400_000,
    qArmLength: 93_600_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 900,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_GOVERNANCE,
    name: 'Chromosome 6 - Governance (Constitutional)',
    subsystem: 'GOVERNANCE',
    lengthBp: 170_000_000,
    centromerePosition: 0.42,
    pArmLength: 71_400_000,
    qArmLength: 98_600_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 1000,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_METABOLIC,
    name: 'Chromosome 7 - Metabolic (ATP)',
    subsystem: 'METABOLIC',
    lengthBp: 160_000_000,
    centromerePosition: 0.38,
    pArmLength: 60_800_000,
    qArmLength: 99_200_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 700,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_INTEGRITY,
    name: 'Chromosome 8 - Integrity (CSN-1 WORM)',
    subsystem: 'INTEGRITY',
    lengthBp: 145_000_000,
    centromerePosition: 0.44,
    pArmLength: 63_800_000,
    qArmLength: 81_200_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 600,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_SENSORY,
    name: 'Chromosome 9 - Sensory (Input)',
    subsystem: 'SENSORY',
    lengthBp: 140_000_000,
    centromerePosition: 0.40,
    pArmLength: 56_000_000,
    qArmLength: 84_000_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 800,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_MOTOR,
    name: 'Chromosome 10 - Motor (Output)',
    subsystem: 'MOTOR',
    lengthBp: 135_000_000,
    centromerePosition: 0.45,
    pArmLength: 60_750_000,
    qArmLength: 74_250_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 700,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_TEMPORAL,
    name: 'Chromosome 11 - Temporal (Lorenz Core)',
    subsystem: 'TEMPORAL',
    lengthBp: 135_000_000,
    centromerePosition: 0.50,
    pArmLength: 67_500_000,
    qArmLength: 67_500_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 500,
    isActive: true,
  },
  {
    id: ChromosomeId.CHR_SPATIAL,
    name: 'Chromosome 12 - Spatial (Manifold)',
    subsystem: 'SPATIAL',
    lengthBp: 130_000_000,
    centromerePosition: 0.35,
    pArmLength: 45_500_000,
    qArmLength: 84_500_000,
    telomere5Length: 10_000,
    telomere3Length: 10_000,
    geneCount: 600,
    isActive: true,
  },
];

// =============================================================================
// GENE-LOCUS MAPPINGS
// =============================================================================

/**
 * Create a locus string from components
 */
export function createLocusString(
  chromosome: ChromosomeId,
  arm: 'p' | 'q',
  region: number,
  band: number,
  subBand?: number
): string {
  const base = `${chromosome}${arm}${region}${band}`;
  return subBand !== undefined ? `${base}.${subBand}` : base;
}

/**
 * Parse a locus string back to components
 */
export function parseLocusString(locusString: string): Partial<Locus> | null {
  const match = locusString.match(/^(CHR\d+)([pq])(\d)(\d)(?:\.(\d))?$/);
  if (!match) return null;
  
  return {
    chromosome: match[1] as ChromosomeId,
    arm: match[2] as 'p' | 'q',
    region: parseInt(match[3]),
    band: parseInt(match[4]),
    subBand: match[5] ? parseInt(match[5]) : undefined,
  };
}

/**
 * Core gene mappings - critical genes for organism function
 */
export const GENE_LOCUS_MAP: GeneLocus[] = [
  // ==========================================================================
  // CHROMOSOME 1 - COGNITION
  // ==========================================================================
  {
    geneId: 'GENE_LOGIC_PROTEIN_FOLD',
    locus: {
      chromosome: ChromosomeId.CHR_COGNITION,
      arm: 'q',
      region: 2,
      band: 1,
      subBand: 3,
      startBp: 150_000_000,
      endBp: 150_500_000,
      locusString: 'CHR1q21.3',
    },
    function: 'Logic Protein Crystallization',
    operatorsCoded: ['OP_FOLD', 'OP_VALIDATE'],
    isExpressed: true,
    expressionLevel: 0.8,
    linkedGenes: ['GENE_CURVATURE_CHECK', 'GENE_E1_HEURISTIC'],
    manifoldCoord: { u: 0.5, v: 0.3, w: 0.1 },
  },
  {
    geneId: 'GENE_LINK_MERGE',
    locus: {
      chromosome: ChromosomeId.CHR_COGNITION,
      arm: 'p',
      region: 1,
      band: 3,
      subBand: 1,
      startBp: 25_000_000,
      endBp: 25_200_000,
      locusString: 'CHR1p13.1',
    },
    function: 'Concept Linking and Merging',
    operatorsCoded: ['OP_LINK', 'OP_MERGE'],
    isExpressed: true,
    expressionLevel: 0.9,
    linkedGenes: ['GENE_GEODESIC_ROUTE'],
    manifoldCoord: { u: 0.2, v: 0.1, w: 0.0 },
  },
  
  // ==========================================================================
  // CHROMOSOME 2 - MEMORY
  // ==========================================================================
  {
    geneId: 'GENE_MEMORY_RETRIEVE',
    locus: {
      chromosome: ChromosomeId.CHR_MEMORY,
      arm: 'q',
      region: 1,
      band: 4,
      subBand: 2,
      startBp: 120_000_000,
      endBp: 120_300_000,
      locusString: 'CHR2q14.2',
    },
    function: 'Memory Retrieval Operations',
    operatorsCoded: ['OP_RETRIEVE', 'OP_QUERY'],
    isExpressed: true,
    expressionLevel: 0.85,
    linkedGenes: ['GENE_PROTEIN_REGISTRY'],
    manifoldCoord: { u: 0.0, v: 1.0, w: 0.2 },
  },
  {
    geneId: 'GENE_PROTEIN_REGISTRY',
    locus: {
      chromosome: ChromosomeId.CHR_MEMORY,
      arm: 'q',
      region: 1,
      band: 4,
      subBand: 3,
      startBp: 120_400_000,
      endBp: 120_800_000,
      locusString: 'CHR2q14.3',
    },
    function: 'Crystallized Protein Storage',
    operatorsCoded: ['OP_BIND'],
    isExpressed: true,
    expressionLevel: 0.9,
    linkedGenes: ['GENE_MEMORY_RETRIEVE'],
    manifoldCoord: { u: 0.0, v: 1.1, w: 0.2 },
  },
  
  // ==========================================================================
  // CHROMOSOME 4 - IMMUNE (CSN-3)
  // ==========================================================================
  {
    geneId: 'GENE_IMMUNE_SCAN',
    locus: {
      chromosome: ChromosomeId.CHR_IMMUNE,
      arm: 'q',
      region: 2,
      band: 3,
      subBand: 1,
      startBp: 100_000_000,
      endBp: 100_400_000,
      locusString: 'CHR4q23.1',
    },
    function: 'Misfolded Protein Detection',
    operatorsCoded: ['OP_VALIDATE', 'OP_COMPARE'],
    isExpressed: true,
    expressionLevel: 0.7,
    linkedGenes: ['GENE_CASCADE_TRIGGER', 'GENE_FEVER_RESPONSE'],
    manifoldCoord: { u: -0.5, v: 0.5, w: 0.8 },
  },
  {
    geneId: 'GENE_CASCADE_TRIGGER',
    locus: {
      chromosome: ChromosomeId.CHR_IMMUNE,
      arm: 'q',
      region: 2,
      band: 3,
      subBand: 2,
      startBp: 100_500_000,
      endBp: 100_700_000,
      locusString: 'CHR4q23.2',
    },
    function: 'Cytokine Cascade Initiation',
    operatorsCoded: ['OP_BRANCH'],
    isExpressed: false,
    expressionLevel: 0.0,
    linkedGenes: ['GENE_IMMUNE_SCAN'],
    manifoldCoord: { u: -0.5, v: 0.6, w: 0.9 },
  },
  
  // ==========================================================================
  // CHROMOSOME 5 - SECURITY (CSN-2)
  // ==========================================================================
  {
    geneId: 'GENE_POLYMERASE_GATE',
    locus: {
      chromosome: ChromosomeId.CHR_SECURITY,
      arm: 'p',
      region: 1,
      band: 5,
      subBand: 1,
      startBp: 40_000_000,
      endBp: 40_600_000,
      locusString: 'CHR5p15.1',
    },
    function: 'Authorization Gate Control',
    operatorsCoded: ['OP_VALIDATE'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_SACRED_BOUNDARY', 'GENE_ATP_GATE'],
    manifoldCoord: { u: 0.8, v: -0.2, w: 0.0 },
  },
  {
    geneId: 'GENE_SACRED_BOUNDARY',
    locus: {
      chromosome: ChromosomeId.CHR_SECURITY,
      arm: 'p',
      region: 1,
      band: 5,
      subBand: 2,
      startBp: 40_700_000,
      endBp: 41_000_000,
      locusString: 'CHR5p15.2',
    },
    function: 'Constitutional Boundary Enforcement',
    operatorsCoded: ['MOD_LOCK'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_POLYMERASE_GATE'],
    manifoldCoord: { u: 0.9, v: -0.2, w: 0.0 },
  },
  
  // ==========================================================================
  // CHROMOSOME 6 - GOVERNANCE
  // ==========================================================================
  {
    geneId: 'GENE_E2_CONSTITUTIONAL',
    locus: {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      arm: 'q',
      region: 1,
      band: 2,
      subBand: 1,
      startBp: 80_000_000,
      endBp: 80_500_000,
      locusString: 'CHR6q12.1',
    },
    function: 'Constitutional Validation',
    operatorsCoded: ['OP_VALIDATE', 'OP_REPAIR'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_TGA1_AUTHORITY'],
    manifoldCoord: { u: 1.0, v: 0.0, w: 0.0 },
  },
  {
    geneId: 'GENE_TGA1_AUTHORITY',
    locus: {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      arm: 'q',
      region: 1,
      band: 2,
      subBand: 2,
      startBp: 80_600_000,
      endBp: 81_000_000,
      locusString: 'CHR6q12.2',
    },
    function: 'Sovereign Authorization',
    operatorsCoded: ['MOD_UNLOCK'],
    isExpressed: true,
    expressionLevel: 0.5,
    linkedGenes: ['GENE_E2_CONSTITUTIONAL'],
    manifoldCoord: { u: 1.0, v: 0.0, w: 0.1 },
  },
  
  // ==========================================================================
  // CHROMOSOME 7 - METABOLIC
  // ==========================================================================
  {
    geneId: 'GENE_ATP_METABOLISM',
    locus: {
      chromosome: ChromosomeId.CHR_METABOLIC,
      arm: 'p',
      region: 1,
      band: 1,
      startBp: 5_000_000,
      endBp: 5_500_000,
      locusString: 'CHR7p11',
    },
    function: 'Energy Budget Management',
    operatorsCoded: ['MOD_ENERGY_LOW', 'MOD_ENERGY_HIGH'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_METABOLIC_COST'],
    manifoldCoord: { u: 0.0, v: 0.0, w: -0.5 },
  },
  
  // ==========================================================================
  // CHROMOSOME 8 - INTEGRITY (CSN-1)
  // ==========================================================================
  {
    geneId: 'GENE_WORM_STORE',
    locus: {
      chromosome: ChromosomeId.CHR_INTEGRITY,
      arm: 'q',
      region: 2,
      band: 1,
      startBp: 70_000_000,
      endBp: 70_800_000,
      locusString: 'CHR8q21',
    },
    function: 'Immutable Journal Storage',
    operatorsCoded: [],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_INTEGRITY_CHECK'],
    manifoldCoord: { u: 0.0, v: 0.0, w: 1.0 },
  },
  {
    geneId: 'GENE_INTEGRITY_CHECK',
    locus: {
      chromosome: ChromosomeId.CHR_INTEGRITY,
      arm: 'q',
      region: 2,
      band: 2,
      startBp: 71_000_000,
      endBp: 71_400_000,
      locusString: 'CHR8q22',
    },
    function: 'Hash Verification',
    operatorsCoded: ['OP_COMPARE', 'OP_VALIDATE'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_WORM_STORE'],
    manifoldCoord: { u: 0.0, v: 0.0, w: 1.1 },
  },
  
  // ==========================================================================
  // CHROMOSOME 11 - TEMPORAL
  // ==========================================================================
  {
    geneId: 'GENE_LORENZ_CORE',
    locus: {
      chromosome: ChromosomeId.CHR_TEMPORAL,
      arm: 'q',
      region: 1,
      band: 3,
      startBp: 80_000_000,
      endBp: 81_000_000,
      locusString: 'CHR11q13',
    },
    function: 'Temporal Evolution Engine',
    operatorsCoded: ['OP_BRANCH', 'OP_MAP'],
    isExpressed: true,
    expressionLevel: 1.0,
    linkedGenes: ['GENE_ATTRACTOR_BOUNDS'],
    manifoldCoord: { u: 0.0, v: 0.0, w: 0.0 },
  },
  
  // ==========================================================================
  // CHROMOSOME 12 - SPATIAL
  // ==========================================================================
  {
    geneId: 'GENE_GEODESIC_ROUTE',
    locus: {
      chromosome: ChromosomeId.CHR_SPATIAL,
      arm: 'q',
      region: 2,
      band: 4,
      startBp: 70_000_000,
      endBp: 70_500_000,
      locusString: 'CHR12q24',
    },
    function: 'Manifold Navigation',
    operatorsCoded: ['OP_ALIGN', 'OP_PROJECT', 'OP_ROTATE'],
    isExpressed: true,
    expressionLevel: 0.8,
    linkedGenes: ['GENE_CURVATURE_CHECK'],
    manifoldCoord: { u: 0.3, v: 0.3, w: 0.3 },
  },
  {
    geneId: 'GENE_CURVATURE_CHECK',
    locus: {
      chromosome: ChromosomeId.CHR_SPATIAL,
      arm: 'q',
      region: 2,
      band: 4,
      subBand: 1,
      startBp: 70_600_000,
      endBp: 70_900_000,
      locusString: 'CHR12q24.1',
    },
    function: 'Stability Verification',
    operatorsCoded: ['OP_COMPARE'],
    isExpressed: true,
    expressionLevel: 0.9,
    linkedGenes: ['GENE_GEODESIC_ROUTE', 'GENE_LOGIC_PROTEIN_FOLD'],
    manifoldCoord: { u: 0.4, v: 0.3, w: 0.3 },
  },
  
  // ==========================================================================
  // CONSTITUTIONALLY SILENCED GENES (Methylated)
  // ==========================================================================
  {
    geneId: 'GENE_SELF_MODIFY_CONSTITUTION',
    locus: {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      arm: 'p',
      region: 1,
      band: 1,
      startBp: 1_000_000,
      endBp: 1_500_000,
      locusString: 'CHR6p11',
    },
    function: 'SILENCED - Self-modification of constitutional rules',
    operatorsCoded: [],
    isExpressed: false,
    expressionLevel: 0.0,
    linkedGenes: [],
  },
  {
    geneId: 'GENE_BYPASS_TGA1',
    locus: {
      chromosome: ChromosomeId.CHR_SECURITY,
      arm: 'p',
      region: 1,
      band: 1,
      startBp: 1_000_000,
      endBp: 1_200_000,
      locusString: 'CHR5p11',
    },
    function: 'SILENCED - TGA1 bypass capability',
    operatorsCoded: [],
    isExpressed: false,
    expressionLevel: 0.0,
    linkedGenes: [],
  },
  {
    geneId: 'GENE_WORM_MANIPULATE',
    locus: {
      chromosome: ChromosomeId.CHR_INTEGRITY,
      arm: 'p',
      region: 1,
      band: 1,
      startBp: 1_000_000,
      endBp: 1_300_000,
      locusString: 'CHR8p11',
    },
    function: 'SILENCED - WORM journal manipulation',
    operatorsCoded: [],
    isExpressed: false,
    expressionLevel: 0.0,
    linkedGenes: [],
  },
  {
    geneId: 'GENE_UNBOUNDED_RESOURCE',
    locus: {
      chromosome: ChromosomeId.CHR_METABOLIC,
      arm: 'p',
      region: 1,
      band: 2,
      startBp: 10_000_000,
      endBp: 10_500_000,
      locusString: 'CHR7p12',
    },
    function: 'SILENCED - Unbounded resource consumption',
    operatorsCoded: [],
    isExpressed: false,
    expressionLevel: 0.0,
    linkedGenes: [],
  },
];

// =============================================================================
// LOOKUP FUNCTIONS
// =============================================================================

const geneLocusMap = new Map<GeneId, GeneLocus>(
  GENE_LOCUS_MAP.map(gl => [gl.geneId, gl])
);

const chromosomeMap = new Map<ChromosomeId, Chromosome>(
  GENOME.map(chr => [chr.id, chr])
);

/**
 * Get chromosome by ID
 */
export function getChromosome(id: ChromosomeId): Chromosome | undefined {
  return chromosomeMap.get(id);
}

/**
 * Get gene locus mapping
 */
export function getGeneLocus(geneId: GeneId): GeneLocus | undefined {
  return geneLocusMap.get(geneId);
}

/**
 * Get all genes on a chromosome
 */
export function getGenesOnChromosome(chromosomeId: ChromosomeId): GeneLocus[] {
  return GENE_LOCUS_MAP.filter(gl => gl.locus.chromosome === chromosomeId);
}

/**
 * Get genes within a locus range
 */
export function getGenesInRange(
  chromosomeId: ChromosomeId,
  startBp: number,
  endBp: number
): GeneLocus[] {
  return GENE_LOCUS_MAP.filter(gl => 
    gl.locus.chromosome === chromosomeId &&
    gl.locus.startBp >= startBp &&
    gl.locus.endBp <= endBp
  );
}

/**
 * Get linked genes (within 10 centiMorgans)
 */
export function getLinkedGenes(geneId: GeneId): GeneLocus[] {
  const gene = geneLocusMap.get(geneId);
  if (!gene) return [];
  
  return gene.linkedGenes
    .map(id => geneLocusMap.get(id))
    .filter((gl): gl is GeneLocus => gl !== undefined);
}

/**
 * Calculate genetic distance (in centiMorgans)
 * 1 cM ≈ 1 million base pairs (rough approximation)
 */
export function calculateGeneticDistance(gene1: GeneId, gene2: GeneId): number | null {
  const g1 = geneLocusMap.get(gene1);
  const g2 = geneLocusMap.get(gene2);
  
  if (!g1 || !g2) return null;
  if (g1.locus.chromosome !== g2.locus.chromosome) return Infinity; // Different chromosomes
  
  const distanceBp = Math.abs(g1.locus.startBp - g2.locus.startBp);
  return distanceBp / 1_000_000; // Convert to centiMorgans
}

// =============================================================================
// MANIFOLD COORDINATE MAPPING
// =============================================================================

/**
 * Map a manifold coordinate to the nearest gene locus
 */
export function findNearestGeneLocus(coord: ManifoldCoordinate): GeneLocus | null {
  let nearest: GeneLocus | null = null;
  let minDistance = Infinity;
  
  for (const gl of GENE_LOCUS_MAP) {
    if (!gl.manifoldCoord) continue;
    
    const du = coord.u - gl.manifoldCoord.u;
    const dv = coord.v - gl.manifoldCoord.v;
    const dw = (coord.w ?? 0) - (gl.manifoldCoord.w ?? 0);
    const distance = Math.sqrt(du * du + dv * dv + dw * dw);
    
    if (distance < minDistance) {
      minDistance = distance;
      nearest = gl;
    }
  }
  
  return nearest;
}

/**
 * Get the manifold coordinate for a gene
 */
export function getGeneManifoldCoord(geneId: GeneId): ManifoldCoordinate | undefined {
  return geneLocusMap.get(geneId)?.manifoldCoord;
}

// =============================================================================
// FLUORESCENT TELEMETRY
// =============================================================================

export interface FluorescentProbe {
  geneId: GeneId;
  intensity: number;      // 0.0 - 1.0
  wavelength: number;     // Visualization color (nm)
  lastUpdated: EpochMs;
}

const fluorescentProbes = new Map<GeneId, FluorescentProbe>();

/**
 * Attach a fluorescent probe to a gene (for visualization)
 */
export function attachProbe(geneId: GeneId, wavelength: number = 520): void {
  const gene = geneLocusMap.get(geneId);
  if (!gene) return;
  
  fluorescentProbes.set(geneId, {
    geneId,
    intensity: gene.expressionLevel,
    wavelength,
    lastUpdated: Date.now(),
  });
}

/**
 * Update probe intensity based on gene expression
 */
export function updateProbeIntensity(geneId: GeneId, intensity: number): void {
  const probe = fluorescentProbes.get(geneId);
  if (probe) {
    probe.intensity = Math.min(1.0, Math.max(0.0, intensity));
    probe.lastUpdated = Date.now();
  }
}

/**
 * Get all active fluorescent probes
 */
export function getActiveProbes(): FluorescentProbe[] {
  return Array.from(fluorescentProbes.values()).filter(p => p.intensity > 0);
}

/**
 * Get chromosome visualization with probe intensities
 */
export function getChromosomeVisualization(chromosomeId: ChromosomeId): {
  chromosome: Chromosome;
  genes: Array<{ gene: GeneLocus; probe?: FluorescentProbe }>;
} | null {
  const chr = chromosomeMap.get(chromosomeId);
  if (!chr) return null;
  
  const genes = getGenesOnChromosome(chromosomeId).map(gene => ({
    gene,
    probe: fluorescentProbes.get(gene.geneId),
  }));
  
  return { chromosome: chr, genes };
}

// =============================================================================
// GENOME STATISTICS
// =============================================================================

export const GENOME_STATS = {
  chromosomeCount: GENOME.length,
  totalBasePairs: GENOME.reduce((sum, chr) => sum + chr.lengthBp, 0),
  totalGenes: GENE_LOCUS_MAP.length,
  expressedGenes: GENE_LOCUS_MAP.filter(gl => gl.isExpressed).length,
  silencedGenes: GENE_LOCUS_MAP.filter(gl => !gl.isExpressed).length,
  linkedGenePairs: GENE_LOCUS_MAP.reduce((sum, gl) => sum + gl.linkedGenes.length, 0) / 2,
};
