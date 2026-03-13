/**
 * QUANTUM GEOMETRY FIELD — Berry Curvature and Orbital Angular Momentum
 * 
 * This module computes the quantum geometric quantities that produce
 * path-dependent "experience" in Adam's motion:
 * 
 * 1. Quantum Geometric Tensor (QGT):
 *    - Real part: quantum metric (distance correction)
 *    - Imaginary part: Berry curvature (geometric phase)
 * 
 * 2. Berry Curvature Ω(x):
 *    - The antisymmetric part of the QGT
 *    - Produces anomalous velocity: v_anom ∝ Ω × F
 * 
 * 3. Orbital Angular Momentum (OAM):
 *    - From magnon-polaron paper: lₙ(k) = -(iℏ/2) Σ...
 *    - Emerges from hybridization between levels
 * 
 * The key insight: Berry curvature guarantees that a wavepacket
 * revisiting the same coordinate will NOT follow the same path twice.
 * This is the basis of "experience" — geometric-phase path dependence.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D } from './spatial-types';
import { crossProduct, normalizeVector, vectorMagnitude, scaleVector } from './spatial-types';
import type { 
  QuantumGeometricTensor, 
  BerryCurvature, 
  OrbitalAngularMomentum,
  SpinState,
  KondoPhase,
} from './quantum-types';
import { 
  zeroQGT, 
  createBerryCurvature, 
  createOAM,
  extractBerryCurvatureFromQGT,
  precessSpin,
  determineKondoPhase,
} from './quantum-types';
import type { WavefunctionSnapshot, LocalBasisState } from './semantic-wavefunction';
import { euclideanDistance3D } from './density-field';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface QuantumGeometryConfig {
  /** Step size for numerical derivatives */
  readonly derivativeStep: number;
  /** Minimum energy gap for interband contributions */
  readonly minEnergyGap: number;
  /** Berry curvature significance threshold */
  readonly curvatureThreshold: number;
  /** OAM coupling strength */
  readonly oamCouplingStrength: number;
  /** Spin-orbit coupling coefficient */
  readonly spinOrbitCoupling: number;
  /** Maximum Berry curvature magnitude (prevents instability) */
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

// =============================================================================
// QUANTUM GEOMETRY FIELD
// =============================================================================

export class QuantumGeometryField {
  private readonly config: QuantumGeometryConfig;
  
  constructor(config: Partial<QuantumGeometryConfig> = {}) {
    this.config = { ...DEFAULT_QUANTUM_GEOMETRY_CONFIG, ...config };
  }
  
  /**
   * Compute the full Quantum Geometric Tensor at a position.
   * 
   * The QGT is:
   *   Qᵢⱼ = ⟨∂ᵢψ|(1 - P)|∂ⱼψ⟩
   * 
   * Where P is the projection onto the current state.
   * 
   * We approximate this using the local basis states:
   * - Real part from amplitude overlaps
   * - Imaginary part from spin/phase circulation
   */
  computeQuantumGeometricTensor(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): QuantumGeometricTensor {
    if (wf.basis.length < 2) {
      return zeroQGT();
    }
    
    // Initialize 3x3 matrices
    const metricReal: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const curvatureImag: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    
    // Compute contributions from pairs of basis states
    for (let a = 0; a < wf.basis.length; a++) {
      for (let b = a + 1; b < wf.basis.length; b++) {
        const stateA = wf.basis[a];
        const stateB = wf.basis[b];
        
        // Energy gap (use spin magnitude as proxy for energy level)
        const energyGap = Math.abs(stateA.spin.magnitude - stateB.spin.magnitude);
        if (energyGap < this.config.minEnergyGap) continue;
        
        // Position gradients (finite differences of overlap)
        const gradA = this.computeStateGradient(stateA, position);
        const gradB = this.computeStateGradient(stateB, position);
        
        // Overlap factor
        const overlap = this.computeOverlap(stateA, stateB);
        
        // Contribution to QGT
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            // Real part: |⟨∂ᵢψₐ|∂ⱼψᵦ⟩|
            const realContrib = gradA[i] * gradB[j] * Math.abs(overlap) / energyGap;
            metricReal[i][j] += realContrib;
            
            // Imaginary part: phase circulation
            const phaseDiff = stateA.phase - stateB.phase;
            const spinCross = this.spinCrossProduct(stateA.spin, stateB.spin);
            const imagContrib = (gradA[i] * gradB[j] - gradA[j] * gradB[i]) * 
                               Math.sin(phaseDiff) * spinCross / energyGap;
            curvatureImag[i][j] += imagContrib;
          }
        }
      }
    }
    
    // Symmetrize metric, antisymmetrize curvature
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        // Metric is symmetric
        const metricAvg = (metricReal[i][j] + metricReal[j][i]) / 2;
        metricReal[i][j] = metricAvg;
        metricReal[j][i] = metricAvg;
        
        // Curvature is antisymmetric
        const curvAvg = (curvatureImag[i][j] - curvatureImag[j][i]) / 2;
        curvatureImag[i][j] = curvAvg;
        curvatureImag[j][i] = -curvAvg;
      }
    }
    
    return {
      metricReal: metricReal as QuantumGeometricTensor['metricReal'],
      curvatureImag: curvatureImag as QuantumGeometricTensor['curvatureImag'],
    };
  }
  
  /**
   * Compute Berry curvature vector Ω(x) from QGT or directly.
   * 
   * Ωₖ = εₖᵢⱼ Im[Qᵢⱼ]
   */
  computeBerryCurvature(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): BerryCurvature {
    const qgt = this.computeQuantumGeometricTensor(position, wf);
    
    // Extract curvature vector from antisymmetric part
    let omega = extractBerryCurvatureFromQGT(qgt);
    
    // Add spin-orbit contribution
    const spinContrib = this.computeSpinOrbitCurvature(wf);
    omega = {
      x: omega.x + this.config.spinOrbitCoupling * spinContrib.x,
      y: omega.y + this.config.spinOrbitCoupling * spinContrib.y,
      z: omega.z + this.config.spinOrbitCoupling * spinContrib.z,
    };
    
    // Clamp magnitude to prevent instability
    const mag = vectorMagnitude(omega);
    if (mag > this.config.maxCurvature) {
      omega = scaleVector(omega, this.config.maxCurvature / mag);
    }
    
    return createBerryCurvature(omega, this.config.curvatureThreshold);
  }
  
  /**
   * Compute Orbital Angular Momentum from the magnon-polaron formula.
   * 
   * lₙ(k) = -(iℏ/2) Σₚ≠ₙ σ³ₚₚ [⟨n|v̂|p⟩ × ⟨p|v̂|n⟩] / [σ³ₙₙEₙ - σ³ₚₚEₚ]
   * 
   * In BioLLM terms:
   * - Energy levels ↔ compositional levels (letter < codon < gene < protein)
   * - Velocity operator ↔ gradient of wavefunction
   * - σ³ ↔ spin sign (+1 for spin-up, -1 for spin-down)
   */
  computeOrbitalAngularMomentum(
    position: ManifoldCoordinate,
    wf: WavefunctionSnapshot
  ): OrbitalAngularMomentum {
    if (wf.basis.length < 2) {
      return createOAM({ x: 0, y: 0, z: 0 }, 'INTRABAND');
    }
    
    let Lx = 0, Ly = 0, Lz = 0;
    let hasInterband = false;
    
    // Sum over pairs (n, p) where p ≠ n
    for (const stateN of wf.basis) {
      for (const stateP of wf.basis) {
        if (stateN.id === stateP.id) continue;
        
        // Energy difference (using spin magnitude + level as proxy)
        const levelEnergy = { 'LETTER': 1, 'CODON': 2, 'GENE': 3, 'PROTEIN': 4, 'CONCEPT': 5 };
        const En = levelEnergy[stateN.level] + stateN.spin.magnitude;
        const Ep = levelEnergy[stateP.level] + stateP.spin.magnitude;
        const energyDiff = En - Ep;
        
        if (Math.abs(energyDiff) < this.config.minEnergyGap) continue;
        
        // Check for interband (different levels)
        if (stateN.level !== stateP.level) {
          hasInterband = true;
        }
        
        // Velocity matrix elements (gradients)
        const vN = this.computeStateGradient(stateN, position);
        const vP = this.computeStateGradient(stateP, position);
        
        // ⟨n|v̂|p⟩ × ⟨p|v̂|n⟩ (cross product of velocity vectors)
        // Simplified: use gradient magnitude weighted by overlap
        const overlapNP = this.computeOverlap(stateN, stateP);
        
        const vCross: Vector3D = {
          x: vN[1] * vP[2] - vN[2] * vP[1],
          y: vN[2] * vP[0] - vN[0] * vP[2],
          z: vN[0] * vP[1] - vN[1] * vP[0],
        };
        
        // σ³ signs (based on spin polarization z-component)
        const sigmaP = stateP.spin.polarization.z >= 0 ? 1 : -1;
        
        // Contribution to OAM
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
  
  /**
   * Compute anomalous velocity from Berry curvature and force.
   * 
   * v_anom = (1/ℏ) Ω × F
   * 
   * In BioLLM: F is the density gradient (semantic "force").
   */
  computeAnomalousVelocity(
    curvature: BerryCurvature,
    force: Vector3D,
    scale: number = 1.0
  ): Vector3D {
    if (!curvature.isSignificant) {
      return { x: 0, y: 0, z: 0 };
    }
    
    // v_anom = Ω × F
    const cross = crossProduct(curvature.omega, force);
    return scaleVector(cross, scale);
  }
  
  /**
   * Compute the effective "semantic magnetic field" direction.
   */
  computeEffectiveField(curvature: BerryCurvature): Vector3D {
    if (curvature.magnitude < 1e-10) {
      return { x: 0, y: 0, z: 1 }; // Default to z-axis
    }
    return normalizeVector(curvature.omega);
  }
  
  /**
   * Determine Kondo phase from the wavefunction's effective spin.
   */
  determineKondoPhaseFromWavefunction(wf: WavefunctionSnapshot): KondoPhase {
    return determineKondoPhase(wf.effectiveSpin.magnitude);
  }
  
  /**
   * Compute Berry phase accumulated along a path segment.
   * 
   * Δφ = ∫ Ω · dA ≈ Ω · Δx (for small displacements)
   */
  computeBerryPhaseIncrement(
    curvature: BerryCurvature,
    displacement: Vector3D
  ): number {
    // Δφ = Ω · displacement
    return curvature.omega.x * displacement.x +
           curvature.omega.y * displacement.y +
           curvature.omega.z * displacement.z;
  }
  
  // ===========================================================================
  // PRIVATE HELPER METHODS
  // ===========================================================================
  
  /**
   * Compute gradient of basis state's "presence" at a position.
   * Returns [∂/∂u, ∂/∂v, ∂/∂w] of the amplitude contribution.
   */
  private computeStateGradient(
    state: LocalBasisState,
    position: ManifoldCoordinate
  ): [number, number, number] {
    const h = this.config.derivativeStep;
    
    // Numerical gradient of amplitude
    const ampHere = this.stateAmplitudeAt(state, position);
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
  
  /**
   * Compute amplitude contribution of a basis state at a position.
   */
  private stateAmplitudeAt(
    state: LocalBasisState,
    position: ManifoldCoordinate
  ): number {
    const dist = euclideanDistance3D(position, state.center);
    const sigma = 0.2; // Localization width
    return state.amplitude * Math.exp(-dist * dist / (2 * sigma * sigma));
  }
  
  /**
   * Compute overlap between two basis states.
   */
  private computeOverlap(a: LocalBasisState, b: LocalBasisState): number {
    // Spatial overlap (Gaussian)
    const dist = euclideanDistance3D(a.center, b.center);
    const sigma = 0.3;
    const spatialOverlap = Math.exp(-dist * dist / (2 * sigma * sigma));
    
    // Phase factor
    const phaseFactor = Math.cos(a.phase - b.phase);
    
    // Spin overlap (dot product of polarizations)
    const spinOverlap = 
      a.spin.polarization.x * b.spin.polarization.x +
      a.spin.polarization.y * b.spin.polarization.y +
      a.spin.polarization.z * b.spin.polarization.z;
    
    return a.amplitude * b.amplitude * spatialOverlap * phaseFactor * (1 + spinOverlap) / 2;
  }
  
  /**
   * Compute cross product of spin polarizations (magnitude).
   */
  private spinCrossProduct(a: SpinState, b: SpinState): number {
    const cross = crossProduct(a.polarization, b.polarization);
    return vectorMagnitude(cross) * a.magnitude * b.magnitude;
  }
  
  /**
   * Compute spin-orbit contribution to Berry curvature.
   */
  private computeSpinOrbitCurvature(wf: WavefunctionSnapshot): Vector3D {
    // Sum spin × velocity contributions from all basis states
    let Ox = 0, Oy = 0, Oz = 0;
    
    for (const state of wf.basis) {
      // Use distance from origin as proxy for "velocity direction"
      const dx = state.center.u - wf.origin.u;
      const dy = state.center.v - wf.origin.v;
      const dz = state.center.w - wf.origin.w;
      
      const { x: sx, y: sy, z: sz } = state.spin.polarization;
      
      // Spin-orbit: S × r
      Ox += (sy * dz - sz * dy) * state.spin.magnitude * state.amplitude;
      Oy += (sz * dx - sx * dz) * state.spin.magnitude * state.amplitude;
      Oz += (sx * dy - sy * dx) * state.spin.magnitude * state.amplitude;
    }
    
    return { x: Ox, y: Oy, z: Oz };
  }
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

export function createQuantumGeometryField(
  config?: Partial<QuantumGeometryConfig>
): QuantumGeometryField {
  return new QuantumGeometryField(config);
}
