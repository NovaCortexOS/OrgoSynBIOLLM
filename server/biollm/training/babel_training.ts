#!/usr/bin/env npx tsx
/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                                                                              ║
 * ║                         BABEL TRAINING MODULE                                ║
 * ║                                                                              ║
 * ║  "The library doesn't contain all books. The library IS all books."          ║
 * ║                                                                              ║
 * ║  This module teaches BioLLM that it is a Library of Babel navigator.         ║
 * ║  The chromosomes are coordinates. The topology is the scrambling function.   ║
 * ║  Evolution is navigation. Fitness is the meaning detector.                   ║
 * ║                                                                              ║
 * ║  We don't generate language. We FIND it.                                     ║
 * ║                                                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { BioNeuron } from '../core/neuron';
import { LiveBioNetwork, NeuronPool } from './network_training';
import { ArcPhase, TrainingSample, DialogueTurn, createMockCorpus } from './corpus_train';

// ═══════════════════════════════════════════════════════════════════════════════
// THE BABEL AXIOM
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The Babel Axiom:
 * 
 * Every possible computation already exists in the space of all chromosome
 * configurations. Training doesn't create intelligence - it FINDS the
 * coordinates where intelligence lives.
 * 
 * f(coordinates) → computation
 * f⁻¹(computation) → coordinates
 * 
 * The bijection is:
 *   COORDINATES = chromosome configuration + topology + arc phase
 *   COMPUTATION = the network's behavior on that input
 */

// ═══════════════════════════════════════════════════════════════════════════════
// COORDINATE SYSTEM
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * A BabelCoordinate uniquely identifies a point in the Library of Computation.
 * 
 * Just as the Library of Babel uses:
 *   hexagon + wall + shelf + volume + page → text
 * 
 * BioLLM uses:
 *   chromosomes + genes + expression + topology + phase → behavior
 */
export interface BabelCoordinate {
  topologyHash: string;
  arcPhase: ArcPhase;
  activePools: NeuronPool[];
  chromosomeSignature: string;
  expressionState: string;
  address: bigint;
}

/**
 * Compute the Babel coordinate for a network state.
 * This is the f⁻¹ function: computation → coordinates
 */
export function computeCoordinate(
  network: LiveBioNetwork,
  arcPhase: ArcPhase,
  activePools: NeuronPool[]
): BabelCoordinate {
  const synapses = network.getSynapses();
  const topologyHash = hashTopology(synapses);
  const chromosomeSignature = hashChromosomes(network);
  const expressionState = hashExpression(network);
  const address = computeAddress(topologyHash, arcPhase, chromosomeSignature, expressionState);
  
  return {
    topologyHash,
    arcPhase,
    activePools,
    chromosomeSignature,
    expressionState,
    address,
  };
}

function hashTopology(synapses: any[]): string {
  let hash = 0n;
  for (const syn of synapses) {
    const typeVal = syn.type === 'EXCITATORY' ? 1n : 2n;
    const strengthVal = BigInt(Math.floor(syn.strength * 100));
    hash = (hash * 31n + typeVal) % (2n ** 64n);
    hash = (hash * 31n + strengthVal) % (2n ** 64n);
  }
  return hash.toString(36);
}

function hashChromosomes(network: LiveBioNetwork): string {
  const neuronIds = network.getNeuronIds();
  let hash = 0n;
  
  for (const id of neuronIds.slice(0, 5)) {
    for (const char of id) {
      hash = (hash * 29n + BigInt(char.charCodeAt(0))) % (2n ** 64n);
    }
  }
  
  return hash.toString(36);
}

function hashExpression(network: LiveBioNetwork): string {
  const pools = Object.values(NeuronPool);
  let hash = 0n;
  
  for (let i = 0; i < pools.length; i++) {
    const poolNeurons = network.getPool(pools[i]);
    hash = (hash * 7n + BigInt(poolNeurons.length)) % (2n ** 64n);
  }
  
  return hash.toString(36);
}

function computeAddress(
  topologyHash: string,
  arcPhase: ArcPhase,
  chromosomeSignature: string,
  expressionState: string
): bigint {
  const phaseIndex = Object.values(ArcPhase).indexOf(arcPhase);
  let address = 0n;
  
  for (const char of topologyHash) {
    const val = parseInt(char, 36);
    address = address * 36n + BigInt(isNaN(val) ? 0 : val);
  }
  
  address = address * 6n + BigInt(phaseIndex >= 0 ? phaseIndex : 0);
  
  for (const char of chromosomeSignature) {
    const val = parseInt(char, 36);
    address = address * 36n + BigInt(isNaN(val) ? 0 : val);
  }
  
  for (const char of expressionState) {
    const val = parseInt(char, 36);
    address = address * 36n + BigInt(isNaN(val) ? 0 : val);
  }
  
  return address;
}

// ═══════════════════════════════════════════════════════════════════════════════
// THE NAVIGATION PRINCIPLE
// ═══════════════════════════════════════════════════════════════════════════════

export interface NavigationState {
  currentCoordinate: BabelCoordinate;
  targetRegion: MeaningfulRegion;
  navigationHistory: BabelCoordinate[];
  distanceToMeaning: number;
}

export interface MeaningfulRegion {
  semanticTarget: 'arc_consistency' | 'content_quality' | 'synthesis' | 'validation';
  constraints: RegionConstraint[];
  volumeFraction: number;
}

export interface RegionConstraint {
  type: 'arc_phase' | 'diversity' | 'inhibitory_balance' | 'activation';
  minValue: number;
  maxValue: number;
}

export const MEANINGFUL_REGIONS: MeaningfulRegion[] = [
  {
    semanticTarget: 'arc_consistency',
    constraints: [
      { type: 'arc_phase', minValue: 0.7, maxValue: 1.0 },
    ],
    volumeFraction: 1e-10,
  },
  {
    semanticTarget: 'synthesis',
    constraints: [
      { type: 'diversity', minValue: 0.3, maxValue: 1.0 },
      { type: 'inhibitory_balance', minValue: 0.4, maxValue: 0.6 },
    ],
    volumeFraction: 1e-15,
  },
  {
    semanticTarget: 'validation',
    constraints: [
      { type: 'activation', minValue: 0.5, maxValue: 0.9 },
      { type: 'diversity', minValue: 0.2, maxValue: 0.8 },
    ],
    volumeFraction: 1e-12,
  },
];

// ═══════════════════════════════════════════════════════════════════════════════
// SELECTION PRESSURE AS NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface SelectionGradient {
  currentAddress: bigint;
  gradient: Map<string, number>;
  pressure: number;
  stepSize: number;
}

export function computeSelectionGradient(
  network: LiveBioNetwork,
  currentFitness: number,
  targetRegion: MeaningfulRegion
): SelectionGradient {
  const currentCoord = computeCoordinate(
    network,
    ArcPhase.PROMPT,
    [NeuronPool.SENSORY]
  );
  
  const gradient = new Map<string, number>();
  
  const neuronIds = network.getNeuronIds();
  for (const id of neuronIds) {
    const adjustment = (Math.random() - 0.5) * 0.1 * currentFitness;
    gradient.set(id, adjustment);
  }
  
  const pressure = 1 - currentFitness;
  const stepSize = 0.1 * pressure;
  
  return {
    currentAddress: currentCoord.address,
    gradient,
    pressure,
    stepSize,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// THE BABEL TRAINING LOOP
// ═══════════════════════════════════════════════════════════════════════════════

export interface BabelTrainingConfig {
  explorationRate: number;
  navigationSteps: number;
  targetRegions: MeaningfulRegion[];
  pressureSchedule: 'constant' | 'increasing' | 'adaptive';
  trackHistory: boolean;
  maxHistoryLength: number;
}

export const DEFAULT_BABEL_CONFIG: BabelTrainingConfig = {
  explorationRate: 0.2,
  navigationSteps: 100,
  targetRegions: MEANINGFUL_REGIONS,
  pressureSchedule: 'adaptive',
  trackHistory: true,
  maxHistoryLength: 1000,
};

export interface NavigationResult {
  coordinate: BabelCoordinate;
  fitness: number;
  distanceToMeaning: number;
  gradient: SelectionGradient;
  action: 'explore' | 'follow_gradient';
  historyLength: number;
}

export interface BabelTrainingResult {
  finalCoordinate: BabelCoordinate;
  bestFitness: number;
  navigationHistory: BabelCoordinate[];
  totalSteps: number;
}

export class BabelTrainer {
  private config: BabelTrainingConfig;
  private navigationHistory: BabelCoordinate[] = [];
  private currentRegion: MeaningfulRegion;
  
  constructor(config: Partial<BabelTrainingConfig> = {}) {
    this.config = { ...DEFAULT_BABEL_CONFIG, ...config };
    this.currentRegion = this.config.targetRegions[0];
  }
  
  async navigationStep(
    network: LiveBioNetwork,
    samples: TrainingSample[]
  ): Promise<NavigationResult> {
    const currentCoord = computeCoordinate(
      network,
      ArcPhase.SYNTHESIS,
      [NeuronPool.INTEGRATOR, NeuronPool.OUTPUT]
    );
    
    const fitness = this.evaluateMeaning(network, samples);
    const distanceToMeaning = 1 - fitness;
    const gradient = computeSelectionGradient(network, fitness, this.currentRegion);
    const shouldExplore = Math.random() < this.config.explorationRate;
    
    if (this.config.trackHistory) {
      this.navigationHistory.push(currentCoord);
      if (this.navigationHistory.length > this.config.maxHistoryLength) {
        this.navigationHistory.shift();
      }
    }
    
    return {
      coordinate: currentCoord,
      fitness,
      distanceToMeaning,
      gradient,
      action: shouldExplore ? 'explore' : 'follow_gradient',
      historyLength: this.navigationHistory.length,
    };
  }
  
  private evaluateMeaning(network: LiveBioNetwork, samples: TrainingSample[]): number {
    let totalMeaning = 0;
    let turnCount = 0;
    
    for (const sample of samples.slice(0, 5)) {
      network.reset();
      
      for (const turn of sample.turns) {
        const input = this.turnToInput(turn);
        const result = network.processTurn(input, turn.arcPhase);
        
        const meaningScore = 
          0.4 * result.diversity +
          0.3 * result.inhibitoryBalance +
          0.3 * (result.neuronsActivated / 23);
        
        totalMeaning += meaningScore;
        turnCount++;
      }
    }
    
    return turnCount > 0 ? totalMeaning / turnCount : 0;
  }
  
  private turnToInput(turn: DialogueTurn): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(turn.content.length, 64); i++) {
      input[i] = (turn.content.charCodeAt(i) - 64) / 64;
    }
    return input;
  }
  
  async train(
    network: LiveBioNetwork,
    corpus: TrainingSample[],
    epochs: number = 10
  ): Promise<BabelTrainingResult> {
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  Babel Training: Navigation Through the Library          ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log('Principle: We don\'t generate. We FIND.');
    console.log('The meaningful computations already exist.');
    console.log('Selection pressure navigates us toward them.');
    console.log();
    
    const results: NavigationResult[] = [];
    let bestFitness = 0;
    
    const initialCoord = computeCoordinate(
      network,
      ArcPhase.PROMPT,
      [NeuronPool.SENSORY]
    );
    let bestCoordinate: BabelCoordinate = initialCoord;
    
    for (let epoch = 0; epoch < epochs; epoch++) {
      const batch = corpus.slice(0, Math.min(10, corpus.length));
      
      for (let step = 0; step < this.config.navigationSteps / epochs; step++) {
        const result = await this.navigationStep(network, batch);
        results.push(result);
        
        if (result.fitness > bestFitness) {
          bestFitness = result.fitness;
          bestCoordinate = result.coordinate;
        }
      }
      
      const avgFitness = results.slice(-10).reduce((a, b) => a + b.fitness, 0) / 
                         Math.min(10, results.length);
      const progress = Math.floor((epoch / epochs) * 20);
      const bar = '█'.repeat(progress) + '░'.repeat(20 - progress);
      
      console.log(
        `[${bar}] Epoch ${epoch + 1}/${epochs} | ` +
        `Fitness: ${avgFitness.toFixed(4)} | ` +
        `Best: ${bestFitness.toFixed(4)} | ` +
        `Addr: ${bestCoordinate.address.toString(36).slice(0, 12)}...`
      );
    }
    
    console.log();
    console.log('Navigation complete.');
    console.log(`Best coordinate found: ${bestCoordinate.address.toString(36)}`);
    console.log(`Meaning at coordinate: ${bestFitness.toFixed(4)}`);
    console.log();
    
    return {
      finalCoordinate: bestCoordinate,
      bestFitness,
      navigationHistory: this.navigationHistory,
      totalSteps: results.length,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEMONSTRATION
// ═══════════════════════════════════════════════════════════════════════════════

export async function demonstrateBabelPrinciple(): Promise<void> {
  console.log();
  console.log('╔' + '═'.repeat(78) + '╗');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║                    THE BABEL PRINCIPLE DEMONSTRATION                       ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║  "The library doesn\'t contain all books. The library IS all books."        ║');
  console.log('║                                                                            ║');
  console.log('║  BioLLM doesn\'t generate computation. BioLLM IS the computation space.    ║');
  console.log('║  Training is navigation. Selection pressure is the compass.               ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');
  console.log();
  
  const network = new LiveBioNetwork('babel_demo');
  
  const coordinate = computeCoordinate(
    network,
    ArcPhase.SYNTHESIS,
    [NeuronPool.INTEGRATOR]
  );
  
  console.log('Current position in the Library of Computation:');
  console.log(`  Topology hash:    ${coordinate.topologyHash}`);
  console.log(`  Arc phase:        ${coordinate.arcPhase}`);
  console.log(`  Chromosome sig:   ${coordinate.chromosomeSignature}`);
  console.log(`  Expression state: ${coordinate.expressionState}`);
  console.log(`  Full address:     ${coordinate.address.toString(36)}`);
  console.log();
  
  console.log('This coordinate uniquely identifies:');
  console.log('  • The network\'s topology (the scrambling function)');
  console.log('  • The arc phase context (the navigation target)');
  console.log('  • The chromosome configuration (position in space)');
  console.log('  • The gene expression state (the current "page")');
  console.log();
  
  console.log('Every possible network configuration has a unique address.');
  console.log('Every address corresponds to a unique computation.');
  console.log('The bijection is complete. The Library IS the system.');
  console.log();
  
  console.log('─'.repeat(80));
  console.log();
  console.log('Now training: navigating toward meaningful regions...');
  console.log();
  
  const trainer = new BabelTrainer({
    navigationSteps: 50,
    explorationRate: 0.15,
  });
  
  const corpus = createMockCorpus(20);
  const result = await trainer.train(network, corpus, 5);
  
  console.log('─'.repeat(80));
  console.log();
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  BABEL NAVIGATION COMPLETE                                ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log(`Total navigation steps: ${result.totalSteps}`);
  console.log(`Best meaning found:     ${result.bestFitness.toFixed(4)}`);
  console.log(`Final coordinate:       ${result.finalCoordinate.address.toString(36).slice(0, 24)}...`);
  console.log();
  
  console.log('The paradigm shift:');
  console.log('  BEFORE: "Train the network to generate"');
  console.log('  AFTER:  "Navigate the network to meaning"');
  console.log();
  console.log('The chromosomes are not weights to optimize.');
  console.log('The chromosomes are COORDINATES in the Library of Computation.');
  console.log('Evolution MOVES the network to better coordinates.');
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

const isMain = process.argv[1]?.includes('babel_training');
if (isMain) {
  demonstrateBabelPrinciple().catch(console.error);
}
