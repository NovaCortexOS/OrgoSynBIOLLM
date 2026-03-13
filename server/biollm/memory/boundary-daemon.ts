/**
 * Boundary Daemon - L5 Compliant Observer-Only Memory Watcher
 * 
 * @provenance server/xi/boundary-daemon.ts
 * @l5-compliant Observer-only, no actuation - watches boundaries but never modifies them
 * 
 * The Boundary Daemon monitors basin boundaries during memory condensation,
 * detecting when boundaries shift beyond safe limits but never preventing
 * or correcting the shifts.
 * 
 * L5 Invariant: Daemon emits flags but CANNOT cancel, halt, or apply changes.
 * Rollback Strategy: Disable daemon → condensation proceeds without boundary monitoring
 */

import { GateSeverity } from '../csn1/gates/gate-types';
import { ConsolidationPhase, getConsolidationLifecycle } from './consolidation-phases';

/**
 * Boundary shift event
 */
export interface BoundaryShiftEvent {
  /** Unique event ID */
  readonly id: string;
  /** Basin that experienced the shift */
  readonly basinId: string;
  /** Original boundary radius */
  readonly originalRadius: number;
  /** New boundary radius */
  readonly newRadius: number;
  /** Absolute shift amount */
  readonly shiftAmount: number;
  /** Relative shift (percentage) */
  readonly shiftRatio: number;
  /** Whether this exceeds the limit */
  readonly exceedsLimit: boolean;
  /** Limit that was applied */
  readonly limit: number;
  /** Current consolidation phase */
  readonly phase: ConsolidationPhase;
  /** Tick when detected */
  readonly tick: number;
  /** Timestamp when detected */
  readonly timestamp: number;
}

/**
 * Boundary alert emitted when shifts exceed limits
 */
export interface BoundaryAlert {
  /** The triggering event */
  readonly event: BoundaryShiftEvent;
  /** Severity of the alert */
  readonly severity: GateSeverity;
  /** Human-readable message */
  readonly message: string;
  /** Recommended action (informational only) */
  readonly recommendation: string;
}

/**
 * Daemon configuration
 */
export interface BoundaryDaemonConfig {
  /** Maximum allowed boundary shift ratio during ALPHA phase */
  readonly alphaShiftLimit: number;
  /** Maximum allowed boundary shift ratio during BETA phase */
  readonly betaShiftLimit: number;
  /** Maximum allowed boundary shift ratio during GAMMA phase */
  readonly gammaShiftLimit: number;
  /** Maximum allowed boundary shift ratio during DELTA phase */
  readonly deltaShiftLimit: number;
  /** Whether daemon is enabled */
  readonly enabled: boolean;
}

/**
 * Default daemon configuration
 */
export const DEFAULT_DAEMON_CONFIG: BoundaryDaemonConfig = {
  alphaShiftLimit: 0.01,
  betaShiftLimit: 0.05,
  gammaShiftLimit: 0.10,
  deltaShiftLimit: 0.02,
  enabled: true
};

/**
 * Daemon state for persistence
 */
export interface BoundaryDaemonState {
  readonly config: BoundaryDaemonConfig;
  readonly eventCount: number;
  readonly alertCount: number;
  readonly lastCheckTick: number;
  readonly watchedBasins: readonly string[];
}

/**
 * Boundary Daemon - Observer-Only Memory Watcher
 * 
 * @provenance server/xi/boundary-daemon.ts::BoundaryDaemon
 * @l5-compliant Watches and flags but CANNOT block or modify operations
 */
export class BoundaryDaemon {
  private config: BoundaryDaemonConfig;
  private events: BoundaryShiftEvent[] = [];
  private alerts: BoundaryAlert[] = [];
  private watchedBasins: Set<string> = new Set();
  private basinSnapshots: Map<string, number> = new Map();
  private lastCheckTick: number = 0;
  private readonly maxHistorySize: number;
  
  constructor(
    config: Partial<BoundaryDaemonConfig> = {},
    maxHistorySize: number = 1000
  ) {
    this.config = { ...DEFAULT_DAEMON_CONFIG, ...config };
    this.maxHistorySize = maxHistorySize;
  }
  
  /**
   * Start watching a basin
   * 
   * @l5-compliant Registers basin for observation
   */
  watchBasin(basinId: string, currentRadius: number): void {
    this.watchedBasins.add(basinId);
    this.basinSnapshots.set(basinId, currentRadius);
  }
  
  /**
   * Stop watching a basin
   * 
   * @l5-compliant Removes basin from observation
   */
  unwatchBasin(basinId: string): void {
    this.watchedBasins.delete(basinId);
    this.basinSnapshots.delete(basinId);
  }
  
  /**
   * Clear all watched basins
   * 
   * @l5-compliant Resets observation list
   */
  clearWatched(): void {
    this.watchedBasins.clear();
    this.basinSnapshots.clear();
  }
  
  /**
   * Check a basin for boundary shift
   * 
   * @l5-compliant Observes and records shift, never prevents it
   */
  checkBoundaryShift(
    basinId: string,
    currentRadius: number,
    tick: number,
    timestamp: number
  ): BoundaryShiftEvent | null {
    if (!this.config.enabled) return null;
    
    const originalRadius = this.basinSnapshots.get(basinId);
    if (originalRadius === undefined) {
      this.watchBasin(basinId, currentRadius);
      return null;
    }
    
    const shiftAmount = Math.abs(currentRadius - originalRadius);
    const shiftRatio = originalRadius > 0 ? shiftAmount / originalRadius : 0;
    
    const lifecycle = getConsolidationLifecycle();
    const phase = lifecycle.getCurrentPhase();
    const limit = this.getLimitForPhase(phase);
    const exceedsLimit = shiftRatio > limit;
    
    const event: BoundaryShiftEvent = {
      id: `boundary-${basinId}-${tick}`,
      basinId,
      originalRadius,
      newRadius: currentRadius,
      shiftAmount,
      shiftRatio,
      exceedsLimit,
      limit,
      phase,
      tick,
      timestamp
    };
    
    this.events.push(event);
    this.lastCheckTick = tick;
    
    if (exceedsLimit) {
      const alert = this.createAlert(event);
      this.alerts.push(alert);
    }
    
    this.pruneHistory();
    
    return event;
  }
  
  /**
   * Check all watched basins
   * 
   * @l5-compliant Batch observation for all watched basins
   */
  checkAllBoundaries(
    radiusMap: Map<string, number>,
    tick: number,
    timestamp: number
  ): readonly BoundaryShiftEvent[] {
    if (!this.config.enabled) return [];
    
    const events: BoundaryShiftEvent[] = [];
    
    for (const basinId of this.watchedBasins) {
      const currentRadius = radiusMap.get(basinId);
      if (currentRadius !== undefined) {
        const event = this.checkBoundaryShift(basinId, currentRadius, tick, timestamp);
        if (event) {
          events.push(event);
        }
      }
    }
    
    return events;
  }
  
  /**
   * Snapshot current basin boundaries
   * 
   * @l5-compliant Updates reference point for future comparison
   */
  snapshotBoundaries(radiusMap: Map<string, number>): void {
    for (const [basinId, radius] of radiusMap) {
      if (this.watchedBasins.has(basinId)) {
        this.basinSnapshots.set(basinId, radius);
      }
    }
  }
  
  /**
   * Get limit for a specific phase
   * 
   * @l5-compliant Pure accessor
   */
  getLimitForPhase(phase: ConsolidationPhase): number {
    switch (phase) {
      case ConsolidationPhase.ALPHA: return this.config.alphaShiftLimit;
      case ConsolidationPhase.BETA: return this.config.betaShiftLimit;
      case ConsolidationPhase.GAMMA: return this.config.gammaShiftLimit;
      case ConsolidationPhase.DELTA: return this.config.deltaShiftLimit;
      default: return 1.0;
    }
  }
  
  /**
   * Get recent events
   * 
   * @l5-compliant Pure accessor
   */
  getRecentEvents(count: number = 100): readonly BoundaryShiftEvent[] {
    return this.events.slice(-count);
  }
  
  /**
   * Get recent alerts
   * 
   * @l5-compliant Pure accessor
   */
  getRecentAlerts(count: number = 100): readonly BoundaryAlert[] {
    return this.alerts.slice(-count);
  }
  
  /**
   * Get events that exceeded limits
   * 
   * @l5-compliant Pure accessor
   */
  getExceededEvents(count: number = 100): readonly BoundaryShiftEvent[] {
    return this.events.filter(e => e.exceedsLimit).slice(-count);
  }
  
  /**
   * Get events for a specific basin
   * 
   * @l5-compliant Pure accessor
   */
  getEventsForBasin(basinId: string, count: number = 100): readonly BoundaryShiftEvent[] {
    return this.events.filter(e => e.basinId === basinId).slice(-count);
  }
  
  /**
   * Check if any boundaries are currently exceeded
   * 
   * @l5-compliant Pure observation
   */
  hasExceededBoundaries(): boolean {
    const lifecycle = getConsolidationLifecycle();
    if (!lifecycle.getState().isConsolidating) return false;
    
    const recentEvents = this.events.filter(
      e => e.tick === this.lastCheckTick && e.exceedsLimit
    );
    return recentEvents.length > 0;
  }
  
  /**
   * Get daemon state for persistence
   * 
   * @l5-compliant Pure accessor
   */
  getState(): BoundaryDaemonState {
    return {
      config: { ...this.config },
      eventCount: this.events.length,
      alertCount: this.alerts.length,
      lastCheckTick: this.lastCheckTick,
      watchedBasins: Array.from(this.watchedBasins)
    };
  }
  
  /**
   * Update configuration
   * 
   * @l5-compliant Modifies daemon config, not organism state
   */
  updateConfig(updates: Partial<BoundaryDaemonConfig>): void {
    this.config = { ...this.config, ...updates };
  }
  
  /**
   * Enable or disable daemon
   * 
   * @l5-compliant Modifies daemon config, not organism state
   */
  setEnabled(enabled: boolean): void {
    this.config = { ...this.config, enabled };
  }
  
  /**
   * Create an alert from an event
   */
  private createAlert(event: BoundaryShiftEvent): BoundaryAlert {
    const severity = this.calculateSeverity(event);
    return {
      event,
      severity,
      message: `Basin ${event.basinId} boundary shifted ${(event.shiftRatio * 100).toFixed(2)}% ` +
               `(limit: ${(event.limit * 100).toFixed(2)}%) during ${event.phase} phase`,
      recommendation: event.phase === ConsolidationPhase.ALPHA
        ? 'Consider aborting consolidation - boundary unstable during freeze'
        : 'Monitor boundary stability before proceeding'
    };
  }
  
  /**
   * Calculate severity based on shift magnitude
   */
  private calculateSeverity(event: BoundaryShiftEvent): GateSeverity {
    const excessRatio = event.shiftRatio / event.limit;
    
    if (event.phase === ConsolidationPhase.ALPHA && excessRatio > 2) {
      return GateSeverity.AGONY;
    }
    if (excessRatio > 5) return GateSeverity.CRITICAL;
    if (excessRatio > 3) return GateSeverity.ERROR;
    if (excessRatio > 1.5) return GateSeverity.WARNING;
    return GateSeverity.INFO;
  }
  
  /**
   * Prune history if over limit
   */
  private pruneHistory(): void {
    if (this.events.length > this.maxHistorySize) {
      this.events = this.events.slice(-this.maxHistorySize);
    }
    if (this.alerts.length > this.maxHistorySize) {
      this.alerts = this.alerts.slice(-this.maxHistorySize);
    }
  }
  
  /**
   * Reset daemon state (for testing)
   * 
   * @l5-compliant Does not affect organism state
   */
  reset(): void {
    this.events = [];
    this.alerts = [];
    this.watchedBasins.clear();
    this.basinSnapshots.clear();
    this.lastCheckTick = 0;
  }
}

/**
 * Singleton daemon instance
 */
let daemonInstance: BoundaryDaemon | null = null;

/**
 * Get the global boundary daemon instance
 */
export function getBoundaryDaemon(): BoundaryDaemon {
  if (!daemonInstance) {
    daemonInstance = new BoundaryDaemon();
  }
  return daemonInstance;
}

/**
 * Reset the global daemon (for testing)
 */
export function resetBoundaryDaemon(): void {
  if (daemonInstance) {
    daemonInstance.reset();
  }
  daemonInstance = null;
}
