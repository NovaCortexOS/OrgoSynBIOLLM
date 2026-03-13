/**
 * Global Reinforcement Store - Phase 4
 * 
 * Persists reinforcement weights across FeedbackLoop instances.
 * Ensures weights survive between API requests.
 */

export interface ReinforcementWeights {
  [babelCoordinate: string]: number;
}

class ReinforcementStore {
  private weights: ReinforcementWeights = {};
  private learningRate: number = 0.1;
  private threshold: number = 0.3;

  public get(babelCoord: string): number {
    return this.weights[babelCoord] ?? 1.0;
  }

  public set(babelCoord: string, weight: number): void {
    this.weights[babelCoord] = Math.max(0.1, Math.min(2.0, weight));
  }

  public reinforce(babelCoord: string, score: number): number {
    const current = this.get(babelCoord);
    const adjustment = (score - this.threshold) * this.learningRate;
    const newWeight = Math.max(0.1, Math.min(2.0, current + adjustment));
    this.weights[babelCoord] = newWeight;
    return newWeight;
  }

  public getAll(): ReinforcementWeights {
    return { ...this.weights };
  }

  public getStats(): { weights: ReinforcementWeights; count: number; avgWeight: number } {
    const values = Object.values(this.weights);
    const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 1.0;
    return {
      weights: { ...this.weights },
      count: values.length,
      avgWeight: avg,
    };
  }

  public clear(): void {
    this.weights = {};
  }
}

export const globalReinforcementStore = new ReinforcementStore();
