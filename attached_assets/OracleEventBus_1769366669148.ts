/**
 * Oracle Event Bus - Central Nervous System
 * ==========================================
 * 
 * "Without the event bus, NovaOracle is blind, deaf, and mute."
 * 
 * This transforms Somatic Forge from isolated modules into a SENSORIUM.
 * 
 * Publishers:
 * - Xi Memory Bank → consolidation, drift, confidence updates
 * - XT5 Motor Learning → proposals, parameter changes
 * - NICS Daemon → gate results, constitutional verdicts
 * - NSE Execution → motor outputs, position updates
 * - CCIP Layer → watermarks, attribution events
 * - DSMetaN → governance alerts
 * - NovaOracle → recommendations, metacognition cycles
 * 
 * This is PILLAR 1 of the Four Pillars to improve Somatic Forge.
 * "Highest Leverage, Lowest Complexity"
 */

import * as crypto from 'crypto';
import {
  OracleEvent,
  EventSource,
  EventCategory,
  OracleEventType_All,
  EventPriority,
  EventSeverity,
  CrisisLevel,
  EventMetadata,
  EventFilter,
  SubscriptionOptions,
  EventHandler,
  Subscription,
  EventBusConfig,
  EventBusStats,
  DEFAULT_EVENT_BUS_CONFIG
} from './eventBusTypes';

// =============================================================================
// UUID v7 GENERATOR (Time-ordered UUIDs)
// =============================================================================

/**
 * Generate UUID v7 (time-ordered)
 * Events can be sorted by ID to get chronological order
 */
export function generateUUIDv7(): string {
  const timestamp = Date.now();
  const timestampHex = timestamp.toString(16).padStart(12, '0');
  const randomBytes = crypto.randomBytes(10).toString('hex');
  
  // UUID v7 format: tttttttt-tttt-7xxx-yxxx-xxxxxxxxxxxx
  const uuid = [
    timestampHex.slice(0, 8),
    timestampHex.slice(8, 12),
    '7' + randomBytes.slice(0, 3),
    ((parseInt(randomBytes.slice(3, 4), 16) & 0x3) | 0x8).toString(16) + randomBytes.slice(4, 7),
    randomBytes.slice(7, 19)
  ].join('-');
  
  return uuid;
}

// =============================================================================
// PRIORITY QUEUE FOR EVENTS
// =============================================================================

const PRIORITY_ORDER: Record<EventPriority, number> = {
  'CRITICAL': 0,
  'HIGH': 1,
  'NORMAL': 2,
  'LOW': 3,
  'DIAGNOSTIC': 4
};

class PriorityEventQueue {
  private queues: Map<EventPriority, OracleEvent[]> = new Map([
    ['CRITICAL', []],
    ['HIGH', []],
    ['NORMAL', []],
    ['LOW', []],
    ['DIAGNOSTIC', []]
  ]);
  
  private totalSize: number = 0;
  
  enqueue(event: OracleEvent): void {
    const queue = this.queues.get(event.priority);
    if (queue) {
      queue.push(event);
      this.totalSize++;
    }
  }
  
  dequeue(): OracleEvent | null {
    for (const priority of ['CRITICAL', 'HIGH', 'NORMAL', 'LOW', 'DIAGNOSTIC'] as EventPriority[]) {
      const queue = this.queues.get(priority);
      if (queue && queue.length > 0) {
        this.totalSize--;
        return queue.shift()!;
      }
    }
    return null;
  }
  
  peek(): OracleEvent | null {
    for (const priority of ['CRITICAL', 'HIGH', 'NORMAL', 'LOW', 'DIAGNOSTIC'] as EventPriority[]) {
      const queue = this.queues.get(priority);
      if (queue && queue.length > 0) {
        return queue[0];
      }
    }
    return null;
  }
  
  size(): number {
    return this.totalSize;
  }
  
  clear(): void {
    for (const queue of this.queues.values()) {
      queue.length = 0;
    }
    this.totalSize = 0;
  }
  
  getByPriority(priority: EventPriority): OracleEvent[] {
    return [...(this.queues.get(priority) || [])];
  }
}

// =============================================================================
// SUBSCRIPTION MANAGER
// =============================================================================

interface InternalSubscription {
  id: string;
  subscriberId: string;
  filter: EventFilter;
  handler: EventHandler;
  options: SubscriptionOptions;
  createdAt: number;
  eventsReceived: number;
  eventsProcessed: number;
  lastEventAt: number | null;
  paused: boolean;
}

class SubscriptionManager {
  private subscriptions: Map<string, InternalSubscription> = new Map();
  private subscriberIndex: Map<string, Set<string>> = new Map(); // subscriberId -> subscription IDs
  
  add(options: SubscriptionOptions): Subscription {
    const id = generateUUIDv7();
    
    const internal: InternalSubscription = {
      id,
      subscriberId: options.subscriberId,
      filter: options.filter,
      handler: options.handler,
      options,
      createdAt: Date.now(),
      eventsReceived: 0,
      eventsProcessed: 0,
      lastEventAt: null,
      paused: false
    };
    
    this.subscriptions.set(id, internal);
    
    // Index by subscriber
    if (!this.subscriberIndex.has(options.subscriberId)) {
      this.subscriberIndex.set(options.subscriberId, new Set());
    }
    this.subscriberIndex.get(options.subscriberId)!.add(id);
    
    // Create public handle
    const subscription: Subscription = {
      id,
      subscriberId: options.subscriberId,
      filter: options.filter,
      createdAt: internal.createdAt,
      eventsReceived: internal.eventsReceived,
      eventsProcessed: internal.eventsProcessed,
      lastEventAt: internal.lastEventAt,
      unsubscribe: () => this.remove(id),
      pause: () => { internal.paused = true; },
      resume: () => { internal.paused = false; },
      isPaused: () => internal.paused
    };
    
    return subscription;
  }
  
  remove(id: string): boolean {
    const sub = this.subscriptions.get(id);
    if (!sub) return false;
    
    this.subscriptions.delete(id);
    this.subscriberIndex.get(sub.subscriberId)?.delete(id);
    
    return true;
  }
  
  removeBySubscriber(subscriberId: string): number {
    const ids = this.subscriberIndex.get(subscriberId);
    if (!ids) return 0;
    
    let removed = 0;
    for (const id of ids) {
      if (this.subscriptions.delete(id)) {
        removed++;
      }
    }
    
    this.subscriberIndex.delete(subscriberId);
    return removed;
  }
  
  getMatching(event: OracleEvent): InternalSubscription[] {
    const matching: InternalSubscription[] = [];
    
    for (const sub of this.subscriptions.values()) {
      if (sub.paused) continue;
      if (this.matchesFilter(event, sub.filter)) {
        matching.push(sub);
      }
    }
    
    return matching;
  }
  
  private matchesFilter(event: OracleEvent, filter: EventFilter): boolean {
    // Category filter
    if (filter.categories && !filter.categories.includes(event.category)) {
      return false;
    }
    
    // Type filter
    if (filter.types && !filter.types.includes(event.type)) {
      return false;
    }
    
    // Source node filter
    if (filter.sourceNodeIds && !filter.sourceNodeIds.includes(event.source.nodeId)) {
      return false;
    }
    
    // Source role filter
    if (filter.sourceRoles && !filter.sourceRoles.includes(event.source.nodeRole)) {
      return false;
    }
    
    // Priority filter
    if (filter.minPriority) {
      if (PRIORITY_ORDER[event.priority] > PRIORITY_ORDER[filter.minPriority]) {
        return false;
      }
    }
    
    // Crisis level filter
    if (filter.crisisLevels && event.crisisLevel) {
      if (!filter.crisisLevels.includes(event.crisisLevel)) {
        return false;
      }
    }
    
    // Tag filter
    if (filter.tags && event.metadata.tags) {
      const hasMatchingTag = filter.tags.some(t => event.metadata.tags!.includes(t));
      if (!hasMatchingTag) return false;
    }
    
    // Trace ID filter
    if (filter.traceId && event.traceId !== filter.traceId) {
      return false;
    }
    
    // Custom predicate
    if (filter.predicate && !filter.predicate(event)) {
      return false;
    }
    
    return true;
  }
  
  get count(): number {
    return this.subscriptions.size;
  }
  
  getStats(): { subscriberId: string; subscriptionCount: number; eventsReceived: number }[] {
    const stats: Map<string, { subscriptionCount: number; eventsReceived: number }> = new Map();
    
    for (const sub of this.subscriptions.values()) {
      const existing = stats.get(sub.subscriberId) || { subscriptionCount: 0, eventsReceived: 0 };
      existing.subscriptionCount++;
      existing.eventsReceived += sub.eventsReceived;
      stats.set(sub.subscriberId, existing);
    }
    
    return Array.from(stats.entries()).map(([subscriberId, s]) => ({
      subscriberId,
      ...s
    }));
  }
}

// =============================================================================
// ORACLE EVENT BUS
// =============================================================================

/**
 * Oracle Event Bus
 * 
 * The central nervous system of NovaCortexOS.
 * Connects all nodes through a publish-subscribe event system.
 */
export class OracleEventBus {
  private config: EventBusConfig;
  private eventQueue: PriorityEventQueue;
  private subscriptionManager: SubscriptionManager;
  private deadLetterQueue: OracleEvent[] = [];
  private eventHistory: OracleEvent[] = [];
  private historyMaxSize: number = 1000;
  
  // Statistics
  private stats = {
    totalPublished: 0,
    totalDelivered: 0,
    totalFailed: 0,
    eventsByCategory: {} as Record<EventCategory, number>,
    eventsByPriority: {} as Record<EventPriority, number>,
    processingTimes: [] as number[],
    startedAt: Date.now()
  };
  
  // Processing state
  private processing: boolean = false;
  private processingPromise: Promise<void> | null = null;
  private healthCheckTimer: NodeJS.Timer | null = null;
  
  constructor(config: Partial<EventBusConfig> = {}) {
    this.config = { ...DEFAULT_EVENT_BUS_CONFIG, ...config };
    this.eventQueue = new PriorityEventQueue();
    this.subscriptionManager = new SubscriptionManager();
    
    // Initialize category/priority counters
    for (const cat of ['EPISTEMIC', 'MOTOR', 'CONSTITUTIONAL', 'GOVERNANCE', 'ORACLE', 'SYSTEM'] as EventCategory[]) {
      this.stats.eventsByCategory[cat] = 0;
    }
    for (const pri of ['CRITICAL', 'HIGH', 'NORMAL', 'LOW', 'DIAGNOSTIC'] as EventPriority[]) {
      this.stats.eventsByPriority[pri] = 0;
    }
    
    // Start health check if configured
    if (this.config.healthCheckIntervalMs > 0) {
      this.startHealthCheck();
    }
    
    this.log('INFO', 'Oracle Event Bus initialized');
  }
  
  // ===========================================================================
  // PUBLISHING
  // ===========================================================================
  
  /**
   * Publish an event to the bus
   */
  publish<T>(event: Omit<OracleEvent<T>, 'eventId' | 'timestamp'>): string {
    const eventId = generateUUIDv7();
    const timestamp = Date.now();
    
    const fullEvent: OracleEvent<T> = {
      ...event,
      eventId,
      timestamp,
      metadata: {
        schemaVersion: '1.0',
        ...event.metadata
      }
    };
    
    // Check buffer size
    if (this.eventQueue.size() >= this.config.maxBufferSize) {
      this.log('WARN', `Event buffer full (${this.config.maxBufferSize}), dropping oldest events`);
      // Drop oldest low-priority events
      const dropped = this.eventQueue.dequeue();
      if (dropped) {
        this.deadLetterQueue.push(dropped);
      }
    }
    
    // Enqueue event
    this.eventQueue.enqueue(fullEvent as OracleEvent);
    
    // Update stats
    this.stats.totalPublished++;
    this.stats.eventsByCategory[fullEvent.category]++;
    this.stats.eventsByPriority[fullEvent.priority]++;
    
    // Add to history
    this.addToHistory(fullEvent as OracleEvent);
    
    // Log
    this.log('DEBUG', `Event published: ${fullEvent.type} [${eventId.substring(0, 8)}]`);
    
    // Trigger processing
    this.triggerProcessing();
    
    return eventId;
  }
  
  /**
   * Publish a simple event (convenience method)
   */
  emit(
    category: EventCategory,
    type: OracleEventType_All,
    source: EventSource,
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
    return this.publish({
      category,
      type,
      source,
      payload,
      priority: options.priority || 'NORMAL',
      severity: options.severity || 'INFO',
      crisisLevel: options.crisisLevel,
      traceId: options.traceId || generateUUIDv7(),
      parentEventId: options.parentEventId,
      metadata: {
        tags: options.tags
      }
    });
  }
  
  // ===========================================================================
  // SUBSCRIBING
  // ===========================================================================
  
  /**
   * Subscribe to events
   */
  subscribe(options: SubscriptionOptions): Subscription {
    const subscription = this.subscriptionManager.add(options);
    
    this.log('INFO', `Subscriber added: ${options.subscriberId} [${subscription.id.substring(0, 8)}]`);
    
    // Emit system event
    this.emit(
      'SYSTEM',
      'BUS_SUBSCRIBER_ADDED',
      { nodeId: 'EVENT_BUS', nodeRole: 'SYSTEM' },
      { subscriberId: options.subscriberId, subscriptionId: subscription.id },
      { priority: 'LOW', severity: 'INFO' }
    );
    
    return subscription;
  }
  
  /**
   * Subscribe to specific event types (convenience method)
   */
  on(
    types: OracleEventType_All | OracleEventType_All[],
    handler: EventHandler,
    subscriberId?: string
  ): Subscription {
    const typeArray = Array.isArray(types) ? types : [types];
    
    return this.subscribe({
      subscriberId: subscriberId || `anon-${generateUUIDv7().substring(0, 8)}`,
      filter: { types: typeArray },
      handler
    });
  }
  
  /**
   * Subscribe to a category (convenience method)
   */
  onCategory(
    category: EventCategory,
    handler: EventHandler,
    subscriberId?: string
  ): Subscription {
    return this.subscribe({
      subscriberId: subscriberId || `anon-${generateUUIDv7().substring(0, 8)}`,
      filter: { categories: [category] },
      handler
    });
  }
  
  /**
   * Subscribe to crisis events
   */
  onCrisis(
    levels: CrisisLevel[],
    handler: EventHandler,
    subscriberId?: string
  ): Subscription {
    return this.subscribe({
      subscriberId: subscriberId || `crisis-${generateUUIDv7().substring(0, 8)}`,
      filter: { crisisLevels: levels, minPriority: 'HIGH' },
      handler
    });
  }
  
  /**
   * Unsubscribe by subscriber ID
   */
  unsubscribe(subscriberId: string): number {
    const removed = this.subscriptionManager.removeBySubscriber(subscriberId);
    
    if (removed > 0) {
      this.log('INFO', `Subscriber removed: ${subscriberId} (${removed} subscriptions)`);
      
      this.emit(
        'SYSTEM',
        'BUS_SUBSCRIBER_REMOVED',
        { nodeId: 'EVENT_BUS', nodeRole: 'SYSTEM' },
        { subscriberId, subscriptionsRemoved: removed },
        { priority: 'LOW', severity: 'INFO' }
      );
    }
    
    return removed;
  }
  
  // ===========================================================================
  // EVENT PROCESSING
  // ===========================================================================
  
  private async triggerProcessing(): Promise<void> {
    if (this.processing) return;
    
    this.processing = true;
    this.processingPromise = this.processEvents();
    
    try {
      await this.processingPromise;
    } finally {
      this.processing = false;
      this.processingPromise = null;
    }
  }
  
  private async processEvents(): Promise<void> {
    while (true) {
      const event = this.eventQueue.dequeue();
      if (!event) break;
      
      const startTime = Date.now();
      
      // Check expiration
      if (event.expiresAt && Date.now() > event.expiresAt) {
        this.log('DEBUG', `Event expired: ${event.type} [${event.eventId.substring(0, 8)}]`);
        continue;
      }
      
      // Get matching subscriptions
      const subscriptions = this.subscriptionManager.getMatching(event);
      
      if (subscriptions.length === 0) {
        this.log('DEBUG', `No subscribers for: ${event.type}`);
        continue;
      }
      
      // Deliver to all subscribers
      const deliveryPromises = subscriptions.map(sub => 
        this.deliverToSubscriber(event, sub)
      );
      
      await Promise.allSettled(deliveryPromises);
      
      // Track processing time
      const processingTime = Date.now() - startTime;
      this.stats.processingTimes.push(processingTime);
      if (this.stats.processingTimes.length > 1000) {
        this.stats.processingTimes.shift();
      }
    }
  }
  
  private async deliverToSubscriber(
    event: OracleEvent,
    subscription: InternalSubscription
  ): Promise<void> {
    subscription.eventsReceived++;
    
    try {
      await Promise.resolve(subscription.handler(event));
      subscription.eventsProcessed++;
      subscription.lastEventAt = Date.now();
      this.stats.totalDelivered++;
      
    } catch (error) {
      this.stats.totalFailed++;
      
      this.log('ERROR', `Delivery failed to ${subscription.subscriberId}: ${error}`);
      
      // Call error handler if provided
      if (subscription.options.onError) {
        try {
          subscription.options.onError(error as Error, event);
        } catch (e) {
          // Ignore errors in error handler
        }
      }
      
      // Retry logic
      const retryCount = (event.metadata.retryCount || 0) + 1;
      const maxRetries = event.metadata.maxRetries ?? this.config.retryPolicy.maxRetries;
      
      if (retryCount <= maxRetries) {
        // Re-queue with incremented retry count
        const retryEvent = {
          ...event,
          metadata: {
            ...event.metadata,
            retryCount
          }
        };
        
        const delay = Math.min(
          this.config.retryPolicy.baseDelayMs * Math.pow(this.config.retryPolicy.backoffMultiplier, retryCount - 1),
          this.config.retryPolicy.maxDelayMs
        );
        
        setTimeout(() => {
          this.eventQueue.enqueue(retryEvent);
          this.triggerProcessing();
        }, delay);
        
      } else if (this.config.enableDeadLetterQueue) {
        // Move to dead letter queue
        this.deadLetterQueue.push(event);
        if (this.deadLetterQueue.length > this.config.deadLetterQueueSize) {
          this.deadLetterQueue.shift();
        }
      }
    }
  }
  
  // ===========================================================================
  // HISTORY & QUERIES
  // ===========================================================================
  
  private addToHistory(event: OracleEvent): void {
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.historyMaxSize) {
      this.eventHistory.shift();
    }
  }
  
  /**
   * Query recent events
   */
  queryHistory(filter: EventFilter & { limit?: number; after?: number }): OracleEvent[] {
    let events = [...this.eventHistory];
    
    // Apply time filter
    if (filter.after) {
      events = events.filter(e => e.timestamp > filter.after!);
    }
    
    // Apply other filters using subscription manager's logic
    events = events.filter(e => {
      if (filter.categories && !filter.categories.includes(e.category)) return false;
      if (filter.types && !filter.types.includes(e.type)) return false;
      if (filter.sourceNodeIds && !filter.sourceNodeIds.includes(e.source.nodeId)) return false;
      if (filter.traceId && e.traceId !== filter.traceId) return false;
      if (filter.predicate && !filter.predicate(e)) return false;
      return true;
    });
    
    // Apply limit
    if (filter.limit && events.length > filter.limit) {
      events = events.slice(-filter.limit);
    }
    
    return events;
  }
  
  /**
   * Get events by trace ID
   */
  getTrace(traceId: string): OracleEvent[] {
    return this.eventHistory.filter(e => e.traceId === traceId);
  }
  
  /**
   * Get dead letter queue
   */
  getDeadLetterQueue(): OracleEvent[] {
    return [...this.deadLetterQueue];
  }
  
  /**
   * Clear dead letter queue
   */
  clearDeadLetterQueue(): number {
    const count = this.deadLetterQueue.length;
    this.deadLetterQueue = [];
    return count;
  }
  
  // ===========================================================================
  // HEALTH & STATISTICS
  // ===========================================================================
  
  private startHealthCheck(): void {
    this.healthCheckTimer = setInterval(() => {
      this.emit(
        'SYSTEM',
        'HEARTBEAT',
        { nodeId: 'EVENT_BUS', nodeRole: 'SYSTEM' },
        this.getStats(),
        { priority: 'DIAGNOSTIC', severity: 'DEBUG' }
      );
    }, this.config.healthCheckIntervalMs);
  }
  
  /**
   * Get bus statistics
   */
  getStats(): EventBusStats {
    const avgProcessingTime = this.stats.processingTimes.length > 0
      ? this.stats.processingTimes.reduce((a, b) => a + b, 0) / this.stats.processingTimes.length
      : 0;
    
    return {
      totalPublished: this.stats.totalPublished,
      totalDelivered: this.stats.totalDelivered,
      totalFailed: this.stats.totalFailed,
      bufferSize: this.eventQueue.size(),
      activeSubscriptions: this.subscriptionManager.count,
      deadLetterQueueSize: this.deadLetterQueue.length,
      eventsByCategory: { ...this.stats.eventsByCategory },
      eventsByPriority: { ...this.stats.eventsByPriority },
      avgProcessingTimeMs: avgProcessingTime,
      uptimeMs: Date.now() - this.stats.startedAt,
      lastEventAt: this.eventHistory.length > 0 
        ? this.eventHistory[this.eventHistory.length - 1].timestamp 
        : null,
      healthy: this.isHealthy()
    };
  }
  
  /**
   * Check if bus is healthy
   */
  isHealthy(): boolean {
    // Unhealthy conditions:
    // - Buffer > 80% full
    // - Dead letter queue > 50% full
    // - Failure rate > 10%
    
    const bufferUsage = this.eventQueue.size() / this.config.maxBufferSize;
    const dlqUsage = this.deadLetterQueue.length / this.config.deadLetterQueueSize;
    const failureRate = this.stats.totalPublished > 0
      ? this.stats.totalFailed / this.stats.totalPublished
      : 0;
    
    return bufferUsage < 0.8 && dlqUsage < 0.5 && failureRate < 0.1;
  }
  
  /**
   * Get subscription statistics
   */
  getSubscriptionStats(): ReturnType<SubscriptionManager['getStats']> {
    return this.subscriptionManager.getStats();
  }
  
  // ===========================================================================
  // LIFECYCLE
  // ===========================================================================
  
  /**
   * Shutdown the bus gracefully
   */
  async shutdown(): Promise<void> {
    this.log('INFO', 'Shutting down Oracle Event Bus...');
    
    // Stop health check
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
    
    // Wait for current processing to complete
    if (this.processingPromise) {
      await this.processingPromise;
    }
    
    // Process remaining events
    await this.triggerProcessing();
    
    this.log('INFO', 'Oracle Event Bus shut down');
  }
  
  /**
   * Reset the bus (for testing)
   */
  reset(): void {
    this.eventQueue.clear();
    this.deadLetterQueue = [];
    this.eventHistory = [];
    
    this.stats = {
      totalPublished: 0,
      totalDelivered: 0,
      totalFailed: 0,
      eventsByCategory: {} as Record<EventCategory, number>,
      eventsByPriority: {} as Record<EventPriority, number>,
      processingTimes: [],
      startedAt: Date.now()
    };
    
    for (const cat of ['EPISTEMIC', 'MOTOR', 'CONSTITUTIONAL', 'GOVERNANCE', 'ORACLE', 'SYSTEM'] as EventCategory[]) {
      this.stats.eventsByCategory[cat] = 0;
    }
    for (const pri of ['CRITICAL', 'HIGH', 'NORMAL', 'LOW', 'DIAGNOSTIC'] as EventPriority[]) {
      this.stats.eventsByPriority[pri] = 0;
    }
  }
  
  // ===========================================================================
  // LOGGING
  // ===========================================================================
  
  private log(level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR', message: string): void {
    const levels = ['DEBUG', 'INFO', 'WARN', 'ERROR'];
    if (levels.indexOf(level) >= levels.indexOf(this.config.logLevel)) {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] [EVENT_BUS] [${level}] ${message}`);
    }
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

let busInstance: OracleEventBus | null = null;

/**
 * Get or create the global Event Bus instance
 */
export function getEventBus(config?: Partial<EventBusConfig>): OracleEventBus {
  if (!busInstance) {
    busInstance = new OracleEventBus(config);
  }
  return busInstance;
}

/**
 * Reset the global Event Bus instance (for testing)
 */
export function resetEventBus(): void {
  if (busInstance) {
    busInstance.reset();
  }
  busInstance = null;
}

