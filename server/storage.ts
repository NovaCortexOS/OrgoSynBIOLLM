import { db } from "./db";
import {
  trainingSessions,
  generations,
  dialogueCorpus,
  dialogueTurns,
  emergenceBasins,
  emergenceEvents,
  telemetrySnapshots,
  canaryResults,
  queryTraces,
  wormReceipts,
  qfsEvents,
  type InsertSession,
  type InsertGeneration,
  type TrainingSession,
  type Generation,
  type DialogueCorpus,
  type DialogueTurn,
  type InsertCorpus,
  type InsertTurn,
  type EmergenceBasin,
  type EmergenceEvent,
  type TelemetrySnapshot,
  type CanaryResult,
  type QueryTrace,
  type WormReceipt,
  type QfsEvent,
  type InsertEmergenceBasin,
  type InsertEmergenceEvent,
  type InsertTelemetrySnapshot,
  type InsertCanaryResult,
  type InsertQueryTrace,
  type InsertWormReceipt,
  type InsertQfsEvent,
  basinPhraseMemory,
  type BasinPhraseMemory,
  type InsertBasinPhraseMemory,
  articulationLog,
  type ArticulationLog,
  type InsertArticulationLog,
} from "@shared/schema";
import { eq, desc, asc, ne, sql, gt, lt, and } from "drizzle-orm";

export interface IStorage {
  // Sessions
  createSession(session: InsertSession): Promise<TrainingSession>;
  getSession(id: number): Promise<TrainingSession | undefined>;
  getSessions(): Promise<TrainingSession[]>;
  updateSessionStatus(id: number, status: string): Promise<TrainingSession>;
  completeSession(id: number): Promise<TrainingSession>;
  markOrphanedSessionsAsStalled(): Promise<number>;
  
  // Generations
  createGeneration(generation: InsertGeneration): Promise<Generation>;
  getGenerations(sessionId: number): Promise<Generation[]>;
  
  // Dialogue Corpus
  createCorpus(corpus: InsertCorpus): Promise<DialogueCorpus>;
  getCorpus(id: number): Promise<DialogueCorpus | undefined>;
  getAllCorpora(): Promise<DialogueCorpus[]>;
  deleteCorpus(id: number): Promise<void>;
  
  // Dialogue Turns
  addTurn(turn: InsertTurn): Promise<DialogueTurn>;
  getTurns(corpusId: number): Promise<DialogueTurn[]>;
  updateCorpusTurnCount(corpusId: number, count: number): Promise<void>;
  
  // Emergence Basins
  upsertBasin(basin: InsertEmergenceBasin): Promise<EmergenceBasin>;
  getBasin(basinId: string): Promise<EmergenceBasin | undefined>;
  getAllBasins(): Promise<EmergenceBasin[]>;
  getBasinsByLineage(lineage: string): Promise<EmergenceBasin[]>;
  updateBasinActivation(basinId: string): Promise<void>;
  
  // Emergence Events
  logEvent(event: InsertEmergenceEvent): Promise<EmergenceEvent>;
  getRecentEvents(limit: number): Promise<EmergenceEvent[]>;
  pruneOldEvents(keepCount: number): Promise<number>;
  
  // Telemetry Snapshots
  saveTelemetrySnapshot(snapshot: InsertTelemetrySnapshot): Promise<TelemetrySnapshot>;
  getRecentTelemetry(limit: number): Promise<TelemetrySnapshot[]>;
  getLatestTelemetry(): Promise<TelemetrySnapshot | undefined>;
  
  // Canary Results
  saveCanaryResult(result: InsertCanaryResult): Promise<CanaryResult>;
  getCanaryResults(canarySetId: string, limit: number): Promise<CanaryResult[]>;
  getCanaryAccuracy(canarySetId: string): Promise<{ total: number; correct: number; accuracy: number }>;
  
  // Query Traces
  saveQueryTrace(trace: InsertQueryTrace): Promise<QueryTrace>;
  getRecentQueryTraces(limit: number): Promise<QueryTrace[]>;
  
  // WORM Receipts (L5 Audit Trail)
  getWormGenesis(): Promise<WormReceipt | undefined>;
  createWormGenesis(receipt: InsertWormReceipt): Promise<WormReceipt>;
  appendWormReceipt(receipt: InsertWormReceipt): Promise<WormReceipt>;
  getWormReceipts(limit: number): Promise<WormReceipt[]>;
  getWormReceiptByHash(contentHash: string): Promise<WormReceipt | undefined>;
  getWormChainLength(): Promise<number>;
  verifyWormChain(): Promise<{ valid: boolean; brokenAt?: number; reason?: string }>;
  
  // QFS Events (L5 Query Failure Signals)
  createQfsEvent(event: InsertQfsEvent): Promise<QfsEvent>;
  getPendingQfsEvents(limit: number): Promise<QfsEvent[]>;
  consumeQfsEvent(id: number, createdBasinId: string, consumedBy?: 'AUTO' | 'TGA1_FORCE'): Promise<QfsEvent>;
  rejectQfsEvent(id: number, rejectReason: string): Promise<QfsEvent>;
  getRecentQfsEvents(limit: number): Promise<QfsEvent[]>;
  updateBasinQfsLink(basinId: string, qfsId: number): Promise<void>;

  // Basin Phrase Memory
  // Articulation Log (Broca's Area)
  logArticulation(data: InsertArticulationLog): Promise<ArticulationLog>;
  getArticulationStats(): Promise<{ total: number; byClaude: number; byTemplate: number; byCached: number; avgLatencyMs: number }>;
  getRecentArticulations(limit: number): Promise<ArticulationLog[]>;

  upsertPhraseExemplar(data: InsertBasinPhraseMemory): Promise<BasinPhraseMemory>;
  getBasinExemplars(basinId: string, limit?: number): Promise<BasinPhraseMemory[]>;
  getBasinExemplarCount(basinId: string): Promise<number>;
  getAnchoringSummary(): Promise<{ basinId: string; exemplarCount: number; topRecurrence: number }[]>;
  getTotalExemplarCount(): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  async createSession(session: InsertSession): Promise<TrainingSession> {
    const [newSession] = await db.insert(trainingSessions).values(session).returning();
    return newSession;
  }

  async getSession(id: number): Promise<TrainingSession | undefined> {
    const [session] = await db.select().from(trainingSessions).where(eq(trainingSessions.id, id));
    return session;
  }

  async getSessions(): Promise<TrainingSession[]> {
    return await db.select().from(trainingSessions).orderBy(desc(trainingSessions.createdAt));
  }

  async updateSessionStatus(id: number, status: string): Promise<TrainingSession> {
    const [updated] = await db.update(trainingSessions)
      .set({ status })
      .where(eq(trainingSessions.id, id))
      .returning();
    return updated;
  }

  async completeSession(id: number): Promise<TrainingSession> {
    const [updated] = await db.update(trainingSessions)
      .set({ status: 'completed', endedAt: new Date() })
      .where(eq(trainingSessions.id, id))
      .returning();
    return updated;
  }

  async markOrphanedSessionsAsStalled(): Promise<number> {
    const result = await db.update(trainingSessions)
      .set({ status: 'stalled', endedAt: new Date() })
      .where(eq(trainingSessions.status, 'running'))
      .returning();
    return result.length;
  }

  async createGeneration(generation: InsertGeneration): Promise<Generation> {
    const [newGen] = await db.insert(generations).values(generation).returning();
    return newGen;
  }

  async getGenerations(sessionId: number): Promise<Generation[]> {
    return await db.select()
      .from(generations)
      .where(eq(generations.sessionId, sessionId))
      .orderBy(generations.generationNumber);
  }

  // Dialogue Corpus methods
  async createCorpus(corpus: InsertCorpus): Promise<DialogueCorpus> {
    const [newCorpus] = await db.insert(dialogueCorpus).values(corpus).returning();
    return newCorpus;
  }

  async getCorpus(id: number): Promise<DialogueCorpus | undefined> {
    const [corpus] = await db.select().from(dialogueCorpus).where(eq(dialogueCorpus.id, id));
    return corpus;
  }

  async getAllCorpora(): Promise<DialogueCorpus[]> {
    return await db.select().from(dialogueCorpus).orderBy(desc(dialogueCorpus.createdAt));
  }

  async deleteCorpus(id: number): Promise<void> {
    await db.delete(dialogueTurns).where(eq(dialogueTurns.corpusId, id));
    await db.delete(dialogueCorpus).where(eq(dialogueCorpus.id, id));
  }

  // Dialogue Turns methods
  async addTurn(turn: InsertTurn): Promise<DialogueTurn> {
    const [newTurn] = await db.insert(dialogueTurns).values(turn).returning();
    return newTurn;
  }

  async getTurns(corpusId: number): Promise<DialogueTurn[]> {
    return await db.select()
      .from(dialogueTurns)
      .where(eq(dialogueTurns.corpusId, corpusId))
      .orderBy(asc(dialogueTurns.turnIndex));
  }

  async updateCorpusTurnCount(corpusId: number, count: number): Promise<void> {
    await db.update(dialogueCorpus)
      .set({ totalTurns: count })
      .where(eq(dialogueCorpus.id, corpusId));
  }

  // === EMERGENCE BASINS ===
  
  async upsertBasin(basin: InsertEmergenceBasin): Promise<EmergenceBasin> {
    const insertData = {
      basinId: basin.basinId,
      semanticName: basin.semanticName,
      lineage: basin.lineage,
      level: basin.level,
      centerU: basin.centerU,
      centerV: basin.centerV,
      centerW: basin.centerW,
      mass: basin.mass,
      depth: basin.depth,
      parentIds: basin.parentIds ? [...basin.parentIds] : null,
      serialNumber: basin.serialNumber,
      createdByQfsId: basin.createdByQfsId ?? null,  // L5: QFS linkage
    };

    try {
      // Try insert first
      const [newBasin] = await db.insert(emergenceBasins).values(insertData).returning();
      return newBasin;
    } catch (err: any) {
      // If duplicate key, fall back to update (race-safe upsert)
      if (err?.code === '23505') {
        const [updated] = await db.update(emergenceBasins)
          .set({ 
            semanticName: basin.semanticName,
            lineage: basin.lineage,
            level: basin.level,
            centerU: basin.centerU,
            centerV: basin.centerV,
            centerW: basin.centerW,
            mass: basin.mass,
            depth: basin.depth,
            parentIds: basin.parentIds ? [...basin.parentIds] : null,
            serialNumber: basin.serialNumber,
            activationCount: basin.activationCount,
            updatedAt: new Date(),
          })
          .where(eq(emergenceBasins.basinId, basin.basinId))
          .returning();
        return updated;
      }
      throw err; // Re-throw non-duplicate errors
    }
  }

  async getBasin(basinId: string): Promise<EmergenceBasin | undefined> {
    const [basin] = await db.select().from(emergenceBasins).where(eq(emergenceBasins.basinId, basinId));
    return basin;
  }

  async getAllBasins(): Promise<EmergenceBasin[]> {
    return await db.select().from(emergenceBasins).orderBy(desc(emergenceBasins.createdAt));
  }

  async getBasinsByLineage(lineage: string): Promise<EmergenceBasin[]> {
    return await db.select().from(emergenceBasins)
      .where(eq(emergenceBasins.lineage, lineage))
      .orderBy(desc(emergenceBasins.createdAt));
  }

  async updateBasinActivation(basinId: string): Promise<void> {
    await db.update(emergenceBasins)
      .set({ 
        activationCount: sql`${emergenceBasins.activationCount} + 1`,
        updatedAt: new Date() 
      })
      .where(eq(emergenceBasins.basinId, basinId));
  }

  // === FITNESS LEDGER (memory-buffered, periodic flush) ===

  private _fitnessBuffer = new Map<string, { wins: number; trials: number; lastQueries: number[]; emaGain: number }>();

  async recordBasinTrial(basinId: string, queryTraceId: number, isWinner: boolean): Promise<void> {
    let entry = this._fitnessBuffer.get(basinId);
    if (!entry) {
      entry = { wins: 0, trials: 0, lastQueries: [], emaGain: 0 };
      this._fitnessBuffer.set(basinId, entry);
    }
    if (isWinner) entry.wins++;
    entry.trials++;
    entry.lastQueries = [...entry.lastQueries, queryTraceId].slice(-10);
    const alpha = 0.1;
    entry.emaGain = alpha * (isWinner ? 1 : 0) + (1 - alpha) * entry.emaGain;
  }

  async flushFitnessTrials(): Promise<number> {
    const entries = Array.from(this._fitnessBuffer.entries());
    this._fitnessBuffer.clear();
    if (entries.length === 0) return 0;

    let flushed = 0;
    for (const [basinId, delta] of entries) {
      try {
        await db.update(emergenceBasins)
          .set({
            wins: sql`${emergenceBasins.wins} + ${delta.wins}`,
            trials: sql`${emergenceBasins.trials} + ${delta.trials}`,
            winRate: sql`CASE WHEN (${emergenceBasins.trials} + ${delta.trials}) > 0 THEN (${emergenceBasins.wins} + ${delta.wins})::real / (${emergenceBasins.trials} + ${delta.trials})::real ELSE 0 END`,
            netGainEMA: delta.emaGain,
            lastQueries: delta.lastQueries,
            updatedAt: new Date()
          })
          .where(eq(emergenceBasins.basinId, basinId));
        flushed++;
      } catch (err) {
        console.error(`[FITNESS-FLUSH] Failed to flush ${basinId}:`, err);
      }
    }
    if (flushed > 0) {
      console.log(`[FITNESS-FLUSH] Flushed ${flushed}/${entries.length} basin trials to DB`);
    }
    return flushed;
  }

  async recordBasinPenalty(basinId: string): Promise<void> {
    await db.update(emergenceBasins)
      .set({
        penalties: sql`${emergenceBasins.penalties} + 1`,
        updatedAt: new Date()
      })
      .where(eq(emergenceBasins.basinId, basinId));
  }

  async promoteBasin(basinId: string, newLevel: number): Promise<void> {
    await db.update(emergenceBasins)
      .set({
        level: newLevel,
        promotedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(emergenceBasins.basinId, basinId));
  }

  async getPromotionCandidates(minWinRate: number, minTrials: number): Promise<EmergenceBasin[]> {
    return await db.select().from(emergenceBasins)
      .where(
        and(
          sql`${emergenceBasins.winRate} >= ${minWinRate}`,
          sql`${emergenceBasins.trials} >= ${minTrials}`,
          sql`${emergenceBasins.level} < 5`
        )
      )
      .orderBy(desc(emergenceBasins.winRate));
  }

  // === EMERGENCE EVENTS ===
  
  async logEvent(event: InsertEmergenceEvent): Promise<EmergenceEvent> {
    const [newEvent] = await db.insert(emergenceEvents).values(event).returning();
    return newEvent;
  }

  async getRecentEvents(limit: number): Promise<EmergenceEvent[]> {
    return await db.select().from(emergenceEvents)
      .orderBy(desc(emergenceEvents.createdAt))
      .limit(limit);
  }

  async pruneOldEvents(keepCount: number): Promise<number> {
    const countResult = await db.select({ count: sql<number>`count(*)` }).from(emergenceEvents);
    const totalCount = countResult[0]?.count || 0;
    
    if (totalCount <= keepCount) return 0;
    
    const toDelete = totalCount - keepCount;
    const oldestToKeep = await db.select({ id: emergenceEvents.id })
      .from(emergenceEvents)
      .orderBy(desc(emergenceEvents.createdAt))
      .limit(1)
      .offset(keepCount - 1);
    
    if (oldestToKeep.length === 0) return 0;
    
    const result = await db.delete(emergenceEvents)
      .where(lt(emergenceEvents.id, oldestToKeep[0].id))
      .returning();
    
    return result.length;
  }

  // === TELEMETRY SNAPSHOTS ===
  
  async saveTelemetrySnapshot(snapshot: InsertTelemetrySnapshot): Promise<TelemetrySnapshot> {
    const [newSnapshot] = await db.insert(telemetrySnapshots).values(snapshot).returning();
    return newSnapshot;
  }

  async getRecentTelemetry(limit: number): Promise<TelemetrySnapshot[]> {
    return await db.select().from(telemetrySnapshots)
      .orderBy(desc(telemetrySnapshots.createdAt))
      .limit(limit);
  }

  async getLatestTelemetry(): Promise<TelemetrySnapshot | undefined> {
    const [latest] = await db.select().from(telemetrySnapshots)
      .orderBy(desc(telemetrySnapshots.createdAt))
      .limit(1);
    return latest;
  }

  // === CANARY RESULTS ===
  
  async saveCanaryResult(result: InsertCanaryResult): Promise<CanaryResult> {
    const [newResult] = await db.insert(canaryResults).values(result).returning();
    return newResult;
  }

  async getCanaryResults(canarySetId: string, limit: number): Promise<CanaryResult[]> {
    return await db.select().from(canaryResults)
      .where(eq(canaryResults.canarySetId, canarySetId))
      .orderBy(desc(canaryResults.createdAt))
      .limit(limit);
  }

  async getCanaryAccuracy(canarySetId: string): Promise<{ total: number; correct: number; accuracy: number }> {
    const results = await db.select().from(canaryResults)
      .where(eq(canaryResults.canarySetId, canarySetId));
    
    const total = results.length;
    const correct = results.filter(r => r.isCorrect).length;
    const accuracy = total > 0 ? correct / total : 0;
    
    return { total, correct, accuracy };
  }

  // === QUERY TRACES ===
  
  async saveQueryTrace(trace: InsertQueryTrace): Promise<QueryTrace> {
    const insertData = {
      query: trace.query,
      normalizedQuery: trace.normalizedQuery,
      queryIntent: trace.queryIntent,
      routingMode: trace.routingMode,
      topKTowers: trace.topKTowers ? [...trace.topKTowers] : null,
      winningTower: trace.winningTower,
      winnerReason: trace.winnerReason,
      fallbackUsed: trace.fallbackUsed,
      fallbackReason: trace.fallbackReason,
      crystallizedOutput: trace.crystallizedOutput,
      processingTimeMs: trace.processingTimeMs,
    };
    const [newTrace] = await db.insert(queryTraces).values(insertData).returning();
    return newTrace;
  }

  async getRecentQueryTraces(limit: number): Promise<QueryTrace[]> {
    return await db.select().from(queryTraces)
      .orderBy(desc(queryTraces.createdAt))
      .limit(limit);
  }

  // === WORM RECEIPTS (L5 Audit Trail) ===
  
  async getWormGenesis(): Promise<WormReceipt | undefined> {
    const [genesis] = await db.select().from(wormReceipts)
      .where(eq(wormReceipts.receiptType, 'GENESIS'))
      .limit(1);
    return genesis;
  }

  async createWormGenesis(receipt: InsertWormReceipt): Promise<WormReceipt> {
    const existing = await this.getWormGenesis();
    if (existing) {
      throw new Error('WORM genesis already exists - cannot create duplicate');
    }
    const [newReceipt] = await db.insert(wormReceipts).values({
      receiptId: receipt.receiptId,
      receiptType: 'GENESIS',
      contentHash: receipt.contentHash,
      prevHash: null,
      chainIndex: 0,
      payload: receipt.payload,
      tick: receipt.tick,
      sealedAt: new Date(),
      canonicalAt: new Date(),
    }).returning();
    return newReceipt;
  }

  private _wormCache: { genesisHash: string; chainLength: number; lastHash: string } | null = null;
  private _wormBuffer: Array<{
    receiptId: string; receiptType: string; contentHash: string;
    prevHash: string; chainIndex: number; payload: unknown;
    tick: number; sealedAt: Date; canonicalAt: Date;
  }> = [];

  async appendWormReceipt(receipt: InsertWormReceipt): Promise<WormReceipt> {
    if (!this._wormCache) {
      const genesis = await this.getWormGenesis();
      if (!genesis) {
        throw new Error('WORM genesis must exist before appending receipts');
      }
      const chainLength = await this.getWormChainLength();
      const [lastReceipt] = await db.select().from(wormReceipts)
        .orderBy(desc(wormReceipts.chainIndex))
        .limit(1);
      this._wormCache = {
        genesisHash: genesis.contentHash,
        chainLength,
        lastHash: lastReceipt?.contentHash ?? genesis.contentHash,
      };
    }

    const now = new Date();
    const row = {
      receiptId: receipt.receiptId,
      receiptType: receipt.receiptType,
      contentHash: receipt.contentHash,
      prevHash: this._wormCache.lastHash,
      chainIndex: this._wormCache.chainLength,
      payload: receipt.payload,
      tick: receipt.tick ?? 0,
      sealedAt: now,
      canonicalAt: now,
    };

    this._wormCache.chainLength++;
    this._wormCache.lastHash = receipt.contentHash;

    this._wormBuffer.push(row);

    return row as unknown as WormReceipt;
  }

  async flushWormBuffer(): Promise<number> {
    const rows = this._wormBuffer.splice(0);
    if (rows.length === 0) return 0;

    const BATCH = 100;
    let flushed = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      try {
        await db.insert(wormReceipts).values(batch as any).onConflictDoNothing();
        flushed += batch.length;
      } catch (err) {
        console.error(`[WORM-FLUSH] Batch INSERT failed (${batch.length} receipts):`, err);
      }
    }
    if (flushed > 0) {
      console.log(`[WORM-FLUSH] Consolidated ${flushed} receipts to DB`);
    }
    return flushed;
  }

  async getWormReceipts(limit: number): Promise<WormReceipt[]> {
    return await db.select().from(wormReceipts)
      .orderBy(desc(wormReceipts.chainIndex))
      .limit(limit);
  }

  async getWormReceiptByHash(contentHash: string): Promise<WormReceipt | undefined> {
    const [receipt] = await db.select().from(wormReceipts)
      .where(eq(wormReceipts.contentHash, contentHash))
      .limit(1);
    return receipt;
  }

  async getWormChainLength(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(wormReceipts);
    return result[0]?.count || 0;
  }

  async verifyWormChain(): Promise<{ valid: boolean; brokenAt?: number; reason?: string }> {
    const allReceipts = await db.select().from(wormReceipts)
      .orderBy(wormReceipts.chainIndex);
    
    if (allReceipts.length === 0) {
      return { valid: false, reason: 'No genesis found' };
    }
    
    const genesis = allReceipts[0];
    if (genesis.receiptType !== 'GENESIS') {
      return { valid: false, brokenAt: 0, reason: 'First receipt is not genesis' };
    }
    
    for (let i = 1; i < allReceipts.length; i++) {
      const current = allReceipts[i];
      const previous = allReceipts[i - 1];
      
      if (current.prevHash !== previous.contentHash) {
        return { 
          valid: false, 
          brokenAt: i, 
          reason: `Chain broken at index ${i}: prevHash mismatch` 
        };
      }
    }
    
    return { valid: true };
  }

  // QFS Events (L5 Query Failure Signals)
  async createQfsEvent(event: InsertQfsEvent): Promise<QfsEvent> {
    const [newEvent] = await db.insert(qfsEvents).values(event).returning();
    return newEvent;
  }

  async getPendingQfsEvents(limit: number): Promise<QfsEvent[]> {
    return await db.select().from(qfsEvents)
      .where(eq(qfsEvents.status, 'PENDING'))
      .orderBy(asc(qfsEvents.createdAt))
      .limit(limit);
  }

  async consumeQfsEvent(id: number, createdBasinId: string, consumedBy: 'AUTO' | 'TGA1_FORCE' = 'AUTO'): Promise<QfsEvent> {
    const [updated] = await db.update(qfsEvents)
      .set({ 
        status: 'CONSUMED', 
        consumedAt: new Date(),
        createdBasinId,
        consumedBy
      })
      .where(eq(qfsEvents.id, id))
      .returning();
    return updated;
  }

  async rejectQfsEvent(id: number, rejectReason: string): Promise<QfsEvent> {
    const [updated] = await db.update(qfsEvents)
      .set({ 
        status: 'REJECTED',
        rejectReason
      })
      .where(eq(qfsEvents.id, id))
      .returning();
    return updated;
  }

  async getRecentQfsEvents(limit: number): Promise<QfsEvent[]> {
    return await db.select().from(qfsEvents)
      .orderBy(desc(qfsEvents.createdAt))
      .limit(limit);
  }

  async updateBasinQfsLink(basinId: string, qfsId: number): Promise<void> {
    await db.update(emergenceBasins)
      .set({ createdByQfsId: qfsId })
      .where(eq(emergenceBasins.basinId, basinId));
  }

  // === BASIN PHRASE MEMORY ===

  async upsertPhraseExemplar(data: InsertBasinPhraseMemory): Promise<BasinPhraseMemory> {
    const normalized = data.normalizedQuery || data.queryText.toLowerCase().trim().replace(/\s+/g, ' ');
    try {
      const [existing] = await db.select().from(basinPhraseMemory)
        .where(
          and(
            eq(basinPhraseMemory.basinId, data.basinId),
            eq(basinPhraseMemory.normalizedQuery, normalized)
          )
        )
        .limit(1);

      if (existing) {
        const [updated] = await db.update(basinPhraseMemory)
          .set({
            recurrence: sql`${basinPhraseMemory.recurrence} + 1`,
            alignment: Math.max(existing.alignment, data.alignment),
            responseText: data.responseText || existing.responseText,
            updatedAt: new Date(),
          })
          .where(eq(basinPhraseMemory.id, existing.id))
          .returning();
        return updated;
      }

      const [created] = await db.insert(basinPhraseMemory)
        .values({
          basinId: data.basinId,
          queryText: data.queryText.slice(0, 2000),
          responseText: data.responseText?.slice(0, 5000) || null,
          normalizedQuery: normalized,
          alignment: data.alignment,
          recurrence: 1,
          validated: data.validated ?? false,
          source: data.source,
        })
        .returning();
      return created;
    } catch (err) {
      console.error('[BPM] Upsert error:', err);
      throw err;
    }
  }

  async getBasinExemplars(basinId: string, limit: number = 10): Promise<BasinPhraseMemory[]> {
    return await db.select().from(basinPhraseMemory)
      .where(eq(basinPhraseMemory.basinId, basinId))
      .orderBy(desc(basinPhraseMemory.recurrence), desc(basinPhraseMemory.alignment))
      .limit(limit);
  }

  async getBasinExemplarCount(basinId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(basinPhraseMemory)
      .where(eq(basinPhraseMemory.basinId, basinId));
    return result[0]?.count || 0;
  }

  async getAnchoringSummary(): Promise<{ basinId: string; exemplarCount: number; topRecurrence: number }[]> {
    const result = await db.select({
      basinId: basinPhraseMemory.basinId,
      exemplarCount: sql<number>`count(*)`,
      topRecurrence: sql<number>`max(${basinPhraseMemory.recurrence})`,
    })
      .from(basinPhraseMemory)
      .groupBy(basinPhraseMemory.basinId)
      .orderBy(desc(sql`count(*)`));
    return result.map(r => ({
      basinId: r.basinId,
      exemplarCount: Number(r.exemplarCount),
      topRecurrence: Number(r.topRecurrence),
    }));
  }

  async getTotalExemplarCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(basinPhraseMemory);
    return result[0]?.count || 0;
  }

  // === ARTICULATION LOG ===

  async logArticulation(data: InsertArticulationLog): Promise<ArticulationLog> {
    const [entry] = await db.insert(articulationLog).values({
      queryText: data.queryText,
      winningBasinId: data.winningBasinId,
      sivHash: data.sivHash || null,
      articulatedText: data.articulatedText,
      source: data.source,
      coherence: data.coherence ?? null,
      entropy: data.entropy ?? null,
      mode: data.mode || null,
      routingConfidence: data.routingConfidence ?? null,
      exemplarCount: data.exemplarCount ?? 0,
      latencyMs: data.latencyMs ?? null,
    }).returning();
    return entry;
  }

  async getArticulationStats(): Promise<{ total: number; byClaude: number; byTemplate: number; byCached: number; avgLatencyMs: number }> {
    const all = await db.select({
      source: articulationLog.source,
      count: sql<number>`count(*)`,
      avgLatency: sql<number>`avg(${articulationLog.latencyMs})`,
    }).from(articulationLog).groupBy(articulationLog.source);

    let total = 0, byClaude = 0, byTemplate = 0, byCached = 0, totalLatency = 0, latencyCount = 0;
    for (const row of all) {
      const c = Number(row.count);
      total += c;
      if (row.source === 'CLAUDE_ARTICULATION') { byClaude = c; totalLatency += (Number(row.avgLatency) || 0) * c; latencyCount += c; }
      else if (row.source === 'TEMPLATE') byTemplate = c;
      else if (row.source === 'CACHED') byCached = c;
    }
    return { total, byClaude, byTemplate, byCached, avgLatencyMs: latencyCount > 0 ? Math.round(totalLatency / latencyCount) : 0 };
  }

  async getRecentArticulations(limit: number): Promise<ArticulationLog[]> {
    return await db.select().from(articulationLog)
      .orderBy(desc(articulationLog.createdAt))
      .limit(limit);
  }
}

export const storage = new DatabaseStorage();
