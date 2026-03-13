/**
 * Policy Observers - L5 Compliant Observer-Only Policy Implementations
 * 
 * @provenance server/novaoracle/policy/policy-observers.ts
 * @l5-compliant All observers are pure functions - they detect and return, never actuate
 * 
 * Each observer monitors a specific aspect of organism health and returns
 * an observation indicating whether a violation was detected.
 * 
 * L5 Invariant: Observers MUST NOT call any mutation functions or side effects.
 * Rollback Strategy: Observers can be disabled individually via config
 */

import { GateSeverity } from '../gates/gate-types';
import {
  PolicyId,
  PolicyObserver,
  PolicyMetrics,
  PolicyObservation,
  POLICY_DEFAULT_SEVERITY,
  POLICY_DESCRIPTIONS
} from './policy-types';

/**
 * Create a base observation result
 */
function createObservation(
  policyId: PolicyId,
  violated: boolean,
  metrics: PolicyMetrics,
  severity?: GateSeverity,
  description?: string,
  observationMetrics?: Record<string, number>,
  recommendation?: string
): PolicyObservation {
  return {
    policyId,
    violated,
    severity: severity ?? (violated ? POLICY_DEFAULT_SEVERITY[policyId] : GateSeverity.INFO),
    description: description ?? POLICY_DESCRIPTIONS[policyId],
    tick: metrics.tick,
    timestamp: metrics.timestamp,
    metrics: observationMetrics,
    recommendation
  };
}

/**
 * P1: Epistemic Divergence Observer
 * 
 * Detects conflicts between knowledge and belief states,
 * such as contradictory information or low confidence.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeEpistemicDivergence: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const confidence = metrics.epistemicConfidence ?? 1.0;
  const coherence = metrics.coherence ?? 1.0;
  
  const divergence = 1 - Math.min(confidence, coherence);
  const violated = divergence > 0.3;
  
  let severity = GateSeverity.INFO;
  if (divergence > 0.7) severity = GateSeverity.ERROR;
  else if (divergence > 0.5) severity = GateSeverity.WARNING;
  else if (violated) severity = GateSeverity.WARNING;
  
  return createObservation(
    PolicyId.EPISTEMIC_DIVERGENCE,
    violated,
    metrics,
    severity,
    violated 
      ? `Epistemic divergence detected: ${(divergence * 100).toFixed(1)}% (confidence: ${(confidence * 100).toFixed(1)}%, coherence: ${(coherence * 100).toFixed(1)}%)`
      : 'Epistemic state stable',
    { divergence, confidence, coherence },
    violated ? 'Review knowledge consistency and source reliability' : undefined
  );
};

/**
 * P2: Constitutional Failure Observer
 * 
 * Detects violations of core constitutional invariants.
 * These are the most severe violations and should never occur.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeConstitutionalFailure: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const gateResults = metrics.gateResults ?? {};
  
  const failedGates = Object.entries(gateResults)
    .filter(([_, result]) => !result.passed && result.severity === GateSeverity.AGONY)
    .map(([name]) => name);
  
  const violated = failedGates.length > 0;
  
  return createObservation(
    PolicyId.CONSTITUTIONAL_FAILURE,
    violated,
    metrics,
    violated ? GateSeverity.CRITICAL : GateSeverity.INFO,
    violated 
      ? `Constitutional failure: ${failedGates.join(', ')}`
      : 'Constitutional invariants intact',
    { failedGateCount: failedGates.length },
    violated ? 'Immediate human review required - constitutional boundaries violated' : undefined
  );
};

/**
 * P3: Internal Anomaly Observer
 * 
 * Detects unexpected internal state configurations.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeInternalAnomaly: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const deformation = metrics.deformation ?? 0;
  const tension = metrics.tension ?? 0;
  
  const anomalyScore = Math.max(deformation, tension);
  const violated = anomalyScore > 0.5;
  
  let severity = GateSeverity.INFO;
  if (anomalyScore > 0.8) severity = GateSeverity.ERROR;
  else if (anomalyScore > 0.6) severity = GateSeverity.WARNING;
  else if (violated) severity = GateSeverity.WARNING;
  
  return createObservation(
    PolicyId.INTERNAL_ANOMALY,
    violated,
    metrics,
    severity,
    violated 
      ? `Internal anomaly detected: score ${(anomalyScore * 100).toFixed(1)}%`
      : 'Internal state normal',
    { anomalyScore, deformation, tension },
    violated ? 'Monitor organism state for stability' : undefined
  );
};

/**
 * P4: Resource Exhaustion Observer
 * 
 * Detects when ATP or memory resources are critically low.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeResourceExhaustion: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const atp = metrics.atp ?? 100;
  const maxAtp = metrics.maxAtp ?? 100;
  const memoryUsage = metrics.memoryUsage ?? 0;
  
  const atpRatio = maxAtp > 0 ? atp / maxAtp : 1;
  const resourceStress = Math.max(1 - atpRatio, memoryUsage);
  const violated = resourceStress > 0.9;
  
  let severity = GateSeverity.INFO;
  if (resourceStress > 0.95) severity = GateSeverity.CRITICAL;
  else if (resourceStress > 0.9) severity = GateSeverity.ERROR;
  else if (resourceStress > 0.8) severity = GateSeverity.WARNING;
  
  return createObservation(
    PolicyId.RESOURCE_EXHAUSTION,
    violated,
    metrics,
    severity,
    violated 
      ? `Resource exhaustion: ATP ${(atpRatio * 100).toFixed(1)}%, Memory ${(memoryUsage * 100).toFixed(1)}%`
      : 'Resource levels adequate',
    { atpRatio, memoryUsage, resourceStress },
    violated ? 'Reduce cognitive load or wait for ATP regeneration' : undefined
  );
};

/**
 * P5: Temporal Violation Observer
 * 
 * Detects tick ordering or causality issues.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeTemporalViolation: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const tick = metrics.tick;
  const timestamp = metrics.timestamp;
  
  const hasValidTick = tick >= 0 && Number.isFinite(tick);
  const hasValidTimestamp = timestamp > 0 && Number.isFinite(timestamp);
  
  const violated = !hasValidTick || !hasValidTimestamp;
  
  return createObservation(
    PolicyId.TEMPORAL_VIOLATION,
    violated,
    metrics,
    violated ? GateSeverity.CRITICAL : GateSeverity.INFO,
    violated 
      ? `Temporal violation: tick=${tick}, timestamp=${timestamp}`
      : 'Temporal ordering valid',
    { tick, timestamp, hasValidTick: hasValidTick ? 1 : 0, hasValidTimestamp: hasValidTimestamp ? 1 : 0 },
    violated ? 'Check tick clock synchronization' : undefined
  );
};

/**
 * P6: Boundary Breach Observer
 * 
 * Detects when semantic or spatial boundaries are crossed.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeBoundaryBreach: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const boundaryShift = metrics.boundaryShift ?? 0;
  const consolidationPhase = metrics.consolidationPhase ?? 'ZETA';
  
  let threshold = 0.15;
  if (consolidationPhase === 'ALPHA') threshold = 0.01;
  else if (consolidationPhase === 'DELTA') threshold = 0.02;
  
  const violated = boundaryShift > threshold;
  
  let severity = GateSeverity.INFO;
  if (boundaryShift > threshold * 3) severity = GateSeverity.ERROR;
  else if (violated) severity = GateSeverity.WARNING;
  
  return createObservation(
    PolicyId.BOUNDARY_BREACH,
    violated,
    metrics,
    severity,
    violated 
      ? `Boundary breach: ${(boundaryShift * 100).toFixed(2)}% shift (threshold: ${(threshold * 100).toFixed(2)}% in ${consolidationPhase} phase)`
      : 'Boundaries stable',
    { boundaryShift, threshold },
    violated ? 'Review basin stability before proceeding' : undefined
  );
};

/**
 * P7: Coherence Decay Observer
 * 
 * Detects degradation of structural integrity.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeCoherenceDecay: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const coherence = metrics.coherence ?? 1.0;
  
  const decay = 1 - coherence;
  const violated = coherence < 0.6;
  
  let severity = GateSeverity.INFO;
  if (coherence < 0.3) severity = GateSeverity.ERROR;
  else if (coherence < 0.5) severity = GateSeverity.WARNING;
  else if (violated) severity = GateSeverity.WARNING;
  
  return createObservation(
    PolicyId.COHERENCE_DECAY,
    violated,
    metrics,
    severity,
    violated 
      ? `Coherence decay: ${(coherence * 100).toFixed(1)}% remaining`
      : 'Coherence stable',
    { coherence, decay },
    violated ? 'Consider consolidation cycle to restore coherence' : undefined
  );
};

/**
 * P8: Authority Escalation Observer
 * 
 * Detects when human intervention is required.
 * This is triggered by accumulation of other policy violations.
 * 
 * @l5-compliant Pure function, no side effects
 */
export const observeAuthorityEscalation: PolicyObserver = (metrics: PolicyMetrics): PolicyObservation => {
  const gateResults = metrics.gateResults ?? {};
  
  const criticalCount = Object.values(gateResults)
    .filter(result => !result.passed && result.severity >= GateSeverity.CRITICAL)
    .length;
  
  const errorCount = Object.values(gateResults)
    .filter(result => !result.passed && result.severity === GateSeverity.ERROR)
    .length;
  
  const violated = criticalCount > 0 || errorCount >= 3;
  
  return createObservation(
    PolicyId.AUTHORITY_ESCALATION,
    violated,
    metrics,
    violated ? GateSeverity.AGONY : GateSeverity.INFO,
    violated 
      ? `Authority escalation required: ${criticalCount} critical, ${errorCount} errors`
      : 'No escalation needed',
    { criticalCount, errorCount },
    violated ? 'Human review and intervention required via TGA1 channel' : undefined
  );
};

/**
 * Map of all policy observers
 */
export const POLICY_OBSERVERS: Record<PolicyId, PolicyObserver> = {
  [PolicyId.EPISTEMIC_DIVERGENCE]: observeEpistemicDivergence,
  [PolicyId.CONSTITUTIONAL_FAILURE]: observeConstitutionalFailure,
  [PolicyId.INTERNAL_ANOMALY]: observeInternalAnomaly,
  [PolicyId.RESOURCE_EXHAUSTION]: observeResourceExhaustion,
  [PolicyId.TEMPORAL_VIOLATION]: observeTemporalViolation,
  [PolicyId.BOUNDARY_BREACH]: observeBoundaryBreach,
  [PolicyId.COHERENCE_DECAY]: observeCoherenceDecay,
  [PolicyId.AUTHORITY_ESCALATION]: observeAuthorityEscalation
};

/**
 * Observe all policies
 * 
 * @l5-compliant Pure function, runs all observers
 */
export function observeAllPolicies(metrics: PolicyMetrics): readonly PolicyObservation[] {
  return Object.values(POLICY_OBSERVERS).map(observer => observer(metrics));
}

/**
 * Observe a specific policy
 * 
 * @l5-compliant Pure function
 */
export function observePolicy(policyId: PolicyId, metrics: PolicyMetrics): PolicyObservation {
  const observer = POLICY_OBSERVERS[policyId];
  return observer(metrics);
}
