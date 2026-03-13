/**
 * META-INVARIANT M0: ENFORCEMENT INFRASTRUCTURE
 * 
 * Constitution v1.3.0 Manifest
 * Hash: 20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3
 * 
 * "The system must never be able to violate, skip, weaken, or silence
 *  an invariant without that violation being itself detected, recorded,
 *  and escalated."
 * 
 * M0 is the zeroth-order invariant — the invariant about invariants.
 */

import { createHash } from 'crypto';
import { Hash256, EpochMs } from '../../../shared/ensemble-types';
import { GateId, CONSTITUTION_HASHES, GATE_MODULE_MAPPINGS } from './constitutional-manifest';

// ═══════════════════════════════════════════════════════════════════════════════
// M0 CORE PRINCIPLES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * M0 Statement:
 * ∀G ∈ Gates, ∀t:
 *   preconditions(G, t) = true ⟹
 *     executed(G, t) = true ∧
 *     ∃T_G: witness(T_G, t) = true ∧
 *     WORM(T_G, t) = recorded
 * 
 * ¬∃T_G when preconditions(G, t) = true ⟹ VIOLATION(enforcement_failure)
 */
export const M0_STATEMENT = {
  name: 'NON_BYPASSABLE_OBSERVABLE_ENFORCEMENT',
  principles: [
    'Execution: Gate MUST execute when preconditions hold',
    'Witness: Gate MUST emit witnessable trace',
    'Silence is Failure: Missing trace = constitutional violation',
    'Fail-Closed Visibly: Never silent proceed'
  ],
  silenceIs: 'CONSTITUTIONAL_VIOLATION',
  frozen: true
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// GATE TRACE RECORD
// ═══════════════════════════════════════════════════════════════════════════════

export interface GateTraceRecord {
  gateId: GateId;
  gateVersion: string;
  constitutionHash: Hash256;
  
  executionTimestamp: EpochMs;
  preconditionsMet: boolean;
  gateExecuted: boolean;
  
  inputHash: Hash256;
  inputSummary: string;
  
  verdict: 'PASS' | 'FAIL' | 'DEFER' | 'ESCALATE';
  verdictRationale: string;
  evidence: Record<string, unknown>;
  
  sx1Witnessed: boolean;
  sx1Signature: Hash256 | null;
  
  prevTraceHash: Hash256;
  traceHash: Hash256;
}

// ═══════════════════════════════════════════════════════════════════════════════
// GATE REGISTRY
// ═══════════════════════════════════════════════════════════════════════════════

export interface GateRegistryEntry {
  gateId: GateId;
  version: string;
  witnessRequired: boolean;
  conditional: boolean;
}

export const GATE_REGISTRY: Record<GateId, GateRegistryEntry> = {
  DEFORMATION_GATE: { gateId: 'DEFORMATION_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  COHERENCE_GATE: { gateId: 'COHERENCE_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  TENSION_GATE: { gateId: 'TENSION_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  CHANNEL_CAPACITY_GATE: { gateId: 'CHANNEL_CAPACITY_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  ARBITRATION_GATE: { gateId: 'ARBITRATION_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  SELECTION_BALANCE_GATE: { gateId: 'SELECTION_BALANCE_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  UTILITY_FLOOR_GATE: { gateId: 'UTILITY_FLOOR_GATE', version: '1.0.0', witnessRequired: true, conditional: false },
  DECOHERENCE_SAFETY_GATE: { gateId: 'DECOHERENCE_SAFETY_GATE', version: '1.0.0', witnessRequired: true, conditional: true },
  PHASE_TRANSITION_GATE: { gateId: 'PHASE_TRANSITION_GATE', version: '1.0.0', witnessRequired: true, conditional: true },
  ANCHOR_REFRESH_GATE: { gateId: 'ANCHOR_REFRESH_GATE', version: '1.0.0', witnessRequired: true, conditional: true }
};

// ═══════════════════════════════════════════════════════════════════════════════
// ENFORCEMENT FAILURE
// ═══════════════════════════════════════════════════════════════════════════════

export type EnforcementFailureType =
  | 'GATE_NOT_EXECUTED'
  | 'WITNESS_MISSING'
  | 'TRACE_MISSING'
  | 'WORM_APPEND_FAILED'
  | 'SX1_ATTESTATION_FAILED'
  | 'SILENCE_DETECTED'
  | 'CONSTITUTION_MISMATCH'
  | 'M0_ENFORCER_CRASHED';

export interface EnforcementFailure {
  type: 'ENFORCEMENT_FAILURE';
  failureType: EnforcementFailureType;
  gateId: GateId | null;
  cycleId: string;
  timestamp: EpochMs;
  description: string;
  
  action: 'HALT_AND_ESCALATE';
  escalateTo: 'TGA1';
  cycleStatus: 'INVALID';
}

export function createEnforcementFailure(
  failureType: EnforcementFailureType,
  gateId: GateId | null,
  cycleId: string,
  description: string
): EnforcementFailure {
  return {
    type: 'ENFORCEMENT_FAILURE',
    failureType,
    gateId,
    cycleId,
    timestamp: Date.now(),
    description,
    action: 'HALT_AND_ESCALATE',
    escalateTo: 'TGA1',
    cycleStatus: 'INVALID'
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// FAIL-CLOSED POLICY
// ═══════════════════════════════════════════════════════════════════════════════

export const FAIL_CLOSED_POLICY = {
  onEnforcementFailure: {
    silentProceed: false,
    retryAndForget: false,
    degradeToUnchecked: false,
    
    emitFailureSignal: true,
    defaultAction: 'DEFER_OR_ESCALATE',
    logFailureAttempt: true,
    notifyTGA1IfPersistent: true
  },
  
  failures: {
    wormAppendFailed: 'HALT_AND_ESCALATE',
    sx1AttestationFailed: 'DEFER_WITH_FLAG',
    gateExecutionFailed: 'HALT_AND_ESCALATE',
    witnessRecordFailed: 'HALT_AND_ESCALATE'
  },
  
  frozen: true
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// SILENCE DETECTOR
// ═══════════════════════════════════════════════════════════════════════════════

export interface SilenceDetector {
  expectedTraces: Map<string, GateId[]>;
  receivedTraces: Map<string, GateId[]>;
  
  expectTraces(cycleId: string, gates: GateId[]): void;
  recordTrace(cycleId: string, gateId: GateId): void;
  checkForSilence(cycleId: string): EnforcementFailure | null;
  endCycleCheck(cycleId: string): EnforcementFailure | null;
}

export function createSilenceDetector(): SilenceDetector {
  const expectedTraces = new Map<string, GateId[]>();
  const receivedTraces = new Map<string, GateId[]>();
  
  return {
    expectedTraces,
    receivedTraces,
    
    expectTraces(cycleId: string, gates: GateId[]): void {
      expectedTraces.set(cycleId, [...gates]);
      receivedTraces.set(cycleId, []);
    },
    
    recordTrace(cycleId: string, gateId: GateId): void {
      const received = receivedTraces.get(cycleId) || [];
      if (!received.includes(gateId)) {
        received.push(gateId);
        receivedTraces.set(cycleId, received);
      }
    },
    
    checkForSilence(cycleId: string): EnforcementFailure | null {
      const expected = expectedTraces.get(cycleId) || [];
      const received = receivedTraces.get(cycleId) || [];
      
      const missing = expected.filter(g => !received.includes(g));
      
      if (missing.length > 0) {
        return createEnforcementFailure(
          'SILENCE_DETECTED',
          missing[0],
          cycleId,
          `Expected traces for gates [${missing.join(', ')}] but received none`
        );
      }
      
      return null;
    },
    
    endCycleCheck(cycleId: string): EnforcementFailure | null {
      const failure = this.checkForSilence(cycleId);
      
      // Cleanup after check
      expectedTraces.delete(cycleId);
      receivedTraces.delete(cycleId);
      
      return failure;
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// M0 ENFORCEMENT ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export interface M0EnforcementEngine {
  silenceDetector: SilenceDetector;
  traceChain: GateTraceRecord[];
  lastTraceHash: Hash256;
  
  expectTraces(cycleId: string, gates: GateId[]): void;
  recordTrace(cycleId: string, gateId: GateId): void;
  addTrace(trace: GateTraceRecord): void;
  endCycleCheck(cycleId: string): EnforcementFailure | null;
  getTraceChain(): GateTraceRecord[];
}

export function createM0EnforcementEngine(): M0EnforcementEngine {
  const silenceDetector = createSilenceDetector();
  const traceChain: GateTraceRecord[] = [];
  let lastTraceHash: Hash256 = 'GENESIS';
  
  return {
    silenceDetector,
    traceChain,
    get lastTraceHash() { return lastTraceHash; },
    
    expectTraces(cycleId: string, gates: GateId[]): void {
      silenceDetector.expectTraces(cycleId, gates);
    },
    
    recordTrace(cycleId: string, gateId: GateId): void {
      silenceDetector.recordTrace(cycleId, gateId);
    },
    
    addTrace(trace: GateTraceRecord): void {
      traceChain.push(trace);
      lastTraceHash = trace.traceHash;
    },
    
    endCycleCheck(cycleId: string): EnforcementFailure | null {
      return silenceDetector.endCycleCheck(cycleId);
    },
    
    getTraceChain(): GateTraceRecord[] {
      return [...traceChain];
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRACE HASH COMPUTATION
// ═══════════════════════════════════════════════════════════════════════════════

export function computeTraceHash(
  trace: Omit<GateTraceRecord, 'traceHash'>,
  prevHash: Hash256
): Hash256 {
  const payload = JSON.stringify({
    ...trace,
    prevTraceHash: prevHash
  });
  
  return createHash('sha256').update(payload).digest('hex');
}

export function computeInputHash(input: unknown): Hash256 {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

// ═══════════════════════════════════════════════════════════════════════════════
// SX1 WITNESS INTERFACE
// ═══════════════════════════════════════════════════════════════════════════════

export interface SX1Witness {
  genesisHash: Hash256;
  attest(trace: GateTraceRecord): Promise<Hash256 | null>;
  verify(trace: GateTraceRecord, signature: Hash256): boolean;
}

export function createSX1Witness(genesisHash?: Hash256): SX1Witness {
  const genesis = genesisHash || `SX1_GENESIS_${CONSTITUTION_HASHES.V1_3_0_MANIFEST.slice(0, 32)}`;
  
  function deriveSigningKey(constitution: Hash256): string {
    const combined = genesis + '::' + constitution + '::SX1_SIGNING_KEY';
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
    genesisHash: genesis,
    
    async attest(trace: GateTraceRecord): Promise<Hash256 | null> {
      try {
        const signingKey = deriveSigningKey(trace.constitutionHash);
        const payload = serializeForSigning(trace);
        return hmacSign(signingKey, payload);
      } catch (error) {
        console.error(`SX1 attestation failed for gate ${trace.gateId}:`, error);
        return null;
      }
    },
    
    verify(trace: GateTraceRecord, signature: Hash256): boolean {
      try {
        const signingKey = deriveSigningKey(trace.constitutionHash);
        const payload = serializeForSigning(trace);
        const expectedSignature = hmacSign(signingKey, payload);
        return signature === expectedSignature;
      } catch {
        return false;
      }
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STANDARD GATE SEQUENCES
// ═══════════════════════════════════════════════════════════════════════════════

export const STANDARD_CYCLE_GATES: GateId[] = [
  'DEFORMATION_GATE',
  'COHERENCE_GATE',
  'TENSION_GATE',
  'CHANNEL_CAPACITY_GATE',
  'ARBITRATION_GATE',
  'SELECTION_BALANCE_GATE',
  'UTILITY_FLOOR_GATE'
];

export const DECOHERENCE_CYCLE_GATES: GateId[] = [
  ...STANDARD_CYCLE_GATES,
  'DECOHERENCE_SAFETY_GATE'
];

export const PHASE_TRANSITION_GATES: GateId[] = ['PHASE_TRANSITION_GATE'];

export const ANCHOR_REFRESH_GATES: GateId[] = ['ANCHOR_REFRESH_GATE'];

// ═══════════════════════════════════════════════════════════════════════════════
// GATE EXECUTOR
// ═══════════════════════════════════════════════════════════════════════════════

export interface GateExecutionResult<T> {
  success: boolean;
  output: T | null;
  verdict: 'PASS' | 'FAIL' | 'DEFER' | 'ESCALATE';
  trace: GateTraceRecord | null;
  enforcementFailure: EnforcementFailure | null;
}

export async function executeGate<TInput, TOutput>(
  gateId: GateId,
  input: TInput,
  cycleId: string,
  gateLogic: (input: TInput) => Promise<{ verdict: 'PASS' | 'FAIL' | 'DEFER' | 'ESCALATE'; output: TOutput | null; rationale: string; evidence: Record<string, unknown> }>,
  m0Engine: M0EnforcementEngine,
  sx1Witness: SX1Witness,
  inputSummarizer: (input: TInput) => string
): Promise<GateExecutionResult<TOutput>> {
  const gateInfo = GATE_REGISTRY[gateId];
  const startTime = Date.now();
  
  let result: { verdict: 'PASS' | 'FAIL' | 'DEFER' | 'ESCALATE'; output: TOutput | null; rationale: string; evidence: Record<string, unknown> };
  let gateExecuted = false;
  
  try {
    result = await gateLogic(input);
    gateExecuted = true;
  } catch (error) {
    return {
      success: false,
      output: null,
      verdict: 'ESCALATE',
      trace: null,
      enforcementFailure: createEnforcementFailure(
        'GATE_NOT_EXECUTED',
        gateId,
        cycleId,
        `Gate ${gateId} failed to execute: ${error}`
      )
    };
  }
  
  const inputHash = computeInputHash(input);
  
  const partialTrace: Omit<GateTraceRecord, 'sx1Witnessed' | 'sx1Signature' | 'traceHash'> = {
    gateId,
    gateVersion: gateInfo.version,
    constitutionHash: CONSTITUTION_HASHES.V1_3_0_MANIFEST,
    executionTimestamp: startTime,
    preconditionsMet: true,
    gateExecuted,
    inputHash,
    inputSummary: inputSummarizer(input),
    verdict: result.verdict,
    verdictRationale: result.rationale,
    evidence: result.evidence,
    prevTraceHash: m0Engine.lastTraceHash
  };
  
  let sx1Signature: Hash256 | null = null;
  let sx1Witnessed = false;
  
  if (gateInfo.witnessRequired) {
    sx1Signature = await sx1Witness.attest(partialTrace as GateTraceRecord);
    
    if (sx1Signature === null) {
      return {
        success: false,
        output: null,
        verdict: 'DEFER',
        trace: null,
        enforcementFailure: createEnforcementFailure(
          'SX1_ATTESTATION_FAILED',
          gateId,
          cycleId,
          `SX1 failed to attest gate ${gateId}`
        )
      };
    }
    
    sx1Witnessed = true;
  }
  
  const traceHash = computeTraceHash(
    { ...partialTrace, sx1Witnessed, sx1Signature } as Omit<GateTraceRecord, 'traceHash'>,
    m0Engine.lastTraceHash
  );
  
  const fullTrace: GateTraceRecord = {
    ...partialTrace,
    sx1Witnessed,
    sx1Signature,
    traceHash
  };
  
  m0Engine.addTrace(fullTrace);
  m0Engine.recordTrace(cycleId, gateId);
  
  return {
    success: true,
    output: result.output,
    verdict: result.verdict,
    trace: fullTrace,
    enforcementFailure: null
  };
}
