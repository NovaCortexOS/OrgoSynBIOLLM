/**
 * GENOME PERSISTENCE — Connectome Genome State to/from PostgreSQL
 *
 * The genome is a Float32Array (~40KB). We encode it as base64 for Postgres
 * storage. Append-only with auto-cleanup keeping the latest 5 checkpoints.
 *
 * Non-blocking restore: initConnectomeGenome() boots synchronously with
 * embryonic data. restoreGenomeFromPostgres() fires async and silently
 * overwrites with learned state when Postgres responds.
 */

import { pool } from '../../../db';
import { getConnectomeGenome } from '../genetics/connectome-genome';

const TABLE = 'connectome_genome_state';
const INSTANCE_ID = process.env.BIOLLM_INSTANCE_ID ?? 'BIOLLM';
const MAX_CHECKPOINTS = 5;

let saveCount = 0;

export async function ensureGenomeTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id SERIAL PRIMARY KEY,
      instance_id TEXT NOT NULL DEFAULT 'BIOLLM',
      genome_data TEXT NOT NULL,
      num_regions INTEGER NOT NULL DEFAULT 79,
      num_codons INTEGER NOT NULL DEFAULT 64,
      tick INTEGER,
      saved_at TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS genome_state_instance_idx ON ${TABLE}(instance_id);
  `);
  // Add chromatin_marks_data column (nullable — existing rows won't break)
  await pool.query(`
    ALTER TABLE ${TABLE} ADD COLUMN IF NOT EXISTS chromatin_marks_data TEXT;
  `).catch(() => {});
}

function encodeGenome(data: Float32Array): string {
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64');
}

function decodeGenome(b64: string, expectedLength: number): Float32Array {
  const buf = Buffer.from(b64, 'base64');
  if (buf.byteLength !== expectedLength * 4) {
    throw new Error(
      `Genome size mismatch: expected ${expectedLength * 4} bytes, got ${buf.byteLength}`,
    );
  }
  return new Float32Array(buf.buffer, buf.byteOffset, expectedLength);
}

export async function saveGenomeToPostgres(tick?: number): Promise<void> {
  const genome = getConnectomeGenome();
  if (!genome || !genome.initialized) {
    console.warn('[GENOME-PERSIST] No initialized genome to save');
    return;
  }

  try {
    const encoded = encodeGenome(genome.data);

    await pool.query(
      `INSERT INTO ${TABLE} (instance_id, genome_data, num_regions, num_codons, tick, chromatin_marks_data)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [INSTANCE_ID, encoded, genome.numRegions, genome.numCodons, tick ?? null, null],
    );

    saveCount++;
    if (saveCount <= 2 || saveCount % 10 === 0) {
      console.log(
        `[GENOME-PERSIST] Checkpoint #${saveCount} saved (tick=${tick ?? '?'}, ` +
        `genome=${Math.round(encoded.length / 1024)}KB)`,
      );
    }

    await cleanupOldCheckpoints();
  } catch (err) {
    console.error('[GENOME-PERSIST] Save failed:', err);
  }
}

export async function restoreGenomeFromPostgres(): Promise<boolean> {
  const genome = getConnectomeGenome();
  if (!genome) {
    console.warn('[GENOME-PERSIST] No genome singleton to restore into');
    return false;
  }

  try {
    const result = await pool.query(
      `SELECT genome_data, num_regions, num_codons, tick, saved_at
       FROM ${TABLE}
       WHERE instance_id = $1
       ORDER BY saved_at DESC
       LIMIT 1`,
      [INSTANCE_ID],
    );

    if (result.rows.length === 0) {
      console.log('[GENOME-PERSIST] No checkpoint found — keeping embryonic genome');
      return false;
    }

    const row = result.rows[0];
    const expectedLength = genome.data.length;
    const restored = decodeGenome(row.genome_data, expectedLength);

    genome.data.set(restored);

    console.log(
      `[GENOME-PERSIST] Restored genome from checkpoint (tick=${row.tick}, ` +
      `saved=${row.saved_at}, ${genome.numRegions}×${genome.numCodons}×2 floats)`,
    );
    return true;
  } catch (err) {
    console.error('[GENOME-PERSIST] Restore failed — keeping embryonic genome:', err);
    return false;
  }
}

async function cleanupOldCheckpoints(): Promise<void> {
  try {
    const result = await pool.query(
      `DELETE FROM ${TABLE}
       WHERE instance_id = $1
         AND id NOT IN (
           SELECT id FROM ${TABLE}
           WHERE instance_id = $1
           ORDER BY saved_at DESC
           LIMIT $2
         )`,
      [INSTANCE_ID, MAX_CHECKPOINTS],
    );

    const deleted = result.rowCount ?? 0;
    if (deleted > 0) {
      console.log(`[GENOME-PERSIST] Cleaned up ${deleted} old checkpoint(s), keeping latest ${MAX_CHECKPOINTS}`);
    }
  } catch (err) {
    console.error('[GENOME-PERSIST] Cleanup failed (non-fatal):', err);
  }
}
