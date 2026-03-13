/**
 * Policy Flag Registry - L5 Compliant Flag Lifecycle Management
 * 
 * @provenance server/novaoracle/policy/policy-registry.ts
 * @l5-compliant Observer-only - tracks flags but never executes actions
 * 
 * The Policy Registry manages the lifecycle of policy flags:
 * CLEAR → PENDING → RAISED → ACKNOWLEDGED
 * 
 * Hysteresis is used to prevent flag flapping - a violation must be
 * detected consecutively for hysteresis count before flag is confirmed.
 * 
 * L5 Invariant: Registry tracks flags but CANNOT trigger execution hooks.
 * Rollback Strategy: Clear all flags → returns to clean slate
 */

import { GateSeverity } from '../gates/gate-types';
import { canonicalHash, createChainLink, type HashChainLink } from '../../utils/canonical-hash';
import {
  PolicyId,
  PolicyFlag,
  PolicyFlagState,
  PolicyConfig,
  PolicyObservation,
  ALL_POLICIES,
  DEFAULT_POLICY_CONFIGS,
  POLICY_DEFAULT_SEVERITY
} from './policy-types';

/**
 * Flag history record for audit trail
 */
export interface FlagHistoryRecord {
  readonly id: string;
  readonly flagId: string;
  readonly policyId: PolicyId;
  readonly fromState: PolicyFlagState;
  readonly toState: PolicyFlagState;
  readonly tick: number;
  readonly timestamp: number;
  readonly reason: string;
  readonly chainLink: HashChainLink;
}

/**
 * Registry state snapshot
 */
export interface PolicyRegistryState {
  readonly activeFlags: readonly PolicyFlag[];
  readonly totalFlagsRaised: number;
  readonly totalFlagsCleared: number;
  readonly historyLength: number;
  readonly lastUpdateTick: number;
}

/**
 * Policy Flag Registry
 * 
 * @provenance server/novaoracle/policy/policy-registry.ts::PolicyRegistry
 * @l5-compliant Tracks flags without executing any actions
 */
export class PolicyFlagRegistry {
  private flags: Map<PolicyId, PolicyFlag> = new Map();
  private configs: Map<PolicyId, PolicyConfig> = new Map();
  private history: FlagHistoryRecord[] = [];
  private lastChainHash: string | null = null;
  private totalRaised: number = 0;
  private totalCleared: number = 0;
  private lastUpdateTick: number = 0;
  private readonly maxHistorySize: number;
  
  constructor(maxHistorySize: number = 10000) {
    this.maxHistorySize = maxHistorySize;
    
    for (const policyId of ALL_POLICIES) {
      this.configs.set(policyId, { ...DEFAULT_POLICY_CONFIGS[policyId] });
    }
  }
  
  /**
   * Update configuration for a policy
   * 
   * @l5-compliant Modifies registry config, not organism state
   */
  updateConfig(policyId: PolicyId, config: Partial<PolicyConfig>): void {
    const existing = this.configs.get(policyId) ?? DEFAULT_POLICY_CONFIGS[policyId];
    this.configs.set(policyId, { ...existing, ...config });
  }
  
  /**
   * Get configuration for a policy
   * 
   * @l5-compliant Pure accessor
   */
  getConfig(policyId: PolicyId): PolicyConfig {
    return this.configs.get(policyId) ?? DEFAULT_POLICY_CONFIGS[policyId];
  }
  
  /**
   * Process an observation and update flag state
   * 
   * @l5-compliant Updates internal tracking, no external effects
   */
  processObservation(observation: PolicyObservation): PolicyFlag | null {
    const config = this.getConfig(observation.policyId);
    
    if (!config.enabled) return null;
    
    this.lastUpdateTick = observation.tick;
    
    const existingFlag = this.flags.get(observation.policyId);
    
    if (observation.violated) {
      return this.handleViolation(observation, config, existingFlag);
    } else {
      return this.handleClear(observation, config, existingFlag);
    }
  }
  
  /**
   * Handle a violation observation
   */
  private handleViolation(
    observation: PolicyObservation,
    config: PolicyConfig,
    existingFlag: PolicyFlag | undefined
  ): PolicyFlag {
    const severity = config.severityOverride ?? observation.severity;
    
    if (!existingFlag || existingFlag.state === PolicyFlagState.CLEAR) {
      const newFlag: PolicyFlag = {
        id: `flag-${observation.policyId}-${observation.tick}`,
        policyId: observation.policyId,
        state: config.hysteresis <= 1 ? PolicyFlagState.RAISED : PolicyFlagState.PENDING,
        severity,
        message: observation.description,
        raisedAtTick: observation.tick,
        raisedAt: observation.timestamp,
        lastUpdatedTick: observation.tick,
        lastUpdatedAt: observation.timestamp,
        consecutiveDetections: 1,
        context: observation.metrics as Record<string, unknown>
      };
      
      this.flags.set(observation.policyId, newFlag);
      
      if (newFlag.state === PolicyFlagState.RAISED) {
        this.totalRaised++;
        this.recordTransition(
          newFlag.id,
          observation.policyId,
          PolicyFlagState.CLEAR,
          PolicyFlagState.RAISED,
          observation.tick,
          observation.timestamp,
          'Violation detected and confirmed'
        );
      } else {
        this.recordTransition(
          newFlag.id,
          observation.policyId,
          PolicyFlagState.CLEAR,
          PolicyFlagState.PENDING,
          observation.tick,
          observation.timestamp,
          'Violation detected, awaiting hysteresis confirmation'
        );
      }
      
      return newFlag;
    }
    
    const newDetections = existingFlag.consecutiveDetections + 1;
    const shouldRaise = existingFlag.state === PolicyFlagState.PENDING && 
                        newDetections >= config.hysteresis;
    
    const newState = shouldRaise ? PolicyFlagState.RAISED : existingFlag.state;
    
    const updatedFlag: PolicyFlag = {
      ...existingFlag,
      state: newState,
      severity,
      message: observation.description,
      lastUpdatedTick: observation.tick,
      lastUpdatedAt: observation.timestamp,
      consecutiveDetections: newDetections,
      context: observation.metrics as Record<string, unknown>
    };
    
    this.flags.set(observation.policyId, updatedFlag);
    
    if (shouldRaise) {
      this.totalRaised++;
      this.recordTransition(
        updatedFlag.id,
        observation.policyId,
        PolicyFlagState.PENDING,
        PolicyFlagState.RAISED,
        observation.tick,
        observation.timestamp,
        `Hysteresis threshold met (${newDetections} consecutive detections)`
      );
    }
    
    return updatedFlag;
  }
  
  /**
   * Handle a clear (non-violation) observation
   */
  private handleClear(
    observation: PolicyObservation,
    config: PolicyConfig,
    existingFlag: PolicyFlag | undefined
  ): PolicyFlag | null {
    if (!existingFlag || existingFlag.state === PolicyFlagState.CLEAR) {
      return null;
    }
    
    if (existingFlag.state === PolicyFlagState.PENDING) {
      const clearedFlag: PolicyFlag = {
        ...existingFlag,
        state: PolicyFlagState.CLEAR,
        lastUpdatedTick: observation.tick,
        lastUpdatedAt: observation.timestamp,
        consecutiveDetections: 0
      };
      
      this.flags.set(observation.policyId, clearedFlag);
      this.totalCleared++;
      
      this.recordTransition(
        clearedFlag.id,
        observation.policyId,
        PolicyFlagState.PENDING,
        PolicyFlagState.CLEAR,
        observation.tick,
        observation.timestamp,
        'Violation not confirmed - cleared before hysteresis'
      );
      
      return clearedFlag;
    }
    
    const ticksSinceUpdate = observation.tick - existingFlag.lastUpdatedTick;
    
    if (ticksSinceUpdate >= config.clearAfterTicks) {
      const clearedFlag: PolicyFlag = {
        ...existingFlag,
        state: PolicyFlagState.CLEAR,
        lastUpdatedTick: observation.tick,
        lastUpdatedAt: observation.timestamp,
        consecutiveDetections: 0
      };
      
      this.flags.set(observation.policyId, clearedFlag);
      this.totalCleared++;
      
      this.recordTransition(
        clearedFlag.id,
        observation.policyId,
        existingFlag.state,
        PolicyFlagState.CLEAR,
        observation.tick,
        observation.timestamp,
        `Auto-cleared after ${ticksSinceUpdate} ticks without detection`
      );
      
      return clearedFlag;
    }
    
    return existingFlag;
  }
  
  /**
   * Acknowledge a raised flag
   * 
   * @l5-compliant Records acknowledgment, does not resolve the issue
   */
  acknowledgeFlag(policyId: PolicyId, tick: number, timestamp: number): PolicyFlag | null {
    const flag = this.flags.get(policyId);
    
    if (!flag || flag.state !== PolicyFlagState.RAISED) {
      return null;
    }
    
    const acknowledgedFlag: PolicyFlag = {
      ...flag,
      state: PolicyFlagState.ACKNOWLEDGED,
      lastUpdatedTick: tick,
      lastUpdatedAt: timestamp
    };
    
    this.flags.set(policyId, acknowledgedFlag);
    
    this.recordTransition(
      flag.id,
      policyId,
      PolicyFlagState.RAISED,
      PolicyFlagState.ACKNOWLEDGED,
      tick,
      timestamp,
      'Flag acknowledged by authority'
    );
    
    return acknowledgedFlag;
  }
  
  /**
   * Force clear a flag
   * 
   * @l5-compliant Clears tracking state only
   */
  forceClearFlag(policyId: PolicyId, tick: number, timestamp: number): PolicyFlag | null {
    const flag = this.flags.get(policyId);
    
    if (!flag) return null;
    
    const clearedFlag: PolicyFlag = {
      ...flag,
      state: PolicyFlagState.CLEAR,
      lastUpdatedTick: tick,
      lastUpdatedAt: timestamp,
      consecutiveDetections: 0
    };
    
    this.flags.set(policyId, clearedFlag);
    this.totalCleared++;
    
    this.recordTransition(
      flag.id,
      policyId,
      flag.state,
      PolicyFlagState.CLEAR,
      tick,
      timestamp,
      'Force cleared by registry'
    );
    
    return clearedFlag;
  }
  
  /**
   * Get current flag for a policy
   * 
   * @l5-compliant Pure accessor
   */
  getFlag(policyId: PolicyId): PolicyFlag | null {
    return this.flags.get(policyId) ?? null;
  }
  
  /**
   * Get all active flags (not CLEAR)
   * 
   * @l5-compliant Pure accessor
   */
  getActiveFlags(): readonly PolicyFlag[] {
    return Array.from(this.flags.values())
      .filter(flag => flag.state !== PolicyFlagState.CLEAR);
  }
  
  /**
   * Get all raised flags
   * 
   * @l5-compliant Pure accessor
   */
  getRaisedFlags(): readonly PolicyFlag[] {
    return Array.from(this.flags.values())
      .filter(flag => flag.state === PolicyFlagState.RAISED);
  }
  
  /**
   * Get flags by severity
   * 
   * @l5-compliant Pure accessor
   */
  getFlagsBySeverity(minSeverity: GateSeverity): readonly PolicyFlag[] {
    return Array.from(this.flags.values())
      .filter(flag => flag.state !== PolicyFlagState.CLEAR && flag.severity >= minSeverity);
  }
  
  /**
   * Get flag history
   * 
   * @l5-compliant Pure accessor
   */
  getHistory(count?: number): readonly FlagHistoryRecord[] {
    if (count) {
      return this.history.slice(-count);
    }
    return [...this.history];
  }
  
  /**
   * Get history for a specific policy
   * 
   * @l5-compliant Pure accessor
   */
  getPolicyHistory(policyId: PolicyId, count?: number): readonly FlagHistoryRecord[] {
    const filtered = this.history.filter(record => record.policyId === policyId);
    if (count) {
      return filtered.slice(-count);
    }
    return filtered;
  }
  
  /**
   * Get registry state snapshot
   * 
   * @l5-compliant Pure accessor
   */
  getState(): PolicyRegistryState {
    return {
      activeFlags: this.getActiveFlags(),
      totalFlagsRaised: this.totalRaised,
      totalFlagsCleared: this.totalCleared,
      historyLength: this.history.length,
      lastUpdateTick: this.lastUpdateTick
    };
  }
  
  /**
   * Check if any flags require escalation
   * 
   * @l5-compliant Pure observation
   */
  requiresEscalation(): boolean {
    return this.getActiveFlags().some(flag => 
      flag.severity >= GateSeverity.CRITICAL || 
      flag.policyId === PolicyId.AUTHORITY_ESCALATION
    );
  }
  
  /**
   * Record a state transition in history
   */
  private recordTransition(
    flagId: string,
    policyId: PolicyId,
    fromState: PolicyFlagState,
    toState: PolicyFlagState,
    tick: number,
    timestamp: number,
    reason: string
  ): void {
    const content = {
      flagId,
      policyId,
      fromState,
      toState,
      tick,
      timestamp,
      reason
    };
    
    const chainLink = createChainLink(
      content,
      this.lastChainHash ?? canonicalHash({ genesis: 'policy-registry' }),
      this.history.length
    );
    
    const record: FlagHistoryRecord = {
      id: `history-${this.history.length}`,
      flagId,
      policyId,
      fromState,
      toState,
      tick,
      timestamp,
      reason,
      chainLink
    };
    
    this.history.push(record);
    this.lastChainHash = chainLink.hash;
    this.pruneHistory();
  }
  
  /**
   * Prune history if over limit
   */
  private pruneHistory(): void {
    if (this.history.length > this.maxHistorySize) {
      this.history = this.history.slice(-this.maxHistorySize);
    }
  }
  
  /**
   * Reset registry state (for testing)
   */
  reset(): void {
    this.flags.clear();
    this.history = [];
    this.lastChainHash = null;
    this.totalRaised = 0;
    this.totalCleared = 0;
    this.lastUpdateTick = 0;
  }
}

/**
 * Singleton registry instance
 */
let registryInstance: PolicyFlagRegistry | null = null;

/**
 * Get the global policy flag registry
 */
export function getPolicyFlagRegistry(): PolicyFlagRegistry {
  if (!registryInstance) {
    registryInstance = new PolicyFlagRegistry();
  }
  return registryInstance;
}

/**
 * Reset the global registry (for testing)
 */
export function resetPolicyFlagRegistry(): void {
  if (registryInstance) {
    registryInstance.reset();
  }
  registryInstance = null;
}
