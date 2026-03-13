# L5 INVARIANTS — BioLLM
## Audit Date: 2026-02-18

---

## Methodology

Each invariant verified by reading code, not comments or reports.
Citations are file:line from the actual codebase.

---

## 1. MAX_GRAVITY = 50.0

**Status: VERIFIED**

- Enforcement: server/biollm/organism/basin/neural-basin.ts:299
  - `basin.effectiveMass = Math.min(50.0, basin.effectiveMass + 0.01);`
- Note: Value is hardcoded, not a named constant. Recommend extracting to a constant.

---

## 2. GRAVITY_RATIO_CAP = 10.0

**Status: VERIFIED**

- Definition: server/biollm/learning/learning-types.ts:585
  - `export const GRAVITY_RATIO_CAP = 10.0;`
- Note: Comment says "At 3x" but value is 10.0 (widened per user directive).

---

## 3. 79 Connectome Regions

**Status: VERIFIED**

- Definition: server/biollm/organism/mode-layer/connectome-registry.ts:28-129
  - Header: "79 Brain Regions" (line 2)
  - 79 region definitions in ALL_REGIONS array
  - 9 functional networks: DMN, CEN, Salience, Limbic, Language, Visual, Sensorimotor, DAN, VAN
  - 4 infrastructure regions contribute to ALL gravity fields

---

## 4. effectiveMass Read LIVE

**Status: VERIFIED**

- Live read: server/biollm/organism/cube/semantic-tower-grid.ts:859-864
  - `const basinEngine = getGlobalBasinEngine();`
  - `const liveBasin = basinEngine.getBasin(tower.nearestBasin.id);`
  - `const baseMass = liveBasin ? liveBasin.effectiveMass : tower.nearestBasin.effectiveMass;`
- Fallback to stale BasinInfo only if live basin not found (graceful degradation).

---

## 5. CHR6 Immutability

**Status: REQUIRES MANUAL VERIFICATION**

- CHR6 governance chromosome referenced in architecture spec.
- No explicit `CHR6` constant found in code search. May be enforced through the constitutional gate system.
- The constitutional bootstrap gate (server/index.ts:325) prevents startup if constitution is violated.

---

## 6. Counsel Defaults to OBSERVE_ONLY

**Status: VERIFIED**

- Default: server/biollm/counsel/counsel-governance.ts:27
  - `let currentMode: CounselMode = 'OBSERVE_ONLY';`
- Three modes defined in server/biollm/counsel/counsel-types.ts:3
  - STASIS, OBSERVE_ONLY, ACTIVE

---

## 7. Trajectories Internal-Only

**Status: VERIFIED**

- Source type: server/biollm/processing/trajectory-recorder.ts:27
  - `export type TrajectorySource = 'SOCRATIC' | 'COUNSEL' | 'DMN' | 'BRIDGE' | 'QUERY';`
- All five sources are internal cognitive processes.
- External API queries (POST /api/grid/query) do NOT call recordTrajectory().

---

## 8. 384D Embedding Pipeline

**Status: VERIFIED**

- Model: server/biollm/organism/manifold/embedding-organ.ts:40
  - `const MODEL_NAME = 'Xenova/all-MiniLM-L6-v2';`
- Dimension: server/biollm/organism/manifold/embedding-organ.ts:43
  - `export const EMBEDDING_DIM = 384;`
- Pipeline: 384D (embed) -> 16D (JL projection, seed 42) -> 3D (Procrustes) -> Babel (u,v)

---

## 9. Fail-Closed Gate Semantics

**Status: VERIFIED**

- Gate evaluation: server/biollm/processing/reflective-routes.ts:292
  - `evaluateAllGates(gateMetrics, tick, tick)`
- Severity check: server/biollm/processing/reflective-routes.ts:295-296
  - `hasCriticalFailure = maxSeverity === CRITICAL || maxSeverity === AGONY`
- Block: server/biollm/processing/reflective-routes.ts:304-339
  - Returns GATE_BLOCKED, preventing further processing
- HTTP: server/biollm/processing/reflective-routes.ts:144-153
  - Returns 503 Service Unavailable

---

## 10. WORM Chain Linkage

**Status: PARTIALLY VERIFIED**

### Verifier Implementation
- Async verifier: server/biollm/memory/worm/worm-service.ts:608-729
  - `verifyWormChainDetailed()` function
- Receipts sorted: line 623 -- `sorted = [...allReceipts].sort((a, b) => a.chainIndex - b.chainIndex)`
- prevHash check: line 683 -- `if (current.prevHash !== previous.contentHash)`
- Gap math: line 678 -- `gap = current.chainIndex - previous.chainIndex - 1`
  - Protected by guard at line 676: only runs when `current.chainIndex > previous.chainIndex + 1`
  - Cannot produce negative numbers (guard prevents it)

### Sync Version Issue
- Sync version: server/biollm/memory/worm/worm-service.ts:422-424
  - Returns `{ valid: false, reason: 'Use async version for accurate results' }`
  - This is a deliberate stub directing callers to use async version

### WORM Chain Integrity Concern
- Last harness report (2026-02-08) shows 231 diagnosis entries with:
  - DUPLICATE_INDEX, PREV_HASH_MISMATCH, INDEX_GAP patterns
  - Yet the harness marks PASS because `detailedVerification.ok: true`
- Root cause: likely a race condition in chainIndex assignment during concurrent WORM writes
  - Multiple query crystallizations happening simultaneously assign the same chainIndex
  - This breaks the monotone invariant

---

## 11. Expression Decay

**Status: VERIFIED**

- Function: server/biollm/cognition/expression-bias.ts:195-206
  - `decayExpressions()` decays gene expression levels
- Rate: EXPRESSION_DECAY_RATE = 0.001 (line 37)

---

## 12. Topology Identity

**Status: VERIFIED**

- Generator: server/biollm/pap/subsystem-tracker.ts:21-25
  - Format: `BIOLLM-{timestamp_base36}-{random_hex8}`
  - Example: `BIOLLM-mldk49i9-674e55d6`
- Harness regex: server/audit/l5-harness.ts:150
  - `/^BIOLLM-[a-z0-9]+-[a-f0-9]+$/`
  - Generator and validator match.

---

## 13. ATP System

**Status: VERIFIED**

- Regeneration timer: server/biollm/csn2/atp/manager.ts:187-192
  - `startRegeneration()` sets interval calling `regenerate()`
- Transaction tracking: server/biollm/csn2/atp/manager.ts:323-342
  - `requestATP()` calls `addTransaction()` which pushes to `transactionHistory`
- Status reads same state: server/biollm/csn2/atp/manager.ts:376-405
  - `getATPStatus()` reads `transactionHistory.length` (line 400)
- Boot wiring: server/index.ts:764
  - `startRegeneration()` called during boot

---

## 14. Truth Frames

**Status: VERIFIED**

- Tracked subsystems: server/biollm/pap/subsystem-tracker.ts:82-94
  - heartbeatActive, gatesActive, ensembleActive, socraticV2Active, socraticV3Active, wormGenesis, coherencePropagation
- Coherence registration: server/biollm/pap/subsystem-tracker.ts:144-146
  - `recordCoherencePropagation()` sets `coherencePropagation = true`
- Required subsystems (harness): server/audit/l5-harness.ts:199
  - `['heartbeatActive', 'wormGenesis', 'gatesActive']`

---

## Summary

| # | Invariant | Status |
|---|-----------|--------|
| 1 | MAX_GRAVITY = 50.0 | VERIFIED |
| 2 | GRAVITY_RATIO_CAP = 10.0 | VERIFIED |
| 3 | 79 connectome regions | VERIFIED |
| 4 | effectiveMass read LIVE | VERIFIED |
| 5 | CHR6 immutable | REQUIRES MANUAL VERIFICATION |
| 6 | Counsel defaults OBSERVE_ONLY | VERIFIED |
| 7 | Trajectories internal-only | VERIFIED |
| 8 | 384D embedding pipeline | VERIFIED |
| 9 | Fail-closed gates | VERIFIED |
| 10 | WORM chain linkage | PARTIALLY VERIFIED (race condition) |
| 11 | Expression decay | VERIFIED |
| 12 | Topology identity | VERIFIED |
| 13 | ATP system | VERIFIED |
| 14 | Truth frames | VERIFIED |
