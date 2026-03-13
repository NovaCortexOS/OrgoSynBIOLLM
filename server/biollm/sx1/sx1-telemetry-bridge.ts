/**
 * SX1 Telemetry Bridge - The Optic Nerve
 * 
 * Connects the tower grid telemetry to SX1's proprioceptive system.
 * Call `processTelemetryForSX1()` every time a percept packet is built.
 */

import {
  TelemetrySnapshot,
  TowerState,
  RoutingStatus,
  SomaticState,
  AutonomicAction,
  Tick,
  EpochMs,
} from './sx1-types';

import { buildSomaticState, autonomicRegulation } from './sx1-feedback';

// =============================================================================
// INTERFACE ADAPTERS (Match your existing tower grid types)
// =============================================================================

/**
 * These interfaces match the BioLLM tower grid structure.
 * Adjust field names if your tower grid uses different naming.
 */
interface TowerGridTower {
  id: string;
  name?: string;
  alignmentScore?: number;
  alignment?: number;
  phaseCoherence?: number;
  coherence?: number;
  signalStrength?: number;
  snr?: number;
  isCandidate?: boolean;
  isWinner?: boolean;
  luminescence?: number;
  activation?: number;
}

interface TelemetryState {
  tick?: number;
  processingState?: string;
  winner?: string | null;
  globalCoherence?: number;
  snr?: number;
  atpAvailable?: number;
  stress?: number;
  queryCoord?: { u?: number; v?: number; w?: number; x?: number; y?: number };
}

interface TowerGrid {
  towers?: TowerGridTower[];
  activeTowerIds?: string[];
  candidateIds?: string[];
}

// =============================================================================
// PROCESSING STATE → ROUTING STATUS MAPPING
// =============================================================================

function mapProcessingStateToRoutingStatus(state?: string): RoutingStatus {
  switch (state?.toUpperCase()) {
    case 'IDLE':
      return 'IDLE';
    case 'PHATIC':
      return 'PHATIC';
    case 'ORBITING':
    case 'ORBIT':
    case 'NAVIGATING':
      return 'ORBIT';
    case 'LOCKED':
    case 'CAPTURE':
      return 'CAPTURE';
    case 'CRYSTALLIZING':
      return 'CRYSTALLIZING';
    case 'NO_MATCH':
    case 'NOMATCH':
      return 'NO_MATCH';
    default:
      return 'ORBIT';
  }
}

// =============================================================================
// TOWER CONVERSION
// =============================================================================

function convertTowerToSX1Format(tower: TowerGridTower, winnerId: string | null): TowerState {
  return {
    id: tower.id,
    name: tower.name || tower.id,
    alignment: tower.alignmentScore ?? tower.alignment ?? 0,
    activation: tower.luminescence ?? tower.activation ?? tower.signalStrength ?? 0,
    coherence: tower.phaseCoherence ?? tower.coherence ?? 0,
    snr: tower.snr ?? tower.signalStrength ?? 0,
    isActive: (tower.signalStrength ?? tower.activation ?? 0) > 0.1,
    isCandidate: tower.isCandidate ?? false,
    isWinner: tower.id === winnerId,
  };
}

// =============================================================================
// ENTROPY COMPUTATION
// =============================================================================

function computeAlignmentEntropy(towers: TowerGridTower[]): number {
  const candidates = towers.filter(t => t.isCandidate);
  if (candidates.length <= 1) return 0.1;

  // Measure decisiveness among top competitors, not landscape breadth.
  // With 400+ towers all scoring similarly, Shannon entropy over the full
  // set is always ~1.0. Focus on the top 20 to capture how dominant the
  // winner is relative to actual contenders.
  const sorted = candidates
    .map(t => t.alignmentScore ?? t.alignment ?? 0)
    .sort((a, b) => b - a);
  const topN = sorted.slice(0, 20);

  const sum = topN.reduce((a, b) => a + b, 0);
  if (sum === 0) return 1.0;

  const winnerShare = topN[0] / sum;
  if (winnerShare > 0.3) return Math.max(0.05, 1 - winnerShare * 2);

  const probs = topN.map(a => a / sum);
  const maxEntropy = Math.log2(topN.length);
  if (maxEntropy === 0) return 0;

  const entropy = -probs.reduce((acc, p) => {
    if (p > 0) return acc + p * Math.log2(p);
    return acc;
  }, 0);

  return Math.min(1, entropy / maxEntropy);
}

// =============================================================================
// SNAPSHOT BUILDER
// =============================================================================

/**
 * buildTelemetrySnapshot - Convert tower grid state to SX1 TelemetrySnapshot
 */
export function buildTelemetrySnapshot(
  towerGrid: TowerGrid,
  telemetry: TelemetryState
): TelemetrySnapshot {
  const towers = towerGrid.towers || [];
  const winnerId = telemetry.winner || null;
  
  const sx1Towers = towers.map(t => convertTowerToSX1Format(t, winnerId));
  const activeTowers = towerGrid.activeTowerIds || towers.filter(t => 
    (t.signalStrength ?? t.activation ?? 0) > 0.1
  ).map(t => t.id);
  const candidates = towerGrid.candidateIds || towers.filter(t => {
    const score = t.alignmentScore ?? t.alignment ?? 0;
    return t.isCandidate && score > 0.5;
  }).map(t => t.id);

  const queryCoord = telemetry.queryCoord ? {
    u: telemetry.queryCoord.u ?? telemetry.queryCoord.x ?? 0,
    v: telemetry.queryCoord.v ?? telemetry.queryCoord.y ?? 0,
    w: 0,
  } : null;

  return {
    tick: (telemetry.tick ?? Date.now()) as Tick,
    timestamp: Date.now() as EpochMs,
    towers: sx1Towers,
    activeTowers,
    candidates,
    winner: winnerId,
    queryCoord,
    routingStatus: mapProcessingStateToRoutingStatus(telemetry.processingState),
    globalCoherence: telemetry.globalCoherence ?? 0.5,
    snr: telemetry.snr ?? 5,
    entropy: computeAlignmentEntropy(towers),
    atpAvailable: telemetry.atpAvailable ?? 0.8,
    stress: telemetry.stress ?? 0.2,
  };
}

// =============================================================================
// FULL PIPELINE
// =============================================================================

export interface SX1ProcessingResult {
  somaticState: SomaticState;
  action: AutonomicAction;
  reason: string;
  confidence: number;
  hasWitnessReceipt: boolean;
}

/**
 * processTelemetryForSX1 - Full pipeline from tower grid to SX1 recommendation
 */
export function processTelemetryForSX1(
  towerGrid: TowerGrid,
  telemetry: TelemetryState
): SX1ProcessingResult {
  const snapshot = buildTelemetrySnapshot(towerGrid, telemetry);
  const recommendation = autonomicRegulation(snapshot);

  return {
    somaticState: recommendation.somaticState,
    action: recommendation.action,
    reason: recommendation.reason,
    confidence: recommendation.confidence,
    hasWitnessReceipt: recommendation.witnessReceipt !== null,
  };
}

/**
 * createSnapshot - Helper to create a valid TelemetrySnapshot with defaults
 */
export function createSnapshot(partial: Partial<TelemetrySnapshot> & {
  tick: number;
}): TelemetrySnapshot {
  return {
    tick: partial.tick as Tick,
    timestamp: (partial.timestamp ?? Date.now()) as EpochMs,
    towers: partial.towers ?? [],
    activeTowers: partial.activeTowers ?? [],
    candidates: partial.candidates ?? [],
    winner: partial.winner ?? null,
    queryCoord: partial.queryCoord ?? null,
    routingStatus: partial.routingStatus ?? 'IDLE',
    globalCoherence: partial.globalCoherence ?? 0.5,
    snr: partial.snr ?? 5,
    entropy: partial.entropy ?? 0.3,
    atpAvailable: partial.atpAvailable ?? 0.8,
    stress: partial.stress ?? 0.2,
  };
}

// =============================================================================
// LOGGING
// =============================================================================

export function logSX1State(result: SX1ProcessingResult): void {
  const state = result.somaticState;
  
  console.log(`[SX1] ─────────────────────────────────────────`);
  console.log(`[SX1] Routing: ${state.routingStatus} | Winner: ${state.winner || 'none'}`);
  console.log(`[SX1] Stress: ${state.stressLevel} (${(state.stress * 100).toFixed(1)}%)`);
  console.log(`[SX1] Load: ${state.cognitiveLoad} | Candidates: ${state.candidateCount}`);
  console.log(`[SX1] Coherence: ${(state.coherence * 100).toFixed(1)}% | Entropy: ${(state.entropy * 100).toFixed(1)}%`);
  
  if (result.action !== 'NONE') {
    console.log(`[SX1] ⚠️  ACTION: ${result.action} (${(result.confidence * 100).toFixed(0)}% confidence)`);
    console.log(`[SX1]    Reason: ${result.reason}`);
  }
  
  console.log(`[SX1] ─────────────────────────────────────────`);
}
