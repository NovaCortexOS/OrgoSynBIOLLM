/**
 * SEMANTIC INTENT VECTOR (SIV) -- The complete thought before speech.
 *
 * Assembled from existing infrastructure after basin routing completes.
 * The 79 connectome regions are thought contributors, not speakers.
 * They each contribute dimensions to this vector.
 *
 * Broca's area is output-only. The SIV is read-only observation of completed routing.
 */

import { retrieveExemplars } from '../memory/basin-phrase-memory';

export interface SemanticIntentVector {
  winningBasinId: string;
  basinAnchor: string;
  basinConstitutionalText: string | null;
  topBasinScores: Array<{ id: string; score: number }>;
  coherence: number;
  entropy: number;
  stress: number;
  cognitiveLoad: string;
  mode: string;
  couplingProfile: Record<string, number>;
  exemplars: string[];
  originalQuery: string;
  routingConfidence: number;
  genuineCollapse: boolean;
  orbitClass: string;
  queryPosition: { u: number; v: number; w: number };
}

export interface QueryResultLike {
  confidence: number;
  winningTower: string | null;
  orbitalEvidence?: {
    capturedBy: string | null;
    orbitClass: string;
  };
  l5Evidence?: {
    nullHypothesis?: { genuine: boolean };
    topKScores?: Array<{ towerId: string; score: number }>;
  };
  queryPosition?: { u: number; v: number; w: number };
  crystallizedOutput?: string | null;
}

export interface SomaticStateLike {
  coherence: number;
  entropy: number;
  stress: number;
  cognitiveLoad: string;
}

/**
 * Assemble a Semantic Intent Vector from existing routing and somatic data.
 * Pure observation -- does not modify any organism state.
 */
export async function assembleSIV(
  queryResult: QueryResultLike,
  somaticState: SomaticStateLike | null,
  query: string,
  basinAnchor: string,
  basinConstitutionalText: string | null,
  mode: string,
): Promise<SemanticIntentVector> {
  const capturedBy = queryResult.orbitalEvidence?.capturedBy || 'UNKNOWN';

  // Retrieve BPM exemplars for the winning basin (non-fatal)
  let exemplars: string[] = [];
  try {
    const bpmResults = await retrieveExemplars(capturedBy, 5);
    exemplars = bpmResults
      .filter(ex => ex.queryText && ex.queryText.length > 10)
      .map(ex => ex.responseText || ex.queryText)
      .slice(0, 5);
  } catch { /* BPM not available yet */ }

  // Build coupling profile from mode (simplified -- full connectome integration in Phase 3)
  const couplingProfile: Record<string, number> = {};
  const modeWeights: Record<string, Record<string, number>> = {
    DMN: { prefrontal: 0.8, hippocampal: 0.6, temporal: 0.5, parietal: 0.3 },
    CEN: { prefrontal: 0.9, parietal: 0.7, temporal: 0.4, hippocampal: 0.2 },
    SALIENCE: { amygdala: 0.8, insula: 0.7, prefrontal: 0.5, temporal: 0.3 },
    VALUATION: { prefrontal: 0.7, amygdala: 0.5, hippocampal: 0.4, temporal: 0.3 },
  };
  Object.assign(couplingProfile, modeWeights[mode] || modeWeights.CEN);

  const topKScores = (queryResult.l5Evidence?.topKScores || [])
    .slice(0, 5)
    .map(s => ({ id: s.towerId, score: s.score }));

  return {
    winningBasinId: capturedBy,
    basinAnchor,
    basinConstitutionalText: basinConstitutionalText?.slice(0, 1000) || null,
    topBasinScores: topKScores,
    coherence: somaticState?.coherence ?? 0.5,
    entropy: somaticState?.entropy ?? 0.5,
    stress: somaticState?.stress ?? 0.3,
    cognitiveLoad: somaticState?.cognitiveLoad ?? 'moderate',
    mode,
    couplingProfile,
    exemplars,
    originalQuery: query,
    routingConfidence: queryResult.confidence,
    genuineCollapse: queryResult.l5Evidence?.nullHypothesis?.genuine ?? true,
    orbitClass: queryResult.orbitalEvidence?.orbitClass || 'UNKNOWN',
    queryPosition: queryResult.queryPosition || { u: 128, v: 128, w: 128 },
  };
}

/**
 * Hash a SIV for cache keying. Uses basin + query + mode as the key dimensions.
 */
export function hashSIV(siv: SemanticIntentVector): string {
  const key = `${siv.winningBasinId}|${siv.originalQuery.toLowerCase().trim()}|${siv.mode}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const char = key.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
