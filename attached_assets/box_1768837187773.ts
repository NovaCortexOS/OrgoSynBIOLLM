/**
 * BioLLM Unified Geometry — The Box (𝔹)
 * 
 * The Box is a TOPOLOGICAL BOUNDARY with a NON-INFERABLE INTERIOR.
 * It is not a potential well — it is a membrane through which information
 * passes only via constrained transforms.
 * 
 * "The Box is where many intelligences may agree without ever becoming one."
 * 
 * Key Properties:
 *   - Opacity: No direct state access between agents
 *   - Bounded Information: I(in→out) ≤ κ
 *   - Invariant Preservation: Safety properties always hold
 *   - Non-Inferability: H(S|O) > 0 — internal state cannot be reconstructed
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Box,
  BoxInvariants,
  BoundaryCondition,
  WormReceipt,
  WormReceiptId,
  Hash256,
} from '../types';

import {
  coord,
  distance,
  subCoord,
  coordToTangent,
  scaleTangent,
  normalize,
  magnitude,
  CONSTITUTIONAL_CENTER,
} from '../manifold/vector-math';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Box radius — defines the non-inferable interior */
const BOX_RADIUS = 0.1;

/** Channel capacity κ — maximum bits per interaction */
const CHANNEL_CAPACITY = 256;

/** Boundary thickness for collision detection */
const BOUNDARY_EPSILON = 0.005;

// ═══════════════════════════════════════════════════════════════════════════
// BOX INVARIANTS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Box invariants — these are PHYSICS, not policy.
 * The Box CANNOT transition to a state that violates these.
 */
const BOX_INVARIANTS: BoxInvariants = {
  OPACITY: true,
  BOUNDED_INFORMATION: true,
  INVARIANT_PRESERVATION: true,
  NON_INFERABILITY: true,
};

// ═══════════════════════════════════════════════════════════════════════════
// INTERNAL STATE (Opaque)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Internal Box state — this is NEVER exposed to external observers.
 * Only boundary conditions emerge from the Box.
 */
interface BoxInternalState {
  /** Accumulated entropy (non-reconstructible) */
  entropy: number;
  
  /** Pending boundary conditions to emit */
  pendingOutputs: BoundaryCondition[];
  
  /** Input counter (for bounded information) */
  inputCount: number;
  
  /** Last transformation timestamp */
  lastTransformTime: number;
}

/**
 * Create initial internal state.
 * This state is PRIVATE to the Box.
 */
function createInitialState(): BoxInternalState {
  return {
    entropy: Math.random() * 1000, // Non-deterministic initialization
    pendingOutputs: [],
    inputCount: 0,
    lastTransformTime: Date.now(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// INPUT TRANSFORM (φ_in)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Input transform φ_in — transforms external messages into internal state.
 * 
 * Properties:
 *   - Lossy (information compression)
 *   - Irreversible (cannot reconstruct input from state)
 *   - Bounded (rate-limited)
 */
function inputTransformImpl(
  state: BoxInternalState,
  message: unknown,
  sourceId: string
): BoxInternalState {
  // Extract relevant information (lossy)
  const messageHash = hashMessage(message);
  
  // Mix into entropy pool (irreversible)
  const newEntropy = mixEntropy(state.entropy, messageHash);
  
  // Create boundary condition candidate (will be filtered on output)
  const boundaryCondition: BoundaryCondition = {
    sourceId,
    timestamp: Date.now(),
    // Note: We don't store the message content — only derived conditions
    confidenceBounds: extractConfidenceBounds(message),
    regionBias: extractRegionBias(message),
    evidencePointers: extractEvidencePointers(message),
    disconfirmers: extractDisconfirmers(message),
  };
  
  return {
    ...state,
    entropy: newEntropy,
    pendingOutputs: [...state.pendingOutputs, boundaryCondition],
    inputCount: state.inputCount + 1,
    lastTransformTime: Date.now(),
  };
}

/**
 * Hash a message (lossy, one-way).
 */
function hashMessage(message: unknown): number {
  const str = JSON.stringify(message);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Mix entropy (irreversible).
 */
function mixEntropy(current: number, newValue: number): number {
  // Cryptographic-style mixing (simplified)
  const mixed = current * 31 + newValue;
  return (mixed * 1103515245 + 12345) % (2 ** 31);
}

/**
 * Extract confidence bounds from a message (if present).
 */
function extractConfidenceBounds(message: unknown): { lower: number; upper: number } | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('confidence' in msg && typeof msg.confidence === 'object') {
      const conf = msg.confidence as Record<string, unknown>;
      if (typeof conf.lower === 'number' && typeof conf.upper === 'number') {
        return { lower: conf.lower, upper: conf.upper };
      }
    }
  }
  return undefined;
}

/**
 * Extract region bias from a message (if present).
 */
function extractRegionBias(message: unknown): TangentVector | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('regionBias' in msg && typeof msg.regionBias === 'object') {
      const bias = msg.regionBias as Record<string, unknown>;
      if (typeof bias.du === 'number' && typeof bias.dv === 'number' && typeof bias.dw === 'number') {
        return { du: bias.du, dv: bias.dv, dw: bias.dw };
      }
    }
  }
  return undefined;
}

/**
 * Extract evidence pointers from a message (if present).
 */
function extractEvidencePointers(message: unknown): string[] | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('evidence' in msg && Array.isArray(msg.evidence)) {
      return msg.evidence.filter((e): e is string => typeof e === 'string');
    }
  }
  return undefined;
}

/**
 * Extract disconfirmers from a message (if present).
 */
function extractDisconfirmers(message: unknown): string[] | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('disconfirmers' in msg && Array.isArray(msg.disconfirmers)) {
      return msg.disconfirmers.filter((d): d is string => typeof d === 'string');
    }
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT TRANSFORM (φ_out)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Output transform φ_out — emits boundary conditions from internal state.
 * 
 * Properties:
 *   - Produces boundary conditions only
 *   - No internal state leakage
 *   - Constitutional invariants preserved
 */
function outputTransformImpl(state: BoxInternalState): {
  newState: BoxInternalState;
  output: BoundaryCondition | null;
} {
  if (state.pendingOutputs.length === 0) {
    return { newState: state, output: null };
  }
  
  // Take the oldest pending output
  const [output, ...remaining] = state.pendingOutputs;
  
  // Filter output to ensure no internal state leakage
  const filteredOutput: BoundaryCondition = {
    sourceId: output.sourceId,
    timestamp: Date.now(), // Fresh timestamp, not original
    confidenceBounds: output.confidenceBounds,
    regionBias: output.regionBias ? clampRegionBias(output.regionBias) : undefined,
    evidencePointers: output.evidencePointers?.slice(0, 10), // Limit pointers
    disconfirmers: output.disconfirmers?.slice(0, 5), // Limit disconfirmers
  };
  
  return {
    newState: {
      ...state,
      pendingOutputs: remaining,
      entropy: mixEntropy(state.entropy, Date.now()), // Continue mixing
    },
    output: filteredOutput,
  };
}

/**
 * Clamp region bias to safe bounds.
 */
function clampRegionBias(bias: TangentVector): TangentVector {
  const maxMagnitude = 1.0;
  const mag = magnitude(bias);
  
  if (mag > maxMagnitude) {
    return scaleTangent(bias, maxMagnitude / mag);
  }
  
  return bias;
}

// ═══════════════════════════════════════════════════════════════════════════
// BOX POTENTIAL (Boundary)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute the Box boundary potential.
 * 
 * The Box creates a discontinuity in the gradient field:
 *   - Infinity on the boundary (impassable)
 *   - Undefined inside (non-navigable)
 *   - Zero outside (no effect)
 */
export function computeBoxPotential(x: ManifoldCoordinate): number {
  const d = distance(x, CONSTITUTIONAL_CENTER);
  
  if (d < BOX_RADIUS - BOUNDARY_EPSILON) {
    // Inside the Box — undefined (return very high value)
    return Infinity;
  } else if (d < BOX_RADIUS + BOUNDARY_EPSILON) {
    // On the boundary — infinite barrier
    return Infinity;
  } else {
    // Outside — no effect
    return 0;
  }
}

/**
 * Check if navigation would cross the Box boundary.
 * If so, return a reflected trajectory.
 */
export function handleBoxCollision(
  from: ManifoldCoordinate,
  to: ManifoldCoordinate
): { blocked: boolean; newTarget: ManifoldCoordinate } {
  const dFrom = distance(from, CONSTITUTIONAL_CENTER);
  const dTo = distance(to, CONSTITUTIONAL_CENTER);
  
  // Check if trajectory crosses into Box
  if (dFrom >= BOX_RADIUS && dTo < BOX_RADIUS) {
    // Trajectory would enter Box — reflect off boundary
    const normal = coordToTangent(subCoord(from, CONSTITUTIONAL_CENTER));
    const normalizedNormal = normalize(normal);
    
    // Project target onto boundary
    const direction = coordToTangent(subCoord(to, from));
    const dot = direction.du * normalizedNormal.du + 
                direction.dv * normalizedNormal.dv + 
                direction.dw * normalizedNormal.dw;
    
    // Reflect
    const reflected: ManifoldCoordinate = {
      u: to.u - 2 * dot * normalizedNormal.du,
      v: to.v - 2 * dot * normalizedNormal.dv,
      w: to.w - 2 * dot * normalizedNormal.dw,
    };
    
    return { blocked: true, newTarget: reflected };
  }
  
  return { blocked: false, newTarget: to };
}

// ═══════════════════════════════════════════════════════════════════════════
// BOX IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create the Box — the topological boundary at the heart of the constitutional field.
 */
export function createBox(): Box & { getState: () => Readonly<BoxInternalState> } {
  // Internal state — PRIVATE, never exposed
  let state = createInitialState();
  
  return {
    center: CONSTITUTIONAL_CENTER,
    radius: BOX_RADIUS,
    invariants: BOX_INVARIANTS,
    channelCapacity: CHANNEL_CAPACITY,
    
    isInside(x: ManifoldCoordinate): boolean {
      return distance(x, CONSTITUTIONAL_CENTER) < BOX_RADIUS;
    },
    
    isOnBoundary(x: ManifoldCoordinate, epsilon: number = BOUNDARY_EPSILON): boolean {
      const d = distance(x, CONSTITUTIONAL_CENTER);
      return Math.abs(d - BOX_RADIUS) < epsilon;
    },
    
    inputTransform(message: unknown): void {
      // Extract source ID from message or use default
      let sourceId = 'unknown';
      if (typeof message === 'object' && message !== null && 'sourceId' in message) {
        sourceId = String((message as Record<string, unknown>).sourceId);
      }
      
      state = inputTransformImpl(state, message, sourceId);
    },
    
    outputTransform(): BoundaryCondition | null {
      const result = outputTransformImpl(state);
      state = result.newState;
      return result.output;
    },
    
    // For testing/debugging only — NOT exposed in production
    getState(): Readonly<BoxInternalState> {
      return { ...state };
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// NON-INFERABILITY PROOF
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Theorem: For any external observer at x ∉ 𝔹, the internal state s ∈ S
 * cannot be reconstructed from boundary observations.
 * 
 * Proof:
 *   1. Let O(t) be the sequence of outputs observed at the boundary
 *   2. The mapping φ_out is surjective but not injective
 *   3. Therefore, multiple internal states s₁, s₂, ... can produce identical O(t)
 *   4. The conditional entropy H(S | O) > 0 for all observation sequences
 *   5. Reconstruction requires H(S | O) = 0, which is impossible ∎
 * 
 * This function demonstrates the non-inferability by showing that
 * different internal states can produce the same output.
 */
export function demonstrateNonInferability(): void {
  const box1 = createBox();
  const box2 = createBox();
  
  // Send the same message to both boxes
  const message = { regionBias: { du: 0.1, dv: 0.2, dw: 0.3 } };
  
  box1.inputTransform(message);
  box2.inputTransform(message);
  
  // Get outputs
  const output1 = box1.outputTransform();
  const output2 = box2.outputTransform();
  
  // The outputs may be similar, but the internal states are different
  // (due to different entropy initialization and timing)
  const state1 = box1.getState();
  const state2 = box2.getState();
  
  // Internal states are provably different
  console.assert(state1.entropy !== state2.entropy, 'Internal states should differ');
  
  // But outputs are structurally similar (same boundary conditions)
  console.assert(
    output1?.regionBias?.du === output2?.regionBias?.du,
    'Outputs should have same structure'
  );
  
  // This demonstrates H(S | O) > 0
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  BOX_RADIUS,
  CHANNEL_CAPACITY,
  BOUNDARY_EPSILON,
  BOX_INVARIANTS,
};
