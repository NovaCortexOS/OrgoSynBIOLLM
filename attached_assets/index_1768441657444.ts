/**
 * Hardening Module
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * DARPA-GRADE GAP CLOSURES
 * 
 * This module provides all the critical security hardening:
 * 
 * 1. GatedSignalEmitter: Signals pass through Polymerase Gate
 * 2. Lockdown Protocol: Multi-2FA sentinel + failsafe door
 * 3. Sacred Boundary: Fail-closed enforcement for Tier III
 * 4. Idempotent Reset: Restart capability without crashing
 * 5. Spiral Detection: Cross-cascade storm prevention
 * 
 * Invariants Enforced:
 * - TGA1 sovereignty for SHUTDOWN/QUARANTINE
 * - Signal emission requires gate authorization
 * - Init throws replaced with reset() patterns
 * - Correct WORM event types per signal mode
 * - ATP cost accounting for all operations
 * 
 * @module csn3/hardening
 * @version 1.0.0
 */

// =============================================================================
// GATED SIGNAL EMITTER
// =============================================================================

export {
  // Types
  GateAuthResult,
  GateAuthCallback,
  ATPCostCallback,
  
  // Constants
  CASCADE_TIER_REQUIREMENTS,
  TGA1_REQUIRED_CASCADES,
  GATED_SIGNAL_TYPES,
  SIGNAL_ATP_COSTS,
  FEVER_ATP_MULTIPLIER,
  
  // Initialization
  initGatedEmitter,
  resetGatedEmitter,
  isGatedEmitterInitialized,
  
  // Operations
  emitGatedSignal,
  authorizeCascade,
  
  // Statistics
  getGatedEmitterStats,
} from './gated-emitter';

// =============================================================================
// LOCKDOWN PROTOCOL
// =============================================================================

export {
  // Types
  LockdownState,
  LockdownTrigger,
  LockdownChallenge,
  
  // Initialization
  initLockdown,
  resetLockdown,
  
  // Failure tracking
  recordAuthFailure,
  recordBruteForceAttempt,
  recordBoundaryViolation,
  
  // Lockdown operations
  initiateLockdown,
  verifyLockdownResponse,
  releaseLockdown,
  
  // Queries
  getLockdownState,
  isInLockdown,
  isFailsafeSealed,
  getActiveChallenge,
  getLockdownHistory,
  getLockdownStats,
} from './lockdown';

// =============================================================================
// SACRED BOUNDARY
// =============================================================================

export {
  // Types
  SacredOperation,
  BindingError,
  
  // Constants
  SACRED_PATHS,
  SACRED_OPERATION_TIERS,
  
  // Initialization
  initSacredBoundary,
  resetSacredBoundary,
  isSacredBoundaryInitialized,
  
  // Enforcement
  enforceSacredBoundary,
  preGateCheck,
  
  // Checks
  isSacredOperation,
  isProtectedPath,
  checkPathAccess,
  
  // Queries
  getSacredBoundaryStats,
  getSacredOperations,
  getProtectedPaths,
} from './sacred-boundary';

// =============================================================================
// IDEMPOTENT RESET
// =============================================================================

export {
  // Types
  ResetFunction,
  
  // Registration
  registerReset,
  unregisterReset,
  
  // CSN-1 Resets
  resetWORM,
  resetEmergencySystem,
  
  // CSN-2 Resets
  resetATPManager,
  resetPolymeraseGate,
  resetMutSScanner,
  resetMutLCoordinator,
  resetHOXChecker,
  resetManifest,
  
  // CSN-3 Resets
  resetBroadcaster,
  resetListeners,
  resetCascadeManager,
  resetFeverResponse,
  resetChemotaxis,
  
  // Coordinated Operations
  resetAllComponents,
  softRestart,
  
  // Queries
  getRegisteredComponents,
  getComponentStatus,
  isComponentRegistered,
} from './idempotent';

// =============================================================================
// SPIRAL DETECTION
// =============================================================================

export {
  // Types
  SpiralSeverity,
  SpiralDetails,
  SpiralCheckResult,
  
  // Constants
  DANGEROUS_SEQUENCES,
  
  // Initialization
  initSpiralDetection,
  resetSpiralDetection,
  
  // Operations
  recordCascadeStart,
  preCascadeCheck,
  
  // Queries
  getCurrentSeverity,
  getCascadeHistory,
  isInSpiral,
  getSpiralStats,
} from './spiral-detection';

// =============================================================================
// UNIFIED INITIALIZATION
// =============================================================================

import { initGatedEmitter, GateAuthCallback, ATPCostCallback } from './gated-emitter';
import { initLockdown, LockdownChallenge } from './lockdown';
import { initSacredBoundary, SacredOperation } from './sacred-boundary';
import { initSpiralDetection, SpiralSeverity, SpiralDetails } from './spiral-detection';

/**
 * Hardening configuration
 */
export interface HardeningConfig {
  /** Gate authorization callback (from CSN-2) */
  gateAuth: GateAuthCallback;
  
  /** ATP cost callback (from CSN-2) */
  atpCost?: ATPCostCallback;
  
  /** TGA1 notification callback for lockdown */
  onTGA1Notify: (challenge: LockdownChallenge) => Promise<void>;
  
  /** Skeleton mode callback */
  onSkeletonMode: () => Promise<void>;
  
  /** Halt callback */
  onHalt?: (reason: string) => Promise<void>;
  
  /** TGA1 authorization callback for sacred operations */
  onTGA1Auth: (operation: SacredOperation) => Promise<boolean>;
  
  /** Spiral detection callback */
  onSpiral?: (severity: SpiralSeverity, details: SpiralDetails) => Promise<void>;
}

let hardeningInitialized = false;

/**
 * Initialize all hardening components
 */
export function initHardening(config: HardeningConfig): void {
  if (hardeningInitialized) {
    throw new Error('Hardening already initialized - use resetHardening() first');
  }
  
  // Initialize gated emitter
  initGatedEmitter(config.gateAuth, config.atpCost);
  
  // Initialize lockdown protocol
  initLockdown({
    onTGA1Notify: config.onTGA1Notify,
    onSkeletonMode: config.onSkeletonMode,
    onHalt: config.onHalt,
  });
  
  // Initialize sacred boundary
  initSacredBoundary(config.onTGA1Auth);
  
  // Initialize spiral detection
  initSpiralDetection(config.onSpiral);
  
  hardeningInitialized = true;
}

/**
 * Reset all hardening components
 */
export function resetHardening(): void {
  const { resetGatedEmitter } = require('./gated-emitter');
  const { resetLockdown } = require('./lockdown');
  const { resetSacredBoundary } = require('./sacred-boundary');
  const { resetSpiralDetection } = require('./spiral-detection');
  
  resetGatedEmitter();
  resetLockdown();
  resetSacredBoundary();
  resetSpiralDetection();
  
  hardeningInitialized = false;
}

/**
 * Check if hardening is initialized
 */
export function isHardeningInitialized(): boolean {
  return hardeningInitialized;
}

/**
 * Get hardening status
 */
export function getHardeningStatus(): {
  initialized: boolean;
  gatedEmitter: boolean;
  lockdown: boolean;
  sacredBoundary: boolean;
  spiralDetection: boolean;
} {
  const { isGatedEmitterInitialized } = require('./gated-emitter');
  const { getLockdownState, LockdownState } = require('./lockdown');
  const { isSacredBoundaryInitialized } = require('./sacred-boundary');
  const { getCurrentSeverity, SpiralSeverity } = require('./spiral-detection');
  
  return {
    initialized: hardeningInitialized,
    gatedEmitter: isGatedEmitterInitialized(),
    lockdown: getLockdownState() !== LockdownState.NORMAL,
    sacredBoundary: isSacredBoundaryInitialized(),
    spiralDetection: getCurrentSeverity() !== SpiralSeverity.NONE,
  };
}
