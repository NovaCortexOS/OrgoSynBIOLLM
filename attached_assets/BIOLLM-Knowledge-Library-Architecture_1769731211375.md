# BIOLLM Knowledge Library — Complete Architecture
## Gastric Digestion + Nova Library Integration + User Review UI

**Date**: January 29, 2026  
**Status**: Design Complete — Ready for Implementation

---

## Executive Summary

BIOLLM evolves from **filter feeder** to **predator**:

| Current State | Target State |
|---------------|--------------|
| Wikipedia snippets | Entire books/PDFs |
| Shallow, single-concept basins | Dense, multi-chapter basin clusters |
| No ingestion audit trail | Full provenance + user review |
| Instant absorption | Progressive digestion with felt effort |

**Three integrated systems:**
1. **Gastric System** — Metabolic document processing
2. **Nova Library Organs** — Security gate, hash chains, provenance
3. **Knowledge Review UI** — User-accessible ingestion history

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      KNOWLEDGE LIBRARY SYSTEM                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────┐   ┌────────────────┐   ┌────────────────┐               │
│  │     MOUTH      │   │    STOMACH     │   │   INTESTINE    │               │
│  │  (FeedPanel)   │──►│ (GastricBroth) │──►│  (Absorption)  │               │
│  │                │   │                │   │                │               │
│  │  • Drag/Drop   │   │  • pdf-parse   │   │  • Vectorize   │               │
│  │  • ATP Consent │   │  • Chunking    │   │  • Basin merge │               │
│  │  • Analysis    │   │  • DMN stream  │   │  • Provenance  │               │
│  └────────────────┘   └────────────────┘   └────────────────┘               │
│          │                    │                    │                         │
│          │                    │                    │                         │
│          ▼                    ▼                    ▼                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    NOVA LIBRARY ORGANS                               │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │   │
│  │  │ Access Gate  │  │ Ingest Chain │  │  Provenance  │               │   │
│  │  │ (auth/rate)  │  │ (SHA-256)    │  │  (audit)     │               │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│          │                    │                    │                         │
│          ▼                    ▼                    ▼                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    PERSISTENCE LAYER                                 │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │   │
│  │  │ Document     │  │  Ingest      │  │    Basin     │               │   │
│  │  │ Store (cold) │  │  History     │  │   Registry   │               │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│          │                    │                    │                         │
│          ▼                    ▼                    ▼                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    USER REVIEW UI                                    │   │
│  │  ┌──────────────────────────────────────────────────────────────┐   │   │
│  │  │  📚 Knowledge Library                    [Search...]          │   │   │
│  │  │  ─────────────────────────────────────────────────────────── │   │   │
│  │  │  📖 Principia Mathematica         Jan 29 • 1,500 ATP • 847   │   │   │
│  │  │  📄 Feynman Lectures Vol 1        Jan 28 • 2,300 ATP • 1,042 │   │   │
│  │  │  📝 Research Notes                Jan 27 • 45 ATP • 12       │   │   │
│  │  └──────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Nova Library Organ Transplant

### What to Harvest

| Nova Library Component | BIOLLM Adaptation | Purpose |
|------------------------|-------------------|---------|
| `temporal.ts` | `ingest-chain.ts` | SHA-256 hash chain for ingestion audit |
| `accessGate.ts` | `ingest-gate.ts` | Token auth + rate limiting for `/api/ingest/*` |
| `schema.ts` patterns | `ingest-schema.ts` | Zod schemas for type safety |
| `epistemic.ts` | `confidence.ts` | Quality scoring for ingested content |

### What NOT to Port

- Full page stack (dashboard/library/oracle/health)
- Category system (MARKET/NEWS/etc.) — use document-centric taxonomy
- In-memory storage — need persistent store
- DSMetaN mesh integration — not needed for internal library

### Constitutional Invariants (Adapted)

| ID | Name | Description | Status |
|----|------|-------------|--------|
| I-12 | Epistemic Gateway | All external knowledge flows through Librarian | ENFORCED |
| I-13 | Knowledge Provenance | All entries have source, confidence, timestamp | ENFORCED |
| I-14 | Audit Trail | All ingestions logged in hash chain | ENFORCED |
| I-15 | User Review | All ingested content reviewable by user | ENFORCED |

---

## 3. Data Models

### 3.1 IngestJob (Runtime)

```typescript
interface IngestJob {
  documentId: string;           // "pdf_1706580000_abc123"
  title: string;                // "Principia Mathematica"
  sourceType: 'PDF' | 'TEXT' | 'URL' | 'EPUB';
  status: 'ANALYZING' | 'MASTICATING' | 'DIGESTING' | 'ABSORBING' | 'COMPLETE' | 'FAILED';
  
  // Progress
  totalChunks: number;
  processedChunks: number;
  atpConsumed: number;
  atpRemaining: number;
  
  // Results
  basinsCreated: number;
  basinsMerged: number;
  basinIds: string[];           // Links to created basins
  
  // Timing
  startTime: number;
  estimatedTimeRemaining: number;
  
  // Metadata
  metadata?: {
    author?: string;
    pageCount?: number;
    chapters?: string[];
    sourceUrl?: string;
  };
}
```

### 3.2 IngestHistoryEntry (Persisted)

```typescript
interface IngestHistoryEntry {
  documentId: string;
  title: string;
  sourceType: 'PDF' | 'TEXT' | 'URL' | 'EPUB';
  
  // Timestamps
  ingestedAt: number;           // Unix timestamp
  completedAt: number;
  
  // Metrics
  wordCount: number;
  chunkCount: number;
  basinsCreated: number;
  basinsMerged: number;
  atpCost: number;
  processingTimeMs: number;
  
  // Links
  basinIds: string[];           // All basins created/merged from this doc
  
  // Provenance
  docHash: string;              // SHA-256 of original content
  chainHash: string;            // Position in ingest chain
  
  // Status
  status: 'COMPLETE' | 'FAILED' | 'PARTIAL';
  deleted: boolean;             // Soft delete for audit trail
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
```

### 3.3 DocumentChunk (Cold Storage)

```typescript
interface DocumentChunk {
  chunkId: string;              // "chunk_abc123_042"
  documentId: string;           // Parent document
  index: number;                // Position in document
  
  // Content
  text: string;                 // Raw chunk text (compressed in storage)
  wordCount: number;
  
  // Location
  startOffset: number;          // Character offset in original
  endOffset: number;
  pageRange?: [number, number]; // For PDFs
  
  // Analysis
  density: number;              // Concept density 0-1
  estimatedTopic?: string;
  
  // Provenance
  hash: string;                 // SHA-256 of chunk content
}
```

### 3.4 BasinProvenanceLink

```typescript
interface BasinProvenanceLink {
  basinId: string;
  documentId: string;
  chunkIds: string[];           // Which chunks contributed
  operation: 'CREATED' | 'MERGED';
  timestamp: number;
  massContribution: number;     // How much mass this doc added
}
```

---

## 4. API Endpoints

### 4.1 Ingestion Endpoints (from gastric-broth)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/ingest/analyze` | POST | Pre-digestion analysis (ATP cost) |
| `/api/ingest/pdf` | POST | Upload and digest PDF |
| `/api/ingest/text` | POST | Digest raw text |
| `/api/ingest/progress/:id` | GET | Get digestion progress |
| `/api/ingest/active` | GET | List active digestions |
| `/api/ingest/cancel/:id` | POST | Cancel a digestion |
| `/api/ingest/stream` | GET | SSE stream for progress |

### 4.2 History Endpoints (NEW)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/ingest/history` | GET | List all ingested documents |
| `/api/ingest/history/:id` | GET | Get detail for one document |
| `/api/ingest/history/:id/chunks` | GET | List chunks from document |
| `/api/ingest/history/:id/basins` | GET | List basins created from doc |
| `/api/ingest/history/:id` | DELETE | Soft-delete document + basins |
| `/api/ingest/history/search` | GET | Search history by title/content |
| `/api/ingest/history/stats` | GET | Aggregate statistics |

### 4.3 Chain Verification Endpoints (from Nova Library)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/ingest/chain/verify` | GET | Verify ingest chain integrity |
| `/api/ingest/chain/head` | GET | Get chain head hash |
| `/api/ingest/chain/entry/:hash` | GET | Get specific chain entry |

---

## 5. File Structure

```
server/biollm/learning/ingest/
├── knowledge-ingestor.ts       # Orchestrates estimate + digest
├── gastric-broth.ts            # Core digestion engine (provided)
├── mastication.ts              # Chunking strategies
├── ingest-chain.ts             # SHA-256 audit chain (from temporal.ts)
├── ingest-gate.ts              # Auth gate (from accessGate.ts)
├── ingest-schema.ts            # Zod schemas
├── ingest-history.ts           # History persistence + queries
├── provenance.ts               # Doc hash, chunk links, citations
└── confidence.ts               # Quality scoring (from epistemic.ts)

server/routes/
└── ingest.ts                   # API routes (provided)

client/src/components/biollm/memory/
├── FeedPanel.tsx               # Drag-drop + ATP consent (provided)
├── IngestHistoryPanel.tsx      # Knowledge library browser (NEW)
├── IngestDetailView.tsx        # Single document detail (NEW)
└── IngestSearchBar.tsx         # Search ingested content (NEW)

data/
├── ingest-history.json         # Persisted history entries
├── ingest-chain.json           # SHA-256 hash chain
└── chunks/                     # Cold storage for document chunks
    └── {documentId}/
        └── chunks.json.gz      # Compressed chunk data
```

---

## 6. User Review UI Design

### 6.1 IngestHistoryPanel (Main View)

```
┌─────────────────────────────────────────────────────────────────┐
│  📚 Knowledge Library                              [⚙️] [➕ Add] │
├─────────────────────────────────────────────────────────────────┤
│  🔍 Search ingested knowledge...                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  RECENT INGESTIONS                                              │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  📖 Principia Mathematica                                       │
│     PDF • Jan 29, 2026 at 3:45 PM                               │
│     150,000 words • 312 chunks • 847 basins created             │
│     ⚡ 1,500 ATP spent                                          │
│     [View Details] [View Basins] [🗑️ Delete]                    │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  📄 Feynman Lectures on Physics Vol 1                           │
│     PDF • Jan 28, 2026 at 11:20 AM                              │
│     230,000 words • 487 chunks • 1,042 basins created           │
│     ⚡ 2,300 ATP spent                                          │
│     [View Details] [View Basins] [🗑️ Delete]                    │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  📝 Research Notes - Quantum Computing                          │
│     TEXT • Jan 27, 2026 at 9:15 AM                              │
│     4,500 words • 9 chunks • 12 basins created                  │
│     ⚡ 45 ATP spent                                             │
│     [View Details] [View Basins] [🗑️ Delete]                    │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│  STATISTICS                                                      │
│  Documents: 3 • Chunks: 808 • Basins: 1,901 • ATP: 3,845        │
└─────────────────────────────────────────────────────────────────┘
```

### 6.2 IngestDetailView (Document Detail)

```
┌─────────────────────────────────────────────────────────────────┐
│  ← Back to Library                                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  📖 Principia Mathematica                                       │
│  ════════════════════════════════════════════════════════════   │
│                                                                  │
│  SOURCE                                                          │
│  ────────────────────────────────────────────────────────────   │
│  Type: PDF                                                       │
│  Ingested: January 29, 2026 at 3:45:23 PM                       │
│  Processing Time: 31.2 seconds                                   │
│  Document Hash: 8f3a2b...c9d1 (SHA-256)                         │
│                                                                  │
│  METRICS                                                         │
│  ────────────────────────────────────────────────────────────   │
│  Words: 150,000                                                  │
│  Pages: 512                                                      │
│  Chunks: 312                                                     │
│  ATP Cost: 1,500                                                 │
│                                                                  │
│  BASINS CREATED                                                  │
│  ────────────────────────────────────────────────────────────   │
│  New Basins: 847                                                 │
│  Merged into Existing: 195                                       │
│                                                                  │
│  [📋 View All 847 Basins]                                       │
│                                                                  │
│  PROVENANCE CHAIN                                                │
│  ────────────────────────────────────────────────────────────   │
│  Chain Position: #42                                             │
│  Previous Hash: 7b2e1a...f8c3                                   │
│  Current Hash: 8f3a2b...c9d1                                    │
│  [✓ Chain Verified]                                             │
│                                                                  │
│  CHUNKS PREVIEW                                                  │
│  ────────────────────────────────────────────────────────────   │
│  Chunk 1: "The laws of motion as established by..."             │
│  Chunk 2: "In considering the nature of force..."               │
│  Chunk 3: "The gravitational constant G represents..."          │
│  [View All 312 Chunks]                                          │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│  [🗑️ Delete Document]                                           │
│  Warning: This will mark 847 basins as orphaned                 │
└─────────────────────────────────────────────────────────────────┘
```

### 6.3 UI Location

**Recommendation**: Drawer/panel accessible from FeedPanel

```tsx
// In FeedPanel.tsx header
<div style={styles.header}>
  <span style={styles.title}>🍽️ Feed</span>
  <button onClick={() => setShowHistory(true)}>
    📚 Library ({historyCount})
  </button>
</div>

// Drawer opens IngestHistoryPanel
{showHistory && (
  <Drawer onClose={() => setShowHistory(false)}>
    <IngestHistoryPanel 
      onSelectDocument={(id) => setSelectedDoc(id)}
      onClose={() => setShowHistory(false)}
    />
  </Drawer>
)}
```

---

## 7. Design Decisions

### 7.1 Storage Strategy

| Question | Decision | Rationale |
|----------|----------|-----------|
| History storage | WORM chain + soft delete | Preserves constitutional audit trail |
| Chunk storage | Compressed JSON files | Cold storage, ballooned on demand |
| Basin linking | Bidirectional references | Navigate doc→basins and basin→docs |

### 7.2 Deletion Behavior

| Question | Decision | Rationale |
|----------|----------|-----------|
| Document deletion | Soft delete (set `deleted: true`) | Audit trail preserved |
| Basin handling | Mark as "source deleted" | Don't cascade delete — knowledge persists |
| Chain integrity | Entry remains, flagged | Chain cannot have gaps |

### 7.3 Search Capabilities

| Phase | Capability |
|-------|------------|
| Phase 1 | Metadata search (title, date, type) |
| Phase 2 | Full-text search of chunk content |
| Phase 3 | Semantic search via basin proximity |

---

## 8. Integration with Existing Systems

### 8.1 WORM Receipt Integration

When digestion completes, emit a WORM receipt:

```typescript
// In gastric-broth.ts after successful digestion
await wormService.emitReceipt({
  type: 'INGEST_COMPLETE',
  authorityContext: 'SYSTEM',
  evidence: {
    documentId: result.documentId,
    title: result.title,
    basinsCreated: result.basinsCreated,
    basinsMerged: result.basinsMerged,
    atpCost: result.totalAtpCost,
    docHash: computeDocHash(text),
    chainHash: ingestChain.getHead(),
  },
});
```

### 8.2 DMN Integration

Digestion progress streams to DMN:

```typescript
knowledgeDigester.on('dmn', (packet: DigestDMNPacket) => {
  dmnBroadcaster.inject({
    ...packet,
    source: 'GASTRIC',
  });
});
```

### 8.3 Basin Manager Integration

```typescript
// When creating/merging basins, track provenance
await basinManager.createBasin({
  id: basinId,
  center: vector,
  mass: 5.0,
  content: summary,
  type: 'ACADEMIC',
  provenance: {
    documentId,
    chunkIds: [chunkId],
    ingestedAt: Date.now(),
  },
});
```

---

## 9. Implementation Order

### Phase 1: Core Gastric System (Files Provided)
1. ✅ `gastric-broth.ts` — Digestion engine
2. ✅ `ingest-routes.ts` — API endpoints
3. ✅ `FeedPanel.tsx` — Upload UI

### Phase 2: Nova Library Organs
4. [ ] `ingest-chain.ts` — Adapt `temporal.ts` for SHA-256 chain
5. [ ] `ingest-gate.ts` — Adapt `accessGate.ts` for auth
6. [ ] `ingest-schema.ts` — Zod schemas for all types

### Phase 3: History System
7. [ ] `ingest-history.ts` — Persistence + queries
8. [ ] Add history endpoints to `ingest-routes.ts`
9. [ ] Wire gastric-broth to persist on completion

### Phase 4: User Review UI
10. [ ] `IngestHistoryPanel.tsx` — Main library view
11. [ ] `IngestDetailView.tsx` — Document detail
12. [ ] `IngestSearchBar.tsx` — Search functionality
13. [ ] Integrate into FeedPanel as drawer

### Phase 5: Integration
14. [ ] WORM receipt emission
15. [ ] DMN stream injection
16. [ ] Basin provenance tracking

---

## 10. Open Questions Resolved

| Question | Decision |
|----------|----------|
| Scanned PDFs | Refuse with "needs OCR" message |
| Merge threshold | 0.85 similarity for merge |
| Chunk overlap | 50-word overlap (sliding window) |
| Job persistence | Restart on server restart (jobs are transient) |
| History storage | WORM chain + soft delete |
| Basin cascade | No cascade — mark as "source deleted" |
| UI location | Drawer from FeedPanel |
| Search | Metadata first, full-text in Phase 2 |

---

## 11. Conclusion

This architecture gives BIOLLM:

1. **Predator Capability** — Consume entire books, not just snippets
2. **Metabolic Constraint** — ATP limits prevent unbounded ingestion
3. **Constitutional Compliance** — Hash-chained audit trail
4. **User Transparency** — Full review of what the organism knows
5. **Felt Cognition** — Digestion progress visible in DMN stream

The organism doesn't just *have* knowledge — the user can see exactly what it has consumed, when, and how it was integrated into the semantic manifold.

---

*Architecture designed by Claude (Anthropic) in collaboration with BIOLLM development team*
*January 29, 2026*
