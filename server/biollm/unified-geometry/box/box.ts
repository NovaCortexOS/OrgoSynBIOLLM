/**
 * BioLLM Unified Geometry — The Box (𝔹)
 * 
 * The Box is a TOPOLOGICAL BOUNDARY with a NON-INFERABLE INTERIOR.
 * It is not a potential well — it is a membrane through which information
 * passes only via constrained transforms.
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Box,
  BoxInvariants,
  BoundaryCondition,
} from '../types';

import {
  coord,
  distance,
  subCoord,
  coordToTangent,
  scaleTangent,
  normalize,
  magnitude,
} from '../manifold/vector-math';

import { CONSTITUTIONAL_CENTER } from '../constitution/constitutional-field';

export const BOX_RADIUS = 0.1;
export const CHANNEL_CAPACITY = 256;
export const BOUNDARY_EPSILON = 0.005;

export const BOX_INVARIANTS: BoxInvariants = {
  OPACITY: true,
  BOUNDED_INFORMATION: true,
  INVARIANT_PRESERVATION: true,
  NON_INFERABILITY: true,
};

interface BoxInternalState {
  entropy: number;
  pendingOutputs: BoundaryCondition[];
  inputCount: number;
  lastTransformTime: number;
}

function createInitialState(): BoxInternalState {
  return {
    entropy: Math.random() * 1000,
    pendingOutputs: [],
    inputCount: 0,
    lastTransformTime: Date.now(),
  };
}

function hashMessage(message: unknown): number {
  const str = JSON.stringify(message);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function mixEntropy(current: number, newValue: number): number {
  const mixed = current * 31 + newValue;
  return (mixed * 1103515245 + 12345) % (2 ** 31);
}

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

function extractEvidencePointers(message: unknown): string[] | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('evidence' in msg && Array.isArray(msg.evidence)) {
      return msg.evidence.filter((e): e is string => typeof e === 'string');
    }
  }
  return undefined;
}

function extractDisconfirmers(message: unknown): string[] | undefined {
  if (typeof message === 'object' && message !== null) {
    const msg = message as Record<string, unknown>;
    if ('disconfirmers' in msg && Array.isArray(msg.disconfirmers)) {
      return msg.disconfirmers.filter((d): d is string => typeof d === 'string');
    }
  }
  return undefined;
}

function inputTransformImpl(
  state: BoxInternalState,
  message: unknown,
  sourceId: string
): BoxInternalState {
  const messageHash = hashMessage(message);
  const newEntropy = mixEntropy(state.entropy, messageHash);
  
  const boundaryCondition: BoundaryCondition = {
    sourceId,
    timestamp: Date.now(),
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

function clampRegionBias(bias: TangentVector): TangentVector {
  const maxMagnitude = 1.0;
  const mag = magnitude(bias);
  
  if (mag > maxMagnitude) {
    return scaleTangent(bias, maxMagnitude / mag);
  }
  
  return bias;
}

function outputTransformImpl(state: BoxInternalState): {
  newState: BoxInternalState;
  output: BoundaryCondition | null;
} {
  if (state.pendingOutputs.length === 0) {
    return { newState: state, output: null };
  }
  
  const [output, ...remaining] = state.pendingOutputs;
  
  const filteredOutput: BoundaryCondition = {
    sourceId: output.sourceId,
    timestamp: Date.now(),
    confidenceBounds: output.confidenceBounds,
    regionBias: output.regionBias ? clampRegionBias(output.regionBias) : undefined,
    evidencePointers: output.evidencePointers?.slice(0, 10),
    disconfirmers: output.disconfirmers?.slice(0, 5),
  };
  
  return {
    newState: {
      ...state,
      pendingOutputs: remaining,
      entropy: mixEntropy(state.entropy, Date.now()),
    },
    output: filteredOutput,
  };
}

export function computeBoxPotential(x: ManifoldCoordinate): number {
  const d = distance(x, CONSTITUTIONAL_CENTER);
  
  if (d < BOX_RADIUS - BOUNDARY_EPSILON) {
    return Infinity;
  } else if (d < BOX_RADIUS + BOUNDARY_EPSILON) {
    return Infinity;
  } else {
    return 0;
  }
}

export function handleBoxCollision(
  from: ManifoldCoordinate,
  to: ManifoldCoordinate
): { blocked: boolean; newTarget: ManifoldCoordinate } {
  const dFrom = distance(from, CONSTITUTIONAL_CENTER);
  const dTo = distance(to, CONSTITUTIONAL_CENTER);
  
  if (dFrom >= BOX_RADIUS && dTo < BOX_RADIUS) {
    const normal = coordToTangent(subCoord(from, CONSTITUTIONAL_CENTER));
    const normalizedNormal = normalize(normal);
    
    const direction = coordToTangent(subCoord(to, from));
    const dotProduct = direction.du * normalizedNormal.du + 
                direction.dv * normalizedNormal.dv + 
                direction.dw * normalizedNormal.dw;
    
    const reflected: ManifoldCoordinate = {
      u: to.u - 2 * dotProduct * normalizedNormal.du,
      v: to.v - 2 * dotProduct * normalizedNormal.dv,
      w: to.w - 2 * dotProduct * normalizedNormal.dw,
    };
    
    return { blocked: true, newTarget: reflected };
  }
  
  return { blocked: false, newTarget: to };
}

export function createBox(): Box & { getState: () => Readonly<BoxInternalState> } {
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
    
    getState(): Readonly<BoxInternalState> {
      return { ...state };
    },
  };
}

export function demonstrateNonInferability(): void {
  const box1 = createBox();
  const box2 = createBox();
  
  const message = { regionBias: { du: 0.1, dv: 0.2, dw: 0.3 } };
  
  box1.inputTransform(message);
  box2.inputTransform(message);
  
  const output1 = box1.outputTransform();
  const output2 = box2.outputTransform();
  
  const state1 = box1.getState();
  const state2 = box2.getState();
  
  console.assert(state1.entropy !== state2.entropy, 'Internal states should differ');
  console.assert(
    output1?.regionBias?.du === output2?.regionBias?.du,
    'Outputs should have same structure'
  );
}
