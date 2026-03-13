/**
 * Phase 0.75 Chromatin — Dimensional Unfolding (16D → 384D)
 *
 * When 16D routing produces a tight competitive gap between top basins,
 * this module re-embeds the query at full 384D resolution and re-scores
 * against cached 384D basin vectors. This resolves centroid compression
 * where semantically distinct concepts collapse in the JL projection.
 *
 * Biological metaphor:
 *   Heterochromatin (folded) = 16D routing — compact, fast, default
 *   Euchromatin (unfolded)   = 384D re-scoring — expensive, high-resolution
 *
 * The organism unfolds chromatin only when it needs to distinguish
 * concepts that look similar at low resolution.
 *
 * Extends the Phase 0 shadow routing pattern from reflective-routes.ts
 * (lines 1000-1056) which proved 3D→16D divergence.
 */

// ═══════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════

export interface UnfoldCandidate {
  basinId: string;
  label: string;
  probability: number;
  similarity384d?: number;
}

export interface UnfoldResult {
  /** Whether unfolding was actually performed. */
  unfolded: boolean;
  /** Why unfolding was or wasn't performed. */
  reason: string;
  /** The winner from 16D routing. */
  winner16d: UnfoldCandidate | null;
  /** The winner from 384D re-scoring (null if not unfolded). */
  winner384d: UnfoldCandidate | null;
  /** Whether the 384D winner differs from the 16D winner. */
  changed: boolean;
  /** Probability gap between #1 and #2 before unfolding. */
  gapBefore: number;
  /** Similarity gap between #1 and #2 after 384D re-scoring. */
  gapAfter: number;
  /** All candidates with their 384D similarities. */
  candidates: UnfoldCandidate[];
  /** Time spent on the unfold (ms). */
  durationMs: number;
}

// ═══════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════

/** Probability gap threshold: unfold when gap between #1 and #2 is below this. */
const UNFOLD_GAP_THRESHOLD = 0.15;

/** ATP reserve threshold: skip unfolding when ATP is below 20% of pool. */
const ATP_RESERVE_FRACTION = 0.20;

// ═══════════════════════════════════════════════════════════════════════
// TELEMETRY
// ═══════════════════════════════════════════════════════════════════════

let totalQueries = 0;
let unfoldTriggered = 0;
let unfoldSkippedClearWinner = 0;
let unfoldSkippedATP = 0;
let unfoldSkippedNoVectors = 0;
let winnersChanged = 0;

/**
 * Get cumulative unfolding statistics.
 */
export function getUnfoldStats(): {
  totalQueries: number;
  unfoldTriggered: number;
  winnersChanged: number;
  changeRate: number;
  skipped: { clearWinner: number; atp: number; noVectors: number };
} {
  return {
    totalQueries,
    unfoldTriggered,
    winnersChanged,
    changeRate: unfoldTriggered > 0 ? winnersChanged / unfoldTriggered : 0,
    skipped: {
      clearWinner: unfoldSkippedClearWinner,
      atp: unfoldSkippedATP,
      noVectors: unfoldSkippedNoVectors,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════
// CORE UNFOLDING
// ═══════════════════════════════════════════════════════════════════════

/**
 * Cosine similarity between two Float32Arrays.
 */
function cosine384(a: Float32Array, b: Float32Array): number {
  let dot = 0, normA = 0, normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Attempt to unfold and re-route at 384D resolution.
 *
 * Called after 16D routing produces a result. Checks the competitive gap
 * between the top-K candidates. If the gap is tight (< 15%), re-embeds
 * the query at 384D and re-scores against cached basin 384D vectors.
 *
 * ATP-gated: follows the same pattern as the Phase 0 shadow routing.
 * Non-fatal: all errors are caught and return a no-unfold result.
 */
export async function unfoldAndReroute(opts: {
  queryText: string;
  topK: UnfoldCandidate[];
  gapThreshold?: number;
}): Promise<UnfoldResult> {
  const startMs = Date.now();
  totalQueries++;

  const threshold = opts.gapThreshold ?? UNFOLD_GAP_THRESHOLD;
  const topK = opts.topK;

  // Need at least 2 candidates to check competitive gap
  if (!topK || topK.length < 2) {
    return noUnfold('insufficient-candidates', topK, startMs);
  }

  // Check competitive gap
  const gap = topK[0].probability - topK[1].probability;
  if (gap >= threshold) {
    unfoldSkippedClearWinner++;
    return noUnfold(`clear-winner:gap=${gap.toFixed(4)}`, topK, startMs);
  }

  // ATP gate: check metabolic budget before expensive re-embed
  try {
    const { isATPInitialized, getATPStatus } = await import('../../csn2/atp/manager');
    if (isATPInitialized()) {
      const atpStatus = getATPStatus();
      const reserve = atpStatus.globalPool * ATP_RESERVE_FRACTION;
      if (atpStatus.globalAvailable < reserve) {
        unfoldSkippedATP++;
        return noUnfold('atp-reserve-low', topK, startMs);
      }
    }
  } catch { /* ATP not initialized — allow unfold */ }

  // Re-embed query at full 384D resolution
  let query384d: Float32Array;
  try {
    const { embed } = await import('./embedding-organ');
    query384d = await embed(opts.queryText);
  } catch (err) {
    return noUnfold(`embed-failed:${String(err)}`, topK, startMs);
  }

  // Get basin 384D vectors from the engine
  let basinsWithVec: number = 0;
  const candidates: UnfoldCandidate[] = [];

  try {
    const { getGlobalBasinEngine } = await import('../basin/neural-basin');
    const engine = getGlobalBasinEngine();

    for (const candidate of topK) {
      const allBasins = engine.getAllBasins();
      const basin = allBasins.find(b => b.id === candidate.basinId);

      if (basin?.vector384d) {
        const sim = cosine384(query384d, basin.vector384d);
        candidates.push({ ...candidate, similarity384d: sim });
        basinsWithVec++;
      } else {
        // No 384D vector — keep 16D score as similarity proxy
        candidates.push({ ...candidate, similarity384d: candidate.probability });
      }
    }
  } catch (err) {
    return noUnfold(`basin-lookup-failed:${String(err)}`, topK, startMs);
  }

  if (basinsWithVec < 2) {
    unfoldSkippedNoVectors++;
    return noUnfold(`no-384d-vectors:only=${basinsWithVec}`, topK, startMs);
  }

  // Re-rank by 384D cosine similarity
  candidates.sort((a, b) => (b.similarity384d ?? 0) - (a.similarity384d ?? 0));

  unfoldTriggered++;

  const winner16d = topK[0];
  const winner384d = candidates[0];
  const changed = winner384d.basinId !== winner16d.basinId;
  const gapAfter = candidates.length >= 2
    ? (candidates[0].similarity384d ?? 0) - (candidates[1].similarity384d ?? 0)
    : 1.0;

  if (changed) {
    winnersChanged++;
  }

  const durationMs = Date.now() - startMs;

  // Langfuse trace (non-fatal)
  try {
    const { createBioLLMTrace } = require('../../observability/langfuse');
    const trace = createBioLLMTrace('chromatin-unfold', {
      unfolded: true,
      changed,
      gapBefore: gap,
      gapAfter,
      winner16d: winner16d.label,
      winner384d: winner384d.label,
      durationMs,
      basinsWithVec384d: basinsWithVec,
      totalCandidates: topK.length,
    });
    if (trace) trace.update({ output: { changed, winner384d: winner384d.label } });
  } catch { /* langfuse not available */ }

  return {
    unfolded: true,
    reason: changed ? 'euchromatin:winner-changed' : 'euchromatin:winner-confirmed',
    winner16d,
    winner384d,
    changed,
    gapBefore: gap,
    gapAfter,
    candidates,
    durationMs,
  };
}

/** Helper: build a no-unfold result. */
function noUnfold(reason: string, topK: UnfoldCandidate[], startMs: number): UnfoldResult {
  return {
    unfolded: false,
    reason,
    winner16d: topK?.[0] ?? null,
    winner384d: null,
    changed: false,
    gapBefore: topK?.length >= 2 ? topK[0].probability - topK[1].probability : 1.0,
    gapAfter: 0,
    candidates: topK ?? [],
    durationMs: Date.now() - startMs,
  };
}
