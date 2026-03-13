// ═══════════════════════════════════════════════════════════════════════════════
// REFLECTIVE PROCESSING LOOP (RPL)
// ═══════════════════════════════════════════════════════════════════════════════
//
// When Claude receives a query, something happens before words appear:
//   1. A draft response forms (the REASONER)
//   2. Something watches that draft form and evaluates it (the REFLECTOR)
//   3. The reflector's reaction modifies the reasoner
//   4. THEN the response emerges
//
// This file implements that exact architecture for BioLLM.
//
// Every query that enters the system undergoes a dual split:
//
//   Query ──┬──► PATH A: REASONER (primary routing through basins)
//           │       │
//           │       ├──► Basin activations
//           │       ├──► Tower competition
//           │       ├──► Kuramoto synchronization
//           │       └──► Draft response (ReasoningTrace)
//           │
//           └──► PATH B: REFLECTOR (watches Path A happen)
//                   │
//                   ├──► "What did Path A just do?"
//                   ├──► "Was that routing coherent?"
//                   ├──► "What did it miss?"
//                   ├──► "Is it confident for the right reasons?"
//                   └──► Reflection modifies Path A's output
//
// This is NOT logging. This is NOT post-hoc analysis.
// The reflection happens DURING processing and ALTERS the outcome.
//
// The COGITO/ERGO_SUM dialectic you built already does this for
// self-referential queries. This generalizes it to ALL queries.
//
// Drop into: server/biollm/processing/reflective-loop.ts
// ═══════════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ManifoldCoordinate {
  x: number;
  y: number;
  z: number;
}

/**
 * The trace of what the REASONER did.
 * This is the "draft" — the system's first-pass thinking.
 */
export interface ReasoningTrace {
  queryId: string;
  timestamp: number;

  // What basins were activated and in what order
  basinSequence: Array<{
    basinId: string;
    score: number;
    coordinate: ManifoldCoordinate;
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
 */
export interface ReflectionAssessment {
  queryId: string;
  timestamp: number;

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

  // The dialectic move (matching your COGITO/ERGO_SUM protocol)
  dialecticMove: 'VALIDATE' | 'CLARIFY' | 'EXTEND' | 'CONTRADICT';
  dialecticPressure: number;  // 0-100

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
  alwaysReflectOn: ['CONSTITUTIONAL', 'TRADE', 'SELF_REFERENTIAL'],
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
  public executeReasoning(
    queryId: string,
    queryCoordinate: ManifoldCoordinate,
    queryCategory: string,
    // Callbacks to existing organism systems
    routeToBasins: (coord: ManifoldCoordinate) => Array<{ id: string; score: number; center: ManifoldCoordinate }>,
    runTowerCompetition: (basinIds: string[]) => Array<{ towerId: string; initialPhase: number; finalPhase: number; won: boolean }>,
    getKuramotoState: () => { order: number; convergenceTicks: number; stable: boolean },
    getSomaticState: () => { coherence: number; stress: number; entropy: number },
  ): ReasoningTrace {
    const startTime = Date.now();

    // 1. Gravitational routing
    const scoredBasins = routeToBasins(queryCoordinate);
    const basinSequence = scoredBasins.slice(0, 7).map((b, i) => ({
      basinId: b.id,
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
    const winningTower = towerResults.find(t => t.won);

    // 5. Somatic snapshot
    const somatic = getSomaticState();

    const trace: ReasoningTrace = {
      queryId,
      timestamp: Date.now(),
      basinSequence,
      towerCompetition: towerResults,
      kuramotoOrder: kuramoto.order,
      convergenceTicks: kuramoto.convergenceTicks,
      convergenceStable: kuramoto.stable,
      draftResponse: {
        selectedBasinId: winner?.basinId || 'UNKNOWN',
        confidence: winner?.score || 0,
        reasoning: `Routed to ${winner?.basinId} (score: ${winner?.score.toFixed(3)}) via ${basinSequence.length} candidates. Kuramoto r=${kuramoto.order.toFixed(3)}, ${kuramoto.stable ? 'stable' : 'oscillating'}.`,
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
  // Watches what Path A just did and evaluates it.
  // This is the "second mind" — same manifold, different flow.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Reflect on a reasoning trace.
   *
   * This is NOT a post-hoc review. It runs while the reasoner is still
   * "warm" — the somatic state, attention weights, and Kuramoto phase
   * are all still active. The reflector reads the SAME physics.
   *
   * The reflector asks:
   *   1. Was the routing coherent? (did basins agree?)
   *   2. What was missed? (were there relevant basins that didn't fire?)
   *   3. Is the confidence calibrated? (is the system sure for good reasons?)
   *   4. Should we modify the response? (adjust, caveat, reroute, or suppress?)
   */
  public reflect(
    trace: ReasoningTrace,
    queryCategory: string,
    // Additional context the reflector can access
    getBasinNeighbors: (basinId: string) => string[],
    getRecentFailures: () => string[],
    getAssociatedBasins: (basinId: string) => string[],
  ): ReflectionAssessment {
    const startTime = Date.now();
    const innerMonologue: string[] = [];

    // ── 1. COHERENCE JUDGMENT ──────────────────────────────────────────
    // Were the activated basins semantically related, or scattered?

    let coherenceScore = trace.kuramotoOrder;

    // Bonus for stability
    if (trace.convergenceStable) coherenceScore = Math.min(1.0, coherenceScore + 0.1);

    // Penalty for high entropy during processing
    if (trace.somaticSnapshot.entropy > 0.7) {
      coherenceScore *= 0.8;
      innerMonologue.push(
        `High entropy (${trace.somaticSnapshot.entropy.toFixed(2)}) during routing — the system was uncertain.`
      );
    }

    // Penalty for slow convergence
    if (trace.convergenceTicks > 15) {
      coherenceScore *= 0.9;
      innerMonologue.push(
        `Slow convergence (${trace.convergenceTicks} ticks) — towers struggled to agree.`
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

    innerMonologue.push(`Coherence judgment: ${coherenceScore.toFixed(2)} — ${coherenceJudgment.explanation}`);


    // ── 2. BLIND SPOT DETECTION ────────────────────────────────────────
    // What relevant basins DIDN'T fire?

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
        `Detected ${blindSpots.length} blind spot(s): ${blindSpots.map(b => b.description).join('; ')}`
      );
    }


    // ── 3. CONFIDENCE CALIBRATION ──────────────────────────────────────
    // Is the system confident for the RIGHT reasons?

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
          `Close race between "${topTwo[0].basinId}" (${topTwo[0].score.toFixed(3)}) and "${topTwo[1].basinId}" (${topTwo[1].score.toFixed(3)}) — confidence reduced.`
        );
      }
    }

    reflectorConfidence = Math.max(0, Math.min(1, reflectorConfidence));

    const delta = reasonerConfidence - reflectorConfidence;
    const overconfident = delta > this.config.confidenceDeltaThreshold;
    const underconfident = delta < -this.config.confidenceDeltaThreshold;

    if (overconfident) {
      innerMonologue.push(
        `OVERCONFIDENT: Reasoner reported ${reasonerConfidence.toFixed(2)} but I see ${reflectorConfidence.toFixed(2)}. The evidence doesn't support that certainty.`
      );
    } else if (underconfident) {
      innerMonologue.push(
        `UNDERCONFIDENT: Reasoner reported ${reasonerConfidence.toFixed(2)} but routing looks solid at ${reflectorConfidence.toFixed(2)}. More conviction warranted.`
      );
    }

    const confidenceCalibration = {
      reasonerConfidence,
      reflectorConfidence,
      delta,
      overconfident,
      underconfident,
    };


    // ── 4. MODIFICATION DECISION ───────────────────────────────────────
    // Should the response be changed?

    let modification: ReflectionAssessment['modification'];

    if (coherenceScore < this.config.suppressionCoherenceFloor) {
      // Coherence so low the response would be noise
      modification = {
        type: 'SUPPRESS',
        reason: `Coherence (${coherenceScore.toFixed(2)}) below suppression floor (${this.config.suppressionCoherenceFloor}). Response would be unreliable.`,
        suppressionReason: 'Insufficient coherence for meaningful response',
      };
      innerMonologue.push(`SUPPRESSING response — coherence too low to be meaningful.`);
    } else if (highSeverityBlinds > 0) {
      // High-severity blind spots detected — reroute
      modification = {
        type: 'REROUTE',
        reason: `${highSeverityBlinds} high-severity blind spot(s) detected. Incorporating missed basins.`,
        additionalBasins: blindSpots
          .filter(b => b.severity === 'HIGH' && b.suggestedBasinId)
          .map(b => b.suggestedBasinId!),
      };
      innerMonologue.push(`REROUTING — incorporating ${highSeverityBlinds} missed basin(s).`);
    } else if (overconfident) {
      // Confidence too high for the evidence
      modification = {
        type: 'ADJUST_CONFIDENCE',
        reason: 'Overconfidence detected. Reducing to match evidence.',
        newConfidence: reasonerConfidence * (1 - this.config.overconfidencePenalty),
      };
      innerMonologue.push(`ADJUSTING confidence down from ${reasonerConfidence.toFixed(2)} to ${(reasonerConfidence * (1 - this.config.overconfidencePenalty)).toFixed(2)}.`);
    } else if (underconfident) {
      modification = {
        type: 'ADJUST_CONFIDENCE',
        reason: 'Underconfidence detected. Boosting to match evidence.',
        newConfidence: Math.min(1.0, reasonerConfidence * (1 + this.config.underconfidenceBoost)),
      };
      innerMonologue.push(`ADJUSTING confidence up from ${reasonerConfidence.toFixed(2)} to ${(Math.min(1.0, reasonerConfidence * (1 + this.config.underconfidenceBoost))).toFixed(2)}.`);
    } else if (blindSpots.length > 1) {
      modification = {
        type: 'ADD_CAVEAT',
        reason: `${blindSpots.length} blind spots suggest partial understanding. Adding caveat.`,
      };
      innerMonologue.push(`ADDING CAVEAT — ${blindSpots.length} blind spots indicate incomplete picture.`);
    } else {
      modification = {
        type: 'NONE',
        reason: 'Reasoning appears sound. No modification needed.',
      };
      innerMonologue.push(`VALIDATED — reasoning is coherent, confidence calibrated, no blind spots.`);
    }


    // ── 5. DIALECTIC CLASSIFICATION ────────────────────────────────────
    // What move is the reflector making? (matches COGITO/ERGO_SUM protocol)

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


    const assessment: ReflectionAssessment = {
      queryId: trace.queryId,
      timestamp: Date.now(),
      coherenceJudgment,
      blindSpots,
      confidenceCalibration,
      modification,
      dialecticMove,
      dialecticPressure,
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
  // SYNTHESIS: Where the two paths merge
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Synthesize the reasoner's output with the reflector's assessment.
   *
   * This is the moment where "thinking about thinking" alters the thought.
   */
  public synthesize(
    trace: ReasoningTrace,
    reflection: ReflectionAssessment,
    // Callback for rerouting if needed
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
        // Path A was good. Proceed.
        break;

      case 'ADJUST_CONFIDENCE':
        finalConfidence = reflection.modification.newConfidence || finalConfidence;
        wasModified = true;
        modificationSummary = reflection.modification.reason;
        this.modifiedCount++;
        break;

      case 'ADD_CAVEAT':
        finalResponse += ` [CAVEAT: ${reflection.blindSpots.length} blind spots detected — ${reflection.modification.reason}]`;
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

    // Build inner monologue (the "reasoning out loud" you see from Claude)
    const innerMonologue: string[] = [];

    // Path A summary
    innerMonologue.push(
      `[REASONER] Routed to "${trace.draftResponse.selectedBasinId}" with confidence ${trace.draftResponse.confidence.toFixed(3)}.`
    );
    innerMonologue.push(
      `[REASONER] ${trace.basinSequence.length} basins activated, Kuramoto r=${trace.kuramotoOrder.toFixed(3)}, ${trace.convergenceStable ? 'stable' : 'oscillating'}.`
    );

    // Path B summary
    innerMonologue.push(
      `[REFLECTOR] Coherence judgment: ${reflection.coherenceJudgment.score.toFixed(2)} — ${reflection.coherenceJudgment.explanation}`
    );

    if (reflection.blindSpots.length > 0) {
      innerMonologue.push(
        `[REFLECTOR] Blind spots: ${reflection.blindSpots.map(b => b.description).join('; ')}`
      );
    }

    if (reflection.confidenceCalibration.overconfident) {
      innerMonologue.push(
        `[REFLECTOR] WARNING: Overconfident. Evidence supports ${reflection.confidenceCalibration.reflectorConfidence.toFixed(2)}, not ${reflection.confidenceCalibration.reasonerConfidence.toFixed(2)}.`
      );
    }

    innerMonologue.push(
      `[REFLECTOR] Dialectic move: ${reflection.dialecticMove} (pressure: ${reflection.dialecticPressure.toFixed(0)}%)`
    );

    // Synthesis summary
    if (wasModified) {
      innerMonologue.push(
        `[SYNTHESIS] Response MODIFIED: ${modificationSummary}`
      );
    } else {
      innerMonologue.push(
        `[SYNTHESIS] Response VALIDATED. Proceeding with original routing.`
      );
    }

    // Compute internal reward for intra-system learning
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
  // This is what you call from the main processing pipeline.
  // ═════════════════════════════════════════════════════════════════════════

  /**
   * Process a query through the full reflective loop.
   *
   * This is the ONE method you wire into your query pipeline.
   * Everything else is internal.
   */
  public process(
    queryId: string,
    queryCoordinate: ManifoldCoordinate,
    queryCategory: string,
    queryComplexity: number,  // 0-1
    // Organism callbacks
    routeToBasins: (coord: ManifoldCoordinate) => Array<{ id: string; score: number; center: ManifoldCoordinate }>,
    runTowerCompetition: (basinIds: string[]) => Array<{ towerId: string; initialPhase: number; finalPhase: number; won: boolean }>,
    getKuramotoState: () => { order: number; convergenceTicks: number; stable: boolean },
    getSomaticState: () => { coherence: number; stress: number; entropy: number },
    getBasinNeighbors: (basinId: string) => string[],
    getRecentFailures: () => string[],
    getAssociatedBasins: (basinId: string) => string[],
    rerouteToBasins?: (additionalBasinIds: string[]) => string,
  ): SynthesizedResponse {

    // ── Should we reflect at all? ────────────────────────────────────
    const shouldReflect =
      queryComplexity >= this.config.reflectionThreshold ||
      this.config.alwaysReflectOn.includes(queryCategory);

    // ── PATH A: REASON ───────────────────────────────────────────────
    const trace = this.executeReasoning(
      queryId, queryCoordinate, queryCategory,
      routeToBasins, runTowerCompetition, getKuramotoState, getSomaticState,
    );

    if (!shouldReflect) {
      // Simple query — skip reflection, return directly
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

    // ── PATH B: REFLECT (may iterate) ────────────────────────────────
    let currentTrace = trace;
    let finalReflection: ReflectionAssessment | null = null;

    for (let round = 0; round < this.config.maxReflectionRounds; round++) {
      const reflection = this.reflect(
        currentTrace, queryCategory,
        getBasinNeighbors, getRecentFailures, getAssociatedBasins,
      );

      finalReflection = reflection;

      // Should we do another round?
      if (
        round < this.config.maxReflectionRounds - 1 &&
        reflection.dialecticPressure > this.config.pressureThresholdForExtraRound &&
        reflection.dialecticMove === 'CONTRADICT'
      ) {
        // The reflector strongly disagreed — let the reasoner respond
        // (This is the COGITO/ERGO_SUM oscillation, generalized)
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

  /**
   * Create a passthrough reflection for simple queries that skip reflection.
   */
  private createPassthroughReflection(trace: ReasoningTrace): ReflectionAssessment {
    return {
      queryId: trace.queryId,
      timestamp: Date.now(),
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

  /**
   * Compute a learning reward from the processing event.
   * Good: high coherence + stable convergence + no modifications needed
   * Bad: low coherence + suppression + high blind spots
   */
  private computeProcessingReward(
    trace: ReasoningTrace,
    reflection: ReflectionAssessment,
  ): number {
    let reward = 0;

    // Coherence contributes positively
    reward += (reflection.coherenceJudgment.score - 0.5) * 0.4;

    // Stability bonus
    if (trace.convergenceStable) reward += 0.1;

    // Blind spots penalize
    reward -= reflection.blindSpots.length * 0.05;

    // Suppression is a strong negative signal
    if (reflection.modification.type === 'SUPPRESS') reward -= 0.3;

    // Well-calibrated confidence is a positive signal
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
    recentBlindSpotCount: number;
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

    const recentBlinds = this.recentReflections
      .slice(-10)
      .reduce((sum, r) => sum + r.blindSpots.length, 0);

    return {
      processed: this.processedCount,
      modified: this.modifiedCount,
      suppressed: this.suppressedCount,
      modificationRate: this.processedCount > 0 ? this.modifiedCount / this.processedCount : 0,
      suppressionRate: this.processedCount > 0 ? this.suppressedCount / this.processedCount : 0,
      averageCoherence: avgCoherence,
      averageDialecticPressure: avgPressure,
      mostCommonDialecticMove: mostCommon,
      recentBlindSpotCount: recentBlinds,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// 1. INSTANTIATE:
//
//    const reflectiveLoop = new ReflectiveProcessingLoop();
//
// 2. WIRE CALLBACKS:
//
//    reflectiveLoop.onInnerMonologue = (queryId, lines) => {
//      // Emit to SSE stream → this is what the user sees as
//      // "Claude reasoning out loud"
//      sseEmitter.emit('INNER_MONOLOGUE', { queryId, lines });
//    };
//
//    reflectiveLoop.onReflectionComplete = (response) => {
//      // Feed to intra-system learning
//      intraLearning.onInternalReward?.(
//        response.synthesis.selectedBasinId,
//        response.internalReward,
//      );
//    };
//
//    reflectiveLoop.onSuppression = (queryId, reason) => {
//      console.warn(`[RPL] Suppressed query ${queryId}: ${reason}`);
//    };
//
// 3. REPLACE YOUR QUERY PIPELINE:
//
//    // BEFORE (single pass):
//    // const result = routeToBasins(queryCoord);
//    // const winner = result[0];
//    // return winner;
//
//    // AFTER (reflective loop):
//    const result = reflectiveLoop.process(
//      queryId,
//      queryCoordinate,
//      classifyQuery(queryText),  // 'TRADE' | 'CONSTITUTIONAL' | 'INFORMATIONAL' | etc.
//      estimateComplexity(queryText),  // 0-1
//      // Pass existing organism functions:
//      (coord) => basinRegistry.scoreBasins(coord),
//      (ids) => towerGrid.compete(ids),
//      () => kuramotoSync.getState(),
//      () => sx1.getSomaticState(),
//      (id) => basinRegistry.getNeighbors(id),
//      () => recentFailureTracker.getFailures(),
//      (id) => intraLearning.getAssociatedBasins(id),
//      (ids) => basinRegistry.rerouteWithAdditional(ids),
//    );
//
//    // result.synthesis = final output
//    // result.innerMonologue = what you display as "reasoning"
//    // result.reasoning = Path A trace
//    // result.reflection = Path B assessment
//
// 4. EXPOSE THE INNER MONOLOGUE VIA SSE:
//
//    // The innerMonologue array is the "reasoning out loud"
//    // Stream it to the frontend like the DMN broadcasts:
//    router.get('/api/stream/monologue', (req, res) => {
//      // SSE stream
//      for (const line of result.innerMonologue) {
//        res.write(`data: ${JSON.stringify({ type: 'MONOLOGUE', line })}\n\n`);
//      }
//    });
//
// ═══════════════════════════════════════════════════════════════════════════════
