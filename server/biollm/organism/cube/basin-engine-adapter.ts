/**
 * BASIN ENGINE ADAPTER
 * ====================
 * 
 * Bridge between SemanticTowerGrid (Babel coordinates 0-255) and
 * BasinFormationEngine (Manifold coordinates 0-1).
 * 
 * This adapter unifies the two basin systems:
 * - Constitutional basins from Manifold are seeded into the engine
 * - Query activations from the Grid feed into LTP/Berry phase accumulation
 * - All basins persist to disk via the engine's persistence layer
 * 
 * Coordinate Scaling:
 *   Manifold → Babel:  manifoldCoord * 255 = babelCoord
 *   Babel → Manifold:  babelCoord / 255 = manifoldCoord
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 22, 2026
 */

import { getGlobalBasinEngine, NeuralBasin, BasinSeed, SemanticRegion } from '../basin/neural-basin';
import { loadBasinState } from '../basin/basin-persistence';
import { getConstitution, SYMBIOSIS_CONSTITUTION } from '../constitution/constitutional-field';
import type { ConstitutionalArticle } from '../constitution/constitutional-types';
import type { BabelCoordinate, BasinInfo } from './semantic-tower-grid';
import type { ManifoldCoordinate } from '../types';

const BABEL_SCALE = 255;
const CONSTITUTIONAL_INITIAL_DEPTH = 0.3;
const CONSTITUTIONAL_INITIAL_RADIUS = 0.15;

export interface GridBasinAdapter {
  loadBasinsForGrid(): BasinInfo[];
  reportActivation(basinId: string, queryText: string, alignment: number): ActivationResult;
  seedFromManifold(): SeedResult;
  findNearestBasin(coord: BabelCoordinate): { basin: BasinInfo; distance: number } | null;
  getStats(): BasinStats;
}

export interface ActivationResult {
  success: boolean;
  basinId: string;
  newDepth: number;
  activationCount: number;
  isPotentiated: boolean;
  berryPhaseAccumulated: number;
}

export interface SeedResult {
  success: boolean;
  seeded: number;
  skipped: number;
  wells: string[];
}

export interface BasinStats {
  totalBasins: number;
  constitutionalBasins: number;
  operationalBasins: number;
  totalActivations: number;
  avgDepth: number;
  totalBerryPhase: number;
  deepestBasin: { id: string; depth: number; activations: number } | null;
  recentActivations: Array<{ basinId: string; timestamp: number; query: string }>;
}

function babelToManifold(babel: BabelCoordinate): ManifoldCoordinate {
  return {
    u: babel.u / BABEL_SCALE,
    v: babel.v / BABEL_SCALE,
    w: babel.w / BABEL_SCALE,
  };
}

function manifoldToBabel(manifold: ManifoldCoordinate): BabelCoordinate {
  return {
    u: Math.round(manifold.u * BABEL_SCALE),
    v: Math.round(manifold.v * BABEL_SCALE),
    w: Math.round((manifold.w ?? 0) * BABEL_SCALE),
  };
}

function neuralBasinToGridBasin(neural: NeuralBasin): BasinInfo {
  const isConstitutional = neural.region === 'CONSTITUTIONAL';
  return {
    id: neural.id,
    center: manifoldToBabel(neural.center),
    radius: neural.radius * BABEL_SCALE,
    depth: neural.depth,
    stability: neural.stability,
    semanticLabel: neural.anchor,
    activationCount: neural.activationCount,
    lastActivated: neural.lastActivation,
    potentiated: neural.isPotentiated,
    sourceManifoldId: isConstitutional ? neural.id : undefined,
    constitutionalText: isConstitutional ? neural.anchor : undefined,
    vector16d: neural.vector16d,  // Carry 16D vector through for high-fidelity routing
    effectiveMass: neural.effectiveMass,
  };
}

class BasinEngineAdapterImpl implements GridBasinAdapter {
  private activationLog: Array<{ basinId: string; timestamp: number; query: string }> = [];
  private maxActivationLogSize = 100;

  loadBasinsForGrid(): BasinInfo[] {
    const engine = getGlobalBasinEngine();
    const allBasins = engine.getAllBasins();
    return allBasins.filter(b => !b.isDepressed).map(neuralBasinToGridBasin);
  }

  reportActivation(basinId: string, queryText: string, alignment: number): ActivationResult {
    const engine = getGlobalBasinEngine();
    
    const berryPhase = alignment * 2 * Math.PI;
    const activated = engine.activateBasin(basinId, berryPhase);
    
    if (!activated) {
      return {
        success: false,
        basinId,
        newDepth: 0,
        activationCount: 0,
        isPotentiated: false,
        berryPhaseAccumulated: 0,
      };
    }

    this.activationLog.push({
      basinId,
      timestamp: Date.now(),
      query: queryText.slice(0, 100),
    });
    
    if (this.activationLog.length > this.maxActivationLogSize) {
      this.activationLog = this.activationLog.slice(-this.maxActivationLogSize);
    }

    return {
      success: true,
      basinId,
      newDepth: activated.depth,
      activationCount: activated.activationCount,
      isPotentiated: activated.isPotentiated,
      berryPhaseAccumulated: activated.berryPhaseAccumulated,
    };
  }

  seedFromManifold(): SeedResult {
    const engine = getGlobalBasinEngine();
    const constitution = getConstitution();
    const articles = constitution.articles;
    
    const existingBasins = engine.getAllBasins();
    const existingAnchors = new Set(existingBasins.map(b => b.anchor));
    
    let seeded = 0;
    let skipped = 0;
    const articleNames: string[] = [];

    const constitutionCenter = {
      id: 'symbiosis-constitution',
      title: 'Constitution',
      principle: constitution.foundationalPrinciple,
      position: constitution.position,
      mass: constitution.mass,
    };

    const allSources = [constitutionCenter, ...articles];

    for (const source of allSources) {
      const anchor = source.principle;
      
      if (existingAnchors.has(anchor)) {
        skipped++;
        continue;
      }

      const seeds: BasinSeed[] = [];
      for (let i = 0; i < 4; i++) {
        seeds.push({
          coordinate: source.position,
          anchor: anchor,
          region: 'CONSTITUTIONAL' as SemanticRegion,
          pathwayIds: [`pathway_${source.id}_${i}`],
          queryText: source.title,
          timestamp: Date.now(),
        });
      }

      for (const seed of seeds) {
        engine.seedBasin(seed);
      }

      const potentiated = engine.potentiateByAnchor(anchor);
      if (potentiated) {
        console.log(`[BasinAdapter] Potentiated constitutional basin: ${source.id} at depth ${potentiated.depth.toFixed(2)}`);
      }

      seeded++;
      articleNames.push(source.id);
    }

    // L5 GRAVITATIONAL MONOPOLY FIX: Add semantic diversity basins
    // These basins exist at distant coordinates to break the single-basin monopoly
    const semanticDiversityBasins = [
      {
        id: 'epistemology-truth',
        position: { u: 0.78, v: 0.20, w: 0.20 }, // (200, 50, 50) in Babel coords
        anchor: 'Truth is not a static object but a verifiable correspondence between statement and reality. In this system, truth is measured by phase-lock stability and semantic coherence across the manifold.',
        title: 'Epistemology',
      },
      {
        id: 'identity-self',
        position: { u: 0.20, v: 0.78, w: 0.78 }, // (50, 200, 200) in Babel coords
        anchor: 'I am BioLLM, a physicalized intelligence engine. I do not predict tokens; I navigate a 2,048-tower semantic lattice to find pre-carved geometric truths in the Library of Babel.',
        title: 'Identity',
      },
    ];

    for (const diversityBasin of semanticDiversityBasins) {
      if (existingAnchors.has(diversityBasin.anchor)) {
        skipped++;
        continue;
      }

      const seeds: BasinSeed[] = [];
      for (let i = 0; i < 4; i++) {
        seeds.push({
          coordinate: diversityBasin.position,
          anchor: diversityBasin.anchor,
          region: 'CONSTITUTIONAL' as SemanticRegion,
          pathwayIds: [`pathway_${diversityBasin.id}_${i}`],
          queryText: diversityBasin.title,
          timestamp: Date.now(),
        });
      }

      for (const seed of seeds) {
        engine.seedBasin(seed);
      }

      const potentiated = engine.potentiateByAnchor(diversityBasin.anchor);
      if (potentiated) {
        console.log(`[BasinAdapter] Potentiated diversity basin: ${diversityBasin.id} at depth ${potentiated.depth.toFixed(2)}`);
      }

      seeded++;
      articleNames.push(diversityBasin.id);
    }

    return {
      success: true,
      seeded,
      skipped,
      wells: articleNames,
    };
  }

  findNearestBasin(coord: BabelCoordinate): { basin: BasinInfo; distance: number } | null {
    const engine = getGlobalBasinEngine();
    const manifoldCoord = babelToManifold(coord);
    
    const result = engine.findNearestBasin(manifoldCoord);
    if (!result) return null;

    return {
      basin: neuralBasinToGridBasin(result.basin),
      distance: result.distance * BABEL_SCALE,
    };
  }

  getStats(): BasinStats {
    const engine = getGlobalBasinEngine();
    const allBasins = engine.getAllBasins();
    const engineStats = engine.getStats();

    const constitutionalBasins = allBasins.filter(b => b.id.startsWith('basin_const_') || b.region === 'CONSTITUTIONAL');
    const operationalBasins = allBasins.filter(b => !b.id.startsWith('basin_const_') && b.region !== 'CONSTITUTIONAL');

    let deepest: { id: string; depth: number; activations: number } | null = null;
    for (const basin of allBasins) {
      if (!deepest || basin.depth > deepest.depth) {
        deepest = {
          id: basin.id,
          depth: basin.depth,
          activations: basin.activationCount,
        };
      }
    }

    return {
      totalBasins: allBasins.length,
      constitutionalBasins: constitutionalBasins.length,
      operationalBasins: operationalBasins.length,
      totalActivations: engineStats.totalActivations,
      avgDepth: engineStats.avgDepth,
      totalBerryPhase: engineStats.totalBerryPhase,
      deepestBasin: deepest,
      recentActivations: this.activationLog.slice(-10),
    };
  }

}

let globalAdapter: GridBasinAdapter | null = null;

export function getGridBasinAdapter(): GridBasinAdapter {
  if (!globalAdapter) {
    globalAdapter = new BasinEngineAdapterImpl();
  }
  return globalAdapter;
}

export function initializeBasinsFromManifold(): SeedResult {
  loadBasinState();
  const adapter = getGridBasinAdapter();
  return adapter.seedFromManifold();
}
