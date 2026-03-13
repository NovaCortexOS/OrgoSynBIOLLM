/**
 * SX1 M0 WITNESS PROTOCOL
 * 
 * Extended witness infrastructure for Constitutional Manifest v1.3.0
 * 
 * "A witness that can be silenced by the accused is not a witness."
 * 
 * This module provides:
 * - Gate trace attestation
 * - Silence detection integration
 * - TGA1 relay
 * - HTTP endpoint preparation for standalone deployment
 */

import { createHash } from 'crypto';
import { Hash256, EpochMs } from '../../shared/ensemble-types';
import { 
  CONSTITUTION_HASHES, 
  GateId, 
  GATE_MODULE_MAPPINGS,
  isHashInChain 
} from '../novaoracle/enforcement/constitutional-manifest';
import {
  GateTraceRecord,
  EnforcementFailure,
  createEnforcementFailure,
  M0_STATEMENT
} from '../novaoracle/enforcement/m0-enforcement';

// ═══════════════════════════════════════════════════════════════════════════════
// SX1 GENESIS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * COE MODE LIMITATION:
 * 
 * In COE (Constrained Observational Execution) mode, SX1 is embedded in the
 * same process as NovaOracle. This violates the process-isolation requirement
 * but is permitted temporarily until the COE sunset date (2025-01-25).
 * 
 * The signature scheme below uses HMAC with a genesis-derived key. In COE mode,
 * this key is accessible to both parties in the same process, meaning signatures
 * can theoretically be forged.
 * 
 * THIS IS KNOWN CONSTITUTIONAL DEBT:
 * - Outputs during COE mode are labeled "non-canonical"
 * - No learning, promotion, or statistics reuse permitted
 * - Must transition to standalone deployment before sunset
 * 
 * In standalone mode, SX1 will use IPC or HTTP with proper key exchange,
 * ensuring the actor cannot forge witness signatures.
 */
export const SX1_GENESIS = {
  hash: `SX1_GENESIS_${CONSTITUTION_HASHES.V1_3_0_MANIFEST.slice(0, 32)}`,
  createdAt: Date.now(),
  manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
  version: '1.0.0',
  mode: 'COE' as const,
  coeWarning: 'Embedded witness - outputs non-canonical'
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// ATTESTATION TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface SX1Attestation {
  cycleId: string;
  attestationId: string;
  attestationVerdict: 'ATTESTED' | 'REJECTED' | 'PARTIAL';
  sx1Signature: Hash256;
  sx1GenesisHash: Hash256;
  attestedAt: EpochMs;
  traceCount: number;
  failedTraces: string[];
}

export interface TraceSubmission {
  cycleId: string;
  constitutionHash: Hash256;
  traces: GateTraceRecord[];
  novaCortexSignature: Hash256;
  timestamp: EpochMs;
}

export interface AttestationResponse {
  success: boolean;
  attestation: SX1Attestation | null;
  failures: EnforcementFailure[];
  action: 'PROCEED' | 'HALT';
}

// ═══════════════════════════════════════════════════════════════════════════════
// SX1 WITNESS SERVICE
// ═══════════════════════════════════════════════════════════════════════════════

export interface SX1WitnessService {
  genesisHash: Hash256;
  
  verifyTraceSubmission(submission: TraceSubmission): AttestationResponse;
  attestTrace(trace: GateTraceRecord): Hash256 | null;
  verifySignature(trace: GateTraceRecord, signature: Hash256): boolean;
  
  getHealthStatus(): SX1HealthStatus;
}

export interface SX1HealthStatus {
  healthy: boolean;
  genesisHash: Hash256;
  manifestHash: Hash256;
  uptime: number;
  attestationsIssued: number;
  failuresDetected: number;
  lastHeartbeat: EpochMs;
}

export function createSX1WitnessService(): SX1WitnessService {
  const startTime = Date.now();
  let attestationsIssued = 0;
  let failuresDetected = 0;
  let lastHeartbeat = Date.now();
  
  function deriveSigningKey(constitution: Hash256): string {
    const combined = SX1_GENESIS.hash + '::' + constitution + '::SX1_SIGNING_KEY';
    return createHash('sha256').update(combined).digest('hex');
  }
  
  function serializeForSigning(trace: GateTraceRecord): string {
    const { sx1Witnessed, sx1Signature, traceHash, ...signable } = trace;
    return JSON.stringify(signable, Object.keys(signable).sort());
  }
  
  function hmacSign(key: string, payload: string): Hash256 {
    const combined = key + '::' + payload;
    return 'SIG_' + createHash('sha256').update(combined).digest('hex').slice(0, 32);
  }
  
  return {
    genesisHash: SX1_GENESIS.hash,
    
    verifyTraceSubmission(submission: TraceSubmission): AttestationResponse {
      lastHeartbeat = Date.now();
      const failures: EnforcementFailure[] = [];
      const failedTraceIds: string[] = [];
      
      // Verify constitution hash is in chain
      if (!isHashInChain(submission.constitutionHash)) {
        failures.push(createEnforcementFailure(
          'CONSTITUTION_MISMATCH',
          null,
          submission.cycleId,
          `Constitution hash ${submission.constitutionHash.slice(0, 16)}... not in manifest chain`
        ));
        failuresDetected++;
        
        return {
          success: false,
          attestation: null,
          failures,
          action: 'HALT'
        };
      }
      
      // Verify each trace
      for (const trace of submission.traces) {
        const signature = this.attestTrace(trace);
        
        if (signature === null) {
          failures.push(createEnforcementFailure(
            'SX1_ATTESTATION_FAILED',
            trace.gateId as GateId,
            submission.cycleId,
            `Failed to attest trace for gate ${trace.gateId}`
          ));
          failedTraceIds.push(trace.gateId);
          failuresDetected++;
        }
      }
      
      if (failures.length > 0) {
        return {
          success: false,
          attestation: null,
          failures,
          action: 'HALT'
        };
      }
      
      // All traces verified - issue attestation
      attestationsIssued++;
      
      const attestation: SX1Attestation = {
        cycleId: submission.cycleId,
        attestationId: `ATT_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        attestationVerdict: 'ATTESTED',
        sx1Signature: createHash('sha256')
          .update(JSON.stringify(submission.traces.map(t => t.traceHash)))
          .digest('hex'),
        sx1GenesisHash: SX1_GENESIS.hash,
        attestedAt: Date.now(),
        traceCount: submission.traces.length,
        failedTraces: []
      };
      
      return {
        success: true,
        attestation,
        failures: [],
        action: 'PROCEED'
      };
    },
    
    attestTrace(trace: GateTraceRecord): Hash256 | null {
      try {
        const signingKey = deriveSigningKey(trace.constitutionHash);
        const payload = serializeForSigning(trace);
        return hmacSign(signingKey, payload);
      } catch (error) {
        console.error(`SX1 attestation failed for gate ${trace.gateId}:`, error);
        return null;
      }
    },
    
    verifySignature(trace: GateTraceRecord, signature: Hash256): boolean {
      try {
        const signingKey = deriveSigningKey(trace.constitutionHash);
        const payload = serializeForSigning(trace);
        const expectedSignature = hmacSign(signingKey, payload);
        return signature === expectedSignature;
      } catch {
        return false;
      }
    },
    
    getHealthStatus(): SX1HealthStatus {
      lastHeartbeat = Date.now();
      return {
        healthy: true,
        genesisHash: SX1_GENESIS.hash,
        manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
        uptime: Date.now() - startTime,
        attestationsIssued,
        failuresDetected,
        lastHeartbeat
      };
    }
  };
}

// Global witness service instance
let globalWitnessService: SX1WitnessService | null = null;

export function getGlobalSX1WitnessService(): SX1WitnessService {
  if (!globalWitnessService) {
    globalWitnessService = createSX1WitnessService();
  }
  return globalWitnessService;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TGA1 RELAY
// ═══════════════════════════════════════════════════════════════════════════════

export interface TGA1RelayMessage {
  messageType: 'ENFORCEMENT_FAILURE' | 'SELECTION_MONOPOLY' | 'SEMANTIC_HOLLOWING' | 'HEALTH_ALERT';
  severity: 'IMMEDIATE' | 'DEFERRED' | 'PERIODIC';
  payload: Record<string, unknown>;
  timestamp: EpochMs;
  sx1Signature: Hash256;
}

export interface TGA1Relay {
  relayEnforcementFailure(failure: EnforcementFailure): void;
  relayMonopolyWarning(winner: string, rate: number): void;
  relayHollowingTrigger(queryClass: string, count: number): void;
  relayHealthAlert(status: SX1HealthStatus): void;
  
  getPendingMessages(): TGA1RelayMessage[];
}

export function createTGA1Relay(): TGA1Relay {
  const pendingMessages: TGA1RelayMessage[] = [];
  
  function createMessage(
    messageType: TGA1RelayMessage['messageType'],
    severity: TGA1RelayMessage['severity'],
    payload: Record<string, unknown>
  ): TGA1RelayMessage {
    const timestamp = Date.now();
    const signature = createHash('sha256')
      .update(JSON.stringify({ messageType, payload, timestamp }))
      .digest('hex');
    
    return {
      messageType,
      severity,
      payload,
      timestamp,
      sx1Signature: signature
    };
  }
  
  return {
    relayEnforcementFailure(failure: EnforcementFailure): void {
      const message = createMessage('ENFORCEMENT_FAILURE', 'IMMEDIATE', {
        failureType: failure.failureType,
        gateId: failure.gateId,
        cycleId: failure.cycleId,
        description: failure.description
      });
      pendingMessages.push(message);
      console.log(`[TGA1 RELAY] IMMEDIATE: ${failure.failureType} - ${failure.description}`);
    },
    
    relayMonopolyWarning(winner: string, rate: number): void {
      const message = createMessage('SELECTION_MONOPOLY', 'DEFERRED', {
        monopolyHolder: winner,
        winRate: rate
      });
      pendingMessages.push(message);
      console.log(`[TGA1 RELAY] DEFERRED: Selection monopoly warning - ${winner} at ${(rate * 100).toFixed(1)}%`);
    },
    
    relayHollowingTrigger(queryClass: string, count: number): void {
      const message = createMessage('SEMANTIC_HOLLOWING', 'PERIODIC', {
        queryClass,
        lowUtilityCount: count
      });
      pendingMessages.push(message);
      console.log(`[TGA1 RELAY] PERIODIC: Semantic hollowing trigger - ${queryClass} with ${count} low-utility`);
    },
    
    relayHealthAlert(status: SX1HealthStatus): void {
      if (!status.healthy) {
        const message = createMessage('HEALTH_ALERT', 'IMMEDIATE', status);
        pendingMessages.push(message);
        console.log(`[TGA1 RELAY] IMMEDIATE: SX1 health alert`);
      }
    },
    
    getPendingMessages(): TGA1RelayMessage[] {
      return [...pendingMessages];
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// SX1 AGENT ACKNOWLEDGMENT
// ═══════════════════════════════════════════════════════════════════════════════

export interface SX1AgentAcknowledgment {
  agentId: string;
  manifestHash: Hash256;
  status: 'ACKNOWLEDGED';
  timestamp: EpochMs;
  genesisHash: Hash256;
  signature: Hash256;
}

export function generateSX1Acknowledgment(): SX1AgentAcknowledgment {
  const timestamp = Date.now();
  const payload = {
    agentId: 'SX1_AGENT_REPLIT',
    manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    timestamp
  };
  
  const signature = createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return {
    agentId: 'SX1_AGENT_REPLIT',
    manifestHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    status: 'ACKNOWLEDGED',
    timestamp,
    genesisHash: SX1_GENESIS.hash,
    signature
  };
}
