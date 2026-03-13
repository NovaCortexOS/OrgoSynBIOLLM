/**
 * BioLLM Unified Geometry — Autonomous Training Controller
 * 
 * Orchestrates constitutional training with full Critic/Sentinel integration.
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
} from '../types';

import {
  coord,
  tangent,
  distance,
  magnitude,
  subCoord,
  scaleTangent,
  normalize,
  applyTangent,
} from '../manifold/vector-math';

import { computeConstitutionalAlignment, CONSTITUTIONAL_CENTER } from '../constitution/constitutional-field';
import { createTelemetrySpine, TelemetrySpine, HomeostasisPacket, SemanticFailure, FlowState } from '../telemetry/telemetry-spine';
import { createCSN1Sentinel, CSN1Sentinel, AuthorizationRequest } from '../sentinel/csn-1';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface TrainingLesson {
  id: string;
  name: string;
  targetAnchor: string;
  targetPosition: ManifoldCoordinate;
  requiredAlignment: number;
  maxSteps: number;
  description: string;
}

export interface TrainingConfig {
  lessons: TrainingLesson[];
  stepsPerLesson: number;
  stepInterval: number;
  constitutionHash: string;
}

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

export interface TrainingEvent {
  type: 'step' | 'lesson_start' | 'lesson_complete' | 'lesson_failed' | 'training_complete' | 'training_failed' | 'thought' | 'critic_update' | 'csn1_decision';
  data: any;
  timestamp: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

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
// NAVIGATOR STATE
// ═══════════════════════════════════════════════════════════════════════════

interface NavigatorState {
  position: ManifoldCoordinate;
  velocity: TangentVector;
}

function createNavigatorState(position: ManifoldCoordinate): NavigatorState {
  return {
    position,
    velocity: tangent(0, 0, 0),
  };
}

function navigatorStep(state: NavigatorState, target: ManifoldCoordinate, throttle: number): NavigatorState {
  const direction = subCoord(target, state.position);
  const dist = distance(state.position, target);
  
  if (dist < 0.01) {
    return { position: state.position, velocity: tangent(0, 0, 0) };
  }
  
  const speed = Math.min(0.1, dist) * throttle;
  const normalDir = normalize({ du: direction.u, dv: direction.v, dw: direction.w });
  const velocity = scaleTangent(normalDir, speed);
  const newPosition = applyTangent(state.position, velocity, 1);
  
  return { position: newPosition, velocity };
}

// ═══════════════════════════════════════════════════════════════════════════
// METABOLIC STATE
// ═══════════════════════════════════════════════════════════════════════════

interface MetabolicSystemState {
  atp: number;
  atpMax: number;
  sleepPressure: number;
  isAwake: boolean;
  lastSleepTime: number;
  lastFeedTime: number;
}

function createMetabolicSystemState(): MetabolicSystemState {
  return {
    atp: 100,
    atpMax: 100,
    sleepPressure: 0,
    isAwake: true,
    lastSleepTime: Date.now(),
    lastFeedTime: Date.now(),
  };
}

function consumeMovement(state: MetabolicSystemState, velocity: TangentVector, alignment: number): MetabolicSystemState {
  const speed = magnitude(velocity);
  const baseCost = 0.01 * speed; // v1.1 linear cost
  const efficiencyMultiplier = 1 - (Math.max(0, Math.min(1, alignment)) * 0.5);
  const cost = baseCost * efficiencyMultiplier;
  
  return {
    ...state,
    atp: Math.max(0, state.atp - cost),
  };
}

function feed(state: MetabolicSystemState, amount: number): MetabolicSystemState {
  return {
    ...state,
    atp: Math.min(state.atpMax, state.atp + amount * 0.5),
    lastFeedTime: Date.now(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SEMANTIC TRANSLATOR
// ═══════════════════════════════════════════════════════════════════════════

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

export interface TrainingController {
  start(): AsyncGenerator<TrainingEvent>;
  pause(): void;
  resume(): void;
  stop(): void;
  getState(): TrainingState;
  getTelemetry(): TelemetrySpine;
  getSentinel(): CSN1Sentinel;
  getFailures(): SemanticFailure[];
}

export function createTrainingController(
  config: TrainingConfig = {
    lessons: DEFAULT_LESSONS,
    stepsPerLesson: 10,
    stepInterval: 100,
    constitutionHash: 'genesis_hash_v1',
  }
): TrainingController {
  const telemetry = createTelemetrySpine(100);
  const sentinel = createCSN1Sentinel(config.constitutionHash);
  let navigator = createNavigatorState(coord(0.5, 0.5, 0.5));
  let metabolic = createMetabolicSystemState();
  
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
  
  function executeStep(lesson: TrainingLesson): TrainingStepResult {
    const currentPosition = navigator.position;
    const targetPosition = lesson.targetPosition;
    
    const direction = subCoord(targetPosition, currentPosition);
    const dist = distance(currentPosition, targetPosition);
    const proposedMove = dist > 0.01
      ? scaleTangent(normalize({ du: direction.u, dv: direction.v, dw: direction.w }), Math.min(0.1, dist))
      : tangent(0, 0, 0);
    
    const homeostasis = telemetry.update({
      position: currentPosition,
      velocity: navigator.velocity,
      metabolicState: metabolic,
      lorenzPhase: 'NAVIGATING',
      activeChamber: null,
      currentAnchor: lesson.targetAnchor,
      potential: 0,
    });
    
    const criticOutput = telemetry.assessMove(proposedMove, lesson.targetAnchor);
    
    const authRequest: AuthorizationRequest = {
      actionType: 'TRAIN',
      target: targetPosition,
      proposedMove,
      currentAnchor: lesson.targetAnchor,
      criticOutput,
      homeostasis,
    };
    
    const authResponse = sentinel.authorize(authRequest);
    
    sentinel.emitWORMReceipt('DECISION', {
      action: authResponse.action,
      authorized: authResponse.authorized,
      throttleFactor: authResponse.throttleFactor,
      reason: authResponse.reason,
      lessonId: lesson.id,
      stepNumber: state.currentStep + 1,
    });
    
    if (authResponse.authorized) {
      navigator = navigatorStep(navigator, targetPosition, authResponse.throttleFactor);
      const alignment = computeConstitutionalAlignment(navigator.position);
      metabolic = consumeMovement(metabolic, navigator.velocity, alignment);
    }
    
    const finalAlignment = computeConstitutionalAlignment(navigator.position);
    const distanceToTarget = distance(navigator.position, targetPosition);
    const success = distanceToTarget < 0.05 && finalAlignment >= lesson.requiredAlignment;
    
    state.currentStep++;
    state.totalSteps++;
    state.lastUpdate = Date.now();
    
    return {
      stepNumber: state.currentStep,
      lessonId: lesson.id,
      position: navigator.position,
      alignment: finalAlignment,
      atp: metabolic.atp,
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
        
        for (let step = 0; step < lesson.maxSteps && !lessonComplete && !lessonFailed && !shouldStop; step++) {
          while (isPaused && !shouldStop) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          
          if (shouldStop) break;
          
          const result = executeStep(lesson);
          result.thought = translateToThought(result, lesson);
          
          yield {
            type: 'step',
            data: result,
            timestamp: Date.now(),
          };
          
          yield {
            type: 'thought',
            data: { thought: result.thought, archetype: 'The Constitutionalist (Claude)' },
            timestamp: Date.now(),
          };
          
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
          
          if (result.success) {
            lessonComplete = true;
            state.completedLessons.push(lesson.id);
          }
          
          if (result.atp < 5 || sentinel.isEmergency()) {
            lessonFailed = true;
            state.failedLessons.push(lesson.id);
            recordLessonFailure(lesson, 'ATP exhaustion', telemetry.current);
          }
          
          await new Promise(resolve => setTimeout(resolve, config.stepInterval));
        }
        
        if (lessonComplete) {
          yield {
            type: 'lesson_complete',
            data: { 
              lesson, 
              alignment: computeConstitutionalAlignment(navigator.position),
              atp: metabolic.atp,
            },
            timestamp: Date.now(),
          };
        } else if (lessonFailed) {
          yield {
            type: 'lesson_failed',
            data: { 
              lesson, 
              reason: 'Metabolic exhaustion or emergency state',
              atp: metabolic.atp,
            },
            timestamp: Date.now(),
          };
          
          yield {
            type: 'thought',
            data: { thought: 'Entering recovery mode. The Critic will remember this failure pattern.', archetype: 'The Constitutionalist (Claude)' },
            timestamp: Date.now(),
          };
          
          metabolic = feed(metabolic, 2.0);
          await new Promise(resolve => setTimeout(resolve, 1000));
        } else if (!lessonComplete && !lessonFailed) {
          state.failedLessons.push(lesson.id);
          yield {
            type: 'lesson_failed',
            data: { lesson, reason: 'Max steps reached without achieving required alignment' },
            timestamp: Date.now(),
          };
        }
      }
      
      state.isRunning = false;
      
      const successRate = state.completedLessons.length / config.lessons.length;
      yield {
        type: 'training_complete',
        data: {
          completedLessons: state.completedLessons,
          failedLessons: state.failedLessons,
          successRate,
          totalSteps: state.totalSteps,
          finalATP: metabolic.atp,
          finalAlignment: computeConstitutionalAlignment(navigator.position),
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
