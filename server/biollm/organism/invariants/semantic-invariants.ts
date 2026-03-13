/**
 * Semantic Invariants
 * Laws that govern meaning preservation in the cognitive manifold
 * 
 * These map 1:1 onto cube invariants:
 * - Coherence ↔ Corner Twist (mod 3)
 * - Truth ↔ Edge Flip (mod 2)  
 * - Causality ↔ Permutation Parity
 */

/**
 * Semantic state representing a point in meaning-space
 */
export interface SemanticState {
  coherenceVector: number[];   // Semantic coherence components
  truthValues: boolean[];      // Binary truth assertions
  causalChain: number[];       // Causal ordering (permutation)
}

/**
 * Result of semantic invariant check
 */
export interface SemanticInvariantResult {
  valid: boolean;
  coherenceValid: boolean;
  truthValid: boolean;
  causalityValid: boolean;
  violations: SemanticViolationCode[];
}

export type SemanticViolationCode =
  | 'SEMANTIC_COHERENCE_BREAK'
  | 'SEMANTIC_TRUTH_FLIP'
  | 'SEMANTIC_CAUSALITY_BREAK';

/**
 * Coherence Invariant (analog to Corner Twist)
 * The sum of coherence components must be balanced (mod 3)
 * Meaning cannot twist beyond allowed interpretive space
 */
export function checkCoherenceInvariant(state: SemanticState): boolean {
  if (state.coherenceVector.length === 0) return true;
  
  // Sum of coherence values, quantized to integers
  const sum = state.coherenceVector.reduce((acc, v) => {
    return acc + Math.floor(Math.abs(v) * 10);
  }, 0);
  
  // Must be balanced mod 3 (like corner twist)
  return sum % 3 === 0;
}

/**
 * Binary Truth Invariant (analog to Edge Flip)
 * Total truth flips must be even (mod 2)
 * Truth cannot be illegally inverted
 */
export function checkTruthInvariant(state: SemanticState): boolean {
  if (state.truthValues.length === 0) return true;
  
  // Count true values
  const trueCount = state.truthValues.filter(v => v).length;
  
  // Must be even (like edge flip sum mod 2)
  return trueCount % 2 === 0;
}

/**
 * Causal Order Invariant (analog to Permutation Parity)
 * Causal chain must be a valid permutation with consistent parity
 */
export function checkCausalityInvariant(state: SemanticState): boolean {
  if (state.causalChain.length === 0) return true;
  
  const n = state.causalChain.length;
  
  // Must be a valid permutation (each element 0..n-1 appears exactly once)
  const seen = new Set<number>();
  for (const elem of state.causalChain) {
    if (elem < 0 || elem >= n || seen.has(elem)) {
      return false;  // Invalid permutation
    }
    seen.add(elem);
  }
  
  // Compute permutation parity
  const parity = computePermutationParity(state.causalChain);
  
  // For semantic causality, we require even parity (preserves causal order)
  return parity === 0;
}

/**
 * Compute permutation parity (0 = even, 1 = odd)
 */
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
 * Check all semantic invariants
 */
export function checkSemanticInvariants(state: SemanticState): SemanticInvariantResult {
  const violations: SemanticViolationCode[] = [];
  
  const coherenceValid = checkCoherenceInvariant(state);
  if (!coherenceValid) {
    violations.push('SEMANTIC_COHERENCE_BREAK');
  }
  
  const truthValid = checkTruthInvariant(state);
  if (!truthValid) {
    violations.push('SEMANTIC_TRUTH_FLIP');
  }
  
  const causalityValid = checkCausalityInvariant(state);
  if (!causalityValid) {
    violations.push('SEMANTIC_CAUSALITY_BREAK');
  }
  
  return {
    valid: violations.length === 0,
    coherenceValid,
    truthValid,
    causalityValid,
    violations
  };
}

/**
 * Create a valid semantic state (all invariants satisfied)
 */
export function createValidSemanticState(): SemanticState {
  return {
    coherenceVector: [0.3, 0.3, 0.3],  // Sum = 0.9 * 10 = 9, 9 % 3 = 0 ✓
    truthValues: [true, true],          // Count = 2, 2 % 2 = 0 ✓
    causalChain: [0, 1, 2, 3]           // Identity permutation, parity = 0 ✓
  };
}

/**
 * Create an invalid semantic state (coherence violation)
 */
export function createCoherenceViolation(): SemanticState {
  return {
    coherenceVector: [0.1, 0.1],  // Sum = 0.2 * 10 = 2, 2 % 3 ≠ 0
    truthValues: [true, true],
    causalChain: [0, 1, 2, 3]
  };
}

/**
 * Create an invalid semantic state (truth violation)
 */
export function createTruthViolation(): SemanticState {
  return {
    coherenceVector: [0.3, 0.3, 0.3],
    truthValues: [true],           // Count = 1, 1 % 2 ≠ 0
    causalChain: [0, 1, 2, 3]
  };
}

/**
 * Create an invalid semantic state (causality violation)
 */
export function createCausalityViolation(): SemanticState {
  return {
    coherenceVector: [0.3, 0.3, 0.3],
    truthValues: [true, true],
    causalChain: [1, 0, 2, 3]      // Single swap = odd parity
  };
}
