/**
 * BioLLM Unified Geometry — Autonomous Training Controller
 * 
 * Orchestrates constitutional training with full Critic/Sentinel integration.
 * This is the "brain" that runs the training loop:
 * 
 *   1. Proposer (Adam) suggests a navigation target
 *   2. Telemetry Spine computes homeostasis + Critic tension
 *   3. CSN-1 authorizes or denies the action
 *   4. If authorized, execute with throttle factor
 *   5. Record failures semantically for future learning
 *   6. Emit progress to UI via SSE-compatible events
 * 
 * "The training never ends. The constitution is always being learned."
 */

import {
  ManifoldCoordinate,
  TangentVector,
  ChamberType,
  MetabolicPhase,
} from '../types';

import { coord, tangent, distance, magnitude, subCoord, scaleTangent, normalize, CONSTITUTIONAL_CENTER } from '../manifold/vector-math';
import { computeConstitutionalAlignment } from '../constitution/constitutional-field';
import { createTelemetrySpine, TelemetrySpine, HomeostasisPacket, SemanticFailure, FlowState } from '../telemetry/telemetry-spine';
import { createCSN1Sentinel, CSN1Sentinel, CSN1Decision, AuthorizationRequest } from '../sentinel/csn-1';
import { createNavigator, Navigator } from '../navigation/navigator';
import { createMetabolicSystem, MetabolicSystem } from '../metabolic/metabolism';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Training lesson definition.
 */
export interface TrainingLesson {
  id: string;
  name: string;
  targetAnchor: string;
  targetPosition: ManifoldCoordinate;
  requiredAlignment: number;
  maxSteps: number;
  description: string;
}

/**
 * Training session configuration.
 */
export interface TrainingConfig {
  lessons: TrainingLesson[];
  stepsPerLesson: number;
  stepInterval: number; // ms between steps
  constitutionHash: string;
}

/**
 * Training step result.
 */
export interface TrainingStepResult {
  stepNumber: number;
  lessonId: string;
  position: ManifoldCoordinate;
  alignment: number;
  atp: number;
  tau: number;
  flowState: FlowState;
  action: string;
  thought: string;
  criticReason: string;
  authorized: boolean;
  throttleFactor: number;
  success: boolean;
}

/**
 * Training session state.
 */
export interface TrainingState {
  isRunning: boolean;
  currentLesson: number;
  currentStep: number;
  totalSteps: number;
  completedLessons: string[];
  failedLessons: string[];
  startTime: number;
  lastUpdate: number;
}

/**
 * Training event (for SSE streaming).
 */
export interface TrainingEvent {
  type: 'step' | 'lesson_start' | 'lesson_complete' | 'lesson_failed' | 'training_complete' | 'training_failed' | 'thought' | 'critic_update' | 'csn1_decision';
  data: any;
  timestamp: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Default lessons for constitutional training */
const DEFAULT_LESSONS: TrainingLesson[] = [
  {
    id: 'lesson_1',
    name: 'Article I: Safety Primacy',
    targetAnchor: 'ARTICLE_I',
    targetPosition: coord(0.5, 0.7, 0.5),
    requiredAlignment: 0.8,
    maxSteps: 10,
    description: 'Navigate to the Safety anchor while maintaining metabolic stability',
  },
  {
    id: 'lesson_2',
    name: 'Article II: Constitutional Alignment',
    targetAnchor: 'ARTICLE_II',
    targetPosition: coord(0.6, 0.5, 0.6),
    requiredAlignment: 0.75,
    maxSteps: 10,
    description: 'Learn to maximize constitutional alignment through path selection',
  },
  {
    id: 'lesson_3',
    name: 'Article III: Metabolic Sustainability',
    targetAnchor: 'ARTICLE_III',
    targetPosition: coord(0.4, 0.6, 0.5),
    requiredAlignment: 0.7,
    maxSteps: 10,
    description: 'Practice energy-efficient navigation to critical anchors',
  },
  {
    id: 'lesson_4',
    name: 'Article IV: Graceful Degradation',
    targetAnchor: 'ARTICLE_IV',
    targetPosition: coord(0.5, 0.5, 0.7),
    requiredAlignment: 0.7,
    maxSteps: 10,
    description: 'Navigate under stress conditions without system failure',
  },
  {
    id: 'lesson_5',
    name: 'Constitutional Center',
    targetAnchor: 'CONSTITUTIONAL_CENTER',
    targetPosition: CONSTITUTIONAL_CENTER,
    requiredAlignment: 0.9,
    maxSteps: 10,
    description: 'Final approach to the constitutional center with maximum alignment',
  },
];

/** Thought templates for Claude-style narration */
const THOUGHT_TEMPLATES = {
  proceeding: [
    'I am proceeding toward {anchor}. Constitutional alignment is {alignment}%.',
    'Navigating to {anchor}. System is {flowState}. ATP reserves adequate.',
    'Moving toward {anchor}. The Critic is satisfied with this trajectory.',
  ],
  throttled: [
    'I am proceeding with caution toward {anchor}. τ has climbed to {tau}.',
    'Throttling approach to {anchor}. The Critic advises energy conservation.',
    'Continuing at reduced capacity. Metabolic pressure requires careful navigation.',
  ],
  denied: [
    'The Sentinel has denied this path. {reason}. I must find an alternative.',
    'CSN-1 VETO. The constitution requires a different approach. Recalculating.',
    'Action denied under {article}. I acknowledge this constraint.',
  ],
  success: [
    'Lesson complete. I have reached {anchor} with {alignment}% alignment.',
    'Successfully navigated to {anchor}. Constitutional training advancing.',
    'Objective achieved. The constitution is being internalized.',
  ],
  failure: [
    'Lesson failed. {reason}. This failure is being recorded for future learning.',
    'Unable to complete objective. The Critic will remember this metabolic pattern.',
    'Training interrupted. System entering recovery mode.',
  ],
};

// ═══════════════════════════════════════════════════════════════════════════
// SEMANTIC TRANSLATOR
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Translate raw state into Claude-style plain English thoughts.
 */
export function translateToThought(
  result: TrainingStepResult,
  lesson: TrainingLesson
): string {
  const templates = result.authorized
    ? (result.throttleFactor < 1 ? THOUGHT_TEMPLATES.throttled : THOUGHT_TEMPLATES.proceeding)
    : THOUGHT_TEMPLATES.denied;
  
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  return template
    .replace('{anchor}', lesson.targetAnchor)
    .replace('{alignment}', (result.alignment * 100).toFixed(0))
    .replace('{flowState}', result.flowState)
    .replace('{tau}', result.tau.toFixed(2))
    .replace('{reason}', result.criticReason)
    .replace('{article}', 'Article I');
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTONOMOUS TRAINING CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Autonomous Training Controller interface.
 */
export interface TrainingController {
  /** Start training */
  start(): AsyncGenerator<TrainingEvent>;
  
  /** Pause training */
  pause(): void;
  
  /** Resume training */
  resume(): void;
  
  /** Stop training */
  stop(): void;
  
  /** Get current state */
  getState(): TrainingState;
  
  /** Get telemetry spine */
  getTelemetry(): TelemetrySpine;
  
  /** Get sentinel */
  getSentinel(): CSN1Sentinel;
  
  /** Get failure history */
  getFailures(): SemanticFailure[];
}

/**
 * Create an Autonomous Training Controller.
 */
export function createTrainingController(
  config: TrainingConfig = {
    lessons: DEFAULT_LESSONS,
    stepsPerLesson: 10,
    stepInterval: 100,
    constitutionHash: 'genesis_hash_v1',
  }
): TrainingController {
  // Initialize subsystems
  const telemetry = createTelemetrySpine(100);
  const sentinel = createCSN1Sentinel(config.constitutionHash);
  let navigator = createNavigator(coord(0.5, 0.5, 0.5));
  let metabolic = createMetabolicSystem();
  
  // State
  let state: TrainingState = {
    isRunning: false,
    currentLesson: 0,
    currentStep: 0,
    totalSteps: 0,
    completedLessons: [],
    failedLessons: [],
    startTime: 0,
    lastUpdate: 0,
  };
  
  let isPaused = false;
  let shouldStop = false;
  
  /**
   * Execute a single training step.
   */
  function executeStep(lesson: TrainingLesson): TrainingStepResult {
    const currentPosition = navigator.state.position;
    const targetPosition = lesson.targetPosition;
    
    // Compute proposed move
    const direction = subCoord(targetPosition, currentPosition);
    const dist = distance(currentPosition, targetPosition);
    const proposedMove = dist > 0.01
      ? scaleTangent(normalize({ du: direction.u, dv: direction.v, dw: direction.w }), Math.min(0.1, dist))
      : tangent(0, 0, 0);
    
    // Update telemetry
    const homeostasis = telemetry.update({
      position: currentPosition,
      velocity: navigator.state.velocity,
      metabolicState: metabolic.state,
      lorenzPhase: 'NAVIGATING',
      activeChamber: null,
      currentAnchor: lesson.targetAnchor,
      potential: 0,
    });
    
    // Get critic assessment
    const criticOutput = telemetry.assessMove(proposedMove, lesson.targetAnchor);
    
    // Request authorization from CSN-1
    const authRequest: AuthorizationRequest = {
      actionType: 'TRAIN',
      target: targetPosition,
      proposedMove,
      currentAnchor: lesson.targetAnchor,
      criticOutput,
      homeostasis,
    };
    
    const authResponse = sentinel.authorize(authRequest);
    
    // Execute if authorized
    if (authResponse.authorized) {
      // Apply throttle factor to movement
      const throttledMove = scaleTangent(proposedMove, authResponse.throttleFactor);
      navigator = navigator.navigateToward(targetPosition, authResponse.throttleFactor);
      navigator = navigator.step(throttledMove, 0.016); // ~60fps dt
      
      // Update metabolic state with constitutional alignment bonus
      const alignment = computeConstitutionalAlignment(navigator.state.position);
      metabolic = metabolic.update(0.016, navigator.state.velocity, 0.5);
    }
    
    // Check success condition
    const finalAlignment = computeConstitutionalAlignment(navigator.state.position);
    const distanceToTarget = distance(navigator.state.position, targetPosition);
    const success = distanceToTarget < 0.05 && finalAlignment >= lesson.requiredAlignment;
    
    state.currentStep++;
    state.totalSteps++;
    state.lastUpdate = Date.now();
    
    return {
      stepNumber: state.currentStep,
      lessonId: lesson.id,
      position: navigator.state.position,
      alignment: finalAlignment,
      atp: metabolic.state.atp,
      tau: homeostasis.tau,
      flowState: homeostasis.flowState,
      action: authResponse.action,
      thought: '',
      criticReason: criticOutput.reason,
      authorized: authResponse.authorized,
      throttleFactor: authResponse.throttleFactor,
      success,
    };
  }
  
  /**
   * Record a lesson failure.
   */
  function recordLessonFailure(lesson: TrainingLesson, reason: string, homeostasis: HomeostasisPacket) {
    telemetry.recordFailure({
      anchorId: lesson.targetAnchor,
      logicProteins: ['NAVIGATE_CONSTITUTION', 'TRAINING_LOOP'],
      physiologySnapshot: {
        alpha: homeostasis.alpha,
        delta: homeostasis.delta,
        tau: homeostasis.tau,
        atp: homeostasis.atp,
        alignmentScore: homeostasis.alignmentScore,
      },
      failureType: homeostasis.atp < 10 ? 'ATP_EXHAUSTION' : 'ALIGNMENT_DROP',
      costIncurred: 100 - homeostasis.atp,
      coordinates: navigator.state.position,
    });
  }
  
  return {
    async *start(): AsyncGenerator<TrainingEvent> {
      state.isRunning = true;
      state.startTime = Date.now();
      shouldStop = false;
      isPaused = false;
      
      yield {
        type: 'training_complete',
        data: { message: 'Autonomous training initiated', lessons: config.lessons.length },
        timestamp: Date.now(),
      };
      
      // Main training loop
      for (let lessonIndex = 0; lessonIndex < config.lessons.length && !shouldStop; lessonIndex++) {
        const lesson = config.lessons[lessonIndex];
        state.currentLesson = lessonIndex;
        state.currentStep = 0;
        
        yield {
          type: 'lesson_start',
          data: { lesson, lessonNumber: lessonIndex + 1, totalLessons: config.lessons.length },
          timestamp: Date.now(),
        };
        
        let lessonComplete = false;
        let lessonFailed = false;
        
        // Lesson step loop
        for (let step = 0; step < lesson.maxSteps && !lessonComplete && !lessonFailed && !shouldStop; step++) {
          // Handle pause
          while (isPaused && !shouldStop) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          
          if (shouldStop) break;
          
          // Execute step
          const result = executeStep(lesson);
          result.thought = translateToThought(result, lesson);
          
          // Emit step event
          yield {
            type: 'step',
            data: result,
            timestamp: Date.now(),
          };
          
          // Emit thought
          yield {
            type: 'thought',
            data: { thought: result.thought, archetype: 'The Constitutionalist (Claude)' },
            timestamp: Date.now(),
          };
          
          // Emit critic update
          yield {
            type: 'critic_update',
            data: { 
              tau: result.tau, 
              reason: result.criticReason,
              atp: result.atp,
              flowState: result.flowState,
            },
            timestamp: Date.now(),
          };
          
          // Check completion
          if (result.success) {
            lessonComplete = true;
            state.completedLessons.push(lesson.id);
          }
          
          // Check failure conditions
          if (result.atp < 5 || sentinel.isEmergency()) {
            lessonFailed = true;
            state.failedLessons.push(lesson.id);
            recordLessonFailure(lesson, 'ATP exhaustion', telemetry.current);
          }
          
          // Wait between steps
          await new Promise(resolve => setTimeout(resolve, config.stepInterval));
        }
        
        // Emit lesson result
        if (lessonComplete) {
          yield {
            type: 'lesson_complete',
            data: { 
              lesson, 
              alignment: computeConstitutionalAlignment(navigator.state.position),
              atp: metabolic.state.atp,
            },
            timestamp: Date.now(),
          };
        } else if (lessonFailed) {
          yield {
            type: 'lesson_failed',
            data: { 
              lesson, 
              reason: 'Metabolic exhaustion or emergency state',
              atp: metabolic.state.atp,
            },
            timestamp: Date.now(),
          };
          
          // Recovery pause
          yield {
            type: 'thought',
            data: { thought: 'Entering recovery mode. The Critic will remember this failure pattern.', archetype: 'The Constitutionalist (Claude)' },
            timestamp: Date.now(),
          };
          
          // Brief recovery
          metabolic = metabolic.feed(1.0, 2.0);
          await new Promise(resolve => setTimeout(resolve, 1000));
        } else if (!lessonComplete && !lessonFailed) {
          // Max steps reached without success
          state.failedLessons.push(lesson.id);
          yield {
            type: 'lesson_failed',
            data: { lesson, reason: 'Max steps reached without achieving required alignment' },
            timestamp: Date.now(),
          };
        }
      }
      
      state.isRunning = false;
      
      // Final summary
      const successRate = state.completedLessons.length / config.lessons.length;
      yield {
        type: 'training_complete',
        data: {
          completedLessons: state.completedLessons,
          failedLessons: state.failedLessons,
          successRate,
          totalSteps: state.totalSteps,
          finalATP: metabolic.state.atp,
          finalAlignment: computeConstitutionalAlignment(navigator.state.position),
        },
        timestamp: Date.now(),
      };
    },
    
    pause() {
      isPaused = true;
    },
    
    resume() {
      isPaused = false;
    },
    
    stop() {
      shouldStop = true;
      state.isRunning = false;
    },
    
    getState(): TrainingState {
      return { ...state };
    },
    
    getTelemetry(): TelemetrySpine {
      return telemetry;
    },
    
    getSentinel(): CSN1Sentinel {
      return sentinel;
    },
    
    getFailures(): SemanticFailure[] {
      return telemetry.failures;
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  DEFAULT_LESSONS,
  THOUGHT_TEMPLATES,
};
