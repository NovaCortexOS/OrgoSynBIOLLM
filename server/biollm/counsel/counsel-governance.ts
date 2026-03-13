/**
 * COUNSEL GOVERNANCE — The Kill Switch
 * 
 * Three modes control the organism's self-modification capability:
 * 
 * ACTIVE — Full opcodes. The organism self-modifies through gene expression.
 *   Counsel packets execute EXPRESS, SILENCE, METHYLATE, DISPOSE, etc.
 * 
 * OBSERVE_ONLY — Counsel diagnoses and writes packets but VM refuses mutative ops.
 *   Only ASSERT, WATCH, and READ execute. Pending packets accumulate for review.
 *   This is the DEFAULT on boot — the organism never self-modifies without
 *   explicit human authorization.
 * 
 * STASIS — Mailbox stops being consumed entirely. The organism freezes its
 *   genetic configuration. Keeps routing, keeps thinking, stops adapting.
 * 
 * The kill switch is NOT "shut down the organism." It's "stop reading prescriptions."
 * The organism continues at whatever state it's in. It just stops growing.
 */

import type { CounselMode } from './counsel-types';

// ═══════════════════════════════════════════════════════════════════════════════
// GOVERNANCE STATE
// ═══════════════════════════════════════════════════════════════════════════════

let currentMode: CounselMode = 'OBSERVE_ONLY'; // SAFE DEFAULT
let modeChangedAt: number = Date.now();
let modeChangedAtTick: number = 0;
let modeChangeHistory: Array<{ from: CounselMode; to: CounselMode; at: number; tick: number }> = [];

// ═══════════════════════════════════════════════════════════════════════════════
// MODE CONTROL
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get the current Counsel mode.
 */
export function getCounselMode(): CounselMode {
  return currentMode;
}

/**
 * Set the Counsel mode. Returns the previous mode.
 * 
 * Transitions:
 * - STASIS → OBSERVE_ONLY: safe (start reading but not executing)
 * - OBSERVE_ONLY → ACTIVE: requires explicit intent (starts executing)
 * - ACTIVE → OBSERVE_ONLY: immediate (stops executing, keeps reading)
 * - ACTIVE → STASIS: immediate (stops everything)
 * - Any → same: no-op
 */
export function setCounselMode(mode: CounselMode, tick?: number): CounselMode {
  const prev = currentMode;
  if (prev === mode) return prev;
  
  currentMode = mode;
  modeChangedAt = Date.now();
  modeChangedAtTick = tick || 0;
  
  // Keep bounded history
  modeChangeHistory.push({ from: prev, to: mode, at: modeChangedAt, tick: modeChangedAtTick });
  if (modeChangeHistory.length > 50) {
    modeChangeHistory = modeChangeHistory.slice(-25);
  }
  
  console.log(`[COUNSEL/GOVERNANCE] Mode changed: ${prev} → ${mode} at tick ${tick || '?'}`);
  
  return prev;
}

/**
 * Check if mutative operations are permitted in the current mode.
 */
export function isMutationPermitted(): boolean {
  return currentMode === 'ACTIVE';
}

/**
 * Check if the mailbox should be consumed (dequeued) in the current mode.
 */
export function isConsumptionPermitted(): boolean {
  return currentMode !== 'STASIS';
}

/**
 * Get governance status for monitoring/API.
 */
export function getCounselGovernanceStatus() {
  return {
    mode: currentMode,
    modeChangedAt,
    modeChangedAtTick,
    mutationPermitted: isMutationPermitted(),
    consumptionPermitted: isConsumptionPermitted(),
    history: modeChangeHistory.slice(-10),
  };
}
