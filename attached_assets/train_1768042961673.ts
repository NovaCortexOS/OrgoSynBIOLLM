/**
 * BioLLM Training Script
 * 
 * This script demonstrates training a BioLLM using evolutionary search.
 * Instead of gradient descent, we evolve chromosome structures to find
 * architectures that perform well with any shared weight value.
 */

import { BioNeuron } from './core/neuron';
import {
  EvolutionarySearch,
  EvolutionConfig,
  EvaluationResult,
  findOptimalWeight,
} from './evolution/search';
import { DEFAULT_MUTATION_RATES } from './evolution/mutations';
import * as fs from 'fs';

/**
 * Example Task: XOR function
 * 
 * A classic test for neural networks. WANNs have been shown
 * to solve this without weight training.
 */
const XOR_TASK = {
  name: 'XOR',
  testCases: [
    { input: [0, 0], expectedOutput: [0] },
    { input: [0, 1], expectedOutput: [1] },
    { input: [1, 0], expectedOutput: [1] },
    { input: [1, 1], expectedOutput: [0] },
  ],
};

/**
 * Example Task: Cart-Pole Balance (simplified)
 * 
 * Given cart position, velocity, pole angle, pole velocity,
 * output force direction to balance the pole.
 */
const CART_POLE_TASK = {
  name: 'CartPole',
  testCases: [
    // Pole falling right, push right to center it
    { input: [0, 0, 0.1, 0.5], expectedOutput: [1] },
    // Pole falling left, push left
    { input: [0, 0, -0.1, -0.5], expectedOutput: [-1] },
    // Pole balanced, don't push
    { input: [0, 0, 0, 0], expectedOutput: [0] },
    // Cart on right, pole balanced, push left
    { input: [1, 0.5, 0, 0], expectedOutput: [-1] },
    // Cart on left, pole balanced, push right
    { input: [-1, -0.5, 0, 0], expectedOutput: [1] },
  ],
};

/**
 * Example Task: Pattern completion
 * 
 * Simple sequence prediction task.
 */
const PATTERN_TASK = {
  name: 'Pattern',
  testCases: [
    { input: [1, 2, 3], expectedOutput: [4] },
    { input: [2, 4, 6], expectedOutput: [8] },
    { input: [1, 1, 2], expectedOutput: [3] },  // Fibonacci-like
    { input: [0, 1, 1], expectedOutput: [2] },
  ],
};

/**
 * Evaluate a neuron on a task
 */
function createEvaluator(
  testCases: Array<{ input: number[]; expectedOutput: number[] }>
): (network: BioNeuron) => Promise<number> {
  return async (network: BioNeuron): Promise<number> => {
    let totalScore = 0;
    
    for (const { input, expectedOutput } of testCases) {
      // Pad input to match expected size
      const paddedInput = new Float32Array(Math.max(input.length, 8));
      for (let i = 0; i < input.length; i++) {
        paddedInput[i] = input[i];
      }
      
      // Forward pass
      const output = network.forward(paddedInput);
      
      // Calculate score (negative MSE)
      for (let i = 0; i < expectedOutput.length; i++) {
        const error = (output[i] || 0) - expectedOutput[i];
        totalScore -= error * error;
      }
    }
    
    return totalScore / testCases.length;
  };
}

/**
 * Training configuration
 */
const TRAINING_CONFIG: Partial<EvolutionConfig> = {
  populationSize: 50,
  generations: 100,
  tournamentSize: 4,
  eliteCount: 3,
  crossoverRate: 0.3,
  complexityWeight: 0.0001,
  sharedWeightValues: [-2, -1, -0.5, 0.5, 1, 2],
  mutationRates: {
    ...DEFAULT_MUTATION_RATES,
    addGene: 0.4,      // Increase exploration
    modifyGene: 0.5,
  },
};

/**
 * Main training function
 */
async function train(taskName: string = 'XOR'): Promise<void> {
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  BioLLM Training: Evolutionary Architecture Search        ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  
  // Select task
  let task;
  switch (taskName.toLowerCase()) {
    case 'xor':
      task = XOR_TASK;
      break;
    case 'cartpole':
      task = CART_POLE_TASK;
      break;
    case 'pattern':
      task = PATTERN_TASK;
      break;
    default:
      task = XOR_TASK;
  }
  
  console.log(`Task: ${task.name}`);
  console.log(`Test cases: ${task.testCases.length}`);
  console.log();
  
  // Create evaluator
  const evaluator = createEvaluator(task.testCases);
  
  // Create search instance
  const config: EvolutionConfig = {
    ...TRAINING_CONFIG,
    evaluateNetwork: evaluator,
    onGeneration: (gen: number, best: EvaluationResult) => {
      // Progress indicator
      if (gen % 10 === 0 || gen === TRAINING_CONFIG.generations! - 1) {
        const bar = '█'.repeat(Math.floor((gen / TRAINING_CONFIG.generations!) * 30));
        const empty = '░'.repeat(30 - bar.length);
        console.log(
          `[${bar}${empty}] Gen ${gen.toString().padStart(3)}: ` +
          `Score=${best.meanScore.toFixed(4).padStart(8)} ` +
          `Genes=${best.network.countGenes().toString().padStart(3)}`
        );
      }
    },
  } as EvolutionConfig;
  
  const search = new EvolutionarySearch(config);
  
  console.log('Starting evolution...');
  console.log('-'.repeat(60));
  
  const startTime = Date.now();
  const best = await search.run();
  const elapsed = (Date.now() - startTime) / 1000;
  
  console.log('-'.repeat(60));
  console.log();
  
  // Results
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  Evolution Complete!                                      ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log(`Time elapsed: ${elapsed.toFixed(2)} seconds`);
  console.log(`Generations: ${config.generations}`);
  console.log(`Best network: ${best.id}`);
  console.log(`Total genes: ${best.countGenes()}`);
  console.log(`Total connections: ${best.countConnections()}`);
  console.log(`Final fitness: ${best.metadata.fitness.toFixed(6)}`);
  console.log();
  
  // Find optimal shared weight
  console.log('Finding optimal shared weight...');
  const optimal = await findOptimalWeight(best, evaluator, [-3, 3], 200);
  console.log(`Optimal weight: ${optimal.weight.toFixed(4)}`);
  console.log(`Optimal score: ${optimal.score.toFixed(6)}`);
  console.log();
  
  // Test the network
  console.log('Testing on all cases:');
  console.log('-'.repeat(40));
  
  best.setSharedWeight(optimal.weight);
  
  for (const { input, expectedOutput } of task.testCases) {
    const paddedInput = new Float32Array(Math.max(input.length, 8));
    for (let i = 0; i < input.length; i++) {
      paddedInput[i] = input[i];
    }
    
    const output = best.forward(paddedInput);
    const predicted = output[0] || 0;
    const expected = expectedOutput[0];
    const correct = Math.abs(predicted - expected) < 0.5;
    
    console.log(
      `Input: [${input.join(', ')}] → ` +
      `Expected: ${expected.toFixed(2)}, ` +
      `Got: ${predicted.toFixed(2)} ` +
      `${correct ? '✓' : '✗'}`
    );
  }
  
  console.log();
  
  // Save best network
  const outputDir = './trained_neurons';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  await best.saveToDirectory(outputDir);
  console.log(`Best network saved to: ${outputDir}/${best.id}/`);
  console.log('(23 chromosome files + metadata)');
  console.log();
  
  // Summary statistics
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  Key Insight: Architecture > Weights                      ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log('This network performs the task using:');
  console.log(`  • ${best.countGenes()} genes across 23 chromosomes`);
  console.log(`  • A SINGLE shared weight value: ${optimal.weight.toFixed(4)}`);
  console.log('  • NO gradient descent training');
  console.log();
  console.log('The solution is encoded in the TOPOLOGY (gene/chromosome');
  console.log('structure), not in learned weight values.');
  console.log();
}

/**
 * Run multiple experiments
 */
async function runExperiments(): Promise<void> {
  const tasks = ['XOR', 'Pattern'];
  
  for (const task of tasks) {
    console.log('\n' + '='.repeat(60) + '\n');
    await train(task);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const task = args[0] || 'XOR';

// Run training
train(task).catch(console.error);
