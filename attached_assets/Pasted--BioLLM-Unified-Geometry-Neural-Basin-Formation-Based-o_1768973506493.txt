/**
 * BioLLM Unified Geometry — Neural Basin Formation
 * 
 * Based on D-LMBmap: "A fully automated deep-learning pipeline for 
 * whole-brain profiling of neural circuitry"
 * (Li et al., Nature Methods, 2023)
 * 
 * KEY PRINCIPLES FROM D-LMBmap:
 * 
 * 1. AXON SEGMENTATION — Pathways are segmented from noise/artifacts
 *    → In BioLLM: Successful navigation traces are segmented from failures
 * 
 * 2. BRAIN REGION SEGMENTATION — Major regions identified (CTX, CP, HPF, BS, CB, CBX)
 *    → In BioLLM: Semantic regions (Constitutional articles, operational domains)
 * 
 * 3. STYLE TRANSFER — Cross-modality registration through appearance normalization
 *    → In BioLLM: Input normalization to Babel coordinate space
 * 
 * 4. MULTI-CONSTRAINT REGISTRATION — Multiple scales and constraints for alignment
 *    → In BioLLM: Multi-scale basin formation (micro, meso, macro)
 * 
 * 5. 3D CUBE ANNOTATION — 150×150×150 voxel cubes for training
 *    → In BioLLM: Semantic cubes in manifold space for basin seeding
 * 
 * The D-LMBmap insight: You don't manually trace every axon.
 * You SEED examples, AUGMENT them, and let the network LEARN the patterns.
 * 
 * Similarly, BioLLM doesn't manually define every basin.
 * Successful navigations SEED basins, repetition DEEPENS them,
 * and the topology EMERGES from experience.
 */

import {
  ManifoldCoordinate,
  TangentVector,
} from '../types';

import { coord, distance, magnitude, subCoord } from '../manifold/vector-math';
import { 
  ProteinExpressionEngine, 
  NeuralPathway,
  Protein,
} from './protein-engine';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES — Based on D-LMBmap Brain Region Segmentation
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Semantic brain regions — analogous to D-LMBmap's CTX, CP, HPF, BS, CB, CBX
 */
export type SemanticRegion = 
  | 'CONSTITUTIONAL'   // CTX analog — highest-level governance
  | 'OPERATIONAL'      // CP analog — action/execution
  | 'EPISODIC'         // HPF analog — memory/hippocampal
  | 'REFLEXIVE'        // BS analog — brainstem/automatic
  | 'CREATIVE'         // CB analog — cerebellar/exploration
  | 'REGULATORY';      // CBX analog — regulatory/homeostatic

/**
 * A neural basin — attractor region in semantic space.
 * 
 * From D-LMBmap: "Regions near the ventricular system are susceptible 
 * to distortion, whereas areas close to the surface are vulnerable 
 * to damage during tissue preparation."
 * 
 * Similarly, basins near constitutional center are more stable,
 * while peripheral basins are more volatile.
 */
export interface NeuralBasin {
  /** Unique identifier */
  id: string;
  
  /** Center coordinate of the basin */
  center: ManifoldCoordinate;
  
  /** Radius of attraction */
  radius: number;
  
  /** Depth of the basin (0-1, deeper = stronger attractor) */
  depth: number;
  
  /** Semantic region this basin belongs to */
  region: SemanticRegion;
  
  /** Associated anchor/concept */
  anchor: string;
  
  /** Pathways that feed INTO this basin */
  afferentPathways: string[];
  
  /** Pathways that lead OUT of this basin */
  efferentPathways: string[];
  
  /** Formation timestamp */
  formedAt: number;
  
  /** Last activation timestamp */
  lastActivation: number;
  
  /** Total activation count */
  activationCount: number;
  
  /** Stability score (0-1) — based on distance from constitutional center */
  stability: number;
  
  /** Is this basin potentiated (LTP)? */
  isPotentiated: boolean;
  
  /** Is this basin depressed (LTD)? */
  isDepressed: boolean;
  
  /** Curvature at basin center (negative = attractive) */
  curvature: number;
}

/**
 * Basin seed — analogous to D-LMBmap's 3D training cubes.
 * 
 * "D-LMBmap asks users to select small 3D cubes (150×150×150 voxels) 
 * containing predominantly artifacts or axons from the whole brain."
 * 
 * We seed basins from successful navigation endpoints.
 */
export interface BasinSeed {
  coordinate: ManifoldCoordinate;
  anchor: string;
  region: SemanticRegion;
  pathwayIds: string[];
  proteinIds: string[];
  timestamp: number;
}

/**
 * Style-transferred coordinate — normalized to canonical Babel space.
 * 
 * From D-LMBmap: "The resulting style-transferred brain retains the 
 * shape and boundaries of the input LSFM brain at the voxel level 
 * but adopts the texture, color and appearance of the Allen atlas."
 */
export interface NormalizedCoordinate {
  original: ManifoldCoordinate;
  normalized: ManifoldCoordinate;
  region: SemanticRegion;
  confidence: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS — Based on D-LMBmap Parameters
// ═══════════════════════════════════════════════════════════════════════════

/** Basin formation threshold (successful navigations needed) */
const BASIN_FORMATION_THRESHOLD = 3;

/** Basin potentiation threshold */
const BASIN_LTP_THRESHOLD = 10;

/** Basin depression threshold (inactivity in ms) */
const BASIN_LTD_THRESHOLD = 30 * 60 * 1000; // 30 minutes

/** Minimum basin radius */
const MIN_BASIN_RADIUS = 0.05;

/** Maximum basin radius */
const MAX_BASIN_RADIUS = 0.3;

/** Basin depth increment per activation */
const DEPTH_INCREMENT = 0.05;

/** Maximum basin depth */
const MAX_BASIN_DEPTH = 1.0;

/** Basin decay rate per tick */
const BASIN_DECAY_RATE = 0.0001;

/** Constitutional center stability bonus */
const CONSTITUTIONAL_STABILITY_BONUS = 0.3;

/** Maximum basins per region */
const MAX_BASINS_PER_REGION = 20;

/** Semantic cube size (analogous to D-LMBmap's 150×150×150) */
const SEMANTIC_CUBE_SIZE = 0.1;

// ═══════════════════════════════════════════════════════════════════════════
// REGION MAPPING — Based on D-LMBmap's 6 Major Brain Regions
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Region centers in manifold space.
 * 
 * These are analogous to D-LMBmap's major brain region coordinates.
 */
const REGION_CENTERS: Record<SemanticRegion, ManifoldCoordinate> = {
  CONSTITUTIONAL: coord(0.5, 0.5, 0.5),   // Center — highest stability
  OPERATIONAL: coord(0.5, 0.7, 0.5),      // Action region
  EPISODIC: coord(0.3, 0.5, 0.5),         // Memory region
  REFLEXIVE: coord(0.5, 0.3, 0.5),        // Automatic region
  CREATIVE: coord(0.7, 0.5, 0.7),         // Exploration region
  REGULATORY: coord(0.5, 0.5, 0.3),       // Homeostatic region
};

/**
 * Determine semantic region from coordinate.
 * 
 * From D-LMBmap: "Six major brain regions were selected as default 
 * settings for segmentation: CTX, CP, HPF, BS, CB, CBX."
 */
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

/**
 * Compute stability based on distance from constitutional center.
 * 
 * From D-LMBmap: "Regions near the ventricular system are susceptible 
 * to distortion."
 * 
 * In BioLLM: Regions near constitutional center are more stable.
 */
export function computeStability(coord: ManifoldCoordinate): number {
  const distFromCenter = distance(coord, REGION_CENTERS.CONSTITUTIONAL);
  // Stability decreases with distance from center
  const baseStability = Math.max(0, 1 - distFromCenter * 1.5);
  return Math.min(1.0, baseStability + CONSTITUTIONAL_STABILITY_BONUS * (1 - distFromCenter));
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLE TRANSFER — Coordinate Normalization
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Normalize coordinate to canonical Babel space.
 * 
 * From D-LMBmap: "To mitigate the variability of brain samples across 
 * different batches and modalities, we developed a style-transfer solution."
 * 
 * This normalizes raw activation patterns to canonical manifold coordinates.
 */
export function normalizeCoordinate(
  original: ManifoldCoordinate,
  activationPattern: number[] = []
): NormalizedCoordinate {
  // Apply region-aware normalization
  const region = classifyRegion(original);
  const regionCenter = REGION_CENTERS[region];
  
  // Compute offset from region center
  const offset = subCoord(original, regionCenter);
  
  // Normalize within region bounds (soft constraint)
  const maxOffset = 0.3;
  const normalizedOffset = {
    u: Math.max(-maxOffset, Math.min(maxOffset, offset.u)),
    v: Math.max(-maxOffset, Math.min(maxOffset, offset.v)),
    w: Math.max(-maxOffset, Math.min(maxOffset, offset.w)),
  };
  
  // Compute normalized coordinate
  const normalized: ManifoldCoordinate = {
    u: regionCenter.u + normalizedOffset.u,
    v: regionCenter.v + normalizedOffset.v,
    w: regionCenter.w + normalizedOffset.w,
  };
  
  // Confidence based on how much normalization was needed
  const normalizationMagnitude = distance(original, normalized);
  const confidence = Math.max(0, 1 - normalizationMagnitude * 2);
  
  return {
    original,
    normalized,
    region,
    confidence,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// NEURAL BASIN FORMATION ENGINE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Neural Basin Formation Engine interface.
 */
export interface BasinFormationEngine {
  // ─────────────────────────────────────────────────────────────────────────
  // Basin Seeding (analogous to D-LMBmap's 3D cube selection)
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Seed a potential basin from successful navigation */
  seedBasin(seed: BasinSeed): void;
  
  /** Process seeds and form basins when threshold met */
  processSeedsToBasins(): NeuralBasin[];
  
  // ─────────────────────────────────────────────────────────────────────────
  // Basin Query & Activation
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Find basin at coordinate (if any) */
  findBasinAt(coord: ManifoldCoordinate): NeuralBasin | null;
  
  /** Find nearest basin to coordinate */
  findNearestBasin(coord: ManifoldCoordinate): { basin: NeuralBasin; distance: number } | null;
  
  /** Activate a basin (deepen it, update timestamps) */
  activateBasin(basinId: string): void;
  
  /** Get all basins in a region */
  getBasinsInRegion(region: SemanticRegion): NeuralBasin[];
  
  /** Get all basins */
  getAllBasins(): NeuralBasin[];
  
  // ─────────────────────────────────────────────────────────────────────────
  // Basin Dynamics
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Run decay tick (shallow basins fade, deep basins persist) */
  decayTick(dt: number): string[]; // Returns IDs of removed basins
  
  /** Potentiate a basin (LTP) */
  potentiateBasin(basinId: string): void;
  
  /** Depress a basin (LTD) */
  depressBasin(basinId: string): void;
  
  /** Merge nearby basins into larger attractor */
  mergeBasins(basinId1: string, basinId2: string): NeuralBasin | null;
  
  // ─────────────────────────────────────────────────────────────────────────
  // Connectivity (Afferent/Efferent Pathways)
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Link pathway to basin */
  linkPathwayToBasin(pathwayId: string, basinId: string, direction: 'afferent' | 'efferent'): void;
  
  /** Get pathways connected to basin */
  getConnectedPathways(basinId: string): { afferent: string[]; efferent: string[] };
  
  // ─────────────────────────────────────────────────────────────────────────
  // Statistics
  // ─────────────────────────────────────────────────────────────────────────
  
  /** Get formation statistics */
  getStats(): BasinStats;
}

/**
 * Basin formation statistics.
 */
export interface BasinStats {
  totalBasins: number;
  potentiatedBasins: number;
  depressedBasins: number;
  basinsByRegion: Record<SemanticRegion, number>;
  averageDepth: number;
  averageStability: number;
  pendingSeeds: number;
  totalActivations: number;
}

/**
 * Create the Neural Basin Formation Engine.
 */
export function createBasinFormationEngine(): BasinFormationEngine {
  // Basin storage
  const basins: Map<string, NeuralBasin> = new Map();
  
  // Seed accumulator — seeds at same location accumulate
  const seedAccumulator: Map<string, BasinSeed[]> = new Map();
  
  // Statistics
  let totalActivations = 0;
  let basinCounter = 0;
  
  // ─────────────────────────────────────────────────────────────────────────
  // Helper Functions
  // ─────────────────────────────────────────────────────────────────────────
  
  function coordKey(c: ManifoldCoordinate): string {
    // Quantize to semantic cube size
    const qu = Math.floor(c.u / SEMANTIC_CUBE_SIZE) * SEMANTIC_CUBE_SIZE;
    const qv = Math.floor(c.v / SEMANTIC_CUBE_SIZE) * SEMANTIC_CUBE_SIZE;
    const qw = Math.floor(c.w / SEMANTIC_CUBE_SIZE) * SEMANTIC_CUBE_SIZE;
    return `${qu.toFixed(2)},${qv.toFixed(2)},${qw.toFixed(2)}`;
  }
  
  function generateBasinId(): string {
    return `basin_${++basinCounter}_${Date.now()}`;
  }
  
  function computeCurvature(depth: number, stability: number): number {
    // Negative curvature = attractive
    // Deeper, more stable basins have more negative curvature
    return -depth * stability;
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // Engine Implementation
  // ─────────────────────────────────────────────────────────────────────────
  
  return {
    seedBasin(seed: BasinSeed): void {
      const key = coordKey(seed.coordinate);
      
      if (!seedAccumulator.has(key)) {
        seedAccumulator.set(key, []);
      }
      
      seedAccumulator.get(key)!.push(seed);
    },
    
    processSeedsToBasins(): NeuralBasin[] {
      const newBasins: NeuralBasin[] = [];
      const toRemove: string[] = [];
      
      for (const [key, seeds] of seedAccumulator) {
        if (seeds.length >= BASIN_FORMATION_THRESHOLD) {
          // Form a basin from accumulated seeds
          const firstSeed = seeds[0];
          const region = classifyRegion(firstSeed.coordinate);
          
          // Check region capacity
          const regionBasins = this.getBasinsInRegion(region);
          if (regionBasins.length >= MAX_BASINS_PER_REGION) {
            // Find weakest basin to potentially replace
            const weakest = regionBasins.reduce((a, b) => 
              a.depth < b.depth ? a : b
            );
            if (weakest.depth < 0.3) {
              basins.delete(weakest.id);
            } else {
              continue; // Region full, skip
            }
          }
          
          // Compute basin center as average of all seed coordinates
          const center: ManifoldCoordinate = {
            u: seeds.reduce((sum, s) => sum + s.coordinate.u, 0) / seeds.length,
            v: seeds.reduce((sum, s) => sum + s.coordinate.v, 0) / seeds.length,
            w: seeds.reduce((sum, s) => sum + s.coordinate.w, 0) / seeds.length,
          };
          
          const stability = computeStability(center);
          const initialDepth = DEPTH_INCREMENT * seeds.length;
          
          // Collect all pathways and proteins from seeds
          const allPathways = [...new Set(seeds.flatMap(s => s.pathwayIds))];
          
          const basin: NeuralBasin = {
            id: generateBasinId(),
            center,
            radius: MIN_BASIN_RADIUS + (initialDepth * 0.1),
            depth: Math.min(MAX_BASIN_DEPTH, initialDepth),
            region,
            anchor: firstSeed.anchor,
            afferentPathways: allPathways,
            efferentPathways: [],
            formedAt: Date.now(),
            lastActivation: Date.now(),
            activationCount: seeds.length,
            stability,
            isPotentiated: false,
            isDepressed: false,
            curvature: computeCurvature(initialDepth, stability),
          };
          
          basins.set(basin.id, basin);
          newBasins.push(basin);
          toRemove.push(key);
        }
      }
      
      // Clear processed seeds
      for (const key of toRemove) {
        seedAccumulator.delete(key);
      }
      
      return newBasins;
    },
    
    findBasinAt(coord: ManifoldCoordinate): NeuralBasin | null {
      for (const basin of basins.values()) {
        const dist = distance(coord, basin.center);
        if (dist <= basin.radius) {
          return basin;
        }
      }
      return null;
    },
    
    findNearestBasin(coord: ManifoldCoordinate): { basin: NeuralBasin; distance: number } | null {
      let nearest: NeuralBasin | null = null;
      let nearestDist = Infinity;
      
      for (const basin of basins.values()) {
        const dist = distance(coord, basin.center);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = basin;
        }
      }
      
      return nearest ? { basin: nearest, distance: nearestDist } : null;
    },
    
    activateBasin(basinId: string): void {
      const basin = basins.get(basinId);
      if (!basin) return;
      
      basin.activationCount++;
      basin.lastActivation = Date.now();
      basin.depth = Math.min(MAX_BASIN_DEPTH, basin.depth + DEPTH_INCREMENT);
      basin.radius = Math.min(MAX_BASIN_RADIUS, basin.radius + 0.005);
      basin.curvature = computeCurvature(basin.depth, basin.stability);
      basin.isDepressed = false;
      
      totalActivations++;
      
      // Check for LTP
      if (basin.activationCount >= BASIN_LTP_THRESHOLD && !basin.isPotentiated) {
        this.potentiateBasin(basinId);
      }
    },
    
    getBasinsInRegion(region: SemanticRegion): NeuralBasin[] {
      return Array.from(basins.values()).filter(b => b.region === region);
    },
    
    getAllBasins(): NeuralBasin[] {
      return Array.from(basins.values());
    },
    
    decayTick(dt: number): string[] {
      const removed: string[] = [];
      const now = Date.now();
      
      for (const [id, basin] of basins) {
        // Check for LTD due to inactivity
        const inactiveTime = now - basin.lastActivation;
        if (inactiveTime > BASIN_LTD_THRESHOLD && !basin.isDepressed) {
          this.depressBasin(id);
        }
        
        // Decay depth (slower for potentiated, faster for depressed)
        let decayRate = BASIN_DECAY_RATE;
        if (basin.isPotentiated) decayRate *= 0.1; // 10x slower
        if (basin.isDepressed) decayRate *= 3; // 3x faster
        
        // Stability reduces decay
        decayRate *= (1 - basin.stability * 0.5);
        
        basin.depth = Math.max(0, basin.depth - decayRate * dt);
        basin.curvature = computeCurvature(basin.depth, basin.stability);
        
        // Remove if depth reaches zero
        if (basin.depth <= 0) {
          basins.delete(id);
          removed.push(id);
        }
      }
      
      return removed;
    },
    
    potentiateBasin(basinId: string): void {
      const basin = basins.get(basinId);
      if (!basin) return;
      
      basin.isPotentiated = true;
      basin.isDepressed = false;
      basin.depth = Math.min(MAX_BASIN_DEPTH, basin.depth * 1.5);
      basin.radius = Math.min(MAX_BASIN_RADIUS, basin.radius * 1.2);
      basin.curvature = computeCurvature(basin.depth, basin.stability);
    },
    
    depressBasin(basinId: string): void {
      const basin = basins.get(basinId);
      if (!basin) return;
      
      basin.isDepressed = true;
      basin.isPotentiated = false;
      basin.depth *= 0.7;
      basin.radius *= 0.9;
      basin.curvature = computeCurvature(basin.depth, basin.stability);
    },
    
    mergeBasins(basinId1: string, basinId2: string): NeuralBasin | null {
      const basin1 = basins.get(basinId1);
      const basin2 = basins.get(basinId2);
      if (!basin1 || !basin2) return null;
      
      // Compute merged center (weighted by depth)
      const totalDepth = basin1.depth + basin2.depth;
      const mergedCenter: ManifoldCoordinate = {
        u: (basin1.center.u * basin1.depth + basin2.center.u * basin2.depth) / totalDepth,
        v: (basin1.center.v * basin1.depth + basin2.center.v * basin2.depth) / totalDepth,
        w: (basin1.center.w * basin1.depth + basin2.center.w * basin2.depth) / totalDepth,
      };
      
      // Merge properties
      const merged: NeuralBasin = {
        id: generateBasinId(),
        center: mergedCenter,
        radius: Math.min(MAX_BASIN_RADIUS, Math.max(basin1.radius, basin2.radius) * 1.2),
        depth: Math.min(MAX_BASIN_DEPTH, (basin1.depth + basin2.depth) * 0.8),
        region: classifyRegion(mergedCenter),
        anchor: basin1.depth > basin2.depth ? basin1.anchor : basin2.anchor,
        afferentPathways: [...new Set([...basin1.afferentPathways, ...basin2.afferentPathways])],
        efferentPathways: [...new Set([...basin1.efferentPathways, ...basin2.efferentPathways])],
        formedAt: Date.now(),
        lastActivation: Date.now(),
        activationCount: basin1.activationCount + basin2.activationCount,
        stability: computeStability(mergedCenter),
        isPotentiated: basin1.isPotentiated || basin2.isPotentiated,
        isDepressed: false,
        curvature: 0, // Will be computed
      };
      
      merged.curvature = computeCurvature(merged.depth, merged.stability);
      
      // Remove old basins, add merged
      basins.delete(basinId1);
      basins.delete(basinId2);
      basins.set(merged.id, merged);
      
      return merged;
    },
    
    linkPathwayToBasin(pathwayId: string, basinId: string, direction: 'afferent' | 'efferent'): void {
      const basin = basins.get(basinId);
      if (!basin) return;
      
      if (direction === 'afferent') {
        if (!basin.afferentPathways.includes(pathwayId)) {
          basin.afferentPathways.push(pathwayId);
        }
      } else {
        if (!basin.efferentPathways.includes(pathwayId)) {
          basin.efferentPathways.push(pathwayId);
        }
      }
    },
    
    getConnectedPathways(basinId: string): { afferent: string[]; efferent: string[] } {
      const basin = basins.get(basinId);
      if (!basin) return { afferent: [], efferent: [] };
      
      return {
        afferent: [...basin.afferentPathways],
        efferent: [...basin.efferentPathways],
      };
    },
    
    getStats(): BasinStats {
      const allBasins = Array.from(basins.values());
      
      const basinsByRegion: Record<SemanticRegion, number> = {
        CONSTITUTIONAL: 0,
        OPERATIONAL: 0,
        EPISODIC: 0,
        REFLEXIVE: 0,
        CREATIVE: 0,
        REGULATORY: 0,
      };
      
      let totalDepth = 0;
      let totalStability = 0;
      let potentiated = 0;
      let depressed = 0;
      
      for (const basin of allBasins) {
        basinsByRegion[basin.region]++;
        totalDepth += basin.depth;
        totalStability += basin.stability;
        if (basin.isPotentiated) potentiated++;
        if (basin.isDepressed) depressed++;
      }
      
      return {
        totalBasins: allBasins.length,
        potentiatedBasins: potentiated,
        depressedBasins: depressed,
        basinsByRegion,
        averageDepth: allBasins.length > 0 ? totalDepth / allBasins.length : 0,
        averageStability: allBasins.length > 0 ? totalStability / allBasins.length : 0,
        pendingSeeds: Array.from(seedAccumulator.values()).reduce((sum, seeds) => sum + seeds.length, 0),
        totalActivations,
      };
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION WITH PROTEIN EXPRESSION ENGINE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Bridge between Protein Expression and Basin Formation.
 * 
 * When proteins form pathways, those pathways can seed basins.
 * When basins form, they influence future protein expression.
 */
export function integrateProteinAndBasin(
  proteinEngine: ProteinExpressionEngine,
  basinEngine: BasinFormationEngine,
  fromCoord: ManifoldCoordinate,
  toCoord: ManifoldCoordinate,
  success: boolean
): void {
  if (success) {
    // Get or create pathway
    const pathway = proteinEngine.getPathway(fromCoord, toCoord);
    
    if (pathway) {
      // Seed basin at destination
      basinEngine.seedBasin({
        coordinate: toCoord,
        anchor: `nav_${Date.now()}`,
        region: classifyRegion(toCoord),
        pathwayIds: [pathway.id],
        proteinIds: pathway.proteins,
        timestamp: Date.now(),
      });
      
      // Process seeds to potentially form basins
      const newBasins = basinEngine.processSeedsToBasins();
      
      // Link pathways to any basins at endpoints
      for (const basin of newBasins) {
        basinEngine.linkPathwayToBasin(pathway.id, basin.id, 'afferent');
      }
      
      // Check if destination is in an existing basin
      const destBasin = basinEngine.findBasinAt(toCoord);
      if (destBasin) {
        basinEngine.activateBasin(destBasin.id);
        basinEngine.linkPathwayToBasin(pathway.id, destBasin.id, 'afferent');
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  BASIN_FORMATION_THRESHOLD,
  BASIN_LTP_THRESHOLD,
  BASIN_LTD_THRESHOLD,
  MIN_BASIN_RADIUS,
  MAX_BASIN_RADIUS,
  MAX_BASIN_DEPTH,
  BASIN_DECAY_RATE,
  CONSTITUTIONAL_STABILITY_BONUS,
  MAX_BASINS_PER_REGION,
  SEMANTIC_CUBE_SIZE,
  REGION_CENTERS,
};
