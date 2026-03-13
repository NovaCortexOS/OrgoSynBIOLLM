/**
 * Signal Listener
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Manages signal reception at the subsystem level.
 * Each subsystem has a listener that:
 * 
 * 1. Registers receptors for relevant signal types
 * 2. Processes incoming signals
 * 3. Triggers appropriate responses
 * 4. Maintains signal history
 * 
 * The listener abstracts the complexity of receptor management
 * and provides a clean API for subsystems to respond to signals.
 * 
 * @module csn3/receptor/listener
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  Signal,
  SignalType,
  SignalFamily,
  SignalMode,
  SignalPriority,
  SignalPayload,
  SignalReceptor,
  SIGNAL_TEMPLATES,
} from '../signals';

import {
  registerReceptor,
  unregisterReceptor,
} from '../emitter';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Signal handler function
 */
export type SignalHandler = (signal: Signal, context: HandlerContext) => Promise<void>;

/**
 * Context passed to signal handlers
 */
export interface HandlerContext {
  /** The listener that received the signal */
  listener: SubsystemListener;
  
  /** When the signal was received */
  receivedAt: EpochMs;
  
  /** Previous signals of the same type (for context) */
  recentSameType: Signal[];
  
  /** Current subsystem state (injected) */
  subsystemState?: Record<string, unknown>;
}

/**
 * Handler registration
 */
export interface HandlerRegistration {
  handlerId: UniqueId;
  signalTypes: SignalType[];
  signalFamilies?: SignalFamily[];
  handler: SignalHandler;
  priority: number; // Handler priority (higher = called first)
  registeredAt: EpochMs;
  active: boolean;
}

/**
 * Received signal record
 */
export interface ReceivedSignal {
  signal: Signal;
  receivedAt: EpochMs;
  handlers: Array<{
    handlerId: UniqueId;
    calledAt: EpochMs;
    completedAt?: EpochMs;
    success: boolean;
    error?: string;
  }>;
}

/**
 * Listener configuration
 */
export interface ListenerConfig {
  /** Maximum signals to keep in history */
  maxHistorySize: number;
  
  /** Maximum handlers per signal type */
  maxHandlersPerType: number;
  
  /** Whether to continue calling handlers on error */
  continueOnError: boolean;
  
  /** State provider function */
  stateProvider?: () => Record<string, unknown>;
}

const DEFAULT_CONFIG: ListenerConfig = {
  maxHistorySize: 500,
  maxHandlersPerType: 10,
  continueOnError: true,
};

// =============================================================================
// SUBSYSTEM LISTENER CLASS
// =============================================================================

/**
 * Listener for a specific subsystem
 */
export class SubsystemListener {
  /** Subsystem this listener belongs to */
  readonly subsystem: SubsystemClass;
  
  /** Configuration */
  private config: ListenerConfig;
  
  /** Registered handlers */
  private handlers: Map<UniqueId, HandlerRegistration> = new Map();
  
  /** Receptor IDs (for cleanup) */
  private receptorIds: UniqueId[] = [];
  
  /** Signal history */
  private history: ReceivedSignal[] = [];
  
  /** Whether listener is active */
  private _active: boolean = false;
  
  /** Statistics */
  private stats = {
    signalsReceived: 0,
    signalsHandled: 0,
    handlerErrors: 0,
  };
  
  constructor(subsystem: SubsystemClass, config: Partial<ListenerConfig> = {}) {
    this.subsystem = subsystem;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  /**
   * Start listening
   */
  start(): void {
    if (this._active) return;
    
    this._active = true;
    this.registerAllReceptors();
  }
  
  /**
   * Stop listening
   */
  stop(): void {
    if (!this._active) return;
    
    // Unregister all receptors
    for (const receptorId of this.receptorIds) {
      unregisterReceptor(receptorId);
    }
    this.receptorIds = [];
    
    this._active = false;
  }
  
  /**
   * Register a handler for signal types
   */
  on(
    signalTypes: SignalType | SignalType[],
    handler: SignalHandler,
    options?: {
      families?: SignalFamily[];
      priority?: number;
    }
  ): UniqueId {
    const types = Array.isArray(signalTypes) ? signalTypes : [signalTypes];
    
    const registration: HandlerRegistration = {
      handlerId: generateId(),
      signalTypes: types,
      signalFamilies: options?.families,
      handler,
      priority: options?.priority ?? 0,
      registeredAt: nowMs(),
      active: true,
    };
    
    this.handlers.set(registration.handlerId, registration);
    
    // If already active, register receptor for new types
    if (this._active) {
      this.registerReceptorForTypes(types, options?.families);
    }
    
    return registration.handlerId;
  }
  
  /**
   * Unregister a handler
   */
  off(handlerId: UniqueId): boolean {
    return this.handlers.delete(handlerId);
  }
  
  /**
   * Register handler for a signal family
   */
  onFamily(
    family: SignalFamily,
    handler: SignalHandler,
    options?: { priority?: number }
  ): UniqueId {
    // Get all signal types in this family
    const types = Object.entries(SIGNAL_TEMPLATES)
      .filter(([_, template]) => template.family === family)
      .map(([type, _]) => type as SignalType);
    
    return this.on(types, handler, { families: [family], ...options });
  }
  
  /**
   * Handle an incoming signal
   */
  async handleSignal(signal: Signal): Promise<void> {
    if (!this._active) return;
    
    const receivedAt = nowMs();
    this.stats.signalsReceived++;
    
    // Find matching handlers
    const matchingHandlers = this.findMatchingHandlers(signal);
    
    // Sort by priority (highest first)
    matchingHandlers.sort((a, b) => b.priority - a.priority);
    
    // Create received signal record
    const received: ReceivedSignal = {
      signal,
      receivedAt,
      handlers: [],
    };
    
    // Get recent signals of same type for context
    const recentSameType = this.history
      .filter(h => h.signal.type === signal.type)
      .slice(-5)
      .map(h => h.signal);
    
    // Create context
    const context: HandlerContext = {
      listener: this,
      receivedAt,
      recentSameType,
      subsystemState: this.config.stateProvider?.(),
    };
    
    // Call handlers
    for (const handler of matchingHandlers) {
      const handlerRecord = {
        handlerId: handler.handlerId,
        calledAt: nowMs(),
        success: false as boolean,
        completedAt: undefined as EpochMs | undefined,
        error: undefined as string | undefined,
      };
      
      try {
        await handler.handler(signal, context);
        handlerRecord.success = true;
        handlerRecord.completedAt = nowMs();
        this.stats.signalsHandled++;
      } catch (error) {
        handlerRecord.error = (error as Error).message;
        handlerRecord.completedAt = nowMs();
        this.stats.handlerErrors++;
        
        if (!this.config.continueOnError) {
          received.handlers.push(handlerRecord);
          break;
        }
      }
      
      received.handlers.push(handlerRecord);
    }
    
    // Add to history
    this.addToHistory(received);
  }
  
  /**
   * Get signal history
   */
  getHistory(): ReceivedSignal[] {
    return [...this.history];
  }
  
  /**
   * Get signals by type from history
   */
  getHistoryByType(type: SignalType): ReceivedSignal[] {
    return this.history.filter(r => r.signal.type === type);
  }
  
  /**
   * Get listener statistics
   */
  getStats(): typeof this.stats & { active: boolean; handlerCount: number } {
    return {
      ...this.stats,
      active: this._active,
      handlerCount: this.handlers.size,
    };
  }
  
  /**
   * Check if active
   */
  get active(): boolean {
    return this._active;
  }
  
  // ===========================================================================
  // PRIVATE METHODS
  // ===========================================================================
  
  /**
   * Register receptors for all handlers
   */
  private registerAllReceptors(): void {
    // Collect all signal types from handlers
    const allTypes = new Set<SignalType>();
    const allFamilies = new Set<SignalFamily>();
    
    for (const handler of this.handlers.values()) {
      handler.signalTypes.forEach(t => allTypes.add(t));
      handler.signalFamilies?.forEach(f => allFamilies.add(f));
    }
    
    this.registerReceptorForTypes(
      Array.from(allTypes),
      allFamilies.size > 0 ? Array.from(allFamilies) : undefined
    );
  }
  
  /**
   * Register a receptor for specific types
   */
  private registerReceptorForTypes(
    types: SignalType[],
    families?: SignalFamily[]
  ): void {
    const receptor = registerReceptor(
      this.subsystem,
      types,
      (signal) => this.handleSignal(signal),
      { bindsFamilies: families }
    );
    
    this.receptorIds.push(receptor.receptorId);
  }
  
  /**
   * Find handlers that match a signal
   */
  private findMatchingHandlers(signal: Signal): HandlerRegistration[] {
    const matching: HandlerRegistration[] = [];
    
    for (const handler of this.handlers.values()) {
      if (!handler.active) continue;
      
      // Check type match
      if (handler.signalTypes.includes(signal.type)) {
        matching.push(handler);
        continue;
      }
      
      // Check family match
      if (handler.signalFamilies?.includes(signal.family)) {
        matching.push(handler);
      }
    }
    
    return matching;
  }
  
  /**
   * Add to history with size management
   */
  private addToHistory(received: ReceivedSignal): void {
    this.history.push(received);
    
    if (this.history.length > this.config.maxHistorySize) {
      this.history = this.history.slice(-this.config.maxHistorySize);
    }
  }
}

// =============================================================================
// LISTENER REGISTRY
// =============================================================================

/**
 * Global listener registry
 */
const listenerRegistry: Map<SubsystemClass, SubsystemListener> = new Map();

/**
 * Create and register a listener for a subsystem
 */
export function createListener(
  subsystem: SubsystemClass,
  config?: Partial<ListenerConfig>
): SubsystemListener {
  if (listenerRegistry.has(subsystem)) {
    throw new Error(`Listener already exists for ${subsystem}`);
  }
  
  const listener = new SubsystemListener(subsystem, config);
  listenerRegistry.set(subsystem, listener);
  return listener;
}

/**
 * Get listener for a subsystem
 */
export function getListener(subsystem: SubsystemClass): SubsystemListener | undefined {
  return listenerRegistry.get(subsystem);
}

/**
 * Get or create listener
 */
export function getOrCreateListener(
  subsystem: SubsystemClass,
  config?: Partial<ListenerConfig>
): SubsystemListener {
  const existing = listenerRegistry.get(subsystem);
  if (existing) return existing;
  return createListener(subsystem, config);
}

/**
 * Remove listener
 */
export function removeListener(subsystem: SubsystemClass): boolean {
  const listener = listenerRegistry.get(subsystem);
  if (listener) {
    listener.stop();
    return listenerRegistry.delete(subsystem);
  }
  return false;
}

/**
 * Get all listeners
 */
export function getAllListeners(): SubsystemListener[] {
  return Array.from(listenerRegistry.values());
}

/**
 * Start all listeners
 */
export function startAllListeners(): void {
  for (const listener of listenerRegistry.values()) {
    listener.start();
  }
}

/**
 * Stop all listeners
 */
export function stopAllListeners(): void {
  for (const listener of listenerRegistry.values()) {
    listener.stop();
  }
}

/**
 * Get listener registry stats
 */
export function getListenerRegistryStats(): {
  totalListeners: number;
  activeListeners: number;
  totalSignalsReceived: number;
  totalHandlerErrors: number;
} {
  let totalSignalsReceived = 0;
  let totalHandlerErrors = 0;
  let activeCount = 0;
  
  for (const listener of listenerRegistry.values()) {
    const stats = listener.getStats();
    totalSignalsReceived += stats.signalsReceived;
    totalHandlerErrors += stats.handlerErrors;
    if (stats.active) activeCount++;
  }
  
  return {
    totalListeners: listenerRegistry.size,
    activeListeners: activeCount,
    totalSignalsReceived,
    totalHandlerErrors,
  };
}
