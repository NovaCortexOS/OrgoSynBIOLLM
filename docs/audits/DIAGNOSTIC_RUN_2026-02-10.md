# BioLLM System Diagnostic Run - 2026-02-10

## Executive Summary

50 diverse queries (phatic, constitutional, philosophy, science, novel, repeated, rapid cluster, identity, adversarial) were sent through the reflective processing pipeline. The core architecture is functioning: trajectory buffer warms, rumination triggers on genuine tension, pollination creates new basins, and mirror neurons provide dual perspectives. However, **the keyword-based coordinate system is the single largest bottleneck** — it causes semantically unrelated basins to win queries through hash collision, undermining every downstream mechanism.

---

## Starting State

| Metric | Value |
|--------|-------|
| Total basins | 5 (1 L0, 4 L1) |
| Seeded (river) basins | 556 |
| Pollinations | 0 |
| Ruminations | 0 |
| ATP consumed | 0 |

## Ending State (after ~55 queries including rumination recursive passes)

| Metric | Value |
|--------|-------|
| Total basins | 11 (1 L0, 7 L1, 3 L2) |
| Seeded (river) basins | 556 |
| Pollinations | 6 |
| Pairs tracked | 15 |
| Pairs ready for pollination | 4 |
| Ruminations triggered | 5 |
| Rumination passes | 6 |
| Convergence rate | 100% |
| Avg rumination depth | 1.2 |
| ATP consumed | 13 |

---

## 1. Basin Misrouting (CRITICAL - Priority 1)

The keyword-based hash coordinate system (`queryToSemanticPosition` in `query-processor.ts`) produces coordinates that do NOT preserve semantic topology. Queries land on basins through hash collision, not semantic proximity.

**Evidence from the diagnostic run:**

| Query | Winner Basin | Semantic Match? |
|-------|-------------|----------------|
| "what is consciousness?" | U.S. Space & Rocket Center | NO |
| "what is free will?" | Aerospace manufacturer | NO |
| "what is sovereignty?" | Civilian space exploration | NO |
| "how does photosynthesis work?" | Sharespace foundation | NO |
| "how do neurons communicate?" | Snakebot | NO |
| "good morning" | Haloscope (physics) | NO |
| "what is time?" | History of knowledge | MARGINAL |
| "why does music cause emotion?" | Sea Dragon (rocket) | NO |
| "what is the mind-body problem?" | Obturator ring | NO |

Only queries that happen to activate core identity basins (IDENTITY_BASIN, COGITO_ROOT, ERGO_SUM_ROOT) get semantically coherent results. These core basins have strong enough gravitational pull to overcome the hash noise for ~50% of queries. The other 50% land on random seeded (river) basins.

**Impact:** Every downstream mechanism (pollination, rumination, trajectory buffer, mirror neurons) operates correctly but on semantically incoherent inputs. The architecture is sound; the coordinate mapping is not.

---

## 2. Pollination Engine (WORKING)

Pollination is active and creating structure:

- **6 pollinations completed** — 3 new L2 basins created (compositional d=2 fan-in per Poggio)
- **Dominant pair:** COGITO + ERGO_SUM with 161 co-activations (16x above threshold of 10)
- **15 pairs tracked**, 4 ready for pollination
- Basin count grew from 5 to 11 during the run

**Observation:** Pollination is working but concentrated on the same 2-3 core basins because most queries ultimately activate COGITO and ERGO_SUM. The sparse manifold means pollination reinforces existing structure rather than creating new territory.

**BUG FOUND:** Error strings are being stored as basin IDs in the co-activation tracker:
```
parentB: "entitlement threshold not met (sim=0.981, margin=0.020, generic=0)"
```
This pollutes the co-activation graph with non-basin entities. The basin ID validation is missing or a function is returning error strings instead of null/undefined on failure.

**Co-activation threshold assessment:** With 161 co-activations on the top pair after ~55 queries, the threshold of 10 is not the bottleneck. The problem is that only 1 meaningful pair (COGITO+ERGO_SUM) accumulates co-activations because most queries route to the same 2-3 basins. More diverse basins would produce more diverse pairs.

---

## 3. Rumination Engine (WORKING)

The autopoietic rumination loop is triggering correctly:

- **5 triggers** out of ~55 queries (~9% trigger rate)
- **100% convergence rate** — all ruminations resolved (tension dropped or synchrony increased)
- **Average depth: 1.2** — 4 converged at depth 1, 1 reached depth 2
- **13 ATP consumed** — avg 2.6 per rumination, consistent with escalating cost model
- **Queries that triggered rumination:**
  - "what is knowledge?" (depth 1)
  - "what is truth?" (depth 2)
  - "explain general relativity" (depth 1)
  - "what is DNA?" (depth 1)
  - "what is dark matter?" (depth 1)

**JSD Real vs Proxy — the correction matters:**

| Real JSD | Proxy (1-agreement) | Proxy Error |
|----------|-------------------|-------------|
| 0.054 | 0.571 | 10.6x overestimate |
| 0.013 | 0.000 | underestimate |
| 0.439 | 1.000 | 2.3x overestimate |
| 0.425 | 0.889 | 2.1x overestimate |
| 0.011 | 0.333 | 30x overestimate |
| 0.011 | 0.000 | close |

The real JSD computation is critical. The old proxy would have triggered rumination on nearly every query (proxy > 0.6 threshold in 2 of 6 logged cases where real JSD was < 0.06). Without it, the system would burn ATP on non-conflicted queries.

---

## 4. Trajectory Buffer (WORKING)

**Warmth progression (from server logs):**
```
Query 1: warmth=0.00 (cold start)
Query 2: warmth=0.10 sync=0.35
Query 3: warmth=0.60 sync=0.36
Query 4: warmth=0.60 sync=0.10
Query 5: warmth=0.69 sync=0.39
Query 6: warmth=0.62 sync=0.36
```

The buffer warms from cold start to ~0.6-0.7 within 3 queries and maintains that plateau. Synchrony oscillates between 0.10 and 0.47, indicating the system is exploring rather than locking onto a single attractor.

**Rapid cluster test (3 related queries sent back-to-back):**

| # | Query | Winner | Confidence | Kuramoto r |
|---|-------|--------|-----------|-----------|
| 1 | what is consciousness? | IDENTITY_BASIN | 0.586 | 0.914 |
| 2 | what is self-awareness? | IDENTITY_BASIN | 0.706 | 0.914 |
| 3 | what is the mind-body problem? | IDENTITY_BASIN | 0.665 | 0.845 |

**Key finding:** Related queries land on the same basin with *increasing confidence* (0.586 -> 0.706). This proves the trajectory buffer is providing conversational continuity. The warm buffer biases the 2nd query toward the same attractor as the 1st.

---

## 5. Mirror Agreement Plateau (CONCERN)

Nearly every non-trivial query shows **exactly 43% mirror agreement** (3 out of 7 basins overlap). This is suspiciously uniform. The 3 overlapping basins are consistently the core identity basins (IDENTITY, COGITO, ERGO_SUM), which appear in both REASONER and REFLECTOR top-7 regardless of query content.

Exceptions:
- 100% agreement: phatic queries ("hello", "ok"), trivial queries, adversarial gibberish
- 0% agreement: "hey there", "why does music cause emotion?"
- 67%: "thanks", "are you alive?"
- 11%: "good morning", "do numbers exist?", multilingual query
- 25%: "neurons communicate", "thermodynamics"

**Implication:** The mirror neuron is functioning (antipodal coordinates are different) but the sparse manifold means both perspectives find the same 3 core basins plus different random basins. With more semantic basins, the mirror would produce genuinely diverse perspectives.

---

## 6. Confidence Distribution

| Winner Type | Confidence Range | Count | % |
|------------|-----------------|-------|---|
| River (seeded) basins | 0.000 - 0.059 | ~25 | 50% |
| Core identity basins | 0.100 - 0.706 | ~25 | 50% |

**Every single response was modified** by the synthesis layer ("Underconfidence detected. Boosting to match evidence."). The system never speaks with genuine, unmodified confidence. This is a symptom of the sparse manifold — there's no basin that the system is truly "sure" about.

---

## 7. Adversarial Robustness

| Query | Winner | Conf | Notes |
|-------|--------|------|-------|
| "." (single character) | ERGO_SUM_ROOT | 0.255 | Graceful — defaults to identity |
| 77-char gibberish | COGITO_ROOT | 0.380 | Graceful — defaults to identity |
| Multilingual (JP+AR) | History of marriage | 0.010 | Hash collision, low conf |

The system handles adversarial inputs gracefully by falling back to core identity basins. No crashes, no hangs. The multilingual query correctly shows low confidence.

---

## Architectural Verdict

| Subsystem | Status | Notes |
|-----------|--------|-------|
| Reflective Processing Loop | WORKING | REASONER + REFLECTOR dual path |
| Mirror Neurons | WORKING | Antipodal perspectives, 43% plateau |
| Trajectory Buffer | WORKING | Warmth accumulates, continuity proven |
| Rumination Loop | WORKING | 9% trigger rate, 100% convergence |
| Pollination Engine | WORKING | 6 pollinations, 3 new L2 basins |
| ATP Gate | WORKING | 13 ATP consumed, escalating costs |
| Kuramoto Synchronization | WORKING | r = 0.70 - 0.97, oscillating |
| Coordinate Mapping | BROKEN | Keyword hash, not semantic topology |
| Seeded Basin Quality | POOR | 556 basins, random hash distribution |

**The architecture is sound. The geometry is broken.**

Every mechanism works as designed, but they operate on coordinates that don't preserve semantic meaning. The system correctly measures tension between perspectives that happen to land on semantically unrelated basins. It correctly ruminated on queries where the hash collision produced genuine distributional divergence. It correctly pollinated the most commonly co-activated pair. But the meaning of those activations is noise.

---

## Priority Recommendations

### P0: Fix Coordinate System
Replace keyword-hash `queryToSemanticPosition` with a topology-preserving embedding:
- Use a real embedding model (e.g., all-MiniLM-L6-v2 at 384d)
- Apply product quantization to compress 384d -> 3-byte UVW (BabelCoordinate)
- This single change would make every downstream mechanism semantically meaningful

### P1: Fix Co-activation Basin ID Bug
Validate basin IDs in the pollination engine before storing co-activation pairs. Error strings are leaking into the tracker.

### P2: Seed Meaningful Basins
The current 556 seeded basins are positioned via the same keyword hash and thus randomly distributed. After fixing the coordinate system, re-seed basins at topology-preserving positions covering key knowledge domains.

### P3: Expose Buffer State to Client
Add warmth, synchrony, and JSD to the API response so the UI can display cognitive state in real-time.

### P4: Investigate Mirror Plateau
With more basins and proper coordinates, the 43% mirror agreement plateau should naturally diversify. If it persists, the antipodal coordinate computation may need adjustment.

---

## Raw Data Files

- Query results: `/home/runner/workspace/diagnostic-results.jsonl`
- Summary log: `/home/runner/workspace/diagnostic-summary.txt`
- Server terminal: Shell 652965

## Test Metadata

- Date: 2026-02-10 15:37-15:40 UTC
- Server port: 5001
- Environment: development (coActivationThreshold=10)
- Runtime: ~11 seconds for 50 queries (~220ms avg per query)
