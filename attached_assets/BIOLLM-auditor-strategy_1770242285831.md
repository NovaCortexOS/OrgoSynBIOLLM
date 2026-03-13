# Claude/Cursor Auditor Protocol: Checking Previous Claude's Work

**Purpose:** Use a fresh Claude agent in Cursor's Plan Mode to systematically verify what the previous Replit-based Claude actually accomplished vs. what it *reported* accomplishing on BioLLM — catching drift, hallucinated completions, and wiring that exists as code but not as function.

---

## Why This Works (And Why It's Necessary)

Your V6 audit document is a 5,800-line record of four AI agents (Gemini, GPT-5, old Claude, new Claude/Cursor) plus your own directives. The Replit Claude operated under a ~128k context window, processing one section at a time. It reported:

- **Section A:** 87.5% pass rate (6 PASS, 1 FIXED, 0 FAIL)
- **Section B:** 3 PASS, 2 FAIL, 2 PARTIAL across 7 connections
- **Section C (C0–C5):** All 6 directives marked COMPLETE
- **Section D (D1–D4):** All 7 tasks marked COMPLETE
- **Final harness:** 2 PASS, 4 FAIL, 4 PARTIAL

The risk: the Replit agent marked tasks "COMPLETE" based on *code written*, not *function proven*. Your own V6 doc flagged this exact concern — "Complete may mean exists, not proves." A fresh Claude in plan mode has no loyalty to the previous agent's narrative. It reads the code cold.

---

## The Setup

### What You Need Open in Cursor

1. **The BioLLM codebase** (cloned from GitHub, the same repo Railway deploys from)
2. **This V6 audit document** (paste or attach it as context)
3. **Claude in Plan Mode** (Cursor's "Plan" tab — it reads and analyzes without executing)

### The Prompt Template for the New Claude

Paste this as your opening instruction in Cursor:

```
You are auditing a codebase that was built and modified by a previous AI agent (Claude on Replit). That agent reported completing an L5 audit across four sections (A through D). Your job is to independently verify what was actually accomplished vs. what was reported.

You have two sources of truth:
1. THE CODE — what's actually in the files right now
2. THE AUDIT LOG — attached document showing what the previous agent claimed to do

Your methodology:
- Read the code. Not the comments. Not the commit messages. The actual execution paths.
- For every claim of "PASS" or "COMPLETE," find the code that proves it.
- For every "wired" connection, trace the import chain from producer to consumer.
- If a function exists but nothing calls it, that's UNWIRED regardless of what was reported.
- If a test always passes, that's ORNAMENTAL regardless of what was reported.

Do NOT trust:
- Commit messages (the agent wrote those too)
- Comments in code (the agent wrote those too)
- The audit report JSON files (the agent generated those too)
- Console.log statements that say "PASS" (those are strings, not proofs)

DO trust:
- Import statements that resolve to real files
- Function calls that appear in actual execution paths (not just test files)
- Database queries that run on the production connection
- API routes that are registered AND called by frontend code
```

---

## The Five-Pass Verification Protocol

### Pass 1: Skeleton Check (15 minutes)

**Goal:** Does the code even have the shape the audit claims?

Have the new Claude run through these existence checks:

```
For each file the previous agent claims to have created or modified, answer:
1. Does the file exist?
2. Is it imported by anything?
3. Is the import chain unbroken to the server entrypoint (server/index.ts)?

Files claimed created/modified (from V6 doc):
- server/biollm/pap/subsystem-tracker.ts
- server/biollm/processing/ensemble-meta-score.ts
- client/src/components/ui/truth-overlay.tsx
- client/src/components/ui/gate-activity-panel.tsx
- server/audit/determinism-replay.ts
- server/audit/latency-budget.ts
- server/audit/l5-harness.ts
- server/audit/audit-routes.ts
- server/biollm/learning/self-awareness.ts (modified for phase-driven alternation)
- server/biollm/pap/percept-emitter.ts (modified for truth frames)
- server/index.ts (modified for startup health check)
- docs/audits/*.json (6+ report files)

For each: EXISTS? / IMPORTED? / REACHABLE FROM ENTRYPOINT?
```

**What you're catching:** Files that were created but never wired in. This is the #1 Replit agent failure pattern — it creates beautiful modules that nothing imports.

### Pass 2: Wiring Trace (30 minutes)

**Goal:** For the three P1 gaps identified in the audit, trace whether they were actually closed.

These are the three gaps the V6 document itself identified as critical:

**Gap 1: Ensemble → Meta Score (GAP-B2-ENSEMBLE)**

```
Trace this chain:
1. Find where ensemble-meta-score.ts exports computeEnsembleMetaScores()
2. Find where it's called in reflective-routes.ts (or wherever query routing happens)
3. Find where the result is passed into probabilityEngine.processQuery() as metaBasinScore
4. Verify metaBasinScore is NOT hardcoded to 0

If any link is missing, the ensemble is still ornamental.
Previous agent's claim: C4 COMPLETE — "computeEnsembleMetaScores() integrated into routing"
```

**Gap 2: Gates Never Invoked (GAP-B4-GATES)**

```
Trace this chain:
1. Find where gate evaluation is called (should be before every query routing)
2. Find what happens when a gate returns CRITICAL (should block the route)
3. Check if gate evaluation writes boundary events to any store
4. Check if gate evaluation has EVER produced a non-zero count in a real run

Previous agent's claim: C3 COMPLETE — "M0 gate evaluation with fail-closed on CRITICAL"
```

**Gap 3: Coherence Propagation (GAP-B5-COHERENCE)**

```
Trace this chain:
1. Socratic dialogue engine completes → computes tightening metric
2. tightening value → passed to updateCoherenceFromDialogue()
3. updateCoherenceFromDialogue() → writes to SelfAwarenessEngine.selfCoherence
4. /api/introspection/state or /api/learning/self-awareness/status → returns updated value
5. UI component → polls endpoint and displays non-zero coherence

Previous agent's claim: C2 COMPLETE — "updateCoherenceFromDialogue() with WORM receipt"
```

**How to present findings:** For each gap, the new Claude should produce:

```
GAP-B2-ENSEMBLE:
  Chain link 1: ✅ / ❌ — [file:line] → [evidence]
  Chain link 2: ✅ / ❌ — [file:line] → [evidence]
  Chain link 3: ✅ / ❌ — [file:line] → [evidence]
  Chain link 4: ✅ / ❌ — [file:line] → [evidence]
  VERDICT: CLOSED / STILL OPEN / PARTIALLY CLOSED (link N missing)
```

### Pass 3: Harness Integrity (20 minutes)

**Goal:** Determine if the L5 harness is a real testing instrument or a dashboard that generates its own evidence.

```
Examine server/audit/l5-harness.ts and answer:

1. NEGATIVE CONTROLS: Does the harness have a way to deliberately fail?
   - The previous agent claimed a negative control exists at POST /api/audit/determinism/negative-control
   - Read the code: does it actually inject a perturbation, or does it just return a pre-written "FAIL" response?

2. EVIDENCE PROVENANCE: When a probe reports "PASS," where does the evidence come from?
   - Does WORM_CHAIN_INTEGRITY actually walk the chain and verify hashes?
   - Or does it call an endpoint that returns { valid: true } from a cached check?

3. DETERMINISM REPLAY: Does the replay actually replay?
   - Does it capture real events during a session, store them, then replay and compare?
   - Or does it run the same function twice with the same seed in the same millisecond?

4. LATENCY MEASUREMENT: Is p50/p95 from real traffic or synthetic?
   - The V6 doc shows 29 samples collected. Were these from curl commands in a script?
   - Or from actual UI→server roundtrips measured in the browser?

For each: REAL INSTRUMENT / SELF-VALIDATING / INSUFFICIENT DATA
```

### Pass 4: Strange Loop Fix Verification (15 minutes)

**Goal:** Verify the single-lobe → two-lobe fix was actually implemented.

```
In server/biollm/learning/self-awareness.ts:

1. Find the oscillation/trajectory logic
2. Is pole selection driven by PHASE (alternating COGITO ↔ ERGO_SUM regardless of energy)?
3. Or is it still driven by PROXIMITY (energy/distance determines which pole)?

The previous agent's D1 task was: "Change loop to phase-driven alternation"
The fix should show: odd oscillations → COGITO, even oscillations → ERGO_SUM (or vice versa)
If the logic still computes distance-to-pole and picks the nearest, the fix was not applied.
```

### Pass 5: Railway Readiness (15 minutes)

**Goal:** Can this actually deploy as a unified service on Railway?

```
1. Does railway.toml (or Procfile) exist?
2. Does the build command build both server AND client?
3. Does Express serve client/dist/ as static files?
4. Is the SPA fallback registered AFTER API routes?
5. Are all environment variables documented (DATABASE_URL, etc.)?
6. Does the server startup sequence:
   a. Connect to PostgreSQL
   b. Verify/create WORM genesis
   c. Start heartbeat
   d. Register API routes
   e. Serve static client
   f. Start listening on PORT

If any step is missing or out of order, the Railway deploy will either fail or serve a broken UI.
```

---

## How to Use the Results

After the five passes, you'll have one of three situations:

**Situation 1: Previous agent's work is mostly verified**
The gaps are cosmetic. You can proceed to Railway deployment with confidence. Run the L5 harness on Railway and compare results to the Replit run.

**Situation 2: 1–2 critical wiring gaps remain open**
The previous agent wrote the code but didn't connect it. The new Claude can close these specific gaps because it now knows exactly which link in which chain is missing. This is a surgical fix, not a rewrite.

**Situation 3: The harness is self-validating (passes by construction)**
This is the most dangerous finding. It means the audit infrastructure itself needs hardening before you can trust any results. The new Claude's first job becomes: add negative controls to every probe, then re-run.

---

## Anti-Drift Safeguards

These rules prevent the *new* Claude from drifting the same way the old one did:

1. **No new features.** The new Claude verifies. It does not add capabilities. If it finds a gap, it closes *that specific gap*. It doesn't redesign the module.

2. **Every claim needs a file:line citation.** Not "the ensemble is wired" but "ensemble-meta-score.ts:47 is called from reflective-routes.ts:112, which passes result to probability-field.ts:202 as metaBasinScore parameter."

3. **Diff, don't rewrite.** If a fix is needed, the new Claude should produce the minimal diff. One function call added, one import statement, one parameter passed. Not a refactored module.

4. **Run the harness before and after.** If the new Claude changes anything, the harness results before and after the change must be compared. If a probe that was passing now fails, the change introduced a regression.

5. **Time-box each pass.** If the new Claude is still analyzing after the estimated time, it's going too deep. The goal is verification breadth, not implementation depth.

---

## The Opening Move

When you sit down with Cursor, your first message should be:

```
I'm going to give you a codebase and an audit document. A previous AI agent 
worked on this codebase for ~6 hours executing an L5 audit across four sections. 
It reported significant progress including wiring fixes, harness implementation, 
and gap closures.

Your job is NOT to continue the work. Your job is to verify it.

Start with Pass 1: For each file listed below, tell me: does it exist, is it 
imported, and is the import chain unbroken to the server entrypoint?

[paste the file list from Pass 1 above]
```

Then proceed through passes 2–5 sequentially, sharing results from each pass before moving to the next. This forces the new Claude to build understanding incrementally rather than trying to swallow the whole codebase at once.

---

## Expected Outcome

Based on what the V6 document reveals, my prediction for what the new Claude will find:

- **Pass 1:** Most files exist. 1–2 may have broken import chains (common Replit pattern: file created, import added to wrong module).
- **Pass 2:** Gap 1 (ensemble) and Gap 3 (coherence) are the most likely to be *reported closed but functionally open*. The code exists but the call chain may have a missing link.
- **Pass 3:** The harness likely self-validates on some probes. The latency measurements are almost certainly from curl scripts, not real browser traffic. The determinism negative control should be genuine (the V6 doc shows it detected injected perturbation).
- **Pass 4:** The strange loop fix is probably applied (D1 was a focused code change).
- **Pass 5:** Railway readiness is likely 80% — the build pipeline probably works, but the SPA fallback ordering and database connection sequence may need verification.

This gives you a concrete, prioritized punch list instead of another 6-hour unbounded work session.
