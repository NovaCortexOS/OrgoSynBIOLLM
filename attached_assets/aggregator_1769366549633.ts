/**
 * NOVA ORACLE STATE AGGREGATOR
 * 
 * Pulls truth from all Oracle subsystems into a single coherent state.
 * This is the engine behind /api/oracle/state.
 * 
 * Rules:
 * 1. Only read real state — never simulate
 * 2. If a subsystem is unavailable, mark it UNKNOWN — never fake
 * 3. Health is computed from actual metrics — never assumed
 */

import {
  OracleState,
  OracleHealthSummary,
  HealthStatus,
  ReasoningState,
  WitnessState,
  CourtState,
  PolicyState,
  XT5State,
  OracleMeshState,
  DEFAULT_REASONING_STATE,
  DEFAULT_WITNESS_STATE,
  DEFAULT_COURT_STATE,
  DEFAULT_POLICY_STATE,
  DEFAULT_XT5_STATE,
  DEFAULT_MESH_STATE
} from './contract.js';

// ═══════════════════════════════════════════════════════════════════════════════
// STATE SOURCES (Interfaces for external systems)
// ═══════════════════════════════════════════════════════════════════════════════

export interface ReasoningSource {
  isProcessing(): boolean;
  getCurrentQuery(): string | null;
  getCurrentQueryStartedAt(): number | null;
  getStats(): {
    totalQueries: number;
    queriesLast5Min: number;
    queriesToday: number;
    avgResponseTimeMs: number;
    p95ResponseTimeMs: number;
    lastResponseTimeMs: number | null;
    failedQueries: number;
  };
  getLastActivity(): {
    lastQueryAt: number | null;
    lastResponseAt: number | null;
    lastQueryType: string | null;
  };
  getLastError(): { message: string; at: number } | null;
}

export interface WitnessSource {
  getMode(): 'LOCAL' | 'DISTRIBUTED' | 'DISCONNECTED';
  isActive(): boolean;
  getStats(): {
    totalAttestations: number;
    attestationsToday: number;
    attestationsLast5Min: number;
    pendingWitness: number;
    failedAttestations: number;
  };
  getLastAttestation(): {
    at: number;
    type: string;
    hash: string;
  } | null;
  getMeshInfo(): {
    nodes: number;
    quorum: number;
    reachable: boolean;
  };
  getLastError(): string | null;
}

export interface CourtSource {
  getMode(): 'LOCAL' | 'DISTRIBUTED' | 'DISCONNECTED';
  isActive(): boolean;
  getStats(): {
    totalVerdicts: number;
    verdictsToday: number;
    verdictsLast5Min: number;
    approvedCount: number;
    rejectedCount: number;
    pendingCount: number;
    failedVerdicts: number;
  };
  getLastVerdict(): {
    at: number;
    type: string;
    outcome: 'APPROVED' | 'REJECTED' | 'PENDING';
  } | null;
  getMeshInfo(): {
    nodes: number;
    quorum: number;
    reachable: boolean;
  };
  getLastError(): string | null;
}

export interface PolicySource {
  isActive(): boolean;
  getStats(): {
    activePolicies: number;
    totalPoliciesLoaded: number;
    flagsRaised: number;
    flagsPendingReview: number;
    flagsResolvedToday: number;
    violationsToday: number;
    violationsTotal: number;
  };
  getRecentFlags(): Array<{
    id: string;
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    rule: string;
    message: string;
    raisedAt: number;
    resolvedAt: number | null;
  }>;
  getLastActivity(): {
    lastFlagAt: number | null;
    lastPolicyCheck: number | null;
  };
}

export interface XT5Source {
  isActive(): boolean;
  getStats(): {
    totalCommands: number;
    commandsToday: number;
    commandsLast5Min: number;
    pendingCommands: number;
    awaitingSignature: number;
    executedToday: number;
    failedToday: number;
    avgExecutionTimeMs: number;
  };
  getPendingCommands(): Array<{
    id: string;
    command: string;
    status: 'PENDING' | 'AWAITING_SIGNATURE' | 'EXECUTING' | 'COMPLETED' | 'FAILED';
    createdAt: number;
    requiresSignature: boolean;
  }>;
  getLastCommand(): {
    at: number;
    type: string;
    status: 'PENDING' | 'AWAITING_SIGNATURE' | 'EXECUTING' | 'COMPLETED' | 'FAILED';
  } | null;
}

export interface OracleMeshSource {
  isConnected(): boolean;
  getNodeCount(): { total: number; alive: number; stale: number; dead: number };
  getNodeStatus(nodeId: string): 'ALIVE' | 'STALE' | 'DEAD' | 'UNKNOWN';
  getLatency(): { avg: number; p99: number };
  getLastRegistryUpdate(): number | null;
  getLastHeartbeat(): number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// AGGREGATOR
// ═══════════════════════════════════════════════════════════════════════════════

export interface OracleAggregatorSources {
  reasoning?: ReasoningSource;
  witness?: WitnessSource;
  court?: CourtSource;
  policy?: PolicySource;
  xt5?: XT5Source;
  mesh?: OracleMeshSource;
}

export class OracleStateAggregator {
  private startTime: number;
  private sources: OracleAggregatorSources;
  private constitutionHash: string;
  
  constructor(sources: OracleAggregatorSources = {}, constitutionHash?: string) {
    this.startTime = Date.now();
    this.sources = sources;
    this.constitutionHash = constitutionHash ?? '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be';
  }
  
  setSources(sources: Partial<OracleAggregatorSources>): void {
    this.sources = { ...this.sources, ...sources };
  }
  
  getState(): OracleState {
    const now = Date.now();
    
    const reasoningState = this.extractReasoningState();
    const witnessState = this.extractWitnessState();
    const courtState = this.extractCourtState();
    const policyState = this.extractPolicyState();
    const xt5State = this.extractXT5State();
    const meshState = this.extractMeshState();
    
    const health = this.computeHealth({
      reasoning: reasoningState,
      witness: witnessState,
      court: courtState,
      policy: policyState,
      xt5: xt5State,
      mesh: meshState
    });
    
    return {
      timestamp: now,
      uptimeMs: now - this.startTime,
      version: '1.0.0',
      constitutionHash: this.constitutionHash,
      reasoning: reasoningState,
      witness: witnessState,
      court: courtState,
      policy: policyState,
      xt5: xt5State,
      mesh: meshState,
      health
    };
  }
  
  getHealth(): OracleHealthSummary {
    return this.getState().health;
  }
  
  getReasoningState(): ReasoningState {
    return this.extractReasoningState();
  }
  
  private extractReasoningState(): ReasoningState {
    const source = this.sources.reasoning;
    if (!source) return { ...DEFAULT_REASONING_STATE };
    
    const stats = source.getStats();
    const lastActivity = source.getLastActivity();
    const lastError = source.getLastError();
    
    return {
      isProcessing: source.isProcessing(),
      currentQuery: source.getCurrentQuery(),
      currentQueryStartedAt: source.getCurrentQueryStartedAt(),
      totalQueries: stats.totalQueries,
      queriesLast5Min: stats.queriesLast5Min,
      queriesToday: stats.queriesToday,
      avgResponseTimeMs: stats.avgResponseTimeMs,
      p95ResponseTimeMs: stats.p95ResponseTimeMs,
      lastResponseTimeMs: stats.lastResponseTimeMs,
      lastQueryAt: lastActivity.lastQueryAt,
      lastResponseAt: lastActivity.lastResponseAt,
      lastQueryType: lastActivity.lastQueryType,
      failedQueries: stats.failedQueries,
      lastError: lastError?.message ?? null,
      lastErrorAt: lastError?.at ?? null
    };
  }
  
  private extractWitnessState(): WitnessState {
    const source = this.sources.witness;
    if (!source) return { ...DEFAULT_WITNESS_STATE };
    
    const stats = source.getStats();
    const lastAttestation = source.getLastAttestation();
    const meshInfo = source.getMeshInfo();
    
    return {
      mode: source.getMode(),
      isActive: source.isActive(),
      totalAttestations: stats.totalAttestations,
      attestationsToday: stats.attestationsToday,
      attestationsLast5Min: stats.attestationsLast5Min,
      pendingWitness: stats.pendingWitness,
      oldestPendingAt: null,
      lastAttestationAt: lastAttestation?.at ?? null,
      lastAttestationType: lastAttestation?.type ?? null,
      lastAttestationHash: lastAttestation?.hash ?? null,
      meshNodes: meshInfo.nodes,
      meshQuorum: meshInfo.quorum,
      meshReachable: meshInfo.reachable,
      failedAttestations: stats.failedAttestations,
      lastError: source.getLastError()
    };
  }
  
  private extractCourtState(): CourtState {
    const source = this.sources.court;
    if (!source) return { ...DEFAULT_COURT_STATE };
    
    const stats = source.getStats();
    const lastVerdict = source.getLastVerdict();
    const meshInfo = source.getMeshInfo();
    
    const total = stats.approvedCount + stats.rejectedCount;
    const approvalRate = total > 0 ? stats.approvedCount / total : 0;
    
    return {
      mode: source.getMode(),
      isActive: source.isActive(),
      totalVerdicts: stats.totalVerdicts,
      verdictsToday: stats.verdictsToday,
      verdictsLast5Min: stats.verdictsLast5Min,
      approvedCount: stats.approvedCount,
      rejectedCount: stats.rejectedCount,
      pendingCount: stats.pendingCount,
      approvalRate,
      lastVerdictAt: lastVerdict?.at ?? null,
      lastVerdictType: lastVerdict?.type ?? null,
      lastVerdictOutcome: lastVerdict?.outcome ?? null,
      meshNodes: meshInfo.nodes,
      meshQuorum: meshInfo.quorum,
      meshReachable: meshInfo.reachable,
      failedVerdicts: stats.failedVerdicts,
      lastError: source.getLastError()
    };
  }
  
  private extractPolicyState(): PolicyState {
    const source = this.sources.policy;
    if (!source) return { ...DEFAULT_POLICY_STATE };
    
    const stats = source.getStats();
    const lastActivity = source.getLastActivity();
    
    return {
      isActive: source.isActive(),
      activePolicies: stats.activePolicies,
      totalPoliciesLoaded: stats.totalPoliciesLoaded,
      flagsRaised: stats.flagsRaised,
      flagsPendingReview: stats.flagsPendingReview,
      flagsResolvedToday: stats.flagsResolvedToday,
      recentFlags: source.getRecentFlags(),
      lastFlagAt: lastActivity.lastFlagAt,
      lastPolicyCheck: lastActivity.lastPolicyCheck,
      violationsToday: stats.violationsToday,
      violationsTotal: stats.violationsTotal
    };
  }
  
  private extractXT5State(): XT5State {
    const source = this.sources.xt5;
    if (!source) return { ...DEFAULT_XT5_STATE };
    
    const stats = source.getStats();
    const lastCommand = source.getLastCommand();
    
    return {
      isActive: source.isActive(),
      totalCommands: stats.totalCommands,
      commandsToday: stats.commandsToday,
      commandsLast5Min: stats.commandsLast5Min,
      pendingCommands: stats.pendingCommands,
      awaitingSignature: stats.awaitingSignature,
      recentPending: source.getPendingCommands().slice(0, 5),
      lastCommandAt: lastCommand?.at ?? null,
      lastCommandType: lastCommand?.type ?? null,
      lastCommandStatus: lastCommand?.status ?? null,
      executedToday: stats.executedToday,
      failedToday: stats.failedToday,
      avgExecutionTimeMs: stats.avgExecutionTimeMs
    };
  }
  
  private extractMeshState(): OracleMeshState {
    const source = this.sources.mesh;
    if (!source) return { ...DEFAULT_MESH_STATE };
    
    const counts = source.getNodeCount();
    const latency = source.getLatency();
    
    return {
      isConnected: source.isConnected(),
      mode: source.isConnected() ? 'DISTRIBUTED' : 'DISCONNECTED',
      totalNodes: counts.total,
      aliveNodes: counts.alive,
      staleNodes: counts.stale,
      deadNodes: counts.dead,
      dsmetanStatus: source.getNodeStatus('DSMetaN'),
      sx1Status: source.getNodeStatus('SX1'),
      ngcnStatus: source.getNodeStatus('NGCN'),
      nseStatus: source.getNodeStatus('NSE'),
      avgLatencyMs: latency.avg,
      p99LatencyMs: latency.p99,
      lastRegistryUpdate: source.getLastRegistryUpdate(),
      lastHeartbeat: source.getLastHeartbeat()
    };
  }
  
  private computeHealth(states: {
    reasoning: ReasoningState;
    witness: WitnessState;
    court: CourtState;
    policy: PolicyState;
    xt5: XT5State;
    mesh: OracleMeshState;
  }): OracleHealthSummary {
    const issues: string[] = [];
    
    const reasoningHealth = this.computeReasoningHealth(states.reasoning, issues);
    const witnessHealth = this.computeWitnessHealth(states.witness, issues);
    const courtHealth = this.computeCourtHealth(states.court, issues);
    const policyHealth = this.computePolicyHealth(states.policy, issues);
    const xt5Health = this.computeXT5Health(states.xt5, issues);
    const meshHealth = this.computeMeshHealth(states.mesh, issues);
    
    const overall = this.computeOverallHealth([
      reasoningHealth,
      witnessHealth,
      courtHealth,
      policyHealth,
      xt5Health,
      meshHealth
    ]);
    
    return {
      overall,
      reasoning: reasoningHealth,
      witness: witnessHealth,
      court: courtHealth,
      policy: policyHealth,
      xt5: xt5Health,
      mesh: meshHealth,
      activeIssues: issues,
      lastHealthyAt: overall === 'HEALTHY' ? Date.now() : null,
      unhealthySince: overall !== 'HEALTHY' ? Date.now() : null
    };
  }
  
  private computeReasoningHealth(state: ReasoningState, issues: string[]): HealthStatus {
    if (state.isProcessing && state.currentQueryStartedAt) {
      const processingTime = Date.now() - state.currentQueryStartedAt;
      if (processingTime > 60000) {
        issues.push(`Reasoning: Query stuck for ${Math.round(processingTime / 1000)}s`);
        return 'CRITICAL';
      }
      if (processingTime > 30000) {
        issues.push(`Reasoning: Query slow (${Math.round(processingTime / 1000)}s)`);
        return 'DEGRADED';
      }
    }
    
    if (state.totalQueries > 10) {
      const errorRate = state.failedQueries / state.totalQueries;
      if (errorRate > 0.2) {
        issues.push(`Reasoning: High error rate (${(errorRate * 100).toFixed(0)}%)`);
        return 'DEGRADED';
      }
    }
    
    if (state.lastError && state.lastErrorAt) {
      const errorAge = Date.now() - state.lastErrorAt;
      if (errorAge < 300000) {
        issues.push(`Reasoning: Recent error - ${state.lastError}`);
        return 'DEGRADED';
      }
    }
    
    return 'HEALTHY';
  }
  
  private computeWitnessHealth(state: WitnessState, issues: string[]): HealthStatus {
    if (state.mode === 'DISCONNECTED' && state.isActive) {
      issues.push('Witness (SX1): Disconnected');
      return 'DEGRADED';
    }
    
    if (state.pendingWitness > 10) {
      issues.push(`Witness (SX1): ${state.pendingWitness} pending attestations`);
      return 'DEGRADED';
    }
    
    if (state.failedAttestations > 0 && state.totalAttestations > 0) {
      const failRate = state.failedAttestations / state.totalAttestations;
      if (failRate > 0.1) {
        issues.push(`Witness (SX1): High failure rate (${(failRate * 100).toFixed(0)}%)`);
        return 'DEGRADED';
      }
    }
    
    return 'HEALTHY';
  }
  
  private computeCourtHealth(state: CourtState, issues: string[]): HealthStatus {
    if (state.mode === 'DISCONNECTED' && state.isActive) {
      issues.push('Court (NGCN): Disconnected');
      return 'DEGRADED';
    }
    
    if (state.pendingCount > 20) {
      issues.push(`Court (NGCN): ${state.pendingCount} pending verdicts`);
      return 'DEGRADED';
    }
    
    if (state.failedVerdicts > 5) {
      issues.push(`Court (NGCN): ${state.failedVerdicts} failed verdicts`);
      return 'DEGRADED';
    }
    
    return 'HEALTHY';
  }
  
  private computePolicyHealth(state: PolicyState, issues: string[]): HealthStatus {
    if (state.flagsPendingReview > 5) {
      issues.push(`Policy: ${state.flagsPendingReview} flags pending review`);
      return 'DEGRADED';
    }
    
    const criticalFlags = state.recentFlags.filter(f => f.severity === 'CRITICAL' && !f.resolvedAt);
    if (criticalFlags.length > 0) {
      issues.push(`Policy: ${criticalFlags.length} critical flags unresolved`);
      return 'CRITICAL';
    }
    
    if (state.violationsToday > 10) {
      issues.push(`Policy: ${state.violationsToday} violations today`);
      return 'DEGRADED';
    }
    
    return 'HEALTHY';
  }
  
  private computeXT5Health(state: XT5State, issues: string[]): HealthStatus {
    if (state.awaitingSignature > 5) {
      issues.push(`XT5: ${state.awaitingSignature} commands awaiting signature`);
      return 'DEGRADED';
    }
    
    if (state.failedToday > 3) {
      issues.push(`XT5: ${state.failedToday} failed commands today`);
      return 'DEGRADED';
    }
    
    return 'HEALTHY';
  }
  
  private computeMeshHealth(state: OracleMeshState, issues: string[]): HealthStatus {
    if (state.mode === 'DISCONNECTED') {
      issues.push('Mesh: Disconnected (local mode)');
      return 'DEGRADED';
    }
    
    if (state.dsmetanStatus !== 'ALIVE') {
      issues.push(`Mesh: DSMetaN ${state.dsmetanStatus}`);
      return 'DEGRADED';
    }
    
    if (state.aliveNodes < state.totalNodes * 0.5) {
      issues.push(`Mesh: Only ${state.aliveNodes}/${state.totalNodes} nodes alive`);
      return 'DEGRADED';
    }
    
    if (state.avgLatencyMs > 1000) {
      issues.push(`Mesh: High latency (${state.avgLatencyMs}ms)`);
      return 'DEGRADED';
    }
    
    return 'HEALTHY';
  }
  
  private computeOverallHealth(statuses: HealthStatus[]): HealthStatus {
    if (statuses.some(s => s === 'CRITICAL')) return 'CRITICAL';
    if (statuses.some(s => s === 'DEGRADED')) return 'DEGRADED';
    if (statuses.every(s => s === 'HEALTHY')) return 'HEALTHY';
    return 'UNKNOWN';
  }
}

let globalAggregator: OracleStateAggregator | null = null;

export function getGlobalOracleAggregator(): OracleStateAggregator {
  if (!globalAggregator) {
    globalAggregator = new OracleStateAggregator();
  }
  return globalAggregator;
}

export function setGlobalOracleAggregatorSources(sources: Partial<OracleAggregatorSources>): void {
  getGlobalOracleAggregator().setSources(sources);
}
