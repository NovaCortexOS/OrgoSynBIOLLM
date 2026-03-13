/**
 * BILATERAL HEMISPHERE BRIDGE — Corpus Callosum
 * 
 * Connects two BioLLM instances (hemispheres) via REST.
 * Each hemisphere sends sensory signals to the other;
 * the receiver processes them through its own manifold.
 * 
 * Fire-and-forget with retry. Neither hemisphere depends on
 * the other being online. The bridge is a nerve fiber, not a brain merge.
 */

import type {
  CrossHemispherePacket,
  CrossHemisphereEvent,
  ManifoldDigest,
  BridgeConfig,
  BridgeStatus,
  BridgeReceipt,
} from './bridge-types';
import { DEFAULT_BRIDGE_CONFIG } from './bridge-types';
import type { BabelCoordinate } from '../learning/learning-types';

// NOTE: DO NOT import from organism/basin or processing here.
// hemisphere-bridge is imported by pollination-engine, creating a circular dependency
// if we import back from organism/basin. Instead, buildManifoldDigest uses lazy
// module access to avoid the cycle at import time.

// ═══════════════════════════════════════════════════════════════════════════════
// BRIDGE SINGLETON
// ═══════════════════════════════════════════════════════════════════════════════

class HemisphereBridge {
  private config: BridgeConfig;

  // Counters
  private packetsSent = 0;
  private packetsReceived = 0;
  private sendFailures = 0;
  private lastSendAt: number | null = null;
  private lastReceiveAt: number | null = null;
  private lastError: string | null = null;

  // Peer state
  private peerDigest: ManifoldDigest | null = null;

  // Tick tracking for periodic digest emission
  private lastDigestEmitTick = 0;

  // Audit trail (ring buffer of recent receipts)
  private receiptBuffer: BridgeReceipt[] = [];
  private readonly MAX_RECEIPTS = 100;

  // Diagnostic counters for debugging send path
  private digestAttempts = 0;
  private digestEarlyReturns = 0;
  private digestBuilds = 0;
  private lastDigestError: string | null = null;

  constructor(config?: Partial<BridgeConfig>) {
    this.config = { ...DEFAULT_BRIDGE_CONFIG, ...config };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // EMITTER — Send packets to the peer hemisphere
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Emit a cross-hemisphere packet for a significant event.
   * Fire-and-forget: never blocks the caller.
   */
  async emitEvent(event: CrossHemisphereEvent, tick: number): Promise<void> {
    if (!this.config.enabled || !this.config.peerUrl) return;

    const digest = await this.buildManifoldDigest();

    const packet: CrossHemispherePacket = {
      sourceInstance: this.config.instanceId,
      timestamp: Date.now(),
      tick,
      event,
      manifoldDigest: digest,
      protocolVersion: 1,
    };

    // Fire-and-forget with retry
    this.sendPacket(packet).catch(() => { /* swallowed — already logged in sendPacket */ });
  }

  /**
   * Emit a periodic manifold digest (called from heartbeat idle handler).
   * Only emits if enough ticks have passed since the last emission.
   */
  async emitPeriodicDigest(tick: number): Promise<void> {
    this.digestAttempts++;
    if (!this.config.enabled || !this.config.peerUrl) {
      this.digestEarlyReturns++;
      return;
    }
    if (tick - this.lastDigestEmitTick < this.config.emitInterval) {
      this.digestEarlyReturns++;
      return;
    }

    this.lastDigestEmitTick = tick;

    try {
      this.digestBuilds++;
      const digest = await this.buildManifoldDigest();

      const packet: CrossHemispherePacket = {
        sourceInstance: this.config.instanceId,
        timestamp: Date.now(),
        tick,
        event: {
          type: 'CORRIDOR_FORMED', // Generic "I'm alive" heartbeat event
          thought: `Periodic digest from ${this.config.instanceId}`,
        },
        manifoldDigest: digest,
        protocolVersion: 1,
      };

      await this.sendPacket(packet);
    } catch (err) {
      this.lastDigestError = err instanceof Error ? err.message : String(err);
    }
  }

  /**
   * POST a packet to the peer hemisphere with retry.
   * CSN2: stable IDEMP+BODYHASH computed once before retry loop.
   * Fresh NONCE+TS+SIG per attempt so retries don't trigger nonce replay,
   * but the receiver can deduplicate via IDEMP.
   */
  private async sendPacket(packet: CrossHemispherePacket): Promise<void> {
    const url = `${this.config.peerUrl}/api/bridge/receive`;
    const bridgePath = '/api/bridge/receive';
    let lastErr: Error | null = null;

    // Compute stable envelope fields once (IDEMP derived from bodyhash+kid).
    // If this fails but CSN2 is enabled, retry inside the loop so a transient
    // init issue doesn't silently send unsigned packets to a strict receiver.
    let stableFields: { bodyhash: string; idemp: string; kid: string } | null = null;
    let csn2Enabled = false;
    try {
      const { prepareEnvelope, getCSN2Config } = require('../../csn2/envelope');
      csn2Enabled = getCSN2Config().enabled;
      stableFields = prepareEnvelope(packet);
    } catch {
      // CSN2 module not available — send unsigned
    }

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        // If CSN2 is enabled but stable fields failed pre-loop, retry here
        if (csn2Enabled && !stableFields) {
          try {
            const { prepareEnvelope } = require('../../csn2/envelope');
            stableFields = prepareEnvelope(packet);
          } catch {}
        }

        // Fresh nonce + timestamp + signature per attempt
        let attemptHeaders: Record<string, string> = {};
        if (stableFields) {
          try {
            const { signAttempt } = require('../../csn2/envelope');
            attemptHeaders = signAttempt(stableFields, 'POST', bridgePath);
          } catch {}
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.config.requestTimeoutMs);

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...attemptHeaders },
          body: JSON.stringify(packet),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          this.packetsSent++;
          this.lastSendAt = Date.now();
          this.lastError = null;

          this.pushReceipt({ direction: 'SENT', packet, processedAt: Date.now() });

          if (this.packetsSent % 10 === 1) {
            console.log(`[BRIDGE] Sent packet #${this.packetsSent} to ${this.config.peerUrl} (event=${packet.event.type})`);
          }
          return;
        }

        lastErr = new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
      }
    }

    // All retries exhausted
    this.sendFailures++;
    this.lastError = lastErr?.message ?? 'Unknown error';

    if (this.sendFailures % 20 === 1) {
      console.warn(`[BRIDGE] Send failed (${this.sendFailures} total): ${this.lastError}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RECEIVER — Process incoming packets from the peer hemisphere
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Process an incoming CrossHemispherePacket from the peer.
   * Routes the event's thought through the local manifold for cross-hemisphere learning.
   */
  async receivePacket(packet: CrossHemispherePacket): Promise<{
    accepted: boolean;
    routingResult?: { winningBasin: string | null; confidence: number; coActivations: string[] };
  }> {
    // Validate
    if (!packet || packet.protocolVersion !== 1) {
      return { accepted: false };
    }

    this.packetsReceived++;
    this.lastReceiveAt = Date.now();
    this.peerDigest = packet.manifoldDigest;

    if (packet.manifoldDigest.connectomeHash && this.packetsReceived % 1000 === 1) {
      try {
        const { computeConnectomeHash } = require('../organism/mode-layer/connectome-registry');
        const localHash = computeConnectomeHash();
        const peerHash = packet.manifoldDigest.connectomeHash;
        const match = localHash === peerHash;
        console.log(`[BRIDGE] Genome ${match ? 'MATCH' : 'DIVERGED'}: local=${localHash} peer=${peerHash}`);
      } catch {}
    }

    // Route the thought through the local manifold (if present)
    let routingResult: { winningBasin: string | null; confidence: number; coActivations: string[] } | undefined;

    if (packet.event.thought) {
      try {
        routingResult = await this.routeThroughLocalManifold(packet.event.thought);
      } catch (err) {
        console.warn(`[BRIDGE] Local routing failed for peer thought: ${err}`);
      }
    }

    this.pushReceipt({
      direction: 'RECEIVED',
      packet,
      processedAt: Date.now(),
      routingResult,
    });

    if (this.packetsReceived % 10 === 1) {
      console.log(
        `[BRIDGE] Received packet #${this.packetsReceived} from ${packet.sourceInstance} ` +
        `(event=${packet.event.type}, peerBasins=${packet.manifoldDigest.basinCount})`
      );
    }

    return { accepted: true, routingResult };
  }

  /**
   * Route a peer's thought through the local manifold.
   * This is analogous to how the intra-learning bridge routes DMN thoughts.
   * Cross-hemisphere co-activations are tracked separately.
   */
  private async routeThroughLocalManifold(thought: string): Promise<{
    winningBasin: string | null;
    confidence: number;
    coActivations: string[];
  }> {
    try {
      // Dynamic import to avoid circular dependencies
      const { getGlobalBasinEngine } = await import('../organism/basin/neural-basin');
      const basinEngine = getGlobalBasinEngine();

      // Try to get embedding-derived coordinates
      let queryCoord: { u: number; v: number; w: number } | null = null;
      try {
        const { isEmbeddingReady, embed } = await import('../organism/manifold/embedding-organ');
        const { projectToManifold } = await import('../organism/manifold/jl-procrustes');
        if (isEmbeddingReady()) {
          const vec = await embed(thought);
          const result = projectToManifold(vec);
          queryCoord = {
            u: result.coordinate.u / 255,
            v: result.coordinate.v / 255,
            w: result.coordinate.w / 255,
          };
        }
      } catch {
        // Fall through to hash-based routing below
      }

      if (!queryCoord) {
        // Simple hash fallback
        let hash = 0;
        for (let i = 0; i < thought.length; i++) {
          hash = ((hash << 5) - hash + thought.charCodeAt(i)) | 0;
        }
        queryCoord = {
          u: ((hash & 0xFF) / 255),
          v: (((hash >> 8) & 0xFF) / 255),
          w: (((hash >> 16) & 0xFF) / 255),
        };
      }

      // Find nearest basins and activate them
      const nearest = basinEngine.findNearestBasin(queryCoord);
      const allBasins = basinEngine.getAllBasins();

      // Activate top basins within range
      const activatedIds: string[] = [];
      for (const basin of allBasins) {
        const du = basin.center.u - queryCoord.u;
        const dv = basin.center.v - queryCoord.v;
        const dw = (basin.center.w ?? 0) - (queryCoord.w ?? 0);
        const dist = Math.sqrt(du * du + dv * dv + dw * dw);
        if (dist < basin.radius * 2) {
          basinEngine.activateBasin(basin.id, 0);
          activatedIds.push(basin.id);
          if (activatedIds.length >= 5) break; // Cap at 5 co-activations
        }
      }

      return {
        winningBasin: nearest?.basin.id ?? null,
        confidence: nearest ? Math.max(0, 1 - nearest.distance) : 0,
        coActivations: activatedIds,
      };
    } catch (err) {
      return { winningBasin: null, confidence: 0, coActivations: [] };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MANIFOLD DIGEST — Compressed snapshot of local state
  // ═══════════════════════════════════════════════════════════════════════════

  // Lazy-loaded references to avoid circular imports at module load time
  // (hemisphere-bridge ← pollination-engine ← hemisphere-bridge cycle)
  private _lazyBasinEngine: any = null;
  private _lazyPollinationEngine: any = null;
  private _lazyTrajectoryBuffer: any = null;

  private async buildManifoldDigest(): Promise<ManifoldDigest> {
    try {
      // Lazy-load modules on first call (avoids circular dependency at import time)
      if (!this._lazyBasinEngine) {
        const mod = require('../organism/basin/neural-basin');
        this._lazyBasinEngine = mod.getGlobalBasinEngine;
      }
      if (!this._lazyPollinationEngine) {
        const mod = require('../organism/basin/pollination-engine');
        this._lazyPollinationEngine = mod.getGlobalPollinationEngine;
      }
      if (!this._lazyTrajectoryBuffer) {
        const mod = require('../processing/trajectory-buffer');
        this._lazyTrajectoryBuffer = mod.getTrajectoryBuffer;
      }

      const basinEngine = this._lazyBasinEngine();
      const pollinationEngine = this._lazyPollinationEngine();

      let connectomeHash: string | undefined;
      try {
        const { computeConnectomeHash } = require('../organism/mode-layer/connectome-registry');
        connectomeHash = computeConnectomeHash();
      } catch {}

      const allBasins = basinEngine.getAllBasins();
      const coActivationStats = pollinationEngine.getCoActivationStats(basinEngine);

      // Find dominant basin (most activations)
      let dominantBasin = 'NONE';
      let maxActivations = 0;
      for (const basin of allBasins) {
        if (basin.activationCount > maxActivations) {
          maxActivations = basin.activationCount;
          dominantBasin = basin.anchor;
        }
      }

      // Get Kuramoto synchrony if trajectory buffer is available
      let kuramotoR = 0;
      try {
        const buffer = this._lazyTrajectoryBuffer();
        kuramotoR = buffer.getSynchrony();
      } catch {
        // Trajectory buffer may not be available
      }

      return {
        basinCount: allBasins.length,
        topCoActivations: coActivationStats.slice(0, 5).map((s: any) => ({
          pairKey: s.pairKey,
          count: s.count,
        })),
        dominantBasin,
        kuramotoR,
        maxHierarchyLevel: Math.max(...allBasins.map((b: any) => b.hierarchyLevel), 0),
        connectomeHash,
      };
    } catch (e) {
      this.lastDigestError = `buildManifoldDigest: ${e instanceof Error ? e.message : String(e)}`;
      return {
        basinCount: 0,
        topCoActivations: [],
        dominantBasin: 'UNKNOWN',
        kuramotoR: 0,
        maxHierarchyLevel: 0,
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STATUS / RECEIPTS
  // ═══════════════════════════════════════════════════════════════════════════

  getStatus(): BridgeStatus & { _diagnostic?: any } {
    return {
      enabled: this.config.enabled,
      peerUrl: this.config.peerUrl,
      instanceId: this.config.instanceId,
      packetsSent: this.packetsSent,
      packetsReceived: this.packetsReceived,
      sendFailures: this.sendFailures,
      lastSendAt: this.lastSendAt,
      lastReceiveAt: this.lastReceiveAt,
      peerDigest: this.peerDigest,
      lastError: this.lastError,
      _diagnostic: {
        digestAttempts: this.digestAttempts,
        digestEarlyReturns: this.digestEarlyReturns,
        digestBuilds: this.digestBuilds,
        lastDigestError: this.lastDigestError,
        emitInterval: this.config.emitInterval,
        lastDigestEmitTick: this.lastDigestEmitTick,
      },
    };
  }

  getRecentReceipts(): BridgeReceipt[] {
    return [...this.receiptBuffer];
  }

  getPeerDigest(): ManifoldDigest | null {
    return this.peerDigest;
  }

  getConfig(): BridgeConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<BridgeConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  private pushReceipt(receipt: BridgeReceipt): void {
    this.receiptBuffer.push(receipt);
    if (this.receiptBuffer.length > this.MAX_RECEIPTS) {
      this.receiptBuffer = this.receiptBuffer.slice(-this.MAX_RECEIPTS / 2);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════════════

let globalBridge: HemisphereBridge | null = null;

export function getHemisphereBridge(): HemisphereBridge {
  if (!globalBridge) {
    globalBridge = new HemisphereBridge();
  }
  return globalBridge;
}

export function initializeBridge(config?: Partial<BridgeConfig>): HemisphereBridge {
  globalBridge = new HemisphereBridge(config);
  
  if (globalBridge.getConfig().enabled) {
    console.log(`[BRIDGE] Hemisphere bridge initialized — peer: ${globalBridge.getConfig().peerUrl}`);
  } else {
    console.log('[BRIDGE] Hemisphere bridge initialized — DISABLED (no BILATERAL_PEER_URL)');
  }
  
  return globalBridge;
}
