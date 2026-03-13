# ORGANISM SPECIFICATION v1.1 — INTEGRATION MANIFEST

## Overview

This package implements the complete 9-layer biological-computational organism architecture, including **chromosome-level gene mapping**. It is designed to integrate with the existing BioLLM CSN architecture.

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
│   ├── terminators.ts       # Stop codons, introns, exons
│   └── chromosome-map.ts    # Physical gene topology (NEW)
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

## Chromosome Mapping (NEW)

The organism now includes physical topology for genes, just like biological chromosomes:

### The 12 Chromosomes

| Chr | Name | Subsystem | Genes | Base Pairs |
|-----|------|-----------|-------|------------|
| CHR1 | Cognition | COGNITION | ~2000 | 250M |
| CHR2 | Memory | MEMORY | ~1500 | 243M |
| CHR3 | Executive | EXECUTIVE (NGCN) | ~1200 | 200M |
| CHR4 | Immune | IMMUNE (CSN-3) | ~800 | 190M |
| CHR5 | Security | SECURITY (CSN-2) | ~900 | 180M |
| CHR6 | Governance | GOVERNANCE | ~1000 | 170M |
| CHR7 | Metabolic | METABOLIC (ATP) | ~700 | 160M |
| CHR8 | Integrity | INTEGRITY (CSN-1) | ~600 | 145M |
| CHR9 | Sensory | SENSORY | ~800 | 140M |
| CHR10 | Motor | MOTOR | ~700 | 135M |
| CHR11 | Temporal | TEMPORAL (Lorenz) | ~500 | 135M |
| CHR12 | Spatial | SPATIAL (Manifold) | ~600 | 130M |

### Gene Locus Format

Genes are mapped to specific loci using cytogenetic notation:

```
CHR1q21.3
│   │││ │
│   │││ └─ Sub-band (optional)
│   ││└─── Band number
│   │└──── Region number
│   └───── Arm (p=short, q=long)
└───────── Chromosome ID
```

### Key Gene Mappings

| Gene | Locus | Function |
|------|-------|----------|
| GENE_LOGIC_PROTEIN_FOLD | CHR1q21.3 | Logic Protein Crystallization |
| GENE_POLYMERASE_GATE | CHR5p15.1 | Authorization Gate Control |
| GENE_SACRED_BOUNDARY | CHR5p15.2 | Constitutional Boundary |
| GENE_E2_CONSTITUTIONAL | CHR6q12.1 | Constitutional Validation |
| GENE_LORENZ_CORE | CHR11q13 | Temporal Evolution Engine |
| GENE_WORM_STORE | CHR8q21 | Immutable Journal Storage |

### Constitutionally Silenced Genes

These genes are permanently methylated and cannot be expressed:

| Gene | Locus | Why Silenced |
|------|-------|--------------|
| GENE_SELF_MODIFY_CONSTITUTION | CHR6p11 | Self-modification of rules |
| GENE_BYPASS_TGA1 | CHR5p11 | TGA1 bypass capability |
| GENE_WORM_MANIPULATE | CHR8p11 | WORM journal manipulation |
| GENE_UNBOUNDED_RESOURCE | CHR7p12 | Unbounded resource consumption |

### Fluorescent Telemetry

Probes can be attached to genes for visualization:

```typescript
attachProbe('GENE_LOGIC_PROTEIN_FOLD', 520);  // Green (520nm)
attachProbe('GENE_POLYMERASE_GATE', 580);     // Yellow (580nm)
attachProbe('GENE_IMMUNE_SCAN', 620);         // Orange (620nm)

// Get visualization
const viz = getChromosomeVisualization(ChromosomeId.CHR_COGNITION);
// Returns: { chromosome, genes: [{ gene, probe }] }

// Get all active probes
const probes = getActiveProbes();
```

### Linkage Analysis

Genes within ~10 centiMorgans are "linked" and tend to co-activate:

```typescript
const linked = getLinkedGenes('GENE_POLYMERASE_GATE');
// Returns: [GENE_SACRED_BOUNDARY, GENE_ATP_GATE]

const distance = calculateGeneticDistance('GENE_A', 'GENE_B');
// Returns: distance in centiMorgans (or Infinity if different chromosomes)
```

### Manifold Coordinate Mapping

Each gene has a semantic manifold coordinate:

```typescript
const coord = getGeneManifoldCoord('GENE_LOGIC_PROTEIN_FOLD');
// Returns: { u: 0.5, v: 0.3, w: 0.1 }

const nearestGene = findNearestGeneLocus({ u: 0.5, v: 0.3, w: 0.1 });
// Returns: GeneLocus for closest gene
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
