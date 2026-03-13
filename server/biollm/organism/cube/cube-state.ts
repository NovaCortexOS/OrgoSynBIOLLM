/**
 * Rubik's Cube State Representation
 * Piece-based model for invariant-friendly computation
 */

// Corner pieces: 8 total, each has position (0-7) and orientation (0-2)
// Orientation: 0 = correct, 1 = clockwise twist, 2 = counter-clockwise twist
export interface CornerPiece {
  position: number;  // Which corner slot (0-7)
  orientation: number;  // Twist state (0, 1, 2)
}

// Edge pieces: 12 total, each has position (0-11) and orientation (0-1)
// Orientation: 0 = correct, 1 = flipped
export interface EdgePiece {
  position: number;  // Which edge slot (0-11)
  orientation: number;  // Flip state (0, 1)
}

export interface CubeState {
  corners: CornerPiece[];  // Length 8
  edges: EdgePiece[];      // Length 12
}

// Solved state: each piece in home position with correct orientation
export function createSolvedState(): CubeState {
  return {
    corners: Array.from({ length: 8 }, (_, i) => ({ position: i, orientation: 0 })),
    edges: Array.from({ length: 12 }, (_, i) => ({ position: i, orientation: 0 }))
  };
}

// Deep clone a cube state
export function cloneState(state: CubeState): CubeState {
  return {
    corners: state.corners.map(c => ({ ...c })),
    edges: state.edges.map(e => ({ ...e }))
  };
}

// Check if cube is solved
export function isSolved(state: CubeState): boolean {
  const cornersCorrect = state.corners.every((c, i) => c.position === i && c.orientation === 0);
  const edgesCorrect = state.edges.every((e, i) => e.position === i && e.orientation === 0);
  return cornersCorrect && edgesCorrect;
}

// Encode state to string for hashing/comparison
export function encodeState(state: CubeState): string {
  const corners = state.corners.map(c => `${c.position}:${c.orientation}`).join(',');
  const edges = state.edges.map(e => `${e.position}:${e.orientation}`).join(',');
  return `C[${corners}]E[${edges}]`;
}
