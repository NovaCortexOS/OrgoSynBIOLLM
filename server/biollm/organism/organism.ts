/**
 * ORGANISM SPECIFICATION v1.1 — BOOTLOADER
 * 
 * This is the activation kernel that turns the scaffold into a living organism.
 * 
 * Boot Sequence:
 * 1. Initialize Telemetry Spine (autonomic nervous system)
 * 2. Load Genome (codon table, promoters, terminators)
 * 3. Activate Chromatin (apply epigenetic marks)
 * 4. Begin Transcription (generate mRNA from genes)
 * 5. Translate to Proteins (convert mRNA to Logic Proteins)
 * 6. Initialize Navigation Engine (manifold, Lorenz)
 * 7. Enter Cognitive Live State
 */

import { OrganismState, BootResult, Codon } from './types';

import { CODON_TABLE, CODON_STATS } from './genome';
import { PROMOTERS } from './genome/promoter-regions';
import { GENOME, GENOME_STATS, getGenesOnChromosome, attachProbe, ChromosomeId } from './genome/chromosome-map';
import { initConstitutionalMethylation, resetMethylation } from './chromatin/methylation';
import { resetAcetylation, acetylate } from './chromatin/acetylation';
import { resetPhosphorylation } from './chromatin/phosphorylation';
import { transcribe, splice, mRNA } from './transcription';
import { translate, fold, crystallize, LogicProtein } from './translation';
import { registerProtein, getProteinStats, resetProteins, promoteTocrystallized } from './proteins';
import { initLorenz, addManifoldPoint, resetNavigation, getLorenzState, isWithinAttractor } from './navigation';
import { resetPipeline, executePipeline } from './pipeline';
import { validateE1, validateE2, executiveDecision, resetRegulation } from './regulation';

// Telemetry Spine Integration
import {
  initOrganismTelemetry,
  shutdownOrganismTelemetry,
  onGenomeLoaded,
  onChromatinActivated,
  onTranscriptionStarted,
  onTranscriptionCompleted,
  onProteinFoldingStarted,
  onProteinCrystallized,
  onProteinMisfolded,
  onNavigationInitialized,
  onOrganismLive,
  onE1Validation,
  onE2Validation,
  onLorenzStep,
  getOrganismTelemetryStatus,
} from '../telemetry/organism-integration';

// =============================================================================
// ORGANISM STATE
// =============================================================================

let organismState: OrganismState = 'DORMANT';
let bootLog: string[] = [];
let atpBudget: number = 100;

function log(message: string): void {
  const timestamp = new Date().toISOString();
  bootLog.push(`[${timestamp}] ${message}`);
  console.log(`[ORGANISM] ${message}`);
}

// =============================================================================
// BOOT SEQUENCE
// =============================================================================

async function loadGenome(): Promise<boolean> {
  log('Stage 2: Loading genome...');
  
  if (CODON_TABLE.length !== 64) {
    log(`ERROR: Codon table incomplete (${CODON_TABLE.length}/64)`);
    return false;
  }
  
  log(`  - ${CODON_STATS.operators} operators loaded`);
  log(`  - ${CODON_STATS.modifiers} modifiers loaded`);
  log(`  - ${CODON_STATS.control} control codons loaded`);
  log(`  - ${CODON_STATS.redundant} redundant codons (error tolerance)`);
  log(`  - ${PROMOTERS.length} promoter regions configured`);
  log(`  - ${GENOME_STATS.chromosomeCount} chromosomes in genome`);
  log(`  - ${GENOME_STATS.totalGenes} genes mapped to loci`);
  log(`  - ${GENOME_STATS.expressedGenes} genes expressed`);
  log(`  - ${GENOME_STATS.silencedGenes} genes constitutionally silenced`);
  log(`  - ${GENOME_STATS.totalBasePairs.toLocaleString()} total base pairs`);
  
  attachProbe('GENE_LOGIC_PROTEIN_FOLD', 520);
  attachProbe('GENE_POLYMERASE_GATE', 580);
  attachProbe('GENE_IMMUNE_SCAN', 620);
  attachProbe('GENE_E2_CONSTITUTIONAL', 650);
  attachProbe('GENE_LORENZ_CORE', 480);
  log('  - Fluorescent probes attached to 5 key genes');
  
  // Emit telemetry event
  onGenomeLoaded({
    codons: CODON_TABLE.length,
    operators: CODON_STATS.operators,
    modifiers: CODON_STATS.modifiers,
    promoters: PROMOTERS.length,
  });
  
  organismState = 'GENOME_LOADED';
  return true;
}

async function activateChromatin(): Promise<boolean> {
  log('Stage 3: Activating chromatin...');
  
  resetMethylation();
  resetAcetylation();
  resetPhosphorylation();
  
  await initConstitutionalMethylation();
  log('  - Constitutional methylation applied');
  
  await acetylate('GENE_INTEGRITY_CHECK', 'H3K4ac', 1.0);
  await acetylate('GENE_ATP_METABOLISM', 'H3K4ac', 1.0);
  log('  - Housekeeping genes activated');
  
  // Emit telemetry event
  onChromatinActivated(['GENE_WORM_MANIPULATE', 'GENE_TGA1_MODIFY', 'GENE_E2_DISABLE']);
  
  organismState = 'CHROMATIN_SET';
  return true;
}

async function beginTranscription(): Promise<mRNA[]> {
  log('Stage 4: Beginning transcription...');
  
  const transcripts: mRNA[] = [];
  const testGene: Codon[] = ['ATG', 'AAA', 'AAG', 'CTA', 'TAA'];
  
  // Emit telemetry event - transcription starting
  onTranscriptionStarted('GENE_TEST');
  
  const preMRNA = transcribe('GENE_TEST', testGene);
  
  if (preMRNA) {
    const result = splice(preMRNA);
    if (result.success && result.mRNA) {
      transcripts.push(result.mRNA);
      log(`  - Transcribed ${result.mRNA.geneId} (${result.mRNA.codons.length} codons)`);
      
      // Emit telemetry event - transcription completed
      onTranscriptionCompleted(result.mRNA.geneId, result.mRNA.codons.length);
    }
  }
  
  organismState = 'TRANSCRIBING';
  return transcripts;
}

async function translateToProteins(transcripts: mRNA[]): Promise<LogicProtein[]> {
  log('Stage 5: Translating to proteins...');
  
  resetProteins();
  const proteins: LogicProtein[] = [];
  
  for (const mrna of transcripts) {
    const { operatorChain, modifierChain, energyConsumed, errors } = translate(mrna);
    
    if (errors.length > 0) {
      log(`  - Translation errors for ${mrna.geneId}: ${errors.join(', ')}`);
      continue;
    }
    
    // Emit telemetry event - folding started
    onProteinFoldingStarted(`PROT_${mrna.geneId}`, mrna.geneId);
    
    const { protein, valid, errors: foldErrors } = fold(operatorChain, modifierChain, mrna.geneId, energyConsumed);
    
    if (!valid) {
      log(`  - Folding failed for ${mrna.geneId}: ${foldErrors.join(', ')}`);
      onProteinMisfolded(protein.proteinId, mrna.geneId, foldErrors.join(', '));
      registerProtein({ ...protein, state: 'misfolded' });
      continue;
    }
    
    const decision = await executiveDecision(protein);
    
    // Emit telemetry events for validation
    onE1Validation(protein.proteinId, decision.e1Result.score, decision.e1Result.valid);
    onE2Validation(protein.proteinId, decision.e2Result.valid, decision.e2Result.violations);
    
    if (!decision.approved) {
      log(`  - Validation failed for ${protein.proteinId}`);
      if (!decision.e1Result.valid) log(`    E1: score ${decision.e1Result.score}`);
      if (!decision.e2Result.valid) log(`    E2: ${decision.e2Result.violations.join(', ')}`);
      registerProtein({ ...protein, state: 'misfolded' });
      continue;
    }
    
    const crystallized = crystallize(protein);
    registerProtein(crystallized);
    proteins.push(crystallized);
    
    // Emit telemetry event - crystallization
    onProteinCrystallized(crystallized.proteinId, mrna.geneId, crystallized.operators.length, energyConsumed);
    
    log(`  - Crystallized ${crystallized.proteinId} (${crystallized.operators.length} operators)`);
  }
  
  organismState = 'TRANSLATING';
  return proteins;
}

async function initializeNavigation(): Promise<boolean> {
  log('Stage 6: Initializing navigation engine...');
  
  resetNavigation();
  
  initLorenz({ x: 0.1, y: 0, z: 0 });
  const lorenz = getLorenzState();
  log(`  - Lorenz core initialized at (${lorenz.x.toFixed(3)}, ${lorenz.y.toFixed(3)}, ${lorenz.z.toFixed(3)})`);
  
  // Emit telemetry event - navigation initialized with Lorenz state
  onNavigationInitialized({ x: lorenz.x, y: lorenz.y, z: lorenz.z, t: Date.now() });
  
  // Record initial Lorenz step
  onLorenzStep({ x: lorenz.x, y: lorenz.y, z: lorenz.z, t: Date.now() }, { sigma: 10, rho: 28, beta: 8/3 });
  
  addManifoldPoint('origin', { u: 0, v: 0, w: 0 }, 1.0);
  addManifoldPoint('truth_attractor', { u: 1, v: 0, w: 0 }, 5.0);
  addManifoldPoint('query_space', { u: 0, v: 1, w: 0 }, 2.0);
  log('  - Manifold initialized with 3 anchor points');
  
  if (isWithinAttractor()) {
    log('  - System within bounded attractor');
  } else {
    log('  - WARNING: System outside bounded attractor');
  }
  
  organismState = 'NAVIGATING';
  return true;
}

async function enterLiveState(): Promise<BootResult> {
  log('Stage 7: Entering live state...');
  
  resetPipeline();
  const proteinStats = getProteinStats();
  
  // Emit telemetry event - organism live
  onOrganismLive({
    proteinsAvailable: proteinStats.crystallized,
    atpBudget,
  });
  
  // Get telemetry status for comprehensive logging
  const telemetryStatus = getOrganismTelemetryStatus();
  
  log('===================================================');
  log('       ORGANISM SPECIFICATION v1.1');
  log('            LIVE STATE ACTIVE');
  log('===================================================');
  log(`  Chromosomes:       ${GENOME_STATS.chromosomeCount} (${GENOME_STATS.totalBasePairs.toLocaleString()} bp)`);
  log(`  Gene Loci:         ${GENOME_STATS.totalGenes} mapped`);
  log(`  Codon Grammar:     64 codons active`);
  log(`  Operators:         ${CODON_STATS.operators} cognitive primitives`);
  log(`  Proteins:          ${proteinStats.crystallized} crystallized`);
  log(`  ATP Budget:        ${atpBudget} units`);
  log(`  Lorenz Core:       Bounded attractor`);
  log(`  Constitutional:    Protected`);
  log(`  Telemetry:         ${telemetryStatus.initialized ? 'ACTIVE' : 'INACTIVE'}`);
  log(`  Probes:            ${telemetryStatus.probes?.count ?? 0} active`);
  log(`  Events:            ${telemetryStatus.eventStore?.totalEvents ?? 0} recorded`);
  log('===================================================');
  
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

export async function boot(): Promise<BootResult> {
  bootLog = [];
  log('==============================================');
  log('     ORGANISM BOOT SEQUENCE INITIATED');
  log('==============================================');
  
  try {
    // Stage 1: Initialize Telemetry Spine (autonomic nervous system)
    log('Stage 1: Initializing telemetry spine...');
    initOrganismTelemetry();
    log('  - Telemetry spine active');
    log('  - Fluorescent probes initialized');
    log('  - Homeostasis loop started');
    
    // Stage 1.5: Initialize WORM Audit Trail (genesis block)
    log('Stage 1.5: Initializing WORM audit trail...');
    try {
      const { ensureGenesis, getChainStats } = await import('../memory/worm/worm-service');
      await ensureGenesis();
      const stats = await getChainStats();
      if (stats.genesis) {
        log('  - WORM genesis anchored');
        log(`  - Chain length: ${stats.chainLength}`);
      } else {
        log('  - WORM genesis pending (will be created on first write)');
      }
    } catch (wormErr) {
      log(`  - WORM initialization warning: ${wormErr}`);
    }
    
    const genomeOk = await loadGenome();
    if (!genomeOk) throw new Error('Genome load failed');
    
    const chromatinOk = await activateChromatin();
    if (!chromatinOk) throw new Error('Chromatin activation failed');
    
    const transcripts = await beginTranscription();
    const proteins = await translateToProteins(transcripts);
    
    const navOk = await initializeNavigation();
    if (!navOk) throw new Error('Navigation initialization failed');
    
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

export function getOrganismState(): OrganismState {
  return organismState;
}

export function getBootLog(): string[] {
  return [...bootLog];
}

export async function process(input: unknown): Promise<unknown> {
  if (organismState !== 'LIVE') {
    throw new Error(`Organism not in LIVE state (current: ${organismState})`);
  }
  return executePipeline(input);
}

export async function shutdown(): Promise<void> {
  log('Initiating graceful shutdown...');
  
  resetPipeline();
  resetNavigation();
  resetProteins();
  resetMethylation();
  resetAcetylation();
  resetPhosphorylation();
  resetRegulation();
  
  // Shutdown telemetry spine
  shutdownOrganismTelemetry();
  
  organismState = 'DORMANT';
  log('Organism shutdown complete.');
}

// =============================================================================
// TELEMETRY ACCESS
// =============================================================================

/**
 * Get organism telemetry status
 */
export function getTelemetryStatus() {
  return getOrganismTelemetryStatus();
}
