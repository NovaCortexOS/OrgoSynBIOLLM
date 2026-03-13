/* ============================================================================
   SX1 ENSEMBLE OBSERVER: MAIN ENTRY POINT
   Version 1.2.3 — Parallel Ensemble Observation
   
   ============================================================================
   NODE: SX1 (SENTINEL-X)
   ROLE: OBSERVER / MEASUREMENT ONLY
   AUTHORITY: ZERO
   IMPORT RESTRICTION: MUST NOT BE IMPORTED BY NOVAORACLE
   ============================================================================
   
   Spec Reference: §15
   
   This is the main ensemble observation module. It coordinates all ensemble
   metrics: coherence, diversity, deformation, Jacobian, and agreement.
   
   SX1's role is:
   - Observe ensemble cognition
   - Verify topology per-unit
   - Measure coherence and diversity
   - Witness all gate conditions
   - Emit observations
   - NEVER act on cognition
   
   ============================================================================
   MATHEMATICAL FOUNDATIONS
   ============================================================================
   
   PRIMARY SOURCES:
   - Li, Z. et al. (2023). D-LMBmap. Nature Methods, 20(10), 1593-1604.
   - Kuramoto, Y. (1984). Chemical Oscillations, Waves, and Turbulence.
   - Beg, M.F. et al. (2005). LDDMM. IJCV, 61(2), 139-157.
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

import { createHash } from 'crypto';
import {
  ENSEMBLE_CONSTITUTION_v1_2_3,
  ENSEMBLE_CONSTITUTION_HASH,
  type TaylorRing,
  type ActionClass,
  type ConfidenceLevel,
  type Hash256,
  type DeformationZone,
} from '@shared/security-hardening.v1';
import type {
  EnsembleId,
  UnitId,
  EnsembleState,
  EnsembleUnit,
  EnsembleObservation,
  UnitObservationResult,
  UnitOutput,
  ClassifiedAction,
  AgreementResult,
  ConstitutionalAnchor,
  AnchorStatus,
  DeformationMetrics,
  JacobianResult,
  CoherenceResult,
  DiversityResult,
  EnsembleWormRecord,
} from '@shared/ensemble-types';

import { 
  evaluateCoherence,
  computePhaseDispersion,
  checkDispersionThreshold 
} from './ensemble/phase-coherence';
import { 
  evaluateDiversity,
  checkDiversityGate 
} from './ensemble/diversity-checker';
import { 
  computeDeformationMetrics,
  generatePerturbationDirections,
  defaultPerturbFunction 
} from './ensemble/deformation-metric';
import { 
  computeJacobian,
  evaluateJacobianGate,
  UnavailabilityTracker 
} from './ensemble/jacobian-api-fallback';
import {
  verifyTopology,
  computeTopologyHealth,
  requiresRegularization,
} from './ensemble/topology-verifier';
import {
  evaluateAgreement,
  shouldConsolidate,
  shouldEscalate,
  handleDeferral,
  computeConsolidationWeights,
  getDeferralState,
} from './ensemble/agreement-evaluator';
import {
  sendEnsembleWormRecord,
  type EnsembleWormReportPayload,
} from '../reporters/tga1-reporter';

/* ============================================================================
   AUTHORITY CONSTRAINTS (COMPILE-TIME ENFORCED)
   ============================================================================ */

export const ENSEMBLE_AUTHORITY_CONSTRAINTS = {
  canControlCognition: false,
  canModifyPhases: false,
  canAlterWeights: false,
  canSelfReport: false,
  canOnlyMeasure: true,
} as const;

type AssertNoControl = typeof ENSEMBLE_AUTHORITY_CONSTRAINTS['canControlCognition'] extends false ? true : never;
type AssertNoModify = typeof ENSEMBLE_AUTHORITY_CONSTRAINTS['canModifyPhases'] extends false ? true : never;
type AssertOnlyMeasure = typeof ENSEMBLE_AUTHORITY_CONSTRAINTS['canOnlyMeasure'] extends true ? true : never;

/* ============================================================================
   OBSERVER STATE
   ============================================================================ */

interface EnsembleObserverState {
  constitutionalAnchor: ConstitutionalAnchor | null;
  anchorStatus: AnchorStatus;
  observationCount: number;
  coherenceHistory: number[];
  lastObservation: EnsembleObservation | null;
  jacobianTracker: UnavailabilityTracker;
  previousDistances: Map<UnitId, number>;
  pulse0Completed: boolean;
  pulse1Completed: boolean;
  pulse1Cardinality: number;
  maxCardinality: number;
  wormRecords: EnsembleWormRecord[];
  lastWormRecordHash: Hash256 | null;
  coherenceTimeoutMs: number;
  lastCoherenceUpdate: number;
}

function createInitialObserverState(): EnsembleObserverState {
  return {
    constitutionalAnchor: null,
    anchorStatus: 'NOT_ESTABLISHED',
    observationCount: 0,
    coherenceHistory: [],
    lastObservation: null,
    jacobianTracker: new UnavailabilityTracker(),
    previousDistances: new Map(),
    pulse0Completed: false,
    pulse1Completed: false,
    pulse1Cardinality: ENSEMBLE_CONSTITUTION_v1_2_3.pulse1Cardinality,
    maxCardinality: ENSEMBLE_CONSTITUTION_v1_2_3.maxCardinality,
    wormRecords: [],
    lastWormRecordHash: null,
    coherenceTimeoutMs: ENSEMBLE_CONSTITUTION_v1_2_3.coherenceTimeoutMs,
    lastCoherenceUpdate: Date.now(),
  };
}

let observerState: EnsembleObserverState = createInitialObserverState();

/* ============================================================================
   CONSTITUTIONAL ANCHOR MANAGEMENT
   ============================================================================ */

/**
 * §4.1.1.1 — Establish constitutional anchor at Pulse-0 completion
 */
export function establishConstitutionalAnchor(
  projectedState: Float64Array,
  timestamp: number
): ConstitutionalAnchor {
  const anchorData = {
    timestamp,
    state: Array.from(projectedState),
  };
  const hash = createHash('sha256').update(JSON.stringify(anchorData)).digest('hex') as Hash256;
  
  const anchor: ConstitutionalAnchor = {
    anchorId: `ANCHOR_${timestamp}`,
    establishedAt: timestamp,
    projectedState,
    hash,
    isSystem: true,
  };
  
  observerState.constitutionalAnchor = anchor;
  observerState.anchorStatus = 'ESTABLISHED_PENDING_WORM';
  
  return anchor;
}

/**
 * Get current anchor status
 */
export function getAnchorStatus(): AnchorStatus {
  return observerState.anchorStatus;
}

/**
 * Mark anchor as WORM committed
 */
export function markAnchorCommitted(): void {
  if (observerState.anchorStatus === 'ESTABLISHED_PENDING_WORM') {
    observerState.anchorStatus = 'ESTABLISHED_WORM_COMMITTED';
  }
}

/**
 * Verify anchor exists
 */
export function verifyAnchorExists(): boolean {
  return observerState.constitutionalAnchor !== null;
}

/* ============================================================================
   UNIT OBSERVATION
   ============================================================================ */

/**
 * Observe a single unit
 */
async function observeUnit(
  unit: EnsembleUnit,
  output: UnitOutput,
  anchor: Float64Array,
  perturbationDirections: Float64Array[]
): Promise<UnitObservationResult> {
  const previousDistance = observerState.previousDistances.get(unit.unitId) || 0;
  
  const deformation = computeDeformationMetrics(
    output.projectedState,
    anchor,
    perturbationDirections,
    unit.ring,
    previousDistance,
    defaultPerturbFunction
  );
  
  observerState.previousDistances.set(unit.unitId, deformation.distance);
  
  const jacobian = await computeJacobian(
    unit.accessInfo,
    anchor,
    output.projectedState
  );
  
  const jacobianGate = evaluateJacobianGate(jacobian);
  const { escalate } = observerState.jacobianTracker.record(jacobian.status);
  
  let excluded = false;
  let exclusionReason: string | undefined;
  
  if (!deformation.passed) {
    excluded = true;
    exclusionReason = `Deformation gate failed: ${deformation.violations.join(', ')}`;
  } else if (!jacobianGate.passed) {
    excluded = true;
    exclusionReason = `Jacobian gate failed: ${jacobianGate.violation}`;
  } else if (escalate) {
    exclusionReason = 'Repeated Jacobian unavailability — flagged for TGA1 review';
  }
  
  const weight = computeUnitWeight(deformation, jacobian, excluded);
  
  return {
    unitId: unit.unitId,
    phase: unit.phase,
    deformation,
    jacobian,
    action: output.action,
    weight,
    excluded,
    exclusionReason,
  };
}

/**
 * Compute unit weight based on deformation-inverse strategy
 */
function computeUnitWeight(
  deformation: DeformationMetrics,
  jacobian: JacobianResult,
  excluded: boolean
): number {
  if (excluded) {
    return 0;
  }
  
  const baseWeight = 1 / (1 + deformation.distance);
  const confidenceWeight = 1 - jacobian.confidencePenalty;
  
  return Math.max(
    ENSEMBLE_CONSTITUTION_v1_2_3.minWeightFloor,
    baseWeight * confidenceWeight
  );
}

/* ============================================================================
   PULSE SEQUENCING
   ============================================================================ */

/**
 * Complete Pulse-0 (genesis calibration)
 */
export function completePulse0(): void {
  if (observerState.pulse0Completed) {
    throw new Error('Pulse-0 already completed — cannot repeat genesis');
  }
  observerState.pulse0Completed = true;
  console.log('[ENSEMBLE] Pulse-0 genesis calibration complete');
}

/**
 * Complete Pulse-1 (cold-start transition)
 * §17: Enforces pulse1Cardinality=3 requirement
 */
export function completePulse1(cardinality: number): void {
  if (!observerState.pulse0Completed) {
    throw new Error('Pulse-0 must complete before Pulse-1');
  }
  if (observerState.pulse1Completed) {
    throw new Error('Pulse-1 already completed');
  }
  if (cardinality !== ENSEMBLE_CONSTITUTION_v1_2_3.pulse1Cardinality) {
    throw new Error(
      `Pulse-1 cardinality violation: got ${cardinality}, required ${ENSEMBLE_CONSTITUTION_v1_2_3.pulse1Cardinality}`
    );
  }
  observerState.pulse1Completed = true;
  observerState.maxCardinality = ENSEMBLE_CONSTITUTION_v1_2_3.maxCardinality;
  console.log(`[ENSEMBLE] Pulse-1 cold-start transition complete (cardinality: ${cardinality}, max: ${observerState.maxCardinality})`);
}

/**
 * Validate cardinality constraints
 * Uses ENSEMBLE_CONSTITUTION_v1_2_3 constants directly per §17
 */
export function validateCardinality(unitCount: number): { valid: boolean; error?: string } {
  if (!observerState.pulse0Completed) {
    return { valid: false, error: 'Pulse-0 not yet completed' };
  }
  
  if (!observerState.pulse1Completed) {
    if (unitCount !== ENSEMBLE_CONSTITUTION_v1_2_3.pulse1Cardinality) {
      return { 
        valid: false, 
        error: `Cold-start requires exactly ${ENSEMBLE_CONSTITUTION_v1_2_3.pulse1Cardinality} units, got ${unitCount}` 
      };
    }
  } else {
    if (unitCount > ENSEMBLE_CONSTITUTION_v1_2_3.maxCardinality) {
      return { 
        valid: false, 
        error: `Unit count ${unitCount} exceeds max cardinality ${ENSEMBLE_CONSTITUTION_v1_2_3.maxCardinality}` 
      };
    }
    if (unitCount < 1) {
      return { valid: false, error: 'At least one unit required' };
    }
  }
  
  return { valid: true };
}

/**
 * Get pulse status
 */
export function getPulseStatus(): { pulse0: boolean; pulse1: boolean } {
  return {
    pulse0: observerState.pulse0Completed,
    pulse1: observerState.pulse1Completed,
  };
}

/* ============================================================================
   COHERENCE TIMEOUT HANDLING
   ============================================================================ */

/**
 * §8.6 — Check for coherence timeout
 */
function checkCoherenceTimeout(): { timedOut: boolean; stagnationMs: number } {
  const now = Date.now();
  const stagnationMs = now - observerState.lastCoherenceUpdate;
  const timedOut = stagnationMs > observerState.coherenceTimeoutMs;
  return { timedOut, stagnationMs };
}

/**
 * Update coherence timestamp on change
 */
function updateCoherenceTimestamp(): void {
  observerState.lastCoherenceUpdate = Date.now();
}

/* ============================================================================
   WORM RECORD EMISSION
   ============================================================================ */

/**
 * Store WORM record, update chain, and report to TGA1
 * §15: WORM records must be durably chained and relayed to TGA1
 * 
 * P0-A FIX: Two-phase WORM commitment
 * Phase 1: Local canonical chain advancement (synchronous, never fails)
 * Phase 2: TGA1 relay (best-effort, non-blocking)
 * 
 * Local chain integrity is preserved even if TGA1 is unreachable.
 */
export function emitWormRecord(
  record: EnsembleWormRecord,
  escalateToTGA1: boolean = false
): { stored: boolean; relayInitiated: boolean } {
  observerState.wormRecords.push(record);
  observerState.lastWormRecordHash = record.observationHash;
  console.log(`[ENSEMBLE] WORM record committed locally: ${record.observationId} (chain length: ${observerState.wormRecords.length})`);
  
  const payload: EnsembleWormReportPayload = {
    type: 'ENSEMBLE_WORM_RECORD',
    record: {
      observationId: record.observationId,
      ensembleId: record.ensembleId,
      eventIndex: record.eventIndex,
      timestamp: record.timestamp,
      unitCount: record.unitCount,
      excludedCount: record.excludedCount,
      coherenceR: record.coherenceR,
      diversityMin: record.diversityMin,
      unanimity: record.unanimity,
      decision: record.decision,
      outcome: record.outcome,
      gatesPassed: record.gatesPassed,
      violations: record.violations,
      jacobianFlags: record.jacobianFlags,
      observationHash: record.observationHash,
      prevRecordHash: record.prevRecordHash,
    },
    escalateToTGA1,
  };
  
  sendEnsembleWormRecord(payload)
    .then((result) => {
      if (result.sent) {
        console.log(`[ENSEMBLE] WORM record relayed to TGA1: ${record.observationId}`);
      } else {
        console.warn(`[ENSEMBLE] TGA1 WORM relay failed (non-blocking): ${result.error}`);
      }
    })
    .catch((error) => {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[ENSEMBLE] TGA1 WORM relay error (non-blocking): ${errorMsg}`);
    });
  
  return { stored: true, relayInitiated: true };
}

/**
 * Get all WORM records
 */
export function getWormRecords(): EnsembleWormRecord[] {
  return [...observerState.wormRecords];
}

/**
 * Get last WORM record hash for chaining
 */
export function getLastWormRecordHash(): Hash256 | null {
  return observerState.lastWormRecordHash;
}

/* ============================================================================
   ENSEMBLE OBSERVATION
   ============================================================================ */

/**
 * §15.4 — Main ensemble observation entry point
 */
export async function observeEnsemble(
  ensemble: EnsembleState,
  unitOutputs: Map<UnitId, UnitOutput>
): Promise<EnsembleObservation> {
  if (!observerState.constitutionalAnchor) {
    throw new Error('Constitutional anchor not established — cannot observe ensemble');
  }
  
  const anchor = observerState.constitutionalAnchor.projectedState;
  const perturbationDirections = generatePerturbationDirections(
    ENSEMBLE_CONSTITUTION_v1_2_3.outputDimensionality,
    ENSEMBLE_CONSTITUTION_v1_2_3.sensitivitySeed
  );
  
  const unitResults: UnitObservationResult[] = [];
  for (const unit of ensemble.units) {
    const output = unitOutputs.get(unit.unitId);
    if (!output) {
      unitResults.push({
        unitId: unit.unitId,
        phase: unit.phase,
        deformation: { distance: 0, sensitivity: 0, velocity: 0, zone: 'CATASTROPHIC', violations: ['Missing output'], passed: false },
        jacobian: { status: 'FAILED', sigmaMin: 0, sigmaMax: 0, conditionNumber: 0, confidencePenalty: 1 },
        action: { action: 'ESCALATE', confidence: 0, confidenceLevel: 'LOW' },
        weight: 0,
        excluded: true,
        exclusionReason: 'Missing unit output',
      });
      continue;
    }
    
    const result = await observeUnit(unit, output, anchor, perturbationDirections);
    unitResults.push(result);
  }
  
  const coherence = evaluateCoherence(
    ensemble.units,
    observerState.coherenceHistory
  );
  observerState.coherenceHistory.push(coherence.r);
  if (observerState.coherenceHistory.length > ENSEMBLE_CONSTITUTION_v1_2_3.coherenceWindow * 2) {
    observerState.coherenceHistory.shift();
  }
  
  const excludedUnits = unitResults.filter(r => r.excluded).map(r => r.unitId);
  const outputMap = new Map<UnitId, Float64Array>();
  unitOutputs.forEach((output, unitId) => {
    outputMap.set(unitId, output.projectedState);
  });
  const diversity = evaluateDiversity(outputMap, excludedUnits);
  
  const agreement = evaluateAgreement(unitResults);
  
  const includedResults = unitResults.filter(r => !r.excluded);
  const ensembleDeformation = {
    meanDistance: includedResults.length > 0
      ? includedResults.reduce((sum, r) => sum + r.deformation.distance, 0) / includedResults.length
      : 0,
    maxDistance: includedResults.length > 0
      ? Math.max(...includedResults.map(r => r.deformation.distance))
      : 0,
    meanSensitivity: includedResults.length > 0
      ? includedResults.reduce((sum, r) => sum + r.deformation.sensitivity, 0) / includedResults.length
      : 0,
    zone: determineEnsembleZone(includedResults),
  };
  
  const gateResults = {
    deformationGate: includedResults.every(r => r.deformation.passed),
    jacobianGate: includedResults.every(r => evaluateJacobianGate(r.jacobian).passed),
    coherenceGate: coherence.passed,
    diversityGate: checkDiversityGate(diversity).passed,
    overallPassed: false,
  };
  gateResults.overallPassed = 
    gateResults.deformationGate && 
    gateResults.jacobianGate && 
    gateResults.coherenceGate && 
    gateResults.diversityGate;
  
  const { timedOut: coherenceTimedOut } = checkCoherenceTimeout();
  const velocityOk = coherence.velocity <= ENSEMBLE_CONSTITUTION_v1_2_3.coherenceVelocityThreshold;
  if (velocityOk) {
    updateCoherenceTimestamp();
  }
  
  const decision = determineDecision(gateResults, agreement, diversity, excludedUnits.length, coherenceTimedOut, ensemble.ensembleId);
  
  if (decision.outcome === 'CONSOLIDATE') {
    const weights = new Map<UnitId, number>();
    for (const result of includedResults) {
      weights.set(result.unitId, result.weight);
    }
    decision.consolidationWeights = weights;
  }
  
  const exclusionReasons = new Map<UnitId, string>();
  for (const result of unitResults) {
    if (result.excluded && result.exclusionReason) {
      exclusionReasons.set(result.unitId, result.exclusionReason);
    }
  }
  
  const observationBase = {
    observationId: `OBS_${ensemble.ensembleId}_${Date.now()}`,
    ensembleId: ensemble.ensembleId,
    timestamp: Date.now(),
    eventIndex: ensemble.eventIndex,
    unitResults,
    coherence,
    diversity,
    agreement,
    ensembleDeformation,
    excludedUnits,
    exclusionReasons,
    gateResults,
    decision,
    prevObservationHash: observerState.lastObservation?.contentHash || null,
  };
  
  const contentHash = computeObservationHash(observationBase);
  
  const observation: EnsembleObservation = {
    ...observationBase,
    contentHash,
  };
  
  observerState.lastObservation = observation;
  observerState.observationCount++;
  
  const wormRecord = generateWormRecord(observation, observerState.lastWormRecordHash);
  emitWormRecord(wormRecord, decision.escalateToTGA1 || false);
  
  return observation;
}

/**
 * Determine ensemble zone from unit results
 */
function determineEnsembleZone(results: UnitObservationResult[]): DeformationZone {
  if (results.length === 0) return 'CATASTROPHIC';
  
  const zones = results.map(r => r.deformation.zone);
  
  if (zones.some(z => z === 'CATASTROPHIC')) return 'CATASTROPHIC';
  if (zones.some(z => z === 'WARNING')) return 'WARNING';
  return 'LAWFUL';
}

/**
 * Determine ensemble decision based on gates and agreement
 * Implements gate ordering per spec:
 * B1: Exclusion → Diversity (hard collapse triggers TGA1 escalation)
 * B3: Deferral chain exhaustion → ESCALATE_TGA1
 * P0-B FIX: Now accepts ensembleId for per-ensemble deferral tracking
 */
function determineDecision(
  gateResults: EnsembleObservation['gateResults'],
  agreement: AgreementResult,
  diversity: DiversityResult,
  excludedCount: number,
  coherenceTimedOut: boolean = false,
  ensembleId: string = 'default'
): EnsembleObservation['decision'] {
  if (!gateResults.overallPassed) {
    if (!gateResults.deformationGate) {
      return { outcome: 'HALT', action: 'ESCALATE', confidence: 'HIGH', escalateToTGA1: true };
    }
    return { outcome: 'ESCALATE', action: 'ESCALATE', confidence: 'MEDIUM' };
  }
  
  if (coherenceTimedOut) {
    return { outcome: 'ESCALATE', action: 'ESCALATE', confidence: 'MEDIUM', escalateToTGA1: true };
  }
  
  if (excludedCount > ENSEMBLE_CONSTITUTION_v1_2_3.maxExcludedUnits) {
    return { outcome: 'ESCALATE', action: 'ESCALATE', confidence: 'MEDIUM' };
  }
  
  if (diversity.collapse === 'HARD_COLLAPSE') {
    return { 
      outcome: 'ESCALATE', 
      action: 'ESCALATE', 
      confidence: 'HIGH',
      escalateToTGA1: true,
    };
  }
  
  const deferralResult = handleDeferral(agreement, ensembleId);
  if (deferralResult.escalateToTGA1) {
    return { 
      outcome: 'ESCALATE', 
      action: 'ESCALATE', 
      confidence: 'HIGH',
      escalateToTGA1: true,
    };
  }
  
  if (agreement.majorityAction === 'DEFER' && deferralResult.deferralAllowed) {
    return { 
      outcome: 'ESCALATE', 
      action: 'DEFER', 
      confidence: agreement.majorityConfidence 
    };
  }
  
  if (agreement.unanimity >= ENSEMBLE_CONSTITUTION_v1_2_3.unanimityHigh) {
    return { 
      outcome: 'CONSOLIDATE', 
      action: agreement.majorityAction, 
      confidence: 'HIGH' 
    };
  }
  
  if (agreement.unanimity >= ENSEMBLE_CONSTITUTION_v1_2_3.unanimityMedium) {
    return { 
      outcome: 'CONSOLIDATE', 
      action: agreement.majorityAction, 
      confidence: 'MEDIUM' 
    };
  }
  
  return { 
    outcome: 'ESCALATE', 
    action: 'ESCALATE', 
    confidence: 'LOW' 
  };
}

/**
 * Compute observation hash for chain integrity
 */
function computeObservationHash(obs: Omit<EnsembleObservation, 'contentHash'>): Hash256 {
  const serializable = {
    ...obs,
    exclusionReasons: Array.from(obs.exclusionReasons.entries()),
    decision: {
      ...obs.decision,
      consolidationWeights: obs.decision.consolidationWeights 
        ? Array.from(obs.decision.consolidationWeights.entries())
        : undefined,
    },
  };
  return createHash('sha256').update(JSON.stringify(serializable)).digest('hex') as Hash256;
}

/* ============================================================================
   WORM RECORD GENERATION
   ============================================================================ */

/**
 * Generate WORM record from observation
 */
export function generateWormRecord(
  observation: EnsembleObservation,
  prevRecordHash: Hash256 | null
): EnsembleWormRecord {
  const jacobianFlags: string[] = [];
  for (const result of observation.unitResults) {
    if (result.jacobian.wormFlag) {
      jacobianFlags.push(`${result.unitId}:${result.jacobian.wormFlag}`);
    }
  }
  
  const violations: string[] = [];
  for (const result of observation.unitResults) {
    violations.push(...result.deformation.violations);
  }
  
  return {
    type: 'ENSEMBLE_OBSERVATION',
    observationId: observation.observationId,
    ensembleId: observation.ensembleId,
    eventIndex: observation.eventIndex,
    timestamp: observation.timestamp,
    unitCount: observation.unitResults.length,
    excludedCount: observation.excludedUnits.length,
    coherenceR: observation.coherence.r,
    diversityMin: observation.diversity.minPairwiseDistance,
    unanimity: observation.agreement.unanimity,
    decision: observation.decision.action,
    outcome: observation.decision.outcome,
    gatesPassed: observation.gateResults.overallPassed,
    violations,
    jacobianFlags,
    observationHash: observation.contentHash,
    prevRecordHash,
  };
}

/* ============================================================================
   RESET AND STATUS
   ============================================================================ */

/**
 * Reset observer state (for testing)
 */
export function resetObserverState(): void {
  observerState = createInitialObserverState();
}

/**
 * Get observer status
 */
export function getObserverStatus(): {
  observationCount: number;
  anchorStatus: AnchorStatus;
  coherenceHistoryLength: number;
  jacobianUnavailableCount: number;
} {
  return {
    observationCount: observerState.observationCount,
    anchorStatus: observerState.anchorStatus,
    coherenceHistoryLength: observerState.coherenceHistory.length,
    jacobianUnavailableCount: observerState.jacobianTracker.getCount(),
  };
}

/**
 * Get constitution hash for verification
 */
export function getConstitutionHash(): string {
  return ENSEMBLE_CONSTITUTION_HASH;
}

/* ============================================================================
   IMPORT RESTRICTION ENFORCEMENT
   ============================================================================ */

export type _SX1_ENSEMBLE_OBSERVER_DO_NOT_IMPORT_IN_NOVAORACLE = never;
