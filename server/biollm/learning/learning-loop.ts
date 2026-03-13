/**
 * L5 LEARNING LOOP — Tick-Driven Autonomous Learning Orchestrator
 * 
 * Runs T-BPTT training every 100 ticks (10 seconds at 10Hz)
 * Runs pollination checks every 500 ticks (50 seconds)
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import { randomUUID } from 'crypto';
import type { NeuralBasin } from '../organism/basin/neural-basin';
import { BasinFormationEngine } from '../organism/basin/neural-basin';
import { PollinationEngine, getGlobalPollinationEngine } from '../organism/basin/pollination-engine';
import {
  type BabelCoordinate,
  type HierarchicalBasin,
  type TrainingExample,
  type RoutingError,
  type CorrectionBatch,
  type LearningTelemetry,
  type LearningWORMReceipt,
  babelDistance,
  BPTT_CONFIG,
  POLLINATION_CONFIG,
} from './learning-types';
import { mapCategoryToTarget } from './category-mapping';
import { simulateTrajectory, isTrajectoryCorrect } from './trajectory-simulator';
import { computeRoutingError, summarizeErrors } from './error-calculator';
import { backpropagate } from './gradient-propagator';
import { applyCorrections } from './correction-applicator';
import { getPressureField } from '../organism/pressure/pressure-field';

// =============================================================================
// LEARNING LOOP STATE
// =============================================================================

export interface LearningLoopState {
  isRunning: boolean;
  lastBPTTTick: number;
  lastPollinationTick: number;
  currentLearningRate: number;
  examplesProcessed: number;
  correctionsApplied: number;
  pollinationsProposed: number;
  pollinationsApproved: number;
}

export interface TrainingExampleBuffer {
  examples: TrainingExample[];
  maxSize: number;
}

// =============================================================================
// LEARNING LOOP CLASS
// =============================================================================

export class LearningLoop {
  private state: LearningLoopState;
  private exampleBuffer: TrainingExampleBuffer;
  private wormReceipts: LearningWORMReceipt[] = [];
  private lastWormHash: string = 'GENESIS';
  
  // Dependencies (injected or lazy-loaded)
  private basinEngine: BasinFormationEngine | null = null;
  private pollinationEngine: PollinationEngine | null = null;
  
  // Callbacks
  private onCorrection?: (batch: CorrectionBatch) => void;
  private onPollination?: (event: unknown) => void;
  private onWormReceipt?: (receipt: LearningWORMReceipt) => void;
  
  constructor() {
    this.state = {
      isRunning: false,
      lastBPTTTick: 0,
      lastPollinationTick: 0,
      currentLearningRate: BPTT_CONFIG.LEARNING_RATE,
      examplesProcessed: 0,
      correctionsApplied: 0,
      pollinationsProposed: 0,
      pollinationsApproved: 0,
    };
    
    this.exampleBuffer = {
      examples: [],
      maxSize: 100,
    };
  }
  
  // =============================================================================
  // LIFECYCLE
  // =============================================================================
  
  start(): void {
    this.state.isRunning = true;
    console.log('[LEARNING] Autonomous learning loop started');
  }
  
  stop(): void {
    this.state.isRunning = false;
    console.log('[LEARNING] Autonomous learning loop stopped');
  }
  
  isRunning(): boolean {
    return this.state.isRunning;
  }
  
  // =============================================================================
  // TRAINING EXAMPLE INGESTION
  // =============================================================================
  
  /**
   * Add a training example from River processing.
   * Called by heartbeat when a Wikipedia article is processed.
   */
  addTrainingExample(example: TrainingExample): void {
    this.exampleBuffer.examples.push(example);
    
    // Maintain buffer size
    if (this.exampleBuffer.examples.length > this.exampleBuffer.maxSize) {
      this.exampleBuffer.examples.shift();
    }
  }
  
  /**
   * Create a training example from a Wikipedia article.
   */
  createExampleFromArticle(
    articleId: string,
    articleTitle: string,
    keywords: string[],
    categories: string[],
    batchId: string
  ): TrainingExample {
    // Map categories to target coordinate
    const categoryResult = mapCategoryToTarget(categories);
    
    // Convert keywords to query vector (simple centroid)
    const queryVector = this.keywordsToVector(keywords);
    
    return {
      articleId,
      articleTitle,
      keywords,
      queryVector,
      categories,
      primaryCategory: categoryResult.matchedCategory ?? categories[0] ?? 'Unknown',
      targetBasinId: null, // Will be resolved during training
      targetCoordinate: categoryResult.coordinate,
      targetConfidence: categoryResult.confidence,
      extractedAt: Date.now(),
      riverBatchId: batchId,
    };
  }
  
  /**
   * Convert keywords to a Babel coordinate vector.
   * Uses simple hash-based positioning.
   */
  private keywordsToVector(keywords: string[]): BabelCoordinate {
    if (keywords.length === 0) {
      return { u: 128, v: 128, w: 128 };
    }
    
    // Simple hash-based positioning
    let u = 0, v = 0, w = 0;
    for (const kw of keywords) {
      for (let i = 0; i < kw.length; i++) {
        const c = kw.charCodeAt(i);
        u = (u + c * 7) % 256;
        v = (v + c * 13) % 256;
        w = (w + c * 17) % 256;
      }
    }
    
    return { u, v, w };
  }
  
  // =============================================================================
  // TICK-DRIVEN PROCESSING
  // =============================================================================
  
  /**
   * Called every heartbeat tick.
   * Checks if it's time to run T-BPTT or pollination.
   */
  onTick(currentTick: number): void {
    if (!this.state.isRunning) return;
    
    // Run T-BPTT every TRAINING_INTERVAL_TICKS
    if (currentTick - this.state.lastBPTTTick >= BPTT_CONFIG.TRAINING_INTERVAL_TICKS) {
      this.runBPTTCycle(currentTick).catch(err => {
        console.error('[LEARNING] BPTT cycle error:', err);
      });
      this.state.lastBPTTTick = currentTick;
    }
    
    // Run pollination check every CHECK_INTERVAL_TICKS
    if (currentTick - this.state.lastPollinationTick >= POLLINATION_CONFIG.CHECK_INTERVAL_TICKS) {
      this.runPollinationCheck(currentTick);
      this.state.lastPollinationTick = currentTick;
    }
  }
  
  // =============================================================================
  // T-BPTT TRAINING CYCLE
  // =============================================================================
  
  /**
   * Run one T-BPTT training cycle.
   * Samples examples from buffer, runs forward pass, computes errors, applies corrections.
   */
  async runBPTTCycle(currentTick: number): Promise<void> {
    if (!this.basinEngine) {
      console.warn('[LEARNING] No basin engine available, skipping BPTT');
      return;
    }
    
    // Sample examples
    const examples = this.sampleExamples(BPTT_CONFIG.EXAMPLES_PER_BATCH);
    if (examples.length === 0) {
      return; // No examples to train on
    }
    
    // Get basins as HierarchicalBasin map
    const basins = this.getBasinsAsHierarchical();
    if (basins.size === 0) {
      console.warn('[LEARNING] No basins available for training');
      return;
    }
    
    const errors: RoutingError[] = [];
    
    // Forward pass for each example
    for (const example of examples) {
      const trajectory = await simulateTrajectory(example, basins);
      const error = computeRoutingError(trajectory, basins);
      errors.push(error);
      this.state.examplesProcessed++;
    }
    
    // Summarize errors
    const summary = summarizeErrors(errors);
    
    // Only apply corrections for incorrect routings
    const incorrectErrors = errors.filter(e => !e.isCorrect);
    
    for (const error of incorrectErrors) {
      // Backward pass
      const batch = backpropagate(error, basins);
      
      // Apply corrections
      const result = applyCorrections(
        batch,
        this.basinEngine.getBasinsMap(),
        currentTick,
        this.lastWormHash
      );
      
      if (result.success) {
        this.state.correctionsApplied += result.appliedCount;
        
        if (result.wormReceipt) {
          this.wormReceipts.push(result.wormReceipt);
          this.lastWormHash = result.wormReceipt.hash;
          
          if (this.onWormReceipt) {
            this.onWormReceipt(result.wormReceipt);
          }
        }
        
        if (this.onCorrection) {
          this.onCorrection(batch);
        }
      }
    }
    
    // Decay learning rate
    this.state.currentLearningRate *= BPTT_CONFIG.LEARNING_RATE_DECAY;
    
    if (summary.incorrectCount > 0) {
      console.log(`[LEARNING] BPTT cycle: ${summary.correctCount}/${summary.totalExamples} correct, ${this.state.correctionsApplied} corrections applied`);
    }
  }
  
  /**
   * Sample examples from buffer for training.
   * BRIDGE 3: Uses pressure-biased sampling to prioritize problem areas.
   */
  private sampleExamples(count: number): TrainingExample[] {
    if (this.exampleBuffer.examples.length === 0) {
      return [];
    }
    
    const available = [...this.exampleBuffer.examples];
    const sampled: TrainingExample[] = [];
    
    // BRIDGE 3: Get pressure hotspots for biased sampling
    const pressureField = getPressureField();
    const snapshot = pressureField.getSnapshot();
    const hotspots = snapshot.hotspots;
    
    // If no hotspots, fall back to random sampling
    if (hotspots.length === 0) {
      for (let i = 0; i < count && available.length > 0; i++) {
        const idx = Math.floor(Math.random() * available.length);
        sampled.push(available.splice(idx, 1)[0]);
      }
      return sampled;
    }
    
    // Calculate pressure score for each example (inverse distance to nearest hotspot)
    const scoredExamples = available.map((example, idx) => {
      let minDistance = Infinity;
      for (const hotspot of hotspots) {
        const dist = babelDistance(example.targetCoordinate, hotspot.coord);
        if (dist < minDistance) {
          minDistance = dist;
        }
      }
      // Score: closer to hotspot = higher score, weighted by pressure
      // Add 1 to avoid division by zero, use sqrt to soften the effect
      const score = 1 + (1 / (Math.sqrt(minDistance) + 1));
      return { example, idx, score };
    });
    
    // Weighted sampling based on pressure proximity
    for (let i = 0; i < count && scoredExamples.length > 0; i++) {
      const totalScore = scoredExamples.reduce((sum, e) => sum + e.score, 0);
      let rand = Math.random() * totalScore;
      
      let selectedIdx = 0;
      for (let j = 0; j < scoredExamples.length; j++) {
        rand -= scoredExamples[j].score;
        if (rand <= 0) {
          selectedIdx = j;
          break;
        }
      }
      
      sampled.push(scoredExamples[selectedIdx].example);
      scoredExamples.splice(selectedIdx, 1);
    }
    
    if (sampled.length > 0) {
      console.log(`[LEARNING] Pressure-biased sampling: ${sampled.length} examples near ${hotspots.length} hotspots`);
    }
    
    return sampled;
  }
  
  /**
   * Convert NeuralBasin map to HierarchicalBasin map.
   */
  private getBasinsAsHierarchical(): Map<string, HierarchicalBasin> {
    if (!this.basinEngine) return new Map();
    
    const result = new Map<string, HierarchicalBasin>();
    
    for (const basin of this.basinEngine.getAllBasins()) {
      result.set(basin.id, this.convertToHierarchical(basin));
    }
    
    return result;
  }
  
  /**
   * Convert NeuralBasin to HierarchicalBasin.
   */
  private convertToHierarchical(basin: NeuralBasin): HierarchicalBasin {
    return {
      id: basin.id,
      name: basin.topic ?? basin.anchor,
      topic: basin.topic ?? basin.anchor,
      center: {
        u: Math.round(basin.center.u * 255),
        v: Math.round(basin.center.v * 255),
        w: Math.round((basin.center.w ?? 0) * 255),
      },
      mass: basin.effectiveMass ?? basin.depth * 10,
      radius: basin.radius * 255,
      depth: basin.hierarchyLevel,
      parents: basin.parentIds.length > 0 ? basin.parentIds : null,
      children: basin.childIds,
      inheritanceFactor: basin.inheritanceFactor ?? 0,
      parentWeights: basin.parentWeights ?? [],
      activationCount: basin.activationCount,
      lastActivatedTick: basin.lastActivation,
      source: basin.source ?? 'WIKIPEDIA',
      createdAt: basin.formedAt,
      createdBy: basin.createdBy ?? 'UNKNOWN',
      isProtected: basin.isProtected ?? false,
    };
  }
  
  // =============================================================================
  // POLLINATION CHECK
  // =============================================================================
  
  /**
   * Run pollination check cycle.
   */
  runPollinationCheck(currentTick: number): void {
    if (!this.pollinationEngine || !this.basinEngine) {
      return;
    }
    
    const stats = this.pollinationEngine.getStats();
    
    if (stats.readyForPollination > 0) {
      console.log(`[LEARNING] Pollination check: ${stats.readyForPollination} pairs ready`);
      this.state.pollinationsProposed += stats.readyForPollination;
    }
  }
  
  // =============================================================================
  // DEPENDENCY INJECTION
  // =============================================================================
  
  setBasinEngine(engine: BasinFormationEngine): void {
    this.basinEngine = engine;
  }
  
  setPollinationEngine(engine: PollinationEngine): void {
    this.pollinationEngine = engine;
  }
  
  setOnCorrection(callback: (batch: CorrectionBatch) => void): void {
    this.onCorrection = callback;
  }
  
  setOnPollination(callback: (event: unknown) => void): void {
    this.onPollination = callback;
  }
  
  setOnWormReceipt(callback: (receipt: LearningWORMReceipt) => void): void {
    this.onWormReceipt = callback;
  }
  
  // =============================================================================
  // TELEMETRY
  // =============================================================================
  
  getTelemetry(): LearningTelemetry {
    return {
      bpttBatchesRun: Math.floor(this.state.examplesProcessed / BPTT_CONFIG.EXAMPLES_PER_BATCH),
      totalExamplesProcessed: this.state.examplesProcessed,
      correctRoutings: 0, // Would need to track
      incorrectRoutings: 0, // Would need to track
      correctionsApplied: this.state.correctionsApplied,
      repulsionsByDepth: {},
      reinforcementsByDepth: {},
      pollinationEventsProposed: this.state.pollinationsProposed,
      pollinationEventsApproved: this.state.pollinationsApproved,
      pollinationEventsRejected: 0,
      basinsCreatedByDepth: {},
      avgTrajectoryLength: BPTT_CONFIG.TRAJECTORY_STEPS,
      avgErrorMagnitude: 0,
      convergenceRate: 0,
      lastBPTTTick: this.state.lastBPTTTick,
      lastPollinationTick: this.state.lastPollinationTick,
      uptime: Date.now(),
    };
  }
  
  getState(): LearningLoopState {
    return { ...this.state };
  }
  
  getExampleBufferSize(): number {
    return this.exampleBuffer.examples.length;
  }
  
  getWormReceipts(): LearningWORMReceipt[] {
    return [...this.wormReceipts];
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let globalLearningLoop: LearningLoop | null = null;

export function getLearningLoop(): LearningLoop {
  if (!globalLearningLoop) {
    globalLearningLoop = new LearningLoop();
  }
  return globalLearningLoop;
}

export function startLearningLoop(): void {
  getLearningLoop().start();
}

export function stopLearningLoop(): void {
  if (globalLearningLoop) {
    globalLearningLoop.stop();
  }
}
