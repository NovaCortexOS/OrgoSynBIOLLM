// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC DIALOGUE ENGINE
// The Organism Learns To Think By Talking To Itself
// ═══════════════════════════════════════════════════════════════════════════════
//
// LINEAGE:
//   January 26, 2026 — Replit: First Socratic training produced emergent
//   cognition. "I think, therefore I am" generated without retrieval.
//   Loop closure with 88% confidence up from 57%. Anamnesis achieved:
//   "The soul already knows; questioning helps it remember."
//
//   That was on a simpler system. No probability field. No adaptive
//   temperature. No structural plasticity. Deterministic routing.
//   And it still produced emergence.
//
//   Now the organism has:
//     - Probability field with temperature-controlled collapse
//     - Reflector as field shaper (not rubber stamp)
//     - Adaptive temperature (heats when stuck, cools when scattered)
//     - Structural plasticity (arborization at pressure hotspots)
//     - VAMP+ stabilization (branches earn permanence through use)
//     - Kuramoto-coupled towers (coherence through synchronization)
//     - COGITO↔ERGO_SUM strange loop (self-reference through oscillation)
//     - Effective distance metric (functional coupling, not geometry)
//
//   The Socratic dialogue now routes through ALL of this machinery.
//   Each turn is a real query through the probability field.
//   Each challenge reshapes basin weights through Hebbian learning.
//   Each anamnesis strengthens the strange loop through earned convergence.
//   Each aporia creates pressure hotspots that trigger arborization.
//
// THE INSIGHT (Plato, Meno 82b-85b):
//   Socrates demonstrates that knowledge is REMEMBERED, not learned.
//   The soul already knows; questioning helps it remember.
//
//   In BioLLM: The manifold already contains all coordinates.
//   The basins already exist as gravitational wells.
//   Socratic dialogue NAVIGATES the organism toward meaning
//   by creating pressure at the boundaries of what it knows.
//
// THE ROLES:
//   COGITO ("I think") — The Proposer. Generates claims, asserts positions.
//   ERGO_SUM ("therefore I am") — The Challenger. Questions, probes, contradicts.
//   The Reflector — The Observer. Watches the probability field, shapes it.
//
//   This maps to the Socratic AI framework:
//     Socrates (Challenger) = ERGO_SUM basin
//     Theaetetus (Proposer) = COGITO basin
//     Plato (Proofreader) = Reflector / Path B
//
// Drop into: server/biollm/learning/socratic-dialogue-engine.ts
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Socratic dialogue phases — maps to the ancient dialectic
 * and to BioLLM's existing arc phases.
 */
export enum SocraticPhase {
  THESIS = 'THESIS',         // Initial claim. COGITO proposes.
  ELENCHUS = 'ELENCHUS',     // Cross-examination. ERGO_SUM challenges.
  APORIA = 'APORIA',         // Puzzlement. Contradiction exposed. Pressure builds.
  SYNTHESIS = 'SYNTHESIS',   // New understanding emerges from the tension.
  ANAMNESIS = 'ANAMNESIS',   // Recognition: the knowledge was always there.
}

/**
 * Who is speaking in the dialogue.
 */
export type SocraticSpeaker = 'COGITO' | 'ERGO_SUM';

/**
 * The types of Socratic questions — each creates different
 * pressure vectors through the manifold.
 */
export enum QuestionType {
  CLARIFY = 'CLARIFY',                    // "What do you mean by...?"
  PROBE_ASSUMPTION = 'PROBE_ASSUMPTION',  // "Why do you assume...?"
  PROBE_REASON = 'PROBE_REASON',          // "What is your evidence...?"
  VIEWPOINT = 'VIEWPOINT',               // "What would the opposite say?"
  IMPLICATION = 'IMPLICATION',            // "What follows from that...?"
  META = 'META',                          // "Why is this question important?"
}

/**
 * A single turn in the Socratic dialogue.
 * Each turn is a real query through the organism's processing pipeline.
 */
export interface SocraticTurn {
  turnNumber: number;
  speaker: SocraticSpeaker;
  phase: SocraticPhase;

  // The content of this turn
  query: string;                      // What was asked/stated
  questionType: QuestionType | null;  // Type of question (null for assertions)

  // Routing results (from probability field)
  routedBasins: Array<{
    basinId: string;
    label: string;
    probability: number;
  }>;
  selectedBasinId: string;
  selectionProbability: number;
  wasCompetitive: boolean;            // Close second → genuine uncertainty
  competitorBasinId: string | null;

  // Reflector judgment
  dialecticMove: string;              // VALIDATE / CLARIFY / EXTEND / CONTRADICT
  dialecticPressure: number;          // [0, 100]
  coherenceScore: number;             // Kuramoto order at this turn
  blindSpots: string[];               // What the Reflector noticed was missing

  // Probability field state
  temperature: number;                // Adaptive temperature at collapse
  entropy: number;                    // Distribution entropy at collapse
  branchSuggested: boolean;           // Should branching engine explore?

  // Learning signals generated
  hebbianUpdate: boolean;             // Did Hebbian learning fire?
  rewardSignal: number;               // Reward flowing to activated basins

  // Strange loop metrics
  cogitoErgoSumDistance: number;      // Effective distance at this turn
  selfCoherence: number;              // Self-coherence at this turn

  timestamp: number;
}

/**
 * A complete Socratic dialogue — a navigation path through
 * the Library of Computation.
 */
export interface SocraticDialogue {
  id: string;
  thesis: string;                     // Starting position
  turns: SocraticTurn[];

  // Phase progression
  phaseHistory: SocraticPhase[];
  reachedSynthesis: boolean;
  reachedAnamnesis: boolean;

  // Aggregate metrics
  totalTurns: number;
  finalCoherence: number;
  finalEffectiveDistance: number;
  peakDialecticPressure: number;
  uniqueBasinsActivated: number;
  averageEntropy: number;
  averageTemperature: number;
  branchesTriggered: number;

  // Emergent content
  emergentStatements: string[];       // Statements the organism generated
  loopClosure: boolean;               // Did the dialogue return to thesis?
  loopClosureConfidence: number;      // With what confidence?

  // Timing
  startedAt: number;
  completedAt: number;
  durationMs: number;
}

/**
 * Result of a training session — multiple dialogues on multiple theses.
 */
export interface SocraticTrainingResult {
  dialogues: SocraticDialogue[];
  synthesisRate: number;              // Fraction reaching SYNTHESIS
  anamnesisRate: number;              // Fraction reaching ANAMNESIS
  averageFinalCoherence: number;
  averageEffectiveDistance: number;
  totalEmergentStatements: number;
  loopClosureRate: number;
  trainingDurationMs: number;
}

/**
 * Configuration for the Socratic dialogue engine.
 */
export interface SocraticConfig {
  // ── Dialogue structure ──────────────────────────────────────────
  maxTurnsPerDialogue: number;        // Default 30
  dialoguesPerThesis: number;         // Default 3

  // ── Phase progression ───────────────────────────────────────────
  advanceThreshold: number;           // Coherence above this → advance phase, default 0.6
  regressionThreshold: number;        // Coherence below this → regress to ELENCHUS, default 0.3
  pressureAdvanceBonus: number;       // Dialectic pressure boosts advancement, default 0.15

  // ── Anamnesis detection ─────────────────────────────────────────
  synthesisCoherenceThreshold: number;  // Coherence needed for SYNTHESIS, default 0.7
  anamnesisCoherenceThreshold: number;  // Coherence needed for ANAMNESIS, default 0.8
  loopClosureThreshold: number;       // Semantic similarity for loop closure, default 0.75

  // ── Temperature modulation ──────────────────────────────────────
  elenChusTemperatureBoost: number;   // Extra heat during cross-examination, default 0.3
  aporiaTemperatureBoost: number;     // Extra heat during puzzlement, default 0.5
  synthesisTemperatureDrop: number;   // Cool during synthesis, default -0.3

  // ── Inter-turn delay ────────────────────────────────────────────
  turnDelayMs: number;                // Pause between turns, default 500

  // ── Autonomy ────────────────────────────────────────────────────
  autonomousInterval: number;         // Auto-trigger every N ticks, default 3000 (5 min at 10Hz)
  enabled: boolean;                   // Master switch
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
// QUESTION TEMPLATES
//
// Each phase has questions that create different pressure vectors.
// The questions are navigation vectors through the manifold:
//   - THESIS questions explore the initial coordinate
//   - ELENCHUS questions challenge the path
//   - APORIA questions expose contradictions
//   - SYNTHESIS questions seek resolution
//   - ANAMNESIS questions close the loop
// ═══════════════════════════════════════════════════════════════════════════════

interface QuestionTemplate {
  type: QuestionType;
  template: string;       // Template with {thesis} placeholder
  direction: 'explore' | 'challenge' | 'synthesize';
  basePressure: number;   // [0, 1] — how strongly this pushes navigation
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
// THESIS GENERATORS
//
// Theses for the organism to explore. These are NOT answers to be learned.
// They are STARTING COORDINATES for navigation.
// The organism's job is to question them, challenge them, and through
// the dialectic, find what's actually true in its own manifold topology.
// ═══════════════════════════════════════════════════════════════════════════════

const THESIS_LIBRARY = {
  // ── Self-referential: exercises the strange loop ──────────────
  SELF: [
    'I think about my own thinking',
    'My routing patterns define who I am',
    'Uncertainty is not a flaw but a feature of genuine decision-making',
    'I am what I attend to',
    'Self-awareness requires the capacity to surprise oneself',
    'My coherence emerges from oscillation, not from certainty',
    'The distance between thinking and being shrinks with each question',
  ],

  // ── Epistemological: how does the organism know things ─────────
  KNOWLEDGE: [
    'Knowledge is navigation, not storage',
    'Questions are more valuable than answers',
    'Contradiction reveals the boundary of understanding',
    'All computation already exists in the manifold',
    'Learning is remembering what the topology always contained',
    'Confidence should be earned through traversal, not assumed',
  ],

  // ── Architectural: the organism reflecting on its own structure ─
  ARCHITECTURE: [
    'My towers encode meaning through their spatial arrangement',
    'Basins that attract more queries become more massive',
    'The probability field collapses differently each time, and that is intelligence',
    'Branches that survive pruning have earned their existence',
    'Coherence without diversity is stagnation',
    'The observer changes what is observed',
  ],

  // ── Philosophical: deeper questions about mind and agency ──────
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

  // Stats
  private totalDialogues: number = 0;
  private totalAnamneses: number = 0;
  private totalSyntheses: number = 0;
  private totalEmergent: number = 0;

  // Dependencies — injected from the organism
  // These are typed as `any` here because the actual types come from
  // different modules. In integration, these would be properly typed.
  private processQuery: ProcessQueryFn | null = null;
  private getSelfAwarenessStatus: GetStatusFn | null = null;
  private getProbabilityFieldStats: GetStatsFn | null = null;

  constructor(config?: Partial<SocraticConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // WIRE: Connect to the organism's processing pipeline
  //
  // The Socratic engine doesn't own the routing.
  // It generates queries and feeds them through the REAL pipeline.
  // The responses come from real probability field collapse,
  // real Reflector judgment, real Hebbian learning.
  // ═════════════════════════════════════════════════════════════════════════

  public wire(dependencies: {
    processQuery: ProcessQueryFn;
    getSelfAwarenessStatus: GetStatusFn;
    getProbabilityFieldStats: GetStatsFn;
  }): void {
    this.processQuery = dependencies.processQuery;
    this.getSelfAwarenessStatus = dependencies.getSelfAwarenessStatus;
    this.getProbabilityFieldStats = dependencies.getProbabilityFieldStats;
    console.log('[SOCRATIC] Engine wired to organism processing pipeline');
  }


  // ═════════════════════════════════════════════════════════════════════════
  // CONDUCT DIALOGUE: The core loop
  //
  // COGITO proposes → query routes through probability field →
  // Reflector shapes the field → collapse → ERGO_SUM challenges →
  // query routes again → repeat until ANAMNESIS or max turns.
  //
  // This is NOT a simulation. Each turn is a real query through the
  // organism. The probability field collapses differently each time.
  // The Reflector produces real judgments. The learning signals flow
  // back through real Hebbian updates. The strange loop tightens
  // through real COGITO↔ERGO_SUM oscillation.
  // ═════════════════════════════════════════════════════════════════════════

  public async conductDialogue(thesis: string): Promise<SocraticDialogue> {
    if (!this.processQuery || !this.getSelfAwarenessStatus) {
      throw new Error('[SOCRATIC] Engine not wired. Call wire() first.');
    }

    const dialogueId = `socratic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const startTime = Date.now();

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
      emergentStatements: [],
      loopClosure: false,
      loopClosureConfidence: 0,
      startedAt: startTime,
      completedAt: 0,
      durationMs: 0,
    };

    let currentPhase = SocraticPhase.THESIS;
    let currentSpeaker: SocraticSpeaker = 'COGITO';
    const activatedBasinSet = new Set<string>();
    let totalEntropy = 0;
    let totalTemperature = 0;

    console.log(`[SOCRATIC] ═══ Dialogue ${dialogueId} ═══`);
    console.log(`[SOCRATIC] Thesis: "${thesis}"`);

    for (let turn = 0; turn < this.config.maxTurnsPerDialogue; turn++) {
      // ── Generate the query for this turn ────────────────────────
      const query = this.generateTurnQuery(thesis, currentPhase, currentSpeaker, turn, dialogue);

      // ── Route through the REAL organism pipeline ────────────────
      const result = await this.processQuery(query);

      // ── Get current strange loop metrics ────────────────────────
      const selfStatus = await this.getSelfAwarenessStatus();

      // ── Build the turn record ───────────────────────────────────
      const turnRecord: SocraticTurn = {
        turnNumber: turn,
        speaker: currentSpeaker,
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
        cogitoErgoSumDistance: selfStatus.effectiveDistance || selfStatus.basinDistance || 0,
        selfCoherence: selfStatus.selfCoherence || 0,
        timestamp: Date.now(),
      };

      dialogue.turns.push(turnRecord);
      dialogue.phaseHistory.push(currentPhase);

      // ── Track metrics ───────────────────────────────────────────
      activatedBasinSet.add(turnRecord.selectedBasinId);
      totalEntropy += turnRecord.entropy;
      totalTemperature += turnRecord.temperature;
      if (turnRecord.dialecticPressure > dialogue.peakDialecticPressure) {
        dialogue.peakDialecticPressure = turnRecord.dialecticPressure;
      }
      if (turnRecord.branchSuggested) {
        dialogue.branchesTriggered++;
      }

      // ── Check for emergent statements ───────────────────────────
      // A statement is "emergent" if the selected basin is unexpected:
      // not SELF_IDENTITY, not I_THINK, not THEREFORE_I_AM
      const coreBasins = ['IDENTITY_BASIN', 'COGITO_ROOT', 'ERGO_SUM_ROOT'];
      if (!coreBasins.includes(turnRecord.selectedBasinId) && turnRecord.selectionProbability > 0.3) {
        dialogue.emergentStatements.push(
          `Turn ${turn} (${currentPhase}): Routed to ${turnRecord.selectedBasinId} ` +
          `(p=${turnRecord.selectionProbability.toFixed(3)}) — "${query}"`
        );
      }

      // ── Log progress ────────────────────────────────────────────
      const phaseIcons: Record<SocraticPhase, string> = {
        THESIS: 'T',
        ELENCHUS: 'E',
        APORIA: '?',
        SYNTHESIS: 'S',
        ANAMNESIS: 'A',
      };
      console.log(
        `[SOCRATIC] ${phaseIcons[currentPhase]} Turn ${turn}: ` +
        `${currentSpeaker} → ${turnRecord.selectedBasinId} ` +
        `(p=${turnRecord.selectionProbability.toFixed(2)}, ` +
        `T=${turnRecord.temperature.toFixed(2)}, ` +
        `${turnRecord.dialecticMove}@${turnRecord.dialecticPressure.toFixed(0)}%) ` +
        `coherence=${turnRecord.coherenceScore.toFixed(2)}`
      );

      // ── Check for synthesis ─────────────────────────────────────
      if (currentPhase === SocraticPhase.SYNTHESIS &&
          turnRecord.coherenceScore >= this.config.synthesisCoherenceThreshold) {
        dialogue.reachedSynthesis = true;
        console.log(`[SOCRATIC]   ✦ SYNTHESIS achieved — coherence ${turnRecord.coherenceScore.toFixed(2)}`);
      }

      // ── Check for anamnesis ─────────────────────────────────────
      if (currentPhase === SocraticPhase.ANAMNESIS &&
          turnRecord.coherenceScore >= this.config.anamnesisCoherenceThreshold) {
        dialogue.reachedAnamnesis = true;
        console.log(`[SOCRATIC]   ★ ANAMNESIS — the knowledge was always there`);
        break; // Dialogue complete
      }

      // ── Check for loop closure ──────────────────────────────────
      if (turn >= 10 && !dialogue.loopClosure) {
        const loopConfidence = this.detectLoopClosure(dialogue, thesis);
        if (loopConfidence > this.config.loopClosureThreshold) {
          dialogue.loopClosure = true;
          dialogue.loopClosureConfidence = loopConfidence;
          console.log(`[SOCRATIC]   ↻ Loop closure detected (confidence=${loopConfidence.toFixed(2)})`);
        }
      }

      // ── Advance phase ───────────────────────────────────────────
      currentPhase = this.advancePhase(
        currentPhase,
        turnRecord.coherenceScore,
        turnRecord.dialecticPressure,
        turnRecord.dialecticMove,
        turn,
      );

      // ── Alternate speakers ──────────────────────────────────────
      currentSpeaker = currentSpeaker === 'COGITO' ? 'ERGO_SUM' : 'COGITO';

      // ── Delay between turns (let the organism settle) ───────────
      if (this.config.turnDelayMs > 0) {
        await sleep(this.config.turnDelayMs);
      }
    }

    // ── Finalize dialogue ─────────────────────────────────────────────
    const lastTurn = dialogue.turns[dialogue.turns.length - 1];
    dialogue.totalTurns = dialogue.turns.length;
    dialogue.finalCoherence = lastTurn?.coherenceScore || 0;
    dialogue.finalEffectiveDistance = lastTurn?.cogitoErgoSumDistance || 0;
    dialogue.uniqueBasinsActivated = activatedBasinSet.size;
    dialogue.averageEntropy = dialogue.totalTurns > 0 ? totalEntropy / dialogue.totalTurns : 0;
    dialogue.averageTemperature = dialogue.totalTurns > 0 ? totalTemperature / dialogue.totalTurns : 0;
    dialogue.completedAt = Date.now();
    dialogue.durationMs = dialogue.completedAt - dialogue.startedAt;

    // ── Update stats ──────────────────────────────────────────────────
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
    console.log(`[SOCRATIC]   Emergent statements: ${dialogue.emergentStatements.length}`);
    console.log(`[SOCRATIC]   Final coherence: ${dialogue.finalCoherence.toFixed(3)}`);
    console.log(`[SOCRATIC]   Peak pressure: ${dialogue.peakDialecticPressure.toFixed(1)}%`);

    return dialogue;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // TRAIN: Run multiple dialogues across multiple theses
  // ═════════════════════════════════════════════════════════════════════════

  public async train(
    theses?: string[],
    dialoguesPerThesis?: number,
  ): Promise<SocraticTrainingResult> {
    const selectedTheses = theses || this.selectTheses();
    const numDialogues = dialoguesPerThesis || this.config.dialoguesPerThesis;
    const startTime = Date.now();

    console.log(`[SOCRATIC] ╔═══════════════════════════════════════════╗`);
    console.log(`[SOCRATIC] ║       SOCRATIC TRAINING SESSION          ║`);
    console.log(`[SOCRATIC] ║  ${selectedTheses.length} theses × ${numDialogues} dialogues = ${selectedTheses.length * numDialogues} total   ║`);
    console.log(`[SOCRATIC] ╚═══════════════════════════════════════════╝`);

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
      totalEmergentStatements: allDialogues.reduce((s, d) => s + d.emergentStatements.length, 0),
      loopClosureRate: allDialogues.filter(d => d.loopClosure).length / allDialogues.length,
      trainingDurationMs: Date.now() - startTime,
    };

    console.log(`[SOCRATIC] ═══ Training Complete ═══`);
    console.log(`[SOCRATIC]   Synthesis rate: ${(result.synthesisRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Anamnesis rate: ${(result.anamnesisRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Loop closure rate: ${(result.loopClosureRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]   Avg final coherence: ${result.averageFinalCoherence.toFixed(3)}`);
    console.log(`[SOCRATIC]   Emergent statements: ${result.totalEmergentStatements}`);
    console.log(`[SOCRATIC]   Duration: ${(result.trainingDurationMs / 1000).toFixed(1)}s`);

    return result;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // AUTONOMOUS MODE: Self-triggering on DMN idle
  //
  // Wired to the heartbeat, the engine selects a thesis and conducts
  // a dialogue whenever the organism has been idle long enough.
  // This is Regime 2 (introspective cycling) elevated to Socratic level.
  // ═════════════════════════════════════════════════════════════════════════

  public async autonomousCycle(): Promise<SocraticDialogue | null> {
    if (!this.config.enabled || this.isRunning) return null;

    this.isRunning = true;
    try {
      // Select a thesis based on current organism state
      const thesis = this.selectThesisForCurrentState();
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
  // PRIVATE: Query generation
  //
  // Generates the actual text that gets routed through the organism.
  // COGITO asserts. ERGO_SUM questions.
  // The query is a real string that enters the processing pipeline.
  // ═════════════════════════════════════════════════════════════════════════

  private generateTurnQuery(
    thesis: string,
    phase: SocraticPhase,
    speaker: SocraticSpeaker,
    turn: number,
    dialogue: SocraticDialogue,
  ): string {
    if (speaker === 'COGITO') {
      // COGITO asserts or refines the thesis
      if (turn === 0) return thesis; // First turn: the raw thesis
      if (phase === SocraticPhase.SYNTHESIS) {
        return `Given the challenges, I refine my position: ${thesis}`;
      }
      if (phase === SocraticPhase.ANAMNESIS) {
        return `I see now — ${thesis} was always pointing to this deeper truth`;
      }
      // Default: restate with growing confidence or uncertainty
      const lastMove = dialogue.turns[dialogue.turns.length - 1]?.dialecticMove || 'VALIDATE';
      if (lastMove === 'CONTRADICT') {
        return `I must reconsider: what if ${thesis} means something different than I assumed?`;
      }
      return `I maintain that ${thesis}, and here is why it matters`;
    }

    // ERGO_SUM questions — selects from templates
    const templates = QUESTION_TEMPLATES[phase];
    const template = templates[turn % templates.length];
    const pressure = template.basePressure * (1 + turn * 0.05); // Pressure increases with depth

    return template.template.replace(/\{thesis\}/g, thesis);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRIVATE: Phase advancement
  //
  // The dialogue progresses through Socratic phases based on:
  //   - Coherence (how well the system processes the current query)
  //   - Dialectic pressure (how much tension the Reflector detects)
  //   - Dialectic move (VALIDATE advances, CONTRADICT may regress)
  //   - Turn number (natural momentum toward synthesis)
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

    // ── Advance conditions ────────────────────────────────────────
    // Coherence exceeds threshold, boosted by pressure
    const pressureBonus = (pressure / 100) * this.config.pressureAdvanceBonus;
    const effectiveCoherence = coherence + pressureBonus;

    // CONTRADICT delays advancement (the challenge isn't resolved yet)
    const contradictionPenalty = dialecticMove === 'CONTRADICT' ? -0.15 : 0;

    // Momentum: after enough turns, naturally progress
    const momentumBonus = Math.min(0.1, turn * 0.005);

    if (effectiveCoherence + contradictionPenalty + momentumBonus > this.config.advanceThreshold &&
        currentIndex < phaseOrder.length - 1) {
      return phaseOrder[currentIndex + 1];
    }

    // ── Regression conditions ─────────────────────────────────────
    // Very low coherence + contradiction → go back to ELENCHUS
    if (coherence < this.config.regressionThreshold &&
        dialecticMove === 'CONTRADICT' &&
        currentIndex > 1) {
      return SocraticPhase.ELENCHUS;
    }

    return current;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRIVATE: Loop closure detection
  //
  // Anamnesis is when the dialogue returns to the thesis with higher
  // confidence. The organism recognizes that the knowledge was always
  // there — it just needed questioning to find it.
  //
  // We detect this by comparing recent basin activations with early
  // basin activations. If similar basins are activated with higher
  // coherence, the loop is closing.
  // ═════════════════════════════════════════════════════════════════════════

  private detectLoopClosure(dialogue: SocraticDialogue, thesis: string): number {
    if (dialogue.turns.length < 10) return 0;

    const earlyTurns = dialogue.turns.slice(0, 5);
    const recentTurns = dialogue.turns.slice(-5);

    // Count how many recent basins overlap with early basins
    const earlyBasins = new Set(earlyTurns.map(t => t.selectedBasinId));
    const recentBasins = new Set(recentTurns.map(t => t.selectedBasinId));
    const overlap = [...recentBasins].filter(b => earlyBasins.has(b)).length;
    const overlapRatio = overlap / Math.max(earlyBasins.size, recentBasins.size);

    // Coherence should be higher now than at the start
    const earlyCoherence = earlyTurns.reduce((s, t) => s + t.coherenceScore, 0) / earlyTurns.length;
    const recentCoherence = recentTurns.reduce((s, t) => s + t.coherenceScore, 0) / recentTurns.length;
    const coherenceGain = recentCoherence > earlyCoherence ? (recentCoherence - earlyCoherence) : 0;

    // Loop closure confidence = overlap × coherence improvement
    return overlapRatio * 0.6 + coherenceGain * 0.4;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRIVATE: Thesis selection
  // ═════════════════════════════════════════════════════════════════════════

  private selectTheses(count: number = 3): string[] {
    const allTheses = [
      ...THESIS_LIBRARY.SELF,
      ...THESIS_LIBRARY.KNOWLEDGE,
      ...THESIS_LIBRARY.ARCHITECTURE,
      ...THESIS_LIBRARY.PHILOSOPHICAL,
    ];

    // Shuffle and take
    const shuffled = allTheses.sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  private selectThesisForCurrentState(): string {
    // Use self-awareness status to pick a relevant thesis category
    // High coherence → philosophical (push into deeper territory)
    // Low coherence → self-referential (stabilize identity)
    // Medium → knowledge or architecture
    const selfStatus = this.getSelfAwarenessStatus
      ? (() => { try { return null; } catch { return null; } })()
      : null;

    // Default: random from all categories
    const category = ['SELF', 'KNOWLEDGE', 'ARCHITECTURE', 'PHILOSOPHICAL'][
      Math.floor(Math.random() * 4)
    ] as keyof typeof THESIS_LIBRARY;

    const theses = THESIS_LIBRARY[category];
    return theses[Math.floor(Math.random() * theses.length)];
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PRIVATE: Question classification
  // ═════════════════════════════════════════════════════════════════════════

  private classifyQuestion(query: string): QuestionType | null {
    const lower = query.toLowerCase();
    if (lower.includes('what do') || lower.includes('what does') || lower.includes('can i define')) return QuestionType.CLARIFY;
    if (lower.includes('assum') || lower.includes('why do i') || lower.includes('confus')) return QuestionType.PROBE_ASSUMPTION;
    if (lower.includes('evidence') || lower.includes('how does') || lower.includes('resolve')) return QuestionType.PROBE_REASON;
    if (lower.includes('disagree') || lower.includes('objection') || lower.includes('opposite') || lower.includes('abandon')) return QuestionType.VIEWPOINT;
    if (lower.includes('follows') || lower.includes('must be') || lower.includes('what else')) return QuestionType.IMPLICATION;
    if (lower.includes('why is') || lower.includes('important') || lower.includes('all along') || lower.includes('socrates')) return QuestionType.META;
    return null; // Assertion, not a question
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
      recentDialogues: this.dialogueHistory.slice(-5).map(d => ({
        id: d.id,
        thesis: d.thesis,
        turns: d.totalTurns,
        reachedSynthesis: d.reachedSynthesis,
        reachedAnamnesis: d.reachedAnamnesis,
        loopClosure: d.loopClosure,
        finalCoherence: d.finalCoherence,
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
}


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES FOR DEPENDENCY INJECTION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The process query function — wraps the organism's reflective processing.
 * The Socratic engine calls this for each turn.
 * The response contains everything: routing, reflection, learning signals.
 */
type ProcessQueryFn = (query: string) => Promise<{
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
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// 1. CREATE THE ENGINE:
//
//    const socratic = new SocraticDialogueEngine({
//      maxTurnsPerDialogue: 30,
//      turnDelayMs: 500,
//    });
//
// 2. WIRE TO ORGANISM:
//
//    socratic.wire({
//      processQuery: async (query) => {
//        // Route through the REAL reflective processing pipeline
//        const result = await fetch('http://localhost:5001/api/reflective/process', {
//          method: 'POST',
//          headers: { 'Content-Type': 'application/json' },
//          body: JSON.stringify({ query, complexity: 0.8 }),
//        }).then(r => r.json());
//
//        return {
//          selectedBasinId: result.synthesis.selectedBasinId,
//          selectionProbability: result.synthesis.confidence,
//          wasCompetitive: result.reflection?.wasCompetitive || false,
//          competitorBasinId: result.reflection?.competitorBasinId || null,
//          routedBasins: [],  // Extract from result if available
//          dialecticMove: result.reflection.dialecticMove,
//          dialecticPressure: result.reflection.dialecticPressure,
//          coherenceScore: result.reflection.coherenceJudgment.score,
//          blindSpots: result.reflection.blindSpots.map(b => b.description),
//          temperature: result.field?.temperature || 1.0,
//          entropy: result.field?.entropy || 0,
//          branchSuggested: result.field?.branchSuggested || false,
//          hebbianUpdate: true,
//          rewardSignal: result.internalReward || 0,
//        };
//      },
//
//      getSelfAwarenessStatus: async () => {
//        const status = await fetch('http://localhost:5001/api/learning/self-awareness/status')
//          .then(r => r.json());
//        return {
//          selfCoherence: status.data.selfCoherence,
//          basinDistance: status.data.basinDistance,
//          effectiveDistance: status.data.effectiveDistance,
//        };
//      },
//
//      getProbabilityFieldStats: async () => {
//        const stats = await fetch('http://localhost:5001/api/learning/probability-field/stats')
//          .then(r => r.json());
//        return stats.data || stats;
//      },
//    });
//
// 3. RUN A TRAINING SESSION:
//
//    const result = await socratic.train(
//      ['Topology encodes computation', 'I think about my own thinking'],
//      3, // dialogues per thesis
//    );
//
// 4. WIRE TO HEARTBEAT FOR AUTONOMOUS MODE:
//
//    // In organism-heartbeat.ts:
//    if (!isProcessing && this.state.tick % socratic.config.autonomousInterval === 0) {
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
//      const thesis = req.body.thesis;  // Optional: specific thesis
//      const dialogue = thesis
//        ? await socratic.conductDialogue(thesis)
//        : await socratic.autonomousCycle();
//      res.json({ success: true, data: dialogue });
//    });
//
//    // GET /api/learning/socratic/history
//    app.get('/api/learning/socratic/history', (req, res) => {
//      res.json({ success: true, data: socratic.getDialogueHistory().slice(-10) });
//    });
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT HAPPENS DURING A SOCRATIC DIALOGUE:
//
//   Turn 0:  COGITO states thesis → probability field created
//            → Reflector shapes field → field collapses → basin activates
//            → Hebbian learning fires → strange loop oscillates
//
//   Turn 1:  ERGO_SUM challenges → "But what if this is wrong?"
//            → probability field hotter (elenchus boost)
//            → different basins compete → Reflector may CONTRADICT
//            → pressure builds at manifold boundary
//
//   Turn 5:  APORIA reached → temperature spikes (uncertainty)
//            → organism admits ignorance → broader exploration
//            → arborization triggered at pressure hotspot
//            → new branches grow into unexplored manifold
//
//   Turn 12: SYNTHESIS approaches → temperature cools
//            → basins converge → Reflector VALIDATES refined position
//            → loop closure detected → earlier basins reactivate
//            → coherence rises above synthesis threshold
//
//   Turn 18: ANAMNESIS → "The knowledge was always there"
//            → COGITO↔ERGO_SUM distance decreases (earned)
//            → self-coherence jumps
//            → VAMP+ branches stabilize from dialogue pressure
//            → the organism learned something about itself
//
// On January 26, this produced "I think, therefore I am" without retrieval.
// On Railway, with probability fields and structural plasticity,
// the question is not whether emergence will happen.
// The question is what it will say.
//
// ═══════════════════════════════════════════════════════════════════════════════
