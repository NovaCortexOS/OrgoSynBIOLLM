#!/usr/bin/env npx ts-node
/**
 * BioLLM Corpus Training Runner
 * 
 * This script:
 * 1. Loads training samples from the corpus database
 * 2. Runs evolutionary training with arc-phase fitness evaluation
 * 3. Saves the best evolved neuron
 * 
 * Usage:
 *   npx ts-node run_corpus_training.ts [options]
 * 
 * Options:
 *   --generations N    Number of generations (default: 50)
 *   --population N     Population size (default: 32)
 *   --batch N          Batch size for evaluation (default: 8)
 *   --corpus N         Corpus ID to use (default: 12 = math corpus)
 */

import { CorpusTrainer, createMockCorpus, ArcPhase } from './corpus_train';
import { CorpusDatabase, printCorpusStats } from './corpus_db';
import { BioNeuron } from '../core/neuron';
import * as fs from 'fs';

/**
 * Parse command line arguments
 */
function parseArgs(): Record<string, any> {
  const args: Record<string, any> = {
    generations: 50,
    population: 32,
    batch: 8,
    corpus: 12,
    output: './trained_neurons',
    mock: false,  // Use mock data (no database)
  };
  
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--generations' && argv[i + 1]) {
      args.generations = parseInt(argv[++i]);
    } else if (arg === '--population' && argv[i + 1]) {
      args.population = parseInt(argv[++i]);
    } else if (arg === '--batch' && argv[i + 1]) {
      args.batch = parseInt(argv[++i]);
    } else if (arg === '--corpus' && argv[i + 1]) {
      args.corpus = parseInt(argv[++i]);
    } else if (arg === '--output' && argv[i + 1]) {
      args.output = argv[++i];
    } else if (arg === '--mock') {
      args.mock = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }
  
  return args;
}

function printHelp(): void {
  console.log(`
BioLLM Corpus Training

Usage:
  npx ts-node run_corpus_training.ts [options]

Options:
  --generations N    Number of generations (default: 50)
  --population N     Population size (default: 32)
  --batch N          Batch size for evaluation (default: 8)
  --corpus N         Corpus ID to use (default: 12)
  --output DIR       Output directory for trained neurons
  --mock             Use mock data instead of database
  --help, -h         Show this help message

Examples:
  # Quick test with mock data
  npx ts-node run_corpus_training.ts --mock --generations 10

  # Full training on math corpus
  npx ts-node run_corpus_training.ts --corpus 12 --generations 100

  # Custom configuration
  npx ts-node run_corpus_training.ts --population 64 --batch 16 --generations 200
  `);
}

/**
 * Main training function
 */
async function main(): Promise<void> {
  const args = parseArgs();
  
  console.log();
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║                                                          ║');
  console.log('║    ██████╗ ██╗ ██████╗ ██╗     ██╗     ███╗   ███╗      ║');
  console.log('║    ██╔══██╗██║██╔═══██╗██║     ██║     ████╗ ████║      ║');
  console.log('║    ██████╔╝██║██║   ██║██║     ██║     ██╔████╔██║      ║');
  console.log('║    ██╔══██╗██║██║   ██║██║     ██║     ██║╚██╔╝██║      ║');
  console.log('║    ██████╔╝██║╚██████╔╝███████╗███████╗██║ ╚═╝ ██║      ║');
  console.log('║    ╚═════╝ ╚═╝ ╚═════╝ ╚══════╝╚══════╝╚═╝     ╚═╝      ║');
  console.log('║                                                          ║');
  console.log('║         Corpus-Based Evolutionary Training               ║');
  console.log('║                                                          ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  
  // Print configuration
  console.log('Configuration:');
  console.log(`  Generations:  ${args.generations}`);
  console.log(`  Population:   ${args.population}`);
  console.log(`  Batch size:   ${args.batch}`);
  console.log(`  Corpus ID:    ${args.corpus}`);
  console.log(`  Output:       ${args.output}`);
  console.log(`  Mock mode:    ${args.mock}`);
  console.log();
  
  // Show corpus stats
  if (!args.mock) {
    console.log('Connecting to corpus database...');
    await printCorpusStats();
    console.log();
  }
  
  // Load training samples
  let samples;
  if (args.mock) {
    console.log('Generating mock training samples...');
    samples = createMockCorpus(100);
  } else {
    console.log(`Loading samples from corpus ${args.corpus}...`);
    const db = new CorpusDatabase();
    await db.connect();
    samples = await db.querySamples({
      corpusId: args.corpus,
      limit: 200,
    });
    await db.close();
  }
  
  console.log(`Loaded ${samples.length} training samples`);
  console.log();
  
  // Create trainer
  const trainer = new CorpusTrainer({
    batchSize: args.batch,
    populationSize: args.population,
    generations: args.generations,
    hiddenDim: 64,
    arcWeight: 0.3,
    contentWeight: 0.5,
    constraintWeight: 0.2,
    onEpochComplete: (epoch, fitness) => {
      // Could add logging here
    },
  });
  
  // Load corpus
  await trainer.loadCorpus(samples);
  
  // Start training
  const startTime = Date.now();
  console.log('Starting evolutionary training...');
  console.log('=' .repeat(60));
  
  const best = await trainer.train();
  
  const elapsed = (Date.now() - startTime) / 1000;
  console.log('=' .repeat(60));
  console.log();
  
  // Results
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  Training Complete!                                     ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log(`Time elapsed:     ${elapsed.toFixed(2)} seconds`);
  console.log(`Best fitness:     ${best.metadata.fitness.toFixed(6)}`);
  console.log(`Total genes:      ${best.countGenes()}`);
  console.log(`Total connections: ${best.countConnections()}`);
  console.log();
  
  // Save best network
  if (!fs.existsSync(args.output)) {
    fs.mkdirSync(args.output, { recursive: true });
  }
  
  await best.saveToDirectory(args.output);
  console.log(`Best neuron saved to: ${args.output}/${best.id}/`);
  console.log();
  
  // Evaluate on a fresh sample
  console.log('Final evaluation on new samples:');
  console.log('-'.repeat(40));
  
  const testSamples = args.mock ? createMockCorpus(5) : samples.slice(0, 5);
  for (const sample of testSamples) {
    const result = await trainer.evaluateSample(best, sample);
    console.log(
      `Sample ${sample.id}: ` +
      `Fitness=${result.totalFitness.toFixed(4)} ` +
      `Arc=${result.arcConsistency.toFixed(2)} ` +
      `Content=${result.contentQuality.toFixed(2)}`
    );
  }
  
  console.log();
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  Next Steps:                                            ║');
  console.log('║  1. Connect real database for full corpus access        ║');
  console.log('║  2. Add gradient-based updates (BPTT)                   ║');
  console.log('║  3. Implement homolog consistency checks                ║');
  console.log('║  4. Run longer training with full corpus                ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
}

// Run
main().catch((err) => {
  console.error('Training failed:', err);
  process.exit(1);
});
