/**
 * Rubik's Cube Move Definitions
 * Each move is a permutation + orientation transform
 */

import { CubeState, cloneState } from './cube-state';

// Move names: U, U', U2, D, D', D2, R, R', R2, L, L', L2, F, F', F2, B, B', B2
export type MoveName = 
  | 'U' | "U'" | 'U2' 
  | 'D' | "D'" | 'D2'
  | 'R' | "R'" | 'R2'
  | 'L' | "L'" | 'L2'
  | 'F' | "F'" | 'F2'
  | 'B' | "B'" | 'B2';

// Corner indices affected by each face (clockwise order when looking at face)
const CORNER_CYCLES: Record<string, number[]> = {
  U: [0, 1, 2, 3],
  D: [4, 5, 6, 7],
  R: [1, 2, 6, 5],
  L: [0, 3, 7, 4],
  F: [2, 3, 4, 5],
  B: [0, 1, 6, 7]
};

// Edge indices affected by each face (clockwise order)
const EDGE_CYCLES: Record<string, number[]> = {
  U: [0, 1, 2, 3],
  D: [8, 9, 10, 11],
  R: [1, 5, 9, 6],
  L: [3, 4, 11, 7],
  F: [2, 4, 8, 5],
  B: [0, 7, 10, 6]
};

// Corner orientation changes for each face move
// R, L, F, B twist corners; U, D do not
const CORNER_TWIST: Record<string, number[]> = {
  U: [0, 0, 0, 0],
  D: [0, 0, 0, 0],
  R: [2, 1, 2, 1],
  L: [1, 2, 1, 2],
  F: [1, 2, 1, 2],
  B: [2, 1, 2, 1]
};

// Edge orientation changes
// F, B flip edges; U, D, R, L do not
const EDGE_FLIP: Record<string, number[]> = {
  U: [0, 0, 0, 0],
  D: [0, 0, 0, 0],
  R: [0, 0, 0, 0],
  L: [0, 0, 0, 0],
  F: [1, 1, 1, 1],
  B: [1, 1, 1, 1]
};

// Apply a single quarter turn (clockwise)
function applyQuarterTurn(state: CubeState, face: string): CubeState {
  const result = cloneState(state);
  const cornerCycle = CORNER_CYCLES[face];
  const edgeCycle = EDGE_CYCLES[face];
  const cornerTwist = CORNER_TWIST[face];
  const edgeFlip = EDGE_FLIP[face];

  // Cycle corners (3 -> 0, 0 -> 1, 1 -> 2, 2 -> 3)
  const tempCorner = { ...result.corners[cornerCycle[3]] };
  for (let i = 3; i > 0; i--) {
    result.corners[cornerCycle[i]] = { ...result.corners[cornerCycle[i - 1]] };
    result.corners[cornerCycle[i]].orientation = 
      (result.corners[cornerCycle[i]].orientation + cornerTwist[i]) % 3;
  }
  result.corners[cornerCycle[0]] = tempCorner;
  result.corners[cornerCycle[0]].orientation = 
    (result.corners[cornerCycle[0]].orientation + cornerTwist[0]) % 3;

  // Cycle edges
  const tempEdge = { ...result.edges[edgeCycle[3]] };
  for (let i = 3; i > 0; i--) {
    result.edges[edgeCycle[i]] = { ...result.edges[edgeCycle[i - 1]] };
    result.edges[edgeCycle[i]].orientation = 
      (result.edges[edgeCycle[i]].orientation + edgeFlip[i]) % 2;
  }
  result.edges[edgeCycle[0]] = tempEdge;
  result.edges[edgeCycle[0]].orientation = 
    (result.edges[edgeCycle[0]].orientation + edgeFlip[0]) % 2;

  return result;
}

// Apply move by name
export function applyMove(state: CubeState, move: MoveName): CubeState {
  const face = move[0];
  const modifier = move.slice(1);

  let result = state;
  
  if (modifier === '') {
    // Single clockwise turn
    result = applyQuarterTurn(result, face);
  } else if (modifier === "'") {
    // Counter-clockwise = 3 clockwise turns
    result = applyQuarterTurn(result, face);
    result = applyQuarterTurn(result, face);
    result = applyQuarterTurn(result, face);
  } else if (modifier === '2') {
    // Double turn
    result = applyQuarterTurn(result, face);
    result = applyQuarterTurn(result, face);
  }

  return result;
}

// Apply a sequence of moves
export function applyMoveSequence(state: CubeState, moves: MoveName[]): CubeState {
  return moves.reduce((s, move) => applyMove(s, move), state);
}

// All 18 standard moves
export const ALL_MOVES: MoveName[] = [
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'R', "R'", 'R2',
  'L', "L'", 'L2',
  'F', "F'", 'F2',
  'B', "B'", 'B2'
];

// Get inverse of a move
export function inverseMove(move: MoveName): MoveName {
  if (move.endsWith('2')) return move;
  if (move.endsWith("'")) return move[0] as MoveName;
  return (move + "'") as MoveName;
}

// ATP cost per move (double moves cost more)
export function moveCost(move: MoveName): number {
  return move.endsWith('2') ? 1.5 : 1.0;
}
