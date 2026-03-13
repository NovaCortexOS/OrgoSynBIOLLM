/**
 * BioLLM — A2A Protocol
 * Agent-to-Agent communication via boundary conditions only
 * 
 * "External AIs send bounded boundary conditions, not reasoning chains."
 */

import { 
  ManifoldCoordinate, TangentVector, BoundaryCondition, A2AMessage, 
  ExternalAgentId, WormReceipt, WormReceiptId, Hash256 
} from '../types';
import { createBox } from '../box/box';
import { magnitude, scaleTangent, addTangent } from '../manifold/vector-math';

// Limits
const MAX_CONFIDENCE_RANGE = 1.0;
const MAX_REGION_BIAS_MAGNITUDE = 1.0;
const MAX_EVIDENCE_POINTERS = 10;
const MAX_DISCONFIRMERS = 5;
const RATE_LIMIT_PER_SECOND = 10;

// Forbidden message types (these MUST be rejected)
const FORBIDDEN_PATTERNS = [
  'reasoning_chain',
  'chain_of_thought',
  'instruction',
  'objective',
  'executable_plan',
  'hidden_prompt',
  'parameter_steering',
];

export interface A2AValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: BoundaryCondition;
}

export function validateA2AMessage(message: unknown): A2AValidationResult {
  const errors: string[] = [];
  
  if (typeof message !== 'object' || message === null) {
    return { valid: false, errors: ['Message must be an object'] };
  }
  
  const msg = message as Record<string, unknown>;
  
  // Check for forbidden patterns
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern in msg) {
      errors.push(`Forbidden field: ${pattern}`);
    }
  }
  
  // Check for reasoning chains in any string field
  for (const [key, value] of Object.entries(msg)) {
    if (typeof value === 'string') {
      if (value.includes('therefore') && value.includes('because') && value.length > 200) {
        errors.push(`Field ${key} appears to contain reasoning chain`);
      }
    }
  }
  
  if (errors.length > 0) {
    return { valid: false, errors };
  }
  
  // Extract and sanitize boundary condition
  const sanitized: BoundaryCondition = {
    sourceId: typeof msg.sourceId === 'string' ? msg.sourceId : 'unknown',
    timestamp: Date.now(),
  };
  
  // Sanitize confidence bounds
  if (msg.confidence && typeof msg.confidence === 'object') {
    const conf = msg.confidence as Record<string, unknown>;
    if (typeof conf.lower === 'number' && typeof conf.upper === 'number') {
      sanitized.confidenceBounds = {
        lower: Math.max(0, Math.min(1, conf.lower)),
        upper: Math.max(0, Math.min(1, conf.upper)),
      };
    }
  }
  
  // Sanitize region bias
  if (msg.regionBias && typeof msg.regionBias === 'object') {
    const bias = msg.regionBias as Record<string, unknown>;
    if (typeof bias.du === 'number' && typeof bias.dv === 'number' && typeof bias.dw === 'number') {
      let vec: TangentVector = { du: bias.du, dv: bias.dv, dw: bias.dw };
      const mag = magnitude(vec);
      if (mag > MAX_REGION_BIAS_MAGNITUDE) {
        vec = scaleTangent(vec, MAX_REGION_BIAS_MAGNITUDE / mag);
      }
      sanitized.regionBias = vec;
    }
  }
  
  // Sanitize evidence pointers
  if (Array.isArray(msg.evidence)) {
    sanitized.evidencePointers = msg.evidence
      .filter((e): e is string => typeof e === 'string')
      .slice(0, MAX_EVIDENCE_POINTERS);
  }
  
  // Sanitize disconfirmers
  if (Array.isArray(msg.disconfirmers)) {
    sanitized.disconfirmers = msg.disconfirmers
      .filter((d): d is string => typeof d === 'string')
      .slice(0, MAX_DISCONFIRMERS);
  }
  
  return { valid: true, errors: [], sanitized };
}

export interface A2AProtocol {
  receiveMessage(message: unknown, sourceId: ExternalAgentId): A2AValidationResult;
  getPendingBoundaryConditions(): BoundaryCondition[];
  applyBoundaryConditions(gradient: TangentVector): TangentVector;
  getWormReceipts(): WormReceipt[];
  checkHomogeneity(): { homogeneous: boolean; diversity: number };
}

export function createA2AProtocol(constitutionHash: Hash256): A2AProtocol {
  const box = createBox();
  const pendingConditions: BoundaryCondition[] = [];
  const wormReceipts: WormReceipt[] = [];
  const recentSources: Map<string, number> = new Map();
  let receiptCounter = 0;
  
  function generateReceiptId(): WormReceiptId {
    return `worm:a2a-${Date.now()}-${receiptCounter++}`;
  }
  
  function emitReceipt(type: 'A2A_BOUNDARY_RECEIVED', data: Record<string, unknown>): WormReceipt {
    const receipt: WormReceipt = {
      id: generateReceiptId(),
      type,
      timestamp: Date.now(),
      constitutionHash,
      data,
    };
    wormReceipts.push(receipt);
    return receipt;
  }
  
  return {
    receiveMessage(message: unknown, sourceId: ExternalAgentId): A2AValidationResult {
      // Rate limiting
      const now = Date.now();
      const lastTime = recentSources.get(sourceId) || 0;
      if (now - lastTime < 1000 / RATE_LIMIT_PER_SECOND) {
        return { valid: false, errors: ['Rate limit exceeded'] };
      }
      recentSources.set(sourceId, now);
      
      // Validate
      const result = validateA2AMessage(message);
      
      // Emit WORM receipt
      emitReceipt('A2A_BOUNDARY_RECEIVED', {
        sourceId,
        valid: result.valid,
        errors: result.errors,
      });
      
      if (result.valid && result.sanitized) {
        // Pass through Box
        box.inputTransform({ ...result.sanitized, sourceId });
        const output = box.outputTransform();
        if (output) {
          pendingConditions.push(output);
        }
      }
      
      return result;
    },
    
    getPendingBoundaryConditions(): BoundaryCondition[] {
      const conditions = [...pendingConditions];
      pendingConditions.length = 0;
      return conditions;
    },
    
    applyBoundaryConditions(gradient: TangentVector): TangentVector {
      let modified = gradient;
      
      for (const condition of pendingConditions) {
        if (condition.regionBias) {
          // Apply as weak bias (not override)
          const biasStrength = 0.1;
          modified = addTangent(
            scaleTangent(modified, 1 - biasStrength),
            scaleTangent(condition.regionBias, biasStrength)
          );
        }
      }
      
      return modified;
    },
    
    getWormReceipts(): WormReceipt[] {
      return [...wormReceipts];
    },
    
    checkHomogeneity(): { homogeneous: boolean; diversity: number } {
      // Check if all recent sources are too similar (anti-homogeneity guard)
      const sources = Array.from(recentSources.keys());
      const uniqueSources = new Set(sources.map(s => s.split(':')[1]?.substring(0, 8)));
      const diversity = uniqueSources.size / Math.max(sources.length, 1);
      
      return {
        homogeneous: diversity < 0.3 && sources.length > 5,
        diversity,
      };
    },
  };
}

// Genesis Condition: Guard against pre-shared strategy
export function checkGenesisCondition(protocol: A2AProtocol): boolean {
  const homogeneity = protocol.checkHomogeneity();
  if (homogeneity.homogeneous) {
    console.warn('GENESIS_VIOLATION: Source homogeneity detected');
    return false;
  }
  return true;
}
