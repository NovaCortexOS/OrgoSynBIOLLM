/**
 * BIOLLM Percept Emitter - L5 INTEGRATED VERSION
 * 
 * This is the organism's "visual cortex" - it produces the Percept Packets
 * that the UI renders. The emitter has TOTAL AUTHORITY over what the UI sees.
 * 
 * L5 INTEGRATION CHANGES:
 * 1. setTowerGrid() - Handles pre-locked towers from SemanticTowerGrid
 * 2. computeTowerGrid() - Always uses seededTowers when available
 * 3. updateDecoherence() - Skips decoherence for pre-locked towers
 * 4. More lenient phase transitions to prevent timeout
 * 
 * INTEGRATION POINTS:
 * - metabolism/ → ATP, stress, sleep state
 * - memory/condensation-protocol.ts → Active basins, cold archive
 * - cube/semantic-tower-grid.ts → Tower states (L5 INTEGRATED)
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
} from './pap-types';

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
  decoherence: DecoherenceState;
  towerAmplitudes: Map<string, { amplitude: number; eigenfreq: number; phaseOffset: number }>;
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
      mismatch += Math.abs(Math.sin(qφ - tφ)) / (k + 1);
    }

    return mismatch / 5;
  }

  /**
   * L5: Compute amplitude variance for phase transition detection.
   */
  private computeAmplitudeVariance(): number {
    if (this.state.seededTowers.length === 0) return 0;
    
    const amplitudes = this.state.seededTowers.map(t => t.amplitude);
    const mean = amplitudes.reduce((a, b) => a + b, 0) / amplitudes.length;
    const variance = amplitudes.reduce((s, v) => s + (v - mean) ** 2, 0) / amplitudes.length;
    
    return variance;
  }

  /**
   * L5 INTEGRATED: Run one step of decoherence mechanics.
   * 
   * CHANGES FROM ORIGINAL:
   * - Check for pre-locked towers and skip to RESOLUTION
   * - More lenient transition conditions
   * - Reduced timeout for faster feedback
   */
  private updateDecoherence(): void {
    const dec = this.state.decoherence;
    dec.ticksInPhase++;

    if (dec.phase === 'IDLE' || !dec.querySignature) {
      return;
    }

    // L5 FIX: Check for pre-locked towers from SemanticTowerGrid
    const lockedTowers = this.state.seededTowers.filter(t => t.isPhaseLocked);
    if (lockedTowers.length > 0 && dec.phase !== 'RESOLUTION') {
      console.log(`[BioLLM/L5] Found ${lockedTowers.length} pre-locked towers, jumping to RESOLUTION`);
      dec.phase = 'RESOLUTION';
      dec.ticksInPhase = 0;
      dec.convergenceTarget = this.computeAmplitudeWeightedCentroid();
      this.state.phaseLockState.active = true;
      this.state.phaseLockState.lockAchievedAt = Date.now();
      this.state.processingState = 'LOCKED';
      return;
    }

    // L5 FIX: Reduced timeout for DECOHERENCE phase (100 ticks instead of 1000)
    const EFFECTIVE_MAX_TICKS = 100;
    if (dec.ticksInPhase > EFFECTIVE_MAX_TICKS && dec.phase === 'DECOHERENCE') {
      console.warn(`[BioLLM/L5] Decoherence taking too long (${dec.ticksInPhase} ticks), forcing convergence`);
      dec.phase = 'CONVERGENCE';
      dec.ticksInPhase = 0;
      dec.convergenceTarget = this.computeAmplitudeWeightedCentroid();
      return;
    }

    // Original timeout guard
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

    const dampingFactor = 0.15;

    // Process seeded towers with vector-aware competition
    for (const tower of this.state.seededTowers) {
      // L5 FIX: Locked towers maintain full amplitude
      if (tower.isPhaseLocked) {
        tower.amplitude = 1.0;
        this.state.towerAmplitudes.set(tower.id, {
          amplitude: 1.0,
          eigenfreq: tower.eigenfrequency,
          phaseOffset: tower.phaseOffset
        });
        continue;
      }

      const mismatch = this.computePhaseMismatch(
        { eigenfreq: tower.eigenfrequency, phaseOffset: tower.phaseOffset },
        dec.querySignature,
        this.state.tick
      );

      if (mismatch > dec.phaseThreshold) {
        tower.amplitude *= Math.exp(-mismatch * dampingFactor);
      } else {
        const redistributedEnergy = (dec.energyCap / this.state.seededTowers.length) * 0.02;
        tower.amplitude = Math.min(1.0, tower.amplitude + redistributedEnergy);
      }

      tower.phaseOffset += (dec.querySignature.frequencies[0] - tower.eigenfrequency) * 0.1;

      this.state.towerAmplitudes.set(tower.id, {
        amplitude: tower.amplitude,
        eigenfreq: tower.eigenfrequency,
        phaseOffset: tower.phaseOffset
      });
    }

    const maxAmplitude = this.computeMaxAmplitude();
    const variance = this.computeAmplitudeVariance();

    switch (dec.phase) {
      case 'INJECTION':
        if (dec.ticksInPhase > 3) {
          dec.phase = 'DECOHERENCE';
          dec.ticksInPhase = 0;
          console.log(`[BioLLM/L5] INJECTION → DECOHERENCE (${this.state.seededTowers.length} towers active)`);
        }
        break;

      case 'DECOHERENCE':
        if (dec.ticksInPhase % 10 === 0) {
          console.log(`[BioLLM/L5] DECOHERENCE tick=${dec.ticksInPhase}, max=${maxAmplitude.toFixed(3)}, var=${variance.toFixed(4)}, towers=${this.state.seededTowers.length}`);
        }
        // L5 FIX: More lenient transition conditions
        // Original: maxAmplitude > 0.8 && variance > 0.015
        // Fixed: maxAmplitude > 0.5 OR (variance > 0.01 && ticksInPhase > 20)
        if (maxAmplitude > 0.5 || (variance > 0.01 && dec.ticksInPhase > 20)) {
          dec.phase = 'CONVERGENCE';
          dec.ticksInPhase = 0;
          dec.convergenceTarget = this.computeAmplitudeWeightedCentroid();
          console.log(`[BioLLM/L5] DECOHERENCE → CONVERGENCE (max=${maxAmplitude.toFixed(3)}, var=${variance.toFixed(4)})`);
        }
        break;

      case 'CONVERGENCE':
        if (dec.ticksInPhase > 5) {
          dec.phase = 'RESOLUTION';
          dec.ticksInPhase = 0;
          this.state.phaseLockState.active = true;
          this.state.phaseLockState.lockAchievedAt = Date.now();
          this.state.processingState = 'LOCKED';
          console.log(`[BioLLM/L5] CONVERGENCE → RESOLUTION (phase lock acquired)`);
        }
        break;

      case 'RESOLUTION':
        // L5 FIX: Don't reset in RESOLUTION - the query was answered
        // Stay in this state until a new query comes in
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
   */
  private computeAmplitudeWeightedCentroid(): BabelCoordinate {
    let sumU = 0, sumV = 0, sumW = 0, sumAmplitude = 0;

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
  // L5 INTEGRATED: TOWER SEEDING - SUBSTRATE MATERIALIZATION
  // ============================================================================

  /**
   * L5 INTEGRATED: Set the tower grid from seeded towers.
   * 
   * CHANGES FROM ORIGINAL:
   * - Handles pre-locked towers from SemanticTowerGrid
   * - Skips decoherence if towers are already phase-locked
   * - Initializes amplitudes properly
   */
  public setTowerGrid(towers: SeededTower[], spectrum: QuerySpectrum): void {
    this.state.seededTowers = towers;
    this.state.querySpectrum = spectrum;

    // L5 FIX: Count pre-locked towers from SemanticTowerGrid
    const lockedCount = towers.filter(t => t.isPhaseLocked).length;
    
    console.log(`[BioLLM/L5] setTowerGrid: ${towers.length} towers, ${lockedCount} pre-locked`);

    // Sync to towerAmplitudes map
    this.state.towerAmplitudes.clear();
    for (const tower of towers) {
      // L5 FIX: Locked towers get amplitude 1.0, others use their alignment-based amplitude
      const amplitude = tower.isPhaseLocked ? 1.0 : Math.max(0.1, tower.amplitude);
      tower.amplitude = amplitude; // Update the tower object too
      
      this.state.towerAmplitudes.set(tower.id, {
        amplitude,
        eigenfreq: tower.eigenfrequency,
        phaseOffset: tower.phaseOffset
      });
    }

    // L5 FIX: If towers come pre-locked from SemanticTowerGrid, skip decoherence
    if (lockedCount > 0) {
      console.log(`[BioLLM/L5] ${lockedCount} towers pre-locked, entering RESOLUTION directly`);
      
      this.state.decoherence = {
        phase: 'RESOLUTION',
        ticksInPhase: 0,
        querySignature: {
          frequencies: spectrum.frequencies,
          phases: spectrum.phases,
          amplitude: spectrum.amplitude
        },
        phaseThreshold: 0.3,
        energyCap: ENERGY_CAP,
        convergenceTarget: this.computeAmplitudeWeightedCentroid()
      };
      
      this.state.phaseLockState.active = true;
      this.state.phaseLockState.lockAchievedAt = Date.now();
      this.state.processingState = 'LOCKED';
      
      return;
    }

    // Original path for towers without pre-lock
    const signature: QuerySpectralSignature = {
      frequencies: spectrum.frequencies,
      phases: spectrum.phases,
      amplitude: spectrum.amplitude
    };

    this.state.decoherence = {
      phase: 'INJECTION',
      ticksInPhase: 0,
      querySignature: signature,
      phaseThreshold: 0.3,
      energyCap: ENERGY_CAP,
      convergenceTarget: null
    };

    this.state.processingState = 'NAVIGATING';

    console.log(`[BioLLM/L5] Tower grid set: ${towers.length} towers, entering INJECTION phase`);
  }

  /**
   * Inject a query as a forcing function (legacy path).
   */
  public injectQuery(queryText: string, spectralSignature?: QuerySpectralSignature): void {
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

    this.exciteAllTowers(signature);
  }

  private computeQuerySpectrum(queryText: string): QuerySpectralSignature {
    const hash = this.simpleHash(queryText);
    const numFrequencies = 5;
    const frequencies: number[] = [];
    const phases: number[] = [];

    for (let i = 0; i < numFrequencies; i++) {
      frequencies.push(0.5 + ((hash >> (i * 4)) & 0xF) / 16 * 1.5);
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

  private exciteAllTowers(signature: QuerySpectralSignature): void {
    this.state.towerAmplitudes.clear();

    try {
      const grid = getGlobalGrid();
      const allTowers = grid.getAllTowers();

      for (const tower of allTowers) {
        const eigenfreq = this.computeTowerEigenfrequency(tower.coordinate);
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

  private computeTowerEigenfrequency(coord: BabelCoordinate): number {
    const normalized = {
      u: coord.u / 255,
      v: coord.v / 255,
      w: coord.w / 255
    };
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
  // PERCEPT GENERATION
  // ============================================================================

  public emitPercept(): PerceptPacket {
    const now = Date.now();
    const deltaMs = now - this.lastEmitTime;
    this.lastEmitTime = now;

    return {
      tick: this.state.tick,
      timestamp: now,
      deltaMs,
      stateHash: this.state.stateHash,
      receiptChainHead: this.state.receiptChainHead,
      viewport: { ...this.state.viewport },
      regions: SEMANTIC_REGIONS,
      gravityWells: this.computeGravityWells(),
      towerGrid: this.computeTowerGrid(),
      distortionField: this.computeDistortionField(),
      phaseLock: { ...this.state.phaseLockState },
      currentQuery: {
        text: this.state.currentQuery,
        semanticPosition: this.state.querySemanticPosition,
        processingState: this.state.processingState
      },
      crystallization: { ...this.state.crystallization },
      telemetry: this.computeTelemetry(),
      recentReceipts: this.state.receipts.slice(-10),
      alerts: this.computeAlerts()
    };
  }

  // ============================================================================
  // LIVE ORGANISM INTEGRATION
  // ============================================================================

  private computeGravityWells(): GravityWell[] {
    const wells: GravityWell[] = [];
    const now = Date.now();

    try {
      const activeBasins = getActiveBasins();
      
      for (const basin of activeBasins) {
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
      // Memory system not initialized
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
   * L5 INTEGRATED: Compute tower grid from seeded towers.
   * 
   * CHANGES FROM ORIGINAL:
   * - Always uses seededTowers when length > 0
   * - Counts locked towers as active
   * - Returns correct totalTowers count
   */
  private computeTowerGrid(): TowerGrid {
    const towers: Tower[] = [];
    let activeTowers = 0;

    // L5 FIX: Always use seeded towers when ANY exist
    if (this.state.seededTowers.length > 0) {
      for (let i = 0; i < this.state.seededTowers.length; i++) {
        const st = this.state.seededTowers[i];
        
        // L5 FIX: Count as active if locked OR has significant amplitude
        if (st.isPhaseLocked || st.amplitude > 0.1) activeTowers++;

        const forcingResponse = this.state.decoherence.phase !== 'IDLE' ? st.amplitude : 0;
        const phaseCoherence = st.isPhaseLocked ? 1.0 : st.amplitude;

        towers.push({
          id: st.id,
          index: i,
          coordinate: st.position,
          signalStrength: st.isPhaseLocked ? 1.0 : st.amplitude,
          phaseCoherence,
          snr: st.isPhaseLocked ? 10.0 : (1 + st.amplitude * 10),
          isCandidate: st.amplitude > 0.7 || st.isPhaseLocked,
          isWinner: st.isPhaseLocked,
          alignmentScore: st.amplitude,
          luminescence: st.isPhaseLocked ? 1.0 : st.amplitude,
          amplitude: st.amplitude,
          eigenfrequency: st.eigenfrequency,
          phaseOffset: st.phaseOffset,
          forcingResponse
        });
      }
    } else {
      // Fallback to global grid only if NO seeded towers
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
        // Grid not initialized
      }
    }

    return {
      towers,
      gridDimensions: { u: 8, v: 8, w: 8 },
      totalTowers: towers.length,
      activeTowers,
      decoherence: { ...this.state.decoherence }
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
      globalSNR: 10,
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

  public handleSubmitQuery(
    query: string, 
    spectrum?: QuerySpectrum, 
    genesisReceipt?: TowerGenesisReceipt
  ): WORMReceipt {
    this.state.querySemanticPosition = {
      u: Math.abs(hashState(query).charCodeAt(0) % 256),
      v: Math.abs(hashState(query).charCodeAt(1) % 256),
      w: Math.abs(hashState(query).charCodeAt(2) % 256)
    };

    this.state.currentQuery = query;

    if (!spectrum) {
      console.warn('[BioLLM] handleSubmitQuery called without spectrum - using legacy path');
      this.injectQuery(query);
    }

    return this.emitReceipt('MOTOR_COMMAND', 'submit_query', {
      query,
      semanticPosition: this.state.querySemanticPosition,
      decoherencePhase: this.state.decoherence.phase,
      towerCount: this.state.seededTowers.length,
      genesis: genesisReceipt ? {
        queryHash: genesisReceipt.queryHash,
        towerCount: genesisReceipt.towerCount,
        energyCap: genesisReceipt.energyCap,
        prng: genesisReceipt.prng,
        seedingVersion: genesisReceipt.seedingVersion,
        l5Evidence: (genesisReceipt as any).l5Evidence
      } : null
    });
  }

  public handleCancelQuery(): WORMReceipt {
    const previousQuery = this.state.currentQuery;
    const previousPhase = this.state.decoherence.phase;
    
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
