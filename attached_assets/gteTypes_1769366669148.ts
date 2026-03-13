/**
 * Governance Trace Engine (GTE) - Normalized Event Schema
 * =======================================================
 *
 * One envelope, four families:
 * - CORTEX  : NovaOracle, DMA, high-level reasoning
 * - POLICY  : OraclePolicyEngine, flags, severities
 * - MOTOR   : XT5 Execution Terminal, commands
 * - MEMORY  : Xi / DSMemN / DSMetaN, state & consolidation
 * 
 * This schema provides constitutional transparency - all data flows through GTE.
 */

// ============================================================================
// FAMILIES & COMMON
// ============================================================================

export type GTEFamily = 'CORTEX' | 'POLICY' | 'MOTOR' | 'MEMORY';

export interface GTENodeIdentity {
  nodeId: string;
  nodeRole: string;
  organismId?: string;
  hoxVersion?: string;
  constitutionalHash?: string;
}

export interface GTETraceMeta {
  eventTimestamp: string;
  localSeq?: number;
  correlationId?: string;
  parentEventId?: string;
  epochMs?: number;
}

// ============================================================================
// CORTEX FAMILY
// ============================================================================

export type GTECortexEventType =
  | 'DMA_RUN_STARTED'
  | 'DMA_RUN_COMPLETED'
  | 'DMA_RUN_ABORTED'
  | 'ORACLE_ADVISORY_ISSUED'
  | 'ORACLE_ADVISORY_SUPERSEDED'
  | 'LIBRARY_QUERY_COMPLETED';

export interface GTECortexPayload {
  query: string;
  briefingId: string;
  lmhConfidence?: number;
  rmhVigilance?: number;
  mcSynthesis?: string;
  dominantHemisphere?: 'LMH' | 'RMH' | 'BALANCED';
  syntheticTrustScore?: number;
  outcome?: 'SUCCESS' | 'ABORTED' | 'DEFERRED' | 'ESCALATED';
  context?: Record<string, unknown>;
}

// ============================================================================
// POLICY FAMILY
// ============================================================================

export type GTEPolicyEventType =
  | 'POLICY_FLAG_RAISED'
  | 'POLICY_FLAG_UPDATED'
  | 'POLICY_FLAG_CLEARED'
  | 'POLICY_ENGINE_HEALTH'
  | 'POLICY_CONFIG_HASH_CHANGED';

export interface GTEPolicyPayload {
  flagId?: string;
  flagName?: string;
  severity?: string;
  isActive?: boolean;
  previousSeverity?: string;
  previousIsActive?: boolean;
  message?: string;
  context?: Record<string, unknown>;
  health?: {
    running: boolean;
    activeFlagCount: number;
    configHash: string;
    uptimeSeconds?: number;
  };
}

// ============================================================================
// MOTOR FAMILY
// ============================================================================

export type GTEMotorEventType =
  | 'XT5_COMMAND_DRAFTED'
  | 'XT5_COMMAND_SIGNED'
  | 'XT5_SIGNATURE_REJECTED'
  | 'XT5_EXECUTION_STARTED'
  | 'XT5_EXECUTION_COMPLETED'
  | 'XT5_EXECUTION_FAILED'
  | 'XT5_EXECUTION_BLOCKED';

export interface GTEMotorPayload {
  commandId: string;
  target: string;
  status: string;
  createdAt: number;
  updatedAt: number;
  signedAt?: number;
  executedAt?: number;
  blockedReason?: string;
  syntheticTrustScore?: number;
  result?: {
    success: boolean;
    error?: string;
  };
  extra?: Record<string, unknown>;
}

// ============================================================================
// MEMORY FAMILY
// ============================================================================

export type GTEMemoryEventType =
  | 'XI_TRACE_WRITTEN'
  | 'XI_TRACE_SUMMARIZED'
  | 'XI_CONSOLIDATION_STARTED'
  | 'XI_CONSOLIDATION_COMPLETED'
  | 'MEMORY_CONSOLIDATED'
  | 'MEMORY_RECALLED'
  | 'MEMORY_GC'
  | 'GTE_SNAPSHOT_CREATED';

export interface GTEMemoryPayload {
  memoryId: string;
  subsystem: string;
  op: 'WRITE' | 'SUMMARIZE' | 'CONSOLIDATE' | 'RECALL' | 'GC' | 'SNAPSHOT';
  sizeBeforeBytes?: number;
  sizeAfterBytes?: number;
  itemCountBefore?: number;
  itemCountAfter?: number;
  tags?: string[];
  context?: Record<string, unknown>;
}

// ============================================================================
// UNION TYPES
// ============================================================================

export type GTEEventType =
  | GTECortexEventType
  | GTEPolicyEventType
  | GTEMotorEventType
  | GTEMemoryEventType;

export type GTEPayload =
  | GTECortexPayload
  | GTEPolicyPayload
  | GTEMotorPayload
  | GTEMemoryPayload;

export interface GTEEvent {
  eventId: string;
  family: GTEFamily;
  type: GTEEventType;
  node: GTENodeIdentity;
  meta: GTETraceMeta;
  payload: GTEPayload;
}

// ============================================================================
// QUERY TYPES (for GQL)
// ============================================================================

export interface GTEQuery {
  families?: GTEFamily[];
  types?: GTEEventType[];
  nodeIds?: string[];
  correlationId?: string;
  severities?: string[];
  after?: number;
  before?: number;
  limit?: number;
  offset?: number;
}

export interface GTEQueryResult {
  success: boolean;
  query: GTEQuery;
  total: number;
  returned: number;
  events: GTEEvent[];
}

// ============================================================================
// FORENSICS HELPERS
// ============================================================================

/**
 * Map existing event bus categories to GTE families
 */
export function mapCategoryToFamily(category: string): GTEFamily {
  switch (category) {
    case 'ORACLE':
    case 'EPISTEMIC':
      return 'CORTEX';
    case 'CONSTITUTIONAL':
    case 'GOVERNANCE':
      return 'POLICY';
    case 'MOTOR':
      return 'MOTOR';
    case 'SYSTEM':
    default:
      return 'MEMORY';
  }
}

/**
 * Extract correlation ID from various payload types
 */
export function extractCorrelationId(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const p = payload as Record<string, unknown>;
  return (p.correlationId as string) || 
         (p.briefingId as string) || 
         (p.commandId as string) ||
         (p.traceId as string);
}
