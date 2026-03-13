/**
 * BioLLM Autonomous Basin Seeding and Branching System
 * 
 * Integrates with CHR11 tick system to automatically:
 * 1. Seed L1 primitive basins from concept keywords
 * 2. Run pollination on a schedule to create L2+ composed basins
 * 3. Build a proper binary tree hierarchy (Poggio d=2 constraint)
 * 
 * @module server/biollm/organism/basin/autonomous-basin-seeder
 */

import { ManifoldCoordinate } from '../types';
import { TickEvent, TickSubscriber } from '../temporal/tick-types';
import {
  NeuralBasin,
  BasinFormationEngine,
  getGlobalBasinEngine,
  classifyRegion,
  computeStability,
  computeBasinCurvature,
} from './neural-basin';
import { PollinationEngine, getGlobalPollinationEngine, computeChildLineage } from './pollination-engine';
import {
  createGeneticTag,
  computeGeneticAffinity,
  selectCodonsForBasin,
  BasinGeneticTag,
} from './basin-genetics';
import type { Codon } from '../types';
import { emergenceEvents, persistBasin } from '../../emergence/emergence-events';
// PATCH 3: Import candidate overlay functions for basin promotion
import {
  getPromotedCandidates,
  acknowledgePromotion,
  type CandidateBasinProposal,
} from '../../sx1/intra-learning-bridge';
// Phase 0 Chromatin: Living Procrustes + Shadow 16D
import {
  promoteBasinToAnchor,
  isAnchor,
  tickLivingProcrustes,
  jlProjectPublic,
} from '../manifold/jl-procrustes';
import { isEmbeddingReady, embed } from '../manifold/embedding-organ';

/** Track basins with in-flight embed() calls to avoid duplicate work */
const backfillInFlight = new Set<string>();

const PRIMITIVE_CONCEPTS: string[] = [
  // ── Classical elements & dualities (20) ──
  'water', 'fire', 'earth', 'air',
  'light', 'dark', 'time', 'space',
  'mind', 'body', 'life', 'death',
  'love', 'fear', 'truth', 'change',
  'form', 'void', 'order', 'chaos',
  // ── Science & physics (8) ──
  'physics', 'evolution', 'quantum', 'entropy',
  'gravity', 'energy', 'atom', 'cell',
  // ── Economics & finance (8) ──
  'market', 'trade', 'value', 'price',
  'economy', 'currency', 'supply', 'demand',
  // ── Consciousness & cognition (8) ──
  'awareness', 'thought', 'perception', 'memory',
  'attention', 'intention', 'emotion', 'reason',
  // ── Abstract & philosophical (8) ──
  'infinity', 'paradox', 'causation', 'emergence',
  'complexity', 'symmetry', 'pattern', 'structure',
  // ── Epistemic vocabulary (how we know things) (8) ──
  'uncertainty', 'probability', 'evidence', 'hypothesis',
  'bias', 'correlation', 'confidence', 'skepticism',
  // ── Narrative economics (stories about markets) (8) ──
  'inflation', 'recession', 'bubble', 'contagion',
  'sentiment', 'regulation', 'disruption', 'speculation',
  // ── Decision theory (risk, regret, tradeoffs) (8) ──
  'risk', 'reward', 'tradeoff', 'optionality',
  'regret', 'conviction', 'hedging', 'discipline',
  // ── Temporal dynamics (8) ──
  'momentum', 'cycle', 'trend', 'reversal',
  'lag', 'acceleration', 'equilibrium', 'regime',
  // ── Value investing philosophy — Graham (4) ──
  'margin of safety', 'intrinsic value', 'volatility', 'diversification',
  // ── Ethics & governance (4) ──
  'justice', 'freedom', 'responsibility', 'consent',
  // ── Systems thinking (4) ──
  'feedback', 'resilience', 'adaptation', 'threshold',
];

const MIN_BASIN_RADIUS = 0.05;
const MAX_BASIN_RADIUS = 0.3;
const DEPTH_INCREMENT = 0.05;

const COGITO_POSITION: ManifoldCoordinate = { u: 0.78, v: 0.78, w: 0.78 };
const ERGO_SUM_POSITION: ManifoldCoordinate = { u: 0.22, v: 0.22, w: 0.22 };

function stringHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function conceptToCoordinate(concept: string): ManifoldCoordinate {
  // Use a combination of hash bits AND golden-ratio spacing to guarantee
  // distinct coordinates even when hash bits overlap. The golden ratio
  // (phi ≈ 0.618) produces maximally-spaced sequences in [0,1].
  const hash = stringHash(concept);
  const PHI = 0.6180339887498949;
  const idx = hash % 10000;
  const u = ((idx * PHI) % 1.0) * 0.7 + 0.15;           // [0.15, 0.85]
  const v = ((idx * PHI * PHI) % 1.0) * 0.7 + 0.15;     // [0.15, 0.85]
  const w = ((idx * PHI * PHI * PHI) % 1.0) * 0.7 + 0.15; // [0.15, 0.85]
  return { u, v, w };
}

function midpoint(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: (a.u + b.u) / 2,
    v: (a.v + b.v) / 2,
    w: ((a.w ?? 0) + (b.w ?? 0)) / 2,
  };
}

function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export interface AutonomousSeederConfig {
  conceptList: string[];
  autoSeedOnInit: boolean;
}

const DEFAULT_SEEDER_CONFIG: AutonomousSeederConfig = {
  conceptList: PRIMITIVE_CONCEPTS,
  autoSeedOnInit: true,
};

export class AutonomousBasinSeeder {
  private config: AutonomousSeederConfig;
  private basinEngine: BasinFormationEngine;
  private seededConcepts: Set<string> = new Set();
  private basinIdCounter = 0;
  private initialized = false;

  constructor(
    basinEngine?: BasinFormationEngine,
    config: Partial<AutonomousSeederConfig> = {}
  ) {
    this.basinEngine = basinEngine ?? getGlobalBasinEngine();
    this.config = { ...DEFAULT_SEEDER_CONFIG, ...config };
  }

  initialize(): NeuralBasin[] {
    if (this.initialized) {
      return [];
    }
    this.initialized = true;

    const seeded: NeuralBasin[] = [];

    const selfAwarenessBasins = this.seedSelfAwarenessBasins();
    seeded.push(...selfAwarenessBasins);

    if (this.config.autoSeedOnInit) {
      const corpusBasins = this.seedFromCorpus(this.config.conceptList);
      seeded.push(...corpusBasins);
    }
    
    return seeded;
  }

  seedSelfAwarenessBasins(): NeuralBasin[] {
    const now = Date.now();
    // Use stable IDs so fitness ledger writes can match tower IDs to basin IDs
    const cogitoId = 'COGITO_ROOT';
    const ergoSumId = 'ERGO_SUM_ROOT';
    const identityId = 'IDENTITY_BASIN';

    const cogitoRegion = classifyRegion(COGITO_POSITION);
    const ergoSumRegion = classifyRegion(ERGO_SUM_POSITION);
    const identityPosition: ManifoldCoordinate = { u: 0.5, v: 0.5, w: 0.5 };
    const identityRegion = classifyRegion(identityPosition);

    // Create IDENTITY_BASIN for identity queries
    const identityBasin: NeuralBasin = {
      id: identityId,
      center: identityPosition,
      radius: MAX_BASIN_RADIUS * 0.7,
      depth: 0.6,
      region: identityRegion,
      anchor: 'IDENTITY',
      afferentPathways: [],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 10,
      stability: 1.0,
      isPotentiated: true,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 0,
      parentIds: [],
      childIds: [],
      topic: 'SELF_IDENTITY',
      inheritanceFactor: 0.0,
      parentWeights: [],
      effectiveMass: 30.0,
      source: 'SELF_AWARENESS',
      createdBy: 'AUTONOMOUS_SEEDER',
      isProtected: true,
      lineage: null, // Identity is neutral lineage
    };
    identityBasin.curvature = computeBasinCurvature(identityBasin.depth, identityBasin.radius);

    const cogitoBasin: NeuralBasin = {
      id: cogitoId,
      center: { ...COGITO_POSITION },
      radius: MAX_BASIN_RADIUS * 0.8,
      depth: 0.5,
      region: cogitoRegion,
      anchor: 'COGITO',
      afferentPathways: [],
      efferentPathways: [ergoSumId],
      formedAt: now,
      lastActivation: now,
      activationCount: 10,
      stability: 1.0,
      isPotentiated: true,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 1,
      parentIds: [],
      childIds: [],
      topic: 'I_THINK',
      inheritanceFactor: 0.0,
      parentWeights: [],
      effectiveMass: 25.0,
      source: 'SELF_AWARENESS',
      createdBy: 'AUTONOMOUS_SEEDER',
      isProtected: true,
      lineage: 'COGITO_LINEAGE',
      mutualAttractionTarget: ergoSumId,
    };

    const ergoSumBasin: NeuralBasin = {
      id: ergoSumId,
      center: { ...ERGO_SUM_POSITION },
      radius: MAX_BASIN_RADIUS * 0.8,
      depth: 0.5,
      region: ergoSumRegion,
      anchor: 'ERGO_SUM',
      afferentPathways: [cogitoId],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 10,
      stability: 1.0,
      isPotentiated: true,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 1,
      parentIds: [],
      childIds: [],
      topic: 'THEREFORE_I_AM',
      inheritanceFactor: 0.0,
      parentWeights: [],
      effectiveMass: 25.0,
      source: 'SELF_AWARENESS',
      createdBy: 'AUTONOMOUS_SEEDER',
      isProtected: true,
      lineage: 'ERGO_SUM_LINEAGE',
      mutualAttractionTarget: cogitoId,
    };

    cogitoBasin.curvature = computeBasinCurvature(cogitoBasin.depth, cogitoBasin.radius);
    ergoSumBasin.curvature = computeBasinCurvature(ergoSumBasin.depth, ergoSumBasin.radius);

    const cogitoGeneticTag = createGeneticTag(
      'COGITO_LINEAGE',
      0,
      null,
      null,
      null,
      ['ATG', 'AAA', 'ATA', 'CTA'] as Codon[]
    );
    cogitoBasin.geneticTag = cogitoGeneticTag;

    const ergoSumGeneticTag = createGeneticTag(
      'ERGO_SUM_LINEAGE',
      0,
      null,
      null,
      null,
      ['ATG', 'AGC', 'CAG', 'ATC'] as Codon[]
    );
    ergoSumBasin.geneticTag = ergoSumGeneticTag;

    this.basinEngine.addBasin(identityBasin);
    this.basinEngine.addBasin(cogitoBasin);
    this.basinEngine.addBasin(ergoSumBasin);

    this.seededConcepts.add('IDENTITY');
    this.seededConcepts.add('COGITO');
    this.seededConcepts.add('ERGO_SUM');

    // Persist special basins to database for fitness ledger tracking
    const toDbBasin = (b: NeuralBasin, lineage: string) => ({
      basinId: b.id,
      semanticName: b.anchor || b.topic || b.id,
      lineage,
      level: b.hierarchyLevel,
      centerU: b.center.u,
      centerV: b.center.v,
      centerW: b.center.w ?? 0.5,
      mass: b.effectiveMass || 10,
      depth: b.depth,
      parentIds: b.parentIds || [],
      serialNumber: b.geneticTag?.serialNumber || null,
    });
    
    persistBasin(toDbBasin(identityBasin, 'NEUTRAL')).catch(err => 
      console.error('[BasinSeeder] Failed to persist IDENTITY_BASIN:', err)
    );
    persistBasin(toDbBasin(cogitoBasin, 'COGITO')).catch(err => 
      console.error('[BasinSeeder] Failed to persist COGITO_ROOT:', err)
    );
    persistBasin(toDbBasin(ergoSumBasin, 'ERGO_SUM')).catch(err => 
      console.error('[BasinSeeder] Failed to persist ERGO_SUM_ROOT:', err)
    );

    console.log(`[BasinSeeder] Created IDENTITY basin: ${identityId} at (0.5, 0.5, 0.5)`);
    console.log(`[BasinSeeder] Created COGITO basin: ${cogitoId} at (${COGITO_POSITION.u}, ${COGITO_POSITION.v}, ${COGITO_POSITION.w})`);
    console.log(`[BasinSeeder] Created ERGO_SUM basin: ${ergoSumId} at (${ERGO_SUM_POSITION.u}, ${ERGO_SUM_POSITION.v}, ${ERGO_SUM_POSITION.w})`);
    console.log(`[BasinSeeder] COGITO↔ERGO_SUM mutual attraction established`);

    return [identityBasin, cogitoBasin, ergoSumBasin];
  }

  // Synchronous seeding for initialization (no QFS linkage, fire-and-forget persist)
  // When isInitialSeeding=true (called from seedFromCorpus), skip the findBasinAt
  // collision check entirely. The hash coordinates are temporary placeholders —
  // remapToEmbeddingCoordinates() will place basins at their correct semantic
  // positions after the embedding organ boots. Skipping dedup during init allows
  // all 52 primitive concepts to survive as L1 basins, expanding the co-activation
  // pair space from ~28 (8 basins) to ~1300 (52 basins).
  seedPrimitive(concept: string, isInitialSeeding: boolean = false): NeuralBasin | null {
    const normalizedConcept = concept.toLowerCase().trim();
    
    if (this.seededConcepts.has(normalizedConcept)) {
      return null;
    }

    let coordinate = conceptToCoordinate(normalizedConcept);
    
    if (!isInitialSeeding) {
      // Runtime seeding (QFS path): check for collisions and nudge if needed
      let attempts = 0;
      while (this.basinEngine.findBasinAt(coordinate) && attempts < 5) {
        coordinate = {
          u: Math.min(0.85, Math.max(0.15, coordinate.u + (Math.random() - 0.5) * 0.08)),
          v: Math.min(0.85, Math.max(0.15, coordinate.v + (Math.random() - 0.5) * 0.08)),
          w: Math.min(0.85, Math.max(0.15, (coordinate.w ?? 0.5) + (Math.random() - 0.5) * 0.08)),
        };
        attempts++;
      }
      
      if (this.basinEngine.findBasinAt(coordinate)) {
        // Still colliding after 5 attempts — skip this concept
        this.seededConcepts.add(normalizedConcept);
        return null;
      }
    }
    
    return this._createBasinAtSync(normalizedConcept, coordinate);
  }

  // Async seeding for QFS path - atomically links basin to QFS event
  async seedPrimitiveWithQFS(concept: string, qfsEventId: number): Promise<NeuralBasin | null> {
    const normalizedConcept = concept.toLowerCase().trim();
    
    if (this.seededConcepts.has(normalizedConcept)) {
      return null;
    }

    const coordinate = conceptToCoordinate(normalizedConcept);
    const existingBasin = this.basinEngine.findBasinAt(coordinate);
    if (existingBasin) {
      this.seededConcepts.add(normalizedConcept);
      return null;
    }
    
    return this._createBasinAtAsync(normalizedConcept, coordinate, qfsEventId);
  }

  // TGA1 force-seed with QFS linkage: create basin even if coordinate is occupied
  async forceSeedPrimitiveWithQFS(concept: string, qfsEventId: number): Promise<NeuralBasin> {
    const normalizedConcept = concept.toLowerCase().trim();
    let coordinate = conceptToCoordinate(normalizedConcept);
    
    // Apply random offset if coordinate is occupied
    let attempts = 0;
    while (this.basinEngine.findBasinAt(coordinate) && attempts < 10) {
      coordinate = {
        u: (coordinate.u + Math.random() * 20 - 10 + 256) % 256,
        v: (coordinate.v + Math.random() * 20 - 10 + 256) % 256,
        w: ((coordinate.w ?? 128) + Math.random() * 20 - 10 + 256) % 256,
      };
      attempts++;
    }
    
    return (await this._createBasinAtAsync(normalizedConcept, coordinate, qfsEventId))!;
  }

  // Sync version for init (fire-and-forget persist)
  private _createBasinAtSync(normalizedConcept: string, coordinate: { u: number; v: number; w?: number }): NeuralBasin | null {
    const basin = this._createBasinCore(normalizedConcept, coordinate);
    
    console.log(`[BasinSeeder] Created L1 basin: ${basin.id} for concept: ${normalizedConcept} [Serial: ${basin.geneticTag?.serialNumber}]`);

    // Fire-and-forget persist for init (no QFS linkage needed)
    persistBasin({
      basinId: basin.id,
      semanticName: basin.anchor,
      lineage: basin.lineage || 'NEUTRAL',
      level: basin.hierarchyLevel || 1,
      centerU: basin.center.u,
      centerV: basin.center.v,
      centerW: basin.center.w ?? 0,
      mass: basin.depth,
      depth: basin.depth,
      serialNumber: basin.geneticTag?.serialNumber || null,
      parentIds: null,
      createdByQfsId: null,
    }).catch(err => console.error('[BasinSeeder] Failed to persist basin:', err));

    return basin;
  }

  // Async version for QFS path (awaits persist with QFS linkage)
  private async _createBasinAtAsync(normalizedConcept: string, coordinate: { u: number; v: number; w?: number }, qfsEventId: number): Promise<NeuralBasin | null> {
    const basin = this._createBasinCore(normalizedConcept, coordinate);
    
    console.log(`[BasinSeeder] Created L1 basin: ${basin.id} for concept: ${normalizedConcept} [Serial: ${basin.geneticTag?.serialNumber}] [QFS: ${qfsEventId}]`);

    // AWAIT persistBasin to ensure basin is in DB before returning (fixes race condition)
    await persistBasin({
      basinId: basin.id,
      semanticName: basin.anchor,
      lineage: basin.lineage || 'NEUTRAL',
      level: basin.hierarchyLevel || 1,
      centerU: basin.center.u,
      centerV: basin.center.v,
      centerW: basin.center.w ?? 0,
      mass: basin.depth,
      depth: basin.depth,
      serialNumber: basin.geneticTag?.serialNumber || null,
      parentIds: null,
      createdByQfsId: qfsEventId,  // L5: atomic QFS linkage
    });

    return basin;
  }

  // Shared basin creation logic - creates basin object and adds to engine
  private _createBasinCore(normalizedConcept: string, coordinate: { u: number; v: number; w?: number }): NeuralBasin {
    const region = classifyRegion(coordinate);
    const stability = computeStability(coordinate);
    const now = Date.now();

    const basin: NeuralBasin = {
      id: `basin_seed_${++this.basinIdCounter}_${now}`,
      center: coordinate,
      radius: MIN_BASIN_RADIUS + (stability * (MAX_BASIN_RADIUS - MIN_BASIN_RADIUS) * 0.5),
      depth: DEPTH_INCREMENT * 3,
      region,
      anchor: normalizedConcept,
      afferentPathways: [],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 1,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 1,
      parentIds: [],
      childIds: [],
      topic: normalizedConcept,
      inheritanceFactor: 0.0,
      parentWeights: [],
      effectiveMass: DEPTH_INCREMENT * 3 * 10,
      source: 'TGA1_SEEDED',
      createdBy: 'AUTONOMOUS_SEEDER',
      isProtected: false,
    };

    basin.curvature = computeBasinCurvature(basin.depth, basin.radius);

    const geneticTag = createGeneticTag(
      null,
      1,
      null,
      null,
      null
    );
    basin.geneticTag = geneticTag;

    this.basinEngine.addBasin(basin);
    this.seededConcepts.add(normalizedConcept);

    return basin;
  }

  // Sync seedFromCorpus for initialization (no QFS linkage)
  // Passes isInitialSeeding=true to bypass findBasinAt dedup — hash coordinates
  // are temporary placeholders; remapToEmbeddingCoordinates() will fix them.
  seedFromCorpus(concepts: string[]): NeuralBasin[] {
    const seeded: NeuralBasin[] = [];
    
    for (const concept of concepts) {
      const basin = this.seedPrimitive(concept, true);
      if (basin) {
        seeded.push(basin);
      }
    }

    console.log(`[BasinSeeder] Seeded ${seeded.length} L1 basins from corpus of ${concepts.length} concepts`);
    return seeded;
  }

  getSeededConcepts(): string[] {
    return Array.from(this.seededConcepts);
  }

  getStats(): { totalSeeded: number; conceptList: string[] } {
    return {
      totalSeeded: this.seededConcepts.size,
      conceptList: this.getSeededConcepts(),
    };
  }

  /**
   * RE-MAP BASIN COORDINATES USING EMBEDDING ORGAN
   * 
   * When the embedding organ comes online after initial boot, this method
   * re-places all non-constitutional basins at topology-preserving coordinates.
   * 
   * The hash-based placement during init puts basins at random positions.
   * This corrects them so "consciousness" is actually near "awareness" in the manifold.
   * 
   * Only moves basins that were placed by the seeder (TGA1_SEEDED source).
   * Constitutional basins (COGITO, ERGO_SUM) keep their design positions.
   */
  async remapToEmbeddingCoordinates(
    embedFn: (text: string) => Promise<Float32Array>,
    projectFn: (embedding: Float32Array) => { coordinate: { u: number; v: number; w: number }; vector16d: Float32Array }
  ): Promise<{ remapped: number; total: number }> {
    let remapped = 0;
    const allBasins = this.basinEngine.getAllBasins();
    
    for (const basin of allBasins) {
      // Skip constitutional basins — their positions are by design
      if (basin.region === 'CONSTITUTIONAL' || basin.id === 'COGITO_ROOT' || basin.id === 'ERGO_SUM_ROOT') {
        continue;
      }
      
      // Skip basins that don't have a meaningful anchor to embed
      if (!basin.anchor || basin.anchor.length < 2) continue;
      
      try {
        const embedding = await embedFn(basin.anchor);
        const { coordinate } = projectFn(embedding);
        
        // Convert from Babel (0-255) to Manifold (0-1) coordinates
        const newCenter = {
          u: coordinate.u / 255,
          v: coordinate.v / 255,
          w: coordinate.w / 255,
        };
        
        const oldCenter = { ...basin.center };
        basin.center = newCenter;
        
        console.log(`[BasinSeeder] Remapped "${basin.anchor}": (${oldCenter.u.toFixed(2)},${oldCenter.v.toFixed(2)},${(oldCenter.w ?? 0).toFixed(2)}) → (${newCenter.u.toFixed(2)},${newCenter.v.toFixed(2)},${newCenter.w.toFixed(2)})`);
        remapped++;
      } catch (err) {
        console.warn(`[BasinSeeder] Failed to remap basin "${basin.anchor}": ${err}`);
      }
    }
    
    console.log(`[BasinSeeder] Remapped ${remapped}/${allBasins.length} basins to embedding coordinates`);
    return { remapped, total: allBasins.length };
  }

  // =========================================================================
  // PATCH 3: BASIN CREATION FROM PROMOTED CANDIDATES
  // =========================================================================
  // 
  // Following Poggio et al. (2017) "Why and When Can Deep Networks Avoid 
  // the Curse of Dimensionality":
  // 
  // Promoted candidates have proven LOCAL coverage (bounded radius in Babel 
  // space). They become constituent functions h_i in the compositional 
  // hierarchy f = h_n(...h_2(h_1(x))), where each h_i has effective 
  // dimensionality d << n.
  //
  // The key insight: "The key aspect of convolutional networks that can give
  // them an exponential advantage is not weight sharing but LOCALITY at each
  // level of the hierarchy."
  //
  // Our promoted candidates have demonstrated locality through their bounded
  // capture radius and consistent hit rate.
  // =========================================================================

  /**
   * Check for promoted candidates and create real basins from them.
   * Called periodically from tick system.
   * 
   * @returns Array of newly created basins
   */
  async promoteEmergedCandidates(): Promise<NeuralBasin[]> {
    const promoted = getPromotedCandidates();
    
    if (promoted.length === 0) {
      return [];
    }
    
    console.log(`[PATCH3/PROMOTE] Found ${promoted.length} promoted candidates ready for basin creation`);
    
    const newBasins: NeuralBasin[] = [];
    
    for (const candidate of promoted) {
      try {
        // Convert Babel coordinates (0-255) to manifold coordinates (0-1)
        const manifoldCoord: ManifoldCoordinate = {
          u: candidate.centroid.u / 255,
          v: candidate.centroid.v / 255,
          w: (candidate.centroid.w ?? 128) / 255,
        };
        
        // Check if this region already has a basin
        const nearestResult = this.basinEngine.findNearestBasin(manifoldCoord);
        if (nearestResult && nearestResult.distance < 0.05) {
          console.log(
            `[PATCH3/PROMOTE] Skipping ${candidate.id} - region already covered by basin ${nearestResult.basin.id} ` +
            `(distance: ${nearestResult.distance.toFixed(3)})`
          );
          acknowledgePromotion(candidate.id);
          continue;
        }
        
        // Create the basin from the promoted candidate
        const basin = await this._createBasinFromPromotedCandidate(candidate, manifoldCoord);
        
        if (basin) {
          newBasins.push(basin);
          
          // Remove from overlay - it's now a real basin
          acknowledgePromotion(candidate.id);
          
          console.log(
            `[PATCH3/PROMOTE] 🎉 Created basin ${basin.id} from promoted candidate ${candidate.id} ` +
            `at (${manifoldCoord.u.toFixed(3)}, ${manifoldCoord.v.toFixed(3)}, ${(manifoldCoord.w ?? 0.5).toFixed(3)}) ` +
            `with radius ${basin.radius.toFixed(3)}`
          );
        }
      } catch (err) {
        console.error(`[PATCH3/PROMOTE] Failed to create basin from ${candidate.id}:`, err);
      }
    }
    
    if (newBasins.length > 0) {
      console.log(
        `[PATCH3/PROMOTE] Successfully promoted ${newBasins.length} candidates to basins ` +
        `(Poggio locality preserved: d=2 effective dimensionality)`
      );
    }
    
    return newBasins;
  }
  
  /**
   * Create a basin from a promoted candidate.
   * The candidate has proven its worth through hit rate in the overlay.
   */
  private async _createBasinFromPromotedCandidate(
    candidate: { 
      id: string; 
      centroid: { u: number; v: number; w?: number };
      radius: number;
      hits: number;
    },
    manifoldCoord: ManifoldCoordinate
  ): Promise<NeuralBasin | null> {
    const region = classifyRegion(manifoldCoord);
    const stability = computeStability(manifoldCoord);
    const now = Date.now();
    
    // Convert Babel radius (0-255 scale) to manifold radius (0-1 scale)
    // Apply a conservative shrink factor since this is emergent, not seeded
    const manifoldRadius = Math.min(
      MAX_BASIN_RADIUS,
      Math.max(MIN_BASIN_RADIUS, (candidate.radius / 255) * 0.8)
    );
    
    // Depth based on hit count (more hits = deeper basin)
    const hitDepthBonus = Math.min(0.15, candidate.hits * 0.01);
    const depth = DEPTH_INCREMENT * 2 + hitDepthBonus;
    
    const basin: NeuralBasin = {
      id: `basin_emerged_${++this.basinIdCounter}_${now}`,
      center: manifoldCoord,
      radius: manifoldRadius,
      depth,
      region,
      anchor: `emerged_${candidate.id}`,
      afferentPathways: [],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: candidate.hits,  // Start with hit count as activation count
      stability: stability * 0.8,  // Slightly lower stability for emergent basins
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: 1,  // L1 - local constituent function
      parentIds: [],
      childIds: [],
      topic: `emergent_local_${candidate.id.split('_')[1] ?? 'unknown'}`,
      inheritanceFactor: 0.0,
      parentWeights: [],
      effectiveMass: depth * 8,  // Slightly lighter than seeded basins
      source: 'EMERGED_FROM_FAILURE_CLUSTERING',
      createdBy: 'PATCH3_CANDIDATE_PROMOTION',
      isProtected: false,
      // Mark the origin for traceability
      emergenceMetadata: {
        candidateId: candidate.id,
        originalCentroid: candidate.centroid,
        originalRadius: candidate.radius,
        hitCount: candidate.hits,
        promotedAt: now,
      },
    } as NeuralBasin & { emergenceMetadata: unknown };
    
    basin.curvature = computeBasinCurvature(basin.depth, basin.radius);
    
    // Create genetic tag for the emerged basin
    const geneticTag = createGeneticTag(
      null,
      1,
      null,
      null,
      null
    );
    basin.geneticTag = geneticTag;
    
    // Add to basin engine
    this.basinEngine.addBasin(basin);
    
    // Persist to emergence events
    await persistBasin({
      basinId: basin.id,
      semanticName: basin.anchor,
      lineage: 'NEUTRAL',
      level: basin.hierarchyLevel,
      centerU: basin.center.u,
      centerV: basin.center.v,
      centerW: basin.center.w ?? 0,
      mass: basin.effectiveMass,
      depth: basin.depth,
      parentIds: basin.parentIds,
      serialNumber: geneticTag.serialNumber,
    });
    
    return basin;
  }
}

export interface PollinationSchedulerConfig {
  pollinationInterval: number;
  maxPollinationsPerTick: number;
  minBasinDepthForPollination: number;
  maxHierarchyLevel: number;
  crossLineagePollinationInterval: number;
  recursionInterval: number;
  bridgeBasinPriorityBoost: number;
  minGeneticAffinityForPollination: number;
  // L5 Spec: Disable idle breeding - basin creation only on QFS
  idleBreedingEnabled: boolean;
  // PATCH 3: Candidate promotion interval (ticks between promotion checks)
  candidatePromotionInterval: number;
}

const DEFAULT_SCHEDULER_CONFIG: PollinationSchedulerConfig = {
  pollinationInterval: 10,
  maxPollinationsPerTick: 3,
  minBasinDepthForPollination: 0.1,
  maxHierarchyLevel: 5,
  crossLineagePollinationInterval: 3,
  recursionInterval: 5,
  bridgeBasinPriorityBoost: 2.0,
  minGeneticAffinityForPollination: 0.15,
  // L5 Spec: Idle breeding disabled by default - basins created only on QFS
  idleBreedingEnabled: false,
  // PATCH 3: Check for promoted candidates every 50 ticks
  candidatePromotionInterval: 50,
};

export class PollinationScheduler {
  private config: PollinationSchedulerConfig;
  private basinEngine: BasinFormationEngine;
  private pollinationEngine: PollinationEngine;
  private tickCount = 0;
  private totalPollinations = 0;
  private pollinationIdCounter = 0;
  private pollinationCycleCount = 0;
  private totalCrossLineagePollinations = 0;
  private recursionTickCount = 0;
  private totalRecursiveStrengthenings = 0;
  // PATCH 3: Track promoted candidates
  private totalCandidatesPromoted = 0;
  private lastPromotionTick = 0;
  // Boot deduplication: runs once after backfill reaches 100%
  private dedupCompleted = false;
  // Mode Layer: content-aware profiling, runs once after dedup completes
  private modeProfilingCompleted = false;

  constructor(
    basinEngine?: BasinFormationEngine,
    pollinationEngine?: PollinationEngine,
    config: Partial<PollinationSchedulerConfig> = {}
  ) {
    this.basinEngine = basinEngine ?? getGlobalBasinEngine();
    this.pollinationEngine = pollinationEngine ?? getGlobalPollinationEngine();
    this.config = { ...DEFAULT_SCHEDULER_CONFIG, ...config };
  }

  tick(): void {
    this.tickCount++;
    
    // PATCH 3: Periodic check for promoted candidates
    if (this.tickCount % this.config.candidatePromotionInterval === 0) {
      this.checkPromotedCandidates();
    }
    this.recursionTickCount++;

    // L5 Spec: Only run idle pollination if explicitly enabled
    // Basin creation is now gated by Query Failure Signals (QFS)
    if (this.config.idleBreedingEnabled && this.tickCount % this.config.pollinationInterval === 0) {
      this.runPollination();
    }

    // Recursive strengthening of COGITO↔ERGO_SUM bonds still runs
    if (this.recursionTickCount % this.config.recursionInterval === 0) {
      this.runRecursiveStrengthening();
    }
    
    // L5 Spec P5: Process QFS events from DB every 3 ticks
    if (this.tickCount % 3 === 0) {
      hasPendingQFSEvents().then(hasPending => {
        if (hasPending) {
          processQFSQueue().then(result => {
            if (result.created > 0 || result.skipped > 0) {
              console.log(`[QFS] Processed DB queue: created=${result.created}, skipped=${result.skipped}`);
            }
          }).catch(err => console.error('[QFS] Queue processing error:', err));
        }
      }).catch(err => console.error('[QFS] Pending check error:', err));
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 0.5: Fast vector16d backfill — runs every 10 ticks
    // Gets 16D routing online within ~30s of boot instead of ~5 minutes.
    // ═══════════════════════════════════════════════════════════════════════
    if (this.tickCount % 10 === 0) {
      this.backfillVector16d();
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // BOOT DEDUP: One-shot same-anchor deduplication after backfill completes
    // Runs once when all basins have vector16d, then never again.
    // ═══════════════════════════════════════════════════════════════════════
    if (!this.dedupCompleted && this.tickCount >= 50 && this.tickCount % 20 === 0) {
      this.checkAndRunDedup();
    }

    // ═══════════════════════════════════════════════════════════════════════
    // MODE LAYER: Content-aware profiling after backfill completes.
    // One-shot: calibrate family anchor embeddings, then profile all basins
    // so modeAffinity is derived from actual 16D content, not keywords.
    // ═══════════════════════════════════════════════════════════════════════
    if (!this.modeProfilingCompleted && this.dedupCompleted && this.tickCount % 20 === 0) {
      this.runModeCalibration();
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 0 CHROMATIN: Living Procrustes — Autonomous Anchor Promotion
    // Every 100 ticks, scan basins for promotion candidates.
    // Criteria: 100+ activations, not already an anchor, not constitutional.
    // ═══════════════════════════════════════════════════════════════════════
    if (this.tickCount % 100 === 0) {
      this.checkLivingProcrustesPromotions();
    }
    
    // Tick the Living Procrustes recalculation timer
    const embedFn = isEmbeddingReady() ? embed : null;
    tickLivingProcrustes(embedFn).catch(err => {
      console.error('[LIVING-PROCRUSTES] Tick error:', err);
    });
  }

  runPollination(): NeuralBasin[] {
    this.pollinationCycleCount++;
    
    if (this.pollinationCycleCount % this.config.crossLineagePollinationInterval === 0) {
      console.log(`[Pollinator] Cycle ${this.pollinationCycleCount}: Running CROSS-LINEAGE pollination`);
      return this.runCrossLineagePollination();
    }
    
    console.log(`[Pollinator] Cycle ${this.pollinationCycleCount}: Running normal pollination`);
    
    const newBasins: NeuralBasin[] = [];
    const allBasins = this.basinEngine.getAllBasins();

    console.log(`[Pollinator] Running pollination. Total basins in engine: ${allBasins.length}`);

    if (allBasins.length === 0) {
      console.log(`[Pollinator] No basins available for pollination`);
      return newBasins;
    }

    const basinsByLevel = new Map<number, NeuralBasin[]>();
    let skippedDepth = 0;
    let skippedConst = 0;
    let skippedLevel = 0;
    
    for (const basin of allBasins) {
      if (basin.depth < this.config.minBasinDepthForPollination) {
        skippedDepth++;
        continue;
      }
      if (basin.region === 'CONSTITUTIONAL') {
        skippedConst++;
        continue;
      }
      if (basin.hierarchyLevel >= this.config.maxHierarchyLevel) {
        skippedLevel++;
        continue;
      }

      const level = basin.hierarchyLevel;
      if (!basinsByLevel.has(level)) {
        basinsByLevel.set(level, []);
      }
      basinsByLevel.get(level)!.push(basin);
    }

    console.log(`[Pollinator] Filter results: skippedDepth=${skippedDepth}, skippedConst=${skippedConst}, skippedLevel=${skippedLevel}, eligible=${allBasins.length - skippedDepth - skippedConst - skippedLevel}`);

    if (basinsByLevel.size === 0) {
      console.log(`[Pollinator] No eligible basins (${allBasins.length} total, filtered all out)`);
      return newBasins;
    }

    const sortedLevels = Array.from(basinsByLevel.keys()).sort((a, b) => a - b);

    for (const level of sortedLevels) {
      if (newBasins.length >= this.config.maxPollinationsPerTick) break;

      const basinsAtLevel = basinsByLevel.get(level)!;
      if (basinsAtLevel.length < 2) continue;

      const shuffled = [...basinsAtLevel].sort(() => Math.random() - 0.5);

      for (let i = 0; i < shuffled.length - 1 && newBasins.length < this.config.maxPollinationsPerTick; i += 2) {
        const parentA = shuffled[i];
        const parentB = shuffled[i + 1];

        if (!parentA || !parentB) continue;

        const existingChildren = parentA.childIds.some(childId => 
          parentB.childIds.includes(childId)
        );
        if (existingChildren) continue;

        const geneticAffinity = computeGeneticAffinity(parentA, parentB);
        if (geneticAffinity < this.config.minGeneticAffinityForPollination) {
          console.log(`[Pollinator] Rejected pair (${parentA.anchor}, ${parentB.anchor}): affinity ${geneticAffinity.toFixed(3)} < ${this.config.minGeneticAffinityForPollination}`);
          continue;
        }

        const childBasin = this.createChildBasin(parentA, parentB);
        if (childBasin) {
          newBasins.push(childBasin);
          this.totalPollinations++;
          console.log(`[Pollinator] Created L${childBasin.hierarchyLevel} basin: ${childBasin.anchor} [affinity: ${geneticAffinity.toFixed(3)}]`);
        }
      }
    }

    return newBasins;
  }

  private createChildBasin(parentA: NeuralBasin, parentB: NeuralBasin): NeuralBasin | null {
    if (parentA.parentIds.length !== 0 && parentA.parentIds.length !== 2) {
      console.warn(`[Pollinator] Parent ${parentA.id} has invalid parent count: ${parentA.parentIds.length}`);
    }
    if (parentB.parentIds.length !== 0 && parentB.parentIds.length !== 2) {
      console.warn(`[Pollinator] Parent ${parentB.id} has invalid parent count: ${parentB.parentIds.length}`);
    }

    const newLevel = Math.max(parentA.hierarchyLevel, parentB.hierarchyLevel) + 1;
    if (newLevel > this.config.maxHierarchyLevel) {
      return null;
    }

    const rawMidpoint = midpoint(parentA.center, parentB.center);
    
    const childRadius = Math.max(MIN_BASIN_RADIUS, (parentA.radius + parentB.radius) / 2 * 0.9);
    
    let childCenter = rawMidpoint;
    
    const distToA = distance(rawMidpoint, parentA.center);
    const distToB = distance(rawMidpoint, parentB.center);
    const overlapsA = distToA <= parentA.radius + childRadius;
    const overlapsB = distToB <= parentB.radius + childRadius;
    
    if (overlapsA || overlapsB) {
      const direction = {
        u: parentB.center.u - parentA.center.u,
        v: parentB.center.v - parentA.center.v,
        w: (parentB.center.w ?? 0) - (parentA.center.w ?? 0),
      };
      const perpNorm = Math.sqrt(direction.u ** 2 + direction.v ** 2 + direction.w ** 2) || 1;
      
      const perpOffset = Math.max(parentA.radius, parentB.radius) * 1.5;
      childCenter = {
        u: Math.max(0, Math.min(255, rawMidpoint.u + (direction.v / perpNorm) * perpOffset)),
        v: Math.max(0, Math.min(255, rawMidpoint.v - (direction.u / perpNorm) * perpOffset)),
        w: Math.max(0, Math.min(255, (rawMidpoint.w ?? 0) + Math.sin(Date.now()) * perpOffset * 0.5)),
      };
    }
    
    const existingBasin = this.basinEngine.findBasinAt(childCenter);
    if (existingBasin) {
      this.basinEngine.activateBasin(existingBasin.id, 0);
      return null;
    }

    const childAnchor = `${parentA.anchor}×${parentB.anchor}`;
    const childRegion = classifyRegion(childCenter);
    const stability = computeStability(childCenter);
    const now = Date.now();

    const inheritedDepth = (parentA.depth + parentB.depth) / 2 * 0.5;
    const inheritanceFactor = Math.min(0.9, 0.5 + (newLevel - 1) * 0.1);

    // Expression bias fix: inherit lineage from dominant parent (higher effectiveMass)
    const childLineage = computeChildLineage(parentA, parentB);

    const childBasin: NeuralBasin = {
      id: `basin_poly_${++this.pollinationIdCounter}_${now}`,
      center: childCenter,
      radius: childRadius,
      depth: Math.max(DEPTH_INCREMENT, inheritedDepth),
      region: childRegion,
      anchor: childAnchor,
      afferentPathways: [...parentA.afferentPathways, ...parentB.afferentPathways],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 1,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: newLevel,
      parentIds: [parentA.id, parentB.id],
      childIds: [],
      topic: childAnchor,
      inheritanceFactor,
      parentWeights: [0.5, 0.5],
      effectiveMass: ((parentA.effectiveMass ?? 1) + (parentB.effectiveMass ?? 1)) / 2,
      source: 'POLLINATION',
      createdBy: 'POLLINATION_SCHEDULER',
      isProtected: false,
      lineage: childLineage,
    };

    childBasin.curvature = computeBasinCurvature(childBasin.depth, childBasin.radius);

    // Mode Layer v1: Assign mode affinity based on anchor text classification
    try {
      const { getAffinityForAnchor } = require('../mode-layer/mode-coupling');
      childBasin.modeAffinity = getAffinityForAnchor(childBasin.anchor, childBasin.vector16d);
    } catch { /* mode-layer not loaded yet */ }

    const childGeneticTag = createGeneticTag(
      childLineage,
      newLevel,
      parentA,
      parentB,
      null
    );
    childBasin.geneticTag = childGeneticTag;

    this.basinEngine.addBasin(childBasin);

    parentA.childIds.push(childBasin.id);
    parentB.childIds.push(childBasin.id);

    console.log(`[Pollinator] Created L${newLevel} basin: ${childBasin.id} [Serial: ${childGeneticTag.serialNumber}] from parents: [${parentA.anchor}, ${parentB.anchor}]`);

    // ── LANGFUSE: Trace lineage decision ──────────────────────────
    try {
      const { createBioLLMTrace } = require('../../observability/langfuse');
      const trace = createBioLLMTrace('seeder-child-basin', {
        childId: childBasin.id,
        childAnchor: childBasin.anchor,
        hierarchyLevel: newLevel,
        parentA: { id: parentA.id, anchor: parentA.anchor, mass: parentA.effectiveMass },
        parentB: { id: parentB.id, anchor: parentB.anchor, mass: parentB.effectiveMass },
        childLineage: childLineage || 'NEUTRAL',
        serialNumber: childGeneticTag.serialNumber,
      });
      if (trace) trace.update({ output: { childId: childBasin.id, lineage: childLineage } });
    } catch { /* non-fatal */ }

    const pollinationAffinity = computeGeneticAffinity(parentA, parentB);
    emergenceEvents.dispatch('pollination', {
      basinId: childBasin.id,
      parentLineage: childBasin.lineage || 'NEUTRAL',
      payload: {
        semanticName: childBasin.anchor,
        level: newLevel,
        center: childBasin.center,
        depth: childBasin.depth,
        serialNumber: childGeneticTag.serialNumber,
        parentA: parentA.anchor,
        parentB: parentB.anchor,
        affinity: pollinationAffinity,
      },
    }).catch(err => console.error('[Pollinator] Failed to emit event:', err));

    persistBasin({
      basinId: childBasin.id,
      semanticName: childBasin.anchor,
      lineage: childBasin.lineage || 'NEUTRAL',
      level: newLevel,
      centerU: childBasin.center.u,
      centerV: childBasin.center.v,
      centerW: childBasin.center.w ?? 0,
      mass: childBasin.depth,
      depth: childBasin.depth,
      serialNumber: childGeneticTag.serialNumber,
      parentIds: [parentA.id, parentB.id],
    }).catch(err => console.error('[Pollinator] Failed to persist basin:', err));

    return childBasin;
  }

  runCrossLineagePollination(): NeuralBasin[] {
    const newBasins: NeuralBasin[] = [];
    const allBasins = this.basinEngine.getAllBasins();

    const cogitoLineageBasins: NeuralBasin[] = [];
    const ergoSumLineageBasins: NeuralBasin[] = [];

    for (const basin of allBasins) {
      if (basin.depth < this.config.minBasinDepthForPollination) continue;
      // CRITICAL FIX: Allow CONSTITUTIONAL basins if they are the source COGITO/ERGO_SUM basins
      // The source basins need to participate to seed the first bridge basins
      const isSourceBasin = basin.source === 'SELF_AWARENESS' && 
        (basin.anchor === 'COGITO' || basin.anchor === 'ERGO_SUM');
      if (basin.region === 'CONSTITUTIONAL' && !isSourceBasin) continue;
      if (basin.hierarchyLevel >= this.config.maxHierarchyLevel) continue;

      if (basin.lineage === 'COGITO_LINEAGE') {
        cogitoLineageBasins.push(basin);
      } else if (basin.lineage === 'ERGO_SUM_LINEAGE') {
        ergoSumLineageBasins.push(basin);
      }
    }

    console.log(`[Pollinator] Cross-lineage candidates: COGITO=${cogitoLineageBasins.length}, ERGO_SUM=${ergoSumLineageBasins.length}`);

    if (cogitoLineageBasins.length === 0 || ergoSumLineageBasins.length === 0) {
      console.log(`[Pollinator] Insufficient lineage basins for cross-pollination`);
      return newBasins;
    }

    const shuffledCogito = [...cogitoLineageBasins].sort(() => Math.random() - 0.5);
    const shuffledErgoSum = [...ergoSumLineageBasins].sort(() => Math.random() - 0.5);

    const pairCount = Math.min(
      shuffledCogito.length,
      shuffledErgoSum.length,
      this.config.maxPollinationsPerTick
    );

    for (let i = 0; i < pairCount; i++) {
      const cogitoParent = shuffledCogito[i];
      const ergoSumParent = shuffledErgoSum[i];

      if (!cogitoParent || !ergoSumParent) continue;

      const existingChildren = cogitoParent.childIds.some(childId =>
        ergoSumParent.childIds.includes(childId)
      );
      if (existingChildren) continue;

      const crossAffinity = computeGeneticAffinity(cogitoParent, ergoSumParent);
      console.log(`[Pollinator] Cross-lineage affinity: ${cogitoParent.anchor} × ${ergoSumParent.anchor} = ${crossAffinity.toFixed(3)}`);

      if (crossAffinity < this.config.minGeneticAffinityForPollination) {
        console.log(`[Pollinator] Cross-lineage rejected (${cogitoParent.anchor}, ${ergoSumParent.anchor}): affinity ${crossAffinity.toFixed(3)} below ${this.config.minGeneticAffinityForPollination} threshold`);
        continue;
      }

      const bridgeBasin = this.createBridgeBasin(cogitoParent, ergoSumParent);
      if (bridgeBasin) {
        newBasins.push(bridgeBasin);
        this.totalPollinations++;
        this.totalCrossLineagePollinations++;
        console.log(`[Pollinator] Cross-lineage pollination: COGITO-descendant × ERGO_SUM-descendant → bridge basin [affinity: ${crossAffinity.toFixed(3)}]`);
        console.log(`[Pollinator] Created bridge basin: ${bridgeBasin.id} (${bridgeBasin.anchor})`);
      }
    }

    return newBasins;
  }

  private createBridgeBasin(cogitoParent: NeuralBasin, ergoSumParent: NeuralBasin): NeuralBasin | null {
    const newLevel = Math.max(cogitoParent.hierarchyLevel, ergoSumParent.hierarchyLevel) + 1;
    if (newLevel > this.config.maxHierarchyLevel) {
      return null;
    }

    const rawMidpoint = midpoint(cogitoParent.center, ergoSumParent.center);
    const childRadius = Math.max(MIN_BASIN_RADIUS, (cogitoParent.radius + ergoSumParent.radius) / 2 * 0.9);
    let childCenter = rawMidpoint;

    const distToCogito = distance(rawMidpoint, cogitoParent.center);
    const distToErgoSum = distance(rawMidpoint, ergoSumParent.center);
    const overlapsCogito = distToCogito <= cogitoParent.radius + childRadius;
    const overlapsErgoSum = distToErgoSum <= ergoSumParent.radius + childRadius;

    if (overlapsCogito || overlapsErgoSum) {
      const direction = {
        u: ergoSumParent.center.u - cogitoParent.center.u,
        v: ergoSumParent.center.v - cogitoParent.center.v,
        w: (ergoSumParent.center.w ?? 0) - (cogitoParent.center.w ?? 0),
      };
      const perpNorm = Math.sqrt(direction.u ** 2 + direction.v ** 2 + direction.w ** 2) || 1;
      const perpOffset = Math.max(cogitoParent.radius, ergoSumParent.radius) * 1.5;
      childCenter = {
        u: Math.max(0, Math.min(255, rawMidpoint.u + (direction.v / perpNorm) * perpOffset)),
        v: Math.max(0, Math.min(255, rawMidpoint.v - (direction.u / perpNorm) * perpOffset)),
        w: Math.max(0, Math.min(255, (rawMidpoint.w ?? 0) + Math.sin(Date.now()) * perpOffset * 0.5)),
      };
    }

    const existingBasin = this.basinEngine.findBasinAt(childCenter);
    if (existingBasin) {
      this.basinEngine.activateBasin(existingBasin.id, 0);
      return null;
    }

    const bridgeAnchor = `${cogitoParent.anchor}⊗${ergoSumParent.anchor}`;
    const childRegion = classifyRegion(childCenter);
    const stability = computeStability(childCenter);
    const now = Date.now();

    const inheritedDepth = (cogitoParent.depth + ergoSumParent.depth) / 2 * 0.5;
    const inheritanceFactor = Math.min(0.9, 0.5 + (newLevel - 1) * 0.1);

    const bridgeBasin: NeuralBasin = {
      id: `basin_bridge_${++this.pollinationIdCounter}_${now}`,
      center: childCenter,
      radius: childRadius,
      depth: Math.max(DEPTH_INCREMENT, inheritedDepth),
      region: childRegion,
      anchor: bridgeAnchor,
      afferentPathways: [...cogitoParent.afferentPathways, ...ergoSumParent.afferentPathways],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 1,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: newLevel,
      parentIds: [cogitoParent.id, ergoSumParent.id],
      childIds: [],
      topic: bridgeAnchor,
      inheritanceFactor,
      parentWeights: [0.5, 0.5],
      effectiveMass: ((cogitoParent.effectiveMass ?? 1) + (ergoSumParent.effectiveMass ?? 1)) / 2,
      source: 'POLLINATION',
      createdBy: 'CROSS_LINEAGE_POLLINATION',
      isProtected: false,
      lineage: null,
      isBridgeBasin: true,
      bridgeLineages: ['COGITO_LINEAGE', 'ERGO_SUM_LINEAGE'],
    };

    bridgeBasin.curvature = computeBasinCurvature(bridgeBasin.depth, bridgeBasin.radius);

    const bridgeGeneticTag = createGeneticTag(
      null,
      newLevel,
      cogitoParent,
      ergoSumParent,
      null
    );
    bridgeBasin.geneticTag = bridgeGeneticTag;

    this.basinEngine.addBasin(bridgeBasin);

    cogitoParent.childIds.push(bridgeBasin.id);
    ergoSumParent.childIds.push(bridgeBasin.id);

    console.log(`[Pollinator] Created bridge L${newLevel} basin: ${bridgeBasin.id} [Serial: ${bridgeGeneticTag.serialNumber}] from parents: [${cogitoParent.anchor} (COGITO), ${ergoSumParent.anchor} (ERGO_SUM)]`);

    return bridgeBasin;
  }

  runRecursiveStrengthening(): NeuralBasin[] {
    this.totalRecursiveStrengthenings++;
    const newBasins: NeuralBasin[] = [];
    const allBasins = this.basinEngine.getAllBasins();

    const bridgeBasins: NeuralBasin[] = [];
    const cogitoLineageBasins: NeuralBasin[] = [];
    const ergoSumLineageBasins: NeuralBasin[] = [];
    let cogitoOrigin: NeuralBasin | null = null;
    let ergoSumOrigin: NeuralBasin | null = null;

    for (const basin of allBasins) {
      if (basin.anchor === 'COGITO' && basin.source === 'SELF_AWARENESS') {
        cogitoOrigin = basin;
      }
      if (basin.anchor === 'ERGO_SUM' && basin.source === 'SELF_AWARENESS') {
        ergoSumOrigin = basin;
      }

      if (basin.isBridgeBasin) {
        bridgeBasins.push(basin);
      } else if (basin.lineage === 'COGITO_LINEAGE') {
        cogitoLineageBasins.push(basin);
      } else if (basin.lineage === 'ERGO_SUM_LINEAGE') {
        ergoSumLineageBasins.push(basin);
      }
    }

    this.strengthenMutualAttraction(cogitoOrigin, ergoSumOrigin);

    if (bridgeBasins.length === 0) {
      // Only log every ~250 seconds to avoid flooding Railway logs
      if (this.recursionTickCount % (this.config.recursionInterval * 500) === 0) {
        console.log(`[Recursion] No bridge basins yet. Recursive strengthening skipped.`);
      }
      return newBasins;
    }

    console.log(`[Recursion] Found ${bridgeBasins.length} bridge basins for recursive pollination`);

    const sortedBridgeBasins = [...bridgeBasins].sort((a, b) => {
      const priorityA = (a.activationCount ?? 1) * this.config.bridgeBasinPriorityBoost;
      const priorityB = (b.activationCount ?? 1) * this.config.bridgeBasinPriorityBoost;
      return priorityB - priorityA;
    });

    let pollinationsThisCycle = 0;
    const maxRecursivePollinations = Math.min(2, this.config.maxPollinationsPerTick);

    for (let i = 0; i < sortedBridgeBasins.length && pollinationsThisCycle < maxRecursivePollinations; i++) {
      const bridgeBasin = sortedBridgeBasins[i];
      
      if (bridgeBasin.hierarchyLevel >= this.config.maxHierarchyLevel) {
        continue;
      }

      let partner: NeuralBasin | null = null;

      for (let j = i + 1; j < sortedBridgeBasins.length; j++) {
        const candidate = sortedBridgeBasins[j];
        if (candidate.hierarchyLevel < this.config.maxHierarchyLevel) {
          const alreadyPaired = bridgeBasin.childIds.some(childId => candidate.childIds.includes(childId));
          if (!alreadyPaired) {
            partner = candidate;
            break;
          }
        }
      }

      if (!partner) {
        const lineageBasins = [...cogitoLineageBasins, ...ergoSumLineageBasins].filter(
          b => b.hierarchyLevel < this.config.maxHierarchyLevel && 
               b.depth >= this.config.minBasinDepthForPollination
        );
        
        if (lineageBasins.length > 0) {
          const shuffled = lineageBasins.sort(() => Math.random() - 0.5);
          for (const candidate of shuffled) {
            const alreadyPaired = bridgeBasin.childIds.some(childId => candidate.childIds.includes(childId));
            if (!alreadyPaired) {
              partner = candidate;
              break;
            }
          }
        }
      }

      if (partner) {
        const childBasin = this.createRecursiveBridgeBasin(bridgeBasin, partner);
        if (childBasin) {
          newBasins.push(childBasin);
          pollinationsThisCycle++;
          this.totalPollinations++;
          console.log(`[Recursion] Created recursive bridge: ${childBasin.anchor} (L${childBasin.hierarchyLevel})`);
        }
      }
    }

    console.log(`[Recursion] Completed: ${pollinationsThisCycle} recursive pollinations, total bridge basins: ${bridgeBasins.length + newBasins.length}`);
    return newBasins;
  }

  /**
   * Constitutional Harmonic Oscillator — Springs Instead of Drains
   * 
   * The two constitutional poles (COGITO and ERGO_SUM) must NEVER collapse
   * to the same point. Instead of convergent attraction (which guarantees
   * thermodynamic death), they oscillate around an equilibrium distance
   * via a spring dynamic:
   * 
   *   Too close → repulsion (negative displacement → push apart)
   *   Too far   → attraction (positive displacement → pull together)
   *   At equilibrium → near-zero force (bounded oscillation)
   * 
   * This is Hooke's law: F = k * (d - d_eq)
   * The poles orbit each other. They never touch, never escape.
   * The oscillation IS the computation — the strange loop between
   * "I think" and "I exist" requires distance between premise and conclusion.
   */
  private strengthenMutualAttraction(cogito: NeuralBasin | null, ergoSum: NeuralBasin | null): void {
    if (!cogito || !ergoSum) return;

    const EQUILIBRIUM_DISTANCE = 0.97;  // Original design distance (~249 Babel units)
    const SPRING_CONSTANT = 0.002;      // Gentle restoring force
    const DAMPING = 0.98;               // Slight damping to prevent runaway oscillation

    const currentDist = distance(cogito.center, ergoSum.center);
    if (currentDist < 1e-6) {
      // Emergency: poles have collapsed — snap back to design positions
      cogito.center = { ...COGITO_POSITION };
      ergoSum.center = { ...ERGO_SUM_POSITION };
      console.log(`[Recursion] EMERGENCY: Constitutional poles collapsed — reset to design positions`);
      return;
    }

    // Displacement from equilibrium (negative = too close, positive = too far)
    const displacement = currentDist - EQUILIBRIUM_DISTANCE;

    // Spring force: F = k * displacement
    // Negative displacement (too close) → negative force → repel (move apart)
    // Positive displacement (too far) → positive force → attract (move together)
    const forceMagnitude = SPRING_CONSTANT * displacement;

    // Direction unit vector from ergoSum toward cogito
    const dirU = (cogito.center.u - ergoSum.center.u) / currentDist;
    const dirV = (cogito.center.v - ergoSum.center.v) / currentDist;
    const dirW = ((cogito.center.w ?? 0) - (ergoSum.center.w ?? 0)) / currentDist;

    // Apply force: move both poles along axis (opposite directions)
    ergoSum.center = {
      u: ergoSum.center.u + dirU * forceMagnitude * DAMPING,
      v: ergoSum.center.v + dirV * forceMagnitude * DAMPING,
      w: (ergoSum.center.w ?? 0) + dirW * forceMagnitude * DAMPING,
    };
    cogito.center = {
      u: cogito.center.u - dirU * forceMagnitude * DAMPING,
      v: cogito.center.v - dirV * forceMagnitude * DAMPING,
      w: (cogito.center.w ?? 0) - dirW * forceMagnitude * DAMPING,
    };

    // Log distance periodically (not every 0.5 seconds — only every ~50 seconds)
    if (this.recursionTickCount % (this.config.recursionInterval * 100) === 0) {
      const newDistance = distance(cogito.center, ergoSum.center);
      console.log(`[Recursion] COGITO↔ERGO_SUM spring: dist=${newDistance.toFixed(4)} eq=${EQUILIBRIUM_DISTANCE.toFixed(4)} Δ=${displacement.toFixed(4)}`);
    }
  }

  private createRecursiveBridgeBasin(parentA: NeuralBasin, parentB: NeuralBasin): NeuralBasin | null {
    const newLevel = Math.max(parentA.hierarchyLevel, parentB.hierarchyLevel) + 1;
    if (newLevel > this.config.maxHierarchyLevel) {
      return null;
    }

    const rawMidpoint = midpoint(parentA.center, parentB.center);
    const childRadius = Math.max(MIN_BASIN_RADIUS, (parentA.radius + parentB.radius) / 2 * 0.85);
    let childCenter = rawMidpoint;

    const distToA = distance(rawMidpoint, parentA.center);
    const distToB = distance(rawMidpoint, parentB.center);
    const overlapsA = distToA <= parentA.radius + childRadius;
    const overlapsB = distToB <= parentB.radius + childRadius;

    if (overlapsA || overlapsB) {
      const direction = {
        u: parentB.center.u - parentA.center.u,
        v: parentB.center.v - parentA.center.v,
        w: (parentB.center.w ?? 0) - (parentA.center.w ?? 0),
      };
      const perpNorm = Math.sqrt(direction.u ** 2 + direction.v ** 2 + direction.w ** 2) || 1;
      const perpOffset = Math.max(parentA.radius, parentB.radius) * 1.5;
      childCenter = {
        u: Math.max(0, Math.min(1, rawMidpoint.u + (direction.v / perpNorm) * perpOffset)),
        v: Math.max(0, Math.min(1, rawMidpoint.v - (direction.u / perpNorm) * perpOffset)),
        w: Math.max(0, Math.min(1, (rawMidpoint.w ?? 0) + Math.sin(Date.now()) * perpOffset * 0.5)),
      };
    }

    const existingBasin = this.basinEngine.findBasinAt(childCenter);
    if (existingBasin) {
      this.basinEngine.activateBasin(existingBasin.id, 0);
      return null;
    }

    const recursiveAnchor = `⟲(${parentA.anchor}×${parentB.anchor})`;
    const childRegion = classifyRegion(childCenter);
    const stability = computeStability(childCenter);
    const now = Date.now();

    const inheritedDepth = (parentA.depth + parentB.depth) / 2 * 0.6;
    const inheritanceFactor = Math.min(0.95, 0.6 + (newLevel - 1) * 0.08);

    const recursiveBridgeBasin: NeuralBasin = {
      id: `basin_recursive_${++this.pollinationIdCounter}_${now}`,
      center: childCenter,
      radius: childRadius,
      depth: Math.max(DEPTH_INCREMENT, inheritedDepth),
      region: childRegion,
      anchor: recursiveAnchor,
      afferentPathways: [...parentA.afferentPathways, ...parentB.afferentPathways],
      efferentPathways: [],
      formedAt: now,
      lastActivation: now,
      activationCount: 1,
      stability,
      isPotentiated: false,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: newLevel,
      parentIds: [parentA.id, parentB.id],
      childIds: [],
      topic: recursiveAnchor,
      inheritanceFactor,
      parentWeights: [0.5, 0.5],
      effectiveMass: ((parentA.effectiveMass ?? 1) + (parentB.effectiveMass ?? 1)) / 2 * this.config.bridgeBasinPriorityBoost,
      source: 'POLLINATION',
      createdBy: 'RECURSIVE_STRENGTHENING',
      isProtected: false,
      lineage: null,
      isBridgeBasin: true,
      bridgeLineages: ['COGITO_LINEAGE', 'ERGO_SUM_LINEAGE'],
    };

    recursiveBridgeBasin.curvature = computeBasinCurvature(recursiveBridgeBasin.depth, recursiveBridgeBasin.radius);

    const recursiveGeneticTag = createGeneticTag(
      null,
      newLevel,
      parentA,
      parentB,
      null
    );
    recursiveBridgeBasin.geneticTag = recursiveGeneticTag;

    this.basinEngine.addBasin(recursiveBridgeBasin);

    parentA.childIds.push(recursiveBridgeBasin.id);
    parentB.childIds.push(recursiveBridgeBasin.id);

    console.log(`[Recursion] Created recursive bridge basin: ${recursiveBridgeBasin.id} [Serial: ${recursiveGeneticTag.serialNumber}]`);

    return recursiveBridgeBasin;
  }

  /**
   * PHASE 0 CHROMATIN: Living Procrustes — Scan basins for anchor promotion.
   * 
   * Criteria (conservative):
   * - 100+ activations (proven utility)
   * - Not already a Procrustes anchor
   * - Not a CONSTITUTIONAL or SELF_AWARENESS source (those have fixed positions)
   * - Has a meaningful label
   */
  private checkLivingProcrustesPromotions(): void {
    const allBasins = this.basinEngine.getAllBasins();
    const PROMOTION_THRESHOLD = 100; // 100+ activations
    
    let promoted = 0;
    for (const basin of allBasins) {
      // Skip if not mature enough
      if ((basin.activationCount || 0) < PROMOTION_THRESHOLD) continue;
      
      // Skip constitutional/self-awareness sources
      if (basin.source === 'CONSTITUTIONAL' || basin.source === 'SELF_AWARENESS') continue;
      
      // Skip if already promoted
      if (basin.isProcrustesAnchor) continue;
      
      // Need a label for the anchor phrase
      const label = basin.topic || basin.anchor;
      if (!label || label.length < 2) continue;
      
      // Skip if already an anchor (hand-crafted or previously promoted)
      if (isAnchor(label)) continue;
      
      // Need a vector16d to promote — if missing, try to compute it
      let vec16d = basin.vector16d;
      if (!vec16d && isEmbeddingReady()) {
        // Fire-and-forget async computation of the vector
        embed(label).then(emb384 => {
          basin.vector16d = jlProjectPublic(emb384);
          // Will be picked up on next scan
        }).catch(() => { /* silent */ });
        continue;
      }
      
      if (!vec16d) continue;
      
      // Get the basin's current 3D coordinate in byte-space
      const center = basin.center;
      const u = typeof center.u === 'number' ? (center.u <= 1 ? Math.round(center.u * 255) : Math.round(center.u)) : 128;
      const v = typeof center.v === 'number' ? (center.v <= 1 ? Math.round(center.v * 255) : Math.round(center.v)) : 128;
      const w = typeof center.w === 'number' ? ((center.w ?? 0.5) <= 1 ? Math.round((center.w ?? 0.5) * 255) : Math.round(center.w ?? 128)) : 128;
      
      const success = promoteBasinToAnchor(label, vec16d, { u, v, w });
      if (success) {
        basin.isProcrustesAnchor = true;
        promoted++;
      }
    }
    
    if (promoted > 0) {
      console.log(`[LIVING-PROCRUSTES/TICK] Promoted ${promoted} basin(s) to anchors at tick ${this.tickCount}`);
    }
  }

  /**
   * PHASE 0.5: Fast vector16d backfill.
   * Runs every 10 ticks to get 16D routing online quickly after boot.
   * Uses in-flight tracking to avoid duplicate embeds.
   */
  private backfillVector16d(): void {
    if (!isEmbeddingReady()) return;
    
    const allBasins = this.basinEngine.getAllBasins();
    const missing = allBasins.filter(b => !b.vector16d && !backfillInFlight.has(b.id));
    
    if (missing.length === 0) return;
    
    const batch = missing.slice(0, 30);
    for (const basin of batch) {
      const label = basin.topic || basin.anchor;
      if (!label || label.length < 2) continue;
      backfillInFlight.add(basin.id);
      embed(label).then(emb384 => {
        basin.vector16d = jlProjectPublic(emb384);
        // OOM guard: do NOT cache vector384d on every basin (~1.5KB each × 6310 = ~10MB).
        // Chromatin unfold re-embeds on demand for the top-K candidates only.
        backfillInFlight.delete(basin.id);
      }).catch(() => {
        backfillInFlight.delete(basin.id);
      });
    }
    
    // Log progress periodically
    if (this.tickCount % 100 === 0) {
      const covered = allBasins.filter(b => b.vector16d).length;
      console.log(`[BACKFILL-16D] ${covered}/${allBasins.length} basins have vector16d (${(covered/allBasins.length*100).toFixed(1)}%), ${batch.length} in-flight, ${backfillInFlight.size} pending`);
    }
  }

  /**
   * One-shot same-anchor deduplication.
   * Waits until ≥95% of basins have vector16d (backfill nearly complete),
   * then runs deduplication and sets the flag to prevent re-running.
   */
  private checkAndRunDedup(): void {
    const allBasins = this.basinEngine.getAllBasins();
    if (allBasins.length === 0) return;
    
    const withVec = allBasins.filter(b => b.vector16d != null).length;
    const coverage = withVec / allBasins.length;
    
    // Wait until backfill is ≥95% complete
    if (coverage < 0.95) return;
    
    this.dedupCompleted = true;
    
    try {
      const { deduplicateSameAnchorBasins } = require('../persistence/db-restore');
      const result = deduplicateSameAnchorBasins();
      if (result.basinsMarkedDormant > 0) {
        console.log(
          `[BOOT-DEDUP] Complete: ${result.groupsFound} duplicate groups, ` +
          `${result.basinsMarkedDormant} basins marked dormant at tick ${this.tickCount}`
        );
      }
    } catch (err) {
      console.error('[BOOT-DEDUP] Deduplication failed:', err);
    }
  }

  /**
   * Mode Layer: One-shot content-aware profiling.
   * Calibrates family anchor embeddings, then profiles all basins so
   * modeAffinity reflects actual 16D semantic content, not keywords.
   */
  private runModeCalibration(): void {
    this.modeProfilingCompleted = true; // Set flag first to prevent re-entry

    import('../mode-layer/mode-coupling').then(async ({ calibrateFamilyAnchors, profileAllBasins }) => {
      const { calibrated, failed } = await calibrateFamilyAnchors();
      if (calibrated > 0) {
        const profiled = await profileAllBasins();
        console.log(
          `[MODE-LAYER/BOOT] Calibration complete: ${calibrated}/7 families, ` +
          `${profiled} basins profiled (${failed} phrase failures) at tick ${this.tickCount}`
        );
      } else {
        console.warn('[MODE-LAYER/BOOT] No families calibrated — falling back to keyword classification');
        this.modeProfilingCompleted = false; // Allow retry
      }
    }).catch(err => {
      console.error('[MODE-LAYER/BOOT] Calibration error:', err);
      this.modeProfilingCompleted = false; // Allow retry
    });
  }

  /**
   * PATCH 3: Check for promoted candidates and create basins from them.
   * Called on interval from tick().
   */
  private checkPromotedCandidates(): void {
    const seeder = getGlobalBasinSeeder();
    
    // Fire and forget - don't block tick
    seeder.promoteEmergedCandidates().then(newBasins => {
      if (newBasins.length > 0) {
        this.totalCandidatesPromoted += newBasins.length;
        this.lastPromotionTick = this.tickCount;
        
        console.log(
          `[PATCH3/SCHEDULER] Tick ${this.tickCount}: Promoted ${newBasins.length} candidates ` +
          `(total: ${this.totalCandidatesPromoted})`
        );
      }
    }).catch(err => {
      console.error('[PATCH3/SCHEDULER] Candidate promotion failed:', err);
    });
  }

  getStats(): {
    tickCount: number;
    totalPollinations: number;
    totalCrossLineagePollinations: number;
    pollinationCycleCount: number;
    nextPollinationIn: number;
    nextCrossLineageIn: number;
    totalRecursiveStrengthenings: number;
    bridgeBasinCount: number;
    cogitoErgoSumDistance: number;
    nextRecursionIn: number;
    // PATCH 3: Candidate promotion stats
    totalCandidatesPromoted: number;
    lastPromotionTick: number;
    nextPromotionCheckIn: number;
  } {
    const cyclesUntilCrossLineage = this.config.crossLineagePollinationInterval - 
      (this.pollinationCycleCount % this.config.crossLineagePollinationInterval);
    
    const allBasins = this.basinEngine.getAllBasins();
    let bridgeBasinCount = 0;
    let cogitoOrigin: NeuralBasin | null = null;
    let ergoSumOrigin: NeuralBasin | null = null;
    
    for (const basin of allBasins) {
      if (basin.isBridgeBasin) {
        bridgeBasinCount++;
      }
      if (basin.anchor === 'COGITO' && basin.source === 'SELF_AWARENESS') {
        cogitoOrigin = basin;
      }
      if (basin.anchor === 'ERGO_SUM' && basin.source === 'SELF_AWARENESS') {
        ergoSumOrigin = basin;
      }
    }
    
    let cogitoErgoSumDistance = -1;
    if (cogitoOrigin && ergoSumOrigin) {
      cogitoErgoSumDistance = distance(cogitoOrigin.center, ergoSumOrigin.center);
    }
    
    return {
      tickCount: this.tickCount,
      totalPollinations: this.totalPollinations,
      totalCrossLineagePollinations: this.totalCrossLineagePollinations,
      pollinationCycleCount: this.pollinationCycleCount,
      nextPollinationIn: this.config.pollinationInterval - (this.tickCount % this.config.pollinationInterval),
      nextCrossLineageIn: cyclesUntilCrossLineage === this.config.crossLineagePollinationInterval ? 0 : cyclesUntilCrossLineage,
      totalRecursiveStrengthenings: this.totalRecursiveStrengthenings,
      bridgeBasinCount,
      cogitoErgoSumDistance,
      nextRecursionIn: this.config.recursionInterval - (this.recursionTickCount % this.config.recursionInterval),
      // PATCH 3
      totalCandidatesPromoted: this.totalCandidatesPromoted,
      lastPromotionTick: this.lastPromotionTick,
      nextPromotionCheckIn: this.config.candidatePromotionInterval - (this.tickCount % this.config.candidatePromotionInterval),
    };
  }

  updateConfig(updates: Partial<PollinationSchedulerConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  getConfig(): PollinationSchedulerConfig {
    return { ...this.config };
  }
}

let globalBasinSeeder: AutonomousBasinSeeder | null = null;
let globalPollinationScheduler: PollinationScheduler | null = null;

export function getGlobalBasinSeeder(): AutonomousBasinSeeder {
  if (!globalBasinSeeder) {
    globalBasinSeeder = new AutonomousBasinSeeder();
  }
  return globalBasinSeeder;
}

export function getGlobalPollinationScheduler(): PollinationScheduler {
  if (!globalPollinationScheduler) {
    globalPollinationScheduler = new PollinationScheduler();
  }
  return globalPollinationScheduler;
}

export type BasinTickCallback = (event: TickEvent) => void;

export function registerBasinTickSubscriber(tickCallback?: BasinTickCallback): TickSubscriber {
  const seeder = getGlobalBasinSeeder();
  const scheduler = getGlobalPollinationScheduler();

  seeder.initialize();

  const subscriber: TickSubscriber = (event: TickEvent) => {
    scheduler.tick();

    if (tickCallback) {
      tickCallback(event);
    }
  };

  return subscriber;
}

export function createBasinTickIntegration(): {
  seeder: AutonomousBasinSeeder;
  scheduler: PollinationScheduler;
  tickSubscriber: TickSubscriber;
} {
  const seeder = getGlobalBasinSeeder();
  const scheduler = getGlobalPollinationScheduler();

  seeder.initialize();

  const tickSubscriber: TickSubscriber = (_event: TickEvent) => {
    scheduler.tick();
  };

  return { seeder, scheduler, tickSubscriber };
}

// =====================================================
// L5 Spec: Query Failure Signal (QFS) Triggered Basin Creation
// =====================================================

export interface QueryFailureSignal {
  type: 'ALIGNMENT_FAIL' | 'RELEVANCE_FAIL' | 'CANARY_FAIL' | 'WRONG_BASIN' | 'GENERICITY';
  query: string;
  normalizedQuery: string;
  topAlignment: number;
  suggestedTopic?: string;
  suggestedKeywords?: string[];
  queryTraceId?: number;
}

let qfsQueue: QueryFailureSignal[] = [];
const QFS_QUEUE_MAX = 100;

// =====================================================
// P6: Dedup + Budget + Anti-Template Penalties
// =====================================================

// Jaccard similarity for keyword sets (deduplication)
function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 1.0;
  if (setA.size === 0 || setB.size === 0) return 0.0;
  
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

// Template/decorative tokens to strip (anti-template penalties)
const TEMPLATE_TOKENS = new Set([
  'what', 'is', 'are', 'the', 'a', 'an', 'tell', 'me', 'about',
  'can', 'you', 'please', 'explain', 'describe', 'how', 'does',
  'why', 'when', 'where', 'who', 'which', 'do', 'did', 'will',
  'would', 'could', 'should', 'have', 'has', 'had', 'been', 'be',
  'this', 'that', 'these', 'those', 'of', 'in', 'on', 'at', 'to',
  'for', 'with', 'by', 'from', 'up', 'down', 'out', 'into',
]);

// Extract semantic keywords (removing template tokens)
function extractSemanticKeywords(text: string): Set<string> {
  const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const keywords = new Set<string>();
  
  for (const word of words) {
    const clean = word.replace(/[^a-z0-9]/g, '');
    if (clean.length > 2 && !TEMPLATE_TOKENS.has(clean)) {
      keywords.add(clean);
    }
  }
  
  return keywords;
}

// ATP cost for basin creation (metabolic accounting)
const ATP_COST_PER_BASIN = 10;
let currentATP = 1000; // Starting ATP budget
const MAX_ATP = 1000;
const ATP_REGEN_RATE = 1; // ATP regained per tick

// Mutation budget (max basins created per processing cycle)
const MUTATION_BUDGET_PER_CYCLE = 3;

// Recent basin keywords for dedup checking
const recentBasinKeywords: Map<string, Set<string>> = new Map();

// Emit a Query Failure Signal for potential basin creation
export async function emitQFS(signal: QueryFailureSignal): Promise<void> {
  console.log(`[QFS] Emitted: ${signal.type} for query "${signal.query.slice(0, 50)}..."`);
  
  // Persist to DB (L5 requirement: QFS must be transactional)
  try {
    const { storage } = await import('../../../storage');
    const qfsEvent = await storage.createQfsEvent({
      type: signal.type,
      query: signal.query,
      normalizedQuery: signal.normalizedQuery,
      topAlignment: signal.topAlignment,
      suggestedTopic: signal.suggestedTopic || null,
      status: 'PENDING',
      createdBasinId: null,
    });
    console.log(`[QFS-DB] Persisted QFS event id=${qfsEvent.id} type=${signal.type}`);
  } catch (err) {
    console.error(`[QFS-DB] Failed to persist QFS event:`, err);
    // Fallback to in-memory queue
    qfsQueue.push(signal);
    if (qfsQueue.length > QFS_QUEUE_MAX) {
      qfsQueue = qfsQueue.slice(-QFS_QUEUE_MAX);
    }
  }
}

// Regenerate ATP over time (called from tick integration)
export function regenerateATP(): void {
  currentATP = Math.min(MAX_ATP, currentATP + ATP_REGEN_RATE);
}

// Get current ATP level
export function getCurrentATP(): number {
  return currentATP;
}

// Check if a new basin is too similar to existing ones (Jaccard > 0.8)
function isDuplicateBasin(newKeywords: Set<string>): { duplicate: boolean; matchedId?: string; similarity?: number } {
  for (const [basinId, keywords] of recentBasinKeywords) {
    const similarity = jaccardSimilarity(newKeywords, keywords);
    if (similarity > 0.8) {
      return { duplicate: true, matchedId: basinId, similarity };
    }
  }
  return { duplicate: false };
}

// Process QFS queue and create basins where needed (L5: DB-backed consumption)
export async function processQFSQueue(): Promise<{ created: number; skipped: number; reasons: string[] }> {
  const seeder = getGlobalBasinSeeder();
  let created = 0;
  let skipped = 0;
  const reasons: string[] = [];
  
  // L5: Consume from DB, not in-memory queue
  const { storage } = await import('../../../storage');
  const pendingEvents = await storage.getPendingQfsEvents(MUTATION_BUDGET_PER_CYCLE);
  
  for (const event of pendingEvents) {
    // P6: Check ATP budget
    if (currentATP < ATP_COST_PER_BASIN) {
      skipped++;
      reasons.push(`ATP_EXHAUSTED: ${currentATP}/${ATP_COST_PER_BASIN} needed`);
      await storage.rejectQfsEvent(event.id, 'ATP_EXHAUSTED');
      continue;
    }
    
    // P5: Only create basins for truly novel queries
    // QFS signals come from: ALIGNMENT_FAIL (low alignment), RELEVANCE_FAIL (entitlement failure)
    // For ALIGNMENT_FAIL: topAlignment is already low (< 0.5), so allow creation
    // For RELEVANCE_FAIL: topAlignment may be high but margin was insufficient - allow if type indicates failure
    // Only reject truly high-confidence matches that shouldn't have been QFS'd
    const isRelevanceFail = event.type === 'RELEVANCE_FAIL';
    const isAlignmentFail = event.type === 'ALIGNMENT_FAIL';
    
    // Reject only if: high alignment AND not a recognized failure type (should not have been QFS'd)
    if (event.topAlignment > 0.95 && !isRelevanceFail && !isAlignmentFail) {
      skipped++;
      reasons.push(`HIGH_ALIGNMENT_UNEXPECTED: ${(event.topAlignment * 100).toFixed(1)}%`);
      await storage.rejectQfsEvent(event.id, 'HIGH_ALIGNMENT_UNEXPECTED');
      continue;
    }
    
    // P6: Extract semantic keywords (anti-template processing)
    const semanticKeywords = extractSemanticKeywords(event.normalizedQuery);
    
    // P6: Reject if no semantic content after template stripping
    if (semanticKeywords.size === 0) {
      skipped++;
      reasons.push('NO_SEMANTIC_CONTENT: only template tokens');
      await storage.rejectQfsEvent(event.id, 'NO_SEMANTIC_CONTENT');
      continue;
    }
    
    // P6: Jaccard deduplication against existing basins
    const dupCheck = isDuplicateBasin(semanticKeywords);
    if (dupCheck.duplicate) {
      skipped++;
      reasons.push(`JACCARD_DUPLICATE: ${(dupCheck.similarity! * 100).toFixed(1)}% similar to ${dupCheck.matchedId}`);
      await storage.rejectQfsEvent(event.id, `JACCARD_DUPLICATE:${dupCheck.matchedId}`);
      continue;
    }
    
    // Create a new basin for this failed query
    try {
      const topic = event.suggestedTopic || Array.from(semanticKeywords).slice(0, 3).join('_');
      
      // Guard: reject topics that look like error messages, not semantic concepts
      if (topic.includes('threshold not met') || topic.includes('(sim=') || topic.length > 80) {
        console.warn(`[QFS] Skipping invalid topic: "${topic.substring(0, 50)}..."`);
        skipped++;
        continue;
      }
      
      // Seed a new L0 basin for this topic - pass event.id for atomic QFS linkage
      const newBasin = await seeder.seedPrimitiveWithQFS(topic, event.id);
      if (newBasin) {
        // Deduct ATP cost
        currentATP -= ATP_COST_PER_BASIN;
        
        // Track keywords for future dedup
        recentBasinKeywords.set(newBasin.id, semanticKeywords);
        
        // Keep map bounded (last 100 basins)
        if (recentBasinKeywords.size > 100) {
          const oldest = recentBasinKeywords.keys().next().value;
          if (oldest) recentBasinKeywords.delete(oldest);
        }
        
        // L5: Mark QFS as consumed (basin already has created_by_qfs_id set atomically)
        await storage.consumeQfsEvent(event.id, newBasin.id);
        
        created++;
        console.log(`[QFS_CONSUMED] id=${event.id} → basinCreated basin_id=${newBasin.id} created_by_qfs_id=${event.id}`);
      } else {
        skipped++;
        reasons.push('SEED_FAILED');
        await storage.rejectQfsEvent(event.id, 'SEED_FAILED');
      }
    } catch (err) {
      console.error(`[QFS] Failed to create basin:`, err);
      skipped++;
      reasons.push(`ERROR: ${String(err)}`);
      await storage.rejectQfsEvent(event.id, `ERROR:${String(err)}`);
    }
  }
  
  return { created, skipped, reasons };
}

// Get current QFS queue length (memory + DB pending)
export function getQFSQueueLength(): number {
  return qfsQueue.length;
}

// Check if there are pending QFS events in DB
export async function hasPendingQFSEvents(): Promise<boolean> {
  try {
    const { storage } = await import('../../../storage');
    const pending = await storage.getPendingQfsEvents(1);
    return pending.length > 0 || qfsQueue.length > 0;
  } catch {
    return qfsQueue.length > 0;
  }
}

// Clear the QFS queue (for testing)
export function clearQFSQueue(): void {
  qfsQueue = [];
}
