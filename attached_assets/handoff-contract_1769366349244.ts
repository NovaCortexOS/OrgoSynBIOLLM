/**
 * SX1 ↔ NOVAORACLE HANDOFF CONTRACT v1.2.3
 * P0-B: Versioned Contract with Retry Semantics
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 */

import { createHash, createHmac } from 'crypto';
import type { 
  EnsembleId, 
  UnitId, 
  Hash256, 
  EpochMs,
  TaylorRing,
  DiversityCollapse,
  JacobianComputationStatus
} from './ensemble-types';

export const HANDOFF_CONTRACT_VERSION = '1.2.3';
export const ENSEMBLE_CONSTITUTION_HASH = '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be';

export interface HandoffTimeoutConfig {
  requestTimeoutMs: number;
  retryAttempts: number;
  retryBackoffMs: number;
  maxBackoffMs: number;
}

export const DEFAULT_TIMEOUT_CONFIG: HandoffTimeoutConfig = {
  requestTimeoutMs: 3000,
  retryAttempts: 3,
  retryBackoffMs: 500,
  maxBackoffMs: 5000
};

export interface JacobianStatus {
  status: JacobianComputationStatus;
  sigmaMin?: number;
  sigmaMax?: number;
  confidencePenalty: number;
}

export interface DiversityMeasurement {
  minPairwiseDistance: number;
  collapse: DiversityCollapse;
  anomalyUnits?: string[];
}

export interface UnitGateResult {
  unitId: UnitId;
  deformationPassed: boolean;
  jacobianPassed: boolean;
  excluded: boolean;
  exclusionReason?: string;
}

export interface SX1MeasurementsEnhanced {
  deformations: number[];
  sensitivities: number[];
  velocities: number[];
  jacobianStatuses: JacobianStatus[];
  coherence: number;
  meanPhase: number;
  diversity: DiversityMeasurement;
  gateResults: UnitGateResult[];
}

export interface SX1HandoffEnvelope {
  schemaVersion: string;
  constitutionHash: Hash256;
  ensembleId: EnsembleId;
  eventIndex: number;
  measuredAt: EpochMs;
  producerNodeId: 'SX1';
  measurements: SX1MeasurementsEnhanced;
  payloadHash: Hash256;
  signature?: string;
}

export interface HandoffValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function computePayloadHash(measurements: SX1MeasurementsEnhanced): Hash256 {
  const serialized = JSON.stringify(measurements, Object.keys(measurements).sort());
  return createHash('sha256').update(serialized).digest('hex');
}

export function signEnvelope(envelope: SX1HandoffEnvelope, secret: string): string {
  const data = JSON.stringify({
    schemaVersion: envelope.schemaVersion,
    constitutionHash: envelope.constitutionHash,
    ensembleId: envelope.ensembleId,
    eventIndex: envelope.eventIndex,
    payloadHash: envelope.payloadHash
  });
  return createHmac('sha256', secret).update(data).digest('hex');
}

export function verifySignature(
  envelope: SX1HandoffEnvelope, 
  signature: string, 
  secret: string
): boolean {
  const expected = signEnvelope(envelope, secret);
  return signature === expected;
}

export function validateHandoff(
  envelope: SX1HandoffEnvelope,
  expectedConstitutionHash: Hash256 = ENSEMBLE_CONSTITUTION_HASH
): HandoffValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  if (envelope.schemaVersion !== HANDOFF_CONTRACT_VERSION) {
    errors.push(
      `Schema version mismatch: got ${envelope.schemaVersion}, expected ${HANDOFF_CONTRACT_VERSION}`
    );
  }
  
  if (envelope.constitutionHash !== expectedConstitutionHash) {
    errors.push(
      `Constitution hash mismatch: got ${envelope.constitutionHash.substring(0, 16)}..., ` +
      `expected ${expectedConstitutionHash.substring(0, 16)}...`
    );
  }
  
  const computedHash = computePayloadHash(envelope.measurements);
  if (computedHash !== envelope.payloadHash) {
    errors.push('Payload hash mismatch — data may be corrupted');
  }
  
  const age = Date.now() - envelope.measuredAt;
  if (age > 30000) {
    warnings.push(`Stale measurement: ${age}ms old`);
  }
  if (age < 0) {
    errors.push('Measurement timestamp is in the future');
  }
  
  if (envelope.producerNodeId !== 'SX1') {
    errors.push(`Unknown producer: ${envelope.producerNodeId}`);
  }
  
  const { measurements } = envelope;
  if (!measurements.deformations || measurements.deformations.length === 0) {
    errors.push('Missing deformation measurements');
  }
  if (typeof measurements.coherence !== 'number' || isNaN(measurements.coherence)) {
    errors.push('Invalid coherence value');
  }
  if (!measurements.gateResults || measurements.gateResults.length === 0) {
    errors.push('Missing gate results');
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

export type HandoffState = 
  | 'IDLE'
  | 'REQUESTED'
  | 'AWAITING_RESPONSE'
  | 'RECEIVED'
  | 'VALIDATED'
  | 'TIMEOUT'
  | 'RETRY_PENDING'
  | 'FAILED';

export interface HandoffStateMachine {
  state: HandoffState;
  requestedAt?: EpochMs;
  lastAttemptAt?: EpochMs;
  attemptCount: number;
  envelope?: SX1HandoffEnvelope;
  validationResult?: HandoffValidationResult;
  error?: string;
}

export function createHandoffStateMachine(): HandoffStateMachine {
  return {
    state: 'IDLE',
    attemptCount: 0
  };
}

export async function requestMeasurements(
  stateMachine: HandoffStateMachine,
  ensembleId: EnsembleId,
  eventIndex: number,
  config: HandoffTimeoutConfig = DEFAULT_TIMEOUT_CONFIG,
  fetchFn: () => Promise<SX1HandoffEnvelope | null>
): Promise<HandoffStateMachine> {
  
  stateMachine.state = 'REQUESTED';
  stateMachine.requestedAt = Date.now();
  stateMachine.attemptCount++;
  stateMachine.lastAttemptAt = Date.now();
  
  try {
    const timeoutPromise = new Promise<null>((_, reject) => {
      setTimeout(() => reject(new Error('TIMEOUT')), config.requestTimeoutMs);
    });
    
    stateMachine.state = 'AWAITING_RESPONSE';
    const envelope = await Promise.race([fetchFn(), timeoutPromise]);
    
    if (!envelope) {
      stateMachine.state = 'TIMEOUT';
      stateMachine.error = 'SX1 returned null';
      return stateMachine;
    }
    
    stateMachine.state = 'RECEIVED';
    stateMachine.envelope = envelope;
    
    return stateMachine;
    
  } catch (error) {
    if (error instanceof Error && error.message === 'TIMEOUT') {
      stateMachine.state = 'TIMEOUT';
      stateMachine.error = `Request timed out after ${config.requestTimeoutMs}ms`;
    } else {
      stateMachine.state = 'FAILED';
      stateMachine.error = error instanceof Error ? error.message : 'Unknown error';
    }
    
    if (stateMachine.attemptCount < config.retryAttempts) {
      stateMachine.state = 'RETRY_PENDING';
      const backoff = Math.min(
        config.retryBackoffMs * Math.pow(2, stateMachine.attemptCount - 1),
        config.maxBackoffMs
      );
      console.log(`[HANDOFF] Retry ${stateMachine.attemptCount}/${config.retryAttempts} in ${backoff}ms`);
      
      await new Promise(resolve => setTimeout(resolve, backoff));
      return requestMeasurements(stateMachine, ensembleId, eventIndex, config, fetchFn);
    }
    
    stateMachine.state = 'FAILED';
    return stateMachine;
  }
}

export function createHandoffEnvelope(
  ensembleId: EnsembleId,
  eventIndex: number,
  measurements: SX1MeasurementsEnhanced
): SX1HandoffEnvelope {
  const payloadHash = computePayloadHash(measurements);
  
  return {
    schemaVersion: HANDOFF_CONTRACT_VERSION,
    constitutionHash: ENSEMBLE_CONSTITUTION_HASH,
    ensembleId,
    eventIndex,
    measuredAt: Date.now(),
    producerNodeId: 'SX1',
    measurements,
    payloadHash
  };
}
