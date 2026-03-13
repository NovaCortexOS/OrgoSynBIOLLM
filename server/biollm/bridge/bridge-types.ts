/**
 * BILATERAL BRIDGE TYPES — Cross-Hemisphere Communication Protocol
 * 
 * The bridge is a nerve fiber (corpus callosum), not a state merge.
 * Each hemisphere sends sensory signals to the other, and the receiving
 * hemisphere processes them through its own manifold.
 * 
 * Fire-and-forget: neither hemisphere depends on the other being online.
 */

import type { BabelCoordinate } from '../learning/learning-types';

// ═══════════════════════════════════════════════════════════════════════════════
// CROSS-HEMISPHERE PACKET — The signal that crosses the bridge
// ═══════════════════════════════════════════════════════════════════════════════

export type CrossHemisphereEventType =
  | 'BASIN_BORN'           // A new basin was created via pollination
  | 'HIGH_TENSION'         // JSD exceeded threshold — voices strongly disagree
  | 'RUMINATION_COMPLETE'  // Recursive self-query resolved
  | 'CORRIDOR_FORMED'      // Hebbian corridor strengthened past threshold
  | 'FILING_INGESTED';     // SEC filing processed through gastric system

export interface CrossHemisphereEvent {
  type: CrossHemisphereEventType;
  basinAnchor?: string;         // Semantic label of the involved basin
  coordinates?: BabelCoordinate; // Where in the manifold the event occurred
  tension?: number;              // JSD at the moment of the event
  thought?: string;              // The query/thought that triggered it
  hierarchyLevel?: number;       // Basin level if BASIN_BORN
  parentAnchors?: string[];      // Parent basin anchors if BASIN_BORN
}

export interface ManifoldDigest {
  basinCount: number;
  topCoActivations: { pairKey: string; count: number }[];
  dominantBasin: string;
  kuramotoR: number;
  maxHierarchyLevel: number;
  connectomeHash?: string;
}

export interface CrossHemispherePacket {
  /** Which hemisphere sent this */
  sourceInstance: string;  // 'BIOLLM' | 'V3NSE' | custom identifier
  /** Monotonic timestamp */
  timestamp: number;
  /** Organism tick at emission */
  tick: number;
  /** The event that triggered this packet */
  event: CrossHemisphereEvent;
  /** Compressed manifold state snapshot */
  manifoldDigest: ManifoldDigest;
  /** Protocol version for forward compatibility */
  protocolVersion: 1;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BRIDGE CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface BridgeConfig {
  /** URL of the peer hemisphere (e.g., https://v3nse.up.railway.app) */
  peerUrl: string | null;
  /** Whether the bridge is enabled */
  enabled: boolean;
  /** Ticks between periodic digest emissions (~5s at 10 ticks/s) */
  emitInterval: number;
  /** Maximum retries for failed POST */
  maxRetries: number;
  /** Timeout for POST requests in ms */
  requestTimeoutMs: number;
  /** This instance's identity */
  instanceId: string;
}

export const DEFAULT_BRIDGE_CONFIG: BridgeConfig = {
  peerUrl: process.env.BILATERAL_PEER_URL || null,
  enabled: process.env.BILATERAL_ENABLED !== 'false' && !!process.env.BILATERAL_PEER_URL,
  emitInterval: parseInt(process.env.BILATERAL_EMIT_INTERVAL || '50', 10),
  maxRetries: 2,
  requestTimeoutMs: 5000,
  instanceId: process.env.BILATERAL_INSTANCE_ID || 'BIOLLM',
};

// ═══════════════════════════════════════════════════════════════════════════════
// BRIDGE STATUS — For the /api/bridge/status endpoint
// ═══════════════════════════════════════════════════════════════════════════════

export interface BridgeStatus {
  enabled: boolean;
  peerUrl: string | null;
  instanceId: string;
  /** Total packets sent to peer */
  packetsSent: number;
  /** Total packets received from peer */
  packetsReceived: number;
  /** Total send failures */
  sendFailures: number;
  /** Last successful send timestamp */
  lastSendAt: number | null;
  /** Last successful receive timestamp */
  lastReceiveAt: number | null;
  /** Last received manifold digest from peer */
  peerDigest: ManifoldDigest | null;
  /** Last error message */
  lastError: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BRIDGE RECEIPT — For WORM audit trail
// ═══════════════════════════════════════════════════════════════════════════════

export interface BridgeReceipt {
  direction: 'SENT' | 'RECEIVED';
  packet: CrossHemispherePacket;
  processedAt: number;
  routingResult?: {
    winningBasin: string | null;
    confidence: number;
    coActivations: string[];
  };
}
