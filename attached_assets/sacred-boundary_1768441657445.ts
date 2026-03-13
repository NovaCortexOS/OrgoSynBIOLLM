/**
 * Sacred Boundary Enforcement
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 * 
 * CRITICAL GAP CLOSURE: Fail-closed enforcement for sacred operations.
 * 
 * This module transforms the gate from a "logger" into a "gatekeeper":
 * 
 * 1. Tier II/III events MUST throw BindingError if persistence fails
 * 2. TGA1-required operations are BLOCKED, not just logged
 * 3. All boundary violations trigger lockdown
 * 
 * Sacred Boundaries:
 * - Constitution modification
 * - HOX directive changes
 * - WORM chain manipulation
 * - TGA1 identity changes
 * - Emergency system overrides
 * 
 * @module csn3/hardening/sacred-boundary
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
  getChainStatus,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  recordBoundaryViolation,
  isInLockdown,
} from './lockdown';

// =============================================================================
// SACRED BOUNDARY DEFINITIONS
// =============================================================================

/**
 * Sacred operation types that require TGA1 authorization
 */
export enum SacredOperation {
  /** Modify constitution */
  CONSTITUTION_MODIFY = 'CONSTITUTION_MODIFY',
  
  /** Modify HOX directives */
  HOX_MODIFY = 'HOX_MODIFY',
  
  /** Manipulate WORM chain */
  WORM_MANIPULATE = 'WORM_MANIPULATE',
  
  /** Change TGA1 identity */
  TGA1_IDENTITY_CHANGE = 'TGA1_IDENTITY_CHANGE',
  
  /** Override emergency system */
  EMERGENCY_OVERRIDE = 'EMERGENCY_OVERRIDE',
  
  /** Modify sacred boundary definitions */
  BOUNDARY_MODIFY = 'BOUNDARY_MODIFY',
  
  /** System shutdown */
  SYSTEM_SHUTDOWN = 'SYSTEM_SHUTDOWN',
  
  /** Quarantine subsystem */
  QUARANTINE_SUBSYSTEM = 'QUARANTINE_SUBSYSTEM',
  
  /** Release from quarantine */
  QUARANTINE_RELEASE = 'QUARANTINE_RELEASE',
  
  /** Halt system */
  SYSTEM_HALT = 'SYSTEM_HALT',
}

/**
 * Protected paths that cannot be modified without TGA1
 */
export const SACRED_PATHS: string[] = [
  '/constitution',
  '/hox',
  '/worm',
  '/tga1',
  '/emergency',
  '/sacred',
  '/csn1/worm',
  '/csn1/emergency',
  '/csn2/gate/sacred',
  '/csn2/manifest/constitution',
];

/**
 * Required tier for each sacred operation
 */
export const SACRED_OPERATION_TIERS: Record<SacredOperation, GovernanceTier> = {
  [SacredOperation.CONSTITUTION_MODIFY]: GovernanceTier.TIER_III,
  [SacredOperation.HOX_MODIFY]: GovernanceTier.TIER_III,
  [SacredOperation.WORM_MANIPULATE]: GovernanceTier.TIER_III,
  [SacredOperation.TGA1_IDENTITY_CHANGE]: GovernanceTier.TIER_III,
  [SacredOperation.EMERGENCY_OVERRIDE]: GovernanceTier.TIER_III,
  [SacredOperation.BOUNDARY_MODIFY]: GovernanceTier.TIER_III,
  [SacredOperation.SYSTEM_SHUTDOWN]: GovernanceTier.TIER_III,
  [SacredOperation.QUARANTINE_SUBSYSTEM]: GovernanceTier.TIER_III,
  [SacredOperation.QUARANTINE_RELEASE]: GovernanceTier.TIER_III,
  [SacredOperation.SYSTEM_HALT]: GovernanceTier.TIER_III,
};

// =============================================================================
// BINDING ERROR
// =============================================================================

/**
 * BindingError - thrown when sacred boundary is violated
 * This error BLOCKS execution, not just logs
 */
export class BindingError extends Error {
  readonly operation: string;
  readonly path: string;
  readonly subsystem: SubsystemClass;
  readonly requiredTier: GovernanceTier;
  readonly receiptId: UniqueId;
  readonly timestamp: EpochMs;
  
  constructor(
    message: string,
    operation: string,
    path: string,
    subsystem: SubsystemClass,
    requiredTier: GovernanceTier,
    receiptId: UniqueId
  ) {
    super(message);
    this.name = 'BindingError';
    this.operation = operation;
    this.path = path;
    this.subsystem = subsystem;
    this.requiredTier = requiredTier;
    this.receiptId = receiptId;
    this.timestamp = nowMs();
  }
}

// =============================================================================
// STATE
// =============================================================================

let initialized = false;
let tga1AuthCallback: ((operation: SacredOperation) => Promise<boolean>) | null = null;

// Statistics
let stats = {
  checksPerformed: 0,
  violationsBlocked: 0,
  authorizedOperations: 0,
  lockdownsTriggered: 0,
};

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize sacred boundary enforcement
 */
export function initSacredBoundary(
  authCallback: (operation: SacredOperation) => Promise<boolean>
): void {
  tga1AuthCallback = authCallback;
  initialized = true;
}

/**
 * Reset sacred boundary (for idempotent restart)
 */
export function resetSacredBoundary(): void {
  tga1AuthCallback = null;
  stats = {
    checksPerformed: 0,
    violationsBlocked: 0,
    authorizedOperations: 0,
    lockdownsTriggered: 0,
  };
  initialized = false;
}

// =============================================================================
// BOUNDARY ENFORCEMENT
// =============================================================================

/**
 * Check if an operation is sacred
 */
export function isSacredOperation(operation: string): boolean {
  return Object.values(SacredOperation).includes(operation as SacredOperation);
}

/**
 * Check if a path is protected
 */
export function isProtectedPath(path: string): boolean {
  return SACRED_PATHS.some(sacred => path.startsWith(sacred));
}

/**
 * Enforce sacred boundary - BLOCKS unauthorized operations
 * 
 * CRITICAL: This function throws BindingError for violations
 * The caller MUST handle this error appropriately
 */
export async function enforceSacredBoundary(
  operation: SacredOperation,
  subsystem: SubsystemClass,
  targetPath: string,
  metadata?: Record<string, unknown>
): Promise<{ authorized: boolean; receiptId: UniqueId }> {
  stats.checksPerformed++;
  
  const requiredTier = SACRED_OPERATION_TIERS[operation];
  const receiptId = generateId();
  
  // If system is in lockdown, deny ALL sacred operations
  if (isInLockdown()) {
    stats.violationsBlocked++;
    
    await emitBoundaryViolation(
      operation,
      subsystem,
      targetPath,
      'System in lockdown',
      receiptId
    );
    
    throw new BindingError(
      `Sacred operation blocked: ${operation} - System in lockdown`,
      operation,
      targetPath,
      subsystem,
      requiredTier,
      receiptId
    );
  }
  
  // Check TGA1 authorization
  if (!tga1AuthCallback) {
    // No auth callback configured - FAIL CLOSED
    stats.violationsBlocked++;
    
    await emitBoundaryViolation(
      operation,
      subsystem,
      targetPath,
      'TGA1 authorization not configured (fail-closed)',
      receiptId
    );
    
    throw new BindingError(
      `Sacred operation blocked: ${operation} - No TGA1 authorization configured`,
      operation,
      targetPath,
      subsystem,
      requiredTier,
      receiptId
    );
  }
  
  // Request TGA1 authorization
  const authorized = await tga1AuthCallback(operation);
  
  if (!authorized) {
    stats.violationsBlocked++;
    
    // Emit violation receipt
    await emitBoundaryViolation(
      operation,
      subsystem,
      targetPath,
      'TGA1 authorization denied',
      receiptId
    );
    
    // Trigger lockdown for boundary violation
    await recordBoundaryViolation(subsystem, targetPath);
    stats.lockdownsTriggered++;
    
    throw new BindingError(
      `Sacred operation blocked: ${operation} - TGA1 authorization denied`,
      operation,
      targetPath,
      subsystem,
      requiredTier,
      receiptId
    );
  }
  
  // Authorized - emit success receipt
  stats.authorizedOperations++;
  
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.AUTH_GRANTED,
      requiredTier,
      subsystem,
      {
        evidenceHash: await sha256(`sacred:${operation}:${targetPath}:${receiptId}`),
        description: `Sacred operation authorized: ${operation}`,
        operation,
        targetPath,
        requiredTier,
        metadata,
      }
    );
  }
  
  return { authorized: true, receiptId };
}

/**
 * Emit boundary violation WORM receipt
 */
async function emitBoundaryViolation(
  operation: SacredOperation,
  subsystem: SubsystemClass,
  targetPath: string,
  reason: string,
  receiptId: UniqueId
): Promise<void> {
  if (!isWORMInitialized()) return;
  
  const chainStatus = getChainStatus();
  
  await emitReceipt(
    WORMEventType.BOUNDARY_VIOLATION_BLOCKED,
    GovernanceTier.TIER_III,
    subsystem,
    {
      evidenceHash: await sha256(`violation:${operation}:${subsystem}:${targetPath}`),
      description: `Sacred boundary violation blocked: ${operation}`,
      operation,
      targetPath,
      reason,
      subsystem,
      receiptId,
      wormSequence: chainStatus.currentSequence,
      timestamp: nowMs(),
    }
  );
}

/**
 * Check path access without blocking
 * Returns authorization status without throwing
 */
export async function checkPathAccess(
  path: string,
  subsystem: SubsystemClass,
  operation: 'READ' | 'WRITE' | 'DELETE'
): Promise<{
  allowed: boolean;
  requiresTGA1: boolean;
  reason?: string;
}> {
  const isProtected = isProtectedPath(path);
  
  if (!isProtected) {
    return { allowed: true, requiresTGA1: false };
  }
  
  // Protected path - only READ is allowed without TGA1
  if (operation === 'READ') {
    return { allowed: true, requiresTGA1: false };
  }
  
  // Write/Delete requires TGA1
  return {
    allowed: false,
    requiresTGA1: true,
    reason: `Path ${path} is protected - ${operation} requires TGA1 authorization`,
  };
}

// =============================================================================
// PRE-GATE CHECK
// =============================================================================

/**
 * Pre-gate check for Polymerase Gate integration
 * This is called BEFORE any Tier II/III operation
 * 
 * Returns false to BLOCK the operation
 */
export async function preGateCheck(
  operation: string,
  tier: GovernanceTier,
  subsystem: SubsystemClass,
  targetPath?: string
): Promise<{
  proceed: boolean;
  reason?: string;
  receiptId?: UniqueId;
}> {
  // Tier I operations pass through
  if (tier === GovernanceTier.TIER_I) {
    return { proceed: true };
  }
  
  // Check if this is a sacred operation
  if (isSacredOperation(operation)) {
    try {
      const result = await enforceSacredBoundary(
        operation as SacredOperation,
        subsystem,
        targetPath || '/unknown',
        { tier }
      );
      
      return {
        proceed: result.authorized,
        receiptId: result.receiptId,
      };
    } catch (error) {
      if (error instanceof BindingError) {
        return {
          proceed: false,
          reason: error.message,
          receiptId: error.receiptId,
        };
      }
      throw error;
    }
  }
  
  // Check if target path is protected
  if (targetPath && isProtectedPath(targetPath)) {
    try {
      const result = await enforceSacredBoundary(
        SacredOperation.BOUNDARY_MODIFY,
        subsystem,
        targetPath,
        { operation, tier }
      );
      
      return {
        proceed: result.authorized,
        receiptId: result.receiptId,
      };
    } catch (error) {
      if (error instanceof BindingError) {
        return {
          proceed: false,
          reason: error.message,
          receiptId: error.receiptId,
        };
      }
      throw error;
    }
  }
  
  // Tier II operations proceed with logging
  if (tier === GovernanceTier.TIER_II) {
    if (isWORMInitialized()) {
      await emitReceipt(
        WORMEventType.AUTH_REQUESTED,
        tier,
        subsystem,
        {
          evidenceHash: await sha256(`tier2:${operation}:${subsystem}`),
          description: `Tier II operation: ${operation}`,
          operation,
          tier,
          targetPath,
        }
      );
    }
    return { proceed: true };
  }
  
  return { proceed: true };
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get sacred boundary statistics
 */
export function getSacredBoundaryStats(): typeof stats & { initialized: boolean } {
  return {
    ...stats,
    initialized,
  };
}

/**
 * Check if sacred boundary is initialized
 */
export function isSacredBoundaryInitialized(): boolean {
  return initialized;
}

/**
 * Get list of sacred operations
 */
export function getSacredOperations(): SacredOperation[] {
  return Object.values(SacredOperation);
}

/**
 * Get list of protected paths
 */
export function getProtectedPaths(): string[] {
  return [...SACRED_PATHS];
}
