/**
 * Fever Response System
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import {
  FeverMode,
  FeverState,
  FeverTrigger,
  getFeverMode,
  CascadeType,
  nowMs,
} from '../signals';
import { startCascade } from '../cascade';

export interface FeverConfig {
  maxContributionPerTrigger: number;
  resolutionCascadeThreshold: number;
  skeletonModeThreshold: number;
  decayRatePerSecond: number;
  monitoringIntervalMs: number;
  atpExhaustionContribution: number;
  mismatchContribution: number;
  cascadeStormContribution: number;
}

const DEFAULT_CONFIG: FeverConfig = {
  maxContributionPerTrigger: 0.5,
  resolutionCascadeThreshold: 0.6,
  skeletonModeThreshold: 0.9,
  decayRatePerSecond: 0.01,
  monitoringIntervalMs: 1000,
  atpExhaustionContribution: 0.3,
  mismatchContribution: 0.1,
  cascadeStormContribution: 0.4,
};

let config: FeverConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let monitoring = false;
let monitoringInterval: ReturnType<typeof setInterval> | null = null;

let feverState: FeverState = {
  level: 0,
  mode: FeverMode.NORMAL,
  triggers: [],
  peakLevel: 0,
};

let onSkeletonModeCallback: (() => Promise<void>) | null = null;
let resolutionCascadeTriggered = false;
let skeletonModeTriggered = false;

let stats = {
  totalTriggers: 0,
  totalResolved: 0,
  resolutionCascadesStarted: 0,
  skeletonModeEntries: 0,
  peakLevel: 0,
};

export function initFeverResponse(
  userConfig: Partial<FeverConfig> = {},
  callbacks?: { onSkeletonMode?: () => Promise<void> }
): void {
  if (initialized) return;
  config = { ...DEFAULT_CONFIG, ...userConfig };
  onSkeletonModeCallback = callbacks?.onSkeletonMode ?? null;
  initialized = true;
}

export function isFeverResponseInitialized(): boolean {
  return initialized;
}

export function startFeverMonitoring(): void {
  if (!initialized) throw new Error('Fever response not initialized');
  if (monitoring) return;
  
  monitoring = true;
  monitoringInterval = setInterval(monitorFever, config.monitoringIntervalMs);
}

export function stopFeverMonitoring(): void {
  if (monitoringInterval) {
    clearInterval(monitoringInterval);
    monitoringInterval = null;
  }
  monitoring = false;
}

async function monitorFever(): Promise<void> {
  if (feverState.triggers.length === 0 && feverState.level > 0) {
    feverState.level = Math.max(0, feverState.level - config.decayRatePerSecond);
    updateFeverMode();
  }
  
  if (feverState.level >= config.resolutionCascadeThreshold && !resolutionCascadeTriggered) {
    resolutionCascadeTriggered = true;
    stats.resolutionCascadesStarted++;
    try {
      await startCascade(CascadeType.RESOLUTION, SubsystemClass.IMMUNE);
    } catch (error) {}
  }
  
  if (feverState.level >= config.skeletonModeThreshold && !skeletonModeTriggered) {
    skeletonModeTriggered = true;
    stats.skeletonModeEntries++;
    
    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.FEVER_SKELETON_TRIGGERED,
        {
          eventType: WORMEventType.FEVER_SKELETON_TRIGGERED,
          message: `Fever threshold triggered skeleton mode`,
          data: { level: feverState.level, triggerCount: feverState.triggers.length },
        } as GenericPayload,
        GovernanceTier.TIER_II
      );
    }
    
    if (onSkeletonModeCallback) {
      await onSkeletonModeCallback();
    }
  }
}

function updateFeverMode(): void {
  const newMode = getFeverMode(feverState.level);
  if (newMode !== feverState.mode) {
    const oldMode = feverState.mode;
    feverState.mode = newMode;
    
    getCSN1()?.emit(
      WORMEventType.FEVER_MODE_CHANGE,
      {
        eventType: WORMEventType.FEVER_MODE_CHANGE,
        message: `Fever mode changed: ${oldMode} -> ${newMode}`,
        data: { oldMode, newMode, level: feverState.level },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
}

export async function addFeverTrigger(
  subsystem: SubsystemClass,
  reason: string,
  contribution: number
): Promise<FeverTrigger> {
  if (!initialized) throw new Error('Fever response not initialized');
  
  const clampedContribution = Math.min(contribution, config.maxContributionPerTrigger);
  
  const trigger: FeverTrigger = {
    triggerId: generateId('fever'),
    subsystem,
    reason,
    contribution: clampedContribution,
    addedAt: nowMs(),
  };
  
  feverState.triggers.push(trigger);
  feverState.level = Math.min(1, feverState.level + clampedContribution);
  
  if (feverState.level > feverState.peakLevel) {
    feverState.peakLevel = feverState.level;
    feverState.peakAt = nowMs();
    if (feverState.level > stats.peakLevel) {
      stats.peakLevel = feverState.level;
    }
  }
  
  if (!feverState.startedAt && feverState.level > 0) {
    feverState.startedAt = nowMs();
  }
  
  stats.totalTriggers++;
  updateFeverMode();
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.FEVER_TRIGGER_ADDED,
      {
        eventType: WORMEventType.FEVER_TRIGGER_ADDED,
        message: `Fever trigger added: ${reason}`,
        data: { triggerId: trigger.triggerId, subsystem, contribution: clampedContribution, newLevel: feverState.level },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
  
  return trigger;
}

export async function resolveFeverTrigger(triggerId: UniqueId): Promise<boolean> {
  const triggerIndex = feverState.triggers.findIndex(t => t.triggerId === triggerId);
  if (triggerIndex === -1) return false;
  
  const trigger = feverState.triggers[triggerIndex];
  trigger.resolvedAt = nowMs();
  
  feverState.level = Math.max(0, feverState.level - trigger.contribution);
  feverState.triggers.splice(triggerIndex, 1);
  
  stats.totalResolved++;
  updateFeverMode();
  
  if (feverState.level < config.resolutionCascadeThreshold) {
    resolutionCascadeTriggered = false;
  }
  if (feverState.level < config.skeletonModeThreshold) {
    skeletonModeTriggered = false;
  }
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.FEVER_TRIGGER_RESOLVED,
      {
        eventType: WORMEventType.FEVER_TRIGGER_RESOLVED,
        message: `Fever trigger resolved`,
        data: { triggerId, newLevel: feverState.level },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
  
  return true;
}

export async function handleATPExhaustion(subsystem: SubsystemClass, level: number): Promise<void> {
  await addFeverTrigger(
    subsystem,
    `ATP exhaustion in ${subsystem} (level ${level})`,
    config.atpExhaustionContribution
  );
}

export async function handleMismatchDetected(subsystem: SubsystemClass, mismatchId: UniqueId): Promise<void> {
  await addFeverTrigger(
    subsystem,
    `Mismatch detected: ${mismatchId}`,
    config.mismatchContribution
  );
}

export async function handleCascadeStorm(): Promise<void> {
  await addFeverTrigger(
    SubsystemClass.IMMUNE,
    'Cascade storm detected',
    config.cascadeStormContribution
  );
}

export function getFeverState(): FeverState {
  return { ...feverState, triggers: [...feverState.triggers] };
}

export function getFeverLevel(): number {
  return feverState.level;
}

export function getFeverModeValue(): FeverMode {
  return feverState.mode;
}

export function isInFever(): boolean {
  return feverState.mode !== FeverMode.NORMAL;
}

export function getFeverStats(): {
  initialized: boolean;
  monitoring: boolean;
  currentLevel: number;
  currentMode: FeverMode;
  activeTriggers: number;
  totalTriggers: number;
  totalResolved: number;
  resolutionCascadesStarted: number;
  skeletonModeEntries: number;
  peakLevel: number;
} {
  return {
    initialized,
    monitoring,
    currentLevel: feverState.level,
    currentMode: feverState.mode,
    activeTriggers: feverState.triggers.length,
    ...stats,
  };
}

export async function resetFeverState(): Promise<void> {
  feverState = {
    level: 0,
    mode: FeverMode.NORMAL,
    triggers: [],
    peakLevel: 0,
  };
  resolutionCascadeTriggered = false;
  skeletonModeTriggered = false;
}

export function resetFeverResponse(): void {
  stopFeverMonitoring();
  feverState = { level: 0, mode: FeverMode.NORMAL, triggers: [], peakLevel: 0 };
  resolutionCascadeTriggered = false;
  skeletonModeTriggered = false;
  onSkeletonModeCallback = null;
  stats = { totalTriggers: 0, totalResolved: 0, resolutionCascadesStarted: 0, skeletonModeEntries: 0, peakLevel: 0 };
  config = { ...DEFAULT_CONFIG };
  initialized = false;
}
