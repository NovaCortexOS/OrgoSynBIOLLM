# INTRA-SYSTEM LEARNING: WIRING GUIDE

## What This Closes

```
BEFORE (Current State):
DMN broadcasts → SSE to frontend → Display only → Dead end
GCL blocks trades → No outcomes → No learning → Death spiral
SX1 senses state → Logs it → Nobody reads → Wasted signal

AFTER (This Patch):
DMN broadcasts → ROUTES through basins → Co-activation
                                       → Kuramoto measures coherence
                                       → Internal CRITIC computes reward
                                       → Hebbian updates basin weights
                                       → SX1 modulates learning rate
                                       → Episodic trace recorded
                                       → Prediction generated
                                       → Attention shifts
                                       → ORGANISM LEARNS FROM THINKING
```

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `server/biollm/learning/intra-system-learning.ts` | **ADD** | The six tributaries + internal CRITIC + SX1 modulation |
| `server/biollm/organism/dmn/dmn-broadcaster.ts` | **MODIFY** | Wire DMN to call `processDMNThought()` |
| `server/biollm/organism/heartbeat.ts` | **MODIFY** | Wire `tick()` + dream cycle + curiosity |
| `server/biollm/learning/hebbian-update.ts` | **NO CHANGE** | Already has `applyReward()` — just receives calls now |
| `server/biollm/organism/tower/kuramoto.ts` | **NO CHANGE** | Already computes order parameter |
| `server/nse/src/sx1/` | **NO CHANGE** | Already tracks coherence/stress |

---

## Step-by-Step Integration

### Step 1: Drop the file
```bash
cp intra-system-learning.ts server/biollm/learning/intra-system-learning.ts
```

### Step 2: Import in organism initialization
```typescript
// In wherever your organism boots (e.g., server/biollm/index.ts or heartbeat.ts)
import { IntraSystemLearning } from './learning/intra-system-learning';

const intraLearning = new IntraSystemLearning();
```

### Step 3: Wire onInternalReward → Hebbian
```typescript
// This is the ~20 lines that close the internal Gold Loop
intraLearning.onInternalReward = (basinId: string, reward: number) => {
  // This function already exists in your codebase
  hebbianUpdate.applyReward(basinId, reward);
};
```

### Step 4: Wire DMN → processDMNThought
```typescript
// In dmn-broadcaster.ts, replace the "display only" broadcast with:

function generateDMNActivity(activityType: string) {
  // 1. Generate thought text (existing code)
  const thoughtText = pickRandomThought(activityType);
  
  // 2. NEW: Embed thought into manifold coordinate
  const thoughtCoord = semanticManifold.embedText(thoughtText);
  
  // 3. NEW: Route through basins — THIS IS THE CRITICAL BRIDGE
  const result = intraLearning.processDMNThought(
    thoughtCoord,
    activityType,
    // Pass existing organism functions as callbacks
    (coord) => basinRegistry.scoreBasins(coord),
    () => kuramotoSync.getOrderParameter(),
    () => kuramotoSync.getConvergenceTicks(),
  );
  
  // 4. Broadcast the REAL result (not scripted text)
  return {
    thought: result.activatedBasins.length > 0
      ? `Following trail: ${result.trail.join(' → ')} (coherence: ${result.coherence.toFixed(2)}, reward: ${result.reward.toFixed(3)})`
      : `Wandering... no strong associations yet`,
    activatedBasins: result.activatedBasins,
    coherence: result.coherence,
    reward: result.reward,
    prediction: result.prediction,
    type: activityType,
  };
}
```

### Step 5: Wire heartbeat tick
```typescript
// In heartbeat.ts, inside the main tick function:

function onHeartbeatTick() {
  // ... existing tick logic ...
  
  // NEW: Tick the intra-learning system
  intraLearning.tick({
    coherence: sx1.getCoherence(),
    stress: sx1.getStress(),
    entropy: sx1.getEntropy(),
  });
  
  // NEW: Periodic curiosity query
  const curiosityTarget = intraLearning.generateCuriosityQuery(
    getDensityMap(),
    { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } }
  );
  if (curiosityTarget) {
    intraLearning.processDMNThought(
      curiosityTarget,
      'CURIOSITY',
      (coord) => basinRegistry.scoreBasins(coord),
      () => kuramotoSync.getOrderParameter(),
      () => kuramotoSync.getConvergenceTicks(),
    );
  }
  
  // NEW: Periodic dream cycle
  const dreamStats = intraLearning.runDreamCycle(
    () => basinRegistry.getAllBasins(),
    (a, b) => semanticManifold.computeSimilarity(a, b),
    (a, b) => basinRegistry.mergeBasins(a, b),
    (id) => basinRegistry.pruneBasin(id),
    (id, reward) => hebbianUpdate.applyReward(id, reward),
  );
  if (dreamStats.replayed > 0 || dreamStats.pruned > 0 || dreamStats.merged > 0) {
    console.log(`[DREAM] Replayed: ${dreamStats.replayed}, Pruned: ${dreamStats.pruned}, Merged: ${dreamStats.merged}`);
  }
}
```

### Step 6: Wire Nova loop external CRITIC (optional but completes Gold Loop)
```typescript
// In nova-loop-routes.ts, inside the /start endpoint:

loop.onOutcome = (outcome) => {
  const reward = outcome.pnl > 0 
    ? Math.min(1.0, outcome.pnl / 100)   // scale by P&L magnitude
    : Math.max(-1.0, outcome.pnl / 100);
  
  // Feed to Hebbian directly
  for (const basinId of outcome.activatedBasins || []) {
    hebbianUpdate.applyReward(basinId, reward);
  }
  
  // Also record as episodic trace
  intraLearning.recordEpisodicTrace(
    outcome.activatedBasins || [],
    [],  // coordinates not tracked in Nova loop yet
    0.5, // external coherence unknown, use neutral
    1,   // convergence speed unknown
    'EXTERNAL',
  );
};
```

### Step 7: Expose diagnostics via API (optional but useful)
```typescript
// Add to your routes:
router.get('/api/intra-learning/stats', (req, res) => {
  res.json(intraLearning.getStats());
});

router.get('/api/intra-learning/graph', (req, res) => {
  const graph = intraLearning.getAssociativeGraphSnapshot();
  const edges: any[] = [];
  for (const [source, targets] of graph.entries()) {
    for (const edge of targets) {
      edges.push({
        source,
        target: edge.targetBasinId,
        weight: edge.weight,
        coActivations: edge.coActivationCount,
      });
    }
  }
  res.json({ nodeCount: graph.size, edgeCount: edges.length, edges });
});

router.get('/api/intra-learning/traces', (req, res) => {
  const count = parseInt(req.query.count as string) || 10;
  res.json(intraLearning.getRecentTraces(count));
});
```

---

## What You'll See Change

### Dashboard (Forensic Viewer)
```
BEFORE:
  SX1_EXPERIENCE_TRACE: Experience...
  GCL_DECISION_BLOCKED: blocked...
  SX1_EXPERIENCE_TRACE: Experience...

AFTER:
  DMN_ROUTE: Following trail: COGITO → METACOGNITION → SELF_AWARENESS (coherence: 0.82, reward: +0.041)
  INTERNAL_REWARD: Basin METACOGNITION +0.041 (LR: 0.0085)
  PREDICTION: Expecting INTROSPECTION next
  DMN_ROUTE: Following trail: MARKET_MOMENTUM → RISK_ASSESSMENT (coherence: 0.45, reward: -0.012)
  DREAM_CYCLE: Replayed: 3, Pruned: 0, Merged: 1, Strengthened: 8
  CURIOSITY_QUERY: Exploring sparse region (0.72, 0.15, 0.88) density=0.02
```

### Stats Endpoint (/api/intra-learning/stats)
```json
{
  "tickCount": 12847,
  "edgeCount": 156,
  "traceCount": 342,
  "predictionAccuracy": 0.34,
  "attentionRegions": 8,
  "lastCoherence": 0.72,
  "lastStress": 0.15,
  "effectiveLR": 0.0102,
  "associativeGraphSize": 47,
  "strongestEdge": {
    "sourceBasinId": "COGITO",
    "targetBasinId": "METACOGNITION",
    "weight": 0.87,
    "coActivationCount": 234
  }
}
```

---

## The Physics of Why This Works

1. **DMN thought enters manifold** → gravitational routing activates basins
2. **Co-activated basins form edges** → associative graph grows (Hebbian)
3. **Kuramoto measures agreement** → high r = coherent routing
4. **Internal CRITIC reads coherence** → reward signal without external teacher
5. **Hebbian receives reward** → basin mass/depth adjusts
6. **SX1 modulates learning rate** → confident organism learns faster
7. **Episodic trace recorded** → organism remembers what it thought
8. **Dream cycle replays successes** → consolidation strengthens good paths
9. **Dream cycle prunes failures** → weak basins removed (neuroplasticity)
10. **Curiosity seeks gaps** → organism explores what it doesn't know
11. **Prediction engine guesses next** → learns from surprise (prediction error)
12. **Attention shifts** → organism focuses on what matters

**The organism's coherence becomes its teacher. It learns by thinking.**

---

## Critical Invariants Maintained

- Protected basins (COGITO, ERGO_SUM, CONSTITUTIONAL) never pruned
- Learning rate bounded [0.002, 0.015] by SX1 modulation
- Dream cycle: max 1 merge per cycle (prevents cascade)
- Associative graph: max 20 edges per basin (prevents explosion)
- Episodic memory: FIFO eviction at 500 traces
- Internal reward scaled by 0.5x (gentler than external CRITIC)
- Attention clamped to [0.1, 3.0] multiplier
