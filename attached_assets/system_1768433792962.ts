/**
 * Emergency System
 * BioLLM Single-Node Governance Layer
 * 
 * Handles emergency states: HALT, SKELETON mode, and controlled shutdown.
 * 
 * In a single-node system, there is no external TGA1 to escalate to.
 * Instead, the system must be capable of:
 * 1. Entering a minimal safe operation mode (SKELETON)
 * 2. Halting all non-essential operations
 * 3. Awaiting human intervention
 * 
 * @module csn1/emergency/system
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  SubsystemStatus,
  HealthState,
  generateId,
  nowMs,
} from '../types';

import {
  WORMEventType,
  GovernanceTier,
} from '../types/worm';

import {
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../worm';

import { sha256 } from '../worm/crypto';

// =============================================================================
// EMERGENCY STATE
// =============================================================================

/**
 * Emergency severity levels
 */
export enum EmergencySeverity {
  /** Warning - log and continue */
  WARNING = 'WARNING',
  
  /** Alert - increase monitoring */
  ALERT = 'ALERT',
  
  /** Critical - reduce operations */
  CRITICAL = 'CRITICAL',
  
  /** Halt - stop all non-essential operations */
  HALT = 'HALT',
}

/**
 * Emergency event record
 */
export interface EmergencyEvent {
  eventId: UniqueId;
  severity: EmergencySeverity;
  triggeredAt: EpochMs;
  triggeredBy: SubsystemClass;
  reason: string;
  evidenceHash: Hash256;
  acknowledged: boolean;
  acknowledgedAt?: EpochMs;
  acknowledgedBy?: string;
  resolved: boolean;
  resolvedAt?: EpochMs;
  resolvedBy?: string;
}

/**
 * Skeleton mode configuration
 */
export interface SkeletonModeConfig {
  /** Operations allowed in skeleton mode */
  allowedOperations: string[];
  
  /** Message to return for disallowed operations */
  rejectionMessage: string;
  
  /** Whether to allow external LLM advisory */
  allowExternalAdvisory: boolean;
  
  /** Maximum time in skeleton mode before forced shutdown */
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
  maxDurationMs: 24 * 60 * 60 * 1000, // 24 hours
};

// =============================================================================
// STATE
// =============================================================================

let emergencyActive = false;
let currentSeverity: EmergencySeverity = EmergencySeverity.WARNING;
let skeletonModeActive = false;
let skeletonModeEnteredAt: EpochMs | null = null;
let skeletonConfig: SkeletonModeConfig = { ...DEFAULT_SKELETON_CONFIG };
let haltActive = false;
let haltEnteredAt: EpochMs | null = null;
let emergencyEvents: EmergencyEvent[] = [];
let shutdownInitiated = false;

// Callback for skeleton mode operation checking
let operationChecker: ((operation: string) => boolean) | null = null;

// =============================================================================
// EMERGENCY TRIGGERS
// =============================================================================

/**
 * Trigger an emergency event
 */
export async function triggerEmergency(
  severity: EmergencySeverity,
  triggeredBy: SubsystemClass,
  reason: string,
  evidence?: unknown
): Promise<EmergencyEvent> {
  const eventId = generateId();
  const evidenceHash = await sha256(JSON.stringify({
    eventId,
    severity,
    reason,
    evidence,
  }));
  
  const event: EmergencyEvent = {
    eventId,
    severity,
    triggeredAt: nowMs(),
    triggeredBy,
    reason,
    evidenceHash,
    acknowledged: false,
    resolved: false,
  };
  
  emergencyEvents.push(event);
  emergencyActive = true;
  
  if (severity === EmergencySeverity.CRITICAL || severity === EmergencySeverity.HALT) {
    currentSeverity = severity;
  }
  
  // Log to WORM
  if (isWORMInitialized()) {
    await emitReceipt(
      severity === EmergencySeverity.HALT 
        ? WORMEventType.HALT_INITIATED 
        : WORMEventType.HEALTH_STATE_CHANGE,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash,
        description: `Emergency triggered: ${severity} - ${reason}`,
        eventId,
        severity,
        triggeredBy,
        reason,
      }
    );
  }
  
  // Auto-escalate based on severity
  if (severity === EmergencySeverity.HALT) {
    await enterHaltMode(reason, triggeredBy);
  } else if (severity === EmergencySeverity.CRITICAL) {
    await enterSkeletonMode(reason);
  }
  
  return event;
}

/**
 * Acknowledge an emergency event
 */
export async function acknowledgeEmergency(
  eventId: UniqueId,
  acknowledgedBy: string
): Promise<boolean> {
  const event = emergencyEvents.find(e => e.eventId === eventId);
  if (!event) {
    return false;
  }
  
  event.acknowledged = true;
  event.acknowledgedAt = nowMs();
  event.acknowledgedBy = acknowledgedBy;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.ESCALATION_ACKNOWLEDGED,
      GovernanceTier.TIER_II,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`ack:${eventId}:${acknowledgedBy}`),
        description: `Emergency acknowledged by ${acknowledgedBy}`,
        eventId,
        acknowledgedBy,
      }
    );
  }
  
  return true;
}

/**
 * Resolve an emergency event
 */
export async function resolveEmergency(
  eventId: UniqueId,
  resolvedBy: string,
  resolution: string
): Promise<boolean> {
  const event = emergencyEvents.find(e => e.eventId === eventId);
  if (!event) {
    return false;
  }
  
  if (!event.acknowledged) {
    return false; // Must be acknowledged first
  }
  
  event.resolved = true;
  event.resolvedAt = nowMs();
  event.resolvedBy = resolvedBy;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.ESCALATION_RESOLVED,
      GovernanceTier.TIER_II,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`resolve:${eventId}:${resolvedBy}:${resolution}`),
        description: `Emergency resolved: ${resolution}`,
        eventId,
        resolvedBy,
        resolution,
      }
    );
  }
  
  // Check if all emergencies resolved
  const unresolvedEvents = emergencyEvents.filter(e => !e.resolved);
  if (unresolvedEvents.length === 0) {
    emergencyActive = false;
    currentSeverity = EmergencySeverity.WARNING;
  } else {
    // Set severity to highest unresolved
    currentSeverity = unresolvedEvents.reduce(
      (max, e) => severityRank(e.severity) > severityRank(max) ? e.severity : max,
      EmergencySeverity.WARNING
    );
  }
  
  return true;
}

// =============================================================================
// HALT MODE
// =============================================================================

/**
 * Enter HALT mode - stop all non-essential operations
 */
export async function enterHaltMode(
  reason: string,
  triggeredBy: SubsystemClass
): Promise<void> {
  if (haltActive) {
    return; // Already in halt
  }
  
  haltActive = true;
  haltEnteredAt = nowMs();
  
  // Also enter skeleton mode
  if (!skeletonModeActive) {
    await enterSkeletonMode(reason);
  }
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.HALT_INITIATED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`halt:${reason}:${triggeredBy}`),
        description: `HALT mode entered: ${reason}`,
        reason,
        triggeredBy,
        timestamp: haltEnteredAt,
      }
    );
  }
}

/**
 * Exit HALT mode - requires TGA1 authorization
 */
export async function exitHaltMode(
  authorizedBy: string,
  authorization: string
): Promise<boolean> {
  if (!haltActive) {
    return false;
  }
  
  // In production, verify TGA1 signature here
  
  haltActive = false;
  const haltDurationMs = haltEnteredAt ? nowMs() - haltEnteredAt : 0;
  haltEnteredAt = null;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.HALT_RELEASED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`halt-exit:${authorizedBy}:${authorization}`),
        description: `HALT mode exited by ${authorizedBy}`,
        authorizedBy,
        haltDurationMs,
      }
    );
  }
  
  return true;
}

/**
 * Check if system is in HALT mode
 */
export function isHaltActive(): boolean {
  return haltActive;
}

// =============================================================================
// SKELETON MODE
// =============================================================================

/**
 * Enter SKELETON mode - minimal safe operations only
 */
export async function enterSkeletonMode(
  reason: string,
  config: Partial<SkeletonModeConfig> = {}
): Promise<void> {
  if (skeletonModeActive) {
    return; // Already in skeleton mode
  }
  
  skeletonModeActive = true;
  skeletonModeEnteredAt = nowMs();
  skeletonConfig = { ...DEFAULT_SKELETON_CONFIG, ...config };
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SKELETON_ENTERED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`skeleton:${reason}`),
        description: `SKELETON mode entered: ${reason}`,
        reason,
        allowedOperations: skeletonConfig.allowedOperations,
      }
    );
  }
  
  // Set up timeout for maximum skeleton duration
  setTimeout(async () => {
    if (skeletonModeActive && skeletonModeEnteredAt) {
      const duration = nowMs() - skeletonModeEnteredAt;
      if (duration >= skeletonConfig.maxDurationMs) {
        await initiateShutdown('Skeleton mode maximum duration exceeded');
      }
    }
  }, skeletonConfig.maxDurationMs);
}

/**
 * Exit SKELETON mode - requires authorization
 */
export async function exitSkeletonMode(
  authorizedBy: string
): Promise<boolean> {
  if (!skeletonModeActive) {
    return false;
  }
  
  // Cannot exit skeleton if still in halt
  if (haltActive) {
    return false;
  }
  
  skeletonModeActive = false;
  const skeletonDurationMs = skeletonModeEnteredAt ? nowMs() - skeletonModeEnteredAt : 0;
  skeletonModeEnteredAt = null;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SKELETON_EXITED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`skeleton-exit:${authorizedBy}`),
        description: `SKELETON mode exited by ${authorizedBy}`,
        authorizedBy,
        skeletonDurationMs,
      }
    );
  }
  
  return true;
}

/**
 * Check if system is in SKELETON mode
 */
export function isSkeletonModeActive(): boolean {
  return skeletonModeActive;
}

/**
 * Check if an operation is allowed in current mode
 */
export function isOperationAllowed(operation: string): boolean {
  if (!skeletonModeActive) {
    return true; // Normal mode - all operations allowed
  }
  
  // Custom checker takes precedence
  if (operationChecker) {
    return operationChecker(operation);
  }
  
  // Check against allowed list
  return skeletonConfig.allowedOperations.includes(operation);
}

/**
 * Get the rejection message for disallowed operations
 */
export function getSkeletonRejectionMessage(): string {
  return skeletonConfig.rejectionMessage;
}

/**
 * Set custom operation checker for skeleton mode
 */
export function setOperationChecker(
  checker: (operation: string) => boolean
): void {
  operationChecker = checker;
}

// =============================================================================
// SHUTDOWN
// =============================================================================

/**
 * Initiate controlled shutdown
 */
export async function initiateShutdown(reason: string): Promise<void> {
  if (shutdownInitiated) {
    return;
  }
  
  shutdownInitiated = true;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.HALT_INITIATED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`shutdown:${reason}`),
        description: `Controlled shutdown initiated: ${reason}`,
        reason,
        timestamp: nowMs(),
      }
    );
  }
  
  // In production, this would trigger graceful shutdown sequence
  console.error(`SHUTDOWN INITIATED: ${reason}`);
}

/**
 * Check if shutdown has been initiated
 */
export function isShutdownInitiated(): boolean {
  return shutdownInitiated;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get current emergency severity
 */
export function getCurrentSeverity(): EmergencySeverity {
  return currentSeverity;
}

/**
 * Get all emergency events
 */
export function getEmergencyEvents(): EmergencyEvent[] {
  return [...emergencyEvents];
}

/**
 * Get unresolved emergency events
 */
export function getUnresolvedEmergencies(): EmergencyEvent[] {
  return emergencyEvents.filter(e => !e.resolved);
}

/**
 * Get emergency system status
 */
export function getEmergencyStatus(): {
  emergencyActive: boolean;
  currentSeverity: EmergencySeverity;
  skeletonModeActive: boolean;
  haltActive: boolean;
  shutdownInitiated: boolean;
  unresolvedCount: number;
  skeletonDurationMs: number | null;
  haltDurationMs: number | null;
} {
  return {
    emergencyActive,
    currentSeverity,
    skeletonModeActive,
    haltActive,
    shutdownInitiated,
    unresolvedCount: emergencyEvents.filter(e => !e.resolved).length,
    skeletonDurationMs: skeletonModeEnteredAt ? nowMs() - skeletonModeEnteredAt : null,
    haltDurationMs: haltEnteredAt ? nowMs() - haltEnteredAt : null,
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Get numeric rank for severity comparison
 */
function severityRank(severity: EmergencySeverity): number {
  switch (severity) {
    case EmergencySeverity.WARNING: return 1;
    case EmergencySeverity.ALERT: return 2;
    case EmergencySeverity.CRITICAL: return 3;
    case EmergencySeverity.HALT: return 4;
    default: return 0;
  }
}
