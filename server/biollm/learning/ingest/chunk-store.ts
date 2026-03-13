/**
 * CHUNK STORE - Cold Storage for Document Chunks
 * 
 * PURPOSE: Persist digested chunks for later retrieval/ballooning.
 * Basins store pointers (chunk IDs), not entire book payloads.
 * 
 * This implements the "Intestinal Lining" - compressed cold storage
 * that can be "ballooned" on demand without carrying the full content
 * in hot memory.
 * 
 * FEATURES:
 * - Compressed JSON files per document (gzip)
 * - SHA-256 hash per chunk for integrity
 * - Efficient retrieval by document ID or chunk index
 * - Cleanup on document deletion
 * 
 * PATCH 4: Cold Chunk Storage
 */

import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { createHash } from 'crypto';

// ============================================================================
// CONFIGURATION
// ============================================================================

const DATA_DIR = process.env.BIOLLM_DATA_DIR || './data';
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks');

// ============================================================================
// TYPES
// ============================================================================

export interface StoredChunk {
  chunkId: string;
  documentId: string;
  index: number;
  text: string;
  wordCount: number;
  startOffset: number;
  endOffset: number;
  hash: string;
  density: number;
  estimatedTopic?: string;
}

export interface ChunkStoreStats {
  totalDocuments: number;
  totalChunks: number;
  totalSizeBytes: number;
}

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Ensure the chunks directory exists
 */
export function initializeChunkStore(): void {
  if (!fs.existsSync(CHUNKS_DIR)) {
    fs.mkdirSync(CHUNKS_DIR, { recursive: true });
    console.log('[ChunkStore] Initialized cold storage at', CHUNKS_DIR);
  } else {
    console.log('[ChunkStore] Cold storage ready at', CHUNKS_DIR);
  }
}

// ============================================================================
// STORAGE OPERATIONS
// ============================================================================

/**
 * Store chunks for a document (compressed)
 */
export async function storeChunks(
  documentId: string,
  chunks: StoredChunk[]
): Promise<void> {
  const docDir = path.join(CHUNKS_DIR, documentId);
  
  if (!fs.existsSync(docDir)) {
    fs.mkdirSync(docDir, { recursive: true });
  }

  const data = JSON.stringify(chunks);
  const compressed = zlib.gzipSync(data);
  
  fs.writeFileSync(path.join(docDir, 'chunks.json.gz'), compressed);
  
  // Also store metadata
  const meta = {
    documentId,
    chunkCount: chunks.length,
    totalWords: chunks.reduce((sum, c) => sum + c.wordCount, 0),
    storedAt: Date.now(),
    compressedSize: compressed.length,
    uncompressedSize: data.length,
  };
  fs.writeFileSync(path.join(docDir, 'meta.json'), JSON.stringify(meta, null, 2));
  
  console.log(`[ChunkStore] Stored ${chunks.length} chunks for ${documentId} (${compressed.length} bytes compressed)`);
}

/**
 * Retrieve all chunks for a document
 */
export function getChunks(documentId: string): StoredChunk[] | null {
  const chunkFile = path.join(CHUNKS_DIR, documentId, 'chunks.json.gz');
  
  if (!fs.existsSync(chunkFile)) {
    return null;
  }

  try {
    const compressed = fs.readFileSync(chunkFile);
    const data = zlib.gunzipSync(compressed).toString();
    return JSON.parse(data);
  } catch (err) {
    console.error(`[ChunkStore] Failed to read chunks for ${documentId}:`, err);
    return null;
  }
}

/**
 * Get a specific chunk by index
 */
export function getChunk(documentId: string, chunkIndex: number): StoredChunk | null {
  const chunks = getChunks(documentId);
  if (!chunks) return null;
  return chunks.find(c => c.index === chunkIndex) || null;
}

/**
 * Get chunks by ID list (for basin retrieval)
 */
export function getChunksByIds(chunkIds: string[]): StoredChunk[] {
  const results: StoredChunk[] = [];
  const byDocument = new Map<string, number[]>();
  
  // Group chunk IDs by document
  for (const chunkId of chunkIds) {
    // Format: documentId_chunk_index
    const parts = chunkId.split('_chunk_');
    if (parts.length === 2) {
      const docId = parts[0];
      const index = parseInt(parts[1], 10);
      if (!byDocument.has(docId)) {
        byDocument.set(docId, []);
      }
      byDocument.get(docId)!.push(index);
    }
  }
  
  // Retrieve chunks
  for (const [docId, indices] of byDocument.entries()) {
    const chunks = getChunks(docId);
    if (chunks) {
      for (const index of indices) {
        const chunk = chunks.find(c => c.index === index);
        if (chunk) {
          results.push(chunk);
        }
      }
    }
  }
  
  return results;
}

/**
 * Delete chunks for a document
 */
export function deleteChunks(documentId: string): boolean {
  const docDir = path.join(CHUNKS_DIR, documentId);
  
  if (!fs.existsSync(docDir)) {
    return false;
  }

  try {
    fs.rmSync(docDir, { recursive: true });
    console.log(`[ChunkStore] Deleted chunks for ${documentId}`);
    return true;
  } catch (err) {
    console.error(`[ChunkStore] Failed to delete chunks for ${documentId}:`, err);
    return false;
  }
}

/**
 * Check if chunks exist for a document
 */
export function hasChunks(documentId: string): boolean {
  const chunkFile = path.join(CHUNKS_DIR, documentId, 'chunks.json.gz');
  return fs.existsSync(chunkFile);
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Compute chunk hash (SHA-256, truncated)
 */
export function computeChunkHash(text: string): string {
  return createHash('sha256').update(text).digest('hex').substring(0, 16);
}

/**
 * Get statistics about chunk storage
 */
export function getStats(): ChunkStoreStats {
  let totalDocuments = 0;
  let totalChunks = 0;
  let totalSizeBytes = 0;
  
  if (!fs.existsSync(CHUNKS_DIR)) {
    return { totalDocuments, totalChunks, totalSizeBytes };
  }
  
  const docs = fs.readdirSync(CHUNKS_DIR);
  totalDocuments = docs.length;
  
  for (const docId of docs) {
    const metaFile = path.join(CHUNKS_DIR, docId, 'meta.json');
    if (fs.existsSync(metaFile)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8'));
        totalChunks += meta.chunkCount || 0;
        totalSizeBytes += meta.compressedSize || 0;
      } catch {
        // Skip invalid entries
      }
    }
  }
  
  return { totalDocuments, totalChunks, totalSizeBytes };
}

/**
 * List all document IDs with stored chunks
 */
export function listDocuments(): string[] {
  if (!fs.existsSync(CHUNKS_DIR)) {
    return [];
  }
  return fs.readdirSync(CHUNKS_DIR).filter(name => {
    const chunkFile = path.join(CHUNKS_DIR, name, 'chunks.json.gz');
    return fs.existsSync(chunkFile);
  });
}

// ============================================================================
// EXPORT
// ============================================================================

export const chunkStore = {
  initialize: initializeChunkStore,
  store: storeChunks,
  get: getChunks,
  getOne: getChunk,
  getByIds: getChunksByIds,
  delete: deleteChunks,
  has: hasChunks,
  hash: computeChunkHash,
  stats: getStats,
  list: listDocuments,
};

export default chunkStore;
