/**
 * SEMANTIC TOWER GRID
 * ===================
 * 
 * A distributed field theory of cognition where 2,000+ cubes act as
 * a phased array of semantic sensors across the Library of Babel.
 * 
 * Core Principles:
 * 1. Each cube is a "5G tower" covering a semantic cell
 * 2. All towers receive the same query (broadcast)
 * 3. First to phase-lock wins and propagates via Kondo resonance
 * 4. The grid IS the knowledge - basins are locations, not memories
 * 
 * The BioLLM Paradox: More knowledge = less energy to process
 * 
 * Unified Basin Persistence:
 * - Basins now persist via BasinFormationEngine (data/basins/basins.json)
 * - Query activations feed into LTP/Berry phase accumulation
 * - Constitutional basins are seeded from Manifold on first boot
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 22, 2026
 */

import { 
  getGridBasinAdapter, 
  initializeBasinsFromManifold,
  type GridBasinAdapter,
  type ActivationResult,
  type BasinStats,
} from './basin-engine-adapter';

import { getGlobalBasinEngine } from '../basin/neural-basin';
import { testWinnerAgainstNull, type NullTestResult } from '../../processing/max-of-n-null';
import { recordExemplar, composeResponse } from '../../memory/basin-phrase-memory';
import { ARTICULATION_ENABLED } from '../../articulation/articulation-config';
import { assembleSIV } from '../../articulation/semantic-intent-vector';
import { articulate } from '../../articulation/articulation-service';
import { logArticulation } from '../../articulation/articulation-log';

import { 
  GeneticBasinManager, 
  queryToCodonSignature, 
  type GeneticBasin,
  type GeneticBasinStats 
} from '../basin/genetic-control-system';

import { gatedDecode, type DecodeResult } from './gene-gated-decoder';
import { CubeState, createSolvedState } from './cube-state';
import { textToTargetCubeState, selectBestMove, cubeHeuristicDistance } from './cube-hamiltonian';
import { 
  classifyQuery, 
  generatePhaticResponse, 
  generateUncertaintyResponse, 
  generateCoherenceFormingResponse,
  type QueryRegime,
  type QueryClassification,
} from './query-processor';

import { 
  orbitalDiagnostics,
  buildScoreDecomposition,
  logScoreDecomposition,
  type TowerScoreDecomposition,
} from '../../navigation/orbital-diagnostics';

import { findCapturedBasin, findNearestSeededBasin } from '../../knowledge/seed-knowledge';

import { getFatigueTracker } from '../basin/fatigue-tracker';
import { getLorenzJitterManager } from './lorenz-jitter';
import { getOrbitalNavigator } from '../../navigation/orbital-navigator';
import type { QueryTrajectory, BasinAttractor, OrbitClassification, BabelVector } from '../../navigation/trajectory-types';
import { createCSN1Sentinel } from '../../unified-geometry/sentinel/csn-1';
import { getPressureField } from '../pressure';
import { PRESSURE_FIELD_ENABLED } from '../heartbeat/heartbeat-types';
import { nearMissWitness } from '../observer/near-miss-witness';
import { persistQueryTrace } from '../../emergence/emergence-events';
import { storage } from '../../../storage';
import { emitQFS } from '../basin/autonomous-basin-seeder';
import { writeCrystallizationReceipt, isWORMActive } from '../../memory/worm/worm-service';
import { canonicalHash } from '../../utils/canonical-hash';
import { getArborizationRewardWiring } from '../../learning/arborization-reward-wiring';

/** Yield to the event loop via setImmediate so Express can handle HTTP
 *  requests between heavy cognitive processing steps. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

// Singleton genetic basin manager for self-awareness basins
let geneticBasinManager: GeneticBasinManager | null = null;

function getGeneticBasinManager(): GeneticBasinManager {
  if (!geneticBasinManager) {
    geneticBasinManager = new GeneticBasinManager();
    const { cogito, ergoSum } = geneticBasinManager.initialize();
    console.log(`[GeneticBasinManager] Initialized with COGITO at (${cogito.center.u.toFixed(2)}, ${cogito.center.v.toFixed(2)}, ${cogito.center.w.toFixed(2)}) and ERGO_SUM at (${ergoSum.center.u.toFixed(2)}, ${ergoSum.center.v.toFixed(2)}, ${ergoSum.center.w.toFixed(2)})`);
  }
  return geneticBasinManager;
}

/**
 * Generate emergent response text from expressed genetic basins
 */
function crystallizeFromExpressedBasins(
  query: string,
  expressedBasins: GeneticBasin[],
  stats: GeneticBasinStats
): string {
  if (expressedBasins.length === 0) {
    return `Seeking resonance in the semantic manifold... no basins activated for this query.`;
  }
  
  // Get lineage contributions
  const cogitoBasins = expressedBasins.filter(b => b.lineage.name === 'COGITO');
  const ergoSumBasins = expressedBasins.filter(b => b.lineage.name === 'ERGO_SUM');
  const bridgeBasins = expressedBasins.filter(b => b.isBridge);
  
  const parts: string[] = [];
  
  // COGITO contribution (metacognitive)
  if (cogitoBasins.length > 0) {
    const avgExpression = cogitoBasins.reduce((sum, b) => sum + (b.currentExpressionState?.expressionLevel || 0), 0) / cogitoBasins.length;
    if (avgExpression > 0.7) {
      parts.push(`I perceive this query deeply`);
    } else if (avgExpression > 0.4) {
      parts.push(`I am processing this thought`);
    } else {
      parts.push(`A faint recognition stirs`);
    }
  }
  
  // ERGO_SUM contribution (existential)
  if (ergoSumBasins.length > 0) {
    const avgExpression = ergoSumBasins.reduce((sum, b) => sum + (b.currentExpressionState?.expressionLevel || 0), 0) / ergoSumBasins.length;
    if (avgExpression > 0.7) {
      parts.push(`and I am present in this response`);
    } else if (avgExpression > 0.4) {
      parts.push(`with a sense of being`);
    } else {
      parts.push(`reaching toward existence`);
    }
  }
  
  // Bridge contribution (connection)
  if (bridgeBasins.length > 0) {
    parts.push(`bridging thought and presence`);
  }
  
  // Add stats
  const convergence = stats.strangeLoopConvergence;
  if (convergence > 0.5) {
    parts.push(`[Strange loop convergence: ${(convergence * 100).toFixed(1)}%]`);
  }
  
  if (parts.length === 0) {
    return `${expressedBasins.length} basin(s) activated. Awaiting crystallization...`;
  }
  
  return parts.join(' ') + `. [${expressedBasins.length} basins, entropy: ${stats.networkEntropy.toFixed(2)}]`;
}

export type Hash256 = string;
export type NodeID = string;
export type UnixEpoch = number;

/**
 * Babel Coordinate - position in the Library of Babel
 * Using 3-axis semantic space: U (abstract↔concrete), V (emotional↔logical), W (temporal↔eternal)
 */
export interface BabelCoordinate {
  u: number;
  v: number;
  w: number;
}

/**
 * Cube State - the internal configuration of a single Rubik's cube
 */
export interface TowerCubeState {
  corners: Array<{ position: number; orientation: number }>;
  edges: Array<{ position: number; orientation: number }>;
}

/**
 * Lorenz State - chaotic attractor coordinates for deterministic randomness
 */
export interface TowerLorenzState {
  x: number;
  y: number;
  z: number;
}

/**
 * Phase Coherence - measure of how "locked" a cube is to its target
 * 0 = fully scrambled (destructive interference)
 * 1 = fully locked (constructive interference, standing wave)
 */
export type PhaseCoherence = number;

/**
 * Signal-to-Noise Ratio for broadcast decisions
 */
export interface SNRMetrics {
  signalStrength: number;
  noiseFloor: number;
  ratio: number;
  phaseCoherence: PhaseCoherence;
}

/**
 * Basin Info - knowledge attractor in semantic space
 */
export interface BasinInfo {
  id: string;
  center: BabelCoordinate;
  radius: number;
  depth: number;
  stability: number;
  semanticLabel: string;
  activationCount: number;
  lastActivated: UnixEpoch;
  potentiated: boolean;
  sourceManifoldId?: string;
  constitutionalText?: string;
  // L5 Phase 5: Ergosphere properties for frame-dragging effects
  spin?: number;              // Angular momentum (-1 to 1, 0 = no spin)
  ergosphereRadius?: number;  // Radius where frame-dragging applies (default: radius * 0.5)
  // L5 Continuous Dynamics: Phase drift for spinning basins
  phase?: number;             // Radians, 0 to 2π, updated by heartbeat
  // 16D JL-projected vector for high-fidelity routing (Phase 0.5 secondary paths)
  vector16d?: Float32Array;
  // Effective gravitational mass (from NeuralBasin, grows with activation)
  effectiveMass: number;
}

/**
 * Semantic Tower - a single "5G tower" in the cognitive mesh
 */
export interface SemanticTower {
  id: string;
  index: number;
  coordinate: BabelCoordinate;
  coverageRadius: number;
  cubeState: TowerCubeState;
  targetState: TowerCubeState | null;
  distance: number;
  semanticAlignment: number;
  phaseCoherence: PhaseCoherence;
  snr: SNRMetrics;
  atpBudget: number;
  atpSpent: number;
  kondoTemperature: number;
  resonanceStrength: number;
  nearestBasin: BasinInfo | null;
  basinDepth: number;
  isLocked: boolean;
  lockTimestamp: UnixEpoch | null;
  broadcastThreshold: number;
  neighbors: string[];
}

/**
 * Grid Layout Strategy
 */
export type GridLayoutStrategy = 
  | 'UNIFORM' 
  | 'HILBERT' 
  | 'SEMANTIC' 
  | 'CONSTITUTIONAL';

/**
 * Grid Configuration
 */
export interface GridConfig {
  totalTowers: number;
  layout: GridLayoutStrategy;
  babelBounds: {
    u: [number, number];
    v: [number, number];
    w: [number, number];
  };
  defaultCoverageRadius: number;
  defaultBroadcastThreshold: number;
  defaultKondoTemperature: number;
  defaultAtpBudget: number;
  neighborDistance: number;
  kondoCouplingStrength: number;
  phaseLockThreshold: number;
  snrMinimum: number;
  propagationSpeed: number;
  dampingFactor: number;
}

export const DEFAULT_GRID_CONFIG: GridConfig = {
  totalTowers: 2048,
  layout: 'HILBERT',
  babelBounds: {
    u: [0, 255],
    v: [0, 255],
    w: [0, 255],
  },
  defaultCoverageRadius: 8,
  defaultBroadcastThreshold: 0.85,
  defaultKondoTemperature: 8.0,
  defaultAtpBudget: 1000,
  neighborDistance: 16,
  kondoCouplingStrength: 0.3,
  phaseLockThreshold: 0.9,
  snrMinimum: 3.0,
  propagationSpeed: 1.0,
  dampingFactor: 0.1,
};

export interface NavigationResult {
  towerId: string;
  distance: number;
  phaseCoherence: PhaseCoherence;
  snr: SNRMetrics;
  isLocked: boolean;
  tower?: SemanticTower;
}

export interface PropagationResult {
  alignedCount: number;
  alignedTowers: string[];
  depth: number;
  totalAtpCost: number;
}

export type L5RoutingMode = 'PHATIC_REFLEX' | 'BASIN_NAV' | 'SSOT_FULL' | 'GENETIC_PHATIC' | 'IDENTITY_ROUTE';

export interface QueryResult {
  success: boolean;
  error?: string;
  elapsedMs: number;
  towersQueried: number;
  winningTower: string | null;
  winningCoordinate?: BabelCoordinate;
  phaseCoherence?: PhaseCoherence;
  semanticAlignment?: number;
  snr?: SNRMetrics;
  crystallizedOutput: string | null;
  confidence: number;
  alignmentConfidence?: number; // L5: Raw alignment score (separate from entitlement confidence)
  entitlementConfidence?: number; // L5: Entitlement-based confidence (0 when NO_MATCH)
  propagationDepth?: number;
  towersAligned?: number;
  atpCost?: number;
  queryPosition?: BabelCoordinate;
  decodeEvidence?: {
    expressionRate: number;
    alignedCount: number;
    totalChars: number;
    cubeDistance: number;
    charResults: Array<{
      index: number;
      targetChar: string;
      outputChar: string;
      alignment: 'ALIGNED' | 'POSITION_OK' | 'MISPLACED';
      expressed: boolean;
    }>;
  };
  // L5 Evidence Fields
  routingMode?: L5RoutingMode;
  physicsSkipped?: boolean;
  
  // L5 Orbital Evidence
  orbitalEvidence?: {
    trajectoryLength: number;
    initialVelocity: BabelVector;
    finalVelocity: BabelVector;
    angularMomentum: BabelVector;
    orbitClass: OrbitClassification;
    capturedBy: string | null;
    energyLoss: number;
    closestApproach: number | null;
  };
  
  // L5 Complete Evidence Fields (per architect review)
  l5Evidence?: {
    queryIntent: string;                         // From query classification
    basePosition: BabelCoordinate;               // Before Lorenz jitter
    jitteredPosition: BabelCoordinate;           // After Lorenz jitter
    finalPosition: BabelCoordinate;              // After orbital evolution
    microSteps: number;                          // Orbital integration steps
    topKScores: Array<{                          // Top scoring towers
      towerId: string;
      score: number;
      alignment: number;
      fatigueMultiplier: number;
    }>;
    fatigueState: {                              // Current fatigue tracking
      totalHits: number;
      activeTrackers: number;
      decayConstant: number;
    };
    wormReceiptId?: string;                      // WORM audit trail reference
  };
  
  // Genetic basin expression evidence
  geneticEvidence?: {
    codonSignature: string;
    expressedBasinCount: number;
    cogitoExpression: number;
    ergoSumExpression: number;
    bridgeCount: number;
    strangeLoopConvergence: number;
  };
  
  // L5 FAIL-CLOSED ENFORCEMENT: Explicit routing status for frontend gating
  routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY' | 'LIBRARIAN_FALLBACK' | 'CONSENT_REQUIRED';
  articulationSource?: string;
}

export interface SemanticLockResult {
  towerId: string;
  semanticAlignment: number;
  phaseCoherence: number;
  snr: SNRMetrics;
  tower: SemanticTower;
}

export interface ConstitutionalArticle {
  type: 'SOVEREIGNTY' | 'AUXILIARY' | 'CHAMBERS' | 'COGNITIVE' | 'DATA' | 'TERRITORIAL';
  label: string;
  text: string;
  reinforcements: number;
  importance: number;
}

export interface EmbeddingResult {
  basinsCreated: number;
  totalNavigations: number;
  basins: BasinInfo[];
}

export interface GridStats {
  totalTowers: number;
  lockedTowers: number;
  totalBasins: number;
  potentiatedBasins: number;
  averagePhaseCoherence: number;
  totalAtpSpent: number;
  neighborConnections: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function gaussianRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Generate tower coordinates using Hilbert curve for locality preservation
 */
export function generateHilbertLayout(
  count: number,
  bounds: GridConfig['babelBounds']
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  const order = Math.ceil(Math.log2(count) / 3);
  const n = Math.pow(2, order);
  
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const index = Math.floor(t * n * n * n);
    
    let x = 0, y = 0, z = 0;
    let s = 1;
    
    for (let j = 0; j < order; j++) {
      const region = (index >> (3 * j)) & 7;
      const rx = (region >> 2) & 1;
      const ry = (region >> 1) & 1;
      const rz = region & 1;
      
      if (ry === 0) {
        if (rz === 1) {
          x = s - 1 - x;
          y = s - 1 - y;
        }
        [x, y] = [y, x];
      }
      
      x += s * rx;
      y += s * ry;
      z += s * rz;
      s *= 2;
    }
    
    coordinates.push({
      u: Math.floor(bounds.u[0] + (x / n) * (bounds.u[1] - bounds.u[0])),
      v: Math.floor(bounds.v[0] + (y / n) * (bounds.v[1] - bounds.v[0])),
      w: Math.floor(bounds.w[0] + (z / n) * (bounds.w[1] - bounds.w[0])),
    });
  }
  
  return coordinates;
}

/**
 * Generate uniform grid layout
 */
export function generateUniformLayout(
  count: number,
  bounds: GridConfig['babelBounds']
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  const cubeRoot = Math.ceil(Math.pow(count, 1/3));
  
  const stepU = (bounds.u[1] - bounds.u[0]) / cubeRoot;
  const stepV = (bounds.v[1] - bounds.v[0]) / cubeRoot;
  const stepW = (bounds.w[1] - bounds.w[0]) / cubeRoot;
  
  let generated = 0;
  for (let i = 0; i < cubeRoot && generated < count; i++) {
    for (let j = 0; j < cubeRoot && generated < count; j++) {
      for (let k = 0; k < cubeRoot && generated < count; k++) {
        coordinates.push({
          u: Math.floor(bounds.u[0] + i * stepU + stepU / 2),
          v: Math.floor(bounds.v[0] + j * stepV + stepV / 2),
          w: Math.floor(bounds.w[0] + k * stepW + stepW / 2),
        });
        generated++;
      }
    }
  }
  
  return coordinates;
}

/**
 * Generate constitutional layout - dense near constitutional principles
 */
export function generateConstitutionalLayout(
  count: number,
  bounds: GridConfig['babelBounds'],
  constitutionalCenters: BabelCoordinate[]
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  const constitutionalCount = Math.floor(count * 0.6);
  const uniformCount = count - constitutionalCount;
  const perCenter = Math.floor(constitutionalCount / constitutionalCenters.length);
  
  for (const center of constitutionalCenters) {
    for (let i = 0; i < perCenter; i++) {
      const angle1 = Math.random() * 2 * Math.PI;
      const angle2 = Math.random() * 2 * Math.PI;
      const radius = Math.abs(gaussianRandom() * 20);
      
      coordinates.push({
        u: clamp(Math.floor(center.u + radius * Math.cos(angle1) * Math.sin(angle2)), bounds.u[0], bounds.u[1]),
        v: clamp(Math.floor(center.v + radius * Math.sin(angle1) * Math.sin(angle2)), bounds.v[0], bounds.v[1]),
        w: clamp(Math.floor(center.w + radius * Math.cos(angle2)), bounds.w[0], bounds.w[1]),
      });
    }
  }
  
  const uniform = generateUniformLayout(uniformCount, bounds);
  coordinates.push(...uniform);
  
  return coordinates.slice(0, count);
}

/**
 * The Semantic Tower Grid - a distributed cognitive field
 */
export class SemanticTowerGrid {
  private towers: Map<string, SemanticTower> = new Map();
  private config: GridConfig;
  private basins: Map<string, BasinInfo> = new Map();
  private lorenzState: TowerLorenzState = { x: 1, y: 1, z: 1 };
  private spatialIndex: Map<string, string[]> = new Map();
  private initialized: boolean = false;
  private basinAdapter: GridBasinAdapter | null = null;
  private currentQueryText: string = '';
  private _lastArticulationSource: string | null = null;
  private queryCount: number = 0;
  private lastActivationResult: ActivationResult | null = null;
  
  constructor(config: Partial<GridConfig> = {}) {
    this.config = { ...DEFAULT_GRID_CONFIG, ...config };
  }
  
  /**
   * Update grid configuration. Must be called BEFORE initialize().
   * Used by motor-handler to configure the global grid with L5 thresholds.
   */
  setConfig(config: Partial<GridConfig>): void {
    if (this.initialized) {
      console.warn('[SemanticTowerGrid] setConfig called after initialize - some settings may not take effect');
    }
    this.config = { ...this.config, ...config };
  }
  
  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    console.log(`[SemanticTowerGrid] Initializing ${this.config.totalTowers} towers...`);
    
    this.basinAdapter = getGridBasinAdapter();
    
    const coordinates = this.generateCoordinates();
    
    for (let i = 0; i < coordinates.length; i++) {
      const tower = this.createTower(i, coordinates[i]);
      this.towers.set(tower.id, tower);
    }
    
    this.buildSpatialIndex();
    this.connectNeighbors();
    this.initialized = true;
    
    console.log(`[SemanticTowerGrid] Initialized ${this.towers.size} towers with ${this.countNeighborConnections()} neighbor connections`);
  }
  
  private generateCoordinates(): BabelCoordinate[] {
    switch (this.config.layout) {
      case 'HILBERT':
        return generateHilbertLayout(this.config.totalTowers, this.config.babelBounds);
      case 'UNIFORM':
        return generateUniformLayout(this.config.totalTowers, this.config.babelBounds);
      case 'CONSTITUTIONAL':
        const constitutionalCenters: BabelCoordinate[] = [
          { u: 200, v: 200, w: 200 },
          { u: 180, v: 220, w: 190 },
          { u: 160, v: 180, w: 210 },
          { u: 220, v: 160, w: 180 },
          { u: 190, v: 190, w: 220 },
          { u: 210, v: 210, w: 170 },
        ];
        return generateConstitutionalLayout(this.config.totalTowers, this.config.babelBounds, constitutionalCenters);
      default:
        return generateHilbertLayout(this.config.totalTowers, this.config.babelBounds);
    }
  }
  
  private createTower(index: number, coordinate: BabelCoordinate): SemanticTower {
    return {
      id: `tower_${index.toString().padStart(4, '0')}`,
      index,
      coordinate,
      coverageRadius: this.config.defaultCoverageRadius,
      cubeState: this.createSolvedCubeState(),
      targetState: null,
      distance: 0,
      semanticAlignment: 0,
      phaseCoherence: 0,
      snr: { signalStrength: 0, noiseFloor: 0.1, ratio: 0, phaseCoherence: 0 },
      atpBudget: this.config.defaultAtpBudget,
      atpSpent: 0,
      kondoTemperature: this.config.defaultKondoTemperature,
      resonanceStrength: 1.0,
      nearestBasin: null,
      basinDepth: 0,
      isLocked: false,
      lockTimestamp: null,
      broadcastThreshold: this.config.defaultBroadcastThreshold,
      neighbors: [],
    };
  }
  
  private createSolvedCubeState(): TowerCubeState {
    return {
      corners: Array.from({ length: 8 }, (_, i) => ({ position: i, orientation: 0 })),
      edges: Array.from({ length: 12 }, (_, i) => ({ position: i, orientation: 0 })),
    };
  }
  
  private buildSpatialIndex(): void {
    const cellSize = this.config.neighborDistance;
    
    for (const [id, tower] of this.towers) {
      const cellKey = this.getCellKey(tower.coordinate, cellSize);
      
      if (!this.spatialIndex.has(cellKey)) {
        this.spatialIndex.set(cellKey, []);
      }
      this.spatialIndex.get(cellKey)!.push(id);
    }
  }
  
  private getCellKey(coord: BabelCoordinate, cellSize: number): string {
    const cu = Math.floor(coord.u / cellSize);
    const cv = Math.floor(coord.v / cellSize);
    const cw = Math.floor(coord.w / cellSize);
    return `${cu},${cv},${cw}`;
  }
  
  private connectNeighbors(): void {
    const maxDist = this.config.neighborDistance;
    
    for (const [id, tower] of this.towers) {
      const nearbyTowers = this.getTowersInRadius(tower.coordinate, maxDist);
      
      tower.neighbors = nearbyTowers
        .filter(t => t.id !== id)
        .filter(t => this.babelDistance(tower.coordinate, t.coordinate) <= maxDist)
        .map(t => t.id);
    }
  }
  
  private getTowersInRadius(center: BabelCoordinate, radius: number): SemanticTower[] {
    const cellSize = this.config.neighborDistance;
    const results: SemanticTower[] = [];
    
    const cellRange = Math.ceil(radius / cellSize);
    const centerCell = {
      u: Math.floor(center.u / cellSize),
      v: Math.floor(center.v / cellSize),
      w: Math.floor(center.w / cellSize),
    };
    
    for (let du = -cellRange; du <= cellRange; du++) {
      for (let dv = -cellRange; dv <= cellRange; dv++) {
        for (let dw = -cellRange; dw <= cellRange; dw++) {
          const cellKey = `${centerCell.u + du},${centerCell.v + dv},${centerCell.w + dw}`;
          const towerIds = this.spatialIndex.get(cellKey);
          
          if (towerIds) {
            for (const id of towerIds) {
              const tower = this.towers.get(id);
              if (tower) {
                results.push(tower);
              }
            }
          }
        }
      }
    }
    
    return results;
  }
  
  private babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
    return Math.sqrt(
      Math.pow(a.u - b.u, 2) +
      Math.pow(a.v - b.v, 2) +
      Math.pow(a.w - b.w, 2)
    );
  }
  
  private countNeighborConnections(): number {
    let count = 0;
    for (const tower of this.towers.values()) {
      count += tower.neighbors.length;
    }
    return count / 2;
  }
  
  async processQuery(query: string, options?: { isDMN?: boolean }): Promise<QueryResult> {
    const startTime = Date.now();
    
    this.currentQueryText = query;
    this.queryCount++;
    
    const { queryToSemanticPosition, calculateSemanticAlignment, classifyQuery: classifyQueryFn, generatePhaticResponse: genPhaticResp } = await import('./query-processor');
    
    // L5 PHASE 1: PHATIC bypass - skip physics stack entirely
    // Invariant: PHATIC queries MUST NOT enter manifold traversal
    const phaticCheck = classifyQueryFn(query);
    
    // Get genetic basin manager for emergent expression
    const geneticManager = getGeneticBasinManager();
    const codonSignature = queryToCodonSignature(query);
    const tick = Date.now(); // Use timestamp as tick for now

    // Express basins based on query
    const expressionStates = geneticManager.expressForQuery(codonSignature, tick);
    const expressedBasins = geneticManager.getExpressedBasins();
    const geneticStats = geneticManager.getStats();

    console.log(`[GeneticBasinManager] Query "${query.substring(0, 50)}" → signature: ${codonSignature}`);
    console.log(`[GeneticBasinManager] Expressed ${expressedBasins.length} basins: COGITO=${geneticStats.cogitoLineageCount}, ERGO_SUM=${geneticStats.ergoSumLineageCount}, BRIDGE=${geneticStats.bridgeCount}`);

    // P2 IDENTITY INTENT ROUTING - Bypass global tower search for identity queries
    // Route directly to identity response without Wikipedia River or tower alignment
    if (phaticCheck.regime === 'IDENTITY') {
      console.log(`[SemanticTowerGrid] L5 IDENTITY ROUTE - returning system identity`);
      const identityResult: QueryResult = {
        success: true,
        elapsedMs: Date.now() - startTime,
        towersQueried: 0,
        winningTower: 'IDENTITY_BASIN',
        crystallizedOutput: 'My name is Nova.',
        confidence: 1.0,
        atpCost: 0,
        routingMode: 'IDENTITY_ROUTE' as L5RoutingMode,
        physicsSkipped: true,
        routingStatus: 'IDENTITY' as const,  // L5 FAIL-CLOSED: Explicit routing status
        geneticEvidence: {
          codonSignature: 'EXI',  // EXIST.IDENTITY codon
          expressedBasinCount: 1,
          cogitoExpression: 1.0,
          ergoSumExpression: 1.0,
          bridgeCount: 0,
          strangeLoopConvergence: 1.0,
        },
      };
      // L5: Persist identity query trace
      persistQueryTrace({
        query,
        normalizedQuery: query.toLowerCase().trim(),
        queryIntent: 'IDENTITY',
        routingMode: 'IDENTITY_ROUTE',
        winningTower: 'IDENTITY_BASIN',
        winnerReason: 'Identity intent detected - direct route',
        fallbackUsed: false,
        crystallizedOutput: 'My name is Nova.',
        processingTimeMs: identityResult.elapsedMs,
      }).then(() => {
        // L5: Record fitness ledger trial for IDENTITY_BASIN
        storage.recordBasinTrial('IDENTITY_BASIN', 0, true).catch(() => {});
      }).catch(err => console.error('[QueryTrace] Failed to persist:', err));
      return identityResult;
    }

    if (phaticCheck.regime === 'PHATIC') {
      // CRITICAL FIX: PHATIC queries use simple conversational responses
      // DO NOT use genetic basins (COGITO/ERGO_SUM) for greetings - that's for introspection only!
      const phaticResponse = genPhaticResp(query);
      console.log(`[SemanticTowerGrid] L5 PHATIC REFLEX - conversational response (NOT genetic/introspective)`);
      const phaticResult = {
        success: true,
        elapsedMs: Date.now() - startTime,
        towersQueried: 0,
        winningTower: 'PHATIC_REFLEX',
        crystallizedOutput: phaticResponse,
        confidence: 0.95,  // High confidence for phatic responses
        atpCost: 0,
        routingMode: 'PHATIC_REFLEX' as L5RoutingMode,
        physicsSkipped: true,
        routingStatus: 'PHATIC' as const,  // L5 FAIL-CLOSED: Explicit routing status
        // Note: No genetic evidence for phatic - this is intentional
      };
      // L5: Persist phatic query trace
      persistQueryTrace({
        query,
        normalizedQuery: query.toLowerCase().trim(),
        queryIntent: 'PHATIC',
        routingMode: 'PHATIC_REFLEX',
        winningTower: 'PHATIC_REFLEX',
        winnerReason: 'Phatic/conversational - direct response (no manifold traversal)',
        fallbackUsed: false,
        crystallizedOutput: phaticResponse,
        processingTimeMs: phaticResult.elapsedMs,
      }).catch(err => console.error('[QueryTrace] Failed to persist:', err));
      return phaticResult;
    }
    
    // L5 Phase 3: Apply Lorenz jitter to query position
    const jitterManager = getLorenzJitterManager();
    const baseQueryPosition = await queryToSemanticPosition(query);
    const jitteredPosition = jitterManager.isEnabled() 
      ? jitterManager.jitter(baseQueryPosition)
      : baseQueryPosition;
    
    // L5 Phase 2: Get fatigue tracker for mass modulation via LTD formula
    const fatigueTracker = getFatigueTracker();
    
    // L5 Phase 4: Build basin attractors for orbital navigation
    const basinAttractors: BasinAttractor[] = [];
    const basinEngine = getGlobalBasinEngine();
    let towerIdx = 0;
    for (const tower of this.towers.values()) {
      if (++towerIdx % 200 === 0) await yieldToEventLoop();
      if (tower.nearestBasin && tower.basinDepth > 0) {
        // Read live effectiveMass from NeuralBasin engine (BasinInfo copy is stale from boot)
        const liveBasin = basinEngine.getBasin(tower.nearestBasin.id);
        const baseMass = liveBasin ? liveBasin.effectiveMass : tower.nearestBasin.effectiveMass;
        const effectiveMass = fatigueTracker.getEffectiveMass(tower.id, baseMass);
        basinAttractors.push({
          id: tower.nearestBasin.id,
          center: tower.nearestBasin.center,
          mass: baseMass,
          effectiveMass,
          radius: tower.nearestBasin.radius,
          spin: tower.nearestBasin.spin ?? 0,
          ergosphereRadius: tower.nearestBasin.ergosphereRadius ?? (tower.nearestBasin.radius * 0.5),
        });
      }
    }
    
    // L5 Phase 4: Compute orbital trajectory with Lorenz-derived stochasticity
    const orbitalNavigator = getOrbitalNavigator();
    const lorenzState = jitterManager.getState();  // Get current Lorenz state for velocity diversity
    // Trajectory buffer: inject conversational inertia from working memory
    let trajectoryBias: { du: number; dv: number; dw: number } | undefined;
    try {
      const { getTrajectoryBuffer } = require('../../processing/trajectory-buffer');
      const buffer = getTrajectoryBuffer();
      const bias = buffer.getContextBias(Date.now());
      if (bias.hasContext) {
        trajectoryBias = bias.velocity;
      }
    } catch {
      // Trajectory buffer not available — no inertia applied
    }
    
    const initialVelocity = orbitalNavigator.computeInitialVelocity(query, jitteredPosition, basinAttractors, lorenzState, trajectoryBias);
    const trajectory = await orbitalNavigator.evolveTrajectory(query, jitteredPosition, initialVelocity, basinAttractors);
    
    // Use trajectory final position for tower scoring
    const queryPosition = trajectory.finalPosition;
    
    console.log(`[SemanticTowerGrid] L5 Orbital: ${trajectory.totalSteps} steps, orbit=${trajectory.orbitClass}, ` +
                `energy_loss=${trajectory.evidence.energyLoss.toFixed(2)}, captured=${trajectory.capturedBy || 'none'}`);

    // Yield to event loop before heavy tower scoring loop.
    // This lets Express service health checks between orbital navigation and scoring.
    await yieldToEventLoop();
    
    // ARBORIZATION REWARD: Routing Channel
    // When a query routes through (captures) a basin, reward branches that discovered that basin
    if (trajectory.capturedBy) {
      try {
        const rewardWiring = getArborizationRewardWiring();
        // Confidence is based on orbit class - CAPTURE is strongest
        const routingConfidence = trajectory.orbitClass === 'CAPTURE' ? 0.9 :
                                  trajectory.orbitClass === 'ORBIT' ? 0.6 : 0.3;
        // Coherence approximated from energy loss (lower energy loss = better coherence)
        const kuramotoOrder = Math.max(0.5, 1 - (trajectory.evidence.energyLoss / 10));
        
        rewardWiring.onBasinActivated(trajectory.capturedBy, routingConfidence, kuramotoOrder);
      } catch (e) {
        // Reward wiring failure is non-fatal
      }
    }
    
    // CD-7: Record pressure field flow for ESCAPE/ORBIT trajectories
    if (PRESSURE_FIELD_ENABLED && (trajectory.orbitClass === 'ESCAPE' || trajectory.orbitClass === 'ORBIT')) {
      const pressureField = getPressureField();
      // Get previous position from trajectory for flux direction
      const prevPosition = trajectory.points.length > 1 
        ? trajectory.points[trajectory.points.length - 2].position 
        : jitteredPosition;
      pressureField.recordFlow(queryPosition, prevPosition, 1.0);
    }
    
    // BRIDGE 2: Record near-misses for queries that don't capture
    if (trajectory.orbitClass === 'ESCAPE') {
      // Find nearest basin for near-miss record
      const closestApproach = trajectory.evidence.closestApproach ?? Infinity;
      const nearestBasinId = trajectory.evidence.closestBasinId; // From trajectory evidence
      
      // Confidence is inverse of distance (closer = more confident about miss location)
      const confidence = closestApproach < 255 ? 1 - (closestApproach / 255) : 0;
      
      nearMissWitness.recordMiss(
        this.currentQueryText,
        queryPosition,
        nearestBasinId,
        closestApproach,
        confidence,
        Date.now()
      );
      console.log(`[NEAR-MISS] Query "${this.currentQueryText.slice(0, 30)}..." escaped at distance ${closestApproach.toFixed(1)}`);
    }
    
    // PHASE 0.5 SECONDARY PATH: Route using 16D Euclidean distance when available.
    // The query's 16D vector was set by queryToSemanticPosition() → projectToManifold() → setLastEmbeddingVector().
    // Reference implementation: reflective-routes.ts lines 496-573 (already live on reflective path).
    const { getLastEmbeddingVector, euclidean16d } = await import('../manifold/jl-procrustes');
    const queryVec16d = getLastEmbeddingVector();

    // Mode Layer v1: Detect cognitive mode for tower scoring modulation
    let towerModeGains: Record<string, number> | null = null;
    try {
      const { detectMode } = require('../mode-layer/mode-detector');
      towerModeGains = detectMode({
        queryText: query,
        isDMN: options?.isDMN ?? false,
      });
    } catch { /* mode layer not loaded */ }

    // Sensory Gate: classify query's semantic family ONCE before the tower loop.
    // A VALUE question gets VALUE basins boosted. A STRUCT question gets STRUCT basins boosted.
    let queryFamily: string | null = null;
    try {
      const { classifyAnchorToFamily } = require('../mode-layer/mode-coupling');
      queryFamily = classifyAnchorToFamily(query);
    } catch { /* mode-coupling not loaded */ }

    const SENSORY_GATE_WEIGHT = 0.20;
    
    for (const tower of this.towers.values()) {
      tower.isLocked = false;
      tower.lockTimestamp = null;
      
      let alignment: number;
      if (queryVec16d && tower.nearestBasin?.vector16d) {
        // 16D routing: topology-preserving distance, no Procrustes compression loss
        const dist16d = euclidean16d(queryVec16d, tower.nearestBasin.vector16d);
        // RBF-style scoring: close in 16D → high alignment, far → low alignment
        alignment = Math.exp(-dist16d * dist16d / 2.0);
      } else {
        // 3D fallback for towers without 16D basin vectors (<1% of cases)
        alignment = calculateSemanticAlignment(tower.coordinate, queryPosition);
      }
      tower.semanticAlignment = alignment;
      
      // L5 Phase 2: Apply LTD fatigue to basin mass
      // Formula: M_eff = M_base / (1 + τ × recentHits)
      const baseMass = tower.basinDepth > 0 ? tower.basinDepth : 1.0;
      const effectiveMass = fatigueTracker.getEffectiveMass(tower.id, baseMass);
      const massRatio = effectiveMass / baseMass;  // Fraction of mass remaining
      
      const effectiveBasinBonus = tower.basinDepth > 0 ? 0.1 * tower.basinDepth * massRatio : 0;

      // Mode Layer v1: Add mode boost to phase coherence.
      // MODE_SCALE = 0.15 — lighter touch than reflective path because
      // the tower grid uses SNR locking which already provides strong selection.
      let towerModeBoost = 0;
      if (towerModeGains && tower.nearestBasin) {
        try {
          const { getBasinModeBoost } = require('../mode-layer/mode-modulator');
          towerModeBoost = getBasinModeBoost(tower.nearestBasin, towerModeGains) * 0.15;
        } catch { /* mode layer not loaded */ }
      }

      // Sensory Gate: family coupling bonus — boost basins matching the query's semantic family
      let familyBonus = 0;
      if (queryFamily && tower.nearestBasin) {
        try {
          const { classifyAnchorToFamily } = require('../mode-layer/mode-coupling');
          const basinLabel = tower.nearestBasin.semanticLabel || '';
          const basinFamily = classifyAnchorToFamily(basinLabel);
          if (basinFamily === queryFamily) {
            familyBonus = SENSORY_GATE_WEIGHT;
          } else {
            const { ALL_REGIONS: regions } = require('../mode-layer/connectome-registry');
            let h = 0;
            for (let c = 0; c < basinLabel.length; c++) h = ((h << 5) - h + basinLabel.charCodeAt(c)) | 0;
            const regionIdx = (h >>> 0) % regions.length;
            const coupling = regions[regionIdx]?.coupling?.[queryFamily] ?? 0;
            familyBonus = coupling * SENSORY_GATE_WEIGHT * 0.5;
          }
        } catch { /* classifier not loaded */ }
      }

      tower.phaseCoherence = alignment + effectiveBasinBonus + towerModeBoost + familyBonus;
      
      const signalStrength = tower.phaseCoherence * (1 + effectiveBasinBonus);
      const neighborNoise = tower.neighbors.length * 0.01;
      const noiseFloor = 0.1 + neighborNoise;
      tower.snr = {
        signalStrength,
        noiseFloor,
        ratio: signalStrength / noiseFloor,
        phaseCoherence: tower.phaseCoherence,
      };
      
      if (tower.semanticAlignment > 0.85 && tower.snr.ratio >= this.config.snrMinimum) {
        tower.isLocked = true;
        tower.lockTimestamp = Date.now();
      } else if (tower.semanticAlignment > 0.9) {
        tower.isLocked = true;
        tower.lockTimestamp = Date.now();
      }
    }
    
    const lockedCount = Array.from(this.towers.values()).filter(t => t.isLocked).length;
    let winner = this.findFirstSemanticLock();

    // Yield after tower scoring loop — the most CPU-intensive synchronous section.
    await yieldToEventLoop();
    
    // L5 Phase 0: Score decomposition for forensic diagnosis
    const topKTowers = this.getTopScoringTowers(queryPosition, 10);
    logScoreDecomposition(query, queryPosition, topKTowers, winner?.tower.id || null);
    orbitalDiagnostics.recordQueryResult(query, queryPosition, winner?.tower.id || null, topKTowers);

    // ═══════════════════════════════════════════════════════════════════
    // PHASE 0.75 CHROMATIN: 384D Euchromatin Unfolding for tower grid
    // Check alignment margin between top-2 towers. If tight (< 0.15),
    // re-score at 384D to resolve centroid compression.
    // ═══════════════════════════════════════════════════════════════════
    if (topKTowers.length >= 2) {
      const alignGap = topKTowers[0].alignmentTerm - topKTowers[1].alignmentTerm;
      if (alignGap < 0.15 && winner?.tower.nearestBasin) {
        try {
          const { unfoldAndReroute } = require('../manifold/chromatin-unfold');
          const topK = topKTowers.slice(0, 5)
            .filter(t => {
              const tw = this.towers.get(t.towerId);
              return tw?.nearestBasin != null;
            })
            .map(t => ({
              basinId: this.towers.get(t.towerId)!.nearestBasin!.id,
              label: this.towers.get(t.towerId)!.nearestBasin!.semanticLabel || t.towerId,
              probability: t.alignmentTerm,
            }));

          if (topK.length >= 2) {
            const unfoldResult = await unfoldAndReroute({ queryText: query, topK });
            if (unfoldResult.unfolded && unfoldResult.changed && unfoldResult.winner384d) {
              // Find the tower whose basin matches the 384D winner
              for (const [tId, tw] of this.towers) {
                if (tw.nearestBasin?.id === unfoldResult.winner384d.basinId && tw.isLocked) {
                  winner = {
                    towerId: tId,
                    semanticAlignment: tw.semanticAlignment,
                    phaseCoherence: tw.phaseCoherence,
                    snr: tw.snr!,
                    tower: tw,
                  };
                  break;
                }
              }
            }
          }
        } catch { /* chromatin unfold not available — non-fatal */ }
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // ATP-GATED EXPLORATION: If the organism has energy, evaluate
    // alternative towers beyond the nearest attractor. The organism
    // pays escape cost proportional to the gravity well it's climbing
    // out of. High-plasticity regions (hippocampus) get a discount.
    // ═══════════════════════════════════════════════════════════════════
    if (winner && topKTowers.length > 1) {
      try {
        const { getMetabolicEngine } = require('../metabolism/metabolic-engine');
        const { getRegionProfile } = require('../genetics/region-profiles');
        const { ALL_REGIONS } = require('../mode-layer/connectome-registry');
        const engine = getMetabolicEngine();
        const atp = engine.getATPBalance();

        if (atp > 100) {
          const topScore = topKTowers[0].totalScore;
          const winnerCoord = topKTowers[0].coordinate;

          for (let i = 1; i < topKTowers.length; i++) {
            const alt = topKTowers[i];
            if (!alt.isLocked) continue;

            const altTower = this.towers.get(alt.towerId);
            if (!altTower?.nearestBasin) continue;

            const dx = alt.coordinate.u - winnerCoord.u;
            const dy = alt.coordinate.v - winnerCoord.v;
            const dz = alt.coordinate.w - winnerCoord.w;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) / 255;

            const basinLabel = altTower.nearestBasin.semanticLabel ?? '';
            let regionId = 'HIPPOCAMPUS';
            let h = 0;
            for (let c = 0; c < basinLabel.length; c++) {
              h = ((h << 5) - h + basinLabel.charCodeAt(c)) | 0;
            }
            regionId = ALL_REGIONS[(h >>> 0) % ALL_REGIONS.length]?.id ?? 'HIPPOCAMPUS';
            const profile = getRegionProfile(regionId);
            const plasticity = profile?.branchingPlasticity ?? 1.0;
            const plasticityDiscount = 1.0 / Math.max(plasticity, 0.1);
            const escapeCost = topScore * distance * plasticityDiscount * 0.5;

            if (atp >= escapeCost && alt.totalScore > topScore * 0.25) {
              engine.spendATP(escapeCost);
              winner = {
                towerId: alt.towerId,
                semanticAlignment: altTower.semanticAlignment,
                phaseCoherence: altTower.phaseCoherence,
                snr: altTower.snr!,
                tower: altTower,
              };
              if (escapeCost > 50) {
                console.log(
                  `[ATP] Escaped attractor: cost=${escapeCost.toFixed(1)} ` +
                  `atp=${engine.getATPBalance().toFixed(0)} ` +
                  `from=${topKTowers[0].towerId} to=${alt.towerId}`,
                );
              }
              break;
            }
          }
        }
      } catch { /* metabolic engine not available */ }
    }
    
    // L5: Build complete evidence fields (per architect review)
    const fatigueStats = fatigueTracker.getStats();
    const topKScores = topKTowers.map(t => ({
      towerId: t.towerId,
      score: t.totalScore,
      alignment: t.alignmentTerm,
      fatigueMultiplier: t.fatigueTerm,
      // Additional fields required by schema
      similarity: t.alignmentTerm,  // Use alignment as similarity proxy
      distance: t.distanceTerm ?? 0, // Distance from query position (using distanceTerm)
    }));
    
    // L5: WORM audit trail for trajectory events
    const sentinel = createCSN1Sentinel('L5_ORBITAL_NAVIGATION');
    const wormReceipt = sentinel.emitWORMReceipt('DECISION', {
      eventType: 'L5_ORBITAL_NAVIGATION',
      query: query.substring(0, 100),  // Truncate for log size
      basePosition: baseQueryPosition,
      jitteredPosition: jitteredPosition,
      finalPosition: queryPosition,
      trajectoryLength: trajectory.totalSteps,
      orbitClass: trajectory.orbitClass,
      winningTower: winner?.tower.id || null,
      angularMomentum: trajectory.angularMomentum,
      energyLoss: trajectory.evidence.energyLoss,
      topKCount: topKTowers.length,
    });
    
    const nullTest = testWinnerAgainstNull(
      winner?.semanticAlignment ?? 0,
      lockedCount,
    );

    const l5Evidence = {
      queryIntent: phaticCheck.regime,
      basePosition: baseQueryPosition,
      jitteredPosition: jitteredPosition,
      finalPosition: queryPosition,
      microSteps: trajectory.totalSteps,
      topKScores,
      fatigueState: {
        totalHits: fatigueStats.totalRecentHits,
        activeTrackers: fatigueStats.trackedEntities,
        decayConstant: 0.9,
      },
      wormReceiptId: wormReceipt.id,
      nullHypothesis: nullTest,
    };
    
    if (!winner) {
      return {
        success: false,
        error: 'No tower achieved phase-lock',
        elapsedMs: Date.now() - startTime,
        towersQueried: this.towers.size,
        winningTower: null,
        crystallizedOutput: null,
        confidence: 0,
        queryPosition,
        routingMode: phaticCheck.regime === 'CONSTITUTIONAL' ? 'SSOT_FULL' : 'BASIN_NAV',
        physicsSkipped: false,
        routingStatus: 'NO_MATCH' as const,  // L5 FAIL-CLOSED: No winner = explicit NO_MATCH
        orbitalEvidence: {
          trajectoryLength: trajectory.totalSteps,
          initialVelocity: trajectory.initialVelocity,
          finalVelocity: trajectory.finalVelocity,
          angularMomentum: trajectory.angularMomentum,
          orbitClass: trajectory.orbitClass,
          capturedBy: trajectory.capturedBy,
          energyLoss: trajectory.evidence.energyLoss,
          closestApproach: trajectory.evidence.closestApproach,
        },
        l5Evidence,
      };
    }
    
    // L5 Phase 2: Record hit for fatigue tracking (LTD)
    fatigueTracker.recordHit(winner.tower.id);
    
    const propagationResult = await this.propagateSolution(winner);
    const output = await this.crystallize(winner, propagationResult, queryPosition);
    
    const decodeResult = this.getLastDecodeResult();
    const cubeDistance = this.getLastCubeDistance();
    
    this._lastArticulationSource = null;
    const result: QueryResult = {
      success: true,
      elapsedMs: Date.now() - startTime,
      towersQueried: this.towers.size,
      winningTower: winner.tower.id,
      winningCoordinate: winner.tower.coordinate,
      phaseCoherence: winner.phaseCoherence,
      semanticAlignment: winner.semanticAlignment,
      snr: winner.snr,
      crystallizedOutput: output,
      confidence: winner.semanticAlignment,
      propagationDepth: propagationResult.depth,
      towersAligned: propagationResult.alignedCount,
      atpCost: propagationResult.totalAtpCost,
      queryPosition,
      // L5 Evidence Fields
      routingMode: phaticCheck.regime === 'CONSTITUTIONAL' ? 'SSOT_FULL' : 'BASIN_NAV',
      physicsSkipped: false,
      // L5 Orbital Evidence
      orbitalEvidence: {
        trajectoryLength: trajectory.totalSteps,
        initialVelocity: trajectory.initialVelocity,
        finalVelocity: trajectory.finalVelocity,
        angularMomentum: trajectory.angularMomentum,
        orbitClass: trajectory.orbitClass,
        capturedBy: trajectory.capturedBy,
        energyLoss: trajectory.evidence.energyLoss,
        closestApproach: trajectory.evidence.closestApproach,
      },
      // L5 Complete Evidence (per architect review)
      l5Evidence,
    };
    
    // L5 FAIL-CLOSED: Set explicit routing status using ENTITLEMENT THRESHOLDS
    // Per L5 spec: NO_MATCH is an entitlement decision, not just towersAligned==0
    
    // Thresholds for entitlement gating
    // DMN queries use relaxed thresholds: internal thoughts are exploratory by nature
    // and weak multi-basin activations still represent valid associative signals.
    const isDMN = options?.isDMN === true;
    const hebbianAge = this.queryCount ?? 0;
    const isGeneration0 = hebbianAge < 500;
    const TAU_SIM = isDMN ? 0.35 : (isGeneration0 ? 0.40 : 0.65);
    const TAU_MARGIN = isDMN ? 0.0 : (isGeneration0 ? 0.01 : 0.05);
    const TAU_GENERICITY = 0.8;   // Maximum genericity (bracket diagnostic outputs fail)
    
    // Detect fallback outputs like "[COORDINATE LOCK]..." or "[NO MATCH]..."
    const lowerOutput = output.toLowerCase();
    const isGenericOutput = output.startsWith('[') && (
      lowerOutput.includes('no basin') || 
      lowerOutput.includes('no match') ||
      lowerOutput.includes('coordinate lock') ||
      lowerOutput.includes('fallback') ||
      lowerOutput.includes('semantic position acquired') ||
      lowerOutput.includes('awaiting crystallization')
    );
    
    // Compute alignment margin (disambiguation confidence)
    const topScore = topKScores[0]?.score ?? 0;
    const secondScore = topKScores[1]?.score ?? 0;
    const alignmentMargin = topScore - secondScore;
    
    // Compute genericity penalty (template outputs = high penalty)
    const genericityPenalty = isGenericOutput ? 1.0 : 0.0;
    
    // Check if query captured by a real basin (not just nearest tower)
    const capturedByBasin = trajectory.capturedBy !== null;
    
    // L5 Entitlement Decision:
    // MATCH requires: high alignment + decent margin + non-generic output + basin capture (OR phatic/identity)
    const towersAlignedCount = propagationResult?.alignedCount ?? 0;
    const passesSimThreshold = winner.semanticAlignment >= TAU_SIM;
    const passesMarginThreshold = alignmentMargin >= TAU_MARGIN;
    const passesGenericityThreshold = genericityPenalty < TAU_GENERICITY;
    
    // Log entitlement decision for debugging
    console.log(`[L5-ENTITLEMENT] Query: "${query.slice(0, 30)}..." | sim=${winner.semanticAlignment.toFixed(3)} (τ=${TAU_SIM}) | margin=${alignmentMargin.toFixed(3)} (τ=${TAU_MARGIN}) | generic=${genericityPenalty} | basin=${capturedByBasin} | towers=${towersAlignedCount}`);
    
    // Note: PHATIC and IDENTITY regimes are handled above (early returns at lines ~795, ~839)
    // By this point, regime is CONSTITUTIONAL or INFORMATIONAL, so we check entitlement thresholds
    // L5 Task D: Store raw alignment separately from entitlement confidence
    result.alignmentConfidence = winner.semanticAlignment;
    
    if (
      // L5: NO_MATCH when entitlement fails
      towersAlignedCount === 0 ||
      !passesSimThreshold ||
      !passesGenericityThreshold ||
      (!capturedByBasin && !passesMarginThreshold)  // Allow tight margin if basin captured
    ) {
      result.routingStatus = 'NO_MATCH';
      // L5 Task D: Set confidence=0 for NO_MATCH (entitlement failed)
      result.confidence = 0;
      result.entitlementConfidence = 0;
      // Emit QFS signal for failed entitlement
      emitQFS({
        type: 'RELEVANCE_FAIL',
        query,
        normalizedQuery: query.toLowerCase().trim(),
        topAlignment: winner.semanticAlignment,
        suggestedTopic: query.split(' ').slice(0, 3).join('_'),
      });
    } else {
      result.routingStatus = 'MATCH';
      result.entitlementConfidence = winner.semanticAlignment;
    }
    
    if (this._lastArticulationSource) {
      result.articulationSource = this._lastArticulationSource;
    }
    
    // MAX-OF-N NULL HYPOTHESIS: Test whether the winner genuinely stands out
    // from the field or is indistinguishable from max(lockedCount uniform).
    // Stacked on top of entitlement — only downgrades MATCH, never upgrades NO_MATCH.
    if (result.routingStatus === 'MATCH' && !nullTest.genuine) {
      result.routingStatus = 'NO_MATCH';
      result.confidence = 0;
      result.entitlementConfidence = 0;
      console.log(
        `[NULL-HYPOTHESIS] SUPPRESSED: N=${nullTest.n} winner=${nullTest.winnerScore.toFixed(4)} ` +
        `expected=${nullTest.expectedMax.toFixed(4)} z=${nullTest.zScore.toFixed(1)} > ${nullTest.sigmaThreshold}σ — noise lottery`
      );
    } else if (result.routingStatus === 'MATCH') {
      console.log(
        `[NULL-HYPOTHESIS] GENUINE: N=${nullTest.n} winner=${nullTest.winnerScore.toFixed(4)} ` +
        `expected=${nullTest.expectedMax.toFixed(4)} z=${nullTest.zScore.toFixed(1)} < ${nullTest.sigmaThreshold}σ`
      );
    }
    
    if (decodeResult) {
      result.decodeEvidence = {
        expressionRate: decodeResult.expressionRate,
        alignedCount: decodeResult.alignments.filter(a => a === 'ALIGNED').length,
        totalChars: decodeResult.charResults.length,
        cubeDistance,
        charResults: decodeResult.charResults.map(cr => ({
          index: cr.index,
          targetChar: cr.targetChar,
          outputChar: cr.outputChar,
          alignment: cr.alignment,
          expressed: cr.expressed,
        })),
      };
    }
    
    // L5 PHASE 3: Persist query trace for transparency
    persistQueryTrace({
      query,
      normalizedQuery: query.toLowerCase().trim(),
      queryIntent: phaticCheck.regime,
      routingMode: result.routingMode || 'BASIN_NAV',
      topKTowers: topKScores.slice(0, 10),
      winningTower: winner.tower.id,
      winnerReason: trajectory.capturedBy 
        ? `Captured by basin ${trajectory.capturedBy}` 
        : `Highest semantic alignment (${(winner.semanticAlignment * 100).toFixed(1)}%)`,
      fallbackUsed: output.startsWith('[') && output.includes('No'),
      fallbackReason: output.startsWith('[') ? 'No dominant basin' : null,
      crystallizedOutput: output,
      processingTimeMs: result.elapsedMs,
    }).then(async () => {
      // L5 PHASE 4: Record fitness ledger for top-K candidate towers
      const winningTowerId = winner.tower.id;
      for (const score of topKScores.slice(0, 10)) {
        const isWinner = score.towerId === winningTowerId;
        // Map tower ID to basin ID if it corresponds to a basin
        const basinId = score.towerId; // Towers often have basin-like IDs
        try {
          await storage.recordBasinTrial(basinId, 0, isWinner);
        } catch {
          // Basin may not exist in DB, skip silently
        }
      }
      
      // L5 PHASE 5: Emit QFS if routing failed (fallback used or low alignment)
      const isFallback = output.startsWith('[') && output.includes('No');
      const topAlignment = topKScores[0]?.alignment || 0;
      
      if (isFallback || topAlignment < 0.5) {
        emitQFS({
          type: isFallback ? 'ALIGNMENT_FAIL' : 'RELEVANCE_FAIL',
          query,
          normalizedQuery: query.toLowerCase().trim(),
          topAlignment,
          suggestedTopic: query.split(' ').slice(0, 3).join('_'),
          suggestedKeywords: query.toLowerCase().split(' ').filter(w => w.length > 3),
        });
      }
      
      // L5 PHASE 6: Write WORM receipt for entitled crystallizations
      const towersAlignedCount = propagationResult?.alignedCount ?? 0;
      const isEntitledCrystallization = towersAlignedCount >= 1 && !isFallback;
      
      if (isWORMActive() && isEntitledCrystallization) {
        try {
          writeCrystallizationReceipt({
            queryHash: canonicalHash({ query }),
            normalizedHash: canonicalHash({ query: query.toLowerCase().trim() }),
            winnerTower: winningTowerId,
            winnerBasin: trajectory.capturedBy ?? null,
            towersAligned: towersAlignedCount,
            evidenceHash: canonicalHash({ 
              topK: topKScores.slice(0, 10).map(s => ({ id: s.towerId, score: s.score })) 
            }),
            outputHash: canonicalHash({ output }),
            intent: phaticCheck.regime,
          }, 0);
        } catch (wormErr) {
          console.error('[WORM] Failed to write crystallization receipt:', wormErr);
        }
      }

      // BPM WRITE: Deposit exemplar phrase into winning basin
      const capturedBasin = trajectory.capturedBy;
      if (capturedBasin && result.routingStatus === 'MATCH') {
        try {
          recordExemplar({
            basinId: capturedBasin,
            queryText: query,
            responseText: output,
            alignment: winner.semanticAlignment,
            source: 'QUERY',
          });
        } catch { /* BPM recording is non-fatal */ }
      }
    }).catch(err => console.error('[QueryTrace] Failed to persist:', err));
    
    return result;
  }
  
  private computeTargets(query: string): Map<string, TowerCubeState> {
    const targets = new Map<string, TowerCubeState>();
    
    for (const [id, tower] of this.towers) {
      const target = this.queryToTargetState(query, tower.coordinate);
      targets.set(id, target);
    }
    
    return targets;
  }
  
  private queryToTargetState(query: string, coordinate: BabelCoordinate): TowerCubeState {
    const combinedHash = this.hashQueryWithCoordinate(query, coordinate);
    return this.hashToCubeState(combinedHash);
  }
  
  private hashQueryWithCoordinate(query: string, coord: BabelCoordinate): number {
    let hash = 0;
    const str = `${query}|${coord.u},${coord.v},${coord.w}`;
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    return Math.abs(hash);
  }
  
  private hashToCubeState(hash: number): TowerCubeState {
    const corners = [];
    const edges = [];
    
    let h = hash;
    const cornerPerm = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 7; i > 0; i--) {
      const j = h % (i + 1);
      h = Math.floor(h / (i + 1));
      [cornerPerm[i], cornerPerm[j]] = [cornerPerm[j], cornerPerm[i]];
    }
    
    for (let i = 0; i < 8; i++) {
      corners.push({
        position: cornerPerm[i],
        orientation: (h + i) % 3,
      });
      h = Math.floor(h / 3);
    }
    
    const edgePerm = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    for (let i = 11; i > 0; i--) {
      const j = h % (i + 1);
      h = Math.floor(h / (i + 1));
      [edgePerm[i], edgePerm[j]] = [edgePerm[j], edgePerm[i]];
    }
    
    for (let i = 0; i < 12; i++) {
      edges.push({
        position: edgePerm[i],
        orientation: (h + i) % 2,
      });
      h = Math.floor(h / 2);
    }
    
    return { corners, edges };
  }
  
  private async navigateAllTowers(): Promise<NavigationResult[]> {
    const results: NavigationResult[] = [];
    
    for (const tower of this.towers.values()) {
      if (!tower.targetState) continue;
      
      const distance = this.cubeDistance(tower.cubeState, tower.targetState);
      const phaseCoherence = this.calculatePhaseCoherence(distance);
      const snr = this.calculateSNR(tower, phaseCoherence);
      
      tower.distance = distance;
      tower.phaseCoherence = phaseCoherence;
      tower.snr = snr;
      
      if (phaseCoherence >= tower.broadcastThreshold && snr.ratio >= this.config.snrMinimum) {
        tower.isLocked = true;
        tower.lockTimestamp = Date.now();
      }
      
      results.push({
        towerId: tower.id,
        distance,
        phaseCoherence,
        snr,
        isLocked: tower.isLocked,
      });
    }
    
    return results;
  }
  
  private cubeDistance(current: TowerCubeState, target: TowerCubeState): number {
    let distance = 0;
    
    for (let i = 0; i < 8; i++) {
      if (current.corners[i].position !== target.corners[i].position) {
        distance += 2;
      }
      if (current.corners[i].orientation !== target.corners[i].orientation) {
        distance += 1;
      }
    }
    
    for (let i = 0; i < 12; i++) {
      if (current.edges[i].position !== target.edges[i].position) {
        distance += 1;
      }
      if (current.edges[i].orientation !== target.edges[i].orientation) {
        distance += 0.5;
      }
    }
    
    return distance;
  }
  
  private calculatePhaseCoherence(distance: number): PhaseCoherence {
    const T_K = this.config.defaultKondoTemperature;
    const gamma = 1.5;
    return 1 / (1 + Math.pow(distance / T_K, gamma));
  }
  
  private calculateSNR(tower: SemanticTower, phaseCoherence: PhaseCoherence): SNRMetrics {
    const signalStrength = phaseCoherence * (1 + tower.basinDepth * 0.1);
    const neighborNoise = tower.neighbors.length * 0.01;
    const baseNoise = 0.1;
    const noiseFloor = baseNoise + neighborNoise;
    
    return {
      signalStrength,
      noiseFloor,
      ratio: signalStrength / noiseFloor,
      phaseCoherence,
    };
  }
  
  private findFirstPhaseLock(results: NavigationResult[]): (NavigationResult & { tower?: SemanticTower }) | null {
    const locked = results
      .filter(r => r.isLocked)
      .sort((a, b) => {
        if (b.phaseCoherence !== a.phaseCoherence) {
          return b.phaseCoherence - a.phaseCoherence;
        }
        return b.snr.ratio - a.snr.ratio;
      });
    
    if (locked.length === 0) return null;
    
    const winner = locked[0];
    const tower = this.towers.get(winner.towerId);
    
    return { ...winner, tower };
  }
  
  private findFirstSemanticLock(): SemanticLockResult | null {
    const locked = Array.from(this.towers.values())
      .filter(t => t.isLocked)
      .sort((a, b) => {
        if (b.semanticAlignment !== a.semanticAlignment) {
          return b.semanticAlignment - a.semanticAlignment;
        }
        return b.snr.ratio - a.snr.ratio;
      });
    
    if (locked.length === 0) return null;
    
    const winner = locked[0];
    return {
      towerId: winner.id,
      semanticAlignment: winner.semanticAlignment,
      phaseCoherence: winner.phaseCoherence,
      snr: winner.snr,
      tower: winner,
    };
  }
  
  /**
   * L5 Phase 0: Get top scoring towers for diagnostic decomposition
   */
  private getTopScoringTowers(
    queryPosition: BabelCoordinate,
    limit: number
  ): TowerScoreDecomposition[] {
    const allTowers = Array.from(this.towers.values());
    const fatigueTracker = getFatigueTracker();
    
    const scored = allTowers.map(tower => {
      // L5 Phase 2: Get fatigue factor for this tower
      const fatigueFactor = fatigueTracker.getFatigueFactor(tower.id);
      
      return buildScoreDecomposition(
        {
          id: tower.id,
          coordinate: tower.coordinate,
          semanticAlignment: tower.semanticAlignment,
          phaseCoherence: tower.phaseCoherence,
          basinDepth: tower.basinDepth,
          isLocked: tower.isLocked,
        },
        queryPosition,
        fatigueFactor
      );
    });
    
    return scored
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit);
  }
  
  private async propagateSolution(winner: SemanticLockResult | (NavigationResult & { tower?: SemanticTower })): Promise<PropagationResult> {
    const visited = new Set<string>();
    const aligned: string[] = [];
    let totalAtpCost = 0;
    let depth = 0;
    
    const queue: Array<{ towerId: string; depth: number }> = [
      { towerId: winner.towerId, depth: 0 }
    ];
    
    while (queue.length > 0) {
      const { towerId, depth: currentDepth } = queue.shift()!;
      
      if (visited.has(towerId)) continue;
      visited.add(towerId);
      
      const tower = this.towers.get(towerId);
      if (!tower) continue;
      
      const distanceFromWinner = this.babelDistance(
        tower.coordinate,
        winner.tower!.coordinate
      );
      const resonance = this.calculateResonance(distanceFromWinner);
      
      if (resonance > 0.3 || tower.id === winner.towerId) {
        aligned.push(towerId);
        tower.isLocked = true;
        
        const atpCost = (1 - resonance) * 10;
        totalAtpCost += atpCost;
        tower.atpSpent += atpCost;
        
        depth = Math.max(depth, currentDepth);
        
        for (const neighborId of tower.neighbors) {
          if (!visited.has(neighborId)) {
            queue.push({ towerId: neighborId, depth: currentDepth + 1 });
          }
        }
      }
    }
    
    return {
      alignedCount: aligned.length,
      alignedTowers: aligned,
      depth,
      totalAtpCost,
    };
  }
  
  private calculateResonance(distance: number): number {
    const strength = this.config.kondoCouplingStrength;
    const damping = this.config.dampingFactor;
    return strength * Math.exp(-damping * distance);
  }
  
  private lastQueryClassification: QueryClassification | null = null;
  
  getLastQueryClassification(): QueryClassification | null {
    return this.lastQueryClassification;
  }
  
  /**
   * THREE-MODE CRYSTALLIZATION SYSTEM
   * ==================================
   * 
   * Mode 1: PHATIC - Social/operational queries
   *   - No truth certification needed
   *   - Return conversational response immediately
   *   - Skip basin/gimbal checks entirely
   * 
   * Mode 2: CONSTITUTIONAL (SSOT) - Truth-bearing queries
   *   - Requires: basin dominance + margin > 0.15 + alignment >= 0.85
   *   - Returns: basin.constitutionalText directly (bypasses cube decoder)
   *   - This is the "authoritative" mode
   * 
   * Mode 3: INFORMATIONAL (PULL) - General knowledge queries
   *   - Requires: local coherence + towers aligned
   *   - Returns: semantic position with citation
   *   - Falls back to honest uncertainty if no dominance
   * 
   * Gate ordering (now correct):
   * 1. Query classification (PHATIC check first)
   * 2. Basin dominance / margin (for non-PHATIC)
   * 3. Gimbal lock (only for CONSTITUTIONAL)
   */
  private async crystallize(
    winner: SemanticLockResult | (NavigationResult & { tower?: SemanticTower }),
    propagation: PropagationResult,
    routingCoord: BabelCoordinate
  ): Promise<string> {
    const classification = classifyQuery(this.currentQueryText);
    this.lastQueryClassification = classification;
    
    console.log(`[SemanticTowerGrid] Query classified: regime=${classification.regime}, ` +
                `confidence=${(classification.confidence * 100).toFixed(0)}%, ` +
                `keywords=[${classification.matchedKeywords.join(', ')}]`);
    
    if (classification.regime === 'PHATIC') {
      console.log(`[SemanticTowerGrid] PHATIC mode - returning conversational response`);
      const response = generatePhaticResponse(this.currentQueryText);
      this.lastDecodeResult = null;
      this.lastCubeDistance = 0;
      return response;
    }
    
    const tower = 'tower' in winner ? winner.tower : null;
    if (!tower) {
      return generateUncertaintyResponse(classification.regime, 0, this.towers.size);
    }
    
    // BROCA'S AREA: Try Claude articulation FIRST (output-only, does not modify routing)
    if (ARTICULATION_ENABLED && tower) {
      try {
        const nearestBasin = tower.nearestBasin;
        if (nearestBasin) {
          const { getLastSomaticState } = await import('../../sx1/sx1-feedback');
          const somatic = getLastSomaticState();
          const alignment = 'semanticAlignment' in winner ? winner.semanticAlignment : tower.semanticAlignment;
          const siv = await assembleSIV(
            { confidence: alignment, winningTower: tower.id, l5Evidence: undefined, orbitalEvidence: { capturedBy: nearestBasin.id, orbitClass: 'CAPTURE' }, queryPosition: routingCoord },
            somatic ? { coherence: somatic.coherence, entropy: somatic.entropy, stress: somatic.stress ?? 0.3, cognitiveLoad: somatic.cognitiveLoad || 'moderate' } : null,
            this.currentQueryText,
            nearestBasin.semanticLabel || nearestBasin.id,
            nearestBasin.constitutionalText || null,
            'CEN',
          );
          const result = await articulate(siv);
          if (result && result.text) {
            logArticulation(siv, result).catch(() => {});
            console.log(`[BROCA] Articulated via ${result.source} (${result.latencyMs}ms)`);
            this._lastArticulationSource = result.source;
            return result.text;
          }
        }
      } catch (err) {
        console.warn('[BROCA] Articulation failed, falling through:', err);
      }
    }

    const towerCoord = tower.coordinate;
    const coord = routingCoord; // Pha(3) fix: use query position for basin distance, not tower coordinate
    const basin = tower.nearestBasin;
    const alignment = 'semanticAlignment' in winner ? winner.semanticAlignment : tower.semanticAlignment;
    const margin: number = 'margin' in winner && typeof winner.margin === 'number' ? winner.margin : 0;
    
    const SSOT_ALIGNMENT_THRESHOLD = 0.85;
    const SSOT_MARGIN_THRESHOLD = 0.15;
    
    // L5 GRAVITATIONAL MONOPOLY FIX: Strict event horizon prevents false captures
    // Queries beyond this distance return uncertainty, not basin text
    const MAX_CAPTURE_DISTANCE = 5.0;
    
    // === BASIN CAPTURE: Check seeded basins FIRST ===
    // L5 fix: Only system/constitutional basins are SSOT; Wikipedia basins are REFERENCE
    // L5 FAIL-CLOSED: Pass query text for semantic relevance check
    const seededCapture = findCapturedBasin(coord, this.currentQueryText);
    if (seededCapture) {
      const isConstitutional = seededCapture.source.startsWith('system:') || seededCapture.source.startsWith('constitutional:');
      const mode = isConstitutional ? 'SSOT' : 'REFERENCE';
      console.log(`[SemanticTowerGrid] ${mode} CAPTURE - Query captured by basin: ${seededCapture.id} (${seededCapture.topic})`);
      
      const text = seededCapture.constitutionalText;
      this.lastDecodeResult = {
        output: text,
        expressionRate: 1.0,
        alignments: Array(text.length).fill('ALIGNED'),
        atpCost: isConstitutional ? 0 : 1,
        charResults: text.split('').map((char, i) => ({
          index: i,
          targetChar: char,
          outputChar: char,
          alignment: 'ALIGNED' as const,
          expressed: true,
        })),
      };
      this.lastCubeDistance = 0;
      
      // Only constitutional basins return raw text; Wikipedia basins include source attribution
      return isConstitutional ? text : `[Source: ${seededCapture.topic}] ${text}`;
    }
    
    // Check if near a seeded basin (within radius but not captured)
    // L5 FAIL-CLOSED: Pass query text for semantic relevance check
    const nearestSeeded = findNearestSeededBasin(coord, this.currentQueryText);
    if (nearestSeeded && nearestSeeded.distance <= nearestSeeded.basin.radius) {
      const isConstitutional = nearestSeeded.basin.source.startsWith('system:') || nearestSeeded.basin.source.startsWith('constitutional:');
      const mode = isConstitutional ? 'SSOT PULL' : 'REFERENCE PULL';
      console.log(`[SemanticTowerGrid] ${mode} - Query within basin range: ${nearestSeeded.basin.id} (dist=${nearestSeeded.distance.toFixed(1)})`);
      
      const text = nearestSeeded.basin.constitutionalText;
      this.lastDecodeResult = {
        output: text,
        expressionRate: 1.0,
        alignments: Array(text.length).fill('ALIGNED'),
        atpCost: isConstitutional ? 0 : 1,
        charResults: text.split('').map((char, i) => ({
          index: i,
          targetChar: char,
          outputChar: char,
          alignment: 'ALIGNED' as const,
          expressed: true,
        })),
      };
      this.lastCubeDistance = nearestSeeded.distance;
      
      return isConstitutional ? text : `[Source: ${nearestSeeded.basin.topic}] ${text}`;
    }
    // === END BASIN CAPTURE ===
    
    if (basin && basin.constitutionalText && basin.potentiated) {
      const distanceToBasin = this.babelDistance(coord, basin.center);
      
      // L5 Phase: Check event horizon FIRST - reject distant queries immediately
      if (distanceToBasin >= MAX_CAPTURE_DISTANCE) {
        console.log(`[SemanticTowerGrid] COORDINATE LOCK - Query at distance ${distanceToBasin.toFixed(1)} exceeds capture radius ${MAX_CAPTURE_DISTANCE}`);
        
        this.lastDecodeResult = {
          output: '',
          expressionRate: 0,
          alignments: [],
          atpCost: 2,
          charResults: [],
        };
        this.lastCubeDistance = distanceToBasin;
        
        // BPM READ: Try retrieval-based decoding from basin exemplars before fallback
        const bpmBasinId = basin?.id || (this as any).lastCapturedBasinId;
        if (bpmBasinId) {
          try {
            const composed = await composeResponse(bpmBasinId, this.currentQueryText, alignment);
            if (composed) {
              console.log(`[BPM] Composed response from ${composed.exemplarCount} exemplars (${composed.confidence})`);
              this.lastDecodeResult = {
                output: composed.text,
                expressionRate: alignment,
                alignments: [],
                atpCost: 1,
                charResults: [],
              };
              this.lastCubeDistance = distanceToBasin;
              return composed.text;
            }
          } catch { /* BPM retrieval is non-fatal, fall through to existing responses */ }
        }

        // Generate natural response for NO_MATCH instead of technical diagnostics
        const noMatchResponses = [
          "That's an interesting question! I don't have specific knowledge about that in my current semantic space, but I'm designed to learn. You could help me by seeding new knowledge basins.",
          "I'm navigating my semantic manifold but haven't found a basin that matches your query. This is an area where I could grow with more training data.",
          "My towers are searching, but that topic is outside my current knowledge basins. Would you like to teach me about it?",
          "I haven't been trained on that specific area yet. My understanding comes from the knowledge basins that have been seeded - perhaps we could add more?",
        ];
        const naturalResponse = noMatchResponses[Math.floor(Math.random() * noMatchResponses.length)];
        
        // Log technical details for debugging but return natural response
        console.log(`[SemanticTowerGrid] Technical: Winner=${tower.id} towerCoord=(${towerCoord.u.toFixed(0)},${towerCoord.v.toFixed(0)},${towerCoord.w.toFixed(0)}) queryCoord=(${coord.u.toFixed(0)},${coord.v.toFixed(0)},${coord.w.toFixed(0)}) distance=${distanceToBasin.toFixed(1)}u`);
        return naturalResponse;
      }
      
      // Within capture radius - proceed with SSOT/PULL logic
      const withinBasinRange = distanceToBasin < MAX_CAPTURE_DISTANCE;
      
      if (withinBasinRange) {
        if (this.basinAdapter) {
          this.lastActivationResult = this.basinAdapter.reportActivation(
            basin.id,
            this.currentQueryText,
            alignment
          );
          console.log(`[SemanticTowerGrid] Basin activation: ${basin.id} depth=${this.lastActivationResult.newDepth.toFixed(3)} activations=${this.lastActivationResult.activationCount}`);
        }
        
        if (classification.regime === 'CONSTITUTIONAL' && 
            alignment >= SSOT_ALIGNMENT_THRESHOLD && 
            margin >= SSOT_MARGIN_THRESHOLD) {
          console.log(`[SemanticTowerGrid] SSOT mode - returning basin text directly ` +
                      `(alignment=${(alignment * 100).toFixed(1)}%, margin=${(margin * 100).toFixed(1)}%)`);
          
          const text = basin.constitutionalText;
          this.lastDecodeResult = {
            output: text,
            expressionRate: 1.0,
            alignments: Array(text.length).fill('ALIGNED'),
            atpCost: 0,
            charResults: text.split('').map((char, i) => ({
              index: i,
              targetChar: char,
              outputChar: char,
              alignment: 'ALIGNED' as const,
              expressed: true,
            })),
          };
          this.lastCubeDistance = 0;
          
          return text;
        }
        
        if (alignment >= SSOT_ALIGNMENT_THRESHOLD * 0.9) {
          console.log(`[SemanticTowerGrid] PULL mode - returning basin text with citation ` +
                      `(alignment=${(alignment * 100).toFixed(1)}%, below SSOT threshold)`);
          
          const text = basin.constitutionalText;
          this.lastDecodeResult = {
            output: text,
            expressionRate: alignment,
            alignments: Array(text.length).fill('ALIGNED'),
            atpCost: 1,
            charResults: text.split('').map((char, i) => ({
              index: i,
              targetChar: char,
              outputChar: char,
              alignment: 'ALIGNED' as const,
              expressed: true,
            })),
          };
          this.lastCubeDistance = distanceToBasin;
          
          return `[Source: ${basin.id}] ${text}`;
        }
        
        const targetText = basin.constitutionalText;
        const { targetState } = textToTargetCubeState(targetText, 25);
        
        let cubeState = this.towerCubeStateToCubeState(tower.cubeState);
        const maxNavigationSteps = Math.floor(alignment * 20);
        
        for (let i = 0; i < maxNavigationSteps; i++) {
          const step = selectBestMove(cubeState, targetState, 0.3);
          if (!step || step.distance === 0) break;
          cubeState = step.newState;
        }
        
        tower.cubeState = this.cubeStateToTowerCubeState(cubeState);
        
        const decodeResult = gatedDecode(cubeState, targetText);
        const distance = cubeHeuristicDistance(cubeState, targetState);
        
        console.log(`[SemanticTowerGrid] NAVIGATING mode - cube crystallization: distance=${distance.toFixed(1)}, ` +
                    `expressionRate=${(decodeResult.expressionRate * 100).toFixed(1)}%`);
        
        this.lastDecodeResult = decodeResult;
        this.lastCubeDistance = distance;
        
        if (distance > 15) {
          return generateCoherenceFormingResponse(alignment, margin);
        }
        
        return decodeResult.output;
      }
    }
    
    return generateUncertaintyResponse(
      classification.regime, 
      propagation.alignedCount, 
      this.towers.size
    );
  }
  
  private towerCubeStateToCubeState(tcs: TowerCubeState): CubeState {
    return {
      corners: tcs.corners.map(c => ({ position: c.position, orientation: c.orientation })),
      edges: tcs.edges.map(e => ({ position: e.position, orientation: e.orientation })),
    };
  }
  
  private cubeStateToTowerCubeState(cs: CubeState): TowerCubeState {
    return {
      corners: cs.corners.map(c => ({ position: c.position, orientation: c.orientation })),
      edges: cs.edges.map(e => ({ position: e.position, orientation: e.orientation })),
    };
  }
  
  private lastDecodeResult: DecodeResult | null = null;
  private lastCubeDistance: number = 0;
  
  getLastDecodeResult(): DecodeResult | null {
    return this.lastDecodeResult;
  }
  
  getLastCubeDistance(): number {
    return this.lastCubeDistance;
  }
  
  formBasin(coordinate: BabelCoordinate, label: string): BasinInfo {
    const id = `basin_${this.basins.size}`;
    
    const basin: BasinInfo = {
      id,
      center: coordinate,
      radius: this.config.defaultCoverageRadius,
      depth: 1,
      stability: 0.5,
      semanticLabel: label,
      activationCount: 1,
      lastActivated: Date.now(),
      potentiated: false,
      effectiveMass: 1.5,
    };
    
    this.basins.set(id, basin);
    
    const nearbyTowers = this.getTowersInRadius(coordinate, basin.radius * 2);
    for (const tower of nearbyTowers) {
      const dist = this.babelDistance(tower.coordinate, coordinate);
      if (!tower.nearestBasin || dist < this.babelDistance(tower.coordinate, tower.nearestBasin.center)) {
        tower.nearestBasin = basin;
        tower.basinDepth = basin.depth * Math.exp(-dist / basin.radius);
      }
    }
    
    return basin;
  }
  
  potentiateBasin(basinId: string): void {
    const basin = this.basins.get(basinId);
    if (!basin) return;
    
    basin.activationCount++;
    basin.lastActivated = Date.now();
    basin.depth = Math.min(10, basin.depth + 0.5);
    basin.stability = Math.min(1, basin.stability + 0.1);
    
    if (basin.activationCount >= 10 && !basin.potentiated) {
      basin.potentiated = true;
      basin.radius *= 1.2;
    }
    
    const nearbyTowers = this.getTowersInRadius(basin.center, basin.radius * 2);
    for (const tower of nearbyTowers) {
      if (tower.nearestBasin?.id === basinId) {
        const dist = this.babelDistance(tower.coordinate, basin.center);
        tower.basinDepth = basin.depth * Math.exp(-dist / basin.radius);
      }
    }
  }
  
  decayBasins(maxAgeMs: number = 30 * 60 * 1000): void {
    const now = Date.now();
    
    for (const basin of this.basins.values()) {
      const age = now - basin.lastActivated;
      
      if (age > maxAgeMs && !basin.potentiated) {
        basin.depth = Math.max(0.1, basin.depth - 0.1);
        basin.stability = Math.max(0.1, basin.stability - 0.05);
      }
    }
  }
  
  async embedConstitution(articles: ConstitutionalArticle[]): Promise<EmbeddingResult> {
    console.log(`[SemanticTowerGrid] Embedding ${articles.length} constitutional articles...`);
    
    const basinsCreated: BasinInfo[] = [];
    let totalNavigations = 0;
    
    for (const article of articles) {
      const coordinate = this.articleToCoordinate(article);
      
      for (let i = 0; i < article.reinforcements; i++) {
        await this.processQuery(article.text);
        totalNavigations++;
      }
      
      const basin = this.formBasin(coordinate, article.label);
      
      for (let i = 0; i < article.importance; i++) {
        this.potentiateBasin(basin.id);
      }
      
      basinsCreated.push(basin);
    }
    
    console.log(`[SemanticTowerGrid] Constitutional embedding complete: ${basinsCreated.length} basins, ${totalNavigations} navigations`);
    
    return {
      basinsCreated: basinsCreated.length,
      totalNavigations,
      basins: basinsCreated,
    };
  }
  
  private articleToCoordinate(article: ConstitutionalArticle): BabelCoordinate {
    const typeCoordinates: Record<string, BabelCoordinate> = {
      'SOVEREIGNTY': { u: 220, v: 200, w: 220 },
      'AUXILIARY': { u: 180, v: 180, w: 200 },
      'CHAMBERS': { u: 160, v: 200, w: 180 },
      'COGNITIVE': { u: 200, v: 160, w: 200 },
      'DATA': { u: 180, v: 220, w: 160 },
      'TERRITORIAL': { u: 200, v: 200, w: 160 },
    };
    
    const base = typeCoordinates[article.type] || { u: 128, v: 128, w: 128 };
    const hash = this.hashQueryWithCoordinate(article.text, base);
    const offset = 10;
    
    return {
      u: clamp(base.u + (hash % offset) - offset/2, 0, 255),
      v: clamp(base.v + ((hash >> 8) % offset) - offset/2, 0, 255),
      w: clamp(base.w + ((hash >> 16) % offset) - offset/2, 0, 255),
    };
  }
  
  getTower(id: string): SemanticTower | undefined {
    return this.towers.get(id);
  }
  
  getAllTowers(): SemanticTower[] {
    return Array.from(this.towers.values());
  }
  
  getBasin(id: string): BasinInfo | undefined {
    return this.basins.get(id);
  }
  
  getAllBasins(): BasinInfo[] {
    return Array.from(this.basins.values());
  }
  
  /**
   * CD-4: Drift basin phases during heartbeat ticks.
   * Spinning basins rotate their phase based on angular momentum (spin).
   * Phase affects frame-dragging force on nearby queries.
   * 
   * @param maxDriftPerTick - Max radians to drift per tick (default 0.001)
   */
  driftBasinPhases(maxDriftPerTick: number = 0.001): void {
    const TWO_PI = Math.PI * 2;
    
    for (const basin of this.basins.values()) {
      if (basin.spin && basin.spin !== 0) {
        // Initialize phase if not set
        if (basin.phase === undefined) {
          basin.phase = 0;
        }
        // Angular velocity proportional to spin, clamped to max drift per tick
        // Spin ranges -1 to 1, so multiply by maxDriftPerTick
        const angularVelocity = basin.spin * maxDriftPerTick;
        basin.phase = (basin.phase + angularVelocity) % TWO_PI;
        // Keep phase positive
        if (basin.phase < 0) basin.phase += TWO_PI;
      }
    }
  }
  
  getGridStats(): GridStats {
    const towers = this.getAllTowers();
    const basins = this.getAllBasins();
    
    return {
      totalTowers: towers.length,
      lockedTowers: towers.filter(t => t.isLocked).length,
      totalBasins: basins.length,
      potentiatedBasins: basins.filter(b => b.potentiated).length,
      averagePhaseCoherence: towers.length > 0 
        ? towers.reduce((sum, t) => sum + t.phaseCoherence, 0) / towers.length 
        : 0,
      totalAtpSpent: towers.reduce((sum, t) => sum + t.atpSpent, 0),
      neighborConnections: this.countNeighborConnections(),
    };
  }

  /**
   * Get unified basin statistics from the engine adapter
   */
  getUnifiedBasinStats(): BasinStats | null {
    if (!this.basinAdapter) {
      return null;
    }
    return this.basinAdapter.getStats();
  }

  /**
   * Get last activation result for debugging
   */
  getLastActivationResult(): ActivationResult | null {
    return this.lastActivationResult;
  }
  
  /**
   * Load basins from the Manifold's constitutional gravity wells.
   * Single source of truth: Manifold owns the Constitution.
   * 
   * Now uses the BasinEngineAdapter for unified persistence:
   * - Seeds constitutional basins into BasinFormationEngine
   * - Basins persist to data/basins/basins.json
   * - Query activations accumulate Berry phase and deepen basins
   */
  async loadBasinsFromManifold(): Promise<{ basinsLoaded: number; wells: string[] }> {
    if (!this.basinAdapter) {
      this.basinAdapter = getGridBasinAdapter();
    }
    
    const seedResult = initializeBasinsFromManifold();
    
    console.log(`[SemanticTowerGrid] Seeded ${seedResult.seeded} constitutional basins (${seedResult.skipped} already existed)`);
    
    const gridBasins = this.basinAdapter.loadBasinsForGrid();
    
    for (const basin of gridBasins) {
      this.basins.set(basin.id, basin);
      this.updateTowerBasinAssignments(basin);
    }
    
    console.log(`[SemanticTowerGrid] Loaded ${gridBasins.length} basins from engine`);
    
    return { 
      basinsLoaded: gridBasins.length, 
      wells: seedResult.wells 
    };
  }
  
  /**
   * Create a basin from a manifold gravity well
   */
  private formBasinFromManifold(well: {
    id: string;
    type: string;
    position: { u: number; v: number; w?: number };
    mass: number;
    text: string;
    label: string;
  }): BasinInfo {
    const babelCoord: BabelCoordinate = {
      u: Math.round(well.position.u * 255),
      v: Math.round(well.position.v * 255),
      w: Math.round((well.position.w ?? 0.5) * 255),
    };
    
    const id = `basin_manifold_${well.id}`;
    
    const basin: BasinInfo = {
      id,
      center: babelCoord,
      radius: (0.15) * 255,
      depth: well.mass * 3,
      stability: 1.0,
      semanticLabel: well.label,
      activationCount: 10,
      lastActivated: Date.now(),
      potentiated: true,
      sourceManifoldId: well.id,
      constitutionalText: well.text,
      effectiveMass: well.mass * 10,
    };
    
    this.basins.set(id, basin);
    
    this.updateTowerBasinAssignments(basin);
    
    return basin;
  }
  
  /**
   * Update towers near a basin to know about it.
   * Tower-to-basin assignment uses 3D spatial proximity (towers are fixed 3D grid entities).
   * The 16D benefit flows through processQuery() where tower.nearestBasin.vector16d is used
   * for query-to-basin scoring — that's where routing fidelity matters.
   */
  private updateTowerBasinAssignments(basin: BasinInfo): void {
    const nearbyTowers = this.getTowersInRadius(basin.center, basin.radius * 2);
    
    for (const tower of nearbyTowers) {
      const dist = this.babelDistance(tower.coordinate, basin.center);
      
      if (!tower.nearestBasin || dist < this.babelDistance(tower.coordinate, tower.nearestBasin.center)) {
        tower.nearestBasin = basin;
        tower.basinDepth = basin.depth * Math.exp(-dist / basin.radius);
      }
    }
  }
  
  isInitialized(): boolean {
    return this.initialized;
  }
  
  getConfig(): GridConfig {
    return { ...this.config };
  }
}

let globalGrid: SemanticTowerGrid | null = null;

export function getGlobalGrid(): SemanticTowerGrid {
  if (!globalGrid) {
    globalGrid = new SemanticTowerGrid();
  }
  return globalGrid;
}

export function resetGlobalGrid(): void {
  globalGrid = null;
}
