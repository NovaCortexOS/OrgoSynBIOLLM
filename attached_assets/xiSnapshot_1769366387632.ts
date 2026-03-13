/**
 * Xi Snapshot — Read-Only State Accessor
 * =======================================
 * 
 * Provides a stable, read-only snapshot of the Xi Memory Bank's
 * current cognitive and homeostatic state for NovaOracle inspection.
 * 
 * CONSTITUTIONAL CONSTRAINTS:
 * - READ-ONLY: No mutations to Xi, XT5, NICS, or trading state
 * - PURE SENSE TOOL: Returns data without side effects
 * - PERFORMANCE: Uses existing cached/aggregated structures
 * 
 * @module server/xi/xiSnapshot
 */

import { getEventBus } from '../eventbus';
import { getGTESubscriber } from '../lib/gteSubscriber';
import { XI_MEMORY_BANK } from './XiMemoryBank';

export interface XiSnapshot {
  timestamp: number;
  crisisSeverity: 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE' | 'CRITICAL';
  macroRegime: string;
  recentAlerts: string[];
  homeostasisScore: number;
  lastUpdateMsAgo: number;
  consolidationPhase: string;
  traceCount: number;
  cognitionCount: number;
}

export interface XiBusState {
  healthy: boolean;
  totalEvents: number;
  lastEventTimestamp: number | null;
  activeSubscriptions: number;
  uptimeMs: number;
}

export interface GTEStats {
  totalReceived: number;
  totalStored: number;
  bufferUsage: string;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
}

function deriveCrisisSeverity(gteStats: {
  bySeverity: Record<string, number>;
}): 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE' | 'CRITICAL' {
  const fatal = gteStats.bySeverity['FATAL'] || 0;
  const error = gteStats.bySeverity['ERROR'] || 0;
  const warning = gteStats.bySeverity['WARNING'] || 0;
  
  if (fatal > 0) return 'CRITICAL';
  if (error > 2) return 'SEVERE';
  if (error > 0) return 'MODERATE';
  if (warning > 3) return 'MILD';
  return 'NONE';
}

function deriveHomeostasisScore(gteStats: {
  bySeverity: Record<string, number>;
  totalReceived: number;
}): number {
  const fatal = gteStats.bySeverity['FATAL'] || 0;
  const error = gteStats.bySeverity['ERROR'] || 0;
  const warning = gteStats.bySeverity['WARNING'] || 0;
  const total = gteStats.totalReceived || 1;
  
  const problemRatio = (fatal * 3 + error * 2 + warning) / total;
  const score = Math.max(0, Math.min(1, 1 - problemRatio));
  
  return Math.round(score * 100) / 100;
}

function deriveRecentAlerts(gteStats: {
  bySeverity: Record<string, number>;
  bySource: Record<string, number>;
}): string[] {
  const alerts: string[] = [];
  
  if ((gteStats.bySeverity['FATAL'] || 0) > 0) {
    alerts.push('FATAL events detected');
  }
  if ((gteStats.bySeverity['ERROR'] || 0) > 0) {
    alerts.push(`${gteStats.bySeverity['ERROR']} ERROR events`);
  }
  if ((gteStats.bySeverity['WARNING'] || 0) > 2) {
    alerts.push(`${gteStats.bySeverity['WARNING']} WARNING events`);
  }
  
  return alerts;
}

export function getXiSnapshot(): XiSnapshot {
  const gte = getGTESubscriber();
  const gteStats = gte.getStats();
  const xiStats = XI_MEMORY_BANK.getStats();
  
  const newestTrace = gte.getRecent(1)[0];
  const lastUpdateMsAgo = newestTrace 
    ? Date.now() - newestTrace.timestamp 
    : -1;
  
  const consolidationState = xiStats.consolidationState;
  
  return {
    timestamp: Date.now(),
    crisisSeverity: deriveCrisisSeverity(gteStats),
    macroRegime: 'STABLE',
    recentAlerts: deriveRecentAlerts(gteStats),
    homeostasisScore: deriveHomeostasisScore(gteStats),
    lastUpdateMsAgo,
    consolidationPhase: consolidationState.currentPhase,
    traceCount: xiStats.traceCount,
    cognitionCount: xiStats.cognitionCount,
  };
}

export function getXiBusState(): XiBusState {
  const bus = getEventBus();
  const busStats = bus.getStats();
  
  return {
    healthy: busStats.healthy,
    totalEvents: busStats.totalPublished,
    lastEventTimestamp: busStats.lastEventAt,
    activeSubscriptions: busStats.activeSubscriptions,
    uptimeMs: busStats.uptimeMs,
  };
}

export function getGTEStatsSnapshot(): GTEStats {
  const gte = getGTESubscriber();
  const stats = gte.getStats();
  
  return {
    totalReceived: stats.totalReceived,
    totalStored: stats.totalStored,
    bufferUsage: `${((stats.bufferSize / stats.bufferCapacity) * 100).toFixed(1)}%`,
    byCategory: { ...stats.byCategory },
    bySeverity: { ...stats.bySeverity },
  };
}
