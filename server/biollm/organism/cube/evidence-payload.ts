/**
 * Evidence Payload System
 * "No-Theater" deterministic evidence trail for cube operations
 * 
 * Every cube response must include:
 * - State hash (SHA256 of facelets)
 * - Moves applied (exact sequence)
 * - Distance breakdown (all terms exposed)
 * - Per-character probe data
 */

import { createHash } from 'crypto';
import { CubeState, encodeState } from './cube-state';
import { MoveName } from './cube-moves';

export interface DistanceBreakdown {
  manhattan: number;
  orientationPenalty: number;
  positionErrors: number;
  totalWeighted: number;
}

export interface CharacterProbe {
  char: string;
  charIndex: number;
  aligned: boolean;
  voteStrength: number;
  activeProbes: number[];
  probeMatches: number;
  totalProbes: number;
}

export interface DecoderTelemetry {
  targetText: string;
  outputText: string;
  characterProbes: CharacterProbe[];
  expressionRate: number;
  atpCost: number;
}

export interface EvidencePayload {
  stateHash: string;
  movesApplied: MoveName[];
  moveCount: number;
  distanceMetrics: DistanceBreakdown;
  decoderTelemetry: DecoderTelemetry;
  timestamp: number;
}

export function computeStateHash(state: CubeState): string {
  const stateString = encodeState(state);
  return createHash('sha256').update(stateString).digest('hex').slice(0, 16);
}

export function computeDistanceBreakdown(
  current: CubeState,
  target: CubeState
): DistanceBreakdown {
  let manhattan = 0;
  let orientationPenalty = 0;
  let positionErrors = 0;
  
  for (let i = 0; i < 8; i++) {
    const currentCorner = current.corners[i];
    const targetCorner = target.corners[i];
    
    if (currentCorner.position !== targetCorner.position) {
      positionErrors++;
      manhattan += 1;
    }
    
    if (currentCorner.orientation !== targetCorner.orientation) {
      orientationPenalty += 0.5;
    }
  }
  
  for (let i = 0; i < 12; i++) {
    const currentEdge = current.edges[i];
    const targetEdge = target.edges[i];
    
    if (currentEdge.position !== targetEdge.position) {
      positionErrors++;
      manhattan += 0.5;
    }
    
    if (currentEdge.orientation !== targetEdge.orientation) {
      orientationPenalty += 0.25;
    }
  }
  
  return {
    manhattan,
    orientationPenalty,
    positionErrors,
    totalWeighted: manhattan + orientationPenalty
  };
}

export function createEvidencePayload(
  currentState: CubeState,
  targetState: CubeState,
  movesApplied: MoveName[],
  decoderTelemetry: DecoderTelemetry
): EvidencePayload {
  return {
    stateHash: computeStateHash(currentState),
    movesApplied,
    moveCount: movesApplied.length,
    distanceMetrics: computeDistanceBreakdown(currentState, targetState),
    decoderTelemetry,
    timestamp: Date.now()
  };
}
