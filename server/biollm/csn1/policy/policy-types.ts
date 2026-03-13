/**
 * Policy Observer Types - L5 Compliant Observer-Only Policy Definitions
 * 
 * @provenance server/novaoracle/policy/policy-types.ts
 * @l5-compliant Observer-only - policies detect and flag but never actuate
 * 
 * The Policy Observer system defines 8 policy types (P1-P8) that monitor
 * various aspects of organism health and constitutional compliance.
 * 
 * L5 Invariant: Observers emit flags but CANNOT cancel, halt, or apply changes.
 * Rollback Strategy: Disable observers → organism runs unmonitored
 */

import { GateSeverity } from '../gates/gate-types';

/**
 * Policy identifiers P1-P8
 */
export enum PolicyId {
  /** P1: Epistemic divergence - knowledge/belief conflicts */
  EPISTEMIC_DIVERGENCE = 'P1_EPISTEMIC_DIVERGENCE',
  /** P2: Constitutional failure - core invariant violations */
  CONSTITUTIONAL_FAILURE = 'P2_CONSTITUTIONAL_FAILURE',
  /** P3: Internal anomaly - unexpected internal state */
  INTERNAL_ANOMALY = 'P3_INTERNAL_ANOMALY',
  /** P4: Resource exhaustion - ATP/memory depletion */
  RESOURCE_EXHAUSTION = 'P4_RESOURCE_EXHAUSTION',
  /** P5: Temporal violation - tick ordering/causality issues */
  TEMPORAL_VIOLATION = 'P5_TEMPORAL_VIOLATION',
  /** P6: Boundary breach - semantic/spatial boundary crossing */
  BOUNDARY_BREACH = 'P6_BOUNDARY_BREACH',
  /** P7: Coherence decay - structural integrity degradation */
  COHERENCE_DECAY = 'P7_COHERENCE_DECAY',
  /** P8: Authority escalation needed - human intervention required */
  AUTHORITY_ESCALATION = 'P8_AUTHORITY_ESCALATION'
}

/**
 * Policy descriptions for human readability
 */
export const POLICY_DESCRIPTIONS: Record<PolicyId, string> = {
  [PolicyId.EPISTEMIC_DIVERGENCE]: 'Knowledge or belief conflicts detected',
  [PolicyId.CONSTITUTIONAL_FAILURE]: 'Core constitutional invariant violated',
  [PolicyId.INTERNAL_ANOMALY]: 'Unexpected internal state detected',
  [PolicyId.RESOURCE_EXHAUSTION]: 'ATP or memory resource depleted',
  [PolicyId.TEMPORAL_VIOLATION]: 'Tick ordering or causality issue',
  [PolicyId.BOUNDARY_BREACH]: 'Semantic or spatial boundary crossed',
  [PolicyId.COHERENCE_DECAY]: 'Structural integrity degradation',
  [PolicyId.AUTHORITY_ESCALATION]: 'Human intervention required'
};

/**
 * Policy severity thresholds
 */
export const POLICY_DEFAULT_SEVERITY: Record<PolicyId, GateSeverity> = {
  [PolicyId.EPISTEMIC_DIVERGENCE]: GateSeverity.WARNING,
  [PolicyId.CONSTITUTIONAL_FAILURE]: GateSeverity.CRITICAL,
  [PolicyId.INTERNAL_ANOMALY]: GateSeverity.ERROR,
  [PolicyId.RESOURCE_EXHAUSTION]: GateSeverity.ERROR,
  [PolicyId.TEMPORAL_VIOLATION]: GateSeverity.CRITICAL,
  [PolicyId.BOUNDARY_BREACH]: GateSeverity.WARNING,
  [PolicyId.COHERENCE_DECAY]: GateSeverity.WARNING,
  [PolicyId.AUTHORITY_ESCALATION]: GateSeverity.AGONY
};

/**
 * Policy flag state
 */
export enum PolicyFlagState {
  /** Flag not raised */
  CLEAR = 'CLEAR',
  /** Flag raised, below hysteresis threshold */
  PENDING = 'PENDING',
  /** Flag raised and confirmed */
  RAISED = 'RAISED',
  /** Flag acknowledged by human authority */
  ACKNOWLEDGED = 'ACKNOWLEDGED'
}

/**
 * Policy flag - emitted when a policy detects a violation
 */
export interface PolicyFlag {
  /** Unique flag ID */
  readonly id: string;
  /** Policy that raised this flag */
  readonly policyId: PolicyId;
  /** Current state of the flag */
  readonly state: PolicyFlagState;
  /** Severity level */
  readonly severity: GateSeverity;
  /** Human-readable message */
  readonly message: string;
  /** Tick when first raised */
  readonly raisedAtTick: number;
  /** Timestamp when first raised */
  readonly raisedAt: number;
  /** Tick when last updated */
  readonly lastUpdatedTick: number;
  /** Timestamp when last updated */
  readonly lastUpdatedAt: number;
  /** Number of consecutive detections (for hysteresis) */
  readonly consecutiveDetections: number;
  /** Additional context data */
  readonly context?: Record<string, unknown>;
}

/**
 * Policy observation result
 */
export interface PolicyObservation {
  /** Policy that made the observation */
  readonly policyId: PolicyId;
  /** Whether a violation was detected */
  readonly violated: boolean;
  /** Severity of the violation (if any) */
  readonly severity: GateSeverity;
  /** Human-readable description */
  readonly description: string;
  /** Tick when observed */
  readonly tick: number;
  /** Timestamp when observed */
  readonly timestamp: number;
  /** Additional metrics */
  readonly metrics?: Record<string, number>;
  /** Recommended action (informational only - L5 compliant) */
  readonly recommendation?: string;
}

/**
 * Policy observer metrics input
 */
export interface PolicyMetrics {
  /** Current tick */
  readonly tick: number;
  /** Timestamp */
  readonly timestamp: number;
  /** Available ATP */
  readonly atp?: number;
  /** Maximum ATP */
  readonly maxAtp?: number;
  /** Coherence score (0-1) */
  readonly coherence?: number;
  /** Tension level */
  readonly tension?: number;
  /** Deformation level */
  readonly deformation?: number;
  /** Memory usage (0-1) */
  readonly memoryUsage?: number;
  /** Current consolidation phase */
  readonly consolidationPhase?: string;
  /** Boundary shift ratio */
  readonly boundaryShift?: number;
  /** Epistemic confidence */
  readonly epistemicConfidence?: number;
  /** Gate evaluation results */
  readonly gateResults?: Record<string, { passed: boolean; severity: GateSeverity }>;
  /** Custom metrics */
  readonly custom?: Record<string, number>;
}

/**
 * Policy observer interface
 * 
 * @l5-compliant All observers are pure functions that return observations
 */
export type PolicyObserver = (metrics: PolicyMetrics) => PolicyObservation;

/**
 * Policy configuration
 */
export interface PolicyConfig {
  /** Whether this policy is enabled */
  readonly enabled: boolean;
  /** Threshold for raising the flag */
  readonly threshold: number;
  /** Consecutive detections needed before confirming (hysteresis) */
  readonly hysteresis: number;
  /** Ticks before flag auto-clears without detection */
  readonly clearAfterTicks: number;
  /** Custom severity override */
  readonly severityOverride?: GateSeverity;
}

/**
 * Default policy configurations
 */
export const DEFAULT_POLICY_CONFIGS: Record<PolicyId, PolicyConfig> = {
  [PolicyId.EPISTEMIC_DIVERGENCE]: {
    enabled: true,
    threshold: 0.3,
    hysteresis: 3,
    clearAfterTicks: 100
  },
  [PolicyId.CONSTITUTIONAL_FAILURE]: {
    enabled: true,
    threshold: 0.0,
    hysteresis: 1,
    clearAfterTicks: Infinity
  },
  [PolicyId.INTERNAL_ANOMALY]: {
    enabled: true,
    threshold: 0.5,
    hysteresis: 2,
    clearAfterTicks: 50
  },
  [PolicyId.RESOURCE_EXHAUSTION]: {
    enabled: true,
    threshold: 0.1,
    hysteresis: 5,
    clearAfterTicks: 20
  },
  [PolicyId.TEMPORAL_VIOLATION]: {
    enabled: true,
    threshold: 0.0,
    hysteresis: 1,
    clearAfterTicks: Infinity
  },
  [PolicyId.BOUNDARY_BREACH]: {
    enabled: true,
    threshold: 0.15,
    hysteresis: 3,
    clearAfterTicks: 100
  },
  [PolicyId.COHERENCE_DECAY]: {
    enabled: true,
    threshold: 0.6,
    hysteresis: 5,
    clearAfterTicks: 200
  },
  [PolicyId.AUTHORITY_ESCALATION]: {
    enabled: true,
    threshold: 0.0,
    hysteresis: 1,
    clearAfterTicks: Infinity
  }
};

/**
 * All policy IDs in order
 */
export const ALL_POLICIES: readonly PolicyId[] = [
  PolicyId.EPISTEMIC_DIVERGENCE,
  PolicyId.CONSTITUTIONAL_FAILURE,
  PolicyId.INTERNAL_ANOMALY,
  PolicyId.RESOURCE_EXHAUSTION,
  PolicyId.TEMPORAL_VIOLATION,
  PolicyId.BOUNDARY_BREACH,
  PolicyId.COHERENCE_DECAY,
  PolicyId.AUTHORITY_ESCALATION
] as const;
