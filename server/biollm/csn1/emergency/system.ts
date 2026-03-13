/**
 * CSN-1 Emergency System
 * =======================
 * 
 * Handles HALT, SKELETON mode, and controlled shutdown.
 * The last line of defense when things go wrong.
 */

import {
  Hash256,
  UniqueId,
  EpochMs,
  HealthState,
  SubsystemClass,
  createEpochMs,
} from '../types/primitives';
import { generateId } from '../crypto';
import { WORMStore } from '../worm/store';
import { WORMEventType, GenericPayload } from '../worm/types';
import { GovernanceTier } from '../types/primitives';

// ============================================================================
// EMERGENCY SEVERITY
// ============================================================================

export enum EmergencySeverity {
  WARNING = 'WARNING',     // Log and continue
  ALERT = 'ALERT',         // Increase monitoring
  CRITICAL = 'CRITICAL',   // Reduce operations → SKELETON
  HALT = 'HALT',           // Stop all non-essential → HALT
}

// ============================================================================
// SKELETON MODE CONFIGURATION
// ============================================================================

export interface SkeletonModeConfig {
  allowedOperations: string[];
  rejectionMessage: string;
  allowExternalAdvisory: boolean;
  maxDurationMs: number;
}

const DEFAULT_SKELETON_CONFIG: SkeletonModeConfig = {
  allowedOperations: [
    'READ_STATE',
    'EMIT_RECEIPT',
    'LOG_ANOMALY',
    'HEALTH_CHECK',
    'GET_STATUS',
  ],
  rejectionMessage: 'System in safe mode. Only essential operations permitted.',
  allowExternalAdvisory: false,
  maxDurationMs: 24 * 60 * 60 * 1000, // 24 hours max
};

// ============================================================================
// EMERGENCY EVENT
// ============================================================================

export interface EmergencyEvent {
  id: UniqueId;
  severity: EmergencySeverity;
  source: SubsystemClass;
  description: string;
  timestamp: EpochMs;
  acknowledged: boolean;
  resolvedAt?: EpochMs;
}

// ============================================================================
// EMERGENCY SYSTEM
// ============================================================================

export class EmergencySystem {
  private wormStore: WORMStore;
  private skeletonMode: boolean = false;
  private halted: boolean = false;
  private skeletonConfig: SkeletonModeConfig = DEFAULT_SKELETON_CONFIG;
  private skeletonEnteredAt?: EpochMs;
  private activeEmergencies: Map<UniqueId, EmergencyEvent> = new Map();

  constructor(wormStore: WORMStore) {
    this.wormStore = wormStore;
  }

  // ==========================================================================
  // SKELETON MODE
  // ==========================================================================

  /**
   * Enter skeleton mode - minimal safe operation.
   */
  async enterSkeletonMode(reason: string): Promise<void> {
    if (this.skeletonMode) {
      return; // Already in skeleton mode
    }

    this.skeletonMode = true;
    this.skeletonEnteredAt = createEpochMs(Date.now());

    await this.wormStore.emit(
      WORMEventType.SKELETON_ENTER,
      {
        eventType: WORMEventType.SKELETON_ENTER,
        message: reason,
        data: {
          config: this.skeletonConfig,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }

  /**
   * Exit skeleton mode - return to normal operation.
   */
  async exitSkeletonMode(reason: string): Promise<void> {
    if (!this.skeletonMode) {
      return; // Not in skeleton mode
    }

    const durationMs = this.skeletonEnteredAt 
      ? Date.now() - this.skeletonEnteredAt 
      : 0;

    this.skeletonMode = false;
    this.skeletonEnteredAt = undefined;

    await this.wormStore.emit(
      WORMEventType.SKELETON_EXIT,
      {
        eventType: WORMEventType.SKELETON_EXIT,
        message: reason,
        data: {
          durationMs,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }

  /**
   * Check if an operation is allowed in skeleton mode.
   */
  gateOperation(operation: string): boolean {
    if (!this.skeletonMode) {
      return true; // All operations allowed when not in skeleton mode
    }

    return this.skeletonConfig.allowedOperations.includes(operation);
  }

  /**
   * Get rejection message for blocked operations.
   */
  getRejectionMessage(): string {
    return this.skeletonConfig.rejectionMessage;
  }

  // ==========================================================================
  // HALT
  // ==========================================================================

  /**
   * Enter HALT state - stop all non-essential operations.
   */
  async halt(reason: string): Promise<void> {
    if (this.halted) {
      return; // Already halted
    }

    // First enter skeleton mode if not already
    if (!this.skeletonMode) {
      await this.enterSkeletonMode('Pre-halt skeleton entry');
    }

    this.halted = true;

    await this.wormStore.emit(
      WORMEventType.HALT_ENTER,
      {
        eventType: WORMEventType.HALT_ENTER,
        message: reason,
      } as GenericPayload,
      GovernanceTier.TIER_III
    );
  }

  /**
   * Exit HALT state.
   */
  async resume(reason: string): Promise<void> {
    if (!this.halted) {
      return; // Not halted
    }

    this.halted = false;

    await this.wormStore.emit(
      WORMEventType.HALT_EXIT,
      {
        eventType: WORMEventType.HALT_EXIT,
        message: reason,
      } as GenericPayload,
      GovernanceTier.TIER_III
    );

    // Optionally exit skeleton mode too
    if (this.skeletonMode) {
      await this.exitSkeletonMode('Post-halt recovery');
    }
  }

  // ==========================================================================
  // EMERGENCY HANDLING
  // ==========================================================================

  /**
   * Raise an emergency event.
   */
  async raiseEmergency(params: {
    severity: EmergencySeverity;
    source: SubsystemClass;
    description: string;
  }): Promise<EmergencyEvent> {
    const id = generateId('emergency');
    const now = createEpochMs(Date.now());

    const event: EmergencyEvent = {
      id,
      severity: params.severity,
      source: params.source,
      description: params.description,
      timestamp: now,
      acknowledged: false,
    };

    this.activeEmergencies.set(id, event);

    // Log to WORM
    await this.wormStore.emit(
      WORMEventType.EMERGENCY_ESCALATION,
      {
        eventType: WORMEventType.EMERGENCY_ESCALATION,
        message: params.description,
        data: {
          emergencyId: id,
          severity: params.severity,
          source: params.source,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );

    // Auto-respond based on severity
    await this.respondToSeverity(params.severity, params.description);

    return event;
  }

  /**
   * Respond to emergency based on severity.
   */
  private async respondToSeverity(
    severity: EmergencySeverity,
    reason: string
  ): Promise<void> {
    switch (severity) {
      case EmergencySeverity.WARNING:
        // Just log, no action
        break;

      case EmergencySeverity.ALERT:
        // Increase monitoring (placeholder)
        break;

      case EmergencySeverity.CRITICAL:
        // Enter skeleton mode
        await this.enterSkeletonMode(reason);
        break;

      case EmergencySeverity.HALT:
        // Full halt
        await this.halt(reason);
        break;
    }
  }

  /**
   * Acknowledge an emergency.
   */
  async acknowledgeEmergency(id: UniqueId): Promise<boolean> {
    const event = this.activeEmergencies.get(id);
    if (!event) {
      return false;
    }

    event.acknowledged = true;
    return true;
  }

  /**
   * Resolve an emergency.
   */
  async resolveEmergency(id: UniqueId): Promise<boolean> {
    const event = this.activeEmergencies.get(id);
    if (!event) {
      return false;
    }

    event.resolvedAt = createEpochMs(Date.now());
    return true;
  }

  // ==========================================================================
  // STATUS
  // ==========================================================================

  /**
   * Get current emergency system status.
   */
  getStatus(): {
    skeletonMode: boolean;
    halted: boolean;
    skeletonDurationMs: number;
    activeEmergencies: EmergencyEvent[];
    currentHealthState: HealthState;
  } {
    const skeletonDurationMs = this.skeletonEnteredAt
      ? Date.now() - this.skeletonEnteredAt
      : 0;

    const activeEmergencies = Array.from(this.activeEmergencies.values())
      .filter(e => !e.resolvedAt);

    let currentHealthState = HealthState.HEALTHY;
    if (this.halted) {
      currentHealthState = HealthState.HALTED;
    } else if (this.skeletonMode) {
      currentHealthState = HealthState.SKELETON;
    } else if (activeEmergencies.length > 0) {
      // Determine health from worst active emergency
      const hasCritical = activeEmergencies.some(
        e => e.severity === EmergencySeverity.CRITICAL
      );
      const hasAlert = activeEmergencies.some(
        e => e.severity === EmergencySeverity.ALERT
      );
      if (hasCritical) {
        currentHealthState = HealthState.CRITICAL;
      } else if (hasAlert) {
        currentHealthState = HealthState.FEVER;
      } else {
        currentHealthState = HealthState.WATCH;
      }
    }

    return {
      skeletonMode: this.skeletonMode,
      halted: this.halted,
      skeletonDurationMs,
      activeEmergencies,
      currentHealthState,
    };
  }

  // ==========================================================================
  // ACCESSORS
  // ==========================================================================

  get isSkeletonMode(): boolean {
    return this.skeletonMode;
  }

  get isHalted(): boolean {
    return this.halted;
  }

  /**
   * Update skeleton mode configuration.
   */
  updateSkeletonConfig(config: Partial<SkeletonModeConfig>): void {
    this.skeletonConfig = { ...this.skeletonConfig, ...config };
  }
}

// ============================================================================
// FACTORY
// ============================================================================

export function createEmergencySystem(wormStore: WORMStore): EmergencySystem {
  return new EmergencySystem(wormStore);
}
