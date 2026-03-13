/**
 * METRIC TENSOR — The Geometry of Semantic Space
 * 
 * This module computes the metric tensor gᵢⱼ(x) from the density field ρ(x),
 * and derives the Christoffel symbols Γᵢⱼᵏ that encode curvature.
 * 
 * The key insight from Einstein:
 *   Mass tells space how to curve; curvature tells mass how to move.
 * 
 * In BioLLM:
 *   Letter-mass → density ρ(x) → warp factor λ(x) → metric gᵢⱼ → Christoffel Γᵢⱼᵏ
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type {
  ManifoldCoordinate,
  Vector3D,
  MetricTensor,
  ChristoffelSymbols,
} from './spatial-types';
import {
  diagonalMetric,
  zeroChristoffel,
} from './spatial-types';
import {
  DensityField,
  euclideanDistance3D,
} from './density-field';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Metric computation parameters
 */
export interface MetricConfig {
  /** β: Coupling strength (how much mass warps space) */
  readonly beta: number;
  
  /** Minimum warp factor (prevents singularities) */
  readonly minLambda: number;
  
  /** Maximum warp factor (caps low-density regions) */
  readonly maxLambda: number;
  
  /** Step size for numerical gradient computation */
  readonly gradientStep: number;
}

/**
 * Default configuration
 * 
 * β = 1.0 means density of 1.0 halves distances (λ = 0.5)
 */
export const DEFAULT_METRIC_CONFIG: MetricConfig = {
  beta: 1.0,
  minLambda: 0.1,   // 10x distance contraction maximum
  maxLambda: 1.0,   // Flat space in vacuum
  gradientStep: 0.001,
} as const;

// =============================================================================
// METRIC TENSOR CLASS
// =============================================================================

/**
 * MetricTensorField — Computes gᵢⱼ(x) and Γᵢⱼᵏ(x) from density
 * 
 * This is the heart of Einstein geodesics in BioLLM.
 * 
 * The metric determines:
 * - How to measure distances (ds² = gᵢⱼ dxⁱ dxʲ)
 * - How geodesics curve (via Christoffel symbols)
 * - Where "truth" lives (low-curvature stable regions)
 */
export class MetricTensorField {
  private readonly config: MetricConfig;
  private readonly densityField: DensityField;
  
  constructor(
    densityField: DensityField,
    config: Partial<MetricConfig> = {}
  ) {
    this.config = { ...DEFAULT_METRIC_CONFIG, ...config };
    this.densityField = densityField;
  }
  
  // ==========================================================================
  // WARP FACTOR λ(x)
  // ==========================================================================
  
  /**
   * Compute warp factor at a position
   * 
   * λ(x) = 1 / (1 + β × ρ(x))
   * 
   * - High density → small λ → distances shrink → geodesics curve toward mass
   * - Low density → λ ≈ 1 → flat space → straight-line motion
   */
  computeWarpFactor(position: ManifoldCoordinate): number {
    const density = this.densityField.computeDensity(position);
    const lambda = 1 / (1 + this.config.beta * density);
    
    // Clamp to bounds
    return Math.max(
      this.config.minLambda,
      Math.min(this.config.maxLambda, lambda)
    );
  }
  
  /**
   * Compute warp factor gradient ∇λ(x)
   * 
   * ∂λ/∂xⁱ = -β × (∂ρ/∂xⁱ) / (1 + β×ρ)²
   * 
   * Used for Christoffel symbol computation.
   */
  computeWarpFactorGradient(position: ManifoldCoordinate): Vector3D {
    const { beta, gradientStep: h } = this.config;
    
    // Numerical differentiation (central difference)
    const lambda_u_plus = this.computeWarpFactor({ ...position, u: position.u + h });
    const lambda_u_minus = this.computeWarpFactor({ ...position, u: position.u - h });
    const lambda_v_plus = this.computeWarpFactor({ ...position, v: position.v + h });
    const lambda_v_minus = this.computeWarpFactor({ ...position, v: position.v - h });
    const lambda_w_plus = this.computeWarpFactor({ ...position, w: position.w + h });
    const lambda_w_minus = this.computeWarpFactor({ ...position, w: position.w - h });
    
    return {
      x: (lambda_u_plus - lambda_u_minus) / (2 * h),
      y: (lambda_v_plus - lambda_v_minus) / (2 * h),
      z: (lambda_w_plus - lambda_w_minus) / (2 * h),
    };
  }
  
  // ==========================================================================
  // METRIC TENSOR gᵢⱼ(x)
  // ==========================================================================
  
  /**
   * Compute metric tensor at a position
   * 
   * For conformally flat space: gᵢⱼ(x) = λ(x) × δᵢⱼ
   * 
   * This is diagonal with all entries equal to λ.
   */
  computeMetric(position: ManifoldCoordinate): MetricTensor {
    const lambda = this.computeWarpFactor(position);
    return diagonalMetric(lambda);
  }
  
  /**
   * Compute inverse metric gⁱʲ(x)
   * 
   * For diagonal metric: gⁱʲ = (1/λ) × δⁱʲ
   */
  computeInverseMetric(position: ManifoldCoordinate): MetricTensor {
    const lambda = this.computeWarpFactor(position);
    const invLambda = 1 / lambda;
    return diagonalMetric(invLambda);
  }
  
  /**
   * Compute proper distance between two nearby points
   * 
   * ds = √(gᵢⱼ dxⁱ dxʲ) ≈ √λ × |dx|
   */
  computeProperDistance(from: ManifoldCoordinate, to: ManifoldCoordinate): number {
    // Use metric at midpoint
    const midpoint: ManifoldCoordinate = {
      u: (from.u + to.u) / 2,
      v: (from.v + to.v) / 2,
      w: (from.w + to.w) / 2,
    };
    
    const lambda = this.computeWarpFactor(midpoint);
    const coordDistance = euclideanDistance3D(from, to);
    
    // For diagonal metric: ds = √λ × |dx|
    return Math.sqrt(lambda) * coordDistance;
  }
  
  // ==========================================================================
  // CHRISTOFFEL SYMBOLS Γᵢⱼᵏ(x)
  // ==========================================================================
  
  /**
   * Compute Christoffel symbols at a position
   * 
   * For conformally flat metric gᵢⱼ = λ δᵢⱼ:
   * 
   * Γᵢⱼᵏ = (1/2λ) × (δⱼᵏ ∂ᵢλ + δᵢᵏ ∂ⱼλ - δᵢⱼ ∂ᵏλ)
   * 
   * This encodes how coordinate basis vectors change as you move.
   * The geodesic equation uses Γ to determine acceleration from velocity.
   */
  computeChristoffel(position: ManifoldCoordinate): ChristoffelSymbols {
    const lambda = this.computeWarpFactor(position);
    const gradLambda = this.computeWarpFactorGradient(position);
    
    // Precompute 1/(2λ)
    const halfInvLambda = 0.5 / lambda;
    
    // Unpack gradient components
    const dLdu = gradLambda.x;  // ∂λ/∂u
    const dLdv = gradLambda.y;  // ∂λ/∂v
    const dLdw = gradLambda.z;  // ∂λ/∂w
    
    // Build Christoffel symbols using the formula:
    // Γᵢⱼᵏ = (1/2λ) × (δⱼᵏ ∂ᵢλ + δᵢᵏ ∂ⱼλ - δᵢⱼ ∂ᵏλ)
    
    // Γ⁰ (k=0, u-component)
    // Γ⁰₀₀ = (1/2λ)(δ₀₀∂₀λ + δ₀₀∂₀λ - δ₀₀∂⁰λ) = (1/2λ)(∂₀λ + ∂₀λ - ∂⁰λ) = (1/2λ)∂₀λ
    const G0_00 = halfInvLambda * dLdu;
    // Γ⁰₀₁ = (1/2λ)(δ₁₀∂₀λ + δ₀₀∂₁λ - δ₀₁∂⁰λ) = (1/2λ)(0 + ∂₁λ - 0) = (1/2λ)∂₁λ
    const G0_01 = halfInvLambda * dLdv;
    const G0_10 = G0_01;  // Symmetric in lower indices
    // Γ⁰₀₂ = (1/2λ)∂₂λ
    const G0_02 = halfInvLambda * dLdw;
    const G0_20 = G0_02;
    // Γ⁰₁₁ = (1/2λ)(δ₁₀∂₁λ + δ₁₀∂₁λ - δ₁₁∂⁰λ) = (1/2λ)(0 + 0 - ∂⁰λ) = -(1/2λ)∂⁰λ
    const G0_11 = -halfInvLambda * dLdu;
    // Γ⁰₁₂ = (1/2λ)(0 + 0 - 0) = 0
    const G0_12 = 0;
    const G0_21 = 0;
    // Γ⁰₂₂ = -(1/2λ)∂⁰λ
    const G0_22 = -halfInvLambda * dLdu;
    
    // Γ¹ (k=1, v-component)
    const G1_00 = -halfInvLambda * dLdv;
    const G1_01 = halfInvLambda * dLdu;
    const G1_10 = G1_01;
    const G1_02 = 0;
    const G1_20 = 0;
    const G1_11 = halfInvLambda * dLdv;
    const G1_12 = halfInvLambda * dLdw;
    const G1_21 = G1_12;
    const G1_22 = -halfInvLambda * dLdv;
    
    // Γ² (k=2, w-component)
    const G2_00 = -halfInvLambda * dLdw;
    const G2_01 = 0;
    const G2_10 = 0;
    const G2_02 = halfInvLambda * dLdu;
    const G2_20 = G2_02;
    const G2_11 = -halfInvLambda * dLdw;
    const G2_12 = halfInvLambda * dLdv;
    const G2_21 = G2_12;
    const G2_22 = halfInvLambda * dLdw;
    
    return {
      gamma0: [
        [G0_00, G0_01, G0_02],
        [G0_10, G0_11, G0_12],
        [G0_20, G0_21, G0_22],
      ] as const,
      gamma1: [
        [G1_00, G1_01, G1_02],
        [G1_10, G1_11, G1_12],
        [G1_20, G1_21, G1_22],
      ] as const,
      gamma2: [
        [G2_00, G2_01, G2_02],
        [G2_10, G2_11, G2_12],
        [G2_20, G2_21, G2_22],
      ] as const,
    };
  }
  
  /**
   * Contract Christoffel symbols with velocity to get acceleration
   * 
   * aᵏ = -Γᵢⱼᵏ vⁱ vʲ
   * 
   * This is the core of the geodesic equation:
   *   d²xᵏ/dτ² + Γᵢⱼᵏ (dxⁱ/dτ)(dxʲ/dτ) = 0
   * 
   * Rearranged:
   *   d²xᵏ/dτ² = -Γᵢⱼᵏ vⁱ vʲ
   */
  contractChristoffel(christoffel: ChristoffelSymbols, velocity: Vector3D): Vector3D {
    const v = [velocity.x, velocity.y, velocity.z];
    
    // Compute aᵏ = -Γᵢⱼᵏ vⁱ vʲ for each k
    let a0 = 0, a1 = 0, a2 = 0;
    
    // Contract over i and j
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const vv = v[i] * v[j];
        a0 -= christoffel.gamma0[i][j] * vv;
        a1 -= christoffel.gamma1[i][j] * vv;
        a2 -= christoffel.gamma2[i][j] * vv;
      }
    }
    
    return { x: a0, y: a1, z: a2 };
  }
  
  // ==========================================================================
  // CURVATURE SCALARS
  // ==========================================================================
  
  /**
   * Compute scalar curvature (Ricci scalar) approximation
   * 
   * For conformally flat metrics, R ∝ ∇²λ / λ
   * 
   * This gives a single number characterizing local curvature.
   * High curvature = unstable meaning, low curvature = stable truth.
   */
  computeScalarCurvature(position: ManifoldCoordinate): number {
    const h = this.config.gradientStep;
    const lambda = this.computeWarpFactor(position);
    
    // Numerical Laplacian ∇²λ
    const lambda_here = lambda;
    const lambda_u_plus = this.computeWarpFactor({ ...position, u: position.u + h });
    const lambda_u_minus = this.computeWarpFactor({ ...position, u: position.u - h });
    const lambda_v_plus = this.computeWarpFactor({ ...position, v: position.v + h });
    const lambda_v_minus = this.computeWarpFactor({ ...position, v: position.v - h });
    const lambda_w_plus = this.computeWarpFactor({ ...position, w: position.w + h });
    const lambda_w_minus = this.computeWarpFactor({ ...position, w: position.w - h });
    
    const d2L_du2 = (lambda_u_plus - 2 * lambda_here + lambda_u_minus) / (h * h);
    const d2L_dv2 = (lambda_v_plus - 2 * lambda_here + lambda_v_minus) / (h * h);
    const d2L_dw2 = (lambda_w_plus - 2 * lambda_here + lambda_w_minus) / (h * h);
    
    const laplacian = d2L_du2 + d2L_dv2 + d2L_dw2;
    
    // Scalar curvature ∝ -∇²λ / λ (sign chosen so positive curvature = attraction)
    return -laplacian / lambda;
  }
  
  /**
   * Check if a position is in a high-curvature region
   * 
   * Constitutional limit: κ_max = 2.5
   */
  isHighCurvature(position: ManifoldCoordinate, threshold: number = 2.0): boolean {
    const curvature = Math.abs(this.computeScalarCurvature(position));
    return curvature > threshold;
  }
  
  // ==========================================================================
  // GEODESIC ANALYSIS
  // ==========================================================================
  
  /**
   * Compute geodesic deviation (how fast nearby geodesics separate)
   * 
   * This indicates whether Adam is in a stable or unstable region.
   */
  computeGeodesicDeviation(position: ManifoldCoordinate, velocity: Vector3D): number {
    // Use scalar curvature as proxy for deviation
    const curvature = this.computeScalarCurvature(position);
    const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y + velocity.z * velocity.z);
    
    // Deviation rate ∝ curvature × speed²
    return Math.abs(curvature) * speed * speed;
  }
  
  /**
   * Find geodesic equation of motion at a position
   * 
   * Returns the acceleration vector given position and velocity.
   */
  computeGeodesicAcceleration(position: ManifoldCoordinate, velocity: Vector3D): Vector3D {
    const christoffel = this.computeChristoffel(position);
    return this.contractChristoffel(christoffel, velocity);
  }
  
  // ==========================================================================
  // UTILITIES
  // ==========================================================================
  
  /**
   * Get the density field
   */
  getDensityField(): DensityField {
    return this.densityField;
  }
  
  /**
   * Get configuration
   */
  getConfig(): MetricConfig {
    return { ...this.config };
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a metric tensor field
 */
export function createMetricTensorField(
  densityField: DensityField,
  config?: Partial<MetricConfig>
): MetricTensorField {
  return new MetricTensorField(densityField, config);
}
