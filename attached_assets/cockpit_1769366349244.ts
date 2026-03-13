/**
 * COCKPIT CONTRACTS
 * Core types for the NovaOracle Command Interface
 * Implements: SnapshotEnvelope + DirectiveFrame + ImpactReceipt
 */

export type Stage = 'A' | 'B' | 'C' | 'UNKNOWN';
export type GenesisLock = 'OPEN' | 'FROZEN' | 'LOCKED';
export type HealthStatus = 'OK' | 'DEGRADED' | 'STALLED' | 'UNKNOWN';

export type DirectiveStatus =
  | 'DRAFT'
  | 'SIMULATED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'EXECUTED'
  | 'FAILED'
  | 'CANCELLED';

export type SecurityLevel = 1 | 2 | 3;

export interface SnapshotEnvelope {
  snapshotId: string;
  timestamp: number;

  state: {
    stage: Stage;
    genesisLock: GenesisLock;
    ratchetPhase: number;
    health: HealthStatus;
    generation: number;
    bestFitness: number;
    speciesCount: number;
    compliantAnchors: number;
  };

  worm: {
    headHash: string;
    prevHash: string;
    recordCount: number;
  };

  constitutionHash: string;
  telemetryHash: string;
}

export interface EvidenceItem {
  metric: string;
  value: number | string;
  threshold?: number | string;
  snapshotId: string;
  ok: boolean;
}

export interface ImpactReceipt {
  frameId: string;
  traceId: string;

  predictedOutcome: string;
  affectedComponents: string[];

  invariants: {
    maintained: boolean;
    violations: string[];
  };

  wouldCommitWorm: boolean;
  requiresApproval: boolean;
  securityLevel: SecurityLevel;

  rollback: {
    feasible: boolean;
    path: string | null;
  };

  evidence: EvidenceItem[];
  confidence: number;

  wormAddress?: {
    recordHash: string;
    prevRecordHash: string;
  };
}

export interface DirectiveFrame {
  frameId: string;
  traceId: string;

  envelope: SnapshotEnvelope;

  instruction: string;
  intent: string;

  status: DirectiveStatus;
  securityLevel: SecurityLevel;

  requiresApproval: boolean;
  approvedBy?: string;

  impact?: ImpactReceipt;

  createdAt: number;
  updatedAt: number;
}

export interface OracleMessage {
  id: string;
  role: 'user' | 'oracle' | 'system';
  content: string;
  timestamp: number;
  traceId?: string;
  snapshotId?: string;
  commandType?: 'query' | 'directive' | 'analysis';
  status?: DirectiveStatus;
  confidence?: number;
  evidence?: EvidenceItem[];
}

export interface OracleQueryRequest {
  query: string;
  context?: {
    stage?: Stage;
    lastAction?: string;
  };
}

export interface OracleQueryResponse {
  message: string;
  traceId: string;
  snapshotId: string;
  analysis?: {
    systemState: string;
    recommendation: string;
    confidence: number;
    evidence: EvidenceItem[];
  };
  directiveFrame?: DirectiveFrame;
}
