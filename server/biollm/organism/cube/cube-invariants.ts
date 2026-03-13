/**
 * Rubik's Cube Invariants
 * These MUST hold for any reachable state
 * Mapped to BioLLM cosmological laws
 */

import { CubeState } from './cube-state';

export interface InvariantResult {
  valid: boolean;
  violations: CubeViolation[];
}

export interface CubeViolation {
  code: CubeViolationCode;
  message: string;
  details: Record<string, unknown>;
}

export type CubeViolationCode = 
  | 'COSMO_TWIST_PARITY'   // Corner twist sum ≠ 0 mod 3
  | 'COSMO_FLIP_PARITY'    // Edge flip sum ≠ 0 mod 2
  | 'COSMO_PERM_PARITY';   // Permutation parities don't match

/**
 * Invariant 1: Corner Twist Parity
 * Sum of all corner orientations must be 0 mod 3
 */
export function checkTwistParity(state: CubeState): { valid: boolean; sum: number } {
  const sum = state.corners.reduce((acc, c) => acc + c.orientation, 0);
  return {
    valid: sum % 3 === 0,
    sum
  };
}

/**
 * Invariant 2: Edge Flip Parity
 * Sum of all edge orientations must be 0 mod 2
 */
export function checkFlipParity(state: CubeState): { valid: boolean; sum: number } {
  const sum = state.edges.reduce((acc, e) => acc + e.orientation, 0);
  return {
    valid: sum % 2 === 0,
    sum
  };
}

/**
 * Invariant 3: Permutation Parity
 * Corner permutation parity must equal edge permutation parity
 */
export function checkPermutationParity(state: CubeState): { 
  valid: boolean; 
  cornerParity: number; 
  edgeParity: number 
} {
  const cornerParity = computePermutationParity(state.corners.map(c => c.position));
  const edgeParity = computePermutationParity(state.edges.map(e => e.position));
  
  return {
    valid: cornerParity === edgeParity,
    cornerParity,
    edgeParity
  };
}

// Compute parity of a permutation (0 = even, 1 = odd)
function computePermutationParity(perm: number[]): number {
  const n = perm.length;
  const visited = new Array(n).fill(false);
  let parity = 0;

  for (let i = 0; i < n; i++) {
    if (!visited[i]) {
      let cycleLength = 0;
      let j = i;
      while (!visited[j]) {
        visited[j] = true;
        j = perm[j];
        cycleLength++;
      }
      parity += cycleLength - 1;
    }
  }

  return parity % 2;
}

/**
 * Validate all invariants
 * Returns combined result with all violations
 */
export function validateInvariants(state: CubeState): InvariantResult {
  const violations: CubeViolation[] = [];

  const twist = checkTwistParity(state);
  if (!twist.valid) {
    violations.push({
      code: 'COSMO_TWIST_PARITY',
      message: `Corner twist sum ${twist.sum} is not divisible by 3`,
      details: { sum: twist.sum, expected: 0, mod: 3 }
    });
  }

  const flip = checkFlipParity(state);
  if (!flip.valid) {
    violations.push({
      code: 'COSMO_FLIP_PARITY',
      message: `Edge flip sum ${flip.sum} is not divisible by 2`,
      details: { sum: flip.sum, expected: 0, mod: 2 }
    });
  }

  const perm = checkPermutationParity(state);
  if (!perm.valid) {
    violations.push({
      code: 'COSMO_PERM_PARITY',
      message: `Permutation parity mismatch: corners=${perm.cornerParity}, edges=${perm.edgeParity}`,
      details: { cornerParity: perm.cornerParity, edgeParity: perm.edgeParity }
    });
  }

  return {
    valid: violations.length === 0,
    violations
  };
}

/**
 * Check if a state is reachable from solved
 * (All invariants must hold)
 */
export function isReachable(state: CubeState): boolean {
  return validateInvariants(state).valid;
}
