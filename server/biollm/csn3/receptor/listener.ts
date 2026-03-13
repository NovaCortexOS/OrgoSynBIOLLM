/**
 * Signal Listener
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  EpochMs,
  UniqueId,
  SubsystemClass,
} from '../../csn1/types/primitives';
import { generateId } from '../../csn1/crypto';
import {
  Signal,
  SignalType,
  SignalFamily,
  SignalReceptor,
  SIGNAL_TEMPLATES,
  nowMs,
} from '../signals';
import { registerReceptor, unregisterReceptor } from '../emitter';

export type SignalHandler = (signal: Signal, context: HandlerContext) => Promise<void>;

export interface HandlerContext {
  listener: SubsystemListener;
  receivedAt: EpochMs;
  recentSameType: Signal[];
  subsystemState?: Record<string, unknown>;
}

export interface HandlerRegistration {
  handlerId: UniqueId;
  signalTypes: SignalType[];
  signalFamilies?: SignalFamily[];
  handler: SignalHandler;
  priority: number;
  registeredAt: EpochMs;
  active: boolean;
}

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

export interface ListenerConfig {
  maxHistorySize: number;
  maxHandlersPerType: number;
  continueOnError: boolean;
  stateProvider?: () => Record<string, unknown>;
}

const DEFAULT_CONFIG: ListenerConfig = {
  maxHistorySize: 500,
  maxHandlersPerType: 10,
  continueOnError: true,
};

export class SubsystemListener {
  readonly subsystem: SubsystemClass;
  private config: ListenerConfig;
  private handlers: Map<UniqueId, HandlerRegistration> = new Map();
  private receptorIds: UniqueId[] = [];
  private history: ReceivedSignal[] = [];
  private _active: boolean = false;
  private stats = { signalsReceived: 0, signalsHandled: 0, handlerErrors: 0 };
  
  constructor(subsystem: SubsystemClass, config: Partial<ListenerConfig> = {}) {
    this.subsystem = subsystem;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  start(): void {
    if (this._active) return;
    this._active = true;
    this.registerAllReceptors();
  }
  
  stop(): void {
    if (!this._active) return;
    for (const receptorId of this.receptorIds) {
      unregisterReceptor(receptorId);
    }
    this.receptorIds = [];
    this._active = false;
  }
  
  on(
    signalTypes: SignalType | SignalType[],
    handler: SignalHandler,
    options?: { families?: SignalFamily[]; priority?: number }
  ): UniqueId {
    const types = Array.isArray(signalTypes) ? signalTypes : [signalTypes];
    const registration: HandlerRegistration = {
      handlerId: generateId('handler'),
      signalTypes: types,
      signalFamilies: options?.families,
      handler,
      priority: options?.priority ?? 0,
      registeredAt: nowMs(),
      active: true,
    };
    this.handlers.set(registration.handlerId, registration);
    if (this._active) {
      this.registerReceptorForTypes(types, options?.families);
    }
    return registration.handlerId;
  }
  
  off(handlerId: UniqueId): boolean {
    return this.handlers.delete(handlerId);
  }
  
  onFamily(family: SignalFamily, handler: SignalHandler, options?: { priority?: number }): UniqueId {
    const types = Object.entries(SIGNAL_TEMPLATES)
      .filter(([_, template]) => template.family === family)
      .map(([type, _]) => type as SignalType);
    return this.on(types, handler, { families: [family], ...options });
  }
  
  async handleSignal(signal: Signal): Promise<void> {
    if (!this._active) return;
    const receivedAt = nowMs();
    this.stats.signalsReceived++;
    const matchingHandlers = this.findMatchingHandlers(signal);
    matchingHandlers.sort((a, b) => b.priority - a.priority);
    
    const received: ReceivedSignal = { signal, receivedAt, handlers: [] };
    const recentSameType = this.history
      .filter(h => h.signal.type === signal.type)
      .slice(-5)
      .map(h => h.signal);
    const context: HandlerContext = {
      listener: this,
      receivedAt,
      recentSameType,
      subsystemState: this.config.stateProvider?.(),
    };
    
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
    this.addToHistory(received);
  }
  
  getHistory(): ReceivedSignal[] { return [...this.history]; }
  getHistoryByType(type: SignalType): ReceivedSignal[] {
    return this.history.filter(r => r.signal.type === type);
  }
  getStats() { return { ...this.stats, active: this._active, handlerCount: this.handlers.size }; }
  get active(): boolean { return this._active; }
  
  private registerAllReceptors(): void {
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
  
  private registerReceptorForTypes(types: SignalType[], families?: SignalFamily[]): void {
    const receptor = registerReceptor(
      this.subsystem,
      types,
      (signal) => this.handleSignal(signal),
      { bindsFamilies: families }
    );
    this.receptorIds.push(receptor.receptorId);
  }
  
  private findMatchingHandlers(signal: Signal): HandlerRegistration[] {
    const matching: HandlerRegistration[] = [];
    for (const handler of this.handlers.values()) {
      if (!handler.active) continue;
      if (handler.signalTypes.includes(signal.type)) {
        matching.push(handler);
        continue;
      }
      if (handler.signalFamilies?.includes(signal.family)) {
        matching.push(handler);
      }
    }
    return matching;
  }
  
  private addToHistory(received: ReceivedSignal): void {
    this.history.push(received);
    if (this.history.length > this.config.maxHistorySize) {
      this.history = this.history.slice(-this.config.maxHistorySize);
    }
  }
}

const listenerRegistry: Map<SubsystemClass, SubsystemListener> = new Map();

export function createListener(subsystem: SubsystemClass, config?: Partial<ListenerConfig>): SubsystemListener {
  if (listenerRegistry.has(subsystem)) {
    throw new Error(`Listener already exists for ${subsystem}`);
  }
  const listener = new SubsystemListener(subsystem, config);
  listenerRegistry.set(subsystem, listener);
  return listener;
}

export function getListener(subsystem: SubsystemClass): SubsystemListener | undefined {
  return listenerRegistry.get(subsystem);
}

export function getOrCreateListener(subsystem: SubsystemClass, config?: Partial<ListenerConfig>): SubsystemListener {
  const existing = listenerRegistry.get(subsystem);
  if (existing) return existing;
  return createListener(subsystem, config);
}

export function removeListener(subsystem: SubsystemClass): boolean {
  const listener = listenerRegistry.get(subsystem);
  if (listener) {
    listener.stop();
    return listenerRegistry.delete(subsystem);
  }
  return false;
}

export function getAllListeners(): SubsystemListener[] {
  return Array.from(listenerRegistry.values());
}

export function startAllListeners(): void {
  for (const listener of listenerRegistry.values()) {
    listener.start();
  }
}

export function stopAllListeners(): void {
  for (const listener of listenerRegistry.values()) {
    listener.stop();
  }
}

export function getListenerRegistryStats(): {
  totalListeners: number;
  activeListeners: number;
  totalSignalsReceived: number;
  totalHandlerErrors: number;
} {
  let activeListeners = 0;
  let totalSignalsReceived = 0;
  let totalHandlerErrors = 0;
  for (const listener of listenerRegistry.values()) {
    const stats = listener.getStats();
    if (stats.active) activeListeners++;
    totalSignalsReceived += stats.signalsReceived;
    totalHandlerErrors += stats.handlerErrors;
  }
  return { totalListeners: listenerRegistry.size, activeListeners, totalSignalsReceived, totalHandlerErrors };
}

export function resetListenerRegistry(): void {
  stopAllListeners();
  listenerRegistry.clear();
}
