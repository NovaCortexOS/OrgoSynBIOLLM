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

import type { CubeState } from './cube-state';
import type { LorenzState } from '../chaos/lorenz-chaos';

// =============================================================================
// TYPES
// =============================================================================

export interface SpectralDecodeResult {
  /** The decoded output with spectral transparency applied */
  output: string;
  
  /** Per-character transparency values [0, 1] */
  transparency: number[];
  
  /** Per-character alignment states */
  alignments: AlignmentState[];
  
  /** Overall expression rate (mean transparency) */
  expressionRate: number;
  
  /** Screening factor from RG flow */
  screeningFactor: number;
  
  /** Current semantic Kondo temperature */
  kondoTemperature: number;
  
  /** ATP cost (scales with transparency) */
  atpCost: number;
  
  /** Interference signature for QPI mapping */
  interferenceSignature: InterferenceSignature;
}

export interface InterferenceSignature {
  /** Distance at which this signature was observed */
  distance: number;
  
  /** Basin ID if inside a basin */
  basinId: string | null;
  
  /** The raw scrambled output before spectral filtering */
  rawOutput: string;
  
  /** Hash of the output for reproducibility tracking */
  outputHash: string;
  
  /** Timestamp for temporal correlation */
  timestamp: number;
}

export type AlignmentState = 
  | 'ALIGNED'       // Cubie in correct position with correct orientation
  | 'POSITION_OK'   // Cubie in correct position, wrong orientation
  | 'ORIENTATION_OK'// Cubie has correct orientation, wrong position
  | 'MISPLACED';    // Cubie completely wrong

export interface KondoParameters {
  /** Base Kondo temperature - governs screening onset */
  T_kondo: number;
  
  /** RG flow exponent - controls how fast screening develops */
  rgExponent: number;
  
  /** Minimum transparency (even at max distance, some signal leaks) */
  minTransparency: number;
  
  /** Maximum transparency (caps at 1.0 for fully aligned) */
  maxTransparency: number;
  
  /** Alignment bonus weights */
  alignmentWeights: {
    ALIGNED: number;
    POSITION_OK: number;
    ORIENTATION_OK: number;
    MISPLACED: number;
  };
  
  /** Enable Lorenz modulation of Kondo temperature */
  lorenzModulation: boolean;
  
  /** Lorenz modulation amplitude (0-1) */
  lorenzAmplitude: number;
}

// =============================================================================
// DEFAULT PARAMETERS
// =============================================================================

export const DEFAULT_KONDO_PARAMS: KondoParameters = {
  T_kondo: 5.0,           // Semantic Kondo temperature
  rgExponent: 1.0,        // Linear RG flow (can tune for faster/slower screening)
  minTransparency: 0.0,   // No leakage at max distance
  maxTransparency: 1.0,   // Full transparency at d=0
  alignmentWeights: {
    ALIGNED: 1.0,         // Full contribution
    POSITION_OK: 0.6,     // Position matters more than orientation
    ORIENTATION_OK: 0.3,  // Some credit for correct twist
    MISPLACED: 0.0,       // No contribution
  },
  lorenzModulation: true, // Enable chaos modulation
  lorenzAmplitude: 0.2,   // 20% temperature variation from Lorenz
};

// =============================================================================
// CUBIE-CHARACTER MAPPING (from existing system)
// =============================================================================

const STICKER_KEYS = [
  // Corners (8 corners × 3 stickers each = 24)
  'URF-U', 'URF-R', 'URF-F',
  'UFL-U', 'UFL-F', 'UFL-L',
  'ULB-U', 'ULB-L', 'ULB-B',
  'UBR-U', 'UBR-B', 'UBR-R',
  'DFR-D', 'DFR-F', 'DFR-R',
  'DLF-D', 'DLF-L', 'DLF-F',
  'DBL-D', 'DBL-B', 'DBL-L',
  'DRB-D', 'DRB-R', 'DRB-B',
  // Edges (12 edges × 2 stickers each = 24)
  'UR-U', 'UR-R',
  'UF-U', 'UF-F',
  'UL-U', 'UL-L',
  'UB-U', 'UB-B',
  'DR-D', 'DR-R',
  'DF-D', 'DF-F',
  'DL-D', 'DL-L',
  'DB-D', 'DB-B',
  'FR-F', 'FR-R',
  'FL-F', 'FL-L',
  'BL-B', 'BL-L',
  'BR-B', 'BR-R',
  // Centers (6) - always fixed
  'U-center', 'D-center', 'F-center', 'B-center', 'L-center', 'R-center',
];

/**
 * Get the sticker key for a character index
 * Characters map to stickers in a deterministic pattern
 */
function getStickerKeyForIndex(index: number): string {
  return STICKER_KEYS[index % STICKER_KEYS.length];
}

// =============================================================================
// CORE SCREENING FUNCTIONS
// =============================================================================

/**
 * Compute the RG screening factor based on distance
 * 
 * This is the heart of the Kondo analogy:
 * - At high distance: screening → 0 (incoherent scattering)
 * - At low distance: screening → 1 (Kondo resonance, full conductance)
 * 
 * Formula: Z(d) = 1 / (1 + (d/T_K)^γ)
 * 
 * This is a sigmoid-like function that:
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
  
  // RG flow formula: Z = 1 / (1 + (d/T_K)^γ)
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
  
  // Use Lorenz z-coordinate normalized to [-1, 1] range
  // z typically oscillates around 20-30 in the standard attractor
  const zNorm = (lorenzState.z - 25) / 20; // Roughly [-1, 1]
  const clampedZ = Math.max(-1, Math.min(1, zNorm));
  
  // Modulate temperature: higher z → lower effective T_K → easier screening
  const modulation = 1 - (amplitude * clampedZ);
  
  return baseTemp * modulation;
}

// =============================================================================
// ALIGNMENT CHECKING
// =============================================================================

/**
 * Check the alignment state of a cubie relative to target
 */
export function checkCubieAlignment(
  currentState: CubeState,
  targetState: CubeState,
  stickerKey: string
): AlignmentState {
  const [cubieName, facet] = stickerKey.split('-');
  
  // Centers are always aligned (fixed reference frame)
  if (facet === 'center') {
    return 'ALIGNED';
  }
  
  // Determine if this is a corner or edge
  const isCorner = cubieName.length === 3;
  
  if (isCorner) {
    return checkCornerAlignment(currentState, targetState, cubieName);
  } else {
    return checkEdgeAlignment(currentState, targetState, cubieName);
  }
}

function checkCornerAlignment(
  current: CubeState,
  target: CubeState,
  cornerName: string
): AlignmentState {
  // Map corner name to index (URF=0, UFL=1, ULB=2, UBR=3, DFR=4, DLF=5, DBL=6, DRB=7)
  const cornerMap: Record<string, number> = {
    'URF': 0, 'UFL': 1, 'ULB': 2, 'UBR': 3,
    'DFR': 4, 'DLF': 5, 'DBL': 6, 'DRB': 7
  };
  
  const targetIndex = cornerMap[cornerName];
  if (targetIndex === undefined) return 'MISPLACED';
  
  // Find which corner is currently in this position
  const currentCorner = current.corners[targetIndex];
  const targetCorner = target.corners[targetIndex];
  
  const positionMatch = currentCorner.position === targetCorner.position;
  const orientationMatch = currentCorner.orientation === targetCorner.orientation;
  
  if (positionMatch && orientationMatch) return 'ALIGNED';
  if (positionMatch) return 'POSITION_OK';
  if (orientationMatch) return 'ORIENTATION_OK';
  return 'MISPLACED';
}

function checkEdgeAlignment(
  current: CubeState,
  target: CubeState,
  edgeName: string
): AlignmentState {
  // Map edge name to index
  const edgeMap: Record<string, number> = {
    'UR': 0, 'UF': 1, 'UL': 2, 'UB': 3,
    'DR': 4, 'DF': 5, 'DL': 6, 'DB': 7,
    'FR': 8, 'FL': 9, 'BL': 10, 'BR': 11
  };
  
  const targetIndex = edgeMap[edgeName];
  if (targetIndex === undefined) return 'MISPLACED';
  
  const currentEdge = current.edges[targetIndex];
  const targetEdge = target.edges[targetIndex];
  
  const positionMatch = currentEdge.position === targetEdge.position;
  const orientationMatch = currentEdge.orientation === targetEdge.orientation;
  
  if (positionMatch && orientationMatch) return 'ALIGNED';
  if (positionMatch) return 'POSITION_OK';
  if (orientationMatch) return 'ORIENTATION_OK';
  return 'MISPLACED';
}

// =============================================================================
// CHARACTER TRANSFORMATION
// =============================================================================

/**
 * Scramble a character deterministically based on cube state
 * Uses the Lorenz state for deterministic "randomness"
 */
function scrambleChar(
  original: char,
  index: number,
  lorenzState: LorenzState | null
): string {
  // Deterministic scramble using Lorenz state
  const seed = lorenzState 
    ? Math.abs(lorenzState.x * 1000 + lorenzState.y * 100 + index)
    : index * 7919; // Prime number for distribution
  
  // Map to printable ASCII range (32-126)
  const charCode = 32 + (Math.floor(seed) % 95);
  return String.fromCharCode(charCode);
}

/**
 * Blend between original and scrambled character based on transparency
 * 
 * This is the spectral part - instead of binary selection,
 * we compute a weighted blend that manifests as:
 * - transparency = 0: fully scrambled
 * - transparency = 1: fully original
 * - transparency = 0.5: 50% chance of each (but deterministic based on seed)
 */
function blendCharacter(
  original: string,
  scrambled: string,
  transparency: number,
  index: number,
  lorenzState: LorenzState | null
): string {
  // Deterministic threshold based on index and Lorenz
  const seed = lorenzState
    ? Math.abs(lorenzState.x * lorenzState.y * (index + 1))
    : index * 3571;
  
  const threshold = (seed % 1000) / 1000;
  
  // If transparency exceeds threshold, show original
  // This creates gradual crystallization as transparency increases
  if (transparency >= threshold) {
    return original;
  } else {
    return scrambled;
  }
}

// =============================================================================
// MAIN SPECTRAL DECODER
// =============================================================================

/**
 * Spectral decode with Kondo-inspired screening
 * 
 * This is the main entry point. It:
 * 1. Computes the RG screening factor based on distance
 * 2. Checks alignment for each character position
 * 3. Computes per-character transparency
 * 4. Blends original/scrambled based on transparency
 * 5. Records interference signature for QPI mapping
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
  
  // 1. Compute effective Kondo temperature (with Lorenz modulation)
  const effectiveKondoTemp = params.lorenzModulation
    ? computeEffectiveKondoTemp(params.T_kondo, lorenzState, params.lorenzAmplitude)
    : params.T_kondo;
  
  // 2. Compute global screening factor from RG flow
  const screeningFactor = computeScreeningFactor(
    distance,
    effectiveKondoTemp,
    params.rgExponent
  );
  
  // 3. Process each character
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
    
    // Check alignment state
    const alignment = checkCubieAlignment(currentState, targetState, stickerKey);
    alignments.push(alignment);
    
    // Get alignment weight
    const alignmentWeight = params.alignmentWeights[alignment];
    
    // Compute per-character transparency
    // Transparency = screeningFactor * alignmentWeight
    // Clamped to [minTransparency, maxTransparency]
    let transparency = screeningFactor * alignmentWeight;
    transparency = Math.max(params.minTransparency, transparency);
    transparency = Math.min(params.maxTransparency, transparency);
    transparencies.push(transparency);
    totalTransparency += transparency;
    
    // Generate scrambled version
    const scrambledChar = scrambleChar(originalChar, i, lorenzState);
    rawOutputChars.push(scrambledChar);
    
    // Blend based on transparency
    const outputChar = blendCharacter(
      originalChar,
      scrambledChar,
      transparency,
      i,
      lorenzState
    );
    outputChars.push(outputChar);
    
    // ATP cost scales with transparency (expressing signal costs energy)
    atpCost += transparency;
  }
  
  const output = outputChars.join('');
  const rawOutput = rawOutputChars.join('');
  const expressionRate = chars.length > 0 ? totalTransparency / chars.length : 0;
  
  // 4. Create interference signature for QPI mapping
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

/**
 * Simple hash for interference signature tracking
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

// =============================================================================
// INTERFERENCE PATTERN TRACKER (Semantic QPI)
// =============================================================================

export interface InterferenceNode {
  distanceRange: [number, number];
  basinId: string | null;
  signatures: Map<string, number>; // outputHash → frequency
  dominantOutput: string;
  totalObservations: number;
}

/**
 * Track interference patterns for semantic QPI mapping
 * 
 * This identifies reproducible "scattering nodes" where specific
 * scrambled outputs consistently appear at specific distances/basins.
 */
export class InterferenceTracker {
  private nodes: Map<string, InterferenceNode> = new Map();
  private history: InterferenceSignature[] = [];
  private maxHistory = 1000;
  
  /**
   * Record an interference signature
   */
  record(signature: InterferenceSignature): void {
    this.history.push(signature);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    
    // Bucket by distance range (integer bins)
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
    
    // Track output frequency
    const currentCount = node.signatures.get(signature.outputHash) || 0;
    node.signatures.set(signature.outputHash, currentCount + 1);
    node.totalObservations++;
    
    // Update dominant output
    let maxFreq = 0;
    for (const [hash, freq] of node.signatures) {
      if (freq > maxFreq) {
        maxFreq = freq;
        // Find the actual output from history
        const matching = this.history.find(h => h.outputHash === hash);
        if (matching) {
          node.dominantOutput = matching.rawOutput;
        }
      }
    }
  }
  
  /**
   * Get all identified interference nodes
   */
  getNodes(): InterferenceNode[] {
    return Array.from(this.nodes.values());
  }
  
  /**
   * Check if a distance/basin combination is a known interference node
   */
  isInterferenceNode(distance: number, basinId: string | null): boolean {
    const distanceBin = Math.floor(distance);
    const nodeKey = `d${distanceBin}_${basinId || 'no-basin'}`;
    const node = this.nodes.get(nodeKey);
    
    if (!node) return false;
    
    // Consider it an interference node if we've seen it multiple times
    // and one output dominates (reproducible scattering)
    if (node.totalObservations < 3) return false;
    
    const maxFreq = Math.max(...node.signatures.values());
    const dominanceRatio = maxFreq / node.totalObservations;
    
    return dominanceRatio > 0.5; // >50% of observations produce same output
  }
  
  /**
   * Get statistics for debugging/visualization
   */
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
      history: this.history.slice(-50), // Last 50 for debugging
    };
  }
}

// =============================================================================
// GLOBAL INSTANCE
// =============================================================================

export const globalInterferenceTracker = new InterferenceTracker();

// =============================================================================
// CONVENIENCE WRAPPER
// =============================================================================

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
  
  // Record interference signature for QPI mapping
  globalInterferenceTracker.record(result.interferenceSignature);
  
  return result;
}
