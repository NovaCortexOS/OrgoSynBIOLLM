/**
 * ARTICULATION LOG -- Phase 2/4 Training Data Accumulation
 *
 * Every SIV-to-text pair is logged for:
 * - Phase 2: BPM enrichment (Claude's output becomes GOLD exemplars)
 * - Phase 4: Native decoder training (logged pairs are training data)
 *
 * Writes are buffered and flushed every 10s to reduce DB pool pressure.
 */

import { db } from '../../db';
import { articulationLog as articulationLogTable } from '@shared/schema';
import type { InsertArticulationLog } from '@shared/schema';
import { storage } from '../../storage';
import { recordExemplar } from '../memory/basin-phrase-memory';
import type { SemanticIntentVector } from './semantic-intent-vector';
import type { ArticulationResult } from './articulation-service';

const FLUSH_INTERVAL_MS = 10_000;
const writeBuffer: InsertArticulationLog[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;

async function flushArticulationBuffer(): Promise<void> {
  if (writeBuffer.length === 0) return;
  const batch = writeBuffer.splice(0);
  try {
    await db.insert(articulationLogTable).values(batch);
  } catch (err) {
    console.error(`[BROCA/LOG] Failed to flush ${batch.length} articulation records:`, err);
  }
}

function ensureFlushTimer(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushArticulationBuffer().catch(err => console.error('[BROCA/LOG] Periodic flush error:', err));
  }, FLUSH_INTERVAL_MS);
}

export { flushArticulationBuffer as flushArticulationLog };

export async function logArticulation(
  siv: SemanticIntentVector,
  result: ArticulationResult,
): Promise<void> {
  writeBuffer.push({
    queryText: siv.originalQuery.slice(0, 2000),
    winningBasinId: siv.winningBasinId,
    sivHash: result.sivHash,
    articulatedText: result.text.slice(0, 5000),
    source: result.source,
    coherence: siv.coherence,
    entropy: siv.entropy,
    mode: siv.mode,
    routingConfidence: siv.routingConfidence,
    exemplarCount: siv.exemplars.length,
    latencyMs: result.latencyMs,
  });
  ensureFlushTimer();

  if (result.source === 'CLAUDE_ARTICULATION' && result.text.length > 20) {
    try {
      recordExemplar({
        basinId: siv.winningBasinId,
        queryText: siv.originalQuery,
        responseText: result.text,
        alignment: siv.routingConfidence,
        source: 'GOLD',
      });
    } catch {
      // BPM feedback is non-fatal
    }
  }
}

/**
 * Get articulation statistics for the dashboard.
 */
export async function getArticulationStats(): Promise<{
  total: number;
  byClaude: number;
  byTemplate: number;
  byCached: number;
  avgLatencyMs: number;
}> {
  return storage.getArticulationStats();
}
