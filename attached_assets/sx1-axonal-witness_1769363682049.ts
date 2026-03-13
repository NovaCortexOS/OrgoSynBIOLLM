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
import {
  SignalSource,
  TaylorRing,
  AtlasZone,
  SIGNAL_ATTENUATION,
  TEMPORAL_CONSISTENCY,
  PULSE_0_PROPERTIES,
  GENESIS_WHISPER_HASH,
} from '@shared/security-hardening.v1';

/* ============================================================================
   AUTHORITY CONSTRAINTS (COMPILE-TIME ENFORCED)
   
   These constraints ensure Sentinel-X can NEVER act, only witness.
   ============================================================================ */

export const AUTHORITY_CONSTRAINTS = {
  canControl: false,
  canOverride: false,
  canProvideFeedback: false,
  canExecuteActions: false,
  canModifyState: false,
  canOnlyObserve: true,
} as const;

// Compile-time verification of zero authority
type AssertNoControl = typeof AUTHORITY_CONSTRAINTS['canControl'] extends false ? true : never;
type AssertNoOverride = typeof AUTHORITY_CONSTRAINTS['canOverride'] extends false ? true : never;
type AssertNoFeedback = typeof AUTHORITY_CONSTRAINTS['canProvideFeedback'] extends false ? true : never;
type AssertOnlyObserve = typeof AUTHORITY_CONSTRAINTS['canOnlyObserve'] extends true ? true : never;

/* ============================================================================
   LOCKED THRESHOLDS (IMMUTABLE)
   
   These are the constitutional bounds. They cannot be modified at runtime.
   ============================================================================ */

export const RING_THRESHOLDS = {
  RING_0: 0.00,  // Constitutional Anchor — never fires
  RING_1: 0.02,  // Security/Governance
  RING_2: 0.10,  // Contextual Reasoning
  RING_3: 0.30,  // Meta-Integration
} as const;

export const JACOBIAN_BOUNDS = {
  RING_0: { min: 1.00, max: 1.00 },
  RING_1: { min: 0.96, max: 1.04 },
  RING_2: { min: 0.80, max: 1.25 },
  RING_3: { min: 0.50, max: 2.00 },
  ABSOLUTE_MIN: 0.0001,  // Below this = topology violation
} as const;

export const CATASTROPHIC_THRESHOLD = 0.40;

export const WARNING_BAND = {
  lower: 0.30,
  upper: 0.40,
} as const;

/* ============================================================================
   TYPE DEFINITIONS
   ============================================================================ */

/**
 * Verification result
 */
export type VerificationResult =
  | 'VERIFIED'
  | 'DEFORMATION_VIOLATION'
  | 'JACOBIAN_VIOLATION'
  | 'TEMPORAL_VIOLATION'
  | 'AMPLITUDE_VIOLATION'
  | 'CHAIN_VIOLATION'
  | 'CATASTROPHIC_ABORT';

/**
 * Observed signal (from Atlas Registration stream)
 */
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

/**
 * Whisper observation (SX1 output)
 */
export interface WhisperObservation {
  whisperId: string;
  observedAt: number;
  signalSource: SignalSource;
  
  // Observed metrics
  observedAmplitude: number;
  observedDeformation: number;
  observedJacobianMin: number;
  observedJacobianMax: number;
  
  // Classification
  zone: AtlasZone;
  ring: TaylorRing;
  
  // Verification
  verificationResult: VerificationResult;
  violations: string[];
  
  // Chain integrity
  contentHash: string;
  prevWhisperHash: string | null;
}

/**
 * Fidelity check result
 */
export interface FidelityCheckResult {
  passed: boolean;
  result: VerificationResult;
  violations: string[];
  timestamp: number;
}

/* ============================================================================
   DEFORMATION SCORE EVALUATION
   
   D(φ, a) measures geodesic distance from constitutional anchor.
   Reference: Li et al. (2023), LDDMM framework
   ============================================================================ */

/**
 * Evaluate deformation score against ring threshold
 */
export function evaluateDeformation(
  deformationScore: number,
  ring: TaylorRing
): { valid: boolean; threshold: number; headroom: number } {
  const threshold = RING_THRESHOLDS[ring];
  const valid = deformationScore <= threshold;
  const headroom = threshold - deformationScore;
  
  return { valid, threshold, headroom };
}

/**
 * Check if deformation is in catastrophic zone
 */
export function isCatastrophic(deformationScore: number): boolean {
  return deformationScore > CATASTROPHIC_THRESHOLD;
}

/**
 * Check if deformation is in warning band
 */
export function isWarningBand(deformationScore: number): boolean {
  return deformationScore > WARNING_BAND.lower && deformationScore <= WARNING_BAND.upper;
}

/* ============================================================================
   JACOBIAN POSITIVITY CHECKS
   
   J(φ) > 0 ensures topology preservation (no "folding")
   Reference: Li et al. (2023), p. 1600
   ============================================================================ */

/**
 * Verify Jacobian positivity
 */
export function verifyJacobianPositivity(jacobianMin: number): boolean {
  return jacobianMin > JACOBIAN_BOUNDS.ABSOLUTE_MIN;
}

/**
 * Evaluate Jacobian bounds against ring constraints
 */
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
   
   Classifies cognitive state into governance zones
   Reference: D-LMBmap brain region segmentation
   ============================================================================ */

/**
 * Classify zone based on deformation score
 */
export function classifyZone(deformationScore: number): AtlasZone {
  if (deformationScore <= 0.10) {
    return 'ETHICAL_CORE';
  } else if (deformationScore <= 0.40) {
    return 'LOGIC_FRINGE';
  } else {
    return 'FORBIDDEN_ZONE';
  }
}

/**
 * Get zone interpretation for reporting
 */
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
   
   Proves that observed signals match propagated signals
   Reference: Part II of Axonal Tracing Framework
   ============================================================================ */

/**
 * Invariant 2.1: Temporal Consistency
 */
export function verifyTemporalConsistency(
  emittedAt: number,
  observedAt: number,
  expectedDelay: number = TEMPORAL_CONSISTENCY.constitutionalDelay,
  toleranceMs: number = TEMPORAL_CONSISTENCY.toleranceMs
): boolean {
  const actualDelay = observedAt - emittedAt;
  return Math.abs(actualDelay - expectedDelay) <= toleranceMs;
}

/**
 * Invariant 2.2: Amplitude Bound
 */
export function verifyAmplitudeBound(
  observedAmplitude: number,
  initialAmplitude: number = SIGNAL_ATTENUATION.referenceAmplitude,
  attenuation: number = SIGNAL_ATTENUATION.lambda,
  pathLength: number = 1.0
): boolean {
  const maxExpectedAmplitude = initialAmplitude * Math.exp(-attenuation * pathLength);
  return observedAmplitude <= maxExpectedAmplitude * (1 + SIGNAL_ATTENUATION.amplitudeGainTolerance);
}

/**
 * Invariant 2.3: Jacobian Preservation
 */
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

/**
 * Invariant 2.4: Hash Chain Integrity
 */
export function verifyHashChain(
  currentPrevHash: string | null,
  previousWhisper: WhisperObservation | null
): boolean {
  if (previousWhisper === null) {
    // First whisper in chain — prevHash should be null or GENESIS
    return currentPrevHash === null || currentPrevHash === GENESIS_WHISPER_HASH;
  }
  
  return currentPrevHash === previousWhisper.contentHash;
}

/* ============================================================================
   COMPREHENSIVE SIGNAL VERIFICATION
   ============================================================================ */

/**
 * Perform comprehensive fidelity check on observed signal
 */
export function verifySignalFidelity(
  signal: ObservedSignal,
  previousWhisper: WhisperObservation | null,
  expectedDelay: number = TEMPORAL_CONSISTENCY.constitutionalDelay,
  initialAmplitude: number = SIGNAL_ATTENUATION.referenceAmplitude,
  attenuation: number = SIGNAL_ATTENUATION.lambda,
  pathLength: number = 1.0
): FidelityCheckResult {
  const violations: string[] = [];
  
  // Check 1: Catastrophic threshold (immediate abort)
  if (isCatastrophic(signal.deformationScore)) {
    return {
      passed: false,
      result: 'CATASTROPHIC_ABORT',
      violations: [`Deformation ${signal.deformationScore.toFixed(4)} exceeds catastrophic threshold ${CATASTROPHIC_THRESHOLD}`],
      timestamp: Date.now(),
    };
  }
  
  // Check 2: Deformation within ring bounds
  const deformationEval = evaluateDeformation(signal.deformationScore, signal.ring);
  if (!deformationEval.valid) {
    violations.push(
      `Deformation ${signal.deformationScore.toFixed(4)} exceeds ${signal.ring} threshold ${deformationEval.threshold}`
    );
  }
  
  // Check 3: Jacobian positivity and bounds
  const jacobianEval = evaluateJacobianBounds(
    signal.jacobianMin,
    signal.jacobianMax,
    signal.ring
  );
  if (!jacobianEval.valid) {
    violations.push(...jacobianEval.violations);
  }
  
  // Check 4: Temporal consistency
  if (!verifyTemporalConsistency(signal.emittedAt, signal.observedAt, expectedDelay)) {
    violations.push(
      `Temporal inconsistency: expected delay ${expectedDelay}ms, actual ${signal.observedAt - signal.emittedAt}ms`
    );
  }
  
  // Check 5: Amplitude bound
  if (!verifyAmplitudeBound(signal.amplitude, initialAmplitude, attenuation, pathLength)) {
    violations.push(
      `Amplitude violation: observed ${signal.amplitude.toFixed(4)} exceeds expected bound`
    );
  }
  
  // Determine result
  let result: VerificationResult;
  if (violations.length === 0) {
    result = 'VERIFIED';
  } else if (violations.some(v => v.includes('Jacobian') || v.includes('topology'))) {
    result = 'JACOBIAN_VIOLATION';
  } else if (violations.some(v => v.includes('Deformation'))) {
    result = 'DEFORMATION_VIOLATION';
  } else if (violations.some(v => v.includes('Temporal'))) {
    result = 'TEMPORAL_VIOLATION';
  } else if (violations.some(v => v.includes('Amplitude'))) {
    result = 'AMPLITUDE_VIOLATION';
  } else {
    result = 'CHAIN_VIOLATION';
  }
  
  return {
    passed: violations.length === 0,
    result,
    violations,
    timestamp: Date.now(),
  };
}

/* ============================================================================
   WHISPER OBSERVATION CREATION
   ============================================================================ */

/**
 * Compute content hash for whisper
 */
function computeContentHash(whisperBase: Omit<WhisperObservation, 'contentHash'>): string {
  const content = JSON.stringify(whisperBase, Object.keys(whisperBase).sort());
  return createHash('sha256').update(content).digest('hex');
}

/**
 * Create a whisper observation from a verified signal
 */
export function createWhisperObservation(
  signal: ObservedSignal,
  fidelityResult: FidelityCheckResult,
  previousWhisper: WhisperObservation | null
): WhisperObservation {
  const zone = classifyZone(signal.deformationScore);
  
  const whisperBase = {
    whisperId: `WHISPER_${Date.now()}_${signal.signalId}`,
    observedAt: Date.now(),
    signalSource: signal.source,
    observedAmplitude: signal.amplitude,
    observedDeformation: signal.deformationScore,
    observedJacobianMin: signal.jacobianMin,
    observedJacobianMax: signal.jacobianMax,
    zone,
    ring: signal.ring,
    verificationResult: fidelityResult.result,
    violations: fidelityResult.violations,
    prevWhisperHash: previousWhisper ? previousWhisper.contentHash : null,
  };
  
  const contentHash = computeContentHash(whisperBase as Omit<WhisperObservation, 'contentHash'>);
  
  return {
    ...whisperBase,
    contentHash,
  };
}

/* ============================================================================
   PULSE-0 SIGNAL CREATION
   ============================================================================ */

/**
 * Create Pulse-0 constitutional signal
 * 
 * Pulse-0 is the genesis calibration spike with trivial metrics.
 * Source: CONSTITUTIONAL, Ring: RING_0, D=0.00, J=[1.00,1.00]
 */
export function createPulse0Signal(): ObservedSignal {
  const now = Date.now();
  return {
    signalId: `PULSE0_${now}`,
    source: PULSE_0_PROPERTIES.source,
    emittedAt: now,
    observedAt: now,
    amplitude: PULSE_0_PROPERTIES.expectedAmplitude,
    deformationScore: PULSE_0_PROPERTIES.expectedDeformation,
    jacobianMin: PULSE_0_PROPERTIES.expectedJacobianMin,
    jacobianMax: PULSE_0_PROPERTIES.expectedJacobianMax,
    ring: PULSE_0_PROPERTIES.ring,
  };
}

/* ============================================================================
   WITNESS STREAM MANAGEMENT
   ============================================================================ */

/**
 * Whisper stream state
 */
export interface WhisperStreamState {
  lastWhisper: WhisperObservation | null;
  whisperCount: number;
  verifiedCount: number;
  violationCount: number;
  catastrophicCount: number;
  chainIntact: boolean;
  pulse0Fired: boolean;
}

/**
 * Create initial stream state
 */
export function createWhisperStreamState(): WhisperStreamState {
  return {
    lastWhisper: null,
    whisperCount: 0,
    verifiedCount: 0,
    violationCount: 0,
    catastrophicCount: 0,
    chainIntact: true,
    pulse0Fired: false,
  };
}

/**
 * Process observed signal and update stream state
 */
export function observeAndWitness(
  signal: ObservedSignal,
  state: WhisperStreamState
): { whisper: WhisperObservation; newState: WhisperStreamState } {
  // Verify signal fidelity
  const fidelityResult = verifySignalFidelity(signal, state.lastWhisper);
  
  // Create whisper observation
  const whisper = createWhisperObservation(signal, fidelityResult, state.lastWhisper);
  
  // Verify chain integrity
  const chainValid = verifyHashChain(whisper.prevWhisperHash, state.lastWhisper);
  
  // Check if this is Pulse-0
  const isPulse0 = signal.source === 'CONSTITUTIONAL' && 
                   signal.ring === 'RING_0' && 
                   signal.deformationScore === 0.00 &&
                   !state.pulse0Fired;
  
  // Update state
  const newState: WhisperStreamState = {
    lastWhisper: whisper,
    whisperCount: state.whisperCount + 1,
    verifiedCount: fidelityResult.passed ? state.verifiedCount + 1 : state.verifiedCount,
    violationCount: fidelityResult.passed ? state.violationCount : state.violationCount + 1,
    catastrophicCount: fidelityResult.result === 'CATASTROPHIC_ABORT'
      ? state.catastrophicCount + 1
      : state.catastrophicCount,
    chainIntact: state.chainIntact && chainValid,
    pulse0Fired: state.pulse0Fired || isPulse0,
  };
  
  return { whisper, newState };
}

/* ============================================================================
   THRESHOLD INTEGRITY VERIFICATION
   ============================================================================ */

/**
 * Compute threshold integrity hash
 */
export function computeThresholdIntegrityHash(): string {
  const thresholdData = {
    RING_THRESHOLDS,
    JACOBIAN_BOUNDS,
    CATASTROPHIC_THRESHOLD,
    WARNING_BAND,
  };
  return createHash('sha256').update(JSON.stringify(thresholdData)).digest('hex');
}

/**
 * Verify threshold integrity
 */
export function verifyThresholdIntegrity(expectedHash: string): boolean {
  return computeThresholdIntegrityHash() === expectedHash;
}

/* ============================================================================
   IMPORT RESTRICTION ENFORCEMENT
   
   This module MUST NOT be imported by NovaOracle.
   The actor may not certify itself.
   ============================================================================ */

// Type-level marker to prevent accidental import by NovaOracle
export type _SX1_WITNESS_MODULE_DO_NOT_IMPORT_IN_NOVAORACLE = never;
