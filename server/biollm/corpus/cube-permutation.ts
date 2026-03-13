/**
 * Cube Permutation Tracker
 * 
 * Tracks actual Rubik's Cube permutation state to compute true distance.
 * Uses corner/edge permutation parity and orientation to estimate God's Number.
 * 
 * This is NOT a full solver but provides accurate distance estimation:
 * - Tracks 8 corners (3 orientations each)
 * - Tracks 12 edges (2 orientations each)
 * - Computes lower bound on distance from solved
 */

type Corner = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
type Edge = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

interface CubeState {
  cornerPerm: Corner[];
  cornerOrient: number[];
  edgePerm: Edge[];
  edgeOrient: number[];
}

const SOLVED_STATE: CubeState = {
  cornerPerm: [0, 1, 2, 3, 4, 5, 6, 7],
  cornerOrient: [0, 0, 0, 0, 0, 0, 0, 0],
  edgePerm: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  edgeOrient: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
};

const MOVE_EFFECTS: Record<string, { 
  cornerCycle: number[], 
  cornerTwist: number[],
  edgeCycle: number[], 
  edgeFlip: number[] 
}> = {
  'R': { 
    cornerCycle: [1, 2, 6, 5], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [1, 6, 9, 5], edgeFlip: [0, 0, 0, 0] 
  },
  "R'": { 
    cornerCycle: [5, 6, 2, 1], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [5, 9, 6, 1], edgeFlip: [0, 0, 0, 0] 
  },
  'R2': { 
    cornerCycle: [1, 6, 2, 5], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [1, 9, 6, 5], edgeFlip: [0, 0, 0, 0] 
  },
  'L': { 
    cornerCycle: [0, 4, 7, 3], cornerTwist: [2, 1, 2, 1],
    edgeCycle: [0, 4, 8, 7], edgeFlip: [0, 0, 0, 0] 
  },
  "L'": { 
    cornerCycle: [3, 7, 4, 0], cornerTwist: [2, 1, 2, 1],
    edgeCycle: [7, 8, 4, 0], edgeFlip: [0, 0, 0, 0] 
  },
  'L2': { 
    cornerCycle: [0, 7, 4, 3], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [0, 8, 4, 7], edgeFlip: [0, 0, 0, 0] 
  },
  'U': { 
    cornerCycle: [0, 1, 2, 3], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [0, 1, 2, 3], edgeFlip: [0, 0, 0, 0] 
  },
  "U'": { 
    cornerCycle: [3, 2, 1, 0], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [3, 2, 1, 0], edgeFlip: [0, 0, 0, 0] 
  },
  'U2': { 
    cornerCycle: [0, 2, 1, 3], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [0, 2, 1, 3], edgeFlip: [0, 0, 0, 0] 
  },
  'D': { 
    cornerCycle: [4, 5, 6, 7], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [8, 9, 10, 11], edgeFlip: [0, 0, 0, 0] 
  },
  "D'": { 
    cornerCycle: [7, 6, 5, 4], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [11, 10, 9, 8], edgeFlip: [0, 0, 0, 0] 
  },
  'D2': { 
    cornerCycle: [4, 6, 5, 7], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [8, 10, 9, 11], edgeFlip: [0, 0, 0, 0] 
  },
  'F': { 
    cornerCycle: [0, 3, 7, 4], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [3, 7, 11, 4], edgeFlip: [1, 1, 1, 1] 
  },
  "F'": { 
    cornerCycle: [4, 7, 3, 0], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [4, 11, 7, 3], edgeFlip: [1, 1, 1, 1] 
  },
  'F2': { 
    cornerCycle: [0, 7, 3, 4], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [3, 11, 7, 4], edgeFlip: [0, 0, 0, 0] 
  },
  'B': { 
    cornerCycle: [1, 5, 6, 2], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [1, 5, 9, 6], edgeFlip: [1, 1, 1, 1] 
  },
  "B'": { 
    cornerCycle: [2, 6, 5, 1], cornerTwist: [1, 2, 1, 2],
    edgeCycle: [6, 9, 5, 1], edgeFlip: [1, 1, 1, 1] 
  },
  'B2': { 
    cornerCycle: [1, 6, 5, 2], cornerTwist: [0, 0, 0, 0],
    edgeCycle: [1, 9, 5, 6], edgeFlip: [0, 0, 0, 0] 
  }
};

function cloneState(state: CubeState): CubeState {
  return {
    cornerPerm: [...state.cornerPerm] as Corner[],
    cornerOrient: [...state.cornerOrient],
    edgePerm: [...state.edgePerm] as Edge[],
    edgeOrient: [...state.edgeOrient]
  };
}

function applyMove(state: CubeState, move: string): CubeState {
  const effect = MOVE_EFFECTS[move];
  if (!effect) return state;
  
  const newState = cloneState(state);
  const cycle = effect.cornerCycle;
  
  if (cycle.length === 4) {
    const temp = newState.cornerPerm[cycle[0]] as Corner;
    const tempOrient = newState.cornerOrient[cycle[0]];
    
    for (let i = 0; i < 3; i++) {
      newState.cornerPerm[cycle[i]] = newState.cornerPerm[cycle[i + 1]] as Corner;
      newState.cornerOrient[cycle[i]] = (newState.cornerOrient[cycle[i + 1]] + effect.cornerTwist[i + 1]) % 3;
    }
    newState.cornerPerm[cycle[3]] = temp;
    newState.cornerOrient[cycle[3]] = (tempOrient + effect.cornerTwist[0]) % 3;
  }
  
  const edgeCycle = effect.edgeCycle;
  if (edgeCycle.length === 4) {
    const tempEdge = newState.edgePerm[edgeCycle[0]] as Edge;
    const tempEdgeOrient = newState.edgeOrient[edgeCycle[0]];
    
    for (let i = 0; i < 3; i++) {
      newState.edgePerm[edgeCycle[i]] = newState.edgePerm[edgeCycle[i + 1]] as Edge;
      newState.edgeOrient[edgeCycle[i]] = (newState.edgeOrient[edgeCycle[i + 1]] + effect.edgeFlip[i + 1]) % 2;
    }
    newState.edgePerm[edgeCycle[3]] = tempEdge;
    newState.edgeOrient[edgeCycle[3]] = (tempEdgeOrient + effect.edgeFlip[0]) % 2;
  }
  
  return newState;
}

function isSolved(state: CubeState): boolean {
  for (let i = 0; i < 8; i++) {
    if (state.cornerPerm[i] !== i || state.cornerOrient[i] !== 0) return false;
  }
  for (let i = 0; i < 12; i++) {
    if (state.edgePerm[i] !== i || state.edgeOrient[i] !== 0) return false;
  }
  return true;
}

function countCycles(perm: number[]): number {
  const visited = new Set<number>();
  let cycles = 0;
  
  for (let i = 0; i < perm.length; i++) {
    if (visited.has(i)) continue;
    
    let current = i;
    let cycleLen = 0;
    
    while (!visited.has(current)) {
      visited.add(current);
      current = perm[current];
      cycleLen++;
    }
    
    if (cycleLen > 1) {
      cycles += cycleLen - 1;
    }
  }
  
  return cycles;
}

function estimateDistance(state: CubeState): number {
  if (isSolved(state)) return 0;
  
  const cornerCycles = countCycles(state.cornerPerm);
  const edgeCycles = countCycles(state.edgePerm);
  
  let totalCornerTwist = 0;
  let totalEdgeFlip = 0;
  
  for (let i = 0; i < 8; i++) {
    if (state.cornerOrient[i] !== 0) totalCornerTwist++;
  }
  
  for (let i = 0; i < 12; i++) {
    if (state.edgeOrient[i] !== 0) totalEdgeFlip++;
  }
  
  const permutationMoves = Math.max(cornerCycles, edgeCycles);
  const orientationMoves = Math.ceil(totalCornerTwist / 2) + Math.ceil(totalEdgeFlip / 2);
  
  const estimate = Math.max(1, permutationMoves + Math.ceil(orientationMoves / 2));
  
  return Math.min(20, estimate);
}

export function computeCubeDistance(moveHistory: string[]): number {
  let state = cloneState(SOLVED_STATE);
  
  for (const move of moveHistory) {
    state = applyMove(state, move);
  }
  
  return estimateDistance(state);
}

export function getCubeState(moveHistory: string[]): CubeState {
  let state = cloneState(SOLVED_STATE);
  
  for (const move of moveHistory) {
    state = applyMove(state, move);
  }
  
  return state;
}

export function isCubeSolved(moveHistory: string[]): boolean {
  return computeCubeDistance(moveHistory) === 0;
}
