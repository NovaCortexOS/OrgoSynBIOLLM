/**
 * L5 Audit Routes - V5 Audit Compliance Endpoints
 * 
 * Provides endpoints for:
 * - C4: Determinism replay testing
 * - C5: Latency budget measurement
 * - Health probes
 */

import { Router } from 'express';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import {
  startEventCapture,
  captureEvent,
  captureWinner,
  endEventCapture,
  replaySession,
  generateDeterminismProof,
  getCaptureStatus,
  isEventCaptureActive,
  runDeterminismSelfTest,
  runDeterminismNegativeControl,
  type ReplaySession,
  type DeterminismProof,
} from './determinism-replay';
import { runL5Audit, getL5Harness, type HarnessReport } from './l5-harness';
import {
  startLatencyCollection,
  stopLatencyCollection,
  recordActionAck,
  recordTickRender,
  recordSSEFrame,
  isLatencyCollectionActive,
  getLatencyStatus,
  runSimulatedLatencyTest,
  type LatencyBudgetReport,
} from './latency-budget';
import { canonicalHash } from '../biollm/utils/canonical-hash';

export const auditRouter = Router();

// Store captured sessions for replay testing
const capturedSessions: Map<string, ReplaySession> = new Map();

/**
 * POST /api/audit/determinism/capture/start
 * 
 * Start capturing events for determinism testing
 */
auditRouter.post('/determinism/capture/start', (req, res) => {
  try {
    if (isEventCaptureActive()) {
      res.status(400).json({
        success: false,
        error: 'Capture already in progress',
        status: getCaptureStatus(),
      });
      return;
    }
    
    const initialStateHash = canonicalHash({ timestamp: Date.now(), random: Math.random() });
    const sessionId = startEventCapture(initialStateHash);
    
    res.json({
      success: true,
      sessionId,
      message: 'Event capture started',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to start capture',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/determinism/capture/event
 * 
 * Record an event during capture (for testing)
 */
auditRouter.post('/determinism/capture/event', (req, res) => {
  try {
    const { type, tick, payload } = req.body;
    
    if (!type || tick === undefined || !payload) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: type, tick, payload',
      });
      return;
    }
    
    captureEvent(type, tick, payload);
    
    res.json({
      success: true,
      message: 'Event captured',
      status: getCaptureStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to capture event',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/determinism/capture/winner
 * 
 * Record a winner during capture
 */
auditRouter.post('/determinism/capture/winner', (req, res) => {
  try {
    const { winnerId } = req.body;
    
    if (!winnerId) {
      res.status(400).json({
        success: false,
        error: 'Missing required field: winnerId',
      });
      return;
    }
    
    captureWinner(winnerId);
    
    res.json({
      success: true,
      message: 'Winner captured',
      status: getCaptureStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to capture winner',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/determinism/capture/end
 * 
 * End event capture and store the session
 */
auditRouter.post('/determinism/capture/end', (req, res) => {
  try {
    const { finalStateHash, receiptChainHead } = req.body;
    
    if (!finalStateHash || !receiptChainHead) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: finalStateHash, receiptChainHead',
      });
      return;
    }
    
    const session = endEventCapture(finalStateHash, receiptChainHead);
    capturedSessions.set(session.sessionId, session);
    
    res.json({
      success: true,
      sessionId: session.sessionId,
      eventCount: session.events.length,
      message: 'Capture ended, session stored for replay',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to end capture',
      message: String(error),
    });
  }
});

/**
 * GET /api/audit/determinism/capture/status
 * 
 * Get current capture status
 */
auditRouter.get('/determinism/capture/status', (_req, res) => {
  res.json({
    success: true,
    status: getCaptureStatus(),
    storedSessions: Array.from(capturedSessions.keys()),
  });
});

/**
 * POST /api/audit/determinism/replay/:sessionId
 * 
 * Replay a captured session and verify determinism
 */
auditRouter.post('/determinism/replay/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = capturedSessions.get(sessionId);
    
    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found',
        availableSessions: Array.from(capturedSessions.keys()),
      });
      return;
    }
    
    const replayResult = await replaySession(session);
    const proof = generateDeterminismProof(replayResult);
    
    res.json({
      success: true,
      deterministic: proof.proven,
      proof,
      mismatches: replayResult.mismatches,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Replay failed',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/determinism/test
 * 
 * Run a simple determinism self-test
 * Creates synthetic events, captures, replays, and verifies
 */
auditRouter.post('/determinism/test', async (_req, res) => {
  try {
    // Generate synthetic test events
    const testEvents = [
      { type: 'QUERY_SUBMIT', tick: 100, payload: { query: 'test query', hash: 'abc123' } },
      { type: 'TOWER_ACTIVATION', tick: 101, payload: { towerId: 'tower_42', amplitude: 0.85 } },
      { type: 'BASIN_MATCH', tick: 102, payload: { basinId: 'basin_7', score: 0.92 } },
      { type: 'PHASE_LOCK', tick: 103, payload: { locked: true, winnerId: 'tower_42' } },
      { type: 'CRYSTALLIZATION', tick: 104, payload: { output: 'Test output' } },
    ];
    
    // Run 1: Capture
    const initialHash = canonicalHash({ test: 'determinism-self-test', timestamp: Date.now() });
    startEventCapture(initialHash);
    
    for (const event of testEvents) {
      captureEvent(event.type, event.tick, event.payload);
      if (event.type === 'PHASE_LOCK') {
        captureWinner(event.payload.winnerId as string);
      }
    }
    
    const finalStateHash = canonicalHash(testEvents);
    const receiptChainHead = canonicalHash({ events: testEvents, final: true });
    const session = endEventCapture(finalStateHash, receiptChainHead);
    
    // Run 2: Replay and verify
    const replayResult = await replaySession(session);
    const proof = generateDeterminismProof(replayResult);
    
    // Write proof to file
    const proofPath = join(process.cwd(), 'docs/audits/L5_SECTION_C_DETERMINISM_REPLAY.json');
    await writeFile(proofPath, JSON.stringify({
      testName: 'V5_C4_DETERMINISM_SELF_TEST',
      timestamp: new Date().toISOString(),
      proof,
      testEvents: testEvents.length,
      replayResult: {
        deterministic: replayResult.deterministic,
        mismatchCount: replayResult.mismatches.length,
        mismatches: replayResult.mismatches,
      },
    }, null, 2));
    
    res.json({
      success: true,
      deterministic: proof.proven,
      proof,
      proofPath,
      message: proof.proven 
        ? 'Determinism verified - same events produce identical results'
        : 'Determinism FAILED - replay produced different results',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Determinism test failed',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/determinism/negative-control
 * 
 * L5 Validator Validation Protocol - Step 2: Negative Control
 * 
 * This endpoint runs a determinism test with INTENTIONAL perturbation.
 * It MUST return proven: false to verify the harness can detect failures.
 * 
 * Expected result: verdict = FAIL (proving harness detects non-determinism)
 */
auditRouter.post('/determinism/negative-control', async (_req, res) => {
  try {
    console.log('[DETERMINISM] Running NEGATIVE CONTROL test...');
    console.log('[DETERMINISM] This test MUST FAIL to prove harness validity.');
    
    const result = await runDeterminismNegativeControl();
    
    // Write negative control proof to file
    const proofPath = join(process.cwd(), 'docs/audits/L5_DETERMINISM_NEGATIVE_CONTROL.json');
    await writeFile(proofPath, JSON.stringify({
      testName: 'V5_C4_DETERMINISM_NEGATIVE_CONTROL',
      timestamp: new Date().toISOString(),
      purpose: 'Prove harness can detect non-deterministic behavior',
      expectedOutcome: 'FAIL (proven: false)',
      actualOutcome: result.proven ? 'UNEXPECTED_PASS' : 'EXPECTED_FAIL',
      validatorValidation: result.proven === false ? 'HARNESS_VALIDATED' : 'HARNESS_SUSPECT',
      result,
    }, null, 2));
    
    // For negative control, "success" means we detected the failure
    const harnessValidated = result.proven === false;
    
    res.json({
      success: true,
      harnessValidated,
      testResult: result,
      proofPath,
      message: harnessValidated
        ? 'NEGATIVE CONTROL PASSED: Harness correctly detected non-determinism (proven: false)'
        : 'NEGATIVE CONTROL FAILED: Harness failed to detect injected perturbation (unexpected pass)',
      explanation: harnessValidated
        ? 'The harness successfully identified the injected random perturbation, proving it can detect real non-determinism.'
        : 'WARNING: The harness incorrectly passed despite injected perturbation. Harness may not be reliable.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Negative control test failed',
      message: String(error),
    });
  }
});

// ============================================================================
// V5 C5: LATENCY BUDGET MEASUREMENT
// ============================================================================

/**
 * POST /api/audit/latency/start
 * 
 * Start collecting latency samples
 */
auditRouter.post('/latency/start', (_req, res) => {
  try {
    if (isLatencyCollectionActive()) {
      res.status(400).json({
        success: false,
        error: 'Latency collection already in progress',
        status: getLatencyStatus(),
      });
      return;
    }
    
    startLatencyCollection();
    
    res.json({
      success: true,
      message: 'Latency collection started',
      status: getLatencyStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to start latency collection',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/latency/stop
 * 
 * Stop collecting and return report
 */
auditRouter.post('/latency/stop', async (req, res) => {
  try {
    if (!isLatencyCollectionActive()) {
      res.status(400).json({
        success: false,
        error: 'No latency collection in progress',
      });
      return;
    }
    
    const report = stopLatencyCollection();
    
    // Optionally write to file
    if (req.query.save === 'true') {
      const reportPath = join(process.cwd(), 'docs/audits/L5_SECTION_C_LATENCY.json');
      await writeFile(reportPath, JSON.stringify({
        testName: 'V5_C5_LATENCY_BUDGET',
        timestamp: new Date().toISOString(),
        report,
      }, null, 2));
    }
    
    res.json({
      success: true,
      report,
      message: `Collection stopped - ${report.metadata.samplesCollected} samples collected`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to stop latency collection',
      message: String(error),
    });
  }
});

/**
 * GET /api/audit/latency/status
 * 
 * Get current latency collection status
 */
auditRouter.get('/latency/status', (_req, res) => {
  res.json({
    success: true,
    status: getLatencyStatus(),
  });
});

/**
 * POST /api/audit/latency/sample
 * 
 * Record a latency sample (for integration with other systems)
 */
auditRouter.post('/latency/sample', (req, res) => {
  try {
    const { type, startTime, endTime, expectedInterval } = req.body;
    
    if (!type || !endTime) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: type, endTime',
      });
      return;
    }
    
    switch (type) {
      case 'action_ack':
        if (!startTime) {
          res.status(400).json({ success: false, error: 'action_ack requires startTime' });
          return;
        }
        recordActionAck(startTime, endTime);
        break;
      case 'tick_render':
        if (!startTime) {
          res.status(400).json({ success: false, error: 'tick_render requires startTime' });
          return;
        }
        recordTickRender(startTime, endTime);
        break;
      case 'sse_frame':
        recordSSEFrame(endTime, expectedInterval || 100);
        break;
      default:
        res.status(400).json({ success: false, error: `Unknown type: ${type}` });
        return;
    }
    
    res.json({
      success: true,
      message: 'Sample recorded',
      status: getLatencyStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to record sample',
      message: String(error),
    });
  }
});

/**
 * POST /api/audit/latency/test
 * 
 * Run a simulated latency test with synthetic data
 */
auditRouter.post('/latency/test', async (req, res) => {
  try {
    const durationMs = parseInt(req.query.duration as string) || 5000;
    
    console.log(`[LATENCY] Running simulated test for ${durationMs}ms...`);
    
    const report = await runSimulatedLatencyTest(durationMs);
    
    // Write report to file
    const reportPath = join(process.cwd(), 'docs/audits/L5_SECTION_C_LATENCY.json');
    await writeFile(reportPath, JSON.stringify({
      testName: 'V5_C5_LATENCY_BUDGET_SIMULATED',
      timestamp: new Date().toISOString(),
      simulatedDurationMs: durationMs,
      report,
    }, null, 2));
    
    res.json({
      success: true,
      report,
      reportPath,
      message: `Simulated latency test complete - ${report.budgetAssessment.overallStatus}`,
      budgetAssessment: report.budgetAssessment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Latency test failed',
      message: String(error),
    });
  }
});

// ============================================================================
// V5 D4: L5 HARNESS - FULL AUDIT PROBE SYSTEM
// ============================================================================

/**
 * POST /api/audit/harness/run
 * 
 * Run the full L5 audit harness with all probes
 */
auditRouter.post('/harness/run', async (_req, res) => {
  try {
    console.log('[HARNESS] Running full L5 audit harness...');
    
    const report = await runL5Audit();
    
    // Write report to file
    const reportPath = join(process.cwd(), 'docs/audits/L5_HARNESS_REPORT.json');
    await writeFile(reportPath, JSON.stringify({
      testName: 'V5_D4_L5_HARNESS',
      ...report,
    }, null, 2));
    
    res.json({
      success: true,
      report,
      reportPath,
      message: `L5 Harness complete - ${report.summary.pass} PASS, ${report.summary.fail} FAIL, ${report.summary.partial} PARTIAL`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'L5 Harness failed',
      message: String(error),
    });
  }
});

/**
 * GET /api/audit/harness/status
 * 
 * Get the last harness run status (if available)
 */
auditRouter.get('/harness/status', async (_req, res) => {
  try {
    // Try to read the last report
    const reportPath = join(process.cwd(), 'docs/audits/L5_HARNESS_REPORT.json');
    
    try {
      const { readFile } = await import('fs/promises');
      const data = await readFile(reportPath, 'utf-8');
      const lastReport = JSON.parse(data);
      
      res.json({
        success: true,
        hasLastReport: true,
        lastReport,
      });
    } catch {
      res.json({
        success: true,
        hasLastReport: false,
        message: 'No previous harness report found. Run POST /api/audit/harness/run first.',
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get harness status',
      message: String(error),
    });
  }
});
