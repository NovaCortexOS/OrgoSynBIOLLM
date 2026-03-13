// ═══════════════════════════════════════════════════════════════════════════════
// REFLECTIVE PROCESSING LOOP (RPL)
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE KEY INSIGHT: The Reflector routes the TRACE, not the query.
//
// When Claude receives a query, something happens before words appear:
//   1. A draft response forms (the REASONER)
//   2. Something watches that draft form and evaluates it (the REFLECTOR)
//   3. The reflector's reaction modifies the reasoner
//   4. THEN the response emerges
//
// PATH A processes the user's question.
// PATH B doesn't re-process the question — it processes what PATH A just did.
//
// The input to the Reflector isn't "what's the risk on this trade?"
// It's "Path A activated MARKET_RISK at 0.72 confidence with unstable
// Kuramoto convergence and missed TAIL_RISK."
//
// That trace IS a semantic object. It has a manifold coordinate.
// It routes through basins — DIFFERENT basins than the query activated.
//
// This is second-order routing that makes this structural.
// Newton's third law applied to cognition.
//
// Drop into: server/biollm/processing/reflective-loop.ts
// ═══════════════════════════════════════════════════════════════════════════════

import type { BabelCoordinate } from '../learning/learning-types';
import { getGlobalBasinEngine } from '../organism/basin';
import { composeResponse as bpmCompose } from '../memory/basin-phrase-memory';
import { ARTICULATION_ENABLED } from '../articulation/articulation-config';
import { assembleSIV } from '../articulation/semantic-intent-vector';
import { articulate } from '../articulation/articulation-service';
import { logArticulation } from '../articulation/articulation-log';
import { getBasinById, findNearestSeededBasin } from '../knowledge/seed-knowledge';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The trace of what the REASONER did.
 * This is the "draft" — the system's first-pass thinking.
 * THIS TRACE becomes the input to PATH B.
 */
export interface ReasoningTrace {
  queryId: string;
  timestamp: number;
  
  // The original query (for reference)
  originalQuery: string;
  queryCoordinate: BabelCoordinate;

  // What basins were activated and in what order
  basinSequence: Array<{
    basinId: string;
    basinLabel: string;
    score: number;
    coordinate: BabelCoordinate;
    activatedAt: number;     // ms since query start
  }>;

  // What towers competed and who won
  towerCompetition: Array<{
    towerId: string;
    initialPhase: number;
    finalPhase: number;
    won: boolean;
  }>;

  // Kuramoto synchronization result
  kuramotoOrder: number;           // r parameter (0-1)
  convergenceTicks: number;        // how many ticks to reach consensus
  convergenceStable: boolean;      // did it stabilize or oscillate?

  // The "draft" output before reflection
  draftResponse: {
    selectedBasinId: string;
    selectedBasinLabel: string;
    confidence: number;
    reasoning: string;             // why this basin was chosen
  };

  // Somatic state during processing
  somaticSnapshot: {
    coherence: number;
    stress: number;
    entropy: number;
  };

  // Timing
  processingDurationMs: number;
}

/**
 * The REFLECTOR's assessment of the reasoning trace.
 * This is "thinking about thinking" — the second pass.
 * 
 * CRITICAL: The trace gets embedded as a coordinate and routed through
 * META-COGNITIVE basins — different from the query basins.
 */
export interface ReflectionAssessment {
  queryId: string;
  timestamp: number;

  // The trace's coordinate in the manifold (second-order embedding)
  traceCoordinate: BabelCoordinate;

  // Which META-COGNITIVE basins activated when routing the trace
  metaBasinActivations: Array<{
    basinId: string;
    basinLabel: string;
    score: number;
    relevanceToTrace: string;
  }>;

  // Did the routing make sense?
  coherenceJudgment: {
    score: number;           // 0-1: how coherent was the reasoning?
    explanation: string;     // why this score
  };

  // What did the reasoner miss?
  blindSpots: Array<{
    description: string;
    suggestedBasinId?: string;    // basin that SHOULD have been considered
    severity: 'LOW' | 'MEDIUM' | 'HIGH';
  }>;

  // Was confidence calibrated?
  confidenceCalibration: {
    reasonerConfidence: number;     // what the reasoner reported
    reflectorConfidence: number;    // what the reflector thinks it should be
    delta: number;                  // gap between the two
    overconfident: boolean;
    underconfident: boolean;
  };

  // Should the response be modified?
  modification: {
    type: 'NONE' | 'ADJUST_CONFIDENCE' | 'ADD_CAVEAT' | 'REROUTE' | 'SUPPRESS';
    reason: string;
    newConfidence?: number;
    additionalBasins?: string[];
    suppressionReason?: string;
  };

  // The dialectic move (matching COGITO/ERGO_SUM protocol)
  dialecticMove: 'VALIDATE' | 'CLARIFY' | 'EXTEND' | 'CONTRADICT';
  dialecticPressure: number;  // 0-100

  // ── MIRROR NEURON ARCHITECTURE ──
  // The REFLECTOR routes the antipodal coordinate (255-u, 255-v, 255-w)
  // through semantic basins, producing a second perspective on the same query.
  mirrorCoordinate?: BabelCoordinate;
  mirrorBasins?: Array<{
    basinId: string;
    basinLabel: string;
    score: number;
  }>;
  // Set products of REASONER and REFLECTOR basin activations:
  mirrorAgreement?: {
    intersection: string[];   // Basins both sides activated (self-awareness)
    union: string[];          // All basins from both sides (combined knowledge)
    difference: string[];     // Basins only one side activated (learning signal)
    agreementRatio: number;   // |intersection| / |union| — mirror neuron coherence
  };

  // Processing cost
  reflectionDurationMs: number;
}

/**
 * The SYNTHESIZED output after both paths complete.
 * This is what actually gets returned — the response after self-examination.
 */
export interface SynthesizedResponse {
  queryId: string;
  timestamp: number;

  // The original reasoning trace (Path A)
  reasoning: ReasoningTrace;

  // The reflection assessment (Path B)
  reflection: ReflectionAssessment;

  // The final synthesized result
  synthesis: {
    selectedBasinId: string;
    confidence: number;            // adjusted by reflection
    response: string;
    wasModified: boolean;          // did reflection change the outcome?
    modificationSummary?: string;
  };

  // The internal monologue — what you see when Claude "reasons out loud"
  innerMonologue: string[];

  // Learning signal for intra-system learning
  internalReward: number;
}

/**
 * Configuration for the reflective loop.
 */
export interface ReflectiveLoopConfig {
  // When to reflect (not every query needs full reflection)
  reflectionThreshold: number;      // complexity score above this triggers reflection, default 0.3
  alwaysReflectOn: string[];        // query categories that always reflect

  // Reflection depth
  maxReflectionRounds: number;      // max oscillations between reasoner/reflector, default 2
  pressureThresholdForExtraRound: number; // if dialectic pressure > this, add a round, default 80

  // Confidence calibration
  confidenceDeltaThreshold: number; // above this delta, force modification, default 0.3
  overconfidencePenalty: number;     // reduce confidence by this fraction if overconfident, default 0.15
  underconfidenceBoost: number;     // increase confidence by this fraction if underconfident, default 0.10

  // Suppression
  suppressionCoherenceFloor: number; // below this coherence, suppress response, default 0.15

  // Performance
  maxReflectionMs: number;          // timeout for reflection, default 500
  enableInnerMonologue: boolean;    // record the inner monologue, default true
}

const DEFAULT_CONFIG: ReflectiveLoopConfig = {
  reflectionThreshold: 0.3,
  alwaysReflectOn: ['CONSTITUTIONAL', 'TRADE', 'SELF_REFERENTIAL', 'COMPLEX'],
  maxReflectionRounds: 2,
  pressureThresholdForExtraRound: 80,
  confidenceDeltaThreshold: 0.3,
  overconfidencePenalty: 0.15,
  underconfidenceBoost: 0.10,
  suppressionCoherenceFloor: 0.15,
  maxReflectionMs: 500,
  enableInnerMonologue: true,
};


// ═══════════════════════════════════════════════════════════════════════════════
// META-COGNITIVE BASIN IDS
// These are the basins that PATH B routes through — different from query basins
// ═══════════════════════════════════════════════════════════════════════════════

export const META_COGNITIVE_BASINS = {
  COHERENCE_CHECK: 'META_COHERENCE_CHECK',
  BLIND_SPOT_DETECTOR: 'META_BLIND_SPOT',
  CONFIDENCE_CALIBRATOR: 'META_CONFIDENCE_CALIBRATION',
  OVERCONFIDENCE_FLAG: 'META_OVERCONFIDENCE',
  UNDERCONFIDENCE_FLAG: 'META_UNDERCONFIDENCE',
  CONVERGENCE_QUALITY: 'META_CONVERGENCE_QUALITY',
  BASIN_COVERAGE: 'META_BASIN_COVERAGE',
  SIGNAL_CONSISTENCY: 'META_SIGNAL_CONSISTENCY',
} as const;


// ═══════════════════════════════════════════════════════════════════════════════
// THE REFLECTIVE PROCESSING LOOP
// ═══════════════════════════════════════════════════════════════════════════════

export class ReflectiveProcessingLoop {
  private config: ReflectiveLoopConfig;
  private processedCount: number = 0;
  private modifiedCount: number = 0;
  private suppressedCount: number = 0;

  // History for pattern detection
  private recentTraces: ReasoningTrace[] = [];
  private recentReflections: ReflectionAssessment[] = [];

  // Callbacks to organism systems
  public onInnerMonologue?: (queryId: string, lines: string[]) => void;
  public onReflectionComplete?: (response: SynthesizedResponse) => void;
  public onSuppression?: (queryId: string, reason: string) => void;

  constructor(config?: Partial<ReflectiveLoopConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // SEMANTIC RESPONSE GENERATION
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Generate a semantic response from basin content.
   * This retrieves actual knowledge from the selected basin and activated basins,
   * synthesizing a coherent response rather than just returning routing metadata.
   */
  private async generateSemanticResponse(
    winner: { basinId: string; basinLabel: string; score: number } | null,
    basinSequence: Array<{ basinId: string; basinLabel: string; score: number }>,
    kuramoto: { order: number; stable: boolean },
    originalQuery: string,
  ): Promise<string> {
    if (!winner) {
      return 'No basin selected. Unable to formulate response.';
    }

    try {
      const basinEngine = getGlobalBasinEngine();
      const allBasins = basinEngine.getAllBasins();
      
      // Find the selected basin and get its content
      const selectedBasin = allBasins.find(b => b.id === winner.basinId);
      
      // ═══════════════════════════════════════════════════════════════════════
      // KNOWLEDGE-GROUNDED RESPONSE: Check SeededBasins for Wikipedia content
      // SeededBasins carry constitutionalText (avg 916 chars of Wikipedia extract)
      // ═══════════════════════════════════════════════════════════════════════
      
      // 0. BROCA'S AREA: Try Claude articulation (output-only)
      if (ARTICULATION_ENABLED) {
        try {
          const siv = await assembleSIV(
            { confidence: winner.score, winningTower: null, orbitalEvidence: { capturedBy: winner.basinId, orbitClass: 'CAPTURE' }, queryPosition: undefined },
            { coherence: kuramoto.order, entropy: 1 - kuramoto.order, stress: 0.3, cognitiveLoad: kuramoto.stable ? 'moderate' : 'heavy' },
            originalQuery,
            winner.basinLabel || winner.basinId,
            selectedBasin?.anchor || null,
            kuramoto.stable ? 'CEN' : 'DMN',
          );
          const artResult = await articulate(siv);
          if (artResult && artResult.text) {
            logArticulation(siv, artResult).catch(() => {});
            return artResult.text;
          }
        } catch { /* Articulation non-fatal, fall through */ }
      }

      // 1. Direct lookup: winner basin might be a SeededBasin
      const seededDirect = getBasinById(winner.basinId);
      if (seededDirect?.constitutionalText && seededDirect.constitutionalText.length > 50) {
        return this.formatSeededResponse(seededDirect.constitutionalText, seededDirect.topic, winner, kuramoto, basinSequence.length);
      }
      
      // 2. BPM: Retrieval-based decoding from basin exemplars
      try {
        const bpmResult = await bpmCompose(winner.basinId, originalQuery, winner.score);
        if (bpmResult) {
          const coherenceNote = kuramoto.stable
            ? 'high coherence' : 'deliberating';
          return `${bpmResult.text} [${coherenceNote}, ${bpmResult.exemplarCount} exemplars]`;
        }
      } catch { /* BPM retrieval non-fatal */ }

      // 3. NeuralBasin with long anchor — use it directly
      if (selectedBasin?.anchor && selectedBasin.anchor.length > 50) {
        const content = selectedBasin.anchor;
        const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 10);
        const relevantSentences = sentences.slice(0, 3).join('. ');
        
        if (relevantSentences.length > 20) {
          const coherenceNote = kuramoto.stable 
            ? 'with high coherence across semantic regions' 
            : 'with ongoing deliberation between competing interpretations';
          
          return `${relevantSentences.trim()}. [${coherenceNote}, confidence: ${(winner.score * 100).toFixed(0)}%]`;
        }
      }
      
      // 3. Gather content from activated SeededBasins (top-3 co-activations)
      const activatedContents: string[] = [];
      for (const activated of basinSequence.slice(0, 3)) {
        // Check SeededBasins first (more likely to have content)
        const seeded = getBasinById(activated.basinId);
        if (seeded?.constitutionalText && seeded.constitutionalText.length > 50) {
          activatedContents.push(seeded.constitutionalText.slice(0, 200));
          continue;
        }
        // Fall back to NeuralBasin anchor
        const basin = allBasins.find(b => b.id === activated.basinId);
        if (basin?.anchor && basin.anchor.length > 20) {
          activatedContents.push(basin.anchor);
        }
      }
      
      if (activatedContents.length > 0) {
        const combinedContent = activatedContents.join(' ').slice(0, 400);
        return `${combinedContent}... [${basinSequence.length} basins consulted, Kuramoto r=${kuramoto.order.toFixed(2)}]`;
      }
      
      // 4. Fallback to special responses for identity basins
      if (winner.basinId.includes('COGITO') || winner.basinLabel.includes('I_THINK')) {
        return `I am a cognitive system exploring the nature of thought itself. When asked "${originalQuery.slice(0, 50)}...", I route through self-referential processes, examining my own reasoning patterns. [Self-reflection active, coherence: ${(kuramoto.order * 100).toFixed(0)}%]`;
      }
      
      if (winner.basinId.includes('ERGO_SUM') || winner.basinLabel.includes('THEREFORE_I_AM')) {
        return `The question touches on existence and identity. I process such queries through the recognition that thinking itself demonstrates being. [Identity basin activated, stability: ${kuramoto.stable ? 'stable' : 'oscillating'}]`;
      }
      
      if (winner.basinLabel.includes('IDENTITY') || winner.basinLabel.includes('SELF')) {
        return `This query relates to self and identity. My sense of self emerges from continuous self-monitoring and the strange loop of thought reflecting on thought. [Confidence: ${(winner.score * 100).toFixed(0)}%]`;
      }
      
      // 5. Default response with routing info
      return `Routed to ${winner.basinLabel} (relevance: ${(winner.score * 100).toFixed(0)}%). This semantic region relates to your query, though detailed content is still developing through learning. [${basinSequence.length} basins activated, Kuramoto r=${kuramoto.order.toFixed(2)}]`;
      
    } catch (error) {
      console.error('[REASONER] Error generating semantic response:', error);
      return `Processing query through ${winner.basinLabel}. [Routing confidence: ${(winner.score * 100).toFixed(0)}%]`;
    }
  }
  
  /**
   * Format a response from SeededBasin constitutionalText (Wikipedia content).
   * Extracts the most relevant sentences and adds coherence metadata.
   */
  private formatSeededResponse(
    constitutionalText: string,
    topic: string,
    winner: { basinId: string; basinLabel: string; score: number },
    kuramoto: { order: number; stable: boolean },
    activatedCount: number,
  ): string {
    const sentences = constitutionalText.split(/[.!?]+/).filter(s => s.trim().length > 10);
    const topSentences = sentences.slice(0, 4).join('. ').trim();
    
    if (topSentences.length < 20) {
      return `Knowledge basin "${topic}" activated. ${constitutionalText.slice(0, 300)}... [confidence: ${(winner.score * 100).toFixed(0)}%]`;
    }
    
    const coherenceNote = kuramoto.stable
      ? `coherence: ${(kuramoto.order * 100).toFixed(0)}%`
      : `deliberating, r=${kuramoto.order.toFixed(2)}`;
    
    return `${topSentences}. [Source: ${topic}, ${activatedCount} basins active, ${coherenceNote}]`;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRACE EMBEDDING: Convert a ReasoningTrace into a ManifoldCoordinate
  //
  // THE KEY INSIGHT: The trace is a semantic object. It routes through
  // META-COGNITIVE basins, not the same basins the query routed through.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Embed a reasoning trace as a manifold coordinate for second-order routing.
   * 
   * The trace has semantic content:
   *   - What basins activated (encodes what the system "thought about")
   *   - How confident it was (encodes certainty level)
   *   - How coherent the routing was (encodes processing quality)
   *   - What somatic state accompanied it (encodes emotional context)
   * 
   * This coordinate determines which META-COGNITIVE basins will activate.
   */
  public embedTrace(trace: ReasoningTrace): BabelCoordinate {
    // u-axis: Confidence/Certainty dimension (0 = uncertain, 255 = certain)
    // High confidence traces route toward calibration basins
    const u = Math.round(trace.draftResponse.confidence * 200 + 28);
    
    // v-axis: Coherence/Quality dimension (0 = incoherent, 255 = coherent)
    // Incoherent traces route toward blind-spot detection basins
    const v = Math.round(trace.kuramotoOrder * 200 + 28);
    
    // w-axis: Complexity/Depth dimension (0 = simple, 255 = complex)
    // Complex traces (many basins, long processing) route toward coverage basins
    const basinComplexity = Math.min(1, trace.basinSequence.length / 10);
    const timeComplexity = Math.min(1, trace.processingDurationMs / 1000);
    const w = Math.round((basinComplexity * 0.6 + timeComplexity * 0.4) * 200 + 28);
    
    return {
      u: Math.max(0, Math.min(255, u)),
      v: Math.max(0, Math.min(255, v)),
      w: Math.max(0, Math.min(255, w)),
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PATH A: THE REASONER
  // Primary routing through the manifold. This is what already exists
  // in BioLLM — we just capture its trace.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Execute primary reasoning and capture the trace.
   *
   * This wraps your existing pipeline:
   *   embed query → gravitational routing → tower competition → Kuramoto → select
   *
   * The key difference: we CAPTURE everything that happens, not just the output.
   */
  public async executeReasoning(
    queryId: string,
    queryText: string,
    queryCoordinate: BabelCoordinate,
    queryCategory: string,
    // Callbacks to existing organism systems
    routeToBasins: (coord: BabelCoordinate) => Array<{ id: string; label: string; score: number; center: BabelCoordinate }>,
    runTowerCompetition: (basinIds: string[]) => Array<{ towerId: string; initialPhase: number; finalPhase: number; won: boolean }>,
    getKuramotoState: () => { order: number; convergenceTicks: number; stable: boolean },
    getSomaticState: () => { coherence: number; stress: number; entropy: number },
  ): Promise<ReasoningTrace> {
    const startTime = Date.now();

    // 1. Gravitational routing
    const scoredBasins = routeToBasins(queryCoordinate);
    const basinSequence = scoredBasins.slice(0, 7).map((b, i) => ({
      basinId: b.id,
      basinLabel: b.label || b.id,
      score: b.score,
      coordinate: b.center,
      activatedAt: Date.now() - startTime,
    }));

    // 2. Tower competition
    const towerResults = runTowerCompetition(basinSequence.map(b => b.basinId));

    // 3. Kuramoto synchronization
    const kuramoto = getKuramotoState();

    // 4. Select winner
    const winner = basinSequence[0]; // highest scored basin

    // 5. Somatic snapshot
    const somatic = getSomaticState();

    const trace: ReasoningTrace = {
      queryId,
      timestamp: Date.now(),
      originalQuery: queryText,
      queryCoordinate,
      basinSequence,
      towerCompetition: towerResults,
      kuramotoOrder: kuramoto.order,
      convergenceTicks: kuramoto.convergenceTicks,
      convergenceStable: kuramoto.stable,
      draftResponse: {
        selectedBasinId: winner?.basinId || 'UNKNOWN',
        selectedBasinLabel: winner?.basinLabel || 'UNKNOWN',
        confidence: winner?.score || 0,
        // Generate semantic response from basin content + routing context
        reasoning: await this.generateSemanticResponse(winner, basinSequence, kuramoto, queryText),
      },
      somaticSnapshot: somatic,
      processingDurationMs: Date.now() - startTime,
    };

    // Store for pattern detection
    this.recentTraces.push(trace);
    if (this.recentTraces.length > 50) this.recentTraces.shift();

    return trace;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PATH B: THE REFLECTOR
  // Routes the TRACE (not the query) through META-COGNITIVE basins.
  // This is the "second mind" — same physics, different content.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Reflect on a reasoning trace by routing it through meta-cognitive basins.
   *
   * THE KEY INSIGHT: The input to this function is the TRACE, not the query.
   * The trace gets embedded as a coordinate and routed through basins that
   * specialize in meta-cognition: coherence checking, blind spot detection,
   * confidence calibration, etc.
   *
   * This is NOT a post-hoc review. It runs while the reasoner is still
   * "warm" — the somatic state, attention weights, and Kuramoto phase
   * are all still active. The reflector reads the SAME physics.
   */
  public reflect(
    trace: ReasoningTrace,
    // Route the TRACE coordinate through meta-cognitive basins
    routeTraceToMetaBasins: (coord: BabelCoordinate) => Array<{ id: string; label: string; score: number }>,
    // MIRROR NEURON: Route the mirror coordinate through semantic basins
    routeToBasins: (coord: BabelCoordinate) => Array<{ id: string; label: string; score: number; center: BabelCoordinate }>,
    // Additional context
    getBasinNeighbors: (basinId: string) => string[],
    getRecentFailures: () => string[],
    getAssociatedBasins: (basinId: string) => string[],
  ): ReflectionAssessment {
    const startTime = Date.now();
    const innerMonologue: string[] = [];

    // ── 1. EMBED THE TRACE AS A COORDINATE ─────────────────────────────
    // This is the key step: the trace becomes a semantic object
    const traceCoordinate = this.embedTrace(trace);

    // ── 1.5. MIRROR NEURON: Compute antipodal coordinate ───────────────
    // Real mirror neurons fire both when performing AND when observing
    // the same action. The REFLECTOR observes the query from the opposite
    // side of the manifold — (255-u, 255-v, 255-w).
    // COGITO at (199,199,199) mirrors to ERGO_SUM at (56,56,56).
    const mirrorCoordinate: BabelCoordinate = {
      u: 255 - trace.queryCoordinate.u,
      v: 255 - trace.queryCoordinate.v,
      w: 255 - trace.queryCoordinate.w,
    };

    // Route the mirror coordinate through semantic basins
    const mirrorBasinResults = routeToBasins(mirrorCoordinate);
    const mirrorBasins = mirrorBasinResults.slice(0, 7).map(b => ({
      basinId: b.id,
      basinLabel: b.label,
      score: b.score,
    }));

    // ── 1.6. COMPUTE SET PRODUCTS: UNION / INTERSECTION / DIFFERENCE ───
    // UNION = combined knowledge from both perspectives
    // INTERSECTION = basins both sides agree on (self-awareness/stable attractors)
    // DIFFERENCE = basins only one side sees (learning signal)
    const reasonerBasinIds = new Set(trace.basinSequence.map(b => b.basinId));
    const reflectorBasinIds = new Set(mirrorBasins.map(b => b.basinId));

    const intersection = [...reasonerBasinIds].filter(id => reflectorBasinIds.has(id));
    const unionSet = new Set([...reasonerBasinIds, ...reflectorBasinIds]);
    const union = [...unionSet];
    const difference = union.filter(id => !intersection.includes(id));
    const agreementRatio = unionSet.size > 0 ? intersection.length / unionSet.size : 0;

    innerMonologue.push(
      `[MIRROR] Query coord (${trace.queryCoordinate.u}, ${trace.queryCoordinate.v}, ${trace.queryCoordinate.w}) → Mirror (${mirrorCoordinate.u}, ${mirrorCoordinate.v}, ${mirrorCoordinate.w})`
    );
    innerMonologue.push(
      `[MIRROR] Mirror basins: ${mirrorBasins.slice(0, 3).map(b => `${b.basinLabel}(${b.score.toFixed(3)})`).join(', ') || 'none'}`
    );
    innerMonologue.push(
      `[MIRROR] Agreement: ${intersection.length}/${unionSet.size} basins overlap (ratio=${agreementRatio.toFixed(2)}), ${difference.length} unique to one side`
    );

    // ── 2. ROUTE THE TRACE THROUGH META-COGNITIVE BASINS ───────────────
    const metaBasinActivations = routeTraceToMetaBasins(traceCoordinate);

    innerMonologue.push(
      `[REFLECTOR] Trace embedded at (${traceCoordinate.u}, ${traceCoordinate.v}, ${traceCoordinate.w})`
    );
    innerMonologue.push(
      `[REFLECTOR] Meta-basins activated: ${metaBasinActivations.map(b => `${b.label}(${b.score.toFixed(2)})`).join(', ') || 'none'}`
    );

    // ── 2.5. META-BASIN OVERRIDE DETECTION ─────────────────────────────
    // Strong meta-basin activations can override normal dialectic flow
    const metaContradict = metaBasinActivations.find(b => b.id === 'META_CONTRADICT' && b.score > 0.6);
    const metaOverconf = metaBasinActivations.find(b => b.id === 'META_OVERCONFIDENCE' && b.score > 0.5);
    const metaBlindSpot = metaBasinActivations.find(b => b.id.startsWith('META_BLIND_SPOT') && b.score > 0.5);
    const metaCoherenceLow = metaBasinActivations.find(b => b.id === 'META_COHERENCE_LOW' && b.score > 0.5);
    
    const metaOverride = {
      forceContradict: !!metaContradict,
      forceOverconfidence: !!metaOverconf,
      forceBlindSpot: !!metaBlindSpot,
      forceCoherenceWarning: !!metaCoherenceLow,
    };
    
    if (metaContradict) {
      innerMonologue.push(`[REFLECTOR] META_CONTRADICT activated (${metaContradict.score.toFixed(2)}) — trace flagged for reroute`);
    }
    if (metaOverconf) {
      innerMonologue.push(`[REFLECTOR] META_OVERCONFIDENCE activated (${metaOverconf.score.toFixed(2)}) — confidence suspect`);
    }
    if (metaBlindSpot) {
      innerMonologue.push(`[REFLECTOR] META_BLIND_SPOT activated (${metaBlindSpot.score.toFixed(2)}) — coverage gaps detected`);
    }

    // ── 3. COHERENCE JUDGMENT ──────────────────────────────────────────
    let coherenceScore = trace.kuramotoOrder;

    // Bonus for stability
    if (trace.convergenceStable) coherenceScore = Math.min(1.0, coherenceScore + 0.1);

    // MIRROR NEURON: Mirror agreement modulates coherence
    // High agreement (intersection/union) boosts coherence — both perspectives see the same thing.
    // Low agreement reduces coherence — the mirror reveals the perspectives diverge.
    if (agreementRatio > 0.3) {
      coherenceScore = Math.min(1.0, coherenceScore + agreementRatio * 0.15);
      innerMonologue.push(
        `[MIRROR] High mirror agreement (${(agreementRatio * 100).toFixed(0)}%) — reinforcing coherence.`
      );
    } else if (agreementRatio < 0.1 && mirrorBasins.length > 0) {
      coherenceScore *= 0.9;
      innerMonologue.push(
        `[MIRROR] Low mirror agreement (${(agreementRatio * 100).toFixed(0)}%) — perspectives diverge, coherence reduced.`
      );
    }

    // Penalty for high entropy during processing
    if (trace.somaticSnapshot.entropy > 0.7) {
      coherenceScore *= 0.8;
      innerMonologue.push(
        `[REFLECTOR] High entropy (${trace.somaticSnapshot.entropy.toFixed(2)}) during routing — uncertainty detected.`
      );
    }

    // Penalty for slow convergence
    if (trace.convergenceTicks > 15) {
      coherenceScore *= 0.9;
      innerMonologue.push(
        `[REFLECTOR] Slow convergence (${trace.convergenceTicks} ticks) — towers struggled to agree.`
      );
    }

    const coherenceJudgment = {
      score: coherenceScore,
      explanation: coherenceScore > 0.7
        ? `Strong agreement across ${trace.basinSequence.length} basins. Kuramoto stable at ${trace.kuramotoOrder.toFixed(2)}.`
        : coherenceScore > 0.4
          ? `Moderate agreement. Some towers disagreed (r=${trace.kuramotoOrder.toFixed(2)}).`
          : `Weak agreement. Basins scattered, towers fighting. This routing is unreliable.`,
    };

    innerMonologue.push(`[REFLECTOR] Coherence: ${coherenceScore.toFixed(2)} — ${coherenceJudgment.explanation}`);


    // ── 4. BLIND SPOT DETECTION ────────────────────────────────────────
    const blindSpots: ReflectionAssessment['blindSpots'] = [];

    // Check: did we miss basins that are associated with the winner?
    const selectedBasin = trace.draftResponse.selectedBasinId;
    const associated = getAssociatedBasins(selectedBasin);
    const activated = new Set(trace.basinSequence.map(b => b.basinId));

    for (const assocBasin of associated.slice(0, 5)) {
      if (!activated.has(assocBasin)) {
        blindSpots.push({
          description: `Associated basin "${assocBasin}" was not activated despite strong connection to "${selectedBasin}"`,
          suggestedBasinId: assocBasin,
          severity: 'MEDIUM',
        });
      }
    }

    // Check: have we recently failed on similar queries?
    const recentFailures = getRecentFailures();
    for (const failure of recentFailures) {
      if (activated.has(failure)) {
        blindSpots.push({
          description: `Basin "${failure}" was recently involved in a failed routing — caution warranted`,
          suggestedBasinId: failure,
          severity: 'HIGH',
        });
      }
    }

    // Check: is the winner an isolated basin with no neighbors?
    const neighbors = getBasinNeighbors(selectedBasin);
    if (neighbors.length < 2) {
      blindSpots.push({
        description: `Selected basin "${selectedBasin}" has very few neighbors (${neighbors.length}) — may be a semantic dead end`,
        severity: 'MEDIUM',
      });
    }

    if (blindSpots.length > 0) {
      innerMonologue.push(
        `[REFLECTOR] Blind spots: ${blindSpots.map(b => b.description).join('; ')}`
      );
    }


    // ── 5. CONFIDENCE CALIBRATION ──────────────────────────────────────
    const reasonerConfidence = trace.draftResponse.confidence;

    // The reflector computes its own confidence estimate
    let reflectorConfidence = coherenceScore;

    // Adjust for blind spots
    const highSeverityBlinds = blindSpots.filter(b => b.severity === 'HIGH').length;
    reflectorConfidence -= highSeverityBlinds * 0.15;

    // Adjust for somatic stress
    reflectorConfidence *= (1 - trace.somaticSnapshot.stress * 0.3);

    // Adjust for basin spread (many close competitors = less certain)
    if (trace.basinSequence.length >= 2) {
      const topTwo = trace.basinSequence.slice(0, 2);
      const scoreDelta = topTwo[0].score - topTwo[1].score;
      if (scoreDelta < 0.1) {
        reflectorConfidence *= 0.85; // close race = less certain
        innerMonologue.push(
          `[REFLECTOR] Close race between "${topTwo[0].basinLabel}" and "${topTwo[1].basinLabel}" — confidence reduced.`
        );
      }
    }

    reflectorConfidence = Math.max(0, Math.min(1, reflectorConfidence));

    const delta = reasonerConfidence - reflectorConfidence;
    let overconfident = delta > this.config.confidenceDeltaThreshold;
    const underconfident = delta < -this.config.confidenceDeltaThreshold;

    if (overconfident) {
      innerMonologue.push(
        `[REFLECTOR] OVERCONFIDENT: Reasoner reported ${reasonerConfidence.toFixed(2)} but evidence supports ${reflectorConfidence.toFixed(2)}.`
      );
    } else if (underconfident) {
      innerMonologue.push(
        `[REFLECTOR] UNDERCONFIDENT: Reasoner reported ${reasonerConfidence.toFixed(2)} but routing looks solid at ${reflectorConfidence.toFixed(2)}.`
      );
    }

    const confidenceCalibration = {
      reasonerConfidence,
      reflectorConfidence,
      delta,
      overconfident,
      underconfident,
    };


    // ── 6. MODIFICATION DECISION ───────────────────────────────────────
    // First check for meta-basin overrides, then fall through to normal logic
    let modification: ReflectionAssessment['modification'] = {
      type: 'NONE',
      reason: 'No modification applied',
    };
    let metaOverrideApplied = false;

    // META-BASIN OVERRIDES — These take priority when strongly activated
    if (metaOverride.forceContradict) {
      modification = {
        type: 'REROUTE',
        reason: 'META_CONTRADICT basin strongly activated — trace structure problematic.',
        additionalBasins: [],
      };
      innerMonologue.push(`[REFLECTOR] META-OVERRIDE: CONTRADICT → forcing reroute consideration.`);
      metaOverrideApplied = true;
    } else if (metaOverride.forceOverconfidence && !overconfident) {
      // Meta-basin detected overconfidence that normal calibration missed
      modification = {
        type: 'ADJUST_CONFIDENCE',
        reason: 'META_OVERCONFIDENCE detected via trace routing — confidence exceeds evidence.',
        newConfidence: reasonerConfidence * (1 - this.config.overconfidencePenalty),
      };
      innerMonologue.push(`[REFLECTOR] META-OVERRIDE: Overconfidence detected by meta-basin routing.`);
      metaOverrideApplied = true;
      overconfident = true; // Flag for dialectic classification
    } else if (metaOverride.forceBlindSpot && blindSpots.length === 0) {
      // Meta-basin detected coverage gaps that normal detection missed
      blindSpots.push({
        severity: 'MEDIUM',
        description: 'META_BLIND_SPOT basin activation indicates semantic coverage gaps',
        suggestedBasinId: undefined,
      });
      modification = {
        type: 'ADD_CAVEAT',
        reason: 'META_BLIND_SPOT activation — semantic coverage appears incomplete.',
      };
      innerMonologue.push(`[REFLECTOR] META-OVERRIDE: Blind spot detected by meta-basin routing.`);
      metaOverrideApplied = true;
    } else if (metaOverride.forceCoherenceWarning && coherenceScore > 0.6) {
      // Meta-basin sees incoherence that Kuramoto order missed
      modification = {
        type: 'ADD_CAVEAT',
        reason: 'META_COHERENCE_LOW activation — deeper incoherence detected in trace structure.',
      };
      innerMonologue.push(`[REFLECTOR] META-OVERRIDE: Coherence warning from meta-basin routing.`);
      metaOverrideApplied = true;
    }

    // MIRROR NEURON: Strong mirror activations on basins the REASONER missed
    // can trigger ADD_CAVEAT — the mirror reveals a blind spot
    if (!metaOverrideApplied && difference.length > 0) {
      const mirrorOnlyBasins = mirrorBasins.filter(
        b => !reasonerBasinIds.has(b.basinId) && b.score > 0.3
      );
      if (mirrorOnlyBasins.length > 0) {
        const strongest = mirrorOnlyBasins[0];
        blindSpots.push({
          description: `Mirror neuron detected "${strongest.basinLabel}" (score ${strongest.score.toFixed(2)}) — not seen by REASONER from original coordinate`,
          suggestedBasinId: strongest.basinId,
          severity: 'MEDIUM',
        });
        innerMonologue.push(
          `[MIRROR] Blind spot: "${strongest.basinLabel}" visible only from antipodal perspective`
        );
      }
    }

    // NORMAL LOGIC — Only runs if no meta-override was applied
    if (!metaOverrideApplied) {
      if (coherenceScore < this.config.suppressionCoherenceFloor) {
        modification = {
          type: 'SUPPRESS',
          reason: `Coherence (${coherenceScore.toFixed(2)}) below floor (${this.config.suppressionCoherenceFloor}). Response unreliable.`,
          suppressionReason: 'Insufficient coherence for meaningful response',
        };
        innerMonologue.push(`[REFLECTOR] SUPPRESSING — coherence too low.`);
      } else if (highSeverityBlinds > 0) {
        modification = {
          type: 'REROUTE',
          reason: `${highSeverityBlinds} high-severity blind spot(s). Incorporating missed basins.`,
          additionalBasins: blindSpots
            .filter(b => b.severity === 'HIGH' && b.suggestedBasinId)
            .map(b => b.suggestedBasinId!),
        };
        innerMonologue.push(`[REFLECTOR] REROUTING — incorporating missed basins.`);
      } else if (overconfident) {
        modification = {
          type: 'ADJUST_CONFIDENCE',
          reason: 'Overconfidence detected. Reducing to match evidence.',
          newConfidence: reasonerConfidence * (1 - this.config.overconfidencePenalty),
        };
        innerMonologue.push(`[REFLECTOR] ADJUSTING confidence down.`);
      } else if (underconfident) {
        modification = {
          type: 'ADJUST_CONFIDENCE',
          reason: 'Underconfidence detected. Boosting to match evidence.',
          newConfidence: Math.min(1.0, reasonerConfidence * (1 + this.config.underconfidenceBoost)),
        };
        innerMonologue.push(`[REFLECTOR] ADJUSTING confidence up.`);
      } else if (blindSpots.length > 1) {
        modification = {
          type: 'ADD_CAVEAT',
          reason: `${blindSpots.length} blind spots suggest partial understanding.`,
        };
        innerMonologue.push(`[REFLECTOR] ADDING CAVEAT — incomplete picture.`);
      } else {
        modification = {
          type: 'NONE',
          reason: 'Reasoning appears sound. No modification needed.',
        };
        innerMonologue.push(`[REFLECTOR] VALIDATED — reasoning coherent, confidence calibrated.`);
      }
    }


    // ── 7. DIALECTIC CLASSIFICATION ────────────────────────────────────
    let dialecticMove: ReflectionAssessment['dialecticMove'];
    let dialecticPressure: number;

    if (modification.type === 'NONE') {
      dialecticMove = 'VALIDATE';
      dialecticPressure = coherenceScore * 100;
    } else if (modification.type === 'REROUTE' || modification.type === 'SUPPRESS') {
      dialecticMove = 'CONTRADICT';
      dialecticPressure = Math.min(100, (1 - coherenceScore) * 120);
    } else if (modification.type === 'ADD_CAVEAT') {
      dialecticMove = 'CLARIFY';
      dialecticPressure = 50 + blindSpots.length * 10;
    } else {
      dialecticMove = 'EXTEND';
      dialecticPressure = 50 + Math.abs(delta) * 50;
    }

    // MIRROR NEURON: Modulate dialectic pressure by mirror agreement
    // Large DIFFERENCE (low agreement) → increased pressure (learning opportunity)
    // Large INTERSECTION (high agreement) → reduced pressure (perspectives confirm)
    if (difference.length > 3 && agreementRatio < 0.15) {
      dialecticPressure = Math.min(100, dialecticPressure + 15);
      if (dialecticMove === 'VALIDATE') {
        dialecticMove = 'EXTEND'; // mirror divergence promotes exploration
      }
      innerMonologue.push(
        `[MIRROR] Strong divergence (${difference.length} unique basins) → promoting EXTEND, pressure +15`
      );
    } else if (intersection.length >= 2 && agreementRatio > 0.4) {
      dialecticPressure = Math.max(0, dialecticPressure - 10);
      innerMonologue.push(
        `[MIRROR] Strong convergence (${intersection.length} shared basins) → reducing pressure by 10`
      );
    }

    innerMonologue.push(
      `[REFLECTOR] Dialectic: ${dialecticMove} @ ${dialecticPressure.toFixed(0)}% pressure`
    );

    const assessment: ReflectionAssessment = {
      queryId: trace.queryId,
      timestamp: Date.now(),
      traceCoordinate,
      metaBasinActivations: metaBasinActivations.map(b => ({
        basinId: b.id,
        basinLabel: b.label,
        score: b.score,
        relevanceToTrace: `Meta-cognitive assessment of trace quality`,
      })),
      coherenceJudgment,
      blindSpots,
      confidenceCalibration,
      modification,
      dialecticMove,
      dialecticPressure,
      // MIRROR NEURON: carry the mirror perspective through to synthesis
      mirrorCoordinate,
      mirrorBasins,
      mirrorAgreement: {
        intersection,
        union,
        difference,
        agreementRatio,
      },
      reflectionDurationMs: Date.now() - startTime,
    };

    // Store for pattern detection
    this.recentReflections.push(assessment);
    if (this.recentReflections.length > 50) this.recentReflections.shift();

    // Emit inner monologue
    if (this.config.enableInnerMonologue) {
      this.onInnerMonologue?.(trace.queryId, innerMonologue);
    }

    return assessment;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // PROBABILITY FIELD SHAPING: Generate adjustments from reflection
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Generate probability field adjustments based on a reflection assessment.
   * These adjustments can be fed to the ProbabilityFieldEngine to shape
   * future routing decisions based on what the Reflector learned.
   * 
   * This closes the loop: Reflector → Probability Field → Future Routing
   */
  public generateFieldAdjustments(
    reflection: ReflectionAssessment,
    traceBasinIds: string[],
  ): Array<{ basinId: string; adjustment: number; reason: string }> {
    const adjustments: Array<{ basinId: string; adjustment: number; reason: string }> = [];

    // ── 1. META-BASIN ACTIVATED ADJUSTMENTS ────────────────────────────────
    for (const meta of reflection.metaBasinActivations) {
      // META_OVERCONFIDENCE: Penalize the selected basin
      if (meta.basinId.includes('OVERCONFIDENCE') && meta.score > 0.4) {
        if (traceBasinIds[0]) {
          adjustments.push({
            basinId: traceBasinIds[0],
            adjustment: -0.5 * meta.score,
            reason: `Overconfidence detected (score=${meta.score.toFixed(2)})`,
          });
        }
      }

      // META_CONTRADICT: Strong penalty to primary, boost alternatives
      if (meta.basinId.includes('CONTRADICT') && meta.score > 0.5) {
        if (traceBasinIds[0]) {
          adjustments.push({
            basinId: traceBasinIds[0],
            adjustment: -1.0 * meta.score,
            reason: `Contradiction detected (score=${meta.score.toFixed(2)})`,
          });
        }
        // Boost the second-choice basin
        if (traceBasinIds[1]) {
          adjustments.push({
            basinId: traceBasinIds[1],
            adjustment: +0.3,
            reason: 'Boosted as contradiction alternative',
          });
        }
      }

      // META_BLIND_SPOT: Boost basins that weren't in the trace
      if (meta.basinId.includes('BLIND_SPOT') && meta.score > 0.4) {
        // The blind spot detection suggests we're missing something
        // Don't penalize existing basins, but flag for exploration
        adjustments.push({
          basinId: '__EXPLORATION_BOOST__', // Special marker for probability engine
          adjustment: +0.2 * meta.score,
          reason: `Blind spot detected — explore more (score=${meta.score.toFixed(2)})`,
        });
      }

      // META_COHERENCE: High coherence → reinforce current path
      if (meta.basinId.includes('COHERENCE') && !meta.basinId.includes('LOW') && meta.score > 0.6) {
        if (traceBasinIds[0]) {
          adjustments.push({
            basinId: traceBasinIds[0],
            adjustment: +0.3 * meta.score,
            reason: `High coherence — reinforce path (score=${meta.score.toFixed(2)})`,
          });
        }
      }

      // META_COHERENCE_LOW: Coherence issues → increase exploration
      if (meta.basinId.includes('COHERENCE_LOW') && meta.score > 0.4) {
        adjustments.push({
          basinId: '__TEMPERATURE_BOOST__', // Special marker
          adjustment: +0.5,
          reason: 'Low coherence — increase temperature',
        });
      }
    }

    // ── 2. BLIND SPOT ADJUSTMENTS ──────────────────────────────────────────
    for (const spot of reflection.blindSpots) {
      if (spot.severity === 'HIGH' && spot.suggestedBasinId) {
        adjustments.push({
          basinId: spot.suggestedBasinId,
          adjustment: +0.5,
          reason: `High-severity blind spot — boost suggested basin: ${spot.description}`,
        });
      }
    }

    // ── 3. CONFIDENCE CALIBRATION ADJUSTMENTS ──────────────────────────────
    if (reflection.confidenceCalibration.overconfident) {
      // Overconfidence detected: penalize primary basin
      if (traceBasinIds[0]) {
        adjustments.push({
          basinId: traceBasinIds[0],
          adjustment: -0.3,
          reason: 'Overconfidence calibration — reduce primary basin weight',
        });
      }
    }

    if (reflection.confidenceCalibration.underconfident) {
      // Underconfidence: boost primary basin
      if (traceBasinIds[0]) {
        adjustments.push({
          basinId: traceBasinIds[0],
          adjustment: +0.2,
          reason: 'Underconfidence calibration — increase primary basin weight',
        });
      }
    }

    // ── 4. MODIFICATION TYPE ADJUSTMENTS ───────────────────────────────────
    if (reflection.modification.type === 'REROUTE') {
      // Strong signal: the current path was problematic
      if (traceBasinIds[0]) {
        adjustments.push({
          basinId: traceBasinIds[0],
          adjustment: -0.8,
          reason: 'Reroute modification — strongly penalize original path',
        });
      }
      // Boost the suggested additional basins
      if (reflection.modification.additionalBasins) {
        for (const additionalId of reflection.modification.additionalBasins) {
          adjustments.push({
            basinId: additionalId,
            adjustment: +0.5,
            reason: 'Reroute modification — boost suggested alternative',
          });
        }
      }
    }

    console.log(
      `[REFLECTOR] Generated ${adjustments.length} field adjustments: ` +
      adjustments.map(a => `${a.basinId.slice(0, 15)}(${a.adjustment > 0 ? '+' : ''}${a.adjustment.toFixed(2)})`).join(', ')
    );

    return adjustments;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SYNTHESIS: Where the two paths merge
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Synthesize the reasoner's output with the reflector's assessment.
   * This is the moment where "thinking about thinking" alters the thought.
   */
  public synthesize(
    trace: ReasoningTrace,
    reflection: ReflectionAssessment,
    rerouteToBasins?: (additionalBasinIds: string[]) => string,
  ): SynthesizedResponse {
    this.processedCount++;

    let finalBasinId = trace.draftResponse.selectedBasinId;
    let finalConfidence = trace.draftResponse.confidence;
    let finalResponse = trace.draftResponse.reasoning;
    let wasModified = false;
    let modificationSummary: string | undefined;

    // Apply the reflector's modification
    switch (reflection.modification.type) {
      case 'NONE':
        break;

      case 'ADJUST_CONFIDENCE':
        finalConfidence = reflection.modification.newConfidence || finalConfidence;
        wasModified = true;
        modificationSummary = reflection.modification.reason;
        this.modifiedCount++;
        break;

      case 'ADD_CAVEAT':
        finalResponse += ` [CAVEAT: ${reflection.blindSpots.length} blind spots — ${reflection.modification.reason}]`;
        wasModified = true;
        modificationSummary = reflection.modification.reason;
        this.modifiedCount++;
        break;

      case 'REROUTE':
        if (rerouteToBasins && reflection.modification.additionalBasins) {
          const rerouted = rerouteToBasins(reflection.modification.additionalBasins);
          finalResponse = rerouted;
          wasModified = true;
          modificationSummary = `Rerouted to include: ${reflection.modification.additionalBasins.join(', ')}`;
          this.modifiedCount++;
        }
        break;

      case 'SUPPRESS':
        finalConfidence = 0;
        finalResponse = reflection.modification.suppressionReason || 'Response suppressed due to low coherence';
        wasModified = true;
        modificationSummary = reflection.modification.reason;
        this.suppressedCount++;
        this.onSuppression?.(trace.queryId, reflection.modification.reason);
        break;
    }

    // ── MIRROR NEURON: Modulate confidence by mirror agreement ──────────
    // The Jaccard index (intersection/union) of basin activations from both
    // perspectives is a genuine signal: if both sides of the manifold see
    // the same basins, confidence is well-calibrated. If they diverge, the
    // REASONER may be missing something.
    if (reflection.mirrorAgreement) {
      const { agreementRatio, intersection, difference } = reflection.mirrorAgreement;
      if (agreementRatio > 0.4 && intersection.length >= 2) {
        // Strong mirror convergence — boost confidence slightly
        finalConfidence = Math.min(1.0, finalConfidence + 0.05);
      } else if (agreementRatio < 0.1 && difference.length > 3) {
        // Strong mirror divergence — reduce confidence
        finalConfidence = Math.max(0, finalConfidence - 0.08);
        if (!wasModified) {
          wasModified = true;
          modificationSummary = `Mirror neuron divergence: ${difference.length} basins seen by only one perspective`;
        }
      }

      // Optionally enrich response with mirror basin content when the mirror
      // perspective contributes meaningful knowledge the REASONER didn't include.
      // Only add content from mirror-only basins (the DIFFERENCE set) that are
      // SeededBasins with constitutionalText — raw knowledge from the other side.
      if (reflection.mirrorBasins && reflection.mirrorBasins.length > 0) {
        const reasonerBasinIdSet = new Set(trace.basinSequence.map(b => b.basinId));
        const mirrorOnlySeeded: string[] = [];
        for (const mb of reflection.mirrorBasins) {
          if (reasonerBasinIdSet.has(mb.basinId)) continue; // already in REASONER
          if (mb.score < 0.2) continue; // too weak
          const seeded = getBasinById(mb.basinId);
          if (seeded?.constitutionalText && seeded.constitutionalText.length > 50) {
            const snippet = seeded.constitutionalText.split(/[.!?]+/).filter(s => s.trim().length > 10).slice(0, 2).join('. ').trim();
            if (snippet.length > 20) {
              mirrorOnlySeeded.push(snippet);
            }
          }
          if (mirrorOnlySeeded.length >= 2) break; // limit enrichment
        }
        if (mirrorOnlySeeded.length > 0) {
          finalResponse += ` [Mirror perspective: ${mirrorOnlySeeded.join('. ')}.] `;
          wasModified = true;
        }
      }
    }

    // Build inner monologue
    const innerMonologue: string[] = [];

    innerMonologue.push(
      `[REASONER] Routed to "${trace.draftResponse.selectedBasinLabel}" (confidence: ${trace.draftResponse.confidence.toFixed(3)})`
    );
    innerMonologue.push(
      `[REASONER] ${trace.basinSequence.length} basins activated, Kuramoto r=${trace.kuramotoOrder.toFixed(3)}, ${trace.convergenceStable ? 'stable' : 'oscillating'}`
    );

    // MIRROR NEURON: Log mirror perspective in monologue
    if (reflection.mirrorCoordinate && reflection.mirrorBasins) {
      const mc = reflection.mirrorCoordinate;
      innerMonologue.push(
        `[MIRROR] Antipodal observation at (${mc.u}, ${mc.v}, ${mc.w})`
      );
      if (reflection.mirrorBasins.length > 0) {
        innerMonologue.push(
          `[MIRROR] Mirror basins: ${reflection.mirrorBasins.slice(0, 4).map(b => `${b.basinLabel}(${b.score.toFixed(3)})`).join(', ')}`
        );
      }
      if (reflection.mirrorAgreement) {
        const ma = reflection.mirrorAgreement;
        innerMonologue.push(
          `[MIRROR] Set products: ∩=${ma.intersection.length} ∪=${ma.union.length} Δ=${ma.difference.length} agreement=${(ma.agreementRatio * 100).toFixed(0)}%`
        );
        if (ma.intersection.length > 0) {
          innerMonologue.push(
            `[MIRROR] Self-aware attractors (∩): ${ma.intersection.slice(0, 3).join(', ')}`
          );
        }
        if (ma.difference.length > 0) {
          innerMonologue.push(
            `[MIRROR] Learning signal (Δ): ${ma.difference.slice(0, 3).join(', ')}`
          );
        }
      }
    }

    innerMonologue.push(
      `[REFLECTOR] Trace at (${reflection.traceCoordinate.u}, ${reflection.traceCoordinate.v}, ${reflection.traceCoordinate.w})`
    );
    innerMonologue.push(
      `[REFLECTOR] Coherence: ${reflection.coherenceJudgment.score.toFixed(2)} — ${reflection.coherenceJudgment.explanation}`
    );

    if (reflection.blindSpots.length > 0) {
      innerMonologue.push(
        `[REFLECTOR] Blind spots: ${reflection.blindSpots.map(b => b.description).join('; ')}`
      );
    }

    if (reflection.confidenceCalibration.overconfident) {
      innerMonologue.push(
        `[REFLECTOR] OVERCONFIDENT: Evidence supports ${reflection.confidenceCalibration.reflectorConfidence.toFixed(2)}, not ${reflection.confidenceCalibration.reasonerConfidence.toFixed(2)}`
      );
    }

    innerMonologue.push(
      `[REFLECTOR] Dialectic: ${reflection.dialecticMove} @ ${reflection.dialecticPressure.toFixed(0)}%`
    );

    if (wasModified) {
      innerMonologue.push(`[SYNTHESIS] Response MODIFIED: ${modificationSummary}`);
    } else {
      innerMonologue.push(`[SYNTHESIS] Response VALIDATED.`);
    }

    // Compute internal reward
    const internalReward = this.computeProcessingReward(trace, reflection);

    const response: SynthesizedResponse = {
      queryId: trace.queryId,
      timestamp: Date.now(),
      reasoning: trace,
      reflection,
      synthesis: {
        selectedBasinId: finalBasinId,
        confidence: finalConfidence,
        response: finalResponse,
        wasModified,
        modificationSummary,
      },
      innerMonologue,
      internalReward,
    };

    this.onReflectionComplete?.(response);
    return response;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // THE FULL LOOP: Query → Reason → Reflect → Synthesize
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Process a query through the full reflective loop.
   * One method to wire into your query pipeline.
   */
  public async process(
    queryId: string,
    queryText: string,
    queryCoordinate: BabelCoordinate,
    queryCategory: string,
    queryComplexity: number,
    // Organism callbacks
    routeToBasins: (coord: BabelCoordinate) => Array<{ id: string; label: string; score: number; center: BabelCoordinate }>,
    routeTraceToMetaBasins: (coord: BabelCoordinate) => Array<{ id: string; label: string; score: number }>,
    runTowerCompetition: (basinIds: string[]) => Array<{ towerId: string; initialPhase: number; finalPhase: number; won: boolean }>,
    getKuramotoState: () => { order: number; convergenceTicks: number; stable: boolean },
    getSomaticState: () => { coherence: number; stress: number; entropy: number },
    getBasinNeighbors: (basinId: string) => string[],
    getRecentFailures: () => string[],
    getAssociatedBasins: (basinId: string) => string[],
    rerouteToBasins?: (additionalBasinIds: string[]) => string,
  ): Promise<SynthesizedResponse> {

    // Should we reflect at all?
    const shouldReflect =
      queryComplexity >= this.config.reflectionThreshold ||
      this.config.alwaysReflectOn.includes(queryCategory);

    // ── PATH A: REASON ───────────────────────────────────────────────
    const trace = await this.executeReasoning(
      queryId, queryText, queryCoordinate, queryCategory,
      routeToBasins, runTowerCompetition, getKuramotoState, getSomaticState,
    );

    if (!shouldReflect) {
      // Simple query — skip reflection
      return {
        queryId,
        timestamp: Date.now(),
        reasoning: trace,
        reflection: this.createPassthroughReflection(trace),
        synthesis: {
          selectedBasinId: trace.draftResponse.selectedBasinId,
          confidence: trace.draftResponse.confidence,
          response: trace.draftResponse.reasoning,
          wasModified: false,
        },
        innerMonologue: [`[FAST PATH] Complexity ${queryComplexity.toFixed(2)} below threshold. Reflection skipped.`],
        internalReward: trace.kuramotoOrder > 0.5 ? 0.1 : -0.05,
      };
    }

    // ── PATH B: REFLECT (routes the TRACE, not the query) ────────────
    let currentTrace = trace;
    let finalReflection: ReflectionAssessment | null = null;

    for (let round = 0; round < this.config.maxReflectionRounds; round++) {
      const reflection = this.reflect(
        currentTrace,
        routeTraceToMetaBasins,
        routeToBasins,  // MIRROR NEURON: pass semantic routing for antipodal observation
        getBasinNeighbors, getRecentFailures, getAssociatedBasins,
      );

      finalReflection = reflection;

      // Should we do another round?
      if (
        round < this.config.maxReflectionRounds - 1 &&
        reflection.dialecticPressure > this.config.pressureThresholdForExtraRound &&
        reflection.dialecticMove === 'CONTRADICT'
      ) {
        // The reflector strongly disagreed — oscillate
        continue;
      } else {
        break;
      }
    }

    // ── SYNTHESIZE ───────────────────────────────────────────────────
    return this.synthesize(currentTrace, finalReflection!, rerouteToBasins);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═════════════════════════════════════════════════════════════════════════

  private createPassthroughReflection(trace: ReasoningTrace): ReflectionAssessment {
    return {
      queryId: trace.queryId,
      timestamp: Date.now(),
      traceCoordinate: this.embedTrace(trace),
      metaBasinActivations: [],
      coherenceJudgment: { score: trace.kuramotoOrder, explanation: 'Passthrough — reflection skipped' },
      blindSpots: [],
      confidenceCalibration: {
        reasonerConfidence: trace.draftResponse.confidence,
        reflectorConfidence: trace.draftResponse.confidence,
        delta: 0,
        overconfident: false,
        underconfident: false,
      },
      modification: { type: 'NONE', reason: 'Reflection skipped for simple query' },
      dialecticMove: 'VALIDATE',
      dialecticPressure: 50,
      reflectionDurationMs: 0,
    };
  }

  private computeProcessingReward(
    trace: ReasoningTrace,
    reflection: ReflectionAssessment,
  ): number {
    let reward = 0;
    reward += (reflection.coherenceJudgment.score - 0.5) * 0.4;
    if (trace.convergenceStable) reward += 0.1;
    reward -= reflection.blindSpots.length * 0.05;
    if (reflection.modification.type === 'SUPPRESS') reward -= 0.3;
    if (Math.abs(reflection.confidenceCalibration.delta) < 0.1) reward += 0.1;
    return Math.max(-1, Math.min(1, reward));
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    processed: number;
    modified: number;
    suppressed: number;
    modificationRate: number;
    suppressionRate: number;
    averageCoherence: number;
    averageDialecticPressure: number;
    mostCommonDialecticMove: string;
  } {
    const avgCoherence = this.recentReflections.length > 0
      ? this.recentReflections.reduce((sum, r) => sum + r.coherenceJudgment.score, 0) / this.recentReflections.length
      : 0;

    const avgPressure = this.recentReflections.length > 0
      ? this.recentReflections.reduce((sum, r) => sum + r.dialecticPressure, 0) / this.recentReflections.length
      : 0;

    const moveCounts = new Map<string, number>();
    for (const r of this.recentReflections) {
      moveCounts.set(r.dialecticMove, (moveCounts.get(r.dialecticMove) || 0) + 1);
    }
    let mostCommon = 'NONE';
    let maxCount = 0;
    for (const [move, count] of moveCounts.entries()) {
      if (count > maxCount) { maxCount = count; mostCommon = move; }
    }

    return {
      processed: this.processedCount,
      modified: this.modifiedCount,
      suppressed: this.suppressedCount,
      modificationRate: this.processedCount > 0 ? this.modifiedCount / this.processedCount : 0,
      suppressionRate: this.processedCount > 0 ? this.suppressedCount / this.processedCount : 0,
      averageCoherence: avgCoherence,
      averageDialecticPressure: avgPressure,
      mostCommonDialecticMove: mostCommon,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════════════════

let reflectiveLoopInstance: ReflectiveProcessingLoop | null = null;

export function getReflectiveLoop(): ReflectiveProcessingLoop {
  if (!reflectiveLoopInstance) {
    reflectiveLoopInstance = new ReflectiveProcessingLoop();
  }
  return reflectiveLoopInstance;
}
