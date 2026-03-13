/**
 * CSN-1 Structural Sentinel
 * BioLLM Single-Node Governance Layer
 * 
 * Stage 1 of the 7-Stage Biological Seal.
 * 
 * CSN-1 guards the SPATIAL INTEGRITY of the cognitive substrate.
 * It ensures that as curvature oscillates (Stage 7), the underlying
 * geometry cannot tear, mutate, or corrupt.
 * 
 * Components:
 * - Types: Primitive types and classifications
 * - WORM: Write-Once Read-Many audit trail
 * - Integrity: Health checks and integrity scanning
 * - Emergency: Halt, skeleton mode, and shutdown
 * 
 * Usage:
 * ```typescript
 * import { initializeCSN1, CSN1 } from './csn1';
 * 
 * // Initialize the structural sentinel
 * await initializeCSN1({
 *   constitutionHash: '...',
 *   hoxHash: '...',
 *   codeHash: '...',
 *   configHash: '...',
 *   tga1Id: 'TGA1',
 *   systemId: 'biollm-001',
 *   journalDir: './worm-journal',
 * });
 * 
 * // Start background monitoring
 * CSN1.startMonitoring();
 * 
 * // Emit events
 * await CSN1.emitReceipt(WORMEventType.AUTH_GRANTED, ...);
 * 
 * // Check health
 * const health = await CSN1.runHealthChecks();
 * ```
 * 
 * @module csn1
 * @version 1.0.0
 */

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export * from './types';

// =============================================================================
// WORM EXPORTS
// =============================================================================

export * from './worm';

// =============================================================================
// INTEGRITY EXPORTS
// =============================================================================

export * from './integrity';

// =============================================================================
// EMERGENCY EXPORTS
// =============================================================================

export * from './emergency';

// =============================================================================
// UNIFIED INITIALIZATION
// =============================================================================

import {
  initializeWORM,
  initPersistence,
  persistReceipt,
  recoverReceipts,
  emitReceipt,
  getChainStatus,
  WORMEventType,
  GovernanceTier,
} from './worm';

import {
  initIntegrityService,
  startMonitoring,
  stopMonitoring,
  runHealthChecks,
  getHealthState,
  runFullIntegrityScan,
} from './integrity';

import {
  getEmergencyStatus,
  isSkeletonModeActive,
  isHaltActive,
  isOperationAllowed,
} from './emergency';

import { SubsystemClass, Hash256 } from './types';
import { sha256 } from './worm/crypto';

/**
 * CSN-1 initialization configuration
 */
export interface CSN1Config {
  /** Hash of the constitution document */
  constitutionHash: Hash256;
  
  /** Hash of the HOX directives */
  hoxHash: Hash256;
  
  /** Hash of the source code */
  codeHash: Hash256;
  
  /** Hash of the configuration */
  configHash: Hash256;
  
  /** TGA1 identifier */
  tga1Id: string;
  
  /** System identifier */
  systemId: string;
  
  /** Directory for WORM journal files */
  journalDir?: string;
  
  /** Health check interval (ms) */
  healthCheckIntervalMs?: number;
  
  /** Full scan interval (ms) */
  fullScanIntervalMs?: number;
}

/**
 * CSN-1 initialization status
 */
let csn1Initialized = false;

/**
 * Initialize CSN-1 Structural Sentinel
 * 
 * This MUST be called before any other CSN-1 operations.
 * Initializes WORM, Integrity Service, and Emergency System.
 */
export async function initializeCSN1(config: CSN1Config): Promise<{
  success: boolean;
  wormStatus: ReturnType<typeof getChainStatus>;
  healthState: ReturnType<typeof getHealthState>;
}> {
  if (csn1Initialized) {
    throw new Error('CSN-1 already initialized');
  }
  
  // 1. Initialize persistence layer
  initPersistence({
    journalDir: config.journalDir || './worm-journal',
    syncOnWrite: true,
  });
  
  // 2. Initialize WORM with persistence callbacks
  const wormStatus = await initializeWORM({
    constitutionHash: config.constitutionHash,
    hoxHash: config.hoxHash,
    configHash: config.configHash,
    tga1Id: config.tga1Id,
    systemId: config.systemId,
    persistFn: persistReceipt,
    recoverFn: recoverReceipts,
  });
  
  // 3. Initialize Integrity Service
  await initIntegrityService(
    {
      healthCheckIntervalMs: config.healthCheckIntervalMs,
      fullScanIntervalMs: config.fullScanIntervalMs,
    },
    {
      constitutionHash: config.constitutionHash,
      hoxHash: config.hoxHash,
      codeHash: config.codeHash,
      configHash: config.configHash,
    }
  );
  
  csn1Initialized = true;
  
  // 4. Log successful initialization
  await emitReceipt(
    WORMEventType.MANIFEST_VERIFIED,
    GovernanceTier.TIER_I,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`csn1-init:${config.systemId}`),
      description: 'CSN-1 Structural Sentinel initialized successfully',
      systemId: config.systemId,
      constitutionHash: config.constitutionHash,
    }
  );
  
  return {
    success: true,
    wormStatus,
    healthState: getHealthState(),
  };
}

/**
 * Check if CSN-1 is initialized
 */
export function isCSN1Initialized(): boolean {
  return csn1Initialized;
}

/**
 * CSN-1 Unified Interface
 * 
 * Provides convenient access to all CSN-1 functionality.
 */
export const CSN1 = {
  // Initialization
  initialize: initializeCSN1,
  isInitialized: isCSN1Initialized,
  
  // Monitoring
  startMonitoring,
  stopMonitoring,
  
  // Health
  runHealthChecks,
  getHealthState,
  
  // Integrity
  runFullIntegrityScan,
  
  // WORM
  emitReceipt,
  getChainStatus,
  
  // Emergency
  getEmergencyStatus,
  isSkeletonModeActive,
  isHaltActive,
  isOperationAllowed,
};

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Quick system status check
 */
export async function getCSN1Status(): Promise<{
  initialized: boolean;
  healthState: ReturnType<typeof getHealthState>;
  wormStatus: ReturnType<typeof getChainStatus>;
  emergencyStatus: ReturnType<typeof getEmergencyStatus>;
}> {
  return {
    initialized: csn1Initialized,
    healthState: getHealthState(),
    wormStatus: getChainStatus(),
    emergencyStatus: getEmergencyStatus(),
  };
}

/**
 * Check if the system is in a safe state for operations
 */
export function isSystemSafe(): boolean {
  if (!csn1Initialized) {
    return false;
  }
  
  if (isHaltActive()) {
    return false;
  }
  
  const emergencyStatus = getEmergencyStatus();
  if (emergencyStatus.shutdownInitiated) {
    return false;
  }
  
  return true;
}

/**
 * Gate an operation through CSN-1
 * 
 * Returns true if the operation is allowed, false otherwise.
 * In skeleton mode, only essential operations are permitted.
 */
export function gateOperation(operation: string): boolean {
  if (!csn1Initialized) {
    return false;
  }
  
  return isOperationAllowed(operation);
}
