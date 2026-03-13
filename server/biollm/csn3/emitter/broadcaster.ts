/**
 * Signal Broadcaster
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId, sha256 } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import {
  Signal,
  SignalType,
  SignalFamily,
  SignalMode,
  SignalPriority,
  SignalPayload,
  SignalReceptor,
  SIGNAL_TEMPLATES,
  createSignal,
  isSignalExpired,
  nowMs,
} from '../signals';

let initialized = false;
let broadcasting = false;
const signalQueue: Signal[] = [];
const receptors: Map<UniqueId, SignalReceptor> = new Map();
const subsystemRelationships: Map<SubsystemClass, SubsystemClass[]> = new Map([
  [SubsystemClass.COGNITION, [SubsystemClass.MEMORY, SubsystemClass.EXECUTIVE]],
  [SubsystemClass.MEMORY, [SubsystemClass.COGNITION]],
  [SubsystemClass.EXECUTIVE, [SubsystemClass.COGNITION, SubsystemClass.GOVERNANCE]],
  [SubsystemClass.IMMUNE, [SubsystemClass.SECURITY, SubsystemClass.GOVERNANCE]],
  [SubsystemClass.SECURITY, [SubsystemClass.IMMUNE, SubsystemClass.GOVERNANCE]],
  [SubsystemClass.GOVERNANCE, [SubsystemClass.EXECUTIVE, SubsystemClass.SECURITY]],
]);

let broadcastInterval: ReturnType<typeof setInterval> | null = null;
let stats = {
  totalEmitted: 0,
  totalDelivered: 0,
  totalExpired: 0,
  totalFailed: 0,
};

export function initBroadcaster(): void {
  if (initialized) return;
  initialized = true;
}

export function isBroadcasterInitialized(): boolean {
  return initialized;
}

export function startBroadcasting(intervalMs: number = 50): void {
  if (!initialized) throw new Error('Broadcaster not initialized');
  if (broadcasting) return;
  
  broadcasting = true;
  broadcastInterval = setInterval(processQueue, intervalMs);
}

export function stopBroadcasting(): void {
  if (broadcastInterval) {
    clearInterval(broadcastInterval);
    broadcastInterval = null;
  }
  broadcasting = false;
}

export function registerReceptor(
  subsystem: SubsystemClass,
  bindsTo: SignalType[],
  handler: (signal: Signal) => Promise<void>,
  options?: {
    bindsFamilies?: SignalFamily[];
    minPriority?: SignalPriority;
  }
): SignalReceptor {
  const receptor: SignalReceptor = {
    receptorId: generateId('receptor'),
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

export function unregisterReceptor(receptorId: UniqueId): boolean {
  return receptors.delete(receptorId);
}

export async function emitSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: Partial<SignalPayload>,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    ttlMs?: number;
    target?: SubsystemClass | SubsystemClass[];
    tier?: GovernanceTier;
    correlationId?: UniqueId;
    parentSignalId?: UniqueId;
  }
): Promise<Signal> {
  if (!initialized) throw new Error('Broadcaster not initialized');
  
  const partialSignal = createSignal(type, source, payload, options);
  const payloadHash = sha256(JSON.stringify(partialSignal.payload));
  const signal: Signal = { ...partialSignal, payloadHash } as Signal;
  
  signalQueue.push(signal);
  stats.totalEmitted++;
  
  const csn1 = getCSN1();
  if (csn1) {
    const wormEventType = getWORMEventTypeForMode(signal.mode);
    await csn1.emit(
      wormEventType,
      {
        eventType: wormEventType,
        message: `Signal emitted: ${type}`,
        data: {
          signalId: signal.signalId,
          type,
          mode: signal.mode,
          source,
          priority: signal.priority,
        },
      } as GenericPayload,
      signal.tier
    );
  }
  
  return signal;
}

function getWORMEventTypeForMode(mode: SignalMode): WORMEventType {
  switch (mode) {
    case SignalMode.AUTOCRINE:
      return WORMEventType.SIGNAL_AUTOCRINE;
    case SignalMode.PARACRINE:
      return WORMEventType.SIGNAL_PARACRINE;
    case SignalMode.ENDOCRINE:
      return WORMEventType.SIGNAL_ENDOCRINE;
    case SignalMode.SYNAPTIC:
      return WORMEventType.SIGNAL_SYNAPTIC;
    default:
      return WORMEventType.SIGNAL_EMITTED;
  }
}

export async function emitAutocrine(
  type: SignalType,
  source: SubsystemClass,
  payload: Partial<SignalPayload>
): Promise<Signal> {
  return emitSignal(type, source, payload, { mode: SignalMode.AUTOCRINE, target: source });
}

export async function emitParacrine(
  type: SignalType,
  source: SubsystemClass,
  target: SubsystemClass,
  payload: Partial<SignalPayload>
): Promise<Signal> {
  return emitSignal(type, source, payload, { mode: SignalMode.PARACRINE, target });
}

export async function emitEndocrine(
  type: SignalType,
  source: SubsystemClass,
  payload: Partial<SignalPayload>
): Promise<Signal> {
  return emitSignal(type, source, payload, { mode: SignalMode.ENDOCRINE });
}

export async function emitSynaptic(
  type: SignalType,
  source: SubsystemClass,
  target: SubsystemClass,
  payload: Partial<SignalPayload>
): Promise<Signal> {
  return emitSignal(type, source, payload, { mode: SignalMode.SYNAPTIC, target });
}

async function processQueue(): Promise<void> {
  const now = nowMs();
  const toProcess = signalQueue.splice(0, 10);
  
  for (const signal of toProcess) {
    if (isSignalExpired(signal)) {
      stats.totalExpired++;
      continue;
    }
    
    const matchingReceptors = findMatchingReceptors(signal);
    
    for (const receptor of matchingReceptors) {
      try {
        signal.deliveryAttempts++;
        await receptor.handler(signal);
        signal.delivered = true;
        stats.totalDelivered++;
      } catch (error) {
        stats.totalFailed++;
      }
    }
  }
}

function findMatchingReceptors(signal: Signal): SignalReceptor[] {
  const matching: SignalReceptor[] = [];
  
  for (const receptor of receptors.values()) {
    if (!receptor.active) continue;
    if (signal.priority < receptor.minPriority) continue;
    
    const typeMatches = receptor.bindsTo.includes(signal.type);
    const familyMatches = receptor.bindsFamilies?.includes(signal.family);
    
    if (!typeMatches && !familyMatches) continue;
    
    switch (signal.mode) {
      case SignalMode.AUTOCRINE:
        if (receptor.subsystem === signal.source) {
          matching.push(receptor);
        }
        break;
      case SignalMode.PARACRINE:
        if (isNearby(signal.source, receptor.subsystem) || 
            (signal.target && matchesTarget(receptor.subsystem, signal.target))) {
          matching.push(receptor);
        }
        break;
      case SignalMode.ENDOCRINE:
        matching.push(receptor);
        break;
      case SignalMode.SYNAPTIC:
        if (signal.target && matchesTarget(receptor.subsystem, signal.target)) {
          matching.push(receptor);
        }
        break;
    }
  }
  
  return matching.sort((a, b) => b.minPriority - a.minPriority);
}

function isNearby(source: SubsystemClass, target: SubsystemClass): boolean {
  const neighbors = subsystemRelationships.get(source) ?? [];
  return neighbors.includes(target);
}

function matchesTarget(subsystem: SubsystemClass, target: SubsystemClass | SubsystemClass[]): boolean {
  if (Array.isArray(target)) {
    return target.includes(subsystem);
  }
  return subsystem === target;
}

export function getBroadcasterStats(): {
  initialized: boolean;
  broadcasting: boolean;
  queueSize: number;
  receptorCount: number;
  totalEmitted: number;
  totalDelivered: number;
  totalExpired: number;
  totalFailed: number;
} {
  return {
    initialized,
    broadcasting,
    queueSize: signalQueue.length,
    receptorCount: receptors.size,
    ...stats,
  };
}

export function resetBroadcaster(): void {
  stopBroadcasting();
  initialized = false;
  signalQueue.length = 0;
  receptors.clear();
  stats = { totalEmitted: 0, totalDelivered: 0, totalExpired: 0, totalFailed: 0 };
}
