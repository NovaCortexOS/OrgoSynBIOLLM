/**
 * PATCH 1: SX1 Telemetry Bridge
 * 
 * PURPOSE: Connect the tower grid telemetry to SX1's proprioceptive system.
 * This is the "optic nerve" that lets SX1 see what the organism is doing.
 * 
 * LOCATION: Add this to your percept-emitter.ts or create as new file
 * and import into the percept emission pipeline.
 * 
 * WIRING: Call `processTelemetryForSX1()` every time a percept packet is built.
 */

import {
  processTelemetry,
  createSnapshot,
  type TelemetrySnapshot,
  type TowerState,
  type RoutingStatus,
  type AutonomicRecommendation,
  type SomaticState,
} from './sx1'; // Adjust path to your SX1 module location

// ============================================================================
// TYPE DEFINITIONS (match your existing tower grid types)
// ============================================================================

/**
 * Adapt these interfaces to match your actual tower grid types.
 * These are based on the console output showing tower competition.
 */
interface TowerGridTower {
  id: string;
  name?: string;
  alignmentScore: number;
  phaseCoherence: number;
  signalStrength: number;
  isCandidate: boolean;
  isWinner: boolean;
  luminescence?: number;
  eigenfrequency?: number;
}

interface TelemetryState {
  tick: number;
  processingState: 'IDLE' | 'ORBITING' | 'LOCKED' | 'CRYSTALLIZING' | 'NO_MATCH';
  winner: string | null;
  globalCoherence: number;
  snr: number;
  atpAvailable: number;
  stress: number;
  queryCoord?: { x: number; y: number; magnitude: number };
}

interface TowerGrid {
  towers: TowerGridTower[];
  activeTowerIds: string[];
  candidateIds: string[];
}

// ============================================================================
// PROCESSING STATE → ROUTING STATUS MAPPING
// ============================================================================

function mapProcessingStateToRoutingStatus(state: TelemetryState['processingState']): RoutingStatus {
  switch (state) {
    case 'IDLE':
      return 'IDLE';
    case 'ORBITING':
      return 'ORBIT';
    case 'LOCKED':
      return 'CAPTURE';
    case 'CRYSTALLIZING':
      return 'CRYSTALLIZING';
    case 'NO_MATCH':
      return 'NO_MATCH';
    default:
      return 'ORBIT';
  }
}

// ============================================================================
// TOWER GRID → SX1 TOWER STATE CONVERSION
// ============================================================================

function convertTowerToSX1Format(tower: TowerGridTower, winnerId: string | null): TowerState {
  return {
    id: tower.id,
    name: tower.name || tower.id,
    alignment: tower.alignmentScore,
    activation: tower.luminescence ?? tower.signalStrength,
    coherence: tower.phaseCoherence,
    snr: tower.signalStrength,
    isActive: tower.signalStrength > 0.1, // Threshold for "active"
    isCandidate: tower.isCandidate,
    isWinner: tower.id === winnerId,
  };
}

// ============================================================================
// ENTROPY COMPUTATION
// ============================================================================

/**
 * Compute alignment entropy from tower states.
 * High entropy = many towers with similar alignment (hard to choose)
 * Low entropy = clear winner stands out
 */
function computeAlignmentEntropy(towers: TowerGridTower[]): number {
  const candidates = towers.filter(t => t.isCandidate);
  if (candidates.length <= 1) return 0.1; // Low entropy with single candidate

  // Compute alignment distribution
  const alignments = candidates.map(t => t.alignmentScore);
  const sum = alignments.reduce((a, b) => a + b, 0);
  if (sum === 0) return 1.0; // Maximum entropy if no signal

  // Normalize to probabilities
  const probs = alignments.map(a => a / sum);

  // Shannon entropy (normalized to 0-1)
  const maxEntropy = Math.log2(candidates.length);
  if (maxEntropy === 0) return 0;

  const entropy = -probs.reduce((acc, p) => {
    if (p > 0) return acc + p * Math.log2(p);
    return acc;
  }, 0);

  return Math.min(1, entropy / maxEntropy);
}

// ============================================================================
// MAIN BRIDGE FUNCTION
// ============================================================================

/**
 * buildTelemetrySnapshot - Convert tower grid state to SX1 TelemetrySnapshot
 * 
 * Call this function with your current tower grid and telemetry state
 * to create a snapshot that SX1 can process.
 */
export function buildTelemetrySnapshot(
  towerGrid: TowerGrid,
  telemetry: TelemetryState
): TelemetrySnapshot {
  const sx1Towers = towerGrid.towers.map(t => 
    convertTowerToSX1Format(t, telemetry.winner)
  );

  return createSnapshot({
    tick: telemetry.tick,
    timestamp: Date.now(),
    towers: sx1Towers,
    activeTowers: towerGrid.activeTowerIds,
    candidates: towerGrid.candidateIds,
    winner: telemetry.winner,
    queryCoord: telemetry.queryCoord ?? null,
    routingStatus: mapProcessingStateToRoutingStatus(telemetry.processingState),
    globalCoherence: telemetry.globalCoherence,
    snr: telemetry.snr,
    entropy: computeAlignmentEntropy(towerGrid.towers),
    atpAvailable: telemetry.atpAvailable,
    stress: telemetry.stress,
  });
}

// ============================================================================
// CONVENIENCE: FULL PIPELINE
// ============================================================================

export interface SX1ProcessingResult {
  somaticState: SomaticState;
  action: AutonomicRecommendation['action'];
  reason: string;
  confidence: number;
  hasWitnessReceipt: boolean;
}

/**
 * processTelemetryForSX1 - Full pipeline from tower grid to SX1 recommendation
 * 
 * This is the main function to call in your percept emission path.
 * 
 * @example
 * ```typescript
 * // In your percept-emitter.ts or similar:
 * import { processTelemetryForSX1 } from './sx1-telemetry-bridge';
 * 
 * function emitPercept(towerGrid, telemetry) {
 *   const sx1Result = processTelemetryForSX1(towerGrid, telemetry);
 *   
 *   return {
 *     ...basePercept,
 *     somaticState: sx1Result.somaticState,
 *     sx1Action: sx1Result.action,
 *     sx1Reason: sx1Result.reason,
 *   };
 * }
 * ```
 */
export function processTelemetryForSX1(
  towerGrid: TowerGrid,
  telemetry: TelemetryState
): SX1ProcessingResult {
  // Build snapshot
  const snapshot = buildTelemetrySnapshot(towerGrid, telemetry);

  // Process through SX1
  const recommendation = processTelemetry(snapshot);

  return {
    somaticState: recommendation.somaticState,
    action: recommendation.action,
    reason: recommendation.reason,
    confidence: recommendation.confidence,
    hasWitnessReceipt: recommendation.witnessReceipt !== null,
  };
}

// ============================================================================
// LOGGING HELPER
// ============================================================================

/**
 * logSX1State - Human-readable logging for debugging
 */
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
