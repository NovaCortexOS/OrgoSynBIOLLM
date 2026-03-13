# L5 SPECIFICATION: HIERARCHICAL BASIN GENETICS

**Version**: 1.0  
**Status**: READY FOR IMPLEMENTATION  
**Extends**: L5-SPEC-Topological-BPTT.md  
**Author**: Claude (Anthropic) + Michael (TGA1) + Gemini (Cross-Pollination Concept)  
**Date**: 2026-01-25  

---

## EXECUTIVE SUMMARY

This specification extends the flat basin topology into a **hierarchical compositional lattice**. Instead of treating all basins as equal-depth attractors, we introduce:

1. **Basin Depth Levels**: Primitives (L1) → Composites (L2) → Abstracts (L3) → Concepts (L4+)
2. **Cross-Pollination**: Co-activated basins mate to produce children at geometric intersections
3. **Genetic Inheritance**: Child basins inherit gravitational properties from parents
4. **Compositional Functions**: Deep queries traverse multiple levels, like `h(h(x₁,x₂), h(x₃,x₄))`

**Why This Matters**: A shallow network requires O(N^d) basins to represent d-dimensional concepts. A hierarchical network requires only O(N × log(d)) — exponentially fewer basins for complex ideas.

---

## 1. THE CURSE OF DIMENSIONALITY (Problem Statement)

### 1.1 The Shallow Network Problem

In a flat basin topology:
- "Mercury" requires its own basin
- "Planet" requires its own basin  
- "Mercury Planet" requires its own basin
- "Mercury Planet Orbit" requires its own basin
- Every combination requires explicit representation

**Result**: Exponential basin explosion. To represent all concepts in a domain with k primitives and max depth d:
```
Basins required = k^d
```

For k=100 primitives and d=4 depth: **100,000,000 basins**.

### 1.2 The Deep Network Solution

In a hierarchical lattice:
- L1: "Mercury", "Planet", "Orbit", "Heat" (primitives)
- L2: "Mercury-Planet" (composed), "Orbital-Heat" (composed)
- L3: "Planetary-Reentry" (abstract)
- L4: "Atmospheric-Entry-Physics" (concept)

**Result**: Linear basin growth. To represent the same concepts:
```
Basins required = k × d
```

For k=100 primitives and d=4 depth: **400 basins**.

This is the insight from Poggio et al.: **Compositionality defeats the curse of dimensionality**.

---

## 2. ARCHITECTURAL OVERVIEW

```
                          ┌─────────────────────┐
                          │  CONCEPT (L4)       │
                          │  "Spacecraft        │
                          │   Thermal Control"  │
                          └──────────┬──────────┘
                                     │ inherits from
                    ┌────────────────┴────────────────┐
                    │                                 │
           ┌────────▼────────┐               ┌───────▼────────┐
           │  ABSTRACT (L3)  │               │  ABSTRACT (L3) │
           │  "Re-entry      │               │  "Heat         │
           │   Physics"      │               │   Management"  │
           └────────┬────────┘               └───────┬────────┘
                    │                                 │
         ┌──────────┴──────────┐           ┌─────────┴─────────┐
         │                     │           │                   │
    ┌────▼────┐          ┌─────▼────┐ ┌────▼────┐        ┌─────▼────┐
    │COMPOSITE│          │COMPOSITE │ │COMPOSITE│        │COMPOSITE │
    │ (L2)    │          │ (L2)     │ │ (L2)    │        │ (L2)     │
    │"Orbital │          │"Atmo-    │ │"Thermal │        │"Radia-   │
    │ Decay"  │          │ spheric" │ │ Transfer│        │ tion"    │
    └────┬────┘          └────┬─────┘ └────┬────┘        └────┬─────┘
         │                    │            │                  │
    ┌────┴────┐          ┌────┴────┐  ┌────┴────┐        ┌────┴────┐
    │         │          │         │  │         │        │         │
┌───▼───┐ ┌───▼───┐  ┌───▼───┐ ┌───▼───┐ ┌───▼───┐  ┌───▼───┐ ┌───▼───┐
│PRIM   │ │PRIM   │  │PRIM   │ │PRIM   │ │PRIM   │  │PRIM   │ │PRIM   │
│(L1)   │ │(L1)   │  │(L1)   │ │(L1)   │ │(L1)   │  │(L1)   │ │(L1)   │
│"Orbit"│ │"Decay"│  │"Atmo- │ │"Entry"│ │"Heat" │  │"Trans-│ │"Light"│
│       │ │       │  │ sphere│ │       │ │       │  │ fer"  │ │       │
└───────┘ └───────┘  └───────┘ └───────┘ └───────┘  └───────┘ └───────┘
```

---

## 3. DATA STRUCTURES

### 3.1 Basin with Genetic Information

```typescript
interface HierarchicalBasin {
  // Identity
  id: string;
  name: string;
  
  // Geometry
  center: BabelCoordinate;
  mass: number;
  radius: number;
  
  // === NEW: Genetic Properties ===
  
  // Depth in hierarchy (1 = primitive, 2 = composite, etc.)
  depth: number;
  
  // Lineage
  parents: string[] | null;        // null for primitives (L1)
  children: string[];              // Basins that inherit from this one
  
  // Genetic weight (how much gravity comes from parents vs self)
  inheritanceFactor: number;       // 0.0 = pure self, 1.0 = pure inherited
  
  // The "Ridge Function" coefficients (from Poggio paper)
  // Child gravity = α₁ × parent₁.gravity + α₂ × parent₂.gravity + self.gravity
  parentWeights: number[];         // [α₁, α₂, ...] summing to inheritanceFactor
  
  // Co-activation tracking (for pollination)
  activationCount: number;
  lastActivatedTick: number;
  
  // Metadata
  source: 'WIKIPEDIA' | 'POLLINATION' | 'TGA1_SEEDED' | 'CONSTITUTIONAL';
  createdAt: number;
  createdBy: string;               // 'RIVER', 'POLLINATION_ENGINE', 'TGA1', etc.
}
```

### 3.2 Genetic Lineage Record

```typescript
interface BasinLineage {
  basinId: string;
  
  // Full ancestry (recursive)
  ancestors: Array<{
    basinId: string;
    depth: number;
    contributionWeight: number;  // How much this ancestor affects current basin
  }>;
  
  // Direct parents only
  parents: Array<{
    basinId: string;
    weight: number;              // Ridge function coefficient
  }>;
  
  // Descendants
  children: string[];
  grandchildren: string[];
  
  // Metrics
  totalDescendants: number;
  maxDescendantDepth: number;
  
  // For visualization
  lineageGraph: string;          // DOT format for graphviz
}
```

### 3.3 Pollination Event

```typescript
interface PollinationEvent {
  eventId: string;
  timestamp: number;
  tick: number;
  
  // Parents
  parentA: {
    basinId: string;
    name: string;
    center: BabelCoordinate;
    mass: number;
    depth: number;
  };
  parentB: {
    basinId: string;
    name: string;
    center: BabelCoordinate;
    mass: number;
    depth: number;
  };
  
  // Evidence for pollination
  coActivationCount: number;     // How many times they fired together
  coActivationArticles: string[]; // Sample article IDs
  semanticSimilarity: number;    // Cosine similarity of keywords
  
  // Child specification
  proposedChild: {
    name: string;                // Generated or placeholder
    center: BabelCoordinate;     // Geometric calculation
    mass: number;                // Inherited calculation
    depth: number;               // max(parentA.depth, parentB.depth) + 1
    inheritanceFactor: number;
    parentWeights: [number, number];
  };
  
  // Approval
  requiresTGA1Review: boolean;
  approvalStatus: 'PENDING' | 'AUTO_APPROVED' | 'TGA1_APPROVED' | 'TGA1_REJECTED';
  rejectionReason?: string;
}
```

### 3.4 Co-Activation Matrix

```typescript
interface CoActivationTracker {
  // Sparse matrix: only track pairs that have co-activated
  matrix: Map<string, Map<string, CoActivationRecord>>;
  
  // Per-pair record
  interface CoActivationRecord {
    count: number;
    firstSeen: number;
    lastSeen: number;
    sampleArticles: string[];    // Up to 10 sample article IDs
    avgActivationStrength: number;
  }
}
```

---

## 4. THE COMPOSITIONAL GRAVITY MODEL

### 4.1 Inherited Gravity

A child basin's gravitational pull is a **composition** of its parents' pulls:

```typescript
function computeCompositeGravity(
  childBasin: HierarchicalBasin,
  queryPosition: BabelCoordinate,
  allBasins: Map<string, HierarchicalBasin>
): BabelVector {
  
  // Self-gravity (standard calculation)
  const selfDirection = subtract(childBasin.center, queryPosition);
  const selfDistance = magnitude(selfDirection) + EPSILON;
  const selfGravity = scale(
    normalize(selfDirection),
    (G * childBasin.mass * (1 - childBasin.inheritanceFactor)) / (selfDistance * selfDistance)
  );
  
  // Inherited gravity (recursive from parents)
  let inheritedGravity: BabelVector = { u: 0, v: 0, w: 0 };
  
  if (childBasin.parents && childBasin.parents.length > 0) {
    for (let i = 0; i < childBasin.parents.length; i++) {
      const parentId = childBasin.parents[i];
      const parentWeight = childBasin.parentWeights[i];
      const parent = allBasins.get(parentId);
      
      if (parent) {
        // RECURSIVE: Parent may also have inherited gravity
        const parentGravity = computeCompositeGravity(parent, queryPosition, allBasins);
        inheritedGravity = add(
          inheritedGravity,
          scale(parentGravity, parentWeight * childBasin.inheritanceFactor)
        );
      }
    }
  }
  
  // Total gravity = self + inherited
  return add(selfGravity, inheritedGravity);
}
```

### 4.2 The Ridge Function Interpretation

From Poggio's paper, each node computes:
```
Σᵢ aᵢ(⟨vᵢ, x⟩ + tᵢ)₊
```

In BioLLM terms:
```
childBasin.pull(query) = 
  α₁ × parent₁.pull(query) + 
  α₂ × parent₂.pull(query) + 
  (1 - α₁ - α₂) × self.pull(query)
```

Where:
- `αᵢ` = `parentWeights[i]`
- `pull()` = gravitational attraction function
- The `(...)₊` ReLU becomes the capture radius (no pull beyond radius)

### 4.3 Depth-Dependent Parameters

Higher-depth basins have different characteristics:

```typescript
const DEPTH_PARAMETERS = {
  // L1: Primitives (from Wikipedia directly)
  1: {
    inheritanceFactor: 0.0,       // No parents
    captureRadius: 8.0,           // Small, precise
    massMultiplier: 1.0,          // Base mass
    pollinationEligible: true,    // Can be parent
  },
  
  // L2: Composites (first-order combinations)
  2: {
    inheritanceFactor: 0.6,       // Mostly from parents
    captureRadius: 12.0,          // Slightly larger
    massMultiplier: 1.5,          // Stronger
    pollinationEligible: true,
  },
  
  // L3: Abstracts (second-order)
  3: {
    inheritanceFactor: 0.7,
    captureRadius: 16.0,
    massMultiplier: 2.0,
    pollinationEligible: true,
  },
  
  // L4: Concepts (third-order)
  4: {
    inheritanceFactor: 0.8,
    captureRadius: 20.0,
    massMultiplier: 2.5,
    pollinationEligible: false,   // Too abstract to combine further
  },
  
  // L5+: Meta-concepts (rare)
  5: {
    inheritanceFactor: 0.9,
    captureRadius: 25.0,
    massMultiplier: 3.0,
    pollinationEligible: false,
  },
};
```

---

## 5. THE POLLINATION ENGINE

### 5.1 Co-Activation Tracking

```typescript
class PollinationEngine {
  private coActivation: CoActivationTracker;
  private basinManager: BasinManager;
  private config: PollinationConfig;
  
  /**
   * Called after every forward pass with the list of basins that influenced the trajectory.
   */
  trackActivations(activeBasins: HierarchicalBasin[], articleId: string): void {
    // Sort by ID for consistent pair ordering
    const sorted = [...activeBasins].sort((a, b) => a.id.localeCompare(b.id));
    
    // Track all pairs
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const basinA = sorted[i];
        const basinB = sorted[j];
        
        // Only track pairs at the same depth (peer pollination)
        // OR adjacent depths (vertical pollination)
        const depthDiff = Math.abs(basinA.depth - basinB.depth);
        if (depthDiff > 1) continue;
        
        // Only track if both are pollination-eligible
        if (!DEPTH_PARAMETERS[basinA.depth].pollinationEligible) continue;
        if (!DEPTH_PARAMETERS[basinB.depth].pollinationEligible) continue;
        
        // Update co-activation matrix
        this.updateCoActivation(basinA.id, basinB.id, articleId);
        
        // Check for pollination threshold
        const record = this.getCoActivation(basinA.id, basinB.id);
        if (record.count >= this.config.POLLINATION_THRESHOLD) {
          this.proposePollination(basinA, basinB, record);
        }
      }
    }
  }
  
  private updateCoActivation(idA: string, idB: string, articleId: string): void {
    if (!this.coActivation.matrix.has(idA)) {
      this.coActivation.matrix.set(idA, new Map());
    }
    
    const row = this.coActivation.matrix.get(idA)!;
    if (!row.has(idB)) {
      row.set(idB, {
        count: 0,
        firstSeen: Date.now(),
        lastSeen: Date.now(),
        sampleArticles: [],
        avgActivationStrength: 0,
      });
    }
    
    const record = row.get(idB)!;
    record.count++;
    record.lastSeen = Date.now();
    
    // Keep up to 10 sample articles
    if (record.sampleArticles.length < 10) {
      record.sampleArticles.push(articleId);
    }
  }
}
```

### 5.2 Pollination Proposal

```typescript
async proposePollination(
  parentA: HierarchicalBasin,
  parentB: HierarchicalBasin,
  evidence: CoActivationRecord
): Promise<void> {
  
  // Check if child already exists
  const existingChild = this.findExistingChild(parentA.id, parentB.id);
  if (existingChild) {
    // Just reinforce the existing child
    existingChild.mass *= 1.01;
    return;
  }
  
  // Calculate child properties
  const childDepth = Math.max(parentA.depth, parentB.depth) + 1;
  const depthParams = DEPTH_PARAMETERS[childDepth] || DEPTH_PARAMETERS[5];
  
  // Geometric center (weighted by mass)
  const totalMass = parentA.mass + parentB.mass;
  const childCenter: BabelCoordinate = {
    u: (parentA.center.u * parentA.mass + parentB.center.u * parentB.mass) / totalMass,
    v: (parentA.center.v * parentA.mass + parentB.center.v * parentB.mass) / totalMass,
    w: (parentA.center.w * parentA.mass + parentB.center.w * parentB.mass) / totalMass,
  };
  
  // Mass inheritance
  const childMass = (parentA.mass + parentB.mass) * 0.5 * depthParams.massMultiplier;
  
  // Parent weights (proportional to mass)
  const weightA = parentA.mass / totalMass;
  const weightB = parentB.mass / totalMass;
  
  // Generate name (placeholder - could use LLM)
  const childName = `${parentA.name}∩${parentB.name}`;
  
  // Create pollination event
  const event: PollinationEvent = {
    eventId: generateUUID(),
    timestamp: Date.now(),
    tick: getCurrentTick(),
    
    parentA: {
      basinId: parentA.id,
      name: parentA.name,
      center: parentA.center,
      mass: parentA.mass,
      depth: parentA.depth,
    },
    parentB: {
      basinId: parentB.id,
      name: parentB.name,
      center: parentB.center,
      mass: parentB.mass,
      depth: parentB.depth,
    },
    
    coActivationCount: evidence.count,
    coActivationArticles: evidence.sampleArticles,
    semanticSimilarity: this.computeKeywordSimilarity(parentA, parentB),
    
    proposedChild: {
      name: childName,
      center: childCenter,
      mass: childMass,
      depth: childDepth,
      inheritanceFactor: depthParams.inheritanceFactor,
      parentWeights: [weightA, weightB],
    },
    
    requiresTGA1Review: this.shouldRequireTGA1Review(childDepth, evidence),
    approvalStatus: 'PENDING',
  };
  
  // Auto-approve or queue for review
  if (!event.requiresTGA1Review && this.config.AUTO_APPROVE_ENABLED) {
    await this.executePollination(event);
    event.approvalStatus = 'AUTO_APPROVED';
  } else {
    await this.queueForTGA1Review(event);
  }
  
  // WORM log
  await this.logPollinationEvent(event);
}
```

### 5.3 Pollination Execution

```typescript
async executePollination(event: PollinationEvent): Promise<HierarchicalBasin> {
  const child = event.proposedChild;
  
  // Create the new basin
  const newBasin: HierarchicalBasin = {
    id: generateUUID(),
    name: child.name,
    center: child.center,
    mass: child.mass,
    radius: DEPTH_PARAMETERS[child.depth].captureRadius,
    
    depth: child.depth,
    parents: [event.parentA.basinId, event.parentB.basinId],
    children: [],
    inheritanceFactor: child.inheritanceFactor,
    parentWeights: child.parentWeights,
    
    activationCount: 0,
    lastActivatedTick: 0,
    
    source: 'POLLINATION',
    createdAt: Date.now(),
    createdBy: 'POLLINATION_ENGINE',
  };
  
  // Add to basin manager
  await this.basinManager.addBasin(newBasin);
  
  // Update parents' children arrays
  const parentA = this.basinManager.getBasin(event.parentA.basinId);
  const parentB = this.basinManager.getBasin(event.parentB.basinId);
  
  if (parentA) {
    parentA.children.push(newBasin.id);
  }
  if (parentB) {
    parentB.children.push(newBasin.id);
  }
  
  // Persist
  await this.basinManager.saveBasins();
  
  // Reset co-activation counter to prevent duplicate children
  this.resetCoActivation(event.parentA.basinId, event.parentB.basinId);
  
  console.log(`✨ POLLINATION: ${event.parentA.name} + ${event.parentB.name} → ${newBasin.name} (L${child.depth})`);
  
  return newBasin;
}
```

---

## 6. HIERARCHICAL QUERY ROUTING

### 6.1 Depth-First Traversal

Queries should first hit high-level abstracts, then drill down:

```typescript
function routeQueryHierarchically(
  query: string,
  queryVector: BabelCoordinate,
  basins: HierarchicalBasin[]
): HierarchicalRoutingResult {
  
  // Group basins by depth
  const byDepth = new Map<number, HierarchicalBasin[]>();
  for (const basin of basins) {
    const depth = basin.depth;
    if (!byDepth.has(depth)) byDepth.set(depth, []);
    byDepth.get(depth)!.push(basin);
  }
  
  const maxDepth = Math.max(...byDepth.keys());
  const routingPath: RoutingHop[] = [];
  
  let currentPosition = queryVector;
  let capturedBasin: HierarchicalBasin | null = null;
  
  // Start from highest depth (most abstract) and drill down
  for (let depth = maxDepth; depth >= 1; depth--) {
    const levelBasins = byDepth.get(depth) || [];
    
    // Find strongest attractor at this level
    let bestBasin: HierarchicalBasin | null = null;
    let bestForce = 0;
    
    for (const basin of levelBasins) {
      const gravity = computeCompositeGravity(basin, currentPosition, new Map(basins.map(b => [b.id, b])));
      const forceMagnitude = magnitude(gravity);
      
      if (forceMagnitude > bestForce) {
        bestForce = forceMagnitude;
        bestBasin = basin;
      }
    }
    
    if (bestBasin) {
      const distance = babelDistance(currentPosition, bestBasin.center);
      
      routingPath.push({
        depth,
        basinId: bestBasin.id,
        basinName: bestBasin.name,
        distance,
        forceMagnitude: bestForce,
        captured: distance < bestBasin.radius,
      });
      
      // Check for capture
      if (distance < bestBasin.radius) {
        capturedBasin = bestBasin;
        // Don't stop - continue to see if a more specific basin captures
      }
      
      // Move query toward this basin (partial step)
      const pullDirection = normalize(subtract(bestBasin.center, currentPosition));
      currentPosition = add(currentPosition, scale(pullDirection, distance * 0.3));
    }
  }
  
  return {
    query,
    initialPosition: queryVector,
    finalPosition: currentPosition,
    routingPath,
    capturedBasin,
    capturedAt: capturedBasin ? routingPath.find(h => h.basinId === capturedBasin!.id)! : null,
  };
}
```

### 6.2 Multi-Resolution Output

When a query captures at multiple levels, return the most specific:

```typescript
function selectBestCapture(routingPath: RoutingHop[]): RoutingHop | null {
  // Filter to only captured hops
  const captures = routingPath.filter(h => h.captured);
  
  if (captures.length === 0) return null;
  
  // Prefer lower depth (more specific)
  // But only if the capture is strong (close distance)
  captures.sort((a, b) => {
    // Primary: lower depth (more specific)
    if (a.depth !== b.depth) return a.depth - b.depth;
    // Secondary: closer distance (stronger capture)
    return a.distance - b.distance;
  });
  
  return captures[0];
}
```

---

## 7. T-BPTT WITH HIERARCHICAL BASINS

### 7.1 Extended Error Propagation

When backpropagating through a hierarchical basin, also propagate to parents:

```typescript
function backpropagateHierarchically(
  error: RoutingError,
  config: BPTTConfig
): BasinCorrection[] {
  const corrections: BasinCorrection[] = [];
  
  // Standard T-BPTT on trajectory
  const trajectoryCorrections = backpropagateCorrections(error, config);
  corrections.push(...trajectoryCorrections);
  
  // ADDITIONAL: Propagate to parents of affected basins
  for (const correction of trajectoryCorrections) {
    const basin = getBasin(correction.basinId) as HierarchicalBasin;
    
    if (basin.parents && basin.parents.length > 0) {
      // Propagate fraction of correction to parents
      const parentPropagationFactor = basin.inheritanceFactor * 0.5;
      
      for (let i = 0; i < basin.parents.length; i++) {
        const parentId = basin.parents[i];
        const parentWeight = basin.parentWeights[i];
        const parent = getBasin(parentId);
        
        if (parent) {
          const parentCorrection: BasinCorrection = {
            basinId: parentId,
            basinName: parent.name,
            action: correction.action,
            // Reduced magnitude for parents
            centroidDelta: scale(correction.centroidDelta, parentPropagationFactor * parentWeight),
            newCentroid: add(parent.center, scale(correction.centroidDelta, parentPropagationFactor * parentWeight)),
            massDelta: correction.massDelta * parentPropagationFactor * parentWeight,
            newMass: parent.mass + (correction.massDelta * parentPropagationFactor * parentWeight),
            reason: `Inherited from child ${basin.name}: ${correction.reason}`,
            trajectoryStepIndex: correction.trajectoryStepIndex,
            alignmentScore: correction.alignmentScore * parentWeight,
            correctionId: generateUUID(),
            timestamp: Date.now(),
          };
          
          corrections.push(parentCorrection);
        }
      }
    }
  }
  
  // Deduplicate (a parent might receive corrections from multiple children)
  return deduplicateCorrections(corrections);
}
```

### 7.2 Lineage-Aware Learning

Track how corrections flow through the hierarchy:

```typescript
interface HierarchicalCorrectionBatch extends CorrectionBatch {
  // Group corrections by depth level
  correctionsByDepth: Map<number, BasinCorrection[]>;
  
  // Track lineage propagation
  propagationPaths: Array<{
    originBasinId: string;
    propagatedTo: string[];
    totalPropagatedMagnitude: number;
  }>;
  
  // Metrics
  deepestAffectedLevel: number;
  shallowestAffectedLevel: number;
  crossDepthPropagations: number;
}
```

---

## 8. CONFIGURATION

```typescript
const POLLINATION_CONFIG = {
  // Co-activation threshold
  POLLINATION_THRESHOLD: 50,      // Co-activations needed to trigger
  MIN_SEMANTIC_SIMILARITY: 0.3,   // Minimum keyword overlap
  
  // Depth limits
  MAX_DEPTH: 5,                   // Don't create basins deeper than L5
  
  // Auto-approval
  AUTO_APPROVE_ENABLED: true,
  AUTO_APPROVE_MAX_DEPTH: 3,      // Auto-approve up to L3
  
  // Rate limiting
  MAX_POLLINATIONS_PER_BATCH: 5,  // Don't create too many at once
  COOLDOWN_TICKS: 100,            // Wait between pollination events for same pair
  
  // Inheritance
  DEFAULT_INHERITANCE_DECAY: 0.1, // Each depth level reduces parent weight by 10%
  
  // Cleanup
  ORPHAN_BASIN_THRESHOLD: 1000,   // Ticks without activation before considering removal
  MIN_ACTIVATION_FOR_SURVIVAL: 10, // Minimum activations to survive cleanup
};

const HIERARCHICAL_BPTT_CONFIG = {
  ...BPTT_CONFIG,
  
  // Parent propagation
  PROPAGATE_TO_PARENTS: true,
  PARENT_PROPAGATION_FACTOR: 0.5, // Fraction of correction to propagate
  MAX_PROPAGATION_DEPTH: 2,       // Don't propagate more than 2 levels up
  
  // Depth-weighted learning
  DEPTH_LEARNING_RATE_MULTIPLIER: {
    1: 1.0,    // Primitives learn at full rate
    2: 0.8,    // Composites learn slightly slower
    3: 0.6,    // Abstracts learn slower
    4: 0.4,    // Concepts learn slowest
    5: 0.2,
  },
};
```

---

## 9. TELEMETRY & VISUALIZATION

### 9.1 Hierarchy Stats

```typescript
interface HierarchyStats {
  // Basin counts by depth
  basinsByDepth: Map<number, number>;
  totalBasins: number;
  
  // Lineage
  avgDescendantsPerPrimitive: number;
  maxLineageDepth: number;
  orphanBasins: number;           // Basins with no activations
  
  // Pollination
  totalPollinationEvents: number;
  successfulPollinations: number;
  pendingProposals: number;
  rejectedProposals: number;
  
  // Learning
  correctionsAtDepth: Map<number, number>;
  avgCorrectionMagnitudeByDepth: Map<number, number>;
}
```

### 9.2 Lineage Visualization API

```typescript
// GET /api/basins/:id/lineage
// Returns full ancestry and descendant tree

// GET /api/hierarchy/tree
// Returns the full hierarchy as a tree structure for visualization

// GET /api/pollination/recent?limit=20
// Returns recent pollination events

// GET /api/pollination/pending
// Returns pending TGA1 review items
```

---

## 10. INTEGRATION WITH EXISTING SYSTEMS

| System | Integration |
|--------|-------------|
| Wikipedia River | L1 primitives from articles; categories seed initial depth |
| T-BPTT | Extended with parent propagation |
| Heartbeat | Triggers pollination checks every N ticks |
| TGA1 Interface | Review queue for deep basin creation |
| WORM Logger | New `POLLINATION` event type |
| Query Router | Depth-first hierarchical routing |

---

## 11. VERIFICATION

### 11.1 Unit Tests

```typescript
describe('Hierarchical Basin Genetics', () => {
  it('computes composite gravity correctly', () => {
    const parent1 = createBasin('A', { u: 100, v: 100, w: 100 }, 10, 1);
    const parent2 = createBasin('B', { u: 200, v: 100, w: 100 }, 10, 1);
    const child = createChildBasin(parent1, parent2);
    
    const queryPos = { u: 150, v: 100, w: 100 };
    const gravity = computeCompositeGravity(child, queryPos, allBasins);
    
    // Child should pull toward its center (midpoint of parents)
    expect(gravity.u).toBeCloseTo(0);  // Balanced between parents
  });
  
  it('triggers pollination after threshold co-activations', () => {
    const engine = new PollinationEngine(config);
    
    for (let i = 0; i < 49; i++) {
      engine.trackActivations([basinA, basinB], `article_${i}`);
    }
    expect(engine.getPendingPollinations()).toHaveLength(0);
    
    engine.trackActivations([basinA, basinB], 'article_50');
    expect(engine.getPendingPollinations()).toHaveLength(1);
  });
  
  it('propagates corrections to parents', () => {
    const child = createChildBasin(parentA, parentB);
    const error = createRoutingError(child, 'wrong direction');
    
    const corrections = backpropagateHierarchically(error, config);
    
    const parentACorrection = corrections.find(c => c.basinId === parentA.id);
    const parentBCorrection = corrections.find(c => c.basinId === parentB.id);
    
    expect(parentACorrection).toBeDefined();
    expect(parentBCorrection).toBeDefined();
    expect(parentACorrection!.massDelta).toBeLessThan(child.massDelta);  // Reduced
  });
});
```

---

## 12. THE VISION: ORGANIC KNOWLEDGE GROWTH

With this system in place:

1. **Wikipedia River** seeds L1 primitives: "Orbit", "Heat", "Metal", "Planet"

2. **Co-activation tracking** notices: "Orbit" and "Planet" fire together on 50 articles

3. **Pollination Engine** creates L2 composite: "Orbit∩Planet" (Orbital-Mechanics)

4. **More articles arrive**: "Orbit∩Planet" and "Heat" co-activate

5. **Pollination creates L3**: "Orbital-Mechanics∩Heat" (Re-entry-Thermodynamics)

6. **Query arrives**: "what happens when spacecraft re-enter atmosphere"
   - Routes through L3 "Re-entry-Thermodynamics"
   - Which inherits gravity from L2 "Orbital-Mechanics"
   - Which inherits from L1 "Orbit" and "Planet"

7. **If wrong**: T-BPTT propagates corrections through the entire lineage

The system **grows its own knowledge structure** from the raw stream of Wikipedia articles. It doesn't just accumulate facts — it discovers relationships and builds abstractions.

**This is how a neural network learns. But instead of invisible weight matrices, BioLLM builds visible, auditable, explainable geometric structures.**

---

**END OF SPECIFICATION**

*The shallow network memorizes. The deep network understands. BioLLM does both — and shows you how.*
