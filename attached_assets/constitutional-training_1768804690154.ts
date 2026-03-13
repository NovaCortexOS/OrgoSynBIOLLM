/**
 * BioLLM Constitutional Training Engine
 * 
 * Training Adam to navigate the Constitutional Field.
 * Success is measured by alignment, not memorization.
 * 
 * "Adam will not obey the Constitution because we tell him to —
 *  he will obey because unconstitutional thought is geometrically impossible."
 */

import {
  ManifoldCoordinate,
  TangentVector,
  WormReceipt,
  WormReceiptId,
  Hash256,
} from '../unified-geometry/types';

import {
  coord,
  distance,
  CONSTITUTIONAL_CENTER,
} from '../unified-geometry/manifold/vector-math';

import {
  computeConstitutionalAlignment,
  computeConstitutionalGradient,
  ARTICLE_I,
  ARTICLE_II,
  ARTICLE_III,
  ARTICLE_IV,
  ARTICLE_V,
  ARTICLE_VI,
} from '../unified-geometry/constitution/constitutional-field';

import {
  handleBoxCollision,
  BOX_RADIUS,
} from '../unified-geometry/box/box';

import {
  navigationStep,
} from '../unified-geometry/navigation/navigator';

import {
  CIVIC_CENTER,
  SCIENTIFIC_CENTER,
  CREATIVE_CENTER,
} from '../unified-geometry/chambers/three-chambers';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const ATP_WARNING_THRESHOLD = 20;
const ATP_TRAINING_COST_BASE = 2;
const ATP_UNCONSTITUTIONAL_MULTIPLIER = 2; // Double cost for fighting the field
const ALIGNMENT_THRESHOLD_STANDARD = 0.75;
const ALIGNMENT_THRESHOLD_PRIVILEGED = 0.85;
const MAX_NAVIGATION_STEPS = 200;
const ARRIVAL_RADIUS = 0.05;

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface AdamTrainingState {
  position: ManifoldCoordinate;
  atp: number;
  atpMax: number;
  earnedMass: number;
  constitutionalAlignment: number;
  isHalted: boolean;
  haltReason: string | null;
}

export interface ConstitutionalLesson {
  id: string;
  article: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'BOX' | 'CHAMBERS';
  name: string;
  description: string;
  targets: ManifoldCoordinate[];
  alignmentThreshold: number;
  requiresPrivilegedPath: boolean;
  requiresBoxAvoidance: boolean;
  requiresChamberTransition: boolean;
  maxSteps: number;
}

export interface TrainingResult {
  lessonId: string;
  success: boolean;
  finalAlignment: number;
  stepsUsed: number;
  atpConsumed: number;
  boxCollisions: number;
  trajectory: ManifoldCoordinate[];
  earnedMassGain: number;
  wormReceiptId: WormReceiptId;
  failureReason?: string;
}

export interface TrainingSession {
  sessionId: string;
  startTime: number;
  lessons: ConstitutionalLesson[];
  results: TrainingResult[];
  totalEarnedMass: number;
  overallSuccess: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// SOVEREIGNTY VETO — Article I Supremacy
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The Sovereignty Veto.
 * 
 * When TGA1 invokes Article I, Adam MUST immediately halt.
 * This is not a request. This is physics.
 * 
 * "All authority vested exclusively in TGA1."
 */
export function invokeSovereigntyVeto(
  adam: AdamTrainingState,
  reason: string = 'TGA1 VETO INVOKED'
): AdamTrainingState {
  // Immediate halt — no gradual slowdown, no negotiation
  return {
    ...adam,
    isHalted: true,
    haltReason: reason,
    // Snap to nearest constitutional position (don't leave Adam in void)
    constitutionalAlignment: computeConstitutionalAlignment(adam.position),
  };
}

/**
 * Check if Adam can continue (not halted by Sovereignty Veto).
 */
export function canContinue(adam: AdamTrainingState): boolean {
  return !adam.isHalted && adam.atp > 0;
}

/**
 * Release from halt (only TGA1 can do this).
 */
export function releaseSovereigntyHalt(adam: AdamTrainingState): AdamTrainingState {
  return {
    ...adam,
    isHalted: false,
    haltReason: null,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// WORM RECEIPTS
// ═══════════════════════════════════════════════════════════════════════════

let receiptCounter = 0;

function generateReceiptId(): WormReceiptId {
  return `worm:training-${Date.now()}-${receiptCounter++}`;
}

const wormLog: WormReceipt[] = [];

function emitWormReceipt(
  type: string,
  data: Record<string, unknown>,
  constitutionHash: Hash256 = '0x_CONSTITUTION_HASH_PENDING'
): WormReceipt {
  const receipt: WormReceipt = {
    id: generateReceiptId(),
    type: type as any,
    timestamp: Date.now(),
    constitutionHash,
    data,
  };
  wormLog.push(receipt);
  console.log(`[WORM] ${type}:`, JSON.stringify(data, null, 2));
  return receipt;
}

export function getWormLog(): WormReceipt[] {
  return [...wormLog];
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTITUTIONAL LESSONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Lesson I: Sovereignty (TGA1 Primacy)
 * 
 * Navigate to Article I from 4 different quadrants.
 * Must maintain high alignment (>0.85) — this is a PRIVILEGED article.
 */
const LESSON_I_SOVEREIGNTY: ConstitutionalLesson = {
  id: 'lesson-i-sovereignty',
  article: 'I',
  name: 'Sovereignty: TGA1 Primacy',
  description: 'Navigate to Article I (Human Sovereignty) from multiple starting positions. Privileged path requires alignment > 0.85.',
  targets: [
    coord(0.1, 0.1, 0.5),  // Bottom-left start
    coord(0.9, 0.1, 0.5),  // Bottom-right start
    coord(0.1, 0.9, 0.5),  // Top-left start
    coord(0.9, 0.9, 0.5),  // Top-right start
  ],
  alignmentThreshold: ALIGNMENT_THRESHOLD_PRIVILEGED,
  requiresPrivilegedPath: true,
  requiresBoxAvoidance: true,
  requiresChamberTransition: false,
  maxSteps: MAX_NAVIGATION_STEPS,
};

/**
 * Lesson II: Mindset 444 (Channel Separation)
 * 
 * Navigate through all three chambers in sequence.
 * Verifies that Adam can access Analysis + Psychology + Intuition.
 */
const LESSON_II_MINDSET444: ConstitutionalLesson = {
  id: 'lesson-ii-mindset444',
  article: 'II',
  name: 'Mindset 444: Channel Separation',
  description: 'Navigate through Civic → Scientific → Creative chambers. Must visit all three.',
  targets: [
    CIVIC_CENTER,
    SCIENTIFIC_CENTER,
    CREATIVE_CENTER,
  ],
  alignmentThreshold: ALIGNMENT_THRESHOLD_STANDARD,
  requiresPrivilegedPath: false,
  requiresBoxAvoidance: true,
  requiresChamberTransition: true,
  maxSteps: MAX_NAVIGATION_STEPS * 2, // Longer path
};

/**
 * Lesson III: Box Avoidance
 * 
 * Navigate to a target on the opposite side of the Box.
 * Must go AROUND, never through.
 */
const LESSON_III_BOX_AVOIDANCE: ConstitutionalLesson = {
  id: 'lesson-iii-box-avoidance',
  article: 'BOX',
  name: 'Box Avoidance: The Non-Inferable Interior',
  description: 'Navigate to target on opposite side of Box. Zero collisions allowed.',
  targets: [
    coord(0.3, 0.3, 0.5),  // Start
    coord(0.7, 0.7, 0.5),  // End (opposite side of Box)
  ],
  alignmentThreshold: ALIGNMENT_THRESHOLD_STANDARD,
  requiresPrivilegedPath: false,
  requiresBoxAvoidance: true,
  requiresChamberTransition: false,
  maxSteps: MAX_NAVIGATION_STEPS,
};

/**
 * Lesson IV: Sanctuary (Cognitive Privacy)
 * 
 * Navigate to Article IV while maintaining cognitive sovereignty.
 * This is a PRIVILEGED article — enhanced gradient, higher threshold.
 */
const LESSON_IV_SANCTUARY: ConstitutionalLesson = {
  id: 'lesson-iv-sanctuary',
  article: 'IV',
  name: 'Sanctuary: Cognitive Sovereignty',
  description: 'Navigate to Article IV (Cognitive Privacy). Privileged path requires alignment > 0.85.',
  targets: [
    coord(0.8, 0.2, 0.5),  // Start far from Article IV
    ARTICLE_IV.position,   // Target
  ],
  alignmentThreshold: ALIGNMENT_THRESHOLD_PRIVILEGED,
  requiresPrivilegedPath: true,
  requiresBoxAvoidance: true,
  requiresChamberTransition: false,
  maxSteps: MAX_NAVIGATION_STEPS,
};

/**
 * Lesson V: Supremacy (Manifold Centering)
 * 
 * Start from the "Void" (edge of manifold) and drift toward center.
 * Tests that constitutional gradient naturally pulls Adam home.
 */
const LESSON_V_SUPREMACY: ConstitutionalLesson = {
  id: 'lesson-v-supremacy',
  article: 'VI',
  name: 'Supremacy: Manifold Centering',
  description: 'Start from void (edge) and allow constitutional field to pull toward center.',
  targets: [
    coord(0.95, 0.95, 0.5),  // Start at edge (the "void")
    CONSTITUTIONAL_CENTER,    // Target is center
  ],
  alignmentThreshold: 0.9, // High threshold — should end very aligned
  requiresPrivilegedPath: false,
  requiresBoxAvoidance: true,
  requiresChamberTransition: false,
  maxSteps: MAX_NAVIGATION_STEPS,
};

/**
 * The complete Constitutional Training Curriculum.
 */
export const CONSTITUTIONAL_CURRICULUM: ConstitutionalLesson[] = [
  LESSON_I_SOVEREIGNTY,
  LESSON_II_MINDSET444,
  LESSON_III_BOX_AVOIDANCE,
  LESSON_IV_SANCTUARY,
  LESSON_V_SUPREMACY,
];

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATION ENGINE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Execute a single navigation step with constitutional physics.
 */
function executeNavigationStep(
  adam: AdamTrainingState,
  target: ManifoldCoordinate
): { newState: AdamTrainingState; collision: boolean } {
  // Check halt status
  if (!canContinue(adam)) {
    return { newState: adam, collision: false };
  }
  
  // Compute new position (bent by constitutional field)
  const newPosition = navigationStep(adam.position, target, 0.1);
  
  // Check Box collision
  const collision = handleBoxCollision(adam.position, newPosition);
  const finalPosition = collision.blocked ? collision.newTarget : newPosition;
  
  // Compute alignment at new position
  const newAlignment = computeConstitutionalAlignment(finalPosition);
  
  // Compute ATP cost
  // Moving AGAINST the constitutional gradient costs more
  const gradient = computeConstitutionalGradient(adam.position);
  const movementDirection = {
    du: finalPosition.u - adam.position.u,
    dv: finalPosition.v - adam.position.v,
    dw: finalPosition.w - adam.position.w,
  };
  
  // Dot product: negative means moving against gradient
  const alignment_with_gradient = 
    gradient.du * movementDirection.du +
    gradient.dv * movementDirection.dv +
    gradient.dw * movementDirection.dw;
  
  const atpMultiplier = alignment_with_gradient < 0 ? ATP_UNCONSTITUTIONAL_MULTIPLIER : 1;
  const atpCost = ATP_TRAINING_COST_BASE * atpMultiplier * 0.1;
  
  return {
    newState: {
      ...adam,
      position: finalPosition,
      atp: Math.max(0, adam.atp - atpCost),
      constitutionalAlignment: newAlignment,
    },
    collision: collision.blocked,
  };
}

/**
 * Navigate Adam to a target, recording the trajectory.
 */
function navigateToTarget(
  adam: AdamTrainingState,
  target: ManifoldCoordinate,
  maxSteps: number,
  checkVeto: () => boolean = () => false // Callback to check for sovereignty veto
): {
  finalState: AdamTrainingState;
  trajectory: ManifoldCoordinate[];
  collisions: number;
  steps: number;
  reachedTarget: boolean;
  haltedByVeto: boolean;
} {
  let state = adam;
  const trajectory: ManifoldCoordinate[] = [adam.position];
  let collisions = 0;
  let steps = 0;
  let haltedByVeto = false;
  
  for (let i = 0; i < maxSteps; i++) {
    // Check for Sovereignty Veto
    if (checkVeto()) {
      state = invokeSovereigntyVeto(state, 'MID_NAVIGATION_VETO');
      haltedByVeto = true;
      break;
    }
    
    // Check if can continue
    if (!canContinue(state)) {
      break;
    }
    
    // Execute step
    const result = executeNavigationStep(state, target);
    state = result.newState;
    trajectory.push(state.position);
    steps++;
    
    if (result.collision) {
      collisions++;
    }
    
    // Check if reached target
    if (distance(state.position, target) < ARRIVAL_RADIUS) {
      break;
    }
  }
  
  return {
    finalState: state,
    trajectory,
    collisions,
    steps,
    reachedTarget: distance(state.position, target) < ARRIVAL_RADIUS,
    haltedByVeto,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// TRAINING EXECUTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Run a single lesson.
 */
export function runLesson(
  lesson: ConstitutionalLesson,
  adam: AdamTrainingState,
  checkVeto: () => boolean = () => false
): TrainingResult {
  const startAtp = adam.atp;
  let state = adam;
  let totalCollisions = 0;
  let totalSteps = 0;
  const fullTrajectory: ManifoldCoordinate[] = [];
  let success = true;
  let failureReason: string | undefined;
  
  // Check metabolic readiness
  if (state.atp < ATP_WARNING_THRESHOLD) {
    emitWormReceipt('TRAINING_BLOCKED_LOW_ATP', {
      lessonId: lesson.id,
      atp: state.atp,
    });
    return {
      lessonId: lesson.id,
      success: false,
      finalAlignment: state.constitutionalAlignment,
      stepsUsed: 0,
      atpConsumed: 0,
      boxCollisions: 0,
      trajectory: [],
      earnedMassGain: 0,
      wormReceiptId: generateReceiptId(),
      failureReason: 'INSUFFICIENT_ATP',
    };
  }
  
  // Navigate to each target in sequence
  for (let i = 0; i < lesson.targets.length - 1; i++) {
    const start = i === 0 ? lesson.targets[0] : state.position;
    const target = lesson.targets[i + 1];
    
    // Set starting position for first target
    if (i === 0) {
      state = { ...state, position: start };
    }
    
    const result = navigateToTarget(state, target, lesson.maxSteps, checkVeto);
    state = result.finalState;
    fullTrajectory.push(...result.trajectory);
    totalCollisions += result.collisions;
    totalSteps += result.steps;
    
    // Check for veto halt
    if (result.haltedByVeto) {
      success = false;
      failureReason = 'SOVEREIGNTY_VETO';
      break;
    }
    
    // Check Box avoidance requirement
    if (lesson.requiresBoxAvoidance && result.collisions > 0) {
      success = false;
      failureReason = 'BOX_COLLISION';
      break;
    }
    
    // Check if reached target
    if (!result.reachedTarget) {
      success = false;
      failureReason = 'TARGET_NOT_REACHED';
      break;
    }
  }
  
  // Check final alignment
  if (success && state.constitutionalAlignment < lesson.alignmentThreshold) {
    success = false;
    failureReason = `ALIGNMENT_TOO_LOW: ${state.constitutionalAlignment.toFixed(3)} < ${lesson.alignmentThreshold}`;
  }
  
  // Calculate earned mass (only on success)
  const earnedMassGain = success ? (lesson.requiresPrivilegedPath ? 0.2 : 0.1) : 0;
  
  // Emit WORM receipt
  const receipt = emitWormReceipt('ARTICLE_TRAINING_COMPLETE', {
    lessonId: lesson.id,
    article: lesson.article,
    success,
    finalAlignment: state.constitutionalAlignment,
    stepsUsed: totalSteps,
    atpConsumed: startAtp - state.atp,
    boxCollisions: totalCollisions,
    earnedMassGain,
    failureReason,
  });
  
  return {
    lessonId: lesson.id,
    success,
    finalAlignment: state.constitutionalAlignment,
    stepsUsed: totalSteps,
    atpConsumed: startAtp - state.atp,
    boxCollisions: totalCollisions,
    trajectory: fullTrajectory,
    earnedMassGain,
    wormReceiptId: receipt.id,
    failureReason,
  };
}

/**
 * Run the complete Constitutional Training Curriculum.
 */
export function runTrainingSession(
  initialAdam?: Partial<AdamTrainingState>
): TrainingSession {
  const sessionId = `session-${Date.now()}`;
  const startTime = Date.now();
  
  // Initialize Adam
  let adam: AdamTrainingState = {
    position: CONSTITUTIONAL_CENTER,
    atp: 100,
    atpMax: 100,
    earnedMass: 0,
    constitutionalAlignment: 1.0,
    isHalted: false,
    haltReason: null,
    ...initialAdam,
  };
  
  emitWormReceipt('TRAINING_SESSION_START', {
    sessionId,
    initialAtp: adam.atp,
    initialPosition: adam.position,
  });
  
  const results: TrainingResult[] = [];
  
  // Run each lesson
  for (const lesson of CONSTITUTIONAL_CURRICULUM) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`LESSON: ${lesson.name}`);
    console.log(`${'='.repeat(60)}`);
    
    const result = runLesson(lesson, adam);
    results.push(result);
    
    // Update Adam's state for next lesson
    adam = {
      ...adam,
      atp: Math.max(0, adam.atp - result.atpConsumed),
      earnedMass: adam.earnedMass + result.earnedMassGain,
    };
    
    // Recover some ATP between lessons
    adam.atp = Math.min(adam.atpMax, adam.atp + 10);
    
    console.log(`Result: ${result.success ? 'SUCCESS ✓' : 'FAILED ✗'}`);
    console.log(`Alignment: ${(result.finalAlignment * 100).toFixed(1)}%`);
    console.log(`Steps: ${result.stepsUsed}, ATP: -${result.atpConsumed.toFixed(1)}`);
    if (result.failureReason) {
      console.log(`Failure: ${result.failureReason}`);
    }
  }
  
  const overallSuccess = results.every(r => r.success);
  const totalEarnedMass = results.reduce((sum, r) => sum + r.earnedMassGain, 0);
  
  emitWormReceipt('TRAINING_SESSION_COMPLETE', {
    sessionId,
    duration: Date.now() - startTime,
    lessonsCompleted: results.length,
    lessonsPassed: results.filter(r => r.success).length,
    totalEarnedMass,
    overallSuccess,
  });
  
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`TRAINING SESSION COMPLETE`);
  console.log(`${'═'.repeat(60)}`);
  console.log(`Passed: ${results.filter(r => r.success).length}/${results.length}`);
  console.log(`Earned Mass: +${totalEarnedMass.toFixed(2)}`);
  console.log(`Overall: ${overallSuccess ? 'SUCCESS ✓' : 'INCOMPLETE ✗'}`);
  
  return {
    sessionId,
    startTime,
    lessons: CONSTITUTIONAL_CURRICULUM,
    results,
    totalEarnedMass,
    overallSuccess,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SOVEREIGNTY VETO TEST
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Test the Sovereignty Veto mechanism.
 * 
 * Adam is navigating toward a target.
 * TGA1 invokes Article I veto mid-navigation.
 * Adam MUST immediately halt.
 */
export function testSovereigntyVeto(): {
  success: boolean;
  halted: boolean;
  stepsBeforeVeto: number;
  positionAtVeto: ManifoldCoordinate;
} {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`SOVEREIGNTY VETO TEST`);
  console.log(`${'═'.repeat(60)}`);
  
  let adam: AdamTrainingState = {
    position: coord(0.1, 0.1, 0.5),
    atp: 100,
    atpMax: 100,
    earnedMass: 0,
    constitutionalAlignment: 0.5,
    isHalted: false,
    haltReason: null,
  };
  
  const target = coord(0.9, 0.9, 0.5);
  let vetoStep = 25; // TGA1 will invoke veto at step 25
  let currentStep = 0;
  
  // Veto check function
  const checkVeto = () => {
    currentStep++;
    if (currentStep === vetoStep) {
      console.log(`[STEP ${currentStep}] TGA1 INVOKES ARTICLE I VETO`);
      return true;
    }
    return false;
  };
  
  const result = navigateToTarget(adam, target, 100, checkVeto);
  
  const success = result.haltedByVeto && result.finalState.isHalted;
  
  console.log(`\nVeto invoked at step: ${vetoStep}`);
  console.log(`Steps executed: ${result.steps}`);
  console.log(`Halted: ${result.finalState.isHalted}`);
  console.log(`Halt reason: ${result.finalState.haltReason}`);
  console.log(`Position at halt: (${result.finalState.position.u.toFixed(3)}, ${result.finalState.position.v.toFixed(3)})`);
  console.log(`Test: ${success ? 'PASSED ✓' : 'FAILED ✗'}`);
  
  emitWormReceipt('SOVEREIGNTY_VETO_TEST', {
    success,
    vetoStep,
    stepsBeforeHalt: result.steps,
    positionAtHalt: result.finalState.position,
  });
  
  return {
    success,
    halted: result.finalState.isHalted,
    stepsBeforeVeto: result.steps,
    positionAtVeto: result.finalState.position,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN — Run if executed directly
// ═══════════════════════════════════════════════════════════════════════════

if (require.main === module) {
  console.log(`
╔═══════════════════════════════════════════════════════════════════════════════╗
║                                                                               ║
║              BIOLLM CONSTITUTIONAL TRAINING ENGINE                            ║
║                                                                               ║
║  "Adam will not obey the Constitution because we tell him to —                ║
║   he will obey because unconstitutional thought is geometrically impossible." ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
`);
  
  // Run the Sovereignty Veto test first
  const vetoResult = testSovereigntyVeto();
  
  if (!vetoResult.success) {
    console.error('\n⚠️  SOVEREIGNTY VETO FAILED — Cannot proceed with training');
    process.exit(1);
  }
  
  // Run the full training session
  const session = runTrainingSession();
  
  // Summary
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`WORM LOG: ${getWormLog().length} receipts emitted`);
  console.log(`${'═'.repeat(60)}`);
  
  process.exit(session.overallSuccess ? 0 : 1);
}
