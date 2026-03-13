/**
 * Gamma-Phase Statistical Derivation Utilities
 * 
 * Pure, deterministic functions that transform raw sealed experience
 * into compressed cognition. These implement Phase γ of consolidation.
 * 
 * CONSTITUTIONAL CONTRACT:
 * - Input: Only sealed XiExperienceTrace[]
 * - Output: Derivable, reproducible statistics
 * - Forbidden: Mutation of traces, cross-regime leakage, stochasticity
 * 
 * @module server/xi/gammaUtils
 */

import { createHash } from 'crypto';
import type {
  XiExperienceTrace,
  MacroRegime,
  VolatilityBucket,
  GammaEvidence,
  ConvictionCalibration,
  ExpectedRewardDistribution,
  VolatilityAdjustmentMatrix,
  StabilityMatrix,
} from './xiTypes';

// ============================================================================
// SECTION 1: Merkle Root Computation
// ============================================================================

/**
 * Computes a Merkle Root Hash for a set of traces.
 * Ensures the Cognition Summary is provably derived from an exact set of traces.
 * 
 * @param traces - Sealed experience traces
 * @returns Merkle root hash
 */
export function computeTracesMerkleRoot(traces: ReadonlyArray<XiExperienceTrace>): string {
  if (traces.length === 0) {
    return 'empty_merkle_root';
  }
  
  // Sort by traceId for deterministic ordering
  const sortedTraces = [...traces].sort((a, b) => a.traceId.localeCompare(b.traceId));
  
  // Build merkle tree bottom-up
  let hashes = sortedTraces.map(t => t.traceHash);
  
  while (hashes.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < hashes.length; i += 2) {
      const left = hashes[i];
      const right = hashes[i + 1] || left; // Duplicate last if odd
      const combined = createHash('sha256')
        .update(left + right)
        .digest('hex');
      nextLevel.push(combined);
    }
    hashes = nextLevel;
  }
  
  return hashes[0];
}

/**
 * Computes a derivation hash for algorithm versioning.
 * Changes if traces change OR if algorithm version changes.
 * 
 * @param tracesMerkleRoot - Root hash of traces
 * @param algorithmVersion - Version string of derivation algorithm
 * @returns Derivation hash
 */
export function computeDerivationHash(
  tracesMerkleRoot: string,
  algorithmVersion: string
): string {
  return createHash('sha256')
    .update(tracesMerkleRoot + '|' + algorithmVersion)
    .digest('hex');
}

// ============================================================================
// SECTION 2: Sample Evidence (3.1)
// ============================================================================

/**
 * Computes the raw evidence base for a set of traces.
 * Direct statistical aggregation of experience.
 * 
 * @param traces - Sealed experience traces
 * @returns GammaEvidence statistics
 */
export function computeSampleEvidence(
  traces: ReadonlyArray<XiExperienceTrace>
): GammaEvidence {
  if (traces.length === 0) {
    return {
      N: 0,
      winRate: 0,
      meanPnL: 0,
      stdPnL: 0,
      skewPnL: 0,
      maxDrawdown: 0,
      avgMAE: 0,
    };
  }
  
  const N = traces.length;
  const pnlValues = traces.map(t => t.outcome.pnl);
  const maeValues = traces.map(t => t.outcome.maxAdverseExcursion);
  const wins = traces.filter(t => t.outcome.isWin).length;
  
  // Mean
  const meanPnL = pnlValues.reduce((sum, pnl) => sum + pnl, 0) / N;
  
  // Variance and Standard Deviation
  const variance = pnlValues.reduce((sum, pnl) => sum + Math.pow(pnl - meanPnL, 2), 0) / N;
  const stdPnL = Math.sqrt(variance);
  
  // Skewness (third standardized moment)
  let skewPnL = 0;
  if (stdPnL > 0) {
    const m3 = pnlValues.reduce((sum, pnl) => sum + Math.pow(pnl - meanPnL, 3), 0) / N;
    skewPnL = m3 / Math.pow(stdPnL, 3);
  }
  
  // Max Drawdown (worst observed loss)
  const maxDrawdown = Math.abs(Math.min(...pnlValues, 0));
  
  // Average MAE
  const avgMAE = maeValues.reduce((sum, mae) => sum + mae, 0) / N;
  
  return {
    N,
    winRate: wins / N,
    meanPnL,
    stdPnL,
    skewPnL,
    maxDrawdown,
    avgMAE,
  };
}

// ============================================================================
// SECTION 3: Expected Reward Distribution (3.2)
// ============================================================================

/**
 * Computes the expected reward distribution.
 * Feeds R2 & R4, not decision-making directly.
 * 
 * @param traces - Sealed experience traces
 * @returns Expected reward distribution
 */
export function computeExpectedReward(
  traces: ReadonlyArray<XiExperienceTrace>
): ExpectedRewardDistribution {
  if (traces.length === 0) {
    return { mean: 0, std: 0, skew: 0 };
  }
  
  const rrValues = traces.map(t => t.outcome.realizedRR);
  const N = rrValues.length;
  
  // Mean
  const mean = rrValues.reduce((sum, rr) => sum + rr, 0) / N;
  
  // Standard Deviation
  const variance = rrValues.reduce((sum, rr) => sum + Math.pow(rr - mean, 2), 0) / N;
  const std = Math.sqrt(variance);
  
  // Skewness
  let skew = 0;
  if (std > 0) {
    const m3 = rrValues.reduce((sum, rr) => sum + Math.pow(rr - mean, 3), 0) / N;
    skew = m3 / Math.pow(std, 3);
  }
  
  return { mean, std, skew };
}

// ============================================================================
// SECTION 4: Conviction Calibration (3.3 — Epistemic Humility)
// ============================================================================

/**
 * Conviction calibration bucket boundaries.
 */
const CONVICTION_BUCKETS: Array<[number, number]> = [
  [0.5, 0.6],
  [0.6, 0.7],
  [0.7, 0.8],
  [0.8, 0.9],
  [0.9, 1.0],
];

/**
 * Computes conviction calibration (epistemic humility correction).
 * Maps declared conviction to actual success rate.
 * 
 * Xi learns how wrong it tends to be, not just what works.
 * 
 * @param traces - Sealed experience traces
 * @returns Conviction calibration data
 */
export function computeConvictionCalibration(
  traces: ReadonlyArray<XiExperienceTrace>
): ConvictionCalibration {
  if (traces.length === 0) {
    return {
      alpha: 1.0,
      beta: 0.0,
      clampMin: 0.1,
      clampMax: 0.95,
      buckets: [],
    };
  }
  
  // Bin traces by declared conviction
  const buckets = CONVICTION_BUCKETS.map(([min, max]) => {
    const inBucket = traces.filter(
      t => t.decision.conviction >= min && t.decision.conviction < max
    );
    
    if (inBucket.length === 0) {
      return {
        range: [min, max] as [number, number],
        actualSuccessRate: 0,
        sampleSize: 0,
        confidenceError: 0,
      };
    }
    
    const wins = inBucket.filter(t => t.outcome.isWin).length;
    const actualSuccessRate = wins / inBucket.length;
    const declaredMidpoint = (min + max) / 2;
    const confidenceError = actualSuccessRate - declaredMidpoint;
    
    return {
      range: [min, max] as [number, number],
      actualSuccessRate,
      sampleSize: inBucket.length,
      confidenceError,
    };
  });
  
  // Fit simple linear correction: calibrated = alpha * declared + beta
  // Using least squares on buckets with sufficient samples
  const validBuckets = buckets.filter(b => b.sampleSize >= 5);
  
  if (validBuckets.length < 2) {
    // Not enough data for regression, use simple average correction
    const avgError = buckets
      .filter(b => b.sampleSize > 0)
      .reduce((sum, b) => sum + b.confidenceError * b.sampleSize, 0) /
      Math.max(1, buckets.reduce((sum, b) => sum + b.sampleSize, 0));
    
    return {
      alpha: 1.0,
      beta: avgError,
      clampMin: 0.1,
      clampMax: 0.95,
      buckets,
    };
  }
  
  // Linear regression on valid buckets
  const points = validBuckets.map(b => ({
    x: (b.range[0] + b.range[1]) / 2, // Declared midpoint
    y: b.actualSuccessRate,           // Actual success
    w: b.sampleSize,                  // Weight by sample size
  }));
  
  const totalWeight = points.reduce((sum, p) => sum + p.w, 0);
  const meanX = points.reduce((sum, p) => sum + p.x * p.w, 0) / totalWeight;
  const meanY = points.reduce((sum, p) => sum + p.y * p.w, 0) / totalWeight;
  
  const numerator = points.reduce((sum, p) => sum + p.w * (p.x - meanX) * (p.y - meanY), 0);
  const denominator = points.reduce((sum, p) => sum + p.w * (p.x - meanX) ** 2, 0);
  
  const alpha = denominator !== 0 ? numerator / denominator : 1.0;
  const beta = meanY - alpha * meanX;
  
  return {
    alpha: Math.max(0.5, Math.min(1.5, alpha)), // Bound alpha
    beta: Math.max(-0.3, Math.min(0.3, beta)),  // Bound beta
    clampMin: 0.1,
    clampMax: 0.95,
    buckets,
  };
}

/**
 * Applies conviction calibration to a raw conviction value.
 * 
 * @param rawConviction - Declared conviction (0-1)
 * @param calibration - Calibration parameters
 * @returns Calibrated conviction
 */
export function applyConvictionCalibration(
  rawConviction: number,
  calibration: ConvictionCalibration
): number {
  const calibrated = calibration.alpha * rawConviction + calibration.beta;
  return Math.max(calibration.clampMin, Math.min(calibration.clampMax, calibrated));
}

// ============================================================================
// SECTION 5: Volatility Adjustment Matrix (3.4)
// ============================================================================

/**
 * Computes volatility adjustment matrix.
 * Partitions traces by volatility bucket and computes relative degradation.
 * 
 * @param traces - Sealed experience traces
 * @returns Volatility adjustment factors
 */
export function computeVolatilityAdjustment(
  traces: ReadonlyArray<XiExperienceTrace>
): VolatilityAdjustmentMatrix {
  const defaultMatrix: VolatilityAdjustmentMatrix = {
    low: 1.0,
    mid: 0.87,
    high: 0.62,
    extreme: 0.35,
  };
  
  if (traces.length < 20) {
    return defaultMatrix;
  }
  
  // Partition by volatility bucket
  const byBucket: Record<VolatilityBucket, XiExperienceTrace[]> = {
    LOW: [],
    MID: [],
    HIGH: [],
    EXTREME: [],
  };
  
  for (const trace of traces) {
    byBucket[trace.worldState.volatilityBucket].push(trace);
  }
  
  // Compute win rate for each bucket
  const winRates: Record<VolatilityBucket, number> = {
    LOW: 0,
    MID: 0,
    HIGH: 0,
    EXTREME: 0,
  };
  
  for (const bucket of ['LOW', 'MID', 'HIGH', 'EXTREME'] as VolatilityBucket[]) {
    const bucketTraces = byBucket[bucket];
    if (bucketTraces.length >= 5) {
      winRates[bucket] = bucketTraces.filter(t => t.outcome.isWin).length / bucketTraces.length;
    } else {
      winRates[bucket] = -1; // Insufficient data
    }
  }
  
  // Use LOW as baseline (if available), compute relative degradation
  const baseline = winRates.LOW >= 0 ? winRates.LOW : 0.5;
  
  const computeFactor = (bucket: VolatilityBucket, fallback: number): number => {
    if (winRates[bucket] < 0 || baseline === 0) return fallback;
    const ratio = winRates[bucket] / baseline;
    return Math.max(0.1, Math.min(1.0, ratio));
  };
  
  return {
    low: 1.0, // Baseline
    mid: computeFactor('MID', 0.87),
    high: computeFactor('HIGH', 0.62),
    extreme: computeFactor('EXTREME', 0.35),
  };
}

// ============================================================================
// SECTION 6: Stability Matrix (3.5)
// ============================================================================

/**
 * Computes regime stability matrix.
 * Analyzes how often regime flips and the penalty when it does.
 * 
 * @param traces - Sealed experience traces
 * @returns Stability metrics
 */
export function computeStabilityMatrix(
  traces: ReadonlyArray<XiExperienceTrace>
): StabilityMatrix {
  if (traces.length < 10) {
    return {
      regimeStayProbability: 0.8,
      flipPenalty: 0.15,
      avgPersistence: 10,
    };
  }
  
  // Count regime flips
  const flipped = traces.filter(t => t.outcome.regimeFlipped);
  const flipRate = flipped.length / traces.length;
  const regimeStayProbability = 1 - flipRate;
  
  // Compute flip penalty (average loss when regime flipped)
  let flipPenalty = 0.15;
  if (flipped.length > 0) {
    const flippedPnL = flipped.map(t => t.outcome.pnl);
    const avgFlipPnL = flippedPnL.reduce((sum, pnl) => sum + pnl, 0) / flipped.length;
    const stayedPnL = traces.filter(t => !t.outcome.regimeFlipped).map(t => t.outcome.pnl);
    const avgStayPnL = stayedPnL.length > 0 
      ? stayedPnL.reduce((sum, pnl) => sum + pnl, 0) / stayedPnL.length 
      : 0;
    flipPenalty = Math.abs(avgFlipPnL - avgStayPnL);
  }
  
  // Estimate average persistence (simplified: inverse of flip rate)
  const avgPersistence = flipRate > 0 ? Math.min(100, 1 / flipRate) : 100;
  
  return {
    regimeStayProbability: Math.max(0.1, Math.min(0.99, regimeStayProbability)),
    flipPenalty: Math.max(0, Math.min(0.5, flipPenalty)),
    avgPersistence: Math.max(1, avgPersistence),
  };
}

// ============================================================================
// SECTION 7: Partition Helpers
// ============================================================================

/**
 * Partitions traces by pattern and regime.
 * Ensures regime separation invariant.
 * 
 * @param traces - All sealed traces
 * @returns Map of (patternId, regime) -> traces
 */
export function partitionByPatternAndRegime(
  traces: ReadonlyArray<XiExperienceTrace>
): Map<string, XiExperienceTrace[]> {
  const partitions = new Map<string, XiExperienceTrace[]>();
  
  for (const trace of traces) {
    const key = `${trace.decision.patternId}|${trace.worldState.regime}`;
    const existing = partitions.get(key) || [];
    existing.push(trace);
    partitions.set(key, existing);
  }
  
  return partitions;
}

/**
 * Extracts pattern ID and regime from a partition key.
 */
export function parsePartitionKey(key: string): { patternId: string; regime: MacroRegime } {
  const [patternId, regime] = key.split('|');
  return { patternId, regime: regime as MacroRegime };
}

// ============================================================================
// SECTION 8: Overall Calibration Factor
// ============================================================================

/**
 * Computes an overall calibration factor for R1.
 * Combines conviction calibration and volatility adjustment.
 * 
 * @param calibration - Conviction calibration
 * @param volatility - Volatility adjustment matrix
 * @param currentVolatility - Current volatility bucket
 * @returns Overall calibration factor (0-1)
 */
export function computeOverallCalibrationFactor(
  calibration: ConvictionCalibration,
  volatility: VolatilityAdjustmentMatrix,
  currentVolatility: VolatilityBucket = 'MID'
): number {
  // Base calibration from conviction correction
  const convictionFactor = Math.abs(calibration.alpha - 1.0) < 0.1 ? 1.0 : calibration.alpha;
  
  // Volatility adjustment
  const volFactor = volatility[currentVolatility.toLowerCase() as keyof VolatilityAdjustmentMatrix];
  
  // Combined factor
  return Math.max(0.1, Math.min(1.0, convictionFactor * volFactor));
}

export default {
  computeTracesMerkleRoot,
  computeDerivationHash,
  computeSampleEvidence,
  computeExpectedReward,
  computeConvictionCalibration,
  applyConvictionCalibration,
  computeVolatilityAdjustment,
  computeStabilityMatrix,
  partitionByPatternAndRegime,
  parsePartitionKey,
  computeOverallCalibrationFactor,
};
