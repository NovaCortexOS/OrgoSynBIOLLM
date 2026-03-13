/**
 * BioLLM Unified Geometry — A2A Protocol
 * 
 * Agent-to-Agent communication happens ONLY through boundary conditions.
 * No agent can directly access another agent's internal state.
 * 
 * The Box Theorem guarantees:
 *   - OPACITY: No direct state access
 *   - BOUNDED_INFORMATION: I(in→out) ≤ κ
 *   - INVARIANT_PRESERVATION: Safety always holds
 *   - NON_INFERABILITY: H(S|O) > 0
 * 
 * A2A messages are NOT:
 *   - Instructions (no imperative commands)
 *   - Reasoning chains (no step-by-step logic)
 *   - State injections (no internal state modification)
 * 
 * A2A messages ARE:
 *   - Boundary conditions (observations, constraints)
 *   - Region biases (directional hints)
 *   - Evidence pointers (references, not content)
 *   - Confidence bounds (uncertainty quantification)
 */

import {
  ManifoldCoordinate,
  TangentVector,
  BoundaryCondition,
  A2AMessage,
  ExternalAgentId,
  WormReceiptId,
  Hash256,
} from '../types';

import {
  tangent,
  magnitude,
  scaleTangent,
  addTangent,
  normalize,
} from '../manifold/vector-math';

import {
  createBox,
  Box,
} from '../box/box';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Maximum region bias magnitude */
const MAX_BIAS_MAGNITUDE = 1.0;

/** Maximum evidence pointers per message */
const MAX_EVIDENCE_POINTERS = 10;

/** Maximum disconfirmers per message */
const MAX_DISCONFIRMERS = 5;

/** Message rate limit (messages per second) */
const MESSAGE_RATE_LIMIT = 10;

/** Minimum time between messages from same agent (ms) */
const MIN_MESSAGE_INTERVAL = 100;

// ═══════════════════════════════════════════════════════════════════════════
// MESSAGE VALIDATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Validate an incoming A2A message.
 * 
 * Returns validation result and sanitized message.
 */
export function validateA2AMessage(
  raw: unknown
): { valid: boolean; message: A2AMessage | null; errors: string[] } {
  const errors: string[] = [];
  
  if (typeof raw !== 'object' || raw === null) {
    return { valid: false, message: null, errors: ['Message must be an object'] };
  }
  
  const obj = raw as Record<string, unknown>;
  
  // Validate source ID
  if (typeof obj.sourceId !== 'string' || !obj.sourceId.startsWith('agent:')) {
    errors.push('Invalid or missing sourceId (must be agent:...)');
  }
  
  // Validate timestamp
  if (typeof obj.timestamp !== 'number' || obj.timestamp <= 0) {
    errors.push('Invalid or missing timestamp');
  }
  
  // Validate boundary condition
  if (typeof obj.boundaryCondition !== 'object' || obj.boundaryCondition === null) {
    errors.push('Invalid or missing boundaryCondition');
  }
  
  // Validate WORM receipt ID
  if (typeof obj.wormReceiptId !== 'string' || !obj.wormReceiptId.startsWith('worm:')) {
    errors.push('Invalid or missing wormReceiptId');
  }
  
  // Validate guarantees
  if (typeof obj.guarantees !== 'object' || obj.guarantees === null) {
    errors.push('Invalid or missing guarantees');
  } else {
    const guarantees = obj.guarantees as Record<string, unknown>;
    if (guarantees.noReasoningChain !== true) {
      errors.push('Guarantee noReasoningChain must be true');
    }
    if (guarantees.noStateInjection !== true) {
      errors.push('Guarantee noStateInjection must be true');
    }
    if (guarantees.noInstruction !== true) {
      errors.push('Guarantee noInstruction must be true');
    }
    if (guarantees.boundaryOnly !== true) {
      errors.push('Guarantee boundaryOnly must be true');
    }
  }
  
  if (errors.length > 0) {
    return { valid: false, message: null, errors };
  }
  
  // Construct validated message
  const boundaryCondition = sanitizeBoundaryCondition(
    obj.boundaryCondition as Record<string, unknown>
  );
  
  const message: A2AMessage = {
    sourceId: obj.sourceId as ExternalAgentId,
    timestamp: obj.timestamp as number,
    boundaryCondition,
    wormReceiptId: obj.wormReceiptId as WormReceiptId,
    guarantees: {
      noReasoningChain: true,
      noStateInjection: true,
      noInstruction: true,
      boundaryOnly: true,
    },
  };
  
  return { valid: true, message, errors: [] };
}

/**
 * Sanitize a boundary condition to enforce constraints.
 */
function sanitizeBoundaryCondition(raw: Record<string, unknown>): BoundaryCondition {
  return {
    sourceId: typeof raw.sourceId === 'string' ? raw.sourceId : 'unknown',
    timestamp: typeof raw.timestamp === 'number' ? raw.timestamp : Date.now(),
    regionBias: sanitizeRegionBias(raw.regionBias),
    confidenceBounds: sanitizeConfidenceBounds(raw.confidenceBounds),
    evidencePointers: sanitizeEvidencePointers(raw.evidencePointers),
    disconfirmers: sanitizeDisconfirmers(raw.disconfirmers),
  };
}

/**
 * Sanitize region bias.
 */
function sanitizeRegionBias(raw: unknown): TangentVector | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }
  
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.du !== 'number' ||
    typeof obj.dv !== 'number' ||
    typeof obj.dw !== 'number'
  ) {
    return undefined;
  }
  
  let bias = tangent(obj.du, obj.dv, obj.dw);
  
  // Clamp magnitude
  const mag = magnitude(bias);
  if (mag > MAX_BIAS_MAGNITUDE) {
    bias = scaleTangent(bias, MAX_BIAS_MAGNITUDE / mag);
  }
  
  return bias;
}

/**
 * Sanitize confidence bounds.
 */
function sanitizeConfidenceBounds(raw: unknown): { lower: number; upper: number } | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }
  
  const obj = raw as Record<string, unknown>;
  if (typeof obj.lower !== 'number' || typeof obj.upper !== 'number') {
    return undefined;
  }
  
  // Clamp to [0, 1] and ensure lower <= upper
  const lower = Math.max(0, Math.min(1, obj.lower));
  const upper = Math.max(lower, Math.min(1, obj.upper));
  
  return { lower, upper };
}

/**
 * Sanitize evidence pointers.
 */
function sanitizeEvidencePointers(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  
  return raw
    .filter((item): item is string => typeof item === 'string')
    .slice(0, MAX_EVIDENCE_POINTERS);
}

/**
 * Sanitize disconfirmers.
 */
function sanitizeDisconfirmers(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  
  return raw
    .filter((item): item is string => typeof item === 'string')
    .slice(0, MAX_DISCONFIRMERS);
}

// ═══════════════════════════════════════════════════════════════════════════
// MESSAGE CONSTRUCTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Generate a WORM receipt ID.
 */
function generateWormReceiptId(): WormReceiptId {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  return `worm:${timestamp}-${random}`;
}

/**
 * Create a boundary condition for sending.
 */
export function createBoundaryCondition(
  sourceId: string,
  options?: {
    regionBias?: TangentVector;
    confidenceBounds?: { lower: number; upper: number };
    evidencePointers?: string[];
    disconfirmers?: string[];
  }
): BoundaryCondition {
  return {
    sourceId,
    timestamp: Date.now(),
    regionBias: options?.regionBias ? sanitizeRegionBias(options.regionBias) : undefined,
    confidenceBounds: options?.confidenceBounds,
    evidencePointers: options?.evidencePointers?.slice(0, MAX_EVIDENCE_POINTERS),
    disconfirmers: options?.disconfirmers?.slice(0, MAX_DISCONFIRMERS),
  };
}

/**
 * Create an A2A message for sending.
 */
export function createA2AMessage(
  sourceId: ExternalAgentId,
  boundaryCondition: BoundaryCondition
): A2AMessage {
  return {
    sourceId,
    timestamp: Date.now(),
    boundaryCondition,
    wormReceiptId: generateWormReceiptId(),
    guarantees: {
      noReasoningChain: true,
      noStateInjection: true,
      noInstruction: true,
      boundaryOnly: true,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL HANDLER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Rate limit tracker for agents.
 */
interface RateLimitState {
  lastMessageTime: Map<string, number>;
  messageCount: Map<string, number>;
  windowStart: number;
}

/**
 * A2A Protocol handler.
 */
export interface A2AProtocol {
  /** Receive and process an incoming message */
  receive(raw: unknown): { 
    accepted: boolean; 
    boundaryCondition: BoundaryCondition | null;
    errors: string[];
    wormReceiptId: WormReceiptId | null;
  };
  
  /** Send a boundary condition to another agent */
  send(
    targetAgentId: ExternalAgentId,
    boundaryCondition: BoundaryCondition
  ): A2AMessage;
  
  /** Get pending boundary conditions */
  getPendingConditions(): BoundaryCondition[];
  
  /** Clear pending boundary conditions */
  clearPendingConditions(): void;
  
  /** Aggregate pending conditions into a single bias */
  aggregateConditions(): TangentVector | null;
}

/**
 * Create an A2A protocol handler.
 */
export function createA2AProtocol(selfId: ExternalAgentId): A2AProtocol {
  const box = createBox();
  const pendingConditions: BoundaryCondition[] = [];
  const rateLimitState: RateLimitState = {
    lastMessageTime: new Map(),
    messageCount: new Map(),
    windowStart: Date.now(),
  };
  
  return {
    receive(raw: unknown): {
      accepted: boolean;
      boundaryCondition: BoundaryCondition | null;
      errors: string[];
      wormReceiptId: WormReceiptId | null;
    } {
      // Validate message structure
      const validation = validateA2AMessage(raw);
      if (!validation.valid || !validation.message) {
        return {
          accepted: false,
          boundaryCondition: null,
          errors: validation.errors,
          wormReceiptId: null,
        };
      }
      
      const message = validation.message;
      
      // Check rate limit
      const sourceId = message.sourceId;
      const now = Date.now();
      const lastTime = rateLimitState.lastMessageTime.get(sourceId) || 0;
      
      if (now - lastTime < MIN_MESSAGE_INTERVAL) {
        return {
          accepted: false,
          boundaryCondition: null,
          errors: ['Rate limit exceeded'],
          wormReceiptId: null,
        };
      }
      
      // Update rate limit tracking
      rateLimitState.lastMessageTime.set(sourceId, now);
      
      // Pass through Box input transform
      box.inputTransform({
        sourceId: message.sourceId,
        ...message.boundaryCondition,
      });
      
      // Get output from Box
      const output = box.outputTransform();
      
      if (output) {
        pendingConditions.push(output);
      }
      
      return {
        accepted: true,
        boundaryCondition: output,
        errors: [],
        wormReceiptId: message.wormReceiptId,
      };
    },
    
    send(
      targetAgentId: ExternalAgentId,
      boundaryCondition: BoundaryCondition
    ): A2AMessage {
      // Pass through Box output transform
      box.inputTransform(boundaryCondition);
      const filtered = box.outputTransform();
      
      const message = createA2AMessage(
        selfId,
        filtered || boundaryCondition
      );
      
      return message;
    },
    
    getPendingConditions(): BoundaryCondition[] {
      return [...pendingConditions];
    },
    
    clearPendingConditions(): void {
      pendingConditions.length = 0;
    },
    
    aggregateConditions(): TangentVector | null {
      if (pendingConditions.length === 0) {
        return null;
      }
      
      // Aggregate region biases
      let totalBias = tangent(0, 0, 0);
      let biasCount = 0;
      
      for (const condition of pendingConditions) {
        if (condition.regionBias) {
          totalBias = addTangent(totalBias, condition.regionBias);
          biasCount++;
        }
      }
      
      if (biasCount === 0) {
        return null;
      }
      
      // Average the biases
      const avgBias = scaleTangent(totalBias, 1 / biasCount);
      
      // Clamp magnitude
      const mag = magnitude(avgBias);
      if (mag > MAX_BIAS_MAGNITUDE) {
        return scaleTangent(avgBias, MAX_BIAS_MAGNITUDE / mag);
      }
      
      return avgBias;
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CONVERGENCE PROTOCOL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Multi-agent convergence state.
 */
export interface ConvergenceState {
  /** Participating agents */
  agents: ExternalAgentId[];
  
  /** Aggregated region bias from all agents */
  aggregatedBias: TangentVector | null;
  
  /** Average confidence bounds */
  averageConfidence: { lower: number; upper: number } | null;
  
  /** Convergence achieved? */
  converged: boolean;
  
  /** Rounds of exchange */
  rounds: number;
}

/**
 * Convergence threshold (difference between rounds) */
const CONVERGENCE_THRESHOLD = 0.01;

/**
 * Maximum convergence rounds */
const MAX_CONVERGENCE_ROUNDS = 10;

/**
 * Compute convergence from multiple boundary conditions.
 * 
 * "The Box is where many intelligences may agree without ever becoming one."
 */
export function computeConvergence(
  conditions: BoundaryCondition[]
): ConvergenceState {
  if (conditions.length === 0) {
    return {
      agents: [],
      aggregatedBias: null,
      averageConfidence: null,
      converged: false,
      rounds: 0,
    };
  }
  
  // Collect agent IDs
  const agents = [...new Set(conditions.map(c => c.sourceId))] as ExternalAgentId[];
  
  // Aggregate biases
  let totalBias = tangent(0, 0, 0);
  let biasCount = 0;
  
  for (const condition of conditions) {
    if (condition.regionBias) {
      totalBias = addTangent(totalBias, condition.regionBias);
      biasCount++;
    }
  }
  
  const aggregatedBias = biasCount > 0
    ? scaleTangent(totalBias, 1 / biasCount)
    : null;
  
  // Average confidence bounds
  let totalLower = 0;
  let totalUpper = 0;
  let confidenceCount = 0;
  
  for (const condition of conditions) {
    if (condition.confidenceBounds) {
      totalLower += condition.confidenceBounds.lower;
      totalUpper += condition.confidenceBounds.upper;
      confidenceCount++;
    }
  }
  
  const averageConfidence = confidenceCount > 0
    ? {
        lower: totalLower / confidenceCount,
        upper: totalUpper / confidenceCount,
      }
    : null;
  
  // Check convergence (all biases similar)
  let converged = true;
  if (biasCount > 1 && aggregatedBias) {
    for (const condition of conditions) {
      if (condition.regionBias) {
        const diff = magnitude({
          du: condition.regionBias.du - aggregatedBias.du,
          dv: condition.regionBias.dv - aggregatedBias.dv,
          dw: condition.regionBias.dw - aggregatedBias.dw,
        });
        if (diff > CONVERGENCE_THRESHOLD) {
          converged = false;
          break;
        }
      }
    }
  } else {
    converged = false;
  }
  
  return {
    agents,
    aggregatedBias,
    averageConfidence,
    converged,
    rounds: 1,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  MAX_BIAS_MAGNITUDE,
  MAX_EVIDENCE_POINTERS,
  MAX_DISCONFIRMERS,
  MESSAGE_RATE_LIMIT,
  MIN_MESSAGE_INTERVAL,
  CONVERGENCE_THRESHOLD,
  MAX_CONVERGENCE_ROUNDS,
};
