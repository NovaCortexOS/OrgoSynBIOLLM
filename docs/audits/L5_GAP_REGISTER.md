# L5 GAP REGISTER — BioLLM
## Audit Date: 2026-02-18

---

## Severity Rubric

- P0: Breaks system core truth (integrity/risk/safety)
- P1: Breaks a core feature or makes system non-operational
- P2: Degrades correctness/observability; partial failures
- P3: Tech debt, refactors, cleanup

---

## P0 — SECURITY/INTEGRITY

### GAP-P0-001: WORM Chain Race Condition

**Status:** OPEN
**File:** server/biollm/memory/worm/worm-service.ts
**Evidence:** L5_HARNESS_REPORT.json shows 231 diagnosis entries with DUPLICATE_INDEX, PREV_HASH_MISMATCH, INDEX_GAP patterns at indices 7288, 7299, 7341, etc.
**Root Cause:** Concurrent WORM writes (query crystallizations) assign the same chainIndex. Two receipts get index N, creating a duplicate. The next receipt links to one of them, breaking prevHash for the other branch.
**Impact:** WORM chain integrity is compromised. The audit trail has gaps and duplicates, making deterministic replay unreliable.
**Fix:** Add a mutex or database-level serial lock on chainIndex assignment. Use `SELECT MAX(chain_index) + 1 FROM worm_receipts FOR UPDATE` inside a transaction.

### GAP-P0-002: MAX_GRAVITY Hardcoded (Not a Named Constant)

**Status:** OPEN
**File:** server/biollm/organism/basin/neural-basin.ts:299
**Evidence:** `Math.min(50.0, ...)` — the value 50.0 is a magic number, not a constant.
**Impact:** If another file needs to reference MAX_GRAVITY, it must hardcode the same value. Drift risk.
**Fix:** Extract to `export const MAX_GRAVITY = 50.0` in learning-types.ts and reference it.

---

## P1 — BREAKS CORE FEATURE

### GAP-P1-001: Bilateral Bridge Silent (0 Packets)

**Status:** OPEN
**File:** server/biollm/bridge/hemisphere-bridge.ts
**Evidence:** Runtime observation shows 0 bridge packets across thousands of ticks. emitPeriodicDigest() runs every 50 ticks but BILATERAL_PEER_URL may not be set, or the peer is unreachable.
**Impact:** Both hemispheres run independently. No cross-hemisphere communication.
**Investigation:** Check if BILATERAL_PEER_URL is set in Railway environment. If set, check if the peer responds to POST /api/bridge/receive.

### GAP-P1-002: CSN-3 Not Initialized at Boot

**Status:** OPEN
**File:** server/biollm/csn3/ (entire directory)
**Evidence:** CSN-3 (cascade, chemotaxis, fever, hardening) is not imported in server/index.ts boot sequence. No dynamic import references CSN-3.
**Impact:** Immune system (fever response, hardening) is not active. The organism cannot respond to pathological states.
**Fix:** Add CSN-3 initialization to boot sequence if the subsystem is intended to be active.

### GAP-P1-003: Socratic Truth Frames Not Reporting

**Status:** OPEN
**File:** server/biollm/pap/subsystem-tracker.ts:82-94
**Evidence:** L5_HARNESS_REPORT.json shows `socraticV2Active: false, socraticV3Active: false` despite Socratic dialogues running.
**Impact:** Truth frame registry is incomplete. Monitoring systems cannot verify Socratic loop is active.
**Fix:** Add `recordSocraticActivity()` call in socratic-dialogue-engine.ts after dialogue completion.

---

## P2 — DEGRADED FUNCTIONALITY

### GAP-P2-001: ATP totalTransactions = 0

**Status:** OPEN
**File:** server/biollm/csn2/atp/manager.ts
**Evidence:** L5_HARNESS_REPORT.json shows `totalTransactions: 0, globalConsumed: 0` despite system running for thousands of ticks.
**Impact:** ATP system is initialized and regenerating but nothing is spending ATP. The metabolic constraint is not enforced on any cognitive operation.
**Investigation:** Check if requestATP() is called from any production code path (not just test endpoints).

### GAP-P2-002: 384D Vector Caching Empty

**Status:** OPEN
**File:** server/biollm/organism/manifold/chromatin-unfold.ts
**Evidence:** Runtime observation: 0 cached 384D vectors across 10K+ basins. Chromatin unfold cannot execute without cached vectors.
**Impact:** The 16D->384D resolution escalation path is blocked. All routing uses 16D only.
**Fix:** Implement background 384D caching during idle time, or cache on first query hit.

### GAP-P2-003: Connectome Files Relocated Without Doc Update

**Status:** OPEN
**File:** .cursor/rules/architecture.md references server/biollm/genetics/connectome-regions.ts
**Evidence:** Actual location is server/biollm/organism/mode-layer/connectome-registry.ts
**Impact:** Agent drift — future agents may create duplicate files at the wrong path.
**Fix:** Update architecture.md key file locations.

### GAP-P2-004: GRAVITY_RATIO_CAP Comment Drift

**Status:** OPEN
**File:** server/biollm/learning/learning-types.ts:585
**Evidence:** Comment says "At 3x" but value is 10.0.
**Impact:** Misleading documentation in code.
**Fix:** Update comment to match value.

### GAP-P2-005: Trajectory Recorder Type Cast

**Status:** OPEN
**File:** server/biollm/processing/trajectory-recorder.ts:330
**Evidence:** `db.insert(organismTrajectories).values(batch as any)` — unsafe type cast bypasses Drizzle type checking.
**Impact:** Schema drift could cause silent data loss.
**Fix:** Define proper InsertOrganismTrajectory type and validate batch before insert.

### GAP-P2-006: reflective-routes.ts Function Property Hacks

**Status:** OPEN
**File:** server/biollm/processing/reflective-routes.ts
**Evidence:** Multiple `(routeToBasins as any)._loggedInjection`, `._callCount`, `._lastMode` patterns.
**Impact:** State stored on function objects is fragile and untypeable.
**Fix:** Extract to a proper module-level state object.

---

## P3 — TECH DEBT

### GAP-P3-001: Dead Zone Directories

**Status:** OPEN
**Evidence:** server/biollm/evolution/, server/biollm/physics/curvature/, server/biollm/self/, server/biollm/ingress/, server/biollm/metabolic/ — unclear if imported.
**Impact:** Code bloat, confusion for agents.
**Fix:** Audit each directory; remove or wire in.

### GAP-P3-002: 28 TODOs in Critical Path Files

**Status:** OPEN
**Evidence:** socratic-learning-loop.ts (5), routing-diagnostic.ts (4), socratic-dialogue-engine.ts (3), probability-field.ts (2), reflective-routes.ts (2), etc.
**Impact:** Incomplete implementations in production paths.
**Fix:** Triage each TODO; close or convert to tracked issues.

### GAP-P3-003: WORM Sync Verifier Stub

**Status:** OPEN
**File:** server/biollm/memory/worm/worm-service.ts:422-424
**Evidence:** `verifyChainIntegrity()` returns `{ valid: false, reason: 'Use async version' }` — a stub.
**Impact:** Any caller using sync version gets a false negative.
**Fix:** Either implement sync version or remove it and make all callers use async.

### GAP-P3-004: No Explicit WORM Replay/Recovery

**Status:** OPEN
**File:** server/biollm/memory/worm/worm-service.ts
**Evidence:** Receipts can be retrieved and verified but no function rebuilds state from receipt chain.
**Impact:** If database state is corrupted, there's no way to replay from WORM chain.
**Fix:** Implement replay function that walks receipt chain and reconstructs state.

---

## Summary

| Severity | Count | Status |
|----------|-------|--------|
| P0 | 2 | OPEN |
| P1 | 3 | OPEN |
| P2 | 6 | OPEN |
| P3 | 4 | OPEN |
| **Total** | **15** | **All OPEN** |
