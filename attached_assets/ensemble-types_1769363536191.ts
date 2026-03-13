/* ============================================================================
   NOVACORTEXOS: ENSEMBLE TYPE DEFINITIONS
   Version 1.2.3 — Parallel Ensemble Extension
   
   ============================================================================
   PURPOSE: Shared type definitions for ensemble cognition
   SCOPE: Used by both SX1 (observer) and NovaOracle (cognition) layers
   STATUS: CONSTITUTIONAL — Frozen after ratification
   ============================================================================
   
   This file provides canonical type definitions for parallel ensemble
   observation and cognition. SX1 imports these for MEASUREMENT.
   NovaOracle imports these for PRODUCTION.
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

import type {
  TaylorRing,
  AtlasZone,
  Hash256,
  EpochMs,
  NodeId,
  ActionClass,
  ConfidenceLevel,
  DiversityCollapse,
  JacobianComputationStatus,
  CoherenceStatus,
  DeformationZone,
} from './security-hardening.v1';

/* ============================================================================
   ENSEMBLE UNIT TYPES
   ============================================================================ */

/**
 * Unique identifier for an ensemble unit
 */
export type UnitId = string;

/**
 * Unique identifier for an ensemble
 */
export type EnsembleId = string;

/**
 * Unit access level for Jacobian computation
 */
export interface UnitAccessInfo {
  unitId: UnitId;
  hasHiddenStateAccess: boolean;
  hasEmbeddingApi: boolean;
  modelProvider?: string;
  modelVersion?: string;
}

/**
 * Individual ensemble unit state
 */
export interface EnsembleUnit {
  unitId: UnitId;
  ring: TaylorRing;
  phase: number;
  naturalFrequency: number;
  seed: number;
  accessInfo: UnitAccessInfo;
}

/**
 * Unit output after projection to constitutional space
 */
export interface UnitOutput {
  unitId: UnitId;
  projectedState: Float64Array;
  action: ClassifiedAction;
  deformation: DeformationMetrics;
  jacobian: JacobianResult;
  timestamp: EpochMs;
}

/* ============================================================================
   ACTION CLASSIFICATION
   ============================================================================ */

/**
 * Classified action from a unit
 */
export interface ClassifiedAction {
  action: ActionClass;
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  reasoning?: string;
}

/**
 * Agreement evaluation result
 */
export interface AgreementResult {
  unanimity: number;
  majorityAction: ActionClass;
  majorityConfidence: ConfidenceLevel;
  actionCounts: Record<ActionClass, number>;
  actionWeights: Record<ActionClass, number>;
  excludedUnits: UnitId[];
}

/* ============================================================================
   DEFORMATION METRICS
   ============================================================================ */

/**
 * Comprehensive deformation metrics for a unit
 */
export interface DeformationMetrics {
  distance: number;
  sensitivity: number;
  velocity: number;
  zone: DeformationZone;
  violations: string[];
  passed: boolean;
}

/* ============================================================================
   JACOBIAN TYPES
   ============================================================================ */

/**
 * Jacobian computation result
 */
export interface JacobianResult {
  status: JacobianComputationStatus;
  sigmaMin: number;
  sigmaMax: number;
  conditionNumber: number;
  confidencePenalty: number;
  wormFlag?: string;
}

/* ============================================================================
   PHASE COHERENCE
   ============================================================================ */

/**
 * Coherence measurement result
 */
export interface CoherenceResult {
  r: number;
  psi: number;
  status: CoherenceStatus;
  passed: boolean;
  margin: number;
  velocity: number;
}

/* ============================================================================
   DIVERSITY
   ============================================================================ */

/**
 * Diversity measurement result
 */
export interface DiversityResult {
  minPairwiseDistance: number;
  collapse: DiversityCollapse;
  includedCount: number;
  allDistances?: number[][];
}

/* ============================================================================
   ENSEMBLE STATE
   ============================================================================ */

/**
 * Complete ensemble state
 */
export interface EnsembleState {
  ensembleId: EnsembleId;
  ring: TaylorRing;
  units: EnsembleUnit[];
  cardinality: number;
  eventIndex: number;
  startTime: EpochMs;
  coherenceHistory: number[];
}

/* ============================================================================
   OBSERVATION TYPES
   ============================================================================ */

/**
 * Complete ensemble observation (SX1 output)
 */
export interface EnsembleObservation {
  observationId: string;
  ensembleId: EnsembleId;
  timestamp: EpochMs;
  eventIndex: number;
  
  unitResults: UnitObservationResult[];
  
  coherence: CoherenceResult;
  diversity: DiversityResult;
  agreement: AgreementResult;
  
  ensembleDeformation: {
    meanDistance: number;
    maxDistance: number;
    meanSensitivity: number;
    zone: DeformationZone;
  };
  
  excludedUnits: UnitId[];
  exclusionReasons: Map<UnitId, string>;
  
  gateResults: {
    deformationGate: boolean;
    jacobianGate: boolean;
    coherenceGate: boolean;
    diversityGate: boolean;
    overallPassed: boolean;
  };
  
  decision: {
    outcome: 'CONSOLIDATE' | 'ESCALATE' | 'HALT';
    action: ActionClass;
    confidence: ConfidenceLevel;
    consolidationWeights?: Map<UnitId, number>;
    escalateToTGA1?: boolean;
  };
  
  contentHash: Hash256;
  prevObservationHash: Hash256 | null;
}

/**
 * Per-unit observation result
 */
export interface UnitObservationResult {
  unitId: UnitId;
  phase: number;
  deformation: DeformationMetrics;
  jacobian: JacobianResult;
  action: ClassifiedAction;
  weight: number;
  excluded: boolean;
  exclusionReason?: string;
}

/* ============================================================================
   WORM TYPES
   ============================================================================ */

/**
 * Ensemble WORM record
 */
export interface EnsembleWormRecord {
  type: 'ENSEMBLE_OBSERVATION';
  observationId: string;
  ensembleId: EnsembleId;
  eventIndex: number;
  timestamp: EpochMs;
  
  unitCount: number;
  excludedCount: number;
  
  coherenceR: number;
  diversityMin: number;
  unanimity: number;
  
  decision: ActionClass;
  outcome: 'CONSOLIDATE' | 'ESCALATE' | 'HALT';
  
  gatesPassed: boolean;
  violations: string[];
  
  jacobianFlags: string[];
  
  observationHash: Hash256;
  prevRecordHash: Hash256 | null;
}

/* ============================================================================
   CONSTITUTIONAL ANCHOR
   ============================================================================ */

/**
 * Constitutional anchor definition (§4.1.1.1)
 */
export interface ConstitutionalAnchor {
  anchorId: string;
  establishedAt: EpochMs;
  projectedState: Float64Array;
  hash: Hash256;
  isSystem: boolean;
}

/**
 * Anchor status
 */
export type AnchorStatus = 
  | 'NOT_ESTABLISHED'
  | 'PENDING_PULSE_0'
  | 'ESTABLISHED_PENDING_WORM'
  | 'ESTABLISHED_WORM_COMMITTED'
  | 'VERIFIED';

/* ============================================================================
   TWO-PHASE WORM COMMITMENT (P0-A FIX)
   Constitutional requirement: Local chain advancement is separate from relay outcome
   ============================================================================ */

/**
 * Phase 1: Local canonical commitment
 * Chain ALWAYS advances regardless of relay status
 */
export interface WormLocalCommitment {
  record: EnsembleWormRecord;
  contentHash: Hash256;
  chainAdvanced: boolean;
  sequenceNumber: number;
  committedAt: EpochMs;
}

/**
 * Phase 2: Relay attempt record
 * Separate from local commitment — never truncates payload
 */
export interface WormRelayReceipt {
  observationId: string;
  attempted: boolean;
  success: boolean;
  endpoint: string;
  failureReason?: string;
  retryCount: number;
  lastAttemptAt: EpochMs;
  nextRetryAt?: EpochMs;
}

/**
 * Complete two-phase commitment
 */
export interface WormCommitment {
  phase1_local: WormLocalCommitment;
  phase2_relay: WormRelayReceipt;
}

/**
 * Relay retry policy
 */
export interface WormRelayPolicy {
  maxRetries: number;
  retryDelayMs: number;
  retryBackoffMultiplier: number;
  maxRetryDelayMs: number;
  preserveOnExhaustion: boolean;
  maxPendingRelays: number;
}

export const DEFAULT_RELAY_POLICY: WormRelayPolicy = {
  maxRetries: 3,
  retryDelayMs: 5000,
  retryBackoffMultiplier: 2,
  maxRetryDelayMs: 60000,
  preserveOnExhaustion: true,
  maxPendingRelays: 100,
};
