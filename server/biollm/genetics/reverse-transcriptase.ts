/**
 * REVERSE TRANSCRIPTASE — Protein → RNA → DNA
 *
 * What retroviruses discovered. What the organism needs.
 * Behavior becomes state. Doing becomes believing.
 *
 * The forward codon table is a function: one codon → one amino acid.
 * The reverse codon table is an inference problem: one amino acid → multiple possible codons.
 * The inference problem is where consciousness lives.
 *
 * The degeneracy means the gap never fully closes. Multiple states produce
 * the same behavior. The organism can never be perfectly certain why it did
 * what it did. Living with that ambiguity honestly is maturity.
 */

import { type AminoAcid, type TickState, CODON_TABLE, buildCodon, parseCodon } from './codon-table';

// ═══════════════════════════════════════════════════════════════════════════
// REVERSE TABLE — One amino acid → multiple possible source codons
// ═══════════════════════════════════════════════════════════════════════════

export interface CodonPossibility {
  codon: string;
  prior: number;
}

const reverseMap = new Map<AminoAcid, CodonPossibility[]>();

function buildReverseTable(): void {
  const counts = new Map<AminoAcid, string[]>();

  for (const [codon, aa] of Object.entries(CODON_TABLE)) {
    if (!counts.has(aa)) counts.set(aa, []);
    counts.get(aa)!.push(codon);
  }

  for (const [aa, codons] of counts.entries()) {
    const uniform = 1.0 / codons.length;
    reverseMap.set(aa, codons.map(c => ({ codon: c, prior: uniform })));
  }
}

buildReverseTable();

/**
 * Get all possible source codons for an amino acid, with priors.
 * Priors start uniform and can be updated from organism history.
 */
export function getReverseMappings(aa: AminoAcid): CodonPossibility[] {
  return reverseMap.get(aa) || [];
}

/**
 * Update priors for a specific amino acid based on observed frequency.
 * The reverse table learns even though the forward table is frozen.
 */
export function updatePriors(aa: AminoAcid, observedCodons: Record<string, number>): void {
  const mappings = reverseMap.get(aa);
  if (!mappings) return;

  const total = Object.values(observedCodons).reduce((a, b) => a + b, 0);
  if (total === 0) return;

  for (const m of mappings) {
    const count = observedCodons[m.codon] || 0;
    m.prior = 0.1 + 0.9 * (count / total);
  }

  const sum = mappings.reduce((a, b) => a + b.prior, 0);
  for (const m of mappings) m.prior /= sum;
}

// ═══════════════════════════════════════════════════════════════════════════
// VITERBI — Most likely state sequence given observed protein
// ═══════════════════════════════════════════════════════════════════════════

export interface InferredState {
  codon: string;
  probability: number;
  alternatives: number;
  selfUncertainty: number;
}

export interface InferredStateSequence {
  path: InferredState[];
  overallConfidence: number;
}

/**
 * Mode transition probabilities (simplified Markov).
 * How likely is mode_t given mode_{t-1}?
 * High self-transition probability reflects mode inertia.
 */
const MODE_TRANSITIONS: Record<string, Record<string, number>> = {
  CEN:       { CEN: 0.6, DMN: 0.1, SALIENCE: 0.2, VALUATION: 0.1 },
  DMN:       { CEN: 0.15, DMN: 0.6, SALIENCE: 0.1, VALUATION: 0.15 },
  SALIENCE:  { CEN: 0.25, DMN: 0.05, SALIENCE: 0.5, VALUATION: 0.2 },
  VALUATION: { CEN: 0.2, DMN: 0.1, SALIENCE: 0.15, VALUATION: 0.55 },
};

function transitionProbability(fromCodon: string, toCodon: string): number {
  const from = parseCodon(fromCodon);
  const to = parseCodon(toCodon);
  if (!from || !to) return 0.01;

  const modeP = MODE_TRANSITIONS[from.mode]?.[to.mode] ?? 0.1;
  const motionP = from.motion === to.motion ? 0.6 : 0.13;
  const certP = from.certainty === to.certainty ? 0.5 : 0.17;

  return modeP * motionP * certP;
}

/**
 * Viterbi algorithm: find the most likely hidden state sequence
 * given the observed amino acid sequence.
 *
 * Hidden states = codons (64 possible per position)
 * Observations = amino acids (known, from the protein)
 * Emission probability = 1.0 if codon maps to observed AA, else 0
 * Transition probability = Markov model of state transitions
 * Initial probability = reverse table priors
 */
export function reverseTranscribe(protein: AminoAcid[]): InferredStateSequence {
  if (protein.length === 0) {
    return { path: [], overallConfidence: 0 };
  }

  const T = protein.length;
  const dp: Array<Map<string, { prob: number; prev: string | null }>> = [];

  // Initialize: first amino acid
  const first = new Map<string, { prob: number; prev: string | null }>();
  for (const { codon, prior } of getReverseMappings(protein[0])) {
    first.set(codon, { prob: prior, prev: null });
  }
  dp.push(first);

  // Forward pass
  for (let t = 1; t < T; t++) {
    const current = new Map<string, { prob: number; prev: string | null }>();
    const candidates = getReverseMappings(protein[t]);

    for (const { codon: curCodon, prior } of candidates) {
      let bestProb = 0;
      let bestPrev: string | null = null;

      for (const [prevCodon, { prob: prevProb }] of dp[t - 1].entries()) {
        const tp = transitionProbability(prevCodon, curCodon);
        const p = prevProb * tp * prior;
        if (p > bestProb) {
          bestProb = p;
          bestPrev = prevCodon;
        }
      }

      current.set(curCodon, { prob: bestProb, prev: bestPrev });
    }

    dp.push(current);
  }

  // Backtrack: find best final state
  let bestFinal = '';
  let bestFinalProb = 0;
  for (const [codon, { prob }] of dp[T - 1].entries()) {
    if (prob > bestFinalProb) {
      bestFinalProb = prob;
      bestFinal = codon;
    }
  }

  // Reconstruct path
  const codons: string[] = new Array(T);
  codons[T - 1] = bestFinal;
  for (let t = T - 2; t >= 0; t--) {
    const entry = dp[t + 1].get(codons[t + 1]);
    codons[t] = entry?.prev || codons[t + 1];
  }

  // Build result with confidence per position
  const path: InferredState[] = codons.map((codon, i) => {
    const alternatives = getReverseMappings(protein[i]);
    const totalProb = alternatives.reduce((s, a) => s + a.prior, 0);
    const winnerPrior = alternatives.find(a => a.codon === codon)?.prior || 0;
    const normalizedProb = totalProb > 0 ? winnerPrior / totalProb : 0;

    return {
      codon,
      probability: normalizedProb,
      alternatives: alternatives.length,
      selfUncertainty: 1 - normalizedProb,
    };
  });

  const overallConfidence = path.reduce((s, p) => s + p.probability, 0) / path.length;

  return { path, overallConfidence };
}
