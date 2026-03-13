/**
 * KONDO SPECTRAL DECODER
 * 
 * Replaces binary threshold decoding with renormalization-group-inspired
 * spectral transparency. Meaning emerges GRADUALLY as the system flows
 * toward lower energy states.
 * 
 * Physics Analogy:
 * - High energy (large d): Incoherent scattering → noise
 * - Intermediate: Partial transparency → structured fragments
 * - Low energy (small d): Kondo resonance → crystallized text
 * 
 * Key Insight: Coherence is a RUNNING COUPLING CONSTANT, not a delta function.
 * 
 * CRITICAL BOUNDARY: This governs INTERPRETATION, not ACTION LEGALITY.
 * The cube group remains sovereign. The decoder adapts to the lattice.
 */

import { CubeState } from './cube-state';
import { StickerId, getStickerKeyForIndex } from './cubie-character-map';
import { LorenzState } from '../../unified-geometry/types';

export type AlignmentState = 'ALIGNED' | 'POSITION_OK' | 'ORIENTATION_OK' | 'MISPLACED';

export interface SpectralDecodeResult {
  output: string;
  transparency: number[];
  alignments: AlignmentState[];
  expressionRate: number;
  screeningFactor: number;
  kondoTemperature: number;
  atpCost: number;
  interferenceSignature: InterferenceSignature;
}

export interface InterferenceSignature {
  distance: number;
  basinId: string | null;
  rawOutput: string;
  outputHash: string;
  timestamp: number;
}

export interface KondoParameters {
  T_kondo: number;
  rgExponent: number;
  minTransparency: number;
  maxTransparency: number;
  alignmentWeights: {
    ALIGNED: number;
    POSITION_OK: number;
    ORIENTATION_OK: number;
    MISPLACED: number;
  };
  lorenzModulation: boolean;
  lorenzAmplitude: number;
}

export const DEFAULT_KONDO_PARAMS: KondoParameters = {
  T_kondo: 5.0,
  rgExponent: 1.0,
  minTransparency: 0.0,
  maxTransparency: 1.0,
  alignmentWeights: {
    ALIGNED: 1.0,
    POSITION_OK: 0.6,
    ORIENTATION_OK: 0.3,
    MISPLACED: 0.0,
  },
  lorenzModulation: true,
  lorenzAmplitude: 0.2,
};

/**
 * Compute the RG screening factor based on distance
 * 
 * Formula: Z(d) = 1 / (1 + (d/T_K)^γ)
 * 
 * - Equals ~1 when d << T_K
 * - Equals ~0.5 when d ≈ T_K
 * - Approaches 0 when d >> T_K
 */
export function computeScreeningFactor(
  distance: number,
  kondoTemp: number,
  rgExponent: number = 1.0
): number {
  if (distance <= 0) return 1.0;
  if (kondoTemp <= 0) return 0.0;
  
  const ratio = distance / kondoTemp;
  const screening = 1 / (1 + Math.pow(ratio, rgExponent));
  
  return screening;
}

/**
 * Compute effective Kondo temperature with Lorenz modulation
 * 
 * The Lorenz attractor acts as a "gate voltage" that modulates
 * the effective temperature, allowing the system to occasionally
 * "pump" through interference nodes.
 */
export function computeEffectiveKondoTemp(
  baseTemp: number,
  lorenzState: LorenzState | null,
  amplitude: number
): number {
  if (!lorenzState || amplitude <= 0) {
    return baseTemp;
  }
  
  const zNorm = (lorenzState.z - 25) / 20;
  const clampedZ = Math.max(-1, Math.min(1, zNorm));
  const modulation = 1 - (amplitude * clampedZ);
  
  return baseTemp * modulation;
}

/**
 * Check the alignment state of a cubie relative to target
 */
function checkCubieAlignmentSpectral(
  currentState: CubeState,
  targetState: CubeState,
  stickerKey: string
): AlignmentState {
  const [type, posStr, faceStr] = stickerKey.split(':');
  const position = parseInt(posStr);
  
  if (type === 'center') {
    return 'ALIGNED';
  }
  
  if (type === 'corner') {
    const current = currentState.corners[position];
    const target = targetState.corners[position];
    
    const positionMatch = current.position === target.position;
    const orientationMatch = current.orientation === target.orientation;
    
    if (positionMatch && orientationMatch) return 'ALIGNED';
    if (positionMatch) return 'POSITION_OK';
    if (orientationMatch) return 'ORIENTATION_OK';
    return 'MISPLACED';
  }
  
  if (type === 'edge') {
    const current = currentState.edges[position];
    const target = targetState.edges[position];
    
    const positionMatch = current.position === target.position;
    const orientationMatch = current.orientation === target.orientation;
    
    if (positionMatch && orientationMatch) return 'ALIGNED';
    if (positionMatch) return 'POSITION_OK';
    if (orientationMatch) return 'ORIENTATION_OK';
    return 'MISPLACED';
  }
  
  return 'MISPLACED';
}

/**
 * Deterministic hash function (djb2)
 */
function djb2Hash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return hash;
}

/**
 * Scramble a character deterministically based on cube state
 */
function scrambleChar(
  original: string,
  index: number,
  lorenzState: LorenzState | null
): string {
  const seed = lorenzState 
    ? Math.abs(lorenzState.x * 1000 + lorenzState.y * 100 + index)
    : index * 7919;
  
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .';
  const charCode = Math.floor(Math.abs(seed)) % chars.length;
  return chars[charCode];
}

/**
 * Blend between original and scrambled character based on transparency
 */
function blendCharacter(
  original: string,
  scrambled: string,
  transparency: number,
  index: number,
  lorenzState: LorenzState | null
): string {
  const seed = lorenzState
    ? Math.abs(lorenzState.x * lorenzState.y * (index + 1))
    : index * 3571;
  
  const threshold = (Math.floor(Math.abs(seed)) % 1000) / 1000;
  
  if (transparency >= threshold) {
    return original;
  } else {
    return scrambled;
  }
}

/**
 * Simple hash for interference signature tracking
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * Spectral decode with Kondo-inspired screening
 */
export function spectralDecode(
  currentState: CubeState,
  targetState: CubeState,
  targetText: string,
  distance: number,
  lorenzState: LorenzState | null = null,
  basinId: string | null = null,
  params: KondoParameters = DEFAULT_KONDO_PARAMS
): SpectralDecodeResult {
  
  const effectiveKondoTemp = params.lorenzModulation
    ? computeEffectiveKondoTemp(params.T_kondo, lorenzState, params.lorenzAmplitude)
    : params.T_kondo;
  
  const screeningFactor = computeScreeningFactor(
    distance,
    effectiveKondoTemp,
    params.rgExponent
  );
  
  const chars = targetText.split('');
  const alignments: AlignmentState[] = [];
  const transparencies: number[] = [];
  const outputChars: string[] = [];
  const rawOutputChars: string[] = [];
  
  let totalTransparency = 0;
  let atpCost = 0;
  
  for (let i = 0; i < chars.length; i++) {
    const originalChar = chars[i];
    const stickerKey = getStickerKeyForIndex(i);
    
    const alignment = checkCubieAlignmentSpectral(currentState, targetState, stickerKey);
    alignments.push(alignment);
    
    const alignmentWeight = params.alignmentWeights[alignment];
    
    let transparency = screeningFactor * alignmentWeight;
    transparency = Math.max(params.minTransparency, transparency);
    transparency = Math.min(params.maxTransparency, transparency);
    transparencies.push(transparency);
    totalTransparency += transparency;
    
    const scrambledChar = scrambleChar(originalChar, i, lorenzState);
    rawOutputChars.push(scrambledChar);
    
    const outputChar = blendCharacter(
      originalChar,
      scrambledChar,
      transparency,
      i,
      lorenzState
    );
    outputChars.push(outputChar);
    
    atpCost += transparency;
  }
  
  const output = outputChars.join('');
  const rawOutput = rawOutputChars.join('');
  const expressionRate = chars.length > 0 ? totalTransparency / chars.length : 0;
  
  const interferenceSignature: InterferenceSignature = {
    distance,
    basinId,
    rawOutput,
    outputHash: simpleHash(output),
    timestamp: Date.now(),
  };
  
  return {
    output,
    transparency: transparencies,
    alignments,
    expressionRate,
    screeningFactor,
    kondoTemperature: effectiveKondoTemp,
    atpCost,
    interferenceSignature,
  };
}

export interface InterferenceNode {
  distanceRange: [number, number];
  basinId: string | null;
  signatures: Map<string, number>;
  dominantOutput: string;
  totalObservations: number;
}

/**
 * Track interference patterns for semantic QPI mapping
 */
export class InterferenceTracker {
  private nodes: Map<string, InterferenceNode> = new Map();
  private history: InterferenceSignature[] = [];
  private maxHistory = 1000;
  
  record(signature: InterferenceSignature): void {
    this.history.push(signature);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    
    const distanceBin = Math.floor(signature.distance);
    const nodeKey = `d${distanceBin}_${signature.basinId || 'no-basin'}`;
    
    let node = this.nodes.get(nodeKey);
    if (!node) {
      node = {
        distanceRange: [distanceBin, distanceBin + 1],
        basinId: signature.basinId,
        signatures: new Map(),
        dominantOutput: '',
        totalObservations: 0,
      };
      this.nodes.set(nodeKey, node);
    }
    
    const currentCount = node.signatures.get(signature.outputHash) || 0;
    node.signatures.set(signature.outputHash, currentCount + 1);
    node.totalObservations++;
    
    let maxFreq = 0;
    for (const [hash, freq] of node.signatures) {
      if (freq > maxFreq) {
        maxFreq = freq;
        const matching = this.history.find(h => h.outputHash === hash);
        if (matching) {
          node.dominantOutput = matching.rawOutput;
        }
      }
    }
  }
  
  getNodes(): InterferenceNode[] {
    return Array.from(this.nodes.values());
  }
  
  isInterferenceNode(distance: number, basinId: string | null): boolean {
    const distanceBin = Math.floor(distance);
    const nodeKey = `d${distanceBin}_${basinId || 'no-basin'}`;
    const node = this.nodes.get(nodeKey);
    
    if (!node) return false;
    if (node.totalObservations < 3) return false;
    
    const maxFreq = Math.max(...node.signatures.values());
    const dominanceRatio = maxFreq / node.totalObservations;
    
    return dominanceRatio > 0.5;
  }
  
  getStats(): {
    totalObservations: number;
    uniqueNodes: number;
    interferenceNodes: number;
    history: InterferenceSignature[];
  } {
    let interferenceCount = 0;
    for (const node of this.nodes.values()) {
      if (node.totalObservations >= 3) {
        const maxFreq = Math.max(...node.signatures.values());
        if (maxFreq / node.totalObservations > 0.5) {
          interferenceCount++;
        }
      }
    }
    
    return {
      totalObservations: this.history.length,
      uniqueNodes: this.nodes.size,
      interferenceNodes: interferenceCount,
      history: this.history.slice(-50),
    };
  }
  
  reset(): void {
    this.nodes.clear();
    this.history = [];
  }
}

export const globalInterferenceTracker = new InterferenceTracker();

/**
 * Drop-in replacement for the existing gatedDecodeToTarget
 * with spectral decoding and interference tracking
 */
export function spectralDecodeToTarget(
  currentState: CubeState,
  targetState: CubeState,
  targetText: string,
  distance: number,
  lorenzState: LorenzState | null = null,
  basinId: string | null = null,
  params: KondoParameters = DEFAULT_KONDO_PARAMS
): SpectralDecodeResult {
  
  const result = spectralDecode(
    currentState,
    targetState,
    targetText,
    distance,
    lorenzState,
    basinId,
    params
  );
  
  globalInterferenceTracker.record(result.interferenceSignature);
  
  return result;
}
