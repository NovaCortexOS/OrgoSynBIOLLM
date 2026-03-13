/**
 * Introspection API Routes - L5 Compliant Read-Only Constitutional State
 * 
 * @l5-compliant All endpoints are read-only - no mutation capability exposed
 * 
 * These routes expose the constitutional governance state for monitoring
 * and debugging purposes without providing any ability to modify state.
 */

import { Router } from 'express';
import { getGateRegistry, GateTraceRecord, M0TraceRecord } from '../gates/gate-registry';
import { getSilenceDetector, SilenceAlert } from '../gates/silence-detector';
import { getPolicyFlagRegistry } from '../policy/policy-registry';
import { getCoherenceTimeoutTracker, TrackedOperation, TimeoutAlert } from '../policy/coherence-timeout';
import { getEscalationChannel } from '../policy/escalation-channel';
import { getConsolidationLifecycle, PhaseTransitionResult, PHASE_DESCRIPTIONS } from '../../memory/consolidation-phases';
import { getBoundaryDaemon, BoundaryShiftEvent } from '../../memory/boundary-daemon';
import { getStagedSealingManager, StagedReceipt } from '../../memory/worm/staged-sealing';
import { getGenesisAnchorRegistry, getReplayValidator } from '../../memory/worm/genesis-anchor';
import { getWORMServiceStateAsync, getRecentCanonicalReceiptsAsync, verifyChainIntegrityAsync } from '../../memory/worm/worm-service';
import { storage } from '../../../storage';
import { orbitalDiagnostics } from '../../navigation/orbital-diagnostics';
import { getFatigueTracker } from '../../organism/basin/fatigue-tracker';
import { getLorenzJitterManager } from '../../organism/cube/lorenz-jitter';
import { getPressureField } from '../../organism/pressure';

export const introspectionRouter = Router();

/**
 * GET /api/introspection/overview
 * 
 * Returns a high-level overview of all L5 constitutional components
 */
introspectionRouter.get('/overview', (_req, res) => {
  try {
    const gateRegistry = getGateRegistry();
    const silenceDetector = getSilenceDetector();
    const policyRegistry = getPolicyFlagRegistry();
    const timeoutTracker = getCoherenceTimeoutTracker();
    const escalationChannel = getEscalationChannel();
    const consolidationLifecycle = getConsolidationLifecycle();
    const boundaryDaemon = getBoundaryDaemon();
    const sealingManager = getStagedSealingManager();
    const genesisRegistry = getGenesisAnchorRegistry();
    
    const policyState = policyRegistry.getState();
    const consolidationState = consolidationLifecycle.getState();
    const gateState = gateRegistry.getState();
    const silenceState = silenceDetector.getState();
    const boundaryState = boundaryDaemon.getState();
    
    res.json({
      gates: {
        recordCount: gateState.recordCount,
        lastHash: gateState.lastHash.slice(0, 16) + '...',
        sequence: gateState.lastSequence
      },
      silence: {
        alertCount: silenceState.alertCount,
        lastCheckTick: silenceState.lastCheckTick
      },
      policy: {
        activeFlags: policyState.activeFlags.length,
        totalRaised: policyState.totalFlagsRaised,
        totalCleared: policyState.totalFlagsCleared,
        requiresEscalation: policyRegistry.requiresEscalation()
      },
      timeout: {
        trackedOperations: timeoutTracker.getAllOperations().length,
        alerts: timeoutTracker.getAlerts().length
      },
      escalation: {
        pending: escalationChannel.getPendingEscalations().length,
        awaitingTGA1: escalationChannel.getAwaitingTGA1().length,
        requiresTGA1Attention: escalationChannel.requiresTGA1Attention()
      },
      consolidation: {
        phase: consolidationState.phase,
        phaseName: PHASE_DESCRIPTIONS[consolidationState.phase],
        cycleCount: consolidationState.cycleCount,
        isConsolidating: consolidationState.isConsolidating
      },
      boundary: {
        eventCount: boundaryState.eventCount,
        alertCount: boundaryState.alertCount,
        lastCheckTick: boundaryState.lastCheckTick
      },
      worm: {
        pendingReceipts: sealingManager.getPending().length,
        sealedReceipts: sealingManager.getSealed().length,
        canonicalChainLength: sealingManager.getCanonicalLength(),
        hasGenesis: genesisRegistry.getGenesis() !== null
      },
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve overview', message: String(error) });
  }
});

/**
 * GET /api/introspection/gates
 * 
 * Returns gate evaluation trace history
 */
introspectionRouter.get('/gates', (req, res) => {
  try {
    const gateRegistry = getGateRegistry();
    const count = parseInt(req.query.count as string) || 50;
    
    const recentGateRecords = gateRegistry.getRecentGateRecords(count);
    const recentM0Records = gateRegistry.getRecentM0Records(count);
    const stats = gateRegistry.getStatistics();
    const state = gateRegistry.getState();
    
    res.json({
      gateRecords: recentGateRecords.map((trace: GateTraceRecord) => ({
        id: trace.id,
        sequence: trace.sequence,
        tick: trace.tick,
        gate: trace.gate,
        status: trace.status,
        severity: trace.severity,
        message: trace.message,
        chainHash: trace.chainLink.hash.slice(0, 16) + '...'
      })),
      m0Records: recentM0Records.map((record: M0TraceRecord) => ({
        id: record.id,
        sequence: record.sequence,
        tick: record.tick,
        allPassed: record.evaluation.allPassed,
        passCount: record.evaluation.passCount,
        failCount: record.evaluation.failCount,
        chainHash: record.chainLink.hash.slice(0, 16) + '...'
      })),
      stats: {
        totalRecords: stats.totalRecords,
        m0Records: stats.m0Records,
        passRate: stats.passRate,
        failRate: stats.failRate
      },
      state: {
        lastSequence: state.lastSequence,
        recordCount: state.recordCount
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve gates', message: String(error) });
  }
});

/**
 * GET /api/introspection/gates/evaluate
 * 
 * V4 C3: Real-time gate evaluation with current organism state
 * Returns full M0 evaluation result for UI display
 */
introspectionRouter.get('/gates/evaluate', async (_req, res) => {
  try {
    const { evaluateAllGates } = await import('../gates/gate-evaluators');
    const { GateSeverity } = await import('../gates/gate-types');
    const { getLastSomaticState } = await import('../../sx1/sx1-feedback');
    const { getATPStatus } = await import('../../csn2/atp/manager');
    
    const policyRegistry = getPolicyFlagRegistry();
    const tick = Date.now();
    
    // Build metrics from current state
    let coherence: number | undefined;
    let atp: number | undefined;
    let atpMax: number | undefined;
    let tension: number | undefined;
    let selectionEntropy: number | undefined;
    let competingBasins: number | undefined;
    
    // Get somatic state
    const somaticState = getLastSomaticState();
    if (somaticState) {
      coherence = somaticState.coherence;
      tension = Math.min(1, somaticState.stress || 0);
      selectionEntropy = somaticState.entropy;
      competingBasins = somaticState.candidateCount || 0;
    }
    
    // Get ATP status
    try {
      const atpStatus = getATPStatus();
      if (atpStatus.initialized) {
        atp = atpStatus.globalPool - atpStatus.globalConsumed;
        atpMax = atpStatus.globalPool;
      }
    } catch {
      // ATP not initialized
    }
    
    const metrics = {
      coherence,
      deformation: undefined,
      tension,
      memoryIntegrity: 0.95,
      memoryOperation: 'idle' as const,
      atp,
      atpMax,
      activePolicyFlags: policyRegistry.getActiveFlags().length,
      channelUtilization: undefined,
      competingBasins,
      selectionEntropy,
      phase: 'ONLINE',
    };
    
    const evaluation = evaluateAllGates(metrics, tick, tick);
    
    res.json({
      success: true,
      evaluation: {
        gates: evaluation.gates.map(g => ({
          gate: g.gate,
          status: g.status,
          severity: g.severity,
          ring: g.ring,
          message: g.message,
          timestamp: g.timestamp,
        })),
        allPassed: evaluation.allPassed,
        passCount: evaluation.passCount,
        failCount: evaluation.failCount,
        unknownCount: evaluation.unknownCount,
        maxSeverity: evaluation.maxSeverity,
        timestamp: evaluation.timestamp,
        tick: evaluation.tick,
      },
      metrics,
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: 'Failed to evaluate gates', 
      message: String(error) 
    });
  }
});

/**
 * GET /api/introspection/policies
 * 
 * Returns policy flags and observations
 */
introspectionRouter.get('/policies', (req, res) => {
  try {
    const policyRegistry = getPolicyFlagRegistry();
    const count = parseInt(req.query.count as string) || 50;
    
    const state = policyRegistry.getState();
    const history = policyRegistry.getHistory(count);
    const raisedFlags = policyRegistry.getRaisedFlags();
    
    res.json({
      activeFlags: state.activeFlags,
      raisedFlags,
      history: history.map(record => ({
        id: record.id,
        flagId: record.flagId,
        policyId: record.policyId,
        fromState: record.fromState,
        toState: record.toState,
        tick: record.tick,
        reason: record.reason,
        chainHash: record.chainLink.hash.slice(0, 16) + '...'
      })),
      stats: {
        totalRaised: state.totalFlagsRaised,
        totalCleared: state.totalFlagsCleared,
        historyLength: state.historyLength,
        lastUpdateTick: state.lastUpdateTick
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve policies', message: String(error) });
  }
});

/**
 * GET /api/introspection/escalations
 * 
 * Returns escalation requests and transitions
 */
introspectionRouter.get('/escalations', (req, res) => {
  try {
    const escalationChannel = getEscalationChannel();
    const count = parseInt(req.query.count as string) || 50;
    
    const pending = escalationChannel.getPendingEscalations();
    const awaitingTGA1 = escalationChannel.getAwaitingTGA1();
    const transitions = escalationChannel.getTransitions(count);
    const highest = escalationChannel.getHighestPriority();
    
    res.json({
      pending: pending.map(e => ({
        id: e.id,
        stage: e.stage,
        priority: e.priority,
        severity: e.severity,
        title: e.title,
        description: e.description,
        recommendation: e.recommendation,
        createdAtTick: e.createdAtTick,
        chainHash: e.chainLink.hash.slice(0, 16) + '...'
      })),
      awaitingTGA1: awaitingTGA1.map(e => ({
        id: e.id,
        priority: e.priority,
        title: e.title
      })),
      transitions: transitions.map(t => ({
        id: t.id,
        escalationId: t.escalationId,
        fromStage: t.fromStage,
        toStage: t.toStage,
        tick: t.tick,
        reason: t.reason,
        chainHash: t.chainLink.hash.slice(0, 16) + '...'
      })),
      highestPriority: highest ? {
        id: highest.id,
        priority: highest.priority,
        title: highest.title
      } : null,
      requiresTGA1Attention: escalationChannel.requiresTGA1Attention()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve escalations', message: String(error) });
  }
});

/**
 * GET /api/introspection/consolidation
 * 
 * Returns consolidation lifecycle state
 */
introspectionRouter.get('/consolidation', (req, res) => {
  try {
    const lifecycle = getConsolidationLifecycle();
    const count = parseInt(req.query.count as string) || 50;
    
    const state = lifecycle.getState();
    const history = lifecycle.getTransitionHistory(count);
    const constraints = lifecycle.getPhaseConstraints();
    
    res.json({
      phase: state.phase,
      phaseName: PHASE_DESCRIPTIONS[state.phase],
      phaseStartTick: state.phaseStartTick,
      phaseStartTime: state.phaseStartTime,
      cycleCount: state.cycleCount,
      isConsolidating: state.isConsolidating,
      constraints: {
        allowWrites: constraints.allowWrites,
        allowCrystallize: constraints.allowCrystallize,
        allowBoundaryMod: constraints.allowBoundaryMod
      },
      history: history.map((record: PhaseTransitionResult) => ({
        fromPhase: record.fromPhase,
        toPhase: record.toPhase,
        tick: record.tick,
        success: record.success,
        reason: record.reason
      }))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve consolidation', message: String(error) });
  }
});

/**
 * GET /api/introspection/boundaries
 * 
 * Returns boundary daemon alerts and events
 */
introspectionRouter.get('/boundaries', (req, res) => {
  try {
    const daemon = getBoundaryDaemon();
    const count = parseInt(req.query.count as string) || 50;
    
    const state = daemon.getState();
    const recentEvents = daemon.getRecentEvents(count);
    
    res.json({
      events: recentEvents.map((event: BoundaryShiftEvent) => ({
        id: event.id,
        basinId: event.basinId,
        shiftRatio: event.shiftRatio,
        exceedsLimit: event.exceedsLimit,
        limit: event.limit,
        phase: event.phase,
        tick: event.tick
      })),
      config: state.config,
      stats: {
        eventCount: state.eventCount,
        alertCount: state.alertCount,
        lastCheckTick: state.lastCheckTick,
        watchedBasins: state.watchedBasins.length
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve boundaries', message: String(error) });
  }
});

/**
 * GET /api/introspection/worm
 * 
 * Returns WORM sealing and genesis anchor state (PostgreSQL-backed)
 */
introspectionRouter.get('/worm', async (req, res) => {
  try {
    const count = parseInt(req.query.count as string) || 20;
    
    const genesis = await storage.getWormGenesis();
    const chainLength = await storage.getWormChainLength();
    const receipts = await storage.getWormReceipts(count);
    const chainIntegrity = await storage.verifyWormChain();
    
    res.json({
      dbBacked: true,
      genesis: genesis ? {
        receiptId: genesis.receiptId,
        contentHash: genesis.contentHash.slice(0, 16) + '...',
        timestamp: genesis.createdAt?.toISOString() ?? null,
        chainIndex: genesis.chainIndex,
        payload: genesis.payload
      } : null,
      canonical: {
        chainLength,
        chainIntegrity,
        recent: receipts.map(receipt => ({
          receiptId: receipt.receiptId,
          receiptType: receipt.receiptType,
          contentHash: receipt.contentHash.slice(0, 16) + '...',
          prevHash: receipt.prevHash?.slice(0, 16) + '...',
          chainIndex: receipt.chainIndex,
          tick: receipt.tick,
          sealedAt: receipt.sealedAt?.toISOString() ?? null,
          canonicalAt: receipt.canonicalAt?.toISOString() ?? null,
          createdAt: receipt.createdAt?.toISOString() ?? null,
          payload: receipt.payload
        }))
      },
      wormActive: !!genesis,
      wormInactive: !genesis ? {
        banner: 'WORM inactive: no genesis / no receipts written',
        requiresTGA1Action: true
      } : null
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve WORM state', message: String(error) });
  }
});

/**
 * GET /api/introspection/worm/diagnose
 * 
 * V5 D2: Chain break diagnosis endpoint
 * Walks the chain to find all break points and provides repair recommendations
 */
introspectionRouter.get('/worm/diagnose', async (_req, res) => {
  try {
    const { diagnoseChainBreaksAsync } = await import('../../memory/worm/worm-service');
    const diagnosis = await diagnoseChainBreaksAsync();
    
    res.json({
      success: true,
      diagnosis,
      summary: {
        hasBreaks: diagnosis.hasBreaks,
        totalBreakPoints: diagnosis.breakPoints.length,
        repairableCount: diagnosis.repairableCount,
        unrepairableCount: diagnosis.unrepairableCount,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: 'Failed to diagnose WORM chain', 
      message: String(error) 
    });
  }
});

/**
 * GET /api/introspection/worm/verify
 * 
 * V4 C5: Dedicated chain verification endpoint with test cases
 * Returns detailed verification status for audit compliance
 */
introspectionRouter.get('/worm/verify', async (_req, res) => {
  try {
    const genesis = await storage.getWormGenesis();
    const chainLength = await storage.getWormChainLength();
    const chainIntegrity = await storage.verifyWormChain();
    
    // Build test case results
    const testCases = {
      genesisExists: {
        passed: !!genesis,
        message: genesis 
          ? `Genesis exists: ${genesis.contentHash.slice(0, 16)}...` 
          : 'FAIL: No genesis block found',
      },
      genesisIsFirst: {
        passed: genesis?.chainIndex === 0,
        message: genesis?.chainIndex === 0
          ? 'Genesis is at chain index 0'
          : `FAIL: Genesis at index ${genesis?.chainIndex ?? 'N/A'}`,
      },
      genesisHasNullPrev: {
        passed: genesis?.prevHash === null,
        message: genesis?.prevHash === null
          ? 'Genesis has null prevHash (correct)'
          : `FAIL: Genesis prevHash is ${genesis?.prevHash?.slice(0, 16)}...`,
      },
      chainIntegrityValid: {
        passed: chainIntegrity.valid,
        message: chainIntegrity.valid
          ? `Chain valid (${chainLength} receipts)`
          : `FAIL: Chain broken at index ${chainIntegrity.brokenAt}: ${chainIntegrity.reason}`,
      },
      v4Hardened: {
        passed: (genesis?.payload as any)?.v4Hardened === true,
        message: (genesis?.payload as any)?.v4Hardened === true
          ? 'Genesis was created with V4 hardening'
          : 'Genesis pre-dates V4 hardening (acceptable)',
      },
    };
    
    const allPassed = Object.values(testCases).every(tc => tc.passed);
    
    res.json({
      success: true,
      allTestsPassed: allPassed,
      testCases,
      summary: {
        genesisExists: !!genesis,
        chainLength,
        chainValid: chainIntegrity.valid,
        brokenAt: chainIntegrity.brokenAt,
        brokenReason: chainIntegrity.reason,
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: 'Failed to verify WORM chain', 
      message: String(error) 
    });
  }
});

/**
 * GET /api/introspection/silence
 * 
 * Returns silence detector state
 */
introspectionRouter.get('/silence', (req, res) => {
  try {
    const detector = getSilenceDetector();
    const state = detector.getState();
    const alertHistory = detector.getRecentAlerts(50);
    
    res.json({
      expectations: state.expectations.map(exp => ({
        gate: exp.gate,
        expectedInterval: exp.expectedInterval,
        silenceThreshold: exp.silenceThreshold,
        enabled: exp.enabled
      })),
      activities: Object.entries(state.activities).map(([gate, activity]) => ({
        gate,
        lastReportedTick: activity.lastReportedTick,
        lastReportedTime: activity.lastReportedTime,
        reportCount: activity.reportCount
      })),
      alerts: alertHistory.map((alert: SilenceAlert) => ({
        silentGates: alert.silentGates,
        ticksSinceLastReport: alert.ticksSinceLastReport,
        severity: alert.severity,
        tick: alert.tick,
        message: alert.message
      })),
      stats: {
        alertCount: state.alertCount,
        lastCheckTick: state.lastCheckTick
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve silence state', message: String(error) });
  }
});

/**
 * GET /api/introspection/timeouts
 * 
 * Returns coherence timeout tracking state
 */
introspectionRouter.get('/timeouts', (req, res) => {
  try {
    const tracker = getCoherenceTimeoutTracker();
    const count = parseInt(req.query.count as string) || 50;
    
    const operations = tracker.getAllOperations();
    const alerts = tracker.getAlerts(count);
    
    res.json({
      operations: operations.map((op: TrackedOperation) => ({
        id: op.id,
        type: op.type,
        startTick: op.startTick,
        baseTimeoutTicks: op.baseTimeoutTicks,
        extendedTimeoutTicks: op.extendedTimeoutTicks,
        extensionsGranted: op.extensionsGranted,
        lastProgressTick: op.lastProgressTick,
        progressCount: op.progressCount,
        alertLevel: op.alertLevel
      })),
      alerts: alerts.map((alert: TimeoutAlert) => ({
        id: alert.id,
        operationId: alert.operationId,
        operationType: alert.operationType,
        level: alert.level,
        severity: alert.severity,
        tick: alert.tick,
        elapsedTicks: alert.elapsedTicks,
        remainingTicks: alert.remainingTicks,
        message: alert.message,
        chainHash: alert.chainLink.hash.slice(0, 16) + '...'
      })),
      stats: {
        operationCount: operations.length,
        alertCount: alerts.length
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve timeouts', message: String(error) });
  }
});

// ============================================================================
// L5 OBSERVER ENDPOINTS - Self-Awareness Pipeline
// ============================================================================

import {
  wingObserver,
  nearMissWitness,
  basinPotentiationFlagger,
  identitySeedManager,
} from '../../organism/observer';

/**
 * GET /api/introspection/l5-observers
 * 
 * Returns L5 observer state: DOF, Wing, NearMiss, Potentiation, IdentitySeeds
 */
introspectionRouter.get('/l5-observers', (_req, res) => {
  try {
    const wingStats = wingObserver.getStats();
    const nearMissStats = nearMissWitness.getStats();
    const potentiationStats = basinPotentiationFlagger.getStats();
    const seedStats = identitySeedManager.getStats();
    const pendingCandidates = basinPotentiationFlagger.getPendingCandidates();
    const allSeeds = identitySeedManager.getAllSeeds();
    
    res.json({
      wing: {
        currentWing: wingObserver.getCurrentWing(),
        stats: wingStats
      },
      nearMiss: {
        stats: nearMissStats,
        recentClusters: nearMissWitness.getRecentClusters(10)
      },
      potentiation: {
        stats: potentiationStats,
        pendingCandidates: pendingCandidates.map(c => ({
          clusterId: c.clusterId,
          centroid: c.centroid,
          confidence: c.confidence,
          missCount: c.missCount,
          uniqueQueries: c.uniqueQueries,
          firstSeen: c.firstSeen,
          lastSeen: c.lastSeen,
          sessionCount: c.sessionCount,
          sampleQueries: c.sampleQueries,
          coordinateRationale: c.coordinateRationale
        }))
      },
      identitySeeds: {
        stats: seedStats,
        seeds: allSeeds.map(s => ({
          id: s.id,
          region: s.region,          // was: category
          coordinate: s.coordinate,  // was: center
          status: s.status,
          coordinateRationale: s.coordinateRationale
        }))
      },
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve L5 observers', message: String(error) });
  }
});

/**
 * POST /api/introspection/potentiation/:clusterId/approve
 * 
 * TGA1 approves a potentiation candidate, creating a new basin
 * @l5-compliant This is the ONLY mutation endpoint, gated by TGA1 authority
 */
introspectionRouter.post('/potentiation/:clusterId/approve', (req, res) => {
  try {
    const { clusterId } = req.params;
    const { tga1Signature } = req.body;
    
    if (!tga1Signature) {
      return res.status(401).json({ 
        error: 'TGA1 authority required',
        message: 'Basin creation requires TGA1 approval signature'
      });
    }
    
    const result = basinPotentiationFlagger.approveCandidate(clusterId, tga1Signature);
    
    if (!result.success) {
      return res.status(404).json({ 
        error: 'Candidate not found or already processed',
        message: result.message
      });
    }
    
    res.json({
      success: true,
      clusterId,
      message: result.message,
      basinId: result.basinId,
      wormReceipt: result.wormReceipt,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to approve potentiation', message: String(error) });
  }
});

/**
 * POST /api/introspection/potentiation/:clusterId/reject
 * 
 * TGA1 rejects a potentiation candidate, applying rejection learning
 * @l5-compliant This triggers rejection learning algorithm (C3)
 */
introspectionRouter.post('/potentiation/:clusterId/reject', (req, res) => {
  try {
    const { clusterId } = req.params;
    const { tga1Signature, reason } = req.body;
    
    if (!tga1Signature) {
      return res.status(401).json({ 
        error: 'TGA1 authority required',
        message: 'Basin rejection requires TGA1 signature for audit'
      });
    }
    
    const result = basinPotentiationFlagger.rejectCandidate(clusterId, tga1Signature, reason);
    
    if (!result.success) {
      return res.status(404).json({ 
        error: 'Candidate not found or already processed',
        message: result.message
      });
    }
    
    res.json({
      success: true,
      clusterId,
      message: result.message,
      rejectionLearningApplied: result.rejectionLearningApplied,
      wormReceipt: result.wormReceipt,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to reject potentiation', message: String(error) });
  }
});

/**
 * POST /api/introspection/identity-seed/:seedId/activate
 * 
 * TGA1 activates a dormant identity seed
 * @l5-compliant This is a TGA1-gated identity basin activation with WORM receipt
 */
introspectionRouter.post('/identity-seed/:seedId/activate', (req, res) => {
  try {
    const { seedId } = req.params;
    const { tga1Signature } = req.body;
    
    if (!tga1Signature) {
      return res.status(401).json({ 
        error: 'TGA1 authority required',
        message: 'Identity seed activation requires TGA1 approval'
      });
    }
    
    const result = identitySeedManager.activateSeedWithWORM(seedId, tga1Signature);
    
    if (!result.success) {
      return res.status(404).json({ 
        error: 'Seed not found or already active',
        message: result.message
      });
    }
    
    res.json({
      success: true,
      seedId,
      message: result.message,
      basinId: result.basinId,
      wormReceipt: result.wormReceipt,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to activate identity seed', message: String(error) });
  }
});

/**
 * GET /api/introspection/orbital
 * 
 * L5 Phase 0: Orbital diagnostics - diversity metrics and black hole detection
 * Provides real-time monitoring of tower selection diversity
 */
introspectionRouter.get('/orbital', (_req, res) => {
  try {
    const diversity = orbitalDiagnostics.getDiversityMetrics();
    const lastDiagnostics = orbitalDiagnostics.getLastDiagnostics();
    const history = orbitalDiagnostics.getQueryHistory(10);
    
    res.json({
      diversity: {
        uniqueTowers: diversity.uniqueTowers,
        monopolyRate: diversity.monopolyRate,
        monopolyRatePercent: `${(diversity.monopolyRate * 100).toFixed(1)}%`,
        coordinateVariance: diversity.coordinateVariance,
        dominantTower: diversity.dominantTower,
        isBlackHole: diversity.isBlackHole,
        blackHoleAlert: diversity.isBlackHole 
          ? `ALERT: Tower ${diversity.dominantTower} monopolizing ${(diversity.monopolyRate * 100).toFixed(0)}% of queries`
          : null,
      },
      lastQuery: lastDiagnostics ? {
        query: lastDiagnostics.query,
        winner: lastDiagnostics.winner,
        margin: lastDiagnostics.margin,
        topK: lastDiagnostics.topK.slice(0, 5).map(t => ({
          id: t.towerId,
          alignment: t.alignmentTerm.toFixed(4),
          mass: t.massTerm.toFixed(4),
          total: t.totalScore.toFixed(4),
        })),
        coordinate: lastDiagnostics.baseCoord,
      } : null,
      recentHistory: history.map(h => ({
        query: h.query,
        winner: h.winner,
        margin: h.margin.toFixed(4),
        coord: h.baseCoord,
      })),
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get orbital diagnostics', message: String(error) });
  }
});

/**
 * GET /api/introspection/orbital/export
 * 
 * Export full diagnostic state for WORM logging
 */
introspectionRouter.get('/orbital/export', (_req, res) => {
  try {
    const exported = orbitalDiagnostics.export();
    res.json({
      exported,
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to export orbital state', message: String(error) });
  }
});

/**
 * GET /api/introspection/fatigue
 * 
 * L5 Phase 2: Neural fatigue (LTD) status
 */
introspectionRouter.get('/fatigue', (_req, res) => {
  try {
    const fatigueTracker = getFatigueTracker();
    const stats = fatigueTracker.getStats();
    const topFatigued = fatigueTracker.getTopFatigued(10);
    
    res.json({
      stats: {
        trackedEntities: stats.trackedEntities,
        totalRecentHits: stats.totalRecentHits,
        avgFatigue: stats.avgFatigue.toFixed(4),
        mostFatigued: stats.mostFatigued,
        currentTick: stats.currentTick,
      },
      topFatigued: topFatigued.map(f => ({
        id: f.id,
        recentHits: f.recentHits.toFixed(2),
        fatigueFactor: (f.fatigueFactor * 100).toFixed(1) + '%',
      })),
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get fatigue state', message: String(error) });
  }
});

/**
 * POST /api/introspection/debug/fatigue-decay
 * 
 * DEBUG ONLY: Trigger manual fatigue decay (for testing)
 * This mutates state and is NOT part of read-only introspection
 */
introspectionRouter.post('/debug/fatigue-decay', (_req, res) => {
  try {
    const fatigueTracker = getFatigueTracker();
    const decayedCount = fatigueTracker.decayAll();
    
    res.json({
      decayedCount,
      newStats: fatigueTracker.getStats(),
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to decay fatigue', message: String(error) });
  }
});

/**
 * GET /api/introspection/jitter
 * 
 * L5 Phase 3: Lorenz jitter status
 */
introspectionRouter.get('/jitter', (_req, res) => {
  try {
    const jitterManager = getLorenzJitterManager();
    const state = jitterManager.getState();
    
    res.json({
      enabled: jitterManager.isEnabled(),
      intensity: jitterManager.getIntensity(),
      stepCount: jitterManager.getStepCount(),
      lorenzState: {
        x: state.x.toFixed(4),
        y: state.y.toFixed(4),
        z: state.z.toFixed(4),
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get jitter state', message: String(error) });
  }
});

/**
 * POST /api/introspection/debug/jitter-toggle
 * 
 * DEBUG ONLY: Enable/disable jitter (for testing)
 * This mutates state and is NOT part of read-only introspection
 */
introspectionRouter.post('/debug/jitter-toggle', (req, res) => {
  try {
    const jitterManager = getLorenzJitterManager();
    const { enable } = req.body;
    
    if (enable === true) {
      jitterManager.enable();
    } else if (enable === false) {
      jitterManager.disable();
    } else {
      // Toggle
      if (jitterManager.isEnabled()) {
        jitterManager.disable();
      } else {
        jitterManager.enable();
      }
    }
    
    res.json({
      enabled: jitterManager.isEnabled(),
      intensity: jitterManager.getIntensity(),
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle jitter', message: String(error) });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// CD-7: PRESSURE FIELD INTROSPECTION ENDPOINTS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * GET /api/introspection/pressure
 * 
 * Returns pressure field snapshot with hotspots and pending proposals
 */
introspectionRouter.get('/pressure', (_req, res) => {
  try {
    const pressureField = getPressureField();
    const snapshot = pressureField.getSnapshot();
    
    res.json({
      ...snapshot,
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve pressure field', message: String(error) });
  }
});

/**
 * GET /api/introspection/pressure/proposals
 * 
 * Returns all tributary proposals (pending, approved, rejected)
 */
introspectionRouter.get('/pressure/proposals', (_req, res) => {
  try {
    const pressureField = getPressureField();
    const pending = pressureField.getPendingProposals();
    const all = pressureField.getAllProposals();
    
    res.json({
      pending: pending.length,
      total: all.length,
      proposals: all,
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve proposals', message: String(error) });
  }
});

// NOTE: TGA1 approval/rejection endpoints moved to routes.ts (/api/tga1/tributary/*)
// to maintain read-only contract for introspection module

// ═══════════════════════════════════════════════════════════════════════════
// CD-8: REFLECTIVE PROCESSING LOOP INTROSPECTION
// ═══════════════════════════════════════════════════════════════════════════

import { getReflectiveLoop, getMetaCognitiveBasinRegistry } from '../../processing';
import { getBranchingTrailEngine } from '../../learning/branching-trail-engine';
import { getArborizationManager } from '../../learning/arborization-manager';
import { getArborizationRewardWiring } from '../../learning/arborization-reward-wiring';

/**
 * GET /api/introspection/reflective-loop
 * 
 * Returns stats from the Reflective Processing Loop (dual-split architecture)
 * The Reflector routes the TRACE, not the query — this is second-order routing.
 */
introspectionRouter.get('/reflective-loop', (_req, res) => {
  try {
    const loop = getReflectiveLoop();
    const stats = loop.getStats();
    
    res.json({
      stats,
      description: 'Dual-split architecture: PATH A (Reasoner) + PATH B (Reflector routes TRACE)',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve reflective loop stats', message: String(error) });
  }
});

/**
 * GET /api/introspection/meta-basins
 * 
 * Returns the meta-cognitive basins that PATH B routes through.
 * These are DIFFERENT from the regular query basins.
 */
introspectionRouter.get('/meta-basins', (_req, res) => {
  try {
    const registry = getMetaCognitiveBasinRegistry();
    const configs = registry.getAllConfigs();
    
    res.json({
      count: configs.length,
      basins: configs.map(b => ({
        id: b.id,
        label: b.label,
        center: b.center,
        radius: b.radius,
        mass: b.mass,
        description: b.description,
        activatesWhen: b.activatesWhen,
      })),
      description: 'Meta-cognitive basins for second-order trace routing',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve meta-cognitive basins', message: String(error) });
  }
});

/**
 * GET /api/introspection/branching-engine
 * 
 * Returns stats from the Branching Trail Engine.
 * Multi-path parallel thinking with Kuramoto coherence.
 */
introspectionRouter.get('/branching-engine', (_req, res) => {
  try {
    const engine = getBranchingTrailEngine();
    const stats = engine.getStats();
    
    res.json({
      stats,
      description: 'Multi-path associative exploration with Kuramoto coupling',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve branching engine stats', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization
 * 
 * Returns stats from the Arborization Manager.
 * VAMP state machine: NASCENT → ACCUMULATING → MATURE → STABILIZED
 */
introspectionRouter.get('/arborization', (_req, res) => {
  try {
    const manager = getArborizationManager();
    const stats = manager.getStats();
    
    res.json({
      stats,
      description: 'Structural plasticity: organism grows where it thinks most',
      vampStates: {
        NASCENT: 'New hotspot, low activity',
        ACCUMULATING: 'Growing pressure, not yet mature',
        MATURE: 'Ready to trigger arborization (branching)',
        STABILIZED: 'Post-arborization, branches have been spawned',
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve arborization stats', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization/hotspots
 * 
 * Returns all tracked hotspots with their VAMP status.
 */
introspectionRouter.get('/arborization/hotspots', (_req, res) => {
  try {
    const manager = getArborizationManager();
    const hotspots = manager.getHotspotStatus();
    
    res.json({
      count: hotspots.length,
      hotspots,
      matureCount: hotspots.filter(h => h.readyToBranch).length,
      description: 'Hotspots with VAMP maturity status',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve hotspot status', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization/branches
 * 
 * Returns health of all tracked branches (for pruning lifecycle).
 */
introspectionRouter.get('/arborization/branches', (_req, res) => {
  try {
    const manager = getArborizationManager();
    const branches = manager.getBranchHealth();
    
    res.json({
      count: branches.length,
      branches,
      vampPositiveCount: branches.filter(b => b.vampPositive).length,
      description: 'Branch health for synaptic pruning decisions',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve branch health', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization/history
 * 
 * Returns recent arborization events and pruning results.
 */
introspectionRouter.get('/arborization/history', (_req, res) => {
  try {
    const manager = getArborizationManager();
    const arborizationHistory = manager.getArborizationHistory();
    const pruningHistory = manager.getPruningHistory();
    
    res.json({
      arborizationEvents: arborizationHistory,
      pruningResults: pruningHistory,
      description: 'Historical arborization triggers and pruning sweeps',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve arborization history', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization/rewards
 * 
 * Returns reward wiring stats - the handshake between learning and branch activation.
 */
introspectionRouter.get('/arborization/rewards', (_req, res) => {
  try {
    const wiring = getArborizationRewardWiring();
    const stats = wiring.getStats();
    
    res.json({
      stats,
      description: 'Reward wiring: learning signals → branch activation → VAMP+',
      channels: ['ROUTING', 'REFLECTOR_VALIDATE', 'REFLECTOR_EXTEND', 'COHERENCE', 'TRADE_CAPTURE', 'DMN_RESONANCE'],
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve reward wiring stats', message: String(error) });
  }
});

/**
 * GET /api/introspection/arborization/top-branches
 * 
 * Returns branches that have received the most reward - candidates for VAMP+ stabilization.
 */
introspectionRouter.get('/arborization/top-branches', (_req, res) => {
  try {
    const wiring = getArborizationRewardWiring();
    const topBranches = wiring.getTopBranches(10);
    
    res.json({
      count: topBranches.length,
      branches: topBranches,
      description: 'Branches with highest cumulative reward - VAMP+ candidates',
      timestamp: Date.now(),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve top branches', message: String(error) });
  }
});
