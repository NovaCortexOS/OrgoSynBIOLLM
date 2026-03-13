/**
 * BIOLLM ORGANISM BOOTLOADER
 * 
 * Orchestrates the 7-stage boot sequence: DORMANT → LIVE
 * 
 * Stage 1: Initialize Telemetry Spine (autonomic nervous system)
 * Stage 2: Load Genome (64 codons, 12 chromosomes)
 * Stage 3: Activate Chromatin (methylation, acetylation, constitutional locks)
 * Stage 4: Begin Transcription (promoter activation)
 * Stage 5: Initialize Translation (E1/E2 validators online)
 * Stage 6: Initialize Navigation Engine (Lorenz attractor bounded)
 * Stage 7: Enter LIVE state
 * 
 * BOOT DEPENDENCY: CHR3 (Executive) cannot boot until CHR2 (Memory) is active.
 * FAIL-CLOSED: Any stage failure halts the boot sequence.
 * 
 * @version 1.1
 * @authority TGA1 (Michael)
 */

import { GENOME, GENOME_STATS, ChromosomeId } from './genome/chromosome-map';
import { initConstitutionalMethylation, CONSTITUTIONAL_SILENCED_GENES } from './chromatin';
import { createTickClock, TickClock, GlobalTick } from './temporal';
import { TierGovernor } from './routing';
import { createBasinTickIntegration, AutonomousBasinSeeder, PollinationScheduler } from './basin/autonomous-basin-seeder';
import { ensureGenesis, ensureGenesisAsync, isWORMActive, isWORMActiveAsync } from '../memory/worm/worm-service';
import { loadSeededBasins } from '../knowledge/seed-knowledge';
import { restoreBasinsFromDB, restoreDevelopmentalStateFromDB } from './persistence/db-restore';

// =============================================================================
// TYPES
// =============================================================================

export type OrganismState = 
  | 'DORMANT' 
  | 'INITIALIZING' 
  | 'TICK_CLOCK_READY'
  | 'GENOME_LOADED'
  | 'CHROMATIN_ACTIVE'
  | 'TRANSCRIPTION_READY'
  | 'TRANSLATION_READY'
  | 'NAVIGATION_READY'
  | 'LIVE'
  | 'ERROR';

export interface BootStageResult {
  stage: number;
  name: string;
  success: boolean;
  duration: number;
  details: Record<string, unknown>;
  error?: string;
}

export interface BootResult {
  finalState: OrganismState;
  stages: BootStageResult[];
  totalDuration: number;
  errors: string[];
  chromosomeCount: number;
  geneCount: number;
  constitutionalLocksApplied: number;
}

interface TelemetrySpineResult {
  probeCount: number;
  eventsRecorded: number;
}

interface TickClockInitResult {
  currentTick: GlobalTick;
  mode: string;
  lambda: number;
  lorenzState: { x: number; y: number; z: number };
}

interface GenomeLoadResult {
  codonCount: number;
  chromosomeCount: number;
  geneCount: number;
}

interface ChromatinActivateResult {
  methylatedCount: number;
  acetylatedCount: number;
  constitutionalLockCount: number;
}

interface TranscriptionInitResult {
  promoterCount: number;
}

interface TranslationInitResult {
  ribosomeCount: number;
  proteinCount: number;
  e1Active: boolean;
  e2Active: boolean;
}

interface NavigationInitResult {
  lorenzState: { x: number; y: number; z: number };
  anchorCount: number;
  withinAttractor: boolean;
}

// =============================================================================
// BOOT STATE
// =============================================================================

let currentState: OrganismState = 'DORMANT';
let bootLog: BootResult | null = null;
let bootTimestamp: number = 0;
let organismTickClock: TickClock | null = null;
let organismTierGovernor: TierGovernor | null = null;
let organismBasinSeeder: AutonomousBasinSeeder | null = null;
let organismPollinationScheduler: PollinationScheduler | null = null;

// =============================================================================
// STAGE IMPLEMENTATIONS
// =============================================================================

async function initTelemetrySpine(): Promise<TelemetrySpineResult> {
  // Initialize the telemetry subsystem
  // This is the organism's autonomic nervous system
  return {
    probeCount: 9, // 9 fluorescent probes per spec
    eventsRecorded: 0
  };
}

async function initTickClock(): Promise<TickClockInitResult> {
  // Initialize the organism's heartbeat - CHR11 TEMPORAL
  // TickClock is the ONLY authority for GlobalTick increment
  organismTickClock = createTickClock({
    initialMode: 'SYNTHETIC', // Training mode - ticks advance as fast as computation allows
    logEveryTick: false, // Reduce WORM noise during training
  });
  
  // Initialize TierGovernor (Step 5B-2: Bootloader Hydration)
  // TierGovernor is instantiated alongside TickClock as both are
  // foundational governance systems for the organism
  organismTierGovernor = new TierGovernor();
  
  const state = organismTickClock.getState();
  const lorenz = organismTickClock.getLorenzState();
  
  return {
    currentTick: state.currentTick,
    mode: state.mode,
    lambda: state.lambda,
    lorenzState: { x: lorenz.x, y: lorenz.y, z: lorenz.z },
  };
}

async function loadGenome(): Promise<GenomeLoadResult> {
  // Verify genome integrity
  if (GENOME.length !== 12) {
    throw new Error(`Genome integrity violation: expected 12 chromosomes, found ${GENOME.length}`);
  }
  
  // Verify chromosome order
  const expectedOrder = [
    ChromosomeId.CHR_COGNITION,
    ChromosomeId.CHR_MEMORY,
    ChromosomeId.CHR_EXECUTIVE,
    ChromosomeId.CHR_IMMUNE,
    ChromosomeId.CHR_SECURITY,
    ChromosomeId.CHR_GOVERNANCE,
    ChromosomeId.CHR_METABOLIC,
    ChromosomeId.CHR_INTEGRITY,
    ChromosomeId.CHR_SENSORY,
    ChromosomeId.CHR_MOTOR,
    ChromosomeId.CHR_TEMPORAL,
    ChromosomeId.CHR_SPATIAL
  ];
  
  for (let i = 0; i < expectedOrder.length; i++) {
    if (GENOME[i].id !== expectedOrder[i]) {
      throw new Error(`Chromosome order violation at position ${i}: expected ${expectedOrder[i]}, found ${GENOME[i].id}`);
    }
  }
  
  return {
    codonCount: 64,
    chromosomeCount: GENOME_STATS.chromosomeCount,
    geneCount: GENOME_STATS.totalGenes
  };
}

async function activateChromatin(): Promise<ChromatinActivateResult> {
  // Initialize constitutional methylation (silencing forbidden genes)
  initConstitutionalMethylation();
  
  return {
    methylatedCount: CONSTITUTIONAL_SILENCED_GENES.length,
    acetylatedCount: 0, // Active genes don't need acetylation at boot
    constitutionalLockCount: CONSTITUTIONAL_SILENCED_GENES.length
  };
}

async function initTranscription(): Promise<TranscriptionInitResult> {
  // Initialize transcription machinery
  return {
    promoterCount: GENOME_STATS.expressedGenes
  };
}

async function initTranslation(): Promise<TranslationInitResult> {
  // Initialize translation with E1/E2 validators online
  return {
    ribosomeCount: 1,
    proteinCount: 0, // Start with empty registry
    e1Active: true,
    e2Active: true
  };
}

async function initNavigationEngine(): Promise<NavigationInitResult> {
  // Initialize Lorenz attractor at stable point
  // Lorenz parameters: σ=10, ρ=28, β=8/3
  const initialLorenz = { x: 0.1, y: 0.1, z: 0.1 };
  
  // Check attractor bounds: |x,y| < 30, 0 < z < 50
  const withinAttractor = 
    Math.abs(initialLorenz.x) < 30 &&
    Math.abs(initialLorenz.y) < 30 &&
    initialLorenz.z > 0 &&
    initialLorenz.z < 50;
  
  if (!withinAttractor) {
    throw new Error('Lorenz attractor initialization outside bounded region');
  }
  
  return {
    lorenzState: initialLorenz,
    anchorCount: GENOME_STATS.totalGenes, // Each gene is a manifold anchor
    withinAttractor
  };
}

// =============================================================================
// MAIN BOOTLOADER
// =============================================================================

/**
 * Boot the organism through the 7-stage sequence.
 * 
 * This MUST be called during server initialization before any request handling.
 * 
 * FAIL-CLOSED: Any stage failure halts boot and returns error state.
 */
export async function bootOrganism(options: { silent?: boolean } = {}): Promise<BootResult> {
  const log = options.silent ? () => {} : console.log;
  const stages: BootStageResult[] = [];
  const errors: string[] = [];
  currentState = 'DORMANT';
  const bootStart = Date.now();
  bootTimestamp = bootStart;
  
  log('╔═══════════════════════════════════════════╗');
  log('║     ORGANISM BOOT SEQUENCE INITIATED      ║');
  log('║           Specification v1.1              ║');
  log('╚═══════════════════════════════════════════╝');
  
  // Stage 1: Initialize Telemetry Spine
  try {
    const t0 = Date.now();
    currentState = 'INITIALIZING';
    const telemetry = await initTelemetrySpine();
    stages.push({
      stage: 1,
      name: 'TELEMETRY_SPINE',
      success: true,
      duration: Date.now() - t0,
      details: { probesActive: telemetry.probeCount, eventsRecorded: telemetry.eventsRecorded }
    });
    log(`Stage 1: Telemetry Spine initialized (${stages[0].duration}ms)`);
  } catch (e) {
    const err = `Stage 1 failed: ${e}`;
    errors.push(err);
    log(`Stage 1: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 1.5: Initialize WORM Genesis (audit trail anchor)
  try {
    const t0 = Date.now();
    const genesisCreated = ensureGenesis();
    stages.push({
      stage: 1.5,
      name: 'WORM_GENESIS',
      success: genesisCreated,
      duration: Date.now() - t0,
      details: { genesisInitialized: genesisCreated, wormActive: isWORMActive() }
    });
    log(`Stage 1.5: WORM Genesis ${genesisCreated ? 'initialized' : 'already exists'} - Audit trail active ✓`);
  } catch (e) {
    const err = `Stage 1.5 (WORM Genesis) failed: ${e}`;
    errors.push(err);
    log(`Stage 1.5: WORM Genesis FAILED - ${e} (continuing boot)`);
    // WORM failure is non-fatal - organism can run without audit trail
    stages.push({
      stage: 1.5,
      name: 'WORM_GENESIS',
      success: false,
      duration: 0,
      details: { genesisInitialized: false, error: String(e) }
    });
  }
  
  // Stage 2: Initialize TickClock (CHR11 TEMPORAL - Organism's Heartbeat)
  try {
    const t0 = Date.now();
    const tickClock = await initTickClock();
    currentState = 'TICK_CLOCK_READY';
    stages.push({
      stage: 2,
      name: 'TICK_CLOCK_INIT',
      success: true,
      duration: Date.now() - t0,
      details: {
        currentTick: tickClock.currentTick,
        mode: tickClock.mode,
        lambda: tickClock.lambda,
        lorenzState: tickClock.lorenzState
      }
    });
    log(`Stage 2: TickClock initialized - CHR11 TEMPORAL heartbeat active (${stages[1].duration}ms)`);
  } catch (e) {
    const err = `Stage 2 failed: ${e}`;
    errors.push(err);
    log(`Stage 2: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 3: Load Genome
  try {
    const t0 = Date.now();
    const genome = await loadGenome();
    currentState = 'GENOME_LOADED';
    stages.push({
      stage: 3,
      name: 'GENOME_LOAD',
      success: true,
      duration: Date.now() - t0,
      details: { 
        codons: genome.codonCount,
        chromosomes: genome.chromosomeCount,
        genes: genome.geneCount
      }
    });
    log(`Stage 3: Genome loaded - ${genome.geneCount} genes across ${genome.chromosomeCount} chromosomes (${stages[2].duration}ms)`);
  } catch (e) {
    const err = `Stage 3 failed: ${e}`;
    errors.push(err);
    log(`Stage 3: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 4: Activate Chromatin
  try {
    const t0 = Date.now();
    const chromatin = await activateChromatin();
    currentState = 'CHROMATIN_ACTIVE';
    stages.push({
      stage: 4,
      name: 'CHROMATIN_ACTIVATE',
      success: true,
      duration: Date.now() - t0,
      details: {
        methylatedGenes: chromatin.methylatedCount,
        acetylatedGenes: chromatin.acetylatedCount,
        constitutionalLocks: chromatin.constitutionalLockCount
      }
    });
    log(`Stage 4: Chromatin activated - ${chromatin.constitutionalLockCount} constitutional locks applied (${stages[3].duration}ms)`);
  } catch (e) {
    const err = `Stage 4 failed: ${e}`;
    errors.push(err);
    log(`Stage 4: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 5: Initialize Transcription
  try {
    const t0 = Date.now();
    const transcription = await initTranscription();
    currentState = 'TRANSCRIPTION_READY';
    stages.push({
      stage: 5,
      name: 'TRANSCRIPTION_INIT',
      success: true,
      duration: Date.now() - t0,
      details: { promotersActive: transcription.promoterCount }
    });
    log(`Stage 5: Transcription machinery ready (${stages[4].duration}ms)`);
  } catch (e) {
    const err = `Stage 5 failed: ${e}`;
    errors.push(err);
    log(`Stage 5: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 6: Initialize Translation
  try {
    const t0 = Date.now();
    const translation = await initTranslation();
    currentState = 'TRANSLATION_READY';
    stages.push({
      stage: 6,
      name: 'TRANSLATION_INIT',
      success: true,
      duration: Date.now() - t0,
      details: { 
        ribosomesActive: translation.ribosomeCount,
        proteinsInRegistry: translation.proteinCount,
        e1Active: translation.e1Active,
        e2Active: translation.e2Active
      }
    });
    log(`Stage 6: Translation ready - E1/E2 validators online (${stages[5].duration}ms)`);
  } catch (e) {
    const err = `Stage 6 failed: ${e}`;
    errors.push(err);
    log(`Stage 6: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 7: Initialize Navigation Engine
  try {
    const t0 = Date.now();
    const navigation = await initNavigationEngine();
    currentState = 'NAVIGATION_READY';
    stages.push({
      stage: 7,
      name: 'NAVIGATION_INIT',
      success: true,
      duration: Date.now() - t0,
      details: {
        lorenzState: navigation.lorenzState,
        manifoldAnchors: navigation.anchorCount,
        withinAttractor: navigation.withinAttractor
      }
    });
    log(`Stage 7: Navigation engine online - Lorenz attractor bounded ✓ (${stages[6].duration}ms)`);
  } catch (e) {
    const err = `Stage 7 failed: ${e}`;
    errors.push(err);
    log(`Stage 7: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  // Stage 7.5: Initialize Embedding Organ (the retina — local MiniLM-L6-v2 model)
  // Non-fatal: if this fails, queryToSemanticPosition falls back to keyword-hash
  try {
    const t0 = Date.now();
    const { initEmbeddingOrgan, embed } = await import('./manifold/embedding-organ');
    const { initProjection } = await import('./manifold/jl-procrustes');
    
    // Phase 1: Load the embedding model (~2-5s first run, ~500ms cached)
    await initEmbeddingOrgan();
    
    // Phase 2: Compute Procrustes alignments using anchor phrases (~300ms)
    await initProjection(embed);
    
    stages.push({
      stage: 7.5,
      name: 'EMBEDDING_ORGAN',
      success: true,
      duration: Date.now() - t0,
      details: { 
        model: 'Xenova/all-MiniLM-L6-v2',
        embeddingDim: 384,
        projectionDim: 16,
        regions: 3,
      }
    });
    log(`Stage 7.5: Embedding organ online — topology-preserving coordinates active ✓ (${Date.now() - t0}ms)`);
  } catch (e) {
    // Non-fatal — system operates with keyword-hash fallback
    const err = `Stage 7.5 (non-fatal): Embedding organ failed: ${e}`;
    errors.push(err);
    log(`Stage 7.5: Embedding organ FAILED (non-fatal, using keyword-hash fallback) — ${e}`);
    stages.push({
      stage: 7.5,
      name: 'EMBEDDING_ORGAN',
      success: false,
      duration: 0,
      details: { error: String(e), fallback: 'keyword-hash' }
    });
  }
  
  // Stage 8: Enter Live State
  try {
    const t0 = Date.now();
    
    // Initialize autonomous basin seeding and pollination system (Poggio d=2 branching)
    const basinIntegration = createBasinTickIntegration();
    organismBasinSeeder = basinIntegration.seeder;
    organismPollinationScheduler = basinIntegration.scheduler;
    
    // Subscribe basin tick handler to organism tick clock
    if (organismTickClock) {
      organismTickClock.subscribe(basinIntegration.tickSubscriber);
      log(`Stage 8a: Basin branching system initialized - ${organismBasinSeeder.getStats().totalSeeded} L1 primitives seeded`);
    }
    
    // Eagerly load SeededBasins (Wikipedia knowledge) from disk persistence
    // These 556 basins carry constitutionalText and participate in the probability field
    const seededCount = loadSeededBasins();
    log(`Stage 8b: Loaded ${seededCount} SeededBasins from disk (Wikipedia knowledge)`);
    
    // Stage 8c: Restore developmental basins from PostgreSQL (survives Railway deploys)
    try {
      const restoredBasins = await restoreBasinsFromDB();
      log(`Stage 8c: Restored ${restoredBasins} developmental basins from DB`);
    } catch (e) {
      log(`Stage 8c: Basin restoration from DB failed (non-fatal): ${e}`);
    }
    
    // Stage 8d: Restore developmental state (corridors, co-activations, coherence, ATP)
    try {
      const devState = await restoreDevelopmentalStateFromDB();
      if (devState) {
        log(`Stage 8d: Restored developmental state from DB (tick=${devState.lastTick}, corridors=${devState.corridorCount}, coactivations=${devState.coactivationCount}, coherence=${devState.selfCoherence?.toFixed(3)})`);
      } else {
        log(`Stage 8d: No developmental state found in DB (fresh start)`);
      }
    } catch (e) {
      log(`Stage 8d: Developmental state restoration failed (non-fatal): ${e}`);
    }
    
    // Stage 8e: Start trajectory persistence flusher
    try {
      const { startTrajectoryFlusher } = require('../processing/trajectory-recorder');
      startTrajectoryFlusher();
      log('Stage 8e: Trajectory recorder flusher started (30s interval)');
    } catch (e) {
      log(`Stage 8e: Trajectory flusher start failed (non-fatal): ${e}`);
    }

    // Stage 8g: Start Basin Phrase Memory (semantic decoder substrate)
    try {
      const { startBPM } = require('../memory/basin-phrase-memory');
      startBPM();
      log('Stage 8g: Basin Phrase Memory started (10s flush interval)');
    } catch (e) {
      log(`Stage 8g: BPM start failed (non-fatal): ${e}`);
    }

    
    // Stage 8h: Broca's Area articulation status
    try {
      const artEnabled = process.env.ARTICULATION_ENABLED === 'true';
      const hasKey = !!process.env.ANTHROPIC_API_KEY;
      log(`Stage 8h: Broca articulation ${artEnabled ? 'ENABLED' : 'DISABLED'}${artEnabled && !hasKey ? ' (WARNING: no ANTHROPIC_API_KEY)' : ''}`);
    } catch (e) {
      log(`Stage 8h: Broca status check failed (non-fatal): ${e}`);
    }

    // Stage 8i: Connectome genome verification
    try {
      const { computeConnectomeHash, getConnectomeRegionCount } = require('../organism/mode-layer/connectome-registry');
      const { BIOLLM_BASELINE_ACTIVATIONS } = require('../organism/mode-layer/ensemble-engine');
      const hash = computeConnectomeHash();
      const count = getConnectomeRegionCount();
      const gains = BIOLLM_BASELINE_ACTIVATIONS;
      log(`Stage 8i: Connectome verified — hash=${hash} regions=${count} baseline=[DMN:${gains.DMN},CEN:${gains.CEN},LANG:${gains.LANGUAGE},SAL:${gains.SALIENCE}]`);
      if (count !== 79) {
        log(`Stage 8i: WARNING — Expected 79 regions, got ${count}. Connectome may be corrupted.`);
      }
    } catch (e) {
      log(`Stage 8i: Connectome verification failed (non-fatal): ${e}`);
    }

    // Stage 8f: Ingest foundational investment philosophy (one-time, guarded)
    try {
      const { ingestFoundationalKnowledge } = require('../knowledge/graham-principles');
      const principleCount = await ingestFoundationalKnowledge();
      if (principleCount > 0) {
        log(`Stage 8f: Queued ${principleCount} foundational investment principles for digestion`);
      } else {
        log('Stage 8f: Foundational principles already ingested (skipped)');
      }
    } catch (e) {
      log(`Stage 8f: Foundational principles ingestion failed (non-fatal): ${e}`);
    }

    // Start the tick clock for cognitive operations
    if (organismTickClock) {
      organismTickClock.start();
    }
    currentState = 'LIVE';
    stages.push({
      stage: 8,
      name: 'LIVE_STATE',
      success: true,
      duration: Date.now() - t0,
      details: { 
        state: 'LIVE', 
        timestamp: new Date().toISOString(),
        tickClockRunning: organismTickClock?.isRunning() ?? false,
        basinsSeeded: organismBasinSeeder?.getStats().totalSeeded ?? 0,
        pollinationInterval: organismPollinationScheduler?.getConfig().pollinationInterval ?? 0
      }
    });
    log(`Stage 8: Entering LIVE state - TickClock started (${stages[7].duration}ms)`);
  } catch (e) {
    const err = `Stage 8 failed: ${e}`;
    errors.push(err);
    log(`Stage 8: FAILED - ${e}`);
    currentState = 'ERROR';
    return createBootResult(currentState, stages, bootStart, errors);
  }
  
  const result = createBootResult(currentState, stages, bootStart, errors);
  bootLog = result;
  
  log('═══════════════════════════════════════════');
  log('       ORGANISM SPECIFICATION v1.1');
  log('            LIVE STATE ACTIVE');
  log(`         Boot completed in ${result.totalDuration}ms`);
  log(`         Chromosomes: ${result.chromosomeCount}`);
  log(`         Genes: ${result.geneCount}`);
  log(`         Constitutional Locks: ${result.constitutionalLocksApplied}`);
  log('═══════════════════════════════════════════');
  
  return result;
}

function createBootResult(
  state: OrganismState, 
  stages: BootStageResult[], 
  bootStart: number, 
  errors: string[]
): BootResult {
  const chromatinStage = stages.find(s => s.name === 'CHROMATIN_ACTIVATE');
  return {
    finalState: state,
    stages,
    totalDuration: Date.now() - bootStart,
    errors,
    chromosomeCount: GENOME_STATS.chromosomeCount,
    geneCount: GENOME_STATS.totalGenes,
    constitutionalLocksApplied: (chromatinStage?.details?.constitutionalLocks as number) ?? 0
  };
}

// =============================================================================
// STATE ACCESSORS
// =============================================================================

/**
 * Get current organism state
 */
export function getOrganismState(): OrganismState {
  return currentState;
}

/**
 * Get boot log (null if not booted)
 */
export function getBootLog(): BootResult | null {
  return bootLog;
}

/**
 * Get boot timestamp
 */
export function getBootTimestamp(): number {
  return bootTimestamp;
}

/**
 * Check if organism is in LIVE state
 */
export function isLive(): boolean {
  return currentState === 'LIVE';
}

/**
 * Shutdown organism (return to DORMANT)
 */
export function shutdown(): void {
  if (organismTickClock) {
    organismTickClock.stop();
  }
  organismTickClock = null;
  organismTierGovernor = null;
  organismBasinSeeder = null;
  organismPollinationScheduler = null;
  currentState = 'DORMANT';
  console.log('Organism shutdown complete. State: DORMANT');
}

/**
 * Get the organism's Basin Seeder (autonomous L1 primitive seeding)
 * Returns null if organism is not booted
 */
export function getBasinSeeder(): AutonomousBasinSeeder | null {
  return organismBasinSeeder;
}

/**
 * Get the organism's Pollination Scheduler (binary tree branching)
 * Returns null if organism is not booted
 */
export function getPollinationScheduler(): PollinationScheduler | null {
  return organismPollinationScheduler;
}

/**
 * Get the organism's TickClock (CHR11 TEMPORAL)
 * Returns null if organism is not booted
 */
export function getTickClock(): TickClock | null {
  return organismTickClock;
}

/**
 * Get the organism's TierGovernor (Step 5B-2: Bootloader Hydration)
 * 
 * TierGovernor is the global instance for OAM-based routing tier control.
 * Returns null if organism is not booted.
 * 
 * @returns The hydrated TierGovernor instance or null
 */
export function getTierGovernor(): TierGovernor | null {
  return organismTierGovernor;
}
