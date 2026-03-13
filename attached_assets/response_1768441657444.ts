/**
 * Fever Response System
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Manages the fever response - an elevated system state triggered by:
 * - ATP exhaustion
 * - Multiple mismatches
 * - Cascade storms
 * - Direct threat detection
 * 
 * Fever serves biological purposes:
 * - Inhibits pathogen replication (slows dangerous operations)
 * - Accelerates immune response (prioritizes security)
 * - Signals distress to other systems
 * 
 * In BioLLM, fever:
 * - Reduces operation throughput (conservation)
 * - Increases security scanning frequency
 * - Triggers resolution cascades at thresholds
 * - Can lead to SKELETON mode if critical
 * 
 * @module csn3/fever/response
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
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  FeverState,
  FeverMode,
  FeverTrigger,
  SignalType,
  getFeverMode,
} from '../signals';

import { emitEndocrine, emitParacrine } from '../emitter';
import { startCascade, CascadeType } from '../cascade';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Fever response configuration
 */
export interface FeverConfig {
  /** Fever decay rate per second when no triggers */
  decayRatePerSecond: number;
  
  /** Maximum fever level */
  maxFeverLevel: number;
  
  /** Threshold to start resolution cascade */
  resolutionThreshold: number;
  
  /** Threshold to enter skeleton mode */
  skeletonThreshold: number;
  
  /** Contribution from ATP exhaustion */
  atpExhaustionContribution: number;
  
  /** Contribution from mismatch */
  mismatchContribution: number;
  
  /** Contribution from cascade storm */
  cascadeStormContribution: number;
  
  /** Update interval (ms) */
  updateIntervalMs: number;
}

const DEFAULT_CONFIG: FeverConfig = {
  decayRatePerSecond: 0.02,
  maxFeverLevel: 1.0,
  resolutionThreshold: 0.6,
  skeletonThreshold: 0.9,
  atpExhaustionContribution: 0.3,
  mismatchContribution: 0.1,
  cascadeStormContribution: 0.4,
  updateIntervalMs: 1000,
};

// =============================================================================
// STATE
// =============================================================================

let config: FeverConfig = { ...DEFAULT_CONFIG };
let initialized = false;

// Current fever state
let feverState: FeverState = {
  level: 0,
  mode: FeverMode.NORMAL,
  startedAt: null,
  peakLevel: 0,
  peakAt: null,
  triggers: [],
  breaking: false,
};

// Update interval
let updateInterval: ReturnType<typeof setInterval> | null = null;

// Callbacks
let skeletonModeCallback: (() => Promise<void>) | null = null;
let feverChangeCallback: ((state: FeverState) => Promise<void>) | null = null;

// History
let feverHistory: Array<{
  timestamp: EpochMs;
  level: number;
  mode: FeverMode;
  triggerCount: number;
}> = [];
const MAX_FEVER_HISTORY = 1000;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize fever response system
 */
export function initFeverResponse(
  userConfig: Partial<FeverConfig> = {},
  callbacks?: {
    onSkeletonMode?: () => Promise<void>;
    onFeverChange?: (state: FeverState) => Promise<void>;
  }
): void {
  if (initialized) {
    throw new Error('Fever response already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  
  if (callbacks?.onSkeletonMode) {
    skeletonModeCallback = callbacks.onSkeletonMode;
  }
  
  if (callbacks?.onFeverChange) {
    feverChangeCallback = callbacks.onFeverChange;
  }
  
  initialized = true;
}

/**
 * Start fever monitoring
 */
export function startFeverMonitoring(): void {
  if (!initialized) {
    throw new Error('Fever response not initialized');
  }
  
  if (updateInterval) {
    return; // Already running
  }
  
  updateInterval = setInterval(updateFever, config.updateIntervalMs);
}

/**
 * Stop fever monitoring
 */
export function stopFeverMonitoring(): void {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

// =============================================================================
// FEVER TRIGGERS
// =============================================================================

/**
 * Add a fever trigger
 */
export async function addFeverTrigger(
  source: SubsystemClass,
  reason: string,
  contribution: number
): Promise<FeverTrigger> {
  const trigger: FeverTrigger = {
    triggerId: generateId(),
    source,
    reason,
    contribution: Math.min(contribution, 0.5), // Cap individual contribution
    triggeredAt: nowMs(),
    resolved: false,
  };
  
  feverState.triggers.push(trigger);
  
  // Update fever level
  await updateFeverLevel();
  
  return trigger;
}

/**
 * Resolve a fever trigger
 */
export async function resolveFeverTrigger(triggerId: UniqueId): Promise<boolean> {
  const trigger = feverState.triggers.find(t => t.triggerId === triggerId);
  if (!trigger) return false;
  
  trigger.resolved = true;
  trigger.resolvedAt = nowMs();
  
  // Update fever level
  await updateFeverLevel();
  
  return true;
}

/**
 * Handle ATP exhaustion (callback for ATP manager)
 */
export async function handleATPExhaustion(
  subsystem: SubsystemClass,
  level: number
): Promise<void> {
  // Scale contribution by exhaustion severity
  const contribution = config.atpExhaustionContribution * level;
  
  await addFeverTrigger(
    subsystem,
    `ATP exhaustion at ${Math.round(level * 100)}%`,
    contribution
  );
  
  // Emit fever signal
  await emitEndocrine(
    SignalType.IL6_FEVER,
    subsystem,
    {
      message: `ATP exhaustion triggered fever response`,
      feverLevel: feverState.level,
      resourceLevel: 1 - level,
    }
  );
}

/**
 * Handle mismatch detection (callback for MutS)
 */
export async function handleMismatchDetected(
  source: SubsystemClass,
  mismatchId: UniqueId,
  severity: string
): Promise<void> {
  // Scale contribution by severity
  let contribution = config.mismatchContribution;
  if (severity === 'HIGH') contribution *= 1.5;
  if (severity === 'CRITICAL') contribution *= 2;
  
  await addFeverTrigger(
    source,
    `Mismatch detected: ${mismatchId}`,
    contribution
  );
}

/**
 * Handle cascade storm
 */
export async function handleCascadeStorm(
  source: SubsystemClass
): Promise<void> {
  await addFeverTrigger(
    source,
    'Cascade storm detected',
    config.cascadeStormContribution
  );
  
  // Emit alarm signal
  await emitEndocrine(
    SignalType.IL1_ALARM,
    source,
    {
      message: 'Cytokine storm - fever escalating',
      feverLevel: feverState.level,
      threatLevel: 0.8,
    }
  );
}

// =============================================================================
// FEVER UPDATE
// =============================================================================

/**
 * Update fever level based on triggers
 */
async function updateFeverLevel(): Promise<void> {
  const previousLevel = feverState.level;
  const previousMode = feverState.mode;
  
  // Calculate total contribution from active triggers
  const activeContribution = feverState.triggers
    .filter(t => !t.resolved)
    .reduce((sum, t) => sum + t.contribution, 0);
  
  // New level is sum of active contributions (capped)
  const newLevel = Math.min(activeContribution, config.maxFeverLevel);
  
  feverState.level = newLevel;
  feverState.mode = getFeverMode(newLevel);
  
  // Track peak
  if (newLevel > feverState.peakLevel) {
    feverState.peakLevel = newLevel;
    feverState.peakAt = nowMs();
  }
  
  // Track fever start
  if (previousMode === FeverMode.NORMAL && feverState.mode !== FeverMode.NORMAL) {
    feverState.startedAt = nowMs();
    feverState.breaking = false;
  }
  
  // Check if fever is breaking
  if (newLevel < previousLevel && feverState.mode !== FeverMode.NORMAL) {
    feverState.breaking = true;
  }
  
  // Check thresholds
  if (newLevel >= config.skeletonThreshold) {
    await triggerSkeletonMode();
  } else if (newLevel >= config.resolutionThreshold && !feverState.breaking) {
    await triggerResolutionCascade();
  }
  
  // Notify if changed
  if (previousLevel !== newLevel && feverChangeCallback) {
    await feverChangeCallback(feverState);
  }
  
  // Emit WORM receipt if significant change
  if (Math.abs(previousLevel - newLevel) >= 0.1) {
    await emitFeverChange(previousLevel, newLevel, previousMode, feverState.mode);
  }
  
  // Add to history
  addToHistory();
}

/**
 * Periodic fever update (decay and cleanup)
 */
async function updateFever(): Promise<void> {
  const now = nowMs();
  
  // Clean up old resolved triggers
  feverState.triggers = feverState.triggers.filter(t => {
    if (t.resolved && t.resolvedAt) {
      // Keep for 5 seconds after resolution
      return now - t.resolvedAt < 5000;
    }
    return true;
  });
  
  // Apply decay if fever is breaking
  if (feverState.breaking && feverState.level > 0) {
    const decayAmount = config.decayRatePerSecond * (config.updateIntervalMs / 1000);
    
    // Reduce contributions of active triggers
    for (const trigger of feverState.triggers.filter(t => !t.resolved)) {
      trigger.contribution = Math.max(0, trigger.contribution - decayAmount / feverState.triggers.length);
    }
  }
  
  // Recalculate level
  await updateFeverLevel();
  
  // Check if fever ended
  if (feverState.mode === FeverMode.NORMAL && feverState.startedAt !== null) {
    feverState.startedAt = null;
    feverState.peakLevel = 0;
    feverState.peakAt = null;
    feverState.breaking = false;
  }
}

// =============================================================================
// THRESHOLD RESPONSES
// =============================================================================

/**
 * Trigger resolution cascade
 */
async function triggerResolutionCascade(): Promise<void> {
  try {
    await startCascade(
      CascadeType.RESOLUTION,
      SubsystemClass.IMMUNE,
      { correlationId: generateId() }
    );
    
    // Emit calming signal
    await emitEndocrine(
      SignalType.IL10_CALM,
      SubsystemClass.IMMUNE,
      {
        message: 'Resolution cascade initiated',
        feverLevel: feverState.level,
      }
    );
  } catch (error) {
    // May fail if cascade manager not ready
    console.warn('Failed to start resolution cascade:', error);
  }
}

/**
 * Trigger skeleton mode
 */
async function triggerSkeletonMode(): Promise<void> {
  // Emit critical signal
  await emitEndocrine(
    SignalType.TNF_TERMINATE,
    SubsystemClass.IMMUNE,
    {
      message: 'Critical fever - entering skeleton mode',
      feverLevel: feverState.level,
      threatLevel: 1.0,
    }
  );
  
  // Callback
  if (skeletonModeCallback) {
    await skeletonModeCallback();
  }
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SKELETON_ENTERED,
      GovernanceTier.TIER_III,
      SubsystemClass.IMMUNE,
      {
        evidenceHash: await sha256(`skeleton:fever:${feverState.level}`),
        description: `Skeleton mode triggered by fever: ${feverState.level}`,
        feverLevel: feverState.level,
        peakLevel: feverState.peakLevel,
        triggerCount: feverState.triggers.length,
      }
    );
  }
}

// =============================================================================
// WORM INTEGRATION
// =============================================================================

/**
 * Emit fever change receipt
 */
async function emitFeverChange(
  previousLevel: number,
  newLevel: number,
  previousMode: FeverMode,
  newMode: FeverMode
): Promise<void> {
  if (!isWORMInitialized()) return;
  
  await emitReceipt(
    WORMEventType.FEVER_CHANGE,
    newMode === FeverMode.CRITICAL ? GovernanceTier.TIER_III : GovernanceTier.TIER_II,
    SubsystemClass.IMMUNE,
    {
      evidenceHash: await sha256(`fever:${previousLevel}:${newLevel}`),
      description: `Fever changed: ${previousMode} → ${newMode}`,
      previousLevel,
      newLevel,
      previousMode,
      newMode,
      triggers: feverState.triggers.map(t => ({
        source: t.source,
        reason: t.reason,
        contribution: t.contribution,
      })),
    }
  );
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get current fever state
 */
export function getFeverState(): FeverState {
  return { ...feverState };
}

/**
 * Get fever level
 */
export function getFeverLevel(): number {
  return feverState.level;
}

/**
 * Get fever mode
 */
export function getCurrentFeverMode(): FeverMode {
  return feverState.mode;
}

/**
 * Check if in fever state
 */
export function isInFever(): boolean {
  return feverState.mode !== FeverMode.NORMAL;
}

/**
 * Get active triggers
 */
export function getActiveTriggers(): FeverTrigger[] {
  return feverState.triggers.filter(t => !t.resolved);
}

/**
 * Get fever history
 */
export function getFeverHistory(): typeof feverHistory {
  return [...feverHistory];
}

/**
 * Get fever statistics
 */
export function getFeverStats(): {
  initialized: boolean;
  currentLevel: number;
  currentMode: FeverMode;
  activeTriggerCount: number;
  totalTriggers: number;
  peakLevel: number;
  isBreaking: boolean;
  historyLength: number;
} {
  return {
    initialized,
    currentLevel: feverState.level,
    currentMode: feverState.mode,
    activeTriggerCount: feverState.triggers.filter(t => !t.resolved).length,
    totalTriggers: feverState.triggers.length,
    peakLevel: feverState.peakLevel,
    isBreaking: feverState.breaking,
    historyLength: feverHistory.length,
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Add current state to history
 */
function addToHistory(): void {
  feverHistory.push({
    timestamp: nowMs(),
    level: feverState.level,
    mode: feverState.mode,
    triggerCount: feverState.triggers.filter(t => !t.resolved).length,
  });
  
  if (feverHistory.length > MAX_FEVER_HISTORY) {
    feverHistory = feverHistory.slice(-MAX_FEVER_HISTORY);
  }
}

/**
 * Manually set fever level (for testing/override)
 */
export async function setFeverLevel(level: number): Promise<void> {
  const clampedLevel = Math.max(0, Math.min(config.maxFeverLevel, level));
  
  // Create synthetic trigger
  await addFeverTrigger(
    SubsystemClass.GOVERNANCE,
    'Manual fever level set',
    clampedLevel
  );
}

/**
 * Reset fever state (emergency)
 */
export async function resetFeverState(): Promise<void> {
  const previousLevel = feverState.level;
  const previousMode = feverState.mode;
  
  feverState = {
    level: 0,
    mode: FeverMode.NORMAL,
    startedAt: null,
    peakLevel: 0,
    peakAt: null,
    triggers: [],
    breaking: false,
  };
  
  await emitFeverChange(previousLevel, 0, previousMode, FeverMode.NORMAL);
}

/**
 * Check if fever response is initialized
 */
export function isFeverResponseInitialized(): boolean {
  return initialized;
}
