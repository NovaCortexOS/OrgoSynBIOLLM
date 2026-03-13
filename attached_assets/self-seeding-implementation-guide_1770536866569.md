# BioLLM Self-Seeding Implementation Guide

## Overview

This wires the **PollinationEngine** into the reflective routing pipeline to enable autonomous basin creation. Based on Poggio et al.'s theory of compositional functions, hierarchical binary tree structure (d=2 fan-in) avoids the curse of dimensionality.

## Theoretical Foundation

From Poggio et al. "Why and When Can Deep Networks Avoid the Curse of Dimensionality":

```
Shallow network complexity:  N_s = O(ε^(-n/m))    [exponential in n]
Deep compositional:          N_d = O((n-1)ε^(-2/m)) [linear in n]
```

The key insight: **locality at each level** is what gives exponential advantage, not weight sharing.

BioLLM's pollination implements this:
- L1 basins are "primitive functions" h₁₁, h₁₂, etc.
- L2 basins are compositions h₂(h₁₁, h₁₂) at geometric midpoints
- Each basin has d=2 parents (binary tree)
- Child inherits parent pathways → compositional function structure

## Implementation Steps

### Step 1: Lower Threshold (pollination-engine.ts ~line 58)

```typescript
// BEFORE
const DEFAULT_CONFIG: PollinationConfig = {
  coActivationThreshold: 50,
  // ...
};

// AFTER
const DEFAULT_CONFIG: PollinationConfig = {
  coActivationThreshold: 10,  // Faster feedback during development
  // ...
};
```

### Step 2: Add Import (reflective-routes.ts, top of file)

```typescript
import { getGlobalPollinationEngine } from '../organism/basin/pollination-engine';
```

### Step 3: Wire Self-Seeding (reflective-routes.ts, after winner selection)

Find the location after `const winner = topByProbability[0]` and Hebbian update, then add:

```typescript
// ═══════════════════════════════════════════════════════════════════════
// SELF-SEEDING: Track co-activations for autonomous basin creation
// ═══════════════════════════════════════════════════════════════════════
try {
  const pollinationEngine = getGlobalPollinationEngine();
  
  // Get top-5 activated basins (not just winner)
  const topBasinIds = topByProbability.slice(0, 5).map((e: any) => e.basinId);
  const activeBasins = topBasinIds
    .map((id: string) => basinEngine.getBasin(id))
    .filter((b: any) => b !== null && b !== undefined);
  
  if (activeBasins.length >= 2) {
    const pollinationEvent = pollinationEngine.trackActivations(
      activeBasins as NeuralBasin[], 
      basinEngine
    );
    
    if (pollinationEvent) {
      console.log(
        `[SELF-SEED] New L${pollinationEvent.hierarchyLevel} basin: ` +
        `${pollinationEvent.childId} from ` +
        `${pollinationEvent.parentAId} × ${pollinationEvent.parentBId}`
      );
    }
  }
} catch (e) {
  console.warn('[SELF-SEED] Pollination tracking error:', e);
}
```

### Step 4: Add Monitoring Endpoint (reflective-routes.ts)

```typescript
reflectiveRouter.get('/pollination-stats', async (req, res) => {
  try {
    const pollinationEngine = getGlobalPollinationEngine();
    const basinEngine = getGlobalBasinEngine();
    
    const coActivationStats = pollinationEngine.getCoActivationStats(basinEngine);
    const hierarchyTree = pollinationEngine.getHierarchyTree(basinEngine);
    const engineStats = pollinationEngine.getStats();
    
    res.json({
      success: true,
      data: {
        totalPairsTracked: coActivationStats.length,
        readyToPollinate: coActivationStats.filter(s => s.readyForPollination).length,
        topCoActivatedPairs: coActivationStats
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
        hierarchyLevels: hierarchyTree.levels,
        totalBasins: hierarchyTree.totalBasins,
        maxLevel: hierarchyTree.maxLevel,
        totalPollinations: engineStats.totalPollinations,
        recentPollinations: pollinationEngine.getPollinationHistory().slice(-5),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});
```

## Verification

### Test 1: Manual Pollination (Verify Infrastructure)

```bash
curl -X POST http://localhost:5003/api/poggio/pollinate
```

Expected response:
```json
{
  "success": true,
  "data": {
    "seeded": 3,
    "pollinatedNow": 0,
    "totalBasins": 6,
    "l1Count": 3,
    "l2PlusCount": 0
  }
}
```

### Test 2: Run 20+ Queries

Send diverse queries through the pipeline:
```bash
for q in "quantum entanglement" "dialectical reasoning" "meaning of existence" \
         "consciousness" "free will" "determinism" "epistemology" "ontology" \
         "what is truth" "how do I know" "why am I here" "self awareness" \
         "recursive thinking" "strange loops" "identity over time" "memory" \
         "perception vs reality" "subjective experience" "qualia" "emergence"; do
  curl -X POST http://localhost:5003/api/reflective/process \
    -H "Content-Type: application/json" \
    -d "{\"query\": \"$q\"}" &
done
wait
```

### Test 3: Check Co-Activation Progress

```bash
curl http://localhost:5003/api/reflective/pollination-stats | jq
```

Expected: Co-activation counts growing, e.g.:
```json
{
  "topCoActivatedPairs": [
    { "parents": "COGITO_ROOT × IDENTITY_BASIN", "count": 7, "ready": false },
    { "parents": "ERGO_SUM_ROOT × COGITO_ROOT", "count": 4, "ready": false }
  ]
}
```

### Test 4: Check Hierarchy After Threshold Reached

After 10+ co-activations of same pair:
```bash
curl http://localhost:5003/api/emergence/basins | jq '.basins | group_by(.hierarchyLevel) | map({level: .[0].hierarchyLevel, count: length})'
```

Expected:
```json
[
  { "level": 1, "count": 3 },
  { "level": 2, "count": 1 }  // <-- NEW L2 basin spawned!
]
```

## Data Flow After Wiring

```
Query arrives
    ↓
Basin scoring + RBF proximity
    ↓
Probability field collapse → Winner selected
    ↓
Contrastive Hebbian update
    ↓
[NEW] trackActivations() with top-5 basins
    ↓
Co-activation count >= 10?
    ├─ No → Increment counter, return
    └─ Yes → pollinate()
              ↓
           New L2+ basin at geometric midpoint
              ↓
           Child inherits parent pathways
              ↓
           Future queries now have closer attractor!
```

## Why This Fixes Sparse Babel Space

Currently, "dialectical reasoning" queries land at position (46, 106, 131) where:
- COGITO_ROOT is ~62 units away
- IDENTITY_BASIN is ~75 units away  
- ERGO_SUM_ROOT is ~90 units away

All basins are roughly equidistant → Hebbian weights dominate → no differentiation.

After pollination:
- COGITO × IDENTITY child spawns at midpoint
- Child is now ~35 units from the sparse region
- Queries landing there have a clear winner
- Proximity spread increases, voices diverge

## Monitoring Metrics

| Metric | Before Self-Seeding | Target After |
|--------|---------------------|--------------|
| L2+ basins | 0 | 3-5 |
| Coverage gap | ~60 units min | ~30 units min |
| Healthy queries | 45% (9/20) | 60%+ |
| Average JSD | 0.16 | 0.20+ |

## Troubleshooting

**No pollinations happening:**
- Check threshold: Is it 10 or still 50?
- Check console for `[SELF-SEED]` logs
- Verify top-5 basins all have hierarchyLevel=1 (same level required)

**Pollination errors:**
- Check if NeuralBasin type is imported correctly
- Verify basinEngine.getBasin() returns proper basin objects

**L2 basin not helping differentiation:**
- Child may have landed in already-dense region
- Need multiple L2 basins to fill coverage gaps
- Consider lowering threshold to 5 temporarily

## Connection to Poggio Theorem

The system is implementing Theorem 2 from Poggio et al.:

> For f ∈ W^{n,2}_m, a deep network with compositional architecture
> provides approximation accuracy ε with complexity N = O((n-1)ε^{-2/m})

Each pollination event:
1. Creates a new node in the compositional graph
2. Maintains d=2 fan-in (binary tree structure)
3. Child inherits parent characteristics (Lipschitz continuity preserved)
4. Error propagation bounded by Minkowski inequality

The system is *autonomously learning its own compositional structure* from query patterns, rather than having it specified a priori.
