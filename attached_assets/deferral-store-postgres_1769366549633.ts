/**
 * PostgreSQL Deferral Store — Persistent Constitutional Compliance
 * Spec Reference: P0-C
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * This module provides durable deferral chain persistence
 * to ensure constitutional escalation across process restarts.
 */

import pg from 'pg';
import type { 
  EnsembleId, 
  PersistentDeferralRecord, 
  DeferralStore 
} from '../../../shared/ensemble-types';

export class PostgresDeferralStore implements DeferralStore {
  private pool: pg.Pool;
  private readonly storeType = 'POSTGRESQL';
  
  constructor(connectionString?: string) {
    this.pool = new pg.Pool({
      connectionString: connectionString || process.env.DATABASE_URL
    });
  }
  
  async get(ensembleId: EnsembleId): Promise<PersistentDeferralRecord | null> {
    const result = await this.pool.query(
      `SELECT * FROM deferral_chains WHERE ensemble_id = $1`,
      [ensembleId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return this.rowToRecord(row);
  }
  
  async set(record: PersistentDeferralRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO deferral_chains 
       (ensemble_id, chain_id, started_at, last_deferral_at, consecutive_deferrals, 
        requested_info_history, exhausted, escalated_at, resolved_at, resolved_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (ensemble_id) DO UPDATE SET
         chain_id = $2,
         started_at = $3,
         last_deferral_at = $4,
         consecutive_deferrals = $5,
         requested_info_history = $6,
         exhausted = $7,
         escalated_at = $8,
         resolved_at = $9,
         resolved_by = $10`,
      [
        record.ensembleId,
        record.chainId,
        record.startedAt,
        record.lastDeferralAt,
        record.consecutiveDeferrals,
        JSON.stringify(record.requestedInfoHistory),
        record.exhausted,
        record.escalatedAt || null,
        record.resolvedAt || null,
        record.resolvedBy || null
      ]
    );
    
    console.log(`[DEFERRAL:${this.storeType}] Persisted: ${record.ensembleId} chain ${record.chainId} (${record.consecutiveDeferrals} deferrals)`);
  }
  
  async delete(ensembleId: EnsembleId): Promise<void> {
    await this.pool.query(
      `DELETE FROM deferral_chains WHERE ensemble_id = $1`,
      [ensembleId]
    );
  }
  
  async getAll(): Promise<PersistentDeferralRecord[]> {
    const result = await this.pool.query(`SELECT * FROM deferral_chains`);
    return result.rows.map(row => this.rowToRecord(row));
  }
  
  getStoreType(): string {
    return this.storeType;
  }
  
  private rowToRecord(row: Record<string, unknown>): PersistentDeferralRecord {
    return {
      ensembleId: row.ensemble_id as string,
      chainId: row.chain_id as string,
      startedAt: Number(row.started_at),
      lastDeferralAt: Number(row.last_deferral_at),
      consecutiveDeferrals: Number(row.consecutive_deferrals),
      requestedInfoHistory: row.requested_info_history as string[][],
      exhausted: Boolean(row.exhausted),
      escalatedAt: row.escalated_at ? Number(row.escalated_at) : undefined,
      resolvedAt: row.resolved_at ? Number(row.resolved_at) : undefined,
      resolvedBy: row.resolved_by as 'ACTION_CHANGE' | 'TGA1_OVERRIDE' | 'TIMEOUT' | undefined
    };
  }
  
  async close(): Promise<void> {
    await this.pool.end();
  }
}

/**
 * Factory function to create and initialize PostgreSQL deferral store
 */
export async function createPostgresDeferralStore(
  connectionString?: string
): Promise<PostgresDeferralStore> {
  const store = new PostgresDeferralStore(connectionString);
  console.log(`[DEFERRAL] PostgreSQL store initialized`);
  return store;
}
