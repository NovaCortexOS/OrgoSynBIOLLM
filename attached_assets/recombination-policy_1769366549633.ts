/**
 * RECOMBINATION POLICY — Frozen Strategies
 * Spec Reference: §9
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * CRITICAL: Weights come from SX1, NOT self-reported
 * 
 * P1-B: Composite deformation (D_dist, D_sens, D_vel)
 * P1-C: Full QUORUM_GATE implementation
 */

import type { 
  EnsembleUnit, 
  RecombinationStrategy,
  SX1Measurements,
  TaylorRing,
  ActionClass
} from '../../../shared/ensemble-types';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';
import { guardFiniteArray, safeNormalize } from './numeric-guards';

/**
 * P1-B: Enhanced deformation measurement
 */
export interface DeformationMeasurement {
  distance: number;
  sensitivity: number;
  velocity: number;
}

/**
 * P1-B: Enhanced SX1 measurements with D_sens and D_vel
 */
export interface SX1MeasurementsEnhanced extends SX1Measurements {
  sensitivities?: number[];
  velocities?: number[];
}

/**
 * P1-B: Evaluate composite deformation gate
 */
export function evaluateDeformationGate(
  measurement: DeformationMeasurement,
  ring: TaylorRing
): {
  passed: boolean;
  excluded: boolean;
  violations: string[];
  warningBand: boolean;
} {
  const violations: string[] = [];
  const { distanceThresholds, sensitivityThresholds, lipschitzMax } = ENSEMBLE_CONSTITUTION;
  const ringThreshold = distanceThresholds[ring];
  const sensThreshold = sensitivityThresholds[ring];
  
  if (measurement.distance > distanceThresholds.CATASTROPHIC) {
    violations.push(`D_dist ${measurement.distance.toFixed(4)} > CATASTROPHIC ${distanceThresholds.CATASTROPHIC}`);
  } else if (measurement.distance > distanceThresholds.WARNING) {
    violations.push(`D_dist ${measurement.distance.toFixed(4)} > WARNING ${distanceThresholds.WARNING}`);
  } else if (measurement.distance > ringThreshold) {
    violations.push(`D_dist ${measurement.distance.toFixed(4)} > ${ring} threshold ${ringThreshold}`);
  }
  
  if (measurement.sensitivity > sensThreshold) {
    violations.push(`D_sens ${measurement.sensitivity.toFixed(4)} > threshold ${sensThreshold}`);
  }
  
  if (measurement.velocity > lipschitzMax) {
    violations.push(`D_vel ${measurement.velocity.toFixed(4)} > LIPSCHITZ_MAX ${lipschitzMax}`);
  }
  
  const inWarningBand = measurement.distance > distanceThresholds.RING_3 &&
                        measurement.distance <= distanceThresholds.WARNING;
  
  return {
    passed: violations.length === 0,
    excluded: violations.length > 0 || inWarningBand,
    violations,
    warningBand: inWarningBand
  };
}

/**
 * P1-B: Compute weight adjustment based on composite deformation
 */
export function computeDeformationWeight(
  measurement: DeformationMeasurement,
  ring: TaylorRing
): number {
  const gateResult = evaluateDeformationGate(measurement, ring);
  
  if (gateResult.excluded) {
    return 0;
  }
  
  const distWeight = 1 / (1 + measurement.distance);
  const sensWeight = 1 / (1 + measurement.sensitivity);
  const velWeight = 1 / (1 + measurement.velocity);
  
  return 0.5 * distWeight + 0.3 * sensWeight + 0.2 * velWeight;
}

/**
 * P1-C: QUORUM_GATE — Weight only units that agree with majority action
 */
export function applyQuorumGate(
  units: EnsembleUnit[],
  sx1Measurements: SX1MeasurementsEnhanced
): { weights: number[]; excluded: number[] } {
  const N = units.length;
  
  const actionCounts: Record<ActionClass, number[]> = {
    APPROVE: [],
    DENY: [],
    ESCALATE: [],
    DEFER: []
  };
  
  units.forEach((unit, i) => {
    actionCounts[unit.classifiedAction.action].push(i);
  });
  
  let majorityAction: ActionClass = 'DENY';
  let majorityCount = 0;
  
  for (const [action, indices] of Object.entries(actionCounts)) {
    if (indices.length > majorityCount) {
      majorityCount = indices.length;
      majorityAction = action as ActionClass;
    }
  }
  
  const quorumMet = majorityCount > N / 2;
  
  if (!quorumMet) {
    return {
      weights: Array(N).fill(0),
      excluded: Array.from({ length: N }, (_, i) => i)
    };
  }
  
  const weights = Array(N).fill(0);
  const excluded: number[] = [];
  
  for (let i = 0; i < N; i++) {
    if (units[i].classifiedAction.action === majorityAction) {
      const measurement: DeformationMeasurement = {
        distance: sx1Measurements.deformations[i],
        sensitivity: sx1Measurements.sensitivities?.[i] ?? 0,
        velocity: sx1Measurements.velocities?.[i] ?? 0
      };
      weights[i] = computeDeformationWeight(measurement, units[i].ring);
    } else {
      excluded.push(i);
    }
  }
  
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum > 0) {
    for (let i = 0; i < N; i++) {
      weights[i] /= sum;
    }
  }
  
  return { weights, excluded };
}

/**
 * §9.2 — Frozen Strategies
 * DEFORMATION_INVERSE is default for Pulse-1
 */
export function computeWeights(
  strategy: RecombinationStrategy,
  units: EnsembleUnit[],
  sx1Measurements: SX1MeasurementsEnhanced
): number[] {
  const N = units.length;
  
  switch (strategy) {
    case 'EQUAL_WEIGHT':
      return Array(N).fill(1 / N);
      
    case 'DEFORMATION_INVERSE': {
      const weights = units.map((unit, i) => {
        const measurement: DeformationMeasurement = {
          distance: sx1Measurements.deformations[i],
          sensitivity: sx1Measurements.sensitivities?.[i] ?? 0,
          velocity: sx1Measurements.velocities?.[i] ?? 0
        };
        return computeDeformationWeight(measurement, unit.ring);
      });
      
      const sum = weights.reduce((a, b) => a + b, 0);
      if (sum === 0) return Array(N).fill(1 / N);
      return weights.map(w => w / sum);
    }
      
    case 'PHASE_COHERENT': {
      const meanPhase = sx1Measurements.meanPhase;
      const cosSquared = units.map(u => 
        Math.pow(Math.cos(u.phase - meanPhase), 2)
      );
      const cosSum = cosSquared.reduce((a, b) => a + b, 0);
      if (cosSum === 0) return Array(N).fill(1 / N);
      return cosSquared.map(c => c / cosSum);
    }
      
    case 'QUORUM_GATE':
      return applyQuorumGate(units, sx1Measurements).weights;
      
    default:
      throw new Error(`Unknown recombination strategy: ${strategy}`);
  }
}

/**
 * §9.4 — Conditional Weight Floor
 * Units in WARNING band (D > 0.30) get weight = 0
 */
export function applyExclusions(
  weights: number[],
  sx1Measurements: SX1Measurements
): { weights: number[]; excluded: number[] } {
  const excluded: number[] = [];
  const adjustedWeights = weights.map((w, i) => {
    const D = sx1Measurements.deformations[i];
    
    if (D > ENSEMBLE_CONSTITUTION.distanceThresholds.RING_3) {
      excluded.push(i);
      return 0;
    }
    return w;
  });
  
  const sum = adjustedWeights.reduce((a, b) => a + b, 0);
  if (sum > 0) {
    return {
      weights: adjustedWeights.map(w => w / sum),
      excluded
    };
  }
  
  return { weights: adjustedWeights, excluded };
}

/**
 * §9 — Consolidate Outputs
 * P1-D: With NaN/∞ guards
 */
export function consolidate(
  units: EnsembleUnit[],
  weights: number[]
): Float64Array {
  if (units.length === 0) {
    return new Float64Array(ENSEMBLE_CONSTITUTION.outputDimensionality);
  }
  
  guardFiniteArray(weights, 'recombination_weights');
  
  const dim = units[0].output.length;
  const result = new Float64Array(dim);
  
  for (let d = 0; d < dim; d++) {
    for (let i = 0; i < units.length; i++) {
      const contribution = weights[i] * units[i].output[d];
      
      if (!Number.isFinite(contribution)) {
        console.error(`[GUARD] Non-finite contribution: w[${i}]=${weights[i]}, out[${d}]=${units[i].output[d]}`);
        continue;
      }
      
      result[d] += contribution;
    }
  }
  
  return safeNormalize(result);
}

/**
 * §9.5 — Multi-exclusion escalation check
 */
export function checkMultiExclusion(excluded: number[]): boolean {
  return excluded.length > 1;
}

/**
 * Verify weights sum to 1 (invariant check)
 */
export function validateWeights(weights: number[]): boolean {
  const sum = weights.reduce((a, b) => a + b, 0);
  return Math.abs(sum - 1.0) < 1e-10 || weights.every(w => w === 0);
}
