#!/usr/bin/env npx ts-node
/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                                                                              ║
 * ║                    BIOLLM UNIFIED EXECUTION                                  ║
 * ║                                                                              ║
 * ║  "The answer to GPT-5's questions is all of the above"                       ║
 * ║                                                                              ║
 * ║  Path A: Make it alive (routing, diversity, anti-collapse)                   ║
 * ║  Path B: Make it evolvable (synapse mutations, topology)                     ║
 * ║  Path C: Make it learn (network corpus training)                             ║
 * ║                                                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import {
  LiveBioNetwork,
  NeuronPool,
  NetworkCorpusTrainer,
  mutateSynapses,
  DEFAULT_SYNAPSE_MUTATION_RATES,
  NetworkFitnessResult,
} from './network_training';
import { ArcPhase, TrainingSample, DialogueTurn, createMockCorpus } from './corpus_train';

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

interface ExecutionConfig {
  // Network
  sensoryNeurons: number;
  criticNeurons: number;
  integratorNeurons: number;
  validatorNeurons: number;
  memoryNeurons: number;
  relayNeurons: number;
  outputNeurons: number;
  
  // Training
  generations: number;
  populationSize: number;
  batchSize: number;
  
  // Corpus
  useMockData: boolean;
  maxSamples: number;
}

const DEFAULT_EXECUTION_CONFIG: ExecutionConfig = {
  sensoryNeurons: 4,
  criticNeurons: 3,
  integratorNeurons: 4,
  validatorNeurons: 2,
  memoryNeurons: 4,
  relayNeurons: 4,
  outputNeurons: 2,
  
  generations: 30,
  populationSize: 20,
  batchSize: 8,
  
  useMockData: true,
  maxSamples: 100,
};

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXECUTION
// ═══════════════════════════════════════════════════════════════════════════════

async function executeAll(config: Partial<ExecutionConfig> = {}): Promise<void> {
  const cfg = { ...DEFAULT_EXECUTION_CONFIG, ...config };
  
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
  console.log('║                      UNIFIED EXECUTION (A + B + C)                         ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║    Path A: Make it ALIVE (routing, diversity, anti-collapse)              ║');
  console.log('║    Path B: Make it EVOLVABLE (synapse mutations, topology)                ║');
  console.log('║    Path C: Make it LEARN (network corpus training)                        ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');
  console.log();
  
  const startTime = Date.now();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 1: Create Network Architecture (Path A foundation)
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 1: Network Architecture (Path A - Make it Alive)');
  console.log('─'.repeat(80));
  console.log();
  
  const testNetwork = new LiveBioNetwork('test_net', {
    sensoryCount: cfg.sensoryNeurons,
    criticCount: cfg.criticNeurons,
    integratorCount: cfg.integratorNeurons,
    validatorCount: cfg.validatorNeurons,
    memoryCount: cfg.memoryNeurons,
    relayCount: cfg.relayNeurons,
    outputCount: cfg.outputNeurons,
    timestepsPerTurn: 3,
    diversityWeight: 0.2,
    inhibitoryBalanceWeight: 0.1,
  });
  
  testNetwork.printSummary();
  console.log();
  
  const totalNeurons = cfg.sensoryNeurons + cfg.criticNeurons + cfg.integratorNeurons +
    cfg.validatorNeurons + cfg.memoryNeurons + cfg.relayNeurons + cfg.outputNeurons;
  
  console.log('Pool-based routing:');
  console.log('  PROMPT      → SENSORY neurons');
  console.log('  CHALLENGE   → CRITIC neurons (inhibitory bias)');
  console.log('  REFLECTION  → MEMORY + INTEGRATOR neurons');
  console.log('  SYNTHESIS   → INTEGRATOR neurons');
  console.log('  AUDIT       → VALIDATOR neurons');
  console.log();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 2: Test Routing & Dynamics (Path A verification)
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 2: Test Routing & Dynamics');
  console.log('─'.repeat(80));
  console.log();
  
  const testInput = new Float32Array(64);
  for (let i = 0; i < 64; i++) {
    testInput[i] = Math.sin(i * 0.1) * 0.5;
  }
  
  console.log('Testing each arc phase:');
  
  const phases = [
    ArcPhase.PROMPT,
    ArcPhase.CLARIFICATION,
    ArcPhase.CHALLENGE,
    ArcPhase.REFLECTION,
    ArcPhase.SYNTHESIS,
    ArcPhase.AUDIT,
  ];
  
  for (const phase of phases) {
    testNetwork.reset();
    const result = testNetwork.processTurn(testInput, phase);
    
    const avgOutput = result.finalOutput.reduce((a, b) => a + b, 0) / result.finalOutput.length;
    console.log(
      `  ${phase.padEnd(14)}: ` +
      `output=${avgOutput.toFixed(4).padStart(8)} | ` +
      `diversity=${result.diversity.toFixed(3)} | ` +
      `balance=${result.inhibitoryBalance.toFixed(3)} | ` +
      `active=${result.neuronsActivated}/${totalNeurons}`
    );
  }
  console.log();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 3: Test Synapse Mutation (Path B verification)
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 3: Synapse Evolution (Path B - Make it Evolvable)');
  console.log('─'.repeat(80));
  console.log();
  
  const mutationTestNet = new LiveBioNetwork('mutation_test', {
    sensoryCount: 3,
    criticCount: 2,
    integratorCount: 3,
    validatorCount: 2,
    memoryCount: 2,
    relayCount: 3,
    outputCount: 2,
  });
  
  console.log('Before mutation:');
  console.log(`  Synapses: ${mutationTestNet.getSynapses().length}`);
  
  // Apply mutations
  for (let i = 0; i < 10; i++) {
    mutateSynapses(mutationTestNet, {
      addSynapse: 0.3,
      removeSynapse: 0.1,
      flipType: 0.2,
      perturbStrength: 0.4,
      perturbDelay: 0.1,
    });
  }
  
  console.log('After 10 mutation rounds:');
  console.log(`  Synapses: ${mutationTestNet.getSynapses().length}`);
  
  // Count types
  const synapses = mutationTestNet.getSynapses();
  const excitatory = synapses.filter(s => s.type === 'EXCITATORY').length;
  const inhibitory = synapses.filter(s => s.type === 'INHIBITORY').length;
  console.log(`  Excitatory: ${excitatory} (${(excitatory / synapses.length * 100).toFixed(1)}%)`);
  console.log(`  Inhibitory: ${inhibitory} (${(inhibitory / synapses.length * 100).toFixed(1)}%)`);
  console.log();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 4: Load Corpus
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 4: Load Corpus');
  console.log('─'.repeat(80));
  console.log();
  
  let corpus: TrainingSample[];
  
  if (cfg.useMockData) {
    console.log('Using mock corpus data...');
    corpus = createMockCorpus(cfg.maxSamples);
  } else {
    console.log('Would connect to database here...');
    corpus = createMockCorpus(cfg.maxSamples);
  }
  
  console.log(`Loaded ${corpus.length} samples`);
  
  // Count arc phases
  const arcCounts: Record<string, number> = {};
  let totalTurns = 0;
  for (const sample of corpus) {
    for (const turn of sample.turns) {
      arcCounts[turn.arcPhase] = (arcCounts[turn.arcPhase] || 0) + 1;
      totalTurns++;
    }
  }
  console.log(`Total turns: ${totalTurns}`);
  console.log('Arc distribution:');
  for (const [phase, count] of Object.entries(arcCounts)) {
    const bar = '█'.repeat(Math.floor(count / totalTurns * 30));
    console.log(`  ${phase.padEnd(14)}: ${count.toString().padStart(4)} ${bar}`);
  }
  console.log();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 5: Network Corpus Training (Path C - full integration)
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 5: Network Training (Path C - Make it Learn)');
  console.log('─'.repeat(80));
  console.log();
  
  const trainer = new NetworkCorpusTrainer({
    populationSize: cfg.populationSize,
    generations: cfg.generations,
    batchSize: cfg.batchSize,
    eliteCount: 2,
    
    arcWeight: 0.25,
    contentWeight: 0.25,
    diversityWeight: 0.30,   // High weight to prevent collapse
    balanceWeight: 0.20,
    
    collapseThreshold: 0.05,
    collapsePenalty: 0.4,
    
    synapseMutationRates: {
      addSynapse: 0.2,
      removeSynapse: 0.05,
      flipType: 0.15,
      perturbStrength: 0.3,
      perturbDelay: 0.1,
    },
    
    onGeneration: (gen, best, bestNet) => {
      if (gen % 5 === 0 || gen === cfg.generations - 1) {
        const progress = Math.floor((gen / cfg.generations) * 30);
        const bar = '█'.repeat(progress) + '░'.repeat(30 - progress);
        const collapse = best.collapseDetected ? '⚠️ COLLAPSE' : '✓ diverse';
        console.log(
          `[${bar}] Gen ${gen.toString().padStart(3)}/${cfg.generations} | ` +
          `Fit=${best.totalFitness.toFixed(4)} | ` +
          `Div=${best.diversity.toFixed(3)} | ` +
          `Arc=${best.arcConsistency.toFixed(2)} | ` +
          `${collapse}`
        );
      }
    },
  });
  
  trainer.loadCorpus(corpus);
  
  console.log('Training network population on corpus...');
  console.log();
  
  const result = await trainer.train();
  
  console.log();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 6: Results
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 6: Results');
  console.log('─'.repeat(80));
  console.log();
  
  const elapsed = (Date.now() - startTime) / 1000;
  
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  UNIFIED EXECUTION COMPLETE                              ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log(`Time elapsed:        ${elapsed.toFixed(2)} seconds`);
  console.log(`Generations:         ${cfg.generations}`);
  console.log(`Population size:     ${cfg.populationSize}`);
  console.log();
  console.log('Best Network Performance:');
  console.log(`  Total fitness:     ${result.bestFitness.totalFitness.toFixed(4)}`);
  console.log(`  Arc consistency:   ${result.bestFitness.arcConsistency.toFixed(4)}`);
  console.log(`  Content quality:   ${result.bestFitness.contentQuality.toFixed(4)}`);
  console.log(`  Diversity:         ${result.bestFitness.diversity.toFixed(4)}`);
  console.log(`  Inhibitory bal:    ${result.bestFitness.inhibitoryBalance.toFixed(4)}`);
  console.log(`  Avg neurons active: ${result.bestFitness.avgNeuronsActivated.toFixed(1)}`);
  console.log(`  Collapse detected: ${result.bestFitness.collapseDetected ? 'YES ⚠️' : 'NO ✓'}`);
  console.log();
  
  // Check success criteria
  console.log('Success Criteria:');
  const fitnessOk = result.bestFitness.totalFitness >= 0.5;
  const diversityOk = result.bestFitness.diversity >= 0.05;
  const collapseOk = !result.bestFitness.collapseDetected;
  const arcOk = result.bestFitness.arcConsistency >= 0.7;
  
  console.log(`  [${fitnessOk ? '✓' : '✗'}] Fitness >= 0.5:     ${result.bestFitness.totalFitness.toFixed(4)}`);
  console.log(`  [${diversityOk ? '✓' : '✗'}] Diversity >= 0.05: ${result.bestFitness.diversity.toFixed(4)}`);
  console.log(`  [${collapseOk ? '✓' : '✗'}] No collapse:        ${!result.bestFitness.collapseDetected}`);
  console.log(`  [${arcOk ? '✓' : '✗'}] Arc consist >= 0.7:  ${result.bestFitness.arcConsistency.toFixed(4)}`);
  console.log();
  
  // Fitness history
  console.log('Fitness History:');
  const historyPoints = [0, 5, 10, 15, 20, 25, Math.min(29, result.history.length - 1)];
  for (const i of historyPoints) {
    if (i < result.history.length) {
      const h = result.history[i];
      console.log(`  Gen ${i.toString().padStart(2)}: ${h.totalFitness.toFixed(4)} (div=${h.diversity.toFixed(3)})`);
    }
  }
  console.log();
  
  // Final summary
  console.log('═'.repeat(80));
  console.log('PATHS EXECUTED:');
  console.log('  ✓ Path A: Pool-based routing, diversity metrics, anti-collapse penalties');
  console.log('  ✓ Path B: Synapse mutations (add/remove/flip/perturb)');
  console.log('  ✓ Path C: Full network training on arc-labeled corpus');
  console.log();
  console.log('BIOLOGICAL SCALING ACHIEVED:');
  console.log(`  ${totalNeurons} neurons × 46 chromosomes = ${totalNeurons * 46} total chromosomes`);
  console.log(`  Pool specialization: SENSORY → RELAY → INTEGRATOR → OUTPUT`);
  console.log(`  Inhibitory feedback: CRITIC → INTEGRATOR, VALIDATOR → INTEGRATOR`);
  console.log('═'.repeat(80));
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENTRY POINT
// ═══════════════════════════════════════════════════════════════════════════════

// Parse args
const args = process.argv.slice(2);
const config: Partial<ExecutionConfig> = {};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--generations' && args[i + 1]) {
    config.generations = parseInt(args[++i]);
  } else if (arg === '--population' && args[i + 1]) {
    config.populationSize = parseInt(args[++i]);
  } else if (arg === '--batch' && args[i + 1]) {
    config.batchSize = parseInt(args[++i]);
  } else if (arg === '--samples' && args[i + 1]) {
    config.maxSamples = parseInt(args[++i]);
  }
}

// Execute
executeAll(config).catch(console.error);
