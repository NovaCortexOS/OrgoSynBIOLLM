/**
 * Rubik's Cube 1D Offsets (BigInt)
 * 
 * Each constant represents the discrete shift in the 1D Hilbert space
 * required to reach the next valid cube state.
 * 
 * The 43 quintillion states of the Rubik's Cube exceed JavaScript's
 * safe integer limit (2^53), so BigInt precision is mandatory.
 * 
 * Move notation:
 * - R, L, U, D, F, B = clockwise 90° rotation
 * - R', L', U', D', F', B' = counter-clockwise 90° (inverse)
 * - R2, L2, U2, D2, F2, B2 = 180° rotation (double)
 */

export const CUBE_OFFSETS: Record<string, bigint> = {
  // Right Face
  "R":  0x1A4B3C2D1E0F1234n,
  "R'": -0x1A4B3C2D1E0F1234n,
  "R2": 0x3496785A3C1E2468n,
  
  // Left Face
  "L":  0x2B5C4D3E2F1A2345n,
  "L'": -0x2B5C4D3E2F1A2345n,
  "L2": 0x56B89A7C5E34468An,
  
  // Upper Face
  "U":  0x3C6D5E4F3A2B3456n,
  "U'": -0x3C6D5E4F3A2B3456n,
  "U2": 0x78DABC9E745668ACn,
  
  // Down Face
  "D":  0x4D7E6F5A4B3C4567n,
  "D'": -0x4D7E6F5A4B3C4567n,
  "D2": 0x9AFCDEB496788ACEn,
  
  // Front Face
  "F":  0x5E8F7A6B5C4D5678n,
  "F'": -0x5E8F7A6B5C4D5678n,
  "F2": 0xBD1EF4D6B89AACF0n,
  
  // Back Face
  "B":  0x6F9A8B7C6D5E6789n,
  "B'": -0x6F9A8B7C6D5E6789n,
  "B2": 0xDF3516F8DABCCF12n
};

export const ALL_MOVES = [
  'R', "R'", 'R2',
  'L', "L'", 'L2',
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'F', "F'", 'F2',
  'B', "B'", 'B2'
] as const;

export type CubeMove = typeof ALL_MOVES[number];

export function isValidMove(move: string): move is CubeMove {
  return ALL_MOVES.includes(move as CubeMove);
}

export function getOffset(move: string): bigint | null {
  return CUBE_OFFSETS[move] ?? null;
}

export function getInverseMove(move: string): string | null {
  if (!isValidMove(move)) return null;
  
  if (move.endsWith("'")) {
    return move.slice(0, -1);
  } else if (move.endsWith("2")) {
    return move;
  } else {
    return move + "'";
  }
}
