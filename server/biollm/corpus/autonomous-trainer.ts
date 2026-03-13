/**
 * Autonomous Trainer
 * 
 * Adam auto-executes cube moves toward target states.
 * The training loop runs until:
 * - Resonance threshold (0.85 Hz) is met
 * - God's Number distance is minimized
 * - Constitutional alignment is achieved
 */

import { getGlobalCubeListener, CubePosition } from '../organism/cube/cube-control-listener';
import { CUBE_LESSONS, LessonSubgroup, evaluateLessonAlignment, computeMoveSequenceForLesson } from './cube-lessons';
import { CHR10MotorDecoder } from '../organism/chr10/motor-decoder';
import { CorpusPath, textToHilbertPath, computeGodsNumber } from './corpus-codec';
import * as fs from 'fs';
import * as path from 'path';

export interface TrainingState {
  isRunning: boolean;
  currentLesson: number;
  currentStep: number;
  totalSteps: number;
  earnedMass: number;
  resonanceHz: number;
  distanceToSolved: number;
  passedLessons: string[];
  failedLessons: string[];
}

export interface TrainingResult {
  lessonId: string;
  passed: boolean;
  alignment: number;
  stepsUsed: number;
  earnedMass: number;
  finalResonance: number;
  moveSequence: string[];
  reason?: string;
}

let trainingState: TrainingState = {
  isRunning: false,
  currentLesson: 0,
  currentStep: 0,
  totalSteps: 0,
  earnedMass: 0,
  resonanceHz: 0,
  distanceToSolved: 20,
  passedLessons: [],
  failedLessons: []
};

const PERSISTENCE_PATH = 'data/decoder/earned_mass.json';

function persistEarnedMass(mass: number): void {
  try {
    const dir = path.dirname(PERSISTENCE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    let existingMass = 0;
    if (fs.existsSync(PERSISTENCE_PATH)) {
      const data = JSON.parse(fs.readFileSync(PERSISTENCE_PATH, 'utf-8'));
      existingMass = data.earnedMass || 0;
    }
    
    fs.writeFileSync(PERSISTENCE_PATH, JSON.stringify({
      earnedMass: existingMass + mass,
      lastUpdated: new Date().toISOString()
    }, null, 2));
  } catch (e) {
    console.error('Failed to persist earned mass:', e);
  }
}

function loadEarnedMass(): number {
  try {
    if (fs.existsSync(PERSISTENCE_PATH)) {
      const data = JSON.parse(fs.readFileSync(PERSISTENCE_PATH, 'utf-8'));
      return data.earnedMass || 0;
    }
  } catch (e) {
    console.error('Failed to load earned mass:', e);
  }
  return 0;
}

export function getTrainingState(): TrainingState {
  return { ...trainingState };
}

export async function runLessonTraining(
  lesson: LessonSubgroup,
  maxSteps: number = 50,
  onStep?: (step: number, position: CubePosition, resonance: number) => void
): Promise<TrainingResult> {
  const listener = getGlobalCubeListener();
  const decoder = new CHR10MotorDecoder({ outputLength: 64 });
  
  const moveSequence: string[] = [];
  let stepsUsed = 0;
  let lastResonance = 0;
  
  for (let step = 0; step < maxSteps; step++) {
    stepsUsed = step + 1;
    
    const suggestedMoves = computeMoveSequenceForLesson(
      listener.getCurrentAddress(),
      lesson,
      3
    );
    
    for (const move of suggestedMoves) {
      const result = listener.onCubeMove(move);
      if (result) {
        moveSequence.push(move);
      }
    }
    
    const position = listener.getPosition();
    const output = decoder.decode(position.canvasCoords);
    lastResonance = output.confidence;
    
    if (onStep) {
      onStep(step, position, lastResonance);
    }
    
    const evaluation = evaluateLessonAlignment(position, lesson, lastResonance);
    
    if (evaluation.passed) {
      const earnedMass = 0.1 * evaluation.alignment;
      persistEarnedMass(earnedMass);
      
      return {
        lessonId: lesson.id,
        passed: true,
        alignment: evaluation.alignment,
        stepsUsed,
        earnedMass,
        finalResonance: lastResonance,
        moveSequence
      };
    }
    
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  
  const finalPosition = listener.getPosition();
  const finalOutput = decoder.decode(finalPosition.canvasCoords);
  const finalEval = evaluateLessonAlignment(finalPosition, lesson, finalOutput.confidence);
  
  return {
    lessonId: lesson.id,
    passed: false,
    alignment: finalEval.alignment,
    stepsUsed,
    earnedMass: 0,
    finalResonance: finalOutput.confidence,
    moveSequence,
    reason: finalEval.reason || 'Max steps reached'
  };
}

export async function runAutonomousTraining(
  onLessonStart?: (lesson: LessonSubgroup, index: number) => void,
  onLessonComplete?: (result: TrainingResult) => void,
  onStep?: (lessonIndex: number, step: number, position: CubePosition, resonance: number) => void
): Promise<TrainingResult[]> {
  trainingState = {
    isRunning: true,
    currentLesson: 0,
    currentStep: 0,
    totalSteps: CUBE_LESSONS.length * 50,
    earnedMass: loadEarnedMass(),
    resonanceHz: 0,
    distanceToSolved: 20,
    passedLessons: [],
    failedLessons: []
  };
  
  const results: TrainingResult[] = [];
  
  for (let i = 0; i < CUBE_LESSONS.length; i++) {
    const lesson = CUBE_LESSONS[i];
    trainingState.currentLesson = i;
    
    if (onLessonStart) {
      onLessonStart(lesson, i);
    }
    
    const result = await runLessonTraining(
      lesson,
      50,
      (step, position, resonance) => {
        trainingState.currentStep = step;
        trainingState.resonanceHz = Math.round(resonance * 1000);
        trainingState.distanceToSolved = computeGodsNumber(position.moveHistory);
        
        if (onStep) {
          onStep(i, step, position, resonance);
        }
      }
    );
    
    results.push(result);
    
    if (result.passed) {
      trainingState.passedLessons.push(result.lessonId);
      trainingState.earnedMass += result.earnedMass;
    } else {
      trainingState.failedLessons.push(result.lessonId);
    }
    
    if (onLessonComplete) {
      onLessonComplete(result);
    }
  }
  
  trainingState.isRunning = false;
  
  return results;
}

export function stopAutonomousTraining(): void {
  trainingState.isRunning = false;
}
