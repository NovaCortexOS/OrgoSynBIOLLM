/**
 * M0 Gate Evaluators - L5 Compliant Read-Only Evaluation
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts
 * @l5-compliant Observer-only, no actuation - evaluators read metrics and report status
 * 
 * Each evaluator implements the GateEvaluator interface, taking metrics as input
 * and producing a GateResult. Evaluators are pure functions with no side effects.
 * 
 * L5 Invariant: Evaluators OBSERVE and REPORT only - they never modify state.
 * Rollback Strategy: Disable evaluators → system falls back to no gate checking
 */

import { guardFinite, guardBoundedSoft } from '../../utils/numeric-guards';
import {
  M0Gate,
  GateStatus,
  GateSeverity,
  GateMetrics,
  GateResult,
  M0EvaluationResult,
  M0_GATES_ORDERED,
  RING_THRESHOLDS,
  Ring,
  getDefaultRing,
  maxSeverity,
  SEVERITY_PRIORITY
} from './gate-types';

/**
 * Gate evaluator function signature
 * 
 * @l5-compliant All evaluators are pure functions - timestamp is passed in for determinism
 */
export type GateEvaluator = (metrics: GateMetrics, tick: number, timestamp: number) => GateResult;

/**
 * Map severity to ring violations
 */
function ringToSeverity(ring: Ring, violated: boolean): GateSeverity {
  if (!violated) return GateSeverity.INFO;
  switch (ring) {
    case Ring.RING_0: return GateSeverity.AGONY;
    case Ring.RING_1: return GateSeverity.CRITICAL;
    case Ring.RING_2: return GateSeverity.ERROR;
    case Ring.RING_3: return GateSeverity.WARNING;
    default: return GateSeverity.WARNING;
  }
}

/**
 * Evaluate DEFORMATION gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateDeformation
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateDeformation(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.DEFORMATION;
  const ring = getDefaultRing(gate);
  
  if (metrics.deformation === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Deformation metric not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.deformation, 0, 1, 'deformation');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.ERROR,
      ring,
      message: `Invalid deformation value: ${result.violation?.type}`,
      metrics: { deformation: metrics.deformation },
      timestamp,
      tick
    };
  }
  
  const threshold = RING_THRESHOLDS[ring].maxDeformation;
  const passed = metrics.deformation <= threshold;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed 
      ? `Deformation ${metrics.deformation.toFixed(3)} within threshold ${threshold}`
      : `Deformation ${metrics.deformation.toFixed(3)} exceeds threshold ${threshold}`,
    metrics: { deformation: metrics.deformation },
    timestamp,
    tick
  };
}

/**
 * Evaluate COHERENCE gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateCoherence
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateCoherence(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.COHERENCE;
  const ring = getDefaultRing(gate);
  
  if (metrics.coherence === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Coherence metric not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.coherence, 0, 1, 'coherence');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.AGONY,
      ring,
      message: `Invalid coherence value: ${result.violation?.type}`,
      metrics: { coherence: metrics.coherence },
      timestamp,
      tick
    };
  }
  
  const threshold = RING_THRESHOLDS[ring].minCoherence;
  const passed = metrics.coherence >= threshold;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `Coherence ${metrics.coherence.toFixed(3)} meets threshold ${threshold}`
      : `Coherence ${metrics.coherence.toFixed(3)} below threshold ${threshold}`,
    metrics: { coherence: metrics.coherence },
    timestamp,
    tick
  };
}

/**
 * Evaluate TENSION gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateTension
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateTension(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.TENSION;
  const ring = getDefaultRing(gate);
  
  if (metrics.tension === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Tension metric not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.tension, 0, 1, 'tension');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.ERROR,
      ring,
      message: `Invalid tension value: ${result.violation?.type}`,
      metrics: { tension: metrics.tension },
      timestamp,
      tick
    };
  }
  
  const threshold = RING_THRESHOLDS[ring].maxTension;
  const passed = metrics.tension <= threshold;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `Tension ${metrics.tension.toFixed(3)} within threshold ${threshold}`
      : `Tension ${metrics.tension.toFixed(3)} exceeds threshold ${threshold}`,
    metrics: { tension: metrics.tension },
    timestamp,
    tick
  };
}

/**
 * Evaluate MEMORY gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateMemory
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateMemory(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.MEMORY;
  const ring = getDefaultRing(gate);
  
  if (metrics.memoryIntegrity === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Memory integrity metric not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.memoryIntegrity, 0, 1, 'memoryIntegrity');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.CRITICAL,
      ring,
      message: `Invalid memory integrity value: ${result.violation?.type}`,
      metrics: { memoryIntegrity: metrics.memoryIntegrity },
      timestamp,
      tick
    };
  }
  
  const passed = metrics.memoryIntegrity >= 0.9;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `Memory integrity ${metrics.memoryIntegrity.toFixed(3)} is healthy`
      : `Memory integrity ${metrics.memoryIntegrity.toFixed(3)} degraded`,
    metrics: { 
      memoryIntegrity: metrics.memoryIntegrity,
      memoryOperation: metrics.memoryOperation 
    },
    timestamp,
    tick
  };
}

/**
 * Evaluate EXECUTION gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateExecution
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateExecution(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.EXECUTION;
  const ring = getDefaultRing(gate);
  
  if (metrics.atp === undefined || metrics.atpMax === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'ATP metrics not available',
      timestamp,
      tick
    };
  }
  
  const atpRatio = metrics.atpMax > 0 ? metrics.atp / metrics.atpMax : 0;
  const passed = atpRatio >= 0.1;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `ATP ${atpRatio.toFixed(3)} sufficient for operations`
      : `ATP ${atpRatio.toFixed(3)} critically low`,
    metrics: { atp: metrics.atp, atpMax: metrics.atpMax },
    timestamp,
    tick
  };
}

/**
 * Evaluate GOVERNANCE gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateGovernance
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateGovernance(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.GOVERNANCE;
  const ring = getDefaultRing(gate);
  
  if (metrics.activePolicyFlags === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Policy flag count not available',
      timestamp,
      tick
    };
  }
  
  const passed = metrics.activePolicyFlags === 0;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? 'No active policy violations'
      : `${metrics.activePolicyFlags} active policy violations`,
    metrics: { activePolicyFlags: metrics.activePolicyFlags },
    timestamp,
    tick
  };
}

/**
 * Evaluate CHANNEL_CAPACITY gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateChannelCapacity
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateChannelCapacity(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.CHANNEL_CAPACITY;
  const ring = getDefaultRing(gate);
  
  if (metrics.channelUtilization === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Channel utilization not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.channelUtilization, 0, 1, 'channelUtilization');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.ERROR,
      ring,
      message: `Invalid channel utilization: ${result.violation?.type}`,
      metrics: { channelUtilization: metrics.channelUtilization },
      timestamp,
      tick
    };
  }
  
  const passed = metrics.channelUtilization <= 0.95;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `Channel utilization ${metrics.channelUtilization.toFixed(3)} within capacity`
      : `Channel utilization ${metrics.channelUtilization.toFixed(3)} exceeds safe capacity`,
    metrics: { channelUtilization: metrics.channelUtilization },
    timestamp,
    tick
  };
}

/**
 * Evaluate ARBITRATION gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateArbitration
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateArbitration(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.ARBITRATION;
  const ring = getDefaultRing(gate);
  
  if (metrics.competingBasins === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Competing basins count not available',
      timestamp,
      tick
    };
  }
  
  const passed = metrics.competingBasins <= 3;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `${metrics.competingBasins} competing basins within arbitration capacity`
      : `${metrics.competingBasins} competing basins exceeds arbitration capacity`,
    metrics: { competingBasins: metrics.competingBasins },
    timestamp,
    tick
  };
}

/**
 * Evaluate SELECTION_BALANCE gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateSelectionBalance
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateSelectionBalance(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.SELECTION_BALANCE;
  const ring = getDefaultRing(gate);
  
  if (metrics.selectionEntropy === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Selection entropy not available',
      timestamp,
      tick
    };
  }
  
  const result = guardBoundedSoft(metrics.selectionEntropy, 0, 10, 'selectionEntropy');
  if (!result.success) {
    return {
      gate,
      status: GateStatus.FAIL,
      severity: GateSeverity.WARNING,
      ring,
      message: `Invalid selection entropy: ${result.violation?.type}`,
      metrics: { selectionEntropy: metrics.selectionEntropy },
      timestamp,
      tick
    };
  }
  
  const passed = metrics.selectionEntropy >= 0.5;
  
  return {
    gate,
    status: passed ? GateStatus.PASS : GateStatus.FAIL,
    severity: passed ? undefined : ringToSeverity(ring, true),
    ring,
    message: passed
      ? `Selection entropy ${metrics.selectionEntropy.toFixed(3)} indicates balanced selection`
      : `Selection entropy ${metrics.selectionEntropy.toFixed(3)} indicates pathological bias`,
    metrics: { selectionEntropy: metrics.selectionEntropy },
    timestamp,
    tick
  };
}

/**
 * Evaluate PHASE_TRANSITION gate
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluatePhaseTransition
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluatePhaseTransition(metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const gate = M0Gate.PHASE_TRANSITION;
  const ring = getDefaultRing(gate);
  
  if (metrics.phase === undefined) {
    return {
      gate,
      status: GateStatus.UNKNOWN,
      message: 'Phase information not available',
      timestamp,
      tick
    };
  }
  
  const isTransitioning = metrics.previousPhase !== undefined && 
                          metrics.previousPhase !== metrics.phase;
  
  return {
    gate,
    status: GateStatus.PASS,
    ring,
    message: isTransitioning
      ? `Transitioning from ${metrics.previousPhase} to ${metrics.phase}`
      : `Stable in phase ${metrics.phase}`,
    metrics: { phase: metrics.phase, previousPhase: metrics.previousPhase },
    timestamp,
    tick
  };
}

/**
 * Map of gates to their evaluators
 */
export const GATE_EVALUATORS: Record<M0Gate, GateEvaluator> = {
  [M0Gate.DEFORMATION]: evaluateDeformation,
  [M0Gate.COHERENCE]: evaluateCoherence,
  [M0Gate.TENSION]: evaluateTension,
  [M0Gate.MEMORY]: evaluateMemory,
  [M0Gate.EXECUTION]: evaluateExecution,
  [M0Gate.GOVERNANCE]: evaluateGovernance,
  [M0Gate.CHANNEL_CAPACITY]: evaluateChannelCapacity,
  [M0Gate.ARBITRATION]: evaluateArbitration,
  [M0Gate.SELECTION_BALANCE]: evaluateSelectionBalance,
  [M0Gate.PHASE_TRANSITION]: evaluatePhaseTransition
};

/**
 * Evaluate all M0 gates
 * 
 * @provenance server/novaoracle/enforcement/gate-evaluators.ts::evaluateAllGates
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 * 
 * @param metrics - Current organism metrics
 * @param tick - Current tick number
 * @param timestamp - Timestamp for deterministic evaluation
 * @returns Complete evaluation result for all gates
 */
export function evaluateAllGates(metrics: GateMetrics, tick: number, timestamp: number): M0EvaluationResult {
  const gates: GateResult[] = [];
  let passCount = 0;
  let failCount = 0;
  let unknownCount = 0;
  let highest: GateSeverity | undefined = undefined;
  
  for (const gate of M0_GATES_ORDERED) {
    const evaluator = GATE_EVALUATORS[gate];
    const result = evaluator(metrics, tick, timestamp);
    gates.push(result);
    
    switch (result.status) {
      case GateStatus.PASS:
        passCount++;
        break;
      case GateStatus.FAIL:
        failCount++;
        highest = maxSeverity(highest, result.severity);
        break;
      case GateStatus.UNKNOWN:
        unknownCount++;
        break;
    }
  }
  
  return {
    gates,
    allPassed: failCount === 0 && unknownCount === 0,
    passCount,
    failCount,
    unknownCount,
    maxSeverity: highest,
    timestamp,
    tick
  };
}

/**
 * Evaluate a single gate by name
 * 
 * @l5-compliant Pure function, no side effects - timestamp passed in for determinism
 */
export function evaluateGate(gate: M0Gate, metrics: GateMetrics, tick: number, timestamp: number): GateResult {
  const evaluator = GATE_EVALUATORS[gate];
  return evaluator(metrics, tick, timestamp);
}
