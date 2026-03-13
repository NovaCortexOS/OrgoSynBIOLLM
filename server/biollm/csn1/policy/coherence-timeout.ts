/**
 * Coherence Timeout Tracking - L5 Compliant Progress-Aware Timeout
 * 
 * @provenance server/novaoracle/policy/coherence-timeout.ts
 * @l5-compliant Observer-only - tracks timeouts but cannot abort or cancel operations
 * 
 * The Coherence Timeout system monitors operations for progress and detects
 * when operations exceed expected durations without making progress.
 * 
 * Features:
 * - Progress-aware timeout (resets on progress)
 * - Extension grants for complex operations
 * - Observer-only: emits alerts but CANNOT cancel operations
 * 
 * L5 Invariant: Timeouts detect and report but MUST NOT abort operations.
 * Rollback Strategy: Disable tracker → operations run without timeout monitoring
 */

import { GateSeverity } from '../gates/gate-types';
import { canonicalHash, createChainLink, type HashChainLink } from '../../utils/canonical-hash';

/**
 * Timeout alert levels
 */
export enum TimeoutAlertLevel {
  /** Normal - within expected bounds */
  NORMAL = 'NORMAL',
  /** Warning - approaching timeout */
  WARNING = 'WARNING',
  /** Critical - timeout exceeded but still running */
  CRITICAL = 'CRITICAL',
  /** Expired - timeout exceeded, no progress */
  EXPIRED = 'EXPIRED'
}

/**
 * Tracked operation info
 */
export interface TrackedOperation {
  /** Unique operation ID */
  readonly id: string;
  /** Operation type/name */
  readonly type: string;
  /** Tick when started */
  readonly startTick: number;
  /** Timestamp when started */
  readonly startTime: number;
  /** Base timeout in ticks */
  readonly baseTimeoutTicks: number;
  /** Current extended timeout in ticks */
  readonly extendedTimeoutTicks: number;
  /** Total extensions granted */
  readonly extensionsGranted: number;
  /** Last progress tick */
  readonly lastProgressTick: number;
  /** Last progress timestamp */
  readonly lastProgressTime: number;
  /** Progress updates count */
  readonly progressCount: number;
  /** Current alert level */
  readonly alertLevel: TimeoutAlertLevel;
  /** Custom metadata */
  readonly metadata?: Record<string, unknown>;
}

/**
 * Timeout alert - emitted when operation approaches or exceeds timeout
 */
export interface TimeoutAlert {
  /** Unique alert ID */
  readonly id: string;
  /** Operation that triggered the alert */
  readonly operationId: string;
  /** Operation type */
  readonly operationType: string;
  /** Alert level */
  readonly level: TimeoutAlertLevel;
  /** Severity */
  readonly severity: GateSeverity;
  /** Tick when alert raised */
  readonly tick: number;
  /** Timestamp when alert raised */
  readonly timestamp: number;
  /** Ticks elapsed since start */
  readonly elapsedTicks: number;
  /** Ticks remaining until timeout */
  readonly remainingTicks: number;
  /** Ticks since last progress */
  readonly ticksSinceProgress: number;
  /** Human-readable message */
  readonly message: string;
  /** Chain link for audit */
  readonly chainLink: HashChainLink;
}

/**
 * Timeout tracker configuration
 */
export interface TimeoutConfig {
  /** Default timeout in ticks */
  readonly defaultTimeoutTicks: number;
  /** Warning threshold (0-1 of timeout) */
  readonly warningThreshold: number;
  /** Critical threshold (0-1 of timeout) */
  readonly criticalThreshold: number;
  /** Maximum extensions allowed */
  readonly maxExtensions: number;
  /** Ticks per extension */
  readonly extensionTicks: number;
  /** Max ticks without progress before alert */
  readonly maxNoProgressTicks: number;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: TimeoutConfig = {
  defaultTimeoutTicks: 1000,
  warningThreshold: 0.75,
  criticalThreshold: 0.95,
  maxExtensions: 3,
  extensionTicks: 500,
  maxNoProgressTicks: 100
};

/**
 * Coherence Timeout Tracker
 * 
 * @provenance server/novaoracle/policy/coherence-timeout.ts::CoherenceTimeoutTracker
 * @l5-compliant Tracks timeouts without aborting operations
 */
export class CoherenceTimeoutTracker {
  private operations: Map<string, TrackedOperation> = new Map();
  private alerts: TimeoutAlert[] = [];
  private lastChainHash: string | null = null;
  private config: TimeoutConfig;
  private readonly maxAlertsSize: number;
  
  constructor(config: Partial<TimeoutConfig> = {}, maxAlertsSize: number = 1000) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.maxAlertsSize = maxAlertsSize;
  }
  
  /**
   * Start tracking an operation
   * 
   * @l5-compliant Registers operation for monitoring, no side effects
   */
  startTracking(
    id: string,
    type: string,
    tick: number,
    timestamp: number,
    timeoutTicks?: number,
    metadata?: Record<string, unknown>
  ): TrackedOperation {
    const operation: TrackedOperation = {
      id,
      type,
      startTick: tick,
      startTime: timestamp,
      baseTimeoutTicks: timeoutTicks ?? this.config.defaultTimeoutTicks,
      extendedTimeoutTicks: timeoutTicks ?? this.config.defaultTimeoutTicks,
      extensionsGranted: 0,
      lastProgressTick: tick,
      lastProgressTime: timestamp,
      progressCount: 0,
      alertLevel: TimeoutAlertLevel.NORMAL,
      metadata
    };
    
    this.operations.set(id, operation);
    return operation;
  }
  
  /**
   * Record progress on an operation
   * 
   * @l5-compliant Updates tracking state, no side effects
   */
  recordProgress(id: string, tick: number, timestamp: number): TrackedOperation | null {
    const operation = this.operations.get(id);
    if (!operation) return null;
    
    const updated: TrackedOperation = {
      ...operation,
      lastProgressTick: tick,
      lastProgressTime: timestamp,
      progressCount: operation.progressCount + 1,
      alertLevel: TimeoutAlertLevel.NORMAL
    };
    
    this.operations.set(id, updated);
    return updated;
  }
  
  /**
   * Grant a timeout extension
   * 
   * @l5-compliant Extends timeout tracking, no side effects
   */
  grantExtension(id: string, tick: number, timestamp: number): TrackedOperation | null {
    const operation = this.operations.get(id);
    if (!operation) return null;
    
    if (operation.extensionsGranted >= this.config.maxExtensions) {
      return operation;
    }
    
    const updated: TrackedOperation = {
      ...operation,
      extendedTimeoutTicks: operation.extendedTimeoutTicks + this.config.extensionTicks,
      extensionsGranted: operation.extensionsGranted + 1,
      lastProgressTick: tick,
      lastProgressTime: timestamp
    };
    
    this.operations.set(id, updated);
    return updated;
  }
  
  /**
   * Check an operation's timeout status
   * 
   * @l5-compliant Pure observation, no side effects
   */
  checkStatus(id: string, tick: number, timestamp: number): TimeoutAlert | null {
    const operation = this.operations.get(id);
    if (!operation) return null;
    
    const elapsedTicks = tick - operation.startTick;
    const remainingTicks = operation.extendedTimeoutTicks - elapsedTicks;
    const ticksSinceProgress = tick - operation.lastProgressTick;
    const timeoutRatio = elapsedTicks / operation.extendedTimeoutTicks;
    
    let alertLevel = TimeoutAlertLevel.NORMAL;
    let severity = GateSeverity.INFO;
    
    if (ticksSinceProgress > this.config.maxNoProgressTicks || remainingTicks <= 0) {
      alertLevel = TimeoutAlertLevel.EXPIRED;
      severity = GateSeverity.ERROR;
    } else if (timeoutRatio >= this.config.criticalThreshold) {
      alertLevel = TimeoutAlertLevel.CRITICAL;
      severity = GateSeverity.ERROR;
    } else if (timeoutRatio >= this.config.warningThreshold) {
      alertLevel = TimeoutAlertLevel.WARNING;
      severity = GateSeverity.WARNING;
    }
    
    const updated: TrackedOperation = {
      ...operation,
      alertLevel
    };
    this.operations.set(id, updated);
    
    if (alertLevel === TimeoutAlertLevel.NORMAL) {
      return null;
    }
    
    const alert = this.createAlert(
      operation,
      alertLevel,
      severity,
      tick,
      timestamp,
      elapsedTicks,
      remainingTicks,
      ticksSinceProgress
    );
    
    return alert;
  }
  
  /**
   * Check all operations and return any alerts
   * 
   * @l5-compliant Pure observation
   */
  checkAllOperations(tick: number, timestamp: number): readonly TimeoutAlert[] {
    const alerts: TimeoutAlert[] = [];
    
    for (const [id] of this.operations) {
      const alert = this.checkStatus(id, tick, timestamp);
      if (alert) {
        alerts.push(alert);
      }
    }
    
    return alerts;
  }
  
  /**
   * Complete an operation (remove from tracking)
   * 
   * @l5-compliant Removes from tracking, no side effects
   */
  completeOperation(id: string): boolean {
    return this.operations.delete(id);
  }
  
  /**
   * Get a tracked operation
   * 
   * @l5-compliant Pure accessor
   */
  getOperation(id: string): TrackedOperation | null {
    return this.operations.get(id) ?? null;
  }
  
  /**
   * Get all tracked operations
   * 
   * @l5-compliant Pure accessor
   */
  getAllOperations(): readonly TrackedOperation[] {
    return Array.from(this.operations.values());
  }
  
  /**
   * Get operations by alert level
   * 
   * @l5-compliant Pure accessor
   */
  getOperationsByLevel(level: TimeoutAlertLevel): readonly TrackedOperation[] {
    return Array.from(this.operations.values())
      .filter(op => op.alertLevel === level);
  }
  
  /**
   * Get recent alerts
   * 
   * @l5-compliant Pure accessor
   */
  getAlerts(count?: number): readonly TimeoutAlert[] {
    if (count) {
      return this.alerts.slice(-count);
    }
    return [...this.alerts];
  }
  
  /**
   * Get alerts for an operation
   * 
   * @l5-compliant Pure accessor
   */
  getOperationAlerts(operationId: string): readonly TimeoutAlert[] {
    return this.alerts.filter(alert => alert.operationId === operationId);
  }
  
  /**
   * Create and record an alert
   */
  private createAlert(
    operation: TrackedOperation,
    level: TimeoutAlertLevel,
    severity: GateSeverity,
    tick: number,
    timestamp: number,
    elapsedTicks: number,
    remainingTicks: number,
    ticksSinceProgress: number
  ): TimeoutAlert {
    const content = {
      operationId: operation.id,
      operationType: operation.type,
      level,
      tick,
      elapsedTicks,
      remainingTicks,
      ticksSinceProgress
    };
    
    const chainLink = createChainLink(
      content,
      this.lastChainHash ?? canonicalHash({ genesis: 'coherence-timeout' }),
      this.alerts.length
    );
    
    let message = '';
    switch (level) {
      case TimeoutAlertLevel.WARNING:
        message = `Operation ${operation.type} approaching timeout (${Math.round((1 - remainingTicks / operation.extendedTimeoutTicks) * 100)}%)`;
        break;
      case TimeoutAlertLevel.CRITICAL:
        message = `Operation ${operation.type} critical - ${remainingTicks} ticks remaining`;
        break;
      case TimeoutAlertLevel.EXPIRED:
        message = `Operation ${operation.type} expired - ${ticksSinceProgress} ticks without progress`;
        break;
      default:
        message = `Operation ${operation.type} status: ${level}`;
    }
    
    const alert: TimeoutAlert = {
      id: `timeout-alert-${this.alerts.length}`,
      operationId: operation.id,
      operationType: operation.type,
      level,
      severity,
      tick,
      timestamp,
      elapsedTicks,
      remainingTicks,
      ticksSinceProgress,
      message,
      chainLink
    };
    
    this.alerts.push(alert);
    this.lastChainHash = chainLink.hash;
    this.pruneAlerts();
    
    return alert;
  }
  
  /**
   * Prune alerts if over limit
   */
  private pruneAlerts(): void {
    if (this.alerts.length > this.maxAlertsSize) {
      this.alerts = this.alerts.slice(-this.maxAlertsSize);
    }
  }
  
  /**
   * Reset tracker state (for testing)
   */
  reset(): void {
    this.operations.clear();
    this.alerts = [];
    this.lastChainHash = null;
  }
}

/**
 * Singleton tracker instance
 */
let trackerInstance: CoherenceTimeoutTracker | null = null;

/**
 * Get the global coherence timeout tracker
 */
export function getCoherenceTimeoutTracker(): CoherenceTimeoutTracker {
  if (!trackerInstance) {
    trackerInstance = new CoherenceTimeoutTracker();
  }
  return trackerInstance;
}

/**
 * Reset the global tracker (for testing)
 */
export function resetCoherenceTimeoutTracker(): void {
  if (trackerInstance) {
    trackerInstance.reset();
  }
  trackerInstance = null;
}
