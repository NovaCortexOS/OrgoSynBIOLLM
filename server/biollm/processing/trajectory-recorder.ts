/**
 * TRAJECTORY RECORDER — Self-Referential Loop Persistence
 *
 * Records Q -> A -> B trajectories to PostgreSQL:
 *   Forward pass: observation Q routes through manifold to attractor A
 *   Return pass: A's vec16d is scored as a query, landing on attractor B
 *   delta_ba = ||B - A|| is the self-referential signal
 *
 * The return pass is mandatory. Without it, this is a routing log, not
 * a trajectory record. If the forward winner has no vec16d, the entire
 * record is skipped.
 *
 * Table: organism_trajectories (matches V3NSE for bilateral comparison)
 */

import { db } from '../../db';
import { organismTrajectories } from '@shared/schema';
import { getGlobalBasinEngine, type NeuralBasin } from '../organism/basin';
import { euclidean16d } from '../organism/manifold/jl-procrustes';
import { getBasinModeBoost } from '../organism/mode-layer/mode-modulator';
import type { ModeGainVector } from '../organism/mode-layer/mode-types';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export type TrajectorySource = 'SOCRATIC' | 'COUNSEL' | 'DMN' | 'BRIDGE' | 'QUERY';

export interface ReturnPassResult {
  returnWinnerBasinId: string;
  returnWinnerScore: number;
  returnActivatedBasinIds: string[];
  returnNeighborhood: string;
  returnVec16d: Float32Array;
  deltaBA: number;
  converged: boolean;
}

export interface TrajectoryEntry {
  tick: number;
  source: TrajectorySource;
  queryText: string;
  queryVector16d?: number[];
  phase?: string;
  winnerBasinId: string;
  winnerScore?: number;
  winnerDistance?: number;
  runnerUpBasinId?: string;
  runnerUpScore?: number;
  competitiveGap?: number;
  activatedBasinIds?: string[];
  tierUsed?: number;
  deltaAQ?: number;
  coherence?: number;
  queryBabelU?: number;
  queryBabelV?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════════

let lastRecordTick = -Infinity;
const FREQUENCY_CAP_TICKS = 10;

const writeBuffer: Array<Record<string, any>> = [];
const BUFFER_MAX = 5;
const FLUSH_INTERVAL_MS = 30_000;
let flushTimer: ReturnType<typeof setInterval> | null = null;

const stats = {
  totalRecords: 0,
  convergedCount: 0,
  aporíaCount: 0,
  synthesisCount: 0,
  ambiguousCount: 0,
  deltaBASum: 0,
  deltaBQSum: 0,
  recentDeltas: [] as number[],
  recentPhaseAngles: [] as number[],
  recentRegionalSnapshots: [] as number[][],
  skippedNoVec16d: 0,
  skippedFrequencyCap: 0,
};

// ═══════════════════════════════════════════════════════════════════════════════
// RETURN PASS SCORER
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Execute the return pass: take A's vec16d, score it against all basins, find B.
 *
 * This is the self-referential step. A's vector is used as a query coordinate
 * and scored against every basin via RBF in 16D. Where it lands (B) tells us
 * whether the manifold's geometry is consistent with its own output.
 *
 * Cost: ~6,600 euclidean16d calls, ~2-5ms. No embedding. No probability field.
 */
export function computeReturnPass(
  forwardWinnerBasinId: string,
  forwardVec16d: Float32Array,
  allBasins: NeuralBasin[],
  modeGains?: ModeGainVector,
): ReturnPassResult | null {
  let bestScore = -Infinity;
  let bestBasin: NeuralBasin | null = null;
  let bestDist = Infinity;

  const scored: Array<{ basin: NeuralBasin; score: number; dist: number }> = [];

  for (const basin of allBasins) {
    if (!basin.vector16d) continue;

    const dist = euclidean16d(forwardVec16d, basin.vector16d);
    const rbfScore = Math.exp(-dist * dist / 2.0);

    // i-Rotation: modulate RBF score with mode boost from the rotated phase
    let score = rbfScore;
    if (modeGains) {
      const modeBoost = getBasinModeBoost(basin, modeGains);
      score = rbfScore * (1 + modeBoost * 0.3);
    }

    scored.push({ basin, score, dist });

    if (score > bestScore) {
      bestScore = score;
      bestBasin = basin;
      bestDist = dist;
    }
  }

  if (!bestBasin || !bestBasin.vector16d) return null;

  // Top-5 activated basin IDs
  scored.sort((a, b) => b.score - a.score);
  const returnActivatedBasinIds = scored.slice(0, 5).map(s => s.basin.id);

  // deltaBA: distance between B's vec16d and A's vec16d (forwardVec16d)
  const deltaBA = euclidean16d(bestBasin.vector16d, forwardVec16d);

  // B's neighborhood label
  const returnNeighborhood = (bestBasin.topic || bestBasin.anchor || bestBasin.id).substring(0, 50);

  return {
    returnWinnerBasinId: bestBasin.id,
    returnWinnerScore: bestScore,
    returnActivatedBasinIds,
    returnNeighborhood,
    returnVec16d: bestBasin.vector16d,
    deltaBA,
    converged: bestBasin.id === forwardWinnerBasinId,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// RECORD TRAJECTORY
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Record a full Q -> A -> B trajectory.
 *
 * The caller provides forward pass data (already computed during routing).
 * This function executes the mandatory return pass, computes deltas,
 * classifies, and persists to PostgreSQL.
 *
 * If A has no vec16d, the entire record is skipped — no return pass = no trajectory.
 */
export async function recordTrajectory(entry: TrajectoryEntry): Promise<void> {
  // Self-start flush timer on first record (defensive — doesn't depend on bootloader)
  if (!flushTimer) {
    startTrajectoryFlusher();
  }

  // 1. Frequency gate
  if (entry.tick - lastRecordTick < FREQUENCY_CAP_TICKS) {
    stats.skippedFrequencyCap++;
    return;
  }

  // 2. Get A's vec16d from the basin engine
  const basinEngine = getGlobalBasinEngine();
  const forwardWinner = basinEngine.getBasin(entry.winnerBasinId);
  if (!forwardWinner?.vector16d) {
    stats.skippedNoVec16d++;
    return;
  }

  // 3. RETURN PASS (mandatory) — i-Rotation: route under next Socratic phase
  const allBasins = basinEngine.getAllBasins();

  let returnModeGains: ModeGainVector | undefined;
  if (entry.phase) {
    try {
      const { getReturnPassModeGains } = require('../genetics/socratic-phase-regimes');
      returnModeGains = getReturnPassModeGains(entry.phase) ?? undefined;
    } catch { /* phase regimes not loaded */ }
  }

  const returnPass = computeReturnPass(
    entry.winnerBasinId, forwardWinner.vector16d, allBasins, returnModeGains
  );
  if (!returnPass) {
    stats.skippedNoVec16d++;
    return;
  }

  lastRecordTick = entry.tick;

  // 4. Compute deltaBQ if Q's vec16d available
  let deltaBQ: number | null = null;
  if (entry.queryVector16d && returnPass.returnVec16d) {
    const qVec = new Float32Array(entry.queryVector16d);
    deltaBQ = euclidean16d(returnPass.returnVec16d, qVec);
  }

  // 4b. Phase angles in Babel (u,v) space
  const aU = forwardWinner.center.u;
  const aV = forwardWinner.center.v;

  let deltaAqPhase: number | null = null;
  if (entry.queryBabelU != null && entry.queryBabelV != null) {
    deltaAqPhase = Math.atan2(aV - entry.queryBabelV, aU - entry.queryBabelU);
  }

  let deltaBaPhase: number | null = null;
  const returnBasin = basinEngine.getBasin(returnPass.returnWinnerBasinId);
  if (returnBasin) {
    deltaBaPhase = Math.atan2(returnBasin.center.v - aV, returnBasin.center.u - aU);
  }

  // Absolute phases: position on Babel (u,v) unit circle
  let qPhase: number | null = null;
  if (entry.queryBabelU != null && entry.queryBabelV != null) {
    qPhase = Math.atan2(entry.queryBabelV, entry.queryBabelU);
  }

  const aPhase = Math.atan2(aV, aU);  // A always has center

  let bPhase: number | null = null;
  if (returnBasin) {
    bPhase = Math.atan2(returnBasin.center.v, returnBasin.center.u);
  }

  // 5. Classification uses delta_ba exclusively
  const { deltaBA, converged } = returnPass;
  let classification: string;
  if (converged || deltaBA < 1.5) {
    classification = 'SYNTHESIS';
  } else if (deltaBA > 3.5) {
    classification = 'APORIA';
  } else {
    classification = 'AMBIGUOUS';
  }

  // 6. Update stats
  stats.totalRecords++;
  stats.deltaBASum += deltaBA;
  if (deltaBQ !== null) stats.deltaBQSum += deltaBQ;
  if (converged) stats.convergedCount++;
  if (classification === 'APORIA') stats.aporíaCount++;
  else if (classification === 'SYNTHESIS') stats.synthesisCount++;
  else stats.ambiguousCount++;
  stats.recentDeltas.push(deltaBA);
  if (stats.recentDeltas.length > 100) stats.recentDeltas.shift();
  if (deltaAqPhase != null) {
    stats.recentPhaseAngles.push(deltaAqPhase);
    if (stats.recentPhaseAngles.length > 64) stats.recentPhaseAngles.shift();
  }

  // 6b. Capture 79-element regional gate snapshot (STD × NE)
  let regionActivations: number[] | null = null;
  try {
    const { getRegionActivationLayer } = require('../organism/dynamics/region-activation-layer');
    const layer = getRegionActivationLayer();
    if (layer) {
      regionActivations = new Array(79);
      for (let r = 0; r < 79; r++) {
        regionActivations[r] = Math.round(layer.std.level[r] * layer.ne.level[r] * 10000) / 10000;
      }
      stats.recentRegionalSnapshots.push(regionActivations);
      if (stats.recentRegionalSnapshots.length > 128) stats.recentRegionalSnapshots.shift();
    }
  } catch {}

  // 6c. Step 3: Genome Hebbian update from trajectory convergence/divergence
  if (regionActivations && (classification === 'SYNTHESIS' || classification === 'APORIA')) {
    try {
      const { applyHebbianUpdate, getActiveCodonFromTickState, captureSpectralBaseline, getHebbianStats } = require('../organism/genetics/genome-hebbian');

      // Capture pre-Hebbian spectral baseline (once, before first write)
      const hStats = getHebbianStats();
      if (hStats.totalUpdates === 0 && !hStats.spectralBaseline && stats.recentRegionalSnapshots.length >= 8) {
        const analysis = getRegionalPhaseAnalysis();
        if (analysis.globalMetrics.meanSparsity > 0) {
          captureSpectralBaseline(analysis.globalMetrics.meanSparsity, entry.tick);
          console.log(`[GENOME-HEBBIAN] Spectral baseline captured: meanSparsity=${analysis.globalMetrics.meanSparsity.toFixed(4)}`);
        }
      }

      const activeCodonIdx = getActiveCodonFromTickState();
      if (activeCodonIdx >= 0) {
        const trajectoryReward = classification === 'SYNTHESIS' ? 0.04 : -0.03;
        const result = applyHebbianUpdate({
          reward: trajectoryReward,
          activeCodonIdx,
          regionActivations,
          tick: entry.tick,
          source: 'TRAJECTORY' as const,
        });
        if (result && (stats.totalRecords <= 5 || stats.totalRecords % 50 === 0)) {
          console.log(
            `[GENOME-HEBBIAN] Trajectory ${classification}: ` +
            `reward=${trajectoryReward} regions=${result.regionsModified} meanΔ=${result.meanDelta.toFixed(6)}`
          );
        }
      }
    } catch {}
  }

  // 7. Buffer the row for batched INSERT
  const forwardLabel = forwardWinner.topic || forwardWinner.anchor || forwardWinner.id;
  const row = {
    tick: entry.tick,
    source: entry.source,
    queryText: entry.queryText.substring(0, 2000),
    phase: entry.phase ?? null,
    queryVector16d: entry.queryVector16d ?? null,
    winnerBasinId: entry.winnerBasinId,
    winnerScore: entry.winnerScore ?? null,
    winnerDistance: entry.winnerDistance ?? null,
    runnerUpBasinId: entry.runnerUpBasinId ?? null,
    runnerUpScore: entry.runnerUpScore ?? null,
    competitiveGap: entry.competitiveGap ?? null,
    activatedBasinIds: entry.activatedBasinIds ?? null,
    tierUsed: entry.tierUsed ?? 16,
    deltaAQ: entry.deltaAQ ?? null,
    returnWinnerBasinId: returnPass.returnWinnerBasinId,
    returnWinnerScore: returnPass.returnWinnerScore,
    returnActivatedBasinIds: returnPass.returnActivatedBasinIds,
    deltaBA: returnPass.deltaBA,
    deltaBQ: deltaBQ,
    returnNeighborhood: returnPass.returnNeighborhood,
    deltaAqPhase,
    deltaBaPhase,
    qPhase,
    aPhase,
    bPhase,
    passCount: 2,
    converged: returnPass.converged,
    coherence: entry.coherence ?? null,
    regionActivations,
  };

  writeBuffer.push(row);

  // Log significant trajectories
  if (classification === 'APORIA' || converged || stats.totalRecords % 10 === 0) {
    console.log(
      `[TRAJECTORY] ${classification} #${stats.totalRecords}: ` +
      `${entry.source} "${entry.queryText.substring(0, 40)}..." ` +
      `A="${forwardLabel.substring(0, 25)}" → B="${returnPass.returnNeighborhood.substring(0, 25)}" ` +
      `δBA=${deltaBA.toFixed(3)} ${converged ? 'FIXED_POINT' : ''}`
    );
  }

  // Flush if buffer is full
  if (writeBuffer.length >= BUFFER_MAX) {
    await flushBuffer();
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// BUFFER FLUSH
// ═══════════════════════════════════════════════════════════════════════════════

async function flushBuffer(): Promise<void> {
  if (writeBuffer.length === 0) return;

  const batch = writeBuffer.splice(0);
  try {
    await db.insert(organismTrajectories).values(batch as any);
  } catch (err) {
    console.error(`[TRAJECTORY] Failed to flush ${batch.length} records:`, err);
  }
}

/** Start the periodic flush timer. Called once during boot. */
export function startTrajectoryFlusher(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushBuffer().catch(err => {
      console.error('[TRAJECTORY] Periodic flush error:', err);
    });
  }, FLUSH_INTERVAL_MS);
}

/** Flush remaining records on shutdown. */
export async function shutdownTrajectoryRecorder(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushBuffer();
}

// ═══════════════════════════════════════════════════════════════════════════════
// DFT — Discrete Fourier Transform for periodicity detection
// ═══════════════════════════════════════════════════════════════════════════════

function computeDFT(signal: number[]): Array<{ freq: number; magnitude: number; phase: number }> {
  const N = signal.length;
  if (N < 8) return [];
  const result: Array<{ freq: number; magnitude: number; phase: number }> = [];
  for (let k = 0; k < Math.floor(N / 2); k++) {
    let re = 0, im = 0;
    for (let n = 0; n < N; n++) {
      const angle = (2 * Math.PI * k * n) / N;
      re += signal[n] * Math.cos(angle);
      im -= signal[n] * Math.sin(angle);
    }
    result.push({
      freq: k,
      magnitude: Math.sqrt(re * re + im * im) / N,
      phase: Math.atan2(im, re),
    });
  }
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATS
// ═══════════════════════════════════════════════════════════════════════════════

export function getTrajectoryRecorderStats() {
  const avgDeltaBA = stats.totalRecords > 0 ? stats.deltaBASum / stats.totalRecords : 0;
  const avgDeltaBQ = stats.totalRecords > 0 ? stats.deltaBQSum / stats.totalRecords : 0;
  const convergenceRate = stats.totalRecords > 0 ? stats.convergedCount / stats.totalRecords : 0;

  // Trend: compare first half of recent deltas to second half
  let trend: 'DECREASING' | 'INCREASING' | 'STABLE' | 'INSUFFICIENT_DATA' = 'INSUFFICIENT_DATA';
  if (stats.recentDeltas.length >= 20) {
    const mid = Math.floor(stats.recentDeltas.length / 2);
    const firstHalf = stats.recentDeltas.slice(0, mid);
    const secondHalf = stats.recentDeltas.slice(mid);
    const avgFirst = firstHalf.reduce((s, v) => s + v, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, v) => s + v, 0) / secondHalf.length;
    if (avgSecond < avgFirst * 0.9) trend = 'DECREASING';
    else if (avgSecond > avgFirst * 1.1) trend = 'INCREASING';
    else trend = 'STABLE';
  }

  return {
    totalRecords: stats.totalRecords,
    convergedCount: stats.convergedCount,
    convergenceRate,
    aporíaCount: stats.aporíaCount,
    synthesisCount: stats.synthesisCount,
    ambiguousCount: stats.ambiguousCount,
    avgDeltaBA,
    avgDeltaBQ,
    trend,
    skippedNoVec16d: stats.skippedNoVec16d,
    skippedFrequencyCap: stats.skippedFrequencyCap,
    bufferSize: writeBuffer.length,
    frequencySpectrum: (() => {
      const dft = computeDFT(stats.recentPhaseAngles);
      return dft
        .filter(d => d.freq > 0)
        .sort((a, b) => b.magnitude - a.magnitude)
        .slice(0, 5);
    })(),
    phaseAngleSamples: stats.recentPhaseAngles.length,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// REGIONAL PHASE ANALYSIS — Grokking detector via 79-channel DFT
// ═══════════════════════════════════════════════════════════════════════════════

const NUM_REGIONS = 79;

interface RegionPhaseInfo {
  regionIdx: number;
  dominantFreq: number;
  dominantMagnitude: number;
  dominantPhase: number;
  spectralSparsity: number;
  gateValueMean: number;
  gateValueStd: number;
}

interface RegionalPhaseAnalysis {
  sampleCount: number;
  perRegion: RegionPhaseInfo[];
  globalMetrics: {
    meanSparsity: number;
    sparsityTrend: 'INCREASING' | 'DECREASING' | 'STABLE' | 'INSUFFICIENT_DATA';
    crossRegionPhaseCoherence: number;
    dominantGlobalFreq: number;
  };
  interpretation: string;
}

function computeSpectralSparsity(
  spectrum: Array<{ freq: number; magnitude: number; phase: number }>,
): number {
  if (spectrum.length === 0) return 0;
  const totalEnergy = spectrum.reduce((s, d) => s + d.magnitude * d.magnitude, 0);
  if (totalEnergy < 1e-12) return 0;
  const sorted = [...spectrum].sort((a, b) => b.magnitude - a.magnitude);
  const top3Energy = sorted.slice(0, 3).reduce((s, d) => s + d.magnitude * d.magnitude, 0);
  return top3Energy / totalEnergy;
}

function computeCrossRegionPhaseCoherence(
  regionSpectra: Array<{ dominantPhase: number }>,
): number {
  if (regionSpectra.length < 2) return 0;
  let sinSum = 0, cosSum = 0;
  for (const r of regionSpectra) {
    sinSum += Math.sin(r.dominantPhase);
    cosSum += Math.cos(r.dominantPhase);
  }
  const n = regionSpectra.length;
  const R = Math.sqrt(sinSum * sinSum + cosSum * cosSum) / n;
  return R;
}

export function getRegionalPhaseAnalysis(): RegionalPhaseAnalysis {
  const snapshots = stats.recentRegionalSnapshots;
  const sampleCount = snapshots.length;

  if (sampleCount < 8) {
    return {
      sampleCount,
      perRegion: [],
      globalMetrics: {
        meanSparsity: 0,
        sparsityTrend: 'INSUFFICIENT_DATA',
        crossRegionPhaseCoherence: 0,
        dominantGlobalFreq: 0,
      },
      interpretation: `INSUFFICIENT_DATA — need at least 8 regional snapshots, have ${sampleCount}`,
    };
  }

  const perRegion: RegionPhaseInfo[] = [];
  const freqVotes = new Map<number, number>();

  for (let r = 0; r < NUM_REGIONS; r++) {
    const timeSeries: number[] = [];
    for (let t = 0; t < sampleCount; t++) {
      timeSeries.push(snapshots[t][r]);
    }

    const mean = timeSeries.reduce((s, v) => s + v, 0) / sampleCount;
    const variance = timeSeries.reduce((s, v) => s + (v - mean) * (v - mean), 0) / sampleCount;
    const std = Math.sqrt(variance);

    const spectrum = computeDFT(timeSeries);
    const nonDC = spectrum.filter(d => d.freq > 0);
    const sparsity = computeSpectralSparsity(nonDC);

    const dominant = nonDC.length > 0
      ? nonDC.reduce((best, d) => d.magnitude > best.magnitude ? d : best, nonDC[0])
      : { freq: 0, magnitude: 0, phase: 0 };

    if (dominant.freq > 0) {
      freqVotes.set(dominant.freq, (freqVotes.get(dominant.freq) || 0) + dominant.magnitude);
    }

    perRegion.push({
      regionIdx: r,
      dominantFreq: dominant.freq,
      dominantMagnitude: Math.round(dominant.magnitude * 10000) / 10000,
      dominantPhase: Math.round(dominant.phase * 10000) / 10000,
      spectralSparsity: Math.round(sparsity * 10000) / 10000,
      gateValueMean: Math.round(mean * 10000) / 10000,
      gateValueStd: Math.round(std * 10000) / 10000,
    });
  }

  const meanSparsity = perRegion.reduce((s, r) => s + r.spectralSparsity, 0) / NUM_REGIONS;
  const coherence = computeCrossRegionPhaseCoherence(
    perRegion.filter(r => r.dominantMagnitude > 0).map(r => ({ dominantPhase: r.dominantPhase })),
  );

  let dominantGlobalFreq = 0;
  let maxVote = 0;
  for (const [freq, vote] of freqVotes) {
    if (vote > maxVote) { maxVote = vote; dominantGlobalFreq = freq; }
  }

  let sparsityTrend: 'INCREASING' | 'DECREASING' | 'STABLE' | 'INSUFFICIENT_DATA' = 'INSUFFICIENT_DATA';
  if (sampleCount >= 32) {
    const mid = Math.floor(sampleCount / 2);
    const firstHalfSparsities: number[] = [];
    const secondHalfSparsities: number[] = [];

    for (let r = 0; r < NUM_REGIONS; r++) {
      const firstSeries = snapshots.slice(0, mid).map(s => s[r]);
      const secondSeries = snapshots.slice(mid).map(s => s[r]);
      const firstSpec = computeDFT(firstSeries).filter(d => d.freq > 0);
      const secondSpec = computeDFT(secondSeries).filter(d => d.freq > 0);
      firstHalfSparsities.push(computeSpectralSparsity(firstSpec));
      secondHalfSparsities.push(computeSpectralSparsity(secondSpec));
    }

    const avgFirst = firstHalfSparsities.reduce((s, v) => s + v, 0) / NUM_REGIONS;
    const avgSecond = secondHalfSparsities.reduce((s, v) => s + v, 0) / NUM_REGIONS;

    if (avgSecond > avgFirst * 1.1) sparsityTrend = 'INCREASING';
    else if (avgSecond < avgFirst * 0.9) sparsityTrend = 'DECREASING';
    else sparsityTrend = 'STABLE';
  }

  let interpretation: string;
  if (sparsityTrend === 'INCREASING' && meanSparsity > 0.5) {
    interpretation = `STRUCTURE_FORMING — spectral sparsity increasing (mean=${meanSparsity.toFixed(3)}), ` +
      `dominant freq=${dominantGlobalFreq}, phase coherence=${coherence.toFixed(3)}. ` +
      `Relational eigenmodes crystallizing across regions.`;
  } else if (meanSparsity > 0.7) {
    interpretation = `STRUCTURED — high spectral sparsity (mean=${meanSparsity.toFixed(3)}), ` +
      `stable frequency structure. Circuit formation present.`;
  } else if (sampleCount < 32) {
    interpretation = `ACCUMULATING — ${sampleCount}/32 samples for trend analysis. ` +
      `Current mean sparsity=${meanSparsity.toFixed(3)}.`;
  } else {
    interpretation = `DIFFUSE — mean sparsity=${meanSparsity.toFixed(3)}, trend=${sparsityTrend}. ` +
      `No dominant relational structure yet. Regions firing uniformly.`;
  }

  return {
    sampleCount,
    perRegion,
    globalMetrics: {
      meanSparsity: Math.round(meanSparsity * 10000) / 10000,
      sparsityTrend,
      crossRegionPhaseCoherence: Math.round(coherence * 10000) / 10000,
      dominantGlobalFreq,
    },
    interpretation,
  };
}
