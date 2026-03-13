/**
 * Human Sovereignty Escalation Channel - L5 Compliant Signal Path
 * 
 * @provenance server/novaoracle/policy/escalation-channel.ts
 * @l5-compliant Observer-only - signals for human attention but CANNOT take action
 * 
 * The Escalation Channel provides a structured path for critical issues to
 * reach human authority (TGA1 - Trusted Guardian Authority Level 1).
 * 
 * Lifecycle: SIGNAL → REPORT → QUEUED → TGA1_NOTIFIED → ACKNOWLEDGED → RESOLVED
 * 
 * L5 Invariant: Channel can only SIGNAL - it MUST NOT execute remediation.
 * Rollback Strategy: Clear escalation queue → issues remain unaddressed until re-detected
 */

import { GateSeverity } from '../gates/gate-types';
import { PolicyId, PolicyFlag } from './policy-types';
import { canonicalHash, createChainLink, type HashChainLink } from '../../utils/canonical-hash';

/**
 * Escalation lifecycle stages
 */
export enum EscalationStage {
  /** Initial signal detected */
  SIGNAL = 'SIGNAL',
  /** Report generated */
  REPORT = 'REPORT',
  /** Queued for TGA1 review */
  QUEUED = 'QUEUED',
  /** TGA1 has been notified */
  TGA1_NOTIFIED = 'TGA1_NOTIFIED',
  /** TGA1 has acknowledged */
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  /** Issue resolved */
  RESOLVED = 'RESOLVED',
  /** Escalation expired without resolution */
  EXPIRED = 'EXPIRED'
}

/**
 * Escalation priority levels
 */
export enum EscalationPriority {
  /** Informational - no immediate action needed */
  LOW = 1,
  /** Standard - review at next opportunity */
  MEDIUM = 2,
  /** Elevated - review within session */
  HIGH = 3,
  /** Critical - immediate attention required */
  CRITICAL = 4,
  /** Emergency - constitutional breach */
  EMERGENCY = 5
}

/**
 * Escalation request
 */
export interface EscalationRequest {
  /** Unique escalation ID */
  readonly id: string;
  /** Current stage */
  readonly stage: EscalationStage;
  /** Priority level */
  readonly priority: EscalationPriority;
  /** Severity */
  readonly severity: GateSeverity;
  /** Source policy (if from policy observer) */
  readonly sourcePolicy?: PolicyId;
  /** Source flag (if from policy flag) */
  readonly sourceFlag?: PolicyFlag;
  /** Human-readable title */
  readonly title: string;
  /** Detailed description */
  readonly description: string;
  /** Recommended action (informational only) */
  readonly recommendation: string;
  /** Tick when created */
  readonly createdAtTick: number;
  /** Timestamp when created */
  readonly createdAt: number;
  /** Tick when last updated */
  readonly lastUpdatedTick: number;
  /** Timestamp when last updated */
  readonly lastUpdatedAt: number;
  /** TGA1 notification timestamp (if notified) */
  readonly tga1NotifiedAt?: number;
  /** Acknowledgment timestamp (if acknowledged) */
  readonly acknowledgedAt?: number;
  /** Resolution timestamp (if resolved) */
  readonly resolvedAt?: number;
  /** Resolution notes */
  readonly resolutionNotes?: string;
  /** Context data */
  readonly context?: Record<string, unknown>;
  /** Chain link for audit */
  readonly chainLink: HashChainLink;
}

/**
 * Escalation stage transition record
 */
export interface EscalationTransition {
  readonly id: string;
  readonly escalationId: string;
  readonly fromStage: EscalationStage;
  readonly toStage: EscalationStage;
  readonly tick: number;
  readonly timestamp: number;
  readonly reason: string;
  readonly chainLink: HashChainLink;
}

/**
 * Escalation channel configuration
 */
export interface EscalationConfig {
  /** Maximum pending escalations */
  readonly maxPendingEscalations: number;
  /** Ticks before escalation expires */
  readonly expirationTicks: number;
  /** Auto-notify TGA1 for CRITICAL+ priority */
  readonly autoNotifyThreshold: EscalationPriority;
  /** Ticks before re-escalating unacknowledged issues */
  readonly reescalationTicks: number;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: EscalationConfig = {
  maxPendingEscalations: 100,
  expirationTicks: 10000,
  autoNotifyThreshold: EscalationPriority.CRITICAL,
  reescalationTicks: 1000
};

/**
 * Severity to priority mapping
 */
function severityToPriority(severity: GateSeverity): EscalationPriority {
  switch (severity) {
    case GateSeverity.AGONY:
      return EscalationPriority.EMERGENCY;
    case GateSeverity.CRITICAL:
      return EscalationPriority.CRITICAL;
    case GateSeverity.ERROR:
      return EscalationPriority.HIGH;
    case GateSeverity.WARNING:
      return EscalationPriority.MEDIUM;
    default:
      return EscalationPriority.LOW;
  }
}

/**
 * Human Sovereignty Escalation Channel
 * 
 * @provenance server/novaoracle/policy/escalation-channel.ts::EscalationChannel
 * @l5-compliant Signals for human attention but CANNOT execute actions
 */
export class EscalationChannel {
  private escalations: Map<string, EscalationRequest> = new Map();
  private transitions: EscalationTransition[] = [];
  private lastEscalationHash: string | null = null;
  private lastTransitionHash: string | null = null;
  private config: EscalationConfig;
  private escalationCounter: number = 0;
  private readonly maxTransitionsSize: number;
  
  constructor(config: Partial<EscalationConfig> = {}, maxTransitionsSize: number = 5000) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.maxTransitionsSize = maxTransitionsSize;
  }
  
  /**
   * Create a new escalation from a policy flag
   * 
   * @l5-compliant Creates escalation record, no execution
   */
  escalateFromFlag(
    flag: PolicyFlag,
    tick: number,
    timestamp: number,
    recommendation: string = 'Review and address the policy violation'
  ): EscalationRequest {
    const id = `esc-${++this.escalationCounter}-${tick}`;
    const priority = severityToPriority(flag.severity);
    
    const content = {
      id,
      policyId: flag.policyId,
      severity: flag.severity,
      message: flag.message,
      tick,
      timestamp
    };
    
    const chainLink = createChainLink(
      content,
      this.lastEscalationHash ?? canonicalHash({ genesis: 'escalation-channel' }),
      this.escalationCounter
    );
    
    const escalation: EscalationRequest = {
      id,
      stage: priority >= this.config.autoNotifyThreshold 
        ? EscalationStage.QUEUED 
        : EscalationStage.SIGNAL,
      priority,
      severity: flag.severity,
      sourcePolicy: flag.policyId,
      sourceFlag: flag,
      title: `Policy Violation: ${flag.policyId}`,
      description: flag.message,
      recommendation,
      createdAtTick: tick,
      createdAt: timestamp,
      lastUpdatedTick: tick,
      lastUpdatedAt: timestamp,
      context: flag.context,
      chainLink
    };
    
    this.escalations.set(id, escalation);
    this.lastEscalationHash = chainLink.hash;
    
    this.recordTransition(
      id,
      EscalationStage.SIGNAL,
      escalation.stage,
      tick,
      timestamp,
      'Escalation created from policy flag'
    );
    
    this.pruneExpired(tick);
    
    return escalation;
  }
  
  /**
   * Create a manual escalation
   * 
   * @l5-compliant Creates escalation record, no execution
   */
  createEscalation(
    title: string,
    description: string,
    severity: GateSeverity,
    tick: number,
    timestamp: number,
    recommendation: string = 'Review and address the issue',
    context?: Record<string, unknown>
  ): EscalationRequest {
    const id = `esc-${++this.escalationCounter}-${tick}`;
    const priority = severityToPriority(severity);
    
    const content = {
      id,
      title,
      severity,
      tick,
      timestamp
    };
    
    const chainLink = createChainLink(
      content,
      this.lastEscalationHash ?? canonicalHash({ genesis: 'escalation-channel' }),
      this.escalationCounter
    );
    
    const escalation: EscalationRequest = {
      id,
      stage: priority >= this.config.autoNotifyThreshold 
        ? EscalationStage.QUEUED 
        : EscalationStage.SIGNAL,
      priority,
      severity,
      title,
      description,
      recommendation,
      createdAtTick: tick,
      createdAt: timestamp,
      lastUpdatedTick: tick,
      lastUpdatedAt: timestamp,
      context,
      chainLink
    };
    
    this.escalations.set(id, escalation);
    this.lastEscalationHash = chainLink.hash;
    
    this.recordTransition(
      id,
      EscalationStage.SIGNAL,
      escalation.stage,
      tick,
      timestamp,
      'Manual escalation created'
    );
    
    this.pruneExpired(tick);
    
    return escalation;
  }
  
  /**
   * Transition an escalation to a new stage
   * 
   * @l5-compliant Updates stage tracking, no execution
   */
  transitionStage(
    id: string,
    toStage: EscalationStage,
    tick: number,
    timestamp: number,
    reason: string = 'Stage transition',
    resolutionNotes?: string
  ): EscalationRequest | null {
    const escalation = this.escalations.get(id);
    if (!escalation) return null;
    
    const fromStage = escalation.stage;
    
    let updated: EscalationRequest = {
      ...escalation,
      stage: toStage,
      lastUpdatedTick: tick,
      lastUpdatedAt: timestamp
    };
    
    switch (toStage) {
      case EscalationStage.TGA1_NOTIFIED:
        updated = { ...updated, tga1NotifiedAt: timestamp };
        break;
      case EscalationStage.ACKNOWLEDGED:
        updated = { ...updated, acknowledgedAt: timestamp };
        break;
      case EscalationStage.RESOLVED:
        updated = { ...updated, resolvedAt: timestamp, resolutionNotes };
        break;
    }
    
    this.escalations.set(id, updated);
    
    this.recordTransition(id, fromStage, toStage, tick, timestamp, reason);
    
    return updated;
  }
  
  /**
   * Mark TGA1 as notified
   * 
   * @l5-compliant Updates notification status, no execution
   */
  notifyTGA1(id: string, tick: number, timestamp: number): EscalationRequest | null {
    return this.transitionStage(
      id,
      EscalationStage.TGA1_NOTIFIED,
      tick,
      timestamp,
      'TGA1 notification sent'
    );
  }
  
  /**
   * Mark escalation as acknowledged
   * 
   * @l5-compliant Updates acknowledgment status, no execution
   */
  acknowledge(id: string, tick: number, timestamp: number): EscalationRequest | null {
    return this.transitionStage(
      id,
      EscalationStage.ACKNOWLEDGED,
      tick,
      timestamp,
      'Acknowledged by TGA1 authority'
    );
  }
  
  /**
   * Mark escalation as resolved
   * 
   * @l5-compliant Updates resolution status, no execution
   */
  resolve(
    id: string,
    tick: number,
    timestamp: number,
    notes: string = 'Issue resolved'
  ): EscalationRequest | null {
    return this.transitionStage(
      id,
      EscalationStage.RESOLVED,
      tick,
      timestamp,
      'Issue resolved',
      notes
    );
  }
  
  /**
   * Get an escalation by ID
   * 
   * @l5-compliant Pure accessor
   */
  getEscalation(id: string): EscalationRequest | null {
    return this.escalations.get(id) ?? null;
  }
  
  /**
   * Get all pending escalations (not resolved/expired)
   * 
   * @l5-compliant Pure accessor
   */
  getPendingEscalations(): readonly EscalationRequest[] {
    return Array.from(this.escalations.values())
      .filter(e => e.stage !== EscalationStage.RESOLVED && e.stage !== EscalationStage.EXPIRED)
      .sort((a, b) => b.priority - a.priority);
  }
  
  /**
   * Get escalations by stage
   * 
   * @l5-compliant Pure accessor
   */
  getEscalationsByStage(stage: EscalationStage): readonly EscalationRequest[] {
    return Array.from(this.escalations.values())
      .filter(e => e.stage === stage);
  }
  
  /**
   * Get escalations by priority
   * 
   * @l5-compliant Pure accessor
   */
  getEscalationsByPriority(minPriority: EscalationPriority): readonly EscalationRequest[] {
    return Array.from(this.escalations.values())
      .filter(e => e.priority >= minPriority && 
                   e.stage !== EscalationStage.RESOLVED && 
                   e.stage !== EscalationStage.EXPIRED);
  }
  
  /**
   * Get escalations requiring TGA1 attention
   * 
   * @l5-compliant Pure accessor
   */
  getAwaitingTGA1(): readonly EscalationRequest[] {
    return Array.from(this.escalations.values())
      .filter(e => e.stage === EscalationStage.QUEUED || e.stage === EscalationStage.TGA1_NOTIFIED)
      .sort((a, b) => b.priority - a.priority);
  }
  
  /**
   * Get transition history
   * 
   * @l5-compliant Pure accessor
   */
  getTransitions(count?: number): readonly EscalationTransition[] {
    if (count) {
      return this.transitions.slice(-count);
    }
    return [...this.transitions];
  }
  
  /**
   * Get transitions for an escalation
   * 
   * @l5-compliant Pure accessor
   */
  getEscalationTransitions(escalationId: string): readonly EscalationTransition[] {
    return this.transitions.filter(t => t.escalationId === escalationId);
  }
  
  /**
   * Check if TGA1 attention is required
   * 
   * @l5-compliant Pure observation
   */
  requiresTGA1Attention(): boolean {
    return this.getAwaitingTGA1().length > 0;
  }
  
  /**
   * Get highest priority pending escalation
   * 
   * @l5-compliant Pure accessor
   */
  getHighestPriority(): EscalationRequest | null {
    const pending = this.getPendingEscalations();
    return pending.length > 0 ? pending[0] : null;
  }
  
  /**
   * Record a stage transition
   */
  private recordTransition(
    escalationId: string,
    fromStage: EscalationStage,
    toStage: EscalationStage,
    tick: number,
    timestamp: number,
    reason: string
  ): void {
    const content = {
      escalationId,
      fromStage,
      toStage,
      tick,
      timestamp,
      reason
    };
    
    const chainLink = createChainLink(
      content,
      this.lastTransitionHash ?? canonicalHash({ genesis: 'escalation-transitions' }),
      this.transitions.length
    );
    
    const transition: EscalationTransition = {
      id: `trans-${this.transitions.length}`,
      escalationId,
      fromStage,
      toStage,
      tick,
      timestamp,
      reason,
      chainLink
    };
    
    this.transitions.push(transition);
    this.lastTransitionHash = chainLink.hash;
    this.pruneTransitions();
  }
  
  /**
   * Prune expired escalations
   */
  private pruneExpired(currentTick: number): void {
    for (const [id, escalation] of this.escalations) {
      const ticksSinceUpdate = currentTick - escalation.lastUpdatedTick;
      
      if (ticksSinceUpdate > this.config.expirationTicks &&
          escalation.stage !== EscalationStage.RESOLVED &&
          escalation.stage !== EscalationStage.EXPIRED) {
        const expired: EscalationRequest = {
          ...escalation,
          stage: EscalationStage.EXPIRED,
          lastUpdatedTick: currentTick,
          lastUpdatedAt: Date.now()
        };
        this.escalations.set(id, expired);
        
        this.recordTransition(
          id,
          escalation.stage,
          EscalationStage.EXPIRED,
          currentTick,
          Date.now(),
          `Expired after ${ticksSinceUpdate} ticks without resolution`
        );
      }
    }
    
    if (this.escalations.size > this.config.maxPendingEscalations * 2) {
      const resolved = Array.from(this.escalations.entries())
        .filter(([_, e]) => e.stage === EscalationStage.RESOLVED || e.stage === EscalationStage.EXPIRED)
        .sort((a, b) => a[1].createdAt - b[1].createdAt);
      
      const toRemove = resolved.slice(0, resolved.length - this.config.maxPendingEscalations);
      for (const [id] of toRemove) {
        this.escalations.delete(id);
      }
    }
  }
  
  /**
   * Prune transitions if over limit
   */
  private pruneTransitions(): void {
    if (this.transitions.length > this.maxTransitionsSize) {
      this.transitions = this.transitions.slice(-this.maxTransitionsSize);
    }
  }
  
  /**
   * Reset channel state (for testing)
   */
  reset(): void {
    this.escalations.clear();
    this.transitions = [];
    this.lastEscalationHash = null;
    this.lastTransitionHash = null;
    this.escalationCounter = 0;
  }
}

/**
 * Singleton channel instance
 */
let channelInstance: EscalationChannel | null = null;

/**
 * Get the global escalation channel
 */
export function getEscalationChannel(): EscalationChannel {
  if (!channelInstance) {
    channelInstance = new EscalationChannel();
  }
  return channelInstance;
}

/**
 * Reset the global channel (for testing)
 */
export function resetEscalationChannel(): void {
  if (channelInstance) {
    channelInstance.reset();
  }
  channelInstance = null;
}
