/**
 * SELF-PLAY LOOP - Approach B
 * 
 * The system queries itself and learns from outcomes.
 * 
 * FIDELITY RULES:
 * - NO Math.random() - all sampling deterministic from hash(query)
 * - TWO MODES: EVAL (no learning) vs TRAIN (learning enabled)
 * - Exploration uses deterministic hash, not time
 * - Targets biased toward seeded addresses (not empty space)
 * 
 * Loop:
 *   1. Sample or generate a probe query
 *   2. Navigate via geodesic to destination
 *   3. Retrieve response from destination
 *   4. CRITIC evaluates the retrieval
 *   5. Update mass/charge based on outcome (TRAIN mode only)
 *   6. Track metrics for analysis
 */

import { geodesicNavigator } from '../topology/geodesic-navigator';
import { semanticMassRegistry } from '../topology/semantic-mass';
import { encodeHierarchical } from '../topology/hierarchical-babel';
import { 
  retrieveFromAddress, 
  getSeededAddresses, 
  queryToAddress, 
  queryToCoordinates,
  hashString,
  CachedResponse
} from './corpus-seeder';

export type PlayMode = 'EVAL' | 'TRAIN';

export interface SelfPlayConfig {
  maxSteps: number;
  stepSize: number;
  explorationRate: number;
  reinforcementScale: number;
  mode: PlayMode;
}

export interface PlayResult {
  query: string;
  mode: PlayMode;
  startAddress: string;
  startCoordinate: { u: number; v: number };
  endAddress: string;
  endCoordinate: { u: number; v: number };
  pathLength: number;
  navigationState: string;
  retrievedResponse: string | null;
  criticScore: number;
  chargeUpdate: number;
  massUpdate: number;
  didExplore: boolean;
  targetSource: 'seeded' | 'exploration' | 'self';
}

const DEFAULT_CONFIG: SelfPlayConfig = {
  maxSteps: 10,
  stepSize: 0.05,
  explorationRate: 0.2,
  reinforcementScale: 1.0,
  mode: 'TRAIN'
};

function deterministicExplore(query: string, explorationRate: number): boolean {
  const hash = hashString(query);
  return (hash % 100) < (explorationRate * 100);
}

function deterministicOffset(query: string): { du: number; dv: number } {
  const h1 = hashString(query + '_explore_u');
  const h2 = hashString(query + '_explore_v');
  
  const angle = ((h1 % 360) * Math.PI) / 180;
  const distance = 0.1 + (h2 % 100) / 500;
  
  return {
    du: Math.cos(angle) * distance,
    dv: Math.sin(angle) * distance
  };
}

function findNearestSeededAddress(
  u: number, 
  v: number, 
  seededAddresses: string[]
): { address: string; coords: { u: number; v: number } } | null {
  if (seededAddresses.length === 0) return null;
  
  const masses = semanticMassRegistry.getRawMasses();
  const seededSet = new Set(seededAddresses);
  
  const seededMasses = masses.filter(m => seededSet.has(m.address));
  
  if (seededMasses.length === 0) {
    const firstAddr = seededAddresses[0];
    const cached = retrieveFromAddress(firstAddr);
    if (!cached) return null;
    
    const h = hashString(cached.query);
    return {
      address: firstAddr,
      coords: { u: (h % 10000) / 2500, v: (hashString(cached.query + '_v') % 10000) / 2500 }
    };
  }
  
  let nearest = seededMasses[0];
  let minDist = Infinity;
  
  for (const m of seededMasses) {
    const dist = Math.sqrt(
      (m.coordinates.u - u) ** 2 + 
      (m.coordinates.v - v) ** 2
    );
    if (dist < minDist) {
      minDist = dist;
      nearest = m;
    }
  }
  
  return {
    address: nearest.address,
    coords: nearest.coordinates
  };
}

function findHeaviestSeededAddress(
  u: number, 
  v: number, 
  radius: number,
  seededAddresses: string[]
): { address: string; coords: { u: number; v: number } } | null {
  if (seededAddresses.length === 0) return null;
  
  const masses = semanticMassRegistry.getRawMasses();
  const seededSet = new Set(seededAddresses);
  
  const inRadius = masses.filter(m => {
    if (!seededSet.has(m.address)) return false;
    const dist = Math.sqrt(
      (m.coordinates.u - u) ** 2 + 
      (m.coordinates.v - v) ** 2
    );
    return dist <= radius;
  });
  
  if (inRadius.length === 0) {
    return findNearestSeededAddress(u, v, seededAddresses);
  }
  
  const heaviest = inRadius.reduce((a, b) => a.mass > b.mass ? a : b);
  
  return {
    address: heaviest.address,
    coords: heaviest.coordinates
  };
}

export async function playEpisode(
  query: string,
  criticFn: (query: string, response: string) => Promise<number>,
  config: Partial<SelfPlayConfig> = {}
): Promise<PlayResult> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  
  const startCoords = queryToCoordinates(query);
  const startAddress = queryToAddress(query);
  
  const seededAddresses = getSeededAddresses();
  
  const shouldExplore = deterministicExplore(query, cfg.explorationRate);
  let targetCoords: { u: number; v: number };
  let targetSource: 'seeded' | 'exploration' | 'self' = 'self';
  
  if (shouldExplore) {
    const offset = deterministicOffset(query);
    targetCoords = {
      u: startCoords.u + offset.du,
      v: startCoords.v + offset.dv
    };
    targetSource = 'exploration';
  } else {
    const heaviest = findHeaviestSeededAddress(
      startCoords.u, 
      startCoords.v, 
      0.5,
      seededAddresses
    );
    
    if (heaviest) {
      targetCoords = heaviest.coords;
      targetSource = 'seeded';
    } else {
      targetCoords = startCoords;
      targetSource = 'self';
    }
  }
  
  geodesicNavigator.resetMomentum();
  const trace = geodesicNavigator.tracePath(
    [startCoords.u, startCoords.v],
    [targetCoords.u, targetCoords.v],
    cfg.maxSteps,
    cfg.stepSize
  );
  
  const endPoint = trace.path[trace.path.length - 1];
  const endCoords = { u: endPoint.u, v: endPoint.v };
  
  let endAddress: string;
  let retrieved: CachedResponse | null = null;
  
  if (seededAddresses.length > 0) {
    const snapped = findNearestSeededAddress(endCoords.u, endCoords.v, seededAddresses);
    if (snapped) {
      endAddress = snapped.address;
      retrieved = retrieveFromAddress(snapped.address);
    } else {
      const endHier = encodeHierarchical(endCoords.u, endCoords.v);
      endAddress = endHier.flatAddress;
    }
  } else {
    const endHier = encodeHierarchical(endCoords.u, endCoords.v);
    endAddress = endHier.flatAddress;
    retrieved = retrieveFromAddress(endAddress);
  }
  
  let criticScore: number;
  if (retrieved) {
    criticScore = await criticFn(query, retrieved.response);
  } else {
    criticScore = 0.1;
  }
  
  let chargeUpdate = 0;
  let massUpdate = 0;
  
  if (cfg.mode === 'TRAIN') {
    chargeUpdate = (criticScore - 0.5) * cfg.reinforcementScale;
    
    const entry = semanticMassRegistry.recordVisit(
      endAddress,
      endCoords,
      criticScore
    );
    massUpdate = entry.mass;
  }
  
  return {
    query,
    mode: cfg.mode,
    startAddress,
    startCoordinate: startCoords,
    endAddress,
    endCoordinate: endCoords,
    pathLength: trace.totalSteps,
    navigationState: trace.finalState,
    retrievedResponse: retrieved?.response || null,
    criticScore,
    chargeUpdate,
    massUpdate,
    didExplore: shouldExplore,
    targetSource
  };
}

export async function runSelfPlayLoop(
  queries: string[],
  criticFn: (query: string, response: string) => Promise<number>,
  config: Partial<SelfPlayConfig> = {},
  onProgress?: (episode: number, total: number, result: PlayResult) => void
): Promise<{
  episodes: number;
  mode: PlayMode;
  avgCritic: number;
  avgPathLength: number;
  successfulRetrievals: number;
  nullRetrievals: number;
  stateDistribution: Record<string, number>;
  targetSourceDistribution: Record<string, number>;
  results: PlayResult[];
}> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const results: PlayResult[] = [];
  const stateDistribution: Record<string, number> = {};
  const targetSourceDistribution: Record<string, number> = {};
  let totalCritic = 0;
  let totalPath = 0;
  let successfulRetrievals = 0;
  let nullRetrievals = 0;
  
  for (let i = 0; i < queries.length; i++) {
    const result = await playEpisode(queries[i], criticFn, cfg);
    results.push(result);
    
    totalCritic += result.criticScore;
    totalPath += result.pathLength;
    
    if (result.retrievedResponse) {
      successfulRetrievals++;
    } else {
      nullRetrievals++;
    }
    
    stateDistribution[result.navigationState] = 
      (stateDistribution[result.navigationState] || 0) + 1;
    
    targetSourceDistribution[result.targetSource] = 
      (targetSourceDistribution[result.targetSource] || 0) + 1;
    
    if (onProgress) {
      onProgress(i + 1, queries.length, result);
    }
  }
  
  return {
    episodes: queries.length,
    mode: cfg.mode,
    avgCritic: queries.length > 0 ? totalCritic / queries.length : 0,
    avgPathLength: queries.length > 0 ? totalPath / queries.length : 0,
    successfulRetrievals,
    nullRetrievals,
    stateDistribution,
    targetSourceDistribution,
    results
  };
}

export interface ComparisonResult {
  flat: { avgCritic: number; scores: number[]; nullCount: number };
  curved: { avgCritic: number; scores: number[]; nullCount: number };
  improvement: number;
  pValue: number;
  verdict: string;
  isValid: boolean;
  invalidReason?: string;
  deterministicSeed: string;
}

export async function compareRetrievalMethods(
  queries: string[],
  criticFn: (query: string, response: string) => Promise<number>
): Promise<ComparisonResult> {
  const flatScores: number[] = [];
  const curvedScores: number[] = [];
  let flatNulls = 0;
  let curvedNulls = 0;
  
  const deterministicSeed = hashString(queries.join('|')).toString(36);
  
  for (const query of queries) {
    const address = queryToAddress(query);
    const retrieved = retrieveFromAddress(address);
    
    let flatScore: number;
    if (retrieved) {
      flatScore = await criticFn(query, retrieved.response);
    } else {
      flatScore = 0.1;
      flatNulls++;
    }
    flatScores.push(flatScore);
    
    const result = await playEpisode(query, criticFn, { 
      mode: 'EVAL',
      explorationRate: 0
    });
    curvedScores.push(result.criticScore);
    if (!result.retrievedResponse) {
      curvedNulls++;
    }
  }
  
  const avgFlat = flatScores.reduce((a, b) => a + b, 0) / flatScores.length;
  const avgCurved = curvedScores.reduce((a, b) => a + b, 0) / curvedScores.length;
  const improvement = avgCurved - avgFlat;
  
  const differences = flatScores.map((f, i) => curvedScores[i] - f);
  const meanDiff = differences.reduce((a, b) => a + b, 0) / differences.length;
  const variance = differences.reduce((sum, d) => sum + (d - meanDiff) ** 2, 0) / (differences.length - 1);
  const stdErr = Math.sqrt(variance / differences.length);
  const tStat = meanDiff / (stdErr + 1e-9);
  const pValue = Math.exp(-0.5 * tStat * tStat);
  
  const totalQueries = queries.length;
  const flatNullRate = flatNulls / totalQueries;
  const curvedNullRate = curvedNulls / totalQueries;
  
  let isValid = true;
  let invalidReason: string | undefined;
  let verdict: string;
  
  if (flatNullRate > 0.2 || curvedNullRate > 0.2) {
    isValid = false;
    invalidReason = `Null retrieval rate too high: flat=${(flatNullRate * 100).toFixed(1)}%, curved=${(curvedNullRate * 100).toFixed(1)}%`;
    verdict = 'INVALID - corpus too small or address mismatch';
  } else if (improvement > 0.05 && pValue < 0.1) {
    verdict = 'CURVED RETRIEVAL IS BETTER (statistically significant)';
  } else if (improvement > 0) {
    verdict = 'CURVED RETRIEVAL IS MARGINALLY BETTER';
  } else if (improvement < -0.05) {
    verdict = 'FLAT RETRIEVAL IS BETTER - debug geodesic routing';
  } else {
    verdict = 'NO SIGNIFICANT DIFFERENCE';
  }
  
  return {
    flat: { avgCritic: avgFlat, scores: flatScores, nullCount: flatNulls },
    curved: { avgCritic: avgCurved, scores: curvedScores, nullCount: curvedNulls },
    improvement,
    pValue,
    verdict,
    isValid,
    invalidReason,
    deterministicSeed
  };
}
