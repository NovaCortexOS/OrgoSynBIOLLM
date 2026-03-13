/**
 * Proprioceptive Nerve - Read-Only Telemetry Tap
 * 
 * INVARIANTS:
 * - Read-only: No setters, no mutations, no actuation
 * - Derivative-only: Computes gradients and rates, not raw values
 * - Single snapshot input: All outputs derived from one TelemetrySnapshot
 * - No PAP imports: Substrate-independent
 * 
 * This module transforms raw telemetry into "body sense" - the proprioceptive
 * vector that represents what the system "feels" about its own state.
 */

import {
  TelemetrySnapshot,
  ProprioceptiveVector,
  TowerState,
  SX1_CONSTANTS,
} from './sx1-types';

// ============================================================================
// HISTORY BUFFER - For gradient computation
// ============================================================================

interface HistoryEntry {
  readonly tick: number;
  readonly timestamp: number;
  readonly alignment: number;
  readonly coherence: number;
  readonly stress: number;
  readonly entropy: number;
  readonly candidateCount: number;
}

const HISTORY_SIZE = 10;
let historyBuffer: HistoryEntry[] = [];

function addToHistory(snapshot: TelemetrySnapshot): void {
  const entry: HistoryEntry = {
    tick: snapshot.tick,
    timestamp: snapshot.timestamp,
    alignment: computeAverageAlignment(snapshot.towers),
    coherence: snapshot.globalCoherence,
    stress: snapshot.stress,
    entropy: snapshot.entropy,
    candidateCount: snapshot.candidates.length,
  };
  
  historyBuffer.push(entry);
  if (historyBuffer.length > HISTORY_SIZE) {
    historyBuffer = historyBuffer.slice(-HISTORY_SIZE);
  }
}

function computeAverageAlignment(towers: readonly TowerState[]): number {
  if (towers.length === 0) return 0;
  const sum = towers.reduce((acc, t) => acc + t.alignment, 0);
  return sum / towers.length;
}

// ============================================================================
// GRADIENT COMPUTATION
// ============================================================================

function computeGradient(current: number, field: keyof HistoryEntry): number {
  if (historyBuffer.length < 2) return 0;
  
  const recent = historyBuffer.slice(-3);
  if (recent.length < 2) return 0;
  
  const oldest = recent[0];
  const newest = recent[recent.length - 1];
  
  const timeDelta = newest.timestamp - oldest.timestamp;
  if (timeDelta === 0) return 0;
  
  const valueDelta = (newest[field] as number) - (oldest[field] as number);
  
  // Normalize to per-second rate, then clamp to [-1, 1]
  const gradient = (valueDelta / timeDelta) * 1000;
  return Math.max(-1, Math.min(1, gradient));
}

// ============================================================================
// BASIN DYNAMICS
// ============================================================================

function computeBasinEntropy(snapshot: TelemetrySnapshot): number {
  // Basin entropy is high when:
  // - Many candidates with similar alignment
  // - No clear winner
  // - High system entropy
  
  if (snapshot.candidates.length === 0) return 0;
  
  const candidateTowers = snapshot.towers.filter(t => 
    snapshot.candidates.includes(t.id)
  );
  
  if (candidateTowers.length <= 1) return 0.1; // Low entropy with single candidate
  
  // Compute alignment variance among candidates
  const alignments = candidateTowers.map(t => t.alignment);
  const mean = alignments.reduce((a, b) => a + b, 0) / alignments.length;
  const variance = alignments.reduce((acc, a) => acc + Math.pow(a - mean, 2), 0) / alignments.length;
  
  // Low variance = high entropy (hard to choose)
  // High variance = low entropy (clear winner)
  const normalizedVariance = Math.min(1, variance * 10);
  const entropyFromVariance = 1 - normalizedVariance;
  
  // Blend with system entropy
  return (entropyFromVariance + snapshot.entropy) / 2;
}

function computeBasinDepth(snapshot: TelemetrySnapshot): number {
  // Basin depth represents how "committed" we are to the current attractor
  // Deep = high alignment + high coherence + stable
  // Shallow = still exploring
  
  if (!snapshot.winner) return 0;
  
  const winnerTower = snapshot.towers.find(t => t.id === snapshot.winner);
  if (!winnerTower) return 0;
  
  const alignmentContrib = winnerTower.alignment;
  const coherenceContrib = winnerTower.coherence;
  const statusContrib = snapshot.routingStatus === 'CAPTURE' ? 0.3 : 
                        snapshot.routingStatus === 'CRYSTALLIZING' ? 0.5 : 0;
  
  return Math.min(1, (alignmentContrib + coherenceContrib + statusContrib) / 2.3);
}

function computeBasinStability(snapshot: TelemetrySnapshot): number {
  // Stability is high when:
  // - Winner is consistent across recent history
  // - Low stress
  // - Low entropy
  
  const stressContrib = 1 - snapshot.stress;
  const entropyContrib = 1 - snapshot.entropy;
  const coherenceContrib = snapshot.globalCoherence;
  
  return (stressContrib + entropyContrib + coherenceContrib) / 3;
}

// ============================================================================
// RESOURCE & METABOLIC STATE
// ============================================================================

function computeMetabolicRate(snapshot: TelemetrySnapshot): number {
  // Metabolic rate based on:
  // - Number of active towers (more = more consumption)
  // - Routing status (CAPTURE/CRYSTALLIZING = high consumption)
  // - Candidate count
  
  const activeTowerContrib = Math.min(1, snapshot.activeTowers.length / 10);
  const statusContrib = 
    snapshot.routingStatus === 'CRYSTALLIZING' ? 0.9 :
    snapshot.routingStatus === 'CAPTURE' ? 0.7 :
    snapshot.routingStatus === 'ORBIT' ? 0.5 :
    0.2;
  const candidateContrib = Math.min(1, snapshot.candidates.length / 10);
  
  return (activeTowerContrib + statusContrib + candidateContrib) / 3;
}

// ============================================================================
// COMPETITION DYNAMICS
// ============================================================================

function computeCompetitionIntensity(snapshot: TelemetrySnapshot): number {
  // Competition intensity is high when:
  // - Many candidates
  // - Similar alignment scores
  // - No clear winner yet
  
  if (snapshot.candidates.length <= 1) return 0;
  
  const candidateTowers = snapshot.towers.filter(t => 
    snapshot.candidates.includes(t.id)
  );
  
  // Count candidates
  const countContrib = Math.min(1, snapshot.candidates.length / 8);
  
  // Compute how close the top candidates are
  const sortedByAlignment = [...candidateTowers].sort((a, b) => b.alignment - a.alignment);
  let closenessContrib = 0;
  if (sortedByAlignment.length >= 2) {
    const gap = sortedByAlignment[0].alignment - sortedByAlignment[1].alignment;
    closenessContrib = 1 - Math.min(1, gap * 5); // Small gap = high competition
  }
  
  // No winner yet = higher competition
  const noWinnerContrib = snapshot.winner ? 0 : 0.3;
  
  return Math.min(1, countContrib * 0.4 + closenessContrib * 0.4 + noWinnerContrib);
}

function computeWinnerCertainty(snapshot: TelemetrySnapshot): number {
  // Certainty about current winner
  
  if (!snapshot.winner) return 0;
  
  const winnerTower = snapshot.towers.find(t => t.id === snapshot.winner);
  if (!winnerTower) return 0;
  
  // Based on winner's alignment and SNR
  const alignmentContrib = winnerTower.alignment;
  const snrContrib = Math.min(1, winnerTower.snr / 10);
  
  // How much better is winner than second place?
  const otherCandidates = snapshot.towers
    .filter(t => t.id !== snapshot.winner && snapshot.candidates.includes(t.id))
    .sort((a, b) => b.alignment - a.alignment);
  
  let gapContrib = 1; // Default high if no other candidates
  if (otherCandidates.length > 0) {
    const gap = winnerTower.alignment - otherCandidates[0].alignment;
    gapContrib = Math.min(1, gap * 3);
  }
  
  return (alignmentContrib * 0.4 + snrContrib * 0.3 + gapContrib * 0.3);
}

// ============================================================================
// DEFORMATION VELOCITY
// ============================================================================

function computeDeformationVelocity(): number {
  // How fast is the attractor landscape changing?
  // Based on volatility in recent history
  
  if (historyBuffer.length < 3) return 0;
  
  const recent = historyBuffer.slice(-5);
  
  // Compute volatility of coherence and alignment
  let totalChange = 0;
  for (let i = 1; i < recent.length; i++) {
    totalChange += Math.abs(recent[i].coherence - recent[i - 1].coherence);
    totalChange += Math.abs(recent[i].alignment - recent[i - 1].alignment);
    totalChange += Math.abs(recent[i].stress - recent[i - 1].stress);
  }
  
  const avgChange = totalChange / ((recent.length - 1) * 3);
  return Math.min(1, avgChange * 5);
}

// ============================================================================
// MAIN TAP FUNCTION
// ============================================================================

/**
 * readOnlyTap - Derive proprioceptive vector from telemetry snapshot
 * 
 * This is the main entry point for the proprioceptive nerve.
 * It takes a single TelemetrySnapshot and returns a ProprioceptiveVector
 * representing the system's "body sense".
 * 
 * @param snapshot - The current telemetry state
 * @returns ProprioceptiveVector - The derived body sense
 */
export function readOnlyTap(snapshot: TelemetrySnapshot): ProprioceptiveVector {
  // Add to history for gradient computation
  addToHistory(snapshot);
  
  // Compute gradients
  const alignmentGradient = computeGradient(
    computeAverageAlignment(snapshot.towers),
    'alignment'
  );
  const coherenceGradient = computeGradient(snapshot.globalCoherence, 'coherence');
  const stressGradient = computeGradient(snapshot.stress, 'stress');
  
  // Compute basin dynamics
  const basinEntropy = computeBasinEntropy(snapshot);
  const basinDepth = computeBasinDepth(snapshot);
  const basinStability = computeBasinStability(snapshot);
  
  // Compute resource state
  const metabolicRate = computeMetabolicRate(snapshot);
  
  // Compute stress & inhibition
  const inhibition = computeInhibition(snapshot);
  
  // Compute competition dynamics
  const competitionIntensity = computeCompetitionIntensity(snapshot);
  const winnerCertainty = computeWinnerCertainty(snapshot);
  
  // Compute deformation velocity
  const deformationVelocity = computeDeformationVelocity();
  
  return Object.freeze({
    // Gradients
    alignmentGradient,
    coherenceGradient,
    deformationVelocity,
    
    // Basin Dynamics
    basinEntropy,
    basinDepth,
    basinStability,
    
    // Resource State
    atpFraction: snapshot.atpAvailable,
    metabolicRate,
    
    // Stress & Inhibition
    stress: snapshot.stress,
    stressGradient,
    inhibition,
    
    // Competition State
    competitionIntensity,
    winnerCertainty,
  });
}

function computeInhibition(snapshot: TelemetrySnapshot): number {
  // Inhibition increases with:
  // - High stress
  // - High entropy
  // - Many candidates competing
  
  const stressContrib = snapshot.stress > SX1_CONSTANTS.STRESS_DAMPEN_THRESHOLD 
    ? 0.5 
    : snapshot.stress * 0.3;
  
  const entropyContrib = snapshot.entropy > SX1_CONSTANTS.ENTROPY_CLARIFY_THRESHOLD
    ? 0.3
    : snapshot.entropy * 0.2;
  
  const competitionContrib = Math.min(0.2, snapshot.candidates.length * 0.02);
  
  return Math.min(1, stressContrib + entropyContrib + competitionContrib);
}

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

/**
 * Get the current history buffer size (for diagnostics)
 */
export function getHistoryBufferSize(): number {
  return historyBuffer.length;
}

/**
 * Clear history buffer (for testing)
 */
export function clearHistoryBuffer(): void {
  historyBuffer = [];
}

/**
 * Get a copy of the history buffer (for diagnostics)
 */
export function getHistorySnapshot(): readonly HistoryEntry[] {
  return [...historyBuffer];
}
