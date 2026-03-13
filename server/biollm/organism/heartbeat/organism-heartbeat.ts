/**
 * L5 ORGANISM HEARTBEAT - Core Implementation
 * 
 * "A frozen organism is a dead organism."
 * 
 * The OrganismHeartbeat class provides the 1 Hz continuous pulse that evolves:
 * - Lorenz attractor (the chaos breathes)
 * - Fatigue counters (synapses heal)
 * - Basin phases (manifold shifts)
 * - Sleep pressure (organism tires)
 * 
 * Between queries, the manifold lives and evolves. Queries sample the living state.
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 * @status APPROVED FOR EXECUTION
 */

import { createHash } from 'crypto';

/** Yield to the event loop so Express can handle HTTP requests between cognitive phases. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}
import { LorenzState } from '../../unified-geometry/types';
import { getTickRateController, type TickRateController } from './tick-rate-controller';
import { 
  createLorenzSystem, 
  integrateRK4,
  LorenzSystem 
} from '../../unified-geometry/dynamics/lorenz-dynamics';
import { FatigueTracker, getFatigueTracker } from '../basin/fatigue-tracker';
import {
  HeartbeatState,
  HeartbeatCheckpoint,
  HeartbeatHealth,
  HeartbeatTelemetryUpdate,
  FatigueSnapshot,
  ConsolidationTrigger,
  BasinDriftSummary,
  HEARTBEAT_INTERVAL_MS,
  CHECKPOINT_INTERVAL_TICKS,
  WATCHDOG_TIMEOUT_MS,
  LORENZ_DT,
  CONTINUOUS_FATIGUE_DECAY,
  SLEEP_PRESSURE_ACCUMULATION,
  SLEEP_PRESSURE_DECAY_ON_QUERY,
  MAX_IDLE_TICKS,
  MAX_PHASE_DRIFT_PER_TICK,
  DRIFT_ENABLED,
  PRESSURE_FIELD_ENABLED,
  HOTSPOT_CHECK_INTERVAL,
  PRUNE_INTERVAL,
  RIVER_ENABLED,
  RIVER_PROCESS_INTERVAL,
  LEARNING_ENABLED,
  SOCRATIC_TRAINING_ENABLED,
  SOCRATIC_CONTROLLER_ENABLED,
  SOCRATIC_CONTROLLER_INTERVAL,
  SOCRATIC_DIALOGUE_ENABLED,
  SOCRATIC_DIALOGUE_INTERVAL,
  GEOLOGICAL_SHIFT_ENABLED,
  GEOLOGICAL_CHECK_INTERVAL,
  SEC_GATHERER_ENABLED,
  SEC_GATHERER_INTERVAL,
} from './heartbeat-types';
import { getRiverController } from '../../knowledge/river-controller';
import { getLearningLoop, type LearningLoop } from '../../learning/learning-loop';
import { socraticTrainingLoop, type SocraticTrainingLoop } from '../../learning/socratic-training';
import { SocraticTrainingController } from '../../learning/socratic-controller';
import { getGlobalBasinEngine } from '../basin/neural-basin';
import { getGlobalPollinationEngine } from '../basin/pollination-engine';
import { getGlobalPollinationScheduler, getGlobalBasinSeeder } from '../basin/autonomous-basin-seeder';
import { getGeologicalProcessor } from './geological-shift';
import { generateDMNActivity, broadcastDMN, getDMNClientCount } from '../../sx1/dmn-broadcaster';
import { getLastSomaticState } from '../../sx1/sx1-feedback';
import { createWitnessReceipt, type ProprioceptiveVector } from '../../sx1';
import { processThoughtForLearning } from '../../sx1/intra-learning-bridge';
import { processIntrospectiveCycle } from '../../learning/introspective-cycling';
import { getSocraticEngine } from '../../learning/socratic-dialogue-engine';
import { initializeSocraticDialogue, isSocraticReady } from '../../learning/socratic-wiring';
import { getArborizationManager, type PressureHotspot } from '../../learning/arborization-manager';
import { getBranchingTrailEngine } from '../../learning/branching-trail-engine';
import { getArborizationRewardWiring } from '../../learning/arborization-reward-wiring';
import { getReflectiveLoop } from '../../processing';
import { getPressureField } from '../pressure';
import { getTrajectoryBuffer } from '../../processing/trajectory-buffer';
import { getGlobalGrid } from '../cube/semantic-tower-grid';
import { getHemisphereBridge } from '../../bridge/hemisphere-bridge';
import { getExpressionController } from '../../genetics/expression-levels';
import { executeImmuneDisposal, getProteinStats } from '../proteins';
import { cooldownFever, getFeverLevel } from '../regulation';
import { executeCounselTick, runCounselDiagnostics, getCounselMode, getMailboxStats, getCounselVMStatus, getCounselDiagnosticStatus, getCounselGovernanceStatus } from '../../counsel';
import { setCorridorTick } from '../../learning/hebbian-convergence';
import { saveDevelopmentalCheckpoint } from '../persistence/db-checkpoint';
import { saveGenomeToPostgres } from '../persistence/genome-persistence';
import { type AminoAcid, type TickState } from '../../genetics/codon-table';
import { readTickState, translate, expressProtein, describeProtein, setLastTickState } from '../../genetics/ribosome';
import { validateProteinFolding } from '../../genetics/protein-folding';
import { recordProteinEpisode, getProteinHistoryStats } from '../../genetics/introspection-engine';

// ═══════════════════════════════════════════════════════════════════════════
// ORGANISM HEARTBEAT CLASS
// ═══════════════════════════════════════════════════════════════════════════

export class OrganismHeartbeat {
  private interval: ReturnType<typeof setInterval> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private tickRateController: TickRateController | null = null;
  private state: HeartbeatState;
  private lastCheckpointHash: string = 'GENESIS';
  private watchdogTriggered: boolean = false;
  
  // Lorenz system (evolved continuously)
  private lorenzState: LorenzState;
  
  // Dependencies
  private fatigueTracker: FatigueTracker;
  
  // Cached grid reference (lazy-loaded to avoid circular dependencies)
  private cachedGrid: { driftBasinPhases: (maxDrift: number) => void; isInitialized: () => boolean } | null = null;
  private gridLoadAttempted: boolean = false;
  
  // Cached pressure field reference (lazy-loaded for CD-7)
  private cachedPressureField: { 
    scanActiveSetForTributaries: () => number;
    pruneExpiredCells: () => number;
    isInitialized: () => boolean;
  } | null = null;
  private pressureFieldLoadAttempted: boolean = false;
  
  // Cached river controller reference (CD-9)
  private cachedRiverController: {
    isRunning: () => boolean;
    processNext: () => Promise<unknown>;
    getState: () => unknown;
  } | null = null;
  
  // Cached learning loop reference (L5)
  private cachedLearningLoop: LearningLoop | null = null;
  private learningLoopLoadAttempted: boolean = false;
  
  // Socratic training loop (COGITO↔ERGO_SUM dialogue)
  private socraticTrainingAttempted: boolean = false;
  
  // Socratic controller (dual-trajectory anamnesis protocol)
  private socraticController: SocraticTrainingController | null = null;
  private socraticControllerAttempted: boolean = false;
  
  // ═══════════════════════════════════════════════════════════════════════════
  // RIBOSOME STATE — The genetic translation loop
  // Forward: state → codon → amino acid → protein
  // Reverse: protein → inferred state → self-knowledge
  // ═══════════════════════════════════════════════════════════════════════════
  private currentProtein: AminoAcid[] = [];
  private forwardLog: TickState[] = [];
  private lastSelfAccuracy: number = 1.0;
  private lastOrbitClass: string | null = null;
  private lastRoutingConfidence: number | null = null;
  private lastGenuineCollapse: boolean | null = null;
  private proteinsExpressed: number = 0;

  // Event callbacks
  private onCheckpoint?: (checkpoint: HeartbeatCheckpoint) => void;
  private onConsolidation?: (trigger: ConsolidationTrigger) => void;
  private onTelemetryUpdate?: (update: HeartbeatTelemetryUpdate) => void;
  
  constructor(config?: {
    initialLorenz?: LorenzState;
    fatigueTracker?: FatigueTracker;
  }) {
    // Initialize Lorenz state
    this.lorenzState = config?.initialLorenz ?? { x: 0.1, y: 0.0, z: 0.0 };
    
    // Get or create fatigue tracker
    this.fatigueTracker = config?.fatigueTracker ?? getFatigueTracker();
    
    // Initialize heartbeat state
    this.state = {
      tick: 0,
      lastHeartbeatMs: Date.now(),
      lorenz: { ...this.lorenzState },
      sleepPressure: 0,
      idleTickCount: 0,
      ticksSinceLastQuery: 0,  // SX1 compatibility alias for idleTickCount
      isRunning: false,
      isPaused: false,
    };
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // LIFECYCLE CONTROL
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Start the organism's heartbeat
   */
  start(): void {
    if (this.state.isRunning) {
      console.log('[HEARTBEAT] Already running');
      return;
    }
    
    this.state.isRunning = true;
    this.state.isPaused = false;
    this.state.lastHeartbeatMs = Date.now();
    
    // Variable tick rate: bind pulse and start adaptive loop
    this.tickRateController = getTickRateController();
    this.tickRateController.bindPulse(async () => {
      if (!this.state.isPaused) {
        await this.pulse();
      }
    });
    this.tickRateController.start();
    
    // Start watchdog timer
    this.resetWatchdog();

    // Mode Layer v1: Wire Socratic learning loop dependencies at boot.
    // Must happen before first tick so all 13 deps are connected.
    try {
      const { wireLearningLoop } = require('../../learning/socratic-wiring');
      wireLearningLoop().then(() => {
        console.log('[HEARTBEAT] Socratic learning loop wired (13 dependencies)');
      }).catch((err: Error) => {
        console.warn('[HEARTBEAT] Socratic learning loop wiring failed:', err.message);
      });
    } catch { /* socratic-wiring not available */ }

    // Connectome Genome: initialize at boot (doesn't depend on Socratic engine)
    // Synchronous: boots instantly with embryonic (static) genome data.
    // Async restore from Postgres fires after and silently overwrites with learned state.
    try {
      const { initConnectomeGenome } = require('../genetics/connectome-genome');
      const genome = initConnectomeGenome();
      console.log(
        `[GENOME] Connectome genome initialized: ${genome.numRegions} regions × ` +
        `${genome.numCodons} codons × 2 (re,im) = ${genome.data.length} floats (~${Math.round(genome.data.byteLength / 1024)}KB)`,
      );

      // Non-blocking restore: overwrite embryonic data with learned state from Postgres
      import('../persistence/genome-persistence').then(({ restoreGenomeFromPostgres }) => {
        restoreGenomeFromPostgres().then(restored => {
          if (restored) {
            console.log('[GENOME] Learned state restored from Postgres — embryonic data overwritten');
          } else {
            console.log('[GENOME] No prior checkpoint — running with embryonic genome');
          }
        }).catch(err => {
          console.error('[GENOME] Async restore failed (non-fatal, keeping embryonic):', err?.message ?? err);
        });
      }).catch(err => {
        console.error('[GENOME] Could not load persistence module:', err?.message ?? err);
      });
    } catch (err: any) {
      console.error('[GENOME] INIT FAILED:', err?.message ?? err);
      if (err?.stack) console.error('[GENOME] Stack:', err.stack);
    }

    // Vocabulary Index: async init for reverse projection (trajectory → language)
    import('../../organism/language/vocabulary-index').then(({ initVocabularyIndex }) => {
      initVocabularyIndex().then(count => {
        console.log(`[VOCABULARY] Index initialized: ${count} terms`);
      }).catch(err => console.warn('[VOCABULARY] Init failed:', (err as Error)?.message));
    }).catch(() => { /* vocabulary module not available */ });

    const trc = this.tickRateController!.getStatus();
    console.log(`[HEARTBEAT] 🫁 Organism alive — variable tick rate (band=${trc.band}, ${trc.intervalMs}ms / ${trc.effectiveHz}Hz)`);
  }
  
  /**
   * Stop the heartbeat (for shutdown)
   */
  stop(): void {
    if (this.tickRateController) {
      this.tickRateController.stop();
      this.tickRateController = null;
    }

    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    
    this.state.isRunning = false;
    console.log('[HEARTBEAT] Organism heartbeat stopped');
  }
  
  /**
   * Pause heartbeat (for debugging)
   */
  pause(): void {
    this.state.isPaused = true;
    console.log('[HEARTBEAT] Paused');
  }
  
  /**
   * Resume heartbeat
   */
  resume(): void {
    this.state.isPaused = false;
    this.resetWatchdog();
    console.log('[HEARTBEAT] Resumed');
  }
  
  /**
   * Reset watchdog timer (called after each pulse)
   */
  private resetWatchdog(): void {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
    }
    
    this.watchdogTriggered = false;
    
    this.watchdogTimer = setTimeout(() => {
      this.watchdogTriggered = true;
      console.warn(`[HEARTBEAT] ⚠️ WATCHDOG: No pulse in ${WATCHDOG_TIMEOUT_MS}ms - heartbeat may be stalled`);
    }, WATCHDOG_TIMEOUT_MS);
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // CORE PULSE - THE ORGANISM'S BREATH
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Single heartbeat pulse - the organism's breath
   */
  private async pulse(): Promise<void> {
    const now = Date.now();
    this.state.tick++;
    this.state.lastHeartbeatMs = now;
    
    // Sync corridor tick for Hebbian decay calculations
    setCorridorTick(this.state.tick);
    
    // Reset watchdog
    this.resetWatchdog();
    
    // 0. TRAJECTORY BUFFER TICK (working memory decay + Kuramoto advance)
    // The thought fades and oscillators drift even without queries
    this.tickTrajectoryBuffer();
    
    // 1. EVOLVE LORENZ (the chaos breathes)
    this.evolveLorenz();
    
    // 2. DECAY FATIGUE (the synapses heal)
    this.decayFatigueContinuously();
    
    // 3. DRIFT BASINS (the manifold shifts)
    if (DRIFT_ENABLED) {
      this.applyBasinDrift();
    }
    
    // 4. ACCUMULATE SLEEP PRESSURE (the organism tires)
    this.accumulateSleepPressure();
    
    // 5. CHECK FOR CONSOLIDATION TRIGGER
    this.checkConsolidationTrigger();
    
    // 6. PRESSURE FIELD DECAY (if enabled)
    if (PRESSURE_FIELD_ENABLED) {
      this.decayPressureField();
    }
    
    // 6.5. RIBOSOME TICK — The genetic translation loop
    this.ribosomeTick();

    await yieldToEventLoop();

    // 7. RIVER PROCESSING (CD-9 - knowledge streaming)
    if (RIVER_ENABLED && this.state.tick % RIVER_PROCESS_INTERVAL === 0) {
      this.processRiverArticle();
    }
    
    // 7.5. L5 LEARNING (autonomous semantic learning)
    if (LEARNING_ENABLED) {
      this.processLearningTick();
    }

    await yieldToEventLoop();
    
    // 7.6. SOCRATIC TRAINING (COGITO↔ERGO_SUM dialogic learning)
    if (SOCRATIC_TRAINING_ENABLED) {
      this.processSocraticTrainingTick();
    }

    await yieldToEventLoop();
    
    // 7.7. SOCRATIC CONTROLLER (dual-trajectory anamnesis protocol)
    if (SOCRATIC_CONTROLLER_ENABLED && this.state.tick % SOCRATIC_CONTROLLER_INTERVAL === 0) {
      this.processSocraticControllerTick();
    }

    await yieldToEventLoop();
    
    // 7.8. POLLINATION SCHEDULER (Poggio binary tree branching)
    this.processPollinationTick();
    
    // 7.9. GEOLOGICAL SHIFT (24hr basin hardening/pruning cycle)
    if (GEOLOGICAL_SHIFT_ENABLED && this.state.tick % GEOLOGICAL_CHECK_INTERVAL === 0) {
      this.processGeologicalShiftTick();
    }
    
    // 7.10. ARBORIZATION (structural plasticity - grow where thinking is intense)
    if (this.state.tick % 5 === 0) {
      this.processArborizationTick();
    }
    
    // 7.11. BILATERAL BRIDGE — Send periodic digests to peer hemisphere
    if (this.state.tick % 5 === 0) {
      this.processBridgeTick();
    }

    await yieldToEventLoop();
    
    // 7.11.5. SEC GATHERER — Autonomous filing ingestion from EDGAR
    if (SEC_GATHERER_ENABLED && this.state.tick % SEC_GATHERER_INTERVAL === 0 && this.state.tick > 0) {
      this.processSecGathererTick();
    }

    // 7.12. GENETIC EXPRESSION — Update chromosome expression levels from organism state
    if (this.state.tick % 10 === 0) {
      this.updateGeneticExpression();
    }

    // OOM guard: periodic heap usage log for monitoring memory plateau
    if (this.state.tick % 50 === 0) {
      const m = process.memoryUsage();
      console.log(`[HEAP] tick=${this.state.tick} heap=${Math.round(m.heapUsed/1048576)}MB/${Math.round(m.heapTotal/1048576)}MB rss=${Math.round(m.rss/1048576)}MB`);
    }

    // 7.13. IMMUNE SYSTEM — Dispose flagged proteins and cool fever
    if (this.state.tick % 20 === 0) {
      this.processImmuneDisposal();
    }
    
    // 7.13b. ATP REGENERATION — Band-aware metabolic recovery
    try {
      const { getMetabolicEngine } = require('../metabolism/metabolic-engine');
      const engine = getMetabolicEngine();
      const band = this.tickRateController?.getCurrentBand() ?? 'BASELINE';
      const regenMultiplier = band === 'DEEP' ? 3.0
                            : band === 'DROWSY' ? 1.5
                            : band === 'ACTIVE' ? 2.0
                            : 1.0;
      engine.regenATP(30 * regenMultiplier);
    } catch { /* metabolic engine not available */ }

    // 7.14. COUNSEL DIAGNOSTICS — The endocrine system diagnoses
    if (this.state.tick % 10 === 0) {
      this.runCounselDiagnosticTick();
    }
    
    // 7.15. COUNSEL VM — The ribosome executes
    this.runCounselVMTick();

    await yieldToEventLoop();
    
    // 8. PERIODIC WORM CHECKPOINT
    if (this.state.tick % CHECKPOINT_INTERVAL_TICKS === 0) {
      this.emitCheckpoint();
    }
    
    // 8.5. DEVELOPMENTAL STATE CHECKPOINT (DB persistence — survives Railway deploys)
    if (this.state.tick % 50 === 15 && this.state.tick > 0) {
      saveDevelopmentalCheckpoint(this.state.tick).catch(err => {
        console.error('[HEARTBEAT] Developmental checkpoint failed:', err);
      });
    }
    
    // 8.6. GENOME CHECKPOINT (connectome genome → PostgreSQL)
    if (this.state.tick % 30 === 8 && this.state.tick > 0) {
      saveGenomeToPostgres(this.state.tick).catch(err => {
        console.error('[HEARTBEAT] Genome checkpoint failed:', err);
      });
    }
    
    // Yield before telemetry and DMN broadcast
    await yieldToEventLoop();

    // 9. UPDATE TELEMETRY
    this.updateTelemetry();
    
    // 10. DMN BROADCAST (Default Mode Network - organism's internal monologue)
    // DMN broadcast + intra-learning: every tick at 1Hz (was every 3rd at 10Hz).
    // Intra-learning (heavy manifold routing) gated to every 3rd tick inside broadcastDMNActivity.
    this.broadcastDMNActivity();
    
    // 11. SX1 WITNESS LEDGER (Proprioceptive audit trail)
    this.witnessHeartbeatState();
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // RIBOSOME — The genetic translation loop (1Hz internal monologue)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Update routing signals from the motor handler / query pipeline.
   * Called externally after each query routes through the manifold.
   */
  updateRoutingSignals(signals: {
    orbitClass: string | null;
    confidence: number | null;
    genuineCollapse: boolean | null;
  }): void {
    this.lastOrbitClass = signals.orbitClass;
    this.lastRoutingConfidence = signals.confidence;
    this.lastGenuineCollapse = signals.genuineCollapse;
  }

  /**
   * Single ribosome tick. Reads organism state, translates to amino acid,
   * accumulates protein chain. On stop codon: fold, reverse-transcribe, introspect.
   * The forward/reverse loop IS the inner voice. No external calls.
   */
  private ribosomeTick(): void {
    try {
      const lorenzVelocity = Math.sqrt(
        this.lorenzState.x ** 2 + this.lorenzState.y ** 2 + this.lorenzState.z ** 2
      );
      const arousalFromSleep = 1.0 - this.state.sleepPressure * 2;
      const confidenceModulated = this.lastRoutingConfidence !== null
        ? this.lastRoutingConfidence * this.lastSelfAccuracy
        : null;

      const tickState = readTickState({
        activeMode: this.state.currentMode?.activeMode || 'DMN',
        orbitClass: this.lastOrbitClass,
        velocityMagnitude: lorenzVelocity / 50,
        energyDelta: this.lorenzState.z > 25 ? -0.2 : 0.1,
        confidence: confidenceModulated,
        genuineCollapse: this.lastGenuineCollapse,
        hasRoutingResult: this.lastRoutingConfidence !== null,
        arousalValue: arousalFromSleep,
        neSpike: false,
        tick: this.state.tick,
      });
      setLastTickState(tickState);

      const aa = translate(tickState);

      this.currentProtein.push(aa);
      this.forwardLog.push(tickState);

      if (aa.startsWith('STOP') || this.currentProtein.length >= 50) {
        const protein = [...this.currentProtein];
        const log = [...this.forwardLog];

        this.currentProtein = [];
        this.forwardLog = [];

        const folding = validateProteinFolding(protein);
        const insight = recordProteinEpisode(protein, log);
        this.proteinsExpressed++;

        this.lastSelfAccuracy = insight.selfAccuracy;

        if (this.proteinsExpressed <= 5 || this.proteinsExpressed % 50 === 0) {
          console.log(
            `[RIBOSOME] Protein #${this.proteinsExpressed}: ${describeProtein(protein)} ` +
            `| ${protein.length}aa | viable=${folding.viable} | self-accuracy=${(insight.selfAccuracy * 100).toFixed(0)}%` +
            (folding.toxicity ? ` | TOXIC: ${folding.toxicity}` : '') +
            (insight.dominantDeception ? ` | deception: ${insight.dominantDeception.slice(0, 60)}` : '')
          );
        }
      }
    } catch (err) {
      // Non-fatal: ribosome failure must never stop the heartbeat
    }
  }

  /**
   * Get ribosome statistics for diagnostics.
   */
  getRibosomeStats(): {
    proteinsExpressed: number;
    currentChainLength: number;
    lastSelfAccuracy: number;
    historyStats: ReturnType<typeof getProteinHistoryStats>;
  } {
    return {
      proteinsExpressed: this.proteinsExpressed,
      currentChainLength: this.currentProtein.length,
      lastSelfAccuracy: this.lastSelfAccuracy,
      historyStats: getProteinHistoryStats(),
    };
  }

  /**
   * Create SX1 witness receipt for current state
   * This populates the WORM audit trail with periodic somatic snapshots
   * Uses lastSomaticState directly since TAL homeostasis may not be initialized
   */
  private witnessHeartbeatState(): void {
    try {
      const somaticState = getLastSomaticState();
      if (!somaticState) {
        return; // No somatic state yet - skip
      }
      
      // Build ProprioceptiveVector from somatic state
      const vector: ProprioceptiveVector = {
        sx1Version: 'sx1.v1',
        
        // Timestamps
        tick: this.state.tick as any,
        timestampMs: Date.now() as any,
        
        // Gradients (simplified - no history available)
        alignmentGradient: 0,
        coherenceGradient: 0,
        deformationVelocity: 0,
        
        // State snapshots
        basinEntropy: somaticState.entropy,
        activeBasinSIP: somaticState.winner || null,
        semanticTension: somaticState.competitionIntensity || 0,
        
        // Homeostasis signals
        atpFraction: 1.0 - somaticState.stress, // Inverse of stress as ATP proxy
        coherence: somaticState.coherence,
        stress: somaticState.stress,
        inhibition: somaticState.shouldDampen ? 0.5 : 0,
        
        // Governance signals
        vetoActive: false,
        tierSignal: 0.5, // Default heuristic tier
        
        // Verification metadata
        derivativeWindowTicks: 10,
      };
      
      const receipt = createWitnessReceipt(vector);
      if (receipt) {
        if (this.state.tick % 10 === 0) {
          console.log(`[SX1/WITNESS] Tick ${this.state.tick}: receipt added to ledger (entropy=${somaticState.entropy.toFixed(2)})`);
        }
      }
    } catch (e) {
      if (this.state.tick % 10 === 0) {
        console.log(`[SX1/WITNESS] Tick ${this.state.tick}: witness failed - ${e}`);
      }
    }
  }
  
  /**
   * Broadcast DMN (Default Mode Network) activity to SSE clients
   * This creates the organism's "internal monologue" visible in the UI
   * 
   * INTRA-LEARNING: DMN thoughts now route through basins for self-learning.
   * The organism learns from its own thinking, not just external signals.
   */
  private broadcastDMNActivity(): void {
    try {
      const somaticState = getLastSomaticState();
      const isProcessing = this.state.ticksSinceLastQuery < 10;
      const dmnPacket = generateDMNActivity(this.state.tick, somaticState, isProcessing);
      
      broadcastDMN(dmnPacket);
      
      // Intra-learning: route thought through manifold every 30 ticks (~3s).
      // Intra-learning: route thought through manifold every 3 ticks (~3s at 1Hz).
      const isIntraLearningTick = this.state.tick % 3 === 0;
      if (!isProcessing && isIntraLearningTick) {
        processThoughtForLearning(dmnPacket, somaticState).catch(err => {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[HEARTBEAT] Intra-learning error:', err);
          }
        });
        
        // INTROSPECTIVE CYCLING (Regime 2) — Every 30 seconds during idle
        if (this.state.tick % 30 === 0 && this.state.ticksSinceLastQuery > 5) {
          processIntrospectiveCycle()
            .then(result => {
              console.log(
                `[HEARTBEAT] Introspective cycle: dist=${result.distanceAfter.toFixed(2)} ` +
                `coh=${(result.coherenceAfter * 100).toFixed(0)}% ` +
                `basins=[${result.routedBasins.map(b => b.label.substring(0, 12)).join(',')}]`
              );
            })
            .catch(err => {
              // Introspection failure is non-fatal
              if (process.env.NODE_ENV === 'development') {
                console.warn('[HEARTBEAT] Introspection error:', err);
              }
            });
        }
        
        // SOCRATIC DIALOGUE — Every 5 minutes during idle
        if (SOCRATIC_DIALOGUE_ENABLED && 
            this.state.tick % SOCRATIC_DIALOGUE_INTERVAL === 0 && 
            this.state.ticksSinceLastQuery > 10) {
          this.triggerSocraticDialogue();
        }

        // SOCRATIC LEARNING LOOP — Every 20 ticks (~20 seconds) during idle
        if (this.state.tick % 20 === 0 && this.state.ticksSinceLastQuery > 5) {
          try {
            const { checkModeDiversityGate } = require('../mode-layer/mode-modulator');
            const gate = checkModeDiversityGate();

            if (gate.pass) {
              try {
                const { tickLearningLoop } = require('../../learning/socratic-wiring');
                tickLearningLoop();
              } catch { /* learning loop not wired yet */ }
            }

            // Langfuse trace for learning gate decisions (sampled)
            if (this.state.tick % 100 === 0) {
              try {
                const { createBioLLMTrace } = require('../../observability/langfuse');
                createBioLLMTrace('socratic-learning-gate', {
                  pass: gate.pass,
                  diversity: gate.diversity,
                  reason: gate.reason,
                  tick: this.state.tick,
                  currentMode: this.state.currentMode?.activeMode ?? 'unknown',
                });
              } catch { /* langfuse not available */ }
            }
          } catch { /* mode-layer not loaded */ }
        }
      }
    } catch (e) {
      // DMN broadcast failure is non-fatal
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // EVOLUTION FUNCTIONS
  // ═══════════════════════════════════════════════════════════════════════════
  
  // Cached trajectory buffer reference (lazy-loaded to avoid circular deps)
  private cachedTrajectoryBuffer: { tick: (t: number) => void; isHolding: () => boolean; getSynchrony: () => number; getTensionTrend: () => string } | null = null;
  private trajectoryBufferLoadAttempted: boolean = false;
  
  /**
   * Tick the trajectory buffer (working memory).
   * Advances Kuramoto oscillators and applies decay every heartbeat tick.
   * Thoughts fade naturally even without queries arriving.
   */
  private tickTrajectoryBuffer(): void {
    if (!this.cachedTrajectoryBuffer && !this.trajectoryBufferLoadAttempted) {
      this.trajectoryBufferLoadAttempted = true;
      try {
        this.cachedTrajectoryBuffer = getTrajectoryBuffer();
        console.log('[HEARTBEAT] Trajectory buffer (working memory) wired to heartbeat');
      } catch {
        this.trajectoryBufferLoadAttempted = false; // Allow retry
      }
    }
    
    if (this.cachedTrajectoryBuffer) {
      try {
        this.cachedTrajectoryBuffer.tick(this.state.tick);
        
        // Log working memory state every 10 ticks (~10s at 1Hz)
        if (this.state.tick % 10 === 0 && this.cachedTrajectoryBuffer.isHolding()) {
          console.log(
            `[TRAJECTORY/HEARTBEAT] Working memory active: ` +
            `synchrony=${this.cachedTrajectoryBuffer.getSynchrony().toFixed(3)} ` +
            `trend=${this.cachedTrajectoryBuffer.getTensionTrend()}`
          );
        }
      } catch (e) {
        // Non-fatal — working memory tick failure doesn't crash the organism
      }
    }
  }
  
  /**
   * Evolve Lorenz attractor one step
   */
  private evolveLorenz(): void {
    this.lorenzState = integrateRK4(this.lorenzState, LORENZ_DT);
    this.state.lorenz = { ...this.lorenzState };
  }
  
  /**
   * Continuous fatigue decay (slower than query-time decay)
   */
  private decayFatigueContinuously(): void {
    this.fatigueTracker.decayAllContinuous(CONTINUOUS_FATIGUE_DECAY);
  }
  
  /**
   * CD-4: Basin phase drift for basins with spin > 0
   * Spinning basins rotate their phase affecting frame-dragging on nearby queries.
   * Uses cached grid reference to avoid async in the hot path.
   */
  private applyBasinDrift(): void {
    // Try to cache grid reference once
    if (!this.cachedGrid && !this.gridLoadAttempted) {
      this.gridLoadAttempted = true;
      try {
        const grid = getGlobalGrid();
        if (grid) {
          this.cachedGrid = grid;
        }
      } catch {
        // Grid may not be available yet - will retry next time
        this.gridLoadAttempted = false; // Allow retry
      }
    }
    
    // Apply drift if grid is cached and initialized
    if (this.cachedGrid && this.cachedGrid.isInitialized()) {
      this.cachedGrid.driftBasinPhases(MAX_PHASE_DRIFT_PER_TICK);
    }
  }
  
  /**
   * Sleep pressure accumulates during idle
   */
  private accumulateSleepPressure(): void {
    this.state.idleTickCount++;
    this.state.ticksSinceLastQuery = this.state.idleTickCount;  // Keep in sync
    this.state.sleepPressure = Math.min(
      1.0,
      this.state.sleepPressure + SLEEP_PRESSURE_ACCUMULATION
    );

    // Mode Layer v1: Ambient mode baseline — tracks DMN/CEN drift between queries.
    try {
      const { detectModeState } = require('../mode-layer/mode-detector');
      this.state.currentMode = detectModeState({
        isDMN: this.state.idleTickCount > 5,
        idleTicks: this.state.idleTickCount,
        tick: this.state.tick,
      });
    } catch { /* mode layer not loaded yet */ }

    // Phase 2A: Tick Region Activation Layer temporal dynamics (STD/NE)
    try {
      const { tickRegionLayer } = require('../dynamics/region-activation-layer');
      tickRegionLayer(1.0);
    } catch { /* region layer not initialized yet */ }
  }
  
  /**
   * Trigger memory consolidation if idle too long
   */
  private checkConsolidationTrigger(): void {
    if (this.state.idleTickCount >= MAX_IDLE_TICKS) {
      console.log('[HEARTBEAT] Triggering memory consolidation (idle threshold)');
      
      const trigger: ConsolidationTrigger = {
        reason: 'IDLE_THRESHOLD',
        idleTicks: this.state.idleTickCount,
        sleepPressure: this.state.sleepPressure,
        timestamp: Date.now(),
      };
      
      // Emit consolidation event (non-blocking)
      if (this.onConsolidation) {
        this.onConsolidation(trigger);
      }
      
      // Reset idle counter (consolidation handles the rest)
      this.state.idleTickCount = 0;
      this.state.sleepPressure = 0;
    }
  }
  
  /**
   * CD-7: Pressure field operations
   * - Lazy decay happens on cell access (O(1))
   * - Hotspot detection: scan active cells for tributary thresholds
   * - Pruning: remove expired cells periodically
   */
  private decayPressureField(): void {
    // Try to cache pressure field reference once
    if (!this.cachedPressureField && !this.pressureFieldLoadAttempted) {
      this.pressureFieldLoadAttempted = true;
      try {
        const field = getPressureField();
        if (field) {
          this.cachedPressureField = field;
        }
      } catch {
        // Pressure field may not be available yet - will retry next time
        this.pressureFieldLoadAttempted = false;
      }
    }
    
    if (!this.cachedPressureField || !this.cachedPressureField.isInitialized()) {
      return;
    }
    
    // Hotspot detection: scan active set for tributaries every HOTSPOT_CHECK_INTERVAL ticks
    if (this.state.tick % HOTSPOT_CHECK_INTERVAL === 0) {
      const proposed = this.cachedPressureField.scanActiveSetForTributaries();
      if (proposed > 0) {
        console.log(`[HEARTBEAT] Pressure scan found ${proposed} tributary candidates`);
      }
    }
    
    // Prune expired cells every PRUNE_INTERVAL ticks
    if (this.state.tick % PRUNE_INTERVAL === 0) {
      const pruned = this.cachedPressureField.pruneExpiredCells();
      if (pruned > 0) {
        console.log(`[HEARTBEAT] Pruned ${pruned} expired pressure cells`);
      }
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // RIVER PROCESSING (CD-9)
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * CD-9: Process one river article per interval
   * Non-blocking: failures do not crash heartbeat
   */
  private processRiverArticle(): void {
    // Get river controller (already imported at top of file)
    if (!this.cachedRiverController) {
      try {
        this.cachedRiverController = getRiverController();
      } catch (e) {
        console.error('[HEARTBEAT] Failed to get river controller:', e);
        return;
      }
    }
    
    if (!this.cachedRiverController.isRunning()) {
      return;
    }
    
    // Non-blocking async processing
    this.cachedRiverController.processNext().catch((error: unknown) => {
      console.error('[HEARTBEAT] River processing error (non-fatal):', error);
    });
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // L5 LEARNING (Autonomous Semantic Learning)
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * L5: Drive the learning loop tick
   * Non-blocking: learning runs alongside other organism functions
   */
  private processLearningTick(): void {
    // Lazy-load learning loop
    if (!this.cachedLearningLoop && !this.learningLoopLoadAttempted) {
      this.learningLoopLoadAttempted = true;
      try {
        this.cachedLearningLoop = getLearningLoop();
        
        // Wire dependencies
        const basinEngine = getGlobalBasinEngine();
        const pollinationEngine = getGlobalPollinationEngine();
        this.cachedLearningLoop.setBasinEngine(basinEngine);
        this.cachedLearningLoop.setPollinationEngine(pollinationEngine);
        
        this.cachedLearningLoop.start();
        console.log('[HEARTBEAT] L5 Learning loop initialized with basin engine and started');
      } catch (e) {
        console.error('[HEARTBEAT] Failed to initialize learning loop:', e);
        this.learningLoopLoadAttempted = false; // Allow retry
        return;
      }
    }
    
    if (this.cachedLearningLoop && this.cachedLearningLoop.isRunning()) {
      try {
        this.cachedLearningLoop.onTick(this.state.tick);
      } catch (e) {
        console.error('[HEARTBEAT] Learning tick error (non-fatal):', e);
      }
    }
  }
  
  /**
   * Get learning loop for external configuration
   */
  getLearningLoop(): LearningLoop | null {
    return this.cachedLearningLoop;
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // SOCRATIC TRAINING (COGITO↔ERGO_SUM DIALOGIC LEARNING)
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * L5: Drive the Socratic training loop tick
   * Non-blocking: training runs alongside other organism functions
   */
  private processSocraticTrainingTick(): void {
    // Lazy-start the Socratic training loop
    if (!socraticTrainingLoop.isRunning && !this.socraticTrainingAttempted) {
      this.socraticTrainingAttempted = true;
      try {
        socraticTrainingLoop.start();
        console.log('[HEARTBEAT] Socratic training loop started (COGITO↔ERGO_SUM dialogue)');
      } catch (e) {
        console.error('[HEARTBEAT] Failed to start Socratic training:', e);
        this.socraticTrainingAttempted = false; // Allow retry
        return;
      }
    }
    
    if (socraticTrainingLoop.isRunning) {
      try {
        socraticTrainingLoop.tick(this.state.tick);
      } catch (e) {
        console.error('[HEARTBEAT] Socratic training tick error (non-fatal):', e);
      }
    }
  }
  
  /**
   * Get Socratic training loop for external queries
   */
  getSocraticTrainingLoop(): SocraticTrainingLoop {
    return socraticTrainingLoop;
  }
  
  /**
   * L5: Process Socratic Controller tick (dual-trajectory anamnesis)
   * Runs on SOCRATIC_CONTROLLER_INTERVAL (200 ticks = 20s)
   */
  private processSocraticControllerTick(): void {
    // Lazy-start the Socratic Controller
    if (!this.socraticController && !this.socraticControllerAttempted) {
      this.socraticControllerAttempted = true;
      try {
        this.socraticController = new SocraticTrainingController();
        this.socraticController.start();
        console.log('[HEARTBEAT] Socratic Controller started (dual-trajectory anamnesis)');
      } catch (e) {
        console.error('[HEARTBEAT] Failed to start Socratic Controller:', e);
        this.socraticControllerAttempted = false;
        return;
      }
    }
    
    if (this.socraticController?.isRunning) {
      try {
        this.socraticController.tick(this.state.tick);
      } catch (e) {
        console.error('[HEARTBEAT] Socratic Controller tick error (non-fatal):', e);
      }
    }
  }
  
  /**
   * Get Socratic Controller for external queries
   */
  getSocraticController(): SocraticTrainingController | null {
    return this.socraticController;
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // SOCRATIC DIALOGUE ENGINE (NEW - Routes through full probability field)
  // ═══════════════════════════════════════════════════════════════════════════
  
  private socraticDialogueInitialized = false;
  
  /**
   * Trigger an autonomous Socratic dialogue.
   * The organism talks to itself through COGITO ↔ ERGO_SUM dialogue:
   *   - COGITO proposes theses
   *   - ERGO_SUM challenges through Socratic questions
   *   - Phases: THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS
   * 
   * Each turn routes through the REAL processing pipeline, generating
   * Hebbian learning signals and pressure for arborization.
   */
  private async triggerSocraticDialogue(): Promise<void> {
    try {
      // Lazy initialization
      if (!this.socraticDialogueInitialized) {
        await initializeSocraticDialogue();
        this.socraticDialogueInitialized = true;
        console.log('[HEARTBEAT] Socratic Dialogue Engine initialized');
      }
      
      if (!isSocraticReady()) {
        console.warn('[HEARTBEAT] Socratic Dialogue Engine not ready, skipping');
        return;
      }
      
      const engine = getSocraticEngine();
      
      // Skip if already running a dialogue
      if (engine.getStats().isRunning) {
        return;
      }
      
      console.log('[HEARTBEAT] Starting autonomous Socratic dialogue...');
      
      // Run autonomous cycle (selects thesis based on organism state)
      const dialogue = await engine.autonomousCycle();
      
      if (dialogue) {
        console.log(
          `[HEARTBEAT] Socratic dialogue complete: ${dialogue.totalTurns} turns, ` +
          `synthesis=${dialogue.reachedSynthesis}, anamnesis=${dialogue.reachedAnamnesis}, ` +
          `coherence=${dialogue.finalCoherence.toFixed(3)}, ` +
          `emergent=${dialogue.emergentStatements.length}`
        );
      }
    } catch (error) {
      // Socratic dialogue failure is non-fatal
      console.error('[HEARTBEAT] Socratic dialogue error:', error);
    }
  }
  
  private pollinationSeederInitialized = false;
  
  /**
   * Process pollination tick - Poggio binary tree branching
   * Creates L2+ composed basins from L1 primitives using d=2 fan-in constraint
   */
  private processPollinationTick(): void {
    try {
      const seeder = getGlobalBasinSeeder();
      const scheduler = getGlobalPollinationScheduler();
      
      if (!this.pollinationSeederInitialized) {
        const seedResults = seeder.initialize();
        console.log(`[HEARTBEAT] Poggio seeder: ${seedResults.length} L1 primitives`);
        
        // Also force first pollination
        const basinEngine = getGlobalBasinEngine();
        const allBasins = basinEngine.getAllBasins();
        console.log(`[HEARTBEAT] Basin engine has ${allBasins.length} basins after seeding`);
        
        this.pollinationSeederInitialized = true;
      }
      
      scheduler.tick();
    } catch (e) {
      // Non-fatal - pollination is optional
      console.error('[HEARTBEAT] Pollination tick error:', e);
    }
  }
  
  /**
   * Process geological shift tick - 24hr cycle for basin hardening/pruning
   * 
   * Unlike pollination (which creates new basins), geological shift:
   * - HARDENS high-pressure tributaries into permanent basins
   * - PRUNES dormant, shallow basins
   * - MERGES basins that have grown too close together
   * 
   * This is coordinate-aware processing within the existing semantic manifold.
   */
  private processGeologicalShiftTick(): void {
    try {
      const geologicalProcessor = getGeologicalProcessor();
      
      // Check if 24hr cycle is due
      if (geologicalProcessor.shouldRunCycle()) {
        console.log(`[HEARTBEAT] 🌍 Geological shift cycle triggered`);
        
        // Run the geological cycle (async but we don't await - it's a background process)
        geologicalProcessor.runCycle().then(report => {
          console.log(`[HEARTBEAT] 🌍 Geological cycle complete: +${report.hardenings.length} hardened, -${report.prunings.length} pruned, ${report.merges.length} merged`);
        }).catch(e => {
          console.error('[HEARTBEAT] Geological cycle error:', e);
        });
      }
    } catch (e) {
      // Non-fatal - geological shift is optional
      console.error('[HEARTBEAT] Geological tick error:', e);
    }
  }
  
  /**
   * Process arborization tick - structural plasticity
   * 
   * The organism grows WHERE IT THINKS MOST.
   * - Monitors pressure hotspots for VAMP maturity (NASCENT → ACCUMULATING → MATURE → STABILIZED)
   * - Triggers branching from mature synaptic sites (78-81% rule from biology)
   * - Prunes branches that don't earn their keep (Long-Term Depression)
   * 
   * This is axonal arborization: new neural pathways grow from high-pressure sites.
   */
  private processArborizationTick(): void {
    try {
      const arborizationManager = getArborizationManager();
      const branchingEngine = getBranchingTrailEngine();
      
      // 1. Get pressure hotspots and feed to arborization manager
      const pressureField = getPressureField();
      
      if (pressureField && pressureField.isInitialized()) {
        const snapshot = pressureField.getSnapshot();
        
        // Convert pressure hotspots to arborization format
        const hotspots: PressureHotspot[] = snapshot.hotspots.map((h: any) => ({
          key: h.key,
          coord: { x: h.coord.u / 255, y: h.coord.v / 255, z: h.coord.w / 255 },
          pressure: h.pressure,
          queryCount: h.queryCount,
          age: h.age,
          convergence: h.convergence,
          nearestBasinId: null,
          fluxVector: { x: h.fluxVector.du, y: h.fluxVector.dv, z: h.fluxVector.dw },
        }));
        
        arborizationManager.updateHotspots(hotspots);
        
        if (this.state.tick % 10 === 0) {
          const stats = arborizationManager.getStats();
          console.log(`[ARBORIZATION] Fed ${hotspots.length} hotspots → ${stats.hotspots.nascent}N/${stats.hotspots.accumulating}A/${stats.hotspots.mature}M/${stats.hotspots.stabilized}S`);
        }
      } else if (this.state.tick % 10 === 0) {
        console.log(`[ARBORIZATION] No pressure field snapshot available`);
      }
      
      // 2. Check if arborization should trigger
      const reflectiveLoop = getReflectiveLoop();
      const reflectiveStats = reflectiveLoop.getStats();
      const dialecticPressure = reflectiveStats.averageDialecticPressure;
      
      const arborizationEvents = arborizationManager.evaluateArborization(dialecticPressure);
      
      // 3. For each arborization event, launch branching exploration
      for (const event of arborizationEvents) {
        console.log(`[ARBORIZATION] 🌳 Branching from ${event.hotspotKey} (pressure=${event.synapticPressure.toFixed(2)}, VAMP=${event.vampStatus})`);
        console.log(`[ARBORIZATION]   Reason: ${event.triggerReason}`);
        console.log(`[ARBORIZATION]   Spawning ${event.branchesSpawned} branches`);
        
        // Convert manifold coordinate to Babel coordinate for branching engine
        const babelCoord = {
          u: Math.round(event.anchorCoordinate.x * 255),
          v: Math.round(event.anchorCoordinate.y * 255),
          w: Math.round(event.anchorCoordinate.z * 255),
        };
        
        // Run branching exploration to discover basins
        try {
          const basinEngine = getGlobalBasinEngine();
          const allBasins = basinEngine.getAllBasins();
          
          // Create callbacks for branching engine
          // getNextBasins: returns neighboring basins from a given basin
          const getNextBasins = (basinId: string) => {
            // Return up to 5 random basins as neighbors
            const neighbors = allBasins
              .filter(b => b.id !== basinId)
              .slice(0, 5)
              .map(basin => ({
                id: basin.id,
                score: 0.3 + Math.random() * 0.7, // Random score 0.3-1.0
                coord: {
                  u: basin.center.u,
                  v: basin.center.v,
                  w: basin.center.w ?? 0,
                },
              }));
            return neighbors;
          };
          
          // computeEntropy: entropy from basin scores
          const computeEntropy = (scores: number[]): number => {
            if (scores.length === 0) return 0;
            const max = Math.max(...scores);
            const normalized = scores.map(s => s / max);
            return normalized.reduce((sum, p) => sum - (p > 0 ? p * Math.log(p) : 0), 0);
          };
          
          // getSemanticVector: simplified - return random vector
          const getSemanticVector = (basinId: string): number[] => {
            return Array(8).fill(0).map(() => Math.random());
          };
          
          const explorationResult = branchingEngine.explore(
            `basin_${event.hotspotKey}`, // Start basin
            babelCoord,
            event.branchesSpawned * 3, // Max steps
            getNextBasins,
            computeEntropy,
            getSemanticVector,
          );
          
          console.log(`[ARBORIZATION]   Exploration: ${explorationResult.trailTree.length} branches, ${explorationResult.totalBranches} basins discovered`);
          
          // Track the branches FIRST (before indexing, so recordBasinDiscovery works)
          for (const branch of explorationResult.trailTree) {
            arborizationManager.trackBranch(branch.branchId, event.hotspotKey, event.anchorCoordinate);
          }
          
          // THEN index the exploration for reward attribution
          const rewardWiring = getArborizationRewardWiring();
          rewardWiring.indexExplorationResult(explorationResult);
        } catch (e) {
          // Fallback: just track placeholder branches if exploration fails
          console.log(`[ARBORIZATION]   Exploration failed, tracking placeholder branches: ${e}`);
          for (let i = 0; i < event.branchesSpawned; i++) {
            const branchId = `${event.eventId}_branch_${i}`;
            arborizationManager.trackBranch(branchId, event.hotspotKey, event.anchorCoordinate);
          }
        }
      }
      
      // 4. COHERENCE REWARD CHANNEL (every 10 ticks = ~1s)
      // Reward branches that discovered basins that are currently active
      // This is the "participation trophy" that keeps useful branches alive
      if (this.state.tick % 10 === 0) {
        try {
          const rewardWiring = getArborizationRewardWiring();
          const basinEngine = getGlobalBasinEngine();
          const allBasins = basinEngine.getAllBasins();
          
          // Get active basin IDs (basins with recent activity)
          const activeBasinIds = allBasins
            .filter(b => b.activationCount > 0)
            .slice(0, 20) // Limit to top 20
            .map(b => b.id);
          
          // Get somatic state for coherence
          const somaticState = getLastSomaticState();
          const coherence = somaticState?.coherence ?? 0.7;
          
          if (activeBasinIds.length > 0 && coherence >= 0.7) {
            rewardWiring.onHeartbeatCoherence(coherence, activeBasinIds);
          }
        } catch (e) {
          // Reward wiring failure is non-fatal
        }
      }
      
      // 5. Periodic pruning (every ~30 seconds at 1Hz)
      if (this.state.tick % 30 === 0) {
        const pruningResult = arborizationManager.prune();
        if (pruningResult.pruned.length > 0 || pruningResult.stabilized.length > 0) {
          console.log(`[ARBORIZATION] ✂️ Pruning sweep: ${pruningResult.pruned.length} retracted, ${pruningResult.stabilized.length} VAMP+ stabilized, avg health=${pruningResult.averageHealth.toFixed(2)}`);
        }
      }
      
      // 6. Log stats periodically (~10 seconds at 1Hz)
      if (this.state.tick % 10 === 0) {
        const stats = arborizationManager.getStats();
        const rewardStats = getArborizationRewardWiring().getStats();
        if (stats.hotspots.mature > 0 || stats.branches.total > 0) {
          console.log(`[ARBORIZATION] Hotspots: ${stats.hotspots.nascent}N/${stats.hotspots.accumulating}A/${stats.hotspots.mature}M/${stats.hotspots.stabilized}S | Branches: ${stats.branches.total} (${stats.branches.vampPositive} VAMP+) | Rewards: ${rewardStats.rewards.total}`);
        }
      }
    } catch (e) {
      if (this.state.tick % 10 === 0) {
        console.error('[HEARTBEAT] Arborization tick error:', e);
      }
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // BILATERAL HEMISPHERE BRIDGE
  //
  // STRUCTURAL PATTERN: Resolve getHemisphereBridge() fresh every tick.
  // DO NOT cache the bridge reference. initializeBridge() replaces the
  // global singleton, so a cached reference becomes stale. Fresh resolution
  // per tick is immune to initialization order regardless of boot sequence.
  // One function call per tick to resolve a singleton is negligible overhead.
  // ═══════════════════════════════════════════════════════════════════════════
  
  private _bridgeTickCalls = 0;
  private _bridgeEmitCalls = 0;
  private _bridgeLastError: string | null = null;
  private _bridgeLoggedOnce = false;

  private processBridgeTick(): void {
    this._bridgeTickCalls++;
    
    try {
      // Resolve fresh every tick — no stale references possible
      const bridge = getHemisphereBridge();
      if (!bridge || !bridge.getConfig().enabled) return;
      
      // Log once when bridge first becomes available
      if (!this._bridgeLoggedOnce) {
        this._bridgeLoggedOnce = true;
        console.log(`[HEARTBEAT] Bilateral bridge active — peer: ${bridge.getConfig().peerUrl}`);
      }
      
      this._bridgeEmitCalls++;
      bridge.emitPeriodicDigest(this.state.tick).catch((err) => {
        this._bridgeLastError = err instanceof Error ? err.message : String(err);
      });
    } catch (err) {
      this._bridgeLastError = err instanceof Error ? err.message : String(err);
    }
  }

  private processSecGathererTick(): void {
    try {
      const { processNewFilings } = require('../../knowledge/sec-gatherer');
      processNewFilings().catch((err: Error) => {
        console.error('[HEARTBEAT] SEC gatherer failed:', err.message);
      });
    } catch (err) {
      // SEC gatherer module not available -- non-fatal
    }
  }
  
  /**
   * Emit a bridge event (called externally when pollination/rumination occurs).
   * This allows other subsystems to push significant events to the peer.
   */
  async emitBridgeEvent(event: { type: string; thought?: string; basinAnchor?: string; tension?: number; coordinates?: any; hierarchyLevel?: number; parentAnchors?: string[] }): Promise<void> {
    try {
      const bridge = getHemisphereBridge();
      if (!bridge || !bridge.getConfig().enabled) return;
      await bridge.emitEvent(event as any, this.state.tick);
    } catch {
      // Non-fatal
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // COUNSEL SYSTEM — The Endocrine Loop
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Run Counsel diagnostics — read organism state, generate packets.
   * The diagnostician observes and prescribes. The VM executes.
   */
  private runCounselDiagnosticTick(): void {
    try {
      const generated = runCounselDiagnostics(this.state.tick);
      if (generated > 0 && this.state.tick % 50 === 0) {
        console.log(`[COUNSEL/DIAG] Generated ${generated} packet(s) at tick ${this.state.tick}`);
      }
    } catch {
      // Non-fatal — diagnostics continue next cycle
    }
  }
  
  /**
   * Run Counsel VM — consume and execute one packet per tick.
   * Respects governance mode: ACTIVE executes all, OBSERVE_ONLY blocks mutatives, STASIS skips.
   */
  private runCounselVMTick(): void {
    try {
      executeCounselTick(this.state.tick);
    } catch {
      // Non-fatal — VM continues next tick
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // GENETIC EXPRESSION & IMMUNE SYSTEM
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Update chromosome expression levels from organism state.
   * The genome reads the organism's cognitive health and adjusts accordingly.
   * CHR7 (metabolic), CHR9 (growth), CHR12 (pruning), CHR3 (executive).
   * CHR6 (governance) is constitutional — always 1.0, never changes.
   */
  private updateGeneticExpression(): void {
    try {
      const controller = getExpressionController();
      const basinEngine = getGlobalBasinEngine();
      const pollinationEngine = getGlobalPollinationEngine();
      
      // Build organism state from live data
      const allBasins = basinEngine.getAllBasins();
      const totalCorridorWeight = allBasins.reduce((sum, b) => sum + (b.stability || 0), 0);
      
      controller.update({
        totalCorridorWeight,
        synthesisRate: 0.5, // TODO: wire to actual synthesis tracking
        aporiaRate: 0.1,    // TODO: wire to actual aporia tracking
        basinCount: allBasins.length,
        averageCoherence: 0.6, // TODO: wire to actual coherence metric
      });
      
      if (this.state.tick % 100 === 0) {
        const stats = controller.getStats();
        console.log(
          `[GENETICS/EXPRESSION] CHR9=${stats.levels.chr9_growth.toFixed(3)} ` +
          `CHR7=${stats.levels.chr7_metabolic.toFixed(3)} ` +
          `CHR12=${stats.levels.chr12_death.toFixed(3)} ` +
          `(${allBasins.length} basins, corridor_wt=${totalCorridorWeight.toFixed(1)})`
        );
      }
    } catch {
      // Non-fatal — expression continues at current levels
    }
  }

  /**
   * Process immune disposal — clear flagged proteins and cool fever.
   * The immune system removes misfolded proteins that could corrupt cognition.
   */
  private processImmuneDisposal(): void {
    try {
      const disposed = executeImmuneDisposal();
      cooldownFever(0.05);
      
      if (disposed > 0) {
        const fever = getFeverLevel();
        console.log(
          `[GENETICS/IMMUNE] Disposed ${disposed} flagged protein(s), fever=${fever.toFixed(2)}`
        );
      }
    } catch {
      // Non-fatal
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WORM CHECKPOINTS
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Emit periodic WORM checkpoint
   */
  private emitCheckpoint(): void {
    const fatigueSnapshot = this.getFatigueSnapshot();
    const basinDrift = DRIFT_ENABLED ? this.getBasinDriftSummary() : undefined;
    
    const checkpoint: HeartbeatCheckpoint = {
      type: 'HEARTBEAT_CHECKPOINT',
      tick: this.state.tick,
      timestamp: Date.now(),
      lorenzState: { ...this.state.lorenz },
      fatigueSnapshot,
      sleepPressure: this.state.sleepPressure,
      idleTickCount: this.state.idleTickCount,
      basinDrift,
      previousCheckpointHash: this.lastCheckpointHash,
      hash: '', // Computed below
    };
    
    checkpoint.hash = this.computeCheckpointHash(checkpoint);
    this.lastCheckpointHash = checkpoint.hash;
    
    // Emit to WORM (non-blocking)
    if (this.onCheckpoint) {
      this.onCheckpoint(checkpoint);
    }
    
    // Log periodic status
    console.log(`[HEARTBEAT] Checkpoint tick=${this.state.tick} lorenz=(${this.state.lorenz.x.toFixed(2)}, ${this.state.lorenz.y.toFixed(2)}, ${this.state.lorenz.z.toFixed(2)}) sleepPressure=${this.state.sleepPressure.toFixed(4)}`);
  }
  
  /**
   * Get fatigue snapshot for checkpoint
   */
  private getFatigueSnapshot(): FatigueSnapshot {
    const stats = this.fatigueTracker.getStats();
    return {
      activeTowers: stats.trackedEntities,
      totalFatigue: stats.totalRecentHits,
      mostFatigued: stats.mostFatigued,
    };
  }
  
  /**
   * Get basin drift summary
   */
  private getBasinDriftSummary(): BasinDriftSummary {
    // Placeholder - will be populated in CD-4
    return {
      driftedBasins: 0,
      totalPhaseChange: 0,
    };
  }
  
  /**
   * Compute hash for checkpoint chain
   */
  private computeCheckpointHash(checkpoint: HeartbeatCheckpoint): string {
    const data = JSON.stringify({
      ...checkpoint,
      hash: undefined,
    });
    return createHash('sha256').update(data).digest('hex').slice(0, 16);
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // TELEMETRY
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Update telemetry with heartbeat state
   */
  private updateTelemetry(): void {
    if (this.onTelemetryUpdate) {
      this.onTelemetryUpdate({
        tick: this.state.tick,
        lorenz: { ...this.state.lorenz },
        sleepPressure: this.state.sleepPressure,
        idleTickCount: this.state.idleTickCount,
        isAlive: this.state.isRunning && !this.state.isPaused,
      });
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // QUERY INTERACTION
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Called when a query arrives - reset idle state
   */
  onQueryReceived(): void {
    this.state.idleTickCount = 0;
    this.state.sleepPressure = Math.max(
      0,
      this.state.sleepPressure - SLEEP_PRESSURE_DECAY_ON_QUERY
    );

    // Signal the tick rate controller to promote toward ACTIVE band
    if (this.tickRateController) {
      this.tickRateController.onQueryReceived();
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC ACCESSORS
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Get current heartbeat state (for queries to sample)
   */
  getState(): HeartbeatState {
    return { ...this.state };
  }
  
  /**
   * Get current Lorenz state (queries MUST use this instead of creating fresh)
   */
  getLorenzState(): LorenzState {
    return { ...this.lorenzState };
  }
  
  /**
   * Get current tick number
   */
  getTick(): number {
    return this.state.tick;
  }
  
  /**
   * Check if heartbeat is running
   */
  isAlive(): boolean {
    return this.state.isRunning && !this.state.isPaused;
  }
  
  /**
   * Get health status for monitoring
   */
  getHealth(): HeartbeatHealth & { _tickRate?: any; _bridgeDiag?: any; _counselDiag?: any; _cognitiveMode?: any; _heap?: any } {
    const now = Date.now();
    const mem = process.memoryUsage();
    return {
      isAlive: this.state.isRunning && !this.state.isPaused,
      tick: this.state.tick,
      lastPulseMs: this.state.lastHeartbeatMs,
      timeSinceLastPulse: now - this.state.lastHeartbeatMs,
      lorenzState: { ...this.state.lorenz },
      sleepPressure: this.state.sleepPressure,
      idleTickCount: this.state.idleTickCount,
      nextCheckpointIn: CHECKPOINT_INTERVAL_TICKS - (this.state.tick % CHECKPOINT_INTERVAL_TICKS),
      watchdogTriggered: this.watchdogTriggered,
      _tickRate: this.tickRateController?.getStatus() ?? null,
      _bridgeDiag: {
        bridgeTickCalls: this._bridgeTickCalls,
        bridgeEmitCalls: this._bridgeEmitCalls,
        bridgeLastError: this._bridgeLastError,
        bridgeLoggedOnce: this._bridgeLoggedOnce,
      },
      _counselDiag: {
        mode: getCounselMode(),
        mailbox: getMailboxStats(),
        vm: getCounselVMStatus(),
        diagnostics: getCounselDiagnosticStatus(),
        governance: getCounselGovernanceStatus(),
      },
      _cognitiveMode: this.state.currentMode ?? null,
      _heap: {
        heapUsedMB: Math.round(mem.heapUsed / 1048576),
        heapTotalMB: Math.round(mem.heapTotal / 1048576),
        rssMB: Math.round(mem.rss / 1048576),
        externalMB: Math.round(mem.external / 1048576),
      },
    };
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // EVENT HANDLERS
  // ═══════════════════════════════════════════════════════════════════════════
  
  /**
   * Set checkpoint callback (for WORM logging)
   */
  setOnCheckpoint(callback: (checkpoint: HeartbeatCheckpoint) => void): void {
    this.onCheckpoint = callback;
  }
  
  /**
   * Set consolidation callback
   */
  setOnConsolidation(callback: (trigger: ConsolidationTrigger) => void): void {
    this.onConsolidation = callback;
  }
  
  /**
   * Set telemetry update callback
   */
  setOnTelemetryUpdate(callback: (update: HeartbeatTelemetryUpdate) => void): void {
    this.onTelemetryUpdate = callback;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════════

let globalHeartbeat: OrganismHeartbeat | null = null;

/**
 * Get global organism heartbeat instance
 */
export function getOrganismHeartbeat(): OrganismHeartbeat {
  if (!globalHeartbeat) {
    globalHeartbeat = new OrganismHeartbeat();
  }
  return globalHeartbeat;
}

/**
 * Create new organism heartbeat (for testing)
 */
export function createOrganismHeartbeat(config?: {
  initialLorenz?: LorenzState;
  fatigueTracker?: FatigueTracker;
}): OrganismHeartbeat {
  return new OrganismHeartbeat(config);
}

/**
 * Start the global heartbeat
 * 
 * @l5-compliant Wires consolidation lifecycle to heartbeat triggers
 */
export function startGlobalHeartbeat(): void {
  const heartbeat = getOrganismHeartbeat();
  
  // L5 FIX: Wire consolidation lifecycle to heartbeat
  // This ensures the consolidation state machine advances when triggered
  try {
    // Dynamic import to avoid circular dependencies
    import('../../memory/consolidation-phases').then(({ getConsolidationLifecycle }) => {
      const lifecycle = getConsolidationLifecycle();
      heartbeat.setOnConsolidation((trigger: ConsolidationTrigger) => {
        console.log(`[Heartbeat] Consolidation trigger: ${trigger.reason} at idle ticks ${trigger.idleTicks}`);
        const result = lifecycle.beginConsolidation(trigger.idleTicks, trigger.timestamp ?? Date.now());
        if (result.success) {
          console.log(`[Consolidation] Phase transition: ${result.fromPhase} → ${result.toPhase}`);
        }
      });
      console.log('[Heartbeat] Consolidation lifecycle wired');
    }).catch(err => {
      console.warn('[Heartbeat] Could not wire consolidation lifecycle:', err);
    });
  } catch (wireErr) {
    console.warn('[Heartbeat] Consolidation wiring error:', wireErr);
  }
  
  heartbeat.start();
}

/**
 * Stop the global heartbeat
 */
export function stopGlobalHeartbeat(): void {
  if (globalHeartbeat) {
    globalHeartbeat.stop();
  }
}

/**
 * V5 D3: Check if heartbeat is running
 * Used by startup health check to verify organism is alive
 */
export function isHeartbeatRunning(): boolean {
  if (!globalHeartbeat) return false;
  return globalHeartbeat.isAlive();
}
