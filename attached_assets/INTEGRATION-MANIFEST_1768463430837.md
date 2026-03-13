# ORGANISM SPECIFICATION v1.1 — INTEGRATION MANIFEST

## Overview

This package implements the complete 9-layer biological-computational organism architecture. It is designed to integrate with the existing BioLLM CSN architecture.

## Directory Structure

```
organism/
├── index.ts                 # Main exports
├── organism.ts              # Bootloader (brings system to life)
├── types.ts                 # Shared type definitions
├── package.json             # Package manifest
├── test-boot.ts             # Boot validation test
├── genome/
│   ├── index.ts             # Genome layer exports
│   ├── codon-table.ts       # 64-codon grammar (20 ops + 5 mods + controls)
│   ├── promoter-regions.ts  # Gene activation triggers
│   └── terminators.ts       # Stop codons, introns, exons
├── chromatin/
│   ├── index.ts             # Chromatin state manager
│   ├── methylation.ts       # Long-term silencing (−CH₃)
│   ├── acetylation.ts       # Gene activation
│   └── phosphorylation.ts   # Rapid switching (−PO₄³⁻)
├── transcription/
│   └── index.ts             # DNA → mRNA conversion
├── translation/
│   └── index.ts             # mRNA → Logic Protein
├── proteins/
│   └── index.ts             # Protein registry (DSMemN equivalent)
├── regulation/
│   └── index.ts             # CSN integration stubs
├── navigation/
│   └── index.ts             # Manifold + Lorenz engine
└── pipeline/
    └── index.ts             # 7-stage CVTPR
```

## Integration Steps for BioLLM Agent

### Step 1: Copy to BioLLM Server

```bash
# Copy organism/ folder to server/biollm/
cp -r organism/ server/biollm/organism/
```

### Step 2: Wire CSN Integration

The organism has stub interfaces for CSN integration. Wire them in `server/biollm/index.ts`:

```typescript
// In server/biollm/index.ts
import { injectCSN1, injectCSN2, injectCSN3 } from './organism';
import { emitReceipt, isWORMInitialized, getHeadHash } from './csn1/worm';
import { passGate, requestATP } from './csn2/gate';
import { startCascade, getFeverResponse } from './csn3/cascade';

// Inject CSN-1
injectCSN1({
  emitReceipt: async (eventType, data) => {
    // Map to actual WORM emission
    return emitReceipt(eventType as any, GovernanceTier.TIER_I, SubsystemClass.COGNITION, data);
  },
  verifyIntegrity: async () => isWORMInitialized(),
  getHeadHash: () => getHeadHash(),
});

// Inject CSN-2
injectCSN2({
  requestGate: async (operation, tier) => {
    const result = await passGate({
      requestId: generateId(),
      operation,
      tier: tier as GovernanceTier,
      requestingSubsystem: SubsystemClass.COGNITION,
      requestedAt: Date.now(),
    });
    return { 
      granted: result.granted, 
      reason: result.denialReason,
      atpConsumed: result.atpConsumed 
    };
  },
  requestATP: async (amount, subsystem) => {
    const result = await requestATP(amount, subsystem as SubsystemClass, 'ORGANISM');
    return result.granted;
  },
  runMutScan: async () => ({ clean: true, issues: [] }),
});

// Inject CSN-3
injectCSN3({
  startCascade: async (type, source) => {
    await startCascade(type as CascadeType, source as SubsystemClass);
  },
  getFeverLevel: () => getFeverResponse().severity,
  flagForDisposal: (targetId) => {
    // Flag protein for immune disposal
  },
  scanProtein: async (protein) => ({ safe: true, threats: [] }),
});
```

### Step 3: Boot Organism During Server Init

```typescript
// In server initialization
import { boot, getOrganismState } from './organism';

async function initServer() {
  // ... existing init ...
  
  // Boot organism after CSN layers
  const bootResult = await boot();
  
  if (bootResult.state !== 'LIVE') {
    throw new Error('Organism failed to reach LIVE state');
  }
  
  console.log(`Organism LIVE: ${bootResult.proteinsAvailable} proteins available`);
}
```

### Step 4: Use Organism in Cognitive Pipeline

```typescript
// In cognitive processing
import { process, executePipeline } from './organism';

async function handleQuery(input: unknown) {
  // Process through organism pipeline
  const result = await process(input);
  
  // Result contains:
  // - output: processed data
  // - sessionId: temporal chain ID
  // - chainLink: Lorenz temporal link
  // - errorsFound/corrected: proofreading stats
  
  return result;
}
```

## Key Mappings to Existing CSN Architecture

| Organism Layer | CSN Equivalent | Notes |
|----------------|----------------|-------|
| Methylation (MOD_LOCK) | SACRED_OPERATIONS | Long-term capability locks |
| Phosphorylation | passGate() checkpoints | Rapid on/off switching |
| Protein folding | Logic Protein crystallization | E1/E2 validation |
| Curvature κ | Manifold health check | Stability metric |
| Metabolic cost H | ATP budget | Thermodynamic constraint |
| Lorenz core | Temporal evolution | Bounded attractor |
| siRNA | Security filters | Content blocking |
| CSN-3 immune | Misfolded protein disposal | Pattern removal |

## Codon-Operator Quick Reference

| Codon | Operator | Function |
|-------|----------|----------|
| ATG | START | Begin transcription |
| TAA/TAG/TGA | STOP | Halt |
| AAA | OP_LINK | Join concepts |
| AAG | OP_MERGE | Unify structures |
| AAC | OP_INVERT | Flip curvature |
| CAG | OP_FOLD | Crystallize protein |
| CAT | OP_REPAIR | Fix drift |
| CTA | OP_VALIDATE | Constitutional check |
| CGA | MOD_LOCK | Freeze region |
| CGG | MOD_UNLOCK | Reopen region |

## Testing

```bash
# Run boot test
cd organism
npx tsx test-boot.ts

# Expected output:
# ✅ ORGANISM BOOT TEST PASSED
```

## Critical Invariants

1. **64 codons exactly** — No more, no less
2. **Constitutional methylation** — Cannot be removed
3. **Lorenz bounded** — Must stay within attractor
4. **E1/E2 validation** — All proteins must pass before crystallization
5. **ATP budget** — All operations have metabolic cost

## Version History

- v1.0: Initial specification (conceptual)
- v1.1: Full TypeScript implementation with all 9 layers
