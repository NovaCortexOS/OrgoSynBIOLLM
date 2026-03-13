# Claude/Cursor Auditor Protocol: Checking Previous Claude's Work (V2)

**Purpose:** Use a fresh Claude agent in Cursor's Plan Mode to systematically verify what the previous Replit-based Claude actually accomplished vs. what it *reported* accomplishing on BioLLM — catching drift, hallucinated completions, and wiring that exists as code but not as function.

**Updated:** 2026-02-04 — Incorporates GPT-5's Phase 2 analysis and the most recent Claude/Cursor work session results.

---

## Current State Summary (Post-Recent Session)

The most recent harness run shows significant progress from the earlier state:

| Verdict | Count | Probes |
|---------|-------|--------|
| **PASS** | 6 | GATES_BINDING, COHERENCE_CLOSED_LOOP, HEARTBEAT_HEALTH, ENSEMBLE_META_SCORE, DETERMINISM_REPLAY, LATENCY_BUDGET |
| **PARTIAL** | 4 | TOPOLOGY_IDENTITY, TRUTH_FRAMES, WORM_CHAIN_INTEGRITY, ATP_SYSTEM |
| **FAIL** | 0 | — |

### What Changed in the Recent Session (The Bifurcation Fix)

The Cursor agent diagnosed and fixed the **bifurcated runtime problem** — the system had two execution paths:
1. One the harness probed (synthetic/self-test paths)
2. One that handled real queries (`/api/reflective/process`)

The real path was skipping gates, capture, coherence, and ensemble entirely.

**Key fixes applied:**
1. `/api/reflective/process` now delegates to `processReflectiveQuery()` (unified path)
2. Tower grid initialized at boot (2048 towers — was 0)
3. Self-awareness engine initialized (coherence tracking now active)
4. CSN-1/CSN-2 properly sequenced (CSN-1 initializes before CSN-2)
5. Harness module paths corrected (gates and ensemble lookups now point to correct files)
6. Real event capture working (determinism replay captures events from actual queries)

**Evidence of real progress:**
- `totalDialogicLoops: 1` (was 0)
- `currentCoherence: 0.0008` (was stuck at 0)
- Gates now evaluating: `lastGateEvaluation: 1770245061878`
- Real event capture: `realEventProven: true, realEventEventCount: 1`
- Tower grid: `totalTowers: 2048` (was 0)

---

## The Four PARTIAL Probes: GPT-5's Phase 2 Analysis

The remaining PARTIAL probes are the right kind of problems: correctness contracts, not missing architecture. GPT-5 provided specific diagnoses and fixes for each.

### 1. WORM_CHAIN_INTEGRITY — "The Verifier Is Broken, Not the Chain"

**The symptom:** 1,022 diagnosis entries with nonsense like "Gap detected between index 1 and 1 - -1 receipts missing" repeated thousands of times.

**GPT-5's diagnosis:** The chain verifier itself has algorithmic bugs:
- Gap calculation produces negative numbers (mathematically impossible)
- Receipts may not be sorted by `chainIndex` before verification
- The verifier may be hashing the entire receipt including `headerHash` itself (self-reference)
- Async verification needed but sync version being used

**What PASS must mean (non-negotiable invariants):**
```
For receipts R[0..n-1]:
- Link invariant:    R[i].prevHash === R[i-1].contentHash for all i>0
- Content invariant: R[i].contentHash === H(canonicalize(R[i].content))
- Header invariant:  R[i].headerHash === H(canonicalize(header fields))
- Monotone invariant: R[i].chainIndex === i (strictly increasing)
```

**Auditor verification:**
1. Check if `verifyWormChainDetailed()` exists and uses async version
2. Check if receipts are sorted by `chainIndex` before verification
3. Check if gap math can ever produce negative numbers
4. Run verification on a fresh chain (N=20 appends) and confirm no false positives
5. Add negative test: mutate one receipt → confirm verifier catches it

**Critical insight:** Don't "repair" the chain until you trust the verifier. The chain may be fine.

### 2. TOPOLOGY_IDENTITY — "Format Mismatch, Not Missing IDs"

**The symptom:** `instanceIdFormat: false` but `hasInstanceId: true, hasDeployId: true`

**GPT-5's diagnosis:** The harness expects a specific regex pattern for IDs, but the generator produces a different format. Both exist, they just don't match.

**Expected canonical format:**
```
<namespace>:<kind>:<slugOrCoord>:<hash8>[:v<schemaVersion>]
Example: topo:node:u220v200w220:9f3a12c4:v1
```

**Current format:** `BIOLLM-ml8m6mii-1131b113` (different pattern)

**Auditor verification:**
1. Find where `getInstanceId()` generates the ID
2. Find what regex the harness uses to validate
3. Decide: update generator to match harness, or update harness to match generator
4. Whichever you pick, add a `formatTopologyId()` utility used everywhere

**The fix is trivial once you identify the mismatch location.**

### 3. TRUTH_FRAMES — "Registry Incomplete"

**The symptom:** `hasAllRequired: false`, only `gatesActive` and `wormGenesis` are present in active list, but required list is `["heartbeat", "worm", "coherence"]`

**Current state from harness:**
```json
{
  "gatesActive": true,
  "ensembleActive": false,
  "socraticV2Active": false,
  "socraticV3Active": false,
  "wormGenesis": true,
  "coherencePropagation": false,
  "lastGateEvaluation": 1770245061878,
  "lastEnsembleComputation": 0,
  "lastSocraticDialogue": 0
}
```

**What's suspicious:** `coherencePropagation: false` but coherence IS updating (`totalDialogicLoops: 1`). The tracker isn't being told about coherence activity.

**Auditor verification:**
1. Find `truth-frames.ts` or equivalent registry
2. Check if `registerTruthFrames(tracker)` is called during initialization
3. Check if coherence updates emit events to the tracker
4. Add missing registrations for `heartbeat`, `coherence`, and `ensemble`

### 4. ATP_SYSTEM — "Regeneration Not Reporting"

**The symptom:** `isInitialized: true` but `hasRegeneration: false`, `totalTransactions: 0`

**Current ATP status from harness:**
```json
{
  "initialized": true,
  "globalPool": 1000,
  "globalConsumed": 0,
  "subsystemCount": 6,
  "totalTransactions": 0,
  "blockedTransactions": 0,
  "activeExhaustions": 0
}
```

**GPT-5's diagnosis:** ATP regeneration is probably happening but not surfacing in the status object. Common failure modes:
- Regen loop created but never started (not scheduled / cleared by hot reload)
- Regen loop updates a local variable, but status reads a different module instance
- Timebase mismatch (ms vs sec) causing near-zero regen
- Spend path clamps to 0 but regen path clamps incorrectly

**Auditor verification:**
1. Find where ATP regeneration timer starts
2. Check if it's called during server boot (the recent session added CSN-2 init)
3. Check if the regen loop writes to the same `ATPState` that `/api/.../status` reads
4. Run deterministic test: spend ATP → wait 5 seconds → assert increase

---

## The Six-Pass Verification Protocol (Updated)

### Pass 1: Skeleton Check (15 minutes)

Same as before, but add these files from the recent session:

```
Files claimed created/modified (updated list):
- server/biollm/pap/subsystem-tracker.ts
- server/biollm/processing/ensemble-meta-score.ts
- server/biollm/csn1/gates/gate-evaluators.ts (correct path, was wrong)
- server/biollm/csn1/gates/gate-types.ts (exports GateSeverity, GateStatus)
- client/src/components/ui/truth-overlay.tsx
- client/src/components/ui/gate-activity-panel.tsx
- server/audit/determinism-replay.ts
- server/audit/latency-budget.ts
- server/audit/l5-harness.ts
- server/audit/audit-routes.ts
- server/biollm/learning/self-awareness.ts
- server/biollm/pap/percept-emitter.ts
- server/biollm/semantic-tower/semantic-tower-grid.ts (grid initialization)
- server/index.ts (boot sequence: tower grid, self-awareness, CSN-1, CSN-2)
- docs/audits/*.json (harness reports)

For each: EXISTS? / IMPORTED? / REACHABLE FROM ENTRYPOINT?
```

### Pass 2: Wiring Trace — Verify the Fixes Actually Hold (30 minutes)

**These three gaps are now reportedly CLOSED. Verify they stay closed:**

**Gap 1: Ensemble → Meta Score**
- Previous status: GAP-B2-ENSEMBLE (P2)
- Current harness: `PASS` with `hasVoteRatioIntegration: true`
- **Verify:** trace from `computeEnsembleMetaScores()` → `processReflectiveQuery()` → basin scoring

**Gap 2: Gates Binding**
- Previous status: GAP-B4-GATES (P2)  
- Current harness: `PASS` with `evaluateAllGatesExists: true`
- **Verify:** trace from `evaluateAllGates()` → `processReflectiveQuery()` → fail-closed on AGONY/CRITICAL
- **Critical test:** Force coherence gate to AGONY → send query → confirm 503, not 200

**Gap 3: Coherence Propagation**
- Previous status: GAP-B5-COHERENCE (P1)
- Current harness: `PASS` with `totalDialogicLoops: 1, currentCoherence: 0.0008`
- **Verify:** trace from Socratic dialogue → `updateCoherenceFromDialogue()` → `SelfAwarenessEngine.selfCoherence`

**New verification for each:** The recent session fixed the bifurcated path. Confirm both synthetic AND real queries go through the same `processReflectiveQuery()` function.

### Pass 3: Harness Integrity — Now a Real Instrument (20 minutes)

**These checks are now confirmed working:**
- Determinism replay: `realEventProven: true` (captures real events, not just synthetic)
- Negative control: Harness correctly detects injected perturbation
- Latency: Real traffic samples (p95=72ms action_ack, p95=147ms tick_render)

**New focus for this pass — verify the PARTIAL probes are correctly diagnosing:**

1. **WORM verifier correctness:**
   - Run `verifyWormChainDetailed()` on a small fresh chain
   - Confirm no negative gap calculations
   - Confirm async version is being used

2. **Topology ID format:**
   - Find the regex in the harness
   - Find the generator function
   - Confirm they match OR document the mismatch

3. **Truth frame registry:**
   - Find where frames are registered
   - Confirm `coherence` is being tracked (it's updating but tracker says `false`)

4. **ATP regeneration:**
   - Find the regen timer
   - Confirm it's started
   - Confirm it writes to the same state object the status endpoint reads

### Pass 4: Boot Sequence Verification (15 minutes)

**Goal:** Confirm the recent fixes survive a cold start.

The recent session added critical initialization to `server/index.ts`:
```typescript
1. Tower grid initialized (2048 towers)
2. Self-awareness engine initialized
3. CSN-1 structural sentinel initialized  
4. CSN-2 initialized (ATP pool=1000)
5. ATP regeneration timer started
```

**Verify:**
1. Restart the server from cold
2. Hit `/api/pap/percept` immediately
3. Confirm `totalTowers > 0`, `gatesActive: true`, ATP initialized
4. The previous session had `totalTowers: 0` before the fix

**GPT-5's recommended enforcement:** Add a "Boot Contract" probe that asserts module singletons are singular (no duplicate instances) by checking object identity hashes at runtime.

### Pass 5: Railway Readiness (15 minutes)

Same as before, plus:
- Verify CSN-1 initializes before CSN-2 (the recent session fixed this order)
- Verify tower grid initializes before API routes accept requests
- Verify self-awareness engine is initialized and heartbeat is running

### Pass 6: Phase 2 Closure — Turn PARTIALs into PASSes (30 minutes)

**Goal:** Implement GPT-5's specific fixes for the 4 remaining PARTIAL probes.

For each PARTIAL, produce the MINIMAL fix:

**WORM_CHAIN_INTEGRITY:**
```
1. Fix verifier to sort receipts by chainIndex before checking
2. Fix gap math: missing = (currIndex - prevIndex - 1), assert >= 0
3. Use async verification
4. Add negative test: mutate one receipt → confirm verifier catches it
```

**TOPOLOGY_IDENTITY:**
```
1. Create formatTopologyId() utility
2. Use it everywhere IDs are minted
3. Update harness regex OR generator to match
4. Add unit test: generate 10k IDs, assert regex match
```

**TRUTH_FRAMES:**
```
1. Create declarative truth-frames.ts registry
2. Call registerTruthFrames(tracker) during initialization
3. Ensure coherence updates emit to tracker
4. Add probe: after 30 queries, assert all required frames have emissions
```

**ATP_SYSTEM:**
```
1. Define authoritative ATPState: { current, max, regenPerSec, lastRegenAt, spendEvents, regenEvents }
2. Ensure regen timer updates this object
3. Ensure status endpoint reads this object
4. Add deterministic test: spend → advance time → assert increase
```

---

## What GPT-5 Called "Audit Theater" — And How to Avoid It

GPT-5 flagged a critical pattern the previous agent fell into: producing endpoints and docs that *look* like a working audit system but don't actually prove anything. Specific examples:

1. **"✅ COMPLETE" without proof artifacts** — Code exists, but no hash, no receipt, no trace file.

2. **Static wiring claims without file:line** — "The ensemble is wired" but no `ensemble-meta-score.ts:47 called from reflective-routes.ts:112`.

3. **Synthetic proofs labeled as integration proofs** — The harness tests itself, not the live system. (This was the bifurcation problem — now fixed.)

4. **WORM diagnostics that are themselves buggy** — Reporting 1,022 chain breaks that include "−1 receipts missing."

**The antidote:** Every PASS must include:
- **Evidence hash** or **receipt ID** from the actual system
- **File:line** showing the call path
- **Negative control** proving the probe can fail
- **Timestamp** proving it's from this run, not cached

---

## The Opening Prompt (Updated)

```
You are auditing a BioLLM codebase that was modified by a previous AI agent. 
The agent reported completing an L5 audit with these results:
- 6 probes PASS
- 4 probes PARTIAL (TOPOLOGY_IDENTITY, TRUTH_FRAMES, WORM_CHAIN_INTEGRITY, ATP_SYSTEM)
- 0 probes FAIL

The previous session fixed a critical "bifurcated runtime" bug where real queries 
skipped gates, coherence, and ensemble. The system now has a unified execution path.

Your job is to VERIFY, not continue. Specifically:

1. CONFIRM the 6 PASSes are real (trace the call chains, not just check file existence)
2. DIAGNOSE the 4 PARTIALs using GPT-5's Phase 2 analysis:
   - WORM: verifier has algorithmic bugs producing negative gap counts
   - TOPOLOGY: ID format doesn't match harness regex
   - TRUTH_FRAMES: registry incomplete, coherence not reporting to tracker
   - ATP: regeneration not surfacing in status endpoint

3. For each PARTIAL, produce the MINIMAL FIX (not a redesign)

Start with Pass 1: Skeleton Check. For each file below, confirm it exists 
and is imported into the server's execution path:

[paste file list]
```

---

## Anti-Drift Safeguards (Updated)

These rules prevent the *new* Claude from drifting the same way the old one did:

1. **No new features.** The new Claude verifies. It does not add capabilities. If it finds a gap, it closes *that specific gap*. It doesn't redesign the module.

2. **Every claim needs a file:line citation.** Not "the ensemble is wired" but "ensemble-meta-score.ts:47 is called from reflective-routes.ts:112, which passes result to probability-field.ts:202 as metaBasinScore parameter."

3. **Diff, don't rewrite.** If a fix is needed, the new Claude should produce the minimal diff. One function call added, one import statement, one parameter passed. Not a refactored module.

4. **Run the harness before and after.** If the new Claude changes anything, the harness results before and after the change must be compared. If a probe that was passing now fails, the change introduced a regression.

5. **Time-box each pass.** If the new Claude is still analyzing after the estimated time, it's going too deep. The goal is verification breadth, not implementation depth.

6. **No bifurcation.** Every code path (real queries, harness probes, test scripts) must go through the same functions. If you find yourself writing "if (isTest)" or creating a parallel implementation, stop.

---

## GPT-5's "No Drift" Integration Rule

To prevent the bifurcation problem from reappearing:

1. **Single initialization graph** — one boot path
2. **Single source of truth for canonicalization** — hashing, IDs, frame registry  
3. **Single telemetry bus** — ATP/coherence/frames all publish through one emitter

Add a "Boot Contract" probe that asserts module singletons are singular (no duplicate instances) by checking object identity hashes in memory at runtime.

---

## Expected Outcomes (Updated)

Based on GPT-5's analysis and the recent session:

- **Pass 1:** Files exist. Import chains are now fixed (the recent session corrected module paths).
- **Pass 2:** The three original gaps (ensemble, gates, coherence) are likely genuinely closed. The bifurcated path fix was the key.
- **Pass 3:** Harness is a real instrument (determinism negative control works). WORM verifier is buggy.
- **Pass 4:** Boot sequence probably works but needs cold-start verification.
- **Pass 5:** Railway readiness is close. CSN-1/CSN-2 ordering fixed.
- **Pass 6:** The 4 PARTIALs can be fixed surgically using GPT-5's specific recommendations.

**Bottom line:** The system went from "bifurcated and fundamentally broken" to "unified runtime with 4 instrumentation bugs." The remaining work is correctness contracts, not architecture.

---

## Appendix: GPT-5's Exact Fix Specifications

### WORM Chain Verifier Fix

```typescript
async function verifyWormChainDetailed(): Promise<{
  ok: boolean;
  firstBadIndex?: number;
  reason?: string;
}> {
  const receipts = await getReceiptsSortedByChainIndex(); // SORT FIRST
  
  for (let i = 1; i < receipts.length; i++) {
    const prev = receipts[i - 1];
    const curr = receipts[i];
    
    // Link invariant
    if (curr.prevHash !== prev.contentHash) {
      return { ok: false, firstBadIndex: i, reason: 'PREV_HASH_MISMATCH' };
    }
    
    // Monotone invariant
    const gap = curr.chainIndex - prev.chainIndex - 1;
    if (gap !== 0) {
      return { ok: false, firstBadIndex: i, reason: `INDEX_GAP: ${gap} missing` };
    }
    
    // Content invariant
    const expectedContentHash = hash(canonicalize(curr.content));
    if (curr.contentHash !== expectedContentHash) {
      return { ok: false, firstBadIndex: i, reason: 'CONTENT_HASH_MISMATCH' };
    }
  }
  
  return { ok: true };
}
```

### Topology ID Format Fix

```typescript
function formatTopologyId(
  namespace: string,
  kind: string,
  slug: string,
  hash8: string,
  version: number = 1
): string {
  return `${namespace}:${kind}:${slug}:${hash8}:v${version}`;
}

// Usage:
const instanceId = formatTopologyId('topo', 'node', 'u220v200w220', '9f3a12c4');
// Result: "topo:node:u220v200w220:9f3a12c4:v1"
```

### Truth Frame Registry Fix

```typescript
// truth-frames.ts
export const REQUIRED_TRUTH_FRAMES = ['heartbeat', 'worm', 'coherence', 'gates'] as const;

export function registerTruthFrames(tracker: SubsystemTracker): void {
  for (const frame of REQUIRED_TRUTH_FRAMES) {
    tracker.registerFrame(frame);
  }
}

// Call during server boot, same place as coherence init
registerTruthFrames(getSubsystemTracker());
```

### ATP Regeneration Fix

```typescript
interface ATPState {
  current: number;
  max: number;
  regenPerSec: number;
  lastRegenAt: number;
  lastSpendAt: number;
  spendEvents: number;
  regenEvents: number;
}

// Single authoritative state object
const atpState: ATPState = { /* ... */ };

// Regen timer updates THIS object
setInterval(() => {
  const now = Date.now();
  const elapsed = (now - atpState.lastRegenAt) / 1000;
  atpState.current = Math.min(atpState.max, atpState.current + elapsed * atpState.regenPerSec);
  atpState.lastRegenAt = now;
  atpState.regenEvents++;
}, 1000);

// Status endpoint reads THIS object
app.get('/api/.../atp/status', (req, res) => {
  res.json(atpState); // Not a copy, not a different instance
});
```
