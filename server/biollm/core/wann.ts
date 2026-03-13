/**
 * Weight Agnostic Neural Network (WANN) Implementation
 * 
 * Based on "Weight Agnostic Neural Networks" (Gaier & Ha, NeurIPS 2019)
 * 
 * Key Principles:
 * 1. ALL connections share a SINGLE weight value
 * 2. Network topology encodes the solution, not weights
 * 3. Networks are evaluated across a RANGE of shared weight values
 * 4. Good architectures perform well across many weight values
 */

/**
 * The set of shared weight values to test during evaluation
 * From the paper: networks should perform well across this range
 */
export const WANN_WEIGHT_VALUES = [-2.0, -1.0, -0.5, 0.5, 1.0, 2.0];

/**
 * Lighter sweep for faster evaluation
 */
export const WANN_WEIGHT_VALUES_FAST = [-1.0, 0.5, 1.0, 2.0];

/**
 * Global shared weight controller
 * All connections in the network use this single value
 */
export class WANNController {
  private static instance: WANNController;
  private currentWeight: number = 1.0;
  private evaluationMode: boolean = false;
  
  private constructor() {}
  
  public static getInstance(): WANNController {
    if (!WANNController.instance) {
      WANNController.instance = new WANNController();
    }
    return WANNController.instance;
  }
  
  /**
   * Get the current shared weight for all connections
   */
  public getSharedWeight(): number {
    return this.currentWeight;
  }
  
  /**
   * Set the shared weight (used during evaluation sweeps)
   */
  public setSharedWeight(weight: number): void {
    this.currentWeight = weight;
  }
  
  /**
   * Enter evaluation mode (sweep over weight values)
   */
  public startEvaluation(): void {
    this.evaluationMode = true;
  }
  
  /**
   * Exit evaluation mode
   */
  public endEvaluation(): void {
    this.evaluationMode = false;
  }
  
  /**
   * Check if in evaluation mode
   */
  public isEvaluating(): boolean {
    return this.evaluationMode;
  }
}

/**
 * Result from evaluating a network at a single shared weight value
 */
export interface WANNEvalResult {
  sharedWeight: number;
  output: Float32Array;
  score: number;
}

/**
 * Result from evaluating a network across all shared weight values
 */
export interface WANNSweepResult {
  results: WANNEvalResult[];
  meanScore: number;
  maxScore: number;
  minScore: number;
  variance: number;
  robustness: number; // How consistent is performance across weights
  bestWeight: number;
}

/**
 * Evaluate a network's performance across the WANN weight sweep
 * Returns aggregated metrics showing how weight-agnostic the architecture is
 */
export function evaluateWANNSweep(
  forwardFn: (input: Float32Array, sharedWeight: number) => Float32Array,
  scoreFn: (output: Float32Array) => number,
  input: Float32Array,
  weightValues: number[] = WANN_WEIGHT_VALUES
): WANNSweepResult {
  const controller = WANNController.getInstance();
  controller.startEvaluation();
  
  const results: WANNEvalResult[] = [];
  
  for (const weight of weightValues) {
    controller.setSharedWeight(weight);
    const output = forwardFn(input, weight);
    const score = scoreFn(output);
    results.push({ sharedWeight: weight, output, score });
  }
  
  controller.endEvaluation();
  
  // Compute statistics
  const scores = results.map(r => r.score);
  const meanScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - meanScore, 2), 0) / scores.length;
  
  // Robustness: how consistent is the network across weight values
  // 1.0 = perfectly consistent, 0.0 = highly variable
  const robustness = Math.max(0, 1 - Math.sqrt(variance) / (maxScore - minScore + 0.001));
  
  // Best weight is the one that achieved highest score
  const bestResult = results.reduce((best, r) => r.score > best.score ? r : best);
  
  return {
    results,
    meanScore,
    maxScore,
    minScore,
    variance,
    robustness,
    bestWeight: bestResult.sharedWeight,
  };
}

/**
 * WANN fitness function for evolutionary search
 * From the paper: fitness = mean_performance + log(weight_agnostic_bonus)
 */
export function wannFitness(sweepResult: WANNSweepResult, complexityPenalty: number = 0): number {
  // Primary: mean performance across weight values
  const meanPerformance = sweepResult.meanScore;
  
  // Bonus: being weight-agnostic (performing well across all weights)
  const robustnessBonus = sweepResult.robustness * 0.2;
  
  // Penalty: network complexity (fewer connections = better)
  const complexity = complexityPenalty * 0.1;
  
  return meanPerformance + robustnessBonus - complexity;
}

// Export singleton
export const wannController = WANNController.getInstance();
