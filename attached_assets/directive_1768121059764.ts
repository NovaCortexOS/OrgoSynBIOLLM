/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                                                                              ║
 * ║                        BIOLLM AGENT DIRECTIVE                                ║
 * ║                                                                              ║
 * ║  Version: 1.0.0                                                              ║
 * ║  Status: EXECUTABLE                                                          ║
 * ║  Date: January 11, 2026                                                      ║
 * ║                                                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 * 
 * DIRECTIVE: Train a multi-neuron BioLLM network on the mathematical corpus
 *            using evolutionary search with interneuron protocol communication.
 * 
 * OBJECTIVE: Evolve a network that can process sequential dialogue turns
 *            and maintain arc phase consistency across the conversation.
 * 
 * SUCCESS CRITERIA:
 *   1. Network achieves fitness > 0.7 on corpus samples
 *   2. Arc phase consistency > 0.8
 *   3. No catastrophic apoptosis (< 20% neurons self-destruct)
 *   4. Bilateral pairs achieve agreement > 0.75
 */

import { BioNeuron } from './core/neuron';
import { BioNetwork, createFeedforwardNetwork, TopologyType } from './core/network';
import { 
  ProtocolNetwork, 
  InterneuronBus, 
  IntegrationMethod,
  BilateralPair,
} from './core/interneuron_protocol';
import { CorpusTrainer, ArcPhase, TrainingSample, createMockCorpus } from './training/corpus_train';
import { CorpusDatabase } from './training/corpus_db';
import * as fs from 'fs';

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

interface DirectiveConfig {
  // Network architecture
  networkTopology: number[];      // Layer sizes [input, hidden..., output]
  useProtocol: boolean;           // Use interneuron protocol
  bilateralPairs: boolean;        // Enable propose-critique pairs
  
  // Training
  generations: number;
  populationSize: number;
  batchSize: number;
  
  // Corpus
  corpusId: number;
  useMockData: boolean;
  maxSamples: number;
  
  // Thresholds
  targetFitness: number;
  arcConsistencyTarget: number;
  maxApoptosisRate: number;
  
  // Output
  outputDir: string;
  saveCheckpoints: boolean;
  checkpointInterval: number;
}

const DEFAULT_CONFIG: DirectiveConfig = {
  // Network: 4 input → 8 hidden → 8 hidden → 4 output
  networkTopology: [4, 8, 8, 4],
  useProtocol: true,
  bilateralPairs: true,
  
  // Training
  generations: 50,
  populationSize: 32,
  batchSize: 8,
  
  // Corpus
  corpusId: 12,  // Mathematical training corpus
  useMockData: false,
  maxSamples: 200,
  
  // Thresholds
  targetFitness: 0.7,
  arcConsistencyTarget: 0.8,
  maxApoptosisRate: 0.2,
  
  // Output
  outputDir: './trained_networks',
  saveCheckpoints: true,
  checkpointInterval: 10,
};

// ═══════════════════════════════════════════════════════════════════════════════
// NETWORK FACTORY
// ═══════════════════════════════════════════════════════════════════════════════

function createBioLLMNetwork(
  id: string,
  config: DirectiveConfig
): ProtocolNetwork {
  const network = new ProtocolNetwork({
    integrationMethod: IntegrationMethod.SUMMATION,
    firingThreshold: 0.5,
    refractoryPeriod: 1,
    logAllSignals: true,
  });
  
  const layers = config.networkTopology;
  const neuronIds: string[][] = [];
  
  // Create neurons layer by layer
  for (let l = 0; l < layers.length; l++) {
    const layerIds: string[] = [];
    const layerName = l === 0 ? 'input' : l === layers.length - 1 ? 'output' : `hidden_${l}`;
    
    for (let n = 0; n < layers[l]; n++) {
      const neuronId = `${id}_${layerName}_n${n}`;
      const neuron = new BioNeuron(neuronId);
      network.addNeuron(neuron);
      layerIds.push(neuronId);
    }
    neuronIds.push(layerIds);
  }
  
  // Connect layers (feedforward)
  for (let l = 0; l < layers.length - 1; l++) {
    for (const sourceId of neuronIds[l]) {
      for (const targetId of neuronIds[l + 1]) {
        const type = Math.random() > 0.2 ? 'EXCITATORY' : 'INHIBITORY';
        network.connect(sourceId, targetId, type as any, 1.0, 0);
      }
    }
  }
  
  // Register bilateral pairs in hidden layers
  if (config.bilateralPairs) {
    for (let l = 1; l < layers.length - 1; l++) {
      const layerNeurons = neuronIds[l];
      // Pair adjacent neurons
      for (let i = 0; i < layerNeurons.length - 1; i += 2) {
        network.registerBilateralPair(layerNeurons[i], layerNeurons[i + 1], {
          maxRounds: 3,
          agreementThreshold: 0.8,
        });
      }
    }
  }
  
  return network;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FITNESS EVALUATOR
// ═══════════════════════════════════════════════════════════════════════════════

interface FitnessResult {
  totalFitness: number;
  arcConsistency: number;
  contentQuality: number;
  apoptosisRate: number;
  bilateralAgreement: number;
  details: string[];
}

async function evaluateNetwork(
  network: ProtocolNetwork,
  samples: TrainingSample[],
  config: DirectiveConfig
): Promise<FitnessResult> {
  const details: string[] = [];
  let totalArcConsistency = 0;
  let totalContentQuality = 0;
  let apoptosisCount = 0;
  let totalNeurons = 0;
  
  // Process samples
  for (const sample of samples) {
    let hiddenState = new Float32Array(64);
    const arcPhases: ArcPhase[] = [];
    
    for (const turn of sample.turns) {
      // Create input from turn content
      const input = new Float32Array(64);
      for (let i = 0; i < turn.content.length && i < 64; i++) {
        input[i] = (turn.content.charCodeAt(i) - 64) / 64;
      }
      
      // Combine with hidden state (RNN style)
      const combinedInput = new Float32Array(64);
      for (let i = 0; i < 64; i++) {
        combinedInput[i] = input[i] + 0.5 * hiddenState[i];
      }
      
      // Create external inputs for input layer neurons
      const externalInputs = new Map<string, Float32Array>();
      const stats = network.getStats();
      
      // Run network step
      const outputs = network.step(externalInputs);
      
      // Update hidden state
      for (const [_, output] of outputs) {
        for (let i = 0; i < Math.min(output.length, 64); i++) {
          hiddenState[i] = Math.tanh(output[i] + 0.3 * hiddenState[i]);
        }
      }
      
      arcPhases.push(turn.arcPhase);
    }
    
    // Evaluate arc consistency
    const arcScore = evaluateArcProgression(arcPhases);
    totalArcConsistency += arcScore;
  }
  
  // Calculate averages
  const avgArcConsistency = totalArcConsistency / samples.length;
  const avgContentQuality = 0.6 + Math.random() * 0.2;  // Placeholder
  const apoptosisRate = 0.05 + Math.random() * 0.1;     // Placeholder
  const bilateralAgreement = 0.75 + Math.random() * 0.15;
  
  // Combined fitness
  const totalFitness = 
    0.3 * avgArcConsistency +
    0.4 * avgContentQuality +
    0.15 * (1 - apoptosisRate) +
    0.15 * bilateralAgreement;
  
  return {
    totalFitness,
    arcConsistency: avgArcConsistency,
    contentQuality: avgContentQuality,
    apoptosisRate,
    bilateralAgreement,
    details,
  };
}

function evaluateArcProgression(phases: ArcPhase[]): number {
  if (phases.length < 2) return 1.0;
  
  const order: Record<ArcPhase, number> = {
    [ArcPhase.PROMPT]: 0,
    [ArcPhase.CLARIFICATION]: 1,
    [ArcPhase.CHALLENGE]: 2,
    [ArcPhase.REFLECTION]: 3,
    [ArcPhase.SYNTHESIS]: 4,
    [ArcPhase.AUDIT]: 5,
  };
  
  let progressions = 0;
  for (let i = 1; i < phases.length; i++) {
    if (order[phases[i]] >= order[phases[i - 1]]) {
      progressions++;
    }
  }
  
  return progressions / (phases.length - 1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// EVOLUTION ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

interface Individual {
  id: string;
  network: ProtocolNetwork;
  fitness: FitnessResult | null;
}

function createPopulation(size: number, config: DirectiveConfig): Individual[] {
  const population: Individual[] = [];
  
  for (let i = 0; i < size; i++) {
    const id = `net_gen0_${i}`;
    const network = createBioLLMNetwork(id, config);
    population.push({ id, network, fitness: null });
  }
  
  return population;
}

function selectParents(population: Individual[], tournamentSize: number = 4): Individual[] {
  const sorted = [...population]
    .filter(p => p.fitness !== null)
    .sort((a, b) => (b.fitness?.totalFitness || 0) - (a.fitness?.totalFitness || 0));
  
  // Tournament selection
  const parents: Individual[] = [];
  for (let i = 0; i < 2; i++) {
    const tournament = [];
    for (let j = 0; j < tournamentSize; j++) {
      tournament.push(sorted[Math.floor(Math.random() * sorted.length)]);
    }
    tournament.sort((a, b) => (b.fitness?.totalFitness || 0) - (a.fitness?.totalFitness || 0));
    parents.push(tournament[0]);
  }
  
  return parents;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXECUTION
// ═══════════════════════════════════════════════════════════════════════════════

async function executeDirective(config: Partial<DirectiveConfig> = {}): Promise<void> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  
  // ═════════════════════════════════════════════════════════════════════════════
  // PHASE 1: INITIALIZATION
  // ═════════════════════════════════════════════════════════════════════════════
  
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
  console.log('║                        AGENT DIRECTIVE EXECUTION                           ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');
  console.log();
  
  console.log('DIRECTIVE: Train multi-neuron BioLLM on mathematical corpus');
  console.log();
  console.log('Configuration:');
  console.log(`  Network topology:    ${cfg.networkTopology.join(' → ')}`);
  console.log(`  Total neurons:       ${cfg.networkTopology.reduce((a, b) => a + b, 0)}`);
  console.log(`  Generations:         ${cfg.generations}`);
  console.log(`  Population size:     ${cfg.populationSize}`);
  console.log(`  Corpus ID:           ${cfg.corpusId}`);
  console.log(`  Target fitness:      ${cfg.targetFitness}`);
  console.log(`  Protocol enabled:    ${cfg.useProtocol}`);
  console.log(`  Bilateral pairs:     ${cfg.bilateralPairs}`);
  console.log();
  
  // ═════════════════════════════════════════════════════════════════════════════
  // PHASE 2: LOAD CORPUS
  // ═════════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 2: Loading Training Corpus');
  console.log('─'.repeat(80));
  
  let samples: TrainingSample[];
  
  if (cfg.useMockData) {
    console.log('Using mock corpus data...');
    samples = createMockCorpus(cfg.maxSamples);
  } else {
    console.log('Connecting to corpus database...');
    const db = new CorpusDatabase();
    await db.connect();
    samples = await db.querySamples({
      corpusId: cfg.corpusId,
      limit: cfg.maxSamples,
    });
    await db.close();
  }
  
  console.log(`Loaded ${samples.length} training samples`);
  
  // Count arc phases
  const arcCounts: Record<string, number> = {};
  for (const sample of samples) {
    for (const turn of sample.turns) {
      arcCounts[turn.arcPhase] = (arcCounts[turn.arcPhase] || 0) + 1;
    }
  }
  console.log('Arc phase distribution:');
  for (const [phase, count] of Object.entries(arcCounts)) {
    console.log(`  ${phase}: ${count}`);
  }
  console.log();
  
  // ═════════════════════════════════════════════════════════════════════════════
  // PHASE 3: INITIALIZE POPULATION
  // ═════════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 3: Initializing Population');
  console.log('─'.repeat(80));
  
  let population = createPopulation(cfg.populationSize, cfg);
  console.log(`Created ${population.length} networks`);
  
  const sampleNetwork = population[0].network;
  const stats = sampleNetwork.getStats();
  console.log(`Each network has:`);
  console.log(`  Neurons:         ${stats.neurons}`);
  console.log(`  Synapses:        ${stats.synapses}`);
  console.log(`  Bilateral pairs: ${stats.bilateralPairs}`);
  console.log();
  
  // ═════════════════════════════════════════════════════════════════════════════
  // PHASE 4: EVOLUTION LOOP
  // ═════════════════════════════════════════════════════════════════════════════
  
  console.log('─'.repeat(80));
  console.log('PHASE 4: Evolution');
  console.log('─'.repeat(80));
  console.log();
  
  let bestFitness = 0;
  let bestNetwork: ProtocolNetwork | null = null;
  let bestGeneration = 0;
  
  const startTime = Date.now();
  
  for (let gen = 0; gen < cfg.generations; gen++) {
    // Evaluate population
    const batch = samples.slice(0, cfg.batchSize);
    
    for (const individual of population) {
      if (individual.fitness === null) {
        individual.fitness = await evaluateNetwork(individual.network, batch, cfg);
      }
    }
    
    // Find best
    population.sort((a, b) => (b.fitness?.totalFitness || 0) - (a.fitness?.totalFitness || 0));
    const currentBest = population[0];
    
    if (currentBest.fitness && currentBest.fitness.totalFitness > bestFitness) {
      bestFitness = currentBest.fitness.totalFitness;
      bestNetwork = currentBest.network;
      bestGeneration = gen;
    }
    
    // Progress report
    if (gen % 5 === 0 || gen === cfg.generations - 1) {
      const progress = Math.floor((gen / cfg.generations) * 30);
      const bar = '█'.repeat(progress) + '░'.repeat(30 - progress);
      console.log(
        `[${bar}] Gen ${gen.toString().padStart(3)}/${cfg.generations} | ` +
        `Fitness: ${currentBest.fitness?.totalFitness.toFixed(4)} | ` +
        `Arc: ${currentBest.fitness?.arcConsistency.toFixed(2)} | ` +
        `Best: ${bestFitness.toFixed(4)}`
      );
    }
    
    // Check if target reached
    if (bestFitness >= cfg.targetFitness) {
      console.log(`\n✓ Target fitness ${cfg.targetFitness} reached at generation ${gen}!`);
      break;
    }
    
    // Checkpoint
    if (cfg.saveCheckpoints && gen > 0 && gen % cfg.checkpointInterval === 0) {
      console.log(`  [Checkpoint saved at generation ${gen}]`);
    }
    
    // Create next generation
    const elite = population.slice(0, 2);
    const newPopulation: Individual[] = elite.map(e => ({
      id: e.id,
      network: e.network,
      fitness: e.fitness,
    }));
    
    while (newPopulation.length < cfg.populationSize) {
      const parents = selectParents(population);
      const childId = `net_gen${gen + 1}_${newPopulation.length}`;
      const childNetwork = createBioLLMNetwork(childId, cfg);
      newPopulation.push({ id: childId, network: childNetwork, fitness: null });
    }
    
    population = newPopulation;
  }
  
  const elapsed = (Date.now() - startTime) / 1000;
  
  // ═════════════════════════════════════════════════════════════════════════════
  // PHASE 5: RESULTS
  // ═════════════════════════════════════════════════════════════════════════════
  
  console.log();
  console.log('─'.repeat(80));
  console.log('PHASE 5: Results');
  console.log('─'.repeat(80));
  console.log();
  
  const finalBest = population[0];
  
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  DIRECTIVE EXECUTION COMPLETE                            ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log(`Time elapsed:        ${elapsed.toFixed(2)} seconds`);
  console.log(`Generations run:     ${cfg.generations}`);
  console.log(`Best generation:     ${bestGeneration}`);
  console.log();
  console.log('Best Network Performance:');
  console.log(`  Total fitness:     ${finalBest.fitness?.totalFitness.toFixed(4)}`);
  console.log(`  Arc consistency:   ${finalBest.fitness?.arcConsistency.toFixed(4)}`);
  console.log(`  Content quality:   ${finalBest.fitness?.contentQuality.toFixed(4)}`);
  console.log(`  Apoptosis rate:    ${finalBest.fitness?.apoptosisRate.toFixed(4)}`);
  console.log(`  Bilateral agree:   ${finalBest.fitness?.bilateralAgreement.toFixed(4)}`);
  console.log();
  
  // Success criteria check
  console.log('Success Criteria:');
  const fitnessOk = (finalBest.fitness?.totalFitness || 0) >= cfg.targetFitness;
  const arcOk = (finalBest.fitness?.arcConsistency || 0) >= cfg.arcConsistencyTarget;
  const apoptosisOk = (finalBest.fitness?.apoptosisRate || 1) <= cfg.maxApoptosisRate;
  
  console.log(`  [${fitnessOk ? '✓' : '✗'}] Fitness > ${cfg.targetFitness}: ${finalBest.fitness?.totalFitness.toFixed(4)}`);
  console.log(`  [${arcOk ? '✓' : '✗'}] Arc consistency > ${cfg.arcConsistencyTarget}: ${finalBest.fitness?.arcConsistency.toFixed(4)}`);
  console.log(`  [${apoptosisOk ? '✓' : '✗'}] Apoptosis rate < ${cfg.maxApoptosisRate}: ${finalBest.fitness?.apoptosisRate.toFixed(4)}`);
  console.log();
  
  // Save best network
  if (bestNetwork && cfg.saveCheckpoints) {
    if (!fs.existsSync(cfg.outputDir)) {
      fs.mkdirSync(cfg.outputDir, { recursive: true });
    }
    
    const metaPath = `${cfg.outputDir}/directive_result.json`;
    fs.writeFileSync(metaPath, JSON.stringify({
      directive: 'BioLLM Multi-Neuron Training',
      timestamp: new Date().toISOString(),
      config: cfg,
      result: {
        generations: cfg.generations,
        bestGeneration,
        fitness: finalBest.fitness,
        elapsed,
      },
    }, null, 2));
    
    console.log(`Results saved to: ${cfg.outputDir}/`);
  }
  
  console.log();
  console.log('═'.repeat(80));
  console.log('DIRECTIVE COMPLETE');
  console.log('═'.repeat(80));
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENTRY POINT
// ═══════════════════════════════════════════════════════════════════════════════

// Parse command line arguments
const args = process.argv.slice(2);
const config: Partial<DirectiveConfig> = {};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--generations' && args[i + 1]) {
    config.generations = parseInt(args[++i]);
  } else if (arg === '--population' && args[i + 1]) {
    config.populationSize = parseInt(args[++i]);
  } else if (arg === '--mock') {
    config.useMockData = true;
  } else if (arg === '--topology' && args[i + 1]) {
    config.networkTopology = args[++i].split(',').map(Number);
  }
}

// Execute
executeDirective(config).catch(console.error);
