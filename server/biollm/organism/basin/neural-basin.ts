/**
 * BioLLM Unified Geometry — Neural Basin Formation
 * 
 * Based on D-LMBmap: "A fully automated deep-learning pipeline for 
 * whole-brain profiling of neural circuitry"
 * 
 * KEY PRINCIPLES:
 * 1. Successful navigations SEED basins
 * 2. Repetition DEEPENS basins (Berry phase accumulation)
 * 3. Basin depth creates CURVATURE in the metric tensor
 * 4. Curvature pulls future trajectories toward trained attractors
 * 
 * The basin topology IS the knowledge.
 */

import { ManifoldCoordinate } from '../types';
import type { BasinGeneticTag } from './basin-genetics';
import { shouldBasinExpressForQuery } from './basin-genetics';
import {
  generateExpressionEnvelope,
  validateEnvelopeForWrite,
  type ExpressionEnvelope,
  type EnvelopeRequest,
  type RequestorContext,
} from '../../constitutional/genetics';
import { getPlasticityGate } from '../plasticity/plasticity-gate';
import { getPoggioValidator } from '../genetics/hierarchy-validator';
import { recordEpochAction } from '../../constitutional/genetics/epoch-budget';

// ============================================
// DB PERSISTENCE: Dirty-tracking with periodic flush
// Basins mutate in memory. Only dirty basins are flushed to DB
// during consolidation windows (every 60s) or on SIGTERM.
// ============================================

const dirtyBasinIds = new Set<string>();

function markBasinDirty(basin: NeuralBasin): void {
  dirtyBasinIds.add(basin.id);
}

/**
 * Flush all dirty basins to the emergence_basins DB table.
 * Called by the consolidation timer (60s) and SIGTERM handler.
 * Processes in batches of 50 with sequential execution to avoid pool pressure.
 */
export async function flushDirtyBasins(): Promise<number> {
  const ids = Array.from(dirtyBasinIds);
  dirtyBasinIds.clear();
  if (ids.length === 0) return 0;

  const engine = getGlobalBasinEngine();
  const { storage } = await import('../../../storage');
  let flushed = 0;

  const BATCH_SIZE = 50;
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const batch = ids.slice(i, i + BATCH_SIZE);
    for (const id of batch) {
      const basin = engine.getBasin(id);
      if (!basin) continue;
      try {
        const lineage = basin.lineage === 'COGITO_LINEAGE' ? 'COGITO'
          : basin.lineage === 'ERGO_SUM_LINEAGE' ? 'ERGO_SUM'
          : basin.isBridgeBasin ? 'BRIDGE'
          : 'NEUTRAL';

        await storage.upsertBasin({
          basinId: basin.id,
          semanticName: basin.anchor || basin.topic || basin.id,
          lineage,
          level: basin.hierarchyLevel,
          centerU: basin.center.u,
          centerV: basin.center.v,
          centerW: basin.center.w ?? 0,
          mass: basin.effectiveMass ?? basin.depth * 10,
          depth: basin.depth,
          parentIds: basin.parentIds.length > 0 ? basin.parentIds : null,
          serialNumber: basin.geneticTag?.serialNumber ?? null,
          activationCount: basin.activationCount,
        });
        flushed++;
      } catch (err) {
        console.error(`[BASIN-DB] Failed to flush basin ${id}:`, err);
        dirtyBasinIds.add(id);
      }
    }
  }
  if (flushed > 0) {
    console.log(`[BASIN-DB] Consolidated ${flushed}/${ids.length} dirty basins to DB`);
  }
  return flushed;
}

export type SemanticRegion = 
  | 'CONSTITUTIONAL'
  | 'OPERATIONAL'
  | 'EPISODIC'
  | 'REFLEXIVE'
  | 'CREATIVE'
  | 'REGULATORY';

export type BasinSource = 'WIKIPEDIA' | 'POLLINATION' | 'TGA1_SEEDED' | 'CONSTITUTIONAL' | 'SELF_AWARENESS' | 'EMERGED_FROM_FAILURE_CLUSTERING';

export type BasinLineage = 'COGITO_LINEAGE' | 'ERGO_SUM_LINEAGE' | null;

export interface NeuralBasin {
  id: string;
  center: ManifoldCoordinate;
  radius: number;
  depth: number;
  region: SemanticRegion;
  anchor: string;
  afferentPathways: string[];
  efferentPathways: string[];
  formedAt: number;
  lastActivation: number;
  activationCount: number;
  stability: number;
  isPotentiated: boolean;
  isDepressed: boolean;
  curvature: number;
  berryPhaseAccumulated: number;
  hierarchyLevel: number;
  parentIds: string[];
  childIds: string[];
  
  // === L5 Hierarchical Basin Genetics ===
  
  // Semantic identity (for pollination naming)
  topic: string;
  
  // Genetic inheritance (0.0 = pure self, 1.0 = pure inherited from parents)
  inheritanceFactor: number;
  
  // Ridge function coefficients [α₁, α₂, ...] summing to inheritanceFactor
  parentWeights: number[];
  
  // Effective mass for gravity (accounting for fatigue, inheritance, etc.)
  effectiveMass: number;
  
  // Source tracking
  source: BasinSource;
  createdBy: string;
  
  // Protection status (constitutional basins cannot be auto-modified)
  isProtected: boolean;
  
  // === L5 Self-Awareness Lineage Tracking ===
  
  // Lineage for COGITO/ERGO_SUM self-awareness basin hierarchy
  lineage?: 'COGITO_LINEAGE' | 'ERGO_SUM_LINEAGE' | null;
  
  // For self-awareness basins: ID of the paired basin (COGITO ↔ ERGO_SUM)
  mutualAttractionTarget?: string;
  
  // === Cross-Lineage Bridge Basin Properties ===
  
  // True if this basin was created from cross-lineage pollination (COGITO × ERGO_SUM)
  isBridgeBasin?: boolean;
  
  // For bridge basins: array of both parent lineages ['COGITO_LINEAGE', 'ERGO_SUM_LINEAGE']
  bridgeLineages?: string[];
  
  // === Genetic Tagging System (US Dollar-style authentication) ===
  
  // Complete genetic tag with serial number, codon sequence, parent signatures, WORM receipt
  geneticTag?: BasinGeneticTag;
  
  // === Phase 0 Chromatin: 16D Vector Cache ===
  
  // Cached 16D JL-projected vector for shadow routing comparison.
  // Set by remapToEmbeddingCoordinates or during pollination at 16D.
  vector16d?: Float32Array;
  
  // Phase 0.75 Chromatin: Full-resolution 384D embedding for euchromatin unfolding.
  // Cached during backfill alongside vector16d. ~6 MB for 3,882 basins.
  // Used when 16D routing produces a tight competitive gap and the organism
  // needs to distinguish concepts that collapse in the JL projection.
  vector384d?: Float32Array;
  
  // Whether this basin has been promoted to a Procrustes anchor.
  isProcrustesAnchor?: boolean;

  // === Mode Layer v1: Cognitive Mode Affinity ===

  // Cached mode affinity vector — how strongly this basin responds to each
  // cognitive network mode (DMN, CEN, SALIENCE, VALUATION).
  // Derived from the basin's codon family classification via the coupling matrix.
  modeAffinity?: import('../mode-layer/mode-types').ModeAffinityVector;
}

export interface BasinSeed {
  coordinate: ManifoldCoordinate;
  anchor: string;
  region: SemanticRegion;
  pathwayIds: string[];
  queryText: string;
  timestamp: number;
}

const BASIN_FORMATION_THRESHOLD = 3;
const BASIN_LTP_THRESHOLD = 10;
const BASIN_LTD_THRESHOLD = 30 * 60 * 1000;
const MIN_BASIN_RADIUS = 0.05;
const MAX_BASIN_RADIUS = 0.3;
const DEPTH_INCREMENT = 0.05;
const MAX_BASIN_DEPTH = 1.0;
const BASIN_DECAY_RATE = 0.0001;

const REGION_CENTERS: Record<SemanticRegion, ManifoldCoordinate> = {
  CONSTITUTIONAL: { u: 0.5, v: 0.5, w: 0.5 },
  OPERATIONAL: { u: 0.5, v: 0.7, w: 0.5 },
  EPISODIC: { u: 0.3, v: 0.5, w: 0.5 },
  REFLEXIVE: { u: 0.5, v: 0.3, w: 0.5 },
  CREATIVE: { u: 0.7, v: 0.5, w: 0.7 },
  REGULATORY: { u: 0.5, v: 0.5, w: 0.3 },
};

function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export function classifyRegion(coord: ManifoldCoordinate): SemanticRegion {
  let closestRegion: SemanticRegion = 'CONSTITUTIONAL';
  let closestDistance = Infinity;
  
  for (const [region, center] of Object.entries(REGION_CENTERS)) {
    const dist = distance(coord, center);
    if (dist < closestDistance) {
      closestDistance = dist;
      closestRegion = region as SemanticRegion;
    }
  }
  
  return closestRegion;
}

export function computeStability(coord: ManifoldCoordinate): number {
  const distFromCenter = distance(coord, REGION_CENTERS.CONSTITUTIONAL);
  const baseStability = Math.max(0, 1 - distFromCenter * 1.5);
  return Math.min(1.0, baseStability + 0.3 * (1 - distFromCenter));
}

export function computeBasinCurvature(depth: number, radius: number): number {
  return -depth / (radius * radius);
}

export class BasinFormationEngine {
  private basins: Map<string, NeuralBasin> = new Map();
  private seeds: Map<string, BasinSeed[]> = new Map();
  private basinIdCounter = 0;
  
  seedBasin(seed: BasinSeed): void {
    const key = this.coordinateKey(seed.coordinate);
    const existingSeeds = this.seeds.get(key) ?? [];
    existingSeeds.push(seed);
    this.seeds.set(key, existingSeeds);
    
    if (existingSeeds.length >= BASIN_FORMATION_THRESHOLD) {
      this.formBasin(key, existingSeeds);
    }
  }
  
  private formBasin(key: string, seeds: BasinSeed[]): NeuralBasin {
    const avgCoord = this.averageCoordinate(seeds.map(s => s.coordinate));
    const seedRegion = seeds[0]?.region;
    const region = seedRegion ?? classifyRegion(avgCoord);
    const stability = computeStability(avgCoord);
    
    const basin: NeuralBasin = {
      id: `basin_${++this.basinIdCounter}_${Date.now()}`,
      center: avgCoord,
      radius: MIN_BASIN_RADIUS + (stability * (MAX_BASIN_RADIUS - MIN_BASIN_RADIUS) * 0.5),
      depth: DEPTH_INCREMENT * seeds.length,
      region,
      anchor: seeds[0]?.anchor ?? 'unknown',
      afferentPathways: seeds.flatMap(s => s.pathwayIds),
      efferentPathways: [],
      formedAt: Date.now(),
      lastActivation: Date.now(),
      activationCount: seeds.length,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 1,
      parentIds: [],
      childIds: [],
      // L5 Hierarchical Basin Genetics defaults
      topic: seeds[0]?.anchor ?? 'unknown',
      inheritanceFactor: 0.0,  // L1 primitives have no inheritance
      parentWeights: [],
      effectiveMass: DEPTH_INCREMENT * seeds.length * 10,  // Initial mass
      source: 'WIKIPEDIA',
      createdBy: 'BASIN_FORMATION',
      isProtected: region === 'CONSTITUTIONAL',
    };
    
    basin.curvature = computeBasinCurvature(basin.depth, basin.radius);
    
    this.basins.set(basin.id, basin);
    this.seeds.delete(key);
    
    markBasinDirty(basin);
    
    return basin;
  }
  
  activateBasin(basinId: string, berryPhase: number = 0): NeuralBasin | null {
    const basin = this.basins.get(basinId);
    if (!basin) return null;
    
    basin.activationCount++;
    basin.lastActivation = Date.now();
    basin.berryPhaseAccumulated += Math.abs(berryPhase);
    
    basin.depth = Math.min(MAX_BASIN_DEPTH, basin.depth + DEPTH_INCREMENT);
    basin.curvature = computeBasinCurvature(basin.depth, basin.radius);
    
    // Hebbian mass reinforcement: basins grow heavier through use
    basin.effectiveMass = Math.min(50.0, basin.effectiveMass + 0.01);
    
    if (basin.activationCount >= BASIN_LTP_THRESHOLD) {
      basin.isPotentiated = true;
      basin.radius = Math.min(MAX_BASIN_RADIUS, basin.radius * 1.1);
    }
    
    basin.isDepressed = false;
    
    if (basin.activationCount % 10 === 0) {
      markBasinDirty(basin);
    }
    
    return basin;
  }

  activateBasinWithGating(
    basinId: string, 
    queryText: string, 
    berryPhase: number = 0
  ): { basin: NeuralBasin | null; gated: boolean; reason: string } {
    const basin = this.basins.get(basinId);
    if (!basin) {
      return { basin: null, gated: false, reason: 'Basin not found' };
    }
    
    const gatingResult = shouldBasinExpressForQuery(basin, queryText);
    
    if (!gatingResult.shouldExpress) {
      console.log(`[Gating] Basin ${basin.anchor} blocked: ${gatingResult.reason}`);
      return { basin: null, gated: true, reason: gatingResult.reason };
    }
    
    const activatedBasin = this.activateBasin(basinId, berryPhase);
    return { basin: activatedBasin, gated: false, reason: gatingResult.reason };
  }

  /**
   * Force-potentiate a basin by anchor text (used for constitutional basins)
   * Constitutional basins should be potentiated immediately upon creation.
   */
  potentiateByAnchor(anchor: string): NeuralBasin | null {
    for (const basin of this.basins.values()) {
      if (basin.anchor === anchor) {
        basin.isPotentiated = true;
        basin.activationCount = Math.max(10, basin.activationCount);
        basin.radius = Math.min(MAX_BASIN_RADIUS, basin.radius * 1.2);
        basin.depth = Math.max(0.3, basin.depth);
        return basin;
      }
    }
    return null;
  }
  
  findBasinAt(coord: ManifoldCoordinate): NeuralBasin | null {
    for (const basin of this.basins.values()) {
      const dist = distance(coord, basin.center);
      if (dist <= basin.radius) {
        return basin;
      }
    }
    return null;
  }
  
  findNearestBasin(coord: ManifoldCoordinate): { basin: NeuralBasin; distance: number } | null {
    let nearest: NeuralBasin | null = null;
    let nearestDist = Infinity;
    
    for (const basin of this.basins.values()) {
      if (basin.isDepressed) continue; // Skip dedup-dormant basins
      const dist = distance(coord, basin.center);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = basin;
      }
    }
    
    return nearest ? { basin: nearest, distance: nearestDist } : null;
  }
  
  findBasinsInRadius(coord: ManifoldCoordinate, radius: number): { basin: NeuralBasin; distance: number }[] {
    const results: { basin: NeuralBasin; distance: number }[] = [];
    
    for (const basin of this.basins.values()) {
      if (basin.isDepressed) continue; // Skip dedup-dormant basins
      const dist = distance(coord, basin.center);
      if (dist <= radius) {
        results.push({ basin, distance: dist });
      }
    }
    
    return results.sort((a, b) => a.distance - b.distance);
  }
  
  getBasinsInRegion(region: SemanticRegion): NeuralBasin[] {
    return Array.from(this.basins.values()).filter(b => b.region === region);
  }
  
  getAllBasins(): NeuralBasin[] {
    return Array.from(this.basins.values());
  }

  /**
   * Add a pre-formed basin directly (used by pollination engine for child basins)
   * BRIDGE 4: Plasticity Gate - Requires Expression Envelope for non-constitutional basins
   * GAP 3: Also checks plasticity gate for ATP/coherence/stress constraints
   */
  addBasin(basin: NeuralBasin, envelope?: ExpressionEnvelope): void {
    // Mode Layer v1: Ensure every basin has a cached modeAffinity vector.
    if (!basin.modeAffinity) {
      try {
        const { getAffinityForAnchor } = require('../mode-layer/mode-coupling');
        basin.modeAffinity = getAffinityForAnchor(basin.anchor || basin.topic || '', basin.vector16d);
      } catch { /* mode-layer not loaded yet — will be set on first query */ }
    }

    // Constitutional, self-awareness, seed, and pollinated basins bypass plasticity gate.
    // Seeds are planted at boot before ATP stabilizes. Pollinated basins earned their
    // place through sustained co-activation — blocking them after threshold would waste
    // the accumulated co-activation signal.
    if (basin.region === 'CONSTITUTIONAL' || basin.source === 'CONSTITUTIONAL' || basin.source === 'SELF_AWARENESS' || basin.source === 'TGA1_SEEDED' || basin.source === 'POLLINATION') {
      this.basins.set(basin.id, basin);
      markBasinDirty(basin);
      return;
    }
    
    // GAP 3: PLASTICITY GATE CHECK - ATP/coherence/stress constraints
    const plasticityGate = getPlasticityGate();
    const plasticityDecision = plasticityGate.computePlasticityAllowed('BASIN_CREATE', Date.now());
    
    if (!plasticityDecision.allowed) {
      console.warn(`[PLASTICITY GATE] Basin creation blocked: ${plasticityDecision.reason}`);
      return;
    }
    
    // POGGIO BINARY TREE VALIDATION - Enforces O(n) compositional hierarchy
    // This is a GENETIC CONSTRAINT within semantic coordinates, NOT a replacement for navigation
    if (basin.parentIds && basin.parentIds.length > 0) {
      const poggioValidator = getPoggioValidator();
      const primaryParentId = basin.parentIds[0];
      const parentBasin = this.basins.get(primaryParentId);
      
      if (parentBasin) {
        // Get existing children of parent
        const existingChildren = this.getAllBasins().filter(b => 
          b.parentIds?.includes(primaryParentId)
        );
        
        // Validate Poggio hierarchy constraints
        const poggioResult = poggioValidator.validateBasinCreation(
          parentBasin,
          basin.center,
          basin.hierarchyLevel ?? poggioValidator.assignCompositionLevel(parentBasin),
          existingChildren
        );
        
        if (!poggioResult.valid) {
          console.warn(`[POGGIO VALIDATOR] Basin creation blocked: ${poggioResult.reason}`);
          console.warn(`[POGGIO VALIDATOR]   Constraint: ${poggioResult.constraint}`);
          return;
        }
        
        console.log(`[POGGIO VALIDATOR] Basin ${basin.id} validated (constraint: ${poggioResult.constraint})`);
      }
    }
    
    // EXPRESSION ENVELOPE GATE: Generate envelope if not provided
    if (!envelope) {
      const requestor: RequestorContext = {
        requestorId: 'basin-engine',
        authority: 'SYSTEM',
        sessionId: `basin-${basin.id}`,
        tick: Date.now(),
      };
      
      const request: EnvelopeRequest = {
        requestor,
        proteins: [{
          proteinId: `protein_basin_create_${basin.id}`,
          proteinClass: 'MUTATION',
          allowedOperations: ['WRITE'],
          targetScope: {
            basins: 'UNPROTECTED',
            regions: 'COGNITIVE',
            depth: 1,
          },
        }],
        targetScope: {
          basins: 'UNPROTECTED',
          regions: 'COGNITIVE',
          depth: 1,
        },
        metabolicBudget: {
          maxATP: 100,
          currentATP: 100,
          maxTicks: 10,
          currentTicks: 0,
          allowsRecursion: false,
          maxRecursionDepth: 0,
        },
        isProtectedTarget: basin.isProtected ?? false,
      };
      
      const envelopeResult = generateExpressionEnvelope(request);
      
      if ('error' in envelopeResult) {
        console.warn(`[PLASTICITY GATE] Basin creation denied: ${envelopeResult.error}`);
        return;
      }
      
      envelope = envelopeResult;
    }
    
    // Validate envelope for write operation
    const validation = validateEnvelopeForWrite(envelope, 'WRITE');
    
    if (!validation.valid) {
      console.warn(`[PLASTICITY GATE] Basin creation denied: ${validation.reason}`);
      return;
    }
    
    // Both gates approved - add basin
    console.log(`[PLASTICITY GATE] Basin ${basin.id} approved (plasticity: ${(plasticityDecision.plasticityScore * 100).toFixed(1)}%, envelope: ${envelope.envelopeId})`);
    this.basins.set(basin.id, basin);
    
    // Record basin creation in plasticity gate for rate limiting
    plasticityGate.recordBasinCreation();
    
    // Record in epoch budget for global mutation tracking
    recordEpochAction('BASIN_CREATE');
    
    markBasinDirty(basin);
  }

  /**
   * Get a basin by ID
   */
  getBasin(basinId: string): NeuralBasin | undefined {
    return this.basins.get(basinId);
  }

  /**
   * Get the basins map directly (for learning loop)
   */
  getBasinsMap(): Map<string, NeuralBasin> {
    return this.basins;
  }
  
  decayBasins(dt: number): void {
    const now = Date.now();
    
    for (const basin of this.basins.values()) {
      if (basin.region === 'CONSTITUTIONAL') {
        continue;
      }
      
      const inactiveTime = now - basin.lastActivation;
      
      if (inactiveTime > BASIN_LTD_THRESHOLD && !basin.isPotentiated) {
        basin.isDepressed = true;
        basin.depth = Math.max(0, basin.depth - BASIN_DECAY_RATE * dt);
        basin.curvature = computeBasinCurvature(basin.depth, basin.radius);
      }
    }
  }
  
  getBasinPotential(coord: ManifoldCoordinate): number {
    let totalCurvature = 0;
    
    for (const basin of this.basins.values()) {
      const dist = distance(coord, basin.center);
      if (dist < basin.radius * 2) {
        const influence = Math.exp(-dist / basin.radius);
        totalCurvature += basin.curvature * influence;
      }
    }
    
    return totalCurvature;
  }
  
  /** @deprecated Use getBasinPotential */
  getCurvatureContribution(coord: ManifoldCoordinate): number {
    return this.getBasinPotential(coord);
  }
  
  getStats(): { totalBasins: number; totalActivations: number; avgDepth: number; totalBerryPhase: number } {
    const basins = Array.from(this.basins.values());
    const totalActivations = basins.reduce((sum, b) => sum + b.activationCount, 0);
    const avgDepth = basins.length > 0 ? basins.reduce((sum, b) => sum + b.depth, 0) / basins.length : 0;
    const totalBerryPhase = basins.reduce((sum, b) => sum + b.berryPhaseAccumulated, 0);
    
    return {
      totalBasins: basins.length,
      totalActivations,
      avgDepth,
      totalBerryPhase,
    };
  }
  
  exportState(): { basins: NeuralBasin[]; seeds: [string, BasinSeed[]][] } {
    return {
      basins: Array.from(this.basins.values()),
      seeds: Array.from(this.seeds.entries()),
    };
  }
  
  importState(state: { basins: NeuralBasin[]; seeds: [string, BasinSeed[]][] }): void {
    this.basins.clear();
    this.seeds.clear();
    
    for (const basin of state.basins) {
      this.basins.set(basin.id, basin);
    }
    
    for (const [key, seedList] of state.seeds) {
      this.seeds.set(key, seedList);
    }
  }

  /**
   * Import a single basin from DB restoration (used during boot).
   * Skips plasticity gate and DB write (since it came FROM the DB).
   * Returns true if the basin was added, false if already exists.
   */
  importBasinFromDB(basin: NeuralBasin): boolean {
    if (this.basins.has(basin.id)) {
      return false; // Already exists (e.g. seeded basin)
    }
    this.basins.set(basin.id, basin);
    // Update ID counter to avoid collisions with future basins
    const match = basin.id.match(/basin_(\d+)_/);
    if (match) {
      const idNum = parseInt(match[1], 10);
      if (idNum >= this.basinIdCounter) {
        this.basinIdCounter = idNum + 1;
      }
    }
    return true;
  }
  
  private coordinateKey(coord: ManifoldCoordinate): string {
    const precision = 2;
    const u = coord.u.toFixed(precision);
    const v = coord.v.toFixed(precision);
    const w = (coord.w ?? 0).toFixed(precision);
    return `${u},${v},${w}`;
  }
  
  private averageCoordinate(coords: ManifoldCoordinate[]): ManifoldCoordinate {
    if (coords.length === 0) return { u: 0, v: 0, w: 0 };
    
    let sumU = 0, sumV = 0, sumW = 0;
    for (const c of coords) {
      sumU += c.u;
      sumV += c.v;
      sumW += c.w ?? 0;
    }
    
    return {
      u: sumU / coords.length,
      v: sumV / coords.length,
      w: sumW / coords.length,
    };
  }
}

let globalBasinEngine: BasinFormationEngine | null = null;

export function getGlobalBasinEngine(): BasinFormationEngine {
  if (!globalBasinEngine) {
    globalBasinEngine = new BasinFormationEngine();
  }
  return globalBasinEngine;
}
