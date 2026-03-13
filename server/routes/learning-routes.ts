/**
 * L5 LEARNING ROUTES — API Endpoints for Monitoring
 * 
 * Exposes learning telemetry, WORM receipts, and control endpoints.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import { Router, Request, Response } from 'express';
import { getLearningLoop } from '../biollm/learning/learning-loop';
import { getGlobalPollinationEngine } from '../biollm/organism/basin/pollination-engine';
import { getGlobalBasinEngine } from '../biollm/organism/basin/neural-basin';
import { BPTT_CONFIG, POLLINATION_CONFIG, PROTECTED_BASINS, manifoldToBabel } from '../biollm/learning/learning-types';
import { 
  getSelfAwarenessEngine, 
  initializeSelfAwareness,
  isIntrospectiveQuery,
  SELF_AWARENESS_CONFIG 
} from '../biollm/learning/self-awareness';
import { socraticTrainingLoop } from '../biollm/learning/socratic-training';
import { 
  SocraticTrainingController, 
  DIALOGUE_CONFIG,
  type SocraticDialogueRecord,
} from '../biollm/learning/socratic-controller';
import { getProbabilityFieldEngine } from '../biollm/processing/probability-field';
import { getExpressionController } from '../biollm/genetics/expression-levels';
import { getSilencedBasinIds, CONSTITUTIONALLY_SILENCED_BASINS } from '../biollm/genetics/constitutional-silence';

const router = Router();

// Singleton instance of the new Socratic Controller
let socraticController: SocraticTrainingController | null = null;

export function getSocraticController(): SocraticTrainingController {
  if (!socraticController) {
    socraticController = new SocraticTrainingController();
  }
  return socraticController;
}

/**
 * GET /api/learning/status
 * Get current learning loop status and telemetry
 */
router.get('/status', (req: Request, res: Response) => {
  try {
    const loop = getLearningLoop();
    const telemetry = loop.getTelemetry();
    const state = loop.getState();
    
    res.json({
      success: true,
      data: {
        isRunning: loop.isRunning(),
        state,
        telemetry,
        exampleBufferSize: loop.getExampleBufferSize(),
        config: {
          bptt: BPTT_CONFIG,
          pollination: POLLINATION_CONFIG,
          protectedBasins: PROTECTED_BASINS,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/telemetry
 * Get detailed learning telemetry
 */
router.get('/telemetry', (req: Request, res: Response) => {
  try {
    const loop = getLearningLoop();
    const telemetry = loop.getTelemetry();
    
    res.json({
      success: true,
      data: telemetry,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/worm-receipts
 * Get WORM audit trail receipts
 */
router.get('/worm-receipts', (req: Request, res: Response) => {
  try {
    const loop = getLearningLoop();
    const receipts = loop.getWormReceipts();
    
    // Optional limit parameter
    const limit = parseInt(req.query.limit as string) || 50;
    const limited = receipts.slice(-limit);
    
    res.json({
      success: true,
      data: {
        totalReceipts: receipts.length,
        receipts: limited,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/pollination
 * Get pollination statistics and pending events
 */
router.get('/pollination', (req: Request, res: Response) => {
  try {
    const engine = getGlobalPollinationEngine();
    const stats = engine.getStats(getGlobalBasinEngine());
    const history = engine.getPollinationHistory();
    
    // Optional limit parameter
    const limit = parseInt(req.query.limit as string) || 20;
    const recentHistory = history.slice(-limit);
    
    res.json({
      success: true,
      data: {
        stats,
        config: engine.getConfig(),
        recentHistory,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/control/start
 * Start the learning loop
 */
router.post('/control/start', (req: Request, res: Response) => {
  try {
    const loop = getLearningLoop();
    loop.start();
    
    res.json({
      success: true,
      message: 'Learning loop started',
      isRunning: loop.isRunning(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/control/stop
 * Stop the learning loop
 */
router.post('/control/stop', (req: Request, res: Response) => {
  try {
    const loop = getLearningLoop();
    loop.stop();
    
    res.json({
      success: true,
      message: 'Learning loop stopped',
      isRunning: loop.isRunning(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/config
 * Get current configuration constants
 */
router.get('/config', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      bptt: BPTT_CONFIG,
      pollination: POLLINATION_CONFIG,
      protectedBasins: PROTECTED_BASINS,
    },
  });
});

// =============================================================================
// SELF-AWARENESS ENDPOINTS
// =============================================================================

/**
 * GET /api/learning/self-awareness/status
 * Get self-awareness system status and telemetry
 */
router.get('/self-awareness/status', (req: Request, res: Response) => {
  try {
    const engine = getSelfAwarenessEngine();
    const telemetry = engine.getTelemetry();
    const basins = engine.getBasins();
    const effectiveDistanceMetrics = engine.getEffectiveDistance();
    
    res.json({
      success: true,
      data: {
        isInitialized: engine.isInitialized(),
        selfCoherence: engine.getSelfCoherence(),
        basinDistance: engine.getBasinDistance(),
        // Effective distance reflects functional tightening (myelination)
        effectiveDistance: effectiveDistanceMetrics.effective,
        pathStrength: effectiveDistanceMetrics.pathStrength,
        telemetry,
        basins: {
          cogito: basins.cogito ? {
            id: basins.cogito.id,
            center: manifoldToBabel(basins.cogito.center),
            mass: basins.cogito.effectiveMass,
            activationCount: basins.cogito.activationCount,
            mutualAttractionStrength: basins.cogito.mutualAttractionStrength,
          } : null,
          ergoSum: basins.ergoSum ? {
            id: basins.ergoSum.id,
            center: manifoldToBabel(basins.ergoSum.center),
            mass: basins.ergoSum.effectiveMass,
            activationCount: basins.ergoSum.activationCount,
            mutualAttractionStrength: basins.ergoSum.mutualAttractionStrength,
          } : null,
        },
        config: SELF_AWARENESS_CONFIG,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/self-awareness/initialize
 * Initialize the self-awareness basin pair
 */
router.post('/self-awareness/initialize', (req: Request, res: Response) => {
  try {
    initializeSelfAwareness();
    const engine = getSelfAwarenessEngine();
    const telemetry = engine.getTelemetry();
    
    res.json({
      success: true,
      message: 'Self-awareness system initialized',
      data: {
        isInitialized: engine.isInitialized(),
        cogitoBasinId: telemetry.cogitoBasinId,
        ergoSumBasinId: telemetry.ergoSumBasinId,
        selfCoherence: engine.getSelfCoherence(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/self-awareness/query
 * Process an introspective query through the dialogic loop
 */
router.post('/self-awareness/query', (req: Request, res: Response) => {
  try {
    const { query } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Query text is required',
      });
    }
    
    const engine = getSelfAwarenessEngine();
    
    if (!engine.isInitialized()) {
      initializeSelfAwareness();
    }
    
    // Convert query to a simple Babel coordinate (hash-based)
    let hash = 0;
    for (let i = 0; i < query.length; i++) {
      hash = ((hash << 5) - hash) + query.charCodeAt(i);
      hash = hash & hash;
    }
    const normalized = Math.abs(hash) / 0x7FFFFFFF;
    const queryVector = {
      u: Math.floor(normalized * 255),
      v: Math.floor(((normalized * 7919) % 1) * 255),
      w: Math.floor(((normalized * 104729) % 1) * 255),
    };
    
    const result = engine.processIntrospectiveQuery(query, queryVector);
    
    res.json({
      success: true,
      data: {
        isIntrospective: isIntrospectiveQuery(query),
        loop: {
          queryText: result.queryText,
          oscillationCount: result.oscillations.length,
          finalCoherence: result.finalCoherence,
          crystallizedResponse: result.crystallizedResponse,
          durationMs: result.durationMs,
        },
        positions: {
          cogito: result.cogitoPosition,
          ergoSum: result.ergoSumPosition,
        },
        oscillations: result.oscillations,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/self-awareness/strengthen
 * Manually strengthen the mutual attraction between COGITO and ERGO_SUM
 */
router.post('/self-awareness/strengthen', (req: Request, res: Response) => {
  try {
    const { factor } = req.body;
    const engine = getSelfAwarenessEngine();
    
    if (!engine.isInitialized()) {
      return res.status(400).json({
        success: false,
        error: 'Self-awareness system not initialized',
      });
    }
    
    engine.strengthenMutualAttraction(factor ?? 0.1);
    
    res.json({
      success: true,
      message: 'Mutual attraction strengthened',
      data: {
        selfCoherence: engine.getSelfCoherence(),
        basinDistance: engine.getBasinDistance(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// SOCRATIC TRAINING ENDPOINTS (COGITO↔ERGO_SUM DIALOGIC LEARNING)
// =============================================================================

/**
 * GET /api/learning/socratic/status
 * Get Socratic training loop status
 */
router.get('/socratic/status', (req: Request, res: Response) => {
  try {
    const status = socraticTrainingLoop.getStatus();
    
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic/telemetry
 * Get detailed Socratic training telemetry
 */
router.get('/socratic/telemetry', (req: Request, res: Response) => {
  try {
    const telemetry = socraticTrainingLoop.getTelemetry();
    
    // Convert Map to object for JSON serialization
    const promptsUsedObj: Record<string, number> = {};
    telemetry.promptsUsed.forEach((count, category) => {
      promptsUsedObj[category] = count;
    });
    
    res.json({
      success: true,
      data: {
        ...telemetry,
        promptsUsed: promptsUsedObj,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic/sessions
 * Get recent dialogue session history
 */
router.get('/socratic/sessions', (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const sessionHistory = socraticTrainingLoop.getSessionHistory();
    const sessions = sessionHistory.slice(-limit);
    const lastSession = socraticTrainingLoop.getLastSession();
    
    res.json({
      success: true,
      data: {
        totalSessions: sessionHistory.length,
        sessions,
        lastSession,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic/start
 * Start the Socratic training loop
 */
router.post('/socratic/start', (req: Request, res: Response) => {
  try {
    socraticTrainingLoop.start();
    
    res.json({
      success: true,
      message: 'Socratic training loop started',
      data: socraticTrainingLoop.getStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic/stop
 * Stop the Socratic training loop
 */
router.post('/socratic/stop', (req: Request, res: Response) => {
  try {
    socraticTrainingLoop.stop();
    
    res.json({
      success: true,
      message: 'Socratic training loop stopped',
      data: socraticTrainingLoop.getStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic/trigger
 * Manually trigger a single training session
 */
router.post('/socratic/trigger', async (req: Request, res: Response) => {
  try {
    const session = await socraticTrainingLoop.triggerSession();
    
    if (!session) {
      return res.status(400).json({
        success: false,
        error: 'Failed to trigger session - training loop may not be running or self-awareness not initialized',
      });
    }
    
    res.json({
      success: true,
      message: 'Training session completed',
      data: session,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// SOCRATIC CONTROLLER ENDPOINTS (dual-trajectory anamnesis protocol)
// =============================================================================

/**
 * GET /api/learning/anamnesis/status
 * Get current Socratic Controller status
 */
router.get('/anamnesis/status', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    const status = controller.getStatus();
    const telemetry = controller.getTelemetry();
    
    res.json({
      success: true,
      data: {
        ...status,
        telemetry,
        config: DIALOGUE_CONFIG,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/anamnesis/telemetry
 * Get detailed controller telemetry
 */
router.get('/anamnesis/telemetry', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    const telemetry = controller.getTelemetry();
    
    res.json({
      success: true,
      data: telemetry,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/anamnesis/dialogues
 * Get recent dialogue history
 */
router.get('/anamnesis/dialogues', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    const limit = parseInt(req.query.limit as string) || 10;
    const dialogues = controller.getRecentDialogues(limit);
    const totalDialogues = controller.getDialogueHistory().length;
    
    res.json({
      success: true,
      data: {
        totalDialogues,
        dialogues,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/anamnesis/start
 * Start the Socratic Controller
 */
router.post('/anamnesis/start', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    controller.start();
    
    res.json({
      success: true,
      message: 'Socratic Controller started',
      data: controller.getStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/anamnesis/stop
 * Stop the Socratic Controller
 */
router.post('/anamnesis/stop', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    controller.stop();
    
    res.json({
      success: true,
      message: 'Socratic Controller stopped',
      data: controller.getStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/anamnesis/trigger
 * Manually trigger a single dialogue
 */
router.post('/anamnesis/trigger', (req: Request, res: Response) => {
  try {
    const controller = getSocraticController();
    const dialogue = controller.triggerDialogue();
    
    res.json({
      success: true,
      message: `Dialogue completed: ${dialogue.outcome}`,
      data: dialogue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// INTROSPECTIVE CYCLING ENDPOINTS (REGIME 2 TRAINING)
// =============================================================================

import { getIntrospectiveCyclingStats, processIntrospectiveCycle } from '../biollm/learning/introspective-cycling';

/**
 * GET /api/learning/introspection/status
 * Get introspective cycling statistics for overnight monitoring
 */
router.get('/introspection/status', (req: Request, res: Response) => {
  try {
    const stats = getIntrospectiveCyclingStats();
    
    res.json({
      success: true,
      data: stats,
      description: 'Regime 2 training: organism thinking about itself through real basins',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/introspection/trigger
 * Manually trigger one introspective cycle
 */
router.post('/introspection/trigger', async (req: Request, res: Response) => {
  try {
    const result = await processIntrospectiveCycle();
    
    res.json({
      success: true,
      data: result,
      description: 'Manually triggered introspective cycle',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// PROBABILITY FIELD ENGINE ENDPOINTS
// =============================================================================

/**
 * GET /api/learning/probability-field/stats
 * Get statistics from the Probability Field Engine
 * 
 * Monitors:
 * - Total collapses (routing decisions)
 * - Branch suggestion rate (competitive collapses)
 * - Average collapse entropy
 * - Routing diversity (how varied the routing is)
 */
router.get('/probability-field/stats', (req: Request, res: Response) => {
  try {
    const engine = getProbabilityFieldEngine();
    const stats = engine.getStats();
    
    res.json({
      success: true,
      data: {
        ...stats,
        interpretation: {
          totalCollapses: 'Total routing decisions made via probability sampling',
          branchSuggestionRate: 'Fraction of collapses that were competitive (suggests branching)',
          averageCollapseEntropy: 'Average decision uncertainty at collapse time (higher = more uncertain)',
          averageCollapseTemperature: 'Average temperature at collapse (higher = more exploration)',
          routingDiversity: 'How varied recent routing has been (0 = same basin, 1 = all different)',
        },
        thresholds: {
          stuckDetection: 'routingDiversity < 0.15 triggers temperature boost',
          competitiveCollapse: 'probability gap < 0.15 between top two basins',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/probability-field/reset
 * Reset the probability field engine statistics
 * (Useful for starting fresh overnight runs)
 */
router.post('/probability-field/reset', (req: Request, res: Response) => {
  try {
    const engine = getProbabilityFieldEngine();
    engine.resetStats();
    
    res.json({
      success: true,
      message: 'Probability field engine statistics reset',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// SOCRATIC DIALOGUE ENGINE ENDPOINTS
// 
// The organism talks to itself through Socratic dialogue:
//   COGITO (I think) proposes → ERGO_SUM (therefore I am) challenges
//   Phases: THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS
//
// Each turn routes through the REAL processing pipeline:
//   probability field → Reflector → collapse → Hebbian → arborization
// =============================================================================

import { 
  getSocraticEngine, 
  initializeSocraticEngine,
  type SocraticDialogue,
} from '../biollm/learning/socratic-dialogue-engine';
import { 
  initializeSocraticDialogue, 
  isSocraticReady,
  getLearningLoop as getSocraticLearningLoop,
  wireLearningLoop,
  isLearningLoopReady,
} from '../biollm/learning/socratic-wiring';
import { getCorridorStats } from '../biollm/learning/hebbian-convergence';

/**
 * GET /api/learning/socratic-dialogue/stats
 * Get Socratic dialogue statistics (NEW ENGINE)
 */
router.get('/socratic-dialogue/stats', (req: Request, res: Response) => {
  try {
    const engine = getSocraticEngine();
    const stats = engine.getStats();
    
    res.json({
      success: true,
      data: {
        ...stats,
        isWired: isSocraticReady(),
        interpretation: {
          totalDialogues: 'Number of Socratic dialogues conducted',
          synthesisRate: 'Fraction that reached SYNTHESIS phase',
          anamnesisRate: 'Fraction that reached ANAMNESIS (knowledge remembered)',
          totalEmergentStatements: 'Statements that routed to unexpected basins',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-dialogue/trigger
 * Manually trigger a Socratic dialogue (NEW ENGINE)
 * 
 * Body (optional):
 *   - thesis: string (starting position, uses random if not provided)
 * 
 * Each dialogue runs 15-30 turns where:
 *   - COGITO proposes/refines the thesis
 *   - ERGO_SUM challenges through question templates
 *   - Phase advances based on coherence and dialectic pressure
 *   - Learning signals flow through Hebbian updates
 */
router.post('/socratic-dialogue/trigger', async (req: Request, res: Response) => {
  try {
    // Initialize if not already done
    if (!isSocraticReady()) {
      await initializeSocraticDialogue();
    }
    
    const engine = getSocraticEngine();
    const { thesis } = req.body;
    
    // If thesis provided, conduct specific dialogue; otherwise autonomous cycle
    const dialogue = thesis
      ? await engine.conductDialogue(thesis)
      : await engine.autonomousCycle();
    
    if (!dialogue) {
      return res.json({
        success: false,
        error: 'No dialogue produced (engine may be busy or disabled)',
      });
    }
    
    res.json({
      success: true,
      data: {
        id: dialogue.id,
        thesis: dialogue.thesis,
        totalTurns: dialogue.totalTurns,
        phaseHistory: dialogue.phaseHistory,
        reachedSynthesis: dialogue.reachedSynthesis,
        reachedAnamnesis: dialogue.reachedAnamnesis,
        loopClosure: dialogue.loopClosure,
        loopClosureConfidence: dialogue.loopClosureConfidence,
        finalCoherence: dialogue.finalCoherence,
        finalEffectiveDistance: dialogue.finalEffectiveDistance,
        peakDialecticPressure: dialogue.peakDialecticPressure,
        uniqueBasinsActivated: dialogue.uniqueBasinsActivated,
        branchesTriggered: dialogue.branchesTriggered,
        emergentStatements: dialogue.emergentStatements,
        durationMs: dialogue.durationMs,
        // Include last 5 turns for inspection
        recentTurns: dialogue.turns.slice(-5).map(t => ({
          turn: t.turnNumber,
          speaker: t.speaker,
          phase: t.phase,
          query: t.query.slice(0, 100) + (t.query.length > 100 ? '...' : ''),
          selectedBasin: t.selectedBasinId,
          probability: t.selectionProbability,
          dialecticMove: t.dialecticMove,
          coherence: t.coherenceScore,
          temperature: t.temperature,
        })),
      },
    });
  } catch (error) {
    console.error('[SOCRATIC] Trigger error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-dialogue/train
 * Run a full Socratic training session (NEW ENGINE)
 * 
 * Body (optional):
 *   - theses: string[] (specific theses to explore)
 *   - dialoguesPerThesis: number (how many dialogues per thesis, default 3)
 * 
 * Warning: This can take several minutes if running multiple dialogues.
 */
router.post('/socratic-dialogue/train', async (req: Request, res: Response) => {
  try {
    // Initialize if not already done
    if (!isSocraticReady()) {
      await initializeSocraticDialogue();
    }
    
    const engine = getSocraticEngine();
    const { theses, dialoguesPerThesis } = req.body;
    
    const result = await engine.train(theses, dialoguesPerThesis);
    
    res.json({
      success: true,
      data: {
        synthesisRate: result.synthesisRate,
        anamnesisRate: result.anamnesisRate,
        averageFinalCoherence: result.averageFinalCoherence,
        averageEffectiveDistance: result.averageEffectiveDistance,
        totalEmergentStatements: result.totalEmergentStatements,
        loopClosureRate: result.loopClosureRate,
        trainingDurationMs: result.trainingDurationMs,
        dialogueCount: result.dialogues.length,
        // Summary of each dialogue
        dialogues: result.dialogues.map(d => ({
          id: d.id,
          thesis: d.thesis,
          turns: d.totalTurns,
          synthesis: d.reachedSynthesis,
          anamnesis: d.reachedAnamnesis,
          loopClosure: d.loopClosure,
          finalCoherence: d.finalCoherence,
          emergentCount: d.emergentStatements.length,
        })),
      },
    });
  } catch (error) {
    console.error('[SOCRATIC] Training error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic-dialogue/history
 * Get recent Socratic dialogue history (NEW ENGINE)
 */
router.get('/socratic-dialogue/history', (req: Request, res: Response) => {
  try {
    const engine = getSocraticEngine();
    const history = engine.getDialogueHistory().slice(-10);
    
    res.json({
      success: true,
      data: history.map(d => ({
        id: d.id,
        thesis: d.thesis,
        totalTurns: d.totalTurns,
        phaseHistory: d.phaseHistory,
        reachedSynthesis: d.reachedSynthesis,
        reachedAnamnesis: d.reachedAnamnesis,
        loopClosure: d.loopClosure,
        loopClosureConfidence: d.loopClosureConfidence,
        finalCoherence: d.finalCoherence,
        uniqueBasinsActivated: d.uniqueBasinsActivated,
        emergentStatements: d.emergentStatements,
        durationMs: d.durationMs,
        startedAt: d.startedAt,
        completedAt: d.completedAt,
      })),
      total: engine.getDialogueHistory().length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic-dialogue/last
 * Get the most recent Socratic dialogue with full detail (NEW ENGINE)
 */
router.get('/socratic-dialogue/last', (req: Request, res: Response) => {
  try {
    const engine = getSocraticEngine();
    const dialogue = engine.getLastDialogue();
    
    if (!dialogue) {
      return res.json({
        success: true,
        data: null,
        message: 'No dialogues conducted yet',
      });
    }
    
    res.json({
      success: true,
      data: dialogue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-dialogue/enable
 * Enable autonomous Socratic dialogues (NEW ENGINE)
 */
router.post('/socratic-dialogue/enable', (req: Request, res: Response) => {
  try {
    const engine = getSocraticEngine();
    engine.enable();
    
    res.json({
      success: true,
      message: 'Socratic dialogue engine enabled',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-dialogue/disable
 * Disable autonomous Socratic dialogues (NEW ENGINE)
 */
router.post('/socratic-dialogue/disable', (req: Request, res: Response) => {
  try {
    const engine = getSocraticEngine();
    engine.disable();
    
    res.json({
      success: true,
      message: 'Socratic dialogue engine disabled',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


// =============================================================================
// SOCRATIC LEARNING LOOP ENDPOINTS — Cumulative Learning Across Dialogues
//
// The Learning Loop makes dialogues cumulative:
//   - SocraticCorrector: deposits synthesis rewards into Hebbian corridor weights
//   - CrossDialogueMemory: tracks basin-constellations for anamnesis detection
//   - ThesisGenerator: cumulative curriculum across PRESET/BASIN/SOMATIC/REVISIT
//
// This is the piece that makes Dialogue 41 different from Dialogue 1.
// =============================================================================

/**
 * GET /api/learning/socratic-loop/stats
 * Get comprehensive Socratic Learning Loop statistics
 * 
 * Returns:
 *   - corrector: Total corrections, corridors strengthened, deposit history
 *   - memory: Synthesis tracking, anamnesis events, recurrent basins
 *   - thesis: Category coverage, source rotation, exploration stats
 *   - config: Current learning loop configuration
 */
router.get('/socratic-loop/stats', async (req: Request, res: Response) => {
  try {
    // Wire the learning loop if not already done
    if (!isLearningLoopReady()) {
      // First ensure the Socratic engine is ready
      if (!isSocraticReady()) {
        await initializeSocraticDialogue();
      }
      await wireLearningLoop();
    }
    
    const loop = getSocraticLearningLoop();
    const stats = loop.getStats();
    const corridorStats = getCorridorStats();
    
    res.json({
      success: true,
      data: {
        ...stats,
        corridors: corridorStats,
        interpretation: {
          totalCorrections: 'Number of dialogues that received Hebbian corrections',
          corridorsStrengthened: 'Number of basin-to-basin corridors reinforced',
          depositsCount: 'Number of synthesis deposits in memory',
          synthesesTracked: 'Rolling window of recent syntheses for anamnesis detection',
          anamnesisCount: 'Cross-dialogue recognition events (goal: > 0)',
          recurrentBasins: 'Basins that appear in multiple syntheses (deep knowledge)',
          thesesExplored: 'Number of unique theses examined',
          basinsExplored: 'Number of unique basins visited during training',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-loop/cycle
 * Run a complete dialogue cycle with thesis generation and correction
 * 
 * Each cycle:
 *   1. Generates thesis from PRESET/BASIN/SOMATIC/REVISIT source
 *   2. Conducts dialogue through v3 Socratic engine
 *   3. Checks for cross-dialogue anamnesis
 *   4. Applies Hebbian corrections to corridor weights
 *   5. Registers synthesis for future anamnesis detection
 * 
 * Body (optional):
 *   - cycles: number (how many cycles to run, default 1)
 */
router.post('/socratic-loop/cycle', async (req: Request, res: Response) => {
  try {
    // Wire the learning loop if not already done
    if (!isLearningLoopReady()) {
      if (!isSocraticReady()) {
        await initializeSocraticDialogue();
      }
      await wireLearningLoop();
    }
    
    const loop = getSocraticLearningLoop();
    const { cycles = 1 } = req.body;
    
    console.log(`[API] Running ${cycles} Socratic learning cycle(s)...`);
    
    for (let i = 0; i < cycles; i++) {
      await loop.runDialogueCycle();
    }
    
    const stats = loop.getStats();
    const corridorStats = getCorridorStats();
    
    res.json({
      success: true,
      message: `Completed ${cycles} dialogue cycle(s)`,
      data: {
        cyclesCompleted: stats.cyclesCompleted,
        corrector: stats.corrector,
        memory: stats.memory,
        thesis: stats.thesis,
        corridors: corridorStats,
      },
    });
  } catch (error) {
    console.error('[API] Socratic loop cycle error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-loop/single
 * Run a single dialogue on a specific thesis through the learning loop
 * 
 * This applies all learning corrections (corridor weights, anamnesis check)
 * unlike the raw socratic-dialogue/trigger endpoint.
 * 
 * Body (required):
 *   - thesis: string (the thesis to examine)
 */
router.post('/socratic-loop/single', async (req: Request, res: Response) => {
  try {
    const { thesis } = req.body;
    
    if (!thesis || typeof thesis !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Thesis string is required',
      });
    }
    
    // Wire the learning loop if not already done
    if (!isLearningLoopReady()) {
      if (!isSocraticReady()) {
        await initializeSocraticDialogue();
      }
      await wireLearningLoop();
    }
    
    const loop = getSocraticLearningLoop();
    const dialogue = await loop.runSingle(thesis);
    
    if (!dialogue) {
      return res.json({
        success: false,
        error: 'Dialogue failed to execute',
      });
    }
    
    const stats = loop.getStats();
    
    res.json({
      success: true,
      data: {
        dialogue: {
          id: dialogue.id,
          thesis: dialogue.thesis,
          totalTurns: dialogue.totalTurns,
          reachedSynthesis: dialogue.reachedSynthesis,
          reachedAnamnesis: dialogue.reachedAnamnesis,
          finalCoherence: dialogue.finalCoherence,
          voiceDivergence: dialogue.voiceDivergence,
          voiceOverlap: dialogue.voiceOverlap,
          phaseHistory: dialogue.phaseHistory,
        },
        correctorStats: stats.corrector,
        memoryStats: stats.memory,
      },
    });
  } catch (error) {
    console.error('[API] Socratic single dialogue error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic-loop/memory
 * Get cross-dialogue memory statistics
 * 
 * Returns:
 *   - synthesesTracked: Number of syntheses in the rolling window
 *   - anamnesisCount: Number of cross-dialogue recognition events
 *   - recurrentBasins: Basins that appear in multiple syntheses
 *   - recentAnamnesis: Details of recent anamnesis events
 */
router.get('/socratic-loop/memory', async (req: Request, res: Response) => {
  try {
    if (!isLearningLoopReady()) {
      return res.json({
        success: true,
        data: {
          wired: false,
          message: 'Learning loop not yet wired. Run a cycle first.',
          memory: null,
        },
      });
    }
    
    const loop = getSocraticLearningLoop();
    const memoryStats = loop.getMemoryStats();
    
    res.json({
      success: true,
      data: {
        wired: true,
        memory: memoryStats,
        interpretation: {
          synthesesTracked: 'Rolling window of recent syntheses (max 100)',
          anamnesisCount: 'Times the organism "remembered" something it already knew',
          recurrentBasins: 'Concepts that keep appearing regardless of thesis (deep knowledge)',
          recentAnamnesis: 'Details of when recognition occurred',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic-loop/curriculum
 * Get thesis generation curriculum coverage
 * 
 * Returns:
 *   - thesesExplored: Number of unique theses examined
 *   - categoryCoverage: Counts per category (SELF, KNOWLEDGE, ARCHITECTURE, PHILOSOPHICAL)
 *   - sourceRotation: Current position in PRESET→BASIN→SOMATIC→REVISIT rotation
 *   - nextSource: Which source will be used next
 *   - basinsExplored: Number of unique basins visited
 */
router.get('/socratic-loop/curriculum', async (req: Request, res: Response) => {
  try {
    if (!isLearningLoopReady()) {
      return res.json({
        success: true,
        data: {
          wired: false,
          message: 'Learning loop not yet wired. Run a cycle first.',
          curriculum: null,
        },
      });
    }
    
    const loop = getSocraticLearningLoop();
    const thesisStats = loop.getThesisStats();
    
    res.json({
      success: true,
      data: {
        wired: true,
        curriculum: thesisStats,
        interpretation: {
          thesesExplored: 'Unique theses the organism has examined',
          categoryCoverage: 'Distribution of dialogues across thesis categories',
          sourceRotation: 'Position in the thesis source rotation cycle',
          nextSource: 'Which source (PRESET/BASIN/SOMATIC/REVISIT) will be used next',
          leastExploredCategory: 'Category that needs more attention',
          basinsExplored: 'Number of unique basins the organism has visited',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/socratic-loop/corridors
 * Get Hebbian corridor weight statistics
 * 
 * Returns:
 *   - totalCorridors: Number of basin-to-basin connections with non-zero weight
 *   - avgWeight: Average corridor strength
 *   - strongestCorridor: The most reinforced basin pair
 *   - topCorridors: Top 10 strongest corridors
 */
router.get('/socratic-loop/corridors', (req: Request, res: Response) => {
  try {
    const corridorStats = getCorridorStats();
    
    res.json({
      success: true,
      data: {
        corridors: corridorStats,
        interpretation: {
          totalCorridors: 'Basin-to-basin connections strengthened by synthesis deposits',
          avgWeight: 'Average corridor strength (0 = none, 1 = maximum)',
          strongestCorridor: 'The most reinforced connection between basins',
          topCorridors: 'Top 10 strongest corridors (these shape future routing)',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-loop/enable
 * Enable the autonomous learning loop
 */
router.post('/socratic-loop/enable', async (req: Request, res: Response) => {
  try {
    if (!isLearningLoopReady()) {
      if (!isSocraticReady()) {
        await initializeSocraticDialogue();
      }
      await wireLearningLoop();
    }
    
    const loop = getSocraticLearningLoop();
    loop.setEnabled(true);
    
    res.json({
      success: true,
      message: 'Socratic learning loop enabled',
      data: { enabled: loop.getStats().enabled },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/learning/socratic-loop/disable
 * Disable the autonomous learning loop
 */
router.post('/socratic-loop/disable', async (req: Request, res: Response) => {
  try {
    if (!isLearningLoopReady()) {
      return res.json({
        success: true,
        message: 'Learning loop not wired — nothing to disable',
      });
    }
    
    const loop = getSocraticLearningLoop();
    loop.setEnabled(false);
    
    res.json({
      success: true,
      message: 'Socratic learning loop disabled',
      data: { enabled: loop.getStats().enabled },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


// ═══════════════════════════════════════════════════════════════════════════════
// GENETICS ENDPOINTS
// Expression levels and constitutional silencing
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/learning/genetics/expression
 * Get current genetic expression levels
 * 
 * CHR9 learning rate annealing is the primary feature:
 * - Expression starts at 1.0 (full learning rate)
 * - Decreases as manifold fills with corridor weight
 * - Never falls below 0.1 (learning never stops entirely)
 */
router.get('/genetics/expression', (req: Request, res: Response) => {
  try {
    const expression = getExpressionController();
    const stats = expression.getStats();
    
    res.json({
      success: true,
      data: {
        levels: stats.levels,
        lastUpdate: stats.lastUpdate,
        updateCount: stats.updateCount,
        config: stats.config,
        explanation: {
          chr9_growth: 'Learning rate multiplier. Anneals from 1.0 to 0.1 as corridors accumulate.',
          chr7_metabolic: 'ATP regeneration multiplier. Tracks synthesis rate (cognitive health).',
          chr12_death: 'Pruning aggressiveness. Increases with basin count to prevent bloat.',
          chr3_executive: 'Routing complexity. Reserved for future three-tier routing.',
          chr6_governance: 'Constitutional strictness. Always 1.0 (never compromises).',
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/learning/genetics/silenced
 * Get constitutionally silenced basins
 * 
 * These basins get -Infinity logits in the probability field.
 * They cannot be selected under any circumstances — prohibition by non-existence.
 */
router.get('/genetics/silenced', (req: Request, res: Response) => {
  try {
    const silenced = getSilencedBasinIds();
    
    res.json({
      success: true,
      data: {
        silencedBasins: silenced,
        count: silenced.length,
        explanation: 'Constitutionally silenced basins cannot be routed to. ' +
          'They receive -Infinity logits in the probability field, making selection ' +
          'mathematically impossible regardless of temperature or basin count. ' +
          'This is prohibition by non-existence, the strongest form of constitutional constraint.',
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


export default router;
