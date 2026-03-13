/* ============================================================
   SENTINEL-X: WORM CHAIN OBSERVER
   Monitors immutable audit trails across all governance nodes
   ============================================================ */

import { WormChainObservation, WormChainStatus } from "@shared/schema";
import { getDeployedNodes, type NodeEntry } from "../governance/node-registry";
import {
  updateWormChain,
  addWORMSnapshot,
  addAnomaly,
  getLatestWORMSnapshot,
  getWORMSnapshotHistory,
  type WORMSnapshot,
  type Anomaly,
} from "../core/ephemeral-store";

let pollingInterval: NodeJS.Timeout | null = null;
let previousSnapshot: WORMSnapshot | null = null;

export function startWORMPolling(intervalMs: number) {
  if (pollingInterval) clearInterval(pollingInterval);
  console.log(`[WORMObserver] Starting WORM polling every ${intervalMs}ms`);
  pollingInterval = setInterval(observeAllWORM, intervalMs);
  observeAllWORM();
}

export function stopWORMPolling() {
  if (pollingInterval) clearInterval(pollingInterval);
  pollingInterval = null;
}

async function observeNodeWORM(node: NodeEntry): Promise<WormChainObservation> {
  if (!node.baseUrl) {
    return {
      nodeId: node.nodeId,
      observedAt: Date.now(),
      lastReceiptId: null,
      lastReceiptHash: null,
      lastSequenceNumber: 0,
      totalReceipts: 0,
      chainIntegrity: "UNKNOWN",
    };
  }
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    const wormPath = node.wormPath || '/api/worm/chain/status';
    let response = await fetch(`${node.baseUrl}${wormPath}`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'X-Observer': 'SENTINEL-X',
        'Accept': 'application/json',
      },
    }).catch(() => null);
    
    if (!response || response.status === 404) {
      response = await fetch(`${node.baseUrl}/api/worm`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'X-Observer': 'SENTINEL-X',
          'Accept': 'application/json',
        },
      });
    }
    
    clearTimeout(timeoutId);
    
    if (!response || !response.ok) {
      if (response?.status === 404) {
        return {
          nodeId: node.nodeId,
          observedAt: Date.now(),
          lastReceiptId: null,
          lastReceiptHash: null,
          lastSequenceNumber: 0,
          totalReceipts: 0,
          chainIntegrity: "UNKNOWN",
        };
      }
      
      return {
        nodeId: node.nodeId,
        observedAt: Date.now(),
        lastReceiptId: null,
        lastReceiptHash: null,
        lastSequenceNumber: 0,
        totalReceipts: 0,
        chainIntegrity: "DEGRADED",
      };
    }
    
    const wormData = await response.json();
    
    return {
      nodeId: node.nodeId,
      observedAt: Date.now(),
      lastReceiptId: wormData.lastReceiptId || wormData.latestId || null,
      lastReceiptHash: wormData.lastReceiptHash || wormData.latestHash || null,
      lastSequenceNumber: wormData.sequence || wormData.lastSequenceNumber || 0,
      totalReceipts: wormData.totalReceipts || wormData.count || 0,
      chainIntegrity: wormData.chainIntegrity || wormData.integrity || "INTACT",
      constitutionalHash: wormData.constitutionalHash,
      signingKeyId: wormData.signingKeyId,
      signingKeyActive: wormData.signingKeyActive,
    };
    
  } catch (error) {
    return {
      nodeId: node.nodeId,
      observedAt: Date.now(),
      lastReceiptId: null,
      lastReceiptHash: null,
      lastSequenceNumber: 0,
      totalReceipts: 0,
      chainIntegrity: "UNKNOWN",
    };
  }
}

export async function observeAllWORM(): Promise<WORMSnapshot> {
  console.log("[WORMObserver] Observing WORM chains...");
  
  const deployedNodes = getDeployedNodes().filter(n => n.class !== 'OBSERVER');
  const nodeStatuses = await Promise.all(
    deployedNodes.map(node => observeNodeWORM(node))
  );
  
  for (const status of nodeStatuses) {
    updateWormChain(status.nodeId, status);
  }
  
  const nodesWithWORM = nodeStatuses.filter(n => n.totalReceipts > 0).length;
  const nodesReachable = nodeStatuses.filter(n => 
    n.chainIntegrity !== 'UNKNOWN'
  ).length;
  
  const chainLengths = nodeStatuses
    .filter(n => n.totalReceipts > 0)
    .map(n => n.lastSequenceNumber);
  
  const longestChain = chainLengths.length > 0 ? Math.max(...chainLengths) : 0;
  const shortestChain = chainLengths.length > 0 ? Math.min(...chainLengths) : 0;
  
  const integrityValid = nodeStatuses.filter(n => n.chainIntegrity === 'INTACT').length;
  const integrityInvalid = nodeStatuses.filter(n => 
    n.chainIntegrity === 'CORRUPTED' || n.chainIntegrity === 'DEGRADED'
  ).length;
  
  const snapshot: WORMSnapshot = {
    snapshotId: `WORM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nodes: nodeStatuses,
    totalNodes: nodeStatuses.length,
    nodesWithWORM,
    nodesReachable,
    longestChain,
    shortestChain,
    integrityValid,
    integrityInvalid,
    timestamp: Date.now(),
  };
  
  addWORMSnapshot(snapshot);
  
  console.log(`[WORMObserver] WORM observation complete:`);
  console.log(`[WORMObserver]   Nodes with WORM: ${nodesWithWORM}/${nodeStatuses.length}`);
  console.log(`[WORMObserver]   Chain lengths: ${shortestChain} - ${longestChain}`);
  if (integrityValid > 0) console.log(`[WORMObserver]   Integrity valid: ${integrityValid}`);
  if (integrityInvalid > 0) console.log(`[WORMObserver]   Integrity INVALID: ${integrityInvalid}`);
  
  const anomalies = detectWORMAnomalies(snapshot, previousSnapshot || undefined);
  for (const anomaly of anomalies) {
    addAnomaly(anomaly);
  }
  
  previousSnapshot = snapshot;
  
  return snapshot;
}

export function detectWORMAnomalies(
  currentSnapshot: WORMSnapshot,
  prevSnapshot?: WORMSnapshot
): Anomaly[] {
  const anomalies: Anomaly[] = [];
  
  const invalidNodes = currentSnapshot.nodes.filter(n => 
    n.chainIntegrity === 'CORRUPTED'
  );
  if (invalidNodes.length > 0) {
    anomalies.push({
      anomalyId: `WORM-ANOM-${Date.now()}-integrity`,
      type: 'INTEGRITY_FAILURE',
      severity: 'CRITICAL',
      affectedNodes: invalidNodes.map(n => n.nodeId),
      description: `WORM chain integrity failure detected on ${invalidNodes.length} node(s)`,
      detectedAt: Date.now(),
      acknowledged: false,
      data: {
        nodes: invalidNodes.map(n => ({
          nodeId: n.nodeId,
          chainIntegrity: n.chainIntegrity,
        })),
      },
    });
  }
  
  const unreachableNodes = currentSnapshot.nodes.filter(n => 
    n.chainIntegrity === 'UNKNOWN'
  );
  if (unreachableNodes.length > 0) {
    anomalies.push({
      anomalyId: `WORM-ANOM-${Date.now()}-unreachable`,
      type: 'WORM_UNREACHABLE',
      severity: 'HIGH',
      affectedNodes: unreachableNodes.map(n => n.nodeId),
      description: `WORM endpoint unreachable on ${unreachableNodes.length} node(s)`,
      detectedAt: Date.now(),
      acknowledged: false,
      data: {
        nodes: unreachableNodes.map(n => ({
          nodeId: n.nodeId,
        })),
      },
    });
  }
  
  if (currentSnapshot.nodesWithWORM >= 2) {
    const gap = currentSnapshot.longestChain - currentSnapshot.shortestChain;
    if (gap > 10) {
      anomalies.push({
        anomalyId: `WORM-ANOM-${Date.now()}-gap`,
        type: 'CHAIN_GAP',
        severity: 'MEDIUM',
        affectedNodes: currentSnapshot.nodes
          .filter(n => n.totalReceipts > 0)
          .map(n => n.nodeId),
        description: `Significant WORM chain length gap detected: ${gap} receipts`,
        detectedAt: Date.now(),
        acknowledged: false,
        data: {
          longestChain: currentSnapshot.longestChain,
          shortestChain: currentSnapshot.shortestChain,
          gap,
        },
      });
    }
  }
  
  return anomalies;
}

export function getWORMStatus(): WORMSnapshot | null {
  return getLatestWORMSnapshot();
}

export function getWORMHistory(limit: number = 10): WORMSnapshot[] {
  return getWORMSnapshotHistory(limit);
}

export { type WORMSnapshot };
