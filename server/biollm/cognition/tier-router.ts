/**
 * TIER ROUTER
 * 
 * Routes queries to the appropriate cognitive tier based on curvature K.
 * 
 * REFLEX (K < 0.3):     Fire Logic Protein (instant)
 * HEURISTIC (0.3-1.0):  Geodesic navigation (moderate)
 * CREATIVE (K >= 1.0):  Full exploration (expensive)
 * 
 * TGA1 AMENDMENT: January 17, 2026 - κ threshold upgraded from 0.7 to 1.0
 */

import { calculateCurvature, CurvatureResult, CognitiveTier } from './curvature';
import { findProtein, LogicProtein } from './proteins';
import { encodeHierarchical } from '../topology/hierarchical-babel';
import { 
  isIntrospectiveQuery, 
  getSelfAwarenessEngine,
  initializeSelfAwareness 
} from '../learning/self-awareness';

export interface RouteDecision {
  query: string;
  tier: CognitiveTier | 'self-awareness';
  curvature: CurvatureResult;
  protein: LogicProtein | null;
  coordinates: { u: number; v: number };
  address: string;
  reasoning: string;
  selfAwarenessLoop?: {
    crystallizedResponse: string;
    oscillationCount: number;
    selfCoherence: number;
  };
}

function queryToCoordinates(query: string): { u: number; v: number } {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    const char = query.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const normalized = Math.abs(hash) / 0x7FFFFFFF;
  
  const u = (normalized * 2) - 1;
  const v = ((normalized * 7919) % 1) * 2 - 1;
  
  return { u, v };
}

function queryToAddress(query: string): string {
  const coords = queryToCoordinates(query);
  return encodeHierarchical(coords.u, coords.v).flatAddress;
}

export function routeQuery(query: string): RouteDecision {
  const coordinates = queryToCoordinates(query);
  const address = queryToAddress(query);
  
  const curvature = calculateCurvature(coordinates);
  
  // Check for introspective queries FIRST - route to self-awareness system
  if (isIntrospectiveQuery(query)) {
    const engine = getSelfAwarenessEngine();
    
    // Initialize if not already
    if (!engine.isInitialized()) {
      initializeSelfAwareness();
    }
    
    // Convert query to Babel coordinate for processing
    let hash = 0;
    for (let i = 0; i < query.length; i++) {
      hash = ((hash << 5) - hash) + query.charCodeAt(i);
      hash = hash & hash;
    }
    const normalized = Math.abs(hash) / 0x7FFFFFFF;
    const queryVector = {
      u: Math.floor(normalized * 255),
      v: Math.floor(((normalized * 7919) % 1) * 255),
      w: Math.floor(((normalized * 104729) % 1) * 255),
    };
    
    // Process through dialogic loop
    const loopResult = engine.processIntrospectiveQuery(query, queryVector);
    
    return {
      query,
      tier: 'self-awareness',
      curvature,
      protein: null,
      coordinates,
      address,
      reasoning: `Introspective query detected. Routed to COGITO↔ERGO_SUM dialogic loop. ${loopResult.oscillations.length} oscillations, coherence: ${(loopResult.finalCoherence * 100).toFixed(1)}%`,
      selfAwarenessLoop: {
        crystallizedResponse: loopResult.crystallizedResponse,
        oscillationCount: loopResult.oscillations.length,
        selfCoherence: loopResult.finalCoherence,
      },
    };
  }
  
  const protein = findProtein(query);
  
  let tier: CognitiveTier = curvature.tier;
  let reasoning: string;
  
  if (protein) {
    tier = 'reflex';
    reasoning = `Logic Protein ${protein.id} matches query signature. Firing reflex.`;
  } else if (tier === 'reflex') {
    tier = 'heuristic';
    reasoning = `K=${curvature.K.toFixed(3)} suggests reflex, but no protein found. Using heuristic.`;
  } else if (tier === 'heuristic') {
    reasoning = `K=${curvature.K.toFixed(3)} in heuristic range. Geodesic navigation.`;
  } else {
    reasoning = `K=${curvature.K.toFixed(3)} high. Full creative exploration required.`;
  }
  
  return {
    query,
    tier,
    curvature,
    protein,
    coordinates,
    address,
    reasoning
  };
}

export interface ReflexResult {
  response: string;
  address: string;
  coordinates: { u: number; v: number };
  cost: number;
}

export function executeReflex(protein: LogicProtein): ReflexResult {
  return {
    response: protein.responseTemplate,
    address: protein.targetAddress,
    coordinates: protein.targetCoords,
    cost: 0.01
  };
}
