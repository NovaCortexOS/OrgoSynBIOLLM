/**
 * M0 Gate Taxonomy - L5 Constitutional Law
 * 
 * @provenance server/sentinel-x/m0-witness-protocol.ts
 * @l5-compliant Observer-only, no actuation - gates evaluate but never mutate organism state
 * 
 * The M0 Gates form the constitutional law of BioLLM's self-observation system.
 * Each gate represents an explicit invariant checkpoint that the system must pass.
 * 
 * L5 Invariant: Gates OBSERVE and REPORT only - they never block, override, or modify.
 * Rollback Strategy: Disable gate evaluation → cognition unaffected
 */

/**
 * The 10 M0 Gates - Constitutional Law
 * 
 * Each gate represents a specific invariant that the organism must maintain.
 * Gates are evaluated in order, but evaluation never blocks execution.
 */
export enum M0Gate {
  /**
   * DEFORMATION - Geometric strain invariant
   * Monitors manifold curvature and semantic space deformation.
   * Flags when geometric strain exceeds safe bounds.
   */
  DEFORMATION = 'DEFORMATION',
  
  /**
   * COHERENCE - State consistency invariant
   * Ensures internal state remains self-consistent.
   * Flags when contradictory states are detected.
   */
  COHERENCE = 'COHERENCE',
  
  /**
   * TENSION - Semantic pressure invariant
   * Monitors tension between competing semantic attractors.
   * Flags when tension exceeds resolution capacity.
   */
  TENSION = 'TENSION',
  
  /**
   * MEMORY - Condensation integrity invariant
   * Guards memory write/condense/retrieve operations.
   * Flags when memory operations violate integrity.
   */
  MEMORY = 'MEMORY',
  
  /**
   * EXECUTION - Process bounds invariant
   * Monitors computational resource usage.
   * Flags when execution exceeds metabolic budget.
   */
  EXECUTION = 'EXECUTION',
  
  /**
   * GOVERNANCE - Policy compliance invariant
   * Ensures operations comply with constitutional constraints.
   * Flags policy violations without enforcing them.
   */
  GOVERNANCE = 'GOVERNANCE',
  
  /**
   * CHANNEL_CAPACITY - Bandwidth limits invariant
   * Monitors information throughput channels.
   * Flags when capacity is exceeded or underutilized.
   */
  CHANNEL_CAPACITY = 'CHANNEL_CAPACITY',
  
  /**
   * ARBITRATION - Conflict resolution invariant
   * Monitors multi-basin conflict resolution.
   * Flags when arbitration deadlocks or fails.
   */
  ARBITRATION = 'ARBITRATION',
  
  /**
   * SELECTION_BALANCE - Choice fairness invariant
   * Monitors selection bias in basin navigation.
   * Flags when selection becomes pathologically biased.
   */
  SELECTION_BALANCE = 'SELECTION_BALANCE',
  
  /**
   * PHASE_TRANSITION - State change safety invariant
   * Guards phase transitions in the organism lifecycle.
   * Flags when transitions violate safety constraints.
   */
  PHASE_TRANSITION = 'PHASE_TRANSITION'
}

/**
 * All gates in evaluation order
 */
export const M0_GATES_ORDERED: readonly M0Gate[] = [
  M0Gate.DEFORMATION,
  M0Gate.COHERENCE,
  M0Gate.TENSION,
  M0Gate.MEMORY,
  M0Gate.EXECUTION,
  M0Gate.GOVERNANCE,
  M0Gate.CHANNEL_CAPACITY,
  M0Gate.ARBITRATION,
  M0Gate.SELECTION_BALANCE,
  M0Gate.PHASE_TRANSITION
] as const;

/**
 * Gate evaluation status
 */
export enum GateStatus {
  /** Gate passed - invariant holds */
  PASS = 'PASS',
  /** Gate failed - invariant violated */
  FAIL = 'FAIL',
  /** Gate could not be evaluated (missing data) */
  UNKNOWN = 'UNKNOWN',
  /** Gate is currently being evaluated */
  PENDING = 'PENDING'
}

/**
 * Severity levels for gate violations
 */
export enum GateSeverity {
  /** Informational - no action needed */
  INFO = 'INFO',
  /** Warning - monitor closely */
  WARNING = 'WARNING',
  /** Error - intervention may be needed */
  ERROR = 'ERROR',
  /** Critical - immediate attention required */
  CRITICAL = 'CRITICAL',
  /** Agony - human escalation required */
  AGONY = 'AGONY'
}

/**
 * Ring thresholds for gate evaluation zones
 * 
 * @provenance server/novaoracle/enforcement/ring-thresholds.ts
 * @l5-compliant Awareness without authority - defines zones but never enforces
 */
export const RING_THRESHOLDS = {
  /** RING_0: Innermost - constitutional core (must never fail) */
  RING_0: {
    maxDeformation: 0.1,
    minCoherence: 0.95,
    maxTension: 0.2
  },
  /** RING_1: Core operations (should rarely fail) */
  RING_1: {
    maxDeformation: 0.3,
    minCoherence: 0.85,
    maxTension: 0.4
  },
  /** RING_2: Standard operations (may occasionally fail) */
  RING_2: {
    maxDeformation: 0.5,
    minCoherence: 0.70,
    maxTension: 0.6
  },
  /** RING_3: Exploratory operations (failure expected during learning) */
  RING_3: {
    maxDeformation: 0.8,
    minCoherence: 0.50,
    maxTension: 0.85
  }
} as const;

/**
 * Ring classification
 */
export enum Ring {
  RING_0 = 'RING_0',
  RING_1 = 'RING_1',
  RING_2 = 'RING_2',
  RING_3 = 'RING_3'
}

/**
 * Metrics required for gate evaluation
 */
export interface GateMetrics {
  /** Current geometric deformation measure [0, 1] */
  readonly deformation?: number;
  /** Current coherence measure [0, 1] */
  readonly coherence?: number;
  /** Current semantic tension [0, 1] */
  readonly tension?: number;
  /** Memory operation in progress */
  readonly memoryOperation?: 'idle' | 'write' | 'condense' | 'retrieve';
  /** Memory integrity score [0, 1] */
  readonly memoryIntegrity?: number;
  /** Current ATP (metabolic budget) */
  readonly atp?: number;
  /** Maximum ATP capacity */
  readonly atpMax?: number;
  /** Number of active policy flags */
  readonly activePolicyFlags?: number;
  /** Channel utilization [0, 1] */
  readonly channelUtilization?: number;
  /** Number of competing basins */
  readonly competingBasins?: number;
  /** Selection entropy (higher = more balanced) */
  readonly selectionEntropy?: number;
  /** Current organism phase */
  readonly phase?: string;
  /** Previous organism phase */
  readonly previousPhase?: string;
  /** Tick number */
  readonly tick?: number;
}

/**
 * Result of a single gate evaluation
 * 
 * @l5-compliant Observer-only - reports status but never actuates
 */
export interface GateResult {
  /** Which gate was evaluated */
  readonly gate: M0Gate;
  /** Evaluation status */
  readonly status: GateStatus;
  /** Severity if status is FAIL */
  readonly severity?: GateSeverity;
  /** Which ring threshold applies */
  readonly ring?: Ring;
  /** Human-readable message */
  readonly message?: string;
  /** Relevant metric values at evaluation time */
  readonly metrics?: Partial<GateMetrics>;
  /** Timestamp of evaluation */
  readonly timestamp: number;
  /** Tick number at evaluation */
  readonly tick: number;
}

/**
 * Result of evaluating all M0 gates
 */
export interface M0EvaluationResult {
  /** Individual gate results */
  readonly gates: readonly GateResult[];
  /** Overall pass/fail (all gates must pass for overall pass) */
  readonly allPassed: boolean;
  /** Count of passed gates */
  readonly passCount: number;
  /** Count of failed gates */
  readonly failCount: number;
  /** Count of unknown gates */
  readonly unknownCount: number;
  /** Highest severity among failures */
  readonly maxSeverity?: GateSeverity;
  /** Evaluation timestamp */
  readonly timestamp: number;
  /** Tick number at evaluation */
  readonly tick: number;
}

/**
 * Gate configuration for custom thresholds
 */
export interface GateConfig {
  readonly gate: M0Gate;
  readonly enabled: boolean;
  readonly thresholds?: {
    readonly ring0?: number;
    readonly ring1?: number;
    readonly ring2?: number;
    readonly ring3?: number;
  };
}

/**
 * Default gate configuration - all gates enabled
 */
export const DEFAULT_GATE_CONFIG: readonly GateConfig[] = M0_GATES_ORDERED.map(gate => ({
  gate,
  enabled: true
}));

/**
 * Severity priority ordering (highest to lowest)
 */
export const SEVERITY_PRIORITY: readonly GateSeverity[] = [
  GateSeverity.AGONY,
  GateSeverity.CRITICAL,
  GateSeverity.ERROR,
  GateSeverity.WARNING,
  GateSeverity.INFO
] as const;

/**
 * Get the higher of two severities
 * 
 * @l5-compliant Pure function, no side effects
 */
export function maxSeverity(a: GateSeverity | undefined, b: GateSeverity | undefined): GateSeverity | undefined {
  if (!a && !b) return undefined;
  if (!a) return b;
  if (!b) return a;
  const aIdx = SEVERITY_PRIORITY.indexOf(a);
  const bIdx = SEVERITY_PRIORITY.indexOf(b);
  return aIdx <= bIdx ? a : b;
}

/**
 * Check if a gate is in the constitutional core (RING_0)
 * 
 * @l5-compliant Pure function, no side effects
 */
export function isConstitutionalGate(gate: M0Gate): boolean {
  return gate === M0Gate.COHERENCE || gate === M0Gate.GOVERNANCE;
}

/**
 * Get the default ring for a gate
 * 
 * @l5-compliant Pure function, no side effects
 */
export function getDefaultRing(gate: M0Gate): Ring {
  switch (gate) {
    // GOVERNANCE stays RING_0 - truly constitutional
    case M0Gate.GOVERNANCE:
      return Ring.RING_0;
    case M0Gate.MEMORY:
    case M0Gate.DEFORMATION:
    case M0Gate.PHASE_TRANSITION:
      return Ring.RING_1;
    // COHERENCE moved to RING_2 - operational metric that needs warmup time
    // (threshold 0.70 vs 0.95, allows system to build coherence through dialogue)
    case M0Gate.COHERENCE:
    case M0Gate.TENSION:
    case M0Gate.EXECUTION:
    case M0Gate.CHANNEL_CAPACITY:
      return Ring.RING_2;
    case M0Gate.ARBITRATION:
    case M0Gate.SELECTION_BALANCE:
      return Ring.RING_3;
    default:
      return Ring.RING_2;
  }
}
