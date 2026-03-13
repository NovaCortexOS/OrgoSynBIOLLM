/**
 * BASIN PHRASE MEMORY (BPM) — Semantic Decoder Substrate
 *
 * The missing bridge between routing and expression.
 * Every routed interaction deposits an exemplar phrase into the winning basin.
 * Decoding is retrieval: basin wins -> retrieve top exemplars -> compose response.
 *
 * "Navigate, don't generate" — applied to text output.
 */

import { storage } from '../../storage';
import { db } from '../../db';
import { basinPhraseMemory as bpmTable } from '@shared/schema';
import type { BasinPhraseMemory, BPMSource } from '@shared/schema';

// ============================================================================
// TYPES
// ============================================================================

export interface ExemplarRecord {
  basinId: string;
  queryText: string;
  responseText?: string;
  alignment: number;
  source: BPMSource;
}

export interface ComposedResponse {
  text: string;
  exemplarCount: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  hedged: boolean;
  sourceBasinId: string;
}

export interface AnchoringReport {
  basinId: string;
  exemplarCount: number;
  grounded: boolean;
  topPhrases: Array<{
    query: string;
    recurrence: number;
    alignment: number;
    source: string;
  }>;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const MIN_EXEMPLARS_FOR_GROUNDING = 5;
const MIN_EXEMPLARS_FOR_COMPOSITION = 3;
const MAX_EXEMPLARS_PER_BASIN = 500;
const HIGH_CONFIDENCE_THRESHOLD = 0.6;
const LOW_CONFIDENCE_THRESHOLD = 0.3;

// In-memory write buffer to avoid DB pressure on every route
const writeBuffer: ExemplarRecord[] = [];
const FLUSH_INTERVAL_MS = 10_000;
const MAX_BUFFER_SIZE = 50;
let flushTimer: ReturnType<typeof setInterval> | null = null;

// ============================================================================
// WRITE PATH: Record Exemplars
// ============================================================================

/**
 * Record an exemplar phrase for a basin. Buffered for performance.
 * Called after every successful routing event.
 */
export function recordExemplar(record: ExemplarRecord): void {
  if (!record.basinId || !record.queryText || record.queryText.length < 3) return;

  writeBuffer.push(record);

  if (writeBuffer.length >= MAX_BUFFER_SIZE) {
    flushExemplars().catch(err =>
      console.error('[BPM] Flush error:', err)
    );
  }
}

/**
 * Flush buffered exemplars to the database.
 */
export async function flushExemplars(): Promise<number> {
  if (writeBuffer.length === 0) return 0;

  const batch = writeBuffer.splice(0, writeBuffer.length);
  const rows = batch.map(record => ({
    basinId: record.basinId,
    queryText: record.queryText.slice(0, 2000),
    responseText: record.responseText?.slice(0, 5000) || null,
    normalizedQuery: record.queryText.toLowerCase().trim().replace(/\s+/g, ' '),
    alignment: record.alignment,
    recurrence: 1,
    validated: false,
    source: record.source,
  }));

  try {
    await db.insert(bpmTable).values(rows);
    if (rows.length > 0) {
      console.log(`[BPM] Flushed ${rows.length} exemplars to DB (batch INSERT)`);
    }
    return rows.length;
  } catch (err) {
    console.error(`[BPM] Batch flush failed for ${rows.length} exemplars:`, err);
    return 0;
  }
}

// ============================================================================
// READ PATH: Retrieve Exemplars
// ============================================================================

/**
 * Retrieve the top exemplar phrases for a basin, ordered by recurrence and alignment.
 */
export async function retrieveExemplars(
  basinId: string,
  limit: number = 10
): Promise<BasinPhraseMemory[]> {
  try {
    return await storage.getBasinExemplars(basinId, limit);
  } catch (err) {
    console.error(`[BPM] Retrieval error for ${basinId}:`, err);
    return [];
  }
}

// ============================================================================
// COMPOSITION: Exemplars -> Response
// ============================================================================

/**
 * Compose a grounded response from basin exemplars.
 * Ranks exemplars by relevance to the current query, selects top candidates,
 * and stitches them into a coherent response with confidence-gated hedging.
 */
export async function composeResponse(
  basinId: string,
  queryText: string,
  routingConfidence: number,
): Promise<ComposedResponse | null> {
  const exemplars = await retrieveExemplars(basinId, 15);

  if (exemplars.length < MIN_EXEMPLARS_FOR_COMPOSITION) {
    return null;
  }

  // Rank by combined score: recurrence weight + alignment + query similarity
  const queryWords = new Set(queryText.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  const scored = exemplars.map(ex => {
    const exWords = new Set(
      (ex.queryText || '').toLowerCase().split(/\s+/).filter(w => w.length > 3)
    );
    const overlap = [...queryWords].filter(w => exWords.has(w)).length;
    const similarity = queryWords.size > 0 ? overlap / queryWords.size : 0;

    return {
      exemplar: ex,
      score: (ex.recurrence || 1) * 0.3 + ex.alignment * 0.3 + similarity * 0.4,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Select top candidates that have response text or meaningful query text
  const candidates = scored
    .filter(s => (s.exemplar.responseText && s.exemplar.responseText.length > 20) ||
                 (s.exemplar.queryText && s.exemplar.queryText.length > 20))
    .slice(0, 5);

  if (candidates.length === 0) return null;

  // Determine confidence level from routing confidence
  const confidence: 'HIGH' | 'MEDIUM' | 'LOW' =
    routingConfidence >= HIGH_CONFIDENCE_THRESHOLD ? 'HIGH' :
    routingConfidence >= LOW_CONFIDENCE_THRESHOLD ? 'MEDIUM' : 'LOW';

  // Compose from response texts if available, otherwise from query texts
  const fragments: string[] = [];
  for (const c of candidates) {
    const text = c.exemplar.responseText || c.exemplar.queryText;
    if (text && text.length > 10) {
      // Extract meaningful sentences
      const sentences = text.split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15);
      if (sentences.length > 0) {
        fragments.push(sentences[0]);
      }
    }
  }

  if (fragments.length === 0) return null;

  // Stitch fragments, removing redundancy
  const seen = new Set<string>();
  const unique = fragments.filter(f => {
    const key = f.toLowerCase().slice(0, 40);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const hedged = confidence === 'LOW';
  const prefix = hedged
    ? 'Based on related patterns in my experience: '
    : '';

  const body = unique.slice(0, 3).join('. ');
  const suffix = `. [${exemplars.length} exemplars, confidence: ${(routingConfidence * 100).toFixed(0)}%]`;

  return {
    text: prefix + body + suffix,
    exemplarCount: exemplars.length,
    confidence,
    hedged,
    sourceBasinId: basinId,
  };
}

// ============================================================================
// DIAGNOSTICS: Basin Anchoring
// ============================================================================

/**
 * Get anchoring report for a specific basin.
 * Answers: "Can you list 10 sentences that reliably route to this basin?"
 */
export async function getBasinAnchoring(basinId: string): Promise<AnchoringReport> {
  const exemplars = await retrieveExemplars(basinId, 10);
  return {
    basinId,
    exemplarCount: exemplars.length,
    grounded: exemplars.length >= MIN_EXEMPLARS_FOR_GROUNDING,
    topPhrases: exemplars.map(ex => ({
      query: ex.queryText,
      recurrence: ex.recurrence || 1,
      alignment: ex.alignment,
      source: ex.source,
    })),
  };
}

/**
 * Get full manifold anchoring summary.
 */
export async function getAnchoringSummary(): Promise<{
  totalExemplars: number;
  groundedBasins: number;
  ungroundedBasins: number;
  basins: Array<{ basinId: string; exemplarCount: number; topRecurrence: number }>;
}> {
  const [total, basins] = await Promise.all([
    storage.getTotalExemplarCount(),
    storage.getAnchoringSummary(),
  ]);

  const grounded = basins.filter(b => b.exemplarCount >= MIN_EXEMPLARS_FOR_GROUNDING).length;

  return {
    totalExemplars: total,
    groundedBasins: grounded,
    ungroundedBasins: basins.length - grounded,
    basins,
  };
}

// ============================================================================
// LIFECYCLE
// ============================================================================

/**
 * Start the periodic flush timer. Call during server boot.
 */
export function startBPM(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushExemplars().catch(err => console.error('[BPM] Periodic flush error:', err));
  }, FLUSH_INTERVAL_MS);
  console.log('[BPM] Basin Phrase Memory ONLINE. Flush interval: 10s');
}

/**
 * Stop the flush timer and flush remaining buffer.
 */
export async function stopBPM(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushExemplars();
  console.log('[BPM] Basin Phrase Memory stopped. Final flush complete.');
}

/**
 * Get current buffer stats for diagnostics.
 */
export function getBPMStats(): { bufferSize: number; flushIntervalMs: number } {
  return {
    bufferSize: writeBuffer.length,
    flushIntervalMs: FLUSH_INTERVAL_MS,
  };
}
