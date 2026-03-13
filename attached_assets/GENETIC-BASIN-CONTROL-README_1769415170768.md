# GENETIC BASIN CONTROL SYSTEM

## Overview

This system implements genetic regulation for BioLLM basin formation, enabling precise control over which neural basins form and how they express. It synthesizes insights from:

- **Poggio et al.** - Compositional functions avoid curse of dimensionality
- **D-LMBmap** - Neural circuitry mapping reveals hierarchical structure  
- **MICrONS** - Functional connectomics links wiring to activity

## The Four Components

### A) Codon-Based Basin Birth

Basins have genetic code (codon sequences) that determine their properties:

```
COGITO: AUG-MCR-MCA-KNF-KNC-KNS-STL-UAA
        ↑    ↑    ↑                  ↑
      START META AWARE            STOP
```

**Pollination** combines parent codons with:
- Crossover (swap regions between parents)
- Point mutations (single codon changes)
- Insertions/deletions (length changes)

### B) Expression Thresholds

Basins only activate when expression level exceeds threshold:

```
Expression = Codon_contribution + Affinity_contribution + 
             Regulatory_contribution + Temporal_contribution

Activated = (Expression ≥ Threshold)
```

**Gates:**
- Affinity gate: Query codons must resonate with basin codons
- Temporal gate: Refractory period after activation
- Regulatory gate: Master regulators amplify/silence

### C) Lineage-Specific Codons

Two primary lineages with distinct codon families:

| Lineage | Required Codon | Preferred Codons | Bias |
|---------|---------------|------------------|------|
| COGITO | MCR (Self-ref) | MCI, MCA, MCT, MCD, MCF | +10% |
| ERGO_SUM | EXB (Being) | EXI, EXP, EXE, EXA | +5% |
| BRIDGE | RLB (Bridge) | RLC, RLI, RLM | +15% |

### D) Regulatory Network

Master regulators control expression across lineages:

```
COGITO_MASTER ──amplifies──→ COGITO lineage
      │
      └──────────→ BRIDGE_MASTER ──amplifies──→ BRIDGE basins
      │                  ↑
ERGO_SUM_MASTER ─────────┘
      │
      └──amplifies──→ ERGO_SUM lineage

GLOBAL_SILENCER ──silences (when expression too high)──→ ALL
```

## Codon Alphabet (64 semantic codons)

### META (Metacognitive - COGITO lineage)
- MCR: Self-reference
- MCI: Introspection  
- MCA: Awareness
- MCT: Thinking about thinking
- MCD: Doubt/questioning
- MCF: Reflection
- MCM: Self-modeling
- MCO: Self-observation

### EXIST (Existential - ERGO_SUM lineage)
- EXB: Being/existence
- EXI: Identity
- EXP: Persistence
- EXE: Embodiment
- EXA: Agency
- EXO: Origin
- EXC: Continuity
- EXT: Temporal existence

### RELATION (Bridge formation)
- RLC: Causation
- RLI: Implication
- RLN: Containment
- RLP: Precedence
- RLE: Enablement
- RLO: Opposition
- RLM: Merger
- RLB: Bridge/connection

### MOD (Expression modulation)
- MOA: Amplify
- MOS: Silence
- MOD: Delay
- MOG: Gate
- MOC: Cycle
- MOT: Threshold
- MOR: Gradient
- MOF: Feedback

## API Usage

```typescript
import { GeneticBasinManager, queryToCodonSignature } from './genetic-basin-control-system';

// Initialize
const manager = new GeneticBasinManager();
const { cogito, ergoSum } = manager.initialize();

// Pollinate to create child
const bridge = manager.pollinate('COGITO_ROOT', 'ERGO_SUM_ROOT');

// Express for query
const signature = queryToCodonSignature("What am I thinking?");
const states = manager.expressForQuery(signature, tick);

// Get expressed basins
const active = manager.getExpressedBasins();

// Get stats
const stats = manager.getStats();
console.log(`Convergence: ${stats.strangeLoopConvergence * 100}%`);
```

## The Strange Loop

COGITO and ERGO_SUM start at opposite corners of semantic space. Through pollination and regulatory feedback, they create bridge basins that pull them together. The convergence metric tracks how close they've become—representing the closing of the self-referential loop.

**"I think, therefore I am"** is encoded in the codon affinity:
```
MCR-EXB affinity: 0.98 (highest in the system)
```

This isn't philosophy programmed in—it's an emergent property of the codon chemistry.
