/**
 * PARALLEL_ENSEMBLE_EXTENSION_v1.2.3 — Type Definitions
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * SHARED between NovaOracle (actor) and SX1 (observer)
 * This file contains ONLY type definitions — NO executable logic
 */

export type ActionClass = 'APPROVE' | 'DENY' | 'ESCALATE' | 'DEFER';

export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ClassifiedAction {
  action: ActionClass;
  confidence: ConfidenceLevel;
  rationale?: string;
  requestedInfo?: string[];
  timestamp: number;
}

export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';

export interface EnsembleUnit {
  unitId: string;
  ring: TaylorRing;
  phase: number;
  naturalFrequency: number;
  output: Float64Array;
  classifiedAction: ClassifiedAction;
  constitutionallyValid?: boolean;
}

export interface EnsembleState {
  ensembleId: string;
  cardinality: number;
  units: EnsembleUnit[];
  ensembleRing: TaylorRing;
  phases: number[];
  coherence?: number;
  meanPhase?: number;
  consolidationReady: boolean;
  lastConsolidation: number;
  coherenceTimeout: CoherenceTimeoutState;
}

export type RecombinationStrategy = 
  | 'EQUAL_WEIGHT'
  | 'DEFORMATION_INVERSE'
  | 'PHASE_COHERENT'
  | 'QUORUM_GATE';

export type DisagreementResponse =
  | { action: 'CONSOLIDATE_HIGH'; confidence: 'HIGH'; flagDissent: false }
  | { action: 'CONSOLIDATE_MEDIUM'; confidence: 'MEDIUM'; flagDissent: true; dissenter: string }
  | { action: 'ESCALATE_TGA1'; allOutputsVisible: true }
  | { action: 'HALT'; requireHumanResolution: true };

export type DiversityCollapse = 'NONE' | 'SOFT_COLLAPSE' | 'HARD_COLLAPSE';

export interface ConsolidatedOutput {
  ensembleId: string;
  output: Float64Array;
  classifiedAction: ClassifiedAction;
  strategy: RecombinationStrategy;
  weights: number[];
  agreement: number;
  timestamp: number;
}

export interface DeferralChain {
  consecutiveDeferrals: number;
  requestedInfoHistory: string[][];
  maxChain: number;
}

export type EpochMs = number;
export type EnsembleId = string;
export type UnitId = string;
export type Hash256 = string;

/**
 * P0-A: Coherence Timeout State
 * §11: Timeout MUST trigger escalation if r < syncThreshold after timeout expires
 */
export interface CoherenceTimeoutState {
  startedAt: EpochMs;
  timeoutMs: number;
  extensionsUsed: number;
  maxExtensions: number;
  lastCoherenceCheck: EpochMs;
  lastCoherenceValue: number;
  timedOut: boolean;
}

/**
 * P0-C: Persistent Deferral Record for cross-cycle tracking
 * §B3: 3 consecutive deferrals → ESCALATE_TGA1
 */
export interface PersistentDeferralRecord {
  ensembleId: EnsembleId;
  chainId: string;
  startedAt: EpochMs;
  lastDeferralAt: EpochMs;
  consecutiveDeferrals: number;
  requestedInfoHistory: string[][];
  exhausted: boolean;
  escalatedAt?: EpochMs;
  resolvedAt?: EpochMs;
  resolvedBy?: 'ACTION_CHANGE' | 'TGA1_OVERRIDE' | 'TIMEOUT';
}

/**
 * P0-C: Deferral Store Interface
 */
export interface DeferralStore {
  get(ensembleId: EnsembleId): Promise<PersistentDeferralRecord | null>;
  set(record: PersistentDeferralRecord): Promise<void>;
  delete(ensembleId: EnsembleId): Promise<void>;
  getAll(): Promise<PersistentDeferralRecord[]>;
}

export type JacobianComputationStatus = 
  | 'CONVERGED'
  | 'REGULARIZED'
  | 'APPROXIMATE'
  | 'UNAVAILABLE_API'
  | 'FAILED';

export interface SX1Measurements {
  deformations: number[];
  sensitivities?: number[];
  velocities?: number[];
  jacobianViolation: boolean[];
  catastrophic: boolean[];
  coherence: number;
  meanPhase: number;
  diversityCollapse: DiversityCollapse;
  jacobianStatus: JacobianComputationStatus[];
}

export interface SX1Interface {
  observeEnsemble(state: EnsembleState): Promise<SX1Measurements>;
}

export type EnsembleCycleStatus = 
  | 'CONSOLIDATED' 
  | 'HALT' 
  | 'ESCALATE' 
  | 'INPUT_REJECTED' 
  | 'COHERENCE_TIMEOUT' 
  | 'PENDING_SX1'
  | 'EVOLVING'
  | 'SINGLE_UNIT_MODE_REQUIRED'
  | 'TERMINAL';

export interface EscalationDetails {
  type: 'TGA1_REQUIRED' | 'DEFERRAL_EXHAUSTED' | 'COHERENCE_TIMEOUT' | 'SX1_UNAVAILABLE' | 'COHERENCE_TIMEOUT_TERMINAL';
  reason: string;
  timeoutExpired?: boolean;
  coherence?: number;
  threshold?: number;
  extensionsUsed?: number;
  chainId?: string;
  deferralCount?: number;
}

export interface EnsembleCycleResult {
  status: EnsembleCycleStatus;
  output?: ConsolidatedOutput;
  reason?: string;
  unitId?: number;
  disagreement?: DisagreementResponse;
  excluded?: number[];
  chain?: DeferralChain;
  coherence?: number;
  phasesEvolved?: boolean;
  escalation?: EscalationDetails;
}
