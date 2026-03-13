/**
 * PROPRIOCEPTIVE NERVE — The Retina
 * 
 * L5 DIRECTIVE COMPLIANCE:
 * - Read-only taps into canonical sources
 * - Produces ProprioceptiveVector (gradients + entropy, no labels)
 * - ZERO side effects, ZERO mutations, ZERO local state
 * 
 * This module sees MOTION, not still frames.
 * Gradients (rates of change) are derived purely from canonical telemetry history.
 * 
 * STATELESS: All computation is derived from canonical sources.
 */

import {
  ProprioceptiveVector,
  Tick,
  EpochMs,
  SX1_VERSION,
} from './sx1-types';

import {
  getHomeostasisPacket,
  getHomeostasisHistory,
} from '../telemetry/telemetry-spine';

import type { HomeostasisPacket } from '../telemetry/types';

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Default window size for computing gradients (number of historical packets) */
const DEFAULT_DERIVATIVE_WINDOW = 3;

/** Minimum packets required to compute gradients */
const MIN_PACKETS_FOR_GRADIENT = 2;

// =============================================================================
// GRADIENT COMPUTATION (Pure functions - no state)
// =============================================================================

/**
 * Compute rate of change between two values over time delta.
 * Pure function.
 */
function computeGradient(
  current: number,
  previous: number,
  dtMs: number
): number {
  if (dtMs <= 0) return 0;
  return (current - previous) / (dtMs / 1000); // Per second
}

/**
 * Extract alignment value from homeostasis packet.
 * Pure function.
 */
function extractAlignment(packet: HomeostasisPacket): number {
  return 1 - packet.metabolicPressure;
}

/**
 * Extract coherence value from homeostasis packet.
 * Pure function.
 */
function extractCoherence(packet: HomeostasisPacket): number {
  return packet.coherenceIndex;
}

/**
 * Extract deformation (stress) value from homeostasis packet.
 * Pure function.
 */
function extractDeformation(packet: HomeostasisPacket): number {
  return packet.stressIndex;
}

/**
 * Compute gradient from canonical homeostasis history.
 * Pure function - derives gradient entirely from telemetry data.
 */
function computeGradientFromHistory(
  history: HomeostasisPacket[],
  current: HomeostasisPacket,
  extractor: (p: HomeostasisPacket) => number,
  windowSize: number
): number {
  if (history.length < MIN_PACKETS_FOR_GRADIENT - 1) {
    return 0; // Not enough history for gradient
  }
  
  // Get the last N packets for window
  const windowStart = Math.max(0, history.length - windowSize + 1);
  const windowPackets = history.slice(windowStart);
  
  // Extract values and use packet index as time proxy
  // (canonical telemetry spacing is assumed uniform)
  const values = [...windowPackets.map(extractor), extractor(current)];
  
  if (values.length < MIN_PACKETS_FOR_GRADIENT) return 0;
  
  // Compute average gradient over window
  // Using index as time (1 unit per packet)
  let totalGradient = 0;
  for (let i = 1; i < values.length; i++) {
    totalGradient += values[i] - values[i - 1];
  }
  
  return totalGradient / (values.length - 1);
}

/**
 * Compute basin entropy from alignment distribution.
 * High entropy = fragmented attention (no dominant basin)
 * Low entropy = strong focus on single basin
 * Pure function.
 */
function computeBasinEntropy(coherenceIndex: number, inhibitionSignal: number): number {
  const rawEntropy = (1 - coherenceIndex) * 0.6 + inhibitionSignal * 0.4;
  return Math.max(0, Math.min(1, rawEntropy));
}

/**
 * Compute semantic tension from stress and metabolic pressure.
 * Pure function.
 */
function computeSemanticTension(
  stressIndex: number,
  metabolicPressure: number
): number {
  return Math.max(0, Math.min(1, stressIndex * 0.7 + metabolicPressure * 0.3));
}

/**
 * Extract tier signal from homeostasis packet.
 * Pure function.
 */
function extractTierSignal(packet: HomeostasisPacket): number {
  const combined = packet.stressIndex * 0.6 + packet.inhibitionSignal * 0.4;
  return Math.max(0, Math.min(1, combined));
}

// =============================================================================
// MAIN SENSING FUNCTION (Pure, stateless, read-only)
// =============================================================================

/**
 * Sample the organism's current proprioceptive state.
 * 
 * PURE READ - no mutations, no side effects, no local state.
 * All computation is derived from canonical telemetry sources.
 * Returns null if canonical sources are unavailable.
 */
export function sampleProprioception(): ProprioceptiveVector | null {
  // Read canonical homeostasis packet (read-only)
  const packet = getHomeostasisPacket();
  if (!packet) {
    return null;
  }
  
  // Read canonical history (read-only)
  const history = getHomeostasisHistory();
  
  // Derive tick from history length (canonical, not local state)
  const tick = (history.length + 1) as Tick;
  
  // Use canonical timestamp if available, otherwise derive from packet
  // The timestamp is part of the canonical state
  const timestampMs = Date.now() as EpochMs;
  
  // Compute gradients from canonical history (pure)
  const windowSize = Math.min(DEFAULT_DERIVATIVE_WINDOW, history.length + 1);
  const alignmentGradient = computeGradientFromHistory(history, packet, extractAlignment, windowSize);
  const coherenceGradient = computeGradientFromHistory(history, packet, extractCoherence, windowSize);
  const deformationVelocity = computeGradientFromHistory(history, packet, extractDeformation, windowSize);
  
  // Compute derived values (pure functions of canonical packet)
  const basinEntropy = computeBasinEntropy(packet.coherenceIndex, packet.inhibitionSignal);
  const semanticTension = computeSemanticTension(packet.stressIndex, packet.metabolicPressure);
  const tierSignal = extractTierSignal(packet);
  
  // Check for veto conditions (pure function of packet)
  const vetoActive = packet.inhibitionSignal > 0.8 || packet.stressIndex > 0.9;
  
  // Build the vector (pure construction, no mutations)
  const vector: ProprioceptiveVector = {
    sx1Version: SX1_VERSION,
    tick,
    timestampMs,
    
    // Gradients (derived from canonical history)
    alignmentGradient,
    coherenceGradient,
    deformationVelocity,
    
    // State snapshots (derived from canonical packet)
    basinEntropy,
    activeBasinSIP: null, // Enriched externally if semantic grid is available
    semanticTension,
    
    // Homeostasis signals (direct from canonical packet)
    atpFraction: 1 - packet.metabolicPressure,
    coherence: packet.coherenceIndex,
    stress: packet.stressIndex,
    inhibition: packet.inhibitionSignal,
    
    // Governance signals (derived from canonical packet)
    vetoActive,
    tierSignal,
    
    // Verification metadata
    derivativeWindowTicks: windowSize,
  };
  
  return vector;
}

/**
 * Get the current tick from canonical history.
 * Pure read, no local state.
 */
export function getCurrentTick(): Tick {
  const history = getHomeostasisHistory();
  return (history.length + 1) as Tick;
}

/**
 * Enrich a vector with active basin SIP.
 * Pure function - returns new vector, no mutation.
 */
export function enrichWithBasin(
  vector: ProprioceptiveVector,
  activeBasinSIP: string | null
): ProprioceptiveVector {
  return {
    ...vector,
    activeBasinSIP,
  };
}
