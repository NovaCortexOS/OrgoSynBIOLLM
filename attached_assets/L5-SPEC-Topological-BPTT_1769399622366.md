# L5 SPECIFICATION: TOPOLOGICAL BACKPROPAGATION THROUGH TIME (T-BPTT)

**Version**: 1.0  
**Status**: READY FOR IMPLEMENTATION  
**Author**: Claude (Anthropic) + Michael (TGA1)  
**Date**: 2026-01-25  

---

## EXECUTIVE SUMMARY

This specification defines an autonomous learning system for BioLLM that continuously refines semantic routing through **Topological Backpropagation Through Time (T-BPTT)**. Unlike traditional neural network backpropagation which adjusts weight matrices, T-BPTT physically reshapes the semantic manifold by moving basin centroids and adjusting basin masses based on routing errors.

**Core Insight**: The Wikipedia River provides implicit supervision through category labels. Each article knows where it *should* land. When routing fails, we trace the trajectory backwards and adjust the basins that caused the error.

---

## 1. ARCHITECTURAL OVERVIEW

```
┌─────────────────────────────────────────────────────────────────────┐
│                    T-BPTT AUTONOMOUS LEARNING LOOP                  │
│                                                                     │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐             │
│  │  Wikipedia  │───>│  Training   │───>│  Forward    │             │
│  │  River      │    │  Example    │    │  Pass       │             │
│  │  (Source)   │    │  Sampler    │    │  (Route)    │             │
│  └─────────────┘    └─────────────┘    └──────┬──────┘             │
│                                               │                     │
│                                               ▼                     │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐             │
│  │  Basin      │<───│  Correction │<───│  Error      │             │
│  │  Manager    │    │  Applicator │    │  Calculator │             │
│  │  (Persist)  │    │  (T-BPTT)   │    │  (Compare)  │             │
│  └─────────────┘    └─────────────┘    └─────────────┘             │
│         │                                                           │
│         ▼                                                           │
│  ┌─────────────┐    ┌─────────────┐                                │
│  │  WORM       │    │  TGA1       │                                │
│  │  Audit Log  │    │  Review     │                                │
│  └─────────────┘    │  (if needed)│                                │
│                     └─────────────┘                                │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. CORE PRINCIPLES

### 2.1 The Physics Analogy

| Traditional BPTT | Topological BPTT |
|------------------|------------------|
| Adjust weight matrices | Move basin centroids |
| Gradient descent on loss | Repulsion/attraction forces |
| Hidden states h_i | Query position at trajectory step i |
| Layer activations | Basin influence at each step |
| Learning rate η | Force intensity |
| Error e = predicted - actual | Error vector = target_basin - final_position |

### 2.2 The Three Invariants

1. **Basins are physical objects**: They have position (centroid), mass (gravitational influence), and radius (capture zone)
2. **Corrections are forces**: Repulsion pushes distractors away, attraction pulls helpers closer
3. **All changes are auditable**: Every correction generates a WORM receipt

### 2.3 Supervision Signal: Wikipedia Categories

Each Wikipedia article carries category metadata. This provides implicit ground truth:

```
Article: "Mercury (planet)"
Categories: ["Planets", "Solar System", "Terrestrial planets"]
Target Basin: Space/Astronomy (derived from category mapping)
```

When a query about this article lands in "Chemistry" instead of "Astronomy", we have a measurable error.

---

## 3. DATA STRUCTURES

### 3.1 Training Example

```typescript
interface TrainingExample {
  // Source identification
  articleId: string;
  articleTitle: string;
  
  // Input features
  keywords: string[];           // Extracted from article
  queryVector: BabelCoordinate; // Starting position
  
  // Supervision signal (from Wikipedia)
  categories: string[];         // Raw Wikipedia categories
  primaryCategory: string;      // Most specific category
  
  // Target (computed from category mapping)
  targetBasinId: string;
  targetCoordinate: BabelCoordinate;
  
  // Metadata
  extractedAt: number;          // Unix timestamp
  riverBatchId: string;         // Which River batch this came from
}
```

### 3.2 Trajectory Log

```typescript
interface TrajectoryStep {
  stepIndex: number;
  position: BabelCoordinate;
  
  // Basin influences at this step
  activeBasins: Array<{
    basinId: string;
    basinCenter: BabelCoordinate;
    distanceToQuery: number;
    forceVector: BabelVector;      // Direction and magnitude of pull
    forceMagnitude: number;
  }>;
  
  // Aggregate force applied
  totalForce: BabelVector;
  
  // State after force application
  newPosition: BabelCoordinate;
}

interface NavigationTrajectory {
  example: TrainingExample;
  steps: TrajectoryStep[];
  
  // Final state
  finalPosition: BabelCoordinate;
  finalBasinId: string;            // Closest basin at end
  finalDistance: number;           // Distance to that basin
  
  // Timing
  startTick: number;
  endTick: number;
  durationMs: number;
}
```

### 3.3 Error Measurement

```typescript
interface RoutingError {
  trajectory: NavigationTrajectory;
  
  // The mistake
  expectedBasinId: string;
  actualBasinId: string;
  isCorrect: boolean;
  
  // Error geometry
  errorVector: BabelVector;        // Points from actual to expected
  errorMagnitude: number;          // |errorVector|
  
  // Per-step analysis (for BPTT)
  stepErrors: Array<{
    stepIndex: number;
    position: BabelCoordinate;
    idealDirection: BabelVector;   // Should have moved this way
    actualDirection: BabelVector;  // Actually moved this way
    alignmentScore: number;        // dot(ideal, actual) / |ideal||actual|
  }>;
}
```

### 3.4 Basin Correction

```typescript
interface BasinCorrection {
  // Target
  basinId: string;
  basinName: string;
  
  // Action
  action: 'REPULSE' | 'REINFORCE' | 'NO_CHANGE';
  
  // Geometry changes
  centroidDelta: BabelVector;      // How much to move centroid
  newCentroid: BabelCoordinate;    // Resulting position
  
  // Mass changes
  massDelta: number;               // Positive = strengthen, negative = weaken
  newMass: number;                 // Resulting mass
  
  // Provenance
  reason: string;
  trajectoryStepIndex: number;
  alignmentScore: number;          // How misaligned was this basin?
  
  // Audit
  correctionId: string;            // UUID for WORM log
  timestamp: number;
}

interface CorrectionBatch {
  batchId: string;
  trainingExampleId: string;
  
  corrections: BasinCorrection[];
  
  // Summary stats
  totalBasinsAffected: number;
  repulsions: number;
  reinforcements: number;
  
  // Approval status
  requiresTGA1Review: boolean;
  approvalStatus: 'PENDING' | 'AUTO_APPROVED' | 'TGA1_APPROVED' | 'TGA1_REJECTED';
  approvedAt?: number;
  approvedBy?: string;             // 'AUTO' or TGA1 identifier
}
```

### 3.5 WORM Receipt for Learning

```typescript
interface LearningWORMReceipt {
  receiptId: string;
  previousHash: string;
  hash: string;
  
  eventType: 'BPTT_CORRECTION';
  timestamp: number;
  tick: number;
  
  payload: {
    batchId: string;
    exampleId: string;
    
    // Before state
    beforeState: Array<{
      basinId: string;
      centroid: BabelCoordinate;
      mass: number;
    }>;
    
    // After state
    afterState: Array<{
      basinId: string;
      centroid: BabelCoordinate;
      mass: number;
    }>;
    
    // Metrics
    errorBeforeCorrection: number;
    expectedErrorAfterCorrection: number;
    
    // Approval
    approvalMethod: 'AUTO' | 'TGA1';
  };
}
```

---

## 4. CATEGORY → BASIN MAPPING

### 4.1 Category Centers

Wikipedia categories map to regions in Babel space:

```typescript
const CATEGORY_CENTERS: Record<string, BabelCoordinate> = {
  // Sciences
  'Physics': { u: 180, v: 60, w: 80 },
  'Chemistry': { u: 170, v: 70, w: 90 },
  'Biology': { u: 160, v: 80, w: 100 },
  'Astronomy': { u: 200, v: 50, w: 60 },
  'Mathematics': { u: 190, v: 40, w: 70 },
  
  // Humanities
  'Philosophy': { u: 80, v: 180, w: 120 },
  'History': { u: 90, v: 170, w: 130 },
  'Literature': { u: 70, v: 190, w: 140 },
  'Psychology': { u: 100, v: 160, w: 150 },
  
  // Technology
  'Computer Science': { u: 200, v: 100, w: 50 },
  'Engineering': { u: 190, v: 90, w: 60 },
  'Software': { u: 210, v: 110, w: 40 },
  
  // Geography (for honest limitation)
  'Geography': { u: 128, v: 128, w: 200 },  // Far corner - mostly empty
  'Cities': { u: 130, v: 130, w: 210 },
  
  // Constitutional (protected)
  'Constitution': { u: 128, v: 128, w: 128 },  // Center - special handling
  
  // Identity
  'Self': { u: 50, v: 200, w: 200 },
};
```

### 4.2 Category Inheritance

Wikipedia categories form a hierarchy. Map child categories to parent centers:

```typescript
function mapCategoryToBasinRegion(categories: string[]): BabelCoordinate {
  // Priority order: most specific category that has a mapping
  const categoryPriority = [
    // Specific first
    'Planets', 'Stars', 'Galaxies',           // → Astronomy
    'Chemical elements', 'Organic chemistry', // → Chemistry
    'Quantum mechanics', 'Thermodynamics',    // → Physics
    // General fallback
    'Science', 'Technology', 'Philosophy', 'History'
  ];
  
  for (const cat of categoryPriority) {
    if (categories.some(c => c.includes(cat))) {
      return CATEGORY_CENTERS[getParentCategory(cat)];
    }
  }
  
  // Default: center of manifold (will likely be a miss)
  return { u: 128, v: 128, w: 128 };
}
```

### 4.3 Dynamic Basin Discovery

When a category has no corresponding basin:

```typescript
interface BasinProposal {
  proposalId: string;
  
  // From category
  categoryName: string;
  suggestedCenter: BabelCoordinate;
  
  // Evidence
  exampleArticles: string[];       // Articles that need this basin
  missCount: number;               // How many times queries missed here
  
  // For TGA1 review
  suggestedKeywords: string[];
  suggestedAnchorText: string;
  
  // Status
  status: 'PROPOSED' | 'TGA1_APPROVED' | 'TGA1_REJECTED' | 'CREATED';
}
```

---

## 5. THE T-BPTT ALGORITHM

### 5.1 Forward Pass: Trajectory Simulation

```typescript
function simulateTrajectory(
  example: TrainingExample,
  basins: Basin[],
  config: BPTTConfig
): NavigationTrajectory {
  const steps: TrajectoryStep[] = [];
  let currentPosition = { ...example.queryVector };
  
  for (let step = 0; step < config.TRAJECTORY_STEPS; step++) {
    const activeBasins: TrajectoryStep['activeBasins'] = [];
    let totalForce: BabelVector = { u: 0, v: 0, w: 0 };
    
    // Calculate gravitational influence from all basins
    for (const basin of basins) {
      const direction = subtract(basin.center, currentPosition);
      const distance = magnitude(direction) + config.EPSILON;
      
      // Gravity: F = G * M / r²
      const forceMagnitude = (config.G * basin.mass) / (distance * distance);
      
      // Skip negligible forces
      if (forceMagnitude < config.MIN_FORCE_THRESHOLD) continue;
      
      const forceVector = scale(normalize(direction), forceMagnitude);
      
      activeBasins.push({
        basinId: basin.id,
        basinCenter: basin.center,
        distanceToQuery: distance,
        forceVector,
        forceMagnitude
      });
      
      totalForce = add(totalForce, forceVector);
    }
    
    // Apply force with drag
    const displacement = scale(totalForce, config.DELTA_T);
    const newPosition = add(currentPosition, displacement);
    
    // Clamp to manifold bounds
    newPosition.u = clamp(newPosition.u, 0, 255);
    newPosition.v = clamp(newPosition.v, 0, 255);
    newPosition.w = clamp(newPosition.w, 0, 255);
    
    steps.push({
      stepIndex: step,
      position: currentPosition,
      activeBasins,
      totalForce,
      newPosition
    });
    
    currentPosition = newPosition;
  }
  
  // Find final basin
  const finalBasin = findNearestBasin(currentPosition, basins);
  
  return {
    example,
    steps,
    finalPosition: currentPosition,
    finalBasinId: finalBasin.id,
    finalDistance: distance(currentPosition, finalBasin.center),
    startTick: getCurrentTick(),
    endTick: getCurrentTick(),
    durationMs: 0
  };
}
```

### 5.2 Error Calculation

```typescript
function calculateRoutingError(
  trajectory: NavigationTrajectory,
  targetBasin: Basin
): RoutingError {
  const isCorrect = trajectory.finalBasinId === targetBasin.id;
  
  // Global error vector: points from where we landed to where we should be
  const errorVector = subtract(targetBasin.center, trajectory.finalPosition);
  const errorMagnitude = magnitude(errorVector);
  
  // Per-step error analysis
  const stepErrors = trajectory.steps.map((step, idx) => {
    // Ideal direction at this step: toward target
    const idealDirection = normalize(subtract(targetBasin.center, step.position));
    
    // Actual direction: where we actually moved
    const actualDirection = normalize(step.totalForce);
    
    // Alignment: 1.0 = perfect, 0 = perpendicular, -1.0 = opposite
    const alignmentScore = dot(idealDirection, actualDirection);
    
    return {
      stepIndex: idx,
      position: step.position,
      idealDirection,
      actualDirection,
      alignmentScore
    };
  });
  
  return {
    trajectory,
    expectedBasinId: targetBasin.id,
    actualBasinId: trajectory.finalBasinId,
    isCorrect,
    errorVector,
    errorMagnitude,
    stepErrors
  };
}
```

### 5.3 Backward Pass: Gradient Propagation

```typescript
function backpropagateCorrections(
  error: RoutingError,
  config: BPTTConfig
): BasinCorrection[] {
  const corrections: BasinCorrection[] = [];
  
  // Walk backward through trajectory (like BPTT through time)
  for (let i = error.trajectory.steps.length - 1; i >= 0; i--) {
    const step = error.trajectory.steps[i];
    const stepError = error.stepErrors[i];
    
    for (const basinInfluence of step.activeBasins) {
      // Vector from query position to basin
      const pullVector = subtract(basinInfluence.basinCenter, step.position);
      const pullDirection = normalize(pullVector);
      
      // How aligned was this pull with what we SHOULD have done?
      // alignment > 0: Basin pulled toward target (helpful)
      // alignment < 0: Basin pulled away from target (harmful)
      const alignment = dot(pullDirection, stepError.idealDirection);
      
      // Skip basins with negligible influence
      if (Math.abs(alignment) < config.ALIGNMENT_THRESHOLD) continue;
      
      let correction: BasinCorrection;
      
      if (alignment < 0) {
        // REPULSE: This basin was a distractor
        // Push it away from this trajectory path
        const repulsionMagnitude = Math.abs(alignment) * config.LEARNING_RATE * config.REPULSION_FACTOR;
        const repulsionVector = scale(pullDirection, -repulsionMagnitude);
        
        // Clamp maximum shift
        const clampedRepulsion = clampMagnitude(repulsionVector, config.MAX_CENTROID_SHIFT);
        
        const basin = getBasin(basinInfluence.basinId);
        const newCentroid = add(basin.center, clampedRepulsion);
        
        // Mass reduction (basin becomes less influential)
        const massDelta = -config.MASS_DECAY_RATE * Math.abs(alignment);
        const newMass = Math.max(config.MIN_BASIN_MASS, basin.mass + massDelta);
        
        correction = {
          basinId: basinInfluence.basinId,
          basinName: basin.name,
          action: 'REPULSE',
          centroidDelta: clampedRepulsion,
          newCentroid: clampCoordinate(newCentroid),
          massDelta,
          newMass,
          reason: `Pulled query away from target at step ${i}`,
          trajectoryStepIndex: i,
          alignmentScore: alignment,
          correctionId: generateUUID(),
          timestamp: Date.now()
        };
        
      } else {
        // REINFORCE: This basin was helpful but maybe not strong enough
        // Pull it slightly closer to the trajectory path AND increase mass
        const attractionMagnitude = alignment * config.LEARNING_RATE * 0.5;  // Attraction is gentler
        const attractionVector = scale(pullDirection, -attractionMagnitude); // Negative = toward query
        
        const clampedAttraction = clampMagnitude(attractionVector, config.MAX_CENTROID_SHIFT * 0.5);
        
        const basin = getBasin(basinInfluence.basinId);
        const newCentroid = add(basin.center, clampedAttraction);
        
        // Mass increase (basin becomes more influential)
        const massDelta = config.MASS_GROWTH_RATE * alignment;
        const newMass = Math.min(config.MAX_BASIN_MASS, basin.mass + massDelta);
        
        correction = {
          basinId: basinInfluence.basinId,
          basinName: basin.name,
          action: 'REINFORCE',
          centroidDelta: clampedAttraction,
          newCentroid: clampCoordinate(newCentroid),
          massDelta,
          newMass,
          reason: `Helped pull query toward target at step ${i}`,
          trajectoryStepIndex: i,
          alignmentScore: alignment,
          correctionId: generateUUID(),
          timestamp: Date.now()
        };
      }
      
      corrections.push(correction);
    }
  }
  
  // Deduplicate corrections to same basin (take strongest)
  return deduplicateCorrections(corrections);
}

function deduplicateCorrections(corrections: BasinCorrection[]): BasinCorrection[] {
  const byBasin = new Map<string, BasinCorrection[]>();
  
  for (const c of corrections) {
    const existing = byBasin.get(c.basinId) || [];
    existing.push(c);
    byBasin.set(c.basinId, existing);
  }
  
  const deduplicated: BasinCorrection[] = [];
  
  for (const [basinId, basinCorrections] of byBasin) {
    if (basinCorrections.length === 1) {
      deduplicated.push(basinCorrections[0]);
      continue;
    }
    
    // Multiple corrections to same basin: average the deltas
    const avgCentroidDelta = averageVectors(basinCorrections.map(c => c.centroidDelta));
    const avgMassDelta = average(basinCorrections.map(c => c.massDelta));
    
    // Determine overall action
    const repulsions = basinCorrections.filter(c => c.action === 'REPULSE').length;
    const reinforcements = basinCorrections.filter(c => c.action === 'REINFORCE').length;
    const action = repulsions > reinforcements ? 'REPULSE' : 'REINFORCE';
    
    const basin = getBasin(basinId);
    
    deduplicated.push({
      basinId,
      basinName: basin.name,
      action,
      centroidDelta: avgCentroidDelta,
      newCentroid: clampCoordinate(add(basin.center, avgCentroidDelta)),
      massDelta: avgMassDelta,
      newMass: clamp(basin.mass + avgMassDelta, MIN_BASIN_MASS, MAX_BASIN_MASS),
      reason: `Averaged ${basinCorrections.length} corrections`,
      trajectoryStepIndex: -1,  // Multiple steps
      alignmentScore: average(basinCorrections.map(c => c.alignmentScore)),
      correctionId: generateUUID(),
      timestamp: Date.now()
    });
  }
  
  return deduplicated;
}
```

---

## 6. APPROVAL WORKFLOW

### 6.1 Auto-Approval Criteria

```typescript
function shouldAutoApprove(batch: CorrectionBatch, config: BPTTConfig): boolean {
  // Auto-approve if:
  // 1. Few basins affected
  if (batch.totalBasinsAffected > config.AUTO_APPROVE_MAX_BASINS) {
    return false;
  }
  
  // 2. No constitutional basins affected
  const constitutionalBasins = ['SOVEREIGNTY', 'AUXILIARY', 'CHAMBERS', 'COGNITIVE', 'DATA', 'SUPREMACY'];
  const affectsConstitutional = batch.corrections.some(c => 
    constitutionalBasins.includes(c.basinId)
  );
  if (affectsConstitutional) {
    return false;
  }
  
  // 3. All centroid shifts are small
  const maxShift = Math.max(...batch.corrections.map(c => magnitude(c.centroidDelta)));
  if (maxShift > config.AUTO_APPROVE_MAX_SHIFT) {
    return false;
  }
  
  // 4. All mass changes are small
  const maxMassChange = Math.max(...batch.corrections.map(c => Math.abs(c.massDelta)));
  if (maxMassChange > config.AUTO_APPROVE_MAX_MASS_CHANGE) {
    return false;
  }
  
  return true;
}
```

### 6.2 TGA1 Review Queue

```typescript
interface TGA1ReviewItem {
  batchId: string;
  queuedAt: number;
  
  summary: {
    exampleTitle: string;
    expectedBasin: string;
    actualBasin: string;
    totalCorrections: number;
    repulsions: number;
    reinforcements: number;
    maxShiftMagnitude: number;
    maxMassChange: number;
  };
  
  corrections: BasinCorrection[];
  
  // For visualization
  trajectoryVisualization: string;  // SVG or URL
  beforeAfterComparison: string;
}

// API Endpoints
// GET  /api/tga1/bptt-review-queue
// POST /api/tga1/bptt-approve/:batchId
// POST /api/tga1/bptt-reject/:batchId
// POST /api/tga1/bptt-modify/:batchId  (adjust corrections before approving)
```

---

## 7. AUTONOMOUS LEARNING SCHEDULER

### 7.1 Heartbeat Integration

```typescript
class BPTTScheduler {
  private heartbeat: OrganismHeartbeat;
  private basinManager: BasinManager;
  private riverHistory: RiverHistoryStore;
  private wormLogger: WORMLogger;
  
  private lastTrainingTick: number = 0;
  private trainingStats: TrainingStats;
  
  async onHeartbeatTick(tick: number): Promise<void> {
    // Run training every TRAINING_INTERVAL_TICKS
    if (tick - this.lastTrainingTick < BPTT_CONFIG.TRAINING_INTERVAL_TICKS) {
      return;
    }
    
    this.lastTrainingTick = tick;
    
    try {
      await this.runTrainingBatch();
    } catch (error) {
      console.error('[BPTT] Training batch failed:', error);
      this.trainingStats.failures++;
    }
  }
  
  async runTrainingBatch(): Promise<void> {
    const batchStart = Date.now();
    
    // 1. Sample training examples from River history
    const examples = await this.sampleTrainingExamples(BPTT_CONFIG.EXAMPLES_PER_BATCH);
    
    if (examples.length === 0) {
      console.log('[BPTT] No training examples available');
      return;
    }
    
    const basins = this.basinManager.getAllBasins();
    const allCorrections: CorrectionBatch[] = [];
    
    // 2. Process each example
    for (const example of examples) {
      // Forward pass
      const trajectory = simulateTrajectory(example, basins, BPTT_CONFIG);
      
      // Get target basin
      const targetBasin = this.basinManager.getBasinForCategory(example.primaryCategory);
      if (!targetBasin) {
        // No basin exists for this category - propose one
        this.proposeNewBasin(example);
        continue;
      }
      
      // Calculate error
      const error = calculateRoutingError(trajectory, targetBasin);
      
      if (error.isCorrect) {
        // Correct routing - minor reinforcement only
        this.trainingStats.correctRoutes++;
        continue;
      }
      
      // Backward pass
      const corrections = backpropagateCorrections(error, BPTT_CONFIG);
      
      if (corrections.length === 0) continue;
      
      // Create batch
      const batch: CorrectionBatch = {
        batchId: generateUUID(),
        trainingExampleId: example.articleId,
        corrections,
        totalBasinsAffected: corrections.length,
        repulsions: corrections.filter(c => c.action === 'REPULSE').length,
        reinforcements: corrections.filter(c => c.action === 'REINFORCE').length,
        requiresTGA1Review: !shouldAutoApprove({ corrections } as any, BPTT_CONFIG),
        approvalStatus: 'PENDING',
      };
      
      allCorrections.push(batch);
    }
    
    // 3. Apply or queue corrections
    for (const batch of allCorrections) {
      if (batch.requiresTGA1Review) {
        await this.queueForTGA1Review(batch);
      } else {
        await this.applyCorrections(batch);
        batch.approvalStatus = 'AUTO_APPROVED';
        batch.approvedAt = Date.now();
        batch.approvedBy = 'AUTO';
      }
    }
    
    // 4. Log stats
    const batchDuration = Date.now() - batchStart;
    this.trainingStats.totalBatches++;
    this.trainingStats.totalExamples += examples.length;
    this.trainingStats.lastBatchDurationMs = batchDuration;
    
    console.log(`[BPTT] Training batch complete: ${examples.length} examples, ${allCorrections.length} corrections, ${batchDuration}ms`);
  }
  
  async applyCorrections(batch: CorrectionBatch): Promise<void> {
    // Capture before state for WORM
    const beforeState = batch.corrections.map(c => ({
      basinId: c.basinId,
      centroid: { ...this.basinManager.getBasin(c.basinId).center },
      mass: this.basinManager.getBasin(c.basinId).mass
    }));
    
    // Apply each correction
    for (const correction of batch.corrections) {
      const basin = this.basinManager.getBasin(correction.basinId);
      
      // Update centroid
      basin.center = correction.newCentroid;
      
      // Update mass
      basin.mass = correction.newMass;
    }
    
    // Persist to disk
    await this.basinManager.saveBasins();
    
    // Capture after state
    const afterState = batch.corrections.map(c => ({
      basinId: c.basinId,
      centroid: { ...this.basinManager.getBasin(c.basinId).center },
      mass: this.basinManager.getBasin(c.basinId).mass
    }));
    
    // WORM receipt
    const receipt: LearningWORMReceipt = {
      receiptId: generateUUID(),
      previousHash: this.wormLogger.getLastHash(),
      hash: '', // Computed after
      eventType: 'BPTT_CORRECTION',
      timestamp: Date.now(),
      tick: this.heartbeat.getCurrentTick(),
      payload: {
        batchId: batch.batchId,
        exampleId: batch.trainingExampleId,
        beforeState,
        afterState,
        errorBeforeCorrection: 0, // TODO: compute
        expectedErrorAfterCorrection: 0,
        approvalMethod: batch.approvedBy === 'AUTO' ? 'AUTO' : 'TGA1'
      }
    };
    
    receipt.hash = computeReceiptHash(receipt);
    await this.wormLogger.log(receipt);
  }
}
```

### 7.2 Training Example Sampler

```typescript
async function sampleTrainingExamples(count: number): Promise<TrainingExample[]> {
  const riverHistory = await getRiverHistory();
  
  // Prioritize recent articles (freshness)
  // But also include some random older ones (coverage)
  const recentCount = Math.floor(count * 0.7);
  const randomCount = count - recentCount;
  
  const recent = riverHistory
    .sort((a, b) => b.processedAt - a.processedAt)
    .slice(0, recentCount);
  
  const older = shuffle(riverHistory.slice(recentCount))
    .slice(0, randomCount);
  
  return [...recent, ...older].map(article => ({
    articleId: article.id,
    articleTitle: article.title,
    keywords: article.keywords,
    queryVector: computeQueryVector(article.keywords),
    categories: article.categories,
    primaryCategory: article.categories[0],
    targetBasinId: mapCategoryToBasinId(article.categories),
    targetCoordinate: mapCategoryToCoordinate(article.categories),
    extractedAt: article.processedAt,
    riverBatchId: article.batchId
  }));
}
```

---

## 8. CONFIGURATION

```typescript
const BPTT_CONFIG = {
  // Scheduling
  TRAINING_INTERVAL_TICKS: 100,     // Every 10 seconds at 10Hz heartbeat
  EXAMPLES_PER_BATCH: 10,           // Training examples per batch
  
  // Physics
  G: 0.1,                           // Gravitational constant
  DELTA_T: 0.1,                     // Time step
  TRAJECTORY_STEPS: 8,              // Steps per forward pass
  EPSILON: 0.1,                     // Softening for gravity
  MIN_FORCE_THRESHOLD: 0.01,        // Ignore negligible forces
  
  // Learning
  LEARNING_RATE: 0.05,
  LEARNING_RATE_DECAY: 0.9999,      // Per-batch decay
  REPULSION_FACTOR: 1.2,            // Repulsion stronger than attraction
  MASS_DECAY_RATE: 0.02,            // How much mass lost on repulsion
  MASS_GROWTH_RATE: 0.01,           // How much mass gained on reinforcement
  
  // Stability
  MAX_CENTROID_SHIFT: 5.0,          // Max units per correction
  ALIGNMENT_THRESHOLD: 0.1,         // Ignore weakly aligned basins
  MIN_BASIN_MASS: 0.1,              // Basins can't die
  MAX_BASIN_MASS: 100.0,            // Prevent runaway growth
  
  // Approval
  AUTO_APPROVE_MAX_BASINS: 3,       // Auto-approve if ≤3 basins affected
  AUTO_APPROVE_MAX_SHIFT: 2.0,      // Auto-approve if max shift ≤2 units
  AUTO_APPROVE_MAX_MASS_CHANGE: 0.05, // Auto-approve if mass change ≤5%
  
  // Protected basins (never auto-modified)
  PROTECTED_BASINS: [
    'SOVEREIGNTY', 'AUXILIARY', 'CHAMBERS',
    'COGNITIVE', 'DATA', 'SUPREMACY',
    'IDENTITY'
  ],
  
  // Gradient health
  GRADIENT_EXPLOSION_THRESHOLD: 100.0, // Halt if gradient exceeds this
  GRADIENT_VANISHING_THRESHOLD: 0.001, // Warn if gradient below this
};
```

---

## 9. TELEMETRY & MONITORING

### 9.1 Training Stats

```typescript
interface TrainingStats {
  // Counts
  totalBatches: number;
  totalExamples: number;
  correctRoutes: number;
  incorrectRoutes: number;
  
  // Corrections
  totalCorrections: number;
  repulsions: number;
  reinforcements: number;
  autoApproved: number;
  tga1Approved: number;
  tga1Rejected: number;
  
  // Performance
  avgBatchDurationMs: number;
  lastBatchDurationMs: number;
  
  // Health
  failures: number;
  gradientExplosions: number;
  gradientVanishes: number;
  
  // Basin evolution
  basinsCreated: number;
  basinsModified: number;
  avgCentroidShift: number;
  avgMassChange: number;
}
```

### 9.2 API Endpoints

```typescript
// GET /api/bptt/stats
// Returns current training statistics

// GET /api/bptt/history?limit=100
// Returns recent training batches

// GET /api/bptt/basin/:id/evolution
// Returns how a specific basin has evolved over time

// POST /api/bptt/pause
// Pauses autonomous training

// POST /api/bptt/resume
// Resumes autonomous training

// POST /api/bptt/force-batch
// Forces an immediate training batch (for testing)
```

---

## 10. INTEGRATION CHECKLIST

### 10.1 Dependencies

- [ ] `OrganismHeartbeat` running at 10Hz
- [ ] `BasinManager` with save/load capability
- [ ] `RiverHistoryStore` with processed articles
- [ ] `WORMLogger` for audit trail
- [ ] `CSN-1 Sentinel` for constitutional protection

### 10.2 Files to Create

| File | Purpose |
|------|---------|
| `server/biollm/organism/learning/bptt-scheduler.ts` | Main scheduler class |
| `server/biollm/organism/learning/trajectory-simulator.ts` | Forward pass |
| `server/biollm/organism/learning/error-calculator.ts` | Error measurement |
| `server/biollm/organism/learning/gradient-propagator.ts` | Backward pass |
| `server/biollm/organism/learning/correction-applicator.ts` | Apply changes |
| `server/biollm/organism/learning/bptt-types.ts` | Type definitions |
| `server/biollm/organism/learning/category-mapping.ts` | Category → Basin |
| `server/routes/bptt-routes.ts` | API endpoints |

### 10.3 Integration Points

| System | Integration |
|--------|-------------|
| Heartbeat | Call `bpttScheduler.onHeartbeatTick(tick)` each pulse |
| Basin Manager | Expose `getBasinForCategory()`, `saveBasins()` |
| River Controller | Store processed articles for training |
| WORM Logger | New `BPTT_CORRECTION` event type |
| TGA1 Interface | Review queue for large corrections |
| Telemetry | Include training stats in HomeostasisPacket |

---

## 11. VERIFICATION PROTOCOL

### 11.1 Unit Tests

```typescript
describe('T-BPTT', () => {
  it('forward pass produces trajectory with expected steps', () => {
    const example = createMockExample('Physics article');
    const basins = createMockBasins();
    const trajectory = simulateTrajectory(example, basins, BPTT_CONFIG);
    
    expect(trajectory.steps.length).toBe(BPTT_CONFIG.TRAJECTORY_STEPS);
    expect(trajectory.finalPosition).toBeDefined();
  });
  
  it('error calculation detects wrong basin', () => {
    const trajectory = createMockTrajectory('landed in Chemistry');
    const targetBasin = createMockBasin('Physics');
    const error = calculateRoutingError(trajectory, targetBasin);
    
    expect(error.isCorrect).toBe(false);
    expect(error.errorMagnitude).toBeGreaterThan(0);
  });
  
  it('backward pass generates repulsion for distractor', () => {
    const error = createMockError('Chemistry pulled away from Physics');
    const corrections = backpropagateCorrections(error, BPTT_CONFIG);
    
    const chemistryCorrection = corrections.find(c => c.basinName === 'Chemistry');
    expect(chemistryCorrection?.action).toBe('REPULSE');
    expect(chemistryCorrection?.massDelta).toBeLessThan(0);
  });
  
  it('auto-approval respects thresholds', () => {
    const smallBatch = createMockBatch(2, 1.0);  // 2 basins, small shift
    const largeBatch = createMockBatch(10, 5.0); // 10 basins, large shift
    
    expect(shouldAutoApprove(smallBatch, BPTT_CONFIG)).toBe(true);
    expect(shouldAutoApprove(largeBatch, BPTT_CONFIG)).toBe(false);
  });
});
```

### 11.2 Integration Test

```typescript
describe('T-BPTT Integration', () => {
  it('corrects Mercury routing over 10 training batches', async () => {
    // Setup: Mercury article categorized as Astronomy
    const mercuryExample = {
      articleTitle: 'Mercury (planet)',
      keywords: ['mercury', 'planet', 'orbit', 'solar system'],
      categories: ['Planets', 'Solar System'],
      primaryCategory: 'Astronomy'
    };
    
    // Initial state: query lands in Chemistry (wrong)
    let trajectory = simulateTrajectory(mercuryExample, getBasins(), BPTT_CONFIG);
    expect(trajectory.finalBasinId).toBe('Chemistry');  // Wrong!
    
    // Run 10 training batches with Mercury as one example
    for (let i = 0; i < 10; i++) {
      await bpttScheduler.runTrainingBatch();
    }
    
    // After training: query should land in Astronomy
    trajectory = simulateTrajectory(mercuryExample, getBasins(), BPTT_CONFIG);
    expect(trajectory.finalBasinId).toBe('Astronomy');  // Correct!
  });
});
```

---

## 12. ROLLBACK PROCEDURE

If T-BPTT causes instability:

1. **Immediate**: `POST /api/bptt/pause` to stop training
2. **Diagnose**: Check `/api/bptt/history` for problematic batches
3. **Rollback**: Use WORM receipts to reverse specific corrections
4. **Restore**: Load basin state from last known-good checkpoint

```typescript
async function rollbackToBatch(batchId: string): Promise<void> {
  const receipts = await wormLogger.getReceiptsAfter(batchId);
  
  for (const receipt of receipts.reverse()) {
    if (receipt.eventType === 'BPTT_CORRECTION') {
      // Restore before state
      for (const before of receipt.payload.beforeState) {
        const basin = basinManager.getBasin(before.basinId);
        basin.center = before.centroid;
        basin.mass = before.mass;
      }
    }
  }
  
  await basinManager.saveBasins();
  console.log(`[BPTT] Rolled back to state before batch ${batchId}`);
}
```

---

## 13. FUTURE EXTENSIONS

### 13.1 Truncated BPTT

For very long trajectories, only backpropagate through last N steps:

```typescript
const TRUNCATION_LENGTH = 4;  // Only backprop through last 4 steps
const truncatedSteps = trajectory.steps.slice(-TRUNCATION_LENGTH);
```

### 13.2 Batch Normalization

Normalize corrections across a batch to prevent oscillation:

```typescript
function normalizeCorrections(corrections: BasinCorrection[]): BasinCorrection[] {
  const avgMagnitude = average(corrections.map(c => magnitude(c.centroidDelta)));
  return corrections.map(c => ({
    ...c,
    centroidDelta: scale(c.centroidDelta, 1 / avgMagnitude)
  }));
}
```

### 13.3 Momentum

Track running average of gradients for smoother updates:

```typescript
interface BasinMomentum {
  basinId: string;
  centroidVelocity: BabelVector;  // Exponential moving average
  massVelocity: number;
}

function applyMomentum(correction: BasinCorrection, momentum: BasinMomentum): BasinCorrection {
  const BETA = 0.9;  // Momentum factor
  
  momentum.centroidVelocity = add(
    scale(momentum.centroidVelocity, BETA),
    scale(correction.centroidDelta, 1 - BETA)
  );
  
  return {
    ...correction,
    centroidDelta: momentum.centroidVelocity
  };
}
```

---

## APPENDIX A: MATHEMATICAL FOUNDATION

### Traditional BPTT (from RNN theory)

The error at layer i is:
```
D_hi J = D*f_{i+1}(h_i) · D_{h_{i+1}} J + D*g(h_i) · e_i
```

### Topological BPTT Translation

The correction at position p_i is:
```
Δbasin_k = -η · alignment(pull_k, error) · normalize(pull_k)

where:
  pull_k = basin_k.center - p_i
  error = target.center - final_position
  alignment = dot(pull_k, error) / (|pull_k| · |error|)
```

The sign of alignment determines repulsion vs reinforcement:
- alignment < 0: Basin pulled AGAINST error direction → REPULSE
- alignment > 0: Basin pulled WITH error direction → REINFORCE

---

**END OF SPECIFICATION**

*The organism learns. Not from gradient descent on token loss, but from physical reshaping of semantic space based on routing errors. The river carves its own channels.*
