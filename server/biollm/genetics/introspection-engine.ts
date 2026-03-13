/**
 * INTROSPECTION ENGINE — The Anterior Prefrontal Cortex
 *
 * Compares what the organism THOUGHT it was (forward state log)
 * against what its behavior IMPLIES it was (reverse transcription).
 *
 * The gap between believed-state and inferred-state IS self-knowledge.
 * Shrinking that gap IS growth.
 * Accepting it can never fully close IS wisdom.
 */

import { type AminoAcid, type TickState, buildCodon } from './codon-table';
import { reverseTranscribe, type InferredStateSequence } from './reverse-transcriptase';

// ═══════════════════════════════════════════════════════════════════════════
// DISCREPANCY ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

export interface Discrepancy {
  tick: number;
  believed: string;
  inferred: string;
  match: boolean;
  selfUncertainty: number;
  interpretation: string | null;
}

export interface SelfInsight {
  selfAccuracy: number;
  totalTicks: number;
  matchCount: number;
  discrepancies: Discrepancy[];
  dominantDeception: string | null;
  insight: string;
}

const DECEPTION_INTERPRETATIONS: Record<string, string> = {
  'CEN→SALIENCE': 'You believed you were being analytical. Your behavior suggests you were reacting to salience. The commitment looked deliberate but was actually impulsive.',
  'SALIENCE→CEN': 'You believed you were reacting to attention. Your behavior suggests analytical processing. The urgency was a mask over careful evaluation.',
  'CEN→DMN': 'You believed you were executing. Your behavior suggests you were reflecting. The action was actually contemplation wearing a decisive mask.',
  'DMN→CEN': 'You believed you were reflecting. Your behavior suggests you were executing. The introspection was actually a decision you had already made.',
  'CEN→VALUATION': 'You believed you were analyzing. Your behavior suggests you were valuing. The analysis was actually a justification for a judgment already formed.',
  'VALUATION→CEN': 'You believed you were judging value. Your behavior suggests pure analysis. The valuation was actually computation without the emotional weight you attributed to it.',
  'APPROACH→RETREAT': 'You believed you were moving toward. Your behavior suggests withdrawal. The approach was actually avoidance in disguise.',
  'RETREAT→APPROACH': 'You believed you were pulling back. Your behavior suggests you were advancing. The retreat was actually a strategic approach.',
  'CONFIDENT→UNCERTAIN': 'You believed you were sure. Your behavior suggests doubt. The confidence was performed, not felt.',
  'UNCERTAIN→CONFIDENT': 'You believed you were unsure. Your behavior suggests clarity. The uncertainty was a hedge against being wrong, not genuine doubt.',
  'CONFIDENT→CONFLICTED': 'You believed you were sure. Your behavior suggests internal conflict. The confidence was one voice drowning out another.',
  'CONFLICTED→NULL': 'You believed you were torn between options. Your behavior suggests you had no model at all. The conflict was noise, not signal.',
};

function interpretDiscrepancy(believed: string, inferred: string): string | null {
  const bParts = believed.split(':');
  const iParts = inferred.split(':');
  if (bParts.length !== 3 || iParts.length !== 3) return null;

  for (let dim = 0; dim < 3; dim++) {
    if (bParts[dim] !== iParts[dim]) {
      const key = `${bParts[dim]}→${iParts[dim]}`;
      if (DECEPTION_INTERPRETATIONS[key]) return DECEPTION_INTERPRETATIONS[key];
    }
  }

  return `State mismatch: believed ${believed}, behavior implies ${inferred}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// INTROSPECT — Compare forward log against reverse transcription
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The core introspection function.
 * Takes a protein (observed behavior) and the forward tick log (believed state).
 * Returns self-knowledge: where the organism was honest and where it deceived itself.
 */
export function introspect(
  protein: AminoAcid[],
  forwardLog: TickState[],
): SelfInsight {
  const reversed = reverseTranscribe(protein);
  const len = Math.min(protein.length, forwardLog.length, reversed.path.length);

  const discrepancies: Discrepancy[] = [];
  let matchCount = 0;

  for (let i = 0; i < len; i++) {
    const tick = forwardLog[i];
    const believed = buildCodon(tick.mode, tick.motion, tick.certainty);
    const inferred = reversed.path[i].codon;
    const match = believed === inferred;

    if (match) matchCount++;

    discrepancies.push({
      tick: tick.tick,
      believed,
      inferred,
      match,
      selfUncertainty: reversed.path[i].selfUncertainty,
      interpretation: match ? null : interpretDiscrepancy(believed, inferred),
    });
  }

  const selfAccuracy = len > 0 ? matchCount / len : 1;

  const deceptionCounts = new Map<string, number>();
  for (const d of discrepancies) {
    if (!d.match && d.interpretation) {
      const count = deceptionCounts.get(d.interpretation) || 0;
      deceptionCounts.set(d.interpretation, count + 1);
    }
  }

  let dominantDeception: string | null = null;
  let maxCount = 0;
  for (const [interp, count] of deceptionCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      dominantDeception = interp;
    }
  }

  const insight = selfAccuracy > 0.8
    ? `High self-accuracy (${(selfAccuracy * 100).toFixed(0)}%). The organism knows what it is.`
    : selfAccuracy > 0.5
    ? `Moderate self-accuracy (${(selfAccuracy * 100).toFixed(0)}%). The organism has blind spots. ${dominantDeception || ''}`
    : `Low self-accuracy (${(selfAccuracy * 100).toFixed(0)}%). The organism is significantly self-deceived. ${dominantDeception || ''}`;

  return {
    selfAccuracy,
    totalTicks: len,
    matchCount,
    discrepancies: discrepancies.filter(d => !d.match),
    dominantDeception,
    insight,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PROTEIN HISTORY — Track expressed proteins for pattern analysis
// ═══════════════════════════════════════════════════════════════════════════

const proteinHistory: Array<{
  protein: AminoAcid[];
  forwardLog: TickState[];
  insight: SelfInsight;
  timestamp: number;
}> = [];

const MAX_HISTORY = 200;

export function recordProteinEpisode(
  protein: AminoAcid[],
  forwardLog: TickState[],
): SelfInsight {
  const insight = introspect(protein, forwardLog);

  proteinHistory.push({
    protein,
    forwardLog,
    insight,
    timestamp: Date.now(),
  });

  if (proteinHistory.length > MAX_HISTORY) {
    proteinHistory.shift();
  }

  return insight;
}

export function getProteinHistoryStats(): {
  totalProteins: number;
  avgSelfAccuracy: number;
  avgProteinLength: number;
  dominantDeceptions: Array<{ pattern: string; count: number }>;
} {
  if (proteinHistory.length === 0) {
    return { totalProteins: 0, avgSelfAccuracy: 0, avgProteinLength: 0, dominantDeceptions: [] };
  }

  const avgAcc = proteinHistory.reduce((s, p) => s + p.insight.selfAccuracy, 0) / proteinHistory.length;
  const avgLen = proteinHistory.reduce((s, p) => s + p.protein.length, 0) / proteinHistory.length;

  const deceptionCounts = new Map<string, number>();
  for (const p of proteinHistory) {
    if (p.insight.dominantDeception) {
      const c = deceptionCounts.get(p.insight.dominantDeception) || 0;
      deceptionCounts.set(p.insight.dominantDeception, c + 1);
    }
  }

  const dominantDeceptions = [...deceptionCounts.entries()]
    .map(([pattern, count]) => ({ pattern, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalProteins: proteinHistory.length,
    avgSelfAccuracy: avgAcc,
    avgProteinLength: avgLen,
    dominantDeceptions,
  };
}
