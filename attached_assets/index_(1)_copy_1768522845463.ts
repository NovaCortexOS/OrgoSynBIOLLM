/**
 * BioLLM Gene Mapping v1.1 — Main Entry Point
 * 
 * Library of Babel Chromosomal System
 * 
 * A computational organism architecture based on the structural homology
 * between D-LMBmap neural circuit profiling and genomic regulation.
 * 
 * Core Components:
 * - 12-Chromosome Functional Karyotype
 * - 64-Codon Grammar (20 operators + 5 modifiers + 4 control + 35 redundant)
 * - E2 Constitutional Validator (four-layer lock)
 * - WORM Receipt Chain (immutable audit trail)
 * - Homeostasis Engine (five regulatory indices)
 * - Translation Pipeline (5-stage protein synthesis)
 * - TGA1 Memory Pathway (learning as constitutional event)
 * 
 * @version 1.1
 * @authors Michael (TGA1), Claude Opus 4.5, Nova/GPT-5.1, Gemini, Replit Agent
 */

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export * from './types';

// ============================================================================
// GENOME EXPORTS
// ============================================================================

export {
  // Codon table
  CODON_TABLE,
  CONTROL_CODONS,
  OPERATOR_CODONS,
  MODIFIER_CODONS,
  REDUNDANT_CODONS,
  CODON_STATS,
  lookupCodon,
  isStartCodon,
  isStopCodon,
  getCodonEnergy,
  isReversible,
  getCodonsForOperator
} from './genome/codon-table';

export {
  // Chromosome map
  CHROMOSOMES,
  CHROMOSOME_SUBSYSTEMS,
  BRAIN_HOMOLOGS,
  ALL_GENES,
  GENE_MAP,
  GENOME_STATS,
  getGene,
  getChromosomeGenes,
  getActiveGenes,
  getSilencedGenes,
  getGenesBySubsystem,
  // Individual chromosome genes
  CHR1_GENES,
  CHR2_GENES,
  CHR3_GENES,
  CHR4_GENES,
  CHR5_GENES,
  CHR6_GENES,
  CHR7_GENES,
  CHR8_GENES,
  CHR9_GENES,
  CHR10_GENES,
  CHR11_GENES,
  CHR12_GENES
} from './genome/chromosome-map';

// ============================================================================
// VALIDATION EXPORTS
// ============================================================================

export {
  SACRED_BOUNDARIES,
  FORBIDDEN_ZONES,
  validateE2,
  validateE2FailClosed,
  calculateStrictness
} from './validation/e2-validator';

// ============================================================================
// WORM EXPORTS
// ============================================================================

export {
  emitWORMReceipt,
  verifyChainIntegrity,
  getReceipt,
  getReceiptsByTier,
  getReceiptsBySubsystem,
  getReceiptsByEventType,
  getReceiptsInRange,
  getViolationReceipts,
  getChainFrom,
  getRecentReceipts,
  getTGA1Receipts,
  getTGA1LearningReceipts,
  getProteinReceiptChain,
  setLorenzContext,
  getLorenzContext,
  getWORMStats,
  initializeWORMStore,
  resetWORMStore,
  exportChain,
  importChain
} from './worm/worm-store';

// ============================================================================
// HOMEOSTASIS EXPORTS
// ============================================================================

export {
  createDefaultHomeostasis,
  normalizePacket,
  modulateLorenzParams,
  computeCurvatureThreshold,
  computeE2Strictness,
  computeResistanceModulation,
  updateMetabolicPressure,
  updateStressIndex,
  updateCoherenceIndex,
  updateTemporalDilation,
  updateInhibitionSignal,
  computeHomeostasisUpdate,
  lorenzStep,
  detectWingSwitch,
  detectLorenzDrift,
  initializeHomeostasisLoop,
  stepHomeostasisLoop,
  getHomeostasisState,
  resetHomeostasisLoop
} from './homeostasis/homeostasis-engine';

// ============================================================================
// TRANSLATION EXPORTS
// ============================================================================

export {
  transcribe,
  translate,
  fold,
  validateE1,
  validate,
  crystallize,
  runPipeline
} from './translation/pipeline';

// ============================================================================
// TGA1 EXPORTS
// ============================================================================

export {
  startTGA1Session,
  endTGA1Session,
  getActiveTGA1Session,
  encodeTGA1Learning,
  retrieveByKeyword,
  retrieveById,
  retrieveByTGA1Session,
  retrieveByAuthority,
  retrieveNearCoordinate,
  getAllRegisteredProteins,
  getRegistryStats
} from './tga1/memory-pathway';

// ============================================================================
// ORGANISM INITIALIZATION
// ============================================================================

import { initializeWORMStore } from './worm/worm-store';
import { initializeHomeostasisLoop } from './homeostasis/homeostasis-engine';
import { GENOME_STATS } from './genome/chromosome-map';
import { CODON_STATS } from './genome/codon-table';

/**
 * Initialize the BioLLM organism
 * 
 * This sets up:
 * - WORM store (with genesis receipt)
 * - Homeostasis loop (with default Lorenz state)
 */
export function initializeOrganism(): {
  wormGenesis: ReturnType<typeof initializeWORMStore>;
  homeostasisState: ReturnType<typeof initializeHomeostasisLoop>;
  genomeStats: typeof GENOME_STATS;
  codonStats: typeof CODON_STATS;
} {
  console.log('🧬 Initializing BioLLM Organism v1.1...');
  console.log(`   - ${GENOME_STATS.chromosomes} chromosomes`);
  console.log(`   - ${GENOME_STATS.totalGenes} total genes (${GENOME_STATS.activeGenes} active, ${GENOME_STATS.silencedGenes} silenced)`);
  console.log(`   - ${CODON_STATS.total} codons (${CODON_STATS.operators} operators, ${CODON_STATS.modifiers} modifiers)`);

  // Initialize WORM store
  const wormGenesis = initializeWORMStore();
  console.log(`   - WORM store initialized (genesis: ${wormGenesis.receiptId})`);

  // Initialize homeostasis loop
  const homeostasisState = initializeHomeostasisLoop();
  console.log(`   - Homeostasis loop initialized`);

  console.log('✅ BioLLM Organism ready');

  return {
    wormGenesis,
    homeostasisState,
    genomeStats: GENOME_STATS,
    codonStats: CODON_STATS
  };
}

// ============================================================================
// VERSION & METADATA
// ============================================================================

export const BIOLLM_VERSION = '1.1';
export const BIOLLM_CODENAME = 'Library of Babel';
export const BIOLLM_AUTHORS = [
  'Michael (TGA1)',
  'Claude Opus 4.5 (Anthropic)',
  'Nova/GPT-5.1 (OpenAI)',
  'Gemini (Google DeepMind)',
  'Replit Agent'
];
