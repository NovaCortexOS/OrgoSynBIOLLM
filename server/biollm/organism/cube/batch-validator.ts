/**
 * Batch Validator for Statistical Crystallization Analysis
 * 
 * Converts single trajectory demos into statistical laws:
 * - Spearman correlation ρ(d,v) over all samples
 * - Binned means E[v|d∈bin] with std dev
 * - Critical band detection (where E[v] crosses 0.4-0.6)
 */

import { CubeState, createSolvedState, cloneState } from './cube-state';
import { applyMove, ALL_MOVES, MoveName } from './cube-moves';
import { ensembleDecodeStrict } from './ensemble-decoder';
import { computeDistanceBreakdown } from './evidence-payload';

export interface DataPoint {
  distance: number;
  voteRatio: number;
  step: number;
  solveId: number;
}

export interface BinStatistics {
  binLabel: string;
  minD: number;
  maxD: number;
  count: number;
  meanV: number;
  stdV: number;
  minV: number;
  maxV: number;
}

export interface BatchResult {
  numSolves: number;
  totalDataPoints: number;
  spearmanRho: number;
  spearmanPValue: number;
  binnedStats: BinStatistics[];
  criticalBand: {
    detected: boolean;
    binLabel: string | null;
    crossingThreshold: number;
    meanVAtCrossing: number | null;
  };
  correlationInterpretation: string;
}

const DISTANCE_BINS = [
  { label: '0-2', min: 0, max: 2 },
  { label: '2-5', min: 2, max: 5 },
  { label: '5-8', min: 5, max: 8 },
  { label: '8-12', min: 8, max: 12 },
  { label: '12-16', min: 12, max: 16 },
  { label: '16-20', min: 16, max: 20 },
  { label: '20+', min: 20, max: Infinity }
];

function djb2Hash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function generateScrambleMoves(seed: number, length: number): MoveName[] {
  const rng = seededRandom(seed);
  const moves: MoveName[] = [];
  for (let i = 0; i < length; i++) {
    moves.push(ALL_MOVES[Math.floor(rng() * ALL_MOVES.length)]);
  }
  return moves;
}

function textToTargetState(text: string, scrambleLength: number = 25): {
  targetState: CubeState;
  scrambleMoves: MoveName[];
  seed: number;
} {
  const seed = djb2Hash(text);
  const scrambleMoves = generateScrambleMoves(seed, scrambleLength);
  
  let targetState = createSolvedState();
  for (const move of scrambleMoves) {
    targetState = applyMove(targetState, move);
  }
  
  return { targetState, scrambleMoves, seed };
}

function computeCanonicalDistance(current: CubeState, target: CubeState): number {
  const breakdown = computeDistanceBreakdown(current, target);
  return breakdown.totalWeighted;
}

function rankData(arr: number[]): number[] {
  const sorted = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(arr.length);
  
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j < sorted.length && sorted[j].v === sorted[i].v) {
      j++;
    }
    const avgRank = (i + j - 1) / 2 + 1;
    for (let k = i; k < j; k++) {
      ranks[sorted[k].i] = avgRank;
    }
    i = j;
  }
  
  return ranks;
}

function spearmanCorrelation(x: number[], y: number[]): { rho: number; pValue: number } {
  if (x.length !== y.length || x.length < 3) {
    return { rho: 0, pValue: 1 };
  }
  
  const n = x.length;
  const rankX = rankData(x);
  const rankY = rankData(y);
  
  let sumD2 = 0;
  for (let i = 0; i < n; i++) {
    const d = rankX[i] - rankY[i];
    sumD2 += d * d;
  }
  
  const rho = 1 - (6 * sumD2) / (n * (n * n - 1));
  
  const t = rho * Math.sqrt((n - 2) / (1 - rho * rho + 1e-10));
  const df = n - 2;
  const pValue = 2 * (1 - tCDF(Math.abs(t), df));
  
  return { rho, pValue };
}

function tCDF(t: number, df: number): number {
  const x = df / (df + t * t);
  return 1 - 0.5 * incompleteBeta(df / 2, 0.5, x);
}

function incompleteBeta(a: number, b: number, x: number): number {
  if (x === 0 || x === 1) return x;
  
  const bt = Math.exp(
    lgamma(a + b) - lgamma(a) - lgamma(b) +
    a * Math.log(x) + b * Math.log(1 - x)
  );
  
  if (x < (a + 1) / (a + b + 2)) {
    return bt * betaCF(a, b, x) / a;
  } else {
    return 1 - bt * betaCF(b, a, 1 - x) / b;
  }
}

function betaCF(a: number, b: number, x: number): number {
  const maxIter = 100;
  const eps = 1e-10;
  
  let qab = a + b;
  let qap = a + 1;
  let qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < eps) d = eps;
  d = 1 / d;
  let h = d;
  
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < eps) d = eps;
    c = 1 + aa / c;
    if (Math.abs(c) < eps) c = eps;
    d = 1 / d;
    h *= d * c;
    
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < eps) d = eps;
    c = 1 + aa / c;
    if (Math.abs(c) < eps) c = eps;
    d = 1 / d;
    const del = d * c;
    h *= del;
    
    if (Math.abs(del - 1) < eps) break;
  }
  
  return h;
}

function lgamma(x: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677,
    24.01409824083091, -1.231739572450155,
    0.001208650973866179, -0.000005395239384953
  ];
  
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  
  for (let j = 0; j < 6; j++) {
    ser += cof[j] / ++y;
  }
  
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}

function computeBinnedStats(dataPoints: DataPoint[]): BinStatistics[] {
  const stats: BinStatistics[] = [];
  
  for (const bin of DISTANCE_BINS) {
    const inBin = dataPoints.filter(p => p.distance >= bin.min && p.distance < bin.max);
    
    if (inBin.length === 0) {
      stats.push({
        binLabel: bin.label,
        minD: bin.min,
        maxD: bin.max,
        count: 0,
        meanV: 0,
        stdV: 0,
        minV: 0,
        maxV: 0
      });
      continue;
    }
    
    const vValues = inBin.map(p => p.voteRatio);
    const n = vValues.length;
    const mean = vValues.reduce((a, b) => a + b, 0) / n;
    const variance = vValues.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
    const std = Math.sqrt(variance);
    
    stats.push({
      binLabel: bin.label,
      minD: bin.min,
      maxD: bin.max,
      count: n,
      meanV: mean,
      stdV: std,
      minV: Math.min(...vValues),
      maxV: Math.max(...vValues)
    });
  }
  
  return stats;
}

function detectCriticalBand(binnedStats: BinStatistics[], threshold: number = 0.5): {
  detected: boolean;
  binLabel: string | null;
  crossingThreshold: number;
  meanVAtCrossing: number | null;
} {
  const nonEmpty = binnedStats.filter(b => b.count > 0);
  
  for (let i = 1; i < nonEmpty.length; i++) {
    const prev = nonEmpty[i - 1];
    const curr = nonEmpty[i];
    
    if ((prev.meanV < threshold && curr.meanV >= threshold) ||
        (prev.meanV >= threshold && curr.meanV < threshold)) {
      return {
        detected: true,
        binLabel: curr.binLabel,
        crossingThreshold: threshold,
        meanVAtCrossing: curr.meanV
      };
    }
  }
  
  const crossing = nonEmpty.find(b => b.meanV >= 0.4 && b.meanV <= 0.6);
  if (crossing) {
    return {
      detected: true,
      binLabel: crossing.binLabel,
      crossingThreshold: threshold,
      meanVAtCrossing: crossing.meanV
    };
  }
  
  return {
    detected: false,
    binLabel: null,
    crossingThreshold: threshold,
    meanVAtCrossing: null
  };
}

function interpretCorrelation(rho: number, pValue: number): string {
  const strength = Math.abs(rho);
  let strengthLabel: string;
  
  if (strength >= 0.8) strengthLabel = 'very strong';
  else if (strength >= 0.6) strengthLabel = 'strong';
  else if (strength >= 0.4) strengthLabel = 'moderate';
  else if (strength >= 0.2) strengthLabel = 'weak';
  else strengthLabel = 'negligible';
  
  const direction = rho < 0 ? 'negative' : 'positive';
  const significant = pValue < 0.05 ? 'statistically significant' : 'not statistically significant';
  
  return `${strengthLabel} ${direction} correlation (ρ=${rho.toFixed(3)}, p=${pValue.toFixed(4)}), ${significant}`;
}

export function runBatchValidation(
  targetText: string,
  numSolves: number = 200,
  scrambleLength: number = 25,
  expressionThreshold: number = 0.5
): BatchResult {
  const allDataPoints: DataPoint[] = [];
  
  for (let solveId = 0; solveId < numSolves; solveId++) {
    const solveText = `${targetText}_solve${solveId}`;
    const { targetState, scrambleMoves, seed } = textToTargetState(solveText, scrambleLength);
    
    let currentState = createSolvedState();
    
    const initResult = ensembleDecodeStrict(currentState, targetState, targetText, expressionThreshold);
    const initDistance = computeCanonicalDistance(currentState, targetState);
    const initVoteRatio = initResult.maxPossibleVotes > 0 
      ? initResult.totalVoteStrength / initResult.maxPossibleVotes 
      : 0;
    
    allDataPoints.push({
      distance: initDistance,
      voteRatio: initVoteRatio,
      step: 0,
      solveId
    });
    
    for (let step = 0; step < scrambleMoves.length; step++) {
      currentState = applyMove(currentState, scrambleMoves[step]);
      
      const result = ensembleDecodeStrict(currentState, targetState, targetText, expressionThreshold);
      const distance = computeCanonicalDistance(currentState, targetState);
      const voteRatio = result.maxPossibleVotes > 0 
        ? result.totalVoteStrength / result.maxPossibleVotes 
        : 0;
      
      allDataPoints.push({
        distance,
        voteRatio,
        step: step + 1,
        solveId
      });
    }
  }
  
  const distances = allDataPoints.map(p => p.distance);
  const voteRatios = allDataPoints.map(p => p.voteRatio);
  
  const { rho, pValue } = spearmanCorrelation(distances, voteRatios);
  const binnedStats = computeBinnedStats(allDataPoints);
  const criticalBand = detectCriticalBand(binnedStats);
  const interpretation = interpretCorrelation(rho, pValue);
  
  return {
    numSolves,
    totalDataPoints: allDataPoints.length,
    spearmanRho: rho,
    spearmanPValue: pValue,
    binnedStats,
    criticalBand,
    correlationInterpretation: interpretation
  };
}

export function runQuickValidation(
  targetText: string,
  numSolves: number = 50
): { rho: number; meanVAtD0: number; meanVAtD16Plus: number } {
  const result = runBatchValidation(targetText, numSolves);
  
  const d0Bin = result.binnedStats.find(b => b.binLabel === '0-2');
  const d16Bin = result.binnedStats.find(b => b.binLabel === '16-20');
  
  return {
    rho: result.spearmanRho,
    meanVAtD0: d0Bin?.meanV ?? 0,
    meanVAtD16Plus: d16Bin?.meanV ?? 0
  };
}
