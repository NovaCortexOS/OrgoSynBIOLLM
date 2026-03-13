/**
 * Hardening Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  BindingError,
  SacredBoundaryConfig,
  initSacredBoundary,
  isSacredBoundaryInitialized,
  enforceSacredBoundary,
  checkTierIIIOperation,
  getSacredBoundaryStats,
  resetSacredBoundary,
} from './sacred-boundary';

export {
  LockdownState,
  LockdownChallenge,
  LockdownSession,
  getCurrentLockdownState,
  isInLockdown,
  isSealed,
  initiateLockdown,
  issueChallenge,
  respondToChallenge,
  sealLockdown,
  releaseLockdown,
  getCurrentSession,
  getLockdownHistory,
  getLockdownStats,
  resetLockdown,
} from './lockdown';

export {
  GateAuthCallback,
  ATPCostCallback,
  setGateAuthCallback,
  setATPCostCallback,
  emitGatedSignal,
  authorizeCascade,
  getSignalATPCost,
  getCascadeTierRequirement,
  resetGatedEmitter,
} from './gated-emitter';

export {
  ResetPriority,
  resetAllCSN3Components,
  resetSignalingLayer,
  resetCascadeLayer,
  resetFeverLayer,
  resetSecurityLayer,
  getResetPriorities,
  addResetPriority,
} from './idempotent';

export {
  CascadeEvent,
  SpiralAction,
  recordCascadeStart,
  detectSpiral,
  enforceSpiralPolicy,
  isSpiralDetected,
  getLastSpiralAction,
  getSpiralStats,
  resetSpiralDetection,
} from './spiral-detection';

import { initSacredBoundary } from './sacred-boundary';

export interface HardeningConfig {
  failClosed: boolean;
  enableSpiralDetection: boolean;
}

const DEFAULT_CONFIG: HardeningConfig = {
  failClosed: true,
  enableSpiralDetection: true,
};

let initialized = false;

export function initHardening(config: Partial<HardeningConfig> = {}): void {
  if (initialized) return;
  
  const mergedConfig = { ...DEFAULT_CONFIG, ...config };
  
  initSacredBoundary({
    failClosed: mergedConfig.failClosed,
    logViolations: true,
    throwOnViolation: mergedConfig.failClosed,
  });
  
  initialized = true;
}

export function isHardeningInitialized(): boolean {
  return initialized;
}

export function resetHardening(): void {
  initialized = false;
}
