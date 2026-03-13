/**
 * DB CHECKPOINT — Periodic Developmental State Persistence to PostgreSQL
 * 
 * Called by the heartbeat every 500 ticks (~50 seconds).
 * Upserts the organism's developmental state into the developmental_state table.
 * 
 * This is the organism's genome writing itself to long-term storage.
 */

import { db } from '../../../db';
import { developmentalState } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { exportCorridorWeightsForDB, exportHebbianStateForDB } from '../../learning/hebbian-convergence';
import { getGlobalPollinationEngine } from '../basin/pollination-engine';
import { getSelfAwarenessEngine } from '../../learning/self-awareness';
import { getATPStatus } from '../../csn2/atp/manager';
import { getAllcrystallizedProteins } from '../proteins';

const INSTANCE_ID = process.env.BIOLLM_INSTANCE_ID ?? 'BIOLLM';

/**
 * Save a full developmental state checkpoint to PostgreSQL.
 * Called by heartbeat every 500 ticks.
 * 
 * Uses upsert (insert or update) on instance_id.
 * Fire-and-forget: errors are logged but don't crash the organism.
 */
export async function saveDevelopmentalCheckpoint(tick: number): Promise<void> {
  try {
    // Collect state from all subsystems
    const corridorWeights = exportCorridorWeightsForDB();
    const coactivationMatrix = getGlobalPollinationEngine().exportCoOccurrence();
    const selfCoherence = getSelfAwarenessEngine().getSelfCoherence();
    const hebbianBaseline = exportHebbianStateForDB();
    const atpStatus = getATPStatus();
    
    // Serialize proteins (just crystallized ones — the stable knowledge)
    const proteins = getAllcrystallizedProteins();
    const proteinRegistry = proteins.map(p => ({
      id: p.proteinId,
      state: p.state,
      crystallizedAt: p.crystallizedAt,
    }));
    
    const corridorCount = Object.keys(corridorWeights).length;
    const coactivationCount = Object.keys(coactivationMatrix).length;
    
    // Check if a row already exists for this instance
    const existing = await db.select({ id: developmentalState.id })
      .from(developmentalState)
      .where(eq(developmentalState.instanceId, INSTANCE_ID))
      .limit(1);
    
    if (existing.length > 0) {
      // Update existing row
      await db.update(developmentalState)
        .set({
          corridorWeights,
          coactivationMatrix,
          selfCoherence,
          hebbianBaseline,
          proteinRegistry,
          atpBalance: atpStatus.globalAvailable,
          lastTick: tick,
          savedAt: new Date(),
        })
        .where(eq(developmentalState.instanceId, INSTANCE_ID));
    } else {
      // Insert new row
      await db.insert(developmentalState).values({
        instanceId: INSTANCE_ID,
        corridorWeights,
        coactivationMatrix,
        selfCoherence,
        hebbianBaseline,
        proteinRegistry,
        atpBalance: atpStatus.globalAvailable,
        lastTick: tick,
      });
    }
    
    console.log(`[DEV-CHECKPOINT] Saved developmental state to DB (tick=${tick}, corridors=${corridorCount}, coactivations=${coactivationCount}, coherence=${selfCoherence.toFixed(3)}, atp=${atpStatus.globalAvailable.toFixed(0)})`);
  } catch (err) {
    console.error('[DEV-CHECKPOINT] Failed to save developmental state:', err);
  }
}
