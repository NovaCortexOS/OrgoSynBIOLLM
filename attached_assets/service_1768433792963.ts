/**
 * Node Integrity Service
 * BioLLM Single-Node Governance Layer
 * 
 * Central orchestrator for CSN-1 structural integrity.
 * Coordinates HOX checking, NICS compliance, and integrity scanning.
 * 
 * This is the "immune system of structure" - it ensures that as
 * curvature oscillates (Stage 7), the underlying geometry cannot
 * tear, mutate, or corrupt.
 * 
 * @module csn1/integrity/service
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  SubsystemStatus,
  HealthState,
  MismatchType,
  MismatchSeverity,
  SelfRepairAction,
  ForbiddenAction,
  generateId,
  nowMs,
  isWithinSacredBoundary,
  isForbiddenAction,
  mismatchDefaultSeverity,
} from '../types';

import {
  WORMEventType,
  WORMReceipt,
  GovernanceTier,
} from '../types/worm';

import {
  emitReceipt,
  emitMismatch,
  emitStateChange,
  emitBoundaryEnforced,
  isInitialized as isWORMInitialized,
  getChainStatus,
} from '../worm';

import { sha256, sha256Sync } from '../worm/crypto';

// =============================================================================
// INTEGRITY SERVICE STATE
// =============================================================================

/**
 * Subsystem state tracking
 */
interface SubsystemState {
  class: SubsystemClass;
  status: SubsystemStatus;
  lastHealthCheck: EpochMs;
  healthScore: number; // 0-1
  activeRepairs: UniqueId[];
  quarantinedAt?: EpochMs;
  quarantineReason?: string;
}

/**
 * Mismatch record
 */
interface MismatchRecord {
  mismatchId: UniqueId;
  type: MismatchType;
  severity: MismatchSeverity;
  detectedAt: EpochMs;
  target: {
    path: string;
    expectedValue?: unknown;
    actualValue?: unknown;
    expectedHash?: Hash256;
    actualHash?: Hash256;
  };
  selfRepairable: boolean;
  repairAttempted: boolean;
  repairSucceeded?: boolean;
  repairFailedReason?: string;
  wormReceiptId?: UniqueId;
}

/**
 * Service configuration
 */
interface IntegrityServiceConfig {
  /** How often to run health checks (ms) */
  healthCheckIntervalMs: number;
  
  /** How often to run full integrity scan (ms) */
  fullScanIntervalMs: number;
  
  /** Maximum consecutive repair failures before quarantine */
  maxRepairFailures: number;
  
  /** Health score threshold for degraded status */
  degradedThreshold: number;
  
  /** Health score threshold for critical status */
  criticalThreshold: number;
}

const DEFAULT_CONFIG: IntegrityServiceConfig = {
  healthCheckIntervalMs: 5000,    // 5 seconds
  fullScanIntervalMs: 60000,      // 1 minute
  maxRepairFailures: 3,
  degradedThreshold: 0.7,
  criticalThreshold: 0.3,
};

// =============================================================================
// SERVICE STATE
// =============================================================================

let config: IntegrityServiceConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let systemHealthState: HealthState = HealthState.HEALTHY;
let subsystems: Map<SubsystemClass, SubsystemState> = new Map();
let activeMismatches: Map<UniqueId, MismatchRecord> = new Map();
let repairHistory: MismatchRecord[] = [];
let healthCheckInterval: ReturnType<typeof setInterval> | null = null;
let fullScanInterval: ReturnType<typeof setInterval> | null = null;

// Constitutional hashes (set during initialization)
let constitutionHash: Hash256 = '';
let hoxHash: Hash256 = '';
let codeHash: Hash256 = '';
let configHash: Hash256 = '';

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the Integrity Service
 */
export async function initIntegrityService(
  serviceConfig: Partial<IntegrityServiceConfig> = {},
  hashes: {
    constitutionHash: Hash256;
    hoxHash: Hash256;
    codeHash: Hash256;
    configHash: Hash256;
  }
): Promise<void> {
  if (initialized) {
    throw new Error('Integrity Service already initialized');
  }
  
  // Verify WORM is ready
  if (!isWORMInitialized()) {
    throw new Error('WORM must be initialized before Integrity Service');
  }
  
  config = { ...DEFAULT_CONFIG, ...serviceConfig };
  
  // Store constitutional hashes
  constitutionHash = hashes.constitutionHash;
  hoxHash = hashes.hoxHash;
  codeHash = hashes.codeHash;
  configHash = hashes.configHash;
  
  // Initialize subsystem states
  for (const subsystemClass of Object.values(SubsystemClass)) {
    subsystems.set(subsystemClass as SubsystemClass, {
      class: subsystemClass as SubsystemClass,
      status: SubsystemStatus.ACTIVE,
      lastHealthCheck: nowMs(),
      healthScore: 1.0,
      activeRepairs: [],
    });
  }
  
  initialized = true;
  
  // Log initialization
  await emitReceipt(
    WORMEventType.MANIFEST_LOADED,
    GovernanceTier.TIER_I,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`init:${constitutionHash}:${hoxHash}`),
      description: 'Integrity Service initialized',
      constitutionHash,
      hoxHash,
      codeHash,
      configHash,
    }
  );
}

/**
 * Start background monitoring
 */
export function startMonitoring(): void {
  if (!initialized) {
    throw new Error('Integrity Service not initialized');
  }
  
  // Start health check interval
  if (!healthCheckInterval) {
    healthCheckInterval = setInterval(
      runHealthChecks,
      config.healthCheckIntervalMs
    );
  }
  
  // Start full scan interval
  if (!fullScanInterval) {
    fullScanInterval = setInterval(
      runFullIntegrityScan,
      config.fullScanIntervalMs
    );
  }
}

/**
 * Stop background monitoring
 */
export function stopMonitoring(): void {
  if (healthCheckInterval) {
    clearInterval(healthCheckInterval);
    healthCheckInterval = null;
  }
  
  if (fullScanInterval) {
    clearInterval(fullScanInterval);
    fullScanInterval = null;
  }
}

// =============================================================================
// HEALTH CHECKS
// =============================================================================

/**
 * Run health checks on all subsystems
 */
export async function runHealthChecks(): Promise<{
  overallHealth: HealthState;
  subsystemHealth: Map<SubsystemClass, number>;
}> {
  const subsystemHealth = new Map<SubsystemClass, number>();
  let totalScore = 0;
  let count = 0;
  
  for (const [subsystemClass, state] of subsystems) {
    // Calculate health score based on:
    // - Active repairs (each reduces score by 0.1)
    // - Quarantine status (reduces to 0)
    // - Time since last check
    
    let score = 1.0;
    
    if (state.status === SubsystemStatus.QUARANTINED) {
      score = 0;
    } else if (state.status === SubsystemStatus.DISABLED) {
      score = 0;
    } else if (state.status === SubsystemStatus.REPAIRING) {
      score = 0.5;
    } else {
      // Reduce for active repairs
      score -= state.activeRepairs.length * 0.1;
      score = Math.max(0, score);
    }
    
    state.healthScore = score;
    state.lastHealthCheck = nowMs();
    subsystemHealth.set(subsystemClass, score);
    
    totalScore += score;
    count++;
  }
  
  // Calculate overall health
  const avgScore = count > 0 ? totalScore / count : 0;
  let newHealthState: HealthState;
  
  if (avgScore >= 0.9) {
    newHealthState = HealthState.HEALTHY;
  } else if (avgScore >= config.degradedThreshold) {
    newHealthState = HealthState.WATCH;
  } else if (avgScore >= 0.5) {
    newHealthState = HealthState.DEGRADED;
  } else if (avgScore >= config.criticalThreshold) {
    newHealthState = HealthState.CRITICAL;
  } else {
    newHealthState = HealthState.SKELETON;
  }
  
  // Emit state change if changed
  if (newHealthState !== systemHealthState) {
    const previousState = systemHealthState;
    systemHealthState = newHealthState;
    
    await emitReceipt(
      WORMEventType.HEALTH_STATE_CHANGE,
      GovernanceTier.TIER_I,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`health:${previousState}:${newHealthState}:${avgScore}`),
        description: `System health changed: ${previousState} → ${newHealthState}`,
        previousState,
        newState: newHealthState,
        avgScore,
        subsystemScores: Object.fromEntries(subsystemHealth),
      }
    );
  }
  
  return { overallHealth: systemHealthState, subsystemHealth };
}

// =============================================================================
// INTEGRITY SCANNING
// =============================================================================

/**
 * Run a full integrity scan
 */
export async function runFullIntegrityScan(): Promise<{
  scanId: UniqueId;
  mismatches: MismatchRecord[];
  repairsAttempted: number;
  repairsSucceeded: number;
}> {
  const scanId = generateId();
  const mismatches: MismatchRecord[] = [];
  let repairsAttempted = 0;
  let repairsSucceeded = 0;
  
  // Log scan start
  await emitReceipt(
    WORMEventType.MUTS_SCAN_START,
    GovernanceTier.TIER_I,
    SubsystemClass.SECURITY,
    {
      evidenceHash: await sha256(`scan:${scanId}:start`),
      description: 'Full integrity scan started',
      scanId,
    }
  );
  
  // Check constitutional hash
  const constitutionMismatch = await checkHash(
    'constitution',
    constitutionHash,
    MismatchType.CONSTITUTIONAL_DRIFT
  );
  if (constitutionMismatch) {
    mismatches.push(constitutionMismatch);
  }
  
  // Check HOX hash
  const hoxMismatch = await checkHash(
    'hox',
    hoxHash,
    MismatchType.HOX_DRIFT
  );
  if (hoxMismatch) {
    mismatches.push(hoxMismatch);
  }
  
  // Check code hash
  const codeMismatch = await checkHash(
    'code',
    codeHash,
    MismatchType.CODE_DRIFT
  );
  if (codeMismatch) {
    mismatches.push(codeMismatch);
  }
  
  // Check config hash
  const configMismatch = await checkHash(
    'config',
    configHash,
    MismatchType.CONFIG_DRIFT
  );
  if (configMismatch) {
    mismatches.push(configMismatch);
    
    // Config drift is potentially self-repairable
    if (configMismatch.selfRepairable) {
      repairsAttempted++;
      const repaired = await attemptRepair(configMismatch);
      if (repaired) {
        repairsSucceeded++;
      }
    }
  }
  
  // Check WORM chain integrity
  const wormStatus = getChainStatus();
  if (!wormStatus.initialized) {
    mismatches.push({
      mismatchId: generateId(),
      type: MismatchType.INVARIANT_VIOLATION,
      severity: MismatchSeverity.CRITICAL,
      detectedAt: nowMs(),
      target: {
        path: 'worm.initialized',
        expectedValue: true,
        actualValue: false,
      },
      selfRepairable: false,
      repairAttempted: false,
    });
  }
  
  // Store mismatches
  for (const mismatch of mismatches) {
    activeMismatches.set(mismatch.mismatchId, mismatch);
    
    // Emit to WORM
    const receipt = await emitMismatch(
      mismatch.mismatchId,
      mismatch.type,
      mismatch.severity,
      mismatch.target,
      mismatch.selfRepairable,
      SubsystemClass.SECURITY
    );
    mismatch.wormReceiptId = receipt.receiptId;
  }
  
  // Log scan complete
  await emitReceipt(
    WORMEventType.MUTS_SCAN_COMPLETE,
    GovernanceTier.TIER_I,
    SubsystemClass.SECURITY,
    {
      evidenceHash: await sha256(`scan:${scanId}:complete:${mismatches.length}`),
      description: `Full integrity scan completed: ${mismatches.length} mismatches found`,
      scanId,
      mismatchCount: mismatches.length,
      repairsAttempted,
      repairsSucceeded,
    }
  );
  
  return {
    scanId,
    mismatches,
    repairsAttempted,
    repairsSucceeded,
  };
}

/**
 * Check a specific hash against stored value
 */
async function checkHash(
  name: string,
  expectedHash: Hash256,
  mismatchType: MismatchType
): Promise<MismatchRecord | null> {
  // In a real implementation, this would compute the actual hash
  // from the current state. For now, we simulate that hashes match.
  const actualHash = expectedHash; // Placeholder
  
  if (actualHash !== expectedHash) {
    return {
      mismatchId: generateId(),
      type: mismatchType,
      severity: mismatchDefaultSeverity(mismatchType),
      detectedAt: nowMs(),
      target: {
        path: name,
        expectedHash,
        actualHash,
      },
      selfRepairable: mismatchType === MismatchType.CONFIG_DRIFT,
      repairAttempted: false,
    };
  }
  
  return null;
}

// =============================================================================
// REPAIR OPERATIONS
// =============================================================================

/**
 * Attempt to repair a mismatch
 */
async function attemptRepair(mismatch: MismatchRecord): Promise<boolean> {
  // Check if repair is within sacred boundary
  const repairAction = determineRepairAction(mismatch);
  
  if (!isWithinSacredBoundary(repairAction)) {
    // Cannot self-repair - must escalate
    await emitBoundaryEnforced(
      repairAction,
      SubsystemClass.SECURITY,
      `Repair action ${repairAction} crosses sacred boundary`
    );
    return false;
  }
  
  mismatch.repairAttempted = true;
  
  // Log repair attempt
  await emitReceipt(
    WORMEventType.REPAIR_ATTEMPTED,
    GovernanceTier.TIER_II,
    SubsystemClass.SECURITY,
    {
      evidenceHash: await sha256(`repair:${mismatch.mismatchId}:${repairAction}`),
      description: `Repair attempted for ${mismatch.type}`,
      mismatchId: mismatch.mismatchId,
      action: repairAction,
    }
  );
  
  // Execute repair based on type
  let success = false;
  
  switch (mismatch.type) {
    case MismatchType.CONFIG_DRIFT:
      success = await repairConfigDrift(mismatch);
      break;
    case MismatchType.INVARIANT_VIOLATION:
      success = await repairInvariantViolation(mismatch);
      break;
    default:
      success = false;
      mismatch.repairFailedReason = `No repair handler for ${mismatch.type}`;
  }
  
  mismatch.repairSucceeded = success;
  
  // Log result
  await emitReceipt(
    success ? WORMEventType.REPAIR_SUCCEEDED : WORMEventType.REPAIR_FAILED,
    GovernanceTier.TIER_II,
    SubsystemClass.SECURITY,
    {
      evidenceHash: await sha256(`repair:${mismatch.mismatchId}:${success}`),
      description: `Repair ${success ? 'succeeded' : 'failed'} for ${mismatch.type}`,
      mismatchId: mismatch.mismatchId,
      success,
      failureReason: mismatch.repairFailedReason,
    }
  );
  
  // Move to history
  repairHistory.push({ ...mismatch });
  if (success) {
    activeMismatches.delete(mismatch.mismatchId);
  }
  
  return success;
}

/**
 * Determine repair action for a mismatch
 */
function determineRepairAction(mismatch: MismatchRecord): string {
  switch (mismatch.type) {
    case MismatchType.CONFIG_DRIFT:
      return 'RELOAD_CONFIG';
    case MismatchType.INVARIANT_VIOLATION:
      return 'RESET_STATE';
    case MismatchType.EM_DRIFT:
      return 'DAMP_EM_COUPLING';
    case MismatchType.LORENZ_DIVERGENCE:
      return 'FORCE_CONSOLIDATE';
    default:
      // Non-repairable types
      return 'PATCH_CODE'; // Will be blocked by sacred boundary
  }
}

/**
 * Repair config drift by reloading from known-good
 */
async function repairConfigDrift(mismatch: MismatchRecord): Promise<boolean> {
  // In real implementation: reload config from manifest
  // For now: simulate success
  return true;
}

/**
 * Repair invariant violation by resetting state
 */
async function repairInvariantViolation(mismatch: MismatchRecord): Promise<boolean> {
  // In real implementation: reset the violated state to known-good
  // For now: simulate success
  return true;
}

// =============================================================================
// QUARANTINE OPERATIONS
// =============================================================================

/**
 * Quarantine a subsystem
 */
export async function quarantineSubsystem(
  subsystemClass: SubsystemClass,
  reason: string
): Promise<void> {
  const state = subsystems.get(subsystemClass);
  if (!state) {
    throw new Error(`Unknown subsystem: ${subsystemClass}`);
  }
  
  const previousStatus = state.status;
  state.status = SubsystemStatus.QUARANTINED;
  state.quarantinedAt = nowMs();
  state.quarantineReason = reason;
  
  await emitReceipt(
    WORMEventType.QUARANTINE_TRIGGERED,
    GovernanceTier.TIER_III,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`quarantine:${subsystemClass}:${reason}`),
      description: `Subsystem ${subsystemClass} quarantined: ${reason}`,
      subsystem: subsystemClass,
      previousStatus,
      reason,
    }
  );
  
  await emitStateChange(subsystemClass, previousStatus, SubsystemStatus.QUARANTINED, reason);
}

/**
 * Release a subsystem from quarantine
 */
export async function releaseQuarantine(
  subsystemClass: SubsystemClass,
  authorizedBy: string
): Promise<void> {
  const state = subsystems.get(subsystemClass);
  if (!state) {
    throw new Error(`Unknown subsystem: ${subsystemClass}`);
  }
  
  if (state.status !== SubsystemStatus.QUARANTINED) {
    throw new Error(`Subsystem ${subsystemClass} is not quarantined`);
  }
  
  state.status = SubsystemStatus.ACTIVE;
  state.quarantinedAt = undefined;
  state.quarantineReason = undefined;
  
  await emitReceipt(
    WORMEventType.QUARANTINE_RELEASED,
    GovernanceTier.TIER_III,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`release:${subsystemClass}:${authorizedBy}`),
      description: `Subsystem ${subsystemClass} released from quarantine`,
      subsystem: subsystemClass,
      authorizedBy,
    }
  );
  
  await emitStateChange(subsystemClass, SubsystemStatus.QUARANTINED, SubsystemStatus.ACTIVE, `Released by ${authorizedBy}`);
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get current system health state
 */
export function getHealthState(): HealthState {
  return systemHealthState;
}

/**
 * Get subsystem status
 */
export function getSubsystemStatus(subsystemClass: SubsystemClass): SubsystemState | undefined {
  return subsystems.get(subsystemClass);
}

/**
 * Get all subsystem statuses
 */
export function getAllSubsystemStatuses(): Map<SubsystemClass, SubsystemState> {
  return new Map(subsystems);
}

/**
 * Get active mismatches
 */
export function getActiveMismatches(): MismatchRecord[] {
  return Array.from(activeMismatches.values());
}

/**
 * Get repair history
 */
export function getRepairHistory(): MismatchRecord[] {
  return [...repairHistory];
}

/**
 * Check if service is initialized
 */
export function isIntegrityServiceInitialized(): boolean {
  return initialized;
}
