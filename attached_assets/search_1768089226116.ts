/**
 * BioLLM Evolutionary Search
 * 
 * This implements the Weight-Agnostic Neural Network search algorithm
 * adapted for our chromosome-based architecture. Instead of training
 * weights, we evolve chromosome structures.
 */

import { BioNeuron } from '../core/neuron';
import {
  mutateNeuron,
  crossoverNeurons,
  MutationRates,
  DEFAULT_MUTATION_RATES,
} from './mutations';

/**
 * Configuration for evolutionary search
 */
export interface EvolutionConfig {
  populationSize: number;        // Number of networks in population
  generations: number;           // Total generations to evolve
  tournamentSize: number;        // Tournament selection size
  eliteCount: number;            // Networks to preserve unchanged
  mutationRates: MutationRates;  // Mutation probabilities
  crossoverRate: number;         // Probability of crossover vs mutation
  
  // WANN-specific
  sharedWeightValues: number[];  // Weight values to test
  
  // Complexity penalty
  complexityWeight: number;      // How much to penalize large networks
  
  // Callbacks
  onGeneration?: (gen: number, best: EvaluationResult) => void;
  evaluateNetwork: (network: BioNeuron) => Promise<number>;
}

/**
 * Result of evaluating a network
 */
export interface EvaluationResult {
  network: BioNeuron;
  meanScore: number;      // Average across all weight values
  maxScore: number;       // Best single weight value
  minScore: number;       // Worst single weight value
  complexity: number;     // Number of connections
  adjustedFitness: number; // Score adjusted for complexity
  scores: Map<number, number>;  // Score per weight value
}

/**
 * Default configuration
 */
export const DEFAULT_CONFIG: Partial<EvolutionConfig> = {
  populationSize: 100,
  generations: 500,
  tournamentSize: 5,
  eliteCount: 5,
  mutationRates: DEFAULT_MUTATION_RATES,
  crossoverRate: 0.3,
  sharedWeightValues: [-2, -1, -0.5, 0.5, 1, 2],
  complexityWeight: 0.001,
};

/**
 * Main evolutionary search class
 */
export class EvolutionarySearch {
  private config: EvolutionConfig;
  private population: BioNeuron[];
  private generation: number;
  private bestNetwork: BioNeuron | null;
  private bestFitness: number;
  
  constructor(config: EvolutionConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config } as EvolutionConfig;
    this.population = [];
    this.generation = 0;
    this.bestNetwork = null;
    this.bestFitness = -Infinity;
  }
  
  /**
   * Initialize population with minimal networks
   */
  public initializePopulation(): void {
    this.population = [];
    
    for (let i = 0; i < this.config.populationSize; i++) {
      const neuron = new BioNeuron(`neuron_${String(i).padStart(4, '0')}`, 0);
      this.population.push(neuron);
    }
    
    console.log(`Initialized population of ${this.population.length} neurons`);
  }
  
  /**
   * Run the full evolutionary search
   */
  public async run(): Promise<BioNeuron> {
    this.initializePopulation();
    
    for (this.generation = 0; this.generation < this.config.generations; this.generation++) {
      // 1. Evaluate all networks
      const evaluations = await this.evaluatePopulation();
      
      // 2. Sort by adjusted fitness (Pareto-style ranking)
      evaluations.sort((a, b) => b.adjustedFitness - a.adjustedFitness);
      
      // 3. Update best
      if (evaluations[0].adjustedFitness > this.bestFitness) {
        this.bestFitness = evaluations[0].adjustedFitness;
        this.bestNetwork = evaluations[0].network;
      }
      
      // 4. Callback
      if (this.config.onGeneration) {
        this.config.onGeneration(this.generation, evaluations[0]);
      }
      
      // 5. Log progress
      console.log(
        `Gen ${this.generation}: ` +
        `Best=${evaluations[0].meanScore.toFixed(3)} ` +
        `Max=${evaluations[0].maxScore.toFixed(3)} ` +
        `Complexity=${evaluations[0].complexity} ` +
        `Genes=${evaluations[0].network.countGenes()}`
      );
      
      // 6. Create next generation
      this.population = this.createNextGeneration(evaluations);
    }
    
    return this.bestNetwork!;
  }
  
  /**
   * Evaluate entire population
   */
  private async evaluatePopulation(): Promise<EvaluationResult[]> {
    const results: EvaluationResult[] = [];
    
    for (const network of this.population) {
      const result = await this.evaluateNetwork(network);
      results.push(result);
    }
    
    return results;
  }
  
  /**
   * Evaluate a single network with multiple shared weight values
   */
  private async evaluateNetwork(network: BioNeuron): Promise<EvaluationResult> {
    const scores = new Map<number, number>();
    
    // Test with each shared weight value (WANN method)
    for (const weight of this.config.sharedWeightValues) {
      network.setSharedWeight(weight);
      const score = await this.config.evaluateNetwork(network);
      scores.set(weight, score);
    }
    
    // Calculate statistics
    const scoreValues = Array.from(scores.values());
    const meanScore = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;
    const maxScore = Math.max(...scoreValues);
    const minScore = Math.min(...scoreValues);
    const complexity = network.countConnections();
    
    // Adjusted fitness: balance performance and complexity
    const adjustedFitness = meanScore - this.config.complexityWeight * complexity;
    
    // Update network metadata
    network.metadata.fitness = meanScore;
    network.metadata.totalConnections = complexity;
    
    return {
      network,
      meanScore,
      maxScore,
      minScore,
      complexity,
      adjustedFitness,
      scores,
    };
  }
  
  /**
   * Create next generation via selection and variation
   */
  private createNextGeneration(evaluations: EvaluationResult[]): BioNeuron[] {
    const nextGen: BioNeuron[] = [];
    
    // 1. Elitism: keep top networks unchanged
    for (let i = 0; i < this.config.eliteCount && i < evaluations.length; i++) {
      nextGen.push(evaluations[i].network);
    }
    
    // 2. Fill rest of population
    while (nextGen.length < this.config.populationSize) {
      if (Math.random() < this.config.crossoverRate) {
        // Crossover
        const parent1 = this.tournamentSelect(evaluations);
        const parent2 = this.tournamentSelect(evaluations);
        
        const childId = `neuron_${String(nextGen.length).padStart(4, '0')}_g${this.generation + 1}`;
        const child = crossoverNeurons(parent1, parent2, childId, this.generation + 1);
        
        // Also apply some mutations
        mutateNeuron(child, this.config.mutationRates, this.generation + 1);
        
        nextGen.push(child);
      } else {
        // Mutation only
        const parent = this.tournamentSelect(evaluations);
        const childId = `neuron_${String(nextGen.length).padStart(4, '0')}_g${this.generation + 1}`;
        const child = parent.clone(childId);
        
        mutateNeuron(child, this.config.mutationRates, this.generation + 1);
        
        nextGen.push(child);
      }
    }
    
    return nextGen;
  }
  
  /**
   * Tournament selection: pick best from random subset
   */
  private tournamentSelect(evaluations: EvaluationResult[]): BioNeuron {
    let best: EvaluationResult | null = null;
    
    for (let i = 0; i < this.config.tournamentSize; i++) {
      const candidate = evaluations[Math.floor(Math.random() * evaluations.length)];
      
      if (!best || candidate.adjustedFitness > best.adjustedFitness) {
        best = candidate;
      }
    }
    
    return best!.network;
  }
  
  /**
   * Get current best network
   */
  public getBest(): BioNeuron | null {
    return this.bestNetwork;
  }
  
  /**
   * Get current generation
   */
  public getGeneration(): number {
    return this.generation;
  }
}

/**
 * Multi-objective Pareto ranking
 * Rank networks considering both performance and complexity
 */
export function paretoRank(evaluations: EvaluationResult[]): EvaluationResult[] {
  // For each network, count how many others dominate it
  const dominated = new Map<BioNeuron, number>();
  
  for (const eval1 of evaluations) {
    dominated.set(eval1.network, 0);
    
    for (const eval2 of evaluations) {
      if (eval1 === eval2) continue;
      
      // eval2 dominates eval1 if better on all objectives
      const betterPerf = eval2.meanScore > eval1.meanScore;
      const betterComplex = eval2.complexity < eval1.complexity;
      
      if (betterPerf && betterComplex) {
        dominated.set(eval1.network, dominated.get(eval1.network)! + 1);
      }
    }
  }
  
  // Sort by domination count (fewer = better)
  return evaluations.sort((a, b) => {
    const domA = dominated.get(a.network)!;
    const domB = dominated.get(b.network)!;
    
    if (domA !== domB) return domA - domB;
    
    // Tie-breaker: prefer higher performance
    return b.meanScore - a.meanScore;
  });
}

/**
 * Find optimal shared weight for a network
 */
export async function findOptimalWeight(
  network: BioNeuron,
  evaluate: (n: BioNeuron) => Promise<number>,
  range: [number, number] = [-2, 2],
  steps: number = 100
): Promise<{ weight: number; score: number }> {
  let bestWeight = 0;
  let bestScore = -Infinity;
  
  const stepSize = (range[1] - range[0]) / steps;
  
  for (let w = range[0]; w <= range[1]; w += stepSize) {
    network.setSharedWeight(w);
    const score = await evaluate(network);
    
    if (score > bestScore) {
      bestScore = score;
      bestWeight = w;
    }
  }
  
  return { weight: bestWeight, score: bestScore };
}

/**
 * Quick evaluation for simple tasks
 */
export function createSimpleEvaluator(
  inputSize: number,
  outputSize: number,
  testCases: Array<{ input: number[]; expectedOutput: number[] }>
): (network: BioNeuron) => Promise<number> {
  return async (network: BioNeuron): Promise<number> => {
    let totalError = 0;
    
    for (const { input, expectedOutput } of testCases) {
      const inputArray = new Float32Array(input);
      const output = network.forward(inputArray);
      
      // Calculate error
      for (let i = 0; i < expectedOutput.length; i++) {
        const error = Math.abs((output[i] || 0) - expectedOutput[i]);
        totalError += error;
      }
    }
    
    // Return negative error (higher is better)
    return -totalError / testCases.length;
  };
}
