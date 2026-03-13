# L5 PATCH PLAN — BioLLM
## Audit Date: 2026-02-18

---

## Sequenced by severity and dependency. Each item: fix -> files -> acceptance condition.

---

## Phase 1: P0 Fixes (Integrity)

### PATCH-001: WORM Chain Race Condition

**Gap:** GAP-P0-001
**Severity:** P0
**Files:** server/biollm/memory/worm/worm-service.ts
**Fix:** Add database-level serial lock on chainIndex assignment:
```sql
BEGIN;
SELECT MAX(chain_index) + 1 AS next_index FROM worm_receipts FOR UPDATE;
INSERT INTO worm_receipts (..., chain_index) VALUES (..., next_index);
COMMIT;
```
**Acceptance:** Run 100 concurrent WORM writes. Verify zero DUPLICATE_INDEX in chain verification.
**Dependency:** None.

### PATCH-002: Extract MAX_GRAVITY Constant

**Gap:** GAP-P0-002
**Severity:** P0
**Files:** server/biollm/learning/learning-types.ts, server/biollm/organism/basin/neural-basin.ts
**Fix:**
1. Add `export const MAX_GRAVITY = 50.0;` to learning-types.ts
2. Replace `Math.min(50.0, ...)` with `Math.min(MAX_GRAVITY, ...)` in neural-basin.ts:299
**Acceptance:** TypeScript compiles. Existing behavior unchanged.
**Dependency:** None.

---

## Phase 2: P1 Fixes (Core Features)

### PATCH-003: Bridge Env Var Configuration (DO FIRST)

**Gap:** GAP-P1-001
**Severity:** P1 (but highest priority — zero risk, unlocks bilateral data flow)
**Files:** No code changes. Railway dashboard only.
**Root Cause:** bridge-types.ts reads `process.env.BILATERAL_PEER_URL`. If unset, bridge disables itself entirely. Confirmed: the log message is "DISABLED (no BILATERAL_PEER_URL)".
**Fix:** In Railway dashboard, set environment variables:
- On BioLLM service: `BILATERAL_PEER_URL=https://pha-5555-v3nse-production.up.railway.app`
- On V3NSE service: `BILATERAL_PEER_URL=https://pha-5555-biollm-5-migration-1-production.up.railway.app`
(Adjust URLs to match actual Railway service domains.)
Both services will auto-restart and pick up the new env var.
**Acceptance:** GET /api/bridge/status on both hemispheres shows packets_sent > 0 within 50 ticks.
**Dependency:** Railway dashboard access.
**Time:** 5 minutes.

### PATCH-004: Socratic Truth Frame Registration

**Gap:** GAP-P1-003
**Severity:** P1
**Files:** server/biollm/learning/socratic-dialogue-engine.ts, server/biollm/pap/subsystem-tracker.ts
**Fix:** After dialogue completion in socratic-dialogue-engine.ts, call:
```typescript
const { getSubsystemTracker } = await import('../pap/subsystem-tracker');
getSubsystemTracker().recordSocraticActivity('v3');
```
Add `recordSocraticActivity(version: 'v2' | 'v3')` to subsystem-tracker.ts.
**Acceptance:** L5 harness shows socraticV3Active: true.
**Dependency:** None.

### PATCH-005: CSN-3 Boot Decision

**Gap:** GAP-P1-002
**Severity:** P1
**Files:** server/index.ts, server/biollm/csn3/
**Fix:** Either:
- A) Add CSN-3 initialization to boot sequence (if intended to be active)
- B) Document CSN-3 as roadmap/future (if not yet ready)
**Acceptance:** Decision documented. If A, CSN-3 initializes at boot.
**Dependency:** Architecture decision required.

---

## Phase 3: P2 Fixes (Observability)

### PATCH-006: ATP Spend Wiring

**Gap:** GAP-P2-001
**Severity:** P2
**Files:** server/biollm/processing/reflective-routes.ts, server/biollm/csn2/atp/manager.ts
**Fix:** Add requestATP() call before expensive operations (e.g., 384D unfold, Socratic dialogue).
**Acceptance:** getATPStatus() shows totalTransactions > 0 after 100 ticks.
**Dependency:** None.

### PATCH-007: 384D Vector Background Caching

**Gap:** GAP-P2-002
**Severity:** P2
**Files:** server/biollm/organism/manifold/chromatin-unfold.ts, server/biollm/organism/heartbeat/organism-heartbeat.ts
**Fix:** Add a background caching task to the heartbeat that caches 384D vectors for the top-N most activated basins during idle time.
**Acceptance:** chromatin/unfold-stats shows cached384dVectors > 0.
**Dependency:** PATCH-006 (ATP spend should gate unfold cost).

### PATCH-008: Architecture Doc File Path Update

**Gap:** GAP-P2-003
**Severity:** P2
**Files:** .cursor/rules/architecture.md
**Fix:** Update key file locations:
- `server/biollm/genetics/connectome-regions.ts` -> `server/biollm/organism/mode-layer/connectome-registry.ts`
- `server/biollm/genetics/connectome-ensemble.ts` -> `server/biollm/organism/mode-layer/ensemble-engine.ts`
**Acceptance:** File paths in rules match actual locations.
**Dependency:** None.

### PATCH-009: GRAVITY_RATIO_CAP Comment Fix

**Gap:** GAP-P2-004
**Severity:** P2
**Files:** server/biollm/learning/learning-types.ts:585
**Fix:** Update comment from "At 3x" to "At 10x" to match value.
**Acceptance:** Comment matches value.
**Dependency:** None.

### PATCH-010: Trajectory Recorder Type Safety

**Gap:** GAP-P2-005
**Severity:** P2
**Files:** server/biollm/processing/trajectory-recorder.ts
**Fix:** Define proper InsertOrganismTrajectory type from Drizzle schema and validate batch before insert.
**Acceptance:** TypeScript compiles without `as any` on the insert call.
**Dependency:** None.

### PATCH-011: reflective-routes Function Property Cleanup

**Gap:** GAP-P2-006
**Severity:** P2
**Files:** server/biollm/processing/reflective-routes.ts
**Fix:** Extract `_loggedInjection`, `_callCount`, `_lastMode` to a module-level state object.
**Acceptance:** No `as any` function property access patterns.
**Dependency:** None.

---

## Phase 4: P3 Fixes (Tech Debt)

### PATCH-012: Dead Zone Audit

**Gap:** GAP-P3-001
**Severity:** P3
**Files:** server/biollm/evolution/, server/biollm/physics/curvature/, server/biollm/self/, server/biollm/ingress/, server/biollm/metabolic/
**Fix:** For each directory, check if any file is imported. Remove or document.
**Acceptance:** No unreachable directories remain.

### PATCH-013: TODO Triage

**Gap:** GAP-P3-002
**Severity:** P3
**Files:** 11 files with 28 TODOs in critical paths
**Fix:** Triage each TODO: close (implement), convert to issue, or remove if obsolete.
**Acceptance:** Zero TODOs in critical path files.

### PATCH-014: WORM Sync Verifier

**Gap:** GAP-P3-003
**Severity:** P3
**Files:** server/biollm/memory/worm/worm-service.ts:422-424
**Fix:** Remove sync stub or implement properly.
**Acceptance:** No function returns a hardcoded false negative.

### PATCH-015: WORM Replay Function

**Gap:** GAP-P3-004
**Severity:** P3
**Files:** server/biollm/memory/worm/worm-service.ts
**Fix:** Implement replayFromChain() that walks receipt chain and reconstructs state.
**Acceptance:** Given a valid chain, state can be rebuilt from receipts alone.

---

## Execution Order (Revised per TGA1 directive)

```
Step 1: PATCH-003 (Bridge env var)            [5 min, zero risk, unlocks bilateral data]
Step 2: PATCH-001 (WORM serialization)        [Careful transactional logic, test first]
Step 3: PATCH-002 (MAX_GRAVITY constant)      [Trivial, no risk]
Step 4: PATCH-004, PATCH-005                  [After Steps 1-3]
Step 5: PATCH-006 -> PATCH-007                [PATCH-007 depends on PATCH-006]
        PATCH-008, PATCH-009, PATCH-010, PATCH-011 [Independent]
Step 6: PATCH-012 through PATCH-015           [After Step 5]
```

Rationale: Bridge before WORM because every tick without bridge traffic is
developmental time the organism cannot recover. The bridge fix is a single
env var on two Railway services. The WORM fix requires careful transactional
logic that should be tested.

## Estimated Effort

| Phase | Patches | Estimated Time |
|-------|---------|---------------|
| Phase 1 | 2 | 1 hour |
| Phase 2 | 3 | 2 hours |
| Phase 3 | 6 | 3 hours |
| Phase 4 | 4 | 2 hours |
| **Total** | **15** | **8 hours** |
