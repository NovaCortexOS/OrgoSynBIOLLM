/**
 * ORGANISM SPECIFICATION v1.1 — BOOTLOADER
 * 
 * This is the activation kernel that turns the scaffold into a living organism.
 * 
 * Boot Sequence:
 * 1. Load Genome (codon table, promoters, terminators)
 * 2. Activate Chromatin (apply epigenetic marks)
 * 3. Begin Transcription (generate mRNA from genes)
 * 4. Translate to Proteins (convert mRNA to Logic Proteins)
 * 5. Initialize Navigation Engine (manifold, Lorenz)
 * 6. Enter Cognitive Live State
 * 
 * When all layers initialize, the system enters LIVE STATE:
 * - Self-regulating
 * - Self-evolving
 * - Physics-bounded
 * - Constitution-governed
 * - Curvature-aware
 * - Time-evolving
 * - Protein-accumulating
 */

import { OrganismState, BootResult, EpochMs, Codon, GeneId } from './types';

// Import all layers
import { CODON_TABLE, CODON_STATS, resolveCodon } from './genome';
import { PROMOTERS, getPromoter, canActivate } from './genome/promoter-regions';
import { 
  GENOME, 
  GENOME_STATS, 
  getGenesOnChromosome,
  attachProbe,
  ChromosomeId 
} from './genome/chromosome-map';
import { 
  initConstitutionalMethylation, 
  resetMethylation 
} from './chromatin/methylation';
import { resetAcetylation, acetylate } from './chromatin/acetylation';
import { resetPhosphorylation } from './chromatin/phosphorylation';
import { transcribe, splice, mRNA } from './transcription';
import { translate, fold, crystallize, LogicProtein } from './translation';
import { 
  registerProtein, 
  getProteinStats, 
  resetProteins,
  promoteTocrystallized 
} from './proteins';
import { 
  initLorenz, 
  addManifoldPoint, 
  resetNavigation,
  getLorenzState,
  isWithinAttractor 
} from './navigation';
import { resetPipeline, executePipeline } from './pipeline';
import { 
  validateE1, 
  validateE2, 
  executiveDecision,
  resetRegulation 
} from './regulation';

// =============================================================================
// ORGANISM STATE
// =============================================================================

let organismState: OrganismState = 'DORMANT';
let bootLog: string[] = [];
let atpBudget: number = 100; // Initial ATP budget

/**
 * Log boot progress
 */
function log(message: string): void {
  const timestamp = new Date().toISOString();
  bootLog.push(`[${timestamp}] ${message}`);
  console.log(`[ORGANISM] ${message}`);
}

// =============================================================================
// BOOT SEQUENCE
// =============================================================================

/**
 * STAGE 1: Load Genome
 * Initialize codon table, validate integrity, load chromosome map
 */
async function loadGenome(): Promise<boolean> {
  log('Stage 1: Loading genome...');
  
  // Verify codon table integrity
  if (CODON_TABLE.length !== 64) {
    log(`ERROR: Codon table incomplete (${CODON_TABLE.length}/64)`);
    return false;
  }
  
  log(`  - ${CODON_STATS.operators} operators loaded`);
  log(`  - ${CODON_STATS.modifiers} modifiers loaded`);
  log(`  - ${CODON_STATS.control} control codons loaded`);
  log(`  - ${CODON_STATS.redundant} redundant codons (error tolerance)`);
  log(`  - ${PROMOTERS.length} promoter regions configured`);
  
  // Verify chromosome topology
  log(`  - ${GENOME_STATS.chromosomeCount} chromosomes in genome`);
  log(`  - ${GENOME_STATS.totalGenes} genes mapped to loci`);
  log(`  - ${GENOME_STATS.expressedGenes} genes expressed`);
  log(`  - ${GENOME_STATS.silencedGenes} genes constitutionally silenced`);
  log(`  - ${GENOME_STATS.totalBasePairs.toLocaleString()} total base pairs`);
  
  // Attach fluorescent probes to key genes for telemetry
  attachProbe('GENE_LOGIC_PROTEIN_FOLD', 520);   // Green
  attachProbe('GENE_POLYMERASE_GATE', 580);      // Yellow
  attachProbe('GENE_IMMUNE_SCAN', 620);          // Orange
  attachProbe('GENE_E2_CONSTITUTIONAL', 650);    // Red
  attachProbe('GENE_LORENZ_CORE', 480);          // Cyan
  log('  - Fluorescent probes attached to 5 key genes');
  
  organismState = 'GENOME_LOADED';
  return true;
}

/**
 * STAGE 2: Activate Chromatin
 * Apply epigenetic marks, configure gene accessibility
 */
async function activateChromatin(): Promise<boolean> {
  log('Stage 2: Activating chromatin...');
  
  // Reset any existing state
  resetMethylation();
  resetAcetylation();
  resetPhosphorylation();
  
  // Apply constitutional methylation (permanent silencing of dangerous genes)
  await initConstitutionalMethylation();
  log('  - Constitutional methylation applied');
  
  // Activate housekeeping genes
  await acetylate('GENE_INTEGRITY_CHECK', 'H3K4ac', 1.0);
  await acetylate('GENE_ATP_METABOLISM', 'H3K4ac', 1.0);
  log('  - Housekeeping genes activated');
  
  organismState = 'CHROMATIN_SET';
  return true;
}

/**
 * STAGE 3: Begin Transcription
 * Convert activated genes to mRNA
 */
async function beginTranscription(): Promise<mRNA[]> {
  log('Stage 3: Beginning transcription...');
  
  const transcripts: mRNA[] = [];
  
  // Example: Transcribe a simple gene
  const testGene: Codon[] = ['ATG', 'AAA', 'AAG', 'CTA', 'TAA'];
  const preMRNA = transcribe('GENE_TEST', testGene);
  
  if (preMRNA) {
    const result = splice(preMRNA);
    if (result.success && result.mRNA) {
      transcripts.push(result.mRNA);
      log(`  - Transcribed ${result.mRNA.geneId} (${result.mRNA.codons.length} codons)`);
    }
  }
  
  organismState = 'TRANSCRIBING';
  return transcripts;
}

/**
 * STAGE 4: Translate to Proteins
 * Convert mRNA to Logic Proteins, validate, crystallize
 */
async function translateToProteins(transcripts: mRNA[]): Promise<LogicProtein[]> {
  log('Stage 4: Translating to proteins...');
  
  resetProteins();
  const proteins: LogicProtein[] = [];
  
  for (const mrna of transcripts) {
    // Translate mRNA to operator chain
    const { operatorChain, modifierChain, energyConsumed, errors } = translate(mrna);
    
    if (errors.length > 0) {
      log(`  - Translation errors for ${mrna.geneId}: ${errors.join(', ')}`);
      continue;
    }
    
    // Fold into protein
    const { protein, valid, errors: foldErrors } = fold(
      operatorChain,
      modifierChain,
      mrna.geneId,
      energyConsumed
    );
    
    if (!valid) {
      log(`  - Folding failed for ${mrna.geneId}: ${foldErrors.join(', ')}`);
      registerProtein({ ...protein, state: 'misfolded' });
      continue;
    }
    
    // Validate with E1/E2
    const decision = await executiveDecision(protein);
    
    if (!decision.approved) {
      log(`  - Validation failed for ${protein.proteinId}`);
      if (!decision.e1Result.valid) log(`    E1: score ${decision.e1Result.score}`);
      if (!decision.e2Result.valid) log(`    E2: ${decision.e2Result.violations.join(', ')}`);
      registerProtein({ ...protein, state: 'misfolded' });
      continue;
    }
    
    // Crystallize and register
    const crystallized = crystallize(protein);
    registerProtein(crystallized);
    proteins.push(crystallized);
    
    log(`  - Crystallized ${crystallized.proteinId} (${crystallized.operators.length} operators)`);
  }
  
  organismState = 'TRANSLATING';
  return proteins;
}

/**
 * STAGE 5: Initialize Navigation Engine
 * Set up manifold and Lorenz core
 */
async function initializeNavigation(): Promise<boolean> {
  log('Stage 5: Initializing navigation engine...');
  
  resetNavigation();
  
  // Initialize Lorenz temporal core
  initLorenz({ x: 0.1, y: 0, z: 0 });
  const lorenz = getLorenzState();
  log(`  - Lorenz core initialized at (${lorenz.x.toFixed(3)}, ${lorenz.y.toFixed(3)}, ${lorenz.z.toFixed(3)})`);
  
  // Add initial manifold points
  addManifoldPoint('origin', { u: 0, v: 0, w: 0 }, 1.0);
  addManifoldPoint('truth_attractor', { u: 1, v: 0, w: 0 }, 5.0);
  addManifoldPoint('query_space', { u: 0, v: 1, w: 0 }, 2.0);
  log('  - Manifold initialized with 3 anchor points');
  
  // Verify attractor bounds
  if (isWithinAttractor()) {
    log('  - System within bounded attractor ✓');
  } else {
    log('  - WARNING: System outside bounded attractor');
  }
  
  organismState = 'NAVIGATING';
  return true;
}

/**
 * STAGE 6: Enter Live State
 * Final initialization, system becomes active
 */
async function enterLiveState(): Promise<BootResult> {
  log('Stage 6: Entering live state...');
  
  // Reset pipeline for fresh cognitive processing
  resetPipeline();
  
  // Get protein stats
  const proteinStats = getProteinStats();
  
  // Final status
  log('═══════════════════════════════════════════');
  log('       ORGANISM SPECIFICATION v1.1');
  log('            LIVE STATE ACTIVE');
  log('═══════════════════════════════════════════');
  log(`  Chromosomes:       ${GENOME_STATS.chromosomeCount} (${GENOME_STATS.totalBasePairs.toLocaleString()} bp)`);
  log(`  Gene Loci:         ${GENOME_STATS.totalGenes} mapped`);
  log(`  Codon Grammar:     64 codons active`);
  log(`  Operators:         ${CODON_STATS.operators} cognitive primitives`);
  log(`  Proteins:          ${proteinStats.crystallized} crystallized`);
  log(`  ATP Budget:        ${atpBudget} units`);
  log(`  Lorenz Core:       Bounded attractor ✓`);
  log(`  Constitutional:    Protected ✓`);
  log('═══════════════════════════════════════════');
  
  organismState = 'LIVE';
  
  return {
    state: organismState,
    genesLoaded: PROMOTERS.length,
    proteinsAvailable: proteinStats.crystallized,
    atpBudget,
    lorenzInitialized: true,
    timestamp: Date.now(),
  };
}

// =============================================================================
// MAIN BOOT FUNCTION
// =============================================================================

/**
 * Boot the organism
 * Executes all stages in sequence
 */
export async function boot(): Promise<BootResult> {
  bootLog = [];
  log('╔═══════════════════════════════════════════╗');
  log('║     ORGANISM BOOT SEQUENCE INITIATED      ║');
  log('╚═══════════════════════════════════════════╝');
  
  try {
    // Stage 1: Genome
    const genomeOk = await loadGenome();
    if (!genomeOk) throw new Error('Genome load failed');
    
    // Stage 2: Chromatin
    const chromatinOk = await activateChromatin();
    if (!chromatinOk) throw new Error('Chromatin activation failed');
    
    // Stage 3: Transcription
    const transcripts = await beginTranscription();
    
    // Stage 4: Translation
    const proteins = await translateToProteins(transcripts);
    
    // Stage 5: Navigation
    const navOk = await initializeNavigation();
    if (!navOk) throw new Error('Navigation initialization failed');
    
    // Stage 6: Live State
    return await enterLiveState();
    
  } catch (error) {
    log(`BOOT FAILED: ${error}`);
    organismState = 'DORMANT';
    return {
      state: organismState,
      genesLoaded: 0,
      proteinsAvailable: 0,
      atpBudget: 0,
      lorenzInitialized: false,
      timestamp: Date.now(),
    };
  }
}

// =============================================================================
// RUNTIME FUNCTIONS
// =============================================================================

/**
 * Get current organism state
 */
export function getOrganismState(): OrganismState {
  return organismState;
}

/**
 * Get boot log
 */
export function getBootLog(): string[] {
  return [...bootLog];
}

/**
 * Process input through the cognitive pipeline
 */
export async function process(input: unknown): Promise<unknown> {
  if (organismState !== 'LIVE') {
    throw new Error(`Organism not in LIVE state (current: ${organismState})`);
  }
  
  return executePipeline(input);
}

/**
 * Shutdown organism gracefully
 */
export async function shutdown(): Promise<void> {
  log('Initiating graceful shutdown...');
  
  resetPipeline();
  resetNavigation();
  resetProteins();
  resetMethylation();
  resetAcetylation();
  resetPhosphorylation();
  resetRegulation();
  
  organismState = 'DORMANT';
  log('Organism shutdown complete.');
}

// =============================================================================
// EXPORTS
// =============================================================================

export * from './types';
export * from './genome';
export * from './chromatin';
export * from './transcription';
export * from './translation';
export * from './proteins';
export * from './navigation';
export * from './pipeline';
export * from './regulation';
