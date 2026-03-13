/* ============================================================
   SENTINEL-X: EPHEMERAL STORE
   In-memory storage for observations - no persistent database
   
   This is deliberately ephemeral to maintain zero-authority.
   ============================================================ */

import {
  SentinelAlert,
  NodeHealthObservation,
  WormChainObservation,
  MeshTopologyObservation,
  StoreStats,
  NodeClass,
  NodeStatus,
  WormChainStatus
} from "@shared/schema";

export interface MeshSnapshot {
  snapshotId: string;
  nodes: NodeHealthObservation[];
  totalNodes: number;
  healthyNodes: number;
  degradedNodes: number;
  unhealthyNodes: number;
  unreachableNodes: number;
  overallStatus: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  timestamp: number;
}

export interface WORMSnapshot {
  snapshotId: string;
  nodes: WormChainObservation[];
  totalNodes: number;
  nodesWithWORM: number;
  nodesReachable: number;
  longestChain: number;
  shortestChain: number;
  integrityValid: number;
  integrityInvalid: number;
  timestamp: number;
}

export interface Anomaly {
  anomalyId: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedNodes: string[];
  description: string;
  detectedAt: number;
  acknowledged: boolean;
  data?: Record<string, unknown>;
}

const MAX_SNAPSHOTS = 100;
const MAX_ANOMALIES = 500;
const MAX_ALERTS = 200;

const observations = new Map<string, NodeHealthObservation>();
const wormChains = new Map<string, WormChainObservation>();
const alerts: SentinelAlert[] = [];
const meshHistory: MeshTopologyObservation[] = [];
const meshSnapshots: MeshSnapshot[] = [];
const wormSnapshots: WORMSnapshot[] = [];
const anomalies: Anomaly[] = [];

const startTime = Date.now();
let totalObservations = 0;
let lastObservationAt: number | null = null;

export function getStoreStats(): StoreStats {
  return {
    uptimeMs: Date.now() - startTime,
    nodesObserved: observations.size,
    totalObservations: totalObservations,
    meshSnapshots: meshSnapshots.length,
    wormSnapshots: wormSnapshots.length,
    anomaliesDetected: anomalies.length,
    lastObservationAt: lastObservationAt,
    unacknowledgedAlerts: alerts.filter(a => !a.acknowledged).length,
    llmEnabled: !!(process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY),
    manifestValid: true,
    manifestViolations: [],
    ts: Date.now(),
  };
}

export function getAllLatestObservations(): Map<string, NodeHealthObservation> {
  return observations;
}

export function getLatestObservationsArray(): NodeHealthObservation[] {
  return Array.from(observations.values());
}

export function updateObservation(nodeId: string, obs: NodeHealthObservation) {
  observations.set(nodeId, obs);
  totalObservations++;
  lastObservationAt = Date.now();
}

export function getAllWormChains(): Map<string, WormChainObservation> {
  return wormChains;
}

export function getWormChainsArray(): WormChainObservation[] {
  return Array.from(wormChains.values());
}

export function updateWormChain(nodeId: string, chain: WormChainObservation) {
  wormChains.set(nodeId, chain);
}

export function getRecentAlerts(limit: number): SentinelAlert[] {
  return alerts.slice(0, limit);
}

export function getUnacknowledgedAlerts(): SentinelAlert[] {
  return alerts.filter(a => !a.acknowledged);
}

export function addAlert(alert: SentinelAlert) {
  alerts.unshift(alert);
  if (alerts.length > MAX_ALERTS) alerts.pop();
}

export function acknowledgeAlert(alertId: string, by: string) {
  const alert = alerts.find(a => a.alertId === alertId);
  if (alert) {
    alert.acknowledged = true;
    alert.acknowledgedAt = Date.now();
    alert.acknowledgedBy = by;
  }
}

export function getMeshHistory(limit: number): MeshTopologyObservation[] {
  return meshHistory.slice(0, limit);
}

export function getLatestMeshSnapshot(): MeshSnapshot | null {
  return meshSnapshots[0] || null;
}

export function addMeshSnapshot(snapshot: MeshSnapshot) {
  meshSnapshots.unshift(snapshot);
  if (meshSnapshots.length > MAX_SNAPSHOTS) meshSnapshots.pop();
  
  for (const node of snapshot.nodes) {
    observations.set(node.nodeId, node);
  }
  
  lastObservationAt = Date.now();
}

export function getMeshSnapshotHistory(limit: number = 10): MeshSnapshot[] {
  return meshSnapshots.slice(0, limit);
}

export function getLatestWORMSnapshot(): WORMSnapshot | null {
  return wormSnapshots[0] || null;
}

export function addWORMSnapshot(snapshot: WORMSnapshot) {
  wormSnapshots.unshift(snapshot);
  if (wormSnapshots.length > MAX_SNAPSHOTS) wormSnapshots.pop();
  
  for (const node of snapshot.nodes) {
    wormChains.set(node.nodeId, node);
  }
}

export function getWORMSnapshotHistory(limit: number = 10): WORMSnapshot[] {
  return wormSnapshots.slice(0, limit);
}

export function addAnomaly(anomaly: Anomaly) {
  anomalies.unshift(anomaly);
  if (anomalies.length > MAX_ANOMALIES) anomalies.pop();
}

export function getAnomalies(limit: number = 50): Anomaly[] {
  return anomalies.slice(0, limit);
}

export function getUnacknowledgedAnomalies(): Anomaly[] {
  return anomalies.filter(a => !a.acknowledged);
}

export function incrementObservations(): void {
  totalObservations++;
}

export function clearAllData() {
  observations.clear();
  wormChains.clear();
  alerts.length = 0;
  meshHistory.length = 0;
  meshSnapshots.length = 0;
  wormSnapshots.length = 0;
  anomalies.length = 0;
}

export function pruneExpiredData() {
  // Not implemented for MVP
}

export const ephemeralStore = {
  getStoreStats,
  getAllLatestObservations,
  getLatestObservationsArray,
  updateObservation,
  getAllWormChains,
  getWormChainsArray,
  updateWormChain,
  getRecentAlerts,
  getUnacknowledgedAlerts,
  addAlert,
  acknowledgeAlert,
  getMeshHistory,
  getLatestMeshSnapshot,
  addMeshSnapshot,
  getMeshSnapshotHistory,
  getLatestWORMSnapshot,
  addWORMSnapshot,
  getWORMSnapshotHistory,
  addAnomaly,
  getAnomalies,
  getUnacknowledgedAnomalies,
  incrementObservations,
  clearAllData,
  pruneExpiredData,
};
