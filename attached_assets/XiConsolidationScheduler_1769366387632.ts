/**
 * XiConsolidationScheduler — The Sleep Cycle Controller
 * 
 * Controls WHEN Xi can learn by orchestrating the α → ζ consolidation phases.
 * Implements the biological principle: intelligence emerges from oscillatory
 * cycles of experience acquisition and later consolidation.
 * 
 * CONSOLIDATION TYPES:
 * - MICRO: Every N ticks (5-15ms) — Short-range recalibration
 * - MACRO: Hourly — Long-range restructuring
 * - DEEP: Daily — Complete cognitive regeneration (like sleep)
 * 
 * @module server/xi/XiConsolidationScheduler
 */

import type { XiMemoryBank } from './XiMemoryBank';
import type { XiBoundaryDaemon } from './XiBoundaryDaemon';
import type {
  ConsolidationType,
  ConsolidationEvent,
} from './xiTypes';

// ============================================================================
// SECTION 1: Configuration
// ============================================================================

export interface XiConsolidationSchedulerConfig {
  /** Micro consolidation interval (ticks) */
  microIntervalTicks: number;
  
  /** Macro consolidation interval (ms) */
  macroIntervalMs: number;
  
  /** Deep consolidation interval (ms) */
  deepIntervalMs: number;
  
  /** Enable governance-triggered consolidation */
  enableGovernanceTriggers: boolean;
  
  /** Verbose logging */
  verbose: boolean;
}

const DEFAULT_CONFIG: XiConsolidationSchedulerConfig = {
  microIntervalTicks: 2000,      // Every 2000 ticks
  macroIntervalMs: 3600000,      // Every hour
  deepIntervalMs: 86400000,      // Every day
  enableGovernanceTriggers: true,
  verbose: true,
};

// ============================================================================
// SECTION 2: Node Controller Interface
// ============================================================================

/**
 * Interface for controlling Xi node state during consolidation.
 */
export interface XiNodeController {
  freezeInference(): Promise<void>;
  haltExecution(): Promise<void>;
  isolateNode(): Promise<void>;
  enableICEGInternalMode(): Promise<void>;
  reduceATPForConsolidation(): Promise<void>;
  restoreATP(): Promise<void>;
  releaseICEGInternalMode(): Promise<void>;
  deIsolateNode(): Promise<void>;
  unfreezeInference(): Promise<void>;
  resumeExecution(): Promise<void>;
}

/**
 * Default no-op node controller for standalone testing.
 */
class NoOpNodeController implements XiNodeController {
  async freezeInference(): Promise<void> { /* no-op */ }
  async haltExecution(): Promise<void> { /* no-op */ }
  async isolateNode(): Promise<void> { /* no-op */ }
  async enableICEGInternalMode(): Promise<void> { /* no-op */ }
  async reduceATPForConsolidation(): Promise<void> { /* no-op */ }
  async restoreATP(): Promise<void> { /* no-op */ }
  async releaseICEGInternalMode(): Promise<void> { /* no-op */ }
  async deIsolateNode(): Promise<void> { /* no-op */ }
  async unfreezeInference(): Promise<void> { /* no-op */ }
  async resumeExecution(): Promise<void> { /* no-op */ }
}

// ============================================================================
// SECTION 3: Rule Engine
// ============================================================================

/**
 * Interface for consolidation trigger rules.
 */
export interface ConsolidationRuleEngine {
  shouldRunMicro(tickCount: number): boolean;
  shouldRunMacro(currentTime: number, lastMacro: number): boolean;
  shouldRunDeep(currentTime: number, lastDeep: number): boolean;
  shouldRunFromGovernance(): boolean;
}

/**
 * Default rule engine implementation.
 */
class DefaultRuleEngine implements ConsolidationRuleEngine {
  constructor(private config: XiConsolidationSchedulerConfig) {}
  
  shouldRunMicro(tickCount: number): boolean {
    return tickCount > 0 && tickCount % this.config.microIntervalTicks === 0;
  }
  
  shouldRunMacro(currentTime: number, lastMacro: number): boolean {
    return currentTime - lastMacro >= this.config.macroIntervalMs;
  }
  
  shouldRunDeep(currentTime: number, lastDeep: number): boolean {
    return currentTime - lastDeep >= this.config.deepIntervalMs;
  }
  
  shouldRunFromGovernance(): boolean {
    // In production, check R2/G6/CSN/ATP signals
    return false;
  }
}

// ============================================================================
// SECTION 4: Consolidation Task Runner
// ============================================================================

/**
 * Executes the α → ζ consolidation phases.
 */
class ConsolidationTaskRunner {
  constructor(
    private memory: XiMemoryBank,
    private node: XiNodeController,
    private boundary: XiBoundaryDaemon,
    private verbose: boolean = true
  ) {}
  
  private log(message: string): void {
    if (this.verbose) {
      console.log(`[Xi-Consolidation] ${message}`);
    }
  }
  
  /**
   * Executes a complete consolidation cycle.
   */
  public async execute(event: ConsolidationEvent): Promise<boolean> {
    this.log(`Starting ${event.type} consolidation (${event.reason})`);
    
    try {
      // ────────────────────────────────────────────────────────────────────
      // Phase α — Entry (Down-Regulation)
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase alpha: Entry');
      this.memory.setConsolidationPhase('ALPHA');
      
      await this.node.freezeInference();
      await this.node.haltExecution();
      await this.node.isolateNode();
      await this.node.enableICEGInternalMode();
      await this.node.reduceATPForConsolidation();
      await this.memory.sealAllUnsealedTraces();
      
      // ────────────────────────────────────────────────────────────────────
      // Phase β — Trace Processing
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase beta: Trace Processing');
      this.memory.setConsolidationPhase('BETA');
      
      // Index traces (handled internally by XiMemoryBank)
      // In production, this would rebuild similarity indexes
      
      // ────────────────────────────────────────────────────────────────────
      // Phase γ — Cognition Re-Derivation
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase gamma: Cognition Re-Derivation');
      this.memory.setConsolidationPhase('GAMMA');
      
      await this.memory.deriveCognition();
      
      // ────────────────────────────────────────────────────────────────────
      // Phase δ — Validation & Invariants
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase delta: Validation');
      this.memory.setConsolidationPhase('DELTA');
      
      const report = await this.boundary.runIntegritySweep();
      
      if (!report.allPassed) {
        this.log('VALIDATION FAILED — Node remains frozen');
        this.log('Human override required to proceed');
        
        // Node stays frozen, waiting for human intervention
        return false;
      }
      
      // ────────────────────────────────────────────────────────────────────
      // Phase ε — Atomic Swap
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase epsilon: Atomic Swap');
      this.memory.setConsolidationPhase('EPSILON');
      
      await this.memory.atomicSwapCognition();
      
      // ────────────────────────────────────────────────────────────────────
      // Phase ζ — Exit (Up-Regulation)
      // ────────────────────────────────────────────────────────────────────
      this.log('Phase zeta: Exit');
      this.memory.setConsolidationPhase('ZETA');
      
      await this.node.restoreATP();
      await this.node.releaseICEGInternalMode();
      await this.node.deIsolateNode();
      await this.node.unfreezeInference();
      await this.node.resumeExecution();
      
      this.memory.setConsolidationPhase('IDLE');
      
      this.log(`${event.type} consolidation completed successfully`);
      return true;
      
    } catch (error) {
      this.log(`Consolidation FAILED with error: ${error}`);
      this.memory.setConsolidationPhase('IDLE');
      return false;
    }
  }
}

// ============================================================================
// SECTION 5: XiConsolidationScheduler Class
// ============================================================================

export class XiConsolidationScheduler {
  private config: XiConsolidationSchedulerConfig;
  private memory: XiMemoryBank;
  private boundary: XiBoundaryDaemon;
  private node: XiNodeController;
  private rules: ConsolidationRuleEngine;
  private taskRunner: ConsolidationTaskRunner;
  
  private tickCounter: number = 0;
  private lastMicro: number = 0;
  private lastMacro: number = 0;
  private lastDeep: number = 0;
  
  private isRunning: boolean = false;
  private eventQueue: ConsolidationEvent[] = [];
  
  constructor(
    memory: XiMemoryBank,
    boundary: XiBoundaryDaemon,
    config: Partial<XiConsolidationSchedulerConfig> = {},
    node?: XiNodeController
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.memory = memory;
    this.boundary = boundary;
    this.node = node || new NoOpNodeController();
    this.rules = new DefaultRuleEngine(this.config);
    this.taskRunner = new ConsolidationTaskRunner(
      this.memory,
      this.node,
      this.boundary,
      this.config.verbose
    );
    
    const now = Date.now();
    this.lastMicro = now;
    this.lastMacro = now;
    this.lastDeep = now;
    
    this.log('XiConsolidationScheduler initialized');
  }
  
  private log(message: string): void {
    if (this.config.verbose) {
      console.log(`[XiScheduler] ${message}`);
    }
  }
  
  /**
   * Called on every NSE tick to check for scheduled consolidation.
   */
  public onTick(): void {
    this.tickCounter++;
    const now = Date.now();
    
    // Check for micro consolidation
    if (this.rules.shouldRunMicro(this.tickCounter)) {
      this.enqueue({
        type: 'MICRO',
        reason: 'Tick-based micro interval',
        triggeredAt: now,
        triggeredTick: this.tickCounter,
      });
      this.lastMicro = now;
    }
    
    // Check for macro consolidation
    if (this.rules.shouldRunMacro(now, this.lastMacro)) {
      this.enqueue({
        type: 'MACRO',
        reason: 'Hourly macro interval',
        triggeredAt: now,
        triggeredTick: this.tickCounter,
      });
      this.lastMacro = now;
    }
    
    // Check for deep consolidation
    if (this.rules.shouldRunDeep(now, this.lastDeep)) {
      this.enqueue({
        type: 'DEEP',
        reason: 'Daily deep cycle',
        triggeredAt: now,
        triggeredTick: this.tickCounter,
      });
      this.lastDeep = now;
    }
    
    // Check for governance-triggered consolidation
    if (this.config.enableGovernanceTriggers && this.rules.shouldRunFromGovernance()) {
      this.enqueue({
        type: 'MACRO',
        reason: 'Governance-triggered',
        triggeredAt: now,
        triggeredTick: this.tickCounter,
      });
    }
    
    // Process queue
    this.processQueue();
  }
  
  /**
   * Enqueues a consolidation event.
   */
  private enqueue(event: ConsolidationEvent): void {
    // Don't queue if already running
    if (this.isRunning) {
      this.log(`Skipping ${event.type} (consolidation in progress)`);
      return;
    }
    
    // Don't queue duplicates
    if (this.eventQueue.some(e => e.type === event.type)) {
      return;
    }
    
    this.eventQueue.push(event);
    this.log(`Enqueued ${event.type} consolidation`);
  }
  
  /**
   * Processes the consolidation queue.
   */
  private async processQueue(): Promise<void> {
    if (this.isRunning || this.eventQueue.length === 0) {
      return;
    }
    
    // Process highest priority event (DEEP > MACRO > MICRO)
    const priority: ConsolidationType[] = ['DEEP', 'MACRO', 'MICRO'];
    
    let nextEvent: ConsolidationEvent | undefined;
    for (const type of priority) {
      const idx = this.eventQueue.findIndex(e => e.type === type);
      if (idx !== -1) {
        nextEvent = this.eventQueue.splice(idx, 1)[0];
        break;
      }
    }
    
    if (!nextEvent) {
      nextEvent = this.eventQueue.shift();
    }
    
    if (nextEvent) {
      this.isRunning = true;
      await this.taskRunner.execute(nextEvent);
      this.isRunning = false;
    }
  }
  
  /**
   * Manually triggers a consolidation.
   */
  public async triggerConsolidation(type: ConsolidationType, reason: string): Promise<boolean> {
    if (this.isRunning) {
      this.log(`Cannot trigger ${type} — consolidation in progress`);
      return false;
    }
    
    const event: ConsolidationEvent = {
      type,
      reason,
      triggeredAt: Date.now(),
      triggeredTick: this.tickCounter,
    };
    
    this.isRunning = true;
    const success = await this.taskRunner.execute(event);
    this.isRunning = false;
    
    return success;
  }
  
  /**
   * Gets scheduler statistics.
   */
  public getStats(): {
    tickCount: number;
    lastMicro: number;
    lastMacro: number;
    lastDeep: number;
    isRunning: boolean;
    queueLength: number;
  } {
    return {
      tickCount: this.tickCounter,
      lastMicro: this.lastMicro,
      lastMacro: this.lastMacro,
      lastDeep: this.lastDeep,
      isRunning: this.isRunning,
      queueLength: this.eventQueue.length,
    };
  }
  
  /**
   * Checks if consolidation is currently running.
   */
  public isConsolidating(): boolean {
    return this.isRunning;
  }
}

export default XiConsolidationScheduler;
