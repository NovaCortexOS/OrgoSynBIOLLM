/**
 * Kociemba Solver Bridge
 * Converts between our CubeState format and cubejs solver
 * 
 * cubejs uses facelet string format: 54 characters (URFDLB faces, 9 stickers each)
 * We use piece-based format: corners[8] + edges[12] with position/orientation
 */

// @ts-ignore - cubejs lacks TypeScript definitions
import Cube from 'cubejs';
import { CubeState, createSolvedState, cloneState } from './cube-state';
import { applyMove, applyMoveSequence, MoveName, ALL_MOVES } from './cube-moves';

let solverInitialized = false;

/**
 * Initialize the Kociemba solver (one-time, takes ~4-5 seconds)
 */
export async function initializeSolver(): Promise<void> {
  if (solverInitialized) return;
  
  console.log('[Kociemba] Initializing solver lookup tables...');
  const start = Date.now();
  
  await new Promise<void>((resolve) => {
    Cube.initSolver();
    resolve();
  });
  
  solverInitialized = true;
  console.log(`[Kociemba] Solver initialized in ${Date.now() - start}ms`);
}

/**
 * Check if solver is ready
 */
export function isSolverReady(): boolean {
  return solverInitialized;
}

/**
 * Convert our move notation to cubejs notation
 * Our moves: U, U', U2, etc.
 * cubejs moves: U, U', U2, etc. (same notation!)
 */
function ourMoveToJsMove(move: MoveName): string {
  return move;
}

/**
 * Convert cubejs move notation to our MoveName
 */
function jsMoveToOurMove(jsMove: string): MoveName | null {
  const normalized = jsMove.trim();
  if (ALL_MOVES.includes(normalized as MoveName)) {
    return normalized as MoveName;
  }
  return null;
}

/**
 * Parse cubejs solution string into our MoveName array
 * cubejs returns: "U R2 F' B D2 L"
 */
export function parseSolution(solutionStr: string): MoveName[] {
  if (!solutionStr || solutionStr.trim() === '') {
    return [];
  }
  
  const moves: MoveName[] = [];
  const tokens = solutionStr.trim().split(/\s+/);
  
  for (const token of tokens) {
    const move = jsMoveToOurMove(token);
    if (move) {
      moves.push(move);
    } else {
      console.warn(`[Kociemba] Unknown move: ${token}`);
    }
  }
  
  return moves;
}

/**
 * Convert scramble moves to cubejs format
 */
export function movesToScrambleString(moves: MoveName[]): string {
  return moves.map(ourMoveToJsMove).join(' ');
}

/**
 * Solve a cube state by finding the inverse scramble
 * 
 * Strategy:
 * 1. Take the move sequence that created the target state
 * 2. Create a cubejs cube with that scramble
 * 3. Use cubejs to find the solution
 * 
 * @param scrambleMoves - The moves that created the scrambled state
 * @returns Solution moves to reach solved state
 */
export function solveCubeFromScramble(scrambleMoves: MoveName[]): {
  solution: MoveName[];
  solutionString: string;
  moveCount: number;
} {
  if (!solverInitialized) {
    throw new Error('Solver not initialized. Call initializeSolver() first.');
  }
  
  const cube = new Cube();
  
  // Apply the scramble moves
  const scrambleStr = movesToScrambleString(scrambleMoves);
  if (scrambleStr) {
    cube.move(scrambleStr);
  }
  
  // Solve the cube
  const solutionStr = cube.solve();
  const solution = parseSolution(solutionStr);
  
  return {
    solution,
    solutionString: solutionStr,
    moveCount: solution.length
  };
}

/**
 * Find the solution path from currentState to targetState
 * 
 * This is the key function for navigation:
 * 1. We have a scramble that defines the target
 * 2. We have a current position (some moves applied)
 * 3. We need the remaining moves to reach target
 * 
 * Strategy: 
 * - Target = solved + scramble
 * - Current = target + some_moves
 * - We need: inverse of some_moves to get back to target
 * 
 * @param targetScramble - Moves that define the target state
 * @param appliedMoves - Moves already applied from target
 * @returns Remaining moves to reach target
 */
export function findPathToTarget(
  targetScramble: MoveName[],
  appliedMoves: MoveName[]
): {
  path: MoveName[];
  pathString: string;
  moveCount: number;
} {
  if (!solverInitialized) {
    throw new Error('Solver not initialized. Call initializeSolver() first.');
  }
  
  // The current state is: solved + targetScramble + appliedMoves
  // To get to target (solved + targetScramble), we need inverse of appliedMoves
  // cubejs can find this by solving a cube with the appliedMoves scramble
  
  const cube = new Cube();
  const scrambleStr = movesToScrambleString(appliedMoves);
  if (scrambleStr) {
    cube.move(scrambleStr);
  }
  
  // Solve gives us the inverse of appliedMoves
  const solutionStr = cube.solve();
  const path = parseSolution(solutionStr);
  
  return {
    path,
    pathString: solutionStr,
    moveCount: path.length
  };
}

/**
 * Get the optimal solution for reaching a target state from solved
 * Then apply that solution step by step for navigation
 */
export function getTargetSolution(targetScramble: MoveName[]): {
  solutionToTarget: MoveName[];
  solutionString: string;
  moveCount: number;
} {
  if (!solverInitialized) {
    throw new Error('Solver not initialized. Call initializeSolver() first.');
  }
  
  // The target is: solved + targetScramble
  // From solved, we just apply the targetScramble to reach target
  // This IS the solution path
  
  return {
    solutionToTarget: [...targetScramble],
    solutionString: movesToScrambleString(targetScramble),
    moveCount: targetScramble.length
  };
}

/**
 * Navigation helper: Get next N moves toward target
 * 
 * @param targetScramble - Scramble that defines target
 * @param currentMoveIndex - How many moves we've already applied
 * @param count - How many moves to return
 */
export function getNextMoves(
  targetScramble: MoveName[],
  currentMoveIndex: number,
  count: number = 1
): MoveName[] {
  const remaining = targetScramble.slice(currentMoveIndex, currentMoveIndex + count);
  return remaining;
}

/**
 * Solve from any state by comparing facelet strings
 * This is more complex but handles any state comparison
 */
export function solveFromState(
  currentState: CubeState,
  targetState: CubeState
): {
  solution: MoveName[];
  solutionString: string;
  moveCount: number;
} | null {
  // For now, we use the scramble-based approach
  // A full facelet comparison would require converting CubeState to facelet string
  // This is complex due to coordinate system differences
  console.warn('[Kociemba] solveFromState not yet implemented - use scramble-based approach');
  return null;
}
