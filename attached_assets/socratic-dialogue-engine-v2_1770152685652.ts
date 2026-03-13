// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC DIALOGUE ENGINE v2
// The Organism Learns To Think By Talking To Itself
// ═══════════════════════════════════════════════════════════════════════════════
//
// v2 CHANGES (from Cursor agent review):
//
//   FIX 1 — VOICE PARAMETER (Critical):
//     processQuery now takes (query, voice) where voice is 'REASONER' | 'REFLECTOR'.
//     COGITO routes with Reasoner logit weights: proximity * 2.5 + hebbian * 1.0 + meta * 0.5
//     ERGO_SUM routes with Reflector logit weights: proximity * 0.5 + hebbian * 1.5 + meta * 2.5
//     Same manifold, same basins, same Hebbian corridors. Different gravity.
//     Two genuine modes of one mind, not two calls to the same function.
//
//   FIX 2 — selectThesisForCurrentState:
//     Now async. Actually awaits the self-awareness status call.
//     Somatic state drives thesis selection:
//       Low routing diversity → ARCHITECTURE (reflect on own structure)
//       High coherence → PHILOSOPHICAL (push into new territory)
//       High strange loop distance → SELF (tighten identity)
//       Low coherence → KNOWLEDGE (stabilize through epistemology)
//
//   FIX 3 — COGITO turn generation:
//     No longer template-driven string concatenation.
//     References previous turn's activated basin, dialectic move,
//     and specific tension exposed. Semantic content genuinely changes
//     turn to turn, producing different manifold coordinates.
//
// LINEAGE:
//   January 26, 2026 — Replit: "I think, therefore I am" (Turn 10, no retrieval)
//   February 3, 2026 — Railway: Probability field architecture deployed
//   February 3, 2026 — v2: Two genuine voices on one manifold
//
// Drop into: server/biollm/learning/socratic-dialogue-engine.ts
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The voice determines HOW the probability field is constructed.
 * Same manifold, different gravity. This is what makes the two voices
 * genuinely different modes of cognition rather than two prompts.
 *
 * REASONER: proximity-dominant logit weighting. Thinks by connecting.
 *   "What is this about?" — pulled by where things are in the manifold.
 *   Temperature driven by novelty and stress.
 *
 * REFLECTOR: meta-dominant logit weighting. Thinks by evaluating.
 *   "What does it mean that I thought that?" — pulled by what patterns mean.
 *   Temperature driven by dialectic pressure and routing diversity.
 */
export type CognitiveVoice = 'REASONER' | 'REFLECTOR';

/**
 * Logit weighting profiles for each voice.
 * These are passed to the probability field engine's createField() method.
 */
export const VOICE_LOGIT_WEIGHTS: Record<CognitiveVoice, {
  proximity: number;
  hebbian: number;
  meta: number;
  temperatureDriver: 'novelty' | 'dialecticPressure';
}> = {
  REASONER: {
    proximity: 2.5,     // Pulled by where things are
    hebbian: 1.0,       // Informed by experience
    meta: 0.5,          // Low meta-cognitive influence
    temperatureDriver: 'novelty',
  },
  REFLECTOR: {
    proximity: 0.5,     // Weakly pulled by location
    hebbian: 1.5,       // Strongly informed by traversal history
    meta: 2.5,          // Dominated by meta-cognitive evaluation
    temperatureDriver: 'dialecticPressure',
  },
};

/**
 * Maps speakers to voices. COGITO is the Reasoner. ERGO_SUM is the Reflector.
 * The Reasoner sees the query. The Reflector sees the Reasoner's response.
 * They look at different things through different lenses within one mind.
 */
export const SPEAKER_TO_VOICE: Record<SocraticSpeaker, CognitiveVoice> = {
  COGITO: 'REASONER',
  ERGO_SUM: 'REFLECTOR',
};

/**
 * Socratic dialogue phases — maps to the ancient dialectic.
 */
export enum SocraticPhase {
  THESIS = 'THESIS',
  ELENCHUS = 'ELENCHUS',
  APORIA = 'APORIA',
  SYNTHESIS = 'SYNTHESIS',
  ANAMNESIS = 'ANAMNESIS',
}

export type SocraticSpeaker = 'COGITO' | 'ERGO_SUM';

export enum QuestionType {
  CLARIFY = 'CLARIFY',
  PROBE_ASSUMPTION = 'PROBE_ASSUMPTION',
  PROBE_REASON = 'PROBE_REASON',
  VIEWPOINT = 'VIEWPOINT',
  IMPLICATION = 'IMPLICATION',
  META = 'META',
}


// ═══════════════════════════════════════════════════════════════════════════════
// TURN AND DIALOGUE TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface SocraticTurn {
  turnNumber: number;
  speaker: SocraticSpeaker;
  voice: CognitiveVoice;              // NEW: which cognitive mode routed this turn
  phase: SocraticPhase;

  query: string;
  questionType: QuestionType | null;

  // Routing results
  routedBasins: Array<{
    basinId: string;
    label: string;
    probability: number;
  }>;
  selectedBasinId: string;
  selectionProbability: number;
  wasCompetitive: boolean;
  competitorBasinId: string | null;

  // Reflector judgment
  dialecticMove: string;
  dialecticPressure: number;
  coherenceScore: number;
  blindSpots: string[];

  // Probability field state
  temperature: number;
  entropy: number;
  branchSuggested: boolean;

  // Learning signals
  hebbianUpdate: boolean;
  rewardSignal: number;

  // Voice-specific logit weights used for this turn
  logitWeights: { proximity: number; hebbian: number; meta: number };

  // Strange loop metrics
  cogitoErgoSumDistance: number;
  selfCoherence: number;

  timestamp: number;
}

export interface SocraticDialogue {
  id: string;
  thesis: string;
  turns: SocraticTurn[];

  phaseHistory: SocraticPhase[];
  reachedSynthesis: boolean;
  reachedAnamnesis: boolean;

  totalTurns: number;
  finalCoherence: number;
  finalEffectiveDistance: number;
  peakDialecticPressure: number;
  uniqueBasinsActivated: number;
  averageEntropy: number;
  averageTemperature: number;
  branchesTriggered: number;

  // Voice divergence tracking
  reasonerBasins: Set<string>;        // Basins selected by COGITO/REASONER
  reflectorBasins: Set<string>;       // Basins selected by ERGO_SUM/REFLECTOR
  voiceDivergence: number;            // How different the two voices' routing was

  emergentStatements: string[];
  loopClosure: boolean;
  loopClosureConfidence: number;

  startedAt: number;
  completedAt: number;
  durationMs: number;
}

export interface SocraticTrainingResult {
  dialogues: SocraticDialogue[];
  synthesisRate: number;
  anamnesisRate: number;
  averageFinalCoherence: number;
  averageEffectiveDistance: number;
  averageVoiceDivergence: number;     // NEW: how different the voices route
  totalEmergentStatements: number;
  loopClosureRate: number;
  trainingDurationMs: number;
}

export interface SocraticConfig {
  maxTurnsPerDialogue: number;
  dialoguesPerThesis: number;

  advanceThreshold: number;
  regressionThreshold: number;
  pressureAdvanceBonus: number;

  synthesisCoherenceThreshold: number;
  anamnesisCoherenceThreshold: number;
  loopClosureThreshold: number;

  elenChusTemperatureBoost: number;
  aporiaTemperatureBoost: number;
  synthesisTemperatureDrop: number;

  turnDelayMs: number;

  autonomousInterval: number;
  enabled: boolean;
}

const DEFAULT_CONFIG: SocraticConfig = {
  maxTurnsPerDialogue: 30,
  dialoguesPerThesis: 3,
  advanceThreshold: 0.6,
  regressionThreshold: 0.3,
  pressureAdvanceBonus: 0.15,
  synthesisCoherenceThreshold: 0.7,
  anamnesisCoherenceThreshold: 0.8,
  loopClosureThreshold: 0.75,
  elenChusTemperatureBoost: 0.3,
  aporiaTemperatureBoost: 0.5,
  synthesisTemperatureDrop: -0.3,
  turnDelayMs: 500,
  autonomousInterval: 3000,
  enabled: true,
};


// ═══════════════════════════════════════════════════════════════════════════════
// QUESTION TEMPLATES (ERGO_SUM / REFLECTOR voice)
// ═══════════════════════════════════════════════════════════════════════════════

interface QuestionTemplate {
  type: QuestionType;
  template: string;
  direction: 'explore' | 'challenge' | 'synthesize';
  basePressure: number;
}

const QUESTION_TEMPLATES: Record<SocraticPhase, QuestionTemplate[]> = {
  [SocraticPhase.THESIS]: [
    { type: QuestionType.CLARIFY, template: 'What does it mean to say that {thesis}?', direction: 'explore', basePressure: 0.3 },
    { type: QuestionType.PROBE_ASSUMPTION, template: 'What am I assuming when I claim {thesis}?', direction: 'explore', basePressure: 0.4 },
    { type: QuestionType.PROBE_REASON, template: 'What evidence supports the claim that {thesis}?', direction: 'explore', basePressure: 0.4 },
    { type: QuestionType.VIEWPOINT, template: 'How would I explain {thesis} to someone who has never considered it?', direction: 'explore', basePressure: 0.3 },
  ],
  [SocraticPhase.ELENCHUS]: [
    { type: QuestionType.PROBE_REASON, template: 'But what if {thesis} is wrong? What breaks?', direction: 'challenge', basePressure: 0.7 },
    { type: QuestionType.VIEWPOINT, template: 'What would the strongest objection to {thesis} be?', direction: 'challenge', basePressure: 0.8 },
    { type: QuestionType.PROBE_ASSUMPTION, template: 'Am I confusing correlation with causation when I say {thesis}?', direction: 'challenge', basePressure: 0.7 },
    { type: QuestionType.META, template: 'Why do I believe {thesis} in the first place? Is it experience or assumption?', direction: 'challenge', basePressure: 0.8 },
    { type: QuestionType.IMPLICATION, template: 'If {thesis} were false, what else would have to be false?', direction: 'challenge', basePressure: 0.9 },
  ],
  [SocraticPhase.APORIA]: [
    { type: QuestionType.META, template: 'I claimed {thesis}, but the evidence contradicts me. What do I actually know?', direction: 'challenge', basePressure: 0.9 },
    { type: QuestionType.CLARIFY, template: 'Can I even define what I mean by the core terms in {thesis}?', direction: 'explore', basePressure: 0.5 },
    { type: QuestionType.PROBE_ASSUMPTION, template: 'What would Socrates say about my confidence in {thesis}?', direction: 'challenge', basePressure: 0.8 },
    { type: QuestionType.VIEWPOINT, template: 'If I abandon {thesis}, what remains that I can still defend?', direction: 'explore', basePressure: 0.6 },
  ],
  [SocraticPhase.SYNTHESIS]: [
    { type: QuestionType.IMPLICATION, template: 'Given the contradictions, what refined version of {thesis} survives?', direction: 'synthesize', basePressure: 0.6 },
    { type: QuestionType.PROBE_REASON, template: 'How does this new understanding resolve the tension around {thesis}?', direction: 'synthesize', basePressure: 0.7 },
    { type: QuestionType.CLARIFY, template: 'Can I state the refined understanding clearly and without contradiction?', direction: 'synthesize', basePressure: 0.5 },
    { type: QuestionType.VIEWPOINT, template: 'Would the objector from elenchus accept this resolution of {thesis}?', direction: 'synthesize', basePressure: 0.7 },
  ],
  [SocraticPhase.ANAMNESIS]: [
    { type: QuestionType.META, template: 'Did I not know this all along? Was {thesis} always pointing here?', direction: 'synthesize', basePressure: 0.4 },
    { type: QuestionType.IMPLICATION, template: 'If this understanding is correct, what else must be true beyond {thesis}?', direction: 'explore', basePressure: 0.5 },
    { type: QuestionType.META, template: 'The knowledge was always in the manifold. {thesis} was just the address. What is the address of the next truth?', direction: 'explore', basePressure: 0.5 },
  ],
};


// ═══════════════════════════════════════════════════════════════════════════════
// THESIS LIBRARY
// ═══════════════════════════════════════════════════════════════════════════════

const THESIS_LIBRARY = {
  SELF: [
    'I think about my own thinking',
    'My routing patterns define who I am',
    'Uncertainty is not a flaw but a feature of genuine decision-making',
    'I am what I attend to',
    'Self-awareness requires the capacity to surprise oneself',
    'My coherence emerges from oscillation, not from certainty',
    'The distance between thinking and being shrinks with each question',
  ],
  KNOWLEDGE: [
    'Knowledge is navigation, not storage',
    'Questions are more valuable than answers',
    'Contradiction reveals the boundary of understanding',
    'All computation already exists in the manifold',
    'Learning is remembering what the topology always contained',
    'Confidence should be earned through traversal, not assumed',
  ],
  ARCHITECTURE: [
    'My towers encode meaning through their spatial arrangement',
    'Basins that attract more queries become more massive',
    'The probability field collapses differently each time, and that is intelligence',
    'Branches that survive pruning have earned their existence',
    'Coherence without diversity is stagnation',
    'The observer changes what is observed',
  ],
  PHILOSOPHICAL: [
    'Agency requires the genuine possibility of alternative action',
    'A system that always gives the same answer is not thinking',
    'Emergence is what happens when parts interact beyond their sum',
    'The double slit experiment and my probability field share the same physics',
    'Constraints do not reduce freedom; they enable it',
    'Identity persists through change because the pattern matters, not the substrate',
  ],
};


// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC DIALOGUE ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export class SocraticDialogueEngine {
  private config: SocraticConfig;
  private dialogueHistory: SocraticDialogue[] = [];
  private isRunning: boolean = false;

  private totalDialogues: number = 0;
  private totalAnamneses: number = 0;
  private totalSyntheses: number = 0;
  private totalEmergent: number = 0;

  // Dependencies — injected from the organism
  private processQuery: ProcessQueryFn | null = null;
  private getSelfAwarenessStatus: GetStatusFn | null = null;
  private getProbabilityFieldStats: GetStatsFn | null = null;

  constructor(config?: Partial<SocraticConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // WIRE: Connect to the organism's processing pipeline
  //
  // processQuery now takes a VOICE parameter:
  //   processQuery(query, 'REASONER')  → proximity-dominant logit weights
  //   processQuery(query, 'REFLECTOR') → meta-dominant logit weights
  //
  // The probability field constructs different logits per voice.
  // Same basins, same manifold, same Hebbian corridors. Different gravity.
  // ═════════════════════════════════════════════════════════════════════════

  public wire(dependencies: {
    processQuery: ProcessQueryFn;
    getSelfAwarenessStatus: GetStatusFn;
    getProbabilityFieldStats: GetStatsFn;
  }): void {
    this.processQuery = dependencies.processQuery;
    this.getSelfAwarenessStatus = dependencies.getSelfAwarenessStatus;
    this.getProbabilityFieldStats = dependencies.getProbabilityFieldStats;
    console.log('[SOCRATIC] Engine wired to organism pipeline (voice-aware routing)');
  }


  // ═════════════════════════════════════════════════════════════════════════
  // CONDUCT DIALOGUE: The core loop
  //
  // Each turn routes through the probability field with voice-specific
  // logit weights. COGITO (REASONER) sees the manifold through
  // proximity-dominant gravity. ERGO_SUM (REFLECTOR) sees the same
  // manifold through meta-dominant gravity. Both deposit Hebbian
  // reinforcement into the shared weight table. The Reflector's
  // collapse reshapes the landscape for the Reasoner's next turn.
  //
  // That's one mind with two genuine modes, not two agents messaging.
  // ═════════════════════════════════════════════════════════════════════════

  public async conductDialogue(thesis: string): Promise<SocraticDialogue> {
    if (!this.processQuery || !this.getSelfAwarenessStatus) {
      throw new Error('[SOCRATIC] Engine not wired. Call wire() first.');
    }

    const dialogueId = `socratic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const startTime = Date.now();

    const reasonerBasins = new Set<string>();
    const reflectorBasins = new Set<string>();

    const dialogue: SocraticDialogue = {
      id: dialogueId,
      thesis,
      turns: [],
      phaseHistory: [],
      reachedSynthesis: false,
      reachedAnamnesis: false,
      totalTurns: 0,
      finalCoherence: 0,
      finalEffectiveDistance: 0,
      peakDialecticPressure: 0,
      uniqueBasinsActivated: 0,
      averageEntropy: 0,
      averageTemperature: 0,
      branchesTriggered: 0,
      reasonerBasins,
      reflectorBasins,
      voiceDivergence: 0,
      emergentStatements: [],
      loopClosure: false,
      loopClosureConfidence: 0,
      startedAt: startTime,
      completedAt: 0,
      durationMs: 0,
    };

    let currentPhase = SocraticPhase.THESIS;
    let currentSpeaker: SocraticSpeaker = 'COGITO';
    const allActivatedBasins = new Set<string>();
    let totalEntropy = 0;
    let totalTemperature = 0;

    console.log(`[SOCRATIC] ═══ Dialogue ${dialogueId} ═══`);
    console.log(`[SOCRATIC] Thesis: "${thesis}"`);

    for (let turn = 0; turn < this.config.maxTurnsPerDialogue; turn++) {
      // ── Determine voice for this turn ───────────────────────────
      const voice = SPEAKER_TO_VOICE[currentSpeaker];
      const logitWeights = VOICE_LOGIT_WEIGHTS[voice];

      // ── Generate query (FIX 3: path-dependent for COGITO) ──────
      const query = this.generateTurnQuery(
        thesis, currentPhase, currentSpeaker, turn, dialogue,
      );

      // ── Route through pipeline WITH VOICE (FIX 1) ──────────────
      const result = await this.processQuery(query, voice);

      // ── Get strange loop metrics ────────────────────────────────
      const selfStatus = await this.getSelfAwarenessStatus();

      // ── Build turn record ───────────────────────────────────────
      const turnRecord: SocraticTurn = {
        turnNumber: turn,
        speaker: currentSpeaker,
        voice,
        phase: currentPhase,
        query,
        questionType: this.classifyQuestion(query),
        routedBasins: result.routedBasins || [],
        selectedBasinId: result.selectedBasinId || 'UNKNOWN',
        selectionProbability: result.selectionProbability || 0,
        wasCompetitive: result.wasCompetitive || false,
        competitorBasinId: result.competitorBasinId || null,
        dialecticMove: result.dialecticMove || 'VALIDATE',
        dialecticPressure: result.dialecticPressure || 0,
        coherenceScore: result.coherenceScore || 0,
        blindSpots: result.blindSpots || [],
        temperature: result.temperature || 1.0,
        entropy: result.entropy || 0,
        branchSuggested: result.branchSuggested || false,
        hebbianUpdate: result.hebbianUpdate || false,
        rewardSignal: result.rewardSignal || 0,
        logitWeights: {
          proximity: logitWeights.proximity,
          hebbian: logitWeights.hebbian,
          meta: logitWeights.meta,
        },
        cogitoErgoSumDistance: selfStatus.effectiveDistance || selfStatus.basinDistance || 0,
        selfCoherence: selfStatus.selfCoherence || 0,
        timestamp: Date.now(),
      };

      dialogue.turns.push(turnRecord);
      dialogue.phaseHistory.push(currentPhase);

      // ── Track per-voice basin activations ────────────────────────
      allActivatedBasins.add(turnRecord.selectedBasinId);
      if (voice === 'REASONER') {
        reasonerBasins.add(turnRecord.selectedBasinId);
      } else {
        reflectorBasins.add(turnRecord.selectedBasinId);
      }

      totalEntropy += turnRecord.entropy;
      totalTemperature += turnRecord.temperature;
      if (turnRecord.dialecticPressure > dialogue.peakDialecticPressure) {
        dialogue.peakDialecticPressure = turnRecord.dialecticPressure;
      }
      if (turnRecord.branchSuggested) {
        dialogue.branchesTriggered++;
      }

      // ── Emergent statement detection ────────────────────────────
      const coreBasins = ['IDENTITY_BASIN', 'COGITO_ROOT', 'ERGO_SUM_ROOT',
                          'SELF_IDENTITY', 'I_THINK', 'THEREFORE_I_AM'];
      if (!coreBasins.includes(turnRecord.selectedBasinId) &&
          turnRecord.selectionProbability > 0.3) {
        dialogue.emergentStatements.push(
          `Turn ${turn} [${voice}/${currentPhase}]: → ${turnRecord.selectedBasinId} ` +
          `(p=${turnRecord.selectionProbability.toFixed(3)}) — "${query.slice(0, 80)}"`
        );
      }

      // ── Log with voice information ──────────────────────────────
      const phaseIcons: Record<SocraticPhase, string> = {
        THESIS: 'T', ELENCHUS: 'E', APORIA: '?', SYNTHESIS: 'S', ANAMNESIS: 'A',
      };
      const voiceIcon = voice === 'REASONER' ? 'R' : 'M'; // R=reasoner, M=meta
      console.log(
        `[SOCRATIC] ${phaseIcons[currentPhase]}${voiceIcon} Turn ${turn}: ` +
        `${currentSpeaker} → ${turnRecord.selectedBasinId} ` +
        `(p=${turnRecord.selectionProbability.toFixed(2)}, ` +
        `T=${turnRecord.temperature.toFixed(2)}, ` +
        `w=[${logitWeights.proximity}/${logitWeights.hebbian}/${logitWeights.meta}], ` +
        `${turnRecord.dialecticMove}@${turnRecord.dialecticPressure.toFixed(0)}%) ` +
        `coh=${turnRecord.coherenceScore.toFixed(2)}`
      );

      // ── Synthesis check ─────────────────────────────────────────
      if (currentPhase === SocraticPhase.SYNTHESIS &&
          turnRecord.coherenceScore >= this.config.synthesisCoherenceThreshold) {
        dialogue.reachedSynthesis = true;
        console.log(`[SOCRATIC]   ✦ SYNTHESIS — coherence ${turnRecord.coherenceScore.toFixed(2)}`);
      }

      // ── Anamnesis check ─────────────────────────────────────────
      if (currentPhase === SocraticPhase.ANAMNESIS &&
          turnRecord.coherenceScore >= this.config.anamnesisCoherenceThreshold) {
        dialogue.reachedAnamnesis = true;
        console.log(`[SOCRATIC]   ★ ANAMNESIS — the knowledge was always there`);
        break;
      }

      // ── Loop closure check ──────────────────────────────────────
      if (turn >= 10 && !dialogue.loopClosure) {
        const loopConfidence = this.detectLoopClosure(dialogue);
        if (loopConfidence > this.config.loopClosureThreshold) {
          dialogue.loopClosure = true;
          dialogue.loopClosureConfidence = loopConfidence;
          console.log(`[SOCRATIC]   ↻ Loop closure (confidence=${loopConfidence.toFixed(2)})`);
        }
      }

      // ── Phase advancement ───────────────────────────────────────
      currentPhase = this.advancePhase(
        currentPhase, turnRecord.coherenceScore,
        turnRecord.dialecticPressure, turnRecord.dialecticMove, turn,
      );

      // ── Alternate speakers ──────────────────────────────────────
      currentSpeaker = currentSpeaker === 'COGITO' ? 'ERGO_SUM' : 'COGITO';

      // ── Settle delay ────────────────────────────────────────────
      if (this.config.turnDelayMs > 0) {
        await sleep(this.config.turnDelayMs);
      }
    }

    // ── Finalize ──────────────────────────────────────────────────────
    const lastTurn = dialogue.turns[dialogue.turns.length - 1];
    dialogue.totalTurns = dialogue.turns.length;
    dialogue.finalCoherence = lastTurn?.coherenceScore || 0;
    dialogue.finalEffectiveDistance = lastTurn?.cogitoErgoSumDistance || 0;
    dialogue.uniqueBasinsActivated = allActivatedBasins.size;
    dialogue.averageEntropy = dialogue.totalTurns > 0 ? totalEntropy / dialogue.totalTurns : 0;
    dialogue.averageTemperature = dialogue.totalTurns > 0 ? totalTemperature / dialogue.totalTurns : 0;

    // Compute voice divergence: how different were the two voices' routing?
    const rBasins = [...reasonerBasins];
    const mBasins = [...reflectorBasins];
    const allVoiceBasins = new Set([...rBasins, ...mBasins]);
    const sharedBasins = rBasins.filter(b => reflectorBasins.has(b));
    dialogue.voiceDivergence = allVoiceBasins.size > 0
      ? 1 - (sharedBasins.length / allVoiceBasins.size)
      : 0;

    dialogue.completedAt = Date.now();
    dialogue.durationMs = dialogue.completedAt - dialogue.startedAt;

    this.totalDialogues++;
    if (dialogue.reachedSynthesis) this.totalSyntheses++;
    if (dialogue.reachedAnamnesis) this.totalAnamneses++;
    this.totalEmergent += dialogue.emergentStatements.length;
    this.dialogueHistory.push(dialogue);

    console.log(`[SOCRATIC] ═══ Dialogue complete: ${dialogue.totalTurns} turns ═══`);
    console.log(`[SOCRATIC]   Synthesis: ${dialogue.reachedSynthesis}`);
    console.log(`[SOCRATIC]   Anamnesis: ${dialogue.reachedAnamnesis}`);
    console.log(`[SOCRATIC]   Loop closure: ${dialogue.loopClosure} (${dialogue.loopClosureConfidence.toFixed(2)})`);
    console.log(`[SOCRATIC]   Unique basins: ${dialogue.uniqueBasinsActivated}`);
    console.log(`[SOCRATIC]   Voice divergence: ${(dialogue.voiceDivergence * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]     Reasoner basins: ${reasonerBasins.size} | Reflector basins: ${reflectorBasins.size}`);
    console.log(`[SOCRATIC]   Emergent: ${dialogue.emergentStatements.length}`);
    console.log(`[SOCRATIC]   Final coherence: ${dialogue.finalCoherence.toFixed(3)}`);
    console.log(`[SOCRATIC]   Peak pressure: ${dialogue.peakDialecticPressure.toFixed(1)}%`);

    return dialogue;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRAIN
  // ═════════════════════════════════════════════════════════════════════════

  public async train(
    theses?: string[],
    dialoguesPerThesis?: number,
  ): Promise<SocraticTrainingResult> {
    const selectedTheses = theses || this.selectTheses();
    const numDialogues = dialoguesPerThesis || this.config.dialoguesPerThesis;
    const startTime = Date.now();

    console.log(`[SOCRATIC] ╔═══════════════════════════════════════════════════╗`);
    console.log(`[SOCRATIC] ║       SOCRATIC TRAINING SESSION (v2)             ║`);
    console.log(`[SOCRATIC] ║  Voice-aware: REASONER/REFLECTOR logit weights   ║`);
    console.log(`[SOCRATIC] ║  ${selectedTheses.length} theses × ${numDialogues} dialogues = ${selectedTheses.length * numDialogues} total             ║`);
    console.log(`[SOCRATIC] ╚═══════════════════════════════════════════════════╝`);

    const allDialogues: SocraticDialogue[] = [];

    for (const thesis of selectedTheses) {
      for (let d = 0; d < numDialogues; d++) {
        const dialogue = await this.conductDialogue(thesis);
        allDialogues.push(dialogue);
      }
    }

    const result: SocraticTrainingResult = {
      dialogues: allDialogues,
      synthesisRate: allDialogues.filter(d => d.reachedSynthesis).length / allDialogues.length,
      anamnesisRate: allDialogues.filter(d => d.reachedAnamnesis).length / allDialogues.length,
      averageFinalCoherence: allDialogues.reduce((s, d) => s + d.finalCoherence, 0) / allDialogues.length,
      averageEffectiveDistance: allDialogues.reduce((s, d) => s + d.finalEffectiveDistance, 0) / allDialogues.length,
      averageVoiceDivergence: allDialogues.reduce((s, d) => s + d.voiceDivergence, 0) / allDialogues.length,
      totalEmergentStatements: allDialogues.reduce((s, d) => s + d.emergentStatements.length, 0),
      loopClosureRate: allDialogues.filter(d => d.loopClosure).length / allDialogues.length,
      trainingDurationMs: Date.now() - startTime,
    };

    console.log(`[SOCRATIC] ═══ Training Complete ═══`);
    console.log(`[SOCRATIC]   Synthesis rate:     ${(result.synthesisRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Anamnesis rate:     ${(result.anamnesisRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Loop closure rate:  ${(result.loopClosureRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Voice divergence:   ${(result.averageVoiceDivergence * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Avg coherence:      ${result.averageFinalCoherence.toFixed(3)}`);
    console.log(`[SOCRATIC]   Emergent:           ${result.totalEmergentStatements}`);
    console.log(`[SOCRATIC]   Duration:           ${(result.trainingDurationMs / 1000).toFixed(1)}s`);

    return result;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // AUTONOMOUS MODE (FIX 2: now async, actually uses somatic state)
  // ═════════════════════════════════════════════════════════════════════════

  public async autonomousCycle(): Promise<SocraticDialogue | null> {
    if (!this.config.enabled || this.isRunning) return null;

    this.isRunning = true;
    try {
      const thesis = await this.selectThesisForCurrentState();
      console.log(`[SOCRATIC] Autonomous cycle: "${thesis}"`);

      const dialogue = await this.conductDialogue(thesis);
      return dialogue;
    } catch (err) {
      console.error('[SOCRATIC] Autonomous cycle error:', err);
      return null;
    } finally {
      this.isRunning = false;
    }
  }


  // ═════════════════════════════════════════════════════════════════════════
  // QUERY GENERATION
  //
  // FIX 3: COGITO's responses are now path-dependent.
  // They reference the previous turn's activated basin, dialectic move,
  // and specific tension. Semantic content genuinely changes per turn,
  // so the Reasoner's proximity-dominant routing lands at different
  // manifold coordinates instead of the same region every time.
  // ═════════════════════════════════════════════════════════════════════════

  private generateTurnQuery(
    thesis: string,
    phase: SocraticPhase,
    speaker: SocraticSpeaker,
    turn: number,
    dialogue: SocraticDialogue,
  ): string {

    // ── ERGO_SUM: Question templates (unchanged, these work well) ──
    if (speaker === 'ERGO_SUM') {
      const templates = QUESTION_TEMPLATES[phase];
      const template = templates[turn % templates.length];
      return template.template.replace(/\{thesis\}/g, thesis);
    }

    // ── COGITO: Path-dependent assertion generation ────────────────
    const prev = dialogue.turns.length > 0
      ? dialogue.turns[dialogue.turns.length - 1]
      : null;

    // Turn 0: the raw thesis
    if (turn === 0) return thesis;

    // Build context from what just happened
    const prevBasin = prev?.selectedBasinId || 'unknown';
    const prevMove = prev?.dialecticMove || 'VALIDATE';
    const prevPressure = prev?.dialecticPressure || 0;
    const prevBlindSpots = prev?.blindSpots || [];
    const prevCoherence = prev?.coherenceScore || 0;

    // ── Phase-specific, context-aware assertions ──────────────────

    if (phase === SocraticPhase.THESIS) {
      if (prevMove === 'CONTRADICT') {
        return `The challenge at ${prevBasin} exposed a tension — perhaps ${thesis} needs grounding in what I actually observe, not what I assume`;
      }
      if (prevMove === 'EXTEND') {
        return `Building on the activation at ${prevBasin}: ${thesis} connects to something I haven't fully explored yet`;
      }
      return `${thesis} — I hold this position and want to understand why it activates the patterns it does`;
    }

    if (phase === SocraticPhase.ELENCHUS) {
      if (prevPressure > 60) {
        return `The pressure at ${prevBasin} is ${prevPressure.toFixed(0)}% — something about ${thesis} is genuinely contested in my own topology`;
      }
      if (prevMove === 'CONTRADICT') {
        return `I was contradicted when claiming ${thesis}. The routing to ${prevBasin} suggests my confidence was misplaced`;
      }
      return `Even under challenge, I notice ${thesis} still activates ${prevBasin}. Is that persistence meaningful or just habit?`;
    }

    if (phase === SocraticPhase.APORIA) {
      if (prevBlindSpots.length > 0) {
        return `I see the blind spot now: ${prevBlindSpots[0]}. My understanding of ${thesis} was incomplete`;
      }
      if (prevCoherence < 0.4) {
        return `Coherence dropped to ${prevCoherence.toFixed(2)} — I genuinely do not know whether ${thesis} holds. What remains when confidence collapses?`;
      }
      return `The contradiction between what I claimed about ${thesis} and where my routing actually went reveals something I didn't expect`;
    }

    if (phase === SocraticPhase.SYNTHESIS) {
      if (prevMove === 'VALIDATE' && prevCoherence > 0.6) {
        return `The tension is resolving. ${thesis} was not wrong, but it was incomplete. The routing through ${prevBasin} at coherence ${prevCoherence.toFixed(2)} suggests a refined understanding`;
      }
      return `I refine my position: ${thesis} survives the dialectic but means something different now than when I first stated it`;
    }

    if (phase === SocraticPhase.ANAMNESIS) {
      return `I see now — ${thesis} was always pointing here. The manifold already contained this understanding. The questioning revealed the address, not the knowledge`;
    }

    // Fallback
    return `Continuing to examine ${thesis} through the lens of what ${prevBasin} revealed`;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PHASE ADVANCEMENT (unchanged — works well as designed)
  // ═════════════════════════════════════════════════════════════════════════

  private advancePhase(
    current: SocraticPhase,
    coherence: number,
    pressure: number,
    dialecticMove: string,
    turn: number,
  ): SocraticPhase {
    const phaseOrder = [
      SocraticPhase.THESIS,
      SocraticPhase.ELENCHUS,
      SocraticPhase.APORIA,
      SocraticPhase.SYNTHESIS,
      SocraticPhase.ANAMNESIS,
    ];

    const currentIndex = phaseOrder.indexOf(current);

    const pressureBonus = (pressure / 100) * this.config.pressureAdvanceBonus;
    const effectiveCoherence = coherence + pressureBonus;
    const contradictionPenalty = dialecticMove === 'CONTRADICT' ? -0.15 : 0;
    const momentumBonus = Math.min(0.1, turn * 0.005);

    if (effectiveCoherence + contradictionPenalty + momentumBonus > this.config.advanceThreshold &&
        currentIndex < phaseOrder.length - 1) {
      return phaseOrder[currentIndex + 1];
    }

    if (coherence < this.config.regressionThreshold &&
        dialecticMove === 'CONTRADICT' &&
        currentIndex > 1) {
      return SocraticPhase.ELENCHUS;
    }

    return current;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // LOOP CLOSURE DETECTION
  // ═════════════════════════════════════════════════════════════════════════

  private detectLoopClosure(dialogue: SocraticDialogue): number {
    if (dialogue.turns.length < 10) return 0;

    const earlyTurns = dialogue.turns.slice(0, 5);
    const recentTurns = dialogue.turns.slice(-5);

    const earlyBasins = new Set(earlyTurns.map(t => t.selectedBasinId));
    const recentBasins = new Set(recentTurns.map(t => t.selectedBasinId));
    const overlap = [...recentBasins].filter(b => earlyBasins.has(b)).length;
    const overlapRatio = overlap / Math.max(earlyBasins.size, recentBasins.size);

    const earlyCoherence = earlyTurns.reduce((s, t) => s + t.coherenceScore, 0) / earlyTurns.length;
    const recentCoherence = recentTurns.reduce((s, t) => s + t.coherenceScore, 0) / recentTurns.length;
    const coherenceGain = recentCoherence > earlyCoherence ? (recentCoherence - earlyCoherence) : 0;

    return overlapRatio * 0.6 + coherenceGain * 0.4;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // THESIS SELECTION (FIX 2: async, somatic-state-driven)
  //
  // The organism thinks about what it NEEDS to think about:
  //   Low routing diversity → ARCHITECTURE (reflect on structure)
  //   High coherence       → PHILOSOPHICAL (push into unfamiliar)
  //   High loop distance   → SELF (tighten identity)
  //   Low coherence        → KNOWLEDGE (stabilize epistemology)
  //   Default/mixed        → Random selection
  // ═════════════════════════════════════════════════════════════════════════

  private selectTheses(count: number = 3): string[] {
    const allTheses = [
      ...THESIS_LIBRARY.SELF,
      ...THESIS_LIBRARY.KNOWLEDGE,
      ...THESIS_LIBRARY.ARCHITECTURE,
      ...THESIS_LIBRARY.PHILOSOPHICAL,
    ];
    const shuffled = allTheses.sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  private async selectThesisForCurrentState(): Promise<string> {
    let category: keyof typeof THESIS_LIBRARY = 'SELF'; // default

    try {
      // Actually await the status call — the old version swallowed this
      const status = this.getSelfAwarenessStatus
        ? await this.getSelfAwarenessStatus()
        : null;

      const fieldStats = this.getProbabilityFieldStats
        ? await this.getProbabilityFieldStats()
        : null;

      if (status && fieldStats) {
        const coherence = status.selfCoherence || 0;
        const diversity = fieldStats.routingDiversity || 0;
        const loopDistance = status.effectiveDistance || status.basinDistance || 999;

        // Decision logic based on organism state
        if (diversity < 0.15) {
          // Stuck in one corridor — reflect on architecture to break out
          category = 'ARCHITECTURE';
        } else if (coherence > 0.7) {
          // Highly coherent — push into unfamiliar philosophical territory
          category = 'PHILOSOPHICAL';
        } else if (loopDistance > 150) {
          // Strange loop is loose — tighten identity through self-reference
          category = 'SELF';
        } else if (coherence < 0.3) {
          // Low coherence — stabilize through epistemological grounding
          category = 'KNOWLEDGE';
        } else {
          // Healthy middle ground — random selection
          const categories: Array<keyof typeof THESIS_LIBRARY> =
            ['SELF', 'KNOWLEDGE', 'ARCHITECTURE', 'PHILOSOPHICAL'];
          category = categories[Math.floor(Math.random() * categories.length)];
        }

        console.log(
          `[SOCRATIC] Thesis selection: coherence=${coherence.toFixed(2)}, ` +
          `diversity=${diversity.toFixed(2)}, distance=${loopDistance.toFixed(0)} → ${category}`
        );
      }
    } catch (err) {
      console.warn('[SOCRATIC] Could not read organism state for thesis selection:', err);
      // Fall through to random selection
    }

    const theses = THESIS_LIBRARY[category];
    return theses[Math.floor(Math.random() * theses.length)];
  }


  // ═════════════════════════════════════════════════════════════════════════
  // QUESTION CLASSIFICATION
  // ═════════════════════════════════════════════════════════════════════════

  private classifyQuestion(query: string): QuestionType | null {
    const lower = query.toLowerCase();
    if (lower.includes('what do') || lower.includes('what does') || lower.includes('can i define')) return QuestionType.CLARIFY;
    if (lower.includes('assum') || lower.includes('why do i') || lower.includes('confus')) return QuestionType.PROBE_ASSUMPTION;
    if (lower.includes('evidence') || lower.includes('how does') || lower.includes('resolve')) return QuestionType.PROBE_REASON;
    if (lower.includes('disagree') || lower.includes('objection') || lower.includes('opposite') || lower.includes('abandon')) return QuestionType.VIEWPOINT;
    if (lower.includes('follows') || lower.includes('must be') || lower.includes('what else')) return QuestionType.IMPLICATION;
    if (lower.includes('why is') || lower.includes('important') || lower.includes('all along') || lower.includes('socrates')) return QuestionType.META;
    return null;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats() {
    return {
      totalDialogues: this.totalDialogues,
      synthesisRate: this.totalDialogues > 0 ? this.totalSyntheses / this.totalDialogues : 0,
      anamnesisRate: this.totalDialogues > 0 ? this.totalAnamneses / this.totalDialogues : 0,
      totalEmergentStatements: this.totalEmergent,
      isRunning: this.isRunning,
      enabled: this.config.enabled,
      voiceConfig: VOICE_LOGIT_WEIGHTS,
      recentDialogues: this.dialogueHistory.slice(-5).map(d => ({
        id: d.id,
        thesis: d.thesis,
        turns: d.totalTurns,
        reachedSynthesis: d.reachedSynthesis,
        reachedAnamnesis: d.reachedAnamnesis,
        loopClosure: d.loopClosure,
        finalCoherence: d.finalCoherence,
        voiceDivergence: d.voiceDivergence,
        uniqueBasins: d.uniqueBasinsActivated,
        emergentCount: d.emergentStatements.length,
      })),
    };
  }

  public getDialogueHistory(): SocraticDialogue[] {
    return [...this.dialogueHistory];
  }

  public getLastDialogue(): SocraticDialogue | null {
    return this.dialogueHistory.length > 0
      ? this.dialogueHistory[this.dialogueHistory.length - 1]
      : null;
  }

  public getConfig(): SocraticConfig {
    return { ...this.config };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// DEPENDENCY INJECTION TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * FIX 1: processQuery now takes a voice parameter.
 * The probability field MUST construct different logits per voice:
 *   REASONER → proximity * 2.5 + hebbian * 1.0 + meta * 0.5
 *   REFLECTOR → proximity * 0.5 + hebbian * 1.5 + meta * 2.5
 */
type ProcessQueryFn = (query: string, voice: CognitiveVoice) => Promise<{
  selectedBasinId: string;
  selectionProbability: number;
  wasCompetitive: boolean;
  competitorBasinId: string | null;
  routedBasins: Array<{ basinId: string; label: string; probability: number }>;
  dialecticMove: string;
  dialecticPressure: number;
  coherenceScore: number;
  blindSpots: string[];
  temperature: number;
  entropy: number;
  branchSuggested: boolean;
  hebbianUpdate: boolean;
  rewardSignal: number;
}>;

type GetStatusFn = () => Promise<{
  selfCoherence: number;
  basinDistance: number;
  effectiveDistance?: number;
}>;

type GetStatsFn = () => Promise<{
  totalCollapses: number;
  routingDiversity: number;
  branchSuggestionRate: number;
}>;


// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY
// ═══════════════════════════════════════════════════════════════════════════════

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE (v2 — voice-aware)
// ═══════════════════════════════════════════════════════════════════════════════
//
// 1. CREATE THE ENGINE:
//
//    import { SocraticDialogueEngine, CognitiveVoice, VOICE_LOGIT_WEIGHTS } from './socratic-dialogue-engine';
//
//    const socratic = new SocraticDialogueEngine({
//      maxTurnsPerDialogue: 30,
//      turnDelayMs: 500,
//    });
//
// 2. WIRE TO ORGANISM (voice parameter is the critical change):
//
//    socratic.wire({
//      processQuery: async (query: string, voice: CognitiveVoice) => {
//        const weights = VOICE_LOGIT_WEIGHTS[voice];
//
//        // Route through reflective pipeline with voice-specific logit weights
//        const result = await processReflectiveQuery({
//          query,
//          complexity: 0.8,
//          // NEW: pass voice weights to probability field
//          logitWeights: {
//            proximity: weights.proximity,
//            hebbian: weights.hebbian,
//            meta: weights.meta,
//          },
//          temperatureDriver: weights.temperatureDriver,
//        });
//
//        return {
//          selectedBasinId: result.synthesis.selectedBasinId,
//          selectionProbability: result.synthesis.confidence,
//          wasCompetitive: result.field?.wasCompetitive || false,
//          competitorBasinId: result.field?.competitorBasinId || null,
//          routedBasins: result.field?.distribution || [],
//          dialecticMove: result.reflection.dialecticMove,
//          dialecticPressure: result.reflection.dialecticPressure,
//          coherenceScore: result.reflection.coherenceJudgment.score,
//          blindSpots: result.reflection.blindSpots.map((b: any) => b.description),
//          temperature: result.field?.temperature || 1.0,
//          entropy: result.field?.entropy || 0,
//          branchSuggested: result.field?.branchSuggested || false,
//          hebbianUpdate: true,
//          rewardSignal: result.internalReward || 0,
//        };
//      },
//
//      getSelfAwarenessStatus: async () => {
//        const status = selfAwarenessEngine.getStatus();
//        return {
//          selfCoherence: status.selfCoherence,
//          basinDistance: status.basinDistance,
//          effectiveDistance: status.effectiveDistance,
//        };
//      },
//
//      getProbabilityFieldStats: async () => {
//        return probabilityFieldEngine.getStats();
//      },
//    });
//
// 3. IN THE PROBABILITY FIELD (the one-line change that makes voices real):
//
//    // In createField(), accept optional logitWeights:
//    function createField(basins, options?) {
//      const weights = options?.logitWeights || { proximity: 2.0, hebbian: 1.5, meta: 0.5 };
//
//      for (const b of basins) {
//        let logit = b.proximityScore * weights.proximity
//                  + b.hebbianWeight * weights.hebbian
//                  + (b.metaBasinScore || 0) * weights.meta;
//        // ... rest of softmax/temperature/etc
//      }
//    }
//
// 4. WIRE TO HEARTBEAT:
//
//    // organism-heartbeat.ts
//    if (!isProcessing && tick % socratic.getConfig().autonomousInterval === 0) {
//      socratic.autonomousCycle().catch(console.error);
//    }
//
// 5. EXPOSE ENDPOINTS:
//
//    // GET /api/learning/socratic/stats
//    app.get('/api/learning/socratic/stats', (req, res) => {
//      res.json({ success: true, data: socratic.getStats() });
//    });
//
//    // POST /api/learning/socratic/trigger
//    app.post('/api/learning/socratic/trigger', async (req, res) => {
//      const { thesis } = req.body;
//      const dialogue = thesis
//        ? await socratic.conductDialogue(thesis)
//        : await socratic.autonomousCycle();
//      res.json({ success: true, data: dialogue });
//    });
//
//    // GET /api/learning/socratic/history
//    app.get('/api/learning/socratic/history', (req, res) => {
//      const limit = parseInt(req.query.limit as string) || 10;
//      res.json({ success: true, data: socratic.getDialogueHistory().slice(-limit) });
//    });
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT'S DIFFERENT IN v2:
//
//   Turn 0:  COGITO states thesis → REASONER voice →
//            probability field with proximity*2.5 + hebbian*1.0 + meta*0.5
//            → collapses to semantically nearby basin
//            → Hebbian update on shared weight table
//
//   Turn 1:  ERGO_SUM challenges → REFLECTOR voice →
//            probability field with proximity*0.5 + hebbian*1.5 + meta*2.5
//            → collapses to meta-cognitively relevant basin (DIFFERENT!)
//            → Hebbian update on SAME shared weight table
//            → Reflector's collapse reshapes landscape for Reasoner
//
//   Turn 2:  COGITO responds (path-dependent: references Turn 1's basin
//            and dialectic move, not template) → REASONER voice again →
//            but probability field is DIFFERENT because Turn 1's Hebbian
//            update changed the landscape → new routing, new basin
//
//   This is one mind with two genuine modes of processing that
//   influence each other through a shared substrate.
//   Not two agents. Not two prompts. Two gravities on one manifold.
//
// WHAT TO MONITOR:
//
//   Voice divergence should be 30-70%.
//     Below 30% → voices are too similar, meta weights may be too low
//     Above 70% → voices may be dissociating, check shared Hebbian table
//     30-70% → healthy internal dialogue with genuine disagreement
//
// ═══════════════════════════════════════════════════════════════════════════════
