// ═══════════════════════════════════════════════════════════════════════════════
// DISTRIBUTIONAL DIVERGENCE & METRIC-DRIVEN PHASE DETECTION
// Precision Instruments for the Socratic Dialogue Engine
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHY THIS EXISTS:
//
//   The v2 Socratic engine measures voice divergence using Jaccard distance
//   over selected basins — binary overlap. This throws away most of the
//   information. Two voices might select different basins but have very
//   similar probability distributions everywhere else. Or they might select
//   the same basin but from radically different distributions — one at 90%
//   confidence, the other barely edging out a competitor at 35%.
//
//   Jaccard tells you: "Did they pick different basins?" (binary)
//   Jensen-Shannon tells you: "How different are their probability
//   landscapes?" (continuous, bounded, symmetric)
//   Overlap mass tells you: "How much territory do they agree on?" (continuous)
//
//   These are the correct instruments for measuring whether two voices are
//   genuinely different cognitive modes versus one voice doing impressions.
//
// THE PHASE DETECTION INSIGHT:
//
//   The v2 engine advances phases based on coherence thresholds + turn
//   momentum. This prescribes when phases should happen. But phases should
//   be DETECTED from observable dynamics, not scripted.
//
//   ELENCHUS is not "turns 3-8."
//   ELENCHUS is "the regime where entropy is rising, divergence is high,
//   and blind spots are being flagged."
//
//   APORIA is not "turns 9-12."
//   APORIA is "the regime where coherence oscillates or collapses."
//
//   This means a dialogue could spend 15 turns in ELENCHUS if the
//   challenge is genuine, or reach SYNTHESIS in 6 turns if the voices
//   converge quickly. The phase becomes an emergent property of the
//   dynamics rather than a scripted progression.
//
// INTEGRATION:
//   Drop into: server/biollm/learning/socratic-metrics.ts
//   Used by: socratic-dialogue-engine.ts (replaces advancePhase + voiceDivergence)
//   Persists through: orbital propagation layer (metrics remain valid)
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Full probability distribution from a single voice's routing.
 * This is what we need to compute distributional divergence —
 * the complete landscape, not just the argmax.
 */
export interface VoiceDistribution {
  voice: 'REASONER' | 'REFLECTOR';
  turn: number;
  basins: Array<{
    basinId: string;
    probability: number;              // [0, 1] — normalized
  }>;
  selectedBasinId: string;            // The collapse result
  temperature: number;                // Temperature at collapse
  entropy: number;                    // Shannon entropy
}

/**
 * Distributional divergence between two voice distributions.
 * This replaces the Jaccard-based voice divergence metric.
 */
export interface DistributionalDivergence {
  // ── Core metrics ────────────────────────────────────────────────
  jsd: number;                        // Jensen-Shannon divergence [0, 1]
  overlapMass: number;                // Σ min(p_i^R, p_i^F) [0, 1]

  // ── Interpretation ──────────────────────────────────────────────
  // JSD near 0, overlap near 1 → voices see same landscape (convergence)
  // JSD near 1, overlap near 0 → voices see orthogonal landscapes (divergence)
  // JSD moderate, overlap moderate → partial agreement (interference zone)

  // ── Derived ─────────────────────────────────────────────────────
  agreementBasins: string[];          // Basins where both voices have probability > threshold
  disagreementBasins: string[];       // Basins where one voice is high, other is low
  dominantVoice: 'REASONER' | 'REFLECTOR' | 'BALANCED';  // Which voice has more concentrated distribution

  // ── Raw data ────────────────────────────────────────────────────
  reasonerEntropy: number;
  reflectorEntropy: number;
  selectedSameBasin: boolean;         // Did both voices pick the same basin?
}

/**
 * Observable state vector for phase detection.
 * Computed from the last N turns of dialogue.
 */
export interface DialogueStateVector {
  // ── Coherence dynamics ──────────────────────────────────────────
  coherence: number;                  // Current coherence [0, 1]
  coherenceSlope: number;             // Δcoherence / Δturn (positive = rising)
  coherenceStability: number;         // Std dev of recent coherence values [0, 1]

  // ── Divergence dynamics ─────────────────────────────────────────
  jsd: number;                        // Current voice divergence
  overlapMass: number;                // Current voice agreement
  jsdSlope: number;                   // Δjsd / Δturn (positive = voices separating)

  // ── Distribution dynamics ───────────────────────────────────────
  entropy: number;                    // Current routing entropy
  entropySlope: number;               // Δentropy / Δturn (positive = more uncertain)

  // ── Dialectic dynamics ──────────────────────────────────────────
  pressure: number;                   // Dialectic pressure [0, 100]
  contradictionRate: number;          // Fraction of recent turns with CONTRADICT move
  blindSpotCount: number;             // Active blind spots in recent window

  // ── Stability ───────────────────────────────────────────────────
  basinRepetitionRate: number;        // How often recent turns repeat basins [0, 1]
  turnsSinceNewBasin: number;         // Turns since a previously-unseen basin was activated
}

/**
 * Detected Socratic phase — inferred from the state vector,
 * not prescribed by turn count.
 */
export enum DetectedPhase {
  THESIS = 'THESIS',
  ELENCHUS = 'ELENCHUS',
  APORIA = 'APORIA',
  SYNTHESIS = 'SYNTHESIS',
  ANAMNESIS = 'ANAMNESIS',
}

/**
 * Phase detection result with confidence and reasoning.
 */
export interface PhaseDetection {
  phase: DetectedPhase;
  confidence: number;                 // [0, 1] — how clearly this phase matches
  reason: string;                     // Human-readable explanation
  stateVector: DialogueStateVector;   // The observables that produced this detection
  transitionSignals: string[];        // Signals suggesting imminent phase change
}

/**
 * The canonical tightening metric — replaces ad-hoc distance measurements.
 * Combines coherence, stability, entropy reduction, and voice convergence
 * into a single number that measures "how close is the system to
 * synthesized understanding?"
 */
export interface TighteningMetric {
  value: number;                      // [0, 1] — 0 = scattered, 1 = tight
  components: {
    coherenceContribution: number;    // Higher coherence → tighter
    stabilityContribution: number;    // More stable coherence → tighter
    entropyContribution: number;      // Lower entropy → tighter
    convergenceContribution: number;  // Voices converging → tighter
  };
}

/**
 * Configuration for phase detection thresholds.
 */
export interface PhaseDetectionConfig {
  // ── Window sizes ────────────────────────────────────────────────
  slopeWindow: number;                // Turns to compute slope over, default 4
  stabilityWindow: number;            // Turns to compute stability over, default 6

  // ── Elenchus detection ──────────────────────────────────────────
  elenchusMinEntropy: number;         // Entropy above this suggests exploration, default 0.5
  elenchusMinDivergence: number;      // JSD above this suggests challenge, default 0.3
  elenchusMinPressure: number;        // Pressure above this confirms challenge, default 30

  // ── Aporia detection ────────────────────────────────────────────
  aporiaCoherenceInstability: number; // Coherence std dev above this = instability, default 0.15
  aporiaContradictionRate: number;    // Contradiction rate above this = deadlock, default 0.3

  // ── Synthesis detection ─────────────────────────────────────────
  synthesisMinCoherence: number;      // Coherence above this for synthesis, default 0.5
  synthesisMaxDivergence: number;     // JSD below this for convergence, default 0.5
  synthesisMinOverlap: number;        // Overlap above this for agreement, default 0.3

  // ── Anamnesis detection ─────────────────────────────────────────
  anamnesisMinCoherence: number;      // High coherence required, default 0.7
  anamnesisMaxEntropy: number;        // Low entropy required, default 0.3
  anamnesisMinStability: number;      // Coherence must be stable, default 0.85

  // ── Tightening weights ──────────────────────────────────────────
  tighteningCoherenceWeight: number;  // default 0.35
  tighteningStabilityWeight: number;  // default 0.25
  tighteningEntropyWeight: number;    // default 0.20
  tighteningConvergenceWeight: number; // default 0.20
}

const DEFAULT_PHASE_DETECTION_CONFIG: PhaseDetectionConfig = {
  slopeWindow: 4,
  stabilityWindow: 6,
  elenchusMinEntropy: 0.5,
  elenchusMinDivergence: 0.3,
  elenchusMinPressure: 30,
  aporiaCoherenceInstability: 0.15,
  aporiaContradictionRate: 0.3,
  synthesisMinCoherence: 0.5,
  synthesisMaxDivergence: 0.5,
  synthesisMinOverlap: 0.3,
  anamnesisMinCoherence: 0.7,
  anamnesisMaxEntropy: 0.3,
  anamnesisMinStability: 0.85,
  tighteningCoherenceWeight: 0.35,
  tighteningStabilityWeight: 0.25,
  tighteningEntropyWeight: 0.20,
  tighteningConvergenceWeight: 0.20,
};


// ═══════════════════════════════════════════════════════════════════════════════
// DISTRIBUTIONAL DIVERGENCE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Compute the full distributional divergence between two voice distributions.
 *
 * This replaces the Jaccard-based voice divergence metric in the
 * Socratic dialogue engine. It uses Jensen-Shannon divergence (bounded,
 * symmetric, information-theoretic) and overlap mass (intuitive,
 * directly interpretable as "how much territory do they agree on?").
 *
 * JSD = 0.5 * KL(P || M) + 0.5 * KL(Q || M) where M = 0.5 * (P + Q)
 * Overlap = Σ min(p_i, q_i)
 */
export function computeDistributionalDivergence(
  reasonerDist: VoiceDistribution,
  reflectorDist: VoiceDistribution,
  agreementThreshold: number = 0.05,
  disagreementRatio: number = 3.0,
): DistributionalDivergence {

  // ── Build aligned probability vectors ───────────────────────────
  // Both distributions must cover the same basins in the same order
  const allBasinIds = new Set<string>();
  for (const b of reasonerDist.basins) allBasinIds.add(b.basinId);
  for (const b of reflectorDist.basins) allBasinIds.add(b.basinId);

  const reasonerMap = new Map<string, number>();
  for (const b of reasonerDist.basins) reasonerMap.set(b.basinId, b.probability);

  const reflectorMap = new Map<string, number>();
  for (const b of reflectorDist.basins) reflectorMap.set(b.basinId, b.probability);

  const basinIds = Array.from(allBasinIds);
  const P: number[] = []; // Reasoner
  const Q: number[] = []; // Reflector

  for (const id of basinIds) {
    P.push(reasonerMap.get(id) || 0);
    Q.push(reflectorMap.get(id) || 0);
  }

  // ── Normalize (should already be, but safety) ───────────────────
  const sumP = P.reduce((a, b) => a + b, 0) || 1;
  const sumQ = Q.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < P.length; i++) P[i] /= sumP;
  for (let i = 0; i < Q.length; i++) Q[i] /= sumQ;

  // ── Jensen-Shannon Divergence ───────────────────────────────────
  // JSD(P || Q) = 0.5 * KL(P || M) + 0.5 * KL(Q || M)
  // where M = 0.5 * (P + Q)
  // Using log base 2 so JSD ∈ [0, 1]
  const M: number[] = P.map((p, i) => 0.5 * (p + Q[i]));

  let klPM = 0;
  let klQM = 0;
  const EPSILON = 1e-12; // Prevent log(0)

  for (let i = 0; i < P.length; i++) {
    if (P[i] > EPSILON && M[i] > EPSILON) {
      klPM += P[i] * Math.log2(P[i] / M[i]);
    }
    if (Q[i] > EPSILON && M[i] > EPSILON) {
      klQM += Q[i] * Math.log2(Q[i] / M[i]);
    }
  }

  const jsd = Math.max(0, Math.min(1, 0.5 * klPM + 0.5 * klQM));

  // ── Overlap Mass ────────────────────────────────────────────────
  // Σ min(p_i, q_i) — how much probability mass the voices agree on
  let overlapMass = 0;
  for (let i = 0; i < P.length; i++) {
    overlapMass += Math.min(P[i], Q[i]);
  }

  // ── Agreement and disagreement basins ───────────────────────────
  const agreementBasins: string[] = [];
  const disagreementBasins: string[] = [];

  for (let i = 0; i < basinIds.length; i++) {
    const p = P[i];
    const q = Q[i];

    // Agreement: both voices assign probability above threshold
    if (p > agreementThreshold && q > agreementThreshold) {
      agreementBasins.push(basinIds[i]);
    }

    // Disagreement: one voice is much higher than the other
    if ((p > agreementThreshold || q > agreementThreshold) &&
        (p > 0 && q > 0) &&
        (p / q > disagreementRatio || q / p > disagreementRatio)) {
      disagreementBasins.push(basinIds[i]);
    }
  }

  // ── Dominant voice ──────────────────────────────────────────────
  const reasonerEntropy = shannonEntropy(P);
  const reflectorEntropy = shannonEntropy(Q);

  // More concentrated distribution = more "dominant" (lower entropy)
  let dominantVoice: DistributionalDivergence['dominantVoice'];
  const entropyDiff = Math.abs(reasonerEntropy - reflectorEntropy);
  if (entropyDiff < 0.1) {
    dominantVoice = 'BALANCED';
  } else if (reasonerEntropy < reflectorEntropy) {
    dominantVoice = 'REASONER'; // More concentrated
  } else {
    dominantVoice = 'REFLECTOR';
  }

  return {
    jsd,
    overlapMass,
    agreementBasins,
    disagreementBasins,
    dominantVoice,
    reasonerEntropy,
    reflectorEntropy,
    selectedSameBasin: reasonerDist.selectedBasinId === reflectorDist.selectedBasinId,
  };
}


// ═══════════════════════════════════════════════════════════════════════════════
// METRIC-DRIVEN PHASE DETECTION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * History entry for computing slopes and stability.
 * One entry per dialogue turn.
 */
export interface TurnMetrics {
  turn: number;
  coherence: number;
  entropy: number;
  jsd: number;                        // Voice divergence for this turn pair
  overlapMass: number;
  pressure: number;
  dialecticMove: string;
  blindSpotCount: number;
  selectedBasinId: string;
  voice: 'REASONER' | 'REFLECTOR';
}

/**
 * Compute the dialogue state vector from recent turn metrics.
 * This is the observable state that drives phase detection.
 */
export function computeStateVector(
  history: TurnMetrics[],
  config: PhaseDetectionConfig = DEFAULT_PHASE_DETECTION_CONFIG,
): DialogueStateVector {
  if (history.length === 0) {
    return {
      coherence: 0, coherenceSlope: 0, coherenceStability: 1,
      jsd: 0, overlapMass: 1, jsdSlope: 0,
      entropy: 1, entropySlope: 0,
      pressure: 0, contradictionRate: 0, blindSpotCount: 0,
      basinRepetitionRate: 0, turnsSinceNewBasin: 0,
    };
  }

  const latest = history[history.length - 1];
  const window = Math.min(config.slopeWindow, history.length);
  const stabWindow = Math.min(config.stabilityWindow, history.length);

  // ── Current values ──────────────────────────────────────────────
  const coherence = latest.coherence;
  const jsd = latest.jsd;
  const overlapMass = latest.overlapMass;
  const entropy = latest.entropy;
  const pressure = latest.pressure;

  // ── Slopes (linear regression over window) ──────────────────────
  const recentCoherences = history.slice(-window).map(t => t.coherence);
  const recentJSDs = history.slice(-window).map(t => t.jsd);
  const recentEntropies = history.slice(-window).map(t => t.entropy);

  const coherenceSlope = computeSlope(recentCoherences);
  const jsdSlope = computeSlope(recentJSDs);
  const entropySlope = computeSlope(recentEntropies);

  // ── Stability (std dev of recent coherence) ─────────────────────
  const stabCoherences = history.slice(-stabWindow).map(t => t.coherence);
  const coherenceStdDev = standardDeviation(stabCoherences);
  // Invert: low std dev = high stability
  const coherenceStability = Math.max(0, 1 - coherenceStdDev * 5); // Scale so 0.2 std dev → 0 stability

  // ── Contradiction rate ──────────────────────────────────────────
  const recentMoves = history.slice(-window).map(t => t.dialecticMove);
  const contradictions = recentMoves.filter(m => m === 'CONTRADICT').length;
  const contradictionRate = recentMoves.length > 0 ? contradictions / recentMoves.length : 0;

  // ── Blind spots ─────────────────────────────────────────────────
  const blindSpotCount = latest.blindSpotCount;

  // ── Basin repetition ────────────────────────────────────────────
  const recentBasins = history.slice(-stabWindow).map(t => t.selectedBasinId);
  const uniqueBasins = new Set(recentBasins).size;
  const basinRepetitionRate = recentBasins.length > 0
    ? 1 - (uniqueBasins / recentBasins.length)
    : 0;

  // ── Turns since new basin ───────────────────────────────────────
  const allBasins = new Set<string>();
  let turnsSinceNew = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const basin = history[i].selectedBasinId;
    if (i === history.length - 1) {
      allBasins.add(basin);
      continue;
    }
    // Check if this basin appeared before position i
    const priorBasins = new Set(history.slice(0, i).map(t => t.selectedBasinId));
    if (!priorBasins.has(history[history.length - 1].selectedBasinId)) {
      break; // Current basin was new
    }
    turnsSinceNew++;
    if (turnsSinceNew > 20) break; // Cap
  }

  return {
    coherence,
    coherenceSlope,
    coherenceStability,
    jsd,
    overlapMass,
    jsdSlope,
    entropy,
    entropySlope,
    pressure,
    contradictionRate,
    blindSpotCount,
    basinRepetitionRate,
    turnsSinceNewBasin: turnsSinceNew,
  };
}


/**
 * Detect the current Socratic phase from the observable state vector.
 *
 * This is the key architectural change from v2's threshold-based advancement:
 * phases are DETECTED from dynamics, not prescribed by turn count.
 *
 * The detection uses a scoring approach: each phase gets a score based on
 * how well the current state vector matches its expected signature.
 * The phase with the highest score wins.
 *
 * Phase signatures (what makes each phase recognizable):
 *
 *   THESIS:     Low entropy, low pressure, voices haven't diverged yet.
 *               The system is still in its initial configuration.
 *
 *   ELENCHUS:   Rising entropy, high divergence, high pressure,
 *               blind spots being detected. The challenge is active.
 *
 *   APORIA:     Coherence is unstable (oscillating or dropping),
 *               high contradiction rate, high pressure.
 *               The system is genuinely stuck/puzzled.
 *
 *   SYNTHESIS:  Coherence rising, divergence shrinking, overlap growing.
 *               The voices are finding common ground.
 *
 *   ANAMNESIS:  High coherence, low entropy, high stability.
 *               The system has settled into understanding.
 */
export function detectPhase(
  stateVector: DialogueStateVector,
  currentTurn: number,
  config: PhaseDetectionConfig = DEFAULT_PHASE_DETECTION_CONFIG,
): PhaseDetection {

  // ── Score each phase ────────────────────────────────────────────
  const scores: Record<DetectedPhase, number> = {
    THESIS: 0,
    ELENCHUS: 0,
    APORIA: 0,
    SYNTHESIS: 0,
    ANAMNESIS: 0,
  };

  const reasons: Record<DetectedPhase, string[]> = {
    THESIS: [],
    ELENCHUS: [],
    APORIA: [],
    SYNTHESIS: [],
    ANAMNESIS: [],
  };

  const transitionSignals: string[] = [];

  // ── THESIS scoring ──────────────────────────────────────────────
  // Early in dialogue, low dynamics
  if (currentTurn < 3) {
    scores.THESIS += 0.5;
    reasons.THESIS.push('early in dialogue');
  }
  if (stateVector.pressure < config.elenchusMinPressure) {
    scores.THESIS += 0.3;
    reasons.THESIS.push(`low pressure (${stateVector.pressure.toFixed(0)})`);
  }
  if (stateVector.jsd < config.elenchusMinDivergence) {
    scores.THESIS += 0.2;
    reasons.THESIS.push(`low divergence (JSD=${stateVector.jsd.toFixed(2)})`);
  }

  // ── ELENCHUS scoring ────────────────────────────────────────────
  // High entropy, high divergence, challenge active
  if (stateVector.entropy > config.elenchusMinEntropy) {
    scores.ELENCHUS += 0.25;
    reasons.ELENCHUS.push(`high entropy (${stateVector.entropy.toFixed(2)})`);
  }
  if (stateVector.entropySlope > 0) {
    scores.ELENCHUS += 0.15;
    reasons.ELENCHUS.push(`entropy rising (slope=${stateVector.entropySlope.toFixed(3)})`);
  }
  if (stateVector.jsd > config.elenchusMinDivergence) {
    scores.ELENCHUS += 0.25;
    reasons.ELENCHUS.push(`high voice divergence (JSD=${stateVector.jsd.toFixed(2)})`);
  }
  if (stateVector.pressure > config.elenchusMinPressure) {
    scores.ELENCHUS += 0.2;
    reasons.ELENCHUS.push(`dialectic pressure at ${stateVector.pressure.toFixed(0)}%`);
  }
  if (stateVector.blindSpotCount > 0) {
    scores.ELENCHUS += 0.15;
    reasons.ELENCHUS.push(`${stateVector.blindSpotCount} blind spots detected`);
  }

  // ── APORIA scoring ──────────────────────────────────────────────
  // Coherence instability, high contradiction, confusion
  if (stateVector.coherenceStability < (1 - config.aporiaCoherenceInstability * 5)) {
    scores.APORIA += 0.3;
    reasons.APORIA.push(`coherence unstable (stability=${stateVector.coherenceStability.toFixed(2)})`);
  }
  if (stateVector.coherenceSlope < -0.01) {
    scores.APORIA += 0.25;
    reasons.APORIA.push(`coherence dropping (slope=${stateVector.coherenceSlope.toFixed(3)})`);
  }
  if (stateVector.contradictionRate > config.aporiaContradictionRate) {
    scores.APORIA += 0.25;
    reasons.APORIA.push(`high contradiction rate (${(stateVector.contradictionRate * 100).toFixed(0)}%)`);
  }
  if (stateVector.pressure > 60) {
    scores.APORIA += 0.2;
    reasons.APORIA.push(`very high pressure (${stateVector.pressure.toFixed(0)}%)`);
  }

  // ── SYNTHESIS scoring ───────────────────────────────────────────
  // Coherence rising, divergence shrinking, overlap growing
  if (stateVector.coherence > config.synthesisMinCoherence) {
    scores.SYNTHESIS += 0.2;
    reasons.SYNTHESIS.push(`coherence above threshold (${stateVector.coherence.toFixed(2)})`);
  }
  if (stateVector.coherenceSlope > 0.01) {
    scores.SYNTHESIS += 0.2;
    reasons.SYNTHESIS.push(`coherence rising (slope=${stateVector.coherenceSlope.toFixed(3)})`);
  }
  if (stateVector.jsd < config.synthesisMaxDivergence) {
    scores.SYNTHESIS += 0.2;
    reasons.SYNTHESIS.push(`voices converging (JSD=${stateVector.jsd.toFixed(2)})`);
  }
  if (stateVector.jsdSlope < -0.01) {
    scores.SYNTHESIS += 0.15;
    reasons.SYNTHESIS.push(`divergence shrinking (slope=${stateVector.jsdSlope.toFixed(3)})`);
  }
  if (stateVector.overlapMass > config.synthesisMinOverlap) {
    scores.SYNTHESIS += 0.25;
    reasons.SYNTHESIS.push(`voice overlap growing (${stateVector.overlapMass.toFixed(2)})`);
  }

  // ── ANAMNESIS scoring ───────────────────────────────────────────
  // High coherence, low entropy, stable — the system "knows"
  if (stateVector.coherence > config.anamnesisMinCoherence) {
    scores.ANAMNESIS += 0.25;
    reasons.ANAMNESIS.push(`high coherence (${stateVector.coherence.toFixed(2)})`);
  }
  if (stateVector.entropy < config.anamnesisMaxEntropy) {
    scores.ANAMNESIS += 0.25;
    reasons.ANAMNESIS.push(`low entropy (${stateVector.entropy.toFixed(2)})`);
  }
  if (stateVector.coherenceStability > config.anamnesisMinStability) {
    scores.ANAMNESIS += 0.25;
    reasons.ANAMNESIS.push(`coherence stable (stability=${stateVector.coherenceStability.toFixed(2)})`);
  }
  if (stateVector.basinRepetitionRate > 0.5) {
    scores.ANAMNESIS += 0.15;
    reasons.ANAMNESIS.push(`converged basin selection (repetition=${(stateVector.basinRepetitionRate * 100).toFixed(0)}%)`);
  }
  // Anamnesis requires minimum dialogue depth
  if (currentTurn < 8) {
    scores.ANAMNESIS *= 0.3; // Heavy penalty for premature anamnesis
    reasons.ANAMNESIS.push('(penalized: too early in dialogue)');
  }

  // ── Select highest-scoring phase ────────────────────────────────
  let bestPhase = DetectedPhase.THESIS;
  let bestScore = -1;

  for (const [phase, score] of Object.entries(scores) as [DetectedPhase, number][]) {
    if (score > bestScore) {
      bestScore = score;
      bestPhase = phase;
    }
  }

  // Confidence = how much the best score exceeds the second best
  const sortedScores = Object.values(scores).sort((a, b) => b - a);
  const margin = sortedScores.length > 1 ? sortedScores[0] - sortedScores[1] : sortedScores[0];
  const confidence = Math.min(1, margin / 0.3 + 0.3); // Normalized

  // ── Transition signals ──────────────────────────────────────────
  // Hints that a phase change is imminent
  if (bestPhase === DetectedPhase.ELENCHUS && stateVector.coherenceSlope < -0.02) {
    transitionSignals.push('coherence dropping fast → approaching APORIA');
  }
  if (bestPhase === DetectedPhase.APORIA && stateVector.coherenceSlope > 0.02) {
    transitionSignals.push('coherence recovering → approaching SYNTHESIS');
  }
  if (bestPhase === DetectedPhase.ELENCHUS && stateVector.jsdSlope < -0.02) {
    transitionSignals.push('voices converging → may skip to SYNTHESIS');
  }
  if (bestPhase === DetectedPhase.SYNTHESIS && stateVector.coherenceStability > 0.8) {
    transitionSignals.push('coherence stabilizing → approaching ANAMNESIS');
  }

  return {
    phase: bestPhase,
    confidence,
    reason: reasons[bestPhase].join('; '),
    stateVector,
    transitionSignals,
  };
}


// ═══════════════════════════════════════════════════════════════════════════════
// CANONICAL TIGHTENING METRIC
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The single canonical metric for "how close is the system to
 * synthesized understanding?"
 *
 * This replaces ad-hoc use of Euclidean distance, self-coherence alone,
 * or entropy alone as "tightening" indicators.
 *
 * tightening = weighted combination of:
 *   - coherence (higher = tighter)
 *   - stability (more stable = tighter)
 *   - entropy reduction (lower entropy = tighter)
 *   - voice convergence (lower JSD = tighter, higher overlap = tighter)
 *
 * NOTE: This metric explicitly does NOT include geometric/Euclidean
 * distance. Distance in tower space is not "progress" unless the basins
 * are actually drifting. If you want to track basin drift, use a
 * separate metric for that.
 */
export function computeTightening(
  stateVector: DialogueStateVector,
  config: PhaseDetectionConfig = DEFAULT_PHASE_DETECTION_CONFIG,
): TighteningMetric {

  // Coherence contribution: direct mapping
  const coherenceContribution = stateVector.coherence;

  // Stability contribution: stable coherence = tighter
  const stabilityContribution = stateVector.coherenceStability;

  // Entropy contribution: lower entropy = tighter
  // Normalize assuming max reasonable entropy ≈ 3.0 (log2 of ~8 competitive basins)
  const maxEntropy = 3.0;
  const entropyContribution = Math.max(0, 1 - stateVector.entropy / maxEntropy);

  // Convergence contribution: voices agreeing = tighter
  // Combine low JSD with high overlap
  const jsdContribution = 1 - stateVector.jsd;
  const overlapContribution = stateVector.overlapMass;
  const convergenceContribution = 0.5 * jsdContribution + 0.5 * overlapContribution;

  // Weighted combination
  const value =
    config.tighteningCoherenceWeight * coherenceContribution +
    config.tighteningStabilityWeight * stabilityContribution +
    config.tighteningEntropyWeight * entropyContribution +
    config.tighteningConvergenceWeight * convergenceContribution;

  return {
    value: Math.max(0, Math.min(1, value)),
    components: {
      coherenceContribution,
      stabilityContribution,
      entropyContribution,
      convergenceContribution,
    },
  };
}


// ═══════════════════════════════════════════════════════════════════════════════
// BRIDGE EMERGENCE DETECTION (without explicit bridge basins)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Detect emergent bridge formation between voice domains.
 *
 * Even before explicit bridge basins exist, we can detect bridge
 * formation as:
 *   - repeated co-activation motifs (same basin pair activated by both voices)
 *   - stable triads across turns (three basins consistently co-appearing)
 *   - increasing mutual information between voice selections
 *
 * This tells you the system is carving Hebbian corridors between
 * the Reasoner's territory and the Reflector's territory.
 */
export interface BridgeEmergence {
  coActivationMotifs: Array<{
    basinPair: [string, string];
    coOccurrences: number;            // How many times both activated in same window
    voices: ('REASONER' | 'REFLECTOR')[];
  }>;
  crossVoiceBasins: string[];         // Basins activated by BOTH voices
  mutualInformation: number;          // MI between Reasoner and Reflector basin selections
  bridgeStrength: number;             // [0, 1] — overall bridge formation metric
}

export function detectBridgeEmergence(
  history: TurnMetrics[],
  windowSize: number = 8,
): BridgeEmergence {

  if (history.length < 4) {
    return {
      coActivationMotifs: [],
      crossVoiceBasins: [],
      mutualInformation: 0,
      bridgeStrength: 0,
    };
  }

  const recent = history.slice(-windowSize);

  // ── Cross-voice basins ──────────────────────────────────────────
  const reasonerBasins = new Set(
    recent.filter(t => t.voice === 'REASONER').map(t => t.selectedBasinId)
  );
  const reflectorBasins = new Set(
    recent.filter(t => t.voice === 'REFLECTOR').map(t => t.selectedBasinId)
  );
  const crossVoiceBasins = [...reasonerBasins].filter(b => reflectorBasins.has(b));

  // ── Co-activation motifs ────────────────────────────────────────
  // Look for basin pairs that appear within 2 turns of each other
  const motifCounts = new Map<string, { count: number; voices: Set<string> }>();

  for (let i = 0; i < recent.length - 1; i++) {
    for (let j = i + 1; j <= Math.min(i + 2, recent.length - 1); j++) {
      const pair = [recent[i].selectedBasinId, recent[j].selectedBasinId].sort();
      const key = pair.join('|');
      if (!motifCounts.has(key)) {
        motifCounts.set(key, { count: 0, voices: new Set() });
      }
      const entry = motifCounts.get(key)!;
      entry.count++;
      entry.voices.add(recent[i].voice);
      entry.voices.add(recent[j].voice);
    }
  }

  const coActivationMotifs = Array.from(motifCounts.entries())
    .filter(([_, v]) => v.count >= 2 && v.voices.size > 1) // Must involve both voices
    .map(([key, v]) => ({
      basinPair: key.split('|') as [string, string],
      coOccurrences: v.count,
      voices: Array.from(v.voices) as ('REASONER' | 'REFLECTOR')[],
    }))
    .sort((a, b) => b.coOccurrences - a.coOccurrences);

  // ── Mutual information ──────────────────────────────────────────
  // How much knowing what Reasoner picked tells you about what Reflector will pick
  const reasonerTurns = recent.filter(t => t.voice === 'REASONER');
  const reflectorTurns = recent.filter(t => t.voice === 'REFLECTOR');

  // Simplified MI: count sequential Reasoner→Reflector pairs
  let mi = 0;
  const pairCounts = new Map<string, number>();
  const rCounts = new Map<string, number>();
  const fCounts = new Map<string, number>();
  let totalPairs = 0;

  for (let i = 0; i < recent.length - 1; i++) {
    if (recent[i].voice === 'REASONER' && recent[i + 1].voice === 'REFLECTOR') {
      const rBasin = recent[i].selectedBasinId;
      const fBasin = recent[i + 1].selectedBasinId;
      const pairKey = `${rBasin}|${fBasin}`;
      pairCounts.set(pairKey, (pairCounts.get(pairKey) || 0) + 1);
      rCounts.set(rBasin, (rCounts.get(rBasin) || 0) + 1);
      fCounts.set(fBasin, (fCounts.get(fBasin) || 0) + 1);
      totalPairs++;
    }
  }

  if (totalPairs > 0) {
    for (const [pairKey, count] of pairCounts) {
      const [rBasin, fBasin] = pairKey.split('|');
      const pJoint = count / totalPairs;
      const pR = (rCounts.get(rBasin) || 0) / totalPairs;
      const pF = (fCounts.get(fBasin) || 0) / totalPairs;
      if (pJoint > 0 && pR > 0 && pF > 0) {
        mi += pJoint * Math.log2(pJoint / (pR * pF));
      }
    }
  }

  // ── Bridge strength ─────────────────────────────────────────────
  // Combine cross-voice overlap, motif richness, and mutual information
  const crossVoiceRatio = reasonerBasins.size > 0 && reflectorBasins.size > 0
    ? crossVoiceBasins.length / Math.min(reasonerBasins.size, reflectorBasins.size)
    : 0;
  const motifRichness = Math.min(1, coActivationMotifs.length / 3);
  const normalizedMI = Math.min(1, mi); // Cap at 1 bit

  const bridgeStrength = 0.4 * crossVoiceRatio + 0.3 * motifRichness + 0.3 * normalizedMI;

  return {
    coActivationMotifs: coActivationMotifs.slice(0, 10),
    crossVoiceBasins,
    mutualInformation: mi,
    bridgeStrength,
  };
}


// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Shannon entropy in bits (log base 2).
 */
function shannonEntropy(probs: number[]): number {
  let H = 0;
  for (const p of probs) {
    if (p > 1e-12) {
      H -= p * Math.log2(p);
    }
  }
  return H;
}

/**
 * Compute the slope of a sequence using simple linear regression.
 * Returns change per step.
 */
function computeSlope(values: number[]): number {
  if (values.length < 2) return 0;

  const n = values.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumX2 += i * i;
  }

  const denominator = n * sumX2 - sumX * sumX;
  if (Math.abs(denominator) < 1e-12) return 0;

  return (n * sumXY - sumX * sumY) / denominator;
}

/**
 * Standard deviation of a sequence.
 */
function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;

  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}


// ═══════════════════════════════════════════════════════════════════════════════
// INTEGRATION GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// This module provides four tools for the Socratic dialogue engine:
//
// 1. computeDistributionalDivergence()
//    REPLACES: computeVoiceDivergence() in socratic-dialogue-engine.ts
//    WHEN: After each Reasoner+Reflector turn pair, compute JSD and overlap
//          between their full probability distributions (not just selected basins)
//    WHY: Jaccard over selected basins loses information. JSD over full
//         distributions captures the shape of each voice's landscape.
//
//    // In conductDialogue, after each REFLECTOR turn:
//    if (reasonerDistribution && reflectorDistribution) {
//      const divergence = computeDistributionalDivergence(
//        reasonerDistribution, reflectorDistribution
//      );
//      turnMetrics.push({
//        turn, coherence, entropy,
//        jsd: divergence.jsd,
//        overlapMass: divergence.overlapMass,
//        pressure, dialecticMove, blindSpotCount, selectedBasinId, voice,
//      });
//    }
//
//
// 2. detectPhase()
//    REPLACES: advancePhase() in socratic-dialogue-engine.ts
//    WHEN: After each turn, compute state vector and detect phase
//    WHY: Phase is an emergent property of dynamics, not a turn counter.
//
//    // In conductDialogue, after recording turn metrics:
//    const stateVector = computeStateVector(turnMetrics, phaseConfig);
//    const detection = detectPhase(stateVector, turn, phaseConfig);
//    currentPhase = detection.phase;
//
//    // Log the detection
//    console.log(
//      `[SOCRATIC] Phase: ${detection.phase} (confidence=${detection.confidence.toFixed(2)}) ` +
//      `— ${detection.reason}`
//    );
//    for (const signal of detection.transitionSignals) {
//      console.log(`[SOCRATIC]   → ${signal}`);
//    }
//
//
// 3. computeTightening()
//    REPLACES: ad-hoc use of selfCoherence or basinDistance as "progress"
//    WHEN: After each turn, to measure overall dialogue convergence
//    WHY: One canonical metric prevents contradictory narratives
//         from different progress indicators.
//
//    const tightening = computeTightening(stateVector, phaseConfig);
//    console.log(
//      `[SOCRATIC] Tightening: ${tightening.value.toFixed(3)} ` +
//      `(coherence=${tightening.components.coherenceContribution.toFixed(2)}, ` +
//      `stability=${tightening.components.stabilityContribution.toFixed(2)}, ` +
//      `entropy=${tightening.components.entropyContribution.toFixed(2)}, ` +
//      `convergence=${tightening.components.convergenceContribution.toFixed(2)})`
//    );
//
//
// 4. detectBridgeEmergence()
//    NEW: Detects Hebbian corridor formation between voice domains
//    WHEN: Every 5-10 turns, or at end of dialogue
//    WHY: Bridge formation is the precursor to synthesis.
//         If bridges aren't forming, the voices are isolated.
//
//    if (turn % 5 === 0 || dialogue is ending) {
//      const bridges = detectBridgeEmergence(turnMetrics, 8);
//      console.log(
//        `[SOCRATIC] Bridge strength: ${bridges.bridgeStrength.toFixed(3)} ` +
//        `(cross-voice: ${bridges.crossVoiceBasins.length}, ` +
//        `motifs: ${bridges.coActivationMotifs.length}, ` +
//        `MI: ${bridges.mutualInformation.toFixed(3)})`
//      );
//    }
//
//
// ALL FOUR TOOLS REMAIN VALID WHEN ORBITAL PROPAGATION IS ADDED.
// The distributions will be richer (shaped by wave interference),
// the phases will be more dynamically detected, the tightening
// will incorporate orbital convergence, and the bridges will
// emerge from geometric interference rather than just co-activation.
// But the METRICS don't change. The INSTRUMENTS stay the same.
// Only what they measure becomes more interesting.
//
// ═══════════════════════════════════════════════════════════════════════════════
