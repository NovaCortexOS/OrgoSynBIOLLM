/**
 * SEMANTIC WAVEFUNCTION — Local Basis States in the Manifold
 * 
 * A semantic wavefunction is a superposition of basis states localized
 * around Adam's current position. Each basis state has:
 * - A center (position in the manifold)
 * - A spin (from the letter/codon it represents)
 * - An amplitude and phase (the wavefunction coefficients)
 * 
 * The wavefunction encodes "what meanings are present here" in a form
 * that supports quantum geometric calculations.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import { euclideanDistance3D } from './density-field';
import type { DensityField, MassPoint } from './density-field';
import type { SpinState, Phase, CompositionalLevel } from './quantum-types';
import { createPhase, createSpinState, determineKondoPhase } from './quantum-types';
import { 
  getLetterSpin, 
  computeStringSpin, 
  getCompositionalLevel,
  getLetterQuantumOrDefault,
} from './letter-quantum';

// =============================================================================
// LOCAL BASIS STATE
// =============================================================================

/**
 * A LocalBasisState is a single "eigenstate" in the local semantic Hilbert space.
 * 
 * Think of it as: "At this location, there is a meaning-carrier with these properties."
 */
export interface LocalBasisState {
  /** Unique identifier (e.g., "letter:a", "codon:the", "masspoint:TRUTH") */
  readonly id: string;
  /** Center position in manifold */
  readonly center: ManifoldCoordinate;
  /** Spin state (from quantum layer) */
  readonly spin: SpinState;
  /** Wavefunction amplitude |ψ| */
  readonly amplitude: number;
  /** Wavefunction phase arg(ψ) */
  readonly phase: Phase;
  /** Compositional level */
  readonly level: CompositionalLevel;
  /** Source of this basis state */
  readonly source: 'MASS_POINT' | 'QUERY_TEXT' | 'SECTOR' | 'SYNTHETIC';
  /** Distance from wavefunction origin */
  readonly distanceFromOrigin: number;
  /** Weight for QGT calculations */
  readonly weight: number;
}

// =============================================================================
// WAVEFUNCTION SNAPSHOT
// =============================================================================

/**
 * WavefunctionSnapshot represents the local semantic wavefunction at a moment in time.
 * 
 * This is not a full Hilbert space representation — it's a practical approximation
 * that captures the relevant basis states for quantum geometric calculations.
 */
export interface WavefunctionSnapshot {
  /** Origin point (Adam's current position) */
  readonly origin: ManifoldCoordinate;
  /** Tick when snapshot was taken */
  readonly tick: GlobalTick;
  /** Local basis states */
  readonly basis: readonly LocalBasisState[];
  /** Total amplitude (normalization check) */
  readonly totalAmplitude: number;
  /** Effective spin of the superposition */
  readonly effectiveSpin: SpinState;
  /** Active query text (if any) */
  readonly queryText?: string;
}

// =============================================================================
// WAVEFUNCTION CONFIG
// =============================================================================

export interface WavefunctionConfig {
  /** Sampling radius around Adam */
  readonly radius: number;
  /** Maximum number of basis states */
  readonly maxBasisStates: number;
  /** Minimum amplitude to include */
  readonly minAmplitude: number;
  /** Whether to include query text as basis states */
  readonly includeQueryText: boolean;
  /** Codon window size for query text */
  readonly codonWindowSize: number;
}

export const DEFAULT_WAVEFUNCTION_CONFIG: WavefunctionConfig = {
  radius: 0.5,
  maxBasisStates: 50,
  minAmplitude: 0.01,
  includeQueryText: true,
  codonWindowSize: 3,
} as const;

// =============================================================================
// WAVEFUNCTION BUILDER
// =============================================================================

export class WavefunctionBuilder {
  private readonly config: WavefunctionConfig;
  
  constructor(config: Partial<WavefunctionConfig> = {}) {
    this.config = { ...DEFAULT_WAVEFUNCTION_CONFIG, ...config };
  }
  
  /**
   * Build a local wavefunction snapshot around a position.
   * 
   * Sources of basis states:
   * 1. Nearby mass points from the density field
   * 2. Letters/codons from the active query text
   * 3. Babel sector anchors
   */
  buildLocalWavefunction(
    origin: ManifoldCoordinate,
    tick: GlobalTick,
    densityField: DensityField,
    queryText?: string,
    spinMemory?: Map<string, SpinState>
  ): WavefunctionSnapshot {
    const basis: LocalBasisState[] = [];
    
    // 1. Add basis states from nearby mass points
    const neighbors = densityField.getMassPointsInRadius(origin, this.config.radius);
    
    for (const mp of neighbors) {
      const state = this.massPointToBasisState(mp, origin, spinMemory);
      if (state.amplitude >= this.config.minAmplitude) {
        basis.push(state);
      }
    }
    
    // 2. Add basis states from query text (if enabled)
    if (this.config.includeQueryText && queryText && queryText.length > 0) {
      const queryStates = this.queryTextToBasisStates(queryText, origin, spinMemory);
      basis.push(...queryStates);
    }
    
    // 3. Sort by weight and truncate to max
    basis.sort((a, b) => b.weight - a.weight);
    const truncatedBasis = basis.slice(0, this.config.maxBasisStates);
    
    // 4. Compute totals
    const totalAmplitude = truncatedBasis.reduce((sum, s) => sum + s.amplitude, 0);
    const effectiveSpin = this.computeEffectiveSpin(truncatedBasis);
    
    return {
      origin,
      tick,
      basis: truncatedBasis,
      totalAmplitude,
      effectiveSpin,
      queryText,
    };
  }
  
  /**
   * Convert a mass point to a local basis state.
   */
  private massPointToBasisState(
    mp: MassPoint,
    origin: ManifoldCoordinate,
    spinMemory?: Map<string, SpinState>
  ): LocalBasisState {
    const distance = euclideanDistance3D(origin, mp.position);
    
    // Amplitude decays with distance (Gaussian)
    const sigma = this.config.radius / 2;
    const amplitude = mp.mass * Math.exp(-distance * distance / (2 * sigma * sigma));
    
    // Get spin from memory or create fresh
    const id = mp.id ?? `masspoint_${mp.position.u.toFixed(3)}_${mp.position.v.toFixed(3)}`;
    const memorySpin = spinMemory?.get(id);
    const spin = memorySpin ?? this.defaultSpinForSource(mp.source ?? 'VISIT');
    
    // Phase depends on distance and position
    const phase = this.computePositionalPhase(mp.position, origin);
    
    // Determine level from source
    const level = this.sourceToLevel(mp.source ?? 'VISIT');
    
    // Weight combines amplitude and spin magnitude
    const weight = amplitude * (1 + spin.magnitude);
    
    return {
      id,
      center: mp.position,
      spin,
      amplitude,
      phase,
      level,
      source: mp.source === 'SECTOR' ? 'SECTOR' : 'MASS_POINT',
      distanceFromOrigin: distance,
      weight,
    };
  }
  
  /**
   * Convert query text to basis states (letters and codons).
   */
  private queryTextToBasisStates(
    text: string,
    origin: ManifoldCoordinate,
    spinMemory?: Map<string, SpinState>
  ): LocalBasisState[] {
    const states: LocalBasisState[] = [];
    const windowSize = this.config.codonWindowSize;
    
    // Create basis states for each codon-sized window
    for (let i = 0; i <= text.length - windowSize; i++) {
      const window = text.slice(i, i + windowSize);
      const id = `query_codon_${i}_${window}`;
      
      // Position: spread around origin based on position in text
      const normalizedPos = text.length > 1 ? (2 * i / (text.length - 1)) - 1 : 0;
      const offset = normalizedPos * this.config.radius * 0.3;
      const center: ManifoldCoordinate = {
        u: origin.u + offset,
        v: origin.v,
        w: origin.w,
      };
      
      // Spin from letter-quantum system or memory
      const memorySpin = spinMemory?.get(id);
      const spin = memorySpin ?? computeStringSpin(window);
      
      // Amplitude based on position (center of text is stronger)
      const positionWeight = 1 - Math.abs(normalizedPos) * 0.3;
      const amplitude = positionWeight * 0.5;
      
      // Phase from spin and position
      const phase = createPhase(spin.phase + i * 0.1);
      
      const distance = euclideanDistance3D(origin, center);
      
      states.push({
        id,
        center,
        spin,
        amplitude,
        phase,
        level: getCompositionalLevel(window),
        source: 'QUERY_TEXT',
        distanceFromOrigin: distance,
        weight: amplitude * (1 + spin.magnitude),
      });
    }
    
    // Also add individual letters for fine-grained structure
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char.trim().length === 0) continue; // Skip whitespace
      
      const id = `query_letter_${i}_${char}`;
      const memorySpin = spinMemory?.get(id);
      const spin = memorySpin ?? getLetterSpin(char);
      
      const normalizedPos = text.length > 1 ? (2 * i / (text.length - 1)) - 1 : 0;
      const offset = normalizedPos * this.config.radius * 0.2;
      const center: ManifoldCoordinate = {
        u: origin.u + offset * 0.5,
        v: origin.v + offset * 0.3,
        w: origin.w,
      };
      
      const distance = euclideanDistance3D(origin, center);
      const positionWeight = 1 - Math.abs(normalizedPos) * 0.2;
      const amplitude = positionWeight * 0.2;
      
      states.push({
        id,
        center,
        spin,
        amplitude,
        phase: spin.phase,
        level: 'LETTER',
        source: 'QUERY_TEXT',
        distanceFromOrigin: distance,
        weight: amplitude * (1 + spin.magnitude),
      });
    }
    
    return states;
  }
  
  /**
   * Compute positional phase based on geometry.
   */
  private computePositionalPhase(
    position: ManifoldCoordinate,
    origin: ManifoldCoordinate
  ): Phase {
    // Phase from direction (azimuthal angle in u-v plane)
    const du = position.u - origin.u;
    const dv = position.v - origin.v;
    const angle = Math.atan2(dv, du);
    return createPhase(angle);
  }
  
  /**
   * Get default spin for a mass point source type.
   */
  private defaultSpinForSource(source: string): SpinState {
    switch (source) {
      case 'SECTOR':
        // Sectors have higher spin (more organized)
        return createSpinState(1.5, 0, { x: 0, y: 0, z: 1 });
      case 'PROTEIN':
        return createSpinState(2.0, 0, { x: 0, y: 0, z: 1 });
      case 'QUERY':
        return createSpinState(1.0, 0, { x: 1, y: 0, z: 0 });
      case 'LETTER':
        return createSpinState(0.5, 0, { x: 0, y: 1, z: 0 });
      default:
        return createSpinState(0.5, 0, { x: 0, y: 0, z: 1 });
    }
  }
  
  /**
   * Map mass point source to compositional level.
   */
  private sourceToLevel(source: string): CompositionalLevel {
    switch (source) {
      case 'SECTOR':
        return 'CONCEPT';
      case 'PROTEIN':
        return 'PROTEIN';
      case 'LETTER':
        return 'LETTER';
      default:
        return 'GENE'; // Default assumption
    }
  }
  
  /**
   * Compute the effective spin of the entire wavefunction.
   */
  private computeEffectiveSpin(basis: LocalBasisState[]): SpinState {
    if (basis.length === 0) {
      return createSpinState(0, 0, { x: 0, y: 0, z: 1 });
    }
    
    let totalMag = 0;
    let totalPhase = 0;
    let polX = 0, polY = 0, polZ = 0;
    let totalWeight = 0;
    
    for (const state of basis) {
      const weight = state.amplitude * state.spin.magnitude;
      totalMag += state.spin.magnitude * state.amplitude;
      totalPhase += state.phase * state.amplitude;
      polX += state.spin.polarization.x * weight;
      polY += state.spin.polarization.y * weight;
      polZ += state.spin.polarization.z * weight;
      totalWeight += weight;
    }
    
    if (totalWeight < 1e-10) {
      return createSpinState(0, 0, { x: 0, y: 0, z: 1 });
    }
    
    const polMag = Math.sqrt(polX * polX + polY * polY + polZ * polZ);
    const normalizedPol: Vector3D = polMag > 1e-10
      ? { x: polX / polMag, y: polY / polMag, z: polZ / polMag }
      : { x: 0, y: 0, z: 1 };
    
    return createSpinState(totalMag, totalPhase, normalizedPol);
  }
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

export function createWavefunctionBuilder(
  config?: Partial<WavefunctionConfig>
): WavefunctionBuilder {
  return new WavefunctionBuilder(config);
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Find the dominant basis state (highest weight).
 */
export function getDominantState(wf: WavefunctionSnapshot): LocalBasisState | undefined {
  if (wf.basis.length === 0) return undefined;
  return wf.basis.reduce((a, b) => a.weight > b.weight ? a : b);
}

/**
 * Filter basis states by compositional level.
 */
export function filterByLevel(
  wf: WavefunctionSnapshot,
  level: CompositionalLevel
): LocalBasisState[] {
  return wf.basis.filter(s => s.level === level);
}

/**
 * Compute overlap between two wavefunctions (inner product approximation).
 */
export function wavefunctionOverlap(
  wf1: WavefunctionSnapshot,
  wf2: WavefunctionSnapshot
): number {
  let overlap = 0;
  
  for (const s1 of wf1.basis) {
    for (const s2 of wf2.basis) {
      if (s1.id === s2.id) {
        // Same basis state: amplitude product × phase cosine
        const phaseDiff = s1.phase - s2.phase;
        overlap += s1.amplitude * s2.amplitude * Math.cos(phaseDiff);
      }
    }
  }
  
  // Normalize by total amplitudes
  const norm = Math.sqrt(wf1.totalAmplitude * wf2.totalAmplitude);
  return norm > 1e-10 ? overlap / norm : 0;
}
