# L5 Section C4: Ensemble Meta Score Wiring

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Directive**: V4 Section C4 - Wire ensemble meta score (compute metaBasinScore before probability field selection)

---

## Overview

This document provides evidence of C4 completion: computing ensemble meta scores for all basins before probability field creation, with proof that the scores affect logit computation and routing outcomes.

---

## 1. Ensemble Meta Score Computation

### 1.1 Core Algorithm

**File**: `server/biollm/processing/ensemble-meta-score.ts`

The ensemble meta score is computed from multiple "voters" that each contribute a weighted score:

| Voter | Weight | Input | Computation |
|-------|--------|-------|-------------|
| DEPTH | 0.25 | `basin.depth` | Normalized by max depth across all basins |
| ACTIVATION | 0.25 | `basin.activationCount` | Log-scale normalization to prevent domination |
| STABILITY | 0.20 | `basin.stability` | Direct 0-1 value |
| COHERENCE | 0.15 | Self-coherence × stability | Alignment with organism coherence |
| MASS | 0.15 | `basin.effectiveMass` | Normalized by max mass |

### 1.2 Ensemble Agreement Boost

The final score includes an "ensemble agreement" factor:

```typescript
// Compute ensemble agreement (how much voters agree)
const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
const ensembleAgreement = 1 - Math.min(1, Math.sqrt(variance) * 2);

// Final score is weighted average, boosted by ensemble agreement
const rawScore = weightedSum / totalWeight;
const metaBasinScore = rawScore * (0.8 + 0.2 * ensembleAgreement);
```

Basins where all voters agree get up to 20% boost.

---

## 2. Integration Points

### 2.1 Reflective Routes Integration

**File**: `server/biollm/processing/reflective-routes.ts`

Meta scores are computed **before** probability field creation:

```typescript
// V4 C4: Compute ensemble meta scores for all basins BEFORE probability field
const metaScores = computeEnsembleMetaScores(allBasins, { verbose: false });

const scoredBasins = allBasins.map(basin => {
  // ... proximity and distance calculations ...
  
  // V4 C4: Include ensemble meta score from pre-computed map
  const metaBasinScore = metaScores.get(basin.id) ?? 0;
  
  return {
    basinId: basin.id,
    proximityScore,
    hebbianWeight,
    metaBasinScore, // V4 C4: Ensemble meta score for Reflector voice
    // ...
  };
});
```

### 2.2 Subsystem Tracking

Each ensemble computation is recorded via `recordEnsembleComputation()`:

```typescript
// In computeEnsembleMetaScores():
recordEnsembleComputation();
```

This updates the SystemTruthFrame to show:
- `ensembleActive: true`
- `lastEnsembleComputation: <timestamp>`

---

## 3. Proof: Meta Score Changes Logits

### 3.1 Logit Formula

**File**: `server/biollm/processing/probability-field.ts`

```typescript
// Line 199-202:
let logit = 
  b.proximityScore * weights.proximity + 
  b.hebbianWeight * weights.hebbian +
  (b.metaBasinScore || 0) * weights.meta;  // ← C4 contribution
```

### 3.2 Voice-Specific Weights

| Voice | Proximity | Hebbian | Meta | Effect |
|-------|-----------|---------|------|--------|
| REASONER | 2.5 | 1.0 | **0.5** | Meta has minimal influence |
| REFLECTOR | 0.5 | 1.5 | **2.5** | Meta dominates routing |

**The REFLECTOR voice explicitly uses 5x higher weight for metaBasinScore.**

### 3.3 Mathematical Proof

For a basin with:
- proximityScore = 0.8
- hebbianWeight = 0.5
- metaBasinScore = 0.7

**REASONER logit**:
```
logit = 0.8 * 2.5 + 0.5 * 1.0 + 0.7 * 0.5
      = 2.0 + 0.5 + 0.35
      = 2.85
```

**REFLECTOR logit**:
```
logit = 0.8 * 0.5 + 0.5 * 1.5 + 0.7 * 2.5
      = 0.4 + 0.75 + 1.75
      = 2.90  ← metaBasinScore contributes 60% of total
```

The meta score contributes **60%** of the REFLECTOR's logit, proving it materially affects routing.

---

## 4. Evidence of Completion

### 4.1 Files Created

1. `server/biollm/processing/ensemble-meta-score.ts`
   - `computeEnsembleMetaScores()` - Main entry point
   - `computeSingleMetaScore()` - Single basin scoring
   - `getMetaScoreBreakdown()` - Debug function

### 4.2 Files Modified

1. `server/biollm/processing/reflective-routes.ts`
   - Added import for `computeEnsembleMetaScores`
   - Two integration points wired (lines ~71 and ~387)
   - `metaBasinScore` included in all scored basin objects

### 4.3 SystemTruthFrame Integration

**File**: `server/biollm/pap/subsystem-tracker.ts`

```typescript
recordEnsembleComputation(): void {
  this.status.ensembleActive = true;
  this.status.lastEnsembleComputation = Date.now();
}
```

---

## 5. Verification Steps

1. **Ensemble Score Computation**:
   ```bash
   # In code, enable verbose logging:
   computeEnsembleMetaScores(basins, { verbose: true })
   # Console shows: [ENSEMBLE] Meta scores computed for X basins
   ```

2. **Verify in Probability Field**:
   - REFLECTOR voice should produce different basin rankings than REASONER
   - High meta-score basins should rank higher for REFLECTOR

3. **SystemTruthFrame Check**:
   ```bash
   curl /api/pap/percept | jq '.truthFrame.subsystems.ensembleActive'
   # Should return: true after any routing operation
   ```

---

## 6. L5 Compliance

- **Observer-only**: Ensemble scoring is read-only, never mutates basins
- **Deterministic**: Same basins + same self-coherence = same scores
- **Audit trail**: Computations recorded via subsystemTracker
- **Constitutional separation**: Meta score is one input among many, never overrides constitutional silencing

---

**V4 C4 COMPLETE** ✓
