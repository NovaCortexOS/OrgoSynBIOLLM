import { EventEmitter } from 'events';
import { storage } from '../../storage';
import { db } from '../../db';
import { queryTraces, emergenceEvents as emergenceEventsTable } from '@shared/schema';
import type { 
  EmergenceEventType, 
  InsertEmergenceBasin,
  InsertTelemetrySnapshot,
  InsertQueryTrace,
  InsertCanaryResult,
  InsertEmergenceEvent,
} from '@shared/schema';

export interface EmergenceEventPayload {
  eventType: EmergenceEventType;
  timestamp: number;
  basinId?: string;
  parentLineage?: string;
  data: Record<string, unknown>;
}

const EVENT_FLUSH_INTERVAL_MS = 10_000;
const eventWriteBuffer: InsertEmergenceEvent[] = [];
let eventFlushTimer: ReturnType<typeof setInterval> | null = null;

async function flushEventBuffer(): Promise<void> {
  if (eventWriteBuffer.length === 0) return;
  const batch = eventWriteBuffer.splice(0);
  try {
    await db.insert(emergenceEventsTable).values(batch);
  } catch (err) {
    console.error(`[EMERGENCE] Failed to flush ${batch.length} events:`, err);
  }
}

function ensureEventFlushTimer(): void {
  if (eventFlushTimer) return;
  eventFlushTimer = setInterval(() => {
    flushEventBuffer().catch(err => console.error('[EMERGENCE] Periodic event flush error:', err));
  }, EVENT_FLUSH_INTERVAL_MS);
}

export { flushEventBuffer as flushEmergenceEvents };

class EmergenceEventBus extends EventEmitter {
  private eventBuffer: EmergenceEventPayload[] = [];
  private readonly MAX_BUFFER_SIZE = 200;
  private sseClients: Set<(event: EmergenceEventPayload) => void> = new Set();

  constructor() {
    super();
    this.setMaxListeners(100);
  }

  async dispatch(eventType: EmergenceEventType, data: {
    basinId?: string;
    parentLineage?: string;
    payload: Record<string, unknown>;
  }): Promise<void> {
    const event: EmergenceEventPayload = {
      eventType,
      timestamp: Date.now(),
      basinId: data.basinId,
      parentLineage: data.parentLineage,
      data: data.payload,
    };

    this.eventBuffer.push(event);
    if (this.eventBuffer.length > this.MAX_BUFFER_SIZE) {
      this.eventBuffer.shift();
    }

    eventWriteBuffer.push({
      eventType,
      basinId: data.basinId,
      parentLineage: data.parentLineage,
      payload: data.payload,
    });
    ensureEventFlushTimer();

    for (const client of this.sseClients) {
      try {
        client(event);
      } catch (err) {
        console.error('[EMERGENCE] Failed to send to SSE client:', err);
      }
    }

    this.emit('emergence', event);
  }

  subscribeSSE(callback: (event: EmergenceEventPayload) => void): () => void {
    this.sseClients.add(callback);
    return () => {
      this.sseClients.delete(callback);
    };
  }

  getRecentEvents(): EmergenceEventPayload[] {
    return [...this.eventBuffer];
  }

  getClientCount(): number {
    return this.sseClients.size;
  }
}

export const emergenceEvents = new EmergenceEventBus();

export async function persistBasin(basin: InsertEmergenceBasin): Promise<void> {
  try {
    await storage.upsertBasin(basin);
    await emergenceEvents.dispatch('basinCreated', {
      basinId: basin.basinId,
      parentLineage: basin.lineage,
      payload: {
        semanticName: basin.semanticName,
        level: basin.level,
        center: { u: basin.centerU, v: basin.centerV, w: basin.centerW },
        mass: basin.mass,
        parentIds: basin.parentIds,
        serialNumber: basin.serialNumber,
      },
    });
  } catch (err) {
    console.error('[EMERGENCE] Failed to persist basin:', err);
  }
}

export async function persistTelemetrySnapshot(snapshot: InsertTelemetrySnapshot): Promise<void> {
  try {
    await storage.saveTelemetrySnapshot(snapshot);
  } catch (err) {
    console.error('[EMERGENCE] Failed to persist telemetry:', err);
  }
}

const TRACE_FLUSH_INTERVAL_MS = 10_000;
const traceWriteBuffer: InsertQueryTrace[] = [];
let traceFlushTimer: ReturnType<typeof setInterval> | null = null;

async function flushTraceBuffer(): Promise<void> {
  if (traceWriteBuffer.length === 0) return;
  const batch = traceWriteBuffer.splice(0);
  try {
    await db.insert(queryTraces).values(batch as any);
  } catch (err) {
    console.error(`[EMERGENCE] Failed to flush ${batch.length} query traces:`, err);
  }
}

function ensureTraceFlushTimer(): void {
  if (traceFlushTimer) return;
  traceFlushTimer = setInterval(() => {
    flushTraceBuffer().catch(err => console.error('[EMERGENCE] Periodic trace flush error:', err));
  }, TRACE_FLUSH_INTERVAL_MS);
}

export { flushTraceBuffer as flushQueryTraces };

export async function persistQueryTrace(trace: InsertQueryTrace): Promise<void> {
  try {
    traceWriteBuffer.push(trace);
    ensureTraceFlushTimer();

    await emergenceEvents.dispatch('queryRouted', {
      payload: {
        query: trace.query,
        winningTower: trace.winningTower,
        routingMode: trace.routingMode,
        fallbackUsed: trace.fallbackUsed,
      },
    });
  } catch (err) {
    console.error('[EMERGENCE] Failed to buffer query trace:', err);
  }
}

export async function persistCanaryResult(result: InsertCanaryResult): Promise<void> {
  try {
    await storage.saveCanaryResult(result);
  } catch (err) {
    console.error('[EMERGENCE] Failed to persist canary result:', err);
  }
}

export async function loadPersistedBasins(): Promise<void> {
  try {
    const basins = await storage.getAllBasins();
    console.log(`[EMERGENCE] Loaded ${basins.length} basins from database`);
    return;
  } catch (err) {
    console.error('[EMERGENCE] Failed to load basins:', err);
  }
}

export async function pruneOldEvents(): Promise<void> {
  try {
    const pruned = await storage.pruneOldEvents(10000);
    if (pruned > 0) {
      console.log(`[EMERGENCE] Pruned ${pruned} old events`);
    }
  } catch (err) {
    console.error('[EMERGENCE] Failed to prune events:', err);
  }
}
