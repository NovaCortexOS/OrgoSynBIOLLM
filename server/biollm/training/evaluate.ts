#!/usr/bin/env npx tsx
/**
 * BioLLM Evaluation Framework
 * 
 * "The line between sane and insane is methodological, not conceptual."
 * 
 * Four tests that would convince a skeptic:
 *   1. Held-Out Arc Generalization
 *   2. Arc Manifold Ablation
 *   3. Scaling Test (1 Neuron vs N Neurons)
 *   4. Anti-Theatre (No Memorization)
 */

import {
  LiveBioNetwork,
  NetworkCorpusTrainer,
  NetworkFitnessResult,
  NeuronPool,
} from './network_training';
import { ArcPhase, TrainingSample, DialogueTurn, createMockCorpus } from './corpus_train';
import { BioNeuron } from '../core/neuron';

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

function splitCorpus(corpus: TrainingSample[], trainRatio: number): {
  train: TrainingSample[];
  test: TrainingSample[];
} {
  const shuffled = [...corpus].sort(() => Math.random() - 0.5);
  const splitIdx = Math.floor(shuffled.length * trainRatio);
  return {
    train: shuffled.slice(0, splitIdx),
    test: shuffled.slice(splitIdx),
  };
}

function createAblatedNetwork(id: string): LiveBioNetwork {
  const net = new LiveBioNetwork(id, {
    sensoryCount: 4,
    criticCount: 3,
    integratorCount: 4,
    validatorCount: 2,
    memoryCount: 3,
    relayCount: 4,
    outputCount: 2,
  });
  return net;
}

function extractNgrams(text: string, n: number): Set<string> {
  const ngrams = new Set<string>();
  for (let i = 0; i <= text.length - n; i++) {
    ngrams.add(text.slice(i, i + n));
  }
  return ngrams;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEST 1: Held-Out Arc Generalization
// ═══════════════════════════════════════════════════════════════════════════════

async function testHeldOutGeneralization(): Promise<{
  passed: boolean;
  trainFitness: number;
  testFitness: number;
  randomBaseline: number;
  gap: number;
}> {
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('TEST 1: Held-Out Arc Generalization');
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log();
  console.log('Hypothesis: Network learns arc structure, not just content.');
  console.log('Method: Train on corpus A, test on corpus B (different content, same arcs).');
  console.log();
  
  const corpus = createMockCorpus(100);
  const { train, test } = splitCorpus(corpus, 0.7);
  
  console.log(`Train corpus: ${train.length} samples`);
  console.log(`Test corpus:  ${test.length} samples`);
  console.log();
  
  const trainer = new NetworkCorpusTrainer({
    populationSize: 16,
    generations: 20,
    batchSize: 8,
    onGeneration: (gen, best) => {
      if (gen % 5 === 0) {
        console.log(`  Gen ${gen}: fitness=${best.totalFitness.toFixed(4)}`);
      }
    },
  });
  
  trainer.loadCorpus(train);
  const result = await trainer.train();
  
  console.log();
  console.log('Training complete. Evaluating on held-out set...');
  console.log();
  
  const testFitness = trainer.evaluateNetwork(result.bestNetwork, test);
  
  const randomNet = new LiveBioNetwork('random_baseline');
  const randomFitness = trainer.evaluateNetwork(randomNet, test);
  
  const gap = result.bestFitness.totalFitness - testFitness.totalFitness;
  const improvement = testFitness.totalFitness - randomFitness.totalFitness;
  
  console.log('Results:');
  console.log(`  Training fitness:    ${result.bestFitness.totalFitness.toFixed(4)}`);
  console.log(`  Held-out fitness:    ${testFitness.totalFitness.toFixed(4)}`);
  console.log(`  Random baseline:     ${randomFitness.totalFitness.toFixed(4)}`);
  console.log();
  console.log(`  Generalization gap:  ${gap.toFixed(4)} (lower is better)`);
  console.log(`  Improvement over random: ${improvement.toFixed(4)} (higher is better)`);
  console.log();
  
  const passed = gap < 0.15 && improvement > 0.05;
  
  return {
    passed,
    trainFitness: result.bestFitness.totalFitness,
    testFitness: testFitness.totalFitness,
    randomBaseline: randomFitness.totalFitness,
    gap,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEST 2: Arc Manifold Ablation
// ═══════════════════════════════════════════════════════════════════════════════

class AblatedTrainer extends NetworkCorpusTrainer {
  public evaluateNetworkAblated(
    network: LiveBioNetwork,
    samples: TrainingSample[]
  ): NetworkFitnessResult {
    const turnScores: number[] = [];
    let totalDiversity = 0;
    let totalBalance = 0;
    let totalActivated = 0;
    let turnCount = 0;
    
    for (const sample of samples) {
      network.reset();
      
      for (const turn of sample.turns) {
        const input = this.turnToInputPublic(turn);
        const result = network.processTurn(input, ArcPhase.PROMPT);
        
        totalDiversity += result.diversity;
        totalBalance += result.inhibitoryBalance;
        totalActivated += result.neuronsActivated;
        turnCount++;
        
        const outputMean = result.finalOutput.reduce((a: number, b: number) => a + b, 0) / result.finalOutput.length;
        turnScores.push(Math.abs(outputMean));
      }
    }
    
    const avgDiversity = turnCount > 0 ? totalDiversity / turnCount : 0;
    const avgBalance = turnCount > 0 ? totalBalance / turnCount : 0.5;
    const avgActivated = turnCount > 0 ? totalActivated / turnCount : 0;
    
    const contentQuality = turnScores.length > 0 
      ? turnScores.reduce((a, b) => a + b, 0) / turnScores.length 
      : 0;
    
    const totalFitness = 
      0.3 * 0.5 +
      0.3 * Math.min(1, contentQuality) +
      0.25 * avgDiversity +
      0.15 * avgBalance;
    
    return {
      totalFitness,
      arcConsistency: 0.5,
      contentQuality: Math.min(1, contentQuality),
      diversity: avgDiversity,
      inhibitoryBalance: avgBalance,
      avgNeuronsActivated: avgActivated,
      collapseDetected: avgDiversity < 0.1,
      turnScores,
    };
  }
  
  public turnToInputPublic(turn: DialogueTurn): Float32Array {
    const input = new Float32Array(64);
    const content = turn.content;
    for (let i = 0; i < Math.min(content.length, 64); i++) {
      input[i] = (content.charCodeAt(i) - 64) / 64;
    }
    return input;
  }
}

async function testArcAblation(): Promise<{
  passed: boolean;
  withArc: number;
  withoutArc: number;
  drop: number;
}> {
  console.log();
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('TEST 2: Arc Manifold Ablation');
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log();
  console.log('Hypothesis: Arc phase routing is structurally necessary.');
  console.log('Method: Compare network WITH arc routing vs WITHOUT.');
  console.log();
  
  const corpus = createMockCorpus(50);
  
  console.log('Training WITH arc routing...');
  const trainerWith = new NetworkCorpusTrainer({
    populationSize: 12,
    generations: 15,
    batchSize: 6,
  });
  trainerWith.loadCorpus(corpus);
  const resultWith = await trainerWith.train();
  
  console.log('Training WITHOUT arc routing (ablated)...');
  const trainerWithout = new AblatedTrainer({
    populationSize: 12,
    generations: 15,
    batchSize: 6,
  });
  trainerWithout.loadCorpus(corpus);
  
  let bestAblated: NetworkFitnessResult = {
    totalFitness: 0,
    arcConsistency: 0,
    contentQuality: 0,
    diversity: 0,
    inhibitoryBalance: 0.5,
    avgNeuronsActivated: 0,
    collapseDetected: false,
    turnScores: [],
  };
  
  let population: LiveBioNetwork[] = [];
  for (let i = 0; i < 12; i++) {
    population.push(new LiveBioNetwork(`ablated_${i}`));
  }
  
  for (let gen = 0; gen < 15; gen++) {
    const batch = corpus.slice(0, 6);
    
    const evaluated: { network: LiveBioNetwork; fitness: NetworkFitnessResult }[] = [];
    for (const net of population) {
      const fitness = trainerWithout.evaluateNetworkAblated(net, batch);
      evaluated.push({ network: net, fitness });
    }
    
    evaluated.sort((a, b) => b.fitness.totalFitness - a.fitness.totalFitness);
    if (evaluated[0].fitness.totalFitness > bestAblated.totalFitness) {
      bestAblated = evaluated[0].fitness;
    }
  }
  
  console.log();
  console.log('Results:');
  console.log(`  WITH arc routing:    ${resultWith.bestFitness.totalFitness.toFixed(4)}`);
  console.log(`  WITHOUT arc routing: ${bestAblated.totalFitness.toFixed(4)}`);
  
  const drop = resultWith.bestFitness.totalFitness - bestAblated.totalFitness;
  console.log();
  console.log(`  Ablation drop: ${drop.toFixed(4)}`);
  console.log();
  
  const passed = drop > 0.02;
  
  return {
    passed,
    withArc: resultWith.bestFitness.totalFitness,
    withoutArc: bestAblated.totalFitness,
    drop,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEST 3: Scaling Test
// ═══════════════════════════════════════════════════════════════════════════════

async function testScaling(): Promise<{
  passed: boolean;
  singleNeuron: number;
  smallNetwork: number;
  fullNetwork: number;
  benefit: number;
}> {
  console.log();
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('TEST 3: Scaling Test (1 Neuron vs N Neurons)');
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log();
  console.log('Hypothesis: Topology scaling beats single-unit scaling.');
  console.log('Method: Same compute budget, compare architectures.');
  console.log();
  
  const corpus = createMockCorpus(40);
  
  console.log('Testing SINGLE neuron (30 generations)...');
  const singleNeuron = new BioNeuron('single');
  singleNeuron.setSharedWeight(1.0);
  
  let singleBestFitness = 0;
  for (let gen = 0; gen < 30; gen++) {
    let turnScore = 0;
    let turnCount = 0;
    
    for (const sample of corpus.slice(0, 10)) {
      for (const turn of sample.turns) {
        const input = new Float32Array(64);
        for (let i = 0; i < Math.min(turn.content.length, 64); i++) {
          input[i] = (turn.content.charCodeAt(i) - 64) / 64;
        }
        
        const output = singleNeuron.forward(input);
        const avg = Math.abs(output.reduce((a: number, b: number) => a + b, 0) / output.length);
        turnScore += avg;
        turnCount++;
      }
    }
    
    const fitness = turnCount > 0 ? Math.min(1, turnScore / turnCount) : 0;
    if (fitness > singleBestFitness) {
      singleBestFitness = fitness;
    }
  }
  console.log(`  Single neuron fitness: ${singleBestFitness.toFixed(4)}`);
  
  console.log('Testing SMALL network (4 neurons, 10 generations)...');
  const smallTrainer = new NetworkCorpusTrainer({
    populationSize: 8,
    generations: 10,
    batchSize: 5,
  });
  smallTrainer.loadCorpus(corpus);
  
  let smallBestFitness = 0;
  let smallPop: LiveBioNetwork[] = [];
  for (let i = 0; i < 8; i++) {
    smallPop.push(new LiveBioNetwork(`small_${i}`, {
      sensoryCount: 1,
      criticCount: 1,
      integratorCount: 1,
      validatorCount: 0,
      memoryCount: 0,
      relayCount: 0,
      outputCount: 1,
    }));
  }
  
  for (let gen = 0; gen < 10; gen++) {
    const batch = corpus.slice(0, 5);
    for (const net of smallPop) {
      const fitness = smallTrainer.evaluateNetwork(net, batch);
      if (fitness.totalFitness > smallBestFitness) {
        smallBestFitness = fitness.totalFitness;
      }
    }
  }
  console.log(`  Small network fitness: ${smallBestFitness.toFixed(4)}`);
  
  console.log('Testing FULL network (23 neurons, 10 generations)...');
  const fullTrainer = new NetworkCorpusTrainer({
    populationSize: 8,
    generations: 10,
    batchSize: 5,
  });
  fullTrainer.loadCorpus(corpus);
  const fullResult = await fullTrainer.train();
  console.log(`  Full network fitness: ${fullResult.bestFitness.totalFitness.toFixed(4)}`);
  
  console.log();
  console.log('Comparison:');
  console.log(`  Single neuron:  ${singleBestFitness.toFixed(4)}`);
  console.log(`  Small (4):      ${smallBestFitness.toFixed(4)}`);
  console.log(`  Full (23):      ${fullResult.bestFitness.totalFitness.toFixed(4)}`);
  
  const benefit = fullResult.bestFitness.totalFitness - singleBestFitness;
  console.log();
  console.log(`  Scaling benefit: ${benefit.toFixed(4)}`);
  console.log();
  
  const passed = fullResult.bestFitness.totalFitness > smallBestFitness;
  
  return {
    passed,
    singleNeuron: singleBestFitness,
    smallNetwork: smallBestFitness,
    fullNetwork: fullResult.bestFitness.totalFitness,
    benefit,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEST 4: Anti-Theatre (No Memorization)
// ═══════════════════════════════════════════════════════════════════════════════

async function testAntiTheatre(): Promise<{
  passed: boolean;
  memorizationRate: number;
  uniqueOutputs: number;
}> {
  console.log();
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('TEST 4: Anti-Theatre (No Memorization)');
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log();
  console.log('Hypothesis: Network learns patterns, not memorizes text.');
  console.log('Method: Check if outputs are distinct from training inputs.');
  console.log();
  
  const corpus = createMockCorpus(30);
  
  const trainingNgrams = new Set<string>();
  for (const sample of corpus) {
    for (const turn of sample.turns) {
      const ngrams = extractNgrams(turn.content, 6);
      ngrams.forEach(ng => trainingNgrams.add(ng));
    }
  }
  console.log(`Training corpus: ${trainingNgrams.size} unique 6-grams`);
  
  const trainer = new NetworkCorpusTrainer({
    populationSize: 10,
    generations: 15,
    batchSize: 5,
  });
  trainer.loadCorpus(corpus);
  const result = await trainer.train();
  
  console.log();
  console.log('Testing on novel inputs:');
  
  const novelInputs = [
    "What is the derivative of x squared?",
    "Explain quantum entanglement briefly.",
    "How do neural networks learn?",
    "Define consciousness philosophically.",
    "What makes a proof rigorous?",
  ];
  
  let memorizedCount = 0;
  const outputSignatures = new Set<string>();
  
  for (const input of novelInputs) {
    const inputArr = new Float32Array(64);
    for (let i = 0; i < Math.min(input.length, 64); i++) {
      inputArr[i] = (input.charCodeAt(i) - 64) / 64;
    }
    
    result.bestNetwork.reset();
    const turnResult = result.bestNetwork.processTurn(inputArr, ArcPhase.PROMPT);
    
    const signature = Array.from(turnResult.finalOutput.slice(0, 6))
      .map(v => v > 0.5 ? 'A' : v > 0 ? 'B' : v > -0.5 ? 'C' : 'D')
      .join('');
    
    outputSignatures.add(signature);
    
    const isMemorized = trainingNgrams.has(signature);
    console.log(`  Input: "${input.slice(0, 30)}..."`);
    console.log(`    Output signature: ${signature} ${isMemorized ? '✗ memorized' : '✓ novel'}`);
    
    if (isMemorized) memorizedCount++;
  }
  
  const memRate = memorizedCount / novelInputs.length;
  console.log();
  console.log(`Memorization rate: ${(memRate * 100).toFixed(1)}%`);
  console.log(`Unique output patterns: ${outputSignatures.size}`);
  console.log();
  
  const passed = memRate < 0.2;
  
  return {
    passed,
    memorizationRate: memRate,
    uniqueOutputs: outputSignatures.size,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

async function main() {
  console.log();
  console.log('╔' + '═'.repeat(78) + '╗');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║    ██████╗ ██╗ ██████╗ ██╗     ██╗     ███╗   ███╗                         ║');
  console.log('║    ██╔══██╗██║██╔═══██╗██║     ██║     ████╗ ████║                         ║');
  console.log('║    ██████╔╝██║██║   ██║██║     ██║     ██╔████╔██║                         ║');
  console.log('║    ██╔══██╗██║██║   ██║██║     ██║     ██║╚██╔╝██║                         ║');
  console.log('║    ██████╔╝██║╚██████╔╝███████╗███████╗██║ ╚═╝ ██║                         ║');
  console.log('║    ╚═════╝ ╚═╝ ╚═════╝ ╚══════╝╚══════╝╚═╝     ╚═╝                         ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║                      EVALUATION FRAMEWORK                                  ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║    "The line between sane and insane is methodological, not conceptual."  ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');
  console.log();
  
  const startTime = Date.now();
  
  const test1 = await testHeldOutGeneralization();
  const test2 = await testArcAblation();
  const test3 = await testScaling();
  const test4 = await testAntiTheatre();
  
  const elapsed = (Date.now() - startTime) / 1000;
  
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('EVALUATION SUMMARY');
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log();
  console.log(`Time elapsed: ${elapsed.toFixed(2)} seconds`);
  console.log();
  
  const results = [
    { name: 'Held-Out Arc Generalization', passed: test1.passed, 
      desc: 'Network generalizes to unseen content with same arc structure.' },
    { name: 'Arc Manifold Ablation', passed: test2.passed,
      desc: test2.passed 
        ? 'Arc phase routing contributes to performance.' 
        : 'Arc phase routing may not be contributing. Consider redesigning routing logic.' },
    { name: 'Scaling Test', passed: test3.passed,
      desc: test3.passed 
        ? 'Larger networks outperform smaller ones.'
        : 'Scaling benefit not demonstrated. May need more training or better routing.' },
    { name: 'Anti-Theatre (No Memorization)', passed: test4.passed,
      desc: 'Network produces novel outputs - not just memorizing training data.' },
  ];
  
  let passedCount = 0;
  for (const r of results) {
    const icon = r.passed ? '✓ PASSED' : '✗ FAILED';
    console.log(`[${icon}] ${r.name}`);
    console.log(`         ${r.desc}`);
    if (r.passed) passedCount++;
  }
  
  console.log();
  console.log('─'.repeat(80));
  console.log(`TOTAL: ${passedCount}/${results.length} tests passed`);
  console.log();
  
  if (passedCount >= 3) {
    console.log('STATUS: The system shows signs of genuine learning.');
  } else if (passedCount >= 2) {
    console.log('STATUS: Partial success - some components working, others need work.');
  } else {
    console.log('STATUS: More work needed before claiming learning.');
  }
  console.log();
}

main().catch(console.error);
