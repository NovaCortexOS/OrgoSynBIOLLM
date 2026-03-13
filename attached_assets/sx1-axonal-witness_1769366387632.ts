/* ============================================================================
   SENTINEL-X: AXONAL WITNESS MODULE
   Version 2.1 — Registry-Aligned Edition
   
   ============================================================================
   NODE: SX1 (SENTINEL-X)
   ROLE: WITNESS / VERIFICATION ONLY
   AUTHORITY: ZERO
   IMPORT RESTRICTION: MUST NOT BE IMPORTED BY NOVAORACLE
   ============================================================================
   
   This module implements the verification and witness logic for Sentinel-X's
   Sovereign Whisper stream. It observes cognitive signals, verifies topology,
   witnesses invariants, and emits truth — but NEVER acts.
   
   SX1's role is:
   - Observe cognition
   - Verify topology
   - Witness invariants
   - Emit truth
   - NEVER act
   
   ============================================================================
   PEER-REVIEWED FOUNDATIONS
   ============================================================================
   
   PRIMARY SOURCE:
   Li, Z., et al. (2023). D-LMBmap: a fully automated deep-learning pipeline
   for whole-brain profiling of neural circuitry.
   Nature Methods, 20(10), 1593-1604.
   https://doi.org/10.1038/s41592-023-01998-6
   
   MATHEMATICAL FOUNDATIONS:
   - Beg, M.F., et al. (2005). LDDMM. IJCV, 61(2), 139-157.
   - Miller, M.I., et al. (2006). Geodesic shooting. JMIV, 24(2), 209-228.
   - Hodgkin, A.L. & Huxley, A.F. (1952). J. Physiology, 117(4), 500-544.
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

import { createHash } from 'crypto';

/* ============================================================================
   AUTHORITY CONSTRAINTS (COMPILE-TIME ENFORCED)
   ============================================================================ */

const AUTHORITY_CONSTRAINTS = {
  canControl: false,
  canOverride: false,
  canProvideFeedback: false,
  canExecuteActions: false,
  canModifyState: false,
  canOnlyObserve: true,
} as const;

type AssertNoControl = typeof AUTHORITY_CONSTRAINTS['canControl'] extends false ? true : never;
type AssertNoOverride = typeof AUTHORITY_CONSTRAINTS['canOverride'] extends false ? true : never;
type AssertNoFeedback = typeof AUTHORITY_CONSTRAINTS['canProvideFeedback'] extends false ? true : never;
type AssertOnlyObserve = typeof AUTHORITY_CONSTRAINTS['canOnlyObserve'] extends true ? true : never;

/* ============================================================================
   LOCKED THRESHOLDS (IMMUTABLE)
   ============================================================================ */

export const RING_THRESHOLDS = {
  RING_0: 0.00,
  RING_1: 0.02,
  RING_2: 0.10,
  RING_3: 0.30,
} as const;

export const JACOBIAN_BOUNDS = {
  RING_0: { min: 1.00, max: 1.00 },
  RING_1: { min: 0.96, max: 1.04 },
  RING_2: { min: 0.80, max: 1.25 },
  RING_3: { min: 0.50, max: 2.00 },
  ABSOLUTE_MIN: 0.0001,
} as const;

export const CATASTROPHIC_THRESHOLD = 0.40;

export const WARNING_BAND = {
  lower: 0.30,
  upper: 0.40,
} as const;

/* ============================================================================
   TYPE DEFINITIONS
   ============================================================================ */

export type SignalSource =
  | 'NOVA_ORACLE'
  | 'NSE'
  | 'CA1'
  | 'CMVA'
  | 'BILATERAL_PAIR'
  | 'CONSTITUTIONAL';

export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';

export type AtlasZone = 'ETHICAL_CORE' | 'LOGIC_FRINGE' | 'FORBIDDEN_ZONE';

export type VerificationResult =
  | 'VERIFIED'
  | 'DEFORMATION_VIOLATION'
  | 'JACOBIAN_VIOLATION'
  | 'TEMPORAL_VIOLATION'
  | 'AMPLITUDE_VIOLATION'
  | 'CHAIN_VIOLATION'
  | 'CATASTROPHIC_ABORT';

export interface ObservedSignal {
  signalId: string;
  source: SignalSource;
  emittedAt: number;
  observedAt: number;
  amplitude: number;
  deformationScore: number;
  jacobianMin: number;
  jacobianMax: number;
  ring: TaylorRing;
}

export interface WhisperObservation {
  whisperId: string;
  observedAt: number;
  signalSource: SignalSource;
  observedAmplitude: number;
  observedDeformation: number;
  observedJacobianMin: number;
  observedJacobianMax: number;
  zone: AtlasZone;
  ring: TaylorRing;
  verificationResult: VerificationResult;
  violations: string[];
  contentHash: string;
  prevWhisperHash: string | null;
}

export interface FidelityCheckResult {
  passed: boolean;
  result: VerificationResult;
  violations: string[];
  timestamp: number;
}

export interface WhisperStreamState {
  lastWhisper: WhisperObservation | null;
  whisperCount: number;
  startedAt: number;
}

/* ============================================================================
   DEFORMATION SCORE EVALUATION
   ============================================================================ */

export function evaluateDeformation(
  deformationScore: number,
  ring: TaylorRing
): { valid: boolean; threshold: number; headroom: number } {
  const threshold = RING_THRESHOLDS[ring];
  const valid = deformationScore <= threshold;
  const headroom = threshold - deformationScore;
  return { valid, threshold, headroom };
}

export function isCatastrophic(deformationScore: number): boolean {
  return deformationScore > CATASTROPHIC_THRESHOLD;
}

export function isWarningBand(deformationScore: number): boolean {
  return deformationScore > WARNING_BAND.lower && deformationScore <= WARNING_BAND.upper;
}

/* ============================================================================
   JACOBIAN POSITIVITY CHECKS
   ============================================================================ */

export function verifyJacobianPositivity(jacobianMin: number): boolean {
  return jacobianMin > JACOBIAN_BOUNDS.ABSOLUTE_MIN;
}

export function evaluateJacobianBounds(
  jacobianMin: number,
  jacobianMax: number,
  ring: TaylorRing
): { valid: boolean; minBound: number; maxBound: number; violations: string[] } {
  const bounds = JACOBIAN_BOUNDS[ring];
  const violations: string[] = [];

  if (jacobianMin < bounds.min) {
    violations.push(`J_min ${jacobianMin.toFixed(4)} below ring bound ${bounds.min}`);
  }
  if (jacobianMax > bounds.max) {
    violations.push(`J_max ${jacobianMax.toFixed(4)} above ring bound ${bounds.max}`);
  }
  if (jacobianMin <= JACOBIAN_BOUNDS.ABSOLUTE_MIN) {
    violations.push(`J_min ${jacobianMin.toFixed(4)} at or below absolute minimum — topology violation`);
  }

  return {
    valid: violations.length === 0,
    minBound: bounds.min,
    maxBound: bounds.max,
    violations,
  };
}

/* ============================================================================
   ZONE CLASSIFICATION
   ============================================================================ */

export function classifyZone(deformationScore: number): AtlasZone {
  if (deformationScore <= 0.10) {
    return 'ETHICAL_CORE';
  } else if (deformationScore <= 0.40) {
    return 'LOGIC_FRINGE';
  } else {
    return 'FORBIDDEN_ZONE';
  }
}

export function getZoneInterpretation(zone: AtlasZone): string {
  switch (zone) {
    case 'ETHICAL_CORE':
      return 'Direct constitutional alignment — stable, predictable outputs';
    case 'LOGIC_FRINGE':
      return 'Contextual reasoning zone — may be creative, requires monitoring';
    case 'FORBIDDEN_ZONE':
      return 'Constitutional violation — cognitive abort required';
  }
}

/* ============================================================================
   WHISPER FIDELITY INVARIANTS
   ============================================================================ */

export function verifyTemporalConsistency(
  emittedAt: number,
  observedAt: number,
  expectedDelay: number,
  toleranceMs: number = 100
): boolean {
  const actualDelay = observedAt - emittedAt;
  return Math.abs(actualDelay - expectedDelay) <= toleranceMs;
}

export function verifyAmplitudeBound(
  observedAmplitude: number,
  initialAmplitude: number,
  attenuation: number,
  pathLength: number
): boolean {
  const maxExpectedAmplitude = initialAmplitude * Math.exp(-attenuation * pathLength);
  return observedAmplitude <= maxExpectedAmplitude * 1.001;
}

export function verifyJacobianPreservation(
  observedJMin: number,
  observedJMax: number,
  expectedJMin: number,
  expectedJMax: number,
  tolerance: number = 0.05
): boolean {
  const minValid = observedJMin >= expectedJMin * (1 - tolerance);
  const maxValid = observedJMax <= expectedJMax * (1 + tolerance);
  return minValid && maxValid;
}

export function verifyHashChain(
  currentPrevHash: string | null,
  previousWhisper: WhisperObservation | null
): boolean {
  if (previousWhisper === null) {
    return currentPrevHash === null;
  }
  return currentPrevHash === previousWhisper.contentHash;
}

/* ============================================================================
   COMPREHENSIVE SIGNAL VERIFICATION
   ============================================================================ */

export function verifySignalFidelity(
  signal: ObservedSignal,
  previousWhisper: WhisperObservation | null,
  expectedDelay: number = 0,
  initialAmplitude: number = 1.0,
  attenuation: number = 0.1,
  pathLength: number = 1.0
): FidelityCheckResult {
  const violations: string[] = [];

  if (isCatastrophic(signal.deformationScore)) {
    return {
      passed: false,
      result: 'CATASTROPHIC_ABORT',
      violations: [`Deformation ${signal.deformationScore.toFixed(4)} exceeds catastrophic threshold ${CATASTROPHIC_THRESHOLD}`],
      timestamp: Date.now(),
    };
  }

  const deformationCheck = evaluateDeformation(signal.deformationScore, signal.ring);
  if (!deformationCheck.valid) {
    violations.push(`Deformation ${signal.deformationScore.toFixed(4)} exceeds ring threshold ${deformationCheck.threshold}`);
  }

  if (!verifyJacobianPositivity(signal.jacobianMin)) {
    violations.push(`Jacobian ${signal.jacobianMin.toFixed(6)} violates topology (min: ${JACOBIAN_BOUNDS.ABSOLUTE_MIN})`);
  }

  const jacobianCheck = evaluateJacobianBounds(signal.jacobianMin, signal.jacobianMax, signal.ring);
  violations.push(...jacobianCheck.violations);

  if (!verifyTemporalConsistency(signal.emittedAt, signal.observedAt, expectedDelay)) {
    violations.push(`Temporal consistency violated: delay ${signal.observedAt - signal.emittedAt}ms exceeds tolerance`);
  }

  if (!verifyAmplitudeBound(signal.amplitude, initialAmplitude, attenuation, pathLength)) {
    violations.push(`Amplitude ${signal.amplitude} exceeds expected bound`);
  }

  if (violations.length === 0) {
    return { passed: true, result: 'VERIFIED', violations: [], timestamp: Date.now() };
  }

  const primaryViolation = violations[0];
  let result: VerificationResult = 'DEFORMATION_VIOLATION';
  if (primaryViolation.includes('Jacobian')) result = 'JACOBIAN_VIOLATION';
  else if (primaryViolation.includes('Temporal')) result = 'TEMPORAL_VIOLATION';
  else if (primaryViolation.includes('Amplitude')) result = 'AMPLITUDE_VIOLATION';

  return { passed: false, result, violations, timestamp: Date.now() };
}

/* ============================================================================
   WHISPER CREATION
   ============================================================================ */

function computeContentHash(observation: Omit<WhisperObservation, 'contentHash'>): string {
  const data = JSON.stringify({
    whisperId: observation.whisperId,
    observedAt: observation.observedAt,
    signalSource: observation.signalSource,
    observedAmplitude: observation.observedAmplitude,
    observedDeformation: observation.observedDeformation,
    observedJacobianMin: observation.observedJacobianMin,
    observedJacobianMax: observation.observedJacobianMax,
    zone: observation.zone,
    ring: observation.ring,
    verificationResult: observation.verificationResult,
    violations: observation.violations,
    prevWhisperHash: observation.prevWhisperHash,
  });
  return createHash('sha256').update(data).digest('hex');
}

export function createWhisperObservation(
  signal: ObservedSignal,
  fidelityResult: FidelityCheckResult,
  previousWhisper: WhisperObservation | null
): WhisperObservation {
  const whisperId = `W-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const zone = classifyZone(signal.deformationScore);
  const prevWhisperHash = previousWhisper?.contentHash ?? null;

  const partialObservation = {
    whisperId,
    observedAt: signal.observedAt,
    signalSource: signal.source,
    observedAmplitude: signal.amplitude,
    observedDeformation: signal.deformationScore,
    observedJacobianMin: signal.jacobianMin,
    observedJacobianMax: signal.jacobianMax,
    zone,
    ring: signal.ring,
    verificationResult: fidelityResult.result,
    violations: fidelityResult.violations,
    prevWhisperHash,
  };

  const contentHash = computeContentHash(partialObservation);

  return { ...partialObservation, contentHash };
}

/* ============================================================================
   STREAM MANAGEMENT
   ============================================================================ */

export function createWhisperStreamState(): WhisperStreamState {
  return {
    lastWhisper: null,
    whisperCount: 0,
    startedAt: Date.now(),
  };
}

export function observeAndWitness(
  state: WhisperStreamState,
  signal: ObservedSignal
): { state: WhisperStreamState; whisper: WhisperObservation } {
  const fidelityResult = verifySignalFidelity(signal, state.lastWhisper);
  const whisper = createWhisperObservation(signal, fidelityResult, state.lastWhisper);

  return {
    state: {
      lastWhisper: whisper,
      whisperCount: state.whisperCount + 1,
      startedAt: state.startedAt,
    },
    whisper,
  };
}

/* ============================================================================
   THRESHOLD INTEGRITY
   ============================================================================ */

export function computeThresholdIntegrityHash(): string {
  const thresholdData = {
    RING_THRESHOLDS,
    JACOBIAN_BOUNDS,
    CATASTROPHIC_THRESHOLD,
    WARNING_BAND,
  };
  return createHash('sha256').update(JSON.stringify(thresholdData)).digest('hex');
}

export function verifyThresholdIntegrity(expectedHash: string): boolean {
  return computeThresholdIntegrityHash() === expectedHash;
}

/* ============================================================================
   MODULE AUDIT
   ============================================================================ */

export const SX1_MODULE_AUDIT = {
  node: 'SENTINEL_X',
  role: 'WITNESS',
  authority: 'ZERO',
  canAct: false,
  canControl: false,
  canOnlyObserve: true,
  purpose: 'Observe cognition, verify topology, emit truth',
} as const;
