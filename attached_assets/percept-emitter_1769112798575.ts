/**
 * BIOLLM Percept Emitter
 * 
 * This is the organism's "visual cortex" - it produces the Percept Packets
 * that the UI renders. The emitter has TOTAL AUTHORITY over what the UI sees.
 * 
 * The UI cannot:
 * - Compute basin positions (emitter provides them)
 * - Determine phase-lock winners (emitter decides)
 * - Calculate distortion fields (emitter computes them)
 * - Interpret telemetry (emitter formats it)
 * 
 * The UI can only:
 * - Render what it receives
 * - Emit Motor Commands
 * - Display receipts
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
} from './pap-types';

// ============================================================================
// ORGANISM STATE (Internal - not exposed to UI)
// ============================================================================

interface OrganismState {
  tick: number;
  stateHash: string;
  
  // Viewport
  viewport: ManifoldViewport;
  
  // Memory
  activeBasins: Map<string, BasinInternal>;
  condensedMemories: Map<string, CondensedMemoryInternal>;
  
  // Towers
  towers: Map<string, TowerInternal>;
  
  // Cognition
  currentQuery: string | null;
  querySemanticPosition: BabelCoordinate | null;
  processingState: 'IDLE' | 'NAVIGATING' | 'LOCKED' | 'CRYSTALLIZING';
  phaseLockState: PhaseLockState;
  
  // Crystallization
  crystallization: {
    active: boolean;
    progress: number;
    partialOutput: string;
    confidence: number;
    stepsCompleted: number;
    stepsTotal: number;
  };
  
  // Telemetry
  atp: number;
  atpCapacity: number;
  stress: number;
  lorenzState: { x: number; y: number; z: number };
  
  // Audit
  receipts: WORMReceipt[];
  receiptChainHead: string;
}

interface BasinInternal {
  id: string;
  center: BabelCoordinate;
  depth: number;
  originalDepth: number;
  width: number;
  label: string;
  serialNumber: string;
  denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL';
  lastActivated: number;
  activationCount: number;
  potentiated: boolean;
  createdAt: number;
}

interface CondensedMemoryInternal {
  serialNumber: string;
  center: BabelCoordinate;
  depth: number;
  width: number;
  label: string;
  denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL';
  condensedAt: number;
}

interface TowerInternal {
  id: string;
  index: number;
  coordinate: BabelCoordinate;
  lastActivity: number;
  baselineNoise: number;
}

// ============================================================================
// PERCEPT EMITTER CLASS
// ============================================================================

export class PerceptEmitter {
  private state: OrganismState;
  private lastEmitTime: number = Date.now();
  private tickInterval: number = 50; // 20 Hz tick rate
  
  // Decay and physics constants
  private readonly DECAY_LAMBDA = 0.00001;
  private readonly MIN_DEPTH = 0.5;
  private readonly KONDO_TEMPERATURE = 5.0;
  private readonly KONDO_EXPONENT = 2.0;
  
  constructor() {
    this.state = this.initializeState();
  }
  
  // ============================================================================
  // INITIALIZATION
  // ============================================================================
  
  private initializeState(): OrganismState {
    return {
      tick: 0,
      stateHash: this.computeStateHash(),
      
      viewport: {
        center: { u: 128, v: 128, w: 128 },
        zoom: 1.0,
        rotation: 0,
        projection: '2D_UV'
      },
      
      activeBasins: new Map(),
      condensedMemories: new Map(),
      towers: this.initializeTowers(512),
      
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
      
      atp: 1000,
      atpCapacity: 1000,
      stress: 0,
      lorenzState: { x: 1, y: 1, z: 1 },
      
      receipts: [],
      receiptChainHead: 'genesis'
    };
  }
  
  private initializeTowers(count: number): Map<string, TowerInternal> {
    const towers = new Map<string, TowerInternal>();
    const gridSize = Math.ceil(Math.cbrt(count));
    
    let index = 0;
    for (let u = 0; u < gridSize && index < count; u++) {
      for (let v = 0; v < gridSize && index < count; v++) {
        for (let w = 0; w < gridSize && index < count; w++) {
          const id = `tower_${index}`;
          towers.set(id, {
            id,
            index,
            coordinate: {
              u: Math.floor((u / gridSize) * 255),
              v: Math.floor((v / gridSize) * 255),
              w: Math.floor((w / gridSize) * 255)
            },
            lastActivity: 0,
            baselineNoise: Math.random() * 0.1
          });
          index++;
        }
      }
    }
    
    return towers;
  }
  
  // ============================================================================
  // TICK ADVANCEMENT
  // ============================================================================
  
  public tick(): void {
    this.state.tick++;
    this.updateLorenz();
    this.updateDecay();
    this.regenerateATP();
    this.updateStress();
    this.state.stateHash = this.computeStateHash();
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
  
  private updateDecay(): void {
    const now = Date.now();
    for (const basin of this.state.activeBasins.values()) {
      const elapsed = now - basin.lastActivated;
      const decayedDepth = basin.originalDepth * Math.exp(-this.DECAY_LAMBDA * elapsed);
      basin.depth = Math.max(decayedDepth, this.MIN_DEPTH);
    }
  }
  
  private regenerateATP(): void {
    this.state.atp = Math.min(this.state.atpCapacity, this.state.atp + 0.05);
  }
  
  private updateStress(): void {
    // Stress increases with low ATP, high activity
    const atpStress = 1 - (this.state.atp / this.state.atpCapacity);
    const activityStress = this.state.activeBasins.size / 100;
    this.state.stress = Math.min(1, atpStress * 0.5 + activityStress * 0.5);
  }
  
  // ============================================================================
  // PERCEPT GENERATION - The core function
  // ============================================================================
  
  public emitPercept(): PerceptPacket {
    const now = Date.now();
    const deltaMs = now - this.lastEmitTime;
    this.lastEmitTime = now;
    
    return {
      // Temporal
      tick: this.state.tick,
      timestamp: now,
      deltaMs,
      
      // Integrity
      stateHash: this.state.stateHash,
      receiptChainHead: this.state.receiptChainHead,
      
      // Spatial
      viewport: { ...this.state.viewport },
      regions: SEMANTIC_REGIONS,
      
      // Manifold scene
      gravityWells: this.computeGravityWells(),
      towerGrid: this.computeTowerGrid(),
      distortionField: this.computeDistortionField(),
      
      // Cognition
      phaseLock: { ...this.state.phaseLockState },
      currentQuery: {
        text: this.state.currentQuery,
        semanticPosition: this.state.querySemanticPosition,
        processingState: this.state.processingState
      },
      
      // Crystallization
      crystallization: { ...this.state.crystallization },
      
      // Telemetry
      telemetry: this.computeTelemetry(),
      
      // Audit
      recentReceipts: this.state.receipts.slice(-10),
      
      // Alerts
      alerts: this.computeAlerts()
    };
  }
  
  // ============================================================================
  // PERCEPT COMPONENT COMPUTATION
  // ============================================================================
  
  private computeGravityWells(): GravityWell[] {
    const wells: GravityWell[] = [];
    const now = Date.now();
    
    // Active basins (hot memory)
    for (const basin of this.state.activeBasins.values()) {
      const elapsed = now - basin.lastActivated;
      const decayRatio = basin.depth / basin.originalDepth;
      const luminescence = Math.exp(-elapsed / 60000); // Decay over 1 minute
      
      wells.push({
        id: basin.id,
        center: basin.center,
        depth: basin.depth,
        width: basin.width,
        luminescence,
        distortionStrength: basin.depth / 10,
        serialNumber: basin.serialNumber,
        denomination: basin.denomination,
        label: basin.label,
        isCondensed: false,
        decayRatio,
        lastActivated: basin.lastActivated,
        activationCount: basin.activationCount,
        potentiated: basin.potentiated
      });
    }
    
    // Condensed memories (cold - shown dimly)
    for (const memory of this.state.condensedMemories.values()) {
      wells.push({
        id: `condensed_${memory.serialNumber}`,
        center: memory.center,
        depth: memory.depth * 0.3, // Reduced visual depth
        width: memory.width,
        luminescence: 0.1, // Dim
        distortionStrength: 0.1,
        serialNumber: memory.serialNumber,
        denomination: memory.denomination,
        label: memory.label,
        isCondensed: true,
        decayRatio: 1.0,
        lastActivated: memory.condensedAt,
        activationCount: 0,
        potentiated: false
      });
    }
    
    return wells;
  }
  
  private computeTowerGrid(): TowerGrid {
    const towers: Tower[] = [];
    let activeTowers = 0;
    
    for (const internal of this.state.towers.values()) {
      // Compute signal strength based on proximity to query and basins
      let signalStrength = internal.baselineNoise;
      let phaseCoherence = 0;
      
      if (this.state.querySemanticPosition) {
        const dist = babelDistance(internal.coordinate, this.state.querySemanticPosition);
        const maxDist = Math.sqrt(3 * 255 * 255);
        phaseCoherence = 1 - (dist / maxDist);
        signalStrength = Math.max(signalStrength, phaseCoherence);
      }
      
      // Boost from nearby basins
      for (const basin of this.state.activeBasins.values()) {
        const pull = getGravitationalPull(internal.coordinate, {
          center: basin.center,
          depth: basin.depth,
          width: basin.width
        } as GravityWell);
        signalStrength = Math.max(signalStrength, pull);
      }
      
      const isCandidate = phaseCoherence > 0.7;
      const isWinner = this.state.phaseLockState.winner?.towerId === internal.id;
      
      if (signalStrength > 0.1) activeTowers++;
      
      towers.push({
        id: internal.id,
        index: internal.index,
        coordinate: internal.coordinate,
        signalStrength,
        phaseCoherence,
        snr: signalStrength / (internal.baselineNoise + 0.01),
        isCandidate,
        isWinner,
        alignmentScore: phaseCoherence,
        luminescence: signalStrength
      });
    }
    
    return {
      towers,
      gridDimensions: { u: 8, v: 8, w: 8 },
      totalTowers: towers.length,
      activeTowers
    };
  }
  
  private computeDistortionField(): DistortionField {
    const samples: DistortionField['samples'] = [];
    const resolution = 16;
    let maxDisplacement = 0;
    
    for (let u = 0; u < resolution; u++) {
      for (let v = 0; v < resolution; v++) {
        const coord: BabelCoordinate = {
          u: (u / resolution) * 255,
          v: (v / resolution) * 255,
          w: 128 // Middle slice for 2D projection
        };
        
        // Calculate displacement from all gravity wells
        let du = 0, dv = 0, dw = 0;
        let totalPull = 0;
        
        for (const basin of this.state.activeBasins.values()) {
          const dist = babelDistance(coord, basin.center);
          if (dist < 1) continue;
          
          const pull = getGravitationalPull(coord, {
            center: basin.center,
            depth: basin.depth,
            width: basin.width
          } as GravityWell);
          
          du += pull * (basin.center.u - coord.u) / dist;
          dv += pull * (basin.center.v - coord.v) / dist;
          dw += pull * (basin.center.w - coord.w) / dist;
          totalPull += pull;
        }
        
        const intensity = Math.min(1, totalPull);
        const displacement = Math.sqrt(du*du + dv*dv + dw*dw);
        maxDisplacement = Math.max(maxDisplacement, displacement);
        
        samples.push({
          coordinate: coord,
          displacement: { du, dv, dw },
          intensity
        });
      }
    }
    
    return {
      samples,
      gridResolution: resolution,
      maxDisplacement
    };
  }
  
  private computeTelemetry(): Telemetry {
    const { lorenzState } = this.state;
    const lorenzMagnitude = Math.sqrt(
      lorenzState.x ** 2 + lorenzState.y ** 2 + lorenzState.z ** 2
    );
    
    return {
      atp: this.state.atp / this.state.atpCapacity,
      atpRaw: this.state.atp,
      atpCapacity: this.state.atpCapacity,
      atpRegenRate: 0.05,
      
      stress: this.state.stress,
      coherence: this.state.phaseLockState.winner ? 
        this.state.phaseLockState.winner.alignment : 0,
      
      kondoTemperature: this.KONDO_TEMPERATURE,
      kondoScreening: this.computeKondoScreening(),
      kondoConductance: this.state.phaseLockState.evidence.voteRatio,
      
      globalSNR: this.computeGlobalSNR(),
      voteRatio: this.state.phaseLockState.evidence.voteRatio,
      
      lorenzState: { ...lorenzState },
      lorenzPhase: Math.atan2(lorenzState.y, lorenzState.x),
      heartbeatBPM: 60 + lorenzMagnitude * 2
    };
  }
  
  private computeKondoScreening(): number {
    if (!this.state.phaseLockState.winner) return 0;
    // Z(d) = 1 / (1 + (d/T_K)^γ)
    const d = 1 - this.state.phaseLockState.winner.alignment;
    return 1 / (1 + Math.pow(d / this.KONDO_TEMPERATURE, this.KONDO_EXPONENT));
  }
  
  private computeGlobalSNR(): number {
    let totalSignal = 0;
    let totalNoise = 0;
    
    for (const tower of this.state.towers.values()) {
      totalNoise += tower.baselineNoise;
    }
    
    if (this.state.phaseLockState.winner) {
      totalSignal = this.state.phaseLockState.winner.alignment * this.state.towers.size;
    }
    
    return totalNoise > 0 ? totalSignal / totalNoise : 0;
  }
  
  private computeAlerts(): PerceptPacket['alerts'] {
    const alerts: PerceptPacket['alerts'] = [];
    
    if (this.state.atp < this.state.atpCapacity * 0.2) {
      alerts.push({
        level: 'WARNING',
        message: 'ATP reserves low',
        regionId: 'region_metabolism',
        timestamp: Date.now()
      });
    }
    
    if (this.state.stress > 0.8) {
      alerts.push({
        level: 'CRITICAL',
        message: 'System stress critical',
        regionId: 'region_telemetry',
        timestamp: Date.now()
      });
    }
    
    return alerts;
  }
  
  // ============================================================================
  // RECEIPT GENERATION
  // ============================================================================
  
  public emitReceipt(
    transitionType: TransitionType,
    trigger: string,
    payload: any,
    authority: 'TGA1' | 'AUXILIARY' | 'SYSTEM' = 'SYSTEM'
  ): WORMReceipt {
    const previousHash = this.state.stateHash;
    this.state.stateHash = this.computeStateHash();
    
    const receipt: WORMReceipt = {
      id: `receipt_${this.state.tick}_${Date.now()}`,
      tick: this.state.tick,
      timestamp: Date.now(),
      previousStateHash: previousHash,
      currentStateHash: this.state.stateHash,
      transitionType,
      evidence: {
        trigger,
        payload,
        authorityContext: authority
      },
      signature: this.computeReceiptSignature(previousHash, this.state.stateHash, transitionType),
      chainPointer: this.state.receiptChainHead
    };
    
    this.state.receiptChainHead = receipt.id;
    this.state.receipts.push(receipt);
    
    // Keep only last 1000 receipts in memory
    if (this.state.receipts.length > 1000) {
      this.state.receipts = this.state.receipts.slice(-1000);
    }
    
    return receipt;
  }
  
  private computeStateHash(): string {
    const state = {
      tick: this.state.tick,
      atp: this.state.atp,
      basins: this.state.activeBasins.size,
      query: this.state.currentQuery,
      phaseLock: this.state.phaseLockState.winner?.towerId
    };
    
    let hash = 5381;
    const str = JSON.stringify(state);
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  
  private computeReceiptSignature(prev: string, curr: string, type: TransitionType): string {
    const combined = `${prev}:${curr}:${type}:${Date.now()}`;
    let hash = 5381;
    for (let i = 0; i < combined.length; i++) {
      hash = ((hash << 5) + hash) ^ combined.charCodeAt(i);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  
  // ============================================================================
  // MOTOR COMMAND HANDLERS
  // ============================================================================
  
  public handleNavigate(target: BabelCoordinate): WORMReceipt {
    this.state.viewport.center = target;
    return this.emitReceipt('NAVIGATION', 'MOTOR_COMMAND', { target });
  }
  
  public handleZoom(delta: number): WORMReceipt {
    this.state.viewport.zoom = Math.max(0.1, Math.min(10, this.state.viewport.zoom + delta));
    return this.emitReceipt('NAVIGATION', 'MOTOR_COMMAND', { zoom: this.state.viewport.zoom });
  }
  
  public handleSubmitQuery(query: string): WORMReceipt {
    this.state.currentQuery = query;
    this.state.querySemanticPosition = this.computeQueryPosition(query);
    this.state.processingState = 'NAVIGATING';
    return this.emitReceipt('NAVIGATION', 'QUERY_SUBMITTED', { query });
  }
  
  private computeQueryPosition(query: string): BabelCoordinate {
    // Simple hash-based positioning (would be more sophisticated in real impl)
    let hash = 0;
    for (let i = 0; i < query.length; i++) {
      hash = ((hash << 5) + hash) ^ query.charCodeAt(i);
    }
    
    return {
      u: Math.abs(hash % 256),
      v: Math.abs((hash >> 8) % 256),
      w: Math.abs((hash >> 16) % 256)
    };
  }
  
  public handleAddBasin(
    center: BabelCoordinate,
    depth: number,
    width: number,
    label: string,
    denomination: 'CONSTITUTIONAL' | 'REFLEX' | 'KNOWLEDGE' | 'EPHEMERAL'
  ): WORMReceipt {
    const id = `basin_${Date.now()}`;
    const serialNumber = `${denomination.slice(0, 4)}-2026A-${id.slice(-8).toUpperCase()}-XX`;
    
    this.state.activeBasins.set(id, {
      id,
      center,
      depth,
      originalDepth: depth,
      width,
      label,
      serialNumber,
      denomination,
      lastActivated: Date.now(),
      activationCount: 1,
      potentiated: false,
      createdAt: Date.now()
    });
    
    // Debit ATP
    this.state.atp -= depth * 0.5;
    
    return this.emitReceipt('BASIN_FORMED', 'MOTOR_COMMAND', { id, label, center, depth, width });
  }
  
  // ============================================================================
  // GETTERS FOR EXTERNAL ACCESS
  // ============================================================================
  
  public getState(): Readonly<OrganismState> {
    return this.state;
  }
  
  public getViewport(): ManifoldViewport {
    return { ...this.state.viewport };
  }
  
  public getTick(): number {
    return this.state.tick;
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const perceptEmitter = new PerceptEmitter();
