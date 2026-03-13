/**
 * Consolidation Lifecycle (α→ζ) - L5 Compliant Memory Safety Protocol
 * 
 * @provenance server/xi/XiConsolidationScheduler.ts
 * @l5-compliant Observer-only, no actuation - phases guide but never force operations
 * 
 * The consolidation lifecycle defines six distinct phases that memory operations
 * must traverse to ensure atomic, consistent state transitions without corruption.
 * 
 * Phase sequence: α (Freeze) → β (Process) → γ (Re-derive) → δ (Validate) → ε (Atomic-swap) → ζ (Resume)
 * 
 * L5 Invariant: Phase transitions are observed and flagged but never forced.
 * Rollback Strategy: Force-reset to ζ (Resume) phase - aborts current consolidation
 */

import { GateSeverity } from '../csn1/gates/gate-types';

/**
 * Consolidation phases - Greek letters for semantic clarity
 */
export enum ConsolidationPhase {
  /** α (Alpha) - Freeze phase: Lock inputs, prevent new writes */
  ALPHA = 'ALPHA',
  /** β (Beta) - Process phase: Compute traces and transformations */
  BETA = 'BETA',
  /** γ (Gamma) - Re-derive phase: Regenerate derived state from raw data */
  GAMMA = 'GAMMA',
  /** δ (Delta) - Validate phase: Verify boundary conditions and integrity */
  DELTA = 'DELTA',
  /** ε (Epsilon) - Atomic-swap phase: Commit or abort the consolidated state */
  EPSILON = 'EPSILON',
  /** ζ (Zeta) - Resume phase: Release locks, return to normal operation */
  ZETA = 'ZETA'
}

/**
 * Phase descriptions for human readability
 */
export const PHASE_DESCRIPTIONS: Record<ConsolidationPhase, string> = {
  [ConsolidationPhase.ALPHA]: 'Freeze - Locking inputs',
  [ConsolidationPhase.BETA]: 'Process - Computing traces',
  [ConsolidationPhase.GAMMA]: 'Re-derive - Regenerating cognition',
  [ConsolidationPhase.DELTA]: 'Validate - Checking boundaries',
  [ConsolidationPhase.EPSILON]: 'Atomic-swap - Committing changes',
  [ConsolidationPhase.ZETA]: 'Resume - Normal operation'
};

/**
 * Ordered phases for traversal
 */
export const PHASE_ORDER: readonly ConsolidationPhase[] = [
  ConsolidationPhase.ALPHA,
  ConsolidationPhase.BETA,
  ConsolidationPhase.GAMMA,
  ConsolidationPhase.DELTA,
  ConsolidationPhase.EPSILON,
  ConsolidationPhase.ZETA
] as const;

/**
 * Phase transition result
 */
export interface PhaseTransitionResult {
  readonly success: boolean;
  readonly fromPhase: ConsolidationPhase;
  readonly toPhase: ConsolidationPhase;
  readonly timestamp: number;
  readonly tick: number;
  readonly reason?: string;
  readonly violations?: readonly PhaseViolation[];
}

/**
 * Phase violation - when an operation violates phase constraints
 */
export interface PhaseViolation {
  readonly type: PhaseViolationType;
  readonly phase: ConsolidationPhase;
  readonly operation: string;
  readonly severity: GateSeverity;
  readonly message: string;
  readonly timestamp: number;
}

/**
 * Types of phase violations
 */
export enum PhaseViolationType {
  /** Attempted write during ALPHA (freeze) phase */
  WRITE_DURING_FREEZE = 'WRITE_DURING_FREEZE',
  /** Attempted crystallize during ALPHA phase */
  CRYSTALLIZE_DURING_FREEZE = 'CRYSTALLIZE_DURING_FREEZE',
  /** Boundary shift exceeded limit during DELTA phase */
  BOUNDARY_EXCEEDED = 'BOUNDARY_EXCEEDED',
  /** Invalid phase transition attempted */
  INVALID_TRANSITION = 'INVALID_TRANSITION',
  /** Timeout during phase */
  PHASE_TIMEOUT = 'PHASE_TIMEOUT',
  /** Phase invariant violated */
  INVARIANT_VIOLATED = 'INVARIANT_VIOLATED'
}

/**
 * Constraints for each phase
 */
export interface PhaseConstraints {
  /** Maximum duration in ticks */
  readonly maxDuration: number;
  /** Whether writes are allowed */
  readonly allowWrites: boolean;
  /** Whether reads are allowed */
  readonly allowReads: boolean;
  /** Whether crystallization is allowed */
  readonly allowCrystallize: boolean;
  /** Whether boundary modifications are allowed */
  readonly allowBoundaryMod: boolean;
}

/**
 * Default constraints per phase
 * 
 * @l5-compliant Defines constraints but never enforces them
 */
export const PHASE_CONSTRAINTS: Record<ConsolidationPhase, PhaseConstraints> = {
  [ConsolidationPhase.ALPHA]: {
    maxDuration: 100,
    allowWrites: false,
    allowReads: true,
    allowCrystallize: false,
    allowBoundaryMod: false
  },
  [ConsolidationPhase.BETA]: {
    maxDuration: 500,
    allowWrites: false,
    allowReads: true,
    allowCrystallize: false,
    allowBoundaryMod: false
  },
  [ConsolidationPhase.GAMMA]: {
    maxDuration: 300,
    allowWrites: false,
    allowReads: true,
    allowCrystallize: false,
    allowBoundaryMod: false
  },
  [ConsolidationPhase.DELTA]: {
    maxDuration: 200,
    allowWrites: false,
    allowReads: true,
    allowCrystallize: false,
    allowBoundaryMod: false
  },
  [ConsolidationPhase.EPSILON]: {
    maxDuration: 50,
    allowWrites: true,
    allowReads: true,
    allowCrystallize: true,
    allowBoundaryMod: true
  },
  [ConsolidationPhase.ZETA]: {
    maxDuration: Infinity,
    allowWrites: true,
    allowReads: true,
    allowCrystallize: true,
    allowBoundaryMod: true
  }
};

/**
 * Valid phase transitions
 */
export const VALID_TRANSITIONS: ReadonlyMap<ConsolidationPhase, readonly ConsolidationPhase[]> = new Map([
  [ConsolidationPhase.ALPHA, [ConsolidationPhase.BETA, ConsolidationPhase.ZETA]],
  [ConsolidationPhase.BETA, [ConsolidationPhase.GAMMA, ConsolidationPhase.ZETA]],
  [ConsolidationPhase.GAMMA, [ConsolidationPhase.DELTA, ConsolidationPhase.ZETA]],
  [ConsolidationPhase.DELTA, [ConsolidationPhase.EPSILON, ConsolidationPhase.ZETA]],
  [ConsolidationPhase.EPSILON, [ConsolidationPhase.ZETA]],
  [ConsolidationPhase.ZETA, [ConsolidationPhase.ALPHA]]
]);

/**
 * Consolidation state for a single session
 */
export interface ConsolidationState {
  /** Current phase */
  readonly phase: ConsolidationPhase;
  /** Previous phase (for transition tracking) */
  readonly previousPhase?: ConsolidationPhase;
  /** Tick when current phase started */
  readonly phaseStartTick: number;
  /** Timestamp when current phase started */
  readonly phaseStartTime: number;
  /** Number of completed consolidation cycles */
  readonly cycleCount: number;
  /** Violations detected in current cycle */
  readonly violations: readonly PhaseViolation[];
  /** Whether currently in an active consolidation */
  readonly isConsolidating: boolean;
}

/**
 * Consolidation lifecycle manager
 * 
 * @provenance server/xi/XiConsolidationScheduler.ts::ConsolidationManager
 * @l5-compliant Observer-only - tracks phases but never forces transitions
 */
export class ConsolidationLifecycle {
  private currentPhase: ConsolidationPhase = ConsolidationPhase.ZETA;
  private previousPhase?: ConsolidationPhase;
  private phaseStartTick: number = 0;
  private phaseStartTime: number = Date.now();
  private cycleCount: number = 0;
  private violations: PhaseViolation[] = [];
  private transitionHistory: PhaseTransitionResult[] = [];
  private readonly maxHistorySize: number;
  
  constructor(maxHistorySize: number = 1000) {
    this.maxHistorySize = maxHistorySize;
  }
  
  /**
   * Get current consolidation state
   * 
   * @l5-compliant Pure accessor
   */
  getState(): ConsolidationState {
    return {
      phase: this.currentPhase,
      previousPhase: this.previousPhase,
      phaseStartTick: this.phaseStartTick,
      phaseStartTime: this.phaseStartTime,
      cycleCount: this.cycleCount,
      violations: [...this.violations],
      isConsolidating: this.currentPhase !== ConsolidationPhase.ZETA
    };
  }
  
  /**
   * Get current phase
   * 
   * @l5-compliant Pure accessor
   */
  getCurrentPhase(): ConsolidationPhase {
    return this.currentPhase;
  }
  
  /**
   * Get phase constraints
   * 
   * @l5-compliant Pure accessor
   */
  getPhaseConstraints(phase?: ConsolidationPhase): PhaseConstraints {
    return PHASE_CONSTRAINTS[phase ?? this.currentPhase];
  }
  
  /**
   * Check if a transition is valid
   * 
   * @l5-compliant Pure function
   */
  isValidTransition(from: ConsolidationPhase, to: ConsolidationPhase): boolean {
    const validTargets = VALID_TRANSITIONS.get(from);
    return validTargets?.includes(to) ?? false;
  }
  
  /**
   * Attempt a phase transition
   * 
   * @l5-compliant Records transition but never forces it - caller decides whether to proceed
   */
  transition(toPhase: ConsolidationPhase, tick: number, timestamp: number): PhaseTransitionResult {
    const fromPhase = this.currentPhase;
    
    if (!this.isValidTransition(fromPhase, toPhase)) {
      const result: PhaseTransitionResult = {
        success: false,
        fromPhase,
        toPhase,
        timestamp,
        tick,
        reason: `Invalid transition from ${fromPhase} to ${toPhase}`
      };
      this.transitionHistory.push(result);
      this.pruneHistory();
      return result;
    }
    
    this.previousPhase = fromPhase;
    this.currentPhase = toPhase;
    this.phaseStartTick = tick;
    this.phaseStartTime = timestamp;
    
    if (toPhase === ConsolidationPhase.ZETA && fromPhase !== ConsolidationPhase.ZETA) {
      this.cycleCount++;
      this.violations = [];
    }
    
    if (toPhase === ConsolidationPhase.ALPHA) {
      this.violations = [];
    }
    
    const result: PhaseTransitionResult = {
      success: true,
      fromPhase,
      toPhase,
      timestamp,
      tick
    };
    
    this.transitionHistory.push(result);
    this.pruneHistory();
    
    return result;
  }
  
  /**
   * Check if an operation is allowed in current phase
   * 
   * @l5-compliant Pure observation - returns whether allowed, never blocks
   */
  isOperationAllowed(operation: 'write' | 'read' | 'crystallize' | 'boundaryMod'): boolean {
    const constraints = this.getPhaseConstraints();
    switch (operation) {
      case 'write': return constraints.allowWrites;
      case 'read': return constraints.allowReads;
      case 'crystallize': return constraints.allowCrystallize;
      case 'boundaryMod': return constraints.allowBoundaryMod;
      default: return false;
    }
  }
  
  /**
   * Record a phase violation
   * 
   * @l5-compliant Records violation but never prevents the operation
   */
  recordViolation(
    type: PhaseViolationType,
    operation: string,
    severity: GateSeverity,
    message: string,
    timestamp: number
  ): PhaseViolation {
    const violation: PhaseViolation = {
      type,
      phase: this.currentPhase,
      operation,
      severity,
      message,
      timestamp
    };
    
    this.violations.push(violation);
    return violation;
  }
  
  /**
   * Check if current phase has timed out
   * 
   * @l5-compliant Pure observation
   */
  isPhaseTimedOut(currentTick: number): boolean {
    const constraints = this.getPhaseConstraints();
    if (constraints.maxDuration === Infinity) return false;
    return (currentTick - this.phaseStartTick) > constraints.maxDuration;
  }
  
  /**
   * Get elapsed ticks in current phase
   * 
   * @l5-compliant Pure accessor
   */
  getPhaseElapsedTicks(currentTick: number): number {
    return currentTick - this.phaseStartTick;
  }
  
  /**
   * Get current violations
   * 
   * @l5-compliant Pure accessor
   */
  getViolations(): readonly PhaseViolation[] {
    return [...this.violations];
  }
  
  /**
   * Get transition history
   * 
   * @l5-compliant Pure accessor
   */
  getTransitionHistory(count?: number): readonly PhaseTransitionResult[] {
    if (count) {
      return this.transitionHistory.slice(-count);
    }
    return [...this.transitionHistory];
  }
  
  /**
   * Force reset to ZETA phase (emergency abort)
   * 
   * @l5-compliant Resets state but doesn't undo memory operations
   */
  forceReset(tick: number, timestamp: number): PhaseTransitionResult {
    const fromPhase = this.currentPhase;
    this.previousPhase = fromPhase;
    this.currentPhase = ConsolidationPhase.ZETA;
    this.phaseStartTick = tick;
    this.phaseStartTime = timestamp;
    
    const result: PhaseTransitionResult = {
      success: true,
      fromPhase,
      toPhase: ConsolidationPhase.ZETA,
      timestamp,
      tick,
      reason: 'Force reset to ZETA',
      violations: [...this.violations]
    };
    
    this.violations = [];
    this.transitionHistory.push(result);
    this.pruneHistory();
    
    return result;
  }
  
  /**
   * Start a new consolidation cycle
   * 
   * @l5-compliant Convenience method for ZETA → ALPHA transition
   */
  beginConsolidation(tick: number, timestamp: number): PhaseTransitionResult {
    if (this.currentPhase !== ConsolidationPhase.ZETA) {
      return {
        success: false,
        fromPhase: this.currentPhase,
        toPhase: ConsolidationPhase.ALPHA,
        timestamp,
        tick,
        reason: `Cannot begin consolidation from phase ${this.currentPhase}`
      };
    }
    return this.transition(ConsolidationPhase.ALPHA, tick, timestamp);
  }
  
  /**
   * Prune history if over limit
   */
  private pruneHistory(): void {
    if (this.transitionHistory.length > this.maxHistorySize) {
      this.transitionHistory = this.transitionHistory.slice(-this.maxHistorySize);
    }
  }
}

/**
 * Singleton lifecycle instance
 */
let lifecycleInstance: ConsolidationLifecycle | null = null;

/**
 * Get the global consolidation lifecycle instance
 */
export function getConsolidationLifecycle(): ConsolidationLifecycle {
  if (!lifecycleInstance) {
    lifecycleInstance = new ConsolidationLifecycle();
  }
  return lifecycleInstance;
}

/**
 * Reset the global lifecycle (for testing)
 */
export function resetConsolidationLifecycle(): void {
  lifecycleInstance = null;
}
