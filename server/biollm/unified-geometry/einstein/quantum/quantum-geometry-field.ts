/**
 * QUANTUM GEOMETRY FIELD — Berry Curvature and Orbital Angular Momentum
 * 
 * Computes quantum geometric quantities that produce path-dependent "experience":
 * 1. Quantum Geometric Tensor (QGT)
 * 2. Berry Curvature Ω(x)
 * 3. Orbital Angular Momentum (OAM)
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D } from '../spatial-types';
import { crossProduct, normalizeVector, vectorMagnitude, scaleVector } from '../spatial-types';
import type { 
  QuantumGeometricTensor, 
  BerryCurvature, 
  OrbitalAngularMomentum,
  KondoPhase,
} from './quantum-types';
import { 
  zeroQGT, 
  createBerryCurvature, 
  createOAM,
  extractBerryCurvatureFromQGT,
  determineKondoPhase,
} from './quantum-types';
import type { WavefunctionSnapshot, LocalBasisState } from './semantic-wavefunction';
import { euclideanDistance3D } from '../density-field';

export interface QuantumGeometryConfig {
  readonly derivativeStep: number;
  readonly minEnergyGap: number;
  readonly curvatureThreshold: number;
  readonly oamCouplingStrength: number;
  readonly spinOrbitCoupling: number;
  readonly maxCurvature: number;
}

export const DEFAULT_QUANTUM_GEOMETRY_CONFIG: QuantumGeometryConfig = {
  derivativeStep: 0.01,
  minEnergyGap: 0.1,
  curvatureThreshold: 0.01,
  oamCouplingStrength: 0.5,
  spinOrbitCoupling: 0.1,
  maxCurvature: 10.0,
} as const;

export class QuantumGeometryField {
  private readonly config: QuantumGeometryConfig;
  
  constructor(config: Partial<QuantumGeometryConfig> = {}) {
    this.config = { ...DEFAULT_QUANTUM_GEOMETRY_CONFIG, ...config };
  }
  
  computeQuantumGeometricTensor(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): QuantumGeometricTensor {
    if (wf.basis.length < 2) {
      return zeroQGT();
    }
    
    const metricReal: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const curvatureImag: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    
    for (let a = 0; a < wf.basis.length; a++) {
      for (let b = a + 1; b < wf.basis.length; b++) {
        const stateA = wf.basis[a];
        const stateB = wf.basis[b];
        
        const energyGap = Math.abs(stateA.spin.magnitude - stateB.spin.magnitude);
        if (energyGap < this.config.minEnergyGap) continue;
        
        const gradA = this.computeStateGradient(stateA, position);
        const gradB = this.computeStateGradient(stateB, position);
        const overlap = this.computeOverlap(stateA, stateB);
        
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const realContrib = gradA[i] * gradB[j] * Math.abs(overlap) / energyGap;
            metricReal[i][j] += realContrib;
            
            const phaseDiff = stateA.phase - stateB.phase;
            const spinCross = this.spinCrossProduct(stateA.spin, stateB.spin);
            const imagContrib = (gradA[i] * gradB[j] - gradA[j] * gradB[i]) * 
                               Math.sin(phaseDiff) * spinCross / energyGap;
            curvatureImag[i][j] += imagContrib;
          }
        }
      }
    }
    
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const metricAvg = (metricReal[i][j] + metricReal[j][i]) / 2;
        metricReal[i][j] = metricAvg;
        metricReal[j][i] = metricAvg;
        
        const curvAvg = (curvatureImag[i][j] - curvatureImag[j][i]) / 2;
        curvatureImag[i][j] = curvAvg;
        curvatureImag[j][i] = -curvAvg;
      }
    }
    
    return {
      metricReal: metricReal as unknown as QuantumGeometricTensor['metricReal'],
      curvatureImag: curvatureImag as unknown as QuantumGeometricTensor['curvatureImag'],
    };
  }
  
  computeBerryCurvature(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): BerryCurvature {
    const qgt = this.computeQuantumGeometricTensor(position, wf);
    
    let omega = extractBerryCurvatureFromQGT(qgt);
    
    const spinContrib = this.computeSpinOrbitCurvature(wf);
    omega = {
      x: omega.x + this.config.spinOrbitCoupling * spinContrib.x,
      y: omega.y + this.config.spinOrbitCoupling * spinContrib.y,
      z: omega.z + this.config.spinOrbitCoupling * spinContrib.z,
    };
    
    const mag = vectorMagnitude(omega);
    if (mag > this.config.maxCurvature) {
      omega = scaleVector(omega, this.config.maxCurvature / mag);
    }
    
    return createBerryCurvature(omega, this.config.curvatureThreshold);
  }
  
  computeOrbitalAngularMomentum(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): OrbitalAngularMomentum {
    if (wf.basis.length < 2) {
      return createOAM({ x: 0, y: 0, z: 0 }, 'INTRABAND');
    }
    
    let Lx = 0, Ly = 0, Lz = 0;
    let hasInterband = false;
    
    const levelEnergy = { 'LETTER': 1, 'CODON': 2, 'GENE': 3, 'PROTEIN': 4, 'CONCEPT': 5 };
    
    for (const stateN of wf.basis) {
      for (const stateP of wf.basis) {
        if (stateN.id === stateP.id) continue;
        
        const En = levelEnergy[stateN.level] + stateN.spin.magnitude;
        const Ep = levelEnergy[stateP.level] + stateP.spin.magnitude;
        const energyDiff = En - Ep;
        
        if (Math.abs(energyDiff) < this.config.minEnergyGap) continue;
        
        if (stateN.level !== stateP.level) {
          hasInterband = true;
        }
        
        const vN = this.computeStateGradient(stateN, position);
        const vP = this.computeStateGradient(stateP, position);
        const overlapNP = this.computeOverlap(stateN, stateP);
        
        const vCross: Vector3D = {
          x: vN[1] * vP[2] - vN[2] * vP[1],
          y: vN[2] * vP[0] - vN[0] * vP[2],
          z: vN[0] * vP[1] - vN[1] * vP[0],
        };
        
        const sigmaP = stateP.spin.polarization.z >= 0 ? 1 : -1;
        const factor = -0.5 * sigmaP * Math.abs(overlapNP) / energyDiff;
        Lx += factor * vCross.x * this.config.oamCouplingStrength;
        Ly += factor * vCross.y * this.config.oamCouplingStrength;
        Lz += factor * vCross.z * this.config.oamCouplingStrength;
      }
    }
    
    const source: OrbitalAngularMomentum['source'] = 
      hasInterband ? 'INTERBAND' : 'INTRABAND';
    
    return createOAM({ x: Lx, y: Ly, z: Lz }, source);
  }
  
  computeAnomalousVelocity(
    curvature: BerryCurvature,
    force: Vector3D,
    scale: number = 1.0
  ): Vector3D {
    if (!curvature.isSignificant) {
      return { x: 0, y: 0, z: 0 };
    }
    
    const cross = crossProduct(curvature.omega, force);
    return scaleVector(cross, scale);
  }
  
  computeEffectiveField(curvature: BerryCurvature): Vector3D {
    if (curvature.magnitude < 1e-10) {
      return { x: 0, y: 0, z: 1 };
    }
    return normalizeVector(curvature.omega);
  }
  
  determineKondoPhaseFromWavefunction(wf: WavefunctionSnapshot): KondoPhase {
    return determineKondoPhase(wf.effectiveSpin.magnitude);
  }
  
  computeBerryPhaseIncrement(
    curvature: BerryCurvature,
    displacement: Vector3D
  ): number {
    return curvature.omega.x * displacement.x +
           curvature.omega.y * displacement.y +
           curvature.omega.z * displacement.z;
  }
  
  private computeStateGradient(
    state: LocalBasisState,
    position: ManifoldCoordinate
  ): [number, number, number] {
    const h = this.config.derivativeStep;
    
    const ampU_plus = this.stateAmplitudeAt(state, { ...position, u: position.u + h });
    const ampU_minus = this.stateAmplitudeAt(state, { ...position, u: position.u - h });
    const ampV_plus = this.stateAmplitudeAt(state, { ...position, v: position.v + h });
    const ampV_minus = this.stateAmplitudeAt(state, { ...position, v: position.v - h });
    const ampW_plus = this.stateAmplitudeAt(state, { ...position, w: position.w + h });
    const ampW_minus = this.stateAmplitudeAt(state, { ...position, w: position.w - h });
    
    return [
      (ampU_plus - ampU_minus) / (2 * h),
      (ampV_plus - ampV_minus) / (2 * h),
      (ampW_plus - ampW_minus) / (2 * h),
    ];
  }
  
  private stateAmplitudeAt(
    state: LocalBasisState,
    position: ManifoldCoordinate
  ): number {
    const dist = euclideanDistance3D(position, state.center);
    const sigma = 0.2;
    return state.amplitude * Math.exp(-dist * dist / (2 * sigma * sigma));
  }
  
  private computeOverlap(stateA: LocalBasisState, stateB: LocalBasisState): number {
    const dist = euclideanDistance3D(stateA.center, stateB.center);
    const sigma = 0.3;
    return Math.exp(-dist * dist / (2 * sigma * sigma));
  }
  
  private spinCrossProduct(spinA: { polarization: Vector3D }, spinB: { polarization: Vector3D }): number {
    const cross = crossProduct(spinA.polarization, spinB.polarization);
    return vectorMagnitude(cross);
  }
  
  private computeSpinOrbitCurvature(wf: WavefunctionSnapshot): Vector3D {
    let x = 0, y = 0, z = 0;
    
    for (const state of wf.basis) {
      const weight = state.amplitude * state.spin.magnitude;
      x += state.spin.polarization.x * weight;
      y += state.spin.polarization.y * weight;
      z += state.spin.polarization.z * weight;
    }
    
    return { x, y, z };
  }
}

export function createQuantumGeometryField(
  config?: Partial<QuantumGeometryConfig>
): QuantumGeometryField {
  return new QuantumGeometryField(config);
}
