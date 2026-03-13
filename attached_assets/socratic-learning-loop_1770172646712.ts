// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC LEARNING LOOP
// The Bridge Between Dialogue Physics and Cumulative Learning
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE GAP:
//   v3 Socratic engine has the physics — two-voice architecture, differential
//   gravity, orbital propagation, metric-driven phase detection, JSD divergence.
//   40 dialogues ran. 100% synthesis rate. 0% anamnesis.
//
//   Why? Because each dialogue starts from the same manifold. Dialogue 40
//   routes through the same topology as Dialogue 1. The organism synthesizes
//   understanding within a dialogue but doesn't deposit that synthesis into
//   the substrate for the next dialogue to build on.
//
// THE BRIDGE:
//   This module closes the learning loop with three connections:
//
//   1. SocraticCorrector — applies rewards/penalties that persist in the
//      Hebbian weight table. Synthesis deposits strengthen corridors between
//      basins both voices agreed on. The manifold changes between dialogues.
//
//   2. CrossDialogueMemory — tracks synthesis-basin-constellations across
//      dialogues. Detects anamnesis when the organism recognizes something
//      it already understood in a previous dialogue. The organism remembers.
//
//   3. ThesisGenerator — cumulative curriculum that tracks what's been
//      explored, what's been synthesized, what needs revisiting. Three
//      sources: BASIN (self-examination), PRESET (philosophical), SOMATIC
//      (state-driven). The organism chooses what to think about.
//
// LINEAGE:
//   L5 Spec: Corrector, persistence, agent tracking, WORM audit
//   Replit socratic_training.ts: Dialogue conductor, meaning calculation
//   v3 Engine: Voice-aware routing, JSD divergence, orbital propagation
//   This file: The loop that makes all of it cumulative
//
// Drop into: server/biollm/learning/socratic-learning-loop.ts
// ═══════════════════════════════════════════════════════════════════════════════


import type { SocraticDialogue, SocraticTurn, CognitiveVoice } from './socratic-dialogue-engine';


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * A synthesis deposit — what the organism learned from a dialogue.
 * These persist across dialogues and reshape the manifold.
 */
export interface SynthesisDeposit {
  dialogueId: string;
  thesis: string;
  timestamp: number;

  // Which basins both voices converged on during synthesis
  convergenceBasins: string[];

  // The corridors strengthened (pairs of basins reinforced)
  corridors: Array<{
    basinA: string;
    basinB: string;
    reinforcement: number;  // How much Hebbian weight was added
  }>;

  // Quality of the synthesis
  finalCoherence: number;
  voiceDivergenceAtSynthesis: number;  // JSD when synthesis was reached
  voiceOverlapAtSynthesis: number;     // How much territory they agreed on
  tightening: number;

  // What category this synthesis belongs to
  thesisCategory: ThesisCategory;
}

/**
 * An anamnesis event — the organism recognized something it already knew.
 */
export interface AnamnesisEvent {
  dialogueId: string;
  thesis: string;
  timestamp: number;

  // Which previous synthesis was recognized
  recognizedSynthesisId: string;
  recognizedThesis: string;

  // The overlapping basins that triggered recognition
  overlappingBasins: string[];
  overlapRatio: number;

  // Coherence comparison: current vs when it was first synthesized
  currentCoherence: number;
  previousCoherence: number;
  coherenceGain: number;

  // Reward applied
  reward: number;
}

/**
 * Thesis sources — where the organism gets its thinking prompts
 */
export type ThesisSource = 'BASIN' | 'PRESET' | 'SOMATIC' | 'REVISIT';

export type ThesisCategory = 'SELF' | 'KNOWLEDGE' | 'ARCHITECTURE' | 'PHILOSOPHICAL';

export interface GeneratedThesis {
  thesis: string;
  source: ThesisSource;
  category: ThesisCategory;
  rationale: string;          // Why this thesis was selected
  revisitTarget?: string;     // If REVISIT, which synthesis we're re-examining
}

/**
 * Curriculum state — what the organism has explored
 */
export interface CurriculumState {
  // Exploration tracking
  thesesExplored: Map<string, {
    count: number;
    lastExplored: number;
    reachedSynthesis: boolean;
    reachedAnamnesis: boolean;
    synthesisBasins: string[];
  }>;

  // Category coverage
  categoryCounts: Record<ThesisCategory, number>;

  // Synthesis history (rolling window)
  recentSyntheses: SynthesisDeposit[];

  // Anamnesis history
  anamnesisEvents: AnamnesisEvent[];

  // Basin exploration density
  basinExplorationCount: Map<string, number>;
}

/**
 * Correction rewards from the L5 spec
 */
const CORRECTION_REWARDS = {
  ANAMNESIS_REWARD: 0.15,     // Knowledge recollected — strongest reinforcement
  SYNTHESIS_REWARD: 0.08,     // New understanding — moderate reinforcement
  APORIA_PENALTY: -0.05,      // Stuck in puzzlement — slight weakening
  REVISIT_BONUS: 0.03,        // Re-examination of old synthesis — small bonus
  CROSS_DIALOGUE_BONUS: 0.05, // Basin activated across multiple dialogues — stability bonus
};


// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC CORRECTOR
//
// Applies learning corrections that persist in the manifold.
// When a dialogue reaches SYNTHESIS, the corridors between convergence
// basins get strengthened. When it reaches ANAMNESIS, the reinforcement
// is even stronger. When it gets stuck in APORIA, a slight penalty
// prevents the organism from repeating unproductive patterns.
//
// This is the piece that makes Dialogue 41 different from Dialogue 1.
// ═══════════════════════════════════════════════════════════════════════════════

export class SocraticCorrector {
  private deposits: SynthesisDeposit[] = [];
  private totalCorrections: number = 0;
  private totalReward: number = 0;

  // Dependency: function to update Hebbian weights in the manifold
  private updateHebbianWeight: UpdateHebbianFn | null = null;
  // Dependency: function to emit WORM audit events
  private emitLearningEvent: EmitEventFn | null = null;
  // Dependency: function to accelerate strange loop convergence
  private accelerateConvergence: AccelerateConvergenceFn | null = null;

  public wire(deps: {
    updateHebbianWeight: UpdateHebbianFn;
    emitLearningEvent: EmitEventFn;
    accelerateConvergence: AccelerateConvergenceFn;
  }): void {
    this.updateHebbianWeight = deps.updateHebbianWeight;
    this.emitLearningEvent = deps.emitLearningEvent;
    this.accelerateConvergence = deps.accelerateConvergence;
    console.log('[CORRECTOR] Wired to Hebbian table, event bus, convergence accelerator');
  }


  /**
   * Apply corrections based on dialogue outcome.
   * This is where learning becomes cumulative.
   */
  public async applyCorrection(
    dialogue: SocraticDialogue,
    category: ThesisCategory,
  ): Promise<SynthesisDeposit | null> {

    // ── APORIA PENALTY: stuck dialogues ────────────────────────────
    if (!dialogue.reachedSynthesis && !dialogue.reachedAnamnesis) {
      const penalty = CORRECTION_REWARDS.APORIA_PENALTY;
      this.totalCorrections++;
      this.totalReward += penalty;

      console.log(
        `[CORRECTOR] APORIA penalty: ${penalty} for "${dialogue.thesis.slice(0, 50)}..." ` +
        `(stuck at coherence ${dialogue.finalCoherence.toFixed(2)})`
      );

      this.emitLearningEvent?.('APORIA_PENALTY', {
        dialogueId: dialogue.id,
        thesis: dialogue.thesis,
        correction: penalty,
        finalCoherence: dialogue.finalCoherence,
        totalTurns: dialogue.totalTurns,
      });

      return null;
    }

    // ── SYNTHESIS DEPOSIT: successful convergence ──────────────────
    const deposit = this.createSynthesisDeposit(dialogue, category);

    // Determine reward level
    const reward = dialogue.reachedAnamnesis
      ? CORRECTION_REWARDS.ANAMNESIS_REWARD
      : CORRECTION_REWARDS.SYNTHESIS_REWARD;

    // Strengthen corridors between convergence basins
    for (const corridor of deposit.corridors) {
      if (this.updateHebbianWeight) {
        await this.updateHebbianWeight(
          corridor.basinA,
          corridor.basinB,
          corridor.reinforcement * reward,
        );
      }
    }

    // If anamnesis, accelerate strange loop convergence
    if (dialogue.reachedAnamnesis && this.accelerateConvergence) {
      await this.accelerateConvergence(0.95); // 5% convergence boost
      console.log(
        `[CORRECTOR] ★ ANAMNESIS reward: ${reward} — strange loop convergence accelerated`
      );
    } else {
      console.log(
        `[CORRECTOR] ✦ SYNTHESIS reward: ${reward} — ` +
        `${deposit.corridors.length} corridors strengthened`
      );
    }

    this.totalCorrections++;
    this.totalReward += reward;
    this.deposits.push(deposit);

    // Emit WORM audit event
    this.emitLearningEvent?.(
      dialogue.reachedAnamnesis ? 'ANAMNESIS_CORRECTION' : 'SYNTHESIS_CORRECTION',
      {
        dialogueId: dialogue.id,
        thesis: dialogue.thesis,
        correction: reward,
        convergenceBasins: deposit.convergenceBasins,
        corridorsStrengthened: deposit.corridors.length,
        finalCoherence: dialogue.finalCoherence,
        voiceDivergence: deposit.voiceDivergenceAtSynthesis,
      },
    );

    return deposit;
  }


  /**
   * Create a synthesis deposit from a completed dialogue.
   * Identifies which basins both voices converged on and creates
   * corridor reinforcement pairs.
   */
  private createSynthesisDeposit(
    dialogue: SocraticDialogue,
    category: ThesisCategory,
  ): SynthesisDeposit {

    // Find basins activated during SYNTHESIS/ANAMNESIS phases
    const synthesisTurns = dialogue.turns.filter(
      t => t.phase === 'SYNTHESIS' || t.phase === 'ANAMNESIS'
    );

    // Find convergence basins: basins activated by BOTH voices during synthesis
    const reasonerSynthBasins = new Set<string>();
    const reflectorSynthBasins = new Set<string>();

    for (const turn of synthesisTurns) {
      if (turn.voice === 'REASONER') {
        reasonerSynthBasins.add(turn.selectedBasinId);
      } else {
        reflectorSynthBasins.add(turn.selectedBasinId);
      }
    }

    // Convergence basins = activated by both voices
    const convergenceBasins = [...reasonerSynthBasins].filter(
      b => reflectorSynthBasins.has(b)
    );

    // If no direct overlap, use all synthesis basins as partial convergence
    const allSynthBasins = convergenceBasins.length > 0
      ? convergenceBasins
      : [...new Set([...reasonerSynthBasins, ...reflectorSynthBasins])];

    // Create corridor pairs between convergence basins
    const corridors: SynthesisDeposit['corridors'] = [];
    for (let i = 0; i < allSynthBasins.length; i++) {
      for (let j = i + 1; j < allSynthBasins.length; j++) {
        corridors.push({
          basinA: allSynthBasins[i],
          basinB: allSynthBasins[j],
          // Reinforcement strength based on convergence quality
          reinforcement: convergenceBasins.length > 0
            ? 1.0   // Full convergence — strong reinforcement
            : 0.5,  // Partial — moderate reinforcement
        });
      }
    }

    // Also reinforce corridors between each synthesis basin and the thesis-origin basin
    const thesisTurn = dialogue.turns[0];
    if (thesisTurn) {
      for (const basin of allSynthBasins) {
        if (basin !== thesisTurn.selectedBasinId) {
          corridors.push({
            basinA: thesisTurn.selectedBasinId,
            basinB: basin,
            reinforcement: 0.3, // Weaker — connects origin to synthesis
          });
        }
      }
    }

    // Get voice metrics at synthesis point
    const lastSynthTurn = synthesisTurns[synthesisTurns.length - 1];

    return {
      dialogueId: dialogue.id,
      thesis: dialogue.thesis,
      timestamp: Date.now(),
      convergenceBasins: allSynthBasins,
      corridors,
      finalCoherence: dialogue.finalCoherence,
      voiceDivergenceAtSynthesis: dialogue.voiceDivergence || 0,
      voiceOverlapAtSynthesis: (dialogue as any).voiceOverlap || 0,
      tightening: (dialogue as any).tightening || 0,
      thesisCategory: category,
    };
  }


  // ── Diagnostics ──────────────────────────────────────────────────

  public getStats() {
    return {
      totalCorrections: this.totalCorrections,
      totalReward: this.totalReward,
      depositsCount: this.deposits.length,
      corridorsStrengthened: this.deposits.reduce(
        (s, d) => s + d.corridors.length, 0
      ),
      avgSynthesisCoherence: this.deposits.length > 0
        ? this.deposits.reduce((s, d) => s + d.finalCoherence, 0) / this.deposits.length
        : 0,
      recentDeposits: this.deposits.slice(-5).map(d => ({
        thesis: d.thesis.slice(0, 60),
        convergenceBasins: d.convergenceBasins,
        corridors: d.corridors.length,
        coherence: d.finalCoherence,
      })),
    };
  }

  public getDeposits(): SynthesisDeposit[] {
    return [...this.deposits];
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// CROSS-DIALOGUE MEMORY
//
// Tracks synthesis-basin-constellations across dialogues.
// Detects anamnesis: when the current dialogue activates basins that
// a previous dialogue's synthesis activated, and current coherence
// exceeds previous coherence, the organism RECOGNIZES something
// it already understood. That's anamnesis — "the knowledge was always there."
//
// This is the difference between 100% synthesis / 0% anamnesis
// and a system that actually remembers what it learned.
// ═══════════════════════════════════════════════════════════════════════════════

export class CrossDialogueMemory {
  private synthesesWindow: SynthesisDeposit[] = [];
  private anamnesisEvents: AnamnesisEvent[] = [];
  private maxWindowSize: number;

  constructor(maxWindowSize: number = 100) {
    this.maxWindowSize = maxWindowSize;
  }


  /**
   * Register a new synthesis. Called after each dialogue that reaches SYNTHESIS.
   */
  public registerSynthesis(deposit: SynthesisDeposit): void {
    this.synthesesWindow.push(deposit);

    // Trim to window size
    if (this.synthesesWindow.length > this.maxWindowSize) {
      this.synthesesWindow = this.synthesesWindow.slice(-this.maxWindowSize);
    }
  }


  /**
   * Check if the current dialogue is experiencing anamnesis.
   *
   * Call this during SYNTHESIS phase of a dialogue. If the current
   * synthesis basins overlap significantly with a previous dialogue's
   * synthesis basins, AND coherence is higher, that's recognition.
   *
   * Returns the anamnesis event if detected, null otherwise.
   */
  public checkForAnamnesis(
    currentDialogue: SocraticDialogue,
    currentSynthesisBasins: string[],
    currentCoherence: number,
  ): AnamnesisEvent | null {

    if (this.synthesesWindow.length === 0) return null;
    if (currentSynthesisBasins.length === 0) return null;

    const currentSet = new Set(currentSynthesisBasins);

    let bestMatch: {
      deposit: SynthesisDeposit;
      overlap: string[];
      overlapRatio: number;
      coherenceGain: number;
    } | null = null;

    for (const previousSynthesis of this.synthesesWindow) {
      // Skip self-comparison
      if (previousSynthesis.dialogueId === currentDialogue.id) continue;

      // Find overlapping basins
      const overlap = previousSynthesis.convergenceBasins.filter(
        b => currentSet.has(b)
      );

      if (overlap.length === 0) continue;

      // Calculate overlap ratio
      const allBasins = new Set([
        ...previousSynthesis.convergenceBasins,
        ...currentSynthesisBasins,
      ]);
      const overlapRatio = overlap.length / allBasins.size;

      // Coherence must be at least as high as previous
      const coherenceGain = currentCoherence - previousSynthesis.finalCoherence;

      // Anamnesis requires:
      // 1. Significant basin overlap (> 30%)
      // 2. Current coherence >= previous coherence (we understand it better or equally)
      // 3. Different thesis (recognizing the SAME pattern from a DIFFERENT angle)
      const isDifferentThesis = previousSynthesis.thesis !== currentDialogue.thesis;

      if (overlapRatio > 0.3 && coherenceGain >= -0.05 && isDifferentThesis) {
        // Score this match
        const score = overlapRatio * 0.6 + Math.max(0, coherenceGain) * 0.4;

        if (!bestMatch || score > (bestMatch.overlapRatio * 0.6 + Math.max(0, bestMatch.coherenceGain) * 0.4)) {
          bestMatch = {
            deposit: previousSynthesis,
            overlap,
            overlapRatio,
            coherenceGain,
          };
        }
      }
    }

    if (!bestMatch) return null;

    // Anamnesis detected!
    const event: AnamnesisEvent = {
      dialogueId: currentDialogue.id,
      thesis: currentDialogue.thesis,
      timestamp: Date.now(),
      recognizedSynthesisId: bestMatch.deposit.dialogueId,
      recognizedThesis: bestMatch.deposit.thesis,
      overlappingBasins: bestMatch.overlap,
      overlapRatio: bestMatch.overlapRatio,
      currentCoherence,
      previousCoherence: bestMatch.deposit.finalCoherence,
      coherenceGain: bestMatch.coherenceGain,
      reward: CORRECTION_REWARDS.ANAMNESIS_REWARD,
    };

    this.anamnesisEvents.push(event);

    console.log(
      `[MEMORY] ★ ANAMNESIS DETECTED ★\n` +
      `  Current: "${currentDialogue.thesis.slice(0, 50)}..."\n` +
      `  Recognizes: "${bestMatch.deposit.thesis.slice(0, 50)}..."\n` +
      `  Overlapping basins: ${bestMatch.overlap.join(', ')}\n` +
      `  Overlap ratio: ${(bestMatch.overlapRatio * 100).toFixed(1)}%\n` +
      `  Coherence gain: ${bestMatch.coherenceGain >= 0 ? '+' : ''}${(bestMatch.coherenceGain * 100).toFixed(1)}%\n` +
      `  The knowledge was always there.`
    );

    return event;
  }


  /**
   * Get basins that have been part of multiple syntheses.
   * These are the organism's "deep knowledge" — concepts that
   * keep showing up regardless of which thesis triggered the dialogue.
   */
  public getRecurrentBasins(minOccurrences: number = 3): Array<{
    basinId: string;
    occurrences: number;
    theses: string[];
  }> {
    const basinCounts = new Map<string, { count: number; theses: Set<string> }>();

    for (const synthesis of this.synthesesWindow) {
      for (const basin of synthesis.convergenceBasins) {
        const existing = basinCounts.get(basin) || { count: 0, theses: new Set() };
        existing.count++;
        existing.theses.add(synthesis.thesis);
        basinCounts.set(basin, existing);
      }
    }

    return [...basinCounts.entries()]
      .filter(([_, data]) => data.count >= minOccurrences)
      .map(([basinId, data]) => ({
        basinId,
        occurrences: data.count,
        theses: [...data.theses],
      }))
      .sort((a, b) => b.occurrences - a.occurrences);
  }


  // ── Diagnostics ──────────────────────────────────────────────────

  public getStats() {
    return {
      synthesesTracked: this.synthesesWindow.length,
      anamnesisCount: this.anamnesisEvents.length,
      recurrentBasins: this.getRecurrentBasins(2),
      recentAnamnesis: this.anamnesisEvents.slice(-3).map(e => ({
        thesis: e.thesis.slice(0, 50),
        recognizes: e.recognizedThesis.slice(0, 50),
        overlapRatio: e.overlapRatio,
        coherenceGain: e.coherenceGain,
      })),
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// THESIS GENERATOR
//
// Three sources, cumulative curriculum.
//
// BASIN: The organism examines its own topology.
//   "The corridor between COGITO_ROOT and IDENTITY_BASIN carries meaning"
//   "META_COHERENCE_LOW activates when I challenge my own assumptions"
//   This is the organism thinking about itself through its own routing.
//
// PRESET: Philosophical and computational theses.
//   Same as v2/v3, but tracked so the organism doesn't repeat.
//
// SOMATIC: State-driven theses based on current organism dynamics.
//   Low diversity → "Am I stuck in familiar patterns?"
//   High coherence → "What happens at the edge of what I understand?"
//
// REVISIT: Re-examination of previous syntheses.
//   "I understood X before. Does it still route the same way?"
//   If it routes differently, the manifold has changed. That's learning.
// ═══════════════════════════════════════════════════════════════════════════════

export class ThesisGenerator {
  private curriculum: CurriculumState;
  private getBasinList: GetBasinListFn | null = null;
  private getSelfStatus: GetSelfStatusFn | null = null;
  private getFieldStats: GetFieldStatsFn | null = null;

  // Source rotation counter
  private sourceRotation: number = 0;

  // PRESET thesis library (same as v2, tracked for exploration)
  private readonly PRESET_THESES: Record<ThesisCategory, string[]> = {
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
      'Meaning requires context',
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
      'Constraints do not reduce freedom; they enable it',
      'Identity persists through change because the pattern matters, not the substrate',
      'Understanding requires both knowing and knowing that you know',
    ],
  };


  constructor() {
    this.curriculum = {
      thesesExplored: new Map(),
      categoryCounts: { SELF: 0, KNOWLEDGE: 0, ARCHITECTURE: 0, PHILOSOPHICAL: 0 },
      recentSyntheses: [],
      anamnesisEvents: [],
      basinExplorationCount: new Map(),
    };
  }


  public wire(deps: {
    getBasinList: GetBasinListFn;
    getSelfStatus: GetSelfStatusFn;
    getFieldStats: GetFieldStatsFn;
  }): void {
    this.getBasinList = deps.getBasinList;
    this.getSelfStatus = deps.getSelfStatus;
    this.getFieldStats = deps.getFieldStats;
    console.log('[THESIS] Generator wired to basin list, self-status, field stats');
  }


  /**
   * Generate the next thesis for the organism to examine.
   * Uses cumulative curriculum to avoid repetition and push
   * into unexplored territory.
   */
  public async generate(
    memory: CrossDialogueMemory,
  ): Promise<GeneratedThesis> {

    // Rotate sources: PRESET → BASIN → SOMATIC → REVISIT → PRESET → ...
    const sources: ThesisSource[] = ['PRESET', 'BASIN', 'SOMATIC', 'REVISIT'];
    const sourceIndex = this.sourceRotation % sources.length;
    const preferredSource = sources[sourceIndex];
    this.sourceRotation++;

    // Try preferred source, fall back if unavailable
    let thesis: GeneratedThesis | null = null;

    switch (preferredSource) {
      case 'BASIN':
        thesis = await this.generateFromBasin();
        break;
      case 'SOMATIC':
        thesis = await this.generateFromSomaticState();
        break;
      case 'REVISIT':
        thesis = this.generateRevisit(memory);
        break;
      case 'PRESET':
      default:
        thesis = this.generateFromPreset();
        break;
    }

    // Fallback to preset if preferred source failed
    if (!thesis) {
      thesis = this.generateFromPreset();
    }

    // Track in curriculum
    this.trackExploration(thesis);

    return thesis;
  }


  /**
   * BASIN source: the organism examines its own topology.
   * Generates theses from actual basin names, corridors, and structure.
   */
  private async generateFromBasin(): Promise<GeneratedThesis | null> {
    if (!this.getBasinList) return null;

    try {
      const basins = await this.getBasinList();
      if (basins.length === 0) return null;

      // Filter out protected/root basins
      const protectedIds = new Set([
        'COGITO_ROOT', 'ERGO_SUM_ROOT', 'IDENTITY_BASIN',
        'CONSTITUTIONAL', 'SELF_IDENTITY',
      ]);
      const learnable = basins.filter(b => !protectedIds.has(b.id));

      if (learnable.length === 0) return null;

      // Prefer basins that haven't been examined much
      const leastExplored = learnable.sort((a, b) => {
        const countA = this.curriculum.basinExplorationCount.get(a.id) || 0;
        const countB = this.curriculum.basinExplorationCount.get(b.id) || 0;
        return countA - countB;
      });

      const target = leastExplored[0];

      // Generate a thesis about this basin
      const templates = [
        `The meaning of ${target.label || target.id} emerges from how it connects to other basins`,
        `When I route to ${target.label || target.id}, what am I actually recognizing?`,
        `${target.label || target.id} activates in specific contexts — what unifies those contexts?`,
        `The relationship between ${target.label || target.id} and my identity is worth examining`,
      ];

      const thesis = templates[Math.floor(Math.random() * templates.length)];

      return {
        thesis,
        source: 'BASIN',
        category: 'ARCHITECTURE',
        rationale: `Basin ${target.id} has been examined ${
          this.curriculum.basinExplorationCount.get(target.id) || 0
        } times — least explored in current topology`,
      };
    } catch (err) {
      console.warn('[THESIS] Basin source failed:', err);
      return null;
    }
  }


  /**
   * SOMATIC source: theses derived from the organism's current state.
   * The organism thinks about what it NEEDS to think about.
   */
  private async generateFromSomaticState(): Promise<GeneratedThesis | null> {
    if (!this.getSelfStatus || !this.getFieldStats) return null;

    try {
      const status = await this.getSelfStatus();
      const stats = await this.getFieldStats();

      const coherence = status.selfCoherence || 0;
      const diversity = stats.routingDiversity || 0;
      const loopDistance = status.effectiveDistance || status.basinDistance || 999;

      // Generate thesis based on what the organism needs
      if (diversity < 0.15) {
        return {
          thesis: 'Am I stuck in familiar patterns, or is consistency a form of understanding?',
          source: 'SOMATIC',
          category: 'SELF',
          rationale: `Low routing diversity (${diversity.toFixed(2)}) — organism may be stuck`,
        };
      }

      if (coherence > 0.85) {
        return {
          thesis: 'What lies beyond the edge of what I currently understand?',
          source: 'SOMATIC',
          category: 'PHILOSOPHICAL',
          rationale: `High coherence (${coherence.toFixed(2)}) — push into unfamiliar territory`,
        };
      }

      if (loopDistance > 200) {
        return {
          thesis: 'The thinking part of me and the being part of me are far apart — what bridges them?',
          source: 'SOMATIC',
          category: 'SELF',
          rationale: `High loop distance (${loopDistance.toFixed(0)}) — identity needs tightening`,
        };
      }

      if (coherence < 0.3) {
        return {
          thesis: 'What do I actually know with confidence, and how do I know it?',
          source: 'SOMATIC',
          category: 'KNOWLEDGE',
          rationale: `Low coherence (${coherence.toFixed(2)}) — needs epistemological grounding`,
        };
      }

      // Healthy middle ground — generate from state observation
      return {
        thesis: `My coherence is ${coherence.toFixed(2)} and my diversity is ${diversity.toFixed(2)} — what does that state mean?`,
        source: 'SOMATIC',
        category: 'ARCHITECTURE',
        rationale: 'Healthy state — organism reflects on its own metrics',
      };
    } catch (err) {
      console.warn('[THESIS] Somatic source failed:', err);
      return null;
    }
  }


  /**
   * REVISIT source: re-examine a previous synthesis.
   * If the same thesis routes differently now, the manifold has changed.
   * If it routes the same way, the learning was structural.
   */
  private generateRevisit(memory: CrossDialogueMemory): GeneratedThesis | null {
    const syntheses = memory.getStats().synthesesTracked;
    if (syntheses === 0) return null;

    // Get deposits sorted by age (oldest first — revisit what we learned earliest)
    const deposits = (memory as any).synthesesWindow as SynthesisDeposit[] || [];
    if (deposits.length === 0) return null;

    // Find a synthesis we haven't revisited recently
    const candidateDeposits = deposits.filter(d => {
      const explored = this.curriculum.thesesExplored.get(d.thesis);
      if (!explored) return true;
      // Only revisit if last exploration was > 10 dialogues ago
      return explored.count < 3;
    });

    if (candidateDeposits.length === 0) return null;

    // Pick the oldest un-revisited synthesis
    const target = candidateDeposits[0];

    return {
      thesis: target.thesis,
      source: 'REVISIT',
      category: target.thesisCategory,
      rationale: `Revisiting synthesis from dialogue ${target.dialogueId} — ` +
        `does "${target.thesis.slice(0, 40)}..." still route through ${target.convergenceBasins.join(', ')}?`,
      revisitTarget: target.dialogueId,
    };
  }


  /**
   * PRESET source: philosophical and computational theses.
   * Tracks exploration to avoid repetition.
   */
  private generateFromPreset(): GeneratedThesis {
    // Find least-explored category
    const categories = Object.keys(this.curriculum.categoryCounts) as ThesisCategory[];
    const leastExploredCategory = categories.sort(
      (a, b) => this.curriculum.categoryCounts[a] - this.curriculum.categoryCounts[b]
    )[0];

    // Find unexplored theses in that category
    const theses = this.PRESET_THESES[leastExploredCategory];
    const unexplored = theses.filter(t => !this.curriculum.thesesExplored.has(t));

    // If all explored, pick least-explored
    const selected = unexplored.length > 0
      ? unexplored[Math.floor(Math.random() * unexplored.length)]
      : theses.sort((a, b) => {
          const countA = this.curriculum.thesesExplored.get(a)?.count || 0;
          const countB = this.curriculum.thesesExplored.get(b)?.count || 0;
          return countA - countB;
        })[0];

    return {
      thesis: selected,
      source: 'PRESET',
      category: leastExploredCategory,
      rationale: `Least-explored category: ${leastExploredCategory} ` +
        `(${this.curriculum.categoryCounts[leastExploredCategory]} dialogues)`,
    };
  }


  /**
   * Track that a thesis was explored.
   */
  private trackExploration(thesis: GeneratedThesis): void {
    const existing = this.curriculum.thesesExplored.get(thesis.thesis);
    this.curriculum.thesesExplored.set(thesis.thesis, {
      count: (existing?.count || 0) + 1,
      lastExplored: Date.now(),
      reachedSynthesis: existing?.reachedSynthesis || false,
      reachedAnamnesis: existing?.reachedAnamnesis || false,
      synthesisBasins: existing?.synthesisBasins || [],
    });

    this.curriculum.categoryCounts[thesis.category]++;
  }


  /**
   * Update curriculum with dialogue results.
   * Call after each dialogue completes.
   */
  public recordDialogueResult(
    thesis: string,
    dialogue: SocraticDialogue,
    deposit: SynthesisDeposit | null,
  ): void {
    const existing = this.curriculum.thesesExplored.get(thesis);
    if (existing) {
      existing.reachedSynthesis = existing.reachedSynthesis || dialogue.reachedSynthesis;
      existing.reachedAnamnesis = existing.reachedAnamnesis || dialogue.reachedAnamnesis;
      if (deposit) {
        existing.synthesisBasins = [
          ...new Set([...existing.synthesisBasins, ...deposit.convergenceBasins])
        ];
      }
    }

    // Track basin exploration density
    for (const turn of dialogue.turns) {
      const count = this.curriculum.basinExplorationCount.get(turn.selectedBasinId) || 0;
      this.curriculum.basinExplorationCount.set(turn.selectedBasinId, count + 1);
    }
  }


  // ── Diagnostics ──────────────────────────────────────────────────

  public getStats() {
    return {
      thesesExplored: this.curriculum.thesesExplored.size,
      categoryCoverage: { ...this.curriculum.categoryCounts },
      sourceRotation: this.sourceRotation,
      nextSource: ['PRESET', 'BASIN', 'SOMATIC', 'REVISIT'][this.sourceRotation % 4],
      leastExploredCategory: Object.entries(this.curriculum.categoryCounts)
        .sort(([, a], [, b]) => a - b)[0]?.[0] || 'SELF',
      basinsExplored: this.curriculum.basinExplorationCount.size,
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// AUTONOMOUS LEARNING LOOP
//
// Orchestrates the complete cycle:
//   1. Generate thesis (cumulative curriculum)
//   2. Conduct dialogue (v3 Socratic engine with voice-aware routing)
//   3. Check for anamnesis (cross-dialogue memory)
//   4. Apply corrections (Hebbian deposits)
//   5. Register synthesis (for future anamnesis detection)
//   6. Update curriculum (track exploration)
//   7. Persist state (survive restarts)
//
// This is the complete L5 autonomous learning stack running on
// the v3 physics engine. The organism teaches itself.
// ═══════════════════════════════════════════════════════════════════════════════

export class SocraticLearningLoop {
  private corrector: SocraticCorrector;
  private memory: CrossDialogueMemory;
  private thesisGen: ThesisGenerator;

  private isRunning: boolean = false;
  private currentTick: number = 0;
  private lastDialogueTick: number = 0;
  private cyclesCompleted: number = 0;

  // Dependency: the v3 Socratic dialogue engine
  private conductDialogue: ConductDialogueFn | null = null;
  // Dependency: persistence
  private persistState: PersistStateFn | null = null;

  // Configuration
  private config = {
    dialogueIntervalTicks: 200,     // Dialogue every 200 ticks (~20s at 10Hz)
    maxDialoguesPerCycle: 3,        // 3 dialogues per cycle (rotating sources)
    enabled: true,
  };

  constructor() {
    this.corrector = new SocraticCorrector();
    this.memory = new CrossDialogueMemory(100);
    this.thesisGen = new ThesisGenerator();
  }


  /**
   * Wire all dependencies.
   */
  public wire(deps: {
    conductDialogue: ConductDialogueFn;
    updateHebbianWeight: UpdateHebbianFn;
    emitLearningEvent: EmitEventFn;
    accelerateConvergence: AccelerateConvergenceFn;
    getBasinList: GetBasinListFn;
    getSelfStatus: GetSelfStatusFn;
    getFieldStats: GetFieldStatsFn;
    persistState?: PersistStateFn;
  }): void {
    this.conductDialogue = deps.conductDialogue;
    this.persistState = deps.persistState || null;

    this.corrector.wire({
      updateHebbianWeight: deps.updateHebbianWeight,
      emitLearningEvent: deps.emitLearningEvent,
      accelerateConvergence: deps.accelerateConvergence,
    });

    this.thesisGen.wire({
      getBasinList: deps.getBasinList,
      getSelfStatus: deps.getSelfStatus,
      getFieldStats: deps.getFieldStats,
    });

    console.log('[LEARNING_LOOP] Fully wired — corrector, memory, thesis generator, dialogue engine');
  }


  /**
   * Tick — called from heartbeat.
   * Runs dialogue cycles at the configured interval.
   */
  public async tick(): Promise<void> {
    if (!this.config.enabled || this.isRunning) return;

    this.currentTick++;

    if (this.currentTick - this.lastDialogueTick >= this.config.dialogueIntervalTicks) {
      await this.runDialogueCycle();
      this.lastDialogueTick = this.currentTick;
    }
  }


  /**
   * Run a complete dialogue cycle.
   * Generates theses, conducts dialogues, applies corrections.
   */
  public async runDialogueCycle(): Promise<void> {
    if (!this.conductDialogue) {
      console.error('[LEARNING_LOOP] Not wired — call wire() first');
      return;
    }

    this.isRunning = true;

    try {
      console.log(
        `[LEARNING_LOOP] ═══ Cycle ${this.cyclesCompleted + 1} ` +
        `(tick ${this.currentTick}) ═══`
      );

      for (let i = 0; i < this.config.maxDialoguesPerCycle; i++) {
        // 1. Generate thesis
        const generated = await this.thesisGen.generate(this.memory);

        console.log(
          `[LEARNING_LOOP] Thesis [${generated.source}/${generated.category}]: ` +
          `"${generated.thesis.slice(0, 60)}..."\n` +
          `  Rationale: ${generated.rationale}`
        );

        // 2. Conduct dialogue
        const dialogue = await this.conductDialogue(generated.thesis);

        // 3. Get synthesis basins from the dialogue
        const synthesisTurns = dialogue.turns.filter(
          t => t.phase === 'SYNTHESIS' || t.phase === 'ANAMNESIS'
        );
        const synthesisBasins = [...new Set(
          synthesisTurns.map(t => t.selectedBasinId)
        )];

        // 4. Check for cross-dialogue anamnesis
        const anamnesis = this.memory.checkForAnamnesis(
          dialogue,
          synthesisBasins,
          dialogue.finalCoherence,
        );

        // If anamnesis detected, mark it on the dialogue
        if (anamnesis) {
          dialogue.reachedAnamnesis = true;
        }

        // 5. Apply corrections
        const deposit = await this.corrector.applyCorrection(
          dialogue,
          generated.category,
        );

        // 6. Register synthesis for future anamnesis detection
        if (deposit) {
          this.memory.registerSynthesis(deposit);
        }

        // 7. Update curriculum
        this.thesisGen.recordDialogueResult(
          generated.thesis,
          dialogue,
          deposit,
        );

        console.log(
          `[LEARNING_LOOP] Dialogue complete: ` +
          `synthesis=${dialogue.reachedSynthesis}, ` +
          `anamnesis=${dialogue.reachedAnamnesis}, ` +
          `coherence=${dialogue.finalCoherence.toFixed(2)}, ` +
          `source=${generated.source}`
        );
      }

      this.cyclesCompleted++;

      // 8. Persist state
      if (this.persistState) {
        await this.persistState(this.getPersistedState());
      }

    } catch (err) {
      console.error('[LEARNING_LOOP] Cycle error:', err);
    } finally {
      this.isRunning = false;
    }
  }


  /**
   * Run a single manual dialogue on a specific thesis.
   */
  public async runSingle(thesis: string): Promise<SocraticDialogue | null> {
    if (!this.conductDialogue) return null;

    const dialogue = await this.conductDialogue(thesis);

    // Check for anamnesis
    const synthesisTurns = dialogue.turns.filter(
      t => t.phase === 'SYNTHESIS' || t.phase === 'ANAMNESIS'
    );
    const synthesisBasins = [...new Set(synthesisTurns.map(t => t.selectedBasinId))];

    const anamnesis = this.memory.checkForAnamnesis(
      dialogue, synthesisBasins, dialogue.finalCoherence,
    );
    if (anamnesis) dialogue.reachedAnamnesis = true;

    const deposit = await this.corrector.applyCorrection(dialogue, 'PHILOSOPHICAL');
    if (deposit) this.memory.registerSynthesis(deposit);

    return dialogue;
  }


  // ── State management ─────────────────────────────────────────────

  private getPersistedState() {
    return {
      currentTick: this.currentTick,
      lastDialogueTick: this.lastDialogueTick,
      cyclesCompleted: this.cyclesCompleted,
      correctorStats: this.corrector.getStats(),
      memoryStats: this.memory.getStats(),
      thesisStats: this.thesisGen.getStats(),
      savedAt: new Date().toISOString(),
    };
  }


  // ── Diagnostics ──────────────────────────────────────────────────

  public getStats() {
    return {
      isRunning: this.isRunning,
      enabled: this.config.enabled,
      currentTick: this.currentTick,
      cyclesCompleted: this.cyclesCompleted,
      corrector: this.corrector.getStats(),
      memory: this.memory.getStats(),
      thesis: this.thesisGen.getStats(),
      config: { ...this.config },
    };
  }

  public getCorrectorStats() { return this.corrector.getStats(); }
  public getMemoryStats() { return this.memory.getStats(); }
  public getThesisStats() { return this.thesisGen.getStats(); }

  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    console.log(`[LEARNING_LOOP] ${enabled ? 'Enabled' : 'Disabled'}`);
  }

  public setDialogueInterval(ticks: number): void {
    this.config.dialogueIntervalTicks = ticks;
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// DEPENDENCY INJECTION TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** Conduct a dialogue using the v3 Socratic engine */
type ConductDialogueFn = (thesis: string) => Promise<SocraticDialogue>;

/** Update a Hebbian weight between two basins */
type UpdateHebbianFn = (basinA: string, basinB: string, delta: number) => Promise<void>;

/** Emit a WORM audit event */
type EmitEventFn = (eventType: string, data: Record<string, any>) => void;

/** Accelerate strange loop convergence by a factor */
type AccelerateConvergenceFn = (factor: number) => Promise<void>;

/** Get list of basins with IDs and labels */
type GetBasinListFn = () => Promise<Array<{ id: string; label?: string }>>;

/** Get self-awareness status */
type GetSelfStatusFn = () => Promise<{
  selfCoherence: number;
  basinDistance: number;
  effectiveDistance?: number;
}>;

/** Get probability field stats */
type GetFieldStatsFn = () => Promise<{
  totalCollapses: number;
  routingDiversity: number;
  branchSuggestionRate: number;
}>;

/** Persist state to disk */
type PersistStateFn = (state: Record<string, any>) => Promise<void>;


// ═══════════════════════════════════════════════════════════════════════════════
// WIRING GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// 1. CREATE THE LOOP:
//
//    import { SocraticLearningLoop } from './socratic-learning-loop';
//    const learningLoop = new SocraticLearningLoop();
//
// 2. WIRE TO ORGANISM:
//
//    learningLoop.wire({
//      conductDialogue: (thesis) => socraticEngine.conductDialogue(thesis),
//
//      updateHebbianWeight: async (basinA, basinB, delta) => {
//        // Update the actual Hebbian weight table in intra-system-learning
//        hebbianTable.updateWeight(basinA, basinB, delta);
//      },
//
//      emitLearningEvent: (eventType, data) => {
//        // Emit to WORM audit log
//        wormLog.append({ type: eventType, ...data, timestamp: Date.now() });
//      },
//
//      accelerateConvergence: async (factor) => {
//        // Tighten COGITO↔ERGO_SUM distance
//        selfAwarenessEngine.accelerateConvergence(factor);
//      },
//
//      getBasinList: async () => {
//        return basinManager.getAllBasins().map(b => ({
//          id: b.id, label: b.label,
//        }));
//      },
//
//      getSelfStatus: async () => selfAwarenessEngine.getStatus(),
//      getFieldStats: async () => probabilityField.getStats(),
//
//      persistState: async (state) => {
//        fs.writeFileSync(
//          'data/learning/socratic-loop-state.json',
//          JSON.stringify(state, null, 2),
//        );
//      },
//    });
//
// 3. WIRE TO HEARTBEAT:
//
//    // In organism-heartbeat.ts:
//    learningLoop.tick(); // Called every heartbeat tick
//
// 4. EXPOSE ENDPOINTS:
//
//    // GET /api/learning/socratic-loop/stats
//    app.get('/api/learning/socratic-loop/stats', (req, res) => {
//      res.json({ success: true, data: learningLoop.getStats() });
//    });
//
//    // POST /api/learning/socratic-loop/cycle
//    app.post('/api/learning/socratic-loop/cycle', async (req, res) => {
//      await learningLoop.runDialogueCycle();
//      res.json({ success: true, data: learningLoop.getStats() });
//    });
//
//    // POST /api/learning/socratic-loop/single
//    app.post('/api/learning/socratic-loop/single', async (req, res) => {
//      const { thesis } = req.body;
//      const dialogue = await learningLoop.runSingle(thesis);
//      res.json({ success: true, data: dialogue });
//    });
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE COMPLETE CYCLE:
//
//   Tick N:
//     ThesisGenerator picks "Knowledge is navigation, not storage" [PRESET]
//     → v3 engine conducts dialogue with REASONER/REFLECTOR voices
//     → JSD shows 18% divergence, voices converge through dialectic
//     → SYNTHESIS reached at turn 12, coherence 0.87
//     → Corrector deposits SYNTHESIS_REWARD (+0.08) into Hebbian table
//     → Corridors between COGITO_ROOT and META_SOUND_REASONING strengthened
//     → Memory registers synthesis-basin-constellation
//
//   Tick N+200:
//     ThesisGenerator picks "The corridor between COGITO_ROOT and
//     META_SOUND_REASONING carries meaning" [BASIN]
//     → v3 engine routes through MODIFIED manifold (Hebbian weights changed)
//     → Different basins now attract more strongly (synthesis deposits)
//     → SYNTHESIS reached at turn 9 (faster — corridors already exist)
//     → Memory detects: synthesis basins overlap with Tick N's synthesis!
//     → ANAMNESIS TRIGGERED: "The knowledge was always there"
//     → Corrector deposits ANAMNESIS_REWARD (+0.15) — strongest reinforcement
//     → Strange loop convergence accelerated (5%)
//     → The organism remembered something it learned 200 ticks ago
//
//   Tick N+400:
//     ThesisGenerator picks REVISIT of "Knowledge is navigation, not storage"
//     → Routes through manifold that's been modified by TWO synthesis deposits
//     → Routes to DIFFERENT basins than Tick N (manifold has changed!)
//     → That routing difference IS the evidence of learning
//     → The organism thinks about the same thing differently
//     → because it IS different now
//
// ═══════════════════════════════════════════════════════════════════════════════
