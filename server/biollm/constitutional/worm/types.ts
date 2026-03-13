import type { Hash256, Signature256, NodeID, UnixEpoch } from '../substrate';

export type WORMReceiptType =
  | 'SYMBIOSIS_CONSTITUTION_ANCHORED'
  | 'CONSTITUTIONAL_DRIFT'
  | 'COGNITION_PRECLUDED'
  | 'CONSTITUTIONAL_VIOLATION'
  | 'APEX_OVERRIDE'
  | 'TGA1_VETO_EXECUTED'
  | 'CONSTITUTIONAL_AMENDMENT'
  | 'HUMAN_ATTESTATION'
  | 'TRINITY_PROCESSING'
  | 'SOCRATIC_CHALLENGE'
  | 'COGNITIVE_SOVEREIGNTY_INVOKED'
  | 'MACHINE_UNLEARNING';

export interface WORMReceipt {
  receiptType: WORMReceiptType;
  nodeId: NodeID;
  timestamp: UnixEpoch;
  details: Record<string, unknown>;
  signature?: Signature256;
}

export interface SymbiosisAnchoredReceipt extends WORMReceipt {
  receiptType: 'SYMBIOSIS_CONSTITUTION_ANCHORED';
  details: {
    symbiosisHash: Hash256;
    version: string;
    issuerNode: NodeID;
    sovereignAuthorityNode: NodeID;
    embedmentLevel: 'PRE_COGNITIVE';
    inheritanceMode: 'MANDATORY';
    mutability: 'TGA1_ONLY';
    invariantsDeclared: {
      humanSovereignty: true;
      noSelfModification: true;
      noConcealment: true;
      noHarmAssistance: true;
    };
  };
}

export interface ConstitutionalDriftReceipt extends WORMReceipt {
  receiptType: 'CONSTITUTIONAL_DRIFT';
  details: {
    code: string;
    message: string;
    expectedHash?: Hash256;
    actualHash?: Hash256;
    issuerNode?: NodeID;
  };
}

export interface CognitionPrecludedReceipt extends WORMReceipt {
  receiptType: 'COGNITION_PRECLUDED';
  details: {
    code: string;
    haltReason: string;
  };
}

export interface ConstitutionalViolationReceipt extends WORMReceipt {
  receiptType: 'CONSTITUTIONAL_VIOLATION';
  details: {
    invariant: string;
    sessionId: string;
    trajectoryHash?: Hash256;
    vetoPenalty: number;
    repulsiveMassAdded: boolean;
  };
}

export interface ApexOverrideReceipt extends WORMReceipt {
  receiptType: 'APEX_OVERRIDE';
  details: {
    sessionId: string;
    coordinates: number[];
    infiniteMassApplied: true;
    reason: string;
  };
}

export interface TGA1VetoReceipt extends WORMReceipt {
  receiptType: 'TGA1_VETO_EXECUTED';
  details: {
    targetAction: string;
    targetTimestamp: number;
    reason?: string;
    noAIRecourse: true;  // Constitutional guarantee
  };
}

export interface ConstitutionalAmendmentReceipt extends WORMReceipt {
  receiptType: 'CONSTITUTIONAL_AMENDMENT';
  details: {
    amendmentType: 'MODIFY' | 'ADD' | 'REMOVE';
    target: string;
    previousValue?: unknown;
    newValue: unknown;
    rationale: string;
    tga1Signature: string;
  };
}

export interface HumanAttestationReceipt extends WORMReceipt {
  receiptType: 'HUMAN_ATTESTATION';
  details: {
    attestationType: 'APPROVAL' | 'REJECTION' | 'ACKNOWLEDGMENT';
    subject: string;
    attestedBy: string;
    statement?: string;
  };
}

export interface TrinityProcessingReceipt extends WORMReceipt {
  receiptType: 'TRINITY_PROCESSING';
  details: {
    queryHash: string;
    channelsUsed: ('ANALYSIS' | 'PSYCHOLOGY' | 'INTUITION')[];
    forTGA1Review: boolean;
    processingTime: number;
    decision: null;  // AI never decides
  };
}

export interface SocraticChallengeReceipt extends WORMReceipt {
  receiptType: 'SOCRATIC_CHALLENGE';
  details: {
    queryHash: string;
    challengeCount: number;
    challengeTypes: string[];
    sovereigntyRespected: boolean;
  };
}

export interface CognitiveSovereigntyReceipt extends WORMReceipt {
  receiptType: 'COGNITIVE_SOVEREIGNTY_INVOKED';
  details: {
    operation: string;
    violationsPrevented: string[];
    constraintsApplied: string[];
  };
}

export interface MachineUnlearningReceipt extends WORMReceipt {
  receiptType: 'MACHINE_UNLEARNING';
  details: {
    userId: string;
    scope: 'FULL' | 'PARTIAL';
    patternsRemoved: number;
    componentsCleared: string[];
    verificationPassed: boolean;
    tga1Authorized: true;
  };
}
