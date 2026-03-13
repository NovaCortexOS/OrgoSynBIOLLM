/**
 * Silence Detector - L5 Compliant Dead Man's Switch
 * 
 * @provenance server/novaoracle/enforcement/silence-detector.ts
 * @l5-compliant Observer-only, no actuation - detects silence but never forces action
 * 
 * The Silence Detector monitors for expected gate evaluations and flags
 * when gates stop reporting. Absence of expected signals is itself a signal.
 * 
 * L5 Invariant: Detector emits SILENCE_ALERT but never restarts or forces action.
 * Rollback Strategy: Disable detector → risk undefined silence states
 */

import { M0Gate, M0_GATES_ORDERED, GateSeverity } from './gate-types';

/**
 * Silence alert emitted when expected signals are absent
 */
export interface SilenceAlert {
  /** Which gate(s) went silent */
  readonly silentGates: readonly M0Gate[];
  /** How many ticks since last report */
  readonly ticksSinceLastReport: number;
  /** Expected tick interval */
  readonly expectedInterval: number;
  /** Severity of the silence */
  readonly severity: GateSeverity;
  /** When the silence was detected */
  readonly detectedAt: number;
  /** Current tick */
  readonly tick: number;
  /** Human-readable message */
  readonly message: string;
}

/**
 * Gate expectation configuration
 */
export interface GateExpectation {
  readonly gate: M0Gate;
  readonly expectedInterval: number;
  readonly silenceThreshold: number;
  readonly enabled: boolean;
}

/**
 * Gate activity tracking
 */
interface GateActivity {
  lastReportedTick: number;
  lastReportedTime: number;
  reportCount: number;
}

/**
 * Silence Detector state for persistence
 */
export interface SilenceDetectorState {
  readonly expectations: readonly GateExpectation[];
  readonly activities: Record<M0Gate, GateActivity>;
  readonly alertCount: number;
  readonly lastCheckTick: number;
}

/**
 * Default expectations - all gates expected every tick
 */
export const DEFAULT_EXPECTATIONS: readonly GateExpectation[] = M0_GATES_ORDERED.map(gate => ({
  gate,
  expectedInterval: 1,
  silenceThreshold: 5,
  enabled: true
}));

/**
 * Silence Detector - Dead Man's Switch for Gate Reporting
 * 
 * @provenance server/novaoracle/enforcement/silence-detector.ts::SilenceDetector
 * @l5-compliant Observer-only, emits alerts but never actuates
 */
export class SilenceDetector {
  private expectations: Map<M0Gate, GateExpectation>;
  private activities: Map<M0Gate, GateActivity>;
  private alertHistory: SilenceAlert[] = [];
  private alertCount: number = 0;
  private lastCheckTick: number = 0;
  private readonly maxAlertHistory: number;
  
  constructor(
    expectations: readonly GateExpectation[] = DEFAULT_EXPECTATIONS,
    maxAlertHistory: number = 1000
  ) {
    this.expectations = new Map(expectations.map(e => [e.gate, e]));
    this.activities = new Map();
    this.maxAlertHistory = maxAlertHistory;
    
    for (const gate of M0_GATES_ORDERED) {
      this.activities.set(gate, {
        lastReportedTick: -1,
        lastReportedTime: 0,
        reportCount: 0
      });
    }
  }
  
  /**
   * Record that a gate has reported
   * 
   * @l5-compliant Updates internal tracking, does not affect gate operation
   */
  recordTrace(gate: M0Gate, tick: number): void {
    const activity = this.activities.get(gate);
    if (activity) {
      this.activities.set(gate, {
        lastReportedTick: tick,
        lastReportedTime: Date.now(),
        reportCount: activity.reportCount + 1
      });
    }
  }
  
  /**
   * Record that all gates have reported (from M0 evaluation)
   * 
   * @l5-compliant Updates internal tracking, does not affect gate operation
   */
  recordAllTraces(tick: number): void {
    for (const gate of M0_GATES_ORDERED) {
      this.recordTrace(gate, tick);
    }
  }
  
  /**
   * Check for silence and return any alerts
   * 
   * @l5-compliant Pure observation, emits alerts but never actuates
   */
  checkForSilence(currentTick: number): readonly SilenceAlert[] {
    const alerts: SilenceAlert[] = [];
    this.lastCheckTick = currentTick;
    
    for (const gate of M0_GATES_ORDERED) {
      const expectation = this.expectations.get(gate);
      const activity = this.activities.get(gate);
      
      if (!expectation || !expectation.enabled || !activity) {
        continue;
      }
      
      if (activity.lastReportedTick < 0) {
        continue;
      }
      
      const ticksSinceReport = currentTick - activity.lastReportedTick;
      
      if (ticksSinceReport > expectation.silenceThreshold) {
        const severity = this.calculateSeverity(ticksSinceReport, expectation.silenceThreshold);
        const alert: SilenceAlert = {
          silentGates: [gate],
          ticksSinceLastReport: ticksSinceReport,
          expectedInterval: expectation.expectedInterval,
          severity,
          detectedAt: Date.now(),
          tick: currentTick,
          message: `Gate ${gate} silent for ${ticksSinceReport} ticks (threshold: ${expectation.silenceThreshold})`
        };
        
        alerts.push(alert);
        this.alertHistory.push(alert);
        this.alertCount++;
      }
    }
    
    this.pruneAlertHistory();
    
    return alerts;
  }
  
  /**
   * Check if any gate is currently silent
   * 
   * @l5-compliant Pure observation
   */
  hasSilentGates(currentTick: number): boolean {
    for (const gate of M0_GATES_ORDERED) {
      const expectation = this.expectations.get(gate);
      const activity = this.activities.get(gate);
      
      if (!expectation || !expectation.enabled || !activity) {
        continue;
      }
      
      if (activity.lastReportedTick < 0) {
        continue;
      }
      
      const ticksSinceReport = currentTick - activity.lastReportedTick;
      if (ticksSinceReport > expectation.silenceThreshold) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Get list of currently silent gates
   * 
   * @l5-compliant Pure observation
   */
  getSilentGates(currentTick: number): readonly M0Gate[] {
    const silentGates: M0Gate[] = [];
    
    for (const gate of M0_GATES_ORDERED) {
      const expectation = this.expectations.get(gate);
      const activity = this.activities.get(gate);
      
      if (!expectation || !expectation.enabled || !activity) {
        continue;
      }
      
      if (activity.lastReportedTick < 0) {
        continue;
      }
      
      const ticksSinceReport = currentTick - activity.lastReportedTick;
      if (ticksSinceReport > expectation.silenceThreshold) {
        silentGates.push(gate);
      }
    }
    
    return silentGates;
  }
  
  /**
   * Get activity for a specific gate
   * 
   * @l5-compliant Pure accessor
   */
  getGateActivity(gate: M0Gate): GateActivity | undefined {
    return this.activities.get(gate);
  }
  
  /**
   * Get all gate activities
   * 
   * @l5-compliant Pure accessor
   */
  getAllActivities(): Record<M0Gate, GateActivity> {
    const result: Partial<Record<M0Gate, GateActivity>> = {};
    for (const [gate, activity] of this.activities) {
      result[gate] = { ...activity };
    }
    return result as Record<M0Gate, GateActivity>;
  }
  
  /**
   * Get recent alerts
   * 
   * @l5-compliant Pure accessor
   */
  getRecentAlerts(count: number = 100): readonly SilenceAlert[] {
    return this.alertHistory.slice(-count);
  }
  
  /**
   * Get total alert count
   * 
   * @l5-compliant Pure accessor
   */
  getAlertCount(): number {
    return this.alertCount;
  }
  
  /**
   * Update expectation for a specific gate
   * 
   * @l5-compliant Modifies detector config, not organism state
   */
  updateExpectation(gate: M0Gate, updates: Partial<GateExpectation>): void {
    const current = this.expectations.get(gate);
    if (current) {
      this.expectations.set(gate, { ...current, ...updates });
    }
  }
  
  /**
   * Enable or disable a gate expectation
   * 
   * @l5-compliant Modifies detector config, not organism state
   */
  setGateEnabled(gate: M0Gate, enabled: boolean): void {
    this.updateExpectation(gate, { enabled });
  }
  
  /**
   * Get detector state for persistence
   * 
   * @l5-compliant Pure accessor
   */
  getState(): SilenceDetectorState {
    return {
      expectations: Array.from(this.expectations.values()),
      activities: this.getAllActivities(),
      alertCount: this.alertCount,
      lastCheckTick: this.lastCheckTick
    };
  }
  
  /**
   * Calculate severity based on silence duration
   */
  private calculateSeverity(ticksSince: number, threshold: number): GateSeverity {
    const ratio = ticksSince / threshold;
    if (ratio > 10) return GateSeverity.AGONY;
    if (ratio > 5) return GateSeverity.CRITICAL;
    if (ratio > 3) return GateSeverity.ERROR;
    if (ratio > 1.5) return GateSeverity.WARNING;
    return GateSeverity.INFO;
  }
  
  /**
   * Prune old alerts if over limit
   */
  private pruneAlertHistory(): void {
    if (this.alertHistory.length > this.maxAlertHistory) {
      this.alertHistory = this.alertHistory.slice(-this.maxAlertHistory);
    }
  }
  
  /**
   * Reset detector state (for testing)
   * 
   * @l5-compliant Does not affect organism state
   */
  reset(): void {
    for (const gate of M0_GATES_ORDERED) {
      this.activities.set(gate, {
        lastReportedTick: -1,
        lastReportedTime: 0,
        reportCount: 0
      });
    }
    this.alertHistory = [];
    this.alertCount = 0;
    this.lastCheckTick = 0;
  }
}

/**
 * Singleton detector instance
 */
let detectorInstance: SilenceDetector | null = null;

/**
 * Get the global silence detector instance
 */
export function getSilenceDetector(): SilenceDetector {
  if (!detectorInstance) {
    detectorInstance = new SilenceDetector();
  }
  return detectorInstance;
}

/**
 * Reset the global detector (for testing)
 */
export function resetSilenceDetector(): void {
  if (detectorInstance) {
    detectorInstance.reset();
  }
  detectorInstance = null;
}
