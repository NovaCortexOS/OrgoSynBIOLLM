/**
 * SX1 API ROUTES — Proprioceptive Endpoints
 * 
 * L5 DIRECTIVE COMPLIANCE:
 * - Separate from PAP routes (non-interfering)
 * - Read-only data access
 * - SSE stream from ledger output (not raw taps)
 * 
 * Endpoints:
 * - GET /api/sx1/witness/latest    → Current receipt + vector
 * - GET /api/sx1/witness/stream    → SSE stream of receipts
 * - GET /api/sx1/witness/history   → Recent receipts
 * - GET /api/sx1/replay/:tick      → Reconstruct from canonical chain
 * - GET /api/sx1/health            → SX1 subsystem health
 */

import { Router, Request, Response } from 'express';
import {
  witnessCurrentState,
  getLatestReceipt,
  getAllReceipts,
  getReceiptByTick,
  getLedgerLength,
  verifyLedgerIntegrity,
  verifyDerivability,
} from './index';
import { getLastSomaticState } from './sx1-feedback';
import type {
  WitnessLatestResponse,
  WitnessStreamEvent,
  ReplayResponse,
  Tick,
  PainSignal,
  SomaticState,
} from './sx1-types';

export const sx1Router = Router();

// =============================================================================
// SSE SUBSCRIBERS
// =============================================================================

interface SSEClient {
  id: string;
  res: Response;
}

let sseClients: SSEClient[] = [];
let sseCounter = 0;

/**
 * Broadcast witness receipt to all SSE clients.
 */
export function broadcastWitness(receipt: any): void {
  const event: WitnessStreamEvent = {
    type: 'witness',
    receipt,
  };
  
  const data = `data: ${JSON.stringify(event)}\n\n`;
  
  sseClients.forEach(client => {
    try {
      client.res.write(data);
    } catch {
      // Client disconnected, will be cleaned up
    }
  });
}

// =============================================================================
// ENDPOINTS
// =============================================================================

/**
 * GET /api/sx1/witness/latest
 * Returns the most recent witness receipt.
 */
sx1Router.get('/witness/latest', (_req: Request, res: Response) => {
  const latest = getLatestReceipt();
  
  const response: WitnessLatestResponse = {
    latest,
    ledgerLength: getLedgerLength(),
  };
  
  res.json(response);
});

/**
 * GET /api/sx1/witness/history
 * Returns all receipts in the bounded ledger.
 */
sx1Router.get('/witness/history', (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const receipts = getAllReceipts();
  
  // Return most recent first
  const limited = receipts.slice(-limit).reverse();
  
  res.json({
    receipts: limited,
    total: receipts.length,
    limit,
  });
});

/**
 * GET /api/sx1/witness/stream
 * SSE stream of witness receipts.
 */
sx1Router.get('/witness/stream', (req: Request, res: Response) => {
  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  
  // Register client
  const clientId = `sx1-sse-${++sseCounter}`;
  const client: SSEClient = { id: clientId, res };
  sseClients.push(client);
  
  // Send initial receipt
  const latest = getLatestReceipt();
  if (latest) {
    const event: WitnessStreamEvent = { type: 'witness', receipt: latest };
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }
  
  // Heartbeat
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 30000);
  
  // Cleanup on disconnect
  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients = sseClients.filter(c => c.id !== clientId);
  });
});

/**
 * GET /api/sx1/replay/:tick
 * Reconstruct receipt from canonical chain.
 */
sx1Router.get('/replay/:tick', (req: Request, res: Response) => {
  const tick = parseInt(req.params.tick) as Tick;
  
  if (isNaN(tick)) {
    res.status(400).json({ error: 'Invalid tick parameter' });
    return;
  }
  
  const receipt = getReceiptByTick(tick);
  
  const response: ReplayResponse = {
    tick,
    receipt,
    reconstructedFromCanonical: receipt !== null,
  };
  
  // Verify derivability if receipt exists
  if (receipt) {
    const pain = verifyDerivability(receipt);
    if (pain) {
      res.status(422).json({
        ...response,
        painSignal: pain,
        reconstructedFromCanonical: false,
      });
      return;
    }
  }
  
  res.json(response);
});

/**
 * GET /api/sx1/health
 * SX1 subsystem health check.
 */
sx1Router.get('/health', (_req: Request, res: Response) => {
  const painSignal = verifyLedgerIntegrity();
  const latest = getLatestReceipt();
  
  const health = {
    status: painSignal ? 'DEGRADED' : 'HEALTHY',
    ledgerLength: getLedgerLength(),
    latestTick: latest?.tick ?? null,
    chainIntact: painSignal === null,
    painSignal,
    sseClients: sseClients.length,
  };
  
  res.status(painSignal ? 503 : 200).json(health);
});

/**
 * POST /api/sx1/witness/sample
 * Trigger a new witness sample (for testing/debugging).
 */
sx1Router.post('/witness/sample', (_req: Request, res: Response) => {
  const receipt = witnessCurrentState();
  
  if (!receipt) {
    res.status(503).json({
      error: 'Cannot sample proprioceptive state',
      reason: 'Canonical sources unavailable',
    });
    return;
  }
  
  // Broadcast to SSE clients
  broadcastWitness(receipt);
  
  res.json({
    success: true,
    receipt,
  });
});

// =============================================================================
// SOMATIC STATE ENDPOINTS (NEW - from Patch 2)
// =============================================================================

interface SomaticResponse {
  success: boolean;
  timestamp: number;
  data: SomaticState | null;
  message?: string;
}

interface SomaticSummary {
  hasState: boolean;
  tick: number | null;
  age: number | null;
  winner: string | null;
  routingStatus: string;
  candidateCount: number;
  stressLevel: string;
  stress: number;
  cognitiveLoad: string;
  coherence: number;
  entropy: number;
  recommendations: {
    needsClarification: boolean;
    shouldDampen: boolean;
    shouldAllowMore: boolean;
  };
  witnessChainLength: number;
  chainValid: boolean;
}

/**
 * GET /api/sx1/somatic
 * Full somatic state from the feedback system.
 */
sx1Router.get('/somatic', (_req: Request, res: Response) => {
  const state = getLastSomaticState();
  
  const response: SomaticResponse = state
    ? {
        success: true,
        timestamp: Date.now(),
        data: state,
      }
    : {
        success: false,
        timestamp: Date.now(),
        data: null,
        message: 'No somatic state available. Process a telemetry snapshot first.',
      };
  
  res.json(response);
});

/**
 * GET /api/sx1/somatic/summary
 * Condensed somatic state for dashboard display.
 */
sx1Router.get('/somatic/summary', (_req: Request, res: Response) => {
  const state = getLastSomaticState();
  const chainIntegrity = verifyLedgerIntegrity();
  
  if (!state) {
    res.json({
      hasState: false,
      tick: null,
      age: null,
      winner: null,
      routingStatus: 'UNKNOWN',
      candidateCount: 0,
      stressLevel: 'unknown',
      stress: 0,
      cognitiveLoad: 'unknown',
      coherence: 0,
      entropy: 0,
      recommendations: {
        needsClarification: false,
        shouldDampen: false,
        shouldAllowMore: false,
      },
      witnessChainLength: getLedgerLength(),
      chainValid: chainIntegrity === null,
    } satisfies SomaticSummary);
    return;
  }
  
  const summary: SomaticSummary = {
    hasState: true,
    tick: state.tick as number,
    age: Date.now() - (state.timestamp as number),
    winner: state.winner,
    routingStatus: state.routingStatus,
    candidateCount: state.candidateCount,
    stressLevel: state.stressLevel,
    stress: state.stress,
    cognitiveLoad: state.cognitiveLoad,
    coherence: state.coherence,
    entropy: state.entropy,
    recommendations: {
      needsClarification: state.needsClarification,
      shouldDampen: state.shouldDampen,
      shouldAllowMore: state.shouldAllowMore,
    },
    witnessChainLength: getLedgerLength(),
    chainValid: chainIntegrity === null,
  };
  
  res.json(summary);
});

// =============================================================================
// INTRA-LEARNING BRIDGE (DMN → Basin Learning)
// =============================================================================

import { 
  getIntraLearningState, 
  getIntraLearningConfig, 
  setIntraLearningConfig,
  getFailureClusterState,
  clearFailureClusters,
  getCandidateOverlayState,
  getPromotedCandidates,
} from './intra-learning-bridge';

/**
 * GET /api/sx1/intra-learning
 * Get intra-learning state and telemetry.
 */
sx1Router.get('/intra-learning', (_req: Request, res: Response) => {
  const state = getIntraLearningState();
  const config = getIntraLearningConfig();
  
  res.json({
    success: true,
    state,
    config,
    summary: {
      learningEfficiency: state.thoughtsRouted > 0 
        ? state.learningEventsGenerated / state.thoughtsRouted 
        : 0,
      routingSuccessRate: state.thoughtsRouted > 0 
        ? state.routingSuccesses / state.thoughtsRouted 
        : 0,
      blockedBreakdown: {
        stress: state.learningBlockedByStress,
        coherence: state.learningBlockedByCoherence,
        entropy: state.learningBlockedByEntropy,
      },
    },
  });
});

/**
 * POST /api/sx1/intra-learning/config
 * Update intra-learning configuration.
 */
sx1Router.post('/intra-learning/config', (req: Request, res: Response) => {
  const newConfig = req.body;
  setIntraLearningConfig(newConfig);
  res.json({ success: true, config: getIntraLearningConfig() });
});

/**
 * GET /api/sx1/intra-learning/clusters
 * Get failure cluster state for monitoring cold-start emergence.
 */
sx1Router.get('/intra-learning/clusters', (_req: Request, res: Response) => {
  const clusterState = getFailureClusterState();
  const intraState = getIntraLearningState();
  
  res.json({
    success: true,
    ...clusterState,
    candidateProposalsEmitted: intraState.candidateProposalsEmitted,
    routingFailures: intraState.routingFailures,
    routingSuccesses: intraState.routingSuccesses,
    successRate: intraState.thoughtsRouted > 0 
      ? intraState.routingSuccesses / intraState.thoughtsRouted 
      : 0,
  });
});

/**
 * POST /api/sx1/intra-learning/clusters/clear
 * Clear failure clusters (for testing).
 */
sx1Router.post('/intra-learning/clusters/clear', (_req: Request, res: Response) => {
  clearFailureClusters();
  res.json({ success: true, message: 'Failure clusters cleared' });
});

/**
 * GET /api/sx1/intra-learning/overlay
 * Get candidate overlay state - the shadow routing layer.
 */
sx1Router.get('/intra-learning/overlay', (_req: Request, res: Response) => {
  const overlayState = getCandidateOverlayState();
  const promoted = getPromotedCandidates();
  
  res.json({
    success: true,
    ...overlayState,
    promotedReadyForBasinCreation: promoted.length,
    promoted: promoted.map(p => ({
      id: p.id,
      centroid: p.centroid,
      radius: p.radius,
      hits: p.hits,
    })),
  });
});

// =============================================================================
// ASSOCIATIVE TRAIL ENGINE ENDPOINTS
// =============================================================================

import {
  getAssociativeTrailStats,
  getAssociativeEdges,
  followAssociativeTrail,
  getAssociatedBasins,
  decayAssociations,
} from './intra-learning-bridge';

/**
 * GET /api/sx1/intra-learning/associations
 * Get associative trail engine state - how basins connect via co-activation.
 */
sx1Router.get('/intra-learning/associations', (_req: Request, res: Response) => {
  const stats = getAssociativeTrailStats();
  const edges = getAssociativeEdges();
  
  // Get top 20 strongest edges for visualization
  const topEdges = edges
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 20)
    .map(e => ({
      basinA: e.basinA,
      basinB: e.basinB,
      strength: e.strength.toFixed(3),
      coActivations: e.coActivations,
    }));
  
  res.json({
    success: true,
    stats,
    topEdges,
    totalEdges: edges.length,
  });
});

/**
 * GET /api/sx1/intra-learning/associations/trail/:basinId
 * Follow associative trail from a starting basin.
 */
sx1Router.get('/intra-learning/associations/trail/:basinId', (req: Request, res: Response) => {
  const { basinId } = req.params;
  const maxDepth = parseInt(req.query.depth as string) || 5;
  
  const trail = followAssociativeTrail(basinId, maxDepth);
  const associations = getAssociatedBasins(basinId);
  
  res.json({
    success: true,
    startBasin: basinId,
    trail,
    trailLength: trail.length,
    directAssociations: associations.slice(0, 10),
  });
});

/**
 * POST /api/sx1/intra-learning/associations/decay
 * Manually trigger association decay (normally happens automatically).
 */
sx1Router.post('/intra-learning/associations/decay', (req: Request, res: Response) => {
  const tick = req.body.tick || Date.now();
  const pruned = decayAssociations(tick);
  
  res.json({
    success: true,
    message: `Decayed associations, pruned ${pruned} weak edges`,
    stats: getAssociativeTrailStats(),
  });
});

// =============================================================================
// STANDALONE HANDLERS (For external mounting)
// =============================================================================

export function handleGetSomatic(_req: Request, res: Response): void {
  const state = getLastSomaticState();
  res.json(state ? { success: true, data: state } : { success: false, data: null });
}

export function handleGetSomaticSummary(_req: Request, res: Response): void {
  const state = getLastSomaticState();
  if (!state) {
    res.json({ hasState: false });
    return;
  }
  res.json({
    hasState: true,
    winner: state.winner,
    routingStatus: state.routingStatus,
    stressLevel: state.stressLevel,
    coherence: state.coherence,
    entropy: state.entropy,
  });
}
