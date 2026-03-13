/**
 * REFLECTIVE PROCESSING ROUTES
 * 
 * Dedicated endpoints to test and use the dual-split architecture.
 * The Reflector routes the TRACE, not the query.
 */

import { Router } from 'express';
import { getReflectiveLoop, routeTraceToMetaBasins } from './index';
import type { BabelCoordinate } from '../learning/learning-types';
import { getGlobalBasinEngine, type NeuralBasin } from '../organism/basin';
import { getGlobalPollinationEngine, MAX_BASINS } from '../organism/basin/pollination-engine';
import { getProbabilityFieldEngine, type SomaticInput, type CollapseResult } from './probability-field';
import { getHebbianWeight, applyContrastiveUpdate } from '../learning/hebbian-convergence';
import { computeEnsembleMetaScores } from './ensemble-meta-score';
// V5 GAP-B4-GATES FIX: Import gate evaluation for constitutional checks
import { evaluateAllGates } from '../csn1/gates/gate-evaluators';
import { GateSeverity, GateStatus, type GateMetrics } from '../csn1/gates/gate-types';
import { recordGateEvaluation } from '../pap/subsystem-tracker';
import { getSelfAwarenessEngine } from '../learning/self-awareness';
import { getATPStatus, requestATP, isATPInitialized, AtpOperationType } from '../csn2/atp/manager';
import { getPolicyFlagRegistry } from '../csn1/policy/policy-registry';
// V5 Determinism: Import event capture for real event replay
import { captureEvent, captureWinner, isEventCaptureActive } from '../../audit/determinism-replay';
// Knowledge basins: inject Wikipedia-seeded basins into the probability field
import { getSeededBasins } from '../knowledge/seed-knowledge';
// Trajectory Buffer: Working memory — provides context bias and records trajectory state
import { getTrajectoryBuffer, type UnresolvedCandidate, type ContextBias } from './trajectory-buffer';
import { getOrganismHeartbeat } from '../organism/heartbeat/organism-heartbeat';
// Rumination Engine: Autopoietic self-query when REASONER and REFLECTOR disagree
import {
  getRuminationEngine,
  type RuminationTrace,
  type RuminationContext,
  type RuminationPassDelta,
  type ReflectionData,
} from './rumination-engine';
// Real JSD: proper Jensen-Shannon divergence from probability distributions
import { computeDistributionalDivergence, type VoiceDistribution } from '../learning/socratic-metrics';
import { SubsystemClass } from '../csn1/types/primitives';
// Phase 0 Chromatin: Shadow 16D routing comparison
import {
  getLastEmbeddingVector,
  shadowRoute16d,
  recordShadowSkippedATP,
  getShadow16dStatus,
  getLivingProcrustesStatus,
} from '../organism/manifold/jl-procrustes';
// Markov transition model: history-aware routing bias
import { getTransitionModel, TRANSITION_WEIGHT } from './transition-model';

/** Yield to event loop so Express can handle HTTP requests between
 *  heavy synchronous basin scoring (6,600+ basins per perspective). */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

// Phase 0.5: Track routing mode activation
let _routingMode: '16D_EUCLIDEAN' | '3D_FALLBACK' = '3D_FALLBACK';
let _routingModeQueries = 0;
let _basinsWithVec16d = 0;
let _totalBasinsChecked = 0;
export function getRoutingModeStatus() {
  return {
    mode: _routingMode,
    queries: _routingModeQueries,
    basinsWithVec16d: _basinsWithVec16d,
    totalBasins: _totalBasinsChecked,
    vec16dCoverage: _totalBasinsChecked > 0
      ? `${((_basinsWithVec16d / _totalBasinsChecked) * 100).toFixed(1)}%`
      : '0%',
  };
}

const reflectiveRouter = Router();

/**
 * V5 GAP-B4-GATES FIX: Build gate metrics for constitutional checks
 * Collects metrics from self-awareness, ATP, and policy subsystems
 */
function buildGateMetrics(): GateMetrics {
  let coherence: number | undefined;
  let atp: number | undefined;
  let atpMax: number | undefined;
  let activePolicyFlags: number | undefined;
  
  // Get coherence from self-awareness engine
  try {
    const selfEngine = getSelfAwarenessEngine();
    coherence = selfEngine.getSelfCoherence();
  } catch {
    // Self-awareness engine may not be initialized
  }

  // Get ATP status from metabolic system
  try {
    const atpStatus = getATPStatus();
    if (atpStatus.initialized) {
      atp = atpStatus.globalPool - atpStatus.globalConsumed;
      atpMax = atpStatus.globalPool;
    }
  } catch {
    // ATP system may not be initialized
  }

  // Get policy flag count from registry
  try {
    const policyRegistry = getPolicyFlagRegistry();
    activePolicyFlags = policyRegistry.getActiveFlags().length;
  } catch {
    // Policy registry may not be initialized
  }
  
  return { coherence, atp, atpMax, activePolicyFlags };
}

/**
 * POST /api/reflective/process
 * 
 * Process a query through the full dual-split architecture.
 * Returns the synthesized response with inner monologue.
 * 
 * V5 UNIFIED PATH: Delegates to processReflectiveQuery() which includes:
 * - Gate evaluation with fail-closed on CRITICAL/AGONY
 * - Determinism event capture (QUERY_SUBMIT, BASIN_MATCH, captureWinner)
 * - Coherence propagation
 * - Ensemble meta scoring
 * - Full probability field collapse
 */
reflectiveRouter.post('/process', async (req, res) => {
  try {
    const { query, complexity = 0.5, voice = 'REASONER' } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query is required' });
    }

    // Delegate to unified pipeline with gates, capture, coherence
    const result = await processReflectiveQuery({
      query,
      complexity,
      source: 'HTTP_API',
      voice: voice as 'REASONER' | 'REFLECTOR',
    });
    
    // Check for fail-closed gate violation
    if (result.queryId.startsWith('rpl_GATE_BLOCKED')) {
      return res.status(503).json({
        success: false,
        failClosed: true,
        reason: result.gateEvaluation?.maxSeverity || 'GATE_VIOLATION',
        gateEvaluation: result.gateEvaluation,
        message: `Organism detected gate violation - cannot safely process queries`,
      });
    }
    
    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('[REFLECTIVE] Error processing query:', error);
    res.status(500).json({
      success: false,
      error: 'Processing failed',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/reflective/embed-trace
 * 
 * Test endpoint: Embed a reasoning trace as a coordinate.
 * Shows how the TRACE becomes a semantic object with its own position.
 */
reflectiveRouter.post('/embed-trace', (req, res) => {
  try {
    const { confidence, kuramotoOrder, basinCount, processingMs } = req.body;

    const loop = getReflectiveLoop();
    
    // Create a mock trace for embedding
    const mockTrace = {
      queryId: 'test',
      timestamp: Date.now(),
      originalQuery: 'test query',
      queryCoordinate: { u: 128, v: 128, w: 128 },
      basinSequence: Array(basinCount || 3).fill(null).map((_, i) => ({
        basinId: `basin_${i}`,
        basinLabel: `Basin ${i}`,
        score: 0.8 - i * 0.1,
        coordinate: { u: 128, v: 128, w: 128 },
        activatedAt: i * 10,
      })),
      towerCompetition: [],
      kuramotoOrder: kuramotoOrder ?? 0.7,
      convergenceTicks: 10,
      convergenceStable: true,
      draftResponse: {
        selectedBasinId: 'basin_0',
        selectedBasinLabel: 'Basin 0',
        confidence: confidence ?? 0.8,
        reasoning: 'Test reasoning',
      },
      somaticSnapshot: {
        coherence: 0.6,
        stress: 0.3,
        entropy: 0.4,
      },
      processingDurationMs: processingMs ?? 100,
    };

    const traceCoordinate = loop.embedTrace(mockTrace);
    const metaBasinActivations = routeTraceToMetaBasins(traceCoordinate);

    res.json({
      traceCoordinate,
      metaBasinActivations,
      explanation: {
        u: `Confidence dimension: ${traceCoordinate.u} (0=uncertain, 255=certain)`,
        v: `Coherence dimension: ${traceCoordinate.v} (0=incoherent, 255=coherent)`,
        w: `Complexity dimension: ${traceCoordinate.w} (0=simple, 255=complex)`,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: 'Embedding failed',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * EXPORTED FUNCTION: Process a query through the full pipeline.
 * Called by Socratic Dialogue Engine for each turn.
 * 
 * This goes through the SAME code path as POST /api/reflective/process.
 * Each query routes through:
 *   1. Gravitational routing
 *   2. Probability field creation (with voice-specific logit weights)
 *   3. Reflector shaping
 *   4. Field collapse
 *   5. Hebbian learning
 * 
 * v2: Now accepts optional logitWeights for voice-specific routing:
 *   REASONER  → proximity-dominant (2.5/1.0/0.5)
 *   REFLECTOR → meta-dominant (0.5/1.5/2.5)
 */
export async function processReflectiveQuery(input: {
  query: string;
  complexity?: number;
  source?: string;
  logitWeights?: { proximity: number; hebbian: number; meta: number };
  temperatureDriver?: 'novelty' | 'dialecticPressure';
  voice?: 'REASONER' | 'REFLECTOR';
  orbitalWeight?: number;
  /** Current rumination recursion depth (0 = initial query) */
  ruminationDepth?: number;
  /** Context carried across rumination recursions */
  ruminationContext?: RuminationContext;
}): Promise<{
  queryId: string;
  synthesis: any;
  innerMonologue: string[];
  reflection: any;
  field?: any;
  collapseResult?: any;
  propagation?: any;
  gateEvaluation?: any;
  internalReward: number;
  timestamp: number;
  /** Trace of the rumination chain (if rumination was triggered or considered) */
  ruminationTrace?: RuminationTrace;
}> {
  const { 
    query, 
    complexity = 0.5, 
    source = 'API',
    logitWeights,
    temperatureDriver,
    voice = 'REASONER',
    orbitalWeight = 1.0,
    ruminationDepth = 0,
    ruminationContext: incomingRuminationCtx,
  } = input;
  
  // ═══════════════════════════════════════════════════════════════════════
  // V5 GAP-B4-GATES FIX: M0 GATE EVALUATION - FAIL-CLOSED ON CRITICAL
  // Gates observe organism state before query processing proceeds
  // ═══════════════════════════════════════════════════════════════════════
  const tick = Date.now();
  const gateMetrics = buildGateMetrics();
  const gateEvaluation = evaluateAllGates(gateMetrics, tick, tick);
  
  // Record gate evaluation for subsystem tracking (SystemTruthFrame)
  const hasCriticalFailure = gateEvaluation.maxSeverity === GateSeverity.CRITICAL || 
                              gateEvaluation.maxSeverity === GateSeverity.AGONY;
  recordGateEvaluation(hasCriticalFailure);
  
  console.log(`[REFLECTIVE/GATES] M0 Evaluation (${voice}): ${gateEvaluation.passCount}/${gateEvaluation.gates.length} passed, ` +
              `${gateEvaluation.failCount} failed, ${gateEvaluation.unknownCount} unknown` +
              (hasCriticalFailure ? ` [CRITICAL: ${gateEvaluation.maxSeverity}]` : ''));
  
  // V5 DIRECTIVE: Fail-closed on CRITICAL or AGONY severity
  if (hasCriticalFailure) {
    console.error(`[REFLECTIVE/GATES] FAIL-CLOSED: ${gateEvaluation.maxSeverity} gate violation`);
    
    // Return minimal fail-closed result - organism cannot process query in critical state
    return {
      queryId: `rpl_GATE_BLOCKED_${tick}`,
      synthesis: {
        selectedBasinId: 'GATE_BLOCKED',
        selectedBasinLabel: 'Gate Violation',
        confidence: 0,
        reasoning: `Organism detected ${gateEvaluation.maxSeverity} condition - cannot safely process queries`,
      },
      innerMonologue: [`[GATE BLOCKED] ${gateEvaluation.maxSeverity} gate violation prevented query processing`],
      reflection: {
        traceCoordinate: { u: 0, v: 0, w: 0 },
        metaBasinActivations: [],
        coherenceJudgment: { valid: false, reason: 'Gate blocked' },
        blindSpots: [],
        confidenceCalibration: 0,
        dialecticMove: 'BLOCKED',
        dialecticPressure: 1.0,
        modification: null,
      },
      gateEvaluation: {
        passCount: gateEvaluation.passCount,
        failCount: gateEvaluation.failCount,
        unknownCount: gateEvaluation.unknownCount,
        maxSeverity: gateEvaluation.maxSeverity,
        failedGates: gateEvaluation.gates
          .filter(g => g.status === GateStatus.FAIL)
          .map(g => ({ gate: g.gate, severity: g.severity, message: g.message })),
      },
      internalReward: -1,
      timestamp: tick,
    };
  }
  // ═══════════════════════════════════════════════════════════════════════
  
  const loop = getReflectiveLoop();
  const queryId = `rpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Import the necessary functions from the organism
  const { queryToSemanticPosition } = await import('../organism/cube/query-processor');
  const { sampleProprioception } = await import('../sx1/proprioceptive-nerve');
  const { getAssociatedBasins } = await import('../sx1/intra-learning-bridge');

  // Get the query position (async — uses embedding organ when ready, keyword-hash fallback)
  const queryCoordinate = await queryToSemanticPosition(query);
  
  // ═══════════════════════════════════════════════════════════════════════
  // TRAJECTORY BUFFER: READ — Get context bias from working memory
  // The buffer provides conversational inertia, proximity bonuses for
  // unresolved candidates, and divergence hints from the previous thought.
  // ═══════════════════════════════════════════════════════════════════════
  let currentTick: number;
  try {
    currentTick = getOrganismHeartbeat().getTick();
  } catch {
    currentTick = Math.floor(Date.now() / 100); // Fallback: ~10Hz equivalent
  }
  
  const trajectoryBuffer = getTrajectoryBuffer();
  const contextBias = trajectoryBuffer.getContextBias(currentTick);
  
  if (contextBias.hasContext) {
    console.log(
      `[TRAJECTORY] Warm buffer: warmth=${contextBias.warmth.toFixed(2)} ` +
      `synchrony=${contextBias.synchrony.toFixed(2)} ` +
      `tensionBias=${contextBias.tensionBias.toFixed(2)} ` +
      `bonuses=${contextBias.proximityBonuses.length} ` +
      `syncBasins=${contextBias.synchronizedBasins.length}`
    );
  }
  // ═══════════════════════════════════════════════════════════════════════
  
  // V5 Determinism: Capture query submit event if capture is active
  if (isEventCaptureActive()) {
    captureEvent('QUERY_SUBMIT', tick, {
      query,
      queryId,
      voice,
      coordinate: queryCoordinate,
      complexity,
    });
  }
  
  // REAL BASIN ROUTING with Probability Field
  const routeToBasins = (coord: BabelCoordinate) => {
    const basinEngine = getGlobalBasinEngine();
    const neuralBasins = basinEngine.getAllBasins();
    const probabilityEngine = getProbabilityFieldEngine();
    
    // ═══════════════════════════════════════════════════════════════════════
    // KNOWLEDGE INJECTION: Merge SeededBasins (Wikipedia) into probability field
    // SeededBasins have constitutionalText (avg 916 chars) + Babel coordinates.
    // Convert to NeuralBasin-compatible shape so they participate in collapse.
    // ═══════════════════════════════════════════════════════════════════════
    const seededMap = getSeededBasins();
    const neuralBasinIds = new Set(neuralBasins.map(b => b.id));
    const seededAsNeuralLike: Array<typeof neuralBasins[0]> = [];
    
    for (const sb of seededMap.values()) {
      // Skip if a NeuralBasin already exists with this ID (dedup)
      if (neuralBasinIds.has(sb.id)) continue;
      
      seededAsNeuralLike.push({
        id: sb.id,
        center: sb.center,     // Already in byte-space 0-255
        radius: sb.radius,
        depth: sb.depth || 0.5,
        region: 'OPERATIONAL' as any,
        anchor: sb.constitutionalText.slice(0, 200),
        afferentPathways: [],
        efferentPathways: [],
        formedAt: sb.timestamp,
        lastActivation: sb.timestamp,
        activationCount: 1,    // Minimal activation so they participate
        stability: 0.5,
        isPotentiated: true,
        isDepressed: false,
        curvature: 0.1,
        berryPhaseAccumulated: 0,
        hierarchyLevel: 1,
        parentIds: [],
        childIds: [],
        topic: sb.topic,
        inheritanceFactor: 0,
        parentWeights: [],
        effectiveMass: sb.mass || 1.0,
        source: 'WIKIPEDIA' as any,
        createdBy: sb.source,
        isProtected: false,
      });
    }
    
    const allBasins = [...neuralBasins, ...seededAsNeuralLike];
    
    if (allBasins.length === 0) {
      console.warn('[REFLECTIVE] No basins in engine - using fallback');
      return [{
        id: 'basin_fallback',
        label: 'Fallback Basin',
        score: 0.5,
        center: coord,
      }];
    }
    
    // Log knowledge injection (first query only)
    if (!(routeToBasins as any)._loggedInjection) {
      console.log(`[ROUTING/KNOWLEDGE] Injected ${seededAsNeuralLike.length} SeededBasins into probability field (${neuralBasins.length} neural + ${seededAsNeuralLike.length} seeded = ${allBasins.length} total)`);
      (routeToBasins as any)._loggedInjection = true;
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // P0-A: REPRESENTATION-AWARE COORDINATE QUARANTINE
    // Handles mixed coordinate spaces: normalized [0,1] vs byte-space [0,255]
    // ═══════════════════════════════════════════════════════════════════════
    
    // Infer coordinate representation and convert to byte-space
    const toByteCoord = (x: unknown): number | null => {
      const n = typeof x === 'number' ? x : NaN;
      if (!Number.isFinite(n)) return null;
      // Normalized space [0,1] -> scale to [0,255]
      if (n >= 0 && n <= 1) return n * 255;
      // Already byte-space [0,255] -> use as-is
      if (n > 1 && n <= 255) return n;
      // Invalid / corrupted
      return null;
    };
    
    const getValidByteCoords = (center: any): { u: number; v: number; w: number } | null => {
      const u = toByteCoord(center?.u);
      const v = toByteCoord(center?.v);
      const w = toByteCoord(center?.w ?? 0.5);
      if (u === null || v === null || w === null) return null;
      return { u, v, w };
    };
    
    // Log representation distribution (first query only per session to avoid spam)
    if (!(routeToBasins as any)._loggedDistribution) {
      let normalizedCount = 0, byteSpaceCount = 0, invalidCount = 0;
      for (const basin of allBasins) {
        const u = basin.center?.u ?? 0;
        if (u >= 0 && u <= 1) normalizedCount++;
        else if (u > 1 && u <= 255) byteSpaceCount++;
        else invalidCount++;
      }
      console.log(`[ROUTING/P0-A] Coord distribution: ${normalizedCount} normalized, ${byteSpaceCount} byte-space, ${invalidCount} invalid out of ${allBasins.length} total`);
      (routeToBasins as any)._loggedDistribution = true;
    }
    
    // Quarantine invalid basins
    const validBasins = allBasins.filter(b => getValidByteCoords(b.center) !== null);
    if (validBasins.length < allBasins.length) {
      console.warn(`[ROUTING/P0-A] Quarantined ${allBasins.length - validBasins.length} basins with invalid coordinates`);
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 0.5: ROUTE IN 16D, DISPLAY IN 3D
    // 
    // Shadow 16D telemetry showed 93.8% routingChangedOnUnfold — the 3D
    // Procrustes compression destroys ranking signal. Now we route using
    // 16D Euclidean distance when available, with 3D fallback.
    //
    // Strategy:
    // - Grab query's 16D vector from embedding organ (set by projectToManifold)
    // - Count basins with vector16d populated (backfill runs in tick cycle)
    // - If query has 16D AND >= 50% of basins have 16D: use 16D distance
    // - Otherwise: fall back to 3D byte-space Euclidean (current behavior)
    // - RBF scoring, mass, Hebbian weight, ensemble meta all unchanged
    // ═══════════════════════════════════════════════════════════════════════
    
    // Check 16D availability
    const queryVec16d = getLastEmbeddingVector();
    const basinsWithVec16d = validBasins.filter(b => b.vector16d != null).length;
    const use16dRouting = queryVec16d != null && basinsWithVec16d >= validBasins.length * 0.5;
    
    // Track routing mode for telemetry
    _routingMode = use16dRouting ? '16D_EUCLIDEAN' : '3D_FALLBACK';
    _routingModeQueries++;
    _basinsWithVec16d = basinsWithVec16d;
    _totalBasinsChecked = validBasins.length;
    
    // Log mode transition (once, and again if mode changes)
    const modeKey = use16dRouting ? '16D' : '3D';
    if ((routeToBasins as any)._lastMode !== modeKey) {
      console.log(
        `[ROUTING/PHASE-0.5] Mode ACTIVE: ${use16dRouting ? '16D EUCLIDEAN' : '3D FALLBACK'} ` +
        `(query16d=${queryVec16d != null}, basins_with_16d=${basinsWithVec16d}/${validBasins.length}, ` +
        `threshold=50%)`
      );
      (routeToBasins as any)._lastMode = modeKey;
    }
    
    // First pass: compute distances (16D or 3D) for median normalization
    const basinDistances: Array<{ basin: typeof validBasins[0]; byteCoords: { u: number; v: number; w: number }; distance: number }> = [];
    for (const basin of validBasins) {
      const byteCoords = getValidByteCoords(basin.center)!;
      
      let distance: number;
      if (use16dRouting && basin.vector16d) {
        // 16D Euclidean distance — topology-preserving, no Procrustes compression loss
        let sum = 0;
        for (let i = 0; i < queryVec16d!.length && i < basin.vector16d.length; i++) {
          const d = queryVec16d![i] - basin.vector16d[i];
          sum += d * d;
        }
        distance = Math.sqrt(sum);
      } else if (use16dRouting) {
        // 16D mode but this basin has no vector16d — assign penalty distance
        // (worst quartile placement, so it doesn't contaminate 16D ranking but
        // can still win if its Hebbian weight is extremely strong)
        distance = Infinity; // Will be replaced with max after first pass
      } else {
        // 3D fallback — byte-space Euclidean (legacy behavior)
        distance = Math.sqrt(
          Math.pow(coord.u - byteCoords.u, 2) +
          Math.pow(coord.v - byteCoords.v, 2) +
          Math.pow(coord.w - byteCoords.w, 2)
        );
      }
      
      basinDistances.push({ basin, byteCoords, distance });
    }
    
    // Replace Infinity penalties with 2× max real distance (penalty but not infinite)
    if (use16dRouting) {
      const maxRealDist = basinDistances
        .filter(bd => Number.isFinite(bd.distance))
        .reduce((max, bd) => Math.max(max, bd.distance), 0.001);
      for (const bd of basinDistances) {
        if (!Number.isFinite(bd.distance)) {
          bd.distance = maxRealDist * 2;
        }
      }
    }
    
    // Compute median distance for scale-aware normalization
    const sortedDists = basinDistances.map(bd => bd.distance).sort((a, b) => a - b);
    const medianDist = sortedDists[Math.floor(sortedDists.length / 2)] || 1;
    
    // RBF temperature — sharper in 16D to counteract curse of dimensionality.
    // In higher dimensions, distances become more uniform (all points roughly
    // equidistant), so we need a tighter cone to differentiate semantic neighbors
    // from non-neighbors. Without this, Hebbian weight dominates and the nearest
    // semantic basin gets no advantage over distant basins.
    const RBF_TEMPERATURE = use16dRouting ? 0.08 : 0.3;
    
    // V4 C4: Compute ensemble meta scores for valid basins only
    const metaScores = computeEnsembleMetaScores(validBasins, { verbose: false });
    
    // SeededBasin IDs for Hebbian weight flooring (they start with no corridor history)
    const seededBasinIds = new Set(Array.from(seededMap.keys()));

    // Mode Layer v1: Detect cognitive mode and prepare for basin-level mode boost
    let modeGains: Record<string, number> | null = null;
    try {
      const { detectMode } = require('../organism/mode-layer/mode-detector');
      modeGains = detectMode({ queryText: query, isDMN: false });
    } catch { /* mode layer not loaded */ }
    
    // Pre-compute raw RBF scores and find max for normalization
    const rawRBFs = basinDistances.map(({ distance }) => {
      const scaledDistance = distance / (medianDist + 0.001);
      return Math.exp(-scaledDistance / RBF_TEMPERATURE);
    });
    const maxRBF = Math.max(...rawRBFs, 1e-10); // Avoid div-by-zero
    
    const scoredBasins = basinDistances.map(({ basin, byteCoords, distance }, idx) => {
      // Scale-aware RBF proximity, normalized to [0, 1] range.
      // Without normalization, the sharp 16D RBF (temp=0.08) produces values
      // in 1e-6 to 1e-3 range, which gets crushed by Hebbian weight (0.5).
      // Normalization ensures the closest basin gets proximityScore ≈ 1.0
      // and distant basins get proportionally lower scores.
      const proximityScore = rawRBFs[idx] / maxRBF;
      
      const mass = (basin.depth || 1) + (basin.activationCount || 0) * 0.1;
      
      // V4 C4: Include ensemble meta score
      const metaBasinScore = metaScores.get(basin.id) ?? 0;
      
      // SeededBasins (Wikipedia) get a Hebbian floor of 0.5 — they represent
      // established encyclopedic knowledge, not untested hypotheses.
      // Without this floor, identity basins (weight 1.0) crush Wikipedia (0.1) 10:1.
      let hebbianWeight = getHebbianWeight(basin.id);
      if (seededBasinIds.has(basin.id) && hebbianWeight < 0.5) {
        hebbianWeight = 0.5;
      }
      
      // Mode Layer v1: Compute basin-level mode boost
      let modeBoost = 0;
      if (modeGains) {
        try {
          const { getBasinModeBoost } = require('../organism/mode-layer/mode-modulator');
          modeBoost = getBasinModeBoost(basin, modeGains);
        } catch { /* mode layer not loaded */ }
      }

      return {
        basinId: basin.id,
        label: basin.topic || basin.anchor || basin.id,
        proximityScore: Number.isFinite(proximityScore) ? proximityScore : 0.01,
        hebbianWeight,
        constitutionalPermitted: true,
        metaBasinScore, // V4 C4: Ensemble meta score for voice-specific routing
        modeBoost,      // Mode Layer v1: cognitive mode modulation
        center: byteCoords,
        distance,
        // Spatial info for orbital propagation
        towerX: byteCoords.u / 12.75,  // Map 0-255 to tower grid (20x20)
        towerY: byteCoords.v / 12.75,
        zLevel: byteCoords.w / 25.5,   // Map 0-255 to 10 abstraction levels
        mass,
      };
    });
    
    // ═══════════════════════════════════════════════════════════════════════
    // TRAJECTORY BUFFER: PROXIMITY BONUSES
    // Unresolved candidates from the previous thought get a scoring boost.
    // This is how "roads not taken" influence future routing.
    // ═══════════════════════════════════════════════════════════════════════
    if (contextBias.hasContext) {
      for (const bonus of contextBias.proximityBonuses) {
        const basinScore = scoredBasins.find(b => b.basinId === bonus.basinId);
        if (basinScore) {
          basinScore.proximityScore += bonus.bonus;
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // MARKOV TRANSITION BIAS: History-aware routing
    // Basins that frequently follow the last-routed basin get a proximity
    // boost. Same additive pattern as trajectory buffer bonuses above.
    // ═══════════════════════════════════════════════════════════════════════
    try {
      const transitionModel = getTransitionModel();
      const lastBasin = transitionModel.getLastBasinId();
      if (lastBasin) {
        const biasMap = transitionModel.getTransitionBiasMap(lastBasin);
        if (biasMap.size > 0) {
          for (const scored of scoredBasins) {
            const prob = biasMap.get(scored.basinId) ?? 0;
            if (prob > 0) scored.proximityScore += prob * TRANSITION_WEIGHT;
          }
        }
      }
    } catch { /* transition model not loaded */ }
    
    // Somatic input for adaptive temperature
    const proprio = sampleProprioception();
    const somaticInput = {
      kuramotoOrder: proprio?.coherence ?? 0.5,
      recentRoutingDiversity: probabilityEngine.computeRoutingDiversity(),
      dialecticPressure: 0,
      stress: proprio?.stress ?? 0.3,
      novelty: Math.random() * 0.3,
    };
    
    // Build QueryOrigin for orbital propagation
    // Voice determines entry direction:
    //   REASONER → HORIZONTAL (lateral association, semantic neighbors)
    //   REFLECTOR → VERTICAL (abstraction shift, meta-level)
    const queryOrigin = {
      u: coord.u / 12.75,       // Map to tower grid
      v: coord.v / 12.75,
      w: coord.w / 25.5,        // Map to abstraction levels
      entryDirection: voice === 'REFLECTOR' ? 'VERTICAL' as const : 'HORIZONTAL' as const,
      sourceVoice: voice,
    };
    
    // Build Kuramoto phases map (mock for now - will be wired to real tower grid)
    // In production, this comes from the semantic tower grid's oscillator states
    const kuramotoPhases = new Map<string, number>();
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 20; y++) {
        // Generate phase based on position (creates wave-like structure)
        // Real implementation would read from tower grid
        const phase = (x * 0.3 + y * 0.2 + Date.now() * 0.0001) % (2 * Math.PI);
        kuramotoPhases.set(`${x},${y}`, phase);
      }
    }
    
    // Probability field collapse with voice-specific logit weights AND orbital propagation
    const { field, result, propagation } = probabilityEngine.processQuery(
      scoredBasins, 
      somaticInput,
      { 
        logitWeights, 
        temperatureDriver,
        queryOrigin,
        kuramotoPhases,
        orbitalWeight,
      }
    );
    
    // V5 Determinism: Capture basin match event if capture is active
    if (isEventCaptureActive()) {
      captureEvent('BASIN_MATCH', tick, {
        selectedBasinId: result.selectedBasinId,
        selectedBasinLabel: result.selectedLabel,
        probability: result.probability,
        temperature: result.temperature,
        entropy: result.entropy,
        wasCompetitive: result.wasCompetitive,
        scoredBasinCount: scoredBasins.length,
      });
      
      // Capture the winner
      captureWinner(result.selectedBasinId);
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // P1: CONTRASTIVE HEBBIAN UPDATE
    // Apply after basin selection to create weight differentiation
    // Winner + top-5 competitors get updated (concentrated plasticity)
    // ═══════════════════════════════════════════════════════════════════════
    const basinScoreMap = new Map<string, number>();
    for (const sb of scoredBasins) {
      basinScoreMap.set(sb.basinId, sb.proximityScore);
    }
    applyContrastiveUpdate(basinScoreMap, result.selectedBasinId, 0.001, 5);
    
    // Store field, result, and propagation for return
    // Track call count to distinguish REASONER (1st call) from REFLECTOR (2nd call)
    const callCount = ((routeToBasins as any)._callCount ?? 0) + 1;
    (routeToBasins as any)._callCount = callCount;
    if (callCount === 1) {
      // First call is REASONER — store its probability distribution separately
      (routeToBasins as any)._reasonerField = field;
    }
    (routeToBasins as any)._lastField = field;
    (routeToBasins as any)._lastCollapseResult = result;
    (routeToBasins as any)._lastPropagation = propagation;
    
    const topByProbability = field.entries
      .filter((e: any) => e.constitutionalPermitted)
      .sort((a: any, b: any) => b.probability - a.probability)
      .slice(0, 5);
    
    // ═══════════════════════════════════════════════════════════════════════
    // SELF-SEEDING: Track co-activations for autonomous basin creation
    // Per Poggio et al.: compositional functions with d=2 fan-in avoid
    // curse of dimensionality. This creates binary tree hierarchy from usage.
    // ═══════════════════════════════════════════════════════════════════════
    try {
      const top1Prob = topByProbability[0]?.probability ?? 0;

      // Only pollinate if collapse was meaningful (not noise)
      // When top basin has < 5% confidence, routing was essentially random —
      // pollinating from that would create fog basins.
      if (top1Prob >= 0.05) {
        const pollinationEngine = getGlobalPollinationEngine();
        
        // Dedup basin IDs — prevents a basin from co-activating with itself,
        // which would inflate pair counts and trigger premature pollination.
        const topBasinIds = [...new Set(
          topByProbability.slice(0, 5).map((e: any) => e.basinId)
        )];
        const activeBasins = topBasinIds
          .map((id: string) => basinEngine.getBasin(id))
          .filter((b: any) => b !== null && b !== undefined) as NeuralBasin[];
        
        // Stash active basins for cross-perspective union tracking
        // Call 1 = REASONER, Call 2 = REFLECTOR
        if (callCount === 1) {
          (routeToBasins as any)._reasonerBasins = activeBasins;
        } else if (callCount === 2) {
          (routeToBasins as any)._reflectorBasins = activeBasins;
        }
        
        if (activeBasins.length >= 2) {
          // Track co-activations - may spawn new basin if threshold reached
          const { pollinationEvent } = pollinationEngine.trackActivations(
            activeBasins, 
            basinEngine
          );
          
          if (pollinationEvent) {
            console.log(
              `[SELF-SEED] New L${pollinationEvent.hierarchyLevel} basin: ` +
              `${pollinationEvent.childId} from ` +
              `${pollinationEvent.parentAId} × ${pollinationEvent.parentBId}`
            );
          }
        }
      }
    } catch (e) {
      // Non-critical - don't block routing on pollination errors
      console.warn('[SELF-SEED] Pollination tracking error:', e);
    }
    
    // Record Markov transition for history-aware routing
    if (result.selectedBasinId) {
      try { getTransitionModel().recordTransition(result.selectedBasinId); } catch {}
    }

    const selected = scoredBasins.find(b => b.basinId === result.selectedBasinId);
    const others = topByProbability
      .filter((e: any) => e.basinId !== result.selectedBasinId)
      .slice(0, 4);
    
    return [
      selected ? {
        id: selected.basinId,
        label: selected.label,
        score: result.probability,
        center: selected.center,
        wasCompetitive: result.wasCompetitive,
        branchSuggested: result.branchSuggested,
      } : null,
      ...others.map((e: any) => {
        const basin = scoredBasins.find(b => b.basinId === e.basinId);
        return {
          id: e.basinId,
          label: e.label,
          score: e.probability,
          center: basin?.center || coord,
        };
      }),
    ].filter((x): x is NonNullable<typeof x> => x !== null);
  };

  const runTowerCompetition = (basinIds: string[]) => {
    return basinIds.map((id, i) => ({
      towerId: `tower_${i}`,
      initialPhase: Math.random() * Math.PI * 2,
      finalPhase: Math.random() * Math.PI * 2,
      won: i === 0,
    }));
  };

  const getKuramotoState = () => ({
    order: 0.7 + Math.random() * 0.3,
    convergenceTicks: Math.floor(5 + Math.random() * 10),
    stable: Math.random() > 0.3,
  });

  const getSomatic = () => {
    const proprio = sampleProprioception();
    return {
      coherence: proprio?.coherence ?? 0.5,
      stress: proprio?.stress ?? 0.3,
      entropy: proprio?.basinEntropy ?? 0.4,
    };
  };

  const getBasinNeighbors = (basinId: string) => ['neighbor_1', 'neighbor_2'];
  const getRecentFailures = () => [];
  const getAssocBasins = (basinId: string) => getAssociatedBasins(basinId).map(a => a.basinId);

  // Yield before heavy synchronous work: loop.process() calls routeToBasins
  // twice (REASONER + REFLECTOR), each scoring 6,600+ basins through the
  // probability field. Without this yield, the event loop is blocked for
  // the entire dual-perspective routing.
  await yieldToEventLoop();

  // Process through the reflective loop
  const result = await loop.process(
    queryId,
    query,
    queryCoordinate,
    'INFORMATIONAL',
    complexity,
    routeToBasins,
    routeTraceToMetaBasins,
    runTowerCompetition,
    getKuramotoState,
    getSomatic,
    getBasinNeighbors,
    getRecentFailures,
    getAssocBasins,
  );

  // Yield after heavy routing — let Express handle any queued requests
  // before the post-routing work (co-activation, Hebbian, chromatin, etc.)
  await yieldToEventLoop();

  // ═══════════════════════════════════════════════════════════════════════
  // CROSS-PERSPECTIVE UNION CO-ACTIVATION
  // The REASONER routes queryCoordinate, the REFLECTOR routes mirrorCoordinate.
  // Each independently tracks top-5 basins for co-activation (~10 pairs each).
  // Now we also track the UNION of both perspectives as a single co-activation
  // event. This creates cross-perspective pairs: if REASONER sees basin A and
  // REFLECTOR sees basin B from opposite sides of the manifold, they become
  // co-activated because they were both relevant to the same query.
  // This is synthesis — BioLLM's philosophical character as the deliberate
  // hemisphere that finds connections between what two perspectives see.
  // ═══════════════════════════════════════════════════════════════════════
  try {
    const reasonerBasins: NeuralBasin[] = (routeToBasins as any)._reasonerBasins ?? [];
    const reflectorBasins: NeuralBasin[] = (routeToBasins as any)._reflectorBasins ?? [];
    
    if (reasonerBasins.length > 0 && reflectorBasins.length > 0) {
      // Build union: deduplicate by basin ID
      const seenIds = new Set<string>();
      const unionBasins: NeuralBasin[] = [];
      for (const b of [...reasonerBasins, ...reflectorBasins]) {
        if (!seenIds.has(b.id)) {
          seenIds.add(b.id);
          unionBasins.push(b);
        }
      }
      
      // Only track if the union is larger than either individual set
      // (i.e., the two perspectives actually see different basins)
      if (unionBasins.length > Math.max(reasonerBasins.length, reflectorBasins.length) && unionBasins.length >= 2) {
        const pollinationEngine = getGlobalPollinationEngine();
        const { pollinationEvent: unionEvent } = pollinationEngine.trackActivations(unionBasins, getGlobalBasinEngine());
        if (unionEvent) {
          console.log(
            `[CROSS-PERSPECTIVE] New L${unionEvent.hierarchyLevel} basin: ` +
            `${unionEvent.childId} from union of REASONER × REFLECTOR perspectives ` +
            `(${unionEvent.parentAId} × ${unionEvent.parentBId})`
          );
        }
      }
    }
  } catch (e) {
    console.warn('[CROSS-PERSPECTIVE] Union co-activation error (non-fatal):', e);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // TRAJECTORY BUFFER: WRITE — Record the dual-trajectory collapse
  // After REASONER and REFLECTOR have both processed, record the result
  // into working memory. Phatic queries do NOT write to the buffer.
  // ═══════════════════════════════════════════════════════════════════════
  
  // Hoist JSD and key basin data for use by both trajectory buffer and rumination
  const collapseResult = (routeToBasins as any)._lastCollapseResult as CollapseResult | undefined;
  const winnerId = collapseResult?.selectedBasinId || null;
  const reasonerField = (routeToBasins as any)._reasonerField;
  const reflectorField = (routeToBasins as any)._lastField;
  const fieldEntries = reflectorField?.entries ?? reasonerField?.entries ?? [];
  const winnerEntry = fieldEntries.find((e: any) => e.basinId === winnerId)
    ?? (reasonerField?.entries ?? []).find((e: any) => e.basinId === winnerId);
  const reasonerLanding = winnerEntry?.center ?? queryCoordinate;
  
  const mirrorCoord = result.reflection?.mirrorCoordinate;
  const reflectorLanding = mirrorCoord ?? {
    u: 255 - queryCoordinate.u,
    v: 255 - queryCoordinate.v,
    w: 255 - queryCoordinate.w,
  };
  
  // ── REAL JSD: Compute proper Jensen-Shannon divergence from probability distributions ──
  // Previously used `1 - agreementRatio` (set-overlap proxy). That's not JSD —
  // it can trigger on queries that aren't actually conflicted because set overlap
  // can be zero while distributions point at similar manifold territory.
  // Now using computeDistributionalDivergence() which computes:
  //   JSD(P || Q) = 0.5 * KL(P || M) + 0.5 * KL(Q || M) where M = 0.5*(P+Q)
  // with log base 2, properly bounded to [0, 1].
  const mirrorAgreement = result.reflection?.mirrorAgreement;
  let jsd = 0.5; // fallback
  
  if (reasonerField && reflectorField) {
    try {
      const reasonerDist: VoiceDistribution = {
        voice: 'REASONER',
        turn: 0,
        basins: (reasonerField.entries ?? []).map((e: any) => ({
          basinId: e.basinId,
          probability: e.probability ?? 0,
        })),
        selectedBasinId: winnerId ?? '',
        temperature: 1,
        entropy: 0,
      };
      const reflectorDist: VoiceDistribution = {
        voice: 'REFLECTOR',
        turn: 0,
        basins: (reflectorField.entries ?? []).map((e: any) => ({
          basinId: e.basinId,
          probability: e.probability ?? 0,
        })),
        selectedBasinId: '',
        temperature: 1,
        entropy: 0,
      };
      const divergence = computeDistributionalDivergence(reasonerDist, reflectorDist);
      jsd = divergence.jsd;
      
      console.log(
        `[JSD] Real JSD=${jsd.toFixed(4)} (was proxy=${mirrorAgreement ? (1 - mirrorAgreement.agreementRatio).toFixed(4) : 'n/a'}) ` +
        `overlap=${divergence.overlapMass.toFixed(3)} dominant=${divergence.dominantVoice}`
      );
    } catch (e) {
      // Fall back to proxy if real JSD computation fails
      jsd = mirrorAgreement ? (1 - mirrorAgreement.agreementRatio) : 0.5;
      console.warn('[JSD] Real JSD computation failed, using proxy:', e);
    }
  } else {
    // Only one field available — use proxy
    jsd = mirrorAgreement ? (1 - mirrorAgreement.agreementRatio) : 0.5;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PHASE 0.75 CHROMATIN: 384D Euchromatin Unfolding
  // When the 16D probability field collapse was competitive (tight gap),
  // re-embed the query at full 384D and re-score against cached basin
  // 384D vectors. If the winner changes, override the 16D winner.
  // This resolves centroid compression where distinct concepts collapse
  // in the JL projection. ATP-gated via the unfold module.
  // ═══════════════════════════════════════════════════════════════════════
  if (collapseResult?.wasCompetitive && winnerId) {
    try {
      const { unfoldAndReroute } = require('../organism/manifold/chromatin-unfold');
      const topK = fieldEntries
        .filter((e: any) => e.probability > 0)
        .slice(0, 5)
        .map((e: any) => ({
          basinId: e.basinId,
          label: e.label ?? e.basinId,
          probability: e.probability,
        }));

      const unfoldResult = await unfoldAndReroute({ queryText: query, topK });

      if (unfoldResult.unfolded && unfoldResult.changed && unfoldResult.winner384d) {
        console.log(
          `[CHROMATIN-UNFOLD] EUCHROMATIN: 16D="${collapseResult.selectedLabel}" → ` +
          `384D="${unfoldResult.winner384d.label}" ` +
          `(gap16d=${unfoldResult.gapBefore.toFixed(4)}, gap384d=${unfoldResult.gapAfter.toFixed(4)}, ` +
          `${unfoldResult.durationMs}ms)`
        );
      } else if (unfoldResult.unfolded) {
        console.log(
          `[CHROMATIN-UNFOLD] CONFIRMED: "${collapseResult?.selectedLabel}" ` +
          `(gap16d=${unfoldResult.gapBefore.toFixed(4)}, gap384d=${unfoldResult.gapAfter.toFixed(4)}, ` +
          `${unfoldResult.durationMs}ms)`
        );
      }
    } catch { /* chromatin unfold not available — non-fatal */ }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PHASE 0 CHROMATIN: Shadow 16D Routing Comparison (LEGACY)
  // Route the query in 16D alongside 3D. Compare winners. Log metric.
  // This is diagnostic only — the 3D winner is still used for everything.
  // The routingChangedOnUnfold metric tells us if 16D migration is worth doing.
  // ATP-gated: costs 1 SHADOW_UNFOLD per query.
  // ═══════════════════════════════════════════════════════════════════════
  let shadow16dResult: { winner16dId: string; routingChanged: boolean; winner16dDistance: number } | null = null;
  
  try {
    // Get the query's 16D vector (set during queryToSemanticPosition → projectToManifold)
    const queryVec16d = getLastEmbeddingVector();
    
    if (queryVec16d && winnerId) {
      // Check ATP budget for shadow unfold — skip if pool is below 20% reserve
      let canAffordShadow = true;
      if (isATPInitialized()) {
        const atpStatus = getATPStatus();
        const reserveThreshold = atpStatus.globalPool * 0.2;
        canAffordShadow = atpStatus.globalAvailable > reserveThreshold;
        if (!canAffordShadow) {
          recordShadowSkippedATP();
        }
      }
      
      if (canAffordShadow) {
        // Build map of basinId → vector16d for all basins that have 16D vectors
        const basinEngine = getGlobalBasinEngine();
        const allBasins = basinEngine.getAllBasins();
        const basinVectors = new Map<string, Float32Array>();
        
        for (const basin of allBasins) {
          if (basin.vector16d) {
            basinVectors.set(basin.id, basin.vector16d);
          }
        }
        
        // Only run shadow routing if we have enough 16D vectors for meaningful comparison
        if (basinVectors.size >= 5) {
          shadow16dResult = shadowRoute16d(queryVec16d, basinVectors, winnerId);
          
          // Log at 10% sampling rate to avoid spam
          if (Math.random() < 0.1 || shadow16dResult.routingChanged) {
            const winnerLabel3d = fieldEntries.find((e: any) => e.basinId === winnerId)?.label ?? winnerId;
            const winner16dBasin = allBasins.find(b => b.id === shadow16dResult!.winner16dId);
            const winnerLabel16d = winner16dBasin?.topic || winner16dBasin?.anchor || shadow16dResult.winner16dId;
            
            console.log(
              `[SHADOW-16D] ${shadow16dResult.routingChanged ? 'CHANGED' : 'AGREED'}: ` +
              `3D="${winnerLabel3d}" → 16D="${winnerLabel16d}" ` +
              `(16D dist=${shadow16dResult.winner16dDistance.toFixed(4)}, ` +
              `basins_with_16d=${basinVectors.size}/${allBasins.length})`
            );
          }
        }
      }
    }
  } catch (e) {
    // Shadow 16D routing failure is non-fatal — just a diagnostic
    console.warn('[SHADOW-16D] Shadow routing error (non-fatal):', e);
  }
  // ═══════════════════════════════════════════════════════════════════════

  try {
    // Build unresolved candidates from top-K basins (excluding winner)
    const topByProb = fieldEntries
      .filter((e: any) => e.constitutionalPermitted)
      .sort((a: any, b: any) => b.probability - a.probability)
      .slice(0, 7);
    
    const unresolvedCandidates: UnresolvedCandidate[] = topByProb
      .filter((e: any) => e.basinId !== winnerId)
      .map((e: any) => ({
        basinId: e.basinId,
        center: e.center ?? queryCoordinate,
        distance: e.distance ?? 50,
        alignmentScore: e.probability ?? 0,
        perspective: 'BOTH' as const,
        tickRecorded: currentTick,
      }));
    
    // Determine output policy from query category
    const outputPolicy: 'SSOT' | 'INFORMATIONAL' | 'PHATIC' | 'REFERENCE' = 'INFORMATIONAL';
    
    // Record into trajectory buffer
    trajectoryBuffer.record(
      reasonerLanding,
      reflectorLanding,
      jsd,
      unresolvedCandidates,
      winnerId,
      outputPolicy,
      currentTick,
    );
    
    console.log(
      `[TRAJECTORY] Recorded: winner=${winnerId?.substring(0, 20) || 'none'} ` +
      `jsd=${jsd.toFixed(3)} unresolved=${unresolvedCandidates.length} ` +
      `synchrony=${trajectoryBuffer.getSynchrony().toFixed(3)} ` +
      `trend=${trajectoryBuffer.getTensionTrend()}`
    );
  } catch (e) {
    // Trajectory buffer write failure is non-fatal
    console.warn('[TRAJECTORY] Buffer record error (non-fatal):', e);
  }
  // ═══════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════
  // RUMINATION: AUTOPOIETIC SELF-QUERY PROTOCOL
  // If REASONER and REFLECTOR genuinely disagree (high JSD), instead of
  // returning immediately, feed a semantic self-query back into the
  // pipeline. Each pass warms the trajectory buffer, strengthens
  // co-activations, and moves Kuramoto oscillators toward synchrony.
  //
  // The recursion IS the learning. Each loop through the pipeline warms
  // the buffer further, strengthens co-activations, and moves the
  // Kuramoto oscillators closer to synchrony. By the time the system
  // speaks, it has genuinely deliberated — not just retrieved.
  //
  // Maturana & Varela, 1972: Autopoiesis — the system produces itself.
  // ═══════════════════════════════════════════════════════════════════════
  let ruminationTrace: RuminationTrace | undefined;
  
  try {
    const ruminationEngine = getRuminationEngine();
    const currentSynchrony = trajectoryBuffer.getSynchrony();
    const currentWarmth = trajectoryBuffer.getWarmth();
    
    // Collect top-5 basin IDs for this pass (used for delta instrumentation)
    const currentTopBasinIds = fieldEntries
      .filter((e: any) => e.constitutionalPermitted)
      .sort((a: any, b: any) => b.probability - a.probability)
      .slice(0, 5)
      .map((e: any) => e.basinId as string);
    
    // Check if we should ruminate
    const skipReason = ruminationEngine.shouldRuminate(jsd, currentSynchrony, ruminationDepth);
    
    if (skipReason === null) {
      // ── ATP GATE: Rumination costs metabolic energy (escalating with depth) ──
      let atpGranted = false;
      const atpCost = ruminationEngine.computeAtpCost(ruminationDepth);
      
      if (isATPInitialized()) {
        try {
          const atpResult = await requestATP(
            SubsystemClass.COGNITION,
            AtpOperationType.INFERENCE,
            atpCost,
          );
          atpGranted = atpResult.granted;
          if (!atpGranted) {
            console.log(`[RUMINATION] ATP denied (cost=${atpCost} at depth=${ruminationDepth}): ${atpResult.reason}`);
          }
        } catch {
          // ATP not available — allow rumination without cost in dev
          atpGranted = process.env.NODE_ENV !== 'production';
        }
      } else {
        // ATP not initialized — allow in dev for testing
        atpGranted = process.env.NODE_ENV !== 'production';
      }
      
      if (!atpGranted) {
        ruminationTrace = ruminationEngine.buildSkippedTrace('ATP_EXHAUSTED');
      } else {
        // ── RUMINATION TRIGGERED ──
        // Initialize context on first pass, or use incoming context (per-request, not singleton)
        const originalQuery = incomingRuminationCtx?.originalQuery ?? query;
        const ruminationCtx = ruminationDepth === 0
          ? ruminationEngine.initContext(originalQuery, jsd, currentSynchrony, winnerId, currentTopBasinIds)
          : incomingRuminationCtx!;

        // Build ReflectionData from the result for self-query generation
        const winnerLabel = winnerEntry?.label ?? winnerEntry?.anchor ?? winnerId ?? 'unknown';
        const reflectionData: ReflectionData = {
          reasonerBasinLabel: winnerLabel,
          reasonerBasinId: winnerId ?? 'unknown',
          mirrorBasins: (result.reflection?.mirrorBasins ?? []).map((b: any) => ({
            basinId: b.basinId,
            basinLabel: b.basinLabel ?? b.basinId,
            score: b.score ?? 0,
          })),
          divergenceBasins: mirrorAgreement?.difference ?? [],
          intersectionBasins: mirrorAgreement?.intersection ?? [],
          dialecticMove: result.reflection?.dialecticMove ?? 'VALIDATE',
          dialecticPressure: result.reflection?.dialecticPressure ?? 0,
          jsd,
        };

        // Generate the semantic self-query (inner speech)
        const selfQuery = ruminationEngine.buildSelfQuery(originalQuery, reflectionData, ruminationDepth);
        
        // Build pass delta for instrumentation
        const previousTopBasins = ruminationCtx.topBasinHistory[ruminationCtx.topBasinHistory.length - 1] ?? [];
        const previousWinner = ruminationCtx.winnerHistory[ruminationCtx.winnerHistory.length - 1] ?? null;
        const newBasinsActivated = currentTopBasinIds.filter(id => !previousTopBasins.includes(id));
        
        const passDelta: RuminationPassDelta = {
          depth: ruminationDepth + 1,
          winnerBasinId: winnerId,
          winnerBasinLabel: winnerLabel,
          winnerChanged: previousWinner !== null && previousWinner !== winnerId,
          tensionBefore: ruminationCtx.tensionHistory[ruminationCtx.tensionHistory.length - 1] ?? jsd,
          tensionAfter: jsd,
          synchronyBefore: ruminationCtx.synchronyHistory[ruminationCtx.synchronyHistory.length - 1] ?? currentSynchrony,
          synchronyAfter: currentSynchrony,
          warmthBefore: currentWarmth,  // Will be updated after recursive call
          warmthAfter: currentWarmth,   // Placeholder — the real "after" comes from the next pass
          newBasinsActivated,
          atpCost,
        };
        
        ruminationEngine.recordPass(ruminationCtx, selfQuery, jsd, currentSynchrony, passDelta);

        // ── RECURSIVE CALL: The thought re-enters the pipeline ──
        // The trajectory buffer is already warm from this pass.
        // Pollination sees the co-activations accumulate.
        // Kuramoto oscillators advance toward synchrony.
        const ruminatedResult = await processReflectiveQuery({
          query: selfQuery,
          complexity,
          source: 'RUMINATION',
          voice,
          ruminationDepth: ruminationDepth + 1,
          ruminationContext: ruminationCtx,
        });

        // Return the ruminated result — it carries the full chain's trace
        return ruminatedResult;
      }
    } else {
      // Rumination not triggered — record why
      if (ruminationDepth > 0 && incomingRuminationCtx) {
        // We're exiting a rumination chain — finalize the trace (per-request context)
        // Compute total ATP cost with escalating costs per depth
        let totalAtpCost = 0;
        for (let d = 0; d < ruminationDepth; d++) {
          totalAtpCost += ruminationEngine.computeAtpCost(d);
        }
        ruminationTrace = ruminationEngine.finalize(incomingRuminationCtx, skipReason, totalAtpCost);
      } else {
        ruminationTrace = ruminationEngine.buildSkippedTrace(skipReason);
      }
    }
  } catch (e) {
    // Rumination failure is non-fatal — return the original result
    console.warn('[RUMINATION] Error (non-fatal, returning original result):', e);
  }
  // ═══════════════════════════════════════════════════════════════════════

  return {
    queryId: result.queryId,
    queryCoordinate,
    synthesis: result.synthesis,
    innerMonologue: result.innerMonologue,
    reflection: {
      traceCoordinate: result.reflection.traceCoordinate,
      metaBasinActivations: result.reflection.metaBasinActivations,
      coherenceJudgment: result.reflection.coherenceJudgment,
      blindSpots: result.reflection.blindSpots,
      confidenceCalibration: result.reflection.confidenceCalibration,
      dialecticMove: result.reflection.dialecticMove,
      dialecticPressure: result.reflection.dialecticPressure,
      modification: result.reflection.modification,
    },
    field: (routeToBasins as any)._lastField,
    collapseResult: (routeToBasins as any)._lastCollapseResult,
    propagation: (routeToBasins as any)._lastPropagation,
    gateEvaluation: {
      passCount: gateEvaluation.passCount,
      failCount: gateEvaluation.failCount,
      unknownCount: gateEvaluation.unknownCount,
      maxSeverity: gateEvaluation.maxSeverity,
    },
    internalReward: result.internalReward,
    timestamp: result.timestamp,
    ruminationTrace,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// DIAGNOSTIC ENDPOINT - Find Where Variance Dies
// ═══════════════════════════════════════════════════════════════════════════

import { diagnoseRoutingSignals, runDiagnosticBatch, runFullStackTrace, DIAGNOSTIC_QUERIES } from './routing-diagnostic';

/**
 * POST /api/reflective/diagnose
 * Run routing diagnostic on a single query
 */
reflectiveRouter.post('/diagnose', async (req, res) => {
  try {
    const { query } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query string required' });
    }
    
    const report = await diagnoseRoutingSignals(query);
    
    res.json({
      success: true,
      report,
    });
  } catch (error) {
    console.error('[REFLECTIVE/DIAGNOSE] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

/**
 * POST /api/reflective/diagnose-batch
 * Run diagnostic on diverse query set to find primary bottleneck
 */
reflectiveRouter.post('/diagnose-batch', async (req, res) => {
  try {
    const { queries } = req.body;
    const querySet = Array.isArray(queries) && queries.length > 0 
      ? queries 
      : DIAGNOSTIC_QUERIES;
    
    const result = await runDiagnosticBatch(querySet);
    
    res.json({
      success: true,
      queryCount: querySet.length,
      summary: result.summary,
      // Include top reports for inspection
      sampleReports: result.reports.slice(0, 5).map(r => ({
        query: r.query,
        embedding: r.embeddingLabel,
        variance: r.variance,
        jsd: r.jsd,
        diagnosis: r.diagnosis,
        primaryBottleneck: r.primaryBottleneck,
      })),
    });
  } catch (error) {
    console.error('[REFLECTIVE/DIAGNOSE-BATCH] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

/**
 * POST /api/reflective/trace
 * Full-stack trace for debugging - captures all four diagnostic artifacts
 */
reflectiveRouter.post('/trace', async (req, res) => {
  try {
    const { query } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query string required' });
    }
    
    const trace = await runFullStackTrace(query);
    
    res.json({
      success: true,
      trace,
    });
  } catch (error) {
    console.error('[REFLECTIVE/TRACE] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

/**
 * GET /api/reflective/pollination-stats
 * Monitor co-activation progress for self-seeding
 * 
 * Returns:
 * - totalPollinations: How many new basins have been spawned
 * - pairsTracked: Number of basin pairs with at least 1 co-activation
 * - readyForPollination: Pairs that have reached the threshold
 * - avgCoActivation: Average co-activation count across tracked pairs
 * - topPairs: The 10 most frequently co-activated pairs
 * - config: Current pollination configuration
 */
reflectiveRouter.get('/pollination-stats', (req, res) => {
  try {
    const pollinationEngine = getGlobalPollinationEngine();
    const basinEngine = getGlobalBasinEngine();
    
    const stats = pollinationEngine.getStats();
    const coActivationStats = pollinationEngine.getCoActivationStats(basinEngine);
    const config = pollinationEngine.getConfig();
    
    // Top 10 pairs by co-activation count
    const topPairs = coActivationStats
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .map(p => ({
        parentA: p.parentAName,
        parentB: p.parentBName,
        count: p.count,
        readyForPollination: p.readyForPollination,
        progressPercent: Math.min(100, Math.round((p.count / config.coActivationThreshold) * 100)),
      }));
    
    const allBasins = basinEngine.getAllBasins();
    const levelDistribution: Record<number, number> = {};
    for (const b of allBasins) {
      levelDistribution[b.hierarchyLevel] = (levelDistribution[b.hierarchyLevel] ?? 0) + 1;
    }

    res.json({
      success: true,
      data: {
        ...stats,
        totalBasins: allBasins.length,
        maxBasins: MAX_BASINS,
        capacityPercent: Math.round((allBasins.length / MAX_BASINS) * 100),
        levelDistribution,
        topPairs,
        config: {
          coActivationThreshold: config.coActivationThreshold,
          maxHierarchyLevel: config.maxHierarchyLevel,
          enableAutoPollinaion: config.enableAutoPollinaion,
        },
      },
    });
  } catch (error) {
    console.error('[REFLECTIVE/POLLINATION-STATS] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

/**
 * GET /api/reflective/rumination-stats
 * Monitor autopoietic rumination loop activity
 */
reflectiveRouter.get('/rumination-stats', (req, res) => {
  try {
    const ruminationEngine = getRuminationEngine();
    const stats = ruminationEngine.getStats();
    
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('[REFLECTIVE/RUMINATION-STATS] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

/**
 * GET /api/reflective/chromatin-phase0
 * Phase 0 Chromatin Architecture telemetry:
 * - Living Procrustes: anchor promotion stats
 * - Shadow 16D: routingChangedOnUnfold metric
 */
reflectiveRouter.get('/chromatin-phase0', (req, res) => {
  try {
    const livingProcrustes = getLivingProcrustesStatus();
    const shadow16d = getShadow16dStatus();
    const routingMode = getRoutingModeStatus();
    
    res.json({
      success: true,
      phase: 'PHASE_0.5_16D_ROUTING',
      description: 'Route in 16D, display in 3D — surgical distance computation switch',
      routingMode: {
        active: routingMode.mode,
        queriesProcessed: routingMode.queries,
        vec16dCoverage: routingMode.vec16dCoverage,
        basinsWithVec16d: routingMode.basinsWithVec16d,
        totalBasins: routingMode.totalBasins,
      },
      livingProcrustes: {
        promotedAnchors: livingProcrustes.promotedCount,
        totalAnchors: livingProcrustes.totalAnchors,
        recalcPending: livingProcrustes.recalcPending,
        promotedLabels: livingProcrustes.promotedLabels.slice(0, 20), // cap for response size
      },
      shadow16d: {
        totalQueries: shadow16d.totalQueries,
        routingChanged: shadow16d.routingChanged,
        routingChangedPercent: `${shadow16d.routingChangedPercent.toFixed(1)}%`,
        skippedATP: shadow16d.skippedATP,
        interpretation: shadow16d.totalQueries < 10
          ? 'INSUFFICIENT_DATA — need at least 10 queries'
          : shadow16d.routingChangedPercent < 5
            ? 'LOW — 16D routing mostly agrees with 3D. Full migration may not be justified.'
            : shadow16d.routingChangedPercent < 30
              ? 'MODERATE — 16D routing diverges occasionally. Migration would improve fidelity on ambiguous queries.'
              : 'HIGH — 16D routing frequently disagrees with 3D. Full migration strongly justified by data.',
      },
      euchromatin384d: (() => {
        try {
          const { getUnfoldStats } = require('../organism/manifold/chromatin-unfold');
          const stats = getUnfoldStats();
          return {
            totalQueries: stats.totalQueries,
            unfoldTriggered: stats.unfoldTriggered,
            winnersChanged: stats.winnersChanged,
            routingChangedOnUnfold: stats.unfoldTriggered > 0
              ? `${(stats.changeRate * 100).toFixed(1)}%`
              : 'N/A',
            skipped: stats.skipped,
          };
        } catch {
          return { status: 'not-loaded' };
        }
      })(),
    });
  } catch (error) {
    console.error('[REFLECTIVE/CHROMATIN-PHASE0] Error:', error);
    res.status(500).json({ error: String(error) });
  }
});

export { reflectiveRouter };
