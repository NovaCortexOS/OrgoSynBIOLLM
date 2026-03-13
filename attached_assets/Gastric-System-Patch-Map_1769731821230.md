# Gastric System — Patch Map for Full Fidelity
## Cursor Claude Execution Directive

**Date**: January 29, 2026  
**Status**: 4 gaps identified, patch instructions below

---

## Gap Analysis Summary

| Gap | Severity | Description |
|-----|----------|-------------|
| GAP-A | P0 | Digestion completion doesn't write to history |
| GAP-B | P0 | History endpoints missing from routes |
| GAP-C | P1 | PDF analyze uses placeholder, not real parsing |
| GAP-D | P2 | Cold chunk storage not implemented |

---

## PATCH 1: Wire Digestion → History Persistence (GAP-A)

### Problem
`gastric-broth.ts` emits `digestComplete` event but never calls `ingestHistory.record()`. The audit chain exists but is never written to.

### Fix Location
`gastric-broth.ts` — in the `digestDocument()` method, after emitting `digestComplete`

### Patch Code

```typescript
// At the top of gastric-broth.ts, add import:
import { ingestHistory } from './ingest-history';

// In digestDocument(), after the try block's success path (around line 290-300),
// BEFORE returning the result, add:

// Persist to history with hash chain
try {
  ingestHistory.record(
    documentId,
    title,
    sourceType,
    {
      wordCount: analysis.wordCount,
      chunkCount: chunks.length,
      basinsCreated: progress.basinsCreated,
      basinsMerged: progress.basinsMerged,
      atpCost: progress.atpConsumed,
      processingTimeMs: Date.now() - startTime,
      basinIds: [], // TODO: collect basin IDs during absorption
      status: 'COMPLETE',
    },
    metadata,
    text // For docHash computation
  );
  console.log(`[Gastric] Persisted to history: ${documentId}`);
} catch (historyErr) {
  console.error(`[Gastric] Failed to persist history:`, historyErr);
  // Don't fail the digestion if history fails
}
```

### Also add failure case

```typescript
// In the catch block of digestDocument() (around line 330-340), add:

try {
  ingestHistory.record(
    documentId,
    title,
    sourceType,
    {
      wordCount: 0,
      chunkCount: 0,
      basinsCreated: 0,
      basinsMerged: 0,
      atpCost: progress.atpConsumed,
      processingTimeMs: Date.now() - startTime,
      basinIds: [],
      status: 'FAILED',
    },
    metadata
  );
} catch (historyErr) {
  console.error(`[Gastric] Failed to persist failure to history:`, historyErr);
}
```

### Also: Initialize history on module load

```typescript
// At the bottom of gastric-broth.ts, after the singleton export:
import { ingestHistory } from './ingest-history';

// Initialize history system
ingestHistory.initialize();
```

---

## PATCH 2: Add History Endpoints to Routes (GAP-B)

### Problem
`IngestHistoryPanel.tsx` calls endpoints that don't exist:
- `GET /api/ingest/history`
- `GET /api/ingest/history/:id`
- `DELETE /api/ingest/history/:id`

### Fix Location
`ingest-routes.ts` — add new route handlers and register them

### Patch Code — New Handlers

```typescript
// Add these imports at top of ingest-routes.ts:
import { ingestHistory } from './ingest-history';

// ============================================================================
// HISTORY HANDLERS
// ============================================================================

/**
 * GET /api/ingest/history
 * List all ingested documents
 */
export function handleGetHistory(req: Request, res: Response): void {
  const { 
    query, 
    sourceType, 
    status, 
    includeDeleted,
    limit = '50',
    offset = '0'
  } = req.query;

  const entries = ingestHistory.list({
    query: query as string,
    sourceType: sourceType as string,
    status: status as string,
    includeDeleted: includeDeleted === 'true',
    limit: parseInt(limit as string, 10),
    offset: parseInt(offset as string, 10),
  });

  const stats = ingestHistory.stats();

  res.json({
    success: true,
    entries,
    stats,
    total: entries.length,
  });
}

/**
 * GET /api/ingest/history/:id
 * Get detail for one document
 */
export function handleGetHistoryDetail(req: Request, res: Response): void {
  const { id } = req.params;
  const entry = ingestHistory.get(id);

  if (!entry) {
    res.status(404).json({
      success: false,
      error: 'Document not found',
    });
    return;
  }

  res.json({
    success: true,
    entry,
  });
}

/**
 * DELETE /api/ingest/history/:id
 * Soft-delete a document (preserves audit trail)
 */
export function handleDeleteHistory(req: Request, res: Response): void {
  const { id } = req.params;
  const deleted = ingestHistory.delete(id);

  res.json({
    success: deleted,
    message: deleted 
      ? 'Document marked as deleted (audit trail preserved)' 
      : 'Document not found',
  });
}

/**
 * GET /api/ingest/history/stats
 * Get aggregate statistics
 */
export function handleGetHistoryStats(_req: Request, res: Response): void {
  const stats = ingestHistory.stats();

  res.json({
    success: true,
    stats,
  });
}

/**
 * GET /api/ingest/chain/verify
 * Verify hash chain integrity
 */
export function handleVerifyChain(_req: Request, res: Response): void {
  const result = ingestHistory.chain.verify();

  res.json({
    success: true,
    chainValid: result.valid,
    chainLength: ingestHistory.chain.length(),
    chainHead: ingestHistory.chain.head(),
    brokenAt: result.brokenAt,
  });
}

/**
 * GET /api/ingest/chain/recent
 * Get recent chain entries
 */
export function handleGetRecentChain(req: Request, res: Response): void {
  const limit = parseInt(req.query.limit as string || '10', 10);
  const entries = ingestHistory.chain.recent(limit);

  res.json({
    success: true,
    entries,
  });
}
```

### Patch Code — Route Registration

```typescript
// In registerIngestRoutes(), add these routes:

export function registerIngestRoutes(
  router: Router,
  upload?: { single: (field: string) => any }
): void {
  // ... existing routes ...

  // History endpoints
  router.get('/ingest/history', handleGetHistory);
  router.get('/ingest/history/stats', handleGetHistoryStats);
  router.get('/ingest/history/:id', handleGetHistoryDetail);
  router.delete('/ingest/history/:id', handleDeleteHistory);

  // Chain verification endpoints
  router.get('/ingest/chain/verify', handleVerifyChain);
  router.get('/ingest/chain/recent', handleGetRecentChain);

  console.log('[Ingest] History routes registered:');
  console.log('[Ingest]   GET  /api/ingest/history');
  console.log('[Ingest]   GET  /api/ingest/history/stats');
  console.log('[Ingest]   GET  /api/ingest/history/:id');
  console.log('[Ingest]   DELETE /api/ingest/history/:id');
  console.log('[Ingest]   GET  /api/ingest/chain/verify');
  console.log('[Ingest]   GET  /api/ingest/chain/recent');
}
```

---

## PATCH 3: Make PDF Analysis Real (GAP-C)

### Problem
`FeedPanel.tsx` uses file size estimation (`'x'.repeat(estimatedWords)`) instead of actual PDF text extraction. This makes ATP consent meaningless.

### Fix: Add analyze-pdf endpoint that parses actual PDF

### Patch Location
`ingest-routes.ts` — add new handler

### Patch Code

```typescript
/**
 * POST /api/ingest/analyze-pdf
 * Analyze actual PDF content before digestion
 * Expects multipart/form-data with 'file' field
 */
export async function handleAnalyzePdf(req: Request, res: Response): Promise<void> {
  const parser = await loadPdfParser();
  
  if (!parser) {
    res.status(501).json({
      success: false,
      error: 'PDF parsing not available. Install pdf-parse.',
    });
    return;
  }

  const file = (req as any).file;
  
  if (!file) {
    res.status(400).json({
      success: false,
      error: 'No file uploaded.',
    });
    return;
  }

  const title = req.body.title || file.originalname || 'Untitled';

  try {
    // Parse actual PDF
    const pdfData = await parser(file.buffer);
    const text = pdfData.text;

    if (!text || text.length < 100) {
      res.status(400).json({
        success: false,
        error: 'PDF appears to be empty or unreadable (possibly scanned).',
        isScanned: true,
      });
      return;
    }

    // Use real text for analysis
    const analysis = knowledgeDigester.analyzeDocument(text, title);

    res.json({
      success: true,
      title,
      pageCount: pdfData.numpages,
      wordCount: analysis.wordCount,
      estimatedChunks: analysis.estimatedChunks,
      estimatedAtpCost: analysis.estimatedAtpCost,
      estimatedTimeSeconds: Math.ceil(analysis.estimatedTimeMs / 1000),
      canAfford: analysis.canAfford,
      currentAtp: analysis.currentAtp,
      textPreview: text.substring(0, 500) + '...', // Preview for user
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      error: `PDF parsing failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
    });
  }
}
```

### Route Registration

```typescript
// In registerIngestRoutes(), add:
if (upload) {
  router.post('/ingest/analyze-pdf', upload.single('file'), handleAnalyzePdf);
  console.log('[Ingest]   POST /api/ingest/analyze-pdf');
}
```

### FeedPanel.tsx Fix

```typescript
// In FeedPanel.tsx, replace analyzeFile() with:

const analyzeFile = async (file: File) => {
  setIsAnalyzing(true);
  setError(null);

  try {
    // Use actual PDF analysis endpoint
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', titleInput || file.name);

    const response = await fetch(`${apiBase}/ingest/analyze-pdf`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();
    
    if (data.success) {
      setAnalysis({
        wordCount: data.wordCount,
        estimatedChunks: data.estimatedChunks,
        estimatedAtpCost: data.estimatedAtpCost,
        estimatedTimeSeconds: data.estimatedTimeSeconds,
        canAfford: data.canAfford,
        currentAtp: data.currentAtp,
      });
    } else {
      if (data.isScanned) {
        setError('This PDF appears to be scanned images. OCR is not yet supported.');
      } else {
        setError(data.error || 'Analysis failed');
      }
    }
  } catch (err) {
    setError('Failed to analyze document');
  } finally {
    setIsAnalyzing(false);
  }
};
```

---

## PATCH 4: Cold Chunk Storage (GAP-D) — Optional but Recommended

### Problem
Chunks exist only transiently during digestion. They're not persisted for later retrieval or "ballooning."

### Fix: Add chunk persistence during digestion

### Patch Location
`gastric-broth.ts` — in the chunk processing loop

### Patch Code — Chunk Store Module

Create new file: `chunk-store.ts`

```typescript
/**
 * CHUNK STORE - Cold Storage for Document Chunks
 * 
 * Stores digested chunks for later retrieval/ballooning.
 * Compressed JSON files per document.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { createHash } from 'crypto';

const DATA_DIR = process.env.BIOLLM_DATA_DIR || './data';
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks');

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

/**
 * Store chunks for a document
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
  console.log(`[ChunkStore] Stored ${chunks.length} chunks for ${documentId}`);
}

/**
 * Retrieve chunks for a document
 */
export function getChunks(documentId: string): StoredChunk[] | null {
  const chunkFile = path.join(CHUNKS_DIR, documentId, 'chunks.json.gz');
  
  if (!fs.existsSync(chunkFile)) {
    return null;
  }

  const compressed = fs.readFileSync(chunkFile);
  const data = zlib.gunzipSync(compressed).toString();
  return JSON.parse(data);
}

/**
 * Get a specific chunk
 */
export function getChunk(documentId: string, chunkIndex: number): StoredChunk | null {
  const chunks = getChunks(documentId);
  if (!chunks) return null;
  return chunks.find(c => c.index === chunkIndex) || null;
}

/**
 * Delete chunks for a document
 */
export function deleteChunks(documentId: string): boolean {
  const docDir = path.join(CHUNKS_DIR, documentId);
  
  if (!fs.existsSync(docDir)) {
    return false;
  }

  fs.rmSync(docDir, { recursive: true });
  return true;
}

/**
 * Compute chunk hash
 */
export function computeChunkHash(text: string): string {
  return createHash('sha256').update(text).digest('hex').substring(0, 16);
}

export const chunkStore = {
  store: storeChunks,
  get: getChunks,
  getOne: getChunk,
  delete: deleteChunks,
  hash: computeChunkHash,
};

export default chunkStore;
```

### Wire into gastric-broth.ts

```typescript
// In gastric-broth.ts, add import:
import { chunkStore, computeChunkHash, type StoredChunk } from './chunk-store';

// After all chunks are processed (before returning result), add:

// Persist chunks to cold storage
const storedChunks: StoredChunk[] = chunks.map((chunk, i) => ({
  chunkId: `${documentId}_chunk_${i}`,
  documentId,
  index: chunk.index,
  text: chunk.text,
  wordCount: chunk.text.split(/\s+/).length,
  startOffset: chunk.startWord,
  endOffset: chunk.endWord,
  hash: computeChunkHash(chunk.text),
  density: chunk.density,
  estimatedTopic: chunk.estimatedTopic,
}));

try {
  await chunkStore.store(documentId, storedChunks);
} catch (err) {
  console.error(`[Gastric] Failed to store chunks:`, err);
}
```

---

## PATCH 5: Vectorizer Wiring (Dependency Injection)

### Problem
`gastric-broth.ts` uses a hash-based fallback for embeddings. Real vectorization not wired.

### Fix: Create wiring module

Create new file: `gastric-wiring.ts`

```typescript
/**
 * GASTRIC WIRING - Dependency Injection for Digestion System
 * 
 * Wires the gastric system to real ATP, basin, and embedding services.
 */

import { knowledgeDigester } from './gastric-broth';
import { ingestHistory } from './ingest-history';

// Import your real services here
// import { atpLedger } from '../metabolic/atp-ledger';
// import { basinManager } from '../organism/basin-manager';
// import { embedder } from '../cortex/embedder';

export async function initializeGastricSystem(): Promise<void> {
  console.log('[Gastric] Initializing digestive system...');

  // 1. Initialize history persistence
  ingestHistory.initialize();

  // 2. Wire ATP Ledger
  // If you have a real ATP ledger, wire it here:
  // knowledgeDigester.setAtpLedger({
  //   current: atpLedger.getCurrent(),
  //   canAfford: (cost) => atpLedger.checkBalance(cost),
  //   consume: (amount, reason) => atpLedger.burn(amount, reason),
  // });

  // For now, use mock ATP with realistic limits:
  const mockAtp = createMockAtpWithPersistence(10000);
  knowledgeDigester.setAtpLedger(mockAtp);

  // 3. Wire Basin Manager
  // If you have a real basin manager, wire it here:
  // knowledgeDigester.setBasinManager({
  //   createBasin: basinManager.create,
  //   findNearestBasin: basinManager.findNearest,
  //   mergeIntoBasin: basinManager.merge,
  // });

  // 4. Wire Vectorizer (optional - uses hash fallback if not set)
  // knowledgeDigester.setVectorizer({
  //   embed: async (text) => embedder.vectorize(text),
  // });

  console.log('[Gastric] Digestive system online. Predator mode ready.');
}

// Mock ATP with basic persistence
function createMockAtpWithPersistence(initial: number) {
  let current = initial;
  
  return {
    get current() { return current; },
    canAfford: (cost: number) => current >= cost,
    consume: (amount: number, reason: string) => {
      current -= amount;
      console.log(`[ATP] Consumed ${amount} for ${reason}. Remaining: ${current}`);
    },
    add: (amount: number) => {
      current += amount;
      console.log(`[ATP] Regenerated ${amount}. Current: ${current}`);
    },
  };
}
```

### Call from server boot

```typescript
// In server/index.ts or your main entry point, add:
import { initializeGastricSystem } from './biollm/learning/ingest/gastric-wiring';

// During server initialization:
await initializeGastricSystem();
```

---

## Implementation Order

```
1. Create file structure
   mkdir -p server/biollm/learning/ingest/
   mkdir -p data/chunks/

2. Place files
   - gastric-broth.ts
   - ingest-routes.ts  
   - ingest-history.ts
   - chunk-store.ts (new)
   - gastric-wiring.ts (new)

3. Apply PATCH 1 (digestion → history wiring)

4. Apply PATCH 2 (history endpoints)

5. Apply PATCH 3 (real PDF analysis)

6. Apply PATCH 4 (chunk storage) — optional

7. Apply PATCH 5 (wiring module)

8. Wire routes in server
   import { registerIngestRoutes } from './biollm/learning/ingest/ingest-routes';
   import multer from 'multer';
   const upload = multer({ storage: multer.memoryStorage() });
   registerIngestRoutes(app, upload);

9. Initialize on boot
   import { initializeGastricSystem } from './biollm/learning/ingest/gastric-wiring';
   await initializeGastricSystem();

10. Test
    - Upload PDF → verify real analysis
    - Complete digestion → verify history entry
    - GET /api/ingest/history → verify list
    - GET /api/ingest/chain/verify → verify chain integrity
```

---

## Verification Commands

```bash
# After implementation, run these:

# 1. Check routes are registered
curl -s http://localhost:5000/api/ingest/history | jq .

# 2. Check chain integrity
curl -s http://localhost:5000/api/ingest/chain/verify | jq .

# 3. Upload and analyze a PDF
curl -X POST http://localhost:5000/api/ingest/analyze-pdf \
  -F "file=@test.pdf" \
  -F "title=Test Document" | jq .

# 4. Check history after digestion
curl -s http://localhost:5000/api/ingest/history | jq '.entries[0]'

# 5. Verify hash chain grew
curl -s http://localhost:5000/api/ingest/chain/recent | jq '.entries[0]'
```

---

## Summary

| Patch | Gap | Priority | Estimated Effort |
|-------|-----|----------|------------------|
| PATCH 1 | Digestion → History | P0 | 15 min |
| PATCH 2 | History Endpoints | P0 | 20 min |
| PATCH 3 | Real PDF Analysis | P1 | 15 min |
| PATCH 4 | Chunk Cold Storage | P2 | 30 min |
| PATCH 5 | Wiring Module | P1 | 15 min |

**Total estimated time: ~1.5 hours**

After these patches, the gastric system will have:
- ✅ Real PDF analysis with actual ATP cost
- ✅ SHA-256 hash-chained audit trail
- ✅ Persistent history queryable by UI
- ✅ Cold chunk storage for later retrieval
- ✅ Constitutional compliance (I-14, I-15)

The organism will be a true predator.
