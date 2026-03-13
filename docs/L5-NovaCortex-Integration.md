# L5 SPECIFICATION
## NovaCortex → BioLLM Selective Integration
### Constitutional, Proprioceptive, Non-Authoritative

**Status:** FINAL  
**Consensus:** Claude · GPT-5 · Gemini  
**Execution-Ready:** Yes

---

## 1. Constitutional Intent (Authoritative)

This L5 integration ports structural integrity patterns from NovaCortex Somatic Forge into BioLLM **without altering BioLLM's cognitive substrate**.

BioLLM remains:
- **Geometry-first** — Navigation not prediction
- **Basin-driven** — Semantic wells as attractors
- **Human-sovereign** — TGA1 authority preserved
- **Non-neural-authoritarian** — No opaque weight-based control

This integration increases **awareness, auditability, and safety** — never control.

---

## 2. Absolute Constraints (MUST / MUST NOT)

### MUST
- Observe, derive, and flag only
- Emit raw truth before any derived view
- Anchor all persistence to canonical state
- Support replay from genesis anchor
- Fail-closed with signals, not side effects
- Preserve human sovereignty at all decision boundaries

### MUST NOT
- ❌ **MUST NOT** actuate, mutate, or override cognition
- ❌ **MUST NOT** introduce competing memory systems
- ❌ **MUST NOT** gate PAP or basin selection
- ❌ **MUST NOT** embed opaque neural authority
- ❌ **MUST NOT** allow irreversible writes without rollback

### The Interface Law

```typescript
interface NovaCortexPort {
  // ✅ ALLOWED: Sensing & Reporting
  observe(): Observation;
  emit(signal: Signal): void;
  flag(condition: Condition): void;

  // ❌ FORBIDDEN: Actuation & Mutation
  mutate(state: OrganismState): never;
  override(decision: Decision): never;
  veto(action: Action): never;
}
```

---

## 3. Approved NovaCortex Patterns (Port-Safe)

| Pattern | BioLLM Target | Purpose |
|---------|---------------|---------|
| Numeric Guards | Foundation | Prevent silent numerical corruption |
| M0 Gate Taxonomy | CSN-1 | Make invariants explicit |
| Gate Trace Records | Integrity | Deterministic audit trail |
| Silence Detector | Integrity | Absence-as-signal |
| α→ζ Consolidation Phases | Memory | Safe condensation lifecycle |
| Boundary Daemon | Memory | Watch without authority |
| Staged WORM Sealing | Witness / CSN-1 | Crash-safe persistence |
| Observer-Only Policy Engine | Governance | Structured pain signaling |
| Coherence Timeout & Grants | Governance | Stagnation detection |
| Genesis Anchor | Integrity | Replay root |

---

## 4. Rejected Components (Hard Boundaries)

| Component | Reason for Rejection |
|-----------|---------------------|
| Phi-Core Neural Model | Reintroduces opaque weight-based authority |
| GTE Forensic Engine | External-observer orientation vs internal-organism model |
| Full Xi Memory Bank | File-based traces vs geometric basins |
| Multi-Brain Router | BioLLM is single-organism, not distributed |
| exec() / eval() capabilities | Security and determinism violations |
| External file system writes | Competing memory systems |

---

## 5. Architectural Placement (No Drift)

| Subsystem | Chromosome |
|-----------|------------|
| Numeric Guards | CHR7 / CHR12 |
| M0 Gates & Traces | CHR8 (Integrity) |
| Silence Detection | CHR8 |
| Consolidation Lifecycle | CHR2 (Memory) |
| Boundary Daemon | CHR6 (Governance-only) |
| Policy Flags | CHR6 (Governance-only) |
| Introspection UI | External / Read-Only |

---

## 6. Execution Phases

### PHASE 0 — FOUNDATIONAL SAFETY (Required First)

**Purpose:** Eliminate silent failure modes before adding structure.

#### Task 0.1: Numeric Guards
- `guardFinite` — Reject NaN/Infinity
- `guardFiniteArray` — Validate arrays
- `safeDivide` — Zero-safe division
- `safeNormalize` — Bounded normalization
- `clampProbabilities` — [0,1] enforcement

**Applied to:** All curvature, coherence, entropy calculations  
**Rollback:** Remove guards → system remains functional (no dependency)

#### Task 0.2: Canonical Hash Helpers
- Deterministic serialization
- Hash consistency tests
- Genesis anchor preparation

---

### PHASE I — STRUCTURAL INTEGRITY (CSN-1)

**Purpose:** Make invariants explicit and observable.

#### Task 1.1: M0 Gate Taxonomy
Define 10-gate enum:
- `DEFORMATION` — Geometric strain
- `COHERENCE` — State consistency
- `TENSION` — Semantic pressure
- `MEMORY` — Condensation integrity
- `EXECUTION` — Process bounds
- `GOVERNANCE` — Policy compliance
- `CHANNEL_CAPACITY` — Bandwidth limits
- `ARBITRATION` — Conflict resolution
- `SELECTION_BALANCE` — Choice fairness
- `PHASE_TRANSITION` — State change safety

#### Task 1.2: Gate Evaluators
- Read-only interface
- Deterministic evaluation
- No side effects
- Returns `GateResult` with pass/fail/metrics

#### Task 1.3: GateTraceRecord Chain
- Hash-linked records
- Replayable from genesis
- Derivable from canonical metrics
- Chain verification

#### Task 1.4: Silence Detector
- Expected-signal absence → signal
- Dead Man's Switch pattern
- No timing assumptions baked in
- Emits `SILENCE_ALERT` when gates stop reporting

**Rollback:** Disable gate evaluation → cognition unaffected

---

### PHASE II — MEMORY CONDENSATION SAFETY

**Purpose:** Prevent partial or corrupt condensation.

#### Task 2.1: Consolidation Lifecycle (α→ζ)
| Phase | Name | Action |
|-------|------|--------|
| α | Freeze | Lock inputs |
| β | Process | Compute traces |
| γ | Re-derive | Regenerate cognition |
| δ | Validate | Boundary check |
| ε | Atomic Swap | Commit or abort |
| ζ | Resume | Release locks |

#### Task 2.2: Boundary Daemon
- Observer-only
- Emits flags on boundary violations
- **Cannot block or apply changes**
- Watches during condensation phases

**Rollback:** Disable daemon → condensation reverts to prior behavior

---

### PHASE III — WITNESS & PERSISTENCE HARDENING

**Purpose:** Guarantee replay and crash safety.

#### Task 3.1: Staged WORM Sealing
```
pending → sealed → canonical
```
- Pending: Mutable draft
- Sealed: Immutable, not yet authoritative
- Canonical: Authoritative, hash-anchored

#### Task 3.2: Genesis Anchor & Replay Validator
- Immutable root hash
- Replay verification tooling
- Chain integrity validation

**Rollback:** Fall back to existing WitnessReceipt chain

---

### PHASE IV — POLICY OBSERVATION (No Enforcement)

**Purpose:** Formalize pain without authority.

#### Task 4.1: Observer-Only Policy Engine
| Policy | Trigger |
|--------|---------|
| P1 | Epistemic divergence |
| P2 | Constitutional failure |
| P3 | Internal state anomaly |
| P4 | Memory corruption risk |
| P5 | Governance violation |
| P6 | Coherence degradation |
| P7 | Timeout threshold |
| P8 | Human escalation required |

#### Task 4.2: Flag Lifecycle & Hysteresis
- `emit()` — Set flag active
- `persist()` — Maintain across ticks
- `clear()` — Hysteresis-controlled removal
- **No execution hooks**

**Rollback:** Revert to simple PainSignal emission

---

### PHASE V — STABILITY & ESCALATION

**Purpose:** Detect stagnation, not force correction.

#### Task 5.1: Coherence Timeout Tracking
- Progress-aware timing
- Extension grants for demonstrated improvement
- No forced termination

#### Task 5.2: Human Sovereignty Escalation
```
Signal → Report → TGA1
```
- No automatic action
- Transparent relay only
- Preserves human decision authority

**Rollback:** Disable escalation → awareness only

---

### PHASE VI — VISIBILITY & VERIFICATION

**Purpose:** Transparency without control.

#### Task 6.1: Read-Only Introspection UI
- Shows vectors + gates + flags
- No gating logic
- No action buttons
- Pure observation

#### Task 6.2: L5 Invariant Test Suite
- No-actuation verification
- Determinism tests
- Replay from genesis
- Silence detection tests
- Rollback verification

---

## 7. Verification Criteria

Each ported component must pass:

1. **No-Actuation Test** — Verify no state mutation occurs under any condition
2. **Derivability Test** — All outputs derivable from canonical state
3. **Silence Detection Test** — Absence of expected signals triggers alert
4. **Rollback Coherence Test** — System recovers cleanly from component removal
5. **Replay Test** — Full state reproducible from genesis anchor

---

## 8. Rejection Criteria

Any component will be **immediately rejected** if it:

- [ ] Imports weights or biases (Neural Authority)
- [ ] Writes to the file system (External Memory)
- [ ] Contains `exec()` or `eval()` capabilities
- [ ] Attempts to route queries to an external "Brain Cluster"
- [ ] Mutates organism state directly
- [ ] Overrides or vetoes decisions
- [ ] Introduces competing memory systems

---

## 9. Provenance Requirements

Every ported function must cite its NovaCortex source:

```typescript
/**
 * @provenance server/novaoracle/enforcement/numeric-guards.ts
 * @l5-compliant Observer-only, no actuation
 */
export function guardFinite(value: number): number {
  // Implementation
}
```

---

## 10. Final Task List (Authoritative)

| # | Task | Phase |
|---|------|-------|
| 1 | Port numeric guard utilities | 0 |
| 2 | Canonical hash helpers | 0 |
| 3 | Define M0 gate taxonomy | I |
| 4 | Implement gate evaluators | I |
| 5 | GateTraceRecord chain | I |
| 6 | Silence detector | I |
| 7 | α→ζ consolidation lifecycle | II |
| 8 | Boundary daemon | II |
| 9 | Staged WORM sealing | III |
| 10 | Genesis anchor & replay validator | III |
| 11 | Observer-only policy engine | IV |
| 12 | Policy flag lifecycle | IV |
| 13 | Coherence timeout tracking | V |
| 14 | Human sovereignty escalation channel | V |
| 15 | Read-only introspection UI | VI |
| 16 | L5 invariant & replay tests | VI |

---

## 11. Final Constitutional Statement

This integration increases BioLLM's ability to **sense, verify, and replay** its own behavior without granting it new authority.

**BioLLM remains:**
- A geometric reasoner
- Not a policy engine
- Not a neural black box
- Not a self-governing agent

---

## 12. Execution Status

- [x] L5 Spec locked
- [x] Multi-LLM consensus achieved
- [x] Drift vectors identified and eliminated
- [ ] Phase 0 implementation
- [ ] Phase I implementation
- [ ] Phase II implementation
- [ ] Phase III implementation
- [ ] Phase IV implementation
- [ ] Phase V implementation
- [ ] Phase VI implementation

**Ready for implementation beginning at Phase 0**

---

## 13. Babel Coordinate Semantics

### Overview

BioLLM uses a 3D coordinate system called "Babel Coordinates" (u, v, w) to navigate semantic space. Each dimension encodes a fundamental axis of meaning, allowing queries and basins to be positioned in a conceptually meaningful manifold.

### Coordinate Axes

| Axis | Range | Low Value (0) | High Value (255) | Description |
|------|-------|---------------|------------------|-------------|
| **u** | 0-255 | Abstract/Conceptual | Concrete/Specific | Abstraction level |
| **v** | 0-255 | Emotional/Intuitive | Logical/Analytical | Reasoning mode |
| **w** | 0-255 | Temporal/Ephemeral | Eternal/Timeless | Permanence |

### Semantic Regions

```
u=0:   Pure abstraction (concepts, relationships, patterns)
u=255: Concrete specifics (facts, data, instances)

v=0:   Emotional processing (feelings, intuition, empathy)
v=255: Logical analysis (deduction, calculation, proof)

w=0:   Temporal context (current events, session state)
w=255: Timeless truth (mathematical axioms, physical laws)
```

### Identity Basin Coordinate Rationale

Identity-related basins are pre-positioned based on semantic meaning:

| Category | Center (u,v,w) | Rationale |
|----------|----------------|-----------|
| **IDENTITY** | (64, 64, 192) | Mid-abstract, balanced reasoning, stable self-concept |
| **RELATIONAL** | (100, 40, 160) | More concrete for social context, emotional bias, moderately stable |
| **EXISTENTIAL** | (30, 80, 220) | Highly abstract, slightly logical, near-eternal permanence |

### Example Queries by Region

```
"What is love?" → (50, 30, 180)
  - Abstract concept (low u)
  - Emotional topic (low v)
  - Timeless question (high w)

"What's the weather today?" → (220, 200, 20)
  - Concrete fact (high u)
  - Logical answer (high v)
  - Highly temporal (low w)

"Who am I?" → (64, 64, 192)
  - Identity question → routes to IDENTITY basin
  - Mid-abstract (philosophical but personal)
  - Balanced reasoning (self-reflection)
  - Stable concept (persistent identity)
```

### Basin Potentiation Thresholds

For a near-miss cluster to become a potentiation candidate:
- **10+ misses** in the cluster
- **5+ unique queries** (semantic diversity)
- **5+ minutes** temporal span
- **2+ distinct sessions** (cross-session validation)

These thresholds ensure that only genuinely valuable semantic regions receive TGA1 attention for basin creation.

### WORM Event Types for L5 Observers

| Event Type | Description |
|------------|-------------|
| `QUERY_NORMALIZED` | Spaceless query split into words |
| `PHATIC_CLASSIFIED` | Query classified as PHATIC/INFO/CONSTITUTIONAL |
| `DOF_SNAPSHOT` | Cube state validity captured |
| `WING_TRANSITION` | Lorenz attractor wing change observed |
| `NEAR_MISS_LOGGED` | Query failed to lock, position recorded |
| `POTENTIATION_FLAGGED` | Cluster promoted to TGA1 candidate |
| `POTENTIATION_APPROVED` | TGA1 created basin from candidate |
| `POTENTIATION_REJECTED` | TGA1 rejected, learning applied |
| `IDENTITY_SEED_ACTIVATED` | Dormant seed activated as basin |
