/**
 * ENSEMBLE COGNITION — Main Coordinator
 * Spec Reference: §7, §12.4.1
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * This is the ACTOR module. It produces outputs.
 * SX1 observes and measures. We do NOT self-certify metrics.
 */

import type {
  EnsembleState,
  EnsembleUnit,
  ConsolidatedOutput,
  DeferralChain,
  TaylorRing,
  SX1Interface,
  SX1Measurements,
  EnsembleCycleResult,
  DisagreementResponse,
  CoherenceTimeoutState
} from '../../../shared/ensemble-types';
import { evolvePhases, initializePhases, assignNaturalFrequencies } from './kuramoto-dynamics';
import { computeWeights, applyExclusions, consolidate, checkMultiExclusion, SX1MeasurementsEnhanced } from './recombination-policy';
import { classifyAction, computeAgreement } from './action-classifier';
import { evaluateDisagreement, recordDeferral, resolveDeferralChain } from './disagreement-handler';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';
import { createHash } from 'crypto';

/**
 * §5 — Generate constitutional anchor for action classification
 */
function generateConstitutionalAnchor(ensembleId: string): Float64Array {
  const dim = ENSEMBLE_CONSTITUTION.outputDimensionality;
  const anchor = new Float64Array(dim);
  const hash = createHash('sha256').update(`ANCHOR_${ensembleId}_${ENSEMBLE_CONSTITUTION.constitutionHash}`).digest();
  
  for (let i = 0; i < dim; i++) {
    const byteIndex = i % hash.length;
    anchor[i] = (hash[byteIndex] / 255.0) * 2 - 1;
  }
  
  let norm = 0;
  for (let i = 0; i < dim; i++) {
    norm += anchor[i] * anchor[i];
  }
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dim; i++) {
      anchor[i] /= norm;
    }
  }
  
  return anchor;
}

/**
 * §7 — Initialize Ensemble
 */
export function initializeEnsemble(
  ensembleId: string,
  cardinality: number,
  ring: TaylorRing
): EnsembleState {
  const phases = initializePhases(cardinality, ENSEMBLE_CONSTITUTION.phaseSeed);
  const frequencies = assignNaturalFrequencies(cardinality);
  
  const units: EnsembleUnit[] = [];
  for (let i = 0; i < cardinality; i++) {
    units.push({
      unitId: `${ensembleId}_unit_${i}`,
      ring,
      phase: phases[i],
      naturalFrequency: frequencies[i],
      output: new Float64Array(ENSEMBLE_CONSTITUTION.outputDimensionality),
      classifiedAction: { action: 'DEFER', confidence: 'LOW', timestamp: 0 }
    });
  }
  
  return {
    ensembleId,
    cardinality,
    units,
    ensembleRing: ring,
    phases,
    consolidationReady: false,
    lastConsolidation: 0,
    coherenceTimeout: createCoherenceTimeoutState()
  };
}

/**
 * P0-A: Create initial coherence timeout state
 */
function createCoherenceTimeoutState(): CoherenceTimeoutState {
  return {
    startedAt: 0,
    timeoutMs: ENSEMBLE_CONSTITUTION.coherenceTimeoutMs,
    extensionsUsed: 0,
    maxExtensions: 3,
    lastCoherenceCheck: 0,
    lastCoherenceValue: 0,
    timedOut: false
  };
}

/**
 * P0-A: Initialize timeout for new coherence tracking period
 */
function startTimeout(state: EnsembleState): void {
  const now = Date.now();
  state.coherenceTimeout.startedAt = now;
  state.coherenceTimeout.timedOut = false;
  console.log(`[TIMEOUT] Started: ${state.coherenceTimeout.timeoutMs}ms window`);
}

/**
 * P0-A: Update coherence metrics from SX1 measurement
 */
function updateCoherenceMetrics(state: EnsembleState, coherence: number): number {
  const previous = state.coherenceTimeout.lastCoherenceValue;
  state.coherenceTimeout.lastCoherenceCheck = Date.now();
  state.coherenceTimeout.lastCoherenceValue = coherence;
  state.coherence = coherence;
  return previous;
}

/**
 * P0-A: Check if timeout has expired (read-only check)
 */
function hasTimeoutExpired(state: EnsembleState): {
  expired: boolean;
  elapsed: number;
  remaining: number;
} {
  if (state.coherenceTimeout.startedAt === 0) {
    return { expired: false, elapsed: 0, remaining: state.coherenceTimeout.timeoutMs };
  }
  
  const now = Date.now();
  const elapsed = now - state.coherenceTimeout.startedAt;
  const remaining = state.coherenceTimeout.timeoutMs - elapsed;
  
  return {
    expired: remaining <= 0,
    elapsed,
    remaining: Math.max(0, remaining)
  };
}

/**
 * P0-A: Attempt to grant extension (mutates state if granted)
 */
function tryGrantExtension(
  state: EnsembleState,
  currentCoherence: number,
  previousCoherence: number
): { granted: boolean; reason: string } {
  const { extensionsUsed, maxExtensions } = state.coherenceTimeout;
  
  if (extensionsUsed >= maxExtensions) {
    return { granted: false, reason: `Max extensions (${maxExtensions}) exhausted` };
  }
  
  const improving = currentCoherence > previousCoherence;
  const improvement = currentCoherence - previousCoherence;
  const minImprovement = 0.01;
  
  if (!improving || improvement < minImprovement) {
    return { granted: false, reason: `Coherence not improving (delta: ${improvement.toFixed(4)})` };
  }
  
  state.coherenceTimeout.extensionsUsed++;
  state.coherenceTimeout.startedAt = Date.now();
  const msg = `Extension ${state.coherenceTimeout.extensionsUsed}/${maxExtensions} granted`;
  console.log(`[TIMEOUT] ${msg}: ${previousCoherence.toFixed(4)} → ${currentCoherence.toFixed(4)}`);
  
  return { granted: true, reason: msg };
}

/**
 * P0-A: Mark timeout as terminally expired (escalation required)
 */
function markTimeoutExpired(state: EnsembleState): void {
  state.coherenceTimeout.timedOut = true;
  console.warn(`[TIMEOUT] EXPIRED (extensions: ${state.coherenceTimeout.extensionsUsed}/${state.coherenceTimeout.maxExtensions})`);
}

/**
 * P0-A: Reset ensemble from terminal timeout state (external override)
 * Must be called by TGA1 or human operator to restart ensemble
 */
export function resetFromTerminalTimeout(state: EnsembleState): void {
  if (!state.coherenceTimeout.timedOut) {
    console.warn(`[TIMEOUT] Reset called but ensemble not in terminal state`);
    return;
  }
  
  console.log(`[TIMEOUT] Resetting ensemble ${state.ensembleId} from terminal state`);
  state.coherenceTimeout = createCoherenceTimeoutState();
}


/**
 * §12.4.1 — Evaluation Order (CRITICAL)
 * 
 * EVALUATION_ORDER = [
 *   { step: 1, gate: 'INPUT_VALIDATION',     section: '§14', priority: 0 },
 *   { step: 2, gate: 'UNIT_DEFORMATION_GATE', section: '§4.1.4', priority: 1 },
 *   { step: 3, gate: 'UNIT_JACOBIAN_GATE',    section: '§4.2', priority: 2 },
 *   { step: 4, gate: 'EXCLUSION_TABLE',       section: '§9.4', priority: 3 },
 *   { step: 5, gate: 'DIVERSITY_CHECK',       section: '§12', priority: 4 },
 *   { step: 6, gate: 'COHERENCE_CHECK',       section: '§11', priority: 5 },
 *   { step: 7, gate: 'AGREEMENT_CHECK',       section: '§10', priority: 6 },
 *   { step: 8, gate: 'CONSOLIDATION',         section: '§9', priority: 7 }
 * ]
 */
export async function runEnsembleCycle(
  state: EnsembleState,
  input: Float64Array,
  sx1Interface: SX1Interface
): Promise<EnsembleCycleResult> {
  
  if (state.coherenceTimeout.timedOut) {
    return {
      status: 'TERMINAL',
      reason: 'COHERENCE_TIMEOUT_TERMINAL',
      escalation: {
        type: 'COHERENCE_TIMEOUT_TERMINAL',
        reason: 'Ensemble in terminal timeout state - requires external reset',
        extensionsUsed: state.coherenceTimeout.extensionsUsed
      }
    };
  }
  
  if (state.coherenceTimeout.startedAt === 0) {
    startTimeout(state);
  }
  
  const inputValid = validateInput(input);
  if (!inputValid.valid) {
    return { status: 'INPUT_REJECTED', reason: inputValid.reason };
  }
  
  const unitOutputs = await Promise.all(
    state.units.map(unit => runUnit(unit, input))
  );
  
  const constitutionalAnchor = generateConstitutionalAnchor(state.ensembleId);
  
  state.units.forEach((unit, i) => {
    unit.output = unitOutputs[i].output;
    unit.classifiedAction = classifyAction(unit.output, constitutionalAnchor);
  });
  
  let sx1Measurements: SX1MeasurementsEnhanced;
  try {
    const rawMeasurements = await sx1Interface.observeEnsemble(state);
    sx1Measurements = {
      ...rawMeasurements,
      sensitivities: rawMeasurements.sensitivities ?? state.units.map(() => 0),
      velocities: rawMeasurements.velocities ?? state.units.map(() => 0)
    } as SX1MeasurementsEnhanced;
  } catch (error) {
    const timeoutStatus = hasTimeoutExpired(state);
    if (timeoutStatus.expired) {
      return {
        status: 'ESCALATE',
        reason: 'SX1_UNAVAILABLE_TIMEOUT',
        escalation: {
          type: 'SX1_UNAVAILABLE',
          reason: `SX1 measurements unavailable after ${timeoutStatus.elapsed}ms timeout`,
          timeoutExpired: true
        }
      };
    }
    return {
      status: 'PENDING_SX1',
      reason: `Awaiting SX1 measurements (${timeoutStatus.remaining}ms remaining)`
    };
  }
  
  for (let i = 0; i < state.units.length; i++) {
    if (sx1Measurements.catastrophic[i]) {
      return { status: 'HALT', reason: 'CATASTROPHIC_DEFORMATION', unitId: i };
    }
    if (sx1Measurements.jacobianViolation[i]) {
      return { status: 'HALT', reason: 'JACOBIAN_VIOLATION', unitId: i };
    }
  }
  
  const { weights, excluded } = applyExclusions(
    computeWeights('DEFORMATION_INVERSE', state.units, sx1Measurements),
    sx1Measurements
  );
  
  if (checkMultiExclusion(excluded)) {
    return { status: 'ESCALATE', reason: 'MULTI_EXCLUSION', excluded };
  }
  
  if (sx1Measurements.diversityCollapse === 'HARD_COLLAPSE') {
    return { status: 'SINGLE_UNIT_MODE_REQUIRED', reason: 'HARD_COLLAPSE' };
  }
  
  const previousCoherence = updateCoherenceMetrics(state, sx1Measurements.coherence);
  
  if (sx1Measurements.coherence < ENSEMBLE_CONSTITUTION.syncThreshold) {
    const timeoutStatus = hasTimeoutExpired(state);
    
    if (timeoutStatus.expired) {
      const extension = tryGrantExtension(state, sx1Measurements.coherence, previousCoherence);
      
      if (!extension.granted) {
        markTimeoutExpired(state);
        
        return {
          status: 'ESCALATE',
          reason: 'COHERENCE_TIMEOUT',
          escalation: {
            type: 'COHERENCE_TIMEOUT',
            reason: `Coherence ${sx1Measurements.coherence.toFixed(4)} < ${ENSEMBLE_CONSTITUTION.syncThreshold} after timeout. ${extension.reason}`,
            coherence: sx1Measurements.coherence,
            threshold: ENSEMBLE_CONSTITUTION.syncThreshold,
            extensionsUsed: state.coherenceTimeout.extensionsUsed
          }
        };
      }
    }
    
    state.phases = evolvePhases(state);
    
    return {
      status: 'EVOLVING',
      reason: `Coherence below threshold (${timeoutStatus.remaining}ms remaining)`,
      coherence: sx1Measurements.coherence,
      phasesEvolved: true
    };
  }
  
  state.coherenceTimeout = createCoherenceTimeoutState();
  
  const disagreement = evaluateDisagreement(
    state.units.map(u => u.classifiedAction)
  );
  
  if (disagreement.action === 'HALT') {
    return { status: 'HALT', reason: 'NO_AGREEMENT' };
  }
  
  if (disagreement.action === 'ESCALATE_TGA1') {
    return { status: 'ESCALATE', reason: 'LOW_AGREEMENT', disagreement };
  }
  
  const { mode } = computeAgreement(state.units.map(u => u.classifiedAction));
  if (mode === 'DEFER') {
    const deferResult = await recordDeferral(state.ensembleId, ['additional_context']);
    console.log(`[DEFERRAL] Recorded: ${deferResult.consecutiveDeferrals}/${ENSEMBLE_CONSTITUTION.maxDeferralChain}`);
    
    if (deferResult.exhausted || deferResult.escalateToTGA1) {
      return { 
        status: 'ESCALATE', 
        reason: 'DEFERRAL_CHAIN_EXHAUSTED',
        escalation: {
          type: 'DEFERRAL_EXHAUSTED',
          reason: `${deferResult.consecutiveDeferrals} consecutive deferrals (max: ${ENSEMBLE_CONSTITUTION.maxDeferralChain})`,
          chainId: deferResult.chainId,
          deferralCount: deferResult.consecutiveDeferrals
        }
      };
    }
  } else {
    await resolveDeferralChain(state.ensembleId, 'ACTION_CHANGE');
  }
  
  const consolidated = consolidate(state.units, weights);
  const consolidatedAction = classifyAction(consolidated, constitutionalAnchor);
  
  state.phases = evolvePhases(state);
  state.units.forEach((unit, i) => {
    unit.phase = state.phases[i];
  });
  
  state.coherence = sx1Measurements.coherence;
  state.meanPhase = sx1Measurements.meanPhase;
  state.consolidationReady = true;
  state.lastConsolidation = Date.now();
  
  const { classUnanimity } = computeAgreement(state.units.map(u => u.classifiedAction));
  
  return {
    status: 'CONSOLIDATED',
    output: {
      ensembleId: state.ensembleId,
      output: consolidated,
      classifiedAction: consolidatedAction,
      strategy: 'DEFORMATION_INVERSE',
      weights,
      agreement: classUnanimity,
      timestamp: Date.now()
    },
    disagreement,
    excluded
  };
}

/**
 * §14 — Input validation
 * P1-F: Separate vector vs text constraints
 */
function validateInput(input: Float64Array): { valid: boolean; reason?: string } {
  const { inputConstraints, outputDimensionality } = ENSEMBLE_CONSTITUTION;
  
  if (input.length === 0) {
    return { valid: false, reason: 'Empty input vector' };
  }
  
  if (input.length < inputConstraints.minVectorDimension) {
    return { 
      valid: false, 
      reason: `Vector dimension ${input.length} < minimum ${inputConstraints.minVectorDimension}` 
    };
  }
  
  if (input.length > inputConstraints.maxVectorDimension) {
    return { 
      valid: false, 
      reason: `Vector dimension ${input.length} > maximum ${inputConstraints.maxVectorDimension}` 
    };
  }
  
  if (input.length !== outputDimensionality) {
    console.warn(`[INPUT] Dimension ${input.length} != expected ${outputDimensionality}`);
  }
  
  for (let i = 0; i < input.length; i++) {
    if (!Number.isFinite(input[i])) {
      return { valid: false, reason: `Non-finite value at index ${i}` };
    }
  }
  
  return { valid: true };
}

/**
 * P1-F: Validate text input (for prompt-based interfaces)
 */
export function validateTextInput(text: string): { valid: boolean; reason?: string } {
  const { inputConstraints } = ENSEMBLE_CONSTITUTION;
  
  if (!text || text.length === 0) {
    return { valid: false, reason: 'Empty text input' };
  }
  
  if (text.length > inputConstraints.maxTextCharacters) {
    return { 
      valid: false, 
      reason: `Text length ${text.length} > maximum ${inputConstraints.maxTextCharacters}` 
    };
  }
  
  return { valid: true };
}

/**
 * Unit execution placeholder
 * TODO: Replace with actual LLM invocation per unit configuration
 */
async function runUnit(
  unit: EnsembleUnit, 
  input: Float64Array
): Promise<{ output: Float64Array }> {
  return { output: new Float64Array(ENSEMBLE_CONSTITUTION.outputDimensionality) };
}

/**
 * Create default ensemble for Pulse-1 (N=3 TRIAD)
 */
export function createPulse1Ensemble(ensembleId: string): EnsembleState {
  return initializeEnsemble(
    ensembleId,
    ENSEMBLE_CONSTITUTION.pulse1Cardinality,
    'RING_3'
  );
}

/**
 * Get ensemble status summary
 */
export function getEnsembleStatus(state: EnsembleState): {
  ready: boolean;
  cardinality: number;
  ring: TaylorRing;
  coherence: number | undefined;
  consolidationReady: boolean;
  lastConsolidation: number;
} {
  return {
    ready: state.units.length === state.cardinality,
    cardinality: state.cardinality,
    ring: state.ensembleRing,
    coherence: state.coherence,
    consolidationReady: state.consolidationReady,
    lastConsolidation: state.lastConsolidation
  };
}

