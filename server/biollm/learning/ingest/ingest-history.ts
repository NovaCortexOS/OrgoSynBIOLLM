/**
 * INGEST HISTORY - Persistence Layer for Knowledge Library
 * 
 * PURPOSE: Persist and query all ingested documents for user review.
 * This is like Claude's conversation history, but for ingested knowledge.
 * 
 * FEATURES:
 * - Persist ingestion records with full metadata
 * - SHA-256 hash chain for audit trail (from Nova Library temporal.ts)
 * - Search by title, content, date
 * - Soft delete with audit preservation
 * - Statistics aggregation
 * 
 * CONSTITUTIONAL COMPLIANCE:
 * - I-14: All ingestions logged (hash-chained)
 * - I-15: All ingested content reviewable by user
 */

import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// TYPES
// ============================================================================

export interface IngestHistoryEntry {
  documentId: string;
  title: string;
  sourceType: 'PDF' | 'TEXT' | 'URL' | 'EPUB';
  
  // Timestamps
  ingestedAt: number;
  completedAt: number;
  
  // Metrics
  wordCount: number;
  chunkCount: number;
  basinsCreated: number;
  basinsMerged: number;
  atpCost: number;
  processingTimeMs: number;
  
  // Links
  basinIds: string[];
  
  // Provenance (from Nova Library temporal.ts pattern)
  docHash: string;
  chainHash: string;
  prevChainHash: string | null;
  chainIndex: number;
  
  // Status
  status: 'COMPLETE' | 'FAILED' | 'PARTIAL';
  deleted: boolean;
  deletedAt?: number;
  
  // Metadata
  metadata?: {
    author?: string;
    pageCount?: number;
    chapters?: string[];
    sourceUrl?: string;
    fileSize?: number;
    mimeType?: string;
  };
}

export interface IngestChainEntry {
  hash: string;
  prevHash: string | null;
  index: number;
  timestamp: number;
  documentId: string;
  action: 'INGEST' | 'DELETE';
  summary: string;
}

export interface IngestStats {
  totalDocuments: number;
  totalChunks: number;
  totalBasins: number;
  totalAtpSpent: number;
  documentsByType: Record<string, number>;
  documentsByStatus: Record<string, number>;
  oldestIngestion: number | null;
  newestIngestion: number | null;
}

export interface SearchOptions {
  query?: string;
  sourceType?: string;
  status?: string;
  startDate?: number;
  endDate?: number;
  includeDeleted?: boolean;
  limit?: number;
  offset?: number;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DATA_DIR = process.env.BIOLLM_DATA_DIR || './data';
const HISTORY_FILE = path.join(DATA_DIR, 'ingest-history.json');
const CHAIN_FILE = path.join(DATA_DIR, 'ingest-chain.json');

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

// ============================================================================
// STATE
// ============================================================================

let historyEntries: Map<string, IngestHistoryEntry> = new Map();
let chainEntries: IngestChainEntry[] = [];
let chainHead: string = GENESIS_HASH;

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Initialize the history system, loading from disk if available
 */
export function initializeIngestHistory(): void {
  // Ensure data directory exists
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Load history
  if (fs.existsSync(HISTORY_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
      historyEntries = new Map(Object.entries(data.entries || {}));
      console.log(`[IngestHistory] Loaded ${historyEntries.size} entries`);
    } catch (err) {
      console.error('[IngestHistory] Failed to load history:', err);
      historyEntries = new Map();
    }
  }

  // Load chain
  if (fs.existsSync(CHAIN_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(CHAIN_FILE, 'utf-8'));
      chainEntries = data.entries || [];
      chainHead = data.head || GENESIS_HASH;
      console.log(`[IngestHistory] Loaded chain with ${chainEntries.length} entries`);
    } catch (err) {
      console.error('[IngestHistory] Failed to load chain:', err);
      chainEntries = [];
      chainHead = GENESIS_HASH;
    }
  }

  // Verify chain integrity on load
  const integrity = verifyChainIntegrity();
  if (!integrity.valid) {
    console.error(`[IngestHistory] Chain integrity violation at index ${integrity.brokenAt}`);
  } else {
    console.log('[IngestHistory] Chain integrity verified ✓');
  }
}

// ============================================================================
// PERSISTENCE
// ============================================================================

function saveHistory(): void {
  const data = {
    entries: Object.fromEntries(historyEntries),
    savedAt: Date.now(),
  };
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(data, null, 2));
}

function saveChain(): void {
  const data = {
    entries: chainEntries,
    head: chainHead,
    savedAt: Date.now(),
  };
  fs.writeFileSync(CHAIN_FILE, JSON.stringify(data, null, 2));
}

// ============================================================================
// HASH CHAIN (from Nova Library temporal.ts)
// ============================================================================

function computeHash(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

function computeChainHash(entry: Omit<IngestChainEntry, 'hash'>): string {
  const canonical = JSON.stringify({
    prevHash: entry.prevHash,
    index: entry.index,
    timestamp: entry.timestamp,
    documentId: entry.documentId,
    action: entry.action,
    summary: entry.summary,
  });
  return computeHash(canonical);
}

function appendToChain(documentId: string, action: 'INGEST' | 'DELETE', summary: string): string {
  const entry: Omit<IngestChainEntry, 'hash'> = {
    prevHash: chainHead,
    index: chainEntries.length,
    timestamp: Date.now(),
    documentId,
    action,
    summary,
  };

  const hash = computeChainHash(entry);
  const fullEntry: IngestChainEntry = { ...entry, hash };

  chainEntries.push(fullEntry);
  chainHead = hash;
  saveChain();

  return hash;
}

/**
 * Verify the integrity of the hash chain
 */
export function verifyChainIntegrity(): { valid: boolean; brokenAt?: number } {
  if (chainEntries.length === 0) {
    return { valid: true };
  }

  for (let i = 0; i < chainEntries.length; i++) {
    const entry = chainEntries[i];
    
    // Verify prevHash link
    if (i === 0) {
      if (entry.prevHash !== GENESIS_HASH) {
        return { valid: false, brokenAt: i };
      }
    } else {
      if (entry.prevHash !== chainEntries[i - 1].hash) {
        return { valid: false, brokenAt: i };
      }
    }

    // Verify hash computation
    const { hash, ...rest } = entry;
    const computedHash = computeChainHash(rest);
    if (computedHash !== hash) {
      return { valid: false, brokenAt: i };
    }
  }

  return { valid: true };
}

// ============================================================================
// CRUD OPERATIONS
// ============================================================================

/**
 * Record a completed ingestion
 */
export function recordIngestion(
  documentId: string,
  title: string,
  sourceType: 'PDF' | 'TEXT' | 'URL' | 'EPUB',
  result: {
    wordCount: number;
    chunkCount: number;
    basinsCreated: number;
    basinsMerged: number;
    atpCost: number;
    processingTimeMs: number;
    basinIds: string[];
    status: 'COMPLETE' | 'FAILED' | 'PARTIAL';
  },
  metadata?: IngestHistoryEntry['metadata'],
  text?: string
): IngestHistoryEntry {
  const now = Date.now();
  
  // Compute document hash
  const docHash = text ? computeHash(text) : computeHash(documentId + now);
  
  // Append to chain
  const chainHash = appendToChain(
    documentId,
    'INGEST',
    `Ingested "${title}" (${sourceType}): ${result.basinsCreated} basins created`
  );

  const entry: IngestHistoryEntry = {
    documentId,
    title,
    sourceType,
    ingestedAt: now,
    completedAt: now,
    wordCount: result.wordCount,
    chunkCount: result.chunkCount,
    basinsCreated: result.basinsCreated,
    basinsMerged: result.basinsMerged,
    atpCost: result.atpCost,
    processingTimeMs: result.processingTimeMs,
    basinIds: result.basinIds,
    docHash,
    chainHash,
    prevChainHash: chainEntries.length > 1 ? chainEntries[chainEntries.length - 2].hash : GENESIS_HASH,
    chainIndex: chainEntries.length - 1,
    status: result.status,
    deleted: false,
    metadata,
  };

  historyEntries.set(documentId, entry);
  saveHistory();

  console.log(`[IngestHistory] Recorded: ${title} (${documentId})`);
  return entry;
}

/**
 * Get a single entry by ID
 */
export function getEntry(documentId: string): IngestHistoryEntry | null {
  return historyEntries.get(documentId) || null;
}

/**
 * Get all entries (with optional filters)
 */
export function getEntries(options: SearchOptions = {}): IngestHistoryEntry[] {
  let results = Array.from(historyEntries.values());

  // Filter deleted
  if (!options.includeDeleted) {
    results = results.filter(e => !e.deleted);
  }

  // Filter by source type
  if (options.sourceType) {
    results = results.filter(e => e.sourceType === options.sourceType);
  }

  // Filter by status
  if (options.status) {
    results = results.filter(e => e.status === options.status);
  }

  // Filter by date range
  if (options.startDate) {
    results = results.filter(e => e.ingestedAt >= options.startDate!);
  }
  if (options.endDate) {
    results = results.filter(e => e.ingestedAt <= options.endDate!);
  }

  // Search query
  if (options.query) {
    const query = options.query.toLowerCase();
    results = results.filter(e =>
      e.title.toLowerCase().includes(query) ||
      e.sourceType.toLowerCase().includes(query) ||
      e.metadata?.author?.toLowerCase().includes(query)
    );
  }

  // Sort by date (newest first)
  results.sort((a, b) => b.ingestedAt - a.ingestedAt);

  // Pagination
  if (options.offset) {
    results = results.slice(options.offset);
  }
  if (options.limit) {
    results = results.slice(0, options.limit);
  }

  return results;
}

/**
 * Soft delete an entry (preserves audit trail)
 */
export function deleteEntry(documentId: string): boolean {
  const entry = historyEntries.get(documentId);
  if (!entry) return false;

  // Soft delete
  entry.deleted = true;
  entry.deletedAt = Date.now();

  // Record in chain
  appendToChain(
    documentId,
    'DELETE',
    `Deleted "${entry.title}" (${entry.basinsCreated} basins orphaned)`
  );

  saveHistory();
  console.log(`[IngestHistory] Deleted: ${entry.title} (${documentId})`);
  return true;
}

/**
 * Get aggregated statistics
 */
export function getStats(): IngestStats {
  const entries = Array.from(historyEntries.values()).filter(e => !e.deleted);

  const documentsByType: Record<string, number> = {};
  const documentsByStatus: Record<string, number> = {};
  let totalChunks = 0;
  let totalBasins = 0;
  let totalAtpSpent = 0;
  let oldestIngestion: number | null = null;
  let newestIngestion: number | null = null;

  for (const entry of entries) {
    // By type
    documentsByType[entry.sourceType] = (documentsByType[entry.sourceType] || 0) + 1;
    
    // By status
    documentsByStatus[entry.status] = (documentsByStatus[entry.status] || 0) + 1;
    
    // Totals
    totalChunks += entry.chunkCount;
    totalBasins += entry.basinsCreated + entry.basinsMerged;
    totalAtpSpent += entry.atpCost;
    
    // Date range
    if (oldestIngestion === null || entry.ingestedAt < oldestIngestion) {
      oldestIngestion = entry.ingestedAt;
    }
    if (newestIngestion === null || entry.ingestedAt > newestIngestion) {
      newestIngestion = entry.ingestedAt;
    }
  }

  return {
    totalDocuments: entries.length,
    totalChunks,
    totalBasins,
    totalAtpSpent,
    documentsByType,
    documentsByStatus,
    oldestIngestion,
    newestIngestion,
  };
}

// ============================================================================
// CHAIN QUERIES
// ============================================================================

/**
 * Get the current chain head hash
 */
export function getChainHead(): string {
  return chainHead;
}

/**
 * Get chain length
 */
export function getChainLength(): number {
  return chainEntries.length;
}

/**
 * Get chain entry by hash
 */
export function getChainEntry(hash: string): IngestChainEntry | null {
  return chainEntries.find(e => e.hash === hash) || null;
}

/**
 * Get recent chain entries
 */
export function getRecentChainEntries(limit: number = 10): IngestChainEntry[] {
  return chainEntries.slice(-limit).reverse();
}

// ============================================================================
// EXPORT FOR ROUTE HANDLERS
// ============================================================================

export const ingestHistory = {
  initialize: initializeIngestHistory,
  record: recordIngestion,
  get: getEntry,
  list: getEntries,
  delete: deleteEntry,
  stats: getStats,
  chain: {
    head: getChainHead,
    length: getChainLength,
    entry: getChainEntry,
    recent: getRecentChainEntries,
    verify: verifyChainIntegrity,
  },
};

export default ingestHistory;
