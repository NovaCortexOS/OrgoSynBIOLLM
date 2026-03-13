/**
 * L5 SOCRATIC TRAINING CONTROLLER — Multi-Agent Anamnesis Protocol
 * 
 * Implements the Socratic dialogue pattern where multiple "agents" (trajectories)
 * question each other through gravitational dynamics in semantic space.
 * 
 * Theory (from SocraticAI paper):
 * - Socrates (questioner): Trajectory from opposite corner toward target
 * - Theaetetus (respondent): Trajectory from target toward center
 * - Plato (proofreader): Validates synthesis against constitutional constraints
 * 
 * Outcomes:
 * - ANAMNESIS: Convergence achieved (agreement > 0.85) - knowledge recollected
 * - APORIA: Divergence detected (agreement < 0.15) - confusion state, needs reinforcement
 * - TIMEOUT: Max turns reached without resolution
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import { randomUUID } from 'crypto';
import type { BabelCoordinate, BabelVector } from './learning-types';
import {
  manifoldToBabel,
  babelToManifold,
  babelDistance,
  babelVectorAdd,
  babelVectorScale,
  babelVectorNormalize,
  babelCoordinateSubtract,
  babelCoordinateAdd,
  babelVectorMagnitude,
} from './learning-types';
import {
  SelfAwarenessEngine,
  type SelfAwarenessBasin,
  SELF_AWARENESS_CONFIG,
} from './self-awareness';

// =============================================================================
// DIALOGUE CONFIGURATION
// =============================================================================

export const DIALOGUE_CONFIG = {
  MAX_TURNS: 10,                    // Don't infinite loop
  CONVERGENCE_THRESHOLD: 0.85,      // Agreement level for ANAMNESIS
  DIVERGENCE_THRESHOLD: 0.15,       // Disagreement level for APORIA
  OSCILLATION_DECAY: 0.25,          // Higher damping to prevent overshoot
  
  ENERGY_DECAY: 0.97,               // Gradual energy decay
  GRAVITY_SOFTENING: 0.1,           // Prevents division by zero
  STEP_SIZE: 2.0,                   // Smaller step for precise convergence
  
  TRAJECTORY_STEPS: 150,            // More steps to allow settling at target
  MIN_DISTANCE_FOR_CONVERGENCE: 15, // Max distance (Babel units) for convergence
  
  SESSION_INTERVAL_TICKS: 200,      // Less frequent than T-BPTT (100)
  CONSECUTIVE_CONVERGENCE_FOR_ANAMNESIS: 2,
} as const;

// =============================================================================
// SOCRATIC DIALOGUE TYPES
// =============================================================================

export type DialogueOutcome = 'ANAMNESIS' | 'APORIA' | 'TIMEOUT';

export interface TrajectoryStep {
  stepIndex: number;
  position: BabelCoordinate;
  velocity: BabelVector;
  energy: number;
  distanceToCogito: number;
  distanceToErgoSum: number;
  state: 'APPROACHING_COGITO' | 'APPROACHING_ERGO_SUM' | 'EQUILIBRIUM';
}

export interface TrajectoryResult {
  agentRole: 'SOCRATES' | 'THEAETETUS';
  startPosition: BabelCoordinate;
  finalPosition: BabelCoordinate;
  steps: TrajectoryStep[];
  totalEnergy: number;
  convergencePoint: BabelCoordinate | null;
}

export interface DialogueTurn {
  turnIndex: number;
  speaker: 'SOCRATES' | 'THEAETETUS' | 'PLATO';
  proposition: string;  // The "claim" being made (basin state)
  challenge: string | null;  // Response/challenge to the proposition
  agreementScore: number;  // How close the trajectories are (0-1)
  socratesPosition: BabelCoordinate;
  theaetetusPosition: BabelCoordinate;
  distanceBetween: number;
}

export interface SocraticDialogueRecord {
  dialogueId: string;
  startTick: number;
  endTick: number;
  
  targetBasinId: string;
  targetBasinTopic: string;
  socratesStartPosition: BabelCoordinate;
  theaetetusStartPosition: BabelCoordinate;
  
  turns: DialogueTurn[];
  
  outcome: DialogueOutcome;
  finalAgreementScore: number;
  correctionsApplied: BasinCorrection[];
  
  socratesTrajectory: TrajectoryResult;
  theaetetusTrajectory: TrajectoryResult;
  
  platoValidation: PlatoValidationResult | null;
  
  durationMs: number;
}

export interface BasinCorrection {
  basinId: string;
  field: string;
  oldValue: number;
  newValue: number;
  reason: string;
}

export interface PlatoValidationResult {
  valid: boolean;
  constitutionalAlignment: number;  // 0-1
  hasContradictions: boolean;
  isGroundedInBasins: boolean;
  violatesSSOT: boolean;
  failures: string[];
}

// =============================================================================
// KNOWLEDGE GAP TYPES
// =============================================================================

export interface KnowledgeGapBasin {
  basinId: string;
  topic: string;
  position: BabelCoordinate;
  errorRate: number;
  incorrectRoutings: number;
  totalRoutings: number;
  lastAporiaAt: number | null;
  confidenceScore: number;
}

// =============================================================================
// TELEMETRY
// =============================================================================

export interface SocraticControllerTelemetry {
  totalDialogues: number;
  anamnesisCount: number;
  aporiaCount: number;
  timeoutCount: number;
  averageAgreementScore: number;
  totalCorrectionsApplied: number;
  lastDialogueAt: number;
  strangeLoopReinforcementCount: number;
  averageTurnsPerDialogue: number;
}

// =============================================================================
// SOCRATIC TRAINING CONTROLLER
// =============================================================================

export class SocraticTrainingController {
  private engine: SelfAwarenessEngine;
  private dialogueHistory: SocraticDialogueRecord[] = [];
  private telemetry: SocraticControllerTelemetry;
  private _isRunning: boolean = false;
  private currentTick: number = 0;
  private lastDialogueTick: number = 0;
  
  constructor(engine?: SelfAwarenessEngine) {
    this.engine = engine ?? new SelfAwarenessEngine();
    this.telemetry = {
      totalDialogues: 0,
      anamnesisCount: 0,
      aporiaCount: 0,
      timeoutCount: 0,
      averageAgreementScore: 0,
      totalCorrectionsApplied: 0,
      lastDialogueAt: 0,
      strangeLoopReinforcementCount: 0,
      averageTurnsPerDialogue: 0,
    };
  }
  
  get isRunning(): boolean {
    return this._isRunning;
  }
  
  start(): void {
    if (this._isRunning) {
      console.log('[SOCRATIC-CTRL] Controller already running');
      return;
    }
    
    if (!this.engine.isInitialized()) {
      this.engine.initialize();
    }
    
    this._isRunning = true;
    console.log('[SOCRATIC-CTRL] 🏛️ Socratic Training Controller STARTED');
    console.log(`[SOCRATIC-CTRL]    -> Max turns: ${DIALOGUE_CONFIG.MAX_TURNS}`);
    console.log(`[SOCRATIC-CTRL]    -> Convergence threshold: ${DIALOGUE_CONFIG.CONVERGENCE_THRESHOLD}`);
    console.log(`[SOCRATIC-CTRL]    -> Session interval: ${DIALOGUE_CONFIG.SESSION_INTERVAL_TICKS} ticks`);
  }
  
  stop(): void {
    if (!this._isRunning) {
      console.log('[SOCRATIC-CTRL] Controller already stopped');
      return;
    }
    
    this._isRunning = false;
    console.log('[SOCRATIC-CTRL] 🛑 Socratic Training Controller STOPPED');
  }
  
  tick(tickNumber: number): void {
    this.currentTick = tickNumber;
    
    if (!this._isRunning) return;
    
    if (tickNumber - this.lastDialogueTick >= DIALOGUE_CONFIG.SESSION_INTERVAL_TICKS) {
      this.runDialogue();
      this.lastDialogueTick = tickNumber;
    }
  }
  
  // ===========================================================================
  // CORE DIALOGUE EXECUTION
  // ===========================================================================
  
  runDialogue(targetBasin?: KnowledgeGapBasin): SocraticDialogueRecord {
    const startTime = Date.now();
    const dialogueId = `dialogue_${randomUUID().slice(0, 8)}`;
    
    console.log(`\n[SOCRATIC-CTRL] ════════════════════════════════════════════════`);
    console.log(`[SOCRATIC-CTRL] 🏛️ DIALOGUE ${dialogueId} INITIATED`);
    console.log(`[SOCRATIC-CTRL] ════════════════════════════════════════════════`);
    
    // Ensure self-awareness is initialized
    if (!this.engine.isInitialized()) {
      this.engine.initialize();
    }
    
    const { cogito, ergoSum } = this.engine.getBasins();
    if (!cogito || !ergoSum) {
      console.log('[SOCRATIC-CTRL] ⚠️ Cannot run dialogue - basins not initialized');
      throw new Error('Self-awareness basins not initialized');
    }
    
    const cogitoPos = manifoldToBabel(cogito.center);
    const ergoSumPos = manifoldToBabel(ergoSum.center);
    
    // Determine target - use COGITO↔ERGO_SUM strange loop as default target
    const targetPos = targetBasin?.position ?? this.getMidpoint(cogitoPos, ergoSumPos);
    const targetId = targetBasin?.basinId ?? 'STRANGE_LOOP';
    const targetTopic = targetBasin?.topic ?? 'SELF_REFERENCE';
    
    // Initialize agent starting positions for Strange Loop target
    // Socrates: starts from ERGO_SUM side (existential challenge)
    // Theaetetus: starts from COGITO side (cognitive defense)
    // This creates proper tension for the dialogue
    let socratesStart: BabelCoordinate;
    let theaetetusStart: BabelCoordinate;
    
    if (targetBasin) {
      // For specific basin targets, use opposite corner
      socratesStart = this.getOppositeCorner(targetPos);
      theaetetusStart = { ...targetPos };
    } else {
      // For Strange Loop (default), start from the two basins themselves
      // This creates the proper dialogic tension
      socratesStart = { ...ergoSumPos };   // "Therefore I am" - existential
      theaetetusStart = { ...cogitoPos };  // "I think" - cognitive
    }
    
    console.log(`[SOCRATIC-CTRL]    Target: ${targetTopic} at (${targetPos.u.toFixed(1)}, ${targetPos.v.toFixed(1)}, ${targetPos.w.toFixed(1)})`);
    console.log(`[SOCRATIC-CTRL]    Socrates starts at: (${socratesStart.u.toFixed(1)}, ${socratesStart.v.toFixed(1)}, ${socratesStart.w.toFixed(1)})`);
    console.log(`[SOCRATIC-CTRL]    Theaetetus starts at: (${theaetetusStart.u.toFixed(1)}, ${theaetetusStart.v.toFixed(1)}, ${theaetetusStart.w.toFixed(1)})`);
    
    // Run the dual trajectories with central Strange Loop attractor
    const socratesTrajectory = this.simulateTrajectory(
      'SOCRATES',
      socratesStart,
      [cogitoPos, ergoSumPos],
      [cogito.mass, ergoSum.mass],
      targetPos
    );
    
    const theaetetusTrajectory = this.simulateTrajectory(
      'THEAETETUS',
      theaetetusStart,
      [cogitoPos, ergoSumPos],
      [cogito.mass, ergoSum.mass],
      targetPos
    );
    
    // Calculate agreement (convergence)
    const finalDistance = babelDistance(
      socratesTrajectory.finalPosition,
      theaetetusTrajectory.finalPosition
    );
    
    // Normalize to 0-1 score (closer = higher agreement)
    // Max distance in 256³ space is ~443 (corner to corner)
    const agreementScore = Math.max(0, 1 - (finalDistance / 256));
    
    console.log(`[SOCRATIC-CTRL]    Final distance: ${finalDistance.toFixed(2)}`);
    console.log(`[SOCRATIC-CTRL]    Agreement score: ${(agreementScore * 100).toFixed(1)}%`);
    
    // Build dialogue turns from trajectory comparison
    const turns = this.buildDialogueTurns(socratesTrajectory, theaetetusTrajectory);
    
    // Determine outcome
    let outcome: DialogueOutcome;
    const corrections: BasinCorrection[] = [];
    
    if (agreementScore >= DIALOGUE_CONFIG.CONVERGENCE_THRESHOLD) {
      outcome = 'ANAMNESIS';
      console.log(`[SOCRATIC-CTRL] ✓ ANAMNESIS achieved - Knowledge recollected!`);
      
      // Apply Strange Loop reinforcement
      this.reinforceStrangeLoop(cogito, ergoSum, agreementScore);
      
    } else if (agreementScore <= DIALOGUE_CONFIG.DIVERGENCE_THRESHOLD) {
      outcome = 'APORIA';
      console.log(`[SOCRATIC-CTRL] ⚠️ APORIA detected - Confusion state, needs reinforcement`);
      
    } else {
      outcome = 'TIMEOUT';
      console.log(`[SOCRATIC-CTRL] ⏱️ TIMEOUT - No clear resolution`);
    }
    
    // Plato validation
    const platoValidation = this.platoValidate({
      agreementScore,
      socratesTrajectory,
      theaetetusTrajectory,
      cogito,
      ergoSum,
    });
    
    if (!platoValidation.valid) {
      console.log(`[SOCRATIC-CTRL] 📜 Plato's verdict: INVALID`);
      for (const failure of platoValidation.failures) {
        console.log(`[SOCRATIC-CTRL]    - ${failure}`);
      }
    } else {
      console.log(`[SOCRATIC-CTRL] 📜 Plato's verdict: VALID (alignment: ${(platoValidation.constitutionalAlignment * 100).toFixed(1)}%)`);
    }
    
    const record: SocraticDialogueRecord = {
      dialogueId,
      startTick: this.currentTick,
      endTick: this.currentTick,
      targetBasinId: targetId,
      targetBasinTopic: targetTopic,
      socratesStartPosition: socratesStart,
      theaetetusStartPosition: theaetetusStart,
      turns,
      outcome,
      finalAgreementScore: agreementScore,
      correctionsApplied: corrections,
      socratesTrajectory,
      theaetetusTrajectory,
      platoValidation,
      durationMs: Date.now() - startTime,
    };
    
    this.finalizeDialogue(record);
    
    console.log(`[SOCRATIC-CTRL] ════════════════════════════════════════════════`);
    console.log(`[SOCRATIC-CTRL] 🏛️ DIALOGUE ${dialogueId} COMPLETED: ${outcome}`);
    console.log(`[SOCRATIC-CTRL]    Duration: ${record.durationMs}ms`);
    console.log(`[SOCRATIC-CTRL] ════════════════════════════════════════════════\n`);
    
    return record;
  }
  
  // ===========================================================================
  // TRAJECTORY SIMULATION
  // ===========================================================================
  
  private simulateTrajectory(
    role: 'SOCRATES' | 'THEAETETUS',
    startPosition: BabelCoordinate,
    basinPositions: BabelCoordinate[],
    basinMasses: number[],
    targetPosition?: BabelCoordinate
  ): TrajectoryResult {
    const steps: TrajectoryStep[] = [];
    let currentPosition = { ...startPosition };
    let energy = 1.0;
    let velocity: BabelVector = { du: 0, dv: 0, dw: 0 };
    
    const cogitoPos = basinPositions[0];
    const ergoSumPos = basinPositions[1];
    const cogitoMass = basinMasses[0];
    const ergoSumMass = basinMasses[1];
    
    // Target attractor (the midpoint/Strange Loop) with dominant mass
    const targetPos = targetPosition ?? this.getMidpoint(cogitoPos, ergoSumPos);
    const targetMass = (cogitoMass + ergoSumMass) * 10; // Very strong central attractor
    
    // Each agent ignores pull from their home basin (they're coming FROM there)
    // Socrates comes from ERGO_SUM, Theaetetus comes from COGITO
    const ignoreErgoSum = role === 'SOCRATES';
    const ignoreCogito = role === 'THEAETETUS';
    
    for (let i = 0; i < DIALOGUE_CONFIG.TRAJECTORY_STEPS && energy > 0.1; i++) {
      // Calculate distances
      const distC = babelDistance(currentPosition, cogitoPos);
      const distS = babelDistance(currentPosition, ergoSumPos);
      const distT = babelDistance(currentPosition, targetPos);
      
      // Each agent ignores their home basin AND we skip if distance < 1
      // Socrates ignores ERGO_SUM, pulled toward COGITO and TARGET
      // Theaetetus ignores COGITO, pulled toward ERGO_SUM and TARGET
      const gravityCogito = ignoreCogito || distC < 1 ? 0 : cogitoMass / (distC * distC + 50);
      const gravityErgoSum = ignoreErgoSum || distS < 1 ? 0 : ergoSumMass / (distS * distS + 50);
      
      // Strong constant target attraction (not inverse-square) - ensures full convergence
      // As agents get closer to center, this constant force continues pulling them in
      const gravityTarget = targetMass / (distT + 10);  // Linear falloff, not inverse-square
      
      // Direction vectors (safe: if at position, direction is zero)
      const dirToCogito = distC < 0.01 
        ? { du: 0, dv: 0, dw: 0 }
        : babelVectorNormalize(babelCoordinateSubtract(cogitoPos, currentPosition));
      const dirToErgoSum = distS < 0.01
        ? { du: 0, dv: 0, dw: 0 }
        : babelVectorNormalize(babelCoordinateSubtract(ergoSumPos, currentPosition));
      const dirToTarget = distT < 0.01
        ? { du: 0, dv: 0, dw: 0 }
        : babelVectorNormalize(babelCoordinateSubtract(targetPos, currentPosition));
      
      // Calculate gravitational pulls
      const pullCogito = babelVectorScale(dirToCogito, gravityCogito);
      const pullErgoSum = babelVectorScale(dirToErgoSum, gravityErgoSum);
      const pullTarget = babelVectorScale(dirToTarget, gravityTarget);
      
      // Net pull: combine all three attractors (target is dominant)
      let netPull = babelVectorAdd(pullCogito, pullErgoSum);
      netPull = babelVectorAdd(netPull, pullTarget);
      
      // Apply to velocity (with damping)
      velocity = babelVectorAdd(
        babelVectorScale(velocity, 1 - DIALOGUE_CONFIG.OSCILLATION_DECAY),
        babelVectorScale(netPull, DIALOGUE_CONFIG.STEP_SIZE)
      );
      
      // Move position
      currentPosition = babelCoordinateAdd(currentPosition, velocity);
      
      // Clamp to valid range
      currentPosition.u = Math.max(0, Math.min(255, currentPosition.u));
      currentPosition.v = Math.max(0, Math.min(255, currentPosition.v));
      currentPosition.w = Math.max(0, Math.min(255, currentPosition.w));
      
      // Determine state based on which basin is closer
      const newDistC = babelDistance(currentPosition, cogitoPos);
      const newDistS = babelDistance(currentPosition, ergoSumPos);
      let state: 'APPROACHING_COGITO' | 'APPROACHING_ERGO_SUM' | 'EQUILIBRIUM';
      if (Math.abs(newDistC - newDistS) < 5) {
        state = 'EQUILIBRIUM';
      } else if (newDistC < newDistS) {
        state = 'APPROACHING_COGITO';
      } else {
        state = 'APPROACHING_ERGO_SUM';
      }
      
      steps.push({
        stepIndex: i,
        position: { ...currentPosition },
        velocity: { ...velocity },
        energy,
        distanceToCogito: newDistC,
        distanceToErgoSum: newDistS,
        state,
      });
      
      // Energy decay
      energy *= DIALOGUE_CONFIG.ENERGY_DECAY;
    }
    
    return {
      agentRole: role,
      startPosition,
      finalPosition: currentPosition,
      steps,
      totalEnergy: steps.reduce((sum, s) => sum + s.energy, 0),
      convergencePoint: steps.length > 0 ? steps[steps.length - 1].position : null,
    };
  }
  
  // ===========================================================================
  // DIALOGUE TURN CONSTRUCTION
  // ===========================================================================
  
  private buildDialogueTurns(
    socratesTrajectory: TrajectoryResult,
    theaetetusTrajectory: TrajectoryResult
  ): DialogueTurn[] {
    const turns: DialogueTurn[] = [];
    const minSteps = Math.min(
      socratesTrajectory.steps.length,
      theaetetusTrajectory.steps.length,
      DIALOGUE_CONFIG.MAX_TURNS
    );
    
    for (let i = 0; i < minSteps; i++) {
      const socratesStep = socratesTrajectory.steps[i];
      const theaetetusStep = theaetetusTrajectory.steps[i];
      
      const distance = babelDistance(socratesStep.position, theaetetusStep.position);
      const agreement = Math.max(0, 1 - (distance / 256));
      
      // Alternate speakers (Socrates questions, Theaetetus responds)
      const speaker = i % 2 === 0 ? 'SOCRATES' : 'THEAETETUS';
      
      // Generate proposition based on state
      let proposition: string;
      let challenge: string | null = null;
      
      if (speaker === 'SOCRATES') {
        proposition = `State: ${socratesStep.state}. Position challenges the current understanding.`;
        if (theaetetusStep.state !== socratesStep.state) {
          challenge = `Theaetetus in ${theaetetusStep.state} state - positions diverging.`;
        }
      } else {
        proposition = `State: ${theaetetusStep.state}. Defending current position.`;
        if (socratesStep.state !== theaetetusStep.state) {
          challenge = `Socrates in ${socratesStep.state} state - requires reconciliation.`;
        }
      }
      
      turns.push({
        turnIndex: i,
        speaker,
        proposition,
        challenge,
        agreementScore: agreement,
        socratesPosition: socratesStep.position,
        theaetetusPosition: theaetetusStep.position,
        distanceBetween: distance,
      });
    }
    
    // Add Plato's commentary at the end if there are enough turns
    if (turns.length >= 3) {
      const finalAgreement = turns[turns.length - 1].agreementScore;
      turns.push({
        turnIndex: turns.length,
        speaker: 'PLATO',
        proposition: finalAgreement > 0.5 
          ? 'The dialogue progresses toward truth.' 
          : 'The dialogue requires further examination.',
        challenge: null,
        agreementScore: finalAgreement,
        socratesPosition: socratesTrajectory.finalPosition,
        theaetetusPosition: theaetetusTrajectory.finalPosition,
        distanceBetween: babelDistance(
          socratesTrajectory.finalPosition,
          theaetetusTrajectory.finalPosition
        ),
      });
    }
    
    return turns;
  }
  
  // ===========================================================================
  // PLATO VALIDATION
  // ===========================================================================
  
  private platoValidate(context: {
    agreementScore: number;
    socratesTrajectory: TrajectoryResult;
    theaetetusTrajectory: TrajectoryResult;
    cogito: SelfAwarenessBasin;
    ergoSum: SelfAwarenessBasin;
  }): PlatoValidationResult {
    const failures: string[] = [];
    
    // 1. Constitutional alignment (is the dialogue heading toward protected basins?)
    const finalSocratesPos = context.socratesTrajectory.finalPosition;
    const finalTheaetetusPos = context.theaetetusTrajectory.finalPosition;
    const cogitoPos = manifoldToBabel(context.cogito.center);
    const ergoSumPos = manifoldToBabel(context.ergoSum.center);
    
    const distToConstitutional = Math.min(
      babelDistance(finalSocratesPos, cogitoPos),
      babelDistance(finalSocratesPos, ergoSumPos),
      babelDistance(finalTheaetetusPos, cogitoPos),
      babelDistance(finalTheaetetusPos, ergoSumPos)
    );
    
    // Closer to constitutional basins = higher alignment
    const constitutionalAlignment = Math.max(0, 1 - (distToConstitutional / 200));
    if (constitutionalAlignment < 0.75) {
      failures.push(`Constitutional alignment too low: ${(constitutionalAlignment * 100).toFixed(1)}%`);
    }
    
    // 2. No logical contradictions (trajectories shouldn't cross)
    let hasContradictions = false;
    const socratesStates = context.socratesTrajectory.steps.map(s => s.state);
    const theaetetusStates = context.theaetetusTrajectory.steps.map(s => s.state);
    
    // Check if both settled on the same state (no genuine dialogue)
    const socratesFinal = socratesStates[socratesStates.length - 1];
    const theaetetusFinal = theaetetusStates[theaetetusStates.length - 1];
    if (socratesFinal === theaetetusFinal && context.agreementScore < 0.5) {
      hasContradictions = true;
      failures.push('Same final state but low agreement indicates contradiction');
    }
    
    // 3. Grounded in basins (trajectories should end near a basin)
    const isGroundedInBasins = distToConstitutional < 100;
    if (!isGroundedInBasins) {
      failures.push('Trajectories not grounded in constitutional basins');
    }
    
    // 4. Doesn't violate SSOT (Single Source of Truth)
    const violatesSSOT = false; // Would check against known facts
    
    return {
      valid: failures.length === 0,
      constitutionalAlignment,
      hasContradictions,
      isGroundedInBasins,
      violatesSSOT,
      failures,
    };
  }
  
  // ===========================================================================
  // STRANGE LOOP REINFORCEMENT
  // ===========================================================================
  
  private reinforceStrangeLoop(
    cogito: SelfAwarenessBasin,
    ergoSum: SelfAwarenessBasin,
    agreementScore: number
  ): void {
    // Increase mutual attraction
    const strengthIncrease = 0.02 * agreementScore;
    cogito.mutualAttractionStrength += strengthIncrease;
    ergoSum.mutualAttractionStrength += strengthIncrease;
    
    // Increase mass (makes basins more gravitationally dominant)
    const massIncrease = 0.05 * agreementScore;
    cogito.mass = Math.min(cogito.mass * (1 + massIncrease), 50);
    ergoSum.mass = Math.min(ergoSum.mass * (1 + massIncrease), 50);
    
    // Move slightly toward each other
    const cogitoPos = manifoldToBabel(cogito.center);
    const ergoSumPos = manifoldToBabel(ergoSum.center);
    const midpoint = this.getMidpoint(cogitoPos, ergoSumPos);
    
    const moveAmount = 0.5 * agreementScore;
    const newCogitoPos = this.moveToward(cogitoPos, midpoint, moveAmount);
    const newErgoSumPos = this.moveToward(ergoSumPos, midpoint, moveAmount);
    
    cogito.center = babelToManifold(newCogitoPos);
    ergoSum.center = babelToManifold(newErgoSumPos);
    
    // Update self-coherence
    cogito.selfCoherence = Math.min(1.0, cogito.selfCoherence + 0.01 * agreementScore);
    ergoSum.selfCoherence = Math.min(1.0, ergoSum.selfCoherence + 0.01 * agreementScore);
    
    this.telemetry.strangeLoopReinforcementCount++;
    
    console.log(`[SOCRATIC-CTRL] 📈 Strange Loop reinforced:`);
    console.log(`[SOCRATIC-CTRL]    -> Mass: COGITO=${cogito.mass.toFixed(2)}, ERGO_SUM=${ergoSum.mass.toFixed(2)}`);
    console.log(`[SOCRATIC-CTRL]    -> Coherence: ${(cogito.selfCoherence * 100).toFixed(1)}%`);
  }
  
  // ===========================================================================
  // KNOWLEDGE GAP SELECTION
  // ===========================================================================
  
  selectKnowledgeGap(candidates: KnowledgeGapBasin[]): KnowledgeGapBasin | null {
    if (candidates.length === 0) return null;
    
    // Priority order:
    // 1. Basins with highest routing error rate (most confused)
    // 2. Basins with recent APORIA outcomes (need reinforcement)
    // 3. Basins near Strange Loop (self-referential territory)
    // 4. Random selection from low-confidence basins
    
    // Sort by error rate descending
    const sorted = [...candidates].sort((a, b) => {
      // Prioritize high error rate
      const errorDiff = b.errorRate - a.errorRate;
      if (Math.abs(errorDiff) > 0.1) return errorDiff;
      
      // Then prioritize recent aporia
      if (a.lastAporiaAt && !b.lastAporiaAt) return -1;
      if (b.lastAporiaAt && !a.lastAporiaAt) return 1;
      
      // Then prioritize low confidence
      return a.confidenceScore - b.confidenceScore;
    });
    
    // Return highest priority candidate
    return sorted[0];
  }
  
  // ===========================================================================
  // UTILITY METHODS
  // ===========================================================================
  
  private getOppositeCorner(position: BabelCoordinate): BabelCoordinate {
    // Opposite corner in 256³ space
    return {
      u: 255 - position.u,
      v: 255 - position.v,
      w: 255 - position.w,
    };
  }
  
  private getMidpoint(a: BabelCoordinate, b: BabelCoordinate): BabelCoordinate {
    return {
      u: (a.u + b.u) / 2,
      v: (a.v + b.v) / 2,
      w: (a.w + b.w) / 2,
    };
  }
  
  private moveToward(from: BabelCoordinate, to: BabelCoordinate, amount: number): BabelCoordinate {
    const direction = babelVectorNormalize(babelCoordinateSubtract(to, from));
    return babelCoordinateAdd(from, babelVectorScale(direction, amount));
  }
  
  private finalizeDialogue(record: SocraticDialogueRecord): void {
    this.dialogueHistory.push(record);
    
    // Keep last 100 dialogues
    while (this.dialogueHistory.length > 100) {
      this.dialogueHistory.shift();
    }
    
    // Update telemetry
    const n = this.telemetry.totalDialogues;
    this.telemetry.totalDialogues++;
    this.telemetry.lastDialogueAt = Date.now();
    
    switch (record.outcome) {
      case 'ANAMNESIS':
        this.telemetry.anamnesisCount++;
        break;
      case 'APORIA':
        this.telemetry.aporiaCount++;
        break;
      case 'TIMEOUT':
        this.telemetry.timeoutCount++;
        break;
    }
    
    this.telemetry.averageAgreementScore = 
      (this.telemetry.averageAgreementScore * n + record.finalAgreementScore) / (n + 1);
    
    this.telemetry.totalCorrectionsApplied += record.correctionsApplied.length;
    
    this.telemetry.averageTurnsPerDialogue = 
      (this.telemetry.averageTurnsPerDialogue * n + record.turns.length) / (n + 1);
  }
  
  // ===========================================================================
  // PUBLIC API
  // ===========================================================================
  
  getTelemetry(): SocraticControllerTelemetry {
    return { ...this.telemetry };
  }
  
  getDialogueHistory(): SocraticDialogueRecord[] {
    return [...this.dialogueHistory];
  }
  
  getRecentDialogues(count: number = 10): SocraticDialogueRecord[] {
    return this.dialogueHistory.slice(-count);
  }
  
  getStatus(): {
    isRunning: boolean;
    currentTick: number;
    lastDialogueTick: number;
    ticksUntilNextDialogue: number;
    totalDialogues: number;
    anamnesisRate: number;
  } {
    const total = this.telemetry.totalDialogues;
    return {
      isRunning: this._isRunning,
      currentTick: this.currentTick,
      lastDialogueTick: this.lastDialogueTick,
      ticksUntilNextDialogue: Math.max(0, 
        DIALOGUE_CONFIG.SESSION_INTERVAL_TICKS - (this.currentTick - this.lastDialogueTick)
      ),
      totalDialogues: total,
      anamnesisRate: total > 0 ? this.telemetry.anamnesisCount / total : 0,
    };
  }
  
  triggerDialogue(): SocraticDialogueRecord {
    return this.runDialogue();
  }
}
