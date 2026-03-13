/**
 * L5 HEARTBEAT CHECKPOINT - WORM Integration
 * 
 * Manages periodic WORM checkpoints for organism heartbeat auditability.
 * Checkpoints are emitted every CHECKPOINT_INTERVAL_TICKS (100 ticks = 10 seconds).
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 */

import { HeartbeatCheckpoint } from './heartbeat-types';
import { createCSN1Sentinel, CSN1Sentinel } from '../../unified-geometry/sentinel/csn-1';

// ═══════════════════════════════════════════════════════════════════════════
// CHECKPOINT LOGGER
// ═══════════════════════════════════════════════════════════════════════════

let sentinel: CSN1Sentinel | null = null;

/**
 * Initialize the checkpoint logger with a CSN-1 sentinel
 */
export function initCheckpointLogger(csn1: CSN1Sentinel): void {
  sentinel = csn1;
  console.log('[HEARTBEAT-CHECKPOINT] Logger initialized with CSN-1 sentinel');
}

/**
 * Log a heartbeat checkpoint to the WORM audit trail
 */
export function logHeartbeatCheckpoint(checkpoint: HeartbeatCheckpoint): void {
  if (!sentinel) {
    console.warn('[HEARTBEAT-CHECKPOINT] No sentinel configured - checkpoint not logged');
    return;
  }
  
  // Emit to WORM with checkpoint data as payload
  const receipt = sentinel.emitWORMReceipt('HEARTBEAT_CHECKPOINT', {
    tick: checkpoint.tick,
    timestamp: checkpoint.timestamp,
    lorenzState: checkpoint.lorenzState,
    fatigueSnapshot: checkpoint.fatigueSnapshot,
    sleepPressure: checkpoint.sleepPressure,
    idleTickCount: checkpoint.idleTickCount,
    basinDrift: checkpoint.basinDrift,
    chainHash: checkpoint.hash,
    previousChainHash: checkpoint.previousCheckpointHash,
  });
  
  // Log success
  if (checkpoint.tick % 1000 === 0) {
    console.log(`[HEARTBEAT-CHECKPOINT] Logged checkpoint at tick ${checkpoint.tick}, WORM receipt: ${receipt.id}`);
  }
}

/**
 * Log a tributary proposal to the WORM audit trail
 */
export function logTributaryProposal(proposal: {
  center: { u: number; v: number; w: number };
  pressure: number;
  queryCount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  tga1Decision?: string;
}): void {
  if (!sentinel) {
    console.warn('[HEARTBEAT-CHECKPOINT] No sentinel configured - tributary proposal not logged');
    return;
  }
  
  sentinel.emitWORMReceipt('TRIBUTARY_PROPOSAL', {
    ...proposal,
    timestamp: Date.now(),
  });
  
  console.log(`[HEARTBEAT-CHECKPOINT] Logged tributary proposal at (${proposal.center.u}, ${proposal.center.v}, ${proposal.center.w}) with status ${proposal.status}`);
}

/**
 * Get checkpoint logger status
 */
export function getCheckpointLoggerStatus(): { initialized: boolean } {
  return {
    initialized: sentinel !== null,
  };
}
