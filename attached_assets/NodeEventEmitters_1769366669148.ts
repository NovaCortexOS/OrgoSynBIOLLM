/**
 * Node Event Emitters
 * ===================
 * 
 * Integration adapters that connect existing modules to the Oracle Event Bus.
 * Each emitter provides a typed interface for publishing node-specific events.
 * 
 * These are the "nerve endings" that let each node communicate with NovaOracle.
 */

import {
  OracleEventBus,
  getEventBus
} from './OracleEventBus';
import {
  EventSource,
  EventPriority,
  EventSeverity,
  CrisisLevel,
  XiConsolidationPayload,
  XiDriftPayload,
  XiConfidencePayload,
  XT5ProposalPayload,
  NSEExecutionPayload,
  NICSGatePayload,
  CCIPVerdictPayload,
  GovernanceAlertPayload,
  OracleRecommendationPayload,
  OracleMetacognitionPayload
} from './eventBusTypes';

// =============================================================================
// BASE EMITTER
// =============================================================================

export abstract class NodeEventEmitter {
  protected bus: OracleEventBus;
  protected source: EventSource;
  
  constructor(
    nodeId: string,
    nodeRole: string,
    component?: string,
    bus?: OracleEventBus
  ) {
    this.bus = bus || getEventBus();
    this.source = {
      nodeId,
      nodeRole,
      component,
      instanceId: `${nodeId}-${Date.now()}`
    };
  }
  
  protected emit(
    category: Parameters<OracleEventBus['emit']>[0],
    type: Parameters<OracleEventBus['emit']>[1],
    payload: unknown,
    options: {
      priority?: EventPriority;
      severity?: EventSeverity;
      crisisLevel?: CrisisLevel;
      traceId?: string;
      parentEventId?: string;
      tags?: string[];
    } = {}
  ): string {
    return this.bus.emit(category, type, this.source, payload, options);
  }
  
  getSource(): EventSource {
    return { ...this.source };
  }
}

// =============================================================================
// XI MEMORY EMITTER
// =============================================================================

/**
 * Xi Memory Bank Event Emitter
 * 
 * Publishes epistemic events:
 * - Consolidation lifecycle (started, completed, failed)
 * - Trace sealing
 * - Cognition derivation
 * - Drift detection
 * - Confidence updates
 * - Boundary violations
 */
export class XiEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'XI_MEMORY_BANK',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'XI_MEMORY_BANK', 'XiMemoryBank', bus);
  }
  
  // Consolidation Events
  
  consolidationStarted(
    type: 'MICRO' | 'MACRO' | 'DEEP',
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_CONSOLIDATION_STARTED',
      { consolidationType: type, phase: 'ALPHA', startedAt: Date.now() },
      {
        priority: type === 'DEEP' ? 'HIGH' : 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['consolidation', type.toLowerCase()]
      }
    );
  }
  
  consolidationCompleted(payload: XiConsolidationPayload, traceId?: string): string {
    return this.emit(
      'EPISTEMIC',
      'XI_CONSOLIDATION_COMPLETED',
      payload,
      {
        priority: 'NORMAL',
        severity: payload.integrityPassed ? 'INFO' : 'WARNING',
        traceId,
        tags: ['consolidation', payload.consolidationType.toLowerCase()]
      }
    );
  }
  
  consolidationFailed(
    type: 'MICRO' | 'MACRO' | 'DEEP',
    phase: string,
    error: string,
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_CONSOLIDATION_FAILED',
      { consolidationType: type, phase, error, failedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'ERROR',
        crisisLevel: type === 'DEEP' ? 'TIER_2_YELLOW' : undefined,
        traceId,
        tags: ['consolidation', 'failure']
      }
    );
  }
  
  // Trace Events
  
  traceSealed(
    traceHash: string,
    pattern: string,
    regime: string,
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_TRACE_SEALED',
      { traceHash, pattern, regime, sealedAt: Date.now() },
      {
        priority: 'LOW',
        severity: 'INFO',
        traceId,
        tags: ['trace', pattern, regime]
      }
    );
  }
  
  // Cognition Events
  
  cognitionDerived(
    pattern: string,
    regime: string,
    sampleCount: number,
    merkleRoot: string,
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_COGNITION_DERIVED',
      { pattern, regime, sampleCount, merkleRoot, derivedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['cognition', pattern, regime]
      }
    );
  }
  
  // Drift Events
  
  driftDetected(payload: XiDriftPayload, traceId?: string): string {
    const severity: EventSeverity = payload.deviation > 0.2 ? 'WARNING' : 'INFO';
    const crisis: CrisisLevel | undefined = payload.deviation > 0.3 ? 'TIER_2_YELLOW' : undefined;
    
    return this.emit(
      'EPISTEMIC',
      'XI_DRIFT_DETECTED',
      payload,
      {
        priority: crisis ? 'HIGH' : 'NORMAL',
        severity,
        crisisLevel: crisis,
        traceId,
        tags: ['drift', payload.driftType.toLowerCase()]
      }
    );
  }
  
  // Confidence Events
  
  confidenceUpdate(payload: XiConfidencePayload, traceId?: string): string {
    return this.emit(
      'EPISTEMIC',
      'XI_CONFIDENCE_UPDATE',
      payload,
      {
        priority: 'LOW',
        severity: 'INFO',
        traceId,
        tags: ['confidence', payload.pattern, payload.regime]
      }
    );
  }
  
  // Similarity Events
  
  similarityQuery(
    queryPattern: string,
    resultsCount: number,
    topSimilarity: number,
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_SIMILARITY_QUERY',
      { queryPattern, resultsCount, topSimilarity, queriedAt: Date.now() },
      {
        priority: 'DIAGNOSTIC',
        severity: 'DEBUG',
        traceId,
        tags: ['similarity']
      }
    );
  }
  
  // Boundary Violation Events
  
  boundaryViolation(
    checkType: string,
    details: string,
    traceId?: string
  ): string {
    return this.emit(
      'EPISTEMIC',
      'XI_BOUNDARY_VIOLATION',
      { checkType, details, detectedAt: Date.now() },
      {
        priority: 'CRITICAL',
        severity: 'ERROR',
        crisisLevel: 'TIER_1_RED',
        traceId,
        tags: ['boundary', 'violation', checkType]
      }
    );
  }
}

// =============================================================================
// XT5 MOTOR LEARNING EMITTER
// =============================================================================

/**
 * XT5 Motor Learning Event Emitter
 * 
 * Publishes motor adaptation events:
 * - Proposal generation
 * - Proposal approval/rejection
 * - Parameter application
 * - Error attribution
 */
export class XT5EventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'XT5_ADAPTATION_ENGINE',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'XT5_ADAPTATION_ENGINE', 'XT5MotorLearningEngine', bus);
  }
  
  proposalGenerated(payload: XT5ProposalPayload, traceId?: string): string {
    return this.emit(
      'MOTOR',
      'XT5_PROPOSAL_GENERATED',
      payload,
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['proposal', payload.parameter]
      }
    );
  }
  
  proposalApproved(
    proposalId: string,
    approvedBy: string,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'XT5_PROPOSAL_APPROVED',
      { proposalId, approvedBy, approvedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['proposal', 'approved']
      }
    );
  }
  
  proposalRejected(
    proposalId: string,
    rejectedBy: string,
    reason: string,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'XT5_PROPOSAL_REJECTED',
      { proposalId, rejectedBy, reason, rejectedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['proposal', 'rejected']
      }
    );
  }
  
  parameterApplied(
    parameter: string,
    previousValue: number,
    newValue: number,
    proposalId: string,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'XT5_PARAMETER_APPLIED',
      { parameter, previousValue, newValue, proposalId, appliedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'INFO',
        traceId,
        tags: ['parameter', parameter]
      }
    );
  }
  
  errorAttributed(
    errorType: string,
    parameter: string,
    suggestedDelta: number,
    severity: 'LOW' | 'MEDIUM' | 'HIGH',
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'XT5_ERROR_ATTRIBUTED',
      { errorType, parameter, suggestedDelta, severity, attributedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['error', errorType, parameter]
      }
    );
  }
}

// =============================================================================
// NSE EXECUTION EMITTER
// =============================================================================

/**
 * NSE Execution Core Event Emitter
 * 
 * Publishes execution events:
 * - Execution lifecycle
 * - Slippage detection
 * - Position updates
 * - Risk threshold breaches
 */
export class NSEEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'NSE_EXECUTION_CORE',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'NSE_EXECUTION_CORE', 'RuntimeExecutor', bus);
  }
  
  executionStarted(
    executionId: string,
    pattern: string,
    direction: 'LONG' | 'SHORT',
    size: number,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'NSE_EXECUTION_STARTED',
      { executionId, pattern, direction, size, startedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'INFO',
        traceId,
        tags: ['execution', pattern, direction.toLowerCase()]
      }
    );
  }
  
  executionCompleted(payload: NSEExecutionPayload, traceId?: string): string {
    const severity: EventSeverity = payload.outcome === 'WIN' ? 'INFO' : 
                                     payload.outcome === 'STOPPED' ? 'WARNING' : 'INFO';
    
    return this.emit(
      'MOTOR',
      'NSE_EXECUTION_COMPLETED',
      { ...payload, completedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity,
        traceId,
        tags: ['execution', payload.pattern, payload.outcome?.toLowerCase() || 'unknown']
      }
    );
  }
  
  slippageDetected(
    executionId: string,
    expectedPrice: number,
    actualPrice: number,
    slippageBps: number,
    traceId?: string
  ): string {
    const severity: EventSeverity = slippageBps > 50 ? 'WARNING' : 'INFO';
    
    return this.emit(
      'MOTOR',
      'NSE_SLIPPAGE_DETECTED',
      { executionId, expectedPrice, actualPrice, slippageBps, detectedAt: Date.now() },
      {
        priority: severity === 'WARNING' ? 'HIGH' : 'NORMAL',
        severity,
        traceId,
        tags: ['slippage']
      }
    );
  }
  
  positionUpdated(
    symbol: string,
    previousSize: number,
    newSize: number,
    averagePrice: number,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'NSE_POSITION_UPDATED',
      { symbol, previousSize, newSize, averagePrice, updatedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['position', symbol]
      }
    );
  }
  
  riskThresholdBreach(
    metric: string,
    threshold: number,
    currentValue: number,
    traceId?: string
  ): string {
    return this.emit(
      'MOTOR',
      'NSE_RISK_THRESHOLD_BREACH',
      { metric, threshold, currentValue, breachedAt: Date.now() },
      {
        priority: 'CRITICAL',
        severity: 'ERROR',
        crisisLevel: 'TIER_1_RED',
        traceId,
        tags: ['risk', metric]
      }
    );
  }
}

// =============================================================================
// NICS DAEMON EMITTER
// =============================================================================

/**
 * NICS Daemon Event Emitter
 * 
 * Publishes constitutional events:
 * - Gate pass/block
 * - Mutation approval/denial
 */
export class NICSEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'NICS_DAEMON',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'NICS_DAEMON', 'NICSCore', bus);
  }
  
  gatePassed(payload: NICSGatePayload, traceId?: string): string {
    return this.emit(
      'CONSTITUTIONAL',
      'NICS_GATE_PASSED',
      payload,
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['gate', payload.operation]
      }
    );
  }
  
  gateBlocked(payload: NICSGatePayload, traceId?: string): string {
    return this.emit(
      'CONSTITUTIONAL',
      'NICS_GATE_BLOCKED',
      payload,
      {
        priority: 'HIGH',
        severity: 'WARNING',
        crisisLevel: payload.ringLevel >= 3 ? 'TIER_2_YELLOW' : undefined,
        traceId,
        tags: ['gate', 'blocked', payload.operation]
      }
    );
  }
  
  mutationApproved(
    mutationId: string,
    operation: string,
    nodeId: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'NICS_MUTATION_APPROVED',
      { mutationId, operation, nodeId, approvedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['mutation', 'approved']
      }
    );
  }
  
  mutationDenied(
    mutationId: string,
    operation: string,
    nodeId: string,
    reason: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'NICS_MUTATION_DENIED',
      { mutationId, operation, nodeId, reason, deniedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'WARNING',
        traceId,
        tags: ['mutation', 'denied']
      }
    );
  }
  
  hoxInvariantCheck(
    invariant: string,
    passed: boolean,
    details?: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'HOX_INVARIANT_CHECK',
      { invariant, passed, details, checkedAt: Date.now() },
      {
        priority: passed ? 'LOW' : 'CRITICAL',
        severity: passed ? 'INFO' : 'FATAL',
        crisisLevel: passed ? undefined : 'TIER_1_RED',
        traceId,
        tags: ['hox', invariant]
      }
    );
  }
}

// =============================================================================
// CCIP EMITTER
// =============================================================================

/**
 * CCIP Event Emitter
 * 
 * Publishes IP defense events:
 * - Verdict issuance/expiration
 * - Degradation triggers
 * - Attribution recording
 * - Chain verification
 */
export class CCIPEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'CCIP_LAYER',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'CCIP_LAYER', 'CCIPSystem', bus);
  }
  
  verdictIssued(payload: CCIPVerdictPayload, traceId?: string): string {
    return this.emit(
      'CONSTITUTIONAL',
      'CCIP_VERDICT_ISSUED',
      payload,
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['verdict', payload.securityProfile.toLowerCase()]
      }
    );
  }
  
  verdictExpired(
    verdictId: string,
    nodeId: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'CCIP_VERDICT_EXPIRED',
      { verdictId, nodeId, expiredAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'WARNING',
        traceId,
        tags: ['verdict', 'expired']
      }
    );
  }
  
  degradationTriggered(
    nodeId: string,
    profile: string,
    reason: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'CCIP_DEGRADATION_TRIGGERED',
      { nodeId, profile, reason, triggeredAt: Date.now() },
      {
        priority: 'CRITICAL',
        severity: 'ERROR',
        crisisLevel: 'TIER_1_RED',
        traceId,
        tags: ['degradation', profile.toLowerCase()]
      }
    );
  }
  
  attributionRecorded(
    watermarkHash: string,
    nodeId: string,
    violationType: string,
    severity: string,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'CCIP_ATTRIBUTION_RECORDED',
      { watermarkHash, nodeId, violationType, severity, recordedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'WARNING',
        crisisLevel: severity === 'BREACH' ? 'TIER_1_RED' : 'TIER_2_YELLOW',
        traceId,
        tags: ['attribution', violationType.toLowerCase()]
      }
    );
  }
  
  chainVerified(
    chainLength: number,
    headHash: string,
    valid: boolean,
    traceId?: string
  ): string {
    return this.emit(
      'CONSTITUTIONAL',
      'CCIP_CHAIN_VERIFIED',
      { chainLength, headHash, valid, verifiedAt: Date.now() },
      {
        priority: valid ? 'LOW' : 'CRITICAL',
        severity: valid ? 'INFO' : 'FATAL',
        crisisLevel: valid ? undefined : 'TIER_1_RED',
        traceId,
        tags: ['chain', valid ? 'valid' : 'broken']
      }
    );
  }
}

// =============================================================================
// GOVERNANCE EMITTER
// =============================================================================

/**
 * Governance Event Emitter
 * 
 * Publishes governance-level events:
 * - Alerts
 * - Human overrides
 * - Quorum votes
 * - Crisis management
 */
export class GovernanceEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'DSMETAN_GOVERNANCE',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'DSMETAN_GOVERNANCE', 'DSMetaN', bus);
  }
  
  alertRaised(payload: GovernanceAlertPayload, traceId?: string): string {
    return this.emit(
      'GOVERNANCE',
      'DSMETAN_ALERT_RAISED',
      payload,
      {
        priority: payload.crisisLevel === 'TIER_1_RED' ? 'CRITICAL' : 
                  payload.crisisLevel === 'TIER_2_YELLOW' ? 'HIGH' : 'NORMAL',
        severity: payload.severity,
        crisisLevel: payload.crisisLevel,
        traceId,
        tags: ['alert', payload.alertType]
      }
    );
  }
  
  alertCleared(
    alertId: string,
    clearedBy: string,
    traceId?: string
  ): string {
    return this.emit(
      'GOVERNANCE',
      'DSMETAN_ALERT_CLEARED',
      { alertId, clearedBy, clearedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['alert', 'cleared']
      }
    );
  }
  
  humanOverrideRequested(
    operation: string,
    nodeId: string,
    reason: string,
    urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    traceId?: string
  ): string {
    return this.emit(
      'GOVERNANCE',
      'HUMAN_OVERRIDE_REQUESTED',
      { operation, nodeId, reason, urgency, requestedAt: Date.now() },
      {
        priority: urgency === 'CRITICAL' ? 'CRITICAL' : 
                  urgency === 'HIGH' ? 'HIGH' : 'NORMAL',
        severity: 'WARNING',
        crisisLevel: urgency === 'CRITICAL' ? 'TIER_1_RED' :
                     urgency === 'HIGH' ? 'TIER_2_YELLOW' : undefined,
        traceId,
        tags: ['override', 'requested']
      }
    );
  }
  
  humanOverrideApplied(
    operation: string,
    nodeId: string,
    approvedBy: string,
    traceId?: string
  ): string {
    return this.emit(
      'GOVERNANCE',
      'HUMAN_OVERRIDE_APPLIED',
      { operation, nodeId, approvedBy, appliedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'INFO',
        traceId,
        tags: ['override', 'applied']
      }
    );
  }
  
  crisisDeclared(
    level: CrisisLevel,
    reason: string,
    affectedNodes: string[],
    traceId?: string
  ): string {
    return this.emit(
      'GOVERNANCE',
      'CRISIS_DECLARED',
      { level, reason, affectedNodes, declaredAt: Date.now() },
      {
        priority: 'CRITICAL',
        severity: 'ERROR',
        crisisLevel: level,
        traceId,
        tags: ['crisis', level.toLowerCase().replace('tier_', '')]
      }
    );
  }
  
  crisisResolved(
    level: CrisisLevel,
    resolution: string,
    resolvedBy: string,
    traceId?: string
  ): string {
    return this.emit(
      'GOVERNANCE',
      'CRISIS_RESOLVED',
      { level, resolution, resolvedBy, resolvedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'INFO',
        traceId,
        tags: ['crisis', 'resolved']
      }
    );
  }
}

// =============================================================================
// ORACLE EMITTER
// =============================================================================

/**
 * NovaOracle Event Emitter
 * 
 * Publishes Oracle decision events:
 * - Recommendations
 * - Metacognition cycles (LMH, RMH, MC)
 * - Explanations
 */
export class OracleEventEmitter extends NodeEventEmitter {
  constructor(
    nodeId: string = 'NOVA_ORACLE_CORE',
    bus?: OracleEventBus
  ) {
    super(nodeId, 'NOVA_ORACLE_CORE', 'NovaOracle', bus);
  }
  
  recommendationGenerated(
    payload: OracleRecommendationPayload,
    traceId?: string
  ): string {
    return this.emit(
      'ORACLE',
      'ORACLE_RECOMMENDATION_GENERATED',
      payload,
      {
        priority: payload.riskAssessment.level === 'CRITICAL' ? 'CRITICAL' :
                  payload.riskAssessment.level === 'HIGH' ? 'HIGH' : 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['recommendation', payload.type.toLowerCase()]
      }
    );
  }
  
  recommendationApproved(
    recommendationId: string,
    approvedBy: string,
    traceId?: string
  ): string {
    return this.emit(
      'ORACLE',
      'ORACLE_RECOMMENDATION_APPROVED',
      { recommendationId, approvedBy, approvedAt: Date.now() },
      {
        priority: 'HIGH',
        severity: 'INFO',
        traceId,
        tags: ['recommendation', 'approved']
      }
    );
  }
  
  recommendationRejected(
    recommendationId: string,
    rejectedBy: string,
    reason: string,
    traceId?: string
  ): string {
    return this.emit(
      'ORACLE',
      'ORACLE_RECOMMENDATION_REJECTED',
      { recommendationId, rejectedBy, reason, rejectedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['recommendation', 'rejected']
      }
    );
  }
  
  metacognitionCycle(
    payload: OracleMetacognitionPayload,
    traceId?: string
  ): string {
    const typeMap = {
      'LMH': 'ORACLE_LMH_SYNTHESIS',
      'RMH': 'ORACLE_RMH_THREAT_DETECTED',
      'MC': 'ORACLE_MC_ARBITRATION'
    } as const;
    
    return this.emit(
      'ORACLE',
      typeMap[payload.hemisphere] || 'ORACLE_METACOGNITION_CYCLE',
      payload,
      {
        priority: payload.threatDetected ? 'HIGH' : 'NORMAL',
        severity: payload.threatDetected ? 'WARNING' : 'INFO',
        traceId,
        tags: ['metacognition', payload.hemisphere.toLowerCase()]
      }
    );
  }
  
  confidenceUpdate(
    previousConfidence: number,
    newConfidence: number,
    factors: string[],
    traceId?: string
  ): string {
    return this.emit(
      'ORACLE',
      'ORACLE_CONFIDENCE_UPDATE',
      { previousConfidence, newConfidence, factors, updatedAt: Date.now() },
      {
        priority: 'LOW',
        severity: 'INFO',
        traceId,
        tags: ['confidence']
      }
    );
  }
  
  explanationGenerated(
    recommendationId: string,
    explanation: {
      summary: string;
      reasoningChain: string[];
      supportingEvidence: string[];
      confidence: number;
    },
    traceId?: string
  ): string {
    return this.emit(
      'ORACLE',
      'ORACLE_EXPLANATION_GENERATED',
      { recommendationId, ...explanation, generatedAt: Date.now() },
      {
        priority: 'NORMAL',
        severity: 'INFO',
        traceId,
        tags: ['explanation']
      }
    );
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create all node emitters
 */
export function createNodeEmitters(bus?: OracleEventBus): {
  xi: XiEventEmitter;
  xt5: XT5EventEmitter;
  nse: NSEEventEmitter;
  nics: NICSEventEmitter;
  ccip: CCIPEventEmitter;
  governance: GovernanceEventEmitter;
  oracle: OracleEventEmitter;
} {
  const eventBus = bus || getEventBus();
  
  return {
    xi: new XiEventEmitter('XI_MEMORY_BANK', eventBus),
    xt5: new XT5EventEmitter('XT5_ADAPTATION_ENGINE', eventBus),
    nse: new NSEEventEmitter('NSE_EXECUTION_CORE', eventBus),
    nics: new NICSEventEmitter('NICS_DAEMON', eventBus),
    ccip: new CCIPEventEmitter('CCIP_LAYER', eventBus),
    governance: new GovernanceEventEmitter('DSMETAN_GOVERNANCE', eventBus),
    oracle: new OracleEventEmitter('NOVA_ORACLE_CORE', eventBus)
  };
}

