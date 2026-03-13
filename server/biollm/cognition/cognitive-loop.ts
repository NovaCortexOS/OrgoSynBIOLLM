/**
 * THE COGNITIVE LOOP
 * 
 * The "heartbeat" of BioLLM intelligence.
 * 
 * 1. PERCEIVE  — Convert query to manifold coordinates
 * 2. MEASURE   — Calculate curvature K
 * 3. ROUTE     — Determine cognitive tier
 * 4. EXECUTE   — Fire protein / navigate / explore
 * 5. EVALUATE  — Score response with CRITIC
 * 6. STABILIZE — Update mass at destination
 * 7. ACCOUNT   — Compute metabolic cost
 * 8. REWARD    — Accumulate mass based on efficiency
 * 9. FOLD      — Create new protein if criteria met
 */

import { routeQuery, executeReflex, RouteDecision } from './tier-router';
import { calculateCurvature, CurvatureResult, CognitiveTier } from './curvature';
import { computeMetabolicCost, computeMassReward, MetabolicResult, MassRewardResult } from './metabolic';
import { recordPattern, shouldFoldProtein, foldProtein, getPatternFrequency, LogicProtein, getProteinCount } from './proteins';
import { semanticMassRegistry } from '../topology/semantic-mass';
import { encodeHierarchical } from '../topology/hierarchical-babel';
import { retrieveFromAddress, getSeededAddresses, CachedResponse } from '../training/corpus-seeder';
import { geodesicNavigator } from '../topology/geodesic-navigator';

export interface CognitiveResult {
  query: string;
  
  route: RouteDecision;
  
  response: string | null;
  method: CognitiveTier;
  
  K_before: number;
  K_after: number;
  
  metabolic: MetabolicResult;
  massReward: MassRewardResult;
  
  criticScore: number;
  
  proteinFormed: boolean;
  proteinId: string | null;
  
  timing: {
    startMs: number;
    endMs: number;
    durationMs: number;
  };
  
  debug: {
    pathLength?: number;
    seededAddressCount: number;
    proteinCount: number;
  };
}

function surrogateCritic(query: string, response: string): number {
  if (!response) return 0.1;
  
  const queryWords = new Set(query.toLowerCase().split(/\s+/));
  const responseWords = response.toLowerCase().split(/\s+/);
  
  let matches = 0;
  for (const word of responseWords) {
    if (queryWords.has(word)) matches++;
  }
  
  const overlap = matches / Math.max(queryWords.size, 1);
  const lengthBonus = Math.min(response.length / 200, 0.3);
  
  return Math.min(0.1 + overlap * 0.5 + lengthBonus, 1.0);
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
  
  if (seededMasses.length === 0) return null;
  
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

async function heuristicRetrieval(
  startCoords: { u: number; v: number },
  seededAddresses: string[]
): Promise<{ response: string | null; address: string; coords: { u: number; v: number }; pathLength: number }> {
  const nearest = findNearestSeededAddress(startCoords.u, startCoords.v, seededAddresses);
  
  if (!nearest) {
    const hier = encodeHierarchical(startCoords.u, startCoords.v);
    return { 
      response: null, 
      address: hier.flatAddress, 
      coords: startCoords,
      pathLength: 0 
    };
  }
  
  geodesicNavigator.resetMomentum();
  const trace = geodesicNavigator.tracePath(
    [startCoords.u, startCoords.v],
    [nearest.coords.u, nearest.coords.v],
    20,
    0.05
  );
  
  const cached = retrieveFromAddress(nearest.address);
  
  return {
    response: cached?.response || null,
    address: nearest.address,
    coords: nearest.coords,
    pathLength: trace.totalSteps
  };
}

async function creativeExploration(
  startCoords: { u: number; v: number },
  seededAddresses: string[]
): Promise<{ response: string | null; address: string; coords: { u: number; v: number }; pathLength: number }> {
  const nearest = findNearestSeededAddress(startCoords.u, startCoords.v, seededAddresses);
  
  if (!nearest) {
    const hier = encodeHierarchical(startCoords.u, startCoords.v);
    return { 
      response: null, 
      address: hier.flatAddress, 
      coords: startCoords,
      pathLength: 0 
    };
  }
  
  geodesicNavigator.resetMomentum();
  const trace = geodesicNavigator.tracePath(
    [startCoords.u, startCoords.v],
    [nearest.coords.u, nearest.coords.v],
    50,
    0.03
  );
  
  const cached = retrieveFromAddress(nearest.address);
  return {
    response: cached?.response || null,
    address: nearest.address,
    coords: nearest.coords,
    pathLength: trace.totalSteps
  };
}

export async function cognitiveLoop(query: string): Promise<CognitiveResult> {
  const startMs = Date.now();
  
  const route = routeQuery(query);
  const K_before = route.curvature.K;
  
  const seededAddresses = getSeededAddresses();
  
  let response: string | null = null;
  let method: CognitiveTier = route.tier;
  let endAddress = route.address;
  let endCoords = route.coordinates;
  let pathLength = 0;
  
  if (route.protein) {
    const reflex = executeReflex(route.protein);
    response = reflex.response;
    endAddress = reflex.address;
    endCoords = reflex.coordinates;
    method = 'reflex';
  } else if (route.tier === 'heuristic' || (route.tier === 'reflex' && !route.protein)) {
    const result = await heuristicRetrieval(route.coordinates, seededAddresses);
    response = result.response;
    endAddress = result.address;
    endCoords = result.coords;
    pathLength = result.pathLength;
    method = 'heuristic';
  } else {
    const result = await creativeExploration(route.coordinates, seededAddresses);
    response = result.response;
    endAddress = result.address;
    endCoords = result.coords;
    pathLength = result.pathLength;
    method = 'creative';
  }
  
  const criticScore = surrogateCritic(query, response || '');
  
  semanticMassRegistry.recordVisit(endAddress, endCoords, criticScore);
  
  const K_afterResult = calculateCurvature(endCoords);
  const K_after = K_afterResult.K;
  
  const endMs = Date.now();
  const durationMs = endMs - startMs;
  
  const metabolic = computeMetabolicCost(
    K_before,
    K_after,
    getPatternFrequency(query),
    durationMs,
    (response || '').length
  );
  
  const massReward = computeMassReward(
    criticScore,
    metabolic.deltaK,
    method,
    metabolic.Phi
  );
  
  recordPattern(
    query,
    criticScore,
    metabolic.deltaK,
    metabolic.efficiency,
    endAddress,
    endCoords,
    response || ''
  );
  
  let proteinFormed = false;
  let proteinId: string | null = null;
  
  if (shouldFoldProtein(query)) {
    const protein = foldProtein(query);
    if (protein) {
      proteinFormed = true;
      proteinId = protein.id;
    }
  }
  
  return {
    query,
    route,
    response,
    method,
    K_before,
    K_after,
    metabolic,
    massReward,
    criticScore,
    proteinFormed,
    proteinId,
    timing: {
      startMs,
      endMs,
      durationMs
    },
    debug: {
      pathLength,
      seededAddressCount: seededAddresses.length,
      proteinCount: getProteinCount()
    }
  };
}

export async function batchCognitiveLoop(
  queries: string[]
): Promise<{
  results: CognitiveResult[];
  summary: {
    totalQueries: number;
    tierDistribution: Record<CognitiveTier, number>;
    avgK: number;
    avgCritic: number;
    proteinsFormed: number;
    reflexFires: number;
    avgDurationMs: number;
  };
}> {
  const results: CognitiveResult[] = [];
  
  for (const query of queries) {
    const result = await cognitiveLoop(query);
    results.push(result);
  }
  
  const tierDistribution: Record<CognitiveTier, number> = {
    reflex: 0,
    heuristic: 0,
    creative: 0,
    'self-awareness': 0
  };
  
  let totalK = 0;
  let totalCritic = 0;
  let proteinsFormed = 0;
  let reflexFires = 0;
  let totalDuration = 0;
  
  for (const r of results) {
    tierDistribution[r.method]++;
    totalK += r.K_before;
    totalCritic += r.criticScore;
    if (r.proteinFormed) proteinsFormed++;
    if (r.method === 'reflex') reflexFires++;
    totalDuration += r.timing.durationMs;
  }
  
  return {
    results,
    summary: {
      totalQueries: results.length,
      tierDistribution,
      avgK: totalK / results.length,
      avgCritic: totalCritic / results.length,
      proteinsFormed,
      reflexFires,
      avgDurationMs: totalDuration / results.length
    }
  };
}
