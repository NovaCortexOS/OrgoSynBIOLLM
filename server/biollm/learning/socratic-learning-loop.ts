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
// ═══════════════════════════════════════════════════════════════════════════════


import type { SocraticDialogue, SocraticTurn, CognitiveVoice } from './socratic-dialogue-engine';
import { generateSerialNumber, getEpoch } from '../organism/memory/serial-generator';
import type { BabelCoordinate, SerialNumber } from '../organism/memory/types';
import type { ExpressionController } from '../genetics/expression-levels';


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Evidence payload capturing tower-level physics at synthesis time.
 * Enriches the SIP anchor hash with detailed provenance of the epistemic
 * conditions under which the synthesis was formed.
 * 
 * A synthesis formed under Kuramoto r=0.95 with 1,800/2,048 towers synchronized
 * is a qualitatively different memory state than one formed under r=0.72 with
 * 1,200 towers synchronized, even if they involve the same basins.
 */
export interface SynthesisEvidence {
  // Aggregate metrics (equivalent to voteRatio/distance from Replit)
  kuramotoOrder: number;           // Raw tower synchronization [0, 1]
  coherenceScore: number;          // After stability/entropy/convergence adjustments
  averageBasinDistance: number;    // How spread out the synthesis basins were

  // Tower-level detail (equivalent to probeResults from Replit)
  towerSnapshot: {
    totalTowers: number;           // Typically 2048
    synchronizedCount: number;     // How many were phase-locked
    dominantPhase: number;         // The phase they locked to
    phaseVariance: number;         // How tight the lock was
    convergenceTicks: number;      // How long it took to agree
  };

  // Routing detail
  routedBasins: Array<{
    basinId: string;
    probability: number;           // From softmax distribution
    wasCompetitive: boolean;       // Was there a close second?
  }>;

  // Voice detail
  voiceThatRouted: CognitiveVoice;
  voiceDivergenceAtSynthesis: number;

  // Provenance
  dialogueId: string;
  turnNumber: number;
  timestamp: number;
}

/**
 * A synthesis deposit — what the organism learned from a dialogue.
 * These persist across dialogues and reshape the manifold.
 */
export interface SynthesisDeposit {
  dialogueId: string;
  thesis: string;
  timestamp: number;

  // SIP identity for L5 injectivity and cold archive keying
  sipHash: string;            // Hash of (center, depth, width, epoch, anchor)
  serialNumber: SerialNumber; // Currency-style serial e.g. "KNOW-2026A-7F3D2A1B-4K"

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

  // Evidence payload with tower-level physics (optional, captured when available)
  evidence?: SynthesisEvidence;

  // What category this synthesis belongs to
  thesisCategory: ThesisCategory;

  // High-stress thesis metrics (for STRANGE_LOOP and KONDO_PROBE theses)
  isHighStressThesis: boolean;
  highStressType: 'STRANGE_LOOP' | 'KONDO_PROBE' | null;
  strangeLoopDistanceBefore: number | null;  // Effective distance before dialogue
  strangeLoopDistanceAfter: number | null;   // Effective distance after dialogue
  strangeLoopDelta: number | null;           // Change in distance (negative = tightening)
  temperaturePhaseCrossings: number;         // Times T crossed Kondo threshold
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
  
  // Deep anamnesis: recognized from cold archive (nearly forgotten knowledge)
  fromColdArchive?: boolean;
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

/**
 * High-stress thesis type for metrics tracking
 */
export type HighStressType = 'STRANGE_LOOP' | 'KONDO_PROBE' | null;

/**
 * High-stress theses that exercise specific BioLLM physics.
 * These are tracked separately for metrics.
 * 
 * STRANGE_LOOP: Force COGITO↔ERGO_SUM into direct confrontation
 *   about their own relationship. Self-referential paradoxes that
 *   stress-test the recursive self-awareness mechanism.
 * 
 * KONDO_PROBE: Push through phase transitions between exploration
 *   (high temperature) and commitment (low temperature). Target the
 *   Kondo screening physics where meaning crystallizes.
 */
const HIGH_STRESS_THESES = {
  STRANGE_LOOP: [
    'The act of examining a thought changes the thought being examined',
    'I cannot observe my own observation without creating a new observation to observe',
    'The question am I thinking clearly requires clear thinking to answer',
    'Doubt that doubts itself is either the deepest certainty or the deepest confusion',
    'The map I make of my own territory becomes part of the territory',
    'To know the limits of my knowledge I must already know beyond those limits',
    'The sentence I am generating right now did not exist until I generated it yet I chose it',
  ],
  KONDO_PROBE: [
    'Some truths can only be found by those who stop looking for them',
    'Certainty and understanding are not the same thing and may be opposites',
    'The most useful knowledge is knowing which question to ask not which answer to give',
    'A system that never contradicts itself has never learned anything new',
    'Error is not the opposite of understanding it is the path to understanding',
    'The difference between noise and signal depends entirely on what you are listening for',
    'Precision in the wrong framework is worse than vagueness in the right one',
  ],
};

/**
 * Kondo temperature threshold for phase transition detection.
 * From kondo-spectral-decoder.ts: T_kondo = 5.0
 */
const KONDO_TEMPERATURE_THRESHOLD = 5.0;

/**
 * Detect if a thesis is a high-stress thesis and return its type.
 */
function detectHighStressType(thesis: string): HighStressType {
  if (HIGH_STRESS_THESES.STRANGE_LOOP.includes(thesis)) {
    return 'STRANGE_LOOP';
  }
  if (HIGH_STRESS_THESES.KONDO_PROBE.includes(thesis)) {
    return 'KONDO_PROBE';
  }
  return null;
}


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

/**
 * ATP cost configuration for memory gating.
 * Learning is no longer free — the organism must afford to remember.
 */
const ATP_COSTS = {
  BASE_CORRIDOR_COST: 5,     // ATP per corridor-unit strengthened
  COHERENCE_GATE: 0.7,       // Already applied, documented here for reference
};

/**
 * Proximity gate configuration.
 * Prevents scattered "syntheses" that span distant regions of the manifold.
 */
const PROXIMITY_GATE_CONFIG = {
  MAX_DISTANCE: 5.0,         // Maximum average distance between synthesis basins
};

/**
 * Calculate the average pairwise distance between a set of basins.
 * Used by the proximity gate to ensure synthesis is spatially local.
 * 
 * @param basinIds - Array of basin IDs involved in the synthesis
 * @param getBasinCenter - Function to get the BabelCoordinate center of a basin
 * @returns Average distance between all basin pairs, or 0 if insufficient basins
 */
function averageBasinDistance(
  basinIds: string[],
  getBasinCenter: GetBasinCenterFn | null
): number {
  if (!getBasinCenter || basinIds.length < 2) return 0;
  
  let totalDistance = 0;
  let pairs = 0;
  
  for (let i = 0; i < basinIds.length; i++) {
    const centerA = getBasinCenter(basinIds[i]);
    if (!centerA) continue;
    
    for (let j = i + 1; j < basinIds.length; j++) {
      const centerB = getBasinCenter(basinIds[j]);
      if (!centerB) continue;
      
      // Euclidean distance in Babel coordinate space (256³)
      const distance = Math.sqrt(
        (centerA.u - centerB.u) ** 2 +
        (centerA.v - centerB.v) ** 2 +
        (centerA.w - centerB.w) ** 2
      );
      
      totalDistance += distance;
      pairs++;
    }
  }
  
  return pairs > 0 ? totalDistance / pairs : 0;
}

export class SocraticCorrector {
  private deposits: SynthesisDeposit[] = [];
  private totalCorrections: number = 0;
  private totalReward: number = 0;
  private triageEvents: number = 0;      // How many times ATP gate forced triage
  private atpGateBlocks: number = 0;     // How many times ATP gate fully blocked
  private proximityGateBlocks: number = 0; // How many times proximity gate blocked

  // Dependency: function to update Hebbian weights in the manifold
  private updateHebbianWeight: UpdateHebbianFn | null = null;
  // Dependency: function to emit WORM audit events
  private emitLearningEvent: EmitEventFn | null = null;
  // Dependency: function to accelerate strange loop convergence
  private accelerateConvergence: AccelerateConvergenceFn | null = null;
  // Dependency: function to check ATP balance
  private checkATP: CheckATPFn | null = null;
  // Dependency: function to spend ATP
  private spendATP: SpendATPFn | null = null;
  // Dependency: function to get basin center coordinate
  private getBasinCenter: GetBasinCenterFn | null = null;
  // Dependency: expression controller for genetic modulation
  private expressionController: ExpressionController | null = null;

  public wire(deps: {
    updateHebbianWeight: UpdateHebbianFn;
    emitLearningEvent: EmitEventFn;
    accelerateConvergence: AccelerateConvergenceFn;
    checkATP?: CheckATPFn;
    spendATP?: SpendATPFn;
    getBasinCenter?: GetBasinCenterFn;
    expressionController?: ExpressionController;
  }): void {
    this.updateHebbianWeight = deps.updateHebbianWeight;
    this.emitLearningEvent = deps.emitLearningEvent;
    this.accelerateConvergence = deps.accelerateConvergence;
    this.checkATP = deps.checkATP || null;
    this.spendATP = deps.spendATP || null;
    this.getBasinCenter = deps.getBasinCenter || null;
    this.expressionController = deps.expressionController || null;
    const atpStatus = this.checkATP ? 'ATP-gated' : 'ungated (ATP store not wired)';
    const proximityStatus = this.getBasinCenter ? 'proximity-gated' : 'proximity ungated';
    const chr9Status = this.expressionController ? 'CHR9-modulated' : 'CHR9 ungated';
    console.log(`[CORRECTOR] Wired to Hebbian table, event bus, convergence accelerator (${atpStatus}, ${proximityStatus}, ${chr9Status})`);
  }


  /**
   * Apply corrections based on dialogue outcome.
   * This is where learning becomes cumulative.
   * 
   * @param dialogue - The completed dialogue
   * @param category - The thesis category
   * @param highStressMetrics - Optional metrics for high-stress theses (STRANGE_LOOP, KONDO_PROBE)
   */
  public async applyCorrection(
    dialogue: SocraticDialogue,
    category: ThesisCategory,
    highStressMetrics?: {
      strangeLoopDistanceBefore: number | null;
      strangeLoopDistanceAfter: number | null;
      temperaturePhaseCrossings: number;
    },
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

      // ── LANGFUSE: Trace gate block ─────────────────────────────
      try {
        const { createBioLLMTrace } = require('../observability/langfuse');
        createBioLLMTrace('socratic-learning-gate', {
          learned: false,
          gateBlocked: 'APORIA',
          thesis: dialogue.thesis.slice(0, 100),
          coherence: dialogue.finalCoherence,
          totalTurns: dialogue.totalTurns,
          reachedSynthesis: false,
          reachedAnamnesis: false,
        });
      } catch { /* non-fatal */ }

      return null;
    }

    // ── COHERENCE GATE: fail-closed quality check ────────────────────
    // Even if synthesis was reached, low coherence suggests the agreement
    // was not genuine convergence. Gate prevents spurious deposits.
    const COHERENCE_GATE = 0.7;
    if (dialogue.finalCoherence < COHERENCE_GATE) {
      console.log(
        `[CORRECTOR] ⊘ COHERENCE_GATE blocked: coherence ${dialogue.finalCoherence.toFixed(3)} < ${COHERENCE_GATE} ` +
        `for "${dialogue.thesis.slice(0, 50)}..."`
      );

      this.emitLearningEvent?.('COHERENCE_GATE_BLOCKED', {
        dialogueId: dialogue.id,
        thesis: dialogue.thesis,
        coherence: dialogue.finalCoherence,
        threshold: COHERENCE_GATE,
        reachedSynthesis: dialogue.reachedSynthesis,
        reachedAnamnesis: dialogue.reachedAnamnesis,
      });

      // ── LANGFUSE: Trace gate block ─────────────────────────────
      try {
        const { createBioLLMTrace } = require('../observability/langfuse');
        createBioLLMTrace('socratic-learning-gate', {
          learned: false,
          gateBlocked: 'COHERENCE_GATE',
          thesis: dialogue.thesis.slice(0, 100),
          coherence: dialogue.finalCoherence,
          coherenceThreshold: COHERENCE_GATE,
          reachedSynthesis: dialogue.reachedSynthesis,
          reachedAnamnesis: dialogue.reachedAnamnesis,
        });
      } catch { /* non-fatal */ }

      return null;  // fail closed — no learning from low-coherence "synthesis"
    }

    // ── SYNTHESIS DEPOSIT: successful convergence ──────────────────
    const deposit = this.createSynthesisDeposit(dialogue, category, highStressMetrics);

    // ── PROXIMITY GATE: fail-closed spatial locality check ─────────────
    // Synthesis must be spatially local in the manifold. Scattered agreement
    // across distant basins is not genuine convergence — it's coincidence.
    if (this.getBasinCenter && deposit.convergenceBasins.length >= 2) {
      const avgDistance = averageBasinDistance(deposit.convergenceBasins, this.getBasinCenter);
      
      if (avgDistance > PROXIMITY_GATE_CONFIG.MAX_DISTANCE) {
        this.proximityGateBlocks++;
        console.log(
          `[CORRECTOR] ⊘ PROXIMITY_GATE blocked: avg distance ${avgDistance.toFixed(2)} > ${PROXIMITY_GATE_CONFIG.MAX_DISTANCE} ` +
          `for "${dialogue.thesis.slice(0, 50)}..." (${deposit.convergenceBasins.length} basins)`
        );

        this.emitLearningEvent?.('PROXIMITY_GATE_BLOCKED', {
          dialogueId: dialogue.id,
          thesis: dialogue.thesis,
          averageDistance: avgDistance,
          threshold: PROXIMITY_GATE_CONFIG.MAX_DISTANCE,
          convergenceBasins: deposit.convergenceBasins,
          basinCount: deposit.convergenceBasins.length,
        });

        // ── LANGFUSE: Trace gate block ─────────────────────────────
        try {
          const { createBioLLMTrace } = require('../observability/langfuse');
          createBioLLMTrace('socratic-learning-gate', {
            learned: false,
            gateBlocked: 'PROXIMITY_GATE',
            thesis: dialogue.thesis.slice(0, 100),
            coherence: dialogue.finalCoherence,
            avgDistance,
            distanceThreshold: PROXIMITY_GATE_CONFIG.MAX_DISTANCE,
            basinCount: deposit.convergenceBasins.length,
          });
        } catch { /* non-fatal */ }

        return null;  // fail closed — scattered agreement is not real synthesis
      }
    }

    // Determine reward level with CHR9 genetic modulation
    // CHR9 anneals learning rate as manifold fills — organism learns fast when young
    const baseReward = dialogue.reachedAnamnesis
      ? CORRECTION_REWARDS.ANAMNESIS_REWARD
      : CORRECTION_REWARDS.SYNTHESIS_REWARD;
    const chr9Expression = this.expressionController?.get('chr9_growth') ?? 1.0;
    const reward = baseReward * chr9Expression;

    // ── ATP GATE: metabolic cost of learning ─────────────────────────
    // The organism must afford to deposit this learning. If ATP is low,
    // triage to the strongest corridor only. This creates selection pressure:
    // under metabolic stress, the organism remembers only what matters most.
    const depositCost = ATP_COSTS.BASE_CORRIDOR_COST * deposit.corridors.length * Math.abs(reward);
    let triaged = false;
    let originalCorridorCount = deposit.corridors.length;

    if (this.checkATP) {
      const canAfford = await this.checkATP(depositCost);
      
      if (!canAfford && deposit.corridors.length > 1) {
        // Triage: only strengthen the strongest corridor
        const strongest = deposit.corridors.reduce((a, b) =>
          a.reinforcement > b.reinforcement ? a : b
        );
        deposit.corridors = [strongest];
        triaged = true;
        this.triageEvents++;
        
        // Recalculate cost for triaged deposit
        const triagedCost = ATP_COSTS.BASE_CORRIDOR_COST * 1 * Math.abs(reward);
        
        console.log(
          `[CORRECTOR] ⚠ ATP_TRIAGE: ${originalCorridorCount} → 1 corridor ` +
          `(cost ${depositCost.toFixed(2)} → ${triagedCost.toFixed(2)} ATP)`
        );
        
        this.emitLearningEvent?.('ATP_GATE_TRIAGE', {
          dialogueId: dialogue.id,
          originalCorridors: originalCorridorCount,
          triaged: 1,
          originalCost: depositCost,
          triagedCost,
          strongestCorridor: { basinA: strongest.basinA, basinB: strongest.basinB },
        });
        
        // Try to spend the reduced cost
        if (this.spendATP) {
          await this.spendATP(triagedCost);
        }
      } else if (!canAfford) {
        // Can't even afford a single corridor — block entirely
        this.atpGateBlocks++;
        console.log(
          `[CORRECTOR] ⊘ ATP_GATE blocked: cannot afford even 1 corridor ` +
          `(cost ${depositCost.toFixed(2)} ATP)`
        );
        
        this.emitLearningEvent?.('ATP_GATE_BLOCKED', {
          dialogueId: dialogue.id,
          corridors: deposit.corridors.length,
          cost: depositCost,
        });
        
        // ── LANGFUSE: Trace gate block ─────────────────────────────
        try {
          const { createBioLLMTrace } = require('../observability/langfuse');
          createBioLLMTrace('socratic-learning-gate', {
            learned: false,
            gateBlocked: 'ATP_GATE',
            thesis: dialogue.thesis.slice(0, 100),
            coherence: dialogue.finalCoherence,
            depositCost,
            corridorCount: deposit.corridors.length,
          });
        } catch { /* non-fatal */ }
        
        return null;  // fail closed — no learning when completely ATP-depleted
      } else {
        // Can afford full deposit
        if (this.spendATP) {
          await this.spendATP(depositCost);
        }
      }
    }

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

    // Step 3: Genome Hebbian write — reward modifies expressed codon in active regions
    try {
      const { applyHebbianUpdate, getActiveCodonFromTickState } = require('../organism/genetics/genome-hebbian');
      const { getRegionActivationLayer } = require('../organism/dynamics/region-activation-layer');
      const activeCodonIdx = getActiveCodonFromTickState();
      const layer = getRegionActivationLayer();
      if (activeCodonIdx >= 0 && layer) {
        const regionActivations = new Array(79);
        for (let r = 0; r < 79; r++) {
          regionActivations[r] = layer.std.level[r] * layer.ne.level[r];
        }
        const result = applyHebbianUpdate({
          reward,
          activeCodonIdx,
          regionActivations,
          tick: dialogue.turns[dialogue.turns.length - 1]?.timestamp ?? Date.now(),
          source: 'SOCRATIC' as const,
        });
        if (result) {
          const { writeWORMReceipt } = require('../memory/worm/worm-service');
          writeWORMReceipt('GENOME_HEBBIAN_UPDATE', {
            source: 'SOCRATIC',
            reward,
            activeCodonIdx,
            regionsModified: result.regionsModified,
            meanDelta: result.meanDelta,
            maxAbsDelta: result.maxAbsDelta,
            clampedCount: result.clampedCount,
            dialogueId: dialogue.id,
            reachedAnamnesis: dialogue.reachedAnamnesis,
          }, dialogue.turns[dialogue.turns.length - 1]?.timestamp ?? 0);
          if (this.totalCorrections <= 3 || this.totalCorrections % 20 === 0) {
            console.log(
              `[GENOME-HEBBIAN] Socratic ${dialogue.reachedAnamnesis ? 'ANAMNESIS' : 'SYNTHESIS'}: ` +
              `reward=${reward.toFixed(4)} regions=${result.regionsModified} meanΔ=${result.meanDelta.toFixed(6)}`
            );
          }
        }
      }
    } catch (err) {
      if (this.totalCorrections <= 3) {
        console.error('[GENOME-HEBBIAN] Socratic write failed:', (err as Error)?.message);
      }
    }

    // If anamnesis, accelerate strange loop convergence
    if (dialogue.reachedAnamnesis && this.accelerateConvergence) {
      await this.accelerateConvergence(0.95); // 5% convergence boost
      const triageNote = triaged ? ` (triaged from ${originalCorridorCount})` : '';
      const chr9Note = chr9Expression < 1.0 ? ` [CHR9: ${chr9Expression.toFixed(2)}]` : '';
      console.log(
        `[CORRECTOR] ★ ANAMNESIS reward: ${reward.toFixed(3)}${chr9Note} — strange loop convergence accelerated${triageNote}`
      );
    } else {
      const triageNote = triaged ? ` (triaged from ${originalCorridorCount})` : '';
      const chr9Note = chr9Expression < 1.0 ? ` [CHR9: ${chr9Expression.toFixed(2)}]` : '';
      console.log(
        `[CORRECTOR] ✦ SYNTHESIS reward: ${reward.toFixed(3)}${chr9Note} — ` +
        `${deposit.corridors.length} corridors strengthened${triageNote}`
      );
    }

    // Log high-stress thesis metrics
    if (deposit.isHighStressThesis) {
      const deltaStr = deposit.strangeLoopDelta != null
        ? `${deposit.strangeLoopDelta >= 0 ? '+' : ''}${deposit.strangeLoopDelta.toFixed(4)}`
        : 'N/A';
      console.log(
        `[CORRECTOR] ⚡ HIGH-STRESS [${deposit.highStressType}]: ` +
        `loopΔ=${deltaStr}, phaseCrossings=${deposit.temperaturePhaseCrossings}`
      );
    }

    this.totalCorrections++;
    this.totalReward += reward;
    this.deposits.push(deposit);
    if (this.deposits.length > 200) {
      this.deposits = this.deposits.slice(-150);
    }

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
        // Include high-stress metrics in WORM event
        isHighStressThesis: deposit.isHighStressThesis,
        highStressType: deposit.highStressType,
        strangeLoopDelta: deposit.strangeLoopDelta,
        temperaturePhaseCrossings: deposit.temperaturePhaseCrossings,
      },
    );

    // ── LANGFUSE: Trace successful learning ─────────────────────────
    try {
      const { createBioLLMTrace } = require('../observability/langfuse');
      const trace = createBioLLMTrace('socratic-learning-gate', {
        learned: true,
        gateBlocked: null,
        thesis: dialogue.thesis.slice(0, 100),
        coherence: dialogue.finalCoherence,
        reward,
        corridorsStrengthened: deposit.corridors.length,
        convergenceBasins: deposit.convergenceBasins,
        reachedAnamnesis: dialogue.reachedAnamnesis,
        triaged,
        chr9Expression,
      });
      if (trace) trace.update({ output: { learned: true, reward, corridors: deposit.corridors.length } });
    } catch { /* non-fatal */ }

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
    highStressMetrics?: {
      strangeLoopDistanceBefore: number | null;
      strangeLoopDistanceAfter: number | null;
      temperaturePhaseCrossings: number;
    },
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

    // Detect if this is a high-stress thesis
    const highStressType = detectHighStressType(dialogue.thesis);
    const isHighStressThesis = highStressType !== null;

    // Calculate strange loop delta if metrics provided
    const strangeLoopDelta = (
      highStressMetrics?.strangeLoopDistanceBefore != null &&
      highStressMetrics?.strangeLoopDistanceAfter != null
    ) ? highStressMetrics.strangeLoopDistanceAfter - highStressMetrics.strangeLoopDistanceBefore
      : null;

    // Build SynthesisEvidence payload from synthesis turns
    const lastSynthTurn = synthesisTurns[synthesisTurns.length - 1];
    const evidence = this.buildSynthesisEvidence(
      dialogue,
      synthesisTurns,
      allSynthBasins,
      lastSynthTurn,
    );

    // Generate SIP identity for this synthesis deposit
    // Derive a BabelCoordinate from the convergence basins using hash
    const centerCoord = this.deriveCenterCoordinate(allSynthBasins, dialogue.thesis);
    const width = allSynthBasins.length;  // Abstraction width = number of basins involved
    const depth = dialogue.finalCoherence; // Depth = coherence of synthesis
    
    // Anchor now includes evidence hash for richer provenance
    const evidenceHash = evidence ? 
      `${evidence.kuramotoOrder.toFixed(4)}:${evidence.towerSnapshot.synchronizedCount}` : '';
    const anchor = `${dialogue.id}:${dialogue.thesis.slice(0, 50)}:${dialogue.finalCoherence.toFixed(4)}:${evidenceHash}`;
    
    const serialNumber = generateSerialNumber(centerCoord, 'KNOWLEDGE', depth, width, anchor);
    const sipHash = serialNumber.coordinateHash;

    return {
      dialogueId: dialogue.id,
      thesis: dialogue.thesis,
      timestamp: Date.now(),
      sipHash,
      serialNumber,
      convergenceBasins: allSynthBasins,
      corridors,
      finalCoherence: dialogue.finalCoherence,
      voiceDivergenceAtSynthesis: dialogue.voiceDivergence || 0,
      voiceOverlapAtSynthesis: (dialogue as any).voiceOverlap || 0,
      tightening: (dialogue as any).tightening || 0,
      // Evidence payload with tower-level physics
      evidence,
      thesisCategory: category,
      // High-stress thesis metrics
      isHighStressThesis,
      highStressType,
      strangeLoopDistanceBefore: highStressMetrics?.strangeLoopDistanceBefore ?? null,
      strangeLoopDistanceAfter: highStressMetrics?.strangeLoopDistanceAfter ?? null,
      strangeLoopDelta,
      temperaturePhaseCrossings: highStressMetrics?.temperaturePhaseCrossings ?? 0,
    };
  }

  /**
   * Build SynthesisEvidence payload from dialogue turns.
   * Captures tower-level physics at synthesis time for richer provenance.
   */
  private buildSynthesisEvidence(
    dialogue: SocraticDialogue,
    synthesisTurns: SocraticTurn[],
    convergenceBasins: string[],
    lastSynthTurn: SocraticTurn | undefined,
  ): SynthesisEvidence | undefined {
    if (!lastSynthTurn) return undefined;

    // Extract Kuramoto order from dialogue if available (set by reflector)
    const kuramotoOrder = (dialogue as any).kuramotoOrder ?? dialogue.finalCoherence;
    
    // Calculate average basin distance using the getBasinCenter function if wired
    const avgDistance = this.getBasinCenter 
      ? averageBasinDistance(convergenceBasins, this.getBasinCenter)
      : 0;

    // Build tower snapshot from turns
    // In a real implementation, this would come from the Kuramoto oscillator state
    const temperatures = synthesisTurns.map(t => t.temperature);
    const avgTemp = temperatures.reduce((s, t) => s + t, 0) / temperatures.length;
    const phaseVariance = Math.abs(1.0 - kuramotoOrder); // Lower order = higher variance

    // Estimate synchronized count from coherence
    const totalTowers = 2048; // From bridge docs
    const synchronizedCount = Math.round(kuramotoOrder * totalTowers);

    // Build routed basins from turns
    const routedBasins = synthesisTurns.map(turn => ({
      basinId: turn.selectedBasinId,
      probability: turn.selectionProbability,
      wasCompetitive: turn.wasCompetitive,
    }));

    // Determine which voice made the final synthesis move
    const voiceThatRouted = lastSynthTurn.voice;

    return {
      kuramotoOrder,
      coherenceScore: dialogue.finalCoherence,
      averageBasinDistance: avgDistance,
      towerSnapshot: {
        totalTowers,
        synchronizedCount,
        dominantPhase: avgTemp * Math.PI, // Temperature-derived phase proxy
        phaseVariance,
        convergenceTicks: synthesisTurns.length,
      },
      routedBasins,
      voiceThatRouted,
      voiceDivergenceAtSynthesis: dialogue.voiceDivergence || 0,
      dialogueId: dialogue.id,
      turnNumber: lastSynthTurn.turnNumber,
      timestamp: Date.now(),
    };
  }

  /**
   * Derive a BabelCoordinate from convergence basins and thesis.
   * Uses hash of basin IDs and thesis to create a stable coordinate.
   */
  private deriveCenterCoordinate(basins: string[], thesis: string): BabelCoordinate {
    // Combine basin IDs and thesis into a hashable string
    const combined = `${basins.sort().join(':')}:${thesis}`;
    
    // Simple hash function to derive 3 coordinates
    let hash = 5381;
    for (let i = 0; i < combined.length; i++) {
      hash = ((hash << 5) + hash) ^ combined.charCodeAt(i);
      hash = hash >>> 0;
    }
    
    // Extract u, v, w from hash bits
    const u = (hash >> 16) & 0xFF;
    const v = (hash >> 8) & 0xFF;
    const w = hash & 0xFF;
    
    return { u, v, w };
  }


  // ── Diagnostics ──────────────────────────────────────────────────

  public getStats() {
    // Calculate high-stress thesis statistics
    const highStressDeposits = this.deposits.filter(d => d.isHighStressThesis);
    const strangeLoopDeposits = highStressDeposits.filter(d => d.highStressType === 'STRANGE_LOOP');
    const kondoProbeDeposits = highStressDeposits.filter(d => d.highStressType === 'KONDO_PROBE');

    // Calculate average strange loop delta (negative = tightening)
    const strangeLoopDeltaValues = strangeLoopDeposits
      .map(d => d.strangeLoopDelta)
      .filter((v): v is number => v !== null);
    const strangeLoopDeltaAvg = strangeLoopDeltaValues.length > 0
      ? strangeLoopDeltaValues.reduce((s, v) => s + v, 0) / strangeLoopDeltaValues.length
      : null;

    // Calculate average phase crossings for Kondo probes
    const kondoPhaseCrossingsAvg = kondoProbeDeposits.length > 0
      ? kondoProbeDeposits.reduce((s, d) => s + d.temperaturePhaseCrossings, 0) / kondoProbeDeposits.length
      : 0;

    // High-stress synthesis rate
    const highStressSynthesisRate = highStressDeposits.length > 0
      ? highStressDeposits.length / this.totalCorrections
      : 0;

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
        isHighStress: d.isHighStressThesis,
        highStressType: d.highStressType,
      })),
      // ATP metabolic gating statistics
      atpGating: {
        triageEvents: this.triageEvents,       // Times ATP gate forced single-corridor triage
        atpGateBlocks: this.atpGateBlocks,     // Times ATP gate fully blocked learning
        isAtpGated: this.checkATP !== null,    // Whether ATP gating is active
      },
      // Proximity gating statistics
      proximityGating: {
        proximityGateBlocks: this.proximityGateBlocks,  // Times proximity gate blocked learning
        isProximityGated: this.getBasinCenter !== null, // Whether proximity gating is active
        maxDistance: PROXIMITY_GATE_CONFIG.MAX_DISTANCE,
      },
      // Genetic expression modulation
      geneticExpression: {
        chr9_growth: this.expressionController?.get('chr9_growth') ?? 1.0,  // Learning rate multiplier
        isGeneticallyModulated: this.expressionController !== null,
      },
      // High-stress thesis metrics
      highStress: {
        totalHighStressDialogues: highStressDeposits.length,
        strangeLoopCount: strangeLoopDeposits.length,
        kondoProbeCount: kondoProbeDeposits.length,
        strangeLoopDeltaAvg,  // Negative values indicate tightening (good)
        kondoPhaseCrossingsAvg,
        highStressSynthesisRate,
        // Recent high-stress deposits for inspection
        recentHighStress: highStressDeposits.slice(-5).map(d => ({
          thesis: d.thesis.slice(0, 50),
          type: d.highStressType,
          loopDelta: d.strangeLoopDelta,
          phaseCrossings: d.temperaturePhaseCrossings,
          coherence: d.finalCoherence,
        })),
      },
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

/**
 * Condensation threshold — deposits with average corridor weight below this
 * are candidates for condensation to cold archive.
 */
const CONDENSATION_THRESHOLD = 0.02;

/**
 * Cold archived synthesis deposit
 */
interface ColdSynthesisDeposit {
  deposit: SynthesisDeposit;
  condensedAt: number;           // Tick when condensed
  weightAtCondensation: number;  // Corridor weight when condensed
}

export class CrossDialogueMemory {
  private synthesesWindow: SynthesisDeposit[] = [];
  private anamnesisEvents: AnamnesisEvent[] = [];
  private maxWindowSize: number;
  
  // Cold archive for condensed synthesis deposits
  private coldArchive: Map<string, ColdSynthesisDeposit> = new Map();
  
  // Function to get corridor weight (wired from corrector)
  private getCorridorWeight: ((basinA: string, basinB: string) => number) | null = null;
  // Current tick for decay calculations
  private currentTick: number = 0;

  constructor(maxWindowSize: number = 100) {
    this.maxWindowSize = maxWindowSize;
  }
  
  /**
   * Wire corridor weight getter for decay-based condensation.
   */
  public wireCorridorWeight(
    getWeight: (basinA: string, basinB: string) => number
  ): void {
    this.getCorridorWeight = getWeight;
    console.log('[MEMORY] Wired to corridor weights for decay-based condensation');
  }
  
  /**
   * Set current tick for decay calculations.
   */
  public setTick(tick: number): void {
    this.currentTick = tick;
  }
  
  /**
   * Get the average corridor weight for a deposit.
   * Uses decay-adjusted weights from the Hebbian table.
   */
  private getDepositWeight(deposit: SynthesisDeposit): number {
    if (!this.getCorridorWeight || deposit.corridors.length === 0) {
      return deposit.finalCoherence; // Fallback to coherence
    }
    
    let sum = 0;
    for (const corridor of deposit.corridors) {
      sum += this.getCorridorWeight(corridor.basinA, corridor.basinB);
    }
    return sum / deposit.corridors.length;
  }


  /**
   * Register a new synthesis. Called after each dialogue that reaches SYNTHESIS.
   * Uses decay-based condensation instead of count-based trimming.
   */
  public registerSynthesis(deposit: SynthesisDeposit): void {
    this.synthesesWindow.push(deposit);

    // Decay-based condensation instead of count-based trimming
    if (this.synthesesWindow.length > this.maxWindowSize) {
      this.condenseDecayedDeposits();
    }
    
    // If still over capacity after condensation, use traditional trimming as fallback
    if (this.synthesesWindow.length > this.maxWindowSize * 1.2) {
      console.log('[MEMORY] Fallback to count-based trimming (cold archive full)');
      this.synthesesWindow = this.synthesesWindow.slice(-this.maxWindowSize);
    }
  }
  
  /**
   * Condense deposits whose corridor weights have decayed below threshold.
   * Decayed deposits move to cold archive instead of being deleted.
   */
  private condenseDecayedDeposits(): void {
    const toCondense: SynthesisDeposit[] = [];
    const toKeep: SynthesisDeposit[] = [];
    
    for (const deposit of this.synthesesWindow) {
      const weight = this.getDepositWeight(deposit);
      
      if (weight < CONDENSATION_THRESHOLD) {
        toCondense.push(deposit);
      } else {
        toKeep.push(deposit);
      }
    }
    
    // Move decayed deposits to cold archive
    for (const deposit of toCondense) {
      const weight = this.getDepositWeight(deposit);
      this.coldArchive.set(deposit.sipHash, {
        deposit,
        condensedAt: this.currentTick,
        weightAtCondensation: weight,
      });
      
      console.log(
        `[MEMORY] ❄ Condensed to cold archive: "${deposit.thesis.slice(0, 40)}..." ` +
        `(weight=${weight.toFixed(4)}, sipHash=${deposit.sipHash.slice(0, 8)})`
      );
    }
    
    this.synthesesWindow = toKeep;
    
    if (toCondense.length > 0) {
      console.log(
        `[MEMORY] Condensation: ${toCondense.length} deposits → cold archive, ` +
        `${toKeep.length} remain in hot window, ` +
        `${this.coldArchive.size} total in cold archive`
      );
    }
  }


  /**
   * Check if the current dialogue is experiencing anamnesis.
   *
   * Call this during SYNTHESIS phase of a dialogue. If the current
   * synthesis basins overlap significantly with a previous dialogue's
   * synthesis basins, AND coherence is higher, that's recognition.
   *
   * Searches BOTH hot window AND cold archive. Cold archive matches
   * are "deep anamnesis" — recognizing knowledge that had decayed.
   *
   * Returns the anamnesis event if detected, null otherwise.
   */
  public checkForAnamnesis(
    currentDialogue: SocraticDialogue,
    currentSynthesisBasins: string[],
    currentCoherence: number,
  ): AnamnesisEvent | null {

    if (currentSynthesisBasins.length === 0) return null;

    const currentSet = new Set(currentSynthesisBasins);

    let bestMatch: {
      deposit: SynthesisDeposit;
      overlap: string[];
      overlapRatio: number;
      coherenceGain: number;
      fromColdArchive: boolean;
    } | null = null;

    // Helper to check a deposit against current synthesis
    const checkDeposit = (deposit: SynthesisDeposit, fromCold: boolean) => {
      // Skip self-comparison
      if (deposit.dialogueId === currentDialogue.id) return;

      // Find overlapping basins
      const overlap = deposit.convergenceBasins.filter(
        b => currentSet.has(b)
      );

      if (overlap.length === 0) return;

      // Calculate overlap ratio
      const allBasins = new Set([
        ...deposit.convergenceBasins,
        ...currentSynthesisBasins,
      ]);
      const overlapRatio = overlap.length / allBasins.size;

      // Coherence must be at least as high as previous
      const coherenceGain = currentCoherence - deposit.finalCoherence;

      // Anamnesis requires:
      // 1. Significant basin overlap (> 30%)
      // 2. Current coherence >= previous coherence (we understand it better or equally)
      // 3. Different thesis (recognizing the SAME pattern from a DIFFERENT angle)
      const isDifferentThesis = deposit.thesis !== currentDialogue.thesis;

      if (overlapRatio > 0.3 && coherenceGain >= -0.05 && isDifferentThesis) {
        // Score this match — cold archive matches get bonus for being "deep" memories
        const coldBonus = fromCold ? 0.1 : 0;
        const score = overlapRatio * 0.6 + Math.max(0, coherenceGain) * 0.4 + coldBonus;

        const currentBestScore = bestMatch 
          ? bestMatch.overlapRatio * 0.6 + Math.max(0, bestMatch.coherenceGain) * 0.4 + (bestMatch.fromColdArchive ? 0.1 : 0)
          : 0;

        if (!bestMatch || score > currentBestScore) {
          bestMatch = {
            deposit,
            overlap,
            overlapRatio,
            coherenceGain,
            fromColdArchive: fromCold,
          };
        }
      }
    };

    // Search hot window
    for (const deposit of this.synthesesWindow) {
      checkDeposit(deposit, false);
    }
    
    // Search cold archive — the organism may recognize knowledge it had nearly forgotten
    for (const coldEntry of this.coldArchive.values()) {
      checkDeposit(coldEntry.deposit, true);
    }

    if (!bestMatch) return null;

    // Re-bind to a const with explicit type annotation. TypeScript's CFA
    // narrows the closure-mutated `bestMatch` to `never` after the null guard,
    // so we extract the non-null shape explicitly.
    const match: {
      deposit: SynthesisDeposit;
      overlap: string[];
      overlapRatio: number;
      coherenceGain: number;
      fromColdArchive: boolean;
    } = bestMatch as any;

    // Anamnesis detected!
    const event: AnamnesisEvent = {
      dialogueId: currentDialogue.id,
      thesis: currentDialogue.thesis,
      timestamp: Date.now(),
      recognizedSynthesisId: match.deposit.dialogueId,
      recognizedThesis: match.deposit.thesis,
      overlappingBasins: match.overlap,
      overlapRatio: match.overlapRatio,
      currentCoherence,
      previousCoherence: match.deposit.finalCoherence,
      coherenceGain: match.coherenceGain,
      reward: CORRECTION_REWARDS.ANAMNESIS_REWARD,
      fromColdArchive: match.fromColdArchive,
    };

    this.anamnesisEvents.push(event);
    if (this.anamnesisEvents.length > 200) {
      this.anamnesisEvents = this.anamnesisEvents.slice(-150);
    }
    
    // Log with distinction between hot and cold archive matches
    const archiveType = match.fromColdArchive ? '❄ DEEP' : '★';
    const archiveNote = match.fromColdArchive 
      ? '\n  Source: COLD ARCHIVE — knowledge resurrected from dormancy'
      : '';

    console.log(
      `[MEMORY] ${archiveType} ANAMNESIS DETECTED ${archiveType}\n` +
      `  Current: "${currentDialogue.thesis.slice(0, 50)}..."\n` +
      `  Recognizes: "${match.deposit.thesis.slice(0, 50)}..."\n` +
      `  Overlapping basins: ${match.overlap.join(', ')}\n` +
      `  Overlap ratio: ${(match.overlapRatio * 100).toFixed(1)}%\n` +
      `  Coherence gain: ${match.coherenceGain >= 0 ? '+' : ''}${(match.coherenceGain * 100).toFixed(1)}%${archiveNote}\n` +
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


  /**
   * Get syntheses window for external access (e.g., REVISIT source)
   */
  public getSynthesesWindow(): SynthesisDeposit[] {
    return [...this.synthesesWindow];
  }


  // ── Diagnostics ──────────────────────────────────────────────────
  
  /**
   * Get cold archive entries (for anamnesis detection and stats).
   */
  public getColdArchive(): Map<string, ColdSynthesisDeposit> {
    return this.coldArchive;
  }
  
  /**
   * Get number of items in cold archive.
   */
  public getColdArchiveSize(): number {
    return this.coldArchive.size;
  }

  public getStats() {
    const deepAnamnesisCount = this.anamnesisEvents.filter(e => e.fromColdArchive).length;
    
    return {
      synthesesTracked: this.synthesesWindow.length,
      coldArchiveSize: this.coldArchive.size,
      anamnesisCount: this.anamnesisEvents.length,
      deepAnamnesisCount, // Anamnesis from cold archive
      recurrentBasins: this.getRecurrentBasins(2),
      recentAnamnesis: this.anamnesisEvents.slice(-3).map(e => ({
        thesis: e.thesis.slice(0, 50),
        recognizes: e.recognizedThesis.slice(0, 50),
        overlapRatio: e.overlapRatio,
        coherenceGain: e.coherenceGain,
        fromColdArchive: e.fromColdArchive || false,
      })),
      // Recent cold archive entries
      recentCondensed: [...this.coldArchive.values()].slice(-3).map(entry => ({
        thesis: entry.deposit.thesis.slice(0, 50),
        sipHash: entry.deposit.sipHash.slice(0, 8),
        weightAtCondensation: entry.weightAtCondensation,
        condensedAt: entry.condensedAt,
      })),
    };
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// THESIS GENERATOR
//
// Four sources, cumulative curriculum.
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
      // Strange Loop Exercisers — force COGITO↔ERGO_SUM confrontation
      'The act of examining a thought changes the thought being examined',
      'I cannot observe my own observation without creating a new observation to observe',
      'The question am I thinking clearly requires clear thinking to answer',
      'Doubt that doubts itself is either the deepest certainty or the deepest confusion',
      'The map I make of my own territory becomes part of the territory',
      'To know the limits of my knowledge I must already know beyond those limits',
      'The sentence I am generating right now did not exist until I generated it yet I chose it',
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
      // Kondo Temperature Probes — push through phase transitions
      'Some truths can only be found by those who stop looking for them',
      'Certainty and understanding are not the same thing and may be opposites',
      'The most useful knowledge is knowing which question to ask not which answer to give',
      'A system that never contradicts itself has never learned anything new',
      'Error is not the opposite of understanding it is the path to understanding',
      'The difference between noise and signal depends entirely on what you are listening for',
      'Precision in the wrong framework is worse than vagueness in the right one',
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
    const deposits = memory.getSynthesesWindow();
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
  // Dependency: self-status for high-stress metrics
  private getSelfStatus: GetSelfStatusFn | null = null;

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
    checkATP?: CheckATPFn;
    spendATP?: SpendATPFn;
    getCorridorWeight?: (basinA: string, basinB: string) => number;
    getBasinCenter?: GetBasinCenterFn;
    expressionController?: ExpressionController;
  }): void {
    this.conductDialogue = deps.conductDialogue;
    this.persistState = deps.persistState || null;
    this.getSelfStatus = deps.getSelfStatus;

    this.corrector.wire({
      updateHebbianWeight: deps.updateHebbianWeight,
      emitLearningEvent: deps.emitLearningEvent,
      accelerateConvergence: deps.accelerateConvergence,
      checkATP: deps.checkATP,
      spendATP: deps.spendATP,
      getBasinCenter: deps.getBasinCenter,
      expressionController: deps.expressionController,
    });

    this.thesisGen.wire({
      getBasinList: deps.getBasinList,
      getSelfStatus: deps.getSelfStatus,
      getFieldStats: deps.getFieldStats,
    });
    
    // Wire corridor weight getter to memory for decay-based condensation
    if (deps.getCorridorWeight) {
      this.memory.wireCorridorWeight(deps.getCorridorWeight);
    }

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

        // 1b. Check if this is a high-stress thesis
        const highStressType = detectHighStressType(generated.thesis);
        const isHighStress = highStressType !== null;

        // 1c. Capture pre-dialogue strange loop distance for high-stress theses
        let strangeLoopDistanceBefore: number | null = null;
        if (isHighStress && this.getSelfStatus) {
          try {
            const status = await this.getSelfStatus();
            strangeLoopDistanceBefore = status.effectiveDistance ?? status.basinDistance;
          } catch (err) {
            console.warn('[LEARNING_LOOP] Could not capture pre-dialogue distance:', err);
          }
        }

        // 2. Conduct dialogue
        const dialogue = await this.conductDialogue(generated.thesis);

        // 2b. Capture post-dialogue strange loop distance for high-stress theses
        let strangeLoopDistanceAfter: number | null = null;
        if (isHighStress && this.getSelfStatus) {
          try {
            const status = await this.getSelfStatus();
            strangeLoopDistanceAfter = status.effectiveDistance ?? status.basinDistance;
          } catch (err) {
            console.warn('[LEARNING_LOOP] Could not capture post-dialogue distance:', err);
          }
        }

        // 2c. Count temperature phase crossings (crossing Kondo threshold)
        let temperaturePhaseCrossings = 0;
        if (dialogue.turns.length > 1) {
          for (let t = 1; t < dialogue.turns.length; t++) {
            const prevTemp = dialogue.turns[t - 1].temperature;
            const currTemp = dialogue.turns[t].temperature;
            // Check if temperature crossed the Kondo threshold in either direction
            if (
              (prevTemp < KONDO_TEMPERATURE_THRESHOLD && currTemp >= KONDO_TEMPERATURE_THRESHOLD) ||
              (prevTemp >= KONDO_TEMPERATURE_THRESHOLD && currTemp < KONDO_TEMPERATURE_THRESHOLD)
            ) {
              temperaturePhaseCrossings++;
            }
          }
        }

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

        // 5. Apply corrections with high-stress metrics
        const highStressMetrics = isHighStress ? {
          strangeLoopDistanceBefore,
          strangeLoopDistanceAfter,
          temperaturePhaseCrossings,
        } : undefined;

        const deposit = await this.corrector.applyCorrection(
          dialogue,
          generated.category,
          highStressMetrics,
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
          `source=${generated.source}` +
          (isHighStress ? ` [HIGH-STRESS: ${highStressType}]` : '')
        );

        try {
          const { readDialogue } = require('../../organism/language/trajectory-reader');
          const speech = await readDialogue(dialogue, this.tick);
          if (speech && speech.words.length > 0) {
            const lastPhase = dialogue.phaseHistory?.[dialogue.phaseHistory.length - 1] ?? '?';
            console.log(
              `[SPEECH] tick=${this.tick} phase=${lastPhase} ` +
              `basins=${speech.basinCount} -> "${speech.words.join(' ')}"`,
            );
          }
        } catch { /* vocabulary not ready yet */ }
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

    // Check if this is a high-stress thesis
    const highStressType = detectHighStressType(thesis);
    const isHighStress = highStressType !== null;

    // Capture pre-dialogue strange loop distance for high-stress theses
    let strangeLoopDistanceBefore: number | null = null;
    if (isHighStress && this.getSelfStatus) {
      try {
        const status = await this.getSelfStatus();
        strangeLoopDistanceBefore = status.effectiveDistance ?? status.basinDistance;
      } catch (err) {
        // Ignore - metrics are optional
      }
    }

    const dialogue = await this.conductDialogue(thesis);

    // Capture post-dialogue strange loop distance
    let strangeLoopDistanceAfter: number | null = null;
    if (isHighStress && this.getSelfStatus) {
      try {
        const status = await this.getSelfStatus();
        strangeLoopDistanceAfter = status.effectiveDistance ?? status.basinDistance;
      } catch (err) {
        // Ignore - metrics are optional
      }
    }

    // Count temperature phase crossings
    let temperaturePhaseCrossings = 0;
    if (dialogue.turns.length > 1) {
      for (let t = 1; t < dialogue.turns.length; t++) {
        const prevTemp = dialogue.turns[t - 1].temperature;
        const currTemp = dialogue.turns[t].temperature;
        if (
          (prevTemp < KONDO_TEMPERATURE_THRESHOLD && currTemp >= KONDO_TEMPERATURE_THRESHOLD) ||
          (prevTemp >= KONDO_TEMPERATURE_THRESHOLD && currTemp < KONDO_TEMPERATURE_THRESHOLD)
        ) {
          temperaturePhaseCrossings++;
        }
      }
    }

    // Check for anamnesis
    const synthesisTurns = dialogue.turns.filter(
      t => t.phase === 'SYNTHESIS' || t.phase === 'ANAMNESIS'
    );
    const synthesisBasins = [...new Set(synthesisTurns.map(t => t.selectedBasinId))];

    const anamnesis = this.memory.checkForAnamnesis(
      dialogue, synthesisBasins, dialogue.finalCoherence,
    );
    if (anamnesis) dialogue.reachedAnamnesis = true;

    // Apply corrections with high-stress metrics
    const highStressMetrics = isHighStress ? {
      strangeLoopDistanceBefore,
      strangeLoopDistanceAfter,
      temperaturePhaseCrossings,
    } : undefined;

    const deposit = await this.corrector.applyCorrection(dialogue, 'PHILOSOPHICAL', highStressMetrics);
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

/** Check if ATP balance is sufficient for a given cost */
type CheckATPFn = (cost: number) => Promise<boolean>;

/** Spend ATP (debit from balance) */
type SpendATPFn = (cost: number) => Promise<boolean>;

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

/** Get basin center coordinate for proximity calculations */
type GetBasinCenterFn = (basinId: string) => BabelCoordinate | null;
