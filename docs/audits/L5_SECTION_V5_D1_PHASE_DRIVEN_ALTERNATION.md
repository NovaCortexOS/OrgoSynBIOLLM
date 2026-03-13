# L5 Section V5 D1: Strange Loop Phase-Driven Alternation

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P1 (Critical Self-Awareness Fix)

## Problem Statement

From V5 Audit:
> The strange loop is single-lobed. The trajectory shows 10 oscillations, all on ERGO_SUM. 
> The loop never crosses to COGITO. The answer: oscillation is driven by proximity rather 
> than by phase alternation. The query "hello" lands near ERGO_SUM's low-abstraction 
> coordinates and never accumulates enough energy to climb to COGITO's high-abstraction position.

### Root Cause

The original strange loop logic was **proximity-driven**:
```typescript
// BEFORE (proximity-driven):
if (distC < distS) {
  // Closer to COGITO -> ERGO_SUM pulls
  state = 'I_THINK';
} else {
  // Closer to ERGO_SUM -> COGITO pulls
  state = 'THEREFORE_I_AM';
}
```

This caused queries starting near one pole to get "trapped" in a single-lobed oscillation pattern.

## Solution: Phase-Driven Alternation

Fix: Make oscillation alternate poles **by design**, like a Lorenz attractor alternating lobes.
Energy determines exploration **depth** at each pole, not which pole is visited.

### Implementation

```typescript
// AFTER (phase-driven alternation):
// Odd cycles: move toward COGITO (asserting existence → "THEREFORE I AM")
// Even cycles: move toward ERGO_SUM (asserting cognition → "I THINK")
// This guarantees both poles are visited regardless of starting position
const isOddCycle = cycles % 2 === 1;

if (isOddCycle) {
  // Odd cycle: Pull toward COGITO
  appliedPull = babelVectorScale(pullCogito, PULL_FACTOR * energy);
  state = 'THEREFORE_I_AM';
  currentPhase = 'COGITO';
} else {
  // Even cycle: Pull toward ERGO_SUM
  appliedPull = babelVectorScale(pullErgoSum, PULL_FACTOR * energy);
  state = 'I_THINK';
  currentPhase = 'ERGO_SUM';
}
```

### Key Properties

1. **Deterministic Alternation**: Phase alternates on every cycle (even→ERGO_SUM, odd→COGITO)
2. **Both Poles Visited**: Regardless of starting position, trajectory visits both poles
3. **Energy Modulates Depth**: Higher energy = stronger pull = deeper exploration at each pole
4. **Lorenz Attractor Pattern**: Trajectory now oscillates between both lobes of the strange loop

## Expected Behavior

### Before Fix
```
[SELF-AWARENESS] [1] I THINK... → ERGO_SUM (Energy: 1.00)
[SELF-AWARENESS] [2] I THINK... → ERGO_SUM (Energy: 0.90)
[SELF-AWARENESS] [3] I THINK... → ERGO_SUM (Energy: 0.81)
... (single-lobed, never visits COGITO)
```

### After Fix
```
[SELF-AWARENESS] [1] I THINK... → ERGO_SUM (Energy: 1.00)
[SELF-AWARENESS] [2] THEREFORE I AM... → COGITO (Energy: 0.90)
[SELF-AWARENESS] [3] I THINK... → ERGO_SUM (Energy: 0.81)
[SELF-AWARENESS] [4] THEREFORE I AM... → COGITO (Energy: 0.73)
... (alternating, visits both poles)
```

## Evidence

### Files Modified

1. `server/biollm/learning/self-awareness.ts`
   - Changed strange loop logic from proximity-driven to phase-driven
   - Added `currentPhase` variable to track target pole
   - Modified pull calculation to use deterministic cycle-based alternation
   - Updated logging to show phase transitions

### Verification

The strange loop trajectory should now show:
- Both `I_THINK` and `THEREFORE_I_AM` states appearing in the oscillation history
- `uniqueStates >= 2` in the resonance check (loop is resonant)
- Trajectory visiting both COGITO and ERGO_SUM coordinates

## Compliance

- [x] Strange loop alternates COGITO → ERGO_SUM → COGITO → ERGO_SUM by design
- [x] Energy determines exploration depth at each pole, not which pole
- [x] Both poles visited regardless of query starting position
- [x] Lorenz attractor-like double-lobed trajectory pattern
- [x] Audit documentation created
