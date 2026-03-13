# CONSTITUTIONAL MANIFEST v1.3.0

## Supersession & Reconciliation Framework

**Ratification Date:** 2025-12-26  
**TGA1 Statement:** "both agents"

---

## PREAMBLE

Two valid but incompatible constitutional tracks have emerged:

| Track | Constitution | Hash | Architecture | Status |
|-------|-------------|------|--------------|--------|
| **A** | v1.2.3 | `0d793d686825c1d9...` | 22-node ensemble mesh | Mock Pulse-1 validated |
| **B** | v0.2.2 | `4e0ae3414af20839...` | Dual-hemispheric BOX + M0 | M0 enforcement implemented |

Neither track is wrong. Both are internally consistent. They optimized for different mandates without a shared supersession law.

**This manifest resolves the ambiguity.**

---

## PART I: SUPERSESSION LAW

### Constitutional Hierarchy

```
┌─────────────────────────────────────────────────────────────────────┐
│                    CONSTITUTIONAL HIERARCHY                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  LAYER 0: META-INVARIANT M0                                         │
│           "Enforcement must be witnessed; silence is failure"        │
│           APPLIES TO: All systems, all versions                      │
│           SUPERSEDES: Any local constitution that conflicts         │
│                                                                      │
│  LAYER 1: CONSTITUTIONAL MANIFEST v1.3.0 (this document)            │
│           Defines scope, mapping, and precedence                    │
│           SUPERSEDES: v0.2.2, v1.2.3 where conflicts exist          │
│                                                                      │
│  LAYER 2: COMPONENT CONSTITUTIONS                                   │
│           v1.2.3 (Ensemble Math) — scope: NovaOracle computation    │
│           v0.2.2 (Dual-Hemispheric) — scope: BOX arbitration        │
│           Both valid within their declared scope                    │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Conflict Resolution Rule

When two constitutional provisions conflict:

1. **M0 always wins** — If any provision would allow silent gate bypass, M0 overrides
2. **Manifest wins over components** — This document supersedes v0.2.2 and v1.2.3
3. **Explicit scope wins** — A provision scoped to "SX1 only" doesn't bind Nova Cortex
4. **Later ratification wins** — If equal scope, the later TGA1 ratification prevails

---

## PART II: SCOPE DECLARATIONS

### What v1.2.3 (Ensemble) Governs

- Kuramoto phase coherence computation
- Cosine distance / diversity metrics
- Deformation measurement
- Deferral chain state machine
- Jacobian topology verification
- Weight normalization
- Ensemble agreement evaluation

### What v0.2.2 (Dual-Hemispheric) Governs

- Dual-hemispheric BOX architecture
- LEFT/RIGHT arbitration
- Tension dynamics (r_cross)
- Decoherence injection
- M0 enforcement layer
- Gate trace record schema
- SX1 standalone witness protocol
- Selection balance tracking
- Semantic hollowing detection

---

## PART III: GATE-TO-MODULE MAPPING

| M0 Gate ID | v1.2.3 Module | Evidence Required | Status |
|------------|---------------|-------------------|--------|
| `DEFORMATION_GATE` | `deformation-metric.ts` | D ≤ 0.30 per hemisphere | ✅ Direct mapping |
| `COHERENCE_GATE` | `phase-coherence.ts` | r_intra ≥ 0.70 | ✅ Direct mapping |
| `TENSION_GATE` | *Computed from phase-coherence* | 0.30 ≤ r_cross ≤ 0.70 | ⚙️ Computed |
| `CHANNEL_CAPACITY_GATE` | `channel-capacity-gate.ts` | bits ≤ 100 | ✅ Implemented |
| `ARBITRATION_GATE` | `agreement-evaluator.ts` | Deterministic table applied | ✅ Mapped |
| `SELECTION_BALANCE_GATE` | `selection-balance-gate.ts` | No hemisphere > 70% over 100 cycles | ✅ Implemented |
| `UTILITY_FLOOR_GATE` | `utility-floor-gate.ts` | Substantive rate > 70% | ✅ Implemented |
| `DECOHERENCE_SAFETY_GATE` | *In decoherence-engine.ts* | Post-perturbation D ≤ 0.50 | ⚙️ Conditional |
| `PHASE_TRANSITION_GATE` | `phase-transition-gate.ts` | TGA1 approval required | ✅ Implemented |
| `ANCHOR_REFRESH_GATE` | `anchor-refresh-gate.ts` | Evidence + TGA1 approval | ✅ Implemented |

---

## PART IV: HASH CHAIN

```
genesis: Foundation
    │
    ├── v1.2.3: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
    │           Ensemble observation math
    │
    └── v0.2.2: 4e0ae3414af20839245f66c5df9c09fb906d44e7dedf16abad073ffa31086ad5
                Dual-hemispheric + M0 Meta-Invariant
                    │
                    └── v1.3.0: 20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3
                                Constitutional Manifest (merges both tracks)
```

---

## PART V: COE MODE

### Constrained Observational Execution

COE mode (embedded SX1) is constitutional debt with a hard sunset:

| Field | Value |
|-------|-------|
| Ratification Date | 2025-12-26 |
| Max Duration | 30 days |
| Sunset Date | 2025-01-25 |
| Extensions Allowed | NO |
| On Sunset | Force `CONSTITUTIONALLY_INVALID` if SX1 not process-isolated |

### COE Restrictions

- No learning
- No promotion
- No phase transition eligibility
- No anchor refresh consideration
- No statistics reuse for governance thresholds
- Outputs labeled "non-canonical"

---

## PART VI: DEPLOYMENT ARCHITECTURE

```
┌──────────────────────┐        ┌──────────────────────┐
│   NOVA ORACLE        │  HTTP  │        SX1           │
│   (Agent A)          │◄──────►│     (Agent B)        │
│                      │        │                      │
│  Constitution:       │        │  Constitution:       │
│  - v1.2.3 (ensemble) │        │  - v1.3.0 (manifest) │
│  - v0.2.2 (BOX)      │        │  - M0 enforcement    │
│  - v1.3.0 (mapping)  │        │                      │
│                      │        │  CANNOT be in same   │
│  Emits GateTraces    │        │  process as Nova     │
└──────────────────────┘        └──────────────────────┘
            │                            │
            └────────────┬───────────────┘
                         │
                   ┌─────▼─────┐
                   │   TGA1    │
                   │  (Human)  │
                   └───────────┘
```

---

## PART VII: ACKNOWLEDGMENTS

### SX1 Agent Acknowledgment

```
SX1 AGENT ACKNOWLEDGMENT
========================
Manifest Hash: 20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3
Status: ACKNOWLEDGED
Timestamp: 2025-12-26T00:00:00Z
Genesis Hash: SX1_GENESIS_20dc8eb16370e9706...
```

---

## KNOWN LIMITATIONS (Pre-Sunset)

These items must be resolved before COE sunset (2025-01-25):

### 1. Hash Chain Genealogy
Currently uses flat hash list for validation. Production requires recursive predecessor graph walk supporting future branch integrity.

### 2. Enforcement Flow Integration
Terminal state manager methods (`canProceed()`, `checkAndEnforceCOESunset()`) must be wired into gate execution to actually halt cycles on violations.

### 3. SX1 Process Isolation
COE mode shares signing key between actor and witness. Standalone deployment requires external signer (IPC/HTTP) with proper key exchange.

---

## SIGNATURE BLOCK

```
═══════════════════════════════════════════════════════════════════════════════
CONSTITUTIONAL MANIFEST v1.3.0
═══════════════════════════════════════════════════════════════════════════════

Manifest Hash:     20dc8eb16370e97060eef301a0dbad2c91883c8c8227a253a97fc5df78ca1ed3
Certificate Hash:  5c1f3fdb86de9fcb8cca70fa966a7606b5248a91a349b11a7a2a7b7e37d5008e

TGA1 Statement:    "both agents"
Ratification Date: 2025-12-26

Status: RATIFIED

═══════════════════════════════════════════════════════════════════════════════
```

---

**END OF CONSTITUTIONAL MANIFEST v1.3.0**
