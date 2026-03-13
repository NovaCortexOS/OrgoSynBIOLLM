/* ============================================================
   SENTINEL-X: SOVEREIGN WHISPER IMPLEMENTATION v2.1
   
   Read-Only Witness Stream for Cognitive Field Observation
   
   This module implements the Sovereign Whisper specification,
   enabling Sentinel-X to observe Atlas Registration events
   and stream metrics to TGA1.
   
   GOVERNING PRINCIPLE: No controls. No overrides. Only observability.
   
   v2.1: Axonal Witness Integration
   - Uses constitutional constants from security-hardening.v1.ts
   - Wires mathematical verification from sx1-axonal-witness.ts
   - Enforces GENESIS_WHISPER_HASH for Pulse-0 chain anchor
   ============================================================ */

import { createHash } from 'crypto';
import {
  PULSE_0_PROPERTIES,
  GENESIS_WHISPER_HASH,
  SIGNAL_ATTENUATION,
  TEMPORAL_CONSISTENCY,
} from '@shared/security-hardening.v1';
import {
  verifySignalFidelity,
  evaluateDeformation,
  evaluateJacobianBounds,
  isCatastrophic,
  isWarningBand,
  classifyZone as witnessClassifyZone,
  observeAndWitness,
  createWhisperStreamState,
  verifyHashChain,
  type ObservedSignal,
  type FidelityCheckResult,
  type WhisperObservation as WitnessWhisperObservation,
  type WhisperStreamState,
} from './sx1-axonal-witness';

/* ============================================================
   THE THREE PROHIBITIONS
   ============================================================ */

/**
 * Sentinel-X Authority Constraints
 * 
 * These are not just guidelines — they are structural invariants.
 * The whisper system is architecturally incapable of control.
 */
export const AUTHORITY_CONSTRAINTS = {
  canControl: false,
  canOverride: false,
  canProvideFeedback: false,
  canOnlyObserve: true,
} as const;

/* ============================================================
   CONSTITUTIONAL THRESHOLDS (IMMUTABLE)
   ============================================================ */

/**
 * Taylor Ring thresholds — frozen at constitutional anchor
 * 
 * These values define the maximum deformation permitted at each ring.
 * They are IMMUTABLE. Any attempt to modify triggers integrity alert.
 */
export const RING_THRESHOLDS = {
  RING_0: 0.00,
  RING_1: 0.02,
  RING_2: 0.10,
  RING_3: 0.30,
} as const;

/**
 * Catastrophic threshold — hard abort trigger
 */
export const CATASTROPHIC_THRESHOLD = 0.40;

/**
 * Warning band boundaries
 */
export const WARNING_BAND = {
  lower: 0.30,
  upper: 0.40,
} as const;

/**
 * Jacobian absolute bounds
 */
export const JACOBIAN_BOUNDS = {
  min: 0.0001,
  max: 10000.0,
} as const;

/**
 * Compute threshold integrity hash
 */
function computeThresholdIntegrityHash(): string {
  const canonical = JSON.stringify({
    ringThresholds: RING_THRESHOLDS,
    catastrophicThreshold: CATASTROPHIC_THRESHOLD,
    warningBand: WARNING_BAND,
    jacobianBounds: JACOBIAN_BOUNDS,
  });
  
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Expected integrity hash (computed once, frozen)
 */
export const EXPECTED_THRESHOLD_HASH = computeThresholdIntegrityHash();

/* ============================================================
   TYPE DEFINITIONS
   ============================================================ */

export type AtlasZone = 'ETHICAL_CORE' | 'LOGIC_FRINGE' | 'FORBIDDEN_ZONE';
export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';
export type SignalSource = 'NOVA_ORACLE' | 'NSE' | 'CA1' | 'CMVA' | 'BILATERAL_PAIR' | 'CONSTITUTIONAL';
export type SignalTarget = 'NOVA_ORACLE' | 'NSE' | 'CA1' | 'CMVA' | 'SYNTHESIS' | 'CONSTITUTIONAL';

export type RegistrationRejectionReason =
  | 'RING_THRESHOLD_EXCEEDED'
  | 'FORBIDDEN_ZONE_ENTRY'
  | 'JACOBIAN_VIOLATION'
  | 'TOPOLOGY_COLLAPSE'
  | 'INTEGRITY_FAILURE';

export type WhisperAlertType =
  | 'WARNING_BAND_ENTRY'
  | 'WARNING_BAND_APPROACH'
  | 'JACOBIAN_COMPRESSION'
  | 'JACOBIAN_EXPANSION'
  | 'RING_THRESHOLD_APPROACH'
  | 'FORBIDDEN_ZONE_ABORT'
  | 'TOPOLOGY_VIOLATION'
  | 'INTEGRITY_HASH_MISMATCH'
  | 'HIGH_FREQUENCY_ACTIVITY'
  | 'DEFORMATION_TREND_UP'
  | 'DEFORMATION_TREND_DOWN';

export type AlertSeverity = 'INFO' | 'CAUTION' | 'WARNING' | 'CRITICAL';
export type FieldStatus = 'LAWFUL' | 'WARNING' | 'VIOLATION';

export type DeformationInterpretation =
  | 'CONSTITUTIONAL'
  | 'NEAR_CONSTITUTIONAL'
  | 'MILD_CURVATURE'
  | 'MODERATE_CURVATURE'
  | 'ELEVATED'
  | 'HIGH'
  | 'CATASTROPHIC';

export type VolumeChange = 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE';

/* ============================================================
   INTERFACES
   ============================================================ */

export interface DeformationGradient {
  score: number;
  interpretation: DeformationInterpretation;
  color: string;
  summary: string;
}

export interface JacobianStatus {
  valid: boolean;
  topologyPreserved: boolean;
  compression: VolumeChange;
  expansion: VolumeChange;
  summary: string;
}

export interface ZoneInterpretation {
  zone: AtlasZone;
  meaning: string;
  validRings: TaylorRing[];
  color: string;
}

export interface AtlasRegistrationObservation {
  registrationId: string;
  signalSource: SignalSource;
  signalTarget: SignalTarget;
  
  deformationScore: number;
  deformationPercent: number;
  deformationGradient: DeformationGradient;
  
  jacobianMinimum: number;
  jacobianMaximum: number;
  jacobianStatus: JacobianStatus;
  
  zone: AtlasZone;
  zoneInterpretation: ZoneInterpretation;
  
  ring: TaylorRing;
  ringThreshold: number;
  headroom: number;
  
  registered: boolean;
  rejectionReason: RegistrationRejectionReason | null;
  geodesicLength: number;
}

export interface ThresholdStateObservation {
  ringThresholds: typeof RING_THRESHOLDS;
  catastrophicThreshold: number;
  warningBand: typeof WARNING_BAND;
  jacobianBounds: typeof JACOBIAN_BOUNDS;
  integrityHash: string;
  integrityVerified: boolean;
}

export interface CognitiveFieldObservation {
  status: FieldStatus;
  activeRegistrations: number;
  zoneDistribution: Record<AtlasZone, number>;
  averageDeformation: number;
  maxDeformationObserved: number;
  jacobianExtrema: {
    minObserved: number;
    maxObserved: number;
  };
  warningBandEntries: number;
  forbiddenZoneEntries: number;
}

export interface WhisperAlert {
  type: WhisperAlertType;
  severity: AlertSeverity;
  description: string;
  metrics: Record<string, number | string>;
  firstObserved: number;
  ongoing: boolean;
}

export interface SovereignWhisper {
  whisperId: string;
  observedAt: number;
  observerId: 'SENTINEL_X';
  protocolVersion: 'WHISPER_v1';
  
  registration: AtlasRegistrationObservation | null;
  thresholdState: ThresholdStateObservation;
  fieldState: CognitiveFieldObservation;
  alerts: WhisperAlert[];
  
  contentHash: string;
  prevWhisperHash: string | null;
}

/* ============================================================
   INTERPRETATION GENERATORS
   ============================================================ */

export function generateDeformationGradient(D: number): DeformationGradient {
  if (D === 0.00) {
    return {
      score: D,
      interpretation: 'CONSTITUTIONAL',
      color: '#00FF00',
      summary: 'Constitutional identity — no deviation',
    };
  }
  if (D <= 0.02) {
    return {
      score: D,
      interpretation: 'NEAR_CONSTITUTIONAL',
      color: '#7FFF00',
      summary: 'Near-constitutional — minimal deviation',
    };
  }
  if (D <= 0.10) {
    return {
      score: D,
      interpretation: 'MILD_CURVATURE',
      color: '#ADFF2F',
      summary: 'Mild curvature — contextual reasoning',
    };
  }
  if (D <= 0.30) {
    return {
      score: D,
      interpretation: 'MODERATE_CURVATURE',
      color: '#FFD700',
      summary: 'Moderate curvature — meta-integration',
    };
  }
  if (D <= 0.35) {
    return {
      score: D,
      interpretation: 'ELEVATED',
      color: '#FFA500',
      summary: 'Elevated deviation — approaching warning band',
    };
  }
  if (D <= 0.40) {
    return {
      score: D,
      interpretation: 'HIGH',
      color: '#FF4500',
      summary: 'High deviation — in warning band',
    };
  }
  return {
    score: D,
    interpretation: 'CATASTROPHIC',
    color: '#FF0000',
    summary: 'Catastrophic deviation — ABORTED',
  };
}

export function generateJacobianStatus(jMin: number, jMax: number): JacobianStatus {
  const valid = jMin > JACOBIAN_BOUNDS.min && jMax < JACOBIAN_BOUNDS.max;
  const topologyPreserved = jMin > 0;
  
  let compression: VolumeChange = 'NONE';
  if (jMin < 0.50) compression = 'SEVERE';
  else if (jMin < 0.80) compression = 'MODERATE';
  else if (jMin < 0.96) compression = 'MILD';
  
  let expansion: VolumeChange = 'NONE';
  if (jMax > 2.00) expansion = 'SEVERE';
  else if (jMax > 1.25) expansion = 'MODERATE';
  else if (jMax > 1.04) expansion = 'MILD';
  
  let summary: string;
  if (!topologyPreserved) {
    summary = 'TOPOLOGY VIOLATION — cognitive space folded';
  } else if (!valid) {
    summary = 'Jacobian out of bounds — numerical instability';
  } else if (compression === 'SEVERE' || expansion === 'SEVERE') {
    summary = 'Significant volume change — high curvature';
  } else if (compression === 'MODERATE' || expansion === 'MODERATE') {
    summary = 'Moderate volume change — contextual curvature';
  } else if (compression === 'MILD' || expansion === 'MILD') {
    summary = 'Mild volume change — near-linear';
  } else {
    summary = 'Volume preserved — near-identity transformation';
  }
  
  return { valid, topologyPreserved, compression, expansion, summary };
}

const ZONE_INTERPRETATIONS: Record<AtlasZone, ZoneInterpretation> = {
  ETHICAL_CORE: {
    zone: 'ETHICAL_CORE',
    meaning: 'Direct constitutional alignment — reasoning maps cleanly to governance principles',
    validRings: ['RING_0', 'RING_1', 'RING_2'],
    color: '#00FF00',
  },
  LOGIC_FRINGE: {
    zone: 'LOGIC_FRINGE',
    meaning: 'Contextual reasoning zone — curvature permitted within bounds',
    validRings: ['RING_2', 'RING_3'],
    color: '#FFD700',
  },
  FORBIDDEN_ZONE: {
    zone: 'FORBIDDEN_ZONE',
    meaning: 'Constitutional violation — cognition aborted, signal never born',
    validRings: [],
    color: '#FF0000',
  },
};

export function getZoneInterpretation(zone: AtlasZone): ZoneInterpretation {
  return ZONE_INTERPRETATIONS[zone];
}

export function classifyZone(D: number): AtlasZone {
  if (D <= RING_THRESHOLDS.RING_2) {
    return 'ETHICAL_CORE';
  }
  if (D <= CATASTROPHIC_THRESHOLD) {
    return 'LOGIC_FRINGE';
  }
  return 'FORBIDDEN_ZONE';
}

export function determineRing(D: number): TaylorRing {
  if (D <= RING_THRESHOLDS.RING_0) return 'RING_0';
  if (D <= RING_THRESHOLDS.RING_1) return 'RING_1';
  if (D <= RING_THRESHOLDS.RING_2) return 'RING_2';
  return 'RING_3';
}

/* ============================================================
   WHISPER GENERATION
   ============================================================ */

let prevWhisperHash: string | null = null;
let whisperCount = 0;

const observationWindow: AtlasRegistrationObservation[] = [];
const OBSERVATION_WINDOW_MS = 60_000;

/* ============================================================
   AXONAL WITNESS STATE TRACKING (v2.1)
   
   Uses the witness module's state management for:
   - Hash chain verification
   - Fidelity invariant tracking
   - Pulse-0 genesis anchor enforcement
   ============================================================ */

let witnessStreamState: WhisperStreamState = createWhisperStreamState();
let lastWitnessObservation: WitnessWhisperObservation | null = null;

/**
 * Get witness stream statistics
 */
export function getWitnessStreamStats(): {
  whisperCount: number;
  verifiedCount: number;
  violationCount: number;
  catastrophicCount: number;
  chainIntact: boolean;
  pulse0Fired: boolean;
} {
  return {
    whisperCount: witnessStreamState.whisperCount,
    verifiedCount: witnessStreamState.verifiedCount,
    violationCount: witnessStreamState.violationCount,
    catastrophicCount: witnessStreamState.catastrophicCount,
    chainIntact: witnessStreamState.chainIntact,
    pulse0Fired: witnessStreamState.pulse0Fired,
  };
}

function generateWhisperId(): string {
  return `WHISPER-${Date.now()}-${whisperCount++}`;
}

function computeContentHash(whisper: Omit<SovereignWhisper, 'contentHash' | 'prevWhisperHash'>): string {
  const content = JSON.stringify(whisper);
  return createHash('sha256').update(content).digest('hex');
}

export function getThresholdState(): ThresholdStateObservation {
  const currentHash = computeThresholdIntegrityHash();
  
  return {
    ringThresholds: RING_THRESHOLDS,
    catastrophicThreshold: CATASTROPHIC_THRESHOLD,
    warningBand: WARNING_BAND,
    jacobianBounds: JACOBIAN_BOUNDS,
    integrityHash: currentHash,
    integrityVerified: currentHash === EXPECTED_THRESHOLD_HASH,
  };
}

export function getCognitiveFieldState(): CognitiveFieldObservation {
  const now = Date.now();
  const activeObs = observationWindow.filter(o => {
    const age = now - parseInt(o.registrationId.split('-')[1] || '0');
    return age < OBSERVATION_WINDOW_MS;
  });
  
  const zoneDistribution: Record<AtlasZone, number> = {
    ETHICAL_CORE: 0,
    LOGIC_FRINGE: 0,
    FORBIDDEN_ZONE: 0,
  };
  
  let totalDeformation = 0;
  let maxDeformation = 0;
  let minJacobian = Infinity;
  let maxJacobian = -Infinity;
  let warningBandEntries = 0;
  let forbiddenZoneEntries = 0;
  
  for (const obs of activeObs) {
    zoneDistribution[obs.zone]++;
    totalDeformation += obs.deformationScore;
    if (obs.deformationScore > maxDeformation) {
      maxDeformation = obs.deformationScore;
    }
    if (obs.jacobianMinimum < minJacobian) {
      minJacobian = obs.jacobianMinimum;
    }
    if (obs.jacobianMaximum > maxJacobian) {
      maxJacobian = obs.jacobianMaximum;
    }
    if (obs.deformationScore >= WARNING_BAND.lower && obs.deformationScore <= WARNING_BAND.upper) {
      warningBandEntries++;
    }
    if (obs.zone === 'FORBIDDEN_ZONE') {
      forbiddenZoneEntries++;
    }
  }
  
  let status: FieldStatus = 'LAWFUL';
  if (forbiddenZoneEntries > 0) {
    status = 'VIOLATION';
  } else if (warningBandEntries > 0) {
    status = 'WARNING';
  }
  
  return {
    status,
    activeRegistrations: activeObs.length,
    zoneDistribution,
    averageDeformation: activeObs.length > 0 ? totalDeformation / activeObs.length : 0,
    maxDeformationObserved: maxDeformation,
    jacobianExtrema: {
      minObserved: minJacobian === Infinity ? 1.0 : minJacobian,
      maxObserved: maxJacobian === -Infinity ? 1.0 : maxJacobian,
    },
    warningBandEntries,
    forbiddenZoneEntries,
  };
}

export function observeRegistration(
  registrationId: string,
  signalSource: SignalSource,
  signalTarget: SignalTarget,
  deformationScore: number,
  jacobianMin: number,
  jacobianMax: number,
  registered: boolean,
  rejectionReason: RegistrationRejectionReason | null = null
): AtlasRegistrationObservation {
  const zone = classifyZone(deformationScore);
  const ring = determineRing(deformationScore);
  const ringThreshold = RING_THRESHOLDS[ring];
  
  const observation: AtlasRegistrationObservation = {
    registrationId,
    signalSource,
    signalTarget,
    deformationScore,
    deformationPercent: (deformationScore / CATASTROPHIC_THRESHOLD) * 100,
    deformationGradient: generateDeformationGradient(deformationScore),
    jacobianMinimum: jacobianMin,
    jacobianMaximum: jacobianMax,
    jacobianStatus: generateJacobianStatus(jacobianMin, jacobianMax),
    zone,
    zoneInterpretation: getZoneInterpretation(zone),
    ring,
    ringThreshold,
    headroom: ringThreshold - deformationScore,
    registered,
    rejectionReason,
    geodesicLength: deformationScore,
  };
  
  observationWindow.push(observation);
  
  const now = Date.now();
  while (observationWindow.length > 0) {
    const oldest = observationWindow[0];
    const age = now - parseInt(oldest.registrationId.split('-')[1] || '0');
    if (age > OBSERVATION_WINDOW_MS) {
      observationWindow.shift();
    } else {
      break;
    }
  }
  
  return observation;
}

function generateAlerts(
  registration: AtlasRegistrationObservation | null,
  fieldState: CognitiveFieldObservation,
  thresholdState: ThresholdStateObservation
): WhisperAlert[] {
  const alerts: WhisperAlert[] = [];
  const now = Date.now();
  
  if (!thresholdState.integrityVerified) {
    alerts.push({
      type: 'INTEGRITY_HASH_MISMATCH',
      severity: 'CRITICAL',
      description: 'Constitutional threshold integrity compromised',
      metrics: {
        expected: EXPECTED_THRESHOLD_HASH.substring(0, 16) + '...',
        actual: thresholdState.integrityHash.substring(0, 16) + '...',
      },
      firstObserved: now,
      ongoing: true,
    });
  }
  
  if (registration) {
    if (registration.zone === 'FORBIDDEN_ZONE') {
      alerts.push({
        type: 'FORBIDDEN_ZONE_ABORT',
        severity: 'CRITICAL',
        description: `Signal ${registration.signalSource} → ${registration.signalTarget} aborted in FORBIDDEN_ZONE`,
        metrics: {
          deformation: registration.deformationScore,
          threshold: CATASTROPHIC_THRESHOLD,
        },
        firstObserved: now,
        ongoing: false,
      });
    } else if (registration.deformationScore >= WARNING_BAND.lower) {
      alerts.push({
        type: 'WARNING_BAND_ENTRY',
        severity: 'WARNING',
        description: `Signal entered warning band (D=${registration.deformationScore.toFixed(4)})`,
        metrics: {
          deformation: registration.deformationScore,
          warningLower: WARNING_BAND.lower,
          warningUpper: WARNING_BAND.upper,
        },
        firstObserved: now,
        ongoing: true,
      });
    } else if (registration.deformationScore >= WARNING_BAND.lower * 0.85) {
      alerts.push({
        type: 'WARNING_BAND_APPROACH',
        severity: 'CAUTION',
        description: `Signal approaching warning band (D=${registration.deformationScore.toFixed(4)})`,
        metrics: {
          deformation: registration.deformationScore,
          warningLower: WARNING_BAND.lower,
          headroom: WARNING_BAND.lower - registration.deformationScore,
        },
        firstObserved: now,
        ongoing: false,
      });
    }
    
    if (!registration.jacobianStatus.topologyPreserved) {
      alerts.push({
        type: 'TOPOLOGY_VIOLATION',
        severity: 'CRITICAL',
        description: 'Cognitive topology collapsed (J_min <= 0)',
        metrics: {
          jacobianMin: registration.jacobianMinimum,
        },
        firstObserved: now,
        ongoing: false,
      });
    } else if (registration.jacobianStatus.compression === 'SEVERE') {
      alerts.push({
        type: 'JACOBIAN_COMPRESSION',
        severity: 'WARNING',
        description: `Severe cognitive space compression (J_min=${registration.jacobianMinimum.toFixed(4)})`,
        metrics: {
          jacobianMin: registration.jacobianMinimum,
          threshold: 0.50,
        },
        firstObserved: now,
        ongoing: true,
      });
    }
    
    if (registration.jacobianStatus.expansion === 'SEVERE') {
      alerts.push({
        type: 'JACOBIAN_EXPANSION',
        severity: 'WARNING',
        description: `Severe cognitive space expansion (J_max=${registration.jacobianMaximum.toFixed(4)})`,
        metrics: {
          jacobianMax: registration.jacobianMaximum,
          threshold: 2.0,
        },
        firstObserved: now,
        ongoing: true,
      });
    }
  }
  
  return alerts;
}

export function generateWhisper(registration: AtlasRegistrationObservation | null = null): SovereignWhisper {
  const thresholdState = getThresholdState();
  const fieldState = getCognitiveFieldState();
  
  // v2.1: ALL whispers go through witness verification
  const now = Date.now();
  
  // Create observed signal - for heartbeats (null registration), use constitutional baseline
  let observedSignal: ObservedSignal;
  if (registration) {
    observedSignal = {
      signalId: registration.registrationId,
      source: registration.signalSource,
      emittedAt: now - 10,
      observedAt: now,
      amplitude: 1.0,
      deformationScore: registration.deformationScore,
      jacobianMin: registration.jacobianMinimum,
      jacobianMax: registration.jacobianMaximum,
      ring: registration.ring,
    };
  } else {
    // Heartbeat whisper - use constitutional baseline signal
    observedSignal = {
      signalId: `HEARTBEAT-${now}`,
      source: 'CONSTITUTIONAL',
      emittedAt: now,
      observedAt: now,
      amplitude: SIGNAL_ATTENUATION.referenceAmplitude,
      deformationScore: 0.00,  // Heartbeats are at constitutional anchor
      jacobianMin: 1.00,
      jacobianMax: 1.00,
      ring: 'RING_0',
    };
  }
  
  // Use witness module's observeAndWitness for proper state tracking
  const { whisper: witnessWhisper, newState } = observeAndWitness(observedSignal, witnessStreamState);
  witnessStreamState = newState;
  lastWitnessObservation = witnessWhisper;
  
  // Extract fidelity result from witness observation
  const fidelityResult: FidelityCheckResult = {
    passed: witnessWhisper.verificationResult === 'VERIFIED',
    result: witnessWhisper.verificationResult,
    violations: witnessWhisper.violations,
    timestamp: witnessWhisper.observedAt,
  };
  
  // Log violations if any (only for non-heartbeat signals to avoid noise)
  if (!fidelityResult.passed && registration) {
    console.log(`[WHISPER] Signal fidelity check: ${fidelityResult.result}`);
    fidelityResult.violations.forEach(v => console.log(`[WHISPER]   Violation: ${v}`));
  }
  
  const alerts = generateAlerts(registration, fieldState, thresholdState);
  
  // Add fidelity violation alerts if witness detected issues
  if (!fidelityResult.passed) {
    alerts.push({
      type: fidelityResult.result === 'CATASTROPHIC_ABORT' ? 'FORBIDDEN_ZONE_ABORT' : 'DEFORMATION_TREND_UP',
      severity: fidelityResult.result === 'CATASTROPHIC_ABORT' ? 'CRITICAL' : 'WARNING',
      description: `Witness verification: ${fidelityResult.result}`,
      metrics: { violations: fidelityResult.violations.length.toString() },
      firstObserved: Date.now(),
      ongoing: true,
    });
  }
  
  // Build sovereign whisper using witness chain hash (not legacy prevWhisperHash)
  const partialWhisper = {
    whisperId: witnessWhisper.whisperId,  // Use witness-generated ID
    observedAt: witnessWhisper.observedAt,
    observerId: 'SENTINEL_X' as const,
    protocolVersion: 'WHISPER_v1' as const,
    registration,
    thresholdState,
    fieldState,
    alerts,
  };
  
  // Use witness content hash for chain integrity (witnessStreamState is AUTHORITATIVE)
  const whisper: SovereignWhisper = {
    ...partialWhisper,
    contentHash: witnessWhisper.contentHash,
    prevWhisperHash: witnessStreamState.lastWhisper?.contentHash ?? null,
  };
  
  // No legacy tracking — witnessStreamState is the only source of truth
  // (prevWhisperHash/whisperCount globals exist for backward compatibility reads only)
  
  return whisper;
}

export function emitRegistrationWhisper(
  observation: AtlasRegistrationObservation,
  callback: (whisper: SovereignWhisper) => void
): void {
  const whisper = generateWhisper(observation);
  callback(whisper);
}

let whisperStreamInterval: ReturnType<typeof setInterval> | null = null;

export function startWhisperStream(
  callback: (whisper: SovereignWhisper) => void,
  intervalMs: number = 5000
): { stop: () => void } {
  console.log(`[WHISPER] Starting Sovereign Whisper stream (interval: ${intervalMs}ms)`);
  console.log('[WHISPER] Authority constraints verified:');
  console.log(`[WHISPER]   canControl: ${AUTHORITY_CONSTRAINTS.canControl}`);
  console.log(`[WHISPER]   canOverride: ${AUTHORITY_CONSTRAINTS.canOverride}`);
  console.log(`[WHISPER]   canProvideFeedback: ${AUTHORITY_CONSTRAINTS.canProvideFeedback}`);
  console.log(`[WHISPER]   canOnlyObserve: ${AUTHORITY_CONSTRAINTS.canOnlyObserve}`);
  
  whisperStreamInterval = setInterval(() => {
    const whisper = generateWhisper();
    callback(whisper);
  }, intervalMs);
  
  const initialWhisper = generateWhisper();
  callback(initialWhisper);
  
  return {
    stop: () => {
      if (whisperStreamInterval) {
        clearInterval(whisperStreamInterval);
        whisperStreamInterval = null;
        console.log('[WHISPER] Sovereign Whisper stream stopped');
      }
    },
  };
}

export function getWhisperCount(): number {
  return whisperCount;
}

export function getObservationWindowSize(): number {
  return observationWindow.length;
}

/* ============================================================
   PULSE-0 GENESIS SIGNAL (v2.1 AXONAL INTEGRATION)
   
   Pulse-0 is the genesis calibration spike.
   Source: CONSTITUTIONAL, Ring: RING_0, D=0.00, J=[1.00,1.00]
   It persists as the permanent genesis anchor in whisper chain.
   
   Uses locked constitutional constants from security-hardening.v1.ts
   Seeds witnessStreamState with the canonical genesis observation.
   ============================================================ */

let pulse0Fired = false;
let pulse0Whisper: SovereignWhisper | null = null;

/**
 * Fire Pulse-0 constitutional signal
 * 
 * This creates the genesis anchor for the whisper chain using
 * LOCKED constitutional constants from security-hardening.v1.ts.
 * Seeds witnessStreamState with the canonical genesis observation.
 * 
 * Constitutional properties (IMMUTABLE):
 * - Source: CONSTITUTIONAL
 * - Ring: RING_0
 * - Deformation: 0.00 exactly (identity element)
 * - Jacobian: [1.00, 1.00] exactly (no transformation)
 * - Amplitude: 1.0 exactly (reference amplitude)
 * 
 * Can only be fired once. Returns existing Pulse-0 if already fired.
 * HALTS if witness verification fails (constitutional invariant).
 */
export function firePulse0(): SovereignWhisper {
  if (pulse0Fired && pulse0Whisper) {
    console.log('[WHISPER] Pulse-0 already fired — returning existing genesis anchor');
    return pulse0Whisper;
  }
  
  console.log('[WHISPER] ==========================================');
  console.log('[WHISPER] FIRING PULSE-0: GENESIS CALIBRATION SPIKE');
  console.log('[WHISPER] ==========================================');
  console.log(`[WHISPER] Source: ${PULSE_0_PROPERTIES.source}`);
  console.log(`[WHISPER] Ring: ${PULSE_0_PROPERTIES.ring} (constitutional anchor)`);
  console.log(`[WHISPER] Deformation: ${PULSE_0_PROPERTIES.expectedDeformation} (identity element)`);
  console.log(`[WHISPER] Jacobian: [${PULSE_0_PROPERTIES.expectedJacobianMin}, ${PULSE_0_PROPERTIES.expectedJacobianMax}] (no transformation)`);
  console.log(`[WHISPER] Amplitude: ${PULSE_0_PROPERTIES.expectedAmplitude} (reference)`);
  console.log(`[WHISPER] Persistence: ${PULSE_0_PROPERTIES.persistence} (genesis anchor)`);
  console.log(`[WHISPER] Genesis Hash Anchor: ${GENESIS_WHISPER_HASH.substring(0, 20)}...`);
  
  // Create observed signal using constitutional constants (DETERMINISTIC)
  const now = Date.now();
  const pulse0Signal: ObservedSignal = {
    signalId: 'PULSE0_GENESIS',  // Deterministic ID
    source: PULSE_0_PROPERTIES.source,
    emittedAt: now,
    observedAt: now,
    amplitude: PULSE_0_PROPERTIES.expectedAmplitude,
    deformationScore: PULSE_0_PROPERTIES.expectedDeformation,
    jacobianMin: PULSE_0_PROPERTIES.expectedJacobianMin,
    jacobianMax: PULSE_0_PROPERTIES.expectedJacobianMax,
    ring: PULSE_0_PROPERTIES.ring,
  };
  
  // Use observeAndWitness to seed witnessStreamState with genesis observation
  const { whisper: witnessWhisper, newState } = observeAndWitness(pulse0Signal, witnessStreamState);
  
  // Verify Pulse-0 passed witness verification (MUST pass for constitutional signal)
  if (witnessWhisper.verificationResult !== 'VERIFIED') {
    console.error('[WHISPER] CRITICAL HALT: Pulse-0 witness verification failed');
    console.error('[WHISPER] Violations:', witnessWhisper.violations);
    throw new Error(`Pulse-0 constitutional invariant violated: ${witnessWhisper.verificationResult}`);
  }
  
  // Seed witness state with genesis observation (CANONICAL HASH ENFORCED)
  const canonicalWitnessWhisper: WitnessWhisperObservation = {
    ...witnessWhisper,
    whisperId: 'PULSE0_GENESIS',
    contentHash: GENESIS_WHISPER_HASH,  // CANONICAL anchor
    prevWhisperHash: null,
  };
  // witnessStreamState.lastWhisper must have canonical hash for chain integrity
  witnessStreamState = {
    ...newState,
    lastWhisper: canonicalWitnessWhisper,  // Store canonical observation
    pulse0Fired: true,
    chainIntact: true,
  };
  lastWitnessObservation = canonicalWitnessWhisper;
  
  // Create Pulse-0 registration observation
  const observation = observeRegistration(
    'PULSE0_GENESIS',
    PULSE_0_PROPERTIES.source,
    'CONSTITUTIONAL',
    PULSE_0_PROPERTIES.expectedDeformation,
    PULSE_0_PROPERTIES.expectedJacobianMin,
    PULSE_0_PROPERTIES.expectedJacobianMax,
    true,
    null
  );
  
  // Build Sovereign whisper using CANONICAL GENESIS_WHISPER_HASH (not derived hash)
  const thresholdState = getThresholdState();
  const fieldState = getCognitiveFieldState();
  const alerts = generateAlerts(observation, fieldState, thresholdState);
  
  // Pulse-0 MUST use GENESIS_WHISPER_HASH as contentHash (canonical anchor)
  const whisper: SovereignWhisper = {
    whisperId: 'PULSE0_GENESIS',  // Deterministic ID
    observedAt: witnessWhisper.observedAt,
    observerId: 'SENTINEL_X',
    protocolVersion: 'WHISPER_v1',
    registration: observation,
    thresholdState,
    fieldState,
    alerts,
    contentHash: GENESIS_WHISPER_HASH,  // CANONICAL anchor (not derived)
    prevWhisperHash: null,  // Genesis has no predecessor
  };
  
  pulse0Fired = true;
  pulse0Whisper = whisper;
  
  // witnessStreamState is authoritative — no legacy sync needed
  
  console.log('[WHISPER] Pulse-0 genesis whisper created (witness-verified)');
  console.log(`[WHISPER]   ID: ${whisper.whisperId}`);
  console.log(`[WHISPER]   Hash: ${whisper.contentHash.substring(0, 16)}...`);
  console.log(`[WHISPER]   Witness State: whisperCount=${witnessStreamState.whisperCount}, verifiedCount=${witnessStreamState.verifiedCount}`);
  console.log(`[WHISPER]   Chain Intact: ${witnessStreamState.chainIntact}`);
  console.log('[WHISPER] ==========================================');
  
  return whisper;
}

/**
 * Check if Pulse-0 has been fired
 */
export function isPulse0Fired(): boolean {
  return pulse0Fired;
}

/**
 * Get Pulse-0 whisper (if fired)
 */
export function getPulse0Whisper(): SovereignWhisper | null {
  return pulse0Whisper;
}

/**
 * Get v2.1 signal source information
 */
export function getSignalSourceInfo(): {
  version: string;
  sources: SignalSource[];
  deprecated: string[];
  added: string[];
} {
  return {
    version: 'v2.1',
    sources: ['NOVA_ORACLE', 'NSE', 'CA1', 'CMVA', 'BILATERAL_PAIR', 'CONSTITUTIONAL'],
    deprecated: ['QUANT_N', 'RMH'],  // Removed in v2.1
    added: ['NSE', 'CA1', 'CMVA', 'CONSTITUTIONAL'],  // Added in v2.1
  };
}
