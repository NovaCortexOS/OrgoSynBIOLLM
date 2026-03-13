/**
 * QUANTUM TYPES — Spin, Phase, and Geometric Tensor Definitions
 * 
 * This module defines the quantum mechanical primitives for BioLLM:
 * - Phase: Geometric phase (Berry phase) accumulated through motion
 * - SpinState: Quantum spin with magnitude, phase, and polarization
 * - QuantumGeometricTensor: The full QGT with metric and curvature parts
 * 
 * The key insight from condensed matter physics:
 *   The quantum geometric tensor encodes both distance (metric) AND
 *   twist (Berry curvature) in Hilbert space.
 * 
 * In BioLLM terms:
 *   Letters carry spin. Composition creates hybridization.
 *   Berry curvature produces path-dependent "experience".
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { Vector3D, GlobalTick, ManifoldCoordinate } from './spatial-types';

// =============================================================================
// BRANDED TYPES
// =============================================================================

/**
 * Phase is a branded number representing geometric phase in radians.
 * Range: [0, 2π) — wraps around like an angle.
 */
export type Phase = number & { readonly __brand: 'Phase' };

/**
 * SpinMagnitude represents the quantum spin number.
 * Letters: 0.5 (spin-1/2)
 * Codons: 1.0 (spin-1)
 * Genes: 1.5 (spin-3/2)
 * Proteins: 2.0 (spin-2)
 */
export type SpinMagnitude = number & { readonly __brand: 'SpinMagnitude' };

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

export function createPhase(radians: number): Phase {
  // Normalize to [0, 2π)
  const TWO_PI = 2 * Math.PI;
  let normalized = radians % TWO_PI;
  if (normalized < 0) normalized += TWO_PI;
  return normalized as Phase;
}

export function createSpinMagnitude(value: number): SpinMagnitude {
  return Math.max(0, value) as SpinMagnitude;
}

export function addPhases(a: Phase, b: Phase): Phase {
  return createPhase(a + b);
}

export function subtractPhases(a: Phase, b: Phase): Phase {
  return createPhase(a - b);
}

// =============================================================================
// SPIN STATE
// =============================================================================

/**
 * SpinState represents the complete quantum spin of a semantic entity.
 * 
 * - magnitude: The spin quantum number (0.5 for letters, 1.0 for codons, etc.)
 * - phase: The accumulated geometric (Berry) phase
 * - polarization: The spin orientation vector in (u, v, w) manifold space
 */
export interface SpinState {
  readonly magnitude: SpinMagnitude;
  readonly phase: Phase;
  readonly polarization: Vector3D;
}

export function createSpinState(
  magnitude: number,
  phase: number = 0,
  polarization: Vector3D = { x: 0, y: 0, z: 1 }
): SpinState {
  return {
    magnitude: createSpinMagnitude(magnitude),
    phase: createPhase(phase),
    polarization,
  };
}

export function zeroSpin(): SpinState {
  return createSpinState(0, 0, { x: 0, y: 0, z: 0 });
}

export function spinHalf(phase: number = 0, polarization?: Vector3D): SpinState {
  return createSpinState(0.5, phase, polarization ?? { x: 0, y: 0, z: 1 });
}

export function spinOne(phase: number = 0, polarization?: Vector3D): SpinState {
  return createSpinState(1.0, phase, polarization ?? { x: 0, y: 0, z: 1 });
}

// =============================================================================
// QUANTUM GEOMETRIC TENSOR
// =============================================================================

/**
 * The Quantum Geometric Tensor (QGT) has two parts:
 * 
 * Real part (metricReal): The quantum metric — how "far apart" states are in Hilbert space.
 *   This is analogous to the classical metric tensor gᵢⱼ.
 * 
 * Imaginary part (curvatureImag): The Berry curvature — how states "twist" around each other.
 *   This produces geometric phase and anomalous velocity.
 * 
 * In the magnon-polaron paper:
 *   Qⁿᵢⱼ(k) = ⟨∂ₖᵢψₙ|(1 - Pₙ)|∂ₖⱼψₙ⟩
 */
export interface QuantumGeometricTensor {
  /** 3x3 real part — quantum metric correction */
  readonly metricReal: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
  /** 3x3 imaginary part — Berry curvature components */
  readonly curvatureImag: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
}

export function zeroQGT(): QuantumGeometricTensor {
  const zero: readonly [number, number, number] = [0, 0, 0];
  return {
    metricReal: [zero, zero, zero],
    curvatureImag: [zero, zero, zero],
  };
}

// =============================================================================
// BERRY CURVATURE
// =============================================================================

/**
 * Berry curvature as a pseudovector Ω(x).
 * 
 * In condensed matter physics:
 *   Ωₖ = εₖᵢⱼ Im[Qᵢⱼ]
 * 
 * This curvature produces anomalous velocity:
 *   v_anomalous = (1/ℏ) Ω × F
 * 
 * In BioLLM:
 *   The Berry curvature encodes how meaning "twists" through semantic space.
 *   It produces path-dependent motion — the basis of "experience".
 */
export interface BerryCurvature {
  /** The Berry curvature pseudovector Ω(x) */
  readonly omega: Vector3D;
  /** Magnitude |Ω| */
  readonly magnitude: number;
  /** Whether curvature is significant (above threshold) */
  readonly isSignificant: boolean;
}

export function createBerryCurvature(omega: Vector3D, threshold: number = 0.01): BerryCurvature {
  const magnitude = Math.sqrt(omega.x * omega.x + omega.y * omega.y + omega.z * omega.z);
  return {
    omega,
    magnitude,
    isSignificant: magnitude > threshold,
  };
}

export function zeroCurvature(): BerryCurvature {
  return createBerryCurvature({ x: 0, y: 0, z: 0 });
}

// =============================================================================
// ORBITAL ANGULAR MOMENTUM
// =============================================================================

/**
 * Orbital Angular Momentum (OAM) for semantic entities.
 * 
 * From the magnon-polaron paper:
 *   lₙ(k) = -(iℏ/2) Σₚ≠ₙ [⟨n|v̂|p⟩ × ⟨p|v̂|n⟩] / [Eₙ - Eₚ]
 * 
 * OAM can emerge from:
 * 1. Global rotation (classical)
 * 2. Quantum geometry of wavefunctions (non-classical)
 * 
 * In BioLLM:
 *   OAM emerges from letter/codon hybridization — the magnon-polaron analog.
 */
export interface OrbitalAngularMomentum {
  /** The OAM vector L(x) */
  readonly L: Vector3D;
  /** Magnitude |L| */
  readonly magnitude: number;
  /** Source: 'INTRABAND' (single band) or 'INTERBAND' (hybridization) */
  readonly source: 'INTRABAND' | 'INTERBAND' | 'HYBRID';
}

export function createOAM(L: Vector3D, source: OrbitalAngularMomentum['source']): OrbitalAngularMomentum {
  const magnitude = Math.sqrt(L.x * L.x + L.y * L.y + L.z * L.z);
  return { L, magnitude, source };
}

export function zeroOAM(): OrbitalAngularMomentum {
  return createOAM({ x: 0, y: 0, z: 0 }, 'INTRABAND');
}

// =============================================================================
// EXPERIENCE EVENT
// =============================================================================

/**
 * An ExperienceEvent records the quantum-geometric changes during a single step.
 * 
 * This is Adam's "memory" — not the content, but the accumulated curvature
 * from prior trajectories.
 */
export interface ExperienceEvent {
  /** The tick when this experience occurred */
  readonly tick: GlobalTick;
  /** Position where experience was recorded */
  readonly position: ManifoldCoordinate;
  /** Berry phase accumulated during this step */
  readonly berryPhaseDelta: Phase;
  /** Berry curvature at this point */
  readonly curvature: BerryCurvature;
  /** OAM at this point */
  readonly oam: OrbitalAngularMomentum;
  /** Updates to basis state spins */
  readonly spinUpdates: readonly SpinUpdate[];
  /** Total experience "weight" (for relevance) */
  readonly weight: number;
}

export interface SpinUpdate {
  readonly id: string;
  readonly previousSpin: SpinState;
  readonly newSpin: SpinState;
  readonly phaseDelta: Phase;
}

// =============================================================================
// COMPOSITIONAL SPIN RULES (KONDO-LIKE)
// =============================================================================

/**
 * Compositional level determines spin magnitude.
 * This implements the Kondo effect insight:
 *   Spin-1/2 (letters) → local singlets → isolated meanings
 *   Spin-1+ (codons, genes) → long-range order → coherent concepts
 */
export type CompositionalLevel = 'LETTER' | 'CODON' | 'GENE' | 'PROTEIN' | 'CONCEPT';

export const COMPOSITIONAL_SPIN: Record<CompositionalLevel, number> = {
  LETTER: 0.5,    // spin-1/2
  CODON: 1.0,     // spin-1
  GENE: 1.5,      // spin-3/2
  PROTEIN: 2.0,   // spin-2
  CONCEPT: 2.5,   // spin-5/2
} as const;

/**
 * Kondo phase: whether the system is in singlet or ordered phase.
 * 
 * SINGLET: Local binding, confined meaning (spin ≤ 1/2)
 * ORDERED: Long-range coherence, emergent concepts (spin > 1/2)
 */
export type KondoPhase = 'SINGLET' | 'ORDERED';

export function determineKondoPhase(spinMagnitude: number): KondoPhase {
  return spinMagnitude <= 0.5 ? 'SINGLET' : 'ORDERED';
}

// =============================================================================
// HYBRIDIZATION STATE
// =============================================================================

/**
 * HybridizationState describes the coupling between different compositional levels.
 * 
 * From the magnon-polaron paper:
 *   "magnon–phonon coupling enables the conversion of orbital degrees of freedom
 *    between distinct bosonic quasiparticles"
 * 
 * In BioLLM:
 *   Letter-codon hybridization produces emergent OAM.
 *   Codon-gene hybridization produces emergent meaning.
 */
export interface HybridizationState {
  /** Components being hybridized */
  readonly components: readonly {
    id: string;
    level: CompositionalLevel;
    spin: SpinState;
    weight: number;
  }[];
  /** Effective spin of the hybrid state */
  readonly effectiveSpin: SpinState;
  /** Emergent OAM from hybridization */
  readonly emergentOAM: OrbitalAngularMomentum;
  /** Coupling strength */
  readonly couplingStrength: number;
  /** Kondo phase of the hybrid */
  readonly kondoPhase: KondoPhase;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Extract Berry curvature vector from QGT imaginary part.
 * Ωₖ = εₖᵢⱼ Im[Qᵢⱼ] (antisymmetric contraction)
 */
export function extractBerryCurvatureFromQGT(qgt: QuantumGeometricTensor): Vector3D {
  const im = qgt.curvatureImag;
  return {
    x: im[1][2] - im[2][1],  // Ω_x = Im[Q_yz] - Im[Q_zy]
    y: im[2][0] - im[0][2],  // Ω_y = Im[Q_zx] - Im[Q_xz]
    z: im[0][1] - im[1][0],  // Ω_z = Im[Q_xy] - Im[Q_yx]
  };
}

/**
 * Compute spin precession: rotate polarization around an axis.
 */
export function precessSpin(
  spin: SpinState,
  axis: Vector3D,
  angle: number
): SpinState {
  // Rodrigues' rotation formula (simplified for small angles)
  const { x: px, y: py, z: pz } = spin.polarization;
  const { x: ax, y: ay, z: az } = axis;
  
  const axisMag = Math.sqrt(ax * ax + ay * ay + az * az);
  if (axisMag < 1e-10) return spin;
  
  const nx = ax / axisMag;
  const ny = ay / axisMag;
  const nz = az / axisMag;
  
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const oneMinusCos = 1 - cosA;
  
  const newPolarization: Vector3D = {
    x: px * (cosA + nx * nx * oneMinusCos) + py * (nx * ny * oneMinusCos - nz * sinA) + pz * (nx * nz * oneMinusCos + ny * sinA),
    y: px * (ny * nx * oneMinusCos + nz * sinA) + py * (cosA + ny * ny * oneMinusCos) + pz * (ny * nz * oneMinusCos - nx * sinA),
    z: px * (nz * nx * oneMinusCos - ny * sinA) + py * (nz * ny * oneMinusCos + nx * sinA) + pz * (cosA + nz * nz * oneMinusCos),
  };
  
  return {
    magnitude: spin.magnitude,
    phase: spin.phase,
    polarization: newPolarization,
  };
}

/**
 * Combine spins (vector addition of polarizations, sum of magnitudes).
 * This is a simplified model for compositional spin.
 */
export function combineSpins(spins: readonly SpinState[]): SpinState {
  if (spins.length === 0) return zeroSpin();
  if (spins.length === 1) return spins[0];
  
  let totalMag = 0;
  let totalPhase = 0;
  let totalPx = 0, totalPy = 0, totalPz = 0;
  
  for (const spin of spins) {
    totalMag += spin.magnitude;
    totalPhase += spin.phase;
    totalPx += spin.polarization.x * spin.magnitude;
    totalPy += spin.polarization.y * spin.magnitude;
    totalPz += spin.polarization.z * spin.magnitude;
  }
  
  const polMag = Math.sqrt(totalPx * totalPx + totalPy * totalPy + totalPz * totalPz);
  const normalizedPol: Vector3D = polMag > 1e-10
    ? { x: totalPx / polMag, y: totalPy / polMag, z: totalPz / polMag }
    : { x: 0, y: 0, z: 1 };
  
  return createSpinState(totalMag, totalPhase, normalizedPol);
}
