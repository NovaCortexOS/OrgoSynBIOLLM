/**
 * Policy Observer Module - L5 Compliant Constitutional Monitoring
 * 
 * @l5-compliant All components are observer-only with no actuation capability
 */

export {
  PolicyId,
  PolicyFlagState,
  ALL_POLICIES,
  POLICY_DESCRIPTIONS,
  POLICY_DEFAULT_SEVERITY,
  DEFAULT_POLICY_CONFIGS,
  type PolicyFlag,
  type PolicyObservation,
  type PolicyMetrics,
  type PolicyObserver,
  type PolicyConfig
} from './policy-types';

export {
  observeEpistemicDivergence,
  observeConstitutionalFailure,
  observeInternalAnomaly,
  observeResourceExhaustion,
  observeTemporalViolation,
  observeBoundaryBreach,
  observeCoherenceDecay,
  observeAuthorityEscalation,
  POLICY_OBSERVERS,
  observeAllPolicies,
  observePolicy
} from './policy-observers';

export {
  PolicyFlagRegistry,
  getPolicyFlagRegistry,
  resetPolicyFlagRegistry,
  type FlagHistoryRecord,
  type PolicyRegistryState
} from './policy-registry';

export {
  TimeoutAlertLevel,
  CoherenceTimeoutTracker,
  getCoherenceTimeoutTracker,
  resetCoherenceTimeoutTracker,
  type TrackedOperation,
  type TimeoutAlert,
  type TimeoutConfig
} from './coherence-timeout';

export {
  EscalationStage,
  EscalationPriority,
  EscalationChannel,
  getEscalationChannel,
  resetEscalationChannel,
  type EscalationRequest,
  type EscalationTransition,
  type EscalationConfig
} from './escalation-channel';
