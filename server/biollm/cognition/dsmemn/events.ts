/**
 * DSMemN EVENT LOGGING - Phase 8
 * 
 * WORM-style event logging for protein lifecycle.
 * Following NICS C.4 audit patterns.
 */

import { ProteinId, ProteinDomain, serializeProteinId } from './types';

export type DSMemNEventType =
  | 'PROTEIN_CREATED'
  | 'PROTEIN_PROMOTED'
  | 'PROTEIN_SUCCESS'
  | 'PROTEIN_FAILURE'
  | 'PROTEIN_QUARANTINED'
  | 'PROTEIN_DELETED'
  | 'PROTEIN_FROZEN'
  | 'PROTEIN_METRICS_UPDATED'
  | 'NSG_SWEEP_COMPLETED';

export interface DSMemNEvent {
  eventType: DSMemNEventType;
  occurredAt: number;
  proteinId?: ProteinId;
  domain: ProteinDomain;
  details?: Record<string, unknown>;
}

const eventLog: DSMemNEvent[] = [];
const MAX_LOG_SIZE = 1000;

export function emitEvent(
  eventType: DSMemNEventType,
  data: ProteinId | Record<string, unknown>,
  domain: ProteinDomain = 'cube'
): void {
  const event: DSMemNEvent = {
    eventType,
    occurredAt: Date.now(),
    domain,
    ...(typeof data === 'object' && 'id' in data && 'domain' in data
      ? { proteinId: data as ProteinId }
      : { details: data as Record<string, unknown> })
  };
  
  eventLog.push(event);
  
  if (eventLog.length > MAX_LOG_SIZE) {
    eventLog.shift();
  }
  
  console.log('[DSMemN]', JSON.stringify({
    type: event.eventType,
    protein: event.proteinId ? serializeProteinId(event.proteinId) : undefined,
    domain: event.domain,
    details: event.details,
    at: new Date(event.occurredAt).toISOString()
  }));
}

export function getEvents(
  domain?: ProteinDomain,
  limit: number = 100
): DSMemNEvent[] {
  let filtered = eventLog;
  
  if (domain) {
    filtered = eventLog.filter(e => e.domain === domain);
  }
  
  return filtered.slice(-limit);
}

export function clearEvents(): void {
  eventLog.length = 0;
}
