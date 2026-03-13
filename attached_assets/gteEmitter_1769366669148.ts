/**
 * GTE Event Emitter & Query System
 * =================================
 * 
 * Unified emitter for all node families.
 * Integrates with existing GTESubscriber for storage.
 * Provides forensics query functions for the Constitutional Forensics Suite.
 */

import { randomUUID } from 'crypto';
import type {
  GTEEvent,
  GTEFamily,
  GTEEventType,
  GTEPayload,
  GTENodeIdentity,
} from './gteTypes';
import { mapCategoryToFamily, extractCorrelationId } from './gteTypes';
import { getEventBus } from '../eventbus';
import { getGTESubscriber, GTETrace } from '../lib/gteSubscriber';

let localSeqCounter = 0;

/**
 * Emit a Governance Trace Event
 * This is the canonical write point into GTE.
 */
export function emitGTEEvent(
  family: GTEFamily,
  type: GTEEventType,
  node: GTENodeIdentity,
  payload: GTEPayload,
  opts?: {
    correlationId?: string;
    parentEventId?: string;
  }
): GTEEvent {
  const now = new Date();
  const event: GTEEvent = {
    eventId: randomUUID(),
    family,
    type,
    node,
    meta: {
      eventTimestamp: now.toISOString(),
      epochMs: now.getTime(),
      localSeq: ++localSeqCounter,
      correlationId: opts?.correlationId,
      parentEventId: opts?.parentEventId,
    },
    payload,
  };

  // Emit to Event Bus - the GTESubscriber will capture and store it
  const bus = getEventBus();
  const categoryMap: Record<GTEFamily, 'ORACLE' | 'GOVERNANCE' | 'MOTOR' | 'SYSTEM'> = {
    CORTEX: 'ORACLE',
    POLICY: 'GOVERNANCE',
    MOTOR: 'MOTOR',
    MEMORY: 'SYSTEM',
  };
  
  bus.emit(
    categoryMap[family],
    type as any,
    { nodeId: node.nodeId, nodeRole: node.nodeRole },
    { ...payload, gteFamily: family, gteEventId: event.eventId },
    { priority: 'NORMAL', severity: 'INFO' }
  );

  return event;
}

/**
 * Convert GTETrace to GTEEvent format
 */
function traceToGTEEvent(trace: GTETrace): GTEEvent {
  return {
    eventId: trace.eventId,
    family: mapCategoryToFamily(trace.category),
    type: trace.eventType as GTEEventType,
    node: {
      nodeId: trace.source,
      nodeRole: trace.sourceRole,
    },
    meta: {
      eventTimestamp: trace.isoTimestamp,
      epochMs: trace.timestamp,
      correlationId: extractCorrelationId(trace.payload),
      parentEventId: trace.parentEventId,
    },
    payload: trace.payload as GTEPayload,
  };
}

/**
 * Query GTE events using the existing GTESubscriber storage
 */
export function queryGTEEvents(query: {
  families?: GTEFamily[];
  types?: GTEEventType[];
  nodeIds?: string[];
  correlationId?: string;
  after?: number;
  before?: number;
  limit?: number;
  offset?: number;
}): GTEEvent[] {
  const subscriber = getGTESubscriber();
  
  // Get all traces first
  const result = subscriber.query({
    after: query.after,
    before: query.before,
    limit: 10000, // Get more, then filter
    timeframe: 'last_week',
  });
  
  let events = result.traces.map(traceToGTEEvent);
  
  // Filter by families
  if (query.families && query.families.length > 0) {
    events = events.filter(e => query.families!.includes(e.family));
  }

  // Filter by types
  if (query.types && query.types.length > 0) {
    events = events.filter(e => query.types!.includes(e.type));
  }

  // Filter by nodeIds
  if (query.nodeIds && query.nodeIds.length > 0) {
    events = events.filter(e => query.nodeIds!.includes(e.node.nodeId));
  }

  // Filter by correlationId
  if (query.correlationId) {
    events = events.filter(e => e.meta.correlationId === query.correlationId);
  }

  // Sort by timestamp (newest first)
  events.sort((a, b) => (b.meta.epochMs || 0) - (a.meta.epochMs || 0));

  // Apply pagination
  const offset = query.offset || 0;
  const limit = query.limit || 100;
  events = events.slice(offset, offset + limit);

  return events;
}

/**
 * Get all unique correlation IDs (for causality chains)
 */
export function getCorrelationIds(limit: number = 50): string[] {
  const subscriber = getGTESubscriber();
  const result = subscriber.query({ limit: 5000, timeframe: 'last_week' });
  
  const ids = new Set<string>();
  for (const trace of result.traces) {
    const corrId = extractCorrelationId(trace.payload);
    if (corrId) {
      ids.add(corrId);
    }
  }
  return Array.from(ids).slice(0, limit);
}

/**
 * Get events by correlation ID (causality chain)
 */
export function getCausalityChain(correlationId: string): GTEEvent[] {
  const subscriber = getGTESubscriber();
  const result = subscriber.query({ limit: 5000, timeframe: 'last_week' });
  
  return result.traces
    .filter(trace => extractCorrelationId(trace.payload) === correlationId)
    .map(traceToGTEEvent)
    .sort((a, b) => (a.meta.epochMs || 0) - (b.meta.epochMs || 0));
}

/**
 * Get event density over time (for heatmap)
 */
export function getEventDensity(
  windowMs: number = 60000, // 1 minute windows
  windowCount: number = 60  // Last 60 windows
): Array<{
  windowStart: number;
  windowEnd: number;
  counts: Record<GTEFamily, number>;
  total: number;
}> {
  const subscriber = getGTESubscriber();
  const result = subscriber.query({ limit: 10000, timeframe: 'last_day' });
  const events = result.traces.map(traceToGTEEvent);
  
  const now = Date.now();
  const windows: Array<{
    windowStart: number;
    windowEnd: number;
    counts: Record<GTEFamily, number>;
    total: number;
  }> = [];

  for (let i = windowCount - 1; i >= 0; i--) {
    const windowEnd = now - (i * windowMs);
    const windowStart = windowEnd - windowMs;

    const windowEvents = events.filter(e => {
      const epoch = e.meta.epochMs || 0;
      return epoch >= windowStart && epoch < windowEnd;
    });

    const counts: Record<GTEFamily, number> = {
      CORTEX: 0,
      POLICY: 0,
      MOTOR: 0,
      MEMORY: 0,
    };

    for (const event of windowEvents) {
      counts[event.family]++;
    }

    windows.push({
      windowStart,
      windowEnd,
      counts,
      total: windowEvents.length,
    });
  }

  return windows;
}

/**
 * Get GTE stats
 */
export function getGTEStats(): {
  totalEvents: number;
  byFamily: Record<GTEFamily, number>;
  byType: Record<string, number>;
  oldestEvent: string | null;
  newestEvent: string | null;
} {
  const subscriber = getGTESubscriber();
  const result = subscriber.query({ limit: 10000, timeframe: 'last_week' });
  const events = result.traces.map(traceToGTEEvent);
  
  const byFamily: Record<GTEFamily, number> = {
    CORTEX: 0,
    POLICY: 0,
    MOTOR: 0,
    MEMORY: 0,
  };
  const byType: Record<string, number> = {};

  for (const event of events) {
    byFamily[event.family]++;
    byType[event.type] = (byType[event.type] || 0) + 1;
  }

  return {
    totalEvents: events.length,
    byFamily,
    byType,
    oldestEvent: events.length > 0 ? events[events.length - 1]?.meta.eventTimestamp || null : null,
    newestEvent: events.length > 0 ? events[0]?.meta.eventTimestamp || null : null,
  };
}

/**
 * Compare two events for diff viewer
 */
export function compareEvents(eventIdA: string, eventIdB: string): {
  eventA: GTEEvent | null;
  eventB: GTEEvent | null;
  differences: Array<{
    field: string;
    valueA: unknown;
    valueB: unknown;
  }>;
  summary: string;
} {
  const subscriber = getGTESubscriber();
  const traceA = subscriber.getTrace(eventIdA);
  const traceB = subscriber.getTrace(eventIdB);
  
  const eventA = traceA ? traceToGTEEvent(traceA) : null;
  const eventB = traceB ? traceToGTEEvent(traceB) : null;
  
  const differences: Array<{ field: string; valueA: unknown; valueB: unknown }> = [];
  
  if (eventA && eventB) {
    // Compare top-level fields
    if (eventA.family !== eventB.family) {
      differences.push({ field: 'family', valueA: eventA.family, valueB: eventB.family });
    }
    if (eventA.type !== eventB.type) {
      differences.push({ field: 'type', valueA: eventA.type, valueB: eventB.type });
    }
    if (eventA.node.nodeId !== eventB.node.nodeId) {
      differences.push({ field: 'node.nodeId', valueA: eventA.node.nodeId, valueB: eventB.node.nodeId });
    }
    
    // Compare payloads
    const payloadA = eventA.payload as Record<string, unknown>;
    const payloadB = eventB.payload as Record<string, unknown>;
    const keysA = Object.keys(payloadA || {});
    const keysB = Object.keys(payloadB || {});
    const allKeys = Array.from(new Set([...keysA, ...keysB]));
    
    for (const key of allKeys) {
      const valA = payloadA?.[key];
      const valB = payloadB?.[key];
      if (JSON.stringify(valA) !== JSON.stringify(valB)) {
        differences.push({ field: `payload.${key}`, valueA: valA, valueB: valB });
      }
    }
  }
  
  let summary = '';
  if (!eventA && !eventB) {
    summary = 'Neither event found';
  } else if (!eventA) {
    summary = 'Event A not found';
  } else if (!eventB) {
    summary = 'Event B not found';
  } else if (differences.length === 0) {
    summary = 'Events are identical';
  } else {
    summary = `${differences.length} difference(s) found`;
  }
  
  return { eventA, eventB, differences, summary };
}

export default {
  emitGTEEvent,
  queryGTEEvents,
  getCorrelationIds,
  getCausalityChain,
  getEventDensity,
  getGTEStats,
  compareEvents,
};
