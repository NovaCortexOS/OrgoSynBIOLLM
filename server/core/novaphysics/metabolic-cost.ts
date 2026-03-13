/**
 * METABOLIC COST FUNCTION H
 * 
 * H = c(u_t) + ||r_t||² + λΩ(violations)
 * 
 * THE SUBSTRATE THEOREM:
 *   lim_{t→∞} D_KL(Belief_Φ || Reality_Σ) = 0
 * 
 * Proof sketch:
 *   1. Hallucination has positive cost
 *   2. Prediction error compounds (irreversible via WORM)
 *   3. Energy constraint forces correction
 *   4. Selection pressure: hallucination depletes without benefit
 *   5. Only D_KL → 0 remains viable
 * 
 * Truth is the energy-efficient fixed point.
 */

import { NOVAPHYSICS_CONSTANTS } from './constants';
import type { 
  CognitiveOperation, 
  State, 
  MetabolicCostResult,
  ConstitutionalEvent,
  ResistanceTensor 
} from './types';

export function computeATPCost(operation: CognitiveOperation): number {
  const { cost } = NOVAPHYSICS_CONSTANTS;
  
  return (
    operation.flops * cost.perFlop +
    operation.bytes * cost.perByte +
    operation.messages * cost.perMessage +
    operation.stateChanges * cost.perStateChange +
    operation.duration * cost.perSecond
  );
}

export function computeResistance(
  predicted: State,
  actual: State
): { error: number; errorSquared: number } {
  const error = actual.value - predicted.value;
  return {
    error,
    errorSquared: error ** 2
  };
}

export function computeResistanceFromTensor(
  tensor: ResistanceTensor
): number {
  const w = NOVAPHYSICS_CONSTANTS.resistanceWeights;
  
  return (
    tensor.entropy * w.entropy +
    tensor.temporal * w.temporal +
    tensor.scarcity * w.scarcity +
    tensor.external * w.external +
    tensor.hardware * w.hardware +
    (tensor.social || 0) * w.social +
    (tensor.market || 0) * w.market
  );
}

export function computeConstitutionalPenalty(
  events: ConstitutionalEvent[]
): number {
  const { lambda, warningMultiplier, violationMultiplier, criticalMultiplier } = 
    NOVAPHYSICS_CONSTANTS.constitutional;
  
  let omega = 0;
  
  for (const event of events) {
    switch (event.severity) {
      case 'warning':
        omega += warningMultiplier;
        break;
      case 'violation':
        omega += violationMultiplier;
        break;
      case 'critical':
        omega += criticalMultiplier;
        break;
    }
  }
  
  return lambda * omega;
}

export function computeMetabolicCost(
  operation: CognitiveOperation,
  predicted: State,
  actual: State,
  events: ConstitutionalEvent[] = [],
  tensor?: ResistanceTensor
): MetabolicCostResult {
  const c = computeATPCost(operation);
  
  let r_squared: number;
  if (tensor) {
    r_squared = computeResistanceFromTensor(tensor);
  } else {
    const resistance = computeResistance(predicted, actual);
    r_squared = resistance.errorSquared;
  }
  
  const omega = computeConstitutionalPenalty(events);
  
  const H = c + r_squared + omega;
  
  return { c, r_squared, omega, H, tensor };
}

export function computeCubeH(
  operation: CognitiveOperation,
  K_predicted: number,
  K_actual: number,
  events: ConstitutionalEvent[] = []
): MetabolicCostResult {
  return computeMetabolicCost(
    operation,
    { value: K_predicted, timestamp: Date.now() },
    { value: K_actual, timestamp: Date.now() },
    events
  );
}

export function computeSemanticH(
  operation: CognitiveOperation,
  CRITIC_predicted: number,
  CRITIC_actual: number,
  events: ConstitutionalEvent[] = []
): MetabolicCostResult {
  return computeMetabolicCost(
    operation,
    { value: CRITIC_predicted, timestamp: Date.now() },
    { value: CRITIC_actual, timestamp: Date.now() },
    events
  );
}

export function createDefaultOperation(type: string = 'default'): CognitiveOperation {
  return {
    type,
    flops: 1000,
    bytes: 256,
    messages: 1,
    stateChanges: 1,
    duration: 0.01
  };
}
