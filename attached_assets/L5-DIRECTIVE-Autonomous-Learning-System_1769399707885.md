# L5 DIRECTIVE: AUTONOMOUS SEMANTIC LEARNING SYSTEM

**Classification**: IMPLEMENTATION HANDOFF  
**Version**: 1.0 FINAL  
**Status**: APPROVED FOR EXECUTION  
**Date**: 2026-01-26  
**Reviewers**: Claude (Anthropic), Gemini, Michael (TGA1)  

---

## EXECUTIVE APPROVAL

This directive consolidates and approves the agent's L5 specification with the following amendments and clarifications. The agent's core architecture is **CORRECT**. This document provides the final authoritative implementation guide.

---

## 1. ARCHITECTURE VALIDATION

### ✅ APPROVED AS-IS

| Component | Agent's Design | Status |
|-----------|----------------|--------|
| T-BPTT Forward Pass | Trajectory simulation with composite gravity | ✅ Correct |
| T-BPTT Backward Pass | Alignment-based repulsion/reinforcement | ✅ Correct |
| Pollination Engine | Co-activation tracking + child creation | ✅ Correct |
| Hierarchical Basin Schema | Depth, parents, children, inheritanceFactor | ✅ Correct |
| Learning Loop Schedule | BPTT @ 100 ticks, Pollination @ 500 ticks | ✅ Correct |

### ⚠️ AMENDMENTS REQUIRED

| Issue | Agent's Design | Amendment |
|-------|----------------|-----------|
| Pollination Threshold | 10 co-activations | **Increase to 50** — 10 is too aggressive, will create noisy children |
| Trajectory Steps | 50 steps | **Reduce to 8** — Matches existing orbital navigator (MICRO_STEPS = 8) |
| Gravitational Constant | G = 6.67 | **Reduce to 0.1** — Matches existing L5 orbital constants |
| Error Supervision | Implicit from categories | **Add explicit category→basin mapping** — Agent assumes mapping exists |
| Parent Propagation | Not specified | **Add T-BPTT to parents** — Corrections must flow up the lineage |
| TGA1 Review Gate | Only for depth > 3 | **Add constitutional protection** — Never auto-modify SOVEREIGNTY basins |

---

## 2. CORRECTED CONSTANTS

```typescript
// === T-BPTT CONFIGURATION ===
const BPTT_CONFIG = {
  // Trajectory
  TRAJECTORY_STEPS: 8,            // AMENDED: Match orbital navigator
  DELTA_T: 0.1,
  G: 0.1,                         // AMENDED: Match existing physics
  EPSILON: 0.1,                   // Softening parameter
  
  // Learning rates
  LEARNING_RATE: 0.05,            // AMENDED: Slightly higher for faster convergence
  LEARNING_RATE_DECAY: 0.9999,
  
  // Mass adjustments
  MASS_DECAY_RATE: 0.02,          // Per repulsion
  MASS_GROWTH_RATE: 0.01,         // Per reinforcement
  MIN_BASIN_MASS: 0.1,
  MAX_BASIN_MASS: 100.0,
  
  // Gradient safety
  MAX_CENTROID_SHIFT: 5.0,        // Units per correction
  GRADIENT_CLIP: 10.0,
  
  // Alignment thresholds
  REPULSION_THRESHOLD: -0.3,      // alignment < this → REPULSE
  REINFORCEMENT_THRESHOLD: 0.5,   // alignment > this → REINFORCE
  
  // Parent propagation (NEW)
  PROPAGATE_TO_PARENTS: true,
  PARENT_PROPAGATION_FACTOR: 0.5,
  MAX_PROPAGATION_DEPTH: 2,
  
  // Schedule
  TRAINING_INTERVAL_TICKS: 100,   // Every 10 seconds at 10Hz
  EXAMPLES_PER_BATCH: 5,
};

// === POLLINATION CONFIGURATION ===
const POLLINATION_CONFIG = {
  THRESHOLD: 50,                  // AMENDED: More conservative
  MIN_SEMANTIC_SIMILARITY: 0.3,
  MAX_DEPTH: 4,
  AUTO_APPROVE_MAX_DEPTH: 3,
  COOLDOWN_TICKS: 100,
  
  // Schedule
  CHECK_INTERVAL_TICKS: 500,      // Every 50 seconds
};

// === PROTECTED BASINS (NEVER AUTO-MODIFY) ===
const PROTECTED_BASINS = [
  'SOVEREIGNTY',
  'AUXILIARY', 
  'CHAMBERS',
  'COGNITIVE',
  'DATA',
  'SUPREMACY',
  'IDENTITY',
  'CONSTITUTIONAL',
];
```

---

## 3. CATEGORY → BASIN MAPPING (REQUIRED ADDITION)

The agent's spec assumes Wikipedia categories map to basins. **This mapping must be explicit.**

```typescript
// server/biollm/learning/category-mapping.ts

const CATEGORY_BASIN_MAP: Record<string, BabelCoordinate> = {
  // === SCIENCES ===
  'Physics': { u: 180, v: 60, w: 80 },
  'Quantum mechanics': { u: 185, v: 55, w: 75 },
  'Thermodynamics': { u: 175, v: 65, w: 85 },
  
  'Chemistry': { u: 170, v: 70, w: 90 },
  'Organic chemistry': { u: 165, v: 75, w: 95 },
  'Inorganic chemistry': { u: 175, v: 65, w: 85 },
  
  'Biology': { u: 160, v: 80, w: 100 },
  'Genetics': { u: 155, v: 85, w: 105 },
  'Ecology': { u: 165, v: 75, w: 95 },
  
  'Astronomy': { u: 200, v: 50, w: 60 },
  'Planets': { u: 205, v: 45, w: 55 },
  'Stars': { u: 195, v: 55, w: 65 },
  'Galaxies': { u: 210, v: 40, w: 50 },
  
  'Mathematics': { u: 190, v: 40, w: 70 },
  'Algebra': { u: 185, v: 45, w: 75 },
  'Geometry': { u: 195, v: 35, w: 65 },
  
  // === HUMANITIES ===
  'Philosophy': { u: 80, v: 180, w: 120 },
  'Epistemology': { u: 75, v: 185, w: 125 },
  'Ethics': { u: 85, v: 175, w: 115 },
  
  'History': { u: 90, v: 170, w: 130 },
  'Ancient history': { u: 85, v: 175, w: 135 },
  'Modern history': { u: 95, v: 165, w: 125 },
  
  'Psychology': { u: 100, v: 160, w: 150 },
  'Cognitive psychology': { u: 95, v: 165, w: 155 },
  
  // === TECHNOLOGY ===
  'Computer science': { u: 200, v: 100, w: 50 },
  'Software': { u: 205, v: 105, w: 45 },
  'Algorithms': { u: 195, v: 95, w: 55 },
  
  'Engineering': { u: 190, v: 90, w: 60 },
  'Aerospace': { u: 195, v: 85, w: 55 },
  
  // === GEOGRAPHIC (LIMITATION ZONE) ===
  'Geography': { u: 128, v: 128, w: 220 },  // Far corner - sparse
  'Cities': { u: 130, v: 130, w: 225 },
  'Countries': { u: 126, v: 126, w: 215 },
};

/**
 * Maps Wikipedia categories to target basin coordinate.
 * Uses hierarchical fallback: specific → general → default.
 */
function mapCategoryToTarget(categories: string[]): { 
  coordinate: BabelCoordinate; 
  confidence: number;
  matchedCategory: string | null;
} {
  // Try each category in order (Wikipedia provides most specific first)
  for (const cat of categories) {
    // Exact match
    if (CATEGORY_BASIN_MAP[cat]) {
      return { 
        coordinate: CATEGORY_BASIN_MAP[cat], 
        confidence: 1.0,
        matchedCategory: cat
      };
    }
    
    // Partial match (e.g., "Planets of the Solar System" matches "Planets")
    for (const [key, coord] of Object.entries(CATEGORY_BASIN_MAP)) {
      if (cat.includes(key) || key.includes(cat)) {
        return { 
          coordinate: coord, 
          confidence: 0.8,
          matchedCategory: key
        };
      }
    }
  }
  
  // No match - return center with low confidence
  return { 
    coordinate: { u: 128, v: 128, w: 128 }, 
    confidence: 0.1,
    matchedCategory: null
  };
}
```

---

## 4. PARENT PROPAGATION (REQUIRED ADDITION)

The agent's T-BPTT doesn't propagate corrections to parents. **This is essential for hierarchical learning.**

```typescript
// In backpropagate() function, after generating corrections:

function backpropagateWithParentPropagation(
  trajectory: NavigationTrajectory,
  error: RoutingError
): BasinCorrection[] {
  // Standard T-BPTT corrections
  const corrections = backpropagate(trajectory, error);
  
  if (!BPTT_CONFIG.PROPAGATE_TO_PARENTS) {
    return corrections;
  }
  
  // Propagate to parents
  const parentCorrections: BasinCorrection[] = [];
  
  for (const correction of corrections) {
    const basin = getBasin(correction.basinId) as HierarchicalBasin;
    
    if (basin.parents && basin.parents.length > 0 && basin.depth > 1) {
      for (let i = 0; i < basin.parents.length; i++) {
        const parentId = basin.parents[i];
        const parentWeight = basin.parentWeights[i] || 0.5;
        const parent = getBasin(parentId);
        
        if (!parent) continue;
        if (PROTECTED_BASINS.includes(parentId)) continue;  // Never modify protected
        
        const propagationFactor = BPTT_CONFIG.PARENT_PROPAGATION_FACTOR * parentWeight;
        
        parentCorrections.push({
          basinId: parentId,
          action: correction.action,
          centroidDelta: scale(correction.centroidDelta, propagationFactor),
          massDelta: correction.massDelta * propagationFactor,
          reason: `Inherited from child ${basin.topic}: ${correction.reason}`,
          alignmentScore: correction.alignmentScore * parentWeight,
        });
      }
    }
  }
  
  // Combine and deduplicate
  return deduplicateCorrections([...corrections, ...parentCorrections]);
}
```

---

## 5. EXECUTION ORDER

### Phase 1: Foundation (Day 1)

| Task | File | Description |
|------|------|-------------|
| 1.1 | `server/biollm/learning/learning-types.ts` | All TypeScript interfaces |
| 1.2 | `server/biollm/learning/category-mapping.ts` | Category → coordinate mapping |
| 1.3 | `server/biollm/learning/hierarchical-basin.ts` | Extended basin with depth/lineage |

### Phase 2: T-BPTT Core (Day 1-2)

| Task | File | Description |
|------|------|-------------|
| 2.1 | `server/biollm/learning/trajectory-simulator.ts` | Forward pass with composite gravity |
| 2.2 | `server/biollm/learning/error-calculator.ts` | Category-supervised error measurement |
| 2.3 | `server/biollm/learning/gradient-propagator.ts` | Backward pass with parent propagation |
| 2.4 | `server/biollm/learning/correction-applicator.ts` | Apply centroid/mass changes |

### Phase 3: Pollination Engine (Day 2)

| Task | File | Description |
|------|------|-------------|
| 3.1 | `server/biollm/learning/co-activation-tracker.ts` | Sparse matrix for pair tracking |
| 3.2 | `server/biollm/learning/pollination-engine.ts` | Threshold detection + child creation |
| 3.3 | `server/biollm/learning/pollination-approval.ts` | Auto-approve vs TGA1 review logic |

### Phase 4: Autonomous Loop (Day 3)

| Task | File | Description |
|------|------|-------------|
| 4.1 | `server/biollm/learning/training-sampler.ts` | Extract examples from River history |
| 4.2 | `server/biollm/learning/learning-loop.ts` | Tick-driven orchestrator |
| 4.3 | `server/biollm/learning/learning-worm.ts` | WORM receipts for all events |

### Phase 5: Integration (Day 3-4)

| Task | File | Description |
|------|------|-------------|
| 5.1 | `server/biollm/organism/heartbeat/organism-heartbeat.ts` | Wire learning loop to heartbeat |
| 5.2 | `server/biollm/organism/basin/basin-manager.ts` | Add hierarchical basin methods |
| 5.3 | `server/routes/learning-routes.ts` | API endpoints for monitoring |
| 5.4 | Migration script | Convert existing basins to L1 primitives |

### Phase 6: Verification (Day 4)

| Task | Description |
|------|-------------|
| 6.1 | Unit tests for T-BPTT forward/backward pass |
| 6.2 | Unit tests for pollination threshold detection |
| 6.3 | Integration test: Mercury routing correction |
| 6.4 | Integration test: L2 basin creation from co-activation |

---

## 6. VERIFICATION PROTOCOL

### 6.1 T-BPTT Verification

```typescript
// Test: Mercury article should route to Astronomy, not Chemistry
const mercuryExample = {
  articleTitle: 'Mercury (planet)',
  keywords: ['mercury', 'planet', 'orbit'],
  categories: ['Planets', 'Solar System'],
};

// Before training: expect wrong routing
let trajectory = simulateTrajectory(mercuryExample, basins);
expect(trajectory.finalBasinId).not.toBe('Astronomy');  // Might hit Chemistry

// Run 10 training batches
for (let i = 0; i < 10; i++) {
  await learningLoop.runBPTTCycle();
}

// After training: expect correct routing
trajectory = simulateTrajectory(mercuryExample, basins);
expect(trajectory.finalBasinId).toBe('Astronomy');  // Fixed!
```

### 6.2 Pollination Verification

```typescript
// Test: "Space" + "Travel" should create "Space-Travel" composite
const spaceBasin = getBasin('space');
const travelBasin = getBasin('travel');

// Simulate 50 co-activations
for (let i = 0; i < 50; i++) {
  pollinationEngine.trackActivations([spaceBasin, travelBasin], `article_${i}`);
}

// Check for proposed pollination
const events = pollinationEngine.checkForPollination();
expect(events.length).toBe(1);
expect(events[0].proposedChild.name).toContain('space');
expect(events[0].proposedChild.name).toContain('travel');
expect(events[0].proposedChild.depth).toBe(2);  // L2 composite
```

### 6.3 Hierarchical Routing Verification

```typescript
// Test: Query about "spacecraft re-entry" should traverse hierarchy
const query = 'what happens during spacecraft atmospheric re-entry';

// L3 "Re-entry-Thermodynamics" should capture
// Which inherits from L2 "Orbital-Mechanics" and "Heat-Transfer"
// Which inherit from L1 "Orbit", "Mechanics", "Heat", "Transfer"

const result = routeQueryHierarchically(query, queryVector, basins);

expect(result.capturedBasin.depth).toBeGreaterThan(1);  // Not a primitive
expect(result.routingPath.length).toBeGreaterThan(1);   // Multi-level traversal
```

---

## 7. MONITORING & TELEMETRY

### 7.1 Required Metrics

```typescript
interface LearningTelemetry {
  // T-BPTT metrics
  bpttBatchesRun: number;
  totalExamplesProcessed: number;
  correctRoutings: number;
  incorrectRoutings: number;
  correctionsApplied: number;
  avgCorrectionMagnitude: number;
  
  // Pollination metrics
  pollinationChecks: number;
  pollinationsProposed: number;
  pollinationsAutoApproved: number;
  pollinationsPendingReview: number;
  
  // Basin evolution
  totalBasins: number;
  basinsByDepth: Map<number, number>;
  avgBasinMass: number;
  avgBasinActivations: number;
  
  // Health
  gradientExplosions: number;
  gradientVanishes: number;
  learningLoopFailures: number;
}
```

### 7.2 Required API Endpoints

```
GET  /api/learning/stats           → LearningTelemetry
GET  /api/learning/history?n=50    → Recent learning events
GET  /api/learning/basin/:id/lineage → Full ancestry tree
GET  /api/pollination/pending      → TGA1 review queue
POST /api/pollination/approve/:id  → Approve child creation
POST /api/pollination/reject/:id   → Reject child creation
POST /api/learning/pause           → Pause autonomous loop
POST /api/learning/resume          → Resume autonomous loop
```

---

## 8. ROLLBACK PROCEDURE

If learning causes instability:

1. **Immediate**: `POST /api/learning/pause`
2. **Diagnose**: Check `/api/learning/history` for anomalies
3. **Rollback**: Use WORM receipts to reverse corrections

```typescript
async function rollbackLearning(toTimestamp: number): Promise<void> {
  const receipts = await wormLogger.getReceiptsAfter(toTimestamp);
  
  for (const receipt of receipts.reverse()) {
    if (receipt.eventType === 'BPTT_CORRECTION') {
      // Restore before state
      for (const before of receipt.payload.beforeState) {
        const basin = basinManager.getBasin(before.basinId);
        basin.center = before.centroid;
        basin.mass = before.mass;
      }
    }
    
    if (receipt.eventType === 'POLLINATION') {
      // Delete the child basin
      basinManager.deleteBasin(receipt.payload.childId);
    }
  }
  
  await basinManager.saveBasins();
}
```

---

## 9. SUCCESS CRITERIA

### Minimum Viable (Week 1)
- [ ] T-BPTT running on heartbeat schedule
- [ ] Corrections being applied and persisted
- [ ] WORM receipts for all learning events
- [ ] Mercury routing test passes after 10 batches

### Full Implementation (Week 2)
- [ ] Pollination engine creating L2 composites
- [ ] Hierarchical routing working across depths
- [ ] Parent propagation active
- [ ] TGA1 review queue for deep basin creation

### Optimization (Week 3+)
- [ ] Routing accuracy > 80% on test set
- [ ] Stable gradient magnitudes (no explosion/vanishing)
- [ ] < 100ms per training batch
- [ ] Hierarchical basins up to L3 forming organically

---

## 10. FINAL NOTES

### What This Achieves

1. **Self-Correcting**: System learns from routing errors without human intervention
2. **Self-Organizing**: Basins grow and connect based on observed patterns
3. **Explainable**: Every change has a WORM receipt with full provenance
4. **Auditable**: Full lineage tracking for any basin
5. **Safe**: Constitutional basins protected, TGA1 review for deep changes

### What This Does NOT Do

1. **Generate new knowledge**: System only reorganizes existing Wikipedia content
2. **Replace human oversight**: TGA1 approval required for significant topology changes
3. **Guarantee correctness**: Learning can still make mistakes; monitoring required

### The Vision

> The shallow network memorizes.  
> The deep network understands.  
> BioLLM does both — and shows you how.

---

**APPROVED FOR IMPLEMENTATION**

*Begin with Phase 1: Foundation. Report progress at each phase completion.*
