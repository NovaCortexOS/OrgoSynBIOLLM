/**
 * CUBE STATE REPRESENTATION AND MOVE EXECUTION
 * 
 * Phase 8: Rubik's Cube as first-class verification manifold.
 * 
 * The cube state is represented as 6 faces, each with n×n stickers.
 * For 2x2: 4 stickers per face (24 total)
 * For 3x3: 9 stickers per face (54 total)
 * 
 * Sticker indices (for 3x3):
 *   0 1 2
 *   3 4 5
 *   6 7 8
 * 
 * Colors: 0=White, 1=Yellow, 2=Green, 3=Blue, 4=Red, 5=Orange
 */

import { Face, CUBE_CONSTANTS } from './constants';
import * as crypto from 'crypto';

export interface CubeState {
  size: 2 | 3;
  faces: Record<Face, number[]>;
}

export type Move = 
  | 'U' | "U'" | 'U2' 
  | 'D' | "D'" | 'D2'
  | 'F' | "F'" | 'F2' 
  | 'B' | "B'" | 'B2'
  | 'R' | "R'" | 'R2' 
  | 'L' | "L'" | 'L2';

const ALL_MOVES: Move[] = [
  'U', "U'", 'U2', 'D', "D'", 'D2',
  'F', "F'", 'F2', 'B', "B'", 'B2',
  'R', "R'", 'R2', 'L', "L'", 'L2'
];

export function createSolvedCube(size: 2 | 3): CubeState {
  const n = size === 2 ? 4 : 9;
  return {
    size,
    faces: {
      U: Array(n).fill(0),
      D: Array(n).fill(1),
      F: Array(n).fill(2),
      B: Array(n).fill(3),
      R: Array(n).fill(4),
      L: Array(n).fill(5)
    }
  };
}

function rotateFaceCW(face: number[]): number[] {
  const size = Math.sqrt(face.length);
  const result = [...face];
  
  if (size === 2) {
    result[0] = face[2];
    result[1] = face[0];
    result[2] = face[3];
    result[3] = face[1];
  } else if (size === 3) {
    result[0] = face[6];
    result[1] = face[3];
    result[2] = face[0];
    result[3] = face[7];
    result[4] = face[4];
    result[5] = face[1];
    result[6] = face[8];
    result[7] = face[5];
    result[8] = face[2];
  }
  
  return result;
}

function rotateFaceCCW(face: number[]): number[] {
  return rotateFaceCW(rotateFaceCW(rotateFaceCW(face)));
}

function rotateFace180(face: number[]): number[] {
  return rotateFaceCW(rotateFaceCW(face));
}

function cloneState(state: CubeState): CubeState {
  return {
    size: state.size,
    faces: {
      U: [...state.faces.U],
      D: [...state.faces.D],
      F: [...state.faces.F],
      B: [...state.faces.B],
      R: [...state.faces.R],
      L: [...state.faces.L]
    }
  };
}

export function applyMove(state: CubeState, move: Move): CubeState {
  const newState = cloneState(state);
  const size = state.size;
  
  const baseFace = move[0] as Face;
  const isPrime = move.includes("'");
  const isDouble = move.includes('2');
  
  if (isDouble) {
    newState.faces[baseFace] = rotateFace180(newState.faces[baseFace]);
  } else if (isPrime) {
    newState.faces[baseFace] = rotateFaceCCW(newState.faces[baseFace]);
  } else {
    newState.faces[baseFace] = rotateFaceCW(newState.faces[baseFace]);
  }
  
  const times = isDouble ? 2 : (isPrime ? 3 : 1);
  
  for (let t = 0; t < times; t++) {
    if (size === 3) {
      cycleEdges3x3(newState, baseFace);
    } else {
      cycleEdges2x2(newState, baseFace);
    }
  }
  
  return newState;
}

function cycleEdges3x3(state: CubeState, face: Face): void {
  const { faces } = state;
  let temp: number[];
  
  switch (face) {
    case 'U':
      temp = [faces.F[0], faces.F[1], faces.F[2]];
      faces.F[0] = faces.R[0]; faces.F[1] = faces.R[1]; faces.F[2] = faces.R[2];
      faces.R[0] = faces.B[0]; faces.R[1] = faces.B[1]; faces.R[2] = faces.B[2];
      faces.B[0] = faces.L[0]; faces.B[1] = faces.L[1]; faces.B[2] = faces.L[2];
      faces.L[0] = temp[0]; faces.L[1] = temp[1]; faces.L[2] = temp[2];
      break;
    case 'D':
      temp = [faces.F[6], faces.F[7], faces.F[8]];
      faces.F[6] = faces.L[6]; faces.F[7] = faces.L[7]; faces.F[8] = faces.L[8];
      faces.L[6] = faces.B[6]; faces.L[7] = faces.B[7]; faces.L[8] = faces.B[8];
      faces.B[6] = faces.R[6]; faces.B[7] = faces.R[7]; faces.B[8] = faces.R[8];
      faces.R[6] = temp[0]; faces.R[7] = temp[1]; faces.R[8] = temp[2];
      break;
    case 'F':
      temp = [faces.U[6], faces.U[7], faces.U[8]];
      faces.U[6] = faces.L[8]; faces.U[7] = faces.L[5]; faces.U[8] = faces.L[2];
      faces.L[2] = faces.D[0]; faces.L[5] = faces.D[1]; faces.L[8] = faces.D[2];
      faces.D[0] = faces.R[6]; faces.D[1] = faces.R[3]; faces.D[2] = faces.R[0];
      faces.R[0] = temp[0]; faces.R[3] = temp[1]; faces.R[6] = temp[2];
      break;
    case 'B':
      temp = [faces.U[0], faces.U[1], faces.U[2]];
      faces.U[0] = faces.R[2]; faces.U[1] = faces.R[5]; faces.U[2] = faces.R[8];
      faces.R[2] = faces.D[8]; faces.R[5] = faces.D[7]; faces.R[8] = faces.D[6];
      faces.D[6] = faces.L[0]; faces.D[7] = faces.L[3]; faces.D[8] = faces.L[6];
      faces.L[0] = temp[2]; faces.L[3] = temp[1]; faces.L[6] = temp[0];
      break;
    case 'R':
      temp = [faces.F[2], faces.F[5], faces.F[8]];
      faces.F[2] = faces.D[2]; faces.F[5] = faces.D[5]; faces.F[8] = faces.D[8];
      faces.D[2] = faces.B[6]; faces.D[5] = faces.B[3]; faces.D[8] = faces.B[0];
      faces.B[0] = faces.U[8]; faces.B[3] = faces.U[5]; faces.B[6] = faces.U[2];
      faces.U[2] = temp[0]; faces.U[5] = temp[1]; faces.U[8] = temp[2];
      break;
    case 'L':
      temp = [faces.F[0], faces.F[3], faces.F[6]];
      faces.F[0] = faces.U[0]; faces.F[3] = faces.U[3]; faces.F[6] = faces.U[6];
      faces.U[0] = faces.B[8]; faces.U[3] = faces.B[5]; faces.U[6] = faces.B[2];
      faces.B[2] = faces.D[6]; faces.B[5] = faces.D[3]; faces.B[8] = faces.D[0];
      faces.D[0] = temp[0]; faces.D[3] = temp[1]; faces.D[6] = temp[2];
      break;
  }
}

function cycleEdges2x2(state: CubeState, face: Face): void {
  const { faces } = state;
  let temp: number[];
  
  switch (face) {
    case 'U':
      temp = [faces.F[0], faces.F[1]];
      faces.F[0] = faces.R[0]; faces.F[1] = faces.R[1];
      faces.R[0] = faces.B[0]; faces.R[1] = faces.B[1];
      faces.B[0] = faces.L[0]; faces.B[1] = faces.L[1];
      faces.L[0] = temp[0]; faces.L[1] = temp[1];
      break;
    case 'D':
      temp = [faces.F[2], faces.F[3]];
      faces.F[2] = faces.L[2]; faces.F[3] = faces.L[3];
      faces.L[2] = faces.B[2]; faces.L[3] = faces.B[3];
      faces.B[2] = faces.R[2]; faces.B[3] = faces.R[3];
      faces.R[2] = temp[0]; faces.R[3] = temp[1];
      break;
    case 'F':
      temp = [faces.U[2], faces.U[3]];
      faces.U[2] = faces.L[3]; faces.U[3] = faces.L[1];
      faces.L[1] = faces.D[0]; faces.L[3] = faces.D[1];
      faces.D[0] = faces.R[2]; faces.D[1] = faces.R[0];
      faces.R[0] = temp[0]; faces.R[2] = temp[1];
      break;
    case 'B':
      temp = [faces.U[0], faces.U[1]];
      faces.U[0] = faces.R[1]; faces.U[1] = faces.R[3];
      faces.R[1] = faces.D[3]; faces.R[3] = faces.D[2];
      faces.D[2] = faces.L[0]; faces.D[3] = faces.L[2];
      faces.L[0] = temp[1]; faces.L[2] = temp[0];
      break;
    case 'R':
      temp = [faces.F[1], faces.F[3]];
      faces.F[1] = faces.D[1]; faces.F[3] = faces.D[3];
      faces.D[1] = faces.B[2]; faces.D[3] = faces.B[0];
      faces.B[0] = faces.U[3]; faces.B[2] = faces.U[1];
      faces.U[1] = temp[0]; faces.U[3] = temp[1];
      break;
    case 'L':
      temp = [faces.F[0], faces.F[2]];
      faces.F[0] = faces.U[0]; faces.F[2] = faces.U[2];
      faces.U[0] = faces.B[3]; faces.U[2] = faces.B[1];
      faces.B[1] = faces.D[2]; faces.B[3] = faces.D[0];
      faces.D[0] = temp[0]; faces.D[2] = temp[1];
      break;
  }
}

export function scramble(state: CubeState, moves: Move[]): CubeState {
  let current = state;
  for (const move of moves) {
    current = applyMove(current, move);
  }
  return current;
}

export function executeMoves(state: CubeState, moves: string[]): CubeState {
  let current = state;
  for (const move of moves) {
    current = applyMove(current, move as Move);
  }
  return current;
}

export function hashCubeState(state: CubeState): string {
  const data = CUBE_CONSTANTS.FACES
    .map(f => state.faces[f].join(''))
    .join('');
  return crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);
}

export function isSolved(state: CubeState): boolean {
  for (const face of CUBE_CONSTANTS.FACES) {
    const faceColors = state.faces[face];
    const firstColor = faceColors[0];
    if (!faceColors.every(c => c === firstColor)) {
      return false;
    }
  }
  return true;
}

export function generateRandomMoves(count: number): Move[] {
  const baseMoves: Move[] = ['U', 'D', 'F', 'B', 'R', 'L'];
  const moves: Move[] = [];
  let lastFace: string | null = null;
  
  for (let i = 0; i < count; i++) {
    let candidates = baseMoves.filter(m => m[0] !== lastFace);
    if (candidates.length === 0) candidates = baseMoves;
    
    const baseFace = candidates[Math.floor(Math.random() * candidates.length)];
    const variant = Math.random();
    
    let move: Move;
    if (variant < 0.33) {
      move = baseFace;
    } else if (variant < 0.66) {
      move = `${baseFace}'` as Move;
    } else {
      move = `${baseFace}2` as Move;
    }
    
    moves.push(move);
    lastFace = baseFace;
  }
  
  return moves;
}

export function canonicalizeMoves(moves: Move[]): string[] {
  return moves.map(m => m.toString());
}

export function inverseMove(move: Move): Move {
  const base = move[0] as Face;
  if (move.includes('2')) return move;
  if (move.includes("'")) return base;
  return `${base}'` as Move;
}

export function inverseMoves(moves: Move[]): Move[] {
  return moves.map(inverseMove).reverse();
}
