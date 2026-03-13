/**
 * EVENT STORE — In-Memory GTE Storage
 * 
 * Stores Governance Trace Events with:
 * - Configurable retention
 * - Query and filter capabilities
 * - Statistics aggregation
 * - Trace correlation
 * 
 * This is the memory of the autonomic nervous system.
 */

import {
  GTEEvent,
  GTECategory,
  GTESeverity,
} from './types';
import { EpochMs } from './organism-types';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface EventStoreConfig {
  /** Maximum events to retain */
  maxEvents: number;
  
  /** Retention period in hours */
  retentionHours: number;
  
  /** Cleanup interval in milliseconds */
  cleanupIntervalMs: number;
}

const DEFAULT_CONFIG: EventStoreConfig = {
  maxEvents: 10000,
  retentionHours: 24,
  cleanupIntervalMs: 60000, // 1 minute
};

// =============================================================================
// EVENT STORE STATE
// =============================================================================

let events: GTEEvent[] = [];
let config: EventStoreConfig = { ...DEFAULT_CONFIG };
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

// Statistics cache (updated on store/query)
let statsCache: EventStoreStats | null = null;
let statsCacheTimestamp: EpochMs = 0;
const STATS_CACHE_TTL = 5000; // 5 seconds

// =============================================================================
// STATISTICS TYPES
// =============================================================================

export interface EventStoreStats {
  totalEvents: number;
  eventsByNode: Record<string, number>;
  eventsByType: Record<string, number>;
  eventsByCategory: Record<GTECategory, number>;
  eventsBySeverity: Record<GTESeverity, number>;
  constitutionalEvents: number;
  policyViolations: number;
  oldestEvent: EpochMs | null;
  newestEvent: EpochMs | null;
}

export interface NodeStats {
  nodeId: string;
  totalEvents: number;
  errorCount: number;
  errorRate: number;
  lastEvent: EpochMs | null;
  eventsByType: Record<string, number>;
}

// =============================================================================
// QUERY FILTERS
// =============================================================================

export interface EventQueryFilters {
  nodeId?: string;
  nodeIds?: string[];
  eventType?: string;
  eventTypes?: string[];
  category?: GTECategory;
  categories?: GTECategory[];
  severity?: GTESeverity;
  minSeverity?: GTESeverity;
  after?: EpochMs;
  before?: EpochMs;
  traceId?: string;
  constitutionalOnly?: boolean;
  violationsOnly?: boolean;
  tags?: string[];
  limit?: number;
  offset?: number;
}

// =============================================================================
// SEVERITY ORDERING
// =============================================================================

const SEVERITY_ORDER: Record<GTESeverity, number> = {
  'DEBUG': 0,
  'INFO': 1,
  'WARNING': 2,
  'ERROR': 3,
  'CRITICAL': 4,
};

function severityAtLeast(actual: GTESeverity, minimum: GTESeverity): boolean {
  return SEVERITY_ORDER[actual] >= SEVERITY_ORDER[minimum];
}

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Initialize the event store with configuration
 */
export function initEventStore(userConfig?: Partial<EventStoreConfig>): void {
  config = { ...DEFAULT_CONFIG, ...userConfig };
  events = [];
  statsCache = null;
  
  // Start cleanup timer
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
  }
  cleanupTimer = setInterval(cleanup, config.cleanupIntervalMs);
  
  console.log(`[EventStore] Initialized: maxEvents=${config.maxEvents}, retention=${config.retentionHours}h`);
}

/**
 * Store a new GTE event
 */
export function storeEvent(event: Omit<GTEEvent, 'eventId' | 'receivedAt'>): GTEEvent {
  const storedEvent: GTEEvent = {
    ...event,
    eventId: generateEventId(),
    receivedAt: Date.now(),
  };
  
  events.push(storedEvent);
  
  // Invalidate stats cache
  statsCache = null;
  
  // Enforce max events
  if (events.length > config.maxEvents) {
    events = events.slice(events.length - config.maxEvents);
  }
  
  return storedEvent;
}

/**
 * Store multiple events (batch ingest)
 */
export function storeEvents(
  eventBatch: Array<Omit<GTEEvent, 'eventId' | 'receivedAt'>>
): GTEEvent[] {
  const now = Date.now();
  
  const storedEvents = eventBatch.map(event => ({
    ...event,
    eventId: generateEventId(),
    receivedAt: now,
  }));
  
  events.push(...storedEvents);
  statsCache = null;
  
  // Enforce max events
  if (events.length > config.maxEvents) {
    events = events.slice(events.length - config.maxEvents);
  }
  
  return storedEvents;
}

/**
 * Query events with filters
 */
export function queryEvents(filters: EventQueryFilters): GTEEvent[] {
  let result = [...events];
  
  // Filter by nodeId
  if (filters.nodeId) {
    result = result.filter(e => e.nodeId === filters.nodeId);
  }
  
  // Filter by multiple nodeIds
  if (filters.nodeIds && filters.nodeIds.length > 0) {
    const nodeSet = new Set(filters.nodeIds);
    result = result.filter(e => nodeSet.has(e.nodeId));
  }
  
  // Filter by eventType
  if (filters.eventType) {
    result = result.filter(e => e.eventType === filters.eventType);
  }
  
  // Filter by multiple eventTypes
  if (filters.eventTypes && filters.eventTypes.length > 0) {
    const typeSet = new Set(filters.eventTypes);
    result = result.filter(e => typeSet.has(e.eventType));
  }
  
  // Filter by category
  if (filters.category) {
    result = result.filter(e => e.category === filters.category);
  }
  
  // Filter by multiple categories
  if (filters.categories && filters.categories.length > 0) {
    const catSet = new Set(filters.categories);
    result = result.filter(e => catSet.has(e.category));
  }
  
  // Filter by exact severity
  if (filters.severity) {
    result = result.filter(e => e.severity === filters.severity);
  }
  
  // Filter by minimum severity
  if (filters.minSeverity) {
    result = result.filter(e => severityAtLeast(e.severity, filters.minSeverity!));
  }
  
  // Filter by time range
  if (filters.after) {
    result = result.filter(e => e.timestamp > filters.after!);
  }
  
  if (filters.before) {
    result = result.filter(e => e.timestamp < filters.before!);
  }
  
  // Filter by traceId
  if (filters.traceId) {
    result = result.filter(e => e.traceId === filters.traceId);
  }
  
  // Filter constitutional only
  if (filters.constitutionalOnly) {
    result = result.filter(e => e.constitutionalRelevance === true);
  }
  
  // Filter violations only
  if (filters.violationsOnly) {
    result = result.filter(e => e.policyViolation === true);
  }
  
  // Filter by tags (any match)
  if (filters.tags && filters.tags.length > 0) {
    const tagSet = new Set(filters.tags);
    result = result.filter(e => 
      e.tags && e.tags.some(t => tagSet.has(t))
    );
  }
  
  // Apply offset and limit
  if (filters.offset) {
    result = result.slice(filters.offset);
  }
  
  if (filters.limit) {
    result = result.slice(0, filters.limit);
  }
  
  return result;
}

/**
 * Get recent events
 */
export function getRecentEvents(limit: number = 100): GTEEvent[] {
  return events.slice(-limit);
}

/**
 * Get all events for a distributed trace
 */
export function getTrace(traceId: string): GTEEvent[] {
  return events
    .filter(e => e.traceId === traceId)
    .sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Get aggregate statistics
 */
export function getStats(): EventStoreStats {
  const now = Date.now();
  
  // Return cached stats if still valid
  if (statsCache && (now - statsCacheTimestamp) < STATS_CACHE_TTL) {
    return statsCache;
  }
  
  const stats: EventStoreStats = {
    totalEvents: events.length,
    eventsByNode: {},
    eventsByType: {},
    eventsByCategory: {
      GOVERNANCE: 0,
      SECURITY: 0,
      PERFORMANCE: 0,
      LIFECYCLE: 0,
      COGNITION: 0,
      TRANSPORT: 0,
      MEMORY: 0,
      IMMUNE: 0,
      UNKNOWN: 0,
    },
    eventsBySeverity: {
      DEBUG: 0,
      INFO: 0,
      WARNING: 0,
      ERROR: 0,
      CRITICAL: 0,
    },
    constitutionalEvents: 0,
    policyViolations: 0,
    oldestEvent: events.length > 0 ? events[0].timestamp : null,
    newestEvent: events.length > 0 ? events[events.length - 1].timestamp : null,
  };
  
  for (const event of events) {
    // By node
    stats.eventsByNode[event.nodeId] = (stats.eventsByNode[event.nodeId] || 0) + 1;
    
    // By type
    stats.eventsByType[event.eventType] = (stats.eventsByType[event.eventType] || 0) + 1;
    
    // By category
    stats.eventsByCategory[event.category]++;
    
    // By severity
    stats.eventsBySeverity[event.severity]++;
    
    // Constitutional
    if (event.constitutionalRelevance) {
      stats.constitutionalEvents++;
    }
    
    // Violations
    if (event.policyViolation) {
      stats.policyViolations++;
    }
  }
  
  // Cache the result
  statsCache = stats;
  statsCacheTimestamp = now;
  
  return stats;
}

/**
 * Get statistics for a specific node
 */
export function getNodeStats(nodeId: string): NodeStats {
  const nodeEvents = events.filter(e => e.nodeId === nodeId);
  const errorCount = nodeEvents.filter(e => 
    e.severity === 'ERROR' || e.severity === 'CRITICAL'
  ).length;
  
  const eventsByType: Record<string, number> = {};
  for (const e of nodeEvents) {
    eventsByType[e.eventType] = (eventsByType[e.eventType] || 0) + 1;
  }
  
  return {
    nodeId,
    totalEvents: nodeEvents.length,
    errorCount,
    errorRate: nodeEvents.length > 0 ? errorCount / nodeEvents.length : 0,
    lastEvent: nodeEvents.length > 0 
      ? nodeEvents[nodeEvents.length - 1].timestamp 
      : null,
    eventsByType,
  };
}

/**
 * Get events within a time window
 */
export function getEventsInWindow(windowMs: number): GTEEvent[] {
  const cutoff = Date.now() - windowMs;
  return events.filter(e => e.timestamp >= cutoff);
}

/**
 * Get error rate for a time window
 */
export function getErrorRate(windowMs: number): number {
  const windowEvents = getEventsInWindow(windowMs);
  if (windowEvents.length === 0) return 0;
  
  const errorCount = windowEvents.filter(e => 
    e.severity === 'ERROR' || e.severity === 'CRITICAL'
  ).length;
  
  return errorCount / windowEvents.length;
}

/**
 * Cleanup expired events
 */
export function cleanup(): number {
  const cutoff = Date.now() - (config.retentionHours * 60 * 60 * 1000);
  const beforeCount = events.length;
  
  events = events.filter(e => e.receivedAt >= cutoff);
  
  const removed = beforeCount - events.length;
  
  if (removed > 0) {
    statsCache = null;
    console.log(`[EventStore] Cleanup: removed ${removed} expired events`);
  }
  
  return removed;
}

/**
 * Reset the event store
 */
export function resetEventStore(): void {
  events = [];
  statsCache = null;
  statsCacheTimestamp = 0;
  
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

/**
 * Get event count
 */
export function getEventCount(): number {
  return events.length;
}

/**
 * Shutdown the event store
 */
export function shutdownEventStore(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
  
  console.log(`[EventStore] Shutdown: ${events.length} events retained`);
}

// =============================================================================
// HELPERS
// =============================================================================

let eventCounter = 0;

function generateEventId(): string {
  eventCounter++;
  return `gte_${Date.now()}_${eventCounter.toString(36)}`;
}
