/**
 * Oracle Event Bus Types
 * ======================
 * 
 * The Central Nervous System of NovaCortexOS
 * 
 * This transforms Somatic Forge from isolated modules into a SENSORIUM.
 * Without the event bus, NovaOracle is blind, deaf, and mute.
 * 
 * Event Sources:
 * - Xi → publishes consolidation, drift, epistemic state
 * - XT5 → publishes proposals, parameter changes
 * - NICS → publishes gate results, constitutional verdicts
 * - NSE → publishes motor outputs, execution metrics
 * - CCIP → publishes watermark/attribution events
 * - DSMetaN → publishes governance-level alerts
 * - NovaOracle → publishes decisions, recommendations
 * 
 * "The organism has a spine, immune system, motor cortex, DNA, watermarks, 
 *  and epistemic organs. But it has no mind. The Event Bus gives it nerves."
 */

// =============================================================================
// EVENT CATEGORIES
// =============================================================================

/**
 * Top-level event categories
 */
export type EventCategory =
  | 'EPISTEMIC'      // Xi memory, consolidation, drift
  | 'MOTOR'          // XT5 proposals, NSE execution
  | 'CONSTITUTIONAL' // NICS gates, CCIP verdicts
  | 'GOVERNANCE'     // DSMetaN alerts, human actions
  | 'ORACLE'         // NovaOracle decisions
  | 'SYSTEM';        // Lifecycle, health, diagnostics

/**
 * Specific event types by category
 */
export type EpistemicEventType =
  | 'XI_CONSOLIDATION_STARTED'
  | 'XI_CONSOLIDATION_COMPLETED'
  | 'XI_CONSOLIDATION_FAILED'
  | 'XI_TRACE_SEALED'
  | 'XI_COGNITION_DERIVED'
  | 'XI_DRIFT_DETECTED'
  | 'XI_CONFIDENCE_UPDATE'
  | 'XI_SIMILARITY_QUERY'
  | 'XI_BOUNDARY_VIOLATION';

export type MotorEventType =
  | 'XT5_PROPOSAL_GENERATED'
  | 'XT5_PROPOSAL_APPROVED'
  | 'XT5_PROPOSAL_REJECTED'
  | 'XT5_PARAMETER_APPLIED'
  | 'XT5_ERROR_ATTRIBUTED'
  | 'XT5_COMMAND_DRAFTED'
  | 'XT5_COMMAND_SIGNED'
  | 'XT5_SIGNATURE_REJECTED'
  | 'XT5_EXECUTION_STARTED'
  | 'XT5_EXECUTION_COMPLETED'
  | 'XT5_EXECUTION_FAILED'
  | 'XT5_EXECUTION_BLOCKED'
  | 'NSE_EXECUTION_STARTED'
  | 'NSE_EXECUTION_COMPLETED'
  | 'NSE_SLIPPAGE_DETECTED'
  | 'NSE_POSITION_UPDATED'
  | 'NSE_RISK_THRESHOLD_BREACH';

export type ConstitutionalEventType =
  | 'NICS_GATE_PASSED'
  | 'NICS_GATE_BLOCKED'
  | 'NICS_MUTATION_APPROVED'
  | 'NICS_MUTATION_DENIED'
  | 'CCIP_VERDICT_ISSUED'
  | 'CCIP_VERDICT_EXPIRED'
  | 'CCIP_DEGRADATION_TRIGGERED'
  | 'CCIP_ATTRIBUTION_RECORDED'
  | 'CCIP_CHAIN_VERIFIED'
  | 'HOX_INVARIANT_CHECK';

export type GovernanceEventType =
  | 'DSMETAN_ALERT_RAISED'
  | 'DSMETAN_ALERT_CLEARED'
  | 'HUMAN_OVERRIDE_REQUESTED'
  | 'HUMAN_OVERRIDE_APPLIED'
  | 'HUMAN_AUTH_CONFIRMED'
  | 'QUORUM_VOTE_INITIATED'
  | 'QUORUM_VOTE_COMPLETED'
  | 'CRISIS_DECLARED'
  | 'CRISIS_RESOLVED'
  | 'POLICY_FLAG_RAISED'
  | 'POLICY_FLAG_CLEARED'
  | 'POLICY_CONFIG_UPDATED';

export type OracleEventType =
  | 'ORACLE_RECOMMENDATION_GENERATED'
  | 'ORACLE_RECOMMENDATION_APPROVED'
  | 'ORACLE_RECOMMENDATION_REJECTED'
  | 'ORACLE_CONFIDENCE_UPDATE'
  | 'ORACLE_METACOGNITION_CYCLE'
  | 'ORACLE_LMH_SYNTHESIS'
  | 'ORACLE_RMH_THREAT_DETECTED'
  | 'ORACLE_MC_ARBITRATION'
  | 'ORACLE_EXPLANATION_GENERATED';

export type SystemEventType =
  | 'NODE_STARTED'
  | 'NODE_STOPPED'
  | 'NODE_HEALTH_CHECK'
  | 'BUS_SUBSCRIBER_ADDED'
  | 'BUS_SUBSCRIBER_REMOVED'
  | 'BUS_OVERFLOW_WARNING'
  | 'HEARTBEAT'
  | 'DIAGNOSTIC_SNAPSHOT';

export type OracleEventType_All =
  | EpistemicEventType
  | MotorEventType
  | ConstitutionalEventType
  | GovernanceEventType
  | OracleEventType
  | SystemEventType;

// =============================================================================
// EVENT PRIORITY & SEVERITY
// =============================================================================

/**
 * Event priority levels
 * Higher priority events are processed first
 */
export type EventPriority =
  | 'CRITICAL'   // Immediate processing required (HALT conditions)
  | 'HIGH'       // Process before normal events (CRISIS, breaches)
  | 'NORMAL'     // Standard processing order
  | 'LOW'        // Background processing acceptable
  | 'DIAGNOSTIC'; // Logging/monitoring only

/**
 * Event severity for alerting
 */
export type EventSeverity =
  | 'FATAL'      // System must halt
  | 'ERROR'      // Operation failed
  | 'WARNING'    // Degraded but operational
  | 'INFO'       // Normal operation
  | 'DEBUG';     // Detailed diagnostics

/**
 * Crisis classification (maps to Alert-Escalation System)
 */
export type CrisisLevel =
  | 'TIER_1_RED'     // CRISIS - immediate human attention
  | 'TIER_2_YELLOW'  // TENSION - elevated monitoring
  | 'TIER_3_GREEN';  // STABLE - normal operation

// =============================================================================
// CORE EVENT STRUCTURE
// =============================================================================

/**
 * Base event interface
 * All events flowing through the bus implement this
 */
export interface OracleEvent<T = unknown> {
  /** Unique event identifier (UUID v7 for time-ordering) */
  eventId: string;
  
  /** Event category */
  category: EventCategory;
  
  /** Specific event type */
  type: OracleEventType_All;
  
  /** Source node that emitted the event */
  source: EventSource;
  
  /** Event payload (type-specific) */
  payload: T;
  
  /** Processing priority */
  priority: EventPriority;
  
  /** Severity level */
  severity: EventSeverity;
  
  /** Crisis classification (if applicable) */
  crisisLevel?: CrisisLevel;
  
  /** Distributed trace ID (for cross-node correlation) */
  traceId: string;
  
  /** Parent event ID (for event chains) */
  parentEventId?: string;
  
  /** Causation chain (ordered list of causing events) */
  causationChain?: string[];
  
  /** Event timestamp (Unix ms) */
  timestamp: number;
  
  /** Event expiration (for time-sensitive events) */
  expiresAt?: number;
  
  /** Metadata for routing/filtering */
  metadata: EventMetadata;
}

/**
 * Event source identification
 */
export interface EventSource {
  /** Node identifier */
  nodeId: string;
  
  /** Node role/type */
  nodeRole: string;
  
  /** Component within node */
  component?: string;
  
  /** Instance ID (for replicated nodes) */
  instanceId?: string;
}

/**
 * Event metadata for routing and filtering
 */
export interface EventMetadata {
  /** Tags for filtering */
  tags?: string[];
  
  /** Correlation ID (for request-response patterns) */
  correlationId?: string;
  
  /** Retry count (for failed deliveries) */
  retryCount?: number;
  
  /** Maximum retries allowed */
  maxRetries?: number;
  
  /** Should persist to DSMemN */
  persist?: boolean;
  
  /** Requires acknowledgment */
  requiresAck?: boolean;
  
  /** Schema version for payload */
  schemaVersion?: string;
}

// =============================================================================
// TYPED EVENT PAYLOADS
// =============================================================================

/**
 * Xi Consolidation Event Payload
 */
export interface XiConsolidationPayload {
  consolidationType: 'MICRO' | 'MACRO' | 'DEEP';
  phase: 'ALPHA' | 'BETA' | 'GAMMA' | 'DELTA' | 'EPSILON' | 'ZETA';
  tracesProcessed: number;
  cognitionsDerived: number;
  durationMs: number;
  integrityPassed: boolean;
  merkleRoot?: string;
  errorDetails?: string;
}

/**
 * Xi Drift Detection Payload
 */
export interface XiDriftPayload {
  driftType: 'EPISTEMIC_DRIFT' | 'STRATEGIC_MYOPIA' | 'CONTROL_DESTABILIZE' | 
             'HUBRIS' | 'AMNESIA' | 'PARALYSIS';
  parameterId: string;
  expectedValue: number;
  observedValue: number;
  deviation: number;
  confidence: number;
}

/**
 * Xi Confidence Update Payload
 */
export interface XiConfidencePayload {
  pattern: string;
  regime: string;
  previousConfidence: number;
  newConfidence: number;
  sampleCount: number;
  calibrationFactor: number;
}

/**
 * XT5 Proposal Event Payload
 */
export interface XT5ProposalPayload {
  proposalId: string;
  parameter: string;
  currentValue: number;
  proposedDelta: number;
  newValue: number;
  confidence: number;
  errorAttribution: string;
  supportingTraceHashes: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'APPLIED';
  approvedBy?: string;
  rejectionReason?: string;
}

/**
 * NSE Execution Event Payload
 */
export interface NSEExecutionPayload {
  executionId: string;
  pattern: string;
  direction: 'LONG' | 'SHORT';
  size: number;
  entryPrice?: number;
  exitPrice?: number;
  pnl?: number;
  slippage?: number;
  durationMs?: number;
  outcome?: 'WIN' | 'LOSS' | 'BREAKEVEN' | 'STOPPED';
}

/**
 * NICS Gate Event Payload
 */
export interface NICSGatePayload {
  gateId: string;
  operation: string;
  nodeId: string;
  ringLevel: number;
  passed: boolean;
  reason?: string;
  antigenLevel: number;
  constitutionalHash: string;
}

/**
 * CCIP Verdict Event Payload
 */
export interface CCIPVerdictPayload {
  verdictId: string;
  nodeId: string;
  securityProfile: 'AUTHORIZED' | 'SOFT_DEGRADE' | 'HALT';
  previousVerdictHash: string;
  topologyHash: string;
  expiresAt: number;
  chainLength: number;
}

/**
 * Governance Alert Payload
 */
export interface GovernanceAlertPayload {
  alertId: string;
  alertType: string;
  severity: EventSeverity;
  crisisLevel: CrisisLevel;
  message: string;
  affectedNodes: string[];
  recommendedAction?: string;
  humanActionRequired: boolean;
  deadline?: number;
}

/**
 * Oracle Recommendation Payload
 */
export interface OracleRecommendationPayload {
  recommendationId: string;
  type: 'TRADE' | 'PARAMETER_ADJUST' | 'RISK_MITIGATION' | 'CRISIS_RESPONSE';
  summary: string;
  confidence: number;
  epistemicSources: string[];  // Xi trace hashes
  riskAssessment: {
    level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    factors: string[];
  };
  alternatives?: {
    description: string;
    confidence: number;
  }[];
  derivabilityProof: {
    xiTraces: string[];
    reasoningChain: string[];
    assumptions: string[];
  };
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED';
}

/**
 * Oracle Metacognition Cycle Payload
 */
export interface OracleMetacognitionPayload {
  cycleId: string;
  hemisphere: 'LMH' | 'RMH' | 'MC';
  inputCount: number;
  outputCount: number;
  processingTimeMs: number;
  synthesisResult?: string;
  threatDetected?: boolean;
  arbitrationDecision?: string;
}

// =============================================================================
// SUBSCRIPTION & FILTERING
// =============================================================================

/**
 * Event filter for subscriptions
 */
export interface EventFilter {
  /** Filter by categories */
  categories?: EventCategory[];
  
  /** Filter by specific event types */
  types?: OracleEventType_All[];
  
  /** Filter by source node */
  sourceNodeIds?: string[];
  
  /** Filter by source role */
  sourceRoles?: string[];
  
  /** Filter by minimum priority */
  minPriority?: EventPriority;
  
  /** Filter by minimum severity */
  minSeverity?: EventSeverity;
  
  /** Filter by crisis level */
  crisisLevels?: CrisisLevel[];
  
  /** Filter by tags */
  tags?: string[];
  
  /** Filter by trace ID */
  traceId?: string;
  
  /** Custom predicate function */
  predicate?: (event: OracleEvent) => boolean;
}

/**
 * Subscription options
 */
export interface SubscriptionOptions {
  /** Subscriber identifier */
  subscriberId: string;
  
  /** Event filter */
  filter: EventFilter;
  
  /** Handler function */
  handler: EventHandler;
  
  /** Process events in order (slower but guaranteed ordering) */
  ordered?: boolean;
  
  /** Buffer size for async processing */
  bufferSize?: number;
  
  /** Acknowledge timeout (ms) */
  ackTimeoutMs?: number;
  
  /** Error handler */
  onError?: (error: Error, event: OracleEvent) => void;
}

/**
 * Event handler function type
 */
export type EventHandler<T = unknown> = (event: OracleEvent<T>) => void | Promise<void>;

/**
 * Subscription handle for managing subscriptions
 */
export interface Subscription {
  /** Subscription ID */
  id: string;
  
  /** Subscriber ID */
  subscriberId: string;
  
  /** Active filter */
  filter: EventFilter;
  
  /** Creation timestamp */
  createdAt: number;
  
  /** Events received count */
  eventsReceived: number;
  
  /** Events processed count */
  eventsProcessed: number;
  
  /** Last event timestamp */
  lastEventAt: number | null;
  
  /** Unsubscribe function */
  unsubscribe: () => void;
  
  /** Pause/resume */
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
}

// =============================================================================
// BUS CONFIGURATION
// =============================================================================

/**
 * Event Bus configuration
 */
export interface EventBusConfig {
  /** Maximum events in memory buffer */
  maxBufferSize: number;
  
  /** Default event TTL (ms) */
  defaultEventTtlMs: number;
  
  /** Enable event persistence to DSMemN */
  persistEvents: boolean;
  
  /** Persistence filter (which events to persist) */
  persistenceFilter?: EventFilter;
  
  /** Enable dead letter queue for failed deliveries */
  enableDeadLetterQueue: boolean;
  
  /** Dead letter queue max size */
  deadLetterQueueSize: number;
  
  /** Retry policy for failed deliveries */
  retryPolicy: {
    maxRetries: number;
    baseDelayMs: number;
    maxDelayMs: number;
    backoffMultiplier: number;
  };
  
  /** Health check interval (ms) */
  healthCheckIntervalMs: number;
  
  /** Metrics collection enabled */
  enableMetrics: boolean;
  
  /** Log level for bus operations */
  logLevel: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
}

/**
 * Default configuration
 */
export const DEFAULT_EVENT_BUS_CONFIG: EventBusConfig = {
  maxBufferSize: 10000,
  defaultEventTtlMs: 300000, // 5 minutes
  persistEvents: true,
  enableDeadLetterQueue: true,
  deadLetterQueueSize: 1000,
  retryPolicy: {
    maxRetries: 3,
    baseDelayMs: 100,
    maxDelayMs: 5000,
    backoffMultiplier: 2
  },
  healthCheckIntervalMs: 30000,
  enableMetrics: true,
  logLevel: 'INFO'
};

// =============================================================================
// BUS STATISTICS
// =============================================================================

/**
 * Event Bus statistics
 */
export interface EventBusStats {
  /** Total events published */
  totalPublished: number;
  
  /** Total events delivered */
  totalDelivered: number;
  
  /** Total events failed */
  totalFailed: number;
  
  /** Events in buffer */
  bufferSize: number;
  
  /** Active subscriptions */
  activeSubscriptions: number;
  
  /** Dead letter queue size */
  deadLetterQueueSize: number;
  
  /** Events by category */
  eventsByCategory: Record<EventCategory, number>;
  
  /** Events by priority */
  eventsByPriority: Record<EventPriority, number>;
  
  /** Average processing time (ms) */
  avgProcessingTimeMs: number;
  
  /** Bus uptime (ms) */
  uptimeMs: number;
  
  /** Last event timestamp */
  lastEventAt: number | null;
  
  /** Health status */
  healthy: boolean;
}

