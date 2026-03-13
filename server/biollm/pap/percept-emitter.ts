/**
 * BIOLLM Percept Emitter
 * 
 * This is the organism's "visual cortex" - it produces the Percept Packets
 * that the UI renders. The emitter has TOTAL AUTHORITY over what the UI sees.
 * 
 * INTEGRATION POINTS:
 * - metabolism/ → ATP, stress, sleep state
 * - memory/condensation-protocol.ts → Active basins, cold archive
 * - cube/semantic-tower-grid.ts → Tower states
 * - telemetry/ → Kondo, Lorenz, homeostasis
 * - constitutional/worm/ → WORM receipts
 */

import {
  PerceptPacket,
  BabelCoordinate,
  ManifoldViewport,
  GravityWell,
  TowerGrid,
  Tower,
  PhaseLockState,
  Telemetry,
  DistortionField,
  WORMReceipt,
  TransitionType,
  SEMANTIC_REGIONS,
  babelDistance,
  getGravitationalPull,
  hashState,
  DecoherenceState,
  QueryPhase,
  QuerySpectralSignature,
  SeededTower,
  QuerySpectrum,
  TowerGenesisReceipt,
  ENERGY_CAP,
  MAX_TICKS_PER_PHASE,
  L5ObserverState,
  SystemTruthFrame,
} from './pap-types';

import {
  subsystemTracker,
  getSubsystemStatus,
  getChainIndex,
  getTruthQuality,
  getInstanceId,
  getDeployId,
} from './subsystem-tracker';

import {
  wingObserver,
  nearMissWitness,
  basinPotentiationFlagger,
  identitySeedManager,
} from '../organism/observer';

// SX1 Proprioceptive Integration
import { processTelemetryForSX1, logSX1State } from '../sx1/sx1-telemetry-bridge';

import { getMetabolicEngine } from '../organism/metabolism/metabolic-engine';
import { getActiveBasins, getMemoryStats } from '../organism/memory/condensation-protocol';
import { getGlobalGrid } from '../organism/cube/semantic-tower-grid';
import type { MemoryBasin } from '../organism/memory/types';

// ============================================================================
// ORGANISM STATE
// ============================================================================

interface OrganismState {
  tick: number;
  stateHash: string;
  viewport: ManifoldViewport;
  currentQuery: string | null;
  querySemanticPosition: BabelCoordinate | null;
  processingState: 'IDLE' | 'NAVIGATING' | 'LOCKED' | 'CRYSTALLIZING';
  phaseLockState: PhaseLockState;
  crystallization: {
    active: boolean;
    progress: number;
    partialOutput: string;
    confidence: number;
    stepsCompleted: number;
    stepsTotal: number;
  };
  receipts: WORMReceipt[];
  receiptChainHead: string;
  lorenzState: { x: number; y: number; z: number };
  // Tower decoherence state
  decoherence: DecoherenceState;
  towerAmplitudes: Map<string, { amplitude: number; eigenfreq: number; phaseOffset: number }>;
  // L5: Seeded tower lattice - materialized substrate
  seededTowers: SeededTower[];
  querySpectrum: QuerySpectrum | null;
}

// ============================================================================
// PERCEPT EMITTER CLASS
// ============================================================================

class PerceptEmitter {
  private state: OrganismState;
  private lastEmitTime: number = Date.now();
  private readonly DECAY_LAMBDA = 0.00001;
  private readonly MIN_DEPTH = 0.5;

  constructor() {
    this.state = this.initializeState();
  }

  private initializeState(): OrganismState {
    return {
      tick: 0,
      stateHash: '00000000',
      viewport: {
        center: { u: 128, v: 128, w: 128 },
        zoom: 1.0,
        rotation: 0,
        projection: '2D_UV'
      },
      currentQuery: null,
      querySemanticPosition: null,
      processingState: 'IDLE',
      phaseLockState: {
        active: false,
        candidates: [],
        winner: null,
        lockThreshold: 0.85,
        lockAchievedAt: null,
        evidence: {
          queryHash: '',
          basinId: null,
          kondoScreening: 0,
          voteRatio: 0
        }
      },
      crystallization: {
        active: false,
        progress: 0,
        partialOutput: '',
        confidence: 0,
        stepsCompleted: 0,
        stepsTotal: 0
      },
      receipts: [],
      receiptChainHead: 'genesis',
      lorenzState: { x: 1, y: 1, z: 1 },
      decoherence: {
        phase: 'IDLE',
        ticksInPhase: 0,
        querySignature: null,
        phaseThreshold: 0.3,
        energyCap: ENERGY_CAP,
        convergenceTarget: null
      },
      towerAmplitudes: new Map(),
      // L5: Initialize empty lattice
      seededTowers: [],
      querySpectrum: null
    };
  }

  public tick(): void {
    this.state.tick++;
    this.updateLorenz();
    this.updateDecoherence();
    this.state.stateHash = this.computeStateHash();
  }

  /**
   * L5: Vector-aware phase mismatch computation.
   * Towers compete against the entire query chord, not just ω₀.
   */
  private computePhaseMismatch(
    tower: { eigenfreq: number; phaseOffset: number },
    spectrum: QuerySpectralSignature,
    tick: number
  ): number {
    let mismatch = 0;

    for (let k = 0; k < 5 && k < spectrum.frequencies.length; k++) {
      const qφ = spectrum.frequencies[k] * tick + (spectrum.phases[k] || 0);
      const tφ = tower.eigenfreq * tick + tower.phaseOffset;
      mismatch += Math.abs(Math.sin(qφ - tφ)) / (k + 1); // Weighted by harmonic order
    }

    return mismatch / 5;
  }

  /**
   * L5: Compute amplitude variance for phase transition detection.
   * Variance captures competition, which is the real physical signal.
   */
  private computeAmplitudeVariance(): number {
    if (this.state.seededTowers.length === 0) return 0;
    
    const amplitudes = this.state.seededTowers.map(t => t.amplitude);
    const mean = amplitudes.reduce((a, b) => a + b, 0) / amplitudes.length;
    const variance = amplitudes.reduce((s, v) => s + (v - mean) ** 2, 0) / amplitudes.length;
    
    return variance;
  }

  /**
   * L5: Run one step of decoherence mechanics.
   * Vector-aware competition with variance-based phase transitions.
   * Bounded execution: MAX_TICKS_PER_PHASE enforced.
   */
  private updateDecoherence(): void {
    const dec = this.state.decoherence;
    dec.ticksInPhase++;

    if (dec.phase === 'IDLE' || !dec.querySignature) {
      return;
    }

    // L5 INVARIANT: Bounded execution guard
    if (dec.ticksInPhase > MAX_TICKS_PER_PHASE) {
      this.emitReceipt('MOTOR_COMMAND', 'decoherence_timeout', {
        phase: dec.phase,
        ticksElapsed: dec.ticksInPhase,
        reason: 'MAX_TICKS_PER_PHASE exceeded'
      });
      console.error(`[BioLLM] DECOHERENCE_TIMEOUT: Phase ${dec.phase} exceeded ${MAX_TICKS_PER_PHASE} ticks`);
      this.resetDecoherence();
      return;
    }

    const dampingFactor = 0.15; // Energy loss rate for off-phase towers

    // L5: Process seeded towers with vector-aware competition
    for (const tower of this.state.seededTowers) {
      const mismatch = this.computePhaseMismatch(
        { eigenfreq: tower.eigenfrequency, phaseOffset: tower.phaseOffset },
        dec.querySignature,
        this.state.tick
      );

      // Amplitude decay driven by multi-frequency mismatch
      if (mismatch > dec.phaseThreshold) {
        tower.amplitude *= Math.exp(-mismatch * dampingFactor);
      } else {
        // Towers in phase gain energy (competitive redistribution)
        const redistributedEnergy = (dec.energyCap / this.state.seededTowers.length) * 0.02;
        tower.amplitude = Math.min(1.0, tower.amplitude + redistributedEnergy);
      }

      // Update phase offset for next iteration
      tower.phaseOffset += (dec.querySignature.frequencies[0] - tower.eigenfrequency) * 0.1;

      // Sync to towerAmplitudes map for backward compatibility
      this.state.towerAmplitudes.set(tower.id, {
        amplitude: tower.amplitude,
        eigenfreq: tower.eigenfrequency,
        phaseOffset: tower.phaseOffset
      });
    }

    // L5: State machine transitions with VARIANCE-based detection
    const maxAmplitude = this.computeMaxAmplitude();
    const variance = this.computeAmplitudeVariance();

    switch (dec.phase) {
      case 'INJECTION':
        // Transition to decoherence after initial excitation
        if (dec.ticksInPhase > 3) {
          dec.phase = 'DECOHERENCE';
          dec.ticksInPhase = 0;
          console.log(`[BioLLM] INJECTION → DECOHERENCE (${this.state.seededTowers.length} towers active)`);
        }
        break;

      case 'DECOHERENCE':
        // L5 Telemetry: Log every 10 ticks during decoherence
        if (dec.ticksInPhase % 10 === 0) {
          console.log(`[BioLLM/Telemetry] DECOHERENCE tick=${dec.ticksInPhase}, max=${maxAmplitude.toFixed(3)}, var=${variance.toFixed(4)}, towers=${this.state.seededTowers.length}`);
        }
        // L5: Transition when variance > 0.015 (winner separation detected)
        // With 128 towers, observed variance ranges ~0.02-0.04; threshold 0.015 ensures reliable transitions
        if (maxAmplitude > 0.8 && variance > 0.015) {
          dec.phase = 'CONVERGENCE';
          dec.ticksInPhase = 0;
          dec.convergenceTarget = this.computeAmplitudeWeightedCentroid();
          console.log(`[BioLLM] DECOHERENCE → CONVERGENCE (max=${maxAmplitude.toFixed(3)}, var=${variance.toFixed(4)})`);
        }
        break;

      case 'CONVERGENCE':
        // Transition to resolution when coordinate stabilizes
        if (dec.ticksInPhase > 5) {
          dec.phase = 'RESOLUTION';
          dec.ticksInPhase = 0;
          this.state.phaseLockState.active = true;
          this.state.phaseLockState.lockAchievedAt = Date.now();
          this.state.processingState = 'LOCKED';
          console.log(`[BioLLM] CONVERGENCE → RESOLUTION (phase lock acquired)`);
        }
        break;

      case 'RESOLUTION':
        // Stay in resolution until crystallization completes
        if (dec.ticksInPhase > 10 && !this.state.crystallization.active) {
          this.resetDecoherence();
        }
        break;
    }
  }

  private computeAverageAmplitude(): number {
    if (this.state.seededTowers.length === 0) return 0;
    let sum = 0;
    for (const tower of this.state.seededTowers) {
      sum += tower.amplitude;
    }
    return sum / this.state.seededTowers.length;
  }

  private computeMaxAmplitude(): number {
    let max = 0;
    for (const tower of this.state.seededTowers) {
      max = Math.max(max, tower.amplitude);
    }
    return max;
  }

  /**
   * L5: Compute the emergent Babel coordinate as amplitude-weighted centroid.
   * CB = Σ(Ai · P̂i) / Σ(Aj)
   * Uses seeded towers as primary source.
   */
  private computeAmplitudeWeightedCentroid(): BabelCoordinate {
    let sumU = 0, sumV = 0, sumW = 0, sumAmplitude = 0;

    // L5: Use seeded towers as the primary substrate
    for (const tower of this.state.seededTowers) {
      sumU += tower.amplitude * tower.position.u;
      sumV += tower.amplitude * tower.position.v;
      sumW += tower.amplitude * tower.position.w;
      sumAmplitude += tower.amplitude;
    }

    if (sumAmplitude === 0) {
      return { u: 128, v: 128, w: 128 };
    }

    return {
      u: sumU / sumAmplitude,
      v: sumV / sumAmplitude,
      w: sumW / sumAmplitude
    };
  }

  private resetDecoherence(): void {
    this.state.decoherence = {
      phase: 'IDLE',
      ticksInPhase: 0,
      querySignature: null,
      phaseThreshold: 0.3,
      energyCap: ENERGY_CAP,
      convergenceTarget: null
    };
    this.state.towerAmplitudes.clear();
    this.state.seededTowers = [];
    this.state.querySpectrum = null;
    this.state.phaseLockState.active = false;
    this.state.phaseLockState.lockAchievedAt = null;
    this.state.processingState = 'IDLE';
  }

  // ============================================================================
  // L5: TOWER SEEDING - SUBSTRATE MATERIALIZATION
  // ============================================================================

  /**
   * L5: Set the tower grid from seeded towers.
   * Called by motor-handler on SUBMIT_QUERY.
   * This is the moment the void ends.
   */
  public setTowerGrid(towers: SeededTower[], spectrum: QuerySpectrum): void {
    this.state.seededTowers = towers;
    this.state.querySpectrum = spectrum;

    // Sync to towerAmplitudes map for backward compatibility
    this.state.towerAmplitudes.clear();
    for (const tower of towers) {
      this.state.towerAmplitudes.set(tower.id, {
        amplitude: tower.amplitude,
        eigenfreq: tower.eigenfrequency,
        phaseOffset: tower.phaseOffset
      });
    }

    // Convert spectrum to QuerySpectralSignature format
    const signature: QuerySpectralSignature = {
      frequencies: spectrum.frequencies,
      phases: spectrum.phases,
      amplitude: spectrum.amplitude
    };

    // Enter INJECTION phase
    this.state.decoherence = {
      phase: 'INJECTION',
      ticksInPhase: 0,
      querySignature: signature,
      phaseThreshold: 0.3,
      energyCap: ENERGY_CAP,
      convergenceTarget: null
    };

    this.state.processingState = 'NAVIGATING';

    console.log(`[BioLLM] Tower grid set: ${towers.length} towers, entering INJECTION phase`);
  }

  /**
   * Inject a query as a forcing function.
   * This excites all towers and starts the decoherence process.
   */
  public injectQuery(queryText: string, spectralSignature?: QuerySpectralSignature): void {
    // Generate spectral signature from query text if not provided
    const signature: QuerySpectralSignature = spectralSignature || this.computeQuerySpectrum(queryText);

    this.state.currentQuery = queryText;
    this.state.processingState = 'NAVIGATING';
    this.state.decoherence = {
      phase: 'INJECTION',
      ticksInPhase: 0,
      querySignature: signature,
      phaseThreshold: 0.3,
      energyCap: 100,
      convergenceTarget: null
    };

    // Excite all towers - they all respond to the forcing function
    this.exciteAllTowers(signature);
  }

  /**
   * Generate spectral signature from query text.
   * Uses simple hash-based frequency generation for determinism.
   */
  private computeQuerySpectrum(queryText: string): QuerySpectralSignature {
    const hash = this.simpleHash(queryText);
    const numFrequencies = 5;
    const frequencies: number[] = [];
    const phases: number[] = [];

    for (let i = 0; i < numFrequencies; i++) {
      // Generate frequencies between 0.5 and 2.0
      frequencies.push(0.5 + ((hash >> (i * 4)) & 0xF) / 16 * 1.5);
      // Generate phases between 0 and 2π
      phases.push(((hash >> (i * 4 + 2)) & 0xF) / 16 * 2 * Math.PI);
    }

    return {
      frequencies,
      phases,
      amplitude: 1.0
    };
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  /**
   * Excite all towers based on query spectral signature.
   * Each tower responds according to its eigenfrequency alignment with the query.
   */
  private exciteAllTowers(signature: QuerySpectralSignature): void {
    this.state.towerAmplitudes.clear();

    try {
      const grid = getGlobalGrid();
      const allTowers = grid.getAllTowers();

      for (const tower of allTowers) {
        // Each tower has a characteristic eigenfrequency based on its position
        const eigenfreq = this.computeTowerEigenfrequency(tower.coordinate);

        // Initial amplitude based on resonance with query
        const queryFreq = signature.frequencies[0] || 1.0;
        const resonance = 1 / (1 + Math.abs(queryFreq - eigenfreq));
        const initialAmplitude = Math.min(1.0, resonance * signature.amplitude);

        this.state.towerAmplitudes.set(tower.id, {
          amplitude: initialAmplitude,
          eigenfreq,
          phaseOffset: 0
        });
      }
    } catch (e) {
      // Grid not initialized - create minimal excitation
      for (let i = 0; i < 8; i++) {
        const eigenfreq = 0.8 + i * 0.1;
        this.state.towerAmplitudes.set(`tower_${i}`, {
          amplitude: 0.5,
          eigenfreq,
          phaseOffset: 0
        });
      }
    }
  }

  /**
   * Compute tower eigenfrequency from its Babel coordinate.
   * Towers in different regions have different characteristic frequencies.
   */
  private computeTowerEigenfrequency(coord: BabelCoordinate): number {
    // Base frequency modulated by position in semantic space
    const normalized = {
      u: coord.u / 255,
      v: coord.v / 255,
      w: coord.w / 255
    };

    // Eigenfrequency varies smoothly across the manifold
    return 0.5 + normalized.u * 0.5 + normalized.v * 0.3 + normalized.w * 0.2;
  }

  private updateLorenz(): void {
    const { x, y, z } = this.state.lorenzState;
    const sigma = 10, rho = 28, beta = 8/3;
    const dt = 0.01;
    this.state.lorenzState = {
      x: x + sigma * (y - x) * dt,
      y: y + (x * (rho - z) - y) * dt,
      z: z + (x * y - beta * z) * dt
    };
  }

  private computeStateHash(): string {
    return hashState({
      tick: this.state.tick,
      viewport: this.state.viewport.center,
      lorenz: this.state.lorenzState
    });
  }

  public getTick(): number {
    return this.state.tick;
  }

  public getViewport(): ManifoldViewport {
    return { ...this.state.viewport };
  }

  // ============================================================================
  // PERCEPT GENERATION - Integrates with live organism systems
  // ============================================================================

  public emitPercept(): PerceptPacket {
    const now = Date.now();
    const deltaMs = now - this.lastEmitTime;
    this.lastEmitTime = now;

    // Compute core components
    const towerGrid = this.computeTowerGrid();
    const telemetry = this.computeTelemetry();

    // SX1 Proprioceptive Processing - Feed the console "fMRI" into body awareness
    let somaticState: PerceptPacket['somaticState'] = undefined;
    let sx1Action: PerceptPacket['sx1Action'] = undefined;
    
    try {
      const sx1Result = processTelemetryForSX1(
        {
          towers: towerGrid.towers.map(t => ({
            id: t.id,
            alignmentScore: t.phaseCoherence,
            phaseCoherence: t.phaseCoherence,
            signalStrength: t.signalStrength,
            isCandidate: t.isCandidate,
            isWinner: t.id === towerGrid.towers.find(tw => tw.signalStrength === Math.max(...towerGrid.towers.map(x => x.signalStrength)))?.id,
          })),
          activeTowerIds: towerGrid.towers.filter(t => t.signalStrength > 0.1).map(t => t.id),
          candidateIds: towerGrid.towers.filter(t => t.isCandidate).map(t => t.id),
        },
        {
          tick: this.state.tick,
          processingState: this.state.processingState,
          winner: towerGrid.towers.find(t => t.isCandidate && t.signalStrength > 0.5)?.id || null,
          globalCoherence: towerGrid.globalCoherence,
          snr: telemetry.snr,
          atpAvailable: telemetry.atp / telemetry.atpCapacity,
          stress: telemetry.stress,
        }
      );
      
      somaticState = {
        globalClarity: sx1Result.somaticState.globalClarity,
        cognitiveLoad: sx1Result.somaticState.cognitiveLoad,
        dominantTopic: sx1Result.somaticState.dominantTopic,
        routingStatus: sx1Result.somaticState.routingStatus,
        winner: sx1Result.somaticState.winner,
        stressLevel: sx1Result.somaticState.stressLevel,
        stress: sx1Result.somaticState.stress,
        coherence: sx1Result.somaticState.coherence,
        entropy: sx1Result.somaticState.entropy,
        candidateCount: sx1Result.somaticState.candidateCount,
        activeTowerCount: sx1Result.somaticState.activeTowerCount,
        needsClarification: sx1Result.somaticState.needsClarification,
        shouldDampen: sx1Result.somaticState.shouldDampen,
        shouldAllowMore: sx1Result.somaticState.shouldAllowMore,
      };
      sx1Action = sx1Result.action;
      
      // Log autonomic interventions
      if (sx1Result.action !== 'NONE') {
        logSX1State(sx1Result);
      }
    } catch (err) {
      // SX1 processing failure is non-fatal - system continues without body awareness
      console.error('[SX1] Proprioceptive processing error:', err);
    }

    // Build L5 System Truth Frame
    // V5 C0.1: Include instanceId and deployId for topology identity
    const truthFrame: SystemTruthFrame = {
      instanceId: getInstanceId(),
      deployId: getDeployId(),
      tickId: this.state.tick,
      timestamp: now,
      stateHash: this.state.stateHash,
      receiptChainHead: this.state.receiptChainHead,
      chainIndex: getChainIndex(),
      deltaMs,
      subsystems: getSubsystemStatus(),
      truthQuality: getTruthQuality(),
    };

    return {
      tick: this.state.tick,
      timestamp: now,
      deltaMs,
      stateHash: this.state.stateHash,
      receiptChainHead: this.state.receiptChainHead,
      truthFrame,
      viewport: { ...this.state.viewport },
      regions: SEMANTIC_REGIONS,
      gravityWells: this.computeGravityWells(),
      towerGrid,
      distortionField: this.computeDistortionField(),
      phaseLock: { ...this.state.phaseLockState },
      currentQuery: {
        text: this.state.currentQuery,
        semanticPosition: this.state.querySemanticPosition,
        processingState: this.state.processingState
      },
      crystallization: { ...this.state.crystallization },
      telemetry,
      recentReceipts: this.state.receipts.slice(-10),
      alerts: this.computeAlerts(),
      l5Observers: this.computeL5ObserverState(),
      somaticState,
      sx1Action,
      workingMemory: this.computeWorkingMemoryState(),
      rumination: this.computeRuminationState(),
    };
  }

  /**
   * Compute working memory state from the trajectory buffer.
   * Non-fatal: returns undefined if buffer is not available.
   */
  private computeWorkingMemoryState(): PerceptPacket['workingMemory'] {
    try {
      const { getTrajectoryBuffer } = require('../../processing/trajectory-buffer');
      const buffer = getTrajectoryBuffer();
      const state = buffer.getState();
      
      return {
        isHolding: buffer.isHolding(),
        warmth: buffer.getWarmth(),
        synchrony: buffer.getSynchrony(),
        tensionTrend: state.tensionTrend,
        unresolvedCount: state.unresolvedCandidates.length,
        ticksHeld: state.ticksHeld,
        synchronizedBasins: state.synchronizedBasins,
        intersection: state.intersection,
      };
    } catch {
      return undefined;
    }
  }

  /**
   * Compute rumination state from the rumination engine.
   * 
   * Per-request rumination contexts are no longer stored on the singleton.
   * The percept emitter exposes aggregate stats only. Per-request state
   * is available in the ruminationTrace on each query result.
   * 
   * Non-fatal: returns undefined if engine is not available.
   */
  private computeRuminationState(): PerceptPacket['rumination'] {
    try {
      const { getRuminationEngine } = require('../../processing/rumination-engine');
      const engine = getRuminationEngine();
      const stats = engine.getStats();
      
      return {
        isRuminating: false,  // Per-request contexts — no global "is ruminating" state
        currentDepth: 0,
        maxDepth: stats.config.maxDepth,
        tensionHistory: [],
        synchronyHistory: [],
        converged: false,
        selfQueries: [],
        totalTriggered: stats.totalRuminationsTriggered,
        convergenceRate: stats.convergenceRate,
      };
    } catch {
      return undefined;
    }
  }

  private computeL5ObserverState(): L5ObserverState {
    const wingSnapshot = wingObserver.getStats();
    const nearMissStats = nearMissWitness.getStats();
    const potentiationStats = basinPotentiationFlagger.getStats();
    const seedStats = identitySeedManager.getStats();
    
    const pendingCandidates = basinPotentiationFlagger.getPendingCandidates().slice(0, 5);
    
    return {
      dof: null,
      wing: {
        currentWing: wingObserver.getCurrentWing(),
        dwellTime: 0,
        transitionCount: wingSnapshot.totalTransitions,
        averageDwellLeft: wingSnapshot.averageDwellLeft,
        averageDwellRight: wingSnapshot.averageDwellRight,
      },
      nearMiss: {
        totalMisses: nearMissStats.totalMisses,
        clusterCount: nearMissStats.clusterCount,
        potentiationCandidates: nearMissStats.potentiationCandidates,
      },
      potentiation: {
        pending: potentiationStats.pending,
        approved: potentiationStats.approved,
        rejected: potentiationStats.rejected,
        candidates: pendingCandidates.map(c => ({
          clusterId: c.clusterId,
          centroid: c.centroid,
          confidence: c.confidence,
          missCount: c.missCount,
          sampleQueries: c.sampleQueries,
        })),
      },
      identitySeeds: {
        total: seedStats.total,
        dormant: seedStats.dormant,
        active: seedStats.active,
      },
    };
  }

  // ============================================================================
  // LIVE ORGANISM INTEGRATION
  // ============================================================================

  private computeGravityWells(): GravityWell[] {
    const wells: GravityWell[] = [];
    const now = Date.now();
    const seenIds = new Set<string>();

    // 1. First, pull constitutional basins from the SemanticTowerGrid
    try {
      const grid = getGlobalGrid();
      if (grid) {
        const gridBasins = grid.getAllBasins();
        for (const basin of gridBasins) {
          if (seenIds.has(basin.id)) continue;
          seenIds.add(basin.id);
          
          const elapsed = now - basin.lastActivated;
          const luminescence = Math.exp(-elapsed / 60000);
          const isConstitutional = !!basin.constitutionalText;
          
          wells.push({
            id: basin.id,
            center: basin.center,
            depth: basin.depth,
            width: basin.radius * 2,
            luminescence: isConstitutional ? Math.max(0.8, luminescence) : luminescence,
            distortionStrength: basin.depth / 10,
            serialNumber: basin.id,
            denomination: isConstitutional ? 'CONSTITUTIONAL' : 'KNOWLEDGE',
            label: basin.semanticLabel,
            isCondensed: false,
            decayRatio: 1.0,
            lastActivated: basin.lastActivated,
            activationCount: basin.activationCount,
            potentiated: basin.potentiated
          });
        }
      }
    } catch (e) {
      // Grid not initialized
    }

    // 2. Then, pull memory basins from condensation protocol
    try {
      const activeBasins = getActiveBasins();
      
      for (const basin of activeBasins) {
        if (seenIds.has(basin.id)) continue;
        seenIds.add(basin.id);
        
        const elapsed = now - basin.lastActivated;
        const decayRatio = basin.depth / (basin.originalDepth || basin.depth + 1);
        const luminescence = Math.exp(-elapsed / 60000);
        const denomination = basin.serialNumber?.denomination || 'EPHEMERAL';
        
        wells.push({
          id: basin.id,
          center: basin.center,
          depth: basin.depth,
          width: basin.width,
          luminescence,
          distortionStrength: basin.depth / 10,
          serialNumber: basin.serialNumber?.full || basin.id,
          denomination: this.mapDenomination(denomination),
          label: basin.semanticLabel || basin.serialNumber?.full || basin.id,
          isCondensed: basin.isCondensed,
          decayRatio,
          lastActivated: basin.lastActivated,
          activationCount: basin.activationCount,
          potentiated: basin.potentiated
        });
      }
    } catch (e) {
      // Memory system not initialized - return empty
    }

    return wells;
  }

  private mapDenomination(denom: string): GravityWell['denomination'] {
    switch (denom) {
      case 'CONSTITUTIONAL': return 'CONSTITUTIONAL';
      case 'REFLEX': return 'REFLEX';
      case 'KNOWLEDGE': return 'KNOWLEDGE';
      default: return 'EPHEMERAL';
    }
  }

  /**
   * L5: Compute tower grid from seeded towers.
   * Primary source is now the seededTowers array, not the global grid.
   */
  private computeTowerGrid(): TowerGrid {
    const towers: Tower[] = [];
    let activeTowers = 0;

    // L5: Use seeded towers as primary source if available
    if (this.state.seededTowers.length > 0) {
      for (let i = 0; i < this.state.seededTowers.length; i++) {
        const st = this.state.seededTowers[i];
        
        if (st.amplitude > 0.1) activeTowers++;

        // Calculate forcing response based on amplitude
        const forcingResponse = this.state.decoherence.phase !== 'IDLE' ? st.amplitude : 0;
        
        // Derive phase coherence from amplitude (higher amplitude = more coherent)
        const phaseCoherence = st.amplitude;

        towers.push({
          id: st.id,
          index: i,
          coordinate: st.position,
          signalStrength: st.amplitude,
          phaseCoherence,
          snr: 1 + st.amplitude * 10,
          isCandidate: st.amplitude > 0.7,
          isWinner: st.isPhaseLocked,
          alignmentScore: st.amplitude,
          luminescence: st.amplitude,
          amplitude: st.amplitude,
          eigenfrequency: st.eigenfrequency,
          phaseOffset: st.phaseOffset,
          forcingResponse
        });
      }
    } else {
      // Fallback to global grid if no seeded towers
      try {
        const grid = getGlobalGrid();
        const allTowers = grid.getAllTowers();
        
        for (let i = 0; i < allTowers.length && i < 512; i++) {
          const t = allTowers[i];
          const signalStrength = t.resonanceStrength || 0;
          const phaseCoherence = typeof t.phaseCoherence === 'number' 
            ? t.phaseCoherence 
            : (t.phaseCoherence as any)?.coherenceScore || 0;
          
          if (signalStrength > 0.1) activeTowers++;

          const decoherenceState = this.state.towerAmplitudes.get(t.id);
          const amplitude = decoherenceState?.amplitude ?? 0;
          const eigenfrequency = decoherenceState?.eigenfreq ?? this.computeTowerEigenfrequency(t.coordinate);
          const phaseOffset = decoherenceState?.phaseOffset ?? 0;
          const forcingResponse = this.state.decoherence.phase !== 'IDLE' ? amplitude : 0;
          
          towers.push({
            id: t.id,
            index: t.index,
            coordinate: t.coordinate,
            signalStrength,
            phaseCoherence,
            snr: typeof t.snr === 'number' ? t.snr : (t.snr as any)?.ratio || 1,
            isCandidate: phaseCoherence > 0.7,
            isWinner: t.isLocked,
            alignmentScore: t.semanticAlignment,
            luminescence: signalStrength,
            amplitude,
            eigenfrequency,
            phaseOffset,
            forcingResponse
          });
        }
      } catch (e) {
        // Grid not initialized - return empty
      }
    }

    // Calculate global coherence from top candidate towers
    const candidates = towers.filter(t => t.isCandidate);
    const globalCoherence = candidates.length > 0
      ? candidates.reduce((sum, t) => sum + t.alignmentScore, 0) / candidates.length
      : 0;

    return {
      towers,
      gridDimensions: { u: 8, v: 8, w: 8 },
      totalTowers: towers.length,
      activeTowers,
      decoherence: { ...this.state.decoherence },
      globalCoherence,
    };
  }

  private computeTelemetry(): Telemetry {
    let atp = 100, atpCapacity = 100, stress = 0;
    
    try {
      const engine = getMetabolicEngine();
      const state = engine.getState();
      atp = state.atp;
      atpCapacity = state.maxAtp;
      stress = state.atpDebt / 100;
    } catch (e) {
      // Metabolism not initialized
    }

    const { x, y, z } = this.state.lorenzState;
    const heartbeatBPM = 60 + Math.sqrt(x*x + y*y + z*z) * 2;

    const globalSNR = 10;
    return {
      atp: atp / atpCapacity,
      atpRaw: atp,
      atpCapacity,
      atpRegenRate: 0.05,
      stress: Math.min(1, stress),
      coherence: 1 - stress,
      kondoTemperature: 5.0,
      kondoScreening: Math.pow(5.0, -2),
      kondoConductance: 1,
      globalSNR,
      snr: globalSNR,  // SX1 compatibility alias
      voteRatio: 0.8,
      lorenzState: { ...this.state.lorenzState },
      lorenzPhase: Math.atan2(y, x),
      heartbeatBPM
    };
  }

  private computeDistortionField(): DistortionField {
    const samples: DistortionField['samples'] = [];
    const resolution = 8;
    let maxDisplacement = 0;
    const wells = this.computeGravityWells();

    for (let u = 0; u < resolution; u++) {
      for (let v = 0; v < resolution; v++) {
        const coord: BabelCoordinate = {
          u: (u / resolution) * 255,
          v: (v / resolution) * 255,
          w: 128
        };

        let du = 0, dv = 0, dw = 0;
        
        for (const well of wells) {
          const dist = babelDistance(coord, well.center);
          if (dist < 1) continue;
          
          const pull = getGravitationalPull(coord, well);
          du += pull * (well.center.u - coord.u) / dist;
          dv += pull * (well.center.v - coord.v) / dist;
          dw += pull * (well.center.w - coord.w) / dist;
        }

        const intensity = Math.sqrt(du*du + dv*dv + dw*dw);
        maxDisplacement = Math.max(maxDisplacement, intensity);

        samples.push({
          coordinate: coord,
          displacement: { du, dv, dw },
          intensity
        });
      }
    }

    return { samples, gridResolution: resolution, maxDisplacement };
  }

  private computeAlerts(): PerceptPacket['alerts'] {
    const alerts: PerceptPacket['alerts'] = [];
    const telemetry = this.computeTelemetry();

    if (telemetry.atp < 0.2) {
      alerts.push({
        level: 'WARNING',
        message: 'Low ATP - metabolic stress',
        regionId: 'region_metabolism',
        timestamp: Date.now()
      });
    }

    if (telemetry.stress > 0.8) {
      alerts.push({
        level: 'CRITICAL',
        message: 'High stress - system overload',
        regionId: 'region_metabolism',
        timestamp: Date.now()
      });
    }

    return alerts;
  }

  // ============================================================================
  // MOTOR COMMAND HANDLERS
  // ============================================================================

  public handleNavigate(target: BabelCoordinate): WORMReceipt {
    this.state.viewport.center = target;
    return this.emitReceipt('NAVIGATION', 'navigate', { target });
  }

  public handleZoom(delta: number): WORMReceipt {
    this.state.viewport.zoom = Math.max(0.1, Math.min(10, this.state.viewport.zoom + delta));
    return this.emitReceipt('NAVIGATION', 'zoom', { delta });
  }

  public handleRotate(delta: number): WORMReceipt {
    const previousRotation = this.state.viewport.rotation;
    this.state.viewport.rotation = (this.state.viewport.rotation + delta) % (2 * Math.PI);
    return this.emitReceipt('NAVIGATION', 'rotate', { previousRotation, delta });
  }

  public handleSetProjection(projection: '2D_UV' | '2D_UW' | '2D_VW' | '3D'): WORMReceipt {
    const previousProjection = this.state.viewport.projection;
    this.state.viewport.projection = projection;
    return this.emitReceipt('NAVIGATION', 'set_projection', { previousProjection, projection });
  }

  /**
   * L5: Handle query submission with pre-seeded tower lattice.
   * The motor-handler calls setTowerGrid() BEFORE this, so towers exist.
   */
  public handleSubmitQuery(
    query: string, 
    spectrum?: QuerySpectrum, 
    genesisReceipt?: TowerGenesisReceipt
  ): WORMReceipt {
    // Compute semantic position from query
    this.state.querySemanticPosition = {
      u: Math.abs(hashState(query).charCodeAt(0) % 256),
      v: Math.abs(hashState(query).charCodeAt(1) % 256),
      w: Math.abs(hashState(query).charCodeAt(2) % 256)
    };

    this.state.currentQuery = query;

    // L5: If spectrum was not provided, fall back to legacy path (should not happen)
    if (!spectrum) {
      console.warn('[BioLLM] handleSubmitQuery called without spectrum - using legacy path');
      this.injectQuery(query);
    }

    return this.emitReceipt('MOTOR_COMMAND', 'submit_query', {
      query,
      semanticPosition: this.state.querySemanticPosition,
      decoherencePhase: this.state.decoherence.phase,
      towerCount: this.state.seededTowers.length,
      // Include genesis receipt evidence for WORM audit trail
      genesis: genesisReceipt ? {
        queryHash: genesisReceipt.queryHash,
        towerCount: genesisReceipt.towerCount,
        energyCap: genesisReceipt.energyCap,
        prng: genesisReceipt.prng,
        seedingVersion: genesisReceipt.seedingVersion,
        l5Evidence: genesisReceipt.l5Evidence
      } : null
    });
  }

  public handleCancelQuery(): WORMReceipt {
    const previousQuery = this.state.currentQuery;
    const previousPhase = this.state.decoherence.phase;
    
    // Reset decoherence state
    this.resetDecoherence();
    
    this.state.currentQuery = null;
    this.state.querySemanticPosition = null;
    this.state.processingState = 'IDLE';
    
    return this.emitReceipt('MOTOR_COMMAND', 'cancel_query', { 
      previousQuery,
      previousDecoherencePhase: previousPhase
    });
  }

  public handleAddBasin(
    center: BabelCoordinate,
    depth: number,
    width: number,
    label: string,
    denomination: string
  ): WORMReceipt {
    return this.emitReceipt('BASIN_FORMED', 'add_basin', {
      center, depth, width, label, denomination
    });
  }

  public emitReceipt(
    type: TransitionType,
    trigger: string,
    payload: any,
    authority: 'TGA1' | 'AUXILIARY' | 'SYSTEM' = 'SYSTEM'
  ): WORMReceipt {
    const prevHash = this.state.stateHash;
    this.state.stateHash = this.computeStateHash();

    const receipt: WORMReceipt = {
      id: `receipt_${this.state.tick}_${Date.now()}`,
      tick: this.state.tick,
      timestamp: Date.now(),
      previousStateHash: prevHash,
      currentStateHash: this.state.stateHash,
      transitionType: type,
      evidence: {
        trigger,
        payload,
        authorityContext: authority
      },
      signature: hashState({ type, trigger, payload }),
      chainPointer: this.state.receiptChainHead
    };

    this.state.receiptChainHead = receipt.id;
    this.state.receipts.push(receipt);

    return receipt;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const perceptEmitter = new PerceptEmitter();

export function getPerceptEmitter(): PerceptEmitter {
  return perceptEmitter;
}
