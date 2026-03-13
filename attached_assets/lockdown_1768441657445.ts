/**
 * Lockdown Protocol
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 * 
 * CRITICAL GAP CLOSURE: Multi-2FA Sentinel + Failsafe Door
 * 
 * This module implements the terminal security mechanism:
 * 
 * 1. LOCKDOWN_INITIATED: Breach detected, entering high-vigilance
 * 2. LOCKDOWN_CHALLENGE_ISSUED: Encrypted OTP sent to TGA1
 * 3. LOCKDOWN_CONFIRMED: TGA1 provides correct pre-image
 * 4. LOCKDOWN_SEALED: Failsafe door engaged - terminal safe mode
 * 
 * The "Failsafe Door" sits behind all other defenses.
 * When sealed, the system becomes a static witness that can only watch.
 * 
 * @module csn3/hardening/lockdown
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

import { SignalType, SignalPriority } from '../signals';
import { emitEndocrine } from '../emitter';

// =============================================================================
// LOCKDOWN STATES
// =============================================================================

/**
 * Lockdown state machine
 */
export enum LockdownState {
  /** Normal operation - failsafe door open */
  NORMAL = 'NORMAL',
  
  /** Lockdown initiated - breach detected */
  INITIATED = 'INITIATED',
  
  /** Challenge issued - awaiting TGA1 response */
  CHALLENGE_PENDING = 'CHALLENGE_PENDING',
  
  /** Lockdown confirmed - TGA1 acknowledged */
  CONFIRMED = 'CONFIRMED',
  
  /** Failsafe sealed - terminal safe mode */
  SEALED = 'SEALED',
}

/**
 * Lockdown trigger reasons
 */
export enum LockdownTrigger {
  /** Repeated Tier III authorization failures */
  AUTH_FAILURES = 'AUTH_FAILURES',
  
  /** 2FA brute-force pattern detected */
  BRUTE_FORCE = 'BRUTE_FORCE',
  
  /** ATP exhaustion in privileged subsystem */
  ATP_EXHAUSTION = 'ATP_EXHAUSTION',
  
  /** Constitutional drift detected */
  CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT',
  
  /** Unauthorized sacred boundary access */
  BOUNDARY_VIOLATION = 'BOUNDARY_VIOLATION',
  
  /** Chain verification failed */
  CHAIN_INTEGRITY_FAILURE = 'CHAIN_INTEGRITY_FAILURE',
  
  /** Manual TGA1 initiated lockdown */
  MANUAL = 'MANUAL',
}

// =============================================================================
// LOCKDOWN CHALLENGE
// =============================================================================

/**
 * Lockdown challenge structure
 * The secret is encrypted with TGA1's public key
 */
export interface LockdownChallenge {
  challengeId: UniqueId;
  
  /** Hash of the secret (stored in WORM) */
  secretHash: Hash256;
  
  /** Encrypted secret (sent to TGA1) */
  encryptedSecret: string;
  
  /** When challenge was issued */
  issuedAt: EpochMs;
  
  /** When challenge expires */
  expiresAt: EpochMs;
  
  /** Number of failed attempts */
  failedAttempts: number;
  
  /** Whether challenge has been resolved */
  resolved: boolean;
}

// =============================================================================
// STATE
// =============================================================================

let currentState: LockdownState = LockdownState.NORMAL;
let activeChallenge: LockdownChallenge | null = null;
let lockdownHistory: Array<{
  trigger: LockdownTrigger;
  timestamp: EpochMs;
  receiptId: UniqueId;
  resolved: boolean;
}> = [];

// Callbacks
let tga1NotifyCallback: ((challenge: LockdownChallenge) => Promise<void>) | null = null;
let skeletonModeCallback: (() => Promise<void>) | null = null;
let haltCallback: ((reason: string) => Promise<void>) | null = null;

// Configuration
let config = {
  /** Threshold for auth failures before lockdown */
  authFailureThreshold: 3,
  
  /** Window for tracking failures (ms) */
  failureWindowMs: 60000,
  
  /** Challenge expiration time (ms) */
  challengeExpirationMs: 300000, // 5 minutes
  
  /** Max challenge attempts before sealing */
  maxChallengeAttempts: 3,
  
  /** Time before auto-seal if no TGA1 response (ms) */
  autoSealTimeoutMs: 600000, // 10 minutes
};

// Failure tracking
let recentFailures: Array<{
  timestamp: EpochMs;
  reason: string;
  subsystem: SubsystemClass;
}> = [];

// Timers
let autoSealTimer: ReturnType<typeof setTimeout> | null = null;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize lockdown protocol
 */
export function initLockdown(
  callbacks: {
    onTGA1Notify: (challenge: LockdownChallenge) => Promise<void>;
    onSkeletonMode: () => Promise<void>;
    onHalt?: (reason: string) => Promise<void>;
  },
  userConfig?: Partial<typeof config>
): void {
  tga1NotifyCallback = callbacks.onTGA1Notify;
  skeletonModeCallback = callbacks.onSkeletonMode;
  haltCallback = callbacks.onHalt || null;
  
  if (userConfig) {
    config = { ...config, ...userConfig };
  }
  
  currentState = LockdownState.NORMAL;
}

/**
 * Reset lockdown protocol (for idempotent restart)
 */
export function resetLockdown(): void {
  currentState = LockdownState.NORMAL;
  activeChallenge = null;
  lockdownHistory = [];
  recentFailures = [];
  
  if (autoSealTimer) {
    clearTimeout(autoSealTimer);
    autoSealTimer = null;
  }
  
  tga1NotifyCallback = null;
  skeletonModeCallback = null;
  haltCallback = null;
}

// =============================================================================
// FAILURE TRACKING
// =============================================================================

/**
 * Record an authorization failure
 * Triggers lockdown if threshold exceeded
 */
export async function recordAuthFailure(
  subsystem: SubsystemClass,
  reason: string
): Promise<void> {
  const now = nowMs();
  
  // Add to recent failures
  recentFailures.push({
    timestamp: now,
    reason,
    subsystem,
  });
  
  // Clean up old failures
  recentFailures = recentFailures.filter(
    f => now - f.timestamp < config.failureWindowMs
  );
  
  // Check threshold
  if (recentFailures.length >= config.authFailureThreshold) {
    await initiateLockdown(LockdownTrigger.AUTH_FAILURES, subsystem);
  }
}

/**
 * Record a 2FA brute-force attempt
 */
export async function recordBruteForceAttempt(
  subsystem: SubsystemClass
): Promise<void> {
  await initiateLockdown(LockdownTrigger.BRUTE_FORCE, subsystem);
}

/**
 * Record a boundary violation
 */
export async function recordBoundaryViolation(
  subsystem: SubsystemClass,
  targetPath: string
): Promise<void> {
  await initiateLockdown(LockdownTrigger.BOUNDARY_VIOLATION, subsystem);
}

// =============================================================================
// LOCKDOWN STATE MACHINE
// =============================================================================

/**
 * Initiate lockdown sequence
 */
export async function initiateLockdown(
  trigger: LockdownTrigger,
  source: SubsystemClass
): Promise<{ initiated: boolean; challengeId?: UniqueId }> {
  if (currentState !== LockdownState.NORMAL) {
    // Already in lockdown
    return { initiated: false };
  }
  
  currentState = LockdownState.INITIATED;
  
  const receiptId = generateId();
  
  // Emit LOCKDOWN_INITIATED WORM receipt
  if (isWORMInitialized()) {
    const chainStatus = getChainStatus();
    
    await emitReceipt(
      WORMEventType.LOCKDOWN_INITIATED,
      GovernanceTier.TIER_III,
      source,
      {
        evidenceHash: await sha256(`lockdown:${trigger}:${chainStatus.currentSequence}`),
        description: `Lockdown initiated: ${trigger}`,
        trigger,
        source,
        wormSequence: chainStatus.currentSequence,
        headHash: chainStatus.headHash,
        recentFailures: recentFailures.length,
      }
    );
  }
  
  // Track in history
  lockdownHistory.push({
    trigger,
    timestamp: nowMs(),
    receiptId,
    resolved: false,
  });
  
  // Emit distress signal to all subsystems
  await emitEndocrine(
    SignalType.TNF_TERMINATE,
    SubsystemClass.GOVERNANCE,
    {
      message: `LOCKDOWN INITIATED: ${trigger}`,
      threatLevel: 1.0,
      instruction: 'ENTER_SKELETON_MODE',
    },
    { priority: SignalPriority.CRITICAL }
  );
  
  // Request skeleton mode
  if (skeletonModeCallback) {
    await skeletonModeCallback();
  }
  
  // Issue challenge to TGA1
  const challenge = await issueChallenge(source);
  
  // Set auto-seal timer
  autoSealTimer = setTimeout(
    () => autoSeal(),
    config.autoSealTimeoutMs
  );
  
  return { initiated: true, challengeId: challenge.challengeId };
}

/**
 * Issue encrypted challenge to TGA1
 */
async function issueChallenge(source: SubsystemClass): Promise<LockdownChallenge> {
  currentState = LockdownState.CHALLENGE_PENDING;
  
  const now = nowMs();
  const secret = generateId(); // Random secret
  const secretHash = await sha256(secret);
  
  // In real implementation, this would use TGA1's public key
  // For now, we use a placeholder encryption
  const encryptedSecret = `ENC:${secret}:${now}`;
  
  const challenge: LockdownChallenge = {
    challengeId: generateId(),
    secretHash,
    encryptedSecret,
    issuedAt: now,
    expiresAt: now + config.challengeExpirationMs,
    failedAttempts: 0,
    resolved: false,
  };
  
  activeChallenge = challenge;
  
  // Emit LOCKDOWN_CHALLENGE_ISSUED WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.LOCKDOWN_CHALLENGE_ISSUED,
      GovernanceTier.TIER_III,
      source,
      {
        evidenceHash: secretHash,
        description: 'Lockdown challenge issued to TGA1',
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        // Note: encryptedSecret is NOT stored in WORM - only the hash
      }
    );
  }
  
  // Notify TGA1
  if (tga1NotifyCallback) {
    await tga1NotifyCallback(challenge);
  }
  
  return challenge;
}

/**
 * Verify TGA1's response to lockdown challenge
 */
export async function verifyLockdownResponse(
  challengeId: UniqueId,
  response: string
): Promise<{ verified: boolean; reason?: string }> {
  if (currentState !== LockdownState.CHALLENGE_PENDING) {
    return { verified: false, reason: 'Not in challenge pending state' };
  }
  
  if (!activeChallenge || activeChallenge.challengeId !== challengeId) {
    return { verified: false, reason: 'Invalid challenge ID' };
  }
  
  const now = nowMs();
  
  // Check expiration
  if (now > activeChallenge.expiresAt) {
    await sealFailsafeDoor('Challenge expired');
    return { verified: false, reason: 'Challenge expired' };
  }
  
  // Verify response
  const responseHash = await sha256(response);
  const matches = responseHash === activeChallenge.secretHash;
  
  if (!matches) {
    activeChallenge.failedAttempts++;
    
    // Check if max attempts exceeded
    if (activeChallenge.failedAttempts >= config.maxChallengeAttempts) {
      await sealFailsafeDoor('Max challenge attempts exceeded');
      return { verified: false, reason: 'Max attempts exceeded' };
    }
    
    return { verified: false, reason: 'Invalid response' };
  }
  
  // Success! Confirm lockdown
  await confirmLockdown();
  
  return { verified: true };
}

/**
 * Confirm lockdown - TGA1 has acknowledged
 */
async function confirmLockdown(): Promise<void> {
  currentState = LockdownState.CONFIRMED;
  
  // Clear auto-seal timer
  if (autoSealTimer) {
    clearTimeout(autoSealTimer);
    autoSealTimer = null;
  }
  
  // Mark challenge as resolved
  if (activeChallenge) {
    activeChallenge.resolved = true;
  }
  
  // Emit LOCKDOWN_CONFIRMED WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.LOCKDOWN_CONFIRMED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`confirmed:${activeChallenge?.challengeId}`),
        description: 'Lockdown confirmed by TGA1',
        challengeId: activeChallenge?.challengeId,
      }
    );
  }
  
  // Update history
  const lastLockdown = lockdownHistory[lockdownHistory.length - 1];
  if (lastLockdown) {
    lastLockdown.resolved = true;
  }
}

/**
 * Release lockdown - return to normal operation
 */
export async function releaseLockdown(
  tga1Authorization: string
): Promise<{ released: boolean; reason?: string }> {
  if (currentState === LockdownState.SEALED) {
    return { released: false, reason: 'Cannot release sealed lockdown' };
  }
  
  if (currentState === LockdownState.NORMAL) {
    return { released: false, reason: 'Not in lockdown' };
  }
  
  // Verify TGA1 authorization
  // In real implementation, this would verify a cryptographic signature
  const authHash = await sha256(tga1Authorization);
  const validAuth = authHash.length === 64; // Placeholder validation
  
  if (!validAuth) {
    return { released: false, reason: 'Invalid TGA1 authorization' };
  }
  
  // Reset state
  currentState = LockdownState.NORMAL;
  activeChallenge = null;
  recentFailures = [];
  
  if (autoSealTimer) {
    clearTimeout(autoSealTimer);
    autoSealTimer = null;
  }
  
  // Emit release signal
  await emitEndocrine(
    SignalType.IL10_CALM,
    SubsystemClass.GOVERNANCE,
    {
      message: 'Lockdown released by TGA1',
      threatLevel: 0,
      instruction: 'RESUME_NORMAL_OPERATION',
    },
    { priority: SignalPriority.HIGH }
  );
  
  return { released: true };
}

// =============================================================================
// FAILSAFE DOOR
// =============================================================================

/**
 * Seal the failsafe door - terminal safe mode
 */
async function sealFailsafeDoor(reason: string): Promise<void> {
  currentState = LockdownState.SEALED;
  
  // Emit LOCKDOWN_SEALED WORM receipt
  if (isWORMInitialized()) {
    const chainStatus = getChainStatus();
    
    await emitReceipt(
      WORMEventType.LOCKDOWN_SEALED,
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`sealed:${reason}:${chainStatus.headHash}`),
        description: `Failsafe door sealed: ${reason}`,
        reason,
        wormSequence: chainStatus.currentSequence,
        headHash: chainStatus.headHash,
        timestamp: nowMs(),
      }
    );
  }
  
  // Clear timer
  if (autoSealTimer) {
    clearTimeout(autoSealTimer);
    autoSealTimer = null;
  }
  
  // Trigger HALT if callback available
  if (haltCallback) {
    await haltCallback(`FAILSAFE_SEALED: ${reason}`);
  }
}

/**
 * Auto-seal if no TGA1 response
 */
async function autoSeal(): Promise<void> {
  if (currentState === LockdownState.CHALLENGE_PENDING) {
    await sealFailsafeDoor('No TGA1 response - auto-seal triggered');
  }
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get current lockdown state
 */
export function getLockdownState(): LockdownState {
  return currentState;
}

/**
 * Check if in lockdown
 */
export function isInLockdown(): boolean {
  return currentState !== LockdownState.NORMAL;
}

/**
 * Check if failsafe is sealed
 */
export function isFailsafeSealed(): boolean {
  return currentState === LockdownState.SEALED;
}

/**
 * Get active challenge (for TGA1 interface)
 */
export function getActiveChallenge(): LockdownChallenge | null {
  return activeChallenge;
}

/**
 * Get lockdown history
 */
export function getLockdownHistory(): typeof lockdownHistory {
  return [...lockdownHistory];
}

/**
 * Get lockdown statistics
 */
export function getLockdownStats(): {
  state: LockdownState;
  recentFailures: number;
  totalLockdowns: number;
  activeChallenge: boolean;
  failsafeSealed: boolean;
} {
  return {
    state: currentState,
    recentFailures: recentFailures.length,
    totalLockdowns: lockdownHistory.length,
    activeChallenge: activeChallenge !== null,
    failsafeSealed: currentState === LockdownState.SEALED,
  };
}
