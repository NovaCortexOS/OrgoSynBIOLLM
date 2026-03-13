/**
 * Trajectory Reader — Basin Sequence to Word Sequence
 *
 * Reads a completed SocraticDialogue's basin trajectory and projects it
 * back to language through the vocabulary index. Each basin's 16D vector
 * maps to the nearest vocabulary terms, weighted by the current gravity
 * field (semantic mode bias).
 *
 * Output is telegraphic: "truth coherence pattern self reason" — Wernicke's
 * output (meaning without grammar). Broca's equivalent (syntax) is future.
 */

import type { SocraticDialogue } from '../../learning/socratic-dialogue-engine';
import { nearest, isReady, type VocabMatch } from './vocabulary-index';

type CodonFamily = 'META' | 'EXIST' | 'RELATION' | 'STRUCT' | 'KNOW' | 'VALUE' | 'ACTION';

const FAMILY_LIST: CodonFamily[] = ['META', 'EXIST', 'RELATION', 'STRUCT', 'KNOW', 'VALUE', 'ACTION'];

const VOCAB_FAMILY_TO_CODON: Record<string, CodonFamily> = {
  META: 'META', EXIST: 'EXIST', RELATION: 'RELATION', STRUCT: 'STRUCT',
  KNOW: 'KNOW', VALUE: 'VALUE', ACTION: 'ACTION',
};

export interface SpeechResult {
  words: string[];
  basinCount: number;
  uniqueWords: number;
  gravityBias: CodonFamily | null;
  tick: number;
}

/**
 * Read a completed Socratic dialogue as a word sequence.
 */
export async function readDialogue(
  dialogue: SocraticDialogue,
  tick?: number,
): Promise<SpeechResult | null> {
  if (!isReady()) return null;
  if (!dialogue.turns || dialogue.turns.length === 0) return null;

  // 1. Extract basin sequence, deduplicate consecutive repeats
  const rawIds = dialogue.turns.map(t => t.selectedBasinId).filter(Boolean);
  const basinIds: string[] = [];
  for (const id of rawIds) {
    if (basinIds.length === 0 || basinIds[basinIds.length - 1] !== id) {
      basinIds.push(id);
    }
  }
  if (basinIds.length === 0) return null;

  // 2. Get 16D vectors for each basin
  const { getGlobalBasinEngine } = require('../basin/neural-basin');
  const { embed } = require('../manifold/embedding-organ');
  const { jlProjectPublic } = require('../manifold/jl-procrustes');

  const basinVectors: Array<{ id: string; vec16d: Float32Array }> = [];
  const engine = getGlobalBasinEngine();

  for (const id of basinIds) {
    try {
      const basin = engine.getBasin(id);
      if (basin?.vector16d) {
        basinVectors.push({ id, vec16d: basin.vector16d });
      } else {
        const label = basin?.topic || basin?.anchor || id;
        const emb = await embed(label);
        const vec = jlProjectPublic(emb);
        basinVectors.push({ id, vec16d: vec });
      }
    } catch {
      // Basin not found or embed failed — skip
    }
  }
  if (basinVectors.length === 0) return null;

  // 3. Get gravity field for weighting
  let gravityField: Record<string, number> | null = null;
  try {
    const { getEnsembleStats } = require('../mode-layer/ensemble-engine');
    gravityField = getEnsembleStats().lastGravityField;
  } catch { /* ensemble not available */ }

  // Determine dominant gravity family
  let gravityBias: CodonFamily | null = null;
  if (gravityField) {
    let maxG = -Infinity;
    for (const f of FAMILY_LIST) {
      const g = gravityField[f] ?? 0;
      if (g > maxG) { maxG = g; gravityBias = f; }
    }
  }

  // 4. For each basin vector, get nearest words and apply gravity weighting
  const words: string[] = [];
  for (const { vec16d } of basinVectors) {
    const candidates = nearest(vec16d, 3);
    if (candidates.length === 0) continue;

    // Apply gravity field weighting
    const weighted = candidates.map(c => {
      let boost = 1.0;
      if (gravityField) {
        const codonFamily = VOCAB_FAMILY_TO_CODON[c.family];
        if (codonFamily) {
          const grav = gravityField[codonFamily] ?? 0.5;
          boost = 0.5 + grav;
        }
      }
      return { ...c, weightedScore: c.similarity * boost };
    });

    weighted.sort((a, b) => b.weightedScore - a.weightedScore);
    const best = weighted[0].word;

    // Deduplicate consecutive
    if (words.length === 0 || words[words.length - 1] !== best) {
      words.push(best);
    }
  }

  return {
    words,
    basinCount: basinVectors.length,
    uniqueWords: new Set(words).size,
    gravityBias,
    tick: tick ?? 0,
  };
}
