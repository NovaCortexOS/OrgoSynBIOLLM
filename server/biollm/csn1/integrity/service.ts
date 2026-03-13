/**
 * CSN-1 Node Integrity Service
 * =============================
 * 
 * The "immune system of structure" - ensures that as curvature oscillates (Stage 7),
 * the underlying geometry cannot tear, mutate, or corrupt.
 * 
 * Monitors for:
 * - Code drift (unexpected changes)
 * - Configuration drift
 * - Constitutional drift
 * - EM field drift
 * - Lorenz divergence
 */

import {
  Hash256,
  UniqueId,
  EpochMs,
  SubsystemClass,
  HealthState,
  MismatchType,
  MismatchSeverity,
  IntegrityMismatch,
  SelfRepairAction,
  isWithinSacredBoundary,
  requiresTGA1Authority,
  createEpochMs,
  HEALTH_SEVERITY,
} from '../types/primitives';
import { generateId, sha256 } from '../crypto';
import { WORMStore } from '../worm/store';
import { WORMEventType, GenericPayload } from '../worm/types';
import { GovernanceTier } from '../types/primitives';

// ============================================================================
// HEALTH CHECK RESULT
// ============================================================================

export interface HealthCheckResult {
  timestamp: EpochMs;
  healthState: HealthState;
  subsystemHealth: Record<SubsystemClass, HealthState>;
  activeMismatches: IntegrityMismatch[];
  recommendations: string[];
}

// ============================================================================
// SCAN RESULT
// ============================================================================

export interface IntegrityScanResult {
  timestamp: EpochMs;
  scannedSubsystems: SubsystemClass[];
  mismatchesFound: IntegrityMismatch[];
  durationMs: number;
}

// ============================================================================
// INTEGRITY SERVICE
// ============================================================================

export class NodeIntegrityService {
  private wormStore: WORMStore;
  private activeMismatches: Map<UniqueId, IntegrityMismatch> = new Map();
  private quarantined: Set<SubsystemClass> = new Set();
  private currentHealth: HealthState = HealthState.HEALTHY;
  private subsystemHealth: Map<SubsystemClass, HealthState> = new Map();
  private lastScanTime?: EpochMs;
  
  // Reference hashes for drift detection
  private referenceHashes: Map<string, Hash256> = new Map();

  constructor(wormStore: WORMStore) {
    this.wormStore = wormStore;
    
    // Initialize subsystem health
    for (const subsystem of Object.values(SubsystemClass)) {
      this.subsystemHealth.set(subsystem, HealthState.HEALTHY);
    }
  }

  // ==========================================================================
  // HEALTH MONITORING
  // ==========================================================================

  /**
   * Perform a health check across all subsystems.
   */
  async healthCheck(): Promise<HealthCheckResult> {
    const timestamp = createEpochMs(Date.now());
    const recommendations: string[] = [];
    
    // Collect active mismatches
    const activeMismatches = Array.from(this.activeMismatches.values())
      .filter(m => !m.resolvedAt);

    // Determine overall health based on mismatches
    let worstHealth = HealthState.HEALTHY;
    
    for (const mismatch of activeMismatches) {
      const healthImpact = this.severityToHealth(mismatch.severity);
      if (HEALTH_SEVERITY[healthImpact] > HEALTH_SEVERITY[worstHealth]) {
        worstHealth = healthImpact;
      }
    }

    // Check quarantined subsystems
    if (this.quarantined.size > 0) {
      if (HEALTH_SEVERITY[HealthState.DEGRADED] > HEALTH_SEVERITY[worstHealth]) {
        worstHealth = HealthState.DEGRADED;
      }
      recommendations.push(`${this.quarantined.size} subsystem(s) quarantined`);
    }

    // Update current health if changed
    if (worstHealth !== this.currentHealth) {
      await this.transitionHealth(worstHealth, 'health check');
    }

    return {
      timestamp,
      healthState: this.currentHealth,
      subsystemHealth: Object.fromEntries(this.subsystemHealth) as Record<SubsystemClass, HealthState>,
      activeMismatches,
      recommendations,
    };
  }

  /**
   * Convert mismatch severity to health state.
   */
  private severityToHealth(severity: MismatchSeverity): HealthState {
    switch (severity) {
      case MismatchSeverity.INFO:
      case MismatchSeverity.LOW:
        return HealthState.HEALTHY;
      case MismatchSeverity.MEDIUM:
      case MismatchSeverity.WARNING:
        return HealthState.WATCH;
      case MismatchSeverity.HIGH:
      case MismatchSeverity.ERROR:
        return HealthState.DEGRADED;
      case MismatchSeverity.CRITICAL:
        return HealthState.CRITICAL;
      default:
        return HealthState.WATCH;
    }
  }

  /**
   * Transition health state with WORM logging.
   */
  private async transitionHealth(newState: HealthState, reason: string): Promise<void> {
    const previousState = this.currentHealth;
    this.currentHealth = newState;

    await this.wormStore.emit(
      WORMEventType.HEALTH_STATE_CHANGE,
      {
        eventType: WORMEventType.HEALTH_STATE_CHANGE,
        previousState,
        newState,
        reason,
      },
      GovernanceTier.TIER_II
    );
  }

  // ==========================================================================
  // INTEGRITY SCANNING
  // ==========================================================================

  /**
   * Perform an integrity scan of specified subsystems.
   */
  async scan(subsystems: SubsystemClass[] = Object.values(SubsystemClass)): Promise<IntegrityScanResult> {
    const startTime = Date.now();
    const timestamp = createEpochMs(startTime);
    const mismatchesFound: IntegrityMismatch[] = [];

    for (const subsystem of subsystems) {
      const mismatches = await this.scanSubsystem(subsystem);
      mismatchesFound.push(...mismatches);
    }

    const durationMs = Date.now() - startTime;
    this.lastScanTime = timestamp;

    // Log the scan to WORM
    await this.wormStore.emit(
      WORMEventType.INTEGRITY_SCAN,
      {
        eventType: WORMEventType.INTEGRITY_SCAN,
        message: `Scanned ${subsystems.length} subsystems`,
        data: {
          scannedSubsystems: subsystems,
          mismatchCount: mismatchesFound.length,
          durationMs,
        },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );

    return {
      timestamp,
      scannedSubsystems: subsystems,
      mismatchesFound,
      durationMs,
    };
  }

  /**
   * Scan a single subsystem for integrity issues.
   */
  private async scanSubsystem(subsystem: SubsystemClass): Promise<IntegrityMismatch[]> {
    const mismatches: IntegrityMismatch[] = [];

    // Check for reference hash drift
    const refKey = `subsystem:${subsystem}`;
    const currentHash = await this.computeSubsystemHash(subsystem);
    const referenceHash = this.referenceHashes.get(refKey);

    if (referenceHash && currentHash !== referenceHash) {
      const mismatch = await this.recordMismatch({
        type: MismatchType.CONFIG_DRIFT,
        severity: MismatchSeverity.WARNING,
        subsystem,
        description: `Configuration drift detected in ${subsystem}`,
        expected: referenceHash,
        actual: currentHash,
      });
      mismatches.push(mismatch);
    }

    return mismatches;
  }

  /**
   * Compute a hash representing subsystem state.
   */
  private async computeSubsystemHash(subsystem: SubsystemClass): Promise<Hash256> {
    // In production, this would hash actual configuration/state
    // For now, return a placeholder based on subsystem name and time bucket
    const timeBucket = Math.floor(Date.now() / 60000); // 1-minute buckets
    return sha256(`${subsystem}:${timeBucket}`);
  }

  // ==========================================================================
  // MISMATCH MANAGEMENT
  // ==========================================================================

  /**
   * Record a new mismatch.
   */
  async recordMismatch(params: {
    type: MismatchType;
    severity: MismatchSeverity;
    subsystem: SubsystemClass;
    description: string;
    expected?: string;
    actual?: string;
  }): Promise<IntegrityMismatch> {
    const id = generateId('mismatch');
    const now = createEpochMs(Date.now());

    const mismatch: IntegrityMismatch = {
      id,
      type: params.type,
      severity: params.severity,
      subsystem: params.subsystem,
      description: params.description,
      expected: params.expected,
      actual: params.actual,
      detectedAt: now,
    };

    this.activeMismatches.set(id, mismatch);

    // Update subsystem health
    const healthImpact = this.severityToHealth(params.severity);
    const currentSubsystemHealth = this.subsystemHealth.get(params.subsystem)!;
    if (HEALTH_SEVERITY[healthImpact] > HEALTH_SEVERITY[currentSubsystemHealth]) {
      this.subsystemHealth.set(params.subsystem, healthImpact);
    }

    // Log to WORM
    await this.wormStore.emit(
      WORMEventType.MISMATCH_DETECTED,
      {
        eventType: WORMEventType.MISMATCH_DETECTED,
        message: params.description,
        data: {
          mismatchId: id,
          type: params.type,
          severity: params.severity,
          subsystem: params.subsystem,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );

    return mismatch;
  }

  /**
   * Resolve a mismatch.
   */
  async resolveMismatch(id: UniqueId, resolution: string): Promise<boolean> {
    const mismatch = this.activeMismatches.get(id);
    if (!mismatch) {
      return false;
    }

    mismatch.resolvedAt = createEpochMs(Date.now());
    mismatch.resolution = resolution;

    // Recalculate subsystem health
    await this.recalculateSubsystemHealth(mismatch.subsystem);

    // Log to WORM
    await this.wormStore.emit(
      WORMEventType.MISMATCH_RESOLVED,
      {
        eventType: WORMEventType.MISMATCH_RESOLVED,
        message: resolution,
        data: {
          mismatchId: id,
          type: mismatch.type,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );

    return true;
  }

  /**
   * Recalculate health for a subsystem based on active mismatches.
   */
  private async recalculateSubsystemHealth(subsystem: SubsystemClass): Promise<void> {
    const activeMismatches = Array.from(this.activeMismatches.values())
      .filter(m => m.subsystem === subsystem && !m.resolvedAt);

    let worstHealth = HealthState.HEALTHY;
    for (const mismatch of activeMismatches) {
      const healthImpact = this.severityToHealth(mismatch.severity);
      if (HEALTH_SEVERITY[healthImpact] > HEALTH_SEVERITY[worstHealth]) {
        worstHealth = healthImpact;
      }
    }

    this.subsystemHealth.set(subsystem, worstHealth);
  }

  // ==========================================================================
  // QUARANTINE
  // ==========================================================================

  /**
   * Quarantine a subsystem (disable it temporarily).
   */
  async quarantine(subsystem: SubsystemClass, reason: string): Promise<void> {
    this.quarantined.add(subsystem);
    this.subsystemHealth.set(subsystem, HealthState.SKELETON);

    await this.wormStore.emit(
      WORMEventType.SELF_REPAIR_INITIATED,
      {
        eventType: WORMEventType.SELF_REPAIR_INITIATED,
        action: 'QUARANTINE',
        subsystem,
        message: reason,
      },
      GovernanceTier.TIER_II
    );
  }

  /**
   * Release a subsystem from quarantine.
   */
  async releaseQuarantine(subsystem: SubsystemClass): Promise<void> {
    this.quarantined.delete(subsystem);
    await this.recalculateSubsystemHealth(subsystem);

    await this.wormStore.emit(
      WORMEventType.SELF_REPAIR_COMPLETED,
      {
        eventType: WORMEventType.SELF_REPAIR_COMPLETED,
        action: 'RELEASE_QUARANTINE',
        subsystem,
        result: 'Quarantine released',
      },
      GovernanceTier.TIER_II
    );
  }

  /**
   * Check if a subsystem is quarantined.
   */
  isQuarantined(subsystem: SubsystemClass): boolean {
    return this.quarantined.has(subsystem);
  }

  // ==========================================================================
  // SELF-REPAIR
  // ==========================================================================

  /**
   * Attempt self-repair for a mismatch.
   * Only actions within sacred boundary are allowed.
   */
  async attemptSelfRepair(
    mismatch: IntegrityMismatch,
    action: SelfRepairAction
  ): Promise<{ success: boolean; error?: string }> {
    // Verify action is within sacred boundary
    if (!isWithinSacredBoundary(action)) {
      return { 
        success: false, 
        error: `Action ${action} requires TGA1 authority` 
      };
    }

    // Log repair attempt
    await this.wormStore.emit(
      WORMEventType.SELF_REPAIR_INITIATED,
      {
        eventType: WORMEventType.SELF_REPAIR_INITIATED,
        action,
        subsystem: mismatch.subsystem,
        message: `Attempting ${action} for ${mismatch.type}`,
      },
      GovernanceTier.TIER_II
    );

    try {
      // Execute repair action
      await this.executeRepairAction(action, mismatch);

      // Mark mismatch as resolved
      await this.resolveMismatch(mismatch.id, `Self-repaired via ${action}`);

      // Log success
      await this.wormStore.emit(
        WORMEventType.SELF_REPAIR_COMPLETED,
        {
          eventType: WORMEventType.SELF_REPAIR_COMPLETED,
          action,
          subsystem: mismatch.subsystem,
          result: 'Repair successful',
        },
        GovernanceTier.TIER_II
      );

      return { success: true };
    } catch (error) {
      // Log failure
      await this.wormStore.emit(
        WORMEventType.SELF_REPAIR_FAILED,
        {
          eventType: WORMEventType.SELF_REPAIR_FAILED,
          action,
          subsystem: mismatch.subsystem,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        GovernanceTier.TIER_II
      );

      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Execute a specific repair action.
   */
  private async executeRepairAction(
    action: SelfRepairAction,
    mismatch: IntegrityMismatch
  ): Promise<void> {
    switch (action) {
      case 'RESET_STATE':
        // Reset subsystem state to defaults
        this.subsystemHealth.set(mismatch.subsystem, HealthState.HEALTHY);
        break;

      case 'CLEAR_CACHE':
        // Clear any cached state (placeholder)
        break;

      case 'RELOAD_CONFIG':
        // Reload configuration from disk (placeholder)
        break;

      case 'ENTER_SAFE_MODE':
        // Quarantine the affected subsystem
        await this.quarantine(mismatch.subsystem, `Safe mode due to ${mismatch.type}`);
        break;

      case 'DAMP_EM_COUPLING':
        // Reduce EM coupling (placeholder for EM integration)
        break;

      case 'FORCE_CONSOLIDATE':
        // Force consolidation mode (placeholder for EM integration)
        break;

      default:
        // LOG_ANOMALY, EMIT_RECEIPT, REQUEST_ESCALATION are no-ops here
        break;
    }
  }

  // ==========================================================================
  // REFERENCE MANAGEMENT
  // ==========================================================================

  /**
   * Set a reference hash for drift detection.
   */
  setReferenceHash(key: string, hash: Hash256): void {
    this.referenceHashes.set(key, hash);
  }

  /**
   * Get a reference hash.
   */
  getReferenceHash(key: string): Hash256 | undefined {
    return this.referenceHashes.get(key);
  }

  // ==========================================================================
  // ACCESSORS
  // ==========================================================================

  get health(): HealthState {
    return this.currentHealth;
  }

  get lastScan(): EpochMs | undefined {
    return this.lastScanTime;
  }

  getActiveMismatches(): IntegrityMismatch[] {
    return Array.from(this.activeMismatches.values())
      .filter(m => !m.resolvedAt);
  }

  getQuarantinedSubsystems(): SubsystemClass[] {
    return Array.from(this.quarantined);
  }
}

// ============================================================================
// FACTORY
// ============================================================================

export function createIntegrityService(wormStore: WORMStore): NodeIntegrityService {
  return new NodeIntegrityService(wormStore);
}
