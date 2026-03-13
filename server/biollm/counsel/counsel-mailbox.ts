/**
 * COUNSEL MAILBOX — Append-Only Packet Queue
 * 
 * The mailbox is the durable channel between Counsel (the diagnostician)
 * and the Counsel VM (the executor). Packets are enqueued by diagnostic
 * routines and consumed one-per-tick by the VM.
 * 
 * The mailbox is append-only: packets are never modified after enqueue.
 * Consumed packets move to the executed/rejected history for audit.
 * 
 * In STASIS mode, the mailbox accepts writes but the VM stops consuming.
 * Pending packets accumulate for human review.
 */

import type { CounselPacket, CounselMailboxStats, CounselExecResult } from './counsel-types';
import { getCounselMode, isConsumptionPermitted } from './counsel-governance';
import { createHash } from 'crypto';

// ═══════════════════════════════════════════════════════════════════════════════
// MAILBOX STATE
// ═══════════════════════════════════════════════════════════════════════════════

const pendingQueue: CounselPacket[] = [];
const executedHistory: CounselExecResult[] = [];
const rejectedHistory: Array<{ packet: CounselPacket; reason: string; at: number }> = [];

let totalEnqueued = 0;
let totalExecuted = 0;
let totalRejected = 0;
let totalSkippedObserveOnly = 0;
let lastExecutedTick: number | null = null;
let lastEnqueuedTick: number | null = null;

const MAX_PENDING = 200;      // Cap pending queue
const MAX_HISTORY = 100;       // Cap execution history
const MAX_REJECTED = 50;       // Cap rejected history

// ═══════════════════════════════════════════════════════════════════════════════
// ENQUEUE — Write a packet to the mailbox
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Enqueue a morphogenic packet for execution.
 * Always succeeds unless the queue is full.
 * Returns the packet ID.
 */
export function enqueueCounselPacket(packet: CounselPacket): string {
  // Cap queue size to prevent unbounded growth
  if (pendingQueue.length >= MAX_PENDING) {
    // Drop oldest P2 (background) packets first
    const p2Idx = pendingQueue.findIndex(p => p.intent.priority === 'P2');
    if (p2Idx >= 0) {
      pendingQueue.splice(p2Idx, 1);
    } else {
      // Queue full of P0/P1 — drop oldest
      pendingQueue.shift();
    }
  }
  
  pendingQueue.push(packet);
  totalEnqueued++;
  lastEnqueuedTick = packet.createdAtTick;
  
  return packet.id;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEQUEUE — Consume the next packet (respects mode)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Dequeue the highest-priority pending packet.
 * Returns null if:
 * - Queue is empty
 * - Mode is STASIS (consumption halted)
 */
export function dequeueCounselPacket(): CounselPacket | null {
  if (!isConsumptionPermitted()) return null;
  if (pendingQueue.length === 0) return null;
  
  // Priority ordering: P0 first, then P1, then P2
  const p0Idx = pendingQueue.findIndex(p => p.intent.priority === 'P0');
  if (p0Idx >= 0) return pendingQueue.splice(p0Idx, 1)[0];
  
  const p1Idx = pendingQueue.findIndex(p => p.intent.priority === 'P1');
  if (p1Idx >= 0) return pendingQueue.splice(p1Idx, 1)[0];
  
  return pendingQueue.shift()!;
}

// ═══════════════════════════════════════════════════════════════════════════════
// RECORD — Track execution results
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Record an execution result in history.
 */
export function recordExecution(result: CounselExecResult): void {
  executedHistory.push(result);
  totalExecuted++;
  lastExecutedTick = result.timestamp;
  
  if (executedHistory.length > MAX_HISTORY) {
    executedHistory.splice(0, executedHistory.length - MAX_HISTORY);
  }
}

/**
 * Record a rejection (packet was blocked by governance).
 */
export function recordRejection(packet: CounselPacket, reason: string): void {
  rejectedHistory.push({ packet, reason, at: Date.now() });
  totalRejected++;
  
  if (rejectedHistory.length > MAX_REJECTED) {
    rejectedHistory.splice(0, rejectedHistory.length - MAX_REJECTED);
  }
}

/**
 * Record a skip (mutative ops blocked in OBSERVE_ONLY mode).
 */
export function recordObserveOnlySkip(): void {
  totalSkippedObserveOnly++;
}

// ═══════════════════════════════════════════════════════════════════════════════
// QUERY — Read mailbox state
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * View pending packets without consuming them.
 */
export function peekPendingPackets(): CounselPacket[] {
  return [...pendingQueue];
}

/**
 * Get recent execution history.
 */
export function getExecutionHistory(limit: number = 20): CounselExecResult[] {
  return executedHistory.slice(-limit);
}

/**
 * Get recent rejections.
 */
export function getRejectionHistory(limit: number = 10) {
  return rejectedHistory.slice(-limit);
}

/**
 * Get mailbox statistics.
 */
export function getMailboxStats(): CounselMailboxStats {
  return {
    pending: pendingQueue.length,
    executed: totalExecuted,
    rejected: totalRejected,
    skippedObserveOnly: totalSkippedObserveOnly,
    lastExecutedTick,
    lastEnqueuedTick,
    mode: getCounselMode(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate a unique packet ID.
 */
export function generatePacketId(): string {
  return `cp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generate a context hash from organism state snapshot.
 */
export function generateContextHash(stateSnapshot: Record<string, any>): string {
  const json = JSON.stringify(stateSnapshot, Object.keys(stateSnapshot).sort());
  return createHash('sha256').update(json).digest('hex').slice(0, 16);
}
