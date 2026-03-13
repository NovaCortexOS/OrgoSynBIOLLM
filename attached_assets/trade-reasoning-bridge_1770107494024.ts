// ═══════════════════════════════════════════════════════════════════════════════
// TRADE REASONING TRACE → BASIN REFLECTOR JUDGMENT
// The Bridge Between V3NSE Cognition and BioLLM Substrate
// ═══════════════════════════════════════════════════════════════════════════════
//
// V3NSE decides fast. BioLLM judges + learns.
//
// The flow:
//   1. V3NSE runs LEFT/RIGHT/BOX deliberation → emits TradeReasoningTrace
//   2. The TRACE (not the query) is embedded as a ManifoldCoordinate
//   3. BioLLM routes the TRACE through basins (second-order routing)
//   4. Reflector produces ReflectorJudgment (calibration, blind spots, action)
//   5. Synthesis decides: proceed / modify / suppress
//   6. WORM receipt links trace → reflection → modification → outcome
//
// THE CANONICAL RULE:
//   REINFORCE vs CORRECT depends on CAPTURE, not CONFIDENCE.
//   High confidence + no capture = WRONG, regardless of conviction score.
//   The Reflector catches this because it asks: "Was I sure for the right reasons?"
//
// Drop into: server/biollm/bridge/trade-reasoning-bridge.ts
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// PART 1: WHAT V3NSE EMITS (TradeReasoningTrace)
//
// This is Path A's payload. One per deliberation cycle.
// V3NSE already has all this data — we're just structuring it.
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The complete trace of one LEFT → RIGHT → BOX deliberation.
 * V3NSE emits this after every processProposal() call.
 *
 * This is NOT new computation. This is capturing what V3NSE already does.
 * Every field maps to an existing V3NSE object.
 */
export interface TradeReasoningTrace {
  // ── Identity ──────────────────────────────────────────────────────────
  traceId: string;                     // Unique ID for WORM chain
  timestamp: number;
  symbol: string;
  timeframe: string;                   // e.g., '5m', '1h', '1d'

  // ── LEFT (APTE) — What it proposed ─────────────────────────────────
  left: {
    action: 'BUY' | 'SELL' | 'HOLD' | 'CLOSE';
    direction: 'LONG' | 'SHORT';
    confidence: number;                // [0, 1]
    confidenceSource: string;          // 'STATISTICAL' | 'PATTERN' | 'HYBRID'
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    riskRewardRatio: number;
    signals: TraceSignal[];            // What drove the proposal
    assumptions: TraceAssumption[];    // What it assumed true
    alternatives: TraceAlternative[];  // What it considered but rejected
  };

  // ── RIGHT (RMH) — What it objected to ──────────────────────────────
  right: {
    agreement: 'AGREE' | 'PARTIAL' | 'DISAGREE' | 'VETO';
    confidence: number;                // [0, 1]
    riskFlags: TraceRiskFlag[];
    missingChecks: TraceMissingCheck[];
    patternMatches: TracePatternMatch[];
    counterArgument: string;           // The core objection in plain text
    suggestedModification: string | null; // What RIGHT thinks should change
  };

  // ── BOX (GCL) — How it resolved ───────────────────────────────────
  box: {
    decision: 'EXECUTE' | 'REJECT' | 'MODIFY' | 'ESCALATE';
    resolution: 'LEFT_PREVAILS' | 'RIGHT_PREVAILS' | 'MERGED' | 'NEITHER';
    finalConfidence: number;           // After arbitration
    gateResults: TraceGateResult[];    // Which gates passed/failed
    acceptedCritiques: string[];       // Which RIGHT objections were incorporated
    rejectedCritiques: string[];       // Which RIGHT objections were overruled (with reasons)
    residualRisks: string[];           // Acknowledged but proceeding anyway
    decisionReasoning: string;         // Plain text: why this decision
  };

  // ── Somatic State During Deliberation ──────────────────────────────
  somatic: {
    coherence: number;                 // SX1 coherence at decision time
    stress: number;                    // SX1 stress at decision time
    entropy: number;                   // SX1 entropy at decision time
    tensionBand: number;               // LEFT/RIGHT agreement rate [0, 1]
    dialogueRounds: number;            // How many LEFT↔RIGHT rounds
    deliberationMs: number;            // Total time to decide
  };

  // ── Market Context Snapshot ────────────────────────────────────────
  marketContext: {
    price: number;
    volume: number;
    volatility: number;
    regime: string;                    // 'TRENDING' | 'RANGING' | 'VOLATILE' | 'QUIET'
    timeOfDay: string;                 // 'PRE_MARKET' | 'OPEN' | 'MID' | 'CLOSE' | 'AFTER'
    majorEventsToday: string[];
  };
}

// ── Sub-types for the trace ──────────────────────────────────────────────────

export interface TraceSignal {
  name: string;                        // e.g., 'RSI_OVERSOLD', 'MACD_CROSS', 'SUPPORT_BOUNCE'
  value: number;
  weight: number;                      // How much this contributed to decision [0, 1]
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export interface TraceAssumption {
  description: string;
  confidence: number;
  falsifiableBy: string;               // What would prove this wrong
}

export interface TraceAlternative {
  action: string;
  whyRejected: string;
  confidence: number;
}

export interface TraceRiskFlag {
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: string;                    // e.g., 'CAPITAL_RISK', 'TIMING_RISK'
  description: string;
  mitigation: string;
  source: string;                      // Which risk layer: 'R1' | 'R2' | ... | 'R5'
}

export interface TraceMissingCheck {
  description: string;
  importance: 'OPTIONAL' | 'RECOMMENDED' | 'REQUIRED';
  dataAvailable: boolean;
}

export interface TracePatternMatch {
  patternId: string;
  description: string;
  similarity: number;                  // [0, 1]
  historicalOutcome: string;
}

export interface TraceGateResult {
  gateName: string;                    // 'MIN_CONFIDENCE' | 'NO_VETO' | 'RISK_LIMIT' | ...
  passed: boolean;
  value: number;
  threshold: number;
  reason: string;
}


// ═══════════════════════════════════════════════════════════════════════════════
// PART 2: WHAT BIOLLM PRODUCES (ReflectorJudgment)
//
// This is Path B's output. The basins route the TRACE, not the query.
// The Reflector asks: "Was this deliberation sound?"
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * BioLLM's judgment on a trade deliberation.
 *
 * Produced by routing the TradeReasoningTrace through the manifold
 * as a second-order semantic object.
 */
export interface ReflectorJudgment {
  // ── Identity ──────────────────────────────────────────────────────────
  judgmentId: string;
  traceId: string;                     // Links back to the trace it judged
  timestamp: number;

  // ── Coherence Assessment ───────────────────────────────────────────
  // "Was the deliberation internally consistent?"
  coherence: {
    score: number;                     // [0, 1]
    leftRightAlignment: number;        // How well LEFT and RIGHT engaged [0, 1]
    boxIntegrity: number;              // Did BOX actually synthesize or just pick a side? [0, 1]
    signalConsistency: number;         // Do the signals support the conclusion? [0, 1]
    explanation: string;
  };

  // ── Blind Spot Detection ───────────────────────────────────────────
  // "What basins SHOULD have activated but didn't?"
  blindSpots: Array<{
    basinId: string;
    basinLabel: string;
    relevanceScore: number;            // How relevant this basin was [0, 1]
    whyMissed: string;                 // Best guess for why it didn't fire
    severity: 'LOW' | 'MEDIUM' | 'HIGH';
  }>;

  // ── Confidence Calibration ─────────────────────────────────────────
  // "Is the system sure for the RIGHT reasons?"
  calibration: {
    v3nseConfidence: number;           // What V3NSE reported
    basinConfidence: number;           // What the basins suggest
    delta: number;                     // Gap between the two
    overconfident: boolean;
    underconfident: boolean;
    calibrationReason: string;

    // THE CANONICAL CHECK:
    // Does confidence have epistemic grounding in capture potential?
    captureAlignment: {
      hasCapturePath: boolean;         // Is there a realistic path to profit?
      captureTimeframe: string;        // Expected time to capture
      captureBarriers: string[];       // What could prevent capture
      confidenceJustified: boolean;    // Does confidence match capture reality?
    };
  };

  // ── Historical Pattern Check ───────────────────────────────────────
  // "Have we seen this before, and what happened?"
  historicalContext: {
    similarTraceCount: number;         // How many similar traces in memory
    averageOutcome: number;            // Average P&L of similar traces
    winRate: number;                   // Win rate of similar traces
    bestMatch: {
      traceId: string;
      similarity: number;
      outcome: string;
    } | null;
    lessonApplicable: string | null;   // Lesson from past that applies here
  };

  // ── Dialectic Action ───────────────────────────────────────────────
  // The Reflector's move (same protocol as COGITO/ERGO_SUM)
  dialectic: {
    move: 'VALIDATE' | 'CLARIFY' | 'EXTEND' | 'CONTRADICT';
    pressure: number;                  // [0, 100]
    statement: string;                 // What the Reflector "says"
  };

  // ── Modification Directive ─────────────────────────────────────────
  // What should change?
  modification: {
    action: 'PROCEED' | 'ADJUST_CONFIDENCE' | 'ADD_CONDITION' | 'REROUTE' | 'BLOCK';
    reason: string;
    newConfidence?: number;
    conditions?: string[];             // Additional conditions to meet
    blockReason?: string;
    suggestedBasins?: string[];        // Basins to incorporate
  };

  // ── Basin Activations (forensics) ──────────────────────────────────
  // Which basins fired when the TRACE was routed?
  basinActivations: Array<{
    basinId: string;
    label: string;
    score: number;
    relevanceToTrace: string;          // Why this basin activated
  }>;

  // ── Processing Metadata ────────────────────────────────────────────
  processingMs: number;
  kuramotoOrder: number;               // Coherence of the reflective routing
}


// ═══════════════════════════════════════════════════════════════════════════════
// PART 3: THE SYNTHESIS + WORM RECEIPT
//
// This is what gets executed and what gets recorded.
// Every trade decision now has full lineage.
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The final synthesis after V3NSE decides + BioLLM reflects.
 * This is the canonical decision record.
 */
export interface TradeSynthesis {
  synthesisId: string;
  traceId: string;                     // → TradeReasoningTrace
  judgmentId: string;                   // → ReflectorJudgment
  timestamp: number;

  // ── The Decision ───────────────────────────────────────────────────
  finalDecision: 'EXECUTE' | 'REJECT' | 'MODIFY_AND_EXECUTE' | 'DEFER';
  finalConfidence: number;             // After all calibration
  wasModified: boolean;                // Did the Reflector change anything?

  // ── What Changed (if modified) ─────────────────────────────────────
  modifications: Array<{
    field: string;                     // What was changed
    originalValue: string;
    newValue: string;
    reason: string;
    source: 'REFLECTOR' | 'CALIBRATION' | 'BLIND_SPOT';
  }>;

  // ── Inner Monologue ────────────────────────────────────────────────
  // The visible reasoning — stream this to SSE
  monologue: string[];

  // ── WORM Receipt ───────────────────────────────────────────────────
  wormReceipt: {
    receiptId: string;
    chainHash: string;                 // Hash of trace + judgment + synthesis
    previousReceiptId: string | null;  // Links to chain
    timestamp: number;
    components: {
      traceHash: string;
      judgmentHash: string;
      synthesisHash: string;
    };
  };
}

/**
 * The outcome event — emitted when the trade closes.
 * This is the GROUND TRUTH that teaches the system.
 *
 * THE CANONICAL RULE:
 *   capture (actual P&L) is the epistemic event.
 *   NOT confidence. NOT conviction. NOT Kuramoto order.
 *   The OUTCOME teaches. Everything else is hypothesis.
 */
export interface TradeOutcome {
  outcomeId: string;
  synthesisId: string;                 // → TradeSynthesis
  traceId: string;                     // → TradeReasoningTrace
  timestamp: number;

  // ── What Actually Happened ─────────────────────────────────────────
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  pnlPercent: number;
  holdingTimeMs: number;
  exitReason: 'TAKE_PROFIT' | 'STOP_LOSS' | 'TIME_EXPIRY' | 'MANUAL' | 'CIRCUIT_BREAKER';

  // ── Capture Assessment ─────────────────────────────────────────────
  captured: boolean;                   // Did we profit?
  captureEfficiency: number;           // actual_profit / theoretical_max [0, 1]
  maxAdverseExcursion: number;         // Worst drawdown during trade
  maxFavorableExcursion: number;       // Best unrealized profit during trade

  // ── Learning Signal ────────────────────────────────────────────────
  // This is computed from capture, NOT from confidence
  learningSignal: {
    reward: number;                    // [-1, 1] based on capture
    shouldReinforce: boolean;          // capture > 0
    shouldCorrect: boolean;            // capture <= 0

    // What the system should learn
    lessonsIdentified: Array<{
      category: 'SIGNAL' | 'TIMING' | 'SIZING' | 'EXIT' | 'RISK' | 'BLIND_SPOT';
      description: string;
      actionable: boolean;
      suggestedChange: string;
    }>;

    // Which part of the deliberation was responsible?
    attribution: {
      leftContribution: number;        // Did LEFT's signals help or hurt? [-1, 1]
      rightContribution: number;       // Did RIGHT's critique help or hurt? [-1, 1]
      boxContribution: number;         // Did BOX's synthesis help or hurt? [-1, 1]
      reflectorContribution: number;   // Did the Reflector improve the outcome? [-1, 1]
    };
  };

  // ── Confidence Calibration Ground Truth ────────────────────────────
  // Was the system well-calibrated?
  calibrationCheck: {
    preTradeConfidence: number;        // What the system believed
    outcome: 'WIN' | 'LOSS' | 'SCRATCH'; // What happened
    calibrated: boolean;               // Was confidence aligned with reality?
    // KEY: High confidence + loss = overconfident = CORRECT signal
    // KEY: Low confidence + win = underconfident = still REINFORCE but note
    overconfidentOnLoss: boolean;
    underconfidentOnWin: boolean;
  };

  // ── WORM Receipt ───────────────────────────────────────────────────
  wormReceipt: {
    receiptId: string;
    chainHash: string;
    previousReceiptId: string;         // Links to TradeSynthesis receipt
    timestamp: number;
  };
}


// ═══════════════════════════════════════════════════════════════════════════════
// PART 4: THE BRIDGE CLASS
//
// Orchestrates the full flow:
//   V3NSE deliberation → Trace → Basin reflection → Judgment → Synthesis → WORM
// ═══════════════════════════════════════════════════════════════════════════════

export class TradeReasoningBridge {

  // Callbacks to BioLLM systems
  public embedTrace?: (trace: TradeReasoningTrace) => { x: number; y: number; z: number };
  public routeToBasins?: (coord: { x: number; y: number; z: number }) => Array<{ id: string; label: string; score: number }>;
  public getKuramotoOrder?: () => number;
  public getAssociatedBasins?: (basinId: string) => string[];
  public getSimilarTraces?: (traceId: string, limit: number) => Array<{ traceId: string; similarity: number; outcome: string }>;
  public writeWORM?: (receipt: any) => string; // Returns receipt ID
  public applyHebbianReward?: (basinId: string, reward: number) => void;

  // Stats
  private totalDeliberations: number = 0;
  private modifiedByReflector: number = 0;
  private blockedByReflector: number = 0;
  private totalCapture: number = 0;
  private calibrationErrors: number = 0;

  /**
   * STEP 1: Convert V3NSE's deliberation output into a TradeReasoningTrace.
   *
   * Call this right after processProposal() completes.
   * V3NSE doesn't need to change — you just capture what it already produces.
   */
  public createTrace(
    proposal: any,      // CognitiveProposal from V3NSE
    critique: any,      // CognitiveCritique from V3NSE
    synthesis: any,     // CognitiveSynthesis from V3NSE
    somaticState: { coherence: number; stress: number; entropy: number },
    marketContext: { price: number; volume: number; volatility: number; regime: string },
  ): TradeReasoningTrace {
    const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    return {
      traceId,
      timestamp: Date.now(),
      symbol: proposal.action?.symbol || 'UNKNOWN',
      timeframe: '5m', // default, override from context

      left: {
        action: proposal.action?.type || 'HOLD',
        direction: proposal.action?.type === 'BUY' ? 'LONG' : proposal.action?.type === 'SELL' ? 'SHORT' : 'LONG',
        confidence: proposal.confidence || 0,
        confidenceSource: proposal.cognitiveMode || 'QUANTITATIVE',
        entryPrice: proposal.action?.entryPrice || 0,
        stopLoss: proposal.action?.stopLoss || 0,
        takeProfit: proposal.action?.takeProfit || 0,
        riskRewardRatio: proposal.action?.stopLoss && proposal.action?.entryPrice && proposal.action?.takeProfit
          ? Math.abs((proposal.action.takeProfit - proposal.action.entryPrice) / (proposal.action.entryPrice - proposal.action.stopLoss))
          : 0,
        signals: (proposal.sensitivityFactors || []).map((sf: any) => ({
          name: sf.factor,
          value: sf.currentValue,
          weight: 0.5, // default weight
          direction: 'NEUTRAL' as const,
        })),
        assumptions: (proposal.assumptions || []).map((a: any) => ({
          description: a.description,
          confidence: a.confidence,
          falsifiableBy: a.falsifiableBy,
        })),
        alternatives: (proposal.alternatives || []).map((a: any) => ({
          action: a.description,
          whyRejected: a.whyRejected,
          confidence: a.confidence,
        })),
      },

      right: {
        agreement: critique.agreement || 'PARTIAL',
        confidence: critique.confidence || 0,
        riskFlags: (critique.riskFlags || []).map((rf: any) => ({
          severity: rf.severity,
          category: rf.category,
          description: rf.description,
          mitigation: rf.mitigation,
          source: rf.source,
        })),
        missingChecks: (critique.missingChecks || []).map((mc: any) => ({
          description: mc.description,
          importance: mc.importance,
          dataAvailable: mc.dataAvailable,
        })),
        patternMatches: (critique.patternMatches || []).map((pm: any) => ({
          patternId: pm.patternId,
          description: pm.description,
          similarity: pm.similarity,
          historicalOutcome: pm.outcome,
        })),
        counterArgument: critique.counterProposal?.reasoning || 'No counter-argument',
        suggestedModification: critique.suggestedModification || null,
      },

      box: {
        decision: synthesis.decision || 'REJECT',
        resolution: synthesis.resolution || 'NEITHER',
        finalConfidence: synthesis.confidence || 0,
        gateResults: (synthesis.gateResults || []).map((gr: any) => ({
          gateName: gr.gateName,
          passed: gr.passed,
          value: gr.value,
          threshold: gr.threshold,
          reason: gr.reason,
        })),
        acceptedCritiques: (synthesis.acceptedCritiques || []).map((ac: any) => ac.critiqueId || ac),
        rejectedCritiques: (synthesis.rejectedCritiques || []).map((rc: any) => rc.critiqueId || rc),
        residualRisks: synthesis.residualRisks || [],
        decisionReasoning: synthesis.decisionPath?.map((s: any) => s.description).join(' → ') || 'No reasoning captured',
      },

      somatic: {
        coherence: somaticState.coherence,
        stress: somaticState.stress,
        entropy: somaticState.entropy,
        tensionBand: this.computeTensionBand(proposal, critique),
        dialogueRounds: synthesis.dialogueRounds || 1,
        deliberationMs: synthesis.deliberationMs || 0,
      },

      marketContext: {
        price: marketContext.price,
        volume: marketContext.volume,
        volatility: marketContext.volatility,
        regime: marketContext.regime,
        timeOfDay: this.classifyTimeOfDay(),
        majorEventsToday: [],
      },
    };
  }


  /**
   * STEP 2: Route the TRACE through BioLLM basins.
   *
   * THE KEY INSIGHT: We embed the TRACE, not the original query.
   * The Reflector routes what-the-system-did, not what-the-user-asked.
   *
   * This is second-order routing: thinking about thinking.
   */
  public reflect(trace: TradeReasoningTrace): ReflectorJudgment {
    const startTime = Date.now();
    const judgmentId = `judgment_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // 1. Embed the trace as a manifold coordinate
    const coord = this.embedTrace?.(trace) || { x: 0.5, y: 0.5, z: 0.5 };

    // 2. Route through basins (second-order routing)
    const activatedBasins = this.routeToBasins?.(coord) || [];

    // 3. Read Kuramoto state during reflection
    const kuramotoOrder = this.getKuramotoOrder?.() || 0.5;

    // 4. Assess coherence
    const coherence = this.assessCoherence(trace);

    // 5. Detect blind spots
    const blindSpots = this.detectBlindSpots(trace, activatedBasins);

    // 6. Calibrate confidence
    const calibration = this.calibrateConfidence(trace, activatedBasins);

    // 7. Check historical patterns
    const historicalContext = this.checkHistory(trace);

    // 8. Determine dialectic action
    const dialectic = this.determineDialecticMove(coherence, blindSpots, calibration);

    // 9. Determine modification
    const modification = this.determineModification(coherence, blindSpots, calibration, dialectic);

    const judgment: ReflectorJudgment = {
      judgmentId,
      traceId: trace.traceId,
      timestamp: Date.now(),
      coherence,
      blindSpots,
      calibration,
      historicalContext,
      dialectic,
      modification,
      basinActivations: activatedBasins.map(b => ({
        basinId: b.id,
        label: b.label,
        score: b.score,
        relevanceToTrace: this.explainBasinRelevance(b.id, trace),
      })),
      processingMs: Date.now() - startTime,
      kuramotoOrder,
    };

    this.totalDeliberations++;
    if (modification.action !== 'PROCEED') this.modifiedByReflector++;
    if (modification.action === 'BLOCK') this.blockedByReflector++;

    return judgment;
  }


  /**
   * STEP 3: Synthesize trace + judgment into final decision + WORM receipt.
   */
  public synthesize(
    trace: TradeReasoningTrace,
    judgment: ReflectorJudgment,
  ): TradeSynthesis {
    const synthesisId = `synth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const monologue: string[] = [];
    const modifications: TradeSynthesis['modifications'] = [];

    // Build monologue
    monologue.push(
      `[LEFT] ${trace.left.action} ${trace.symbol} @ ${trace.left.entryPrice} (confidence: ${trace.left.confidence.toFixed(2)})`
    );
    monologue.push(
      `[RIGHT] ${trace.right.agreement} — ${trace.right.counterArgument}`
    );
    monologue.push(
      `[BOX] ${trace.box.decision} (${trace.box.resolution}) — confidence: ${trace.box.finalConfidence.toFixed(2)}`
    );
    monologue.push(
      `[REFLECTOR] Coherence: ${judgment.coherence.score.toFixed(2)} | ${judgment.dialectic.move} @ ${judgment.dialectic.pressure.toFixed(0)}%`
    );

    if (judgment.blindSpots.length > 0) {
      monologue.push(
        `[REFLECTOR] Blind spots: ${judgment.blindSpots.map(b => b.basinLabel).join(', ')}`
      );
    }

    if (judgment.calibration.overconfident) {
      monologue.push(
        `[REFLECTOR] ⚠️ OVERCONFIDENT: V3NSE says ${judgment.calibration.v3nseConfidence.toFixed(2)}, basins say ${judgment.calibration.basinConfidence.toFixed(2)}`
      );
    }

    if (!judgment.calibration.captureAlignment.confidenceJustified) {
      monologue.push(
        `[REFLECTOR] ⚠️ CAPTURE MISALIGNMENT: Confidence not justified by capture path. Barriers: ${judgment.calibration.captureAlignment.captureBarriers.join(', ')}`
      );
    }

    monologue.push(
      `[REFLECTOR] "${judgment.dialectic.statement}"`
    );

    // Apply modification
    let finalDecision: TradeSynthesis['finalDecision'] = trace.box.decision === 'EXECUTE' ? 'EXECUTE' : 'REJECT';
    let finalConfidence = trace.box.finalConfidence;
    let wasModified = false;

    switch (judgment.modification.action) {
      case 'PROCEED':
        monologue.push(`[SYNTHESIS] ✅ Proceeding with original decision.`);
        break;

      case 'ADJUST_CONFIDENCE':
        const oldConf = finalConfidence;
        finalConfidence = judgment.modification.newConfidence || finalConfidence;
        wasModified = true;
        modifications.push({
          field: 'confidence',
          originalValue: oldConf.toFixed(3),
          newValue: finalConfidence.toFixed(3),
          reason: judgment.modification.reason,
          source: 'CALIBRATION',
        });
        monologue.push(`[SYNTHESIS] Confidence adjusted: ${oldConf.toFixed(2)} → ${finalConfidence.toFixed(2)}`);
        break;

      case 'ADD_CONDITION':
        wasModified = true;
        for (const condition of judgment.modification.conditions || []) {
          modifications.push({
            field: 'conditions',
            originalValue: 'none',
            newValue: condition,
            reason: 'Reflector added condition',
            source: 'BLIND_SPOT',
          });
        }
        monologue.push(`[SYNTHESIS] Conditions added: ${judgment.modification.conditions?.join('; ')}`);
        break;

      case 'REROUTE':
        wasModified = true;
        finalDecision = 'MODIFY_AND_EXECUTE';
        monologue.push(`[SYNTHESIS] Rerouted — incorporating basins: ${judgment.modification.suggestedBasins?.join(', ')}`);
        break;

      case 'BLOCK':
        finalDecision = 'REJECT';
        wasModified = true;
        modifications.push({
          field: 'decision',
          originalValue: trace.box.decision,
          newValue: 'REJECT',
          reason: judgment.modification.blockReason || judgment.modification.reason,
          source: 'REFLECTOR',
        });
        monologue.push(`[SYNTHESIS] 🛑 BLOCKED by Reflector: ${judgment.modification.reason}`);
        break;
    }

    // Create WORM receipt
    const traceHash = this.hash(JSON.stringify(trace));
    const judgmentHash = this.hash(JSON.stringify(judgment));
    const synthesisHash = this.hash(`${traceHash}:${judgmentHash}:${finalDecision}:${finalConfidence}`);

    const wormReceiptId = this.writeWORM?.({
      type: 'TRADE_SYNTHESIS',
      traceId: trace.traceId,
      judgmentId: judgment.judgmentId,
      synthesisId,
      finalDecision,
      finalConfidence,
      wasModified,
      chainHash: synthesisHash,
    }) || synthesisId;

    return {
      synthesisId,
      traceId: trace.traceId,
      judgmentId: judgment.judgmentId,
      timestamp: Date.now(),
      finalDecision,
      finalConfidence,
      wasModified,
      modifications,
      monologue,
      wormReceipt: {
        receiptId: wormReceiptId,
        chainHash: synthesisHash,
        previousReceiptId: null, // link to chain
        timestamp: Date.now(),
        components: {
          traceHash,
          judgmentHash,
          synthesisHash,
        },
      },
    };
  }


  /**
   * STEP 4: Process an outcome (when the trade closes).
   *
   * THE CANONICAL RULE: Capture is the teacher.
   *   captured = true → REINFORCE
   *   captured = false → CORRECT
   *
   * NOT confidence. NOT conviction. CAPTURE.
   */
  public processOutcome(
    synthesis: TradeSynthesis,
    outcome: {
      entryPrice: number;
      exitPrice: number;
      pnl: number;
      holdingTimeMs: number;
      exitReason: TradeOutcome['exitReason'];
      maxAdverseExcursion: number;
      maxFavorableExcursion: number;
    },
  ): TradeOutcome {
    const captured = outcome.pnl > 0;
    const pnlPercent = outcome.entryPrice > 0 ? (outcome.pnl / outcome.entryPrice) * 100 : 0;
    const maxProfit = outcome.maxFavorableExcursion || Math.max(0, outcome.pnl);
    const captureEfficiency = maxProfit > 0 ? outcome.pnl / maxProfit : 0;

    // THE CANONICAL RULE:
    // Reward is based on CAPTURE, not confidence
    const reward = captured
      ? Math.min(1.0, outcome.pnl / 100)    // scale by magnitude
      : Math.max(-1.0, outcome.pnl / 100);

    // Calibration check
    const preTradeConfidence = synthesis.finalConfidence;
    const win = outcome.pnl > 0;
    const calibrated = (preTradeConfidence > 0.6 && win) || (preTradeConfidence < 0.4 && !win);
    const overconfidentOnLoss = preTradeConfidence > 0.6 && !win;
    const underconfidentOnWin = preTradeConfidence < 0.4 && win;

    if (!calibrated) this.calibrationErrors++;
    this.totalCapture += outcome.pnl;

    // Apply learning signal to basins
    // (The Reflector's basin activations get the reward)
    // This is how the manifold learns from trading outcomes

    const tradeOutcome: TradeOutcome = {
      outcomeId: `outcome_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      synthesisId: synthesis.synthesisId,
      traceId: synthesis.traceId,
      timestamp: Date.now(),
      entryPrice: outcome.entryPrice,
      exitPrice: outcome.exitPrice,
      pnl: outcome.pnl,
      pnlPercent,
      holdingTimeMs: outcome.holdingTimeMs,
      exitReason: outcome.exitReason,
      captured,
      captureEfficiency,
      maxAdverseExcursion: outcome.maxAdverseExcursion,
      maxFavorableExcursion: outcome.maxFavorableExcursion,
      learningSignal: {
        reward,
        shouldReinforce: captured,
        shouldCorrect: !captured,
        lessonsIdentified: this.identifyLessons(synthesis, outcome),
        attribution: {
          leftContribution: 0,   // computed by comparing signals to outcome
          rightContribution: 0,  // computed by checking if critiques were prescient
          boxContribution: 0,    // computed by checking synthesis quality
          reflectorContribution: synthesis.wasModified ? 0.1 : 0, // did reflection help?
        },
      },
      calibrationCheck: {
        preTradeConfidence,
        outcome: win ? 'WIN' : 'LOSS',
        calibrated,
        overconfidentOnLoss,
        underconfidentOnWin,
      },
      wormReceipt: {
        receiptId: `outcome_receipt_${Date.now()}`,
        chainHash: this.hash(JSON.stringify({ ...outcome, synthesisId: synthesis.synthesisId })),
        previousReceiptId: synthesis.wormReceipt.receiptId,
        timestamp: Date.now(),
      },
    };

    return tradeOutcome;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // INTERNAL ASSESSMENT METHODS
  // ═════════════════════════════════════════════════════════════════════════

  private assessCoherence(trace: TradeReasoningTrace): ReflectorJudgment['coherence'] {
    // LEFT/RIGHT alignment: do they at least partially agree?
    const agreementMap: Record<string, number> = { AGREE: 1.0, PARTIAL: 0.6, DISAGREE: 0.3, VETO: 0.0 };
    const leftRightAlignment = agreementMap[trace.right.agreement] || 0.5;

    // BOX integrity: did it actually synthesize or just rubber-stamp?
    const boxMerged = trace.box.resolution === 'MERGED';
    const boxHadGates = trace.box.gateResults.length > 0;
    const boxIntegrity = boxMerged ? 0.9 : boxHadGates ? 0.7 : 0.4;

    // Signal consistency: do signals agree with the proposed direction?
    const bullishSignals = trace.left.signals.filter(s => s.direction === 'BULLISH').length;
    const bearishSignals = trace.left.signals.filter(s => s.direction === 'BEARISH').length;
    const isLong = trace.left.direction === 'LONG';
    const signalConsistency = isLong
      ? bullishSignals / Math.max(1, bullishSignals + bearishSignals)
      : bearishSignals / Math.max(1, bullishSignals + bearishSignals);

    const score = (leftRightAlignment * 0.3 + boxIntegrity * 0.3 + signalConsistency * 0.4);

    return {
      score,
      leftRightAlignment,
      boxIntegrity,
      signalConsistency,
      explanation: score > 0.7
        ? 'Deliberation was coherent. LEFT and RIGHT engaged meaningfully, BOX synthesized properly.'
        : score > 0.4
          ? 'Moderate coherence. Some misalignment between hemispheres or weak signal support.'
          : 'Low coherence. Deliberation was fragmented or signals contradicted the decision.',
    };
  }

  private detectBlindSpots(
    trace: TradeReasoningTrace,
    activatedBasins: Array<{ id: string; label: string; score: number }>,
  ): ReflectorJudgment['blindSpots'] {
    const blindSpots: ReflectorJudgment['blindSpots'] = [];

    // Check: did RIGHT raise REQUIRED missing checks?
    for (const check of trace.right.missingChecks) {
      if (check.importance === 'REQUIRED' && check.dataAvailable) {
        blindSpots.push({
          basinId: `MISSING_CHECK_${check.description.replace(/\s+/g, '_').toUpperCase().slice(0, 30)}`,
          basinLabel: check.description,
          relevanceScore: 0.8,
          whyMissed: 'Required check was available but not performed',
          severity: 'HIGH',
        });
      }
    }

    // Check: did any activated basins suggest risk categories not in RIGHT's flags?
    const flaggedCategories = new Set(trace.right.riskFlags.map(f => f.category));
    for (const basin of activatedBasins) {
      // If basin label suggests a risk category not flagged by RIGHT
      const riskCategories = ['CAPITAL', 'LIQUIDITY', 'TIMING', 'EVENT', 'CORRELATION', 'BEHAVIORAL', 'EXECUTION'];
      for (const cat of riskCategories) {
        if (basin.label.toUpperCase().includes(cat) && !flaggedCategories.has(`${cat}_RISK`)) {
          blindSpots.push({
            basinId: basin.id,
            basinLabel: basin.label,
            relevanceScore: basin.score,
            whyMissed: `Basin suggests ${cat} risk but RIGHT did not flag it`,
            severity: 'MEDIUM',
          });
        }
      }
    }

    // Check: low risk/reward ratio not flagged
    if (trace.left.riskRewardRatio < 1.5 && !trace.right.riskFlags.some(f => f.description.includes('risk/reward'))) {
      blindSpots.push({
        basinId: 'RISK_REWARD_CHECK',
        basinLabel: 'Risk/Reward Assessment',
        relevanceScore: 0.7,
        whyMissed: `R:R ratio is ${trace.left.riskRewardRatio.toFixed(2)} but no risk flag raised`,
        severity: 'MEDIUM',
      });
    }

    return blindSpots;
  }

  private calibrateConfidence(
    trace: TradeReasoningTrace,
    activatedBasins: Array<{ id: string; label: string; score: number }>,
  ): ReflectorJudgment['calibration'] {
    const v3nseConfidence = trace.box.finalConfidence;

    // Compute basin-derived confidence
    let basinConfidence = 0;
    if (activatedBasins.length > 0) {
      // Average basin score as a proxy for semantic support
      basinConfidence = activatedBasins.reduce((sum, b) => sum + b.score, 0) / activatedBasins.length;
    }

    // Adjust for somatic state
    basinConfidence *= (1 - trace.somatic.stress * 0.3);
    basinConfidence *= (0.5 + trace.somatic.coherence * 0.5);

    const delta = v3nseConfidence - basinConfidence;
    const overconfident = delta > 0.25;
    const underconfident = delta < -0.25;

    // THE CANONICAL CHECK: capture alignment
    const hasCapturePath = trace.left.riskRewardRatio > 1.0;
    const captureBarriers: string[] = [];

    if (trace.left.riskRewardRatio < 1.0) captureBarriers.push('Risk exceeds reward');
    if (trace.somatic.stress > 0.7) captureBarriers.push('High system stress');
    if (trace.right.agreement === 'VETO') captureBarriers.push('RIGHT hemisphere vetoed');
    if (trace.marketContext.volatility > 0.8) captureBarriers.push('Extreme volatility');

    const criticalFlags = trace.right.riskFlags.filter(f => f.severity === 'CRITICAL');
    if (criticalFlags.length > 0) captureBarriers.push(`${criticalFlags.length} critical risk flag(s)`);

    const confidenceJustified = hasCapturePath && captureBarriers.length <= 1;

    return {
      v3nseConfidence,
      basinConfidence: Math.max(0, Math.min(1, basinConfidence)),
      delta,
      overconfident,
      underconfident,
      calibrationReason: overconfident
        ? `V3NSE confidence (${v3nseConfidence.toFixed(2)}) exceeds basin evidence (${basinConfidence.toFixed(2)})`
        : underconfident
          ? `V3NSE confidence (${v3nseConfidence.toFixed(2)}) below what basins support (${basinConfidence.toFixed(2)})`
          : 'Confidence appears well-calibrated with basin evidence',
      captureAlignment: {
        hasCapturePath,
        captureTimeframe: trace.left.riskRewardRatio > 2 ? 'SHORT' : 'MEDIUM',
        captureBarriers,
        confidenceJustified,
      },
    };
  }

  private checkHistory(trace: TradeReasoningTrace): ReflectorJudgment['historicalContext'] {
    const similar = this.getSimilarTraces?.(trace.traceId, 5) || [];

    if (similar.length === 0) {
      return {
        similarTraceCount: 0,
        averageOutcome: 0,
        winRate: 0,
        bestMatch: null,
        lessonApplicable: null,
      };
    }

    return {
      similarTraceCount: similar.length,
      averageOutcome: 0, // computed from stored outcomes
      winRate: 0,         // computed from stored outcomes
      bestMatch: similar[0] ? {
        traceId: similar[0].traceId,
        similarity: similar[0].similarity,
        outcome: similar[0].outcome,
      } : null,
      lessonApplicable: null,
    };
  }

  private determineDialecticMove(
    coherence: ReflectorJudgment['coherence'],
    blindSpots: ReflectorJudgment['blindSpots'],
    calibration: ReflectorJudgment['calibration'],
  ): ReflectorJudgment['dialectic'] {
    const highBlindSpots = blindSpots.filter(b => b.severity === 'HIGH');

    if (highBlindSpots.length > 0 || !calibration.captureAlignment.confidenceJustified) {
      return {
        move: 'CONTRADICT',
        pressure: Math.min(100, 60 + highBlindSpots.length * 15 + (calibration.overconfident ? 20 : 0)),
        statement: highBlindSpots.length > 0
          ? `Critical blind spots detected: ${highBlindSpots.map(b => b.basinLabel).join(', ')}. Confidence not justified by evidence.`
          : `Capture path is blocked: ${calibration.captureAlignment.captureBarriers.join(', ')}. Confidence is not epistemically grounded.`,
      };
    }

    if (calibration.overconfident) {
      return {
        move: 'CLARIFY',
        pressure: 50 + Math.abs(calibration.delta) * 50,
        statement: `Confidence exceeds evidence by ${(calibration.delta * 100).toFixed(0)}%. Recommend adjustment.`,
      };
    }

    if (coherence.score > 0.7 && blindSpots.length === 0) {
      return {
        move: 'VALIDATE',
        pressure: coherence.score * 100,
        statement: `Deliberation coherent. Signals aligned. Capture path clear. Proceeding.`,
      };
    }

    return {
      move: 'EXTEND',
      pressure: 50,
      statement: `Moderate coherence. Consider: ${blindSpots.map(b => b.basinLabel).join(', ') || 'no specific concerns'}.`,
    };
  }

  private determineModification(
    coherence: ReflectorJudgment['coherence'],
    blindSpots: ReflectorJudgment['blindSpots'],
    calibration: ReflectorJudgment['calibration'],
    dialectic: ReflectorJudgment['dialectic'],
  ): ReflectorJudgment['modification'] {
    // BLOCK if capture path is broken AND confidence is high (the worst case)
    if (!calibration.captureAlignment.confidenceJustified && calibration.v3nseConfidence > 0.7) {
      return {
        action: 'BLOCK',
        reason: 'High confidence with unjustified capture path. This is the pattern that loses money.',
        blockReason: `Confidence ${calibration.v3nseConfidence.toFixed(2)} but capture barriers: ${calibration.captureAlignment.captureBarriers.join(', ')}`,
      };
    }

    // REROUTE if high-severity blind spots
    const highBlinds = blindSpots.filter(b => b.severity === 'HIGH');
    if (highBlinds.length >= 2) {
      return {
        action: 'REROUTE',
        reason: `${highBlinds.length} high-severity blind spots require basin incorporation`,
        suggestedBasins: highBlinds.map(b => b.basinId),
      };
    }

    // ADJUST if overconfident
    if (calibration.overconfident) {
      return {
        action: 'ADJUST_CONFIDENCE',
        reason: calibration.calibrationReason,
        newConfidence: calibration.basinConfidence,
      };
    }

    // ADD_CONDITION if moderate blind spots
    if (blindSpots.length > 0) {
      return {
        action: 'ADD_CONDITION',
        reason: `${blindSpots.length} blind spot(s) suggest additional checks`,
        conditions: blindSpots.map(b => `Verify: ${b.basinLabel}`),
      };
    }

    return {
      action: 'PROCEED',
      reason: 'Deliberation coherent, confidence calibrated, no blind spots.',
    };
  }

  private identifyLessons(
    synthesis: TradeSynthesis,
    outcome: any,
  ): TradeOutcome['learningSignal']['lessonsIdentified'] {
    const lessons: TradeOutcome['learningSignal']['lessonsIdentified'] = [];

    if (outcome.exitReason === 'STOP_LOSS') {
      lessons.push({
        category: 'EXIT',
        description: 'Stop loss triggered — entry timing or direction may have been wrong',
        actionable: true,
        suggestedChange: 'Review entry conditions and signal quality',
      });
    }

    if (outcome.maxFavorableExcursion > outcome.pnl * 2) {
      lessons.push({
        category: 'EXIT',
        description: 'Left significant profit on the table — take profit was suboptimal',
        actionable: true,
        suggestedChange: 'Consider trailing stop or partial profit taking',
      });
    }

    if (synthesis.wasModified && outcome.pnl > 0) {
      lessons.push({
        category: 'BLIND_SPOT',
        description: 'Reflector modification improved outcome — reinforce this pattern',
        actionable: true,
        suggestedChange: 'Weight Reflector basin activations higher for similar setups',
      });
    }

    if (synthesis.wasModified && outcome.pnl < 0) {
      lessons.push({
        category: 'BLIND_SPOT',
        description: 'Reflector modification did not prevent loss — reassess modification criteria',
        actionable: true,
        suggestedChange: 'Examine whether Reflector basins had relevant coverage',
      });
    }

    return lessons;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // UTILITIES
  // ═════════════════════════════════════════════════════════════════════════

  private computeTensionBand(proposal: any, critique: any): number {
    const agreementMap: Record<string, number> = { AGREE: 0.9, PARTIAL: 0.6, DISAGREE: 0.3, VETO: 0.0 };
    return agreementMap[critique.agreement] || 0.5;
  }

  private classifyTimeOfDay(): string {
    const hour = new Date().getHours();
    if (hour < 9) return 'PRE_MARKET';
    if (hour < 10) return 'OPEN';
    if (hour < 15) return 'MID';
    if (hour < 16) return 'CLOSE';
    return 'AFTER';
  }

  private explainBasinRelevance(basinId: string, trace: TradeReasoningTrace): string {
    return `Basin ${basinId} activated during second-order routing of ${trace.symbol} ${trace.left.action} trace`;
  }

  private hash(input: string): string {
    // Simple hash for now — replace with crypto.createHash in production
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(36).padStart(12, '0');
  }

  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats() {
    return {
      totalDeliberations: this.totalDeliberations,
      modifiedByReflector: this.modifiedByReflector,
      blockedByReflector: this.blockedByReflector,
      modificationRate: this.totalDeliberations > 0 ? this.modifiedByReflector / this.totalDeliberations : 0,
      blockRate: this.totalDeliberations > 0 ? this.blockedByReflector / this.totalDeliberations : 0,
      totalCapture: this.totalCapture,
      calibrationErrors: this.calibrationErrors,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// In your V3NSE orchestrator (where processProposal lives):
//
// const bridge = new TradeReasoningBridge();
//
// // Wire BioLLM callbacks:
// bridge.embedTrace = (trace) => semanticManifold.embedObject(trace);
// bridge.routeToBasins = (coord) => basinRegistry.scoreBasins(coord);
// bridge.getKuramotoOrder = () => kuramotoSync.getOrderParameter();
// bridge.getAssociatedBasins = (id) => intraLearning.getAssociatedBasins(id);
// bridge.getSimilarTraces = (id, n) => episodicMemory.findSimilar(id, n);
// bridge.writeWORM = (receipt) => wormStore.write(receipt);
// bridge.applyHebbianReward = (id, reward) => hebbianUpdate.applyReward(id, reward);
//
// // In processProposal():
// const proposal = apte.generate(marketData);
// const critique = rmh.evaluate(proposal);
// const synthesis = gcl.synthesize(proposal, critique);
//
// // NEW: Create trace + reflect + synthesize
// const trace = bridge.createTrace(proposal, critique, synthesis, sx1.getState(), market);
// const judgment = bridge.reflect(trace);
// const tradeSynthesis = bridge.synthesize(trace, judgment);
//
// // Stream the monologue to SSE
// for (const line of tradeSynthesis.monologue) {
//   sseEmitter.emit('TRADE_MONOLOGUE', { line });
// }
//
// // Execute or reject based on tradeSynthesis.finalDecision
// if (tradeSynthesis.finalDecision === 'EXECUTE' || tradeSynthesis.finalDecision === 'MODIFY_AND_EXECUTE') {
//   executeTrade(proposal.action);
// }
//
// // When trade closes:
// const outcome = bridge.processOutcome(tradeSynthesis, { entryPrice, exitPrice, pnl, ... });
// // Apply learning signal to basins
// for (const basin of judgment.basinActivations) {
//   bridge.applyHebbianReward?.(basin.basinId, outcome.learningSignal.reward);
// }
//
// ═══════════════════════════════════════════════════════════════════════════════
