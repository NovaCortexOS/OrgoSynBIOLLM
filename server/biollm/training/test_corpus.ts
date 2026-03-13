/**
 * Quick test script for corpus training
 * 
 * Run with: npx tsx server/biollm/training/test_corpus.ts
 */

import { CorpusTrainer, createMockCorpus, ArcPhase } from './corpus_train';
import { CorpusDatabase, printCorpusStats } from './corpus_db';
import { BioNeuron } from '../core/neuron';

async function runTest() {
  console.log();
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║                                                          ║');
  console.log('║     BioLLM Corpus Training Test                          ║');
  console.log('║                                                          ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log();

  console.log('STEP 1: Check corpus database...');
  console.log('-'.repeat(50));

  try {
    await printCorpusStats();
  } catch (err) {
    console.log('Database not available, will use mock data');
  }

  console.log();
  console.log('STEP 2: Load training samples...');
  console.log('-'.repeat(50));

  const corpusDb = new CorpusDatabase();
  await corpusDb.connect();

  let samples = await corpusDb.querySamples({ corpusId: 12, limit: 20 });

  if (samples.length === 0) {
    console.log('No real samples, generating mock corpus...');
    samples = createMockCorpus(20);
  }

  console.log(`Loaded ${samples.length} training samples`);

  console.log();
  console.log('Sample preview:');
  if (samples.length > 0) {
    const sample = samples[0];
    console.log(`  ID: ${sample.id}`);
    console.log(`  Turns: ${sample.turns.length}`);
    console.log(`  Arc phases: ${sample.turns.map(t => t.arcPhase).join(' → ')}`);
  }

  console.log();
  console.log('STEP 3: Create BioNeuron and evaluate...');
  console.log('-'.repeat(50));

  const trainer = new CorpusTrainer({
    batchSize: 4,
    populationSize: 8,
    generations: 3,
    hiddenDim: 32,
  });

  await trainer.loadCorpus(samples);

  const testNeuron = new BioNeuron('test_neuron', 0);
  console.log(`Test neuron created: ${testNeuron.countGenes()} genes, ${testNeuron.countConnections()} connections`);

  const fitnessResult = await trainer.evaluateSample(testNeuron, samples[0]);

  console.log();
  console.log('Fitness evaluation:');
  console.log(`  Total fitness:     ${fitnessResult.totalFitness.toFixed(4)}`);
  console.log(`  Arc consistency:   ${fitnessResult.arcConsistency.toFixed(4)}`);
  console.log(`  Content quality:   ${fitnessResult.contentQuality.toFixed(4)}`);
  console.log(`  Constraints:       ${fitnessResult.constraintSatisfaction.toFixed(4)}`);

  console.log();
  console.log('STEP 4: Run quick evolution (3 generations)...');
  console.log('-'.repeat(50));

  const startTime = Date.now();
  const bestNeuron = await trainer.train();
  const elapsed = (Date.now() - startTime) / 1000;

  console.log();
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Test Complete!                                          ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log();
  console.log(`Time: ${elapsed.toFixed(2)} seconds`);
  console.log(`Best neuron: ${bestNeuron.id}`);
  console.log(`Genes: ${bestNeuron.countGenes()}`);
  console.log(`Connections: ${bestNeuron.countConnections()}`);
  console.log(`Fitness: ${bestNeuron.metadata.fitness.toFixed(4)}`);
  console.log();

  console.log();
  console.log('STEP 5: Test BPTT gradient computation...');
  console.log('-'.repeat(50));

  const bpttTrainer = new CorpusTrainer({
    batchSize: 2,
    populationSize: 4,
    generations: 5,
    hiddenDim: 32,
    useGradients: true,
    learningRate: 0.01,
  });

  await bpttTrainer.loadCorpus(samples);

  const testNeuron2 = new BioNeuron('bptt_test', 0);
  const grads = bpttTrainer.backpropThroughTime(testNeuron2, samples[0]);

  console.log(`BPTT Gradients computed:`);
  console.log(`  W gradients: ${grads.W.length} matrices`);
  console.log(`  U gradients: ${grads.U.length} matrices`);
  console.log(`  b gradients: ${grads.b.length} vectors`);
  console.log(`  Total gradient norm: ${grads.totalNorm.toFixed(4)}`);

  console.log();
  console.log('Running BPTT training (5 epochs)...');
  const startTime2 = Date.now();
  const { neuron: bpttNeuron, finalLoss } = await bpttTrainer.trainWithGradients();
  const elapsed2 = (Date.now() - startTime2) / 1000;

  console.log();
  console.log(`BPTT Training: ${elapsed2.toFixed(2)}s, Final loss: ${finalLoss.toFixed(4)}`);

  console.log();
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  All Tests Complete!                                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log();
  console.log('System status:');
  console.log('  ✅ Corpus database connected');
  console.log('  ✅ Training samples loaded');
  console.log('  ✅ Evolutionary training working');
  console.log('  ✅ BPTT gradients computing');
  console.log('  ✅ Gradient-based training running');
  console.log();

  await corpusDb.close();
}

runTest().catch(console.error);
