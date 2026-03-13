/**
 * Signal Broadcaster
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Handles signal emission, routing, and delivery.
 * 
 * Routing Rules:
 * - AUTOCRINE: Delivered only to source subsystem
 * - PARACRINE: Delivered to target(s) or related subsystems
 * - ENDOCRINE: Broadcast to all subsystems
 * - SYNAPTIC: Direct delivery to specific target
 * 
 * Features:
 * - Priority queue for delivery
 * - TTL management and expiration
 * - Batch delivery for batchable signals
 * - WORM receipts for all emissions
 * 
 * @module csn3/emitter/broadcaster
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
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  Signal,
  SignalPayload,
  SignalType,
  SignalMode,
  SignalPriority,
  SignalReceptor,
  ReceptorBinding,
  createSignal,
  isSignalExpired,
  SIGNAL_TEMPLATES,
} from '../signals';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Broadcaster configuration
 */
export interface BroadcasterConfig {
  /** Maximum signals in queue */
  maxQueueSize: number;
  
  /** Delivery interval (ms) */
  deliveryIntervalMs: number;
  
  /** Maximum delivery attempts per signal */
  maxDeliveryAttempts: number;
  
  /** Batch size for batchable signals */
  batchSize: number;
  
  /** Whether to auto-cleanup expired signals */
  autoCleanup: boolean;
  
  /** Cleanup interval (ms) */
  cleanupIntervalMs: number;
}

const DEFAULT_CONFIG: BroadcasterConfig = {
  maxQueueSize: 10000,
  deliveryIntervalMs: 50,
  maxDeliveryAttempts: 3,
  batchSize: 10,
  autoCleanup: true,
  cleanupIntervalMs: 5000,
};

// =============================================================================
// STATE
// =============================================================================

let config: BroadcasterConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let broadcasting = false;

// Signal queue (priority ordered)
let signalQueue: Signal[] = [];

// Registered receptors
let receptors: Map<UniqueId, SignalReceptor> = new Map();

// Binding history
let bindingHistory: ReceptorBinding[] = [];
const MAX_BINDING_HISTORY = 1000;

// Statistics
let totalSignalsEmitted = 0;
let totalSignalsDelivered = 0;
let totalSignalsExpired = 0;
let totalSignalsFailed = 0;

// Intervals
let deliveryInterval: ReturnType<typeof setInterval> | null = null;
let cleanupInterval: ReturnType<typeof setInterval> | null = null;

// Subsystem relationships (for PARACRINE routing)
const SUBSYSTEM_RELATIONSHIPS: Record<SubsystemClass, SubsystemClass[]> = {
  [SubsystemClass.COGNITION]: [SubsystemClass.MEMORY, SubsystemClass.EXECUTIVE],
  [SubsystemClass.MEMORY]: [SubsystemClass.COGNITION, SubsystemClass.EXECUTIVE],
  [SubsystemClass.EXECUTIVE]: [SubsystemClass.COGNITION, SubsystemClass.MEMORY, SubsystemClass.GOVERNANCE],
  [SubsystemClass.IMMUNE]: [SubsystemClass.SECURITY, SubsystemClass.GOVERNANCE],
  [SubsystemClass.SECURITY]: [SubsystemClass.IMMUNE, SubsystemClass.GOVERNANCE],
  [SubsystemClass.GOVERNANCE]: [SubsystemClass.SECURITY, SubsystemClass.EXECUTIVE],
};

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the broadcaster
 */
export function initBroadcaster(userConfig: Partial<BroadcasterConfig> = {}): void {
  if (initialized) {
    throw new Error('Broadcaster already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  initialized = true;
}

/**
 * Start broadcasting (delivery loop)
 */
export function startBroadcasting(): void {
  if (!initialized) {
    throw new Error('Broadcaster not initialized');
  }
  
  if (broadcasting) {
    return;
  }
  
  broadcasting = true;
  
  // Start delivery loop
  deliveryInterval = setInterval(deliveryLoop, config.deliveryIntervalMs);
  
  // Start cleanup if enabled
  if (config.autoCleanup) {
    cleanupInterval = setInterval(cleanupExpired, config.cleanupIntervalMs);
  }
}

/**
 * Stop broadcasting
 */
export function stopBroadcasting(): void {
  if (deliveryInterval) {
    clearInterval(deliveryInterval);
    deliveryInterval = null;
  }
  
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
  
  broadcasting = false;
}

// =============================================================================
// SIGNAL EMISSION
// =============================================================================

/**
 * Emit a signal
 */
export async function emitSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: SignalPayload,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    target?: SubsystemClass | SubsystemClass[];
    ttlMs?: number;
    tier?: GovernanceTier;
    correlationId?: UniqueId;
    parentSignalId?: UniqueId;
  }
): Promise<Signal> {
  if (!initialized) {
    throw new Error('Broadcaster not initialized');
  }
  
  // Create signal
  const signalBase = createSignal(type, source, payload, options);
  
  // Add payload hash
  const payloadHash = await sha256(JSON.stringify(payload));
  const signal: Signal = {
    ...signalBase,
    payloadHash,
  };
  
  // Check queue capacity
  if (signalQueue.length >= config.maxQueueSize) {
    // Remove lowest priority expired signals
    cleanupExpired();
    
    if (signalQueue.length >= config.maxQueueSize) {
      // Still full - drop oldest low-priority signal
      const idx = signalQueue.findIndex(s => s.priority === SignalPriority.LOW);
      if (idx >= 0) {
        signalQueue.splice(idx, 1);
      } else {
        throw new Error('Signal queue full');
      }
    }
  }
  
  // Add to queue (priority sorted)
  insertSignalByPriority(signal);
  totalSignalsEmitted++;
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    const eventType = getWORMEventType(signal.mode);
    await emitReceipt(
      eventType,
      signal.tier,
      source,
      {
        evidenceHash: payloadHash,
        description: `Signal emitted: ${type}`,
        signalId: signal.signalId,
        signalType: type,
        mode: signal.mode,
        priority: signal.priority,
        target: signal.target,
        ttlMs: signal.ttlMs,
      }
    );
  }
  
  return signal;
}

/**
 * Emit multiple signals (batch)
 */
export async function emitSignals(
  signals: Array<{
    type: SignalType;
    source: SubsystemClass;
    payload: SignalPayload;
    options?: Parameters<typeof emitSignal>[3];
  }>
): Promise<Signal[]> {
  const emitted: Signal[] = [];
  
  for (const signalDef of signals) {
    const signal = await emitSignal(
      signalDef.type,
      signalDef.source,
      signalDef.payload,
      signalDef.options
    );
    emitted.push(signal);
  }
  
  return emitted;
}

/**
 * Quick emit helpers
 */
export async function emitAutocrine(
  type: SignalType,
  source: SubsystemClass,
  payload: SignalPayload,
  options?: Omit<Parameters<typeof emitSignal>[3], 'mode' | 'target'>
): Promise<Signal> {
  return emitSignal(type, source, payload, {
    ...options,
    mode: SignalMode.AUTOCRINE,
    target: source,
  });
}

export async function emitParacrine(
  type: SignalType,
  source: SubsystemClass,
  target: SubsystemClass | SubsystemClass[],
  payload: SignalPayload,
  options?: Omit<Parameters<typeof emitSignal>[3], 'mode' | 'target'>
): Promise<Signal> {
  return emitSignal(type, source, payload, {
    ...options,
    mode: SignalMode.PARACRINE,
    target,
  });
}

export async function emitEndocrine(
  type: SignalType,
  source: SubsystemClass,
  payload: SignalPayload,
  options?: Omit<Parameters<typeof emitSignal>[3], 'mode' | 'target'>
): Promise<Signal> {
  return emitSignal(type, source, payload, {
    ...options,
    mode: SignalMode.ENDOCRINE,
  });
}

export async function emitSynaptic(
  type: SignalType,
  source: SubsystemClass,
  target: SubsystemClass,
  payload: SignalPayload,
  options?: Omit<Parameters<typeof emitSignal>[3], 'mode' | 'target'>
): Promise<Signal> {
  return emitSignal(type, source, payload, {
    ...options,
    mode: SignalMode.SYNAPTIC,
    target,
  });
}

// =============================================================================
// RECEPTOR REGISTRATION
// =============================================================================

/**
 * Register a signal receptor
 */
export function registerReceptor(
  subsystem: SubsystemClass,
  bindsTo: SignalType[],
  handler: (signal: Signal) => Promise<void>,
  options?: {
    bindsFamilies?: SignalReceptor['bindsFamilies'];
    minPriority?: SignalPriority;
  }
): SignalReceptor {
  const receptor: SignalReceptor = {
    receptorId: generateId(),
    subsystem,
    bindsTo,
    bindsFamilies: options?.bindsFamilies,
    minPriority: options?.minPriority ?? SignalPriority.LOW,
    handler,
    active: true,
    registeredAt: nowMs(),
  };
  
  receptors.set(receptor.receptorId, receptor);
  return receptor;
}

/**
 * Unregister a receptor
 */
export function unregisterReceptor(receptorId: UniqueId): boolean {
  return receptors.delete(receptorId);
}

/**
 * Deactivate a receptor (keeps registered but won't receive signals)
 */
export function deactivateReceptor(receptorId: UniqueId): boolean {
  const receptor = receptors.get(receptorId);
  if (receptor) {
    receptor.active = false;
    return true;
  }
  return false;
}

/**
 * Activate a receptor
 */
export function activateReceptor(receptorId: UniqueId): boolean {
  const receptor = receptors.get(receptorId);
  if (receptor) {
    receptor.active = true;
    return true;
  }
  return false;
}

/**
 * Get receptors for a subsystem
 */
export function getReceptorsForSubsystem(subsystem: SubsystemClass): SignalReceptor[] {
  return Array.from(receptors.values()).filter(r => r.subsystem === subsystem);
}

// =============================================================================
// DELIVERY
// =============================================================================

/**
 * Main delivery loop
 */
async function deliveryLoop(): Promise<void> {
  // Get next batch of signals to deliver
  const batch: Signal[] = [];
  
  for (const signal of signalQueue) {
    if (signal.delivered) continue;
    if (isSignalExpired(signal)) continue;
    
    batch.push(signal);
    if (batch.length >= config.batchSize) break;
  }
  
  // Deliver batch
  for (const signal of batch) {
    await deliverSignal(signal);
  }
}

/**
 * Deliver a single signal
 */
async function deliverSignal(signal: Signal): Promise<void> {
  // Find matching receptors
  const targets = getTargetSubsystems(signal);
  const matchingReceptors = findMatchingReceptors(signal, targets);
  
  if (matchingReceptors.length === 0) {
    // No receptors - mark as delivered anyway
    signal.delivered = true;
    signal.deliveryAttempts++;
    return;
  }
  
  // Deliver to each receptor
  let allDelivered = true;
  
  for (const receptor of matchingReceptors) {
    const binding: ReceptorBinding = {
      receptorId: receptor.receptorId,
      signalId: signal.signalId,
      boundAt: nowMs(),
      handled: false,
    };
    
    try {
      await receptor.handler(signal);
      binding.handled = true;
      binding.handledAt = nowMs();
    } catch (error) {
      binding.error = (error as Error).message;
      allDelivered = false;
    }
    
    addBinding(binding);
  }
  
  signal.deliveryAttempts++;
  
  if (allDelivered) {
    signal.delivered = true;
    totalSignalsDelivered++;
  } else if (signal.deliveryAttempts >= config.maxDeliveryAttempts) {
    // Max attempts reached - mark as failed
    signal.delivered = true;
    totalSignalsFailed++;
  }
}

/**
 * Get target subsystems for a signal
 */
function getTargetSubsystems(signal: Signal): SubsystemClass[] {
  switch (signal.mode) {
    case SignalMode.AUTOCRINE:
      return [signal.source];
      
    case SignalMode.PARACRINE:
      if (signal.target) {
        return Array.isArray(signal.target) ? signal.target : [signal.target];
      }
      // No explicit target - use related subsystems
      return SUBSYSTEM_RELATIONSHIPS[signal.source] || [];
      
    case SignalMode.ENDOCRINE:
      // All subsystems
      return Object.values(SubsystemClass);
      
    case SignalMode.SYNAPTIC:
      if (signal.target && !Array.isArray(signal.target)) {
        return [signal.target];
      }
      return [];
      
    default:
      return [];
  }
}

/**
 * Find receptors that match a signal
 */
function findMatchingReceptors(signal: Signal, targets: SubsystemClass[]): SignalReceptor[] {
  const matching: SignalReceptor[] = [];
  
  for (const receptor of receptors.values()) {
    // Must be active
    if (!receptor.active) continue;
    
    // Must be in target list
    if (!targets.includes(receptor.subsystem)) continue;
    
    // Must meet priority threshold
    if (signal.priority < receptor.minPriority) continue;
    
    // Must bind to signal type or family
    const bindsToType = receptor.bindsTo.includes(signal.type);
    const bindsToFamily = receptor.bindsFamilies?.includes(signal.family);
    
    if (!bindsToType && !bindsToFamily) continue;
    
    matching.push(receptor);
  }
  
  return matching;
}

// =============================================================================
// CLEANUP
// =============================================================================

/**
 * Remove expired signals from queue
 */
function cleanupExpired(): number {
  const now = nowMs();
  const before = signalQueue.length;
  
  signalQueue = signalQueue.filter(s => {
    if (now > s.expiresAt && !s.delivered) {
      totalSignalsExpired++;
      return false;
    }
    if (s.delivered) {
      return false; // Remove delivered signals
    }
    return true;
  });
  
  return before - signalQueue.length;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get pending signals
 */
export function getPendingSignals(): Signal[] {
  return signalQueue.filter(s => !s.delivered && !isSignalExpired(s));
}

/**
 * Get signal by ID
 */
export function getSignal(signalId: UniqueId): Signal | undefined {
  return signalQueue.find(s => s.signalId === signalId);
}

/**
 * Get signals by type
 */
export function getSignalsByType(type: SignalType): Signal[] {
  return signalQueue.filter(s => s.type === type);
}

/**
 * Get binding history for a signal
 */
export function getBindingsForSignal(signalId: UniqueId): ReceptorBinding[] {
  return bindingHistory.filter(b => b.signalId === signalId);
}

/**
 * Get broadcaster statistics
 */
export function getBroadcasterStats(): {
  initialized: boolean;
  broadcasting: boolean;
  queueSize: number;
  receptorCount: number;
  activeReceptorCount: number;
  totalEmitted: number;
  totalDelivered: number;
  totalExpired: number;
  totalFailed: number;
  deliveryRate: number;
} {
  const activeCount = Array.from(receptors.values()).filter(r => r.active).length;
  const deliveryRate = totalSignalsEmitted > 0
    ? totalSignalsDelivered / totalSignalsEmitted
    : 0;
  
  return {
    initialized,
    broadcasting,
    queueSize: signalQueue.length,
    receptorCount: receptors.size,
    activeReceptorCount: activeCount,
    totalEmitted: totalSignalsEmitted,
    totalDelivered: totalSignalsDelivered,
    totalExpired: totalSignalsExpired,
    totalFailed: totalSignalsFailed,
    deliveryRate,
  };
}

/**
 * Check if initialized
 */
export function isBroadcasterInitialized(): boolean {
  return initialized;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Insert signal into queue by priority (highest first)
 */
function insertSignalByPriority(signal: Signal): void {
  let inserted = false;
  
  for (let i = 0; i < signalQueue.length; i++) {
    if (signal.priority > signalQueue[i].priority) {
      signalQueue.splice(i, 0, signal);
      inserted = true;
      break;
    }
  }
  
  if (!inserted) {
    signalQueue.push(signal);
  }
}

/**
 * Add binding to history
 */
function addBinding(binding: ReceptorBinding): void {
  bindingHistory.push(binding);
  
  // Trim history
  if (bindingHistory.length > MAX_BINDING_HISTORY) {
    bindingHistory = bindingHistory.slice(-MAX_BINDING_HISTORY);
  }
}

/**
 * Get WORM event type for signal mode
 */
function getWORMEventType(mode: SignalMode): WORMEventType {
  switch (mode) {
    case SignalMode.AUTOCRINE:
      return WORMEventType.SIGNAL_AUTOCRINE;
    case SignalMode.PARACRINE:
      return WORMEventType.SIGNAL_PARACRINE;
    case SignalMode.ENDOCRINE:
      return WORMEventType.SIGNAL_ENDOCRINE;
    case SignalMode.SYNAPTIC:
      return WORMEventType.SIGNAL_PARACRINE; // Use paracrine for synaptic
    default:
      return WORMEventType.SIGNAL_PARACRINE;
  }
}
