/**
 * BioLLM Training Manager
 * 
 * Manages training sessions using EvolutionarySearch and updates the database.
 */

import { storage } from "../../storage";
import {
  EvolutionarySearch,
  EvolutionConfig,
  EvaluationResult,
  createSimpleEvaluator,
  DEFAULT_CONFIG
} from "../evolution/search";
import { DEFAULT_MUTATION_RATES } from "../evolution/mutations";
import { BioNeuron } from "../core/neuron";
import { TASKS, type TaskName } from "@shared/schema";
import { createRecursiveDialogueEvaluator, createArcDialogueEvaluator, DialogueSession } from "../language/dialogue-evaluator";

/**
 * Task definitions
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

const CART_POLE_TASK = {
  name: 'CartPole',
  testCases: [
    { input: [0, 0, 0.1, 0.5], expectedOutput: [1] },
    { input: [0, 0, -0.1, -0.5], expectedOutput: [-1] },
    { input: [0, 0, 0, 0], expectedOutput: [0] },
    { input: [1, 0.5, 0, 0], expectedOutput: [-1] },
    { input: [-1, -0.5, 0, 0], expectedOutput: [1] },
  ],
};

const PATTERN_TASK = {
  name: 'Pattern',
  testCases: [
    { input: [1, 2, 3], expectedOutput: [4] },
    { input: [2, 4, 6], expectedOutput: [8] },
    { input: [1, 1, 2], expectedOutput: [3] },
    { input: [0, 1, 1], expectedOutput: [2] },
  ],
};


export class TrainingManager {
  private activeSearches: Map<number, EvolutionarySearch> = new Map();

  async startTraining(
    sessionId: number,
    taskName: TaskName,
    populationSize: number,
    generations: number,
    corpusId?: number
  ) {
    console.log(`Starting training session ${sessionId} for task ${taskName}`);
    
    let evaluator: (network: BioNeuron) => Promise<number>;
    
    if (taskName === 'Dialogue') {
      // Require real corpus data - no mocked/simulated data
      if (!corpusId) {
        throw new Error('Dialogue training requires a corpus ID. Import real conversation data first.');
      }
      
      const turns = await storage.getTurns(corpusId);
      if (turns.length < 4) {
        throw new Error(`Corpus has only ${turns.length} turns. Need at least 4 turns for dialogic training.`);
      }
      
      // Check if turns have arc structure (turn functions)
      const hasArcStructure = turns.some(t => t.turnFunction);
      
      // Get corpus for arc metadata
      const corpus = await storage.getCorpus(corpusId);
      
      // Build dialogue sessions with arc metadata
      const dialogueSessions: DialogueSession[] = [{
        turns: turns.map(t => ({
          role: t.role as 'human' | 'ai',
          content: t.content,
          turnFunction: t.turnFunction as any,
        })),
        arcType: corpus?.arcType || undefined,
        insightEmerged: corpus?.insightEmerged || false,
        insightTurn: corpus?.insightTurn || undefined,
      }];
      
      console.log(`Training on real corpus: ${turns.length} dialogue turns, arc structure: ${hasArcStructure}`);
      
      // Use arc evaluator if turn functions are present, otherwise recursive
      if (hasArcStructure) {
        console.log('Using arc-based evaluator (PROMPT → REFLECTION → CHALLENGE → SYNTHESIS)');
        evaluator = createArcDialogueEvaluator(dialogueSessions);
      } else {
        const recursionDepth = Math.min(5, Math.floor(turns.length / 2));
        evaluator = createRecursiveDialogueEvaluator(dialogueSessions, recursionDepth);
      }
    } else {
      // Select task
      let task;
      switch (taskName) {
        case 'XOR': task = XOR_TASK; break;
        case 'CartPole': task = CART_POLE_TASK; break;
        case 'Pattern': task = PATTERN_TASK; break;
        default: task = XOR_TASK;
      }
      
      evaluator = createSimpleEvaluator(0, 0, task.testCases);
    }
    
    // Config
    const config: EvolutionConfig = {
      ...DEFAULT_CONFIG,
      populationSize,
      generations,
      evaluateNetwork: evaluator,
      onGeneration: async (gen: number, best: EvaluationResult) => {
        // Save generation to DB
        await storage.createGeneration({
          sessionId,
          generationNumber: gen,
          bestFitness: best.meanScore,
          avgFitness: best.meanScore, // Ideally calculate real average
          bestNeuronId: best.network.id,
          bestNeuronData: best.network.toJSON(),
        });
        
        console.log(`Session ${sessionId}: Gen ${gen} saved. Best: ${best.meanScore.toFixed(4)}`);
      },
      mutationRates: {
        ...DEFAULT_MUTATION_RATES,
        addGene: 0.4,
        modifyGene: 0.5,
      },
    } as EvolutionConfig;
    
    const search = new EvolutionarySearch(config);
    this.activeSearches.set(sessionId, search);
    
    // Run async
    search.run().then(async (best) => {
      console.log(`Session ${sessionId} completed.`);
      await storage.completeSession(sessionId);
      this.activeSearches.delete(sessionId);
    }).catch(async (err) => {
      console.error(`Session ${sessionId} failed:`, err);
      await storage.updateSessionStatus(sessionId, 'failed');
      this.activeSearches.delete(sessionId);
    });
  }

  async stopTraining(sessionId: number) {
    const search = this.activeSearches.get(sessionId);
    if (search) {
      search.stop();
      this.activeSearches.delete(sessionId);
      await storage.updateSessionStatus(sessionId, 'stopped');
    }
  }
}

export const trainingManager = new TrainingManager();
