/**
 * ROUTING DIAGNOSTIC - Find Where Variance Dies
 * 
 * This diagnostic traces the routing pipeline to identify exactly which
 * stage is collapsing variance, causing the "flat manifold" problem.
 * 
 * Run on 20 diverse queries and inspect variance at each stage:
 * 1. Do Babel coordinates vary? (If not: embedding problem)
 * 2. Do proximity scores vary? (If not: anchor distribution problem)
 * 3. Do Hebbian weights vary? (If not: corridors reinforced equally)
 * 4. Do meta scores vary? (If not: meta-basin routing dead)
 * 5. Do ensemble votes vary? (If not: probes not wired)
 * 6. Do logits differ between voices? (If not: weights amplifying nothing)
 */

import { queryToSemanticPosition } from '../organism/cube/query-processor';
import type { BabelCoordinate } from '../learning/learning-types';
import { getGlobalBasinEngine } from '../organism/basin';
import { getHebbianWeight } from '../learning/hebbian-convergence';
import { computeEnsembleMetaScores } from './ensemble-meta-score';

export interface CandidateSignals {
  basinId: string;
  label: string;
  center: BabelCoordinate;
  distance: number;
  proximity: number;
  hebbian: number;
  metaScore: number;
  reasonerLogit: number;
  reflectorLogit: number;
}

export interface DiagnosticReport {
  query: string;
  queryEmbedding: BabelCoordinate;
  embeddingLabel: string;
  
  candidateCount: number;
  quarantinedCount?: number;
  candidateSignals: CandidateSignals[];
  
  // Variance metrics (stdev)
  variance: {
    proximity: number;
    hebbian: number;
    metaScore: number;
    reasonerLogit: number;
    reflectorLogit: number;
  };
  
  // Distribution spread
  spread: {
    proximityRange: [number, number];
    hebbianRange: [number, number];
    metaScoreRange: [number, number];
    reasonerLogitRange: [number, number];
    reflectorLogitRange: [number, number];
  };
  
  // Voice divergence
  jsd: number;
  logitDifferenceStdev: number;
  
  // Diagnosis
  diagnosis: string[];
  primaryBottleneck: string | null;
}

function computeStdev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
}

function computeRange(values: number[]): [number, number] {
  if (values.length === 0) return [0, 0];
  return [Math.min(...values), Math.max(...values)];
}

function softmax(logits: number[], temperature: number = 1.0): number[] {
  const maxLogit = Math.max(...logits);
  const exps = logits.map(l => Math.exp((l - maxLogit) / temperature));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(e => e / sum);
}

function computeJSD(p: number[], q: number[]): number {
  const m = p.map((pi, i) => (pi + q[i]) / 2);
  
  let klPM = 0, klQM = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] > 0 && m[i] > 0) klPM += p[i] * Math.log(p[i] / m[i]);
    if (q[i] > 0 && m[i] > 0) klQM += q[i] * Math.log(q[i] / m[i]);
  }
  
  return (klPM + klQM) / 2;
}

// Voice-specific logit weights (from probability-field.ts)
const REASONER_WEIGHTS = { proximity: 2.5, hebbian: 1.0, meta: 0.5 };
const REFLECTOR_WEIGHTS = { proximity: 0.5, hebbian: 1.5, meta: 2.5 };

// ═══════════════════════════════════════════════════════════════════════
// P0-A: REPRESENTATION-AWARE COORDINATE HANDLING
// Handles mixed coordinate spaces: normalized [0,1] vs byte-space [0,255]
// ═══════════════════════════════════════════════════════════════════════

function toByteCoord(x: unknown): number | null {
  const n = typeof x === 'number' ? x : NaN;
  if (!Number.isFinite(n)) return null;
  // Normalized space [0,1] -> scale to [0,255]
  if (n >= 0 && n <= 1) return n * 255;
  // Already byte-space [0,255] -> use as-is
  if (n > 1 && n <= 255) return n;
  // Invalid / corrupted
  return null;
}

function getValidByteCoords(center: any): { u: number; v: number; w: number } | null {
  const u = toByteCoord(center?.u);
  const v = toByteCoord(center?.v);
  const w = toByteCoord(center?.w ?? 0.5);
  if (u === null || v === null || w === null) return null;
  return { u, v, w };
}

export async function diagnoseRoutingSignals(query: string): Promise<DiagnosticReport> {
  // 1. Get query embedding (async — uses embedding organ when available)
  const queryEmbedding = await queryToSemanticPosition(query);
  const embeddingLabel = `(${queryEmbedding.u}, ${queryEmbedding.v}, ${queryEmbedding.w})`;
  
  // 2. Get all basins
  const basinEngine = getGlobalBasinEngine();
  const allBasins = basinEngine.getAllBasins();
  
  if (allBasins.length === 0) {
    return {
      query,
      queryEmbedding,
      embeddingLabel,
      candidateCount: 0,
      candidateSignals: [],
      variance: { proximity: 0, hebbian: 0, metaScore: 0, reasonerLogit: 0, reflectorLogit: 0 },
      spread: {
        proximityRange: [0, 0],
        hebbianRange: [0, 0],
        metaScoreRange: [0, 0],
        reasonerLogitRange: [0, 0],
        reflectorLogitRange: [0, 0],
      },
      jsd: 0,
      logitDifferenceStdev: 0,
      diagnosis: ['NO_BASINS: Basin engine empty'],
      primaryBottleneck: 'NO_BASINS',
    };
  }
  
  // P0-A: Log representation distribution (once per session)
  if (!(diagnoseRoutingSignals as any)._loggedDistribution) {
    let normalizedCount = 0, byteSpaceCount = 0, invalidCount = 0;
    for (const basin of allBasins) {
      const u = basin.center?.u ?? 0;
      if (u >= 0 && u <= 1) normalizedCount++;
      else if (u > 1 && u <= 255) byteSpaceCount++;
      else invalidCount++;
    }
    console.log(`[DIAGNOSTIC/P0-A] Coord distribution: ${normalizedCount} normalized, ${byteSpaceCount} byte-space, ${invalidCount} invalid out of ${allBasins.length} total`);
    (diagnoseRoutingSignals as any)._loggedDistribution = true;
  }
  
  // P0-A: Quarantine invalid basins
  const validBasins = allBasins.filter(b => getValidByteCoords(b.center) !== null);
  const quarantinedCount = allBasins.length - validBasins.length;
  
  // P0-B: First pass - compute all distances to find median for scale-aware normalization
  const basinDistances: Array<{ basin: typeof validBasins[0]; byteCoords: { u: number; v: number; w: number }; distance: number }> = [];
  for (const basin of validBasins) {
    const byteCoords = getValidByteCoords(basin.center)!;
    const distance = Math.sqrt(
      Math.pow(queryEmbedding.u - byteCoords.u, 2) +
      Math.pow(queryEmbedding.v - byteCoords.v, 2) +
      Math.pow(queryEmbedding.w - byteCoords.w, 2)
    );
    basinDistances.push({ basin, byteCoords, distance });
  }
  
  // Compute median distance for scale-aware RBF
  const sortedDists = basinDistances.map(bd => bd.distance).sort((a, b) => a - b);
  const medianDist = sortedDists[Math.floor(sortedDists.length / 2)] || 1;
  
  // RBF temperature - tunable, lower = sharper selection
  const RBF_TEMPERATURE = 0.3;
  
  // 3. Compute ensemble meta scores for valid basins only
  const metaScores = computeEnsembleMetaScores(validBasins, { verbose: false });
  
  // 4. Compute all signals for each valid basin
  const candidateSignals: CandidateSignals[] = basinDistances.map(({ basin, byteCoords, distance }) => {
    // P0-B: Scale-aware RBF proximity (replaces flat softening)
    const scaledDistance = distance / (medianDist + 0.001);
    const proximity = Math.exp(-scaledDistance / RBF_TEMPERATURE);
    
    const hebbian = getHebbianWeight(basin.id);
    const metaScore = metaScores.get(basin.id) ?? 0;
    
    // Compute voice-specific logits
    const reasonerLogit = 
      proximity * REASONER_WEIGHTS.proximity + 
      hebbian * REASONER_WEIGHTS.hebbian +
      metaScore * REASONER_WEIGHTS.meta;
    
    const reflectorLogit = 
      proximity * REFLECTOR_WEIGHTS.proximity + 
      hebbian * REFLECTOR_WEIGHTS.hebbian +
      metaScore * REFLECTOR_WEIGHTS.meta;
    
    return {
      basinId: basin.id,
      label: basin.topic || basin.anchor || basin.id,
      center: byteCoords,
      distance,
      proximity,
      hebbian,
      metaScore,
      reasonerLogit,
      reflectorLogit,
    };
  });
  
  // Sort by reasoner logit descending, take top 20 for analysis
  candidateSignals.sort((a, b) => b.reasonerLogit - a.reasonerLogit);
  const topCandidates = candidateSignals.slice(0, 20);
  
  // 5. Compute variance metrics
  const proximities = topCandidates.map(c => c.proximity);
  const hebbians = topCandidates.map(c => c.hebbian);
  const metas = topCandidates.map(c => c.metaScore);
  const reasonerLogits = topCandidates.map(c => c.reasonerLogit);
  const reflectorLogits = topCandidates.map(c => c.reflectorLogit);
  
  const variance = {
    proximity: computeStdev(proximities),
    hebbian: computeStdev(hebbians),
    metaScore: computeStdev(metas),
    reasonerLogit: computeStdev(reasonerLogits),
    reflectorLogit: computeStdev(reflectorLogits),
  };
  
  const spread = {
    proximityRange: computeRange(proximities),
    hebbianRange: computeRange(hebbians),
    metaScoreRange: computeRange(metas),
    reasonerLogitRange: computeRange(reasonerLogits),
    reflectorLogitRange: computeRange(reflectorLogits),
  };
  
  // 6. Compute voice divergence (JSD)
  const reasonerProbs = softmax(reasonerLogits, 0.1);
  const reflectorProbs = softmax(reflectorLogits, 0.1);
  const jsd = computeJSD(reasonerProbs, reflectorProbs);
  
  // Logit differences between voices
  const logitDiffs = topCandidates.map(c => Math.abs(c.reasonerLogit - c.reflectorLogit));
  const logitDifferenceStdev = computeStdev(logitDiffs);
  
  // 7. Diagnose bottlenecks
  const diagnosis: string[] = [];
  let primaryBottleneck: string | null = null;
  
  // Check if embedding is stuck at center
  const distFromCenter = Math.sqrt(
    Math.pow(queryEmbedding.u - 128, 2) +
    Math.pow(queryEmbedding.v - 128, 2) +
    Math.pow(queryEmbedding.w - 128, 2)
  );
  if (distFromCenter < 30) {
    diagnosis.push(`EMBEDDING_CENTERED: Query landed at ${embeddingLabel}, only ${distFromCenter.toFixed(1)} from center`);
    if (!primaryBottleneck) primaryBottleneck = 'EMBEDDING';
  }
  
  // Check proximity variance
  const proximitySpread = spread.proximityRange[1] - spread.proximityRange[0];
  if (proximitySpread < 0.1) {
    diagnosis.push(`PROXIMITY_FLAT: Range [${spread.proximityRange[0].toFixed(3)}, ${spread.proximityRange[1].toFixed(3)}], spread=${proximitySpread.toFixed(3)}`);
    if (!primaryBottleneck) primaryBottleneck = 'PROXIMITY';
  }
  
  // Check Hebbian variance
  const hebbianSpread = spread.hebbianRange[1] - spread.hebbianRange[0];
  if (hebbianSpread < 0.1) {
    diagnosis.push(`HEBBIAN_FLAT: Range [${spread.hebbianRange[0].toFixed(3)}, ${spread.hebbianRange[1].toFixed(3)}], spread=${hebbianSpread.toFixed(3)}`);
    if (!primaryBottleneck) primaryBottleneck = 'HEBBIAN';
  }
  
  // Check meta score variance
  const metaSpread = spread.metaScoreRange[1] - spread.metaScoreRange[0];
  if (metaSpread < 0.1) {
    diagnosis.push(`META_FLAT: Range [${spread.metaScoreRange[0].toFixed(3)}, ${spread.metaScoreRange[1].toFixed(3)}], spread=${metaSpread.toFixed(3)}`);
    if (!primaryBottleneck) primaryBottleneck = 'META_BASIN';
  }
  
  // Check voice divergence
  if (jsd < 0.01) {
    diagnosis.push(`VOICES_IDENTICAL: JSD=${jsd.toFixed(4)}, logitDiffStdev=${logitDifferenceStdev.toFixed(4)}`);
    if (!primaryBottleneck) primaryBottleneck = 'VOICE_CONVERGENCE';
  }
  
  if (diagnosis.length === 0) {
    diagnosis.push('HEALTHY: Variance present at all stages');
  }
  
  return {
    query,
    queryEmbedding,
    embeddingLabel,
    candidateCount: validBasins.length,
    quarantinedCount,
    candidateSignals: topCandidates,
    variance,
    spread,
    jsd,
    logitDifferenceStdev,
    diagnosis,
    primaryBottleneck,
  };
}

/**
 * Run diagnostic on multiple diverse queries and produce summary
 */
export async function runDiagnosticBatch(queries: string[]): Promise<{
  reports: DiagnosticReport[];
  summary: {
    embeddingVariance: number;
    proximityVariance: number;
    hebbianVariance: number;
    metaVariance: number;
    avgJSD: number;
    bottleneckCounts: Record<string, number>;
    primaryBottleneck: string;
  };
}> {
  const reports: DiagnosticReport[] = [];
  for (const q of queries) {
    reports.push(await diagnoseRoutingSignals(q));
  }
  
  // Compute cross-query variance in embeddings
  const embeddings = reports.map(r => r.queryEmbedding);
  const embeddingUs = embeddings.map(e => e.u);
  const embeddingVs = embeddings.map(e => e.v);
  const embeddingWs = embeddings.map(e => e.w);
  const embeddingVariance = (
    computeStdev(embeddingUs) + 
    computeStdev(embeddingVs) + 
    computeStdev(embeddingWs)
  ) / 3;
  
  // Average variance across reports
  const avgProximityVar = reports.reduce((s, r) => s + r.variance.proximity, 0) / reports.length;
  const avgHebbianVar = reports.reduce((s, r) => s + r.variance.hebbian, 0) / reports.length;
  const avgMetaVar = reports.reduce((s, r) => s + r.variance.metaScore, 0) / reports.length;
  const avgJSD = reports.reduce((s, r) => s + r.jsd, 0) / reports.length;
  
  // Count bottlenecks
  const bottleneckCounts: Record<string, number> = {};
  for (const r of reports) {
    const b = r.primaryBottleneck || 'NONE';
    bottleneckCounts[b] = (bottleneckCounts[b] || 0) + 1;
  }
  
  // Find most common bottleneck
  let primaryBottleneck = 'NONE';
  let maxCount = 0;
  for (const [b, count] of Object.entries(bottleneckCounts)) {
    if (count > maxCount) {
      maxCount = count;
      primaryBottleneck = b;
    }
  }
  
  return {
    reports,
    summary: {
      embeddingVariance,
      proximityVariance: avgProximityVar,
      hebbianVariance: avgHebbianVar,
      metaVariance: avgMetaVar,
      avgJSD,
      bottleneckCounts,
      primaryBottleneck,
    },
  };
}

// Diverse test queries
export const DIAGNOSTIC_QUERIES = [
  // Philosophy/Abstract
  "What is the nature of consciousness?",
  "Explain Kant's categorical imperative",
  "How does dialectical reasoning work?",
  
  // Science/Concrete
  "How do rockets achieve orbit?",
  "What is quantum entanglement?",
  "Explain photosynthesis step by step",
  
  // Emotional
  "Why do humans fear death?",
  "What makes love meaningful?",
  "How to overcome anxiety?",
  
  // Logical/Technical
  "Prove the Pythagorean theorem",
  "How do neural networks learn?",
  "What is the time complexity of quicksort?",
  
  // Historical
  "What caused World War I?",
  "How did Rome fall?",
  "When was democracy invented?",
  
  // Random/Diverse
  "What makes a good pizza?",
  "Why is the sky blue?",
  "How do birds navigate?",
  "What is money?",
  "Tell me about black holes",
];


// ═══════════════════════════════════════════════════════════════════════
// FULL-STACK TRACE: The four artifacts for proving the fix
// ═══════════════════════════════════════════════════════════════════════

export interface FullStackTrace {
  query: string;
  queryEmbedding: BabelCoordinate;
  
  // Artifact 1: Distance histogram
  distanceHistogram: {
    raw: { min: number; p25: number; median: number; p75: number; max: number; stdev: number };
    normalized: { min: number; p25: number; median: number; p75: number; max: number; stdev: number };
  };
  
  // Artifact 2: Proximity histogram (pre/post RBF, top-K spread)
  proximityHistogram: {
    preRBF: { min: number; median: number; max: number; spread: number };  // Old formula would give
    postRBF: { min: number; median: number; max: number; spread: number }; // New RBF gives
    topK: Array<{ basinId: string; distance: number; proximity: number }>;
    top1MedianRatio: number;
    cvProxy: number; // Coefficient of variation proxy
  };
  
  // Artifact 3: Hebbian weights (before + after, for proving updates happen)
  hebbianSnapshot: {
    beforeQuery: Array<{ basinId: string; weight: number }>;
    // Note: "after" requires running a query through the pipeline
  };
  
  // Artifact 4: Voice divergence
  voiceDivergence: {
    reasonerTopK: Array<{ basinId: string; logit: number; probability: number }>;
    reflectorTopK: Array<{ basinId: string; logit: number; probability: number }>;
    jsd: number;
    logitDifferenceStdev: number;
  };
  
  diagnosis: string[];
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.floor((sorted.length - 1) * p);
  return sorted[idx] ?? 0;
}

export async function runFullStackTrace(query: string): Promise<FullStackTrace> {
  // 1. Get query embedding (async — uses embedding organ when available)
  const queryEmbedding = await queryToSemanticPosition(query);
  
  // 2. Get valid basins
  const basinEngine = getGlobalBasinEngine();
  const allBasins = basinEngine.getAllBasins();
  const validBasins = allBasins.filter(b => getValidByteCoords(b.center) !== null);
  
  // 3. Compute distances
  const basinDistances: Array<{ basin: typeof validBasins[0]; byteCoords: { u: number; v: number; w: number }; distance: number }> = [];
  for (const basin of validBasins) {
    const byteCoords = getValidByteCoords(basin.center)!;
    const distance = Math.sqrt(
      Math.pow(queryEmbedding.u - byteCoords.u, 2) +
      Math.pow(queryEmbedding.v - byteCoords.v, 2) +
      Math.pow(queryEmbedding.w - byteCoords.w, 2)
    );
    basinDistances.push({ basin, byteCoords, distance });
  }
  
  const rawDistances = basinDistances.map(bd => bd.distance).sort((a, b) => a - b);
  const medianDist = rawDistances[Math.floor(rawDistances.length / 2)] || 1;
  
  // Normalized distances (scaled by median)
  const normalizedDistances = rawDistances.map(d => d / (medianDist + 0.001)).sort((a, b) => a - b);
  
  // Artifact 1: Distance histogram
  const distanceHistogram = {
    raw: {
      min: rawDistances[0] ?? 0,
      p25: percentile(rawDistances, 0.25),
      median: medianDist,
      p75: percentile(rawDistances, 0.75),
      max: rawDistances[rawDistances.length - 1] ?? 0,
      stdev: computeStdev(rawDistances),
    },
    normalized: {
      min: normalizedDistances[0] ?? 0,
      p25: percentile(normalizedDistances, 0.25),
      median: percentile(normalizedDistances, 0.5),
      p75: percentile(normalizedDistances, 0.75),
      max: normalizedDistances[normalizedDistances.length - 1] ?? 0,
      stdev: computeStdev(normalizedDistances),
    },
  };
  
  // Artifact 2: Proximity histogram
  const RBF_TEMPERATURE = 0.3;
  const OLD_SOFTENING = 100;
  
  const proximities: Array<{ basinId: string; distance: number; preRBF: number; postRBF: number }> = [];
  for (const bd of basinDistances) {
    // Old formula (flat)
    const mass = (bd.basin.depth || 1) + (bd.basin.activationCount || 0) * 0.1;
    const preRBF = Math.min(1, (mass / (bd.distance * bd.distance + OLD_SOFTENING)) * 100);
    // New RBF formula
    const scaledDist = bd.distance / (medianDist + 0.001);
    const postRBF = Math.exp(-scaledDist / RBF_TEMPERATURE);
    
    proximities.push({
      basinId: bd.basin.id,
      distance: bd.distance,
      preRBF,
      postRBF,
    });
  }
  
  const preRBFValues = proximities.map(p => p.preRBF).sort((a, b) => a - b);
  const postRBFValues = proximities.map(p => p.postRBF).sort((a, b) => b - a); // Sort descending for top-K
  const postRBFSorted = [...postRBFValues].sort((a, b) => a - b);
  
  // Sort by postRBF for top-K
  proximities.sort((a, b) => b.postRBF - a.postRBF);
  const topK = proximities.slice(0, 20).map(p => ({
    basinId: p.basinId,
    distance: p.distance,
    proximity: p.postRBF,
  }));
  
  const top1 = postRBFValues[0] ?? 0;
  const medianProx = postRBFSorted[Math.floor(postRBFSorted.length / 2)] ?? 0;
  const meanProx = postRBFSorted.reduce((a, b) => a + b, 0) / (postRBFSorted.length || 1);
  
  const proximityHistogram = {
    preRBF: {
      min: preRBFValues[0] ?? 0,
      median: preRBFValues[Math.floor(preRBFValues.length / 2)] ?? 0,
      max: preRBFValues[preRBFValues.length - 1] ?? 0,
      spread: (preRBFValues[preRBFValues.length - 1] ?? 0) - (preRBFValues[0] ?? 0),
    },
    postRBF: {
      min: postRBFSorted[0] ?? 0,
      median: medianProx,
      max: top1,
      spread: top1 - (postRBFSorted[0] ?? 0),
    },
    topK,
    top1MedianRatio: medianProx > 0 ? top1 / medianProx : 0,
    cvProxy: meanProx > 0 ? computeStdev(postRBFSorted) / meanProx : 0,
  };
  
  // Artifact 3: Hebbian weights snapshot (before query)
  const hebbianSnapshot = {
    beforeQuery: topK.map(tk => ({
      basinId: tk.basinId,
      weight: getHebbianWeight(tk.basinId),
    })),
  };
  
  // Artifact 4: Voice divergence
  const metaScores = computeEnsembleMetaScores(validBasins, { verbose: false });
  
  const logitData = topK.map(tk => {
    const hebbian = getHebbianWeight(tk.basinId);
    const metaScore = metaScores.get(tk.basinId) ?? 0;
    
    const reasonerLogit = tk.proximity * REASONER_WEIGHTS.proximity + hebbian * REASONER_WEIGHTS.hebbian + metaScore * REASONER_WEIGHTS.meta;
    const reflectorLogit = tk.proximity * REFLECTOR_WEIGHTS.proximity + hebbian * REFLECTOR_WEIGHTS.hebbian + metaScore * REFLECTOR_WEIGHTS.meta;
    
    return {
      basinId: tk.basinId,
      reasonerLogit,
      reflectorLogit,
    };
  });
  
  const reasonerLogits = logitData.map(d => d.reasonerLogit);
  const reflectorLogits = logitData.map(d => d.reflectorLogit);
  
  const reasonerProbs = softmax(reasonerLogits, 0.1);
  const reflectorProbs = softmax(reflectorLogits, 0.1);
  const jsd = computeJSD(reasonerProbs, reflectorProbs);
  
  const logitDiffs = logitData.map(d => Math.abs(d.reasonerLogit - d.reflectorLogit));
  const logitDifferenceStdev = computeStdev(logitDiffs);
  
  // Build voice divergence artifact
  const reasonerRanked = logitData
    .map((d, i) => ({ basinId: d.basinId, logit: d.reasonerLogit, probability: reasonerProbs[i] }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 5);
    
  const reflectorRanked = logitData
    .map((d, i) => ({ basinId: d.basinId, logit: d.reflectorLogit, probability: reflectorProbs[i] }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 5);
  
  const voiceDivergence = {
    reasonerTopK: reasonerRanked,
    reflectorTopK: reflectorRanked,
    jsd,
    logitDifferenceStdev,
  };
  
  // Diagnosis
  const diagnosis: string[] = [];
  
  if (proximityHistogram.cvProxy < 0.25) {
    diagnosis.push(`PROXIMITY_LOW_CV: CV=${proximityHistogram.cvProxy.toFixed(3)} < 0.25`);
  }
  if (proximityHistogram.top1MedianRatio < 5) {
    diagnosis.push(`PROXIMITY_WEAK_WINNER: top1/median=${proximityHistogram.top1MedianRatio.toFixed(2)} < 5`);
  }
  if (jsd < 0.1) {
    diagnosis.push(`VOICES_CONVERGED: JSD=${jsd.toFixed(4)} < 0.1`);
  }
  
  const hebbianStdev = computeStdev(hebbianSnapshot.beforeQuery.map(h => h.weight));
  if (hebbianStdev < 0.02) {
    diagnosis.push(`HEBBIAN_FLAT: stdev=${hebbianStdev.toFixed(4)} < 0.02`);
  }
  
  if (diagnosis.length === 0) {
    diagnosis.push('HEALTHY: All metrics within acceptable ranges');
  }
  
  return {
    query,
    queryEmbedding,
    distanceHistogram,
    proximityHistogram,
    hebbianSnapshot,
    voiceDivergence,
    diagnosis,
  };
}
