/**
 * NOVA ORACLE TRUTH CONTRACT v1.0.0
 * 
 * The single source of truth for NovaOracle state.
 * 
 * Rules:
 * 1. NO simulations — only read real state
 * 2. NO heuristics — only report facts
 * 3. NO narratives — just data
 * 
 * When you see these numbers, you see reality.
 */

// ═══════════════════════════════════════════════════════════════════════════════
// CORE ORACLE STATE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Complete NovaOracle state — the Truth.
 */
export interface OracleState {
  timestamp: number;
  uptimeMs: number;
  version: string;
  constitutionHash: string;
  
  reasoning: ReasoningState;
  witness: WitnessState;
  court: CourtState;
  policy: PolicyState;
  xt5: XT5State;
  mesh: OracleMeshState;
  
  health: OracleHealthSummary;
}

// ═══════════════════════════════════════════════════════════════════════════════
// REASONING STATE (Core Oracle Function)
// ═══════════════════════════════════════════════════════════════════════════════

export interface ReasoningState {
  isProcessing: boolean;
  currentQuery: string | null;
  currentQueryStartedAt: number | null;
  totalQueries: number;
  queriesLast5Min: number;
  queriesToday: number;
  avgResponseTimeMs: number;
  p95ResponseTimeMs: number;
  lastResponseTimeMs: number | null;
  lastQueryAt: number | null;
  lastResponseAt: number | null;
  lastQueryType: string | null;
  failedQueries: number;
  lastError: string | null;
  lastErrorAt: number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// WITNESS STATE (SX1 - Attestation)
// ═══════════════════════════════════════════════════════════════════════════════

export type WitnessMode = 'LOCAL' | 'DISTRIBUTED' | 'DISCONNECTED';

export interface WitnessState {
  mode: WitnessMode;
  isActive: boolean;
  totalAttestations: number;
  attestationsToday: number;
  attestationsLast5Min: number;
  pendingWitness: number;
  oldestPendingAt: number | null;
  lastAttestationAt: number | null;
  lastAttestationType: string | null;
  lastAttestationHash: string | null;
  meshNodes: number;
  meshQuorum: number;
  meshReachable: boolean;
  failedAttestations: number;
  lastError: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// COURT STATE (NGCN - Verdicts)
// ═══════════════════════════════════════════════════════════════════════════════

export type CourtMode = 'LOCAL' | 'DISTRIBUTED' | 'DISCONNECTED';

export interface CourtState {
  mode: CourtMode;
  isActive: boolean;
  totalVerdicts: number;
  verdictsToday: number;
  verdictsLast5Min: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  approvalRate: number;
  lastVerdictAt: number | null;
  lastVerdictType: string | null;
  lastVerdictOutcome: 'APPROVED' | 'REJECTED' | 'PENDING' | null;
  meshNodes: number;
  meshQuorum: number;
  meshReachable: boolean;
  failedVerdicts: number;
  lastError: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// POLICY STATE (Governance Rules)
// ═══════════════════════════════════════════════════════════════════════════════

export type FlagSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface PolicyFlag {
  id: string;
  severity: FlagSeverity;
  rule: string;
  message: string;
  raisedAt: number;
  resolvedAt: number | null;
}

export interface PolicyState {
  isActive: boolean;
  activePolicies: number;
  totalPoliciesLoaded: number;
  flagsRaised: number;
  flagsPendingReview: number;
  flagsResolvedToday: number;
  recentFlags: PolicyFlag[];
  lastFlagAt: number | null;
  lastPolicyCheck: number | null;
  violationsToday: number;
  violationsTotal: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// XT5 STATE (Command Terminal)
// ═══════════════════════════════════════════════════════════════════════════════

export type CommandStatus = 'PENDING' | 'AWAITING_SIGNATURE' | 'EXECUTING' | 'COMPLETED' | 'FAILED';

export interface PendingCommand {
  id: string;
  command: string;
  status: CommandStatus;
  createdAt: number;
  requiresSignature: boolean;
}

export interface XT5State {
  isActive: boolean;
  totalCommands: number;
  commandsToday: number;
  commandsLast5Min: number;
  pendingCommands: number;
  awaitingSignature: number;
  recentPending: PendingCommand[];
  lastCommandAt: number | null;
  lastCommandType: string | null;
  lastCommandStatus: CommandStatus | null;
  executedToday: number;
  failedToday: number;
  avgExecutionTimeMs: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MESH STATE (Distributed Connection)
// ═══════════════════════════════════════════════════════════════════════════════

export interface OracleMeshState {
  isConnected: boolean;
  mode: 'DISTRIBUTED' | 'LOCAL' | 'DISCONNECTED';
  totalNodes: number;
  aliveNodes: number;
  staleNodes: number;
  deadNodes: number;
  dsmetanStatus: 'ALIVE' | 'STALE' | 'DEAD' | 'UNKNOWN';
  sx1Status: 'ALIVE' | 'STALE' | 'DEAD' | 'UNKNOWN';
  ngcnStatus: 'ALIVE' | 'STALE' | 'DEAD' | 'UNKNOWN';
  nseStatus: 'ALIVE' | 'STALE' | 'DEAD' | 'UNKNOWN';
  avgLatencyMs: number;
  p99LatencyMs: number;
  lastRegistryUpdate: number | null;
  lastHeartbeat: number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HEALTH SUMMARY
// ═══════════════════════════════════════════════════════════════════════════════

export type HealthStatus = 'HEALTHY' | 'DEGRADED' | 'CRITICAL' | 'UNKNOWN';

export interface OracleHealthSummary {
  overall: HealthStatus;
  reasoning: HealthStatus;
  witness: HealthStatus;
  court: HealthStatus;
  policy: HealthStatus;
  xt5: HealthStatus;
  mesh: HealthStatus;
  activeIssues: string[];
  lastHealthyAt: number | null;
  unhealthySince: number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEFAULTS (For initialization / when subsystems unavailable)
// ═══════════════════════════════════════════════════════════════════════════════

export const DEFAULT_REASONING_STATE: ReasoningState = {
  isProcessing: false,
  currentQuery: null,
  currentQueryStartedAt: null,
  totalQueries: 0,
  queriesLast5Min: 0,
  queriesToday: 0,
  avgResponseTimeMs: 0,
  p95ResponseTimeMs: 0,
  lastResponseTimeMs: null,
  lastQueryAt: null,
  lastResponseAt: null,
  lastQueryType: null,
  failedQueries: 0,
  lastError: null,
  lastErrorAt: null
};

export const DEFAULT_WITNESS_STATE: WitnessState = {
  mode: 'DISCONNECTED',
  isActive: false,
  totalAttestations: 0,
  attestationsToday: 0,
  attestationsLast5Min: 0,
  pendingWitness: 0,
  oldestPendingAt: null,
  lastAttestationAt: null,
  lastAttestationType: null,
  lastAttestationHash: null,
  meshNodes: 0,
  meshQuorum: 0,
  meshReachable: false,
  failedAttestations: 0,
  lastError: null
};

export const DEFAULT_COURT_STATE: CourtState = {
  mode: 'DISCONNECTED',
  isActive: false,
  totalVerdicts: 0,
  verdictsToday: 0,
  verdictsLast5Min: 0,
  approvedCount: 0,
  rejectedCount: 0,
  pendingCount: 0,
  approvalRate: 0,
  lastVerdictAt: null,
  lastVerdictType: null,
  lastVerdictOutcome: null,
  meshNodes: 0,
  meshQuorum: 0,
  meshReachable: false,
  failedVerdicts: 0,
  lastError: null
};

export const DEFAULT_POLICY_STATE: PolicyState = {
  isActive: false,
  activePolicies: 0,
  totalPoliciesLoaded: 0,
  flagsRaised: 0,
  flagsPendingReview: 0,
  flagsResolvedToday: 0,
  recentFlags: [],
  lastFlagAt: null,
  lastPolicyCheck: null,
  violationsToday: 0,
  violationsTotal: 0
};

export const DEFAULT_XT5_STATE: XT5State = {
  isActive: false,
  totalCommands: 0,
  commandsToday: 0,
  commandsLast5Min: 0,
  pendingCommands: 0,
  awaitingSignature: 0,
  recentPending: [],
  lastCommandAt: null,
  lastCommandType: null,
  lastCommandStatus: null,
  executedToday: 0,
  failedToday: 0,
  avgExecutionTimeMs: 0
};

export const DEFAULT_MESH_STATE: OracleMeshState = {
  isConnected: false,
  mode: 'DISCONNECTED',
  totalNodes: 0,
  aliveNodes: 0,
  staleNodes: 0,
  deadNodes: 0,
  dsmetanStatus: 'UNKNOWN',
  sx1Status: 'UNKNOWN',
  ngcnStatus: 'UNKNOWN',
  nseStatus: 'UNKNOWN',
  avgLatencyMs: 0,
  p99LatencyMs: 0,
  lastRegistryUpdate: null,
  lastHeartbeat: null
};

export const DEFAULT_HEALTH_SUMMARY: OracleHealthSummary = {
  overall: 'UNKNOWN',
  reasoning: 'UNKNOWN',
  witness: 'UNKNOWN',
  court: 'UNKNOWN',
  policy: 'UNKNOWN',
  xt5: 'UNKNOWN',
  mesh: 'UNKNOWN',
  activeIssues: [],
  lastHealthyAt: null,
  unhealthySince: null
};

export function createDefaultOracleState(): OracleState {
  return {
    timestamp: Date.now(),
    uptimeMs: 0,
    version: '1.0.0',
    constitutionHash: '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be',
    reasoning: { ...DEFAULT_REASONING_STATE },
    witness: { ...DEFAULT_WITNESS_STATE },
    court: { ...DEFAULT_COURT_STATE },
    policy: { ...DEFAULT_POLICY_STATE },
    xt5: { ...DEFAULT_XT5_STATE },
    mesh: { ...DEFAULT_MESH_STATE },
    health: { ...DEFAULT_HEALTH_SUMMARY }
  };
}
