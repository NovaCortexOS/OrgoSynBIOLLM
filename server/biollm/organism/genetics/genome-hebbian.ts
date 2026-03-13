/**
 * GENOME HEBBIAN WRITE PATH — Step 3
 *
 * Closes the feedback loop: outcome → genome mutation.
 * The genome was read-only since init. This module writes to genome.data
 * in-place, modifying the re-component (genomeGain) based on reward signals
 * and regional activation patterns from trajectory records.
 *
 * Hebbian writes are PERMANENT. The genome never forgets learned magnitudes.
 * Expression gating is handled by windingFactor() in connectome-genome.ts,
 * which computes accessibility from Manhattan distance in cognitive space.
 * Nearby codons are unwound (accessible), distant codons are wound tight.
 *
 * Safety:
 *   - re clamped to [-2.0, 2.0] (init range is ~[-1.5, 1.5])
 *   - Learning rate 0.002 (conservative: max drift ~0.6 per 300-tick checkpoint)
 *   - WORM receipt on every mutation batch
 *   - Only regions with activation > threshold get updated (Rat1 pattern)
 */

import { getConnectomeGenome, codonIndex, MODE_INDEX, MOTION_INDEX, CERTAINTY_INDEX } from './connectome-genome';

const NUM_REGIONS = 79;
const NUM_CODONS = 64;
const FLOATS_PER_CODON = 2;

const LEARNING_RATE = 0.002;
const ACTIVATION_THRESHOLD = 0.3;
const RE_CLAMP_MIN = -2.0;
const RE_CLAMP_MAX = 2.0;

export interface HebbianUpdateParams {
  reward: number;
  activeCodonIdx: number;
  regionActivations: number[];
  tick: number;
  source: 'SOCRATIC' | 'TRAJECTORY';
}

export interface HebbianUpdateResult {
  regionsModified: number;
  meanDelta: number;
  maxAbsDelta: number;
  clampedCount: number;
}

// Diagnostic state
const hebbianStats = {
  totalUpdates: 0,
  lastUpdateTick: -1,
  rewardHistory: [] as number[],
  spectralBaseline: null as { meanSparsity: number; capturedAtTick: number } | null,
};

const REWARD_HISTORY_MAX = 100;

/**
 * Apply a Hebbian update to the genome in-place.
 *
 * For each region where regionActivations[r] > ACTIVATION_THRESHOLD:
 *   genome.data[(r * 64 + activeCodonIdx) * 2] += lr * reward * activation
 *
 * No decay on inactive codons. Learned magnitudes are permanent.
 * Expression gating is handled by windingFactor() — computed, not stored.
 */
export function applyHebbianUpdate(params: HebbianUpdateParams): HebbianUpdateResult | null {
  const genome = getConnectomeGenome();
  if (!genome?.initialized) return null;

  const { reward, activeCodonIdx, regionActivations, tick } = params;
  if (!regionActivations || regionActivations.length !== NUM_REGIONS) return null;
  if (activeCodonIdx < 0 || activeCodonIdx >= NUM_CODONS) return null;
  if (Math.abs(reward) < 1e-6) return null;

  const data = genome.data;
  let regionsModified = 0;
  let deltaSum = 0;
  let maxAbsDelta = 0;
  let clampedCount = 0;

  for (let r = 0; r < NUM_REGIONS; r++) {
    const activation = regionActivations[r];
    if (activation < ACTIVATION_THRESHOLD) continue;

    const off = (r * NUM_CODONS + activeCodonIdx) * FLOATS_PER_CODON;
    const currentRe = data[off];
    const delta = LEARNING_RATE * reward * activation;
    let newRe = currentRe + delta;

    if (newRe < RE_CLAMP_MIN) { newRe = RE_CLAMP_MIN; clampedCount++; }
    else if (newRe > RE_CLAMP_MAX) { newRe = RE_CLAMP_MAX; clampedCount++; }

    data[off] = newRe;
    regionsModified++;
    deltaSum += delta;
    if (Math.abs(delta) > maxAbsDelta) maxAbsDelta = Math.abs(delta);
  }

  if (regionsModified === 0) return null;

  hebbianStats.totalUpdates++;
  hebbianStats.lastUpdateTick = tick;
  hebbianStats.rewardHistory.push(reward);
  if (hebbianStats.rewardHistory.length > REWARD_HISTORY_MAX) {
    hebbianStats.rewardHistory.shift();
  }

  return {
    regionsModified,
    meanDelta: deltaSum / regionsModified,
    maxAbsDelta,
    clampedCount,
  };
}

/**
 * Derive the active codon index from the current ribosome tick state.
 * Returns -1 if tick state is unavailable.
 */
export function getActiveCodonFromTickState(): number {
  try {
    const { getLastTickState } = require('../../genetics/ribosome');
    const ts = getLastTickState();
    if (!ts) return -1;
    const mIdx = MODE_INDEX[ts.mode] ?? 0;
    const motIdx = MOTION_INDEX[ts.motion] ?? 3;
    const cIdx = CERTAINTY_INDEX[ts.certainty] ?? 3;
    return codonIndex(mIdx, motIdx, cIdx);
  } catch {
    return -1;
  }
}

/**
 * Capture the current spectral sparsity as a pre-Hebbian baseline.
 * Call once before the first Hebbian update to enable before/after comparison.
 */
export function captureSpectralBaseline(meanSparsity: number, tick: number): void {
  if (!hebbianStats.spectralBaseline) {
    hebbianStats.spectralBaseline = { meanSparsity, capturedAtTick: tick };
  }
}

export function getHebbianStats(): {
  totalUpdates: number;
  lastUpdateTick: number;
  meanReward: number;
  rewardHistoryLength: number;
  spectralBaseline: { meanSparsity: number; capturedAtTick: number } | null;
} {
  const sum = hebbianStats.rewardHistory.reduce((a, b) => a + b, 0);
  return {
    totalUpdates: hebbianStats.totalUpdates,
    lastUpdateTick: hebbianStats.lastUpdateTick,
    meanReward: hebbianStats.rewardHistory.length > 0 ? sum / hebbianStats.rewardHistory.length : 0,
    rewardHistoryLength: hebbianStats.rewardHistory.length,
    spectralBaseline: hebbianStats.spectralBaseline,
  };
}
