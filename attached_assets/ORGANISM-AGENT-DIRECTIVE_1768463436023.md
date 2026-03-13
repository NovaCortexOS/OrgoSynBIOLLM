# ORGANISM SPECIFICATION v1.1 — AGENT DIRECTIVE

## Package Contents

The `organism-v1.1.zip` contains the complete 9-layer biological-computational organism implementation ready for integration into BioLLM.

## File Count & Structure

| Layer | Files | Description |
|-------|-------|-------------|
| Types | 1 | Shared type definitions |
| Genome | 4 | 64-codon table, promoters, terminators |
| Chromatin | 4 | Methylation, acetylation, phosphorylation |
| Transcription | 1 | DNA → mRNA conversion |
| Translation | 1 | mRNA → Logic Protein |
| Proteins | 1 | Crystallized protein registry |
| Regulation | 1 | CSN integration stubs |
| Navigation | 1 | Manifold + Lorenz engine |
| Pipeline | 1 | 7-stage CVTPR |
| Bootloader | 1 | organism.ts |
| Index | 1 | Main exports |
| Test | 1 | Boot validation |
| Config | 2 | package.json, tsconfig.json |
| Docs | 1 | Integration manifest |

**Total: 21 files**

## Integration Priority Order

### Priority 1: Core Files (Copy First)
```
organism/types.ts
organism/index.ts
organism/organism.ts
```

### Priority 2: Genome Layer
```
organism/genome/codon-table.ts
organism/genome/promoter-regions.ts
organism/genome/terminators.ts
organism/genome/index.ts
```

### Priority 3: Chromatin Layer
```
organism/chromatin/methylation.ts
organism/chromatin/acetylation.ts
organism/chromatin/phosphorylation.ts
organism/chromatin/index.ts
```

### Priority 4: Processing Layers
```
organism/transcription/index.ts
organism/translation/index.ts
organism/proteins/index.ts
```

### Priority 5: Integration Layers
```
organism/regulation/index.ts
organism/navigation/index.ts
organism/pipeline/index.ts
```

## Critical Mappings to Existing CSN

| Organism | CSN-1 | CSN-2 | CSN-3 |
|----------|-------|-------|-------|
| Methylation (MOD_LOCK) | WORM receipt | SACRED_OPERATIONS | - |
| Phosphorylation | - | passGate() | - |
| Protein folding | - | E1/E2 validation | - |
| Misfolded disposal | - | - | Immune cascade |
| Curvature κ | Integrity check | - | - |
| Metabolic H | - | ATP budget | - |

## TypeScript Compilation

✅ **Verified Clean** — No compilation errors

## What the Agent Should Do

1. **Extract** organism-v1.1.zip to `server/biollm/organism/`
2. **Wire CSN** per INTEGRATION-MANIFEST.md instructions
3. **Add boot() call** to server initialization
4. **Test** with `npx tsx test-boot.ts`

## Expected Boot Output

```
╔═══════════════════════════════════════════╗
║     ORGANISM BOOT SEQUENCE INITIATED      ║
╚═══════════════════════════════════════════╝
Stage 1: Loading genome...
  - 20 operators loaded
  - 5 modifiers loaded
  - 4 control codons loaded
  - 35 redundant codons (error tolerance)
Stage 2: Activating chromatin...
  - Constitutional methylation applied
  - Housekeeping genes activated
Stage 3: Beginning transcription...
Stage 4: Translating to proteins...
Stage 5: Initializing navigation engine...
  - Lorenz core initialized
  - Manifold initialized with 3 anchor points
  - System within bounded attractor ✓
Stage 6: Entering live state...
═══════════════════════════════════════════
       ORGANISM SPECIFICATION v1.1
            LIVE STATE ACTIVE
═══════════════════════════════════════════
```

## Verification Commands

```bash
# After integration, run:
cd server/biollm/organism
npx tsc --noEmit  # Should be clean
npx tsx test-boot.ts  # Should show LIVE STATE ACTIVE
```
