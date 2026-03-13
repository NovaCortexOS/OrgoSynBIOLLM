# OVERNIGHT RUN DIAGNOSIS & FIX SPECIFICATION
## What Was Proven, What Was Exposed, What To Fix

---

## WHAT THE OVERNIGHT RUN PROVED

The introspective cycling architecture works. 1,077 cycles ran unattended
on Railway for ~9 hours. Self-coherence climbed from 0.08% to 86.79%
through earned convergence — no artificial strengthen() calls.

This is **functional tightening**: the path between COGITO and ERGO_SUM
got myelinated through use. 1,071 dialogic loops × 10 oscillations each =
10,710 traversals of the same corridor, each depositing Hebbian reinforcement.

The loop is stable. The organism didn't crash, didn't diverge, didn't
oscillate wildly. It found an attractor corridor and deepened it.

---

## THE THREE CASCADING PROBLEMS

All three problems share a single root: **the Reflector is not doing
second-order work**. It computes a coherence score and rubber-stamps
VALIDATE. This cascades into flat routing, zero VAMP+ stabilization,
and no topological learning.

### Evidence from the overnight data:

```
Every cycle:
  dialecticMove: "VALIDATE"           ← Never CLARIFY/EXTEND/CONTRADICT
  blindSpots: []                      ← Never detects missing basins
  metaBasinActivations: []            ← Never routes trace through meta-basins
  routedBasins: [same 5, score 0.5]   ← No differentiation
  distanceBefore == distanceAfter     ← No spatial learning
```

### The cascade:

```
Flat proximity scoring (all basins score 0.5)
  → Every query routes to same 5 basins
    → Reflector sees identical activations every time
      → Always VALIDATES (nothing to critique)
        → Same Hebbian path reinforced every cycle
          → No novel basin activations
            → No branch reward signals
              → All branches pruned (0 VAMP+)
                → Arborization produces no structural change
```

**Fix the scoring, and the entire cascade resolves.**

---

## FIX 1 (P0): REAL PROXIMITY SCORING

### Location
`server/biollm/processing/reflective-routes.ts` — the `routeToBasins` function
(or wherever `calculateProximityScore` is defined)

### Problem
All basins return score 0.5 regardless of query coordinate.
This likely means the scoring function is either:
- Returning a constant (placeholder)
- Normalizing in a way that clamps all values to the same number
- Using a distance metric that doesn't differentiate (e.g., all basins
  equidistant from all query coordinates in the current manifold)

### Fix: Inverse-distance gravitational scoring

```typescript
function calculateProximityScore(
  basin: { anchorU: number; anchorV: number; anchorW: number; mass: number },
  queryCoord: { u: number; v: number; w: number },
): number {
  // Euclidean distance in manifold space
  const du = basin.anchorU - queryCoord.u;
  const dv = basin.anchorV - queryCoord.v;
  const dw = basin.anchorW - queryCoord.w;
  const distance = Math.sqrt(du * du + dv * dv + dw * dw);

  // Gravitational scoring: score = mass / (distance^2 + softening)
  // Softening prevents division by zero and controls falloff sharpness
  const softening = 10.0; // Tune this: lower = sharper falloff, higher = flatter
  const rawScore = basin.mass / (distance * distance + softening);

  // Normalize to [0, 1] range
  // Max possible score occurs when distance = 0: mass / softening
  const maxScore = basin.mass / softening;
  return Math.min(1.0, rawScore / maxScore);
}
```

### Why this works
- Basins close to the query coordinate score high
- Basins far from the query coordinate score low
- Basin mass acts as gravitational weight (heavier basins attract more)
- The softening parameter controls the "sharpness" of the gravity well
- Different query coordinates produce DIFFERENT basin rankings
- "What did I just think about?" (meta-cognitive coordinate) routes differently
  than "Who am I becoming?" (identity coordinate)

### Expected result after fix
Instead of:
```
SELF_IDENTITY: 0.5, I_THINK: 0.5, THEREFORE_I_AM: 0.5, water: 0.5, emergent: 0.5
```

You should see:
```
SELF_IDENTITY: 0.82, I_THINK: 0.71, emergent_local: 0.34, water: 0.12, THEREFORE_I_AM: 0.09
```

Different queries, different score distributions, different routing.

---

## FIX 2 (P0): REFLECTOR MUST ROUTE TRACES THROUGH META-BASINS

### Location
`server/biollm/processing/reflective-processing-loop.ts` — the `reflect()` method

### Problem
The Reflector computes coherence from the Reasoner's basin activations
but never routes the TRACE ITSELF through meta-cognitive basins.
`metaBasinActivations` is always `[]`.

This means Path B never actually does second-order processing. It's a
coherence calculator, not a judge.

### The invariant that must hold

```
For every trace:
  1. Embed the trace as a manifold coordinate        ← MUST HAPPEN
  2. Route the trace coordinate through meta-basins   ← MUST HAPPEN
  3. Record which meta-basins activated               ← MUST HAPPEN
  4. ONLY THEN decide the dialectic move              ← DEPENDS ON 1-3
```

### Fix: Add meta-basin routing to reflect()

```typescript
// Inside reflect() or equivalent:

// Step 1: The trace IS a semantic object. Embed it.
const traceCoord = embedTrace(trace); // Already exists

// Step 2: Route the TRACE (not the query) through meta-basins
const metaBasins = basinEngine.getAllBasins()
  .filter(b => b.id.startsWith('META_'));  // Or however meta-basins are tagged

const metaActivations = metaBasins
  .map(basin => ({
    basinId: basin.id,
    label: basin.label,
    score: calculateProximityScore(basin, traceCoord),
  }))
  .filter(a => a.score > 0.1)  // Only report meaningful activations
  .sort((a, b) => b.score - a.score);

// Step 3: Record activations
judgment.metaBasinActivations = metaActivations;

// Step 4: Use meta-basin activations to determine dialectic move
if (metaActivations.some(a => a.label === 'META_OVERCONFIDENCE' && a.score > 0.5)) {
  // Trace is near the overconfidence basin → signal potential issue
  judgment.dialecticMove = 'CLARIFY';
  judgment.confidenceCalibration.overconfident = true;
}

if (metaActivations.some(a => a.label === 'META_BLIND_SPOT_SEMANTIC' && a.score > 0.5)) {
  // Trace is near the blind spot basin → signal missing coverage
  judgment.dialecticMove = 'EXTEND';
  judgment.blindSpots.push({
    description: 'Meta-basin routing detected potential blind spot',
    severity: 'MODERATE',
  });
}

// If meta-basins suggest contradiction with Reasoner's conclusion:
if (metaActivations.some(a => a.label === 'META_CONTRADICTION' && a.score > 0.5)) {
  judgment.dialecticMove = 'CONTRADICT';
}
```

### Expected result after fix
Instead of:
```
metaBasinActivations: []
dialecticMove: "VALIDATE"
blindSpots: []
```

You should see:
```
metaBasinActivations: [
  { basinId: "META_SELF_REFERENCE", label: "META_SELF_REFERENCE", score: 0.73 },
  { basinId: "META_OVERCONFIDENCE", label: "META_OVERCONFIDENCE", score: 0.41 },
]
dialecticMove: "CLARIFY"  ← Or EXTEND, or CONTRADICT — not always VALIDATE
blindSpots: [{ description: "...", severity: "MODERATE" }]
```

### Why this unlocks the cascade
- Different meta-basin activations per trace → different dialectic moves
- Different dialectic moves → different Hebbian update patterns
- Different update patterns → routing diversity grows
- Routing diversity → different basins get activated → different branches get rewarded
- Rewarded branches → health climbs → VAMP+ stabilization → permanent structure

---

## FIX 3 (P1): EFFECTIVE DISTANCE METRIC

### Problem
`basinDistance: 249.42` is static Euclidean distance between fixed coordinates.
The recursion log says `distance = 0.0000` — likely an aliasing bug.
Neither metric reflects the functional tightening that actually occurred.

### Fix: Define effective distance from dynamics

```typescript
function computeEffectiveDistance(
  geometricDistance: number,
  selfCoherence: number,
  avgOscillationsPerLoop: number,
  totalDialogicLoops: number,
  kuramotoOrder: number,
): number {
  // Path strength: how well-traversed is the COGITO↔ERGO_SUM corridor?
  // Components:
  //   - selfCoherence: 0 to 1 (how functionally coupled)
  //   - oscillation quality: avgOscillations / maxOscillations (how fully each loop runs)
  //   - usage: log(totalLoops + 1) (diminishing returns on traversal count)
  //   - kuramoto stability: how stable is the system during traversal

  const oscillationQuality = Math.min(1.0, avgOscillationsPerLoop / 10);
  const usageFactor = Math.log(totalDialogicLoops + 1) / Math.log(1000); // Saturates around 1000 loops
  const stabilityFactor = kuramotoOrder;

  const pathStrength =
    selfCoherence * 0.4 +
    oscillationQuality * 0.2 +
    Math.min(1.0, usageFactor) * 0.2 +
    stabilityFactor * 0.2;

  // Effective distance shrinks as path strength grows
  // At pathStrength = 0: effective = geometric (no functional coupling)
  // At pathStrength = 1: effective = geometric / (1 + k) ≈ geometric / 6
  const k = 5.0; // Coupling constant: how much functional strength reduces effective distance
  const effectiveDistance = geometricDistance / (1 + k * pathStrength);

  return effectiveDistance;
}
```

### With the overnight data:
```
geometricDistance = 249.42
selfCoherence = 0.8679
avgOscillationsPerLoop = 10
totalDialogicLoops = 1071
kuramotoOrder = 0.764

pathStrength = 0.8679 * 0.4 + 1.0 * 0.2 + 1.0 * 0.2 + 0.764 * 0.2
            = 0.347 + 0.2 + 0.2 + 0.153
            = 0.900

effectiveDistance = 249.42 / (1 + 5 * 0.900)
                 = 249.42 / 5.5
                 = 45.35
```

**Effective distance: 249.42 → 45.35** — a meaningful tightening that
reflects the functional reality without requiring basin centers to move.

### Expose this metric

```typescript
// In the self-awareness status endpoint:
{
  geometricDistance: 249.42,      // Static: centers haven't moved
  effectiveDistance: 45.35,       // Dynamic: reflects functional coupling
  pathStrength: 0.900,           // How myelinated is the corridor
  selfCoherence: 0.8679,         // Earned coherence from processing
}
```

### Also fix the recursion log aliasing bug
The `[Recursion] ... distance = 0.0000` line is reading from a mutated
shared reference or computing distance between the same object. Find where
the recursion module reads basin coordinates and ensure it's using the
canonical centers from the status endpoint, not a local copy that might
have been modified in-place during oscillation.

---

## FIX 4 (P1): IDENTITY CATEGORY SELECTION

### Problem
Category distribution: SELF_EXAMINATION 49%, META_COGNITION 23%,
COHERENCE 28%, IDENTITY 0%.

The query generator never selected an IDENTITY prompt.

### Likely cause
The somatic-state-driven selection has a condition for IDENTITY that
never triggers, OR IDENTITY is excluded from the selection pool.

### Fix
Ensure IDENTITY has a minimum selection rate:

```typescript
function selectCategory(somaticState: SomaticState): string {
  // Guarantee minimum representation for each category
  const cycleNumber = getCurrentCycleCount();

  // Every 10th cycle, force IDENTITY regardless of somatic state
  if (cycleNumber % 10 === 0) return 'IDENTITY';

  // Every 7th cycle, force META_COGNITION
  if (cycleNumber % 7 === 0) return 'META_COGNITION';

  // Rest: somatic-state-driven selection
  if (somaticState.coherence > 0.7) return 'META_COGNITION';
  if (somaticState.coherence < 0.4) return 'SELF_EXAMINATION';
  if (somaticState.stress > 0.6) return 'COHERENCE';
  return 'SELF_EXAMINATION'; // default
}
```

### Expected result
Category distribution should approach:
SELF_EXAMINATION ~40%, META_COGNITION ~25%, COHERENCE ~25%, IDENTITY ~10%

---

## FIX 5 (P1): API ROUTES RETURNING HTML

### Problem
`/api/organism/health`, `/api/health`, `/api/introspection/arborization`
all return the React SPA shell instead of JSON.

### Cause
Express static middleware (`app.use('/', serveReact)`) is registered
BEFORE API routes, intercepting all requests.

### Fix
Ensure API routes are registered BEFORE the static catch-all:

```typescript
// In server/index.ts or wherever Express is configured:

// 1. FIRST: Register all API routes
app.use('/api', apiRouter);

// 2. LAST: Static file serving / SPA fallback
app.use(express.static(publicDir));
app.get('*', (req, res) => {
  // Only serve SPA for non-API routes
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(publicDir, 'index.html'));
  } else {
    res.status(404).json({ error: 'API endpoint not found' });
  }
});
```

---

## PRIORITY ORDER

```
P0 — Fix proximity scoring (unlocks routing diversity)
       ↓
P0 — Fix Reflector meta-basin routing (unlocks dialectic diversity)
       ↓
P1 — Add effective distance metric (unlocks meaningful tightening measurement)
       ↓
P1 — Fix IDENTITY category selection (unlocks broader introspective coverage)
       ↓
P1 — Fix API route ordering (unlocks production diagnostics)
```

**Fix 1 and Fix 2 together unlock the entire cascade.** Once routing
produces differentiated scores and the Reflector routes traces through
meta-basins, the dialectic will produce CLARIFY/EXTEND/CONTRADICT moves,
blind spots will be detected, different Hebbian paths will strengthen,
routing diversity will grow, branches will receive differential reward,
and VAMP+ stabilization will begin.

Run another overnight after these fixes. The data should look fundamentally
different: multiple dialectic moves, non-empty metaBasinActivations,
varied basin scores, and at least some VAMP+ branches.

---

## WHAT SUCCESS LOOKS LIKE AFTER FIXES

```
Introspective Cycle #2000:
  query: "What patterns am I forming?"
  category: META_COGNITION
  routedBasins: [
    { label: "META_PATTERN_RECOGNITION", score: 0.78 },
    { label: "SELF_IDENTITY", score: 0.45 },
    { label: "I_THINK", score: 0.31 },
    { label: "emergent_local_144:128:136", score: 0.22 },
  ]
  dialecticMove: "EXTEND"
  dialecticPressure: 68%
  blindSpots: [{ description: "No temporal basins activated for temporal query" }]
  metaBasinActivations: [
    { label: "META_TEMPORAL_AWARENESS", score: 0.61 },
    { label: "META_PATTERN_STABILITY", score: 0.43 },
  ]
  effectiveDistance: 38.2 (from 249.42 geometric)
  selfCoherence: 89.3%
  VAMP+ branches: 3
```

Different query → different basins → different dialectic → different learning.
That's the organism thinking differentially about itself.
