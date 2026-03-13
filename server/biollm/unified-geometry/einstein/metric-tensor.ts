/**
 * METRIC TENSOR — The Geometry of Semantic Space
 * 
 * This module computes the metric tensor gᵢⱼ(x) from the density field ρ(x),
 * and derives the Christoffel symbols Γᵢⱼᵏ that encode curvature.
 * 
 * The key insight from Einstein:
 *   Mass tells space how to curve; curvature tells mass how to move.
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
import { diagonalMetric } from './spatial-types';
import { DensityField, euclideanDistance3D } from './density-field';

export interface MetricConfig {
  readonly beta: number;
  readonly minLambda: number;
  readonly maxLambda: number;
  readonly gradientStep: number;
  readonly curvatureMax: number;
}

export const DEFAULT_METRIC_CONFIG: MetricConfig = {
  beta: 1.0,
  minLambda: 0.1,
  maxLambda: 1.0,
  gradientStep: 0.001,
  curvatureMax: 2.5,
} as const;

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
  
  computeWarpFactor(position: ManifoldCoordinate): number {
    const density = this.densityField.computeDensity(position);
    const lambda = 1 / (1 + this.config.beta * density);
    return Math.max(this.config.minLambda, Math.min(this.config.maxLambda, lambda));
  }
  
  computeWarpFactorGradient(position: ManifoldCoordinate): Vector3D {
    const h = this.config.gradientStep;
    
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
  
  computeMetric(position: ManifoldCoordinate): MetricTensor {
    const lambda = this.computeWarpFactor(position);
    return diagonalMetric(lambda);
  }
  
  computeInverseMetric(position: ManifoldCoordinate): MetricTensor {
    const lambda = this.computeWarpFactor(position);
    const invLambda = 1 / lambda;
    return diagonalMetric(invLambda);
  }
  
  computeProperDistance(from: ManifoldCoordinate, to: ManifoldCoordinate): number {
    const midpoint: ManifoldCoordinate = {
      u: (from.u + to.u) / 2,
      v: (from.v + to.v) / 2,
      w: (from.w + to.w) / 2,
    };
    
    const lambda = this.computeWarpFactor(midpoint);
    const coordDistance = euclideanDistance3D(from, to);
    return Math.sqrt(lambda) * coordDistance;
  }
  
  computeChristoffel(position: ManifoldCoordinate): ChristoffelSymbols {
    const lambda = this.computeWarpFactor(position);
    const gradLambda = this.computeWarpFactorGradient(position);
    
    const halfInvLambda = 0.5 / lambda;
    const dLdu = gradLambda.x;
    const dLdv = gradLambda.y;
    const dLdw = gradLambda.z;
    
    const G0_00 = halfInvLambda * dLdu;
    const G0_01 = halfInvLambda * dLdv;
    const G0_10 = G0_01;
    const G0_02 = halfInvLambda * dLdw;
    const G0_20 = G0_02;
    const G0_11 = -halfInvLambda * dLdu;
    const G0_12 = 0;
    const G0_21 = 0;
    const G0_22 = -halfInvLambda * dLdu;
    
    const G1_00 = -halfInvLambda * dLdv;
    const G1_01 = halfInvLambda * dLdu;
    const G1_10 = G1_01;
    const G1_02 = 0;
    const G1_20 = 0;
    const G1_11 = halfInvLambda * dLdv;
    const G1_12 = halfInvLambda * dLdw;
    const G1_21 = G1_12;
    const G1_22 = -halfInvLambda * dLdv;
    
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
  
  contractChristoffel(christoffel: ChristoffelSymbols, velocity: Vector3D): Vector3D {
    const v = [velocity.x, velocity.y, velocity.z];
    
    let a0 = 0, a1 = 0, a2 = 0;
    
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
  
  computeScalarCurvature(position: ManifoldCoordinate): number {
    const h = this.config.gradientStep;
    const lambda = this.computeWarpFactor(position);
    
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
    const rawCurvature = -laplacian / lambda;
    
    return Math.max(-this.config.curvatureMax, Math.min(this.config.curvatureMax, rawCurvature));
  }
  
  isHighCurvature(position: ManifoldCoordinate, threshold: number = 2.0): boolean {
    const curvature = Math.abs(this.computeScalarCurvature(position));
    return curvature > threshold;
  }
  
  computeGeodesicDeviation(position: ManifoldCoordinate, velocity: Vector3D): number {
    const curvature = this.computeScalarCurvature(position);
    const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y + velocity.z * velocity.z);
    return Math.abs(curvature) * speed * speed;
  }
  
  computeGeodesicAcceleration(position: ManifoldCoordinate, velocity: Vector3D): Vector3D {
    const christoffel = this.computeChristoffel(position);
    return this.contractChristoffel(christoffel, velocity);
  }
}

export function createMetricTensorField(
  densityField: DensityField,
  config?: Partial<MetricConfig>
): MetricTensorField {
  return new MetricTensorField(densityField, config);
}
