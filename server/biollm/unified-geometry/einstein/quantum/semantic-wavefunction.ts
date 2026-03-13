/**
 * SEMANTIC WAVEFUNCTION — Local Basis States in the Manifold
 * 
 * A semantic wavefunction is a superposition of basis states localized
 * around Adam's current position.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from '../spatial-types';
import { euclideanDistance3D } from '../density-field';
import type { DensityField, MassPoint } from '../density-field';
import type { SpinState, Phase, CompositionalLevel } from './quantum-types';
import { createPhase, createSpinState } from './quantum-types';
import { 
  getLetterSpin, 
  computeStringSpin, 
  getCompositionalLevel,
} from './letter-quantum';

export interface LocalBasisState {
  readonly id: string;
  readonly center: ManifoldCoordinate;
  readonly spin: SpinState;
  readonly amplitude: number;
  readonly phase: Phase;
  readonly level: CompositionalLevel;
  readonly source: 'MASS_POINT' | 'QUERY_TEXT' | 'SECTOR' | 'SYNTHETIC';
  readonly distanceFromOrigin: number;
  readonly weight: number;
}

export interface WavefunctionSnapshot {
  readonly origin: ManifoldCoordinate;
  readonly tick: GlobalTick;
  readonly basis: readonly LocalBasisState[];
  readonly totalAmplitude: number;
  readonly effectiveSpin: SpinState;
  readonly queryText?: string;
}

export interface WavefunctionConfig {
  readonly radius: number;
  readonly maxBasisStates: number;
  readonly minAmplitude: number;
  readonly includeQueryText: boolean;
  readonly codonWindowSize: number;
}

export const DEFAULT_WAVEFUNCTION_CONFIG: WavefunctionConfig = {
  radius: 0.5,
  maxBasisStates: 50,
  minAmplitude: 0.01,
  includeQueryText: true,
  codonWindowSize: 3,
} as const;

export class WavefunctionBuilder {
  private readonly config: WavefunctionConfig;
  
  constructor(config: Partial<WavefunctionConfig> = {}) {
    this.config = { ...DEFAULT_WAVEFUNCTION_CONFIG, ...config };
  }
  
  buildLocalWavefunction(
    origin: ManifoldCoordinate,
    tick: GlobalTick,
    densityField: DensityField,
    queryText?: string,
    spinMemory?: Map<string, SpinState>
  ): WavefunctionSnapshot {
    const basis: LocalBasisState[] = [];
    
    const neighbors = densityField.getMassPointsInRadius(origin, this.config.radius);
    
    for (const mp of neighbors) {
      const state = this.massPointToBasisState(mp, origin, spinMemory);
      if (state.amplitude >= this.config.minAmplitude) {
        basis.push(state);
      }
    }
    
    if (this.config.includeQueryText && queryText && queryText.length > 0) {
      const queryStates = this.queryTextToBasisStates(queryText, origin, spinMemory);
      basis.push(...queryStates);
    }
    
    basis.sort((a, b) => b.weight - a.weight);
    const truncatedBasis = basis.slice(0, this.config.maxBasisStates);
    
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
  
  private massPointToBasisState(
    mp: MassPoint,
    origin: ManifoldCoordinate,
    spinMemory?: Map<string, SpinState>
  ): LocalBasisState {
    const distance = euclideanDistance3D(origin, mp.position);
    
    const sigma = this.config.radius / 2;
    const amplitude = mp.mass * Math.exp(-distance * distance / (2 * sigma * sigma));
    
    const id = mp.id ?? `masspoint_${mp.position.u.toFixed(3)}_${mp.position.v.toFixed(3)}`;
    const memorySpin = spinMemory?.get(id);
    const spin = memorySpin ?? this.defaultSpinForSource(mp.source ?? 'VISIT');
    
    const phase = this.computePositionalPhase(mp.position, origin);
    const level = this.sourceToLevel(mp.source ?? 'VISIT');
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
  
  private queryTextToBasisStates(
    text: string,
    origin: ManifoldCoordinate,
    spinMemory?: Map<string, SpinState>
  ): LocalBasisState[] {
    const states: LocalBasisState[] = [];
    const windowSize = this.config.codonWindowSize;
    
    for (let i = 0; i <= text.length - windowSize; i++) {
      const window = text.slice(i, i + windowSize);
      const id = `query_codon_${i}_${window}`;
      
      const normalizedPos = text.length > 1 ? (2 * i / (text.length - 1)) - 1 : 0;
      const offset = normalizedPos * this.config.radius * 0.3;
      const center: ManifoldCoordinate = {
        u: origin.u + offset,
        v: origin.v,
        w: origin.w,
      };
      
      const memorySpin = spinMemory?.get(id);
      const spin = memorySpin ?? computeStringSpin(window);
      
      const positionWeight = 1 - Math.abs(normalizedPos) * 0.3;
      const amplitude = positionWeight * 0.5;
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
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char.trim().length === 0) continue;
      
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
  
  private computePositionalPhase(
    position: ManifoldCoordinate,
    origin: ManifoldCoordinate
  ): Phase {
    const du = position.u - origin.u;
    const dv = position.v - origin.v;
    const angle = Math.atan2(dv, du);
    return createPhase(angle);
  }
  
  private defaultSpinForSource(source: string): SpinState {
    switch (source) {
      case 'SECTOR':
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
  
  private sourceToLevel(source: string): CompositionalLevel {
    switch (source) {
      case 'SECTOR':
        return 'CONCEPT';
      case 'PROTEIN':
        return 'PROTEIN';
      case 'LETTER':
        return 'LETTER';
      default:
        return 'GENE';
    }
  }
  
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

export function createWavefunctionBuilder(
  config?: Partial<WavefunctionConfig>
): WavefunctionBuilder {
  return new WavefunctionBuilder(config);
}

export function getDominantState(wf: WavefunctionSnapshot): LocalBasisState | undefined {
  return wf.basis[0];
}

export function filterByLevel(wf: WavefunctionSnapshot, level: CompositionalLevel): LocalBasisState[] {
  return wf.basis.filter(s => s.level === level);
}

export function wavefunctionOverlap(a: WavefunctionSnapshot, b: WavefunctionSnapshot): number {
  let overlap = 0;
  for (const stateA of a.basis) {
    for (const stateB of b.basis) {
      if (stateA.id === stateB.id) {
        overlap += stateA.amplitude * stateB.amplitude;
      }
    }
  }
  return overlap / Math.max(a.totalAmplitude * b.totalAmplitude, 1e-10);
}
