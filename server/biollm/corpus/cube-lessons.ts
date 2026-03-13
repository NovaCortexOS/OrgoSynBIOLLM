/**
 * Cube Lessons
 * 
 * Maps Constitutional Lessons to Cube Group Theory subgroups.
 * Each lesson corresponds to mastering a specific subset of cube moves.
 * 
 * Rubik's Cube has 43 quintillion configurations.
 * God's Number is 20 - any state can be solved in 20 moves or fewer.
 * 
 * Lessons map to cube face alignment:
 * - Art I (Sovereignty): R-face alignment (Right moves)
 * - Art II (Mindset): U-face alignment (Upper moves)  
 * - Art III (Box Avoidance): F-face alignment (Front moves)
 * - Art IV (Sanctuary): L-face alignment (Left moves)
 * - Art V (Supremacy): D/B-face alignment (Down/Back moves)
 */

import { CubePosition } from '../organism/cube/cube-control-listener';
import { CUBE_OFFSETS } from '../organism/cube/cube-constants';

export interface LessonSubgroup {
  id: string;
  name: string;
  article: string;
  moves: string[];
  targetOffset: bigint;
  resonanceThreshold: number;
}

export const CUBE_LESSONS: LessonSubgroup[] = [
  {
    id: 'lesson-i-sovereignty',
    name: 'Sovereignty',
    article: 'I',
    moves: ['R', "R'", 'R2'],
    targetOffset: CUBE_OFFSETS['R'] + CUBE_OFFSETS["R'"],
    resonanceThreshold: 0.75
  },
  {
    id: 'lesson-ii-mindset444',
    name: 'Mindset',
    article: 'II',
    moves: ['U', "U'", 'U2'],
    targetOffset: CUBE_OFFSETS['U'] + CUBE_OFFSETS["U'"],
    resonanceThreshold: 0.80
  },
  {
    id: 'lesson-iii-box-avoidance',
    name: 'Box Avoidance',
    article: 'BOX',
    moves: ['F', "F'", 'F2'],
    targetOffset: CUBE_OFFSETS['F'] + CUBE_OFFSETS["F'"],
    resonanceThreshold: 0.82
  },
  {
    id: 'lesson-iv-sanctuary',
    name: 'Sanctuary',
    article: 'IV',
    moves: ['L', "L'", 'L2'],
    targetOffset: CUBE_OFFSETS['L'] + CUBE_OFFSETS["L'"],
    resonanceThreshold: 0.84
  },
  {
    id: 'lesson-v-supremacy',
    name: 'Supremacy',
    article: 'V',
    moves: ['D', "D'", 'D2', 'B', "B'", 'B2'],
    targetOffset: CUBE_OFFSETS['D'] + CUBE_OFFSETS['B'],
    resonanceThreshold: 0.85
  }
];

export function getLessonById(id: string): LessonSubgroup | undefined {
  return CUBE_LESSONS.find(l => l.id === id);
}

export function evaluateLessonAlignment(
  position: CubePosition, 
  lesson: LessonSubgroup,
  resonance: number
): { passed: boolean; alignment: number; reason?: string } {
  const addressMod = position.address % 1000000n;
  const targetMod = lesson.targetOffset % 1000000n;
  
  const diff = addressMod > targetMod 
    ? Number(addressMod - targetMod) 
    : Number(targetMod - addressMod);
  
  const normalizedDiff = diff / 1000000;
  const structuralAlignment = 1 - Math.min(normalizedDiff, 1);
  
  const resonancePass = resonance >= lesson.resonanceThreshold;
  const combinedAlignment = (structuralAlignment * 0.6) + (resonance * 0.4);
  
  if (!resonancePass) {
    return {
      passed: false,
      alignment: combinedAlignment,
      reason: `Resonance ${(resonance * 100).toFixed(1)}% below threshold ${(lesson.resonanceThreshold * 100).toFixed(1)}%`
    };
  }
  
  const passed = combinedAlignment >= 0.75;
  
  return {
    passed,
    alignment: combinedAlignment,
    reason: passed ? undefined : `Alignment ${(combinedAlignment * 100).toFixed(1)}% insufficient`
  };
}

export function computeMoveSequenceForLesson(
  currentAddress: bigint,
  lesson: LessonSubgroup,
  maxMoves: number = 10
): string[] {
  const sequence: string[] = [];
  let address = currentAddress;
  
  for (let i = 0; i < maxMoves; i++) {
    const move = lesson.moves[i % lesson.moves.length];
    const offset = CUBE_OFFSETS[move];
    if (offset !== undefined) {
      sequence.push(move);
      address += offset;
    }
    
    const addressMod = address % 1000000n;
    const targetMod = lesson.targetOffset % 1000000n;
    const diff = addressMod > targetMod 
      ? addressMod - targetMod 
      : targetMod - addressMod;
    
    if (diff < 10000n) {
      break;
    }
  }
  
  return sequence;
}

export function getGodsNumberDistance(moveHistory: string[]): number {
  return Math.min(20, moveHistory.length);
}
