/**
 * MARKOV TRANSITION MODEL
 *
 * Tracks basin-to-basin transitions across all routing paths (Socratic,
 * DMN, external queries). Provides transition probabilities that bias
 * future routing — the organism develops semantic inertia from its own
 * cognitive history.
 *
 * Integration: transition bias is additive to proximityScore in
 * routeToBasins(), following the same pattern as trajectory buffer
 * proximity bonuses.
 *
 * See: docs/research/Statistical_Spine_LLN_Markov_Diffusion.md
 *      Correspondence 4 — Basin Manifold = Markov State Space
 */

export const TRANSITION_WEIGHT = 0.5;

const LAPLACE_ALPHA = 0.01;

class TransitionModel {
  private counts: Map<string, Map<string, number>> = new Map();
  private totalFrom: Map<string, number> = new Map();
  private _lastBasinId: string | null = null;
  private _totalTransitions = 0;

  recordTransition(basinId: string): void {
    if (this._lastBasinId && this._lastBasinId !== basinId) {
      const from = this._lastBasinId;
      if (!this.counts.has(from)) this.counts.set(from, new Map());
      const row = this.counts.get(from)!;
      row.set(basinId, (row.get(basinId) || 0) + 1);
      this.totalFrom.set(from, (this.totalFrom.get(from) || 0) + 1);
      this._totalTransitions++;
    }
    this._lastBasinId = basinId;
  }

  getLastBasinId(): string | null {
    return this._lastBasinId;
  }

  getTransitionProbability(from: string, to: string): number {
    const row = this.counts.get(from);
    if (!row) return 0;
    const total = this.totalFrom.get(from) || 0;
    if (total === 0) return 0;
    const count = row.get(to) || 0;
    return (count + LAPLACE_ALPHA) / (total + LAPLACE_ALPHA * row.size);
  }

  getTransitionBiasMap(fromBasin: string): Map<string, number> {
    const row = this.counts.get(fromBasin);
    if (!row) return new Map();
    const total = this.totalFrom.get(fromBasin) || 1;
    const smoothedTotal = total + LAPLACE_ALPHA * row.size;
    const result = new Map<string, number>();
    for (const [to, count] of row) {
      result.set(to, (count + LAPLACE_ALPHA) / smoothedTotal);
    }
    return result;
  }

  getEntropy(basinId: string): number {
    const row = this.counts.get(basinId);
    if (!row || row.size === 0) return 0;
    const total = this.totalFrom.get(basinId) || 1;
    let entropy = 0;
    for (const count of row.values()) {
      const p = count / total;
      if (p > 0) entropy -= p * Math.log2(p);
    }
    return entropy;
  }

  getStats(): {
    totalTransitions: number;
    uniqueSourceBasins: number;
    lastBasinId: string | null;
    topCorridors: Array<{ from: string; to: string; count: number; probability: number }>;
    highEntropyBasins: Array<{ basinId: string; entropy: number; outDegree: number }>;
    lowEntropyBasins: Array<{ basinId: string; entropy: number; outDegree: number }>;
  } {
    const corridors: Array<{ from: string; to: string; count: number; probability: number }> = [];
    for (const [from, row] of this.counts) {
      const total = this.totalFrom.get(from) || 1;
      for (const [to, count] of row) {
        corridors.push({ from, to, count, probability: count / total });
      }
    }
    corridors.sort((a, b) => b.count - a.count);

    const basinEntropies: Array<{ basinId: string; entropy: number; outDegree: number }> = [];
    for (const [basinId, row] of this.counts) {
      basinEntropies.push({
        basinId,
        entropy: this.getEntropy(basinId),
        outDegree: row.size,
      });
    }
    basinEntropies.sort((a, b) => b.entropy - a.entropy);

    return {
      totalTransitions: this._totalTransitions,
      uniqueSourceBasins: this.counts.size,
      lastBasinId: this._lastBasinId,
      topCorridors: corridors.slice(0, 20),
      highEntropyBasins: basinEntropies.slice(0, 20),
      lowEntropyBasins: basinEntropies.slice(-20).reverse(),
    };
  }
}

let _singleton: TransitionModel | null = null;

export function getTransitionModel(): TransitionModel {
  if (!_singleton) _singleton = new TransitionModel();
  return _singleton;
}
