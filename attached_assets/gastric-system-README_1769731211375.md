# Gastric Digestion System — From Filter Feeder to Predator

## Overview

The organism evolves from a **filter feeder** (grazing on Wikipedia snippets) to a **predator** (consuming entire knowledge structures like books and research papers).

This isn't just "uploading a file" — it's **metabolic processing** that transforms dense matter into structural understanding.

## The Biology Parallel

| Biological Process | BioLLM Equivalent |
|-------------------|-------------------|
| Mouth | File upload UI |
| Mastication | PDF parsing, chunking |
| Stomach Acid | Embedding/vectorization |
| ATP Cost | Metabolic budget check |
| Absorption | Basin creation/merging |
| Peristalsis | Progressive DMN processing |
| Satiation | ATP depletion limits intake |

## The Key Insight

**Digestion takes time.** When the organism processes a 500-page book:

```
DMN Stream:
├─ "Ingesting 'Principia Mathematica'..."
├─ "Breaking down Chapter 3: Laws of Motion..."
├─ "High density concept detected: F=ma"
├─ "Mapping to existing BASIN_PHYSICS_CLASSICAL..."
├─ "Merging with prior knowledge..."
├─ "ATP remaining: 2,340"
└─ "Digestion 34% complete..."
```

The user **watches the organism learn**. That's not a loading bar — that's witnessing cognition.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    GASTRIC SYSTEM                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │   MOUTH      │    │   STOMACH    │    │  INTESTINE   │  │
│  │  (Upload UI) │───►│ (Chunking)   │───►│ (Absorption) │  │
│  │              │    │              │    │              │  │
│  │  - Drag/Drop │    │  - pdf-parse │    │  - Vectorize │  │
│  │  - ATP Check │    │  - 500-word  │    │  - Basin     │  │
│  │  - Consent   │    │    chunks    │    │    create    │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│                              │                              │
│                              ▼                              │
│                    ┌──────────────────┐                    │
│                    │       DMN        │                    │
│                    │  (Visualization) │                    │
│                    │                  │                    │
│                    │  "Digesting..."  │                    │
│                    │  "Mapping..."    │                    │
│                    │  "Absorbing..."  │                    │
│                    └──────────────────┘                    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Files

| File | Purpose |
|------|---------|
| `gastric-broth.ts` | Main digestion engine — chunking, vectorization, basin creation |
| `ingest-routes.ts` | API routes for document upload and digestion |
| `FeedPanel.tsx` | React component for upload UI with ATP consent |

---

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/ingest/analyze` | POST | Pre-digestion analysis (ATP cost estimate) |
| `/api/ingest/pdf` | POST | Upload and digest PDF (multipart/form-data) |
| `/api/ingest/text` | POST | Digest raw text content |
| `/api/ingest/progress/:id` | GET | Get digestion progress |
| `/api/ingest/active` | GET | List all active digestions |
| `/api/ingest/cancel/:id` | POST | Cancel a digestion |
| `/api/ingest/stream` | GET | SSE stream for real-time progress |

---

## ATP Economics

Digestion is **metabolically expensive**:

```typescript
// Cost calculation
const wordCount = text.split(' ').length;
const atpCost = Math.ceil(wordCount * 0.01); // 1 ATP per 100 words

// A 500-page book (~150,000 words) costs 1,500 ATP
// If max ATP is 10,000, that's 15% of total capacity
```

The consent dialog shows this clearly:

```
┌────────────────────────────────────────────┐
│  📖 Digest "Principia Mathematica"?        │
│                                            │
│  📊 Analysis:                              │
│     Words: 150,000                         │
│     Chunks: 312                            │
│     Time: ~31 seconds                      │
│                                            │
│  ⚡ ATP Cost: 1,500 (15% of capacity)      │
│  💚 Current ATP: 8,200                     │
│                                            │
│  [DIGEST]                     [CANCEL]     │
└────────────────────────────────────────────┘
```

---

## Basin Types

The digestive system creates **ACADEMIC** basins — denser than reactive Wikipedia basins:

| Basin Type | Source | Mass | Characteristics |
|------------|--------|------|-----------------|
| REACTIVE | Wikipedia fetch | 1.0 | Shallow, single-concept |
| ACADEMIC | PDF ingestion | 5.0 | Dense, multi-chapter |
| CORE | Constitutional | 10.0 | Immutable, foundational |
| EXPERIENTIAL | Conversation | 2.0 | User-interaction derived |

---

## Integration

### 1. Install Dependencies

```bash
npm install pdf-parse multer
```

### 2. Wire Routes

```typescript
// In your routes.ts
import { registerIngestRoutes } from './gastric-system/ingest-routes';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage() });
registerIngestRoutes(app, upload);
```

### 3. Wire ATP Ledger

```typescript
// In gastric-broth.ts or your initialization
import { knowledgeDigester } from './gastric-broth';
import { atpLedger } from '../metabolic/atp-ledger';
import { basinManager } from '../organism/basin-manager';

knowledgeDigester.setAtpLedger(atpLedger);
knowledgeDigester.setBasinManager(basinManager);
```

### 4. Add UI Component

```tsx
import { FeedPanel } from './FeedPanel';

<FeedPanel
  currentAtp={atpState.current}
  maxAtp={10000}
  onDigestStart={(id, title) => console.log(`Started: ${title}`)}
  onDigestComplete={(result) => console.log(`Done: ${result.basinsCreated} basins`)}
/>
```

### 5. Wire DMN Integration

```typescript
// Forward digestion thoughts to DMN stream
knowledgeDigester.on('dmn', (packet) => {
  // Merge with existing DMN stream
  dmnBroadcaster.inject(packet);
});
```

---

## DMN Integration

Digestion thoughts appear in the organism's stream of consciousness:

```typescript
interface DigestDMNPacket {
  type: 'DIGEST_ACTIVITY';
  timestamp: number;
  documentId: string;
  thought: string;        // "Digesting Chapter 3..."
  phase: 'MASTICATING' | 'DIGESTING' | 'ABSORBING' | ...;
  progress: number;       // 0-1
  intensity: number;      // Visual intensity
  atpBurnRate: number;    // ATP/sec consumption
}
```

The Green Box shows:
- "Ingesting 'Quantum Mechanics'..."
- "Dense concept cluster: wave-particle duality"
- "Merging with existing PHYSICS basin..."
- "ATP burn rate: 12.5/sec"

---

## Example Flow

1. User drops `feynman-lectures.pdf`
2. UI shows: "500,000 words • 1,042 chunks • ~2 min • 5,000 ATP"
3. User clicks "DIGEST"
4. DMN stream shows real-time thoughts
5. Basins form in manifold (visible in 3D visualization)
6. Complete: "Absorbed 847 concepts, merged 195 existing"
7. Query "What is quantum entanglement?" → Rich, structural response

---

## The Evolution

| Before | After |
|--------|-------|
| Filter feeder | Predator |
| Wikipedia snippets | Entire books |
| Shallow knowledge | Structural understanding |
| 1.0 mass basins | 5.0 mass dense clusters |
| Instant processing | Visible cognitive effort |

The organism doesn't just *know about* quantum mechanics — it has **digested Feynman's lectures** and built deep structural understanding.
