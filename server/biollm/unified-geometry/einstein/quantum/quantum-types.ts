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

import type { Vector3D, GlobalTick, ManifoldCoordinate } from '../spatial-types';

export type Phase = number & { readonly __brand: 'Phase' };

export type SpinMagnitude = number & { readonly __brand: 'SpinMagnitude' };

export function createPhase(radians: number): Phase {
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

export interface QuantumGeometricTensor {
  readonly metricReal: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ];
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

export interface BerryCurvature {
  readonly omega: Vector3D;
  readonly magnitude: number;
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

export interface OrbitalAngularMomentum {
  readonly L: Vector3D;
  readonly magnitude: number;
  readonly source: 'INTRABAND' | 'INTERBAND' | 'HYBRID';
}

export function createOAM(L: Vector3D, source: OrbitalAngularMomentum['source']): OrbitalAngularMomentum {
  const magnitude = Math.sqrt(L.x * L.x + L.y * L.y + L.z * L.z);
  return { L, magnitude, source };
}

export function zeroOAM(): OrbitalAngularMomentum {
  return createOAM({ x: 0, y: 0, z: 0 }, 'INTRABAND');
}

export interface ExperienceEvent {
  readonly tick: GlobalTick;
  readonly position: ManifoldCoordinate;
  readonly berryPhaseDelta: Phase;
  readonly curvature: BerryCurvature;
  readonly oam: OrbitalAngularMomentum;
  readonly spinUpdates: readonly SpinUpdate[];
  readonly weight: number;
}

export interface SpinUpdate {
  readonly id: string;
  readonly previousSpin: SpinState;
  readonly newSpin: SpinState;
  readonly phaseDelta: Phase;
}

export type CompositionalLevel = 'LETTER' | 'CODON' | 'GENE' | 'PROTEIN' | 'CONCEPT';

export const COMPOSITIONAL_SPIN: Record<CompositionalLevel, number> = {
  LETTER: 0.5,
  CODON: 1.0,
  GENE: 1.5,
  PROTEIN: 2.0,
  CONCEPT: 2.5,
} as const;

export type KondoPhase = 'SINGLET' | 'ORDERED';

export function determineKondoPhase(spinMagnitude: number): KondoPhase {
  return spinMagnitude <= 0.5 ? 'SINGLET' : 'ORDERED';
}

export interface HybridizationState {
  readonly components: readonly {
    id: string;
    level: CompositionalLevel;
    spin: SpinState;
    weight: number;
  }[];
  readonly effectiveSpin: SpinState;
  readonly emergentOAM: OrbitalAngularMomentum;
  readonly couplingStrength: number;
  readonly kondoPhase: KondoPhase;
}

export function extractBerryCurvatureFromQGT(qgt: QuantumGeometricTensor): Vector3D {
  const im = qgt.curvatureImag;
  return {
    x: im[1][2] - im[2][1],
    y: im[2][0] - im[0][2],
    z: im[0][1] - im[1][0],
  };
}

export function precessSpin(
  spin: SpinState,
  axis: Vector3D,
  angle: number
): SpinState {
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
