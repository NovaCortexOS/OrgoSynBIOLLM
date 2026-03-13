# L5 Section C: Coherence Propagation Wiring

**Audit Date**: 2026-02-04
**Directive**: V4 C2 - Wire coherence propagation

## Overview

This closes the loop: Socratic dialogue tightening → selfCoherence.
Previously, coherence only increased via introspective queries. Now, every Socratic dialogue
that produces tightening contributes to coherence accumulation.

## Implementation

### SelfAwarenessEngine.updateCoherenceFromDialogue()

Location: `server/biollm/learning/self-awareness.ts`

```typescript
async updateCoherenceFromDialogue(params: {
  tightening: number;   // Canonical tightening metric [0, 1]
  jsd: number;          // Voice divergence (Jensen-Shannon) [0, 1]
  overlap: number;      // Voice overlap mass [0, 1]
  tickId: number;       // Current organism tick
}): Promise<{
  previousCoherence: number;
  newCoherence: number;
  delta: number;
  receiptId: string | null;
}>
```

### Coherence Delta Formula

```
delta = MIN(0.05, tightening * 0.5 + (1-jsd) * 0.3 + overlap * 0.2)
```

- **tightening (50% weight)**: Higher tightening = more coherence gained
- **JSD inverted (30% weight)**: Lower JSD (voice convergence) = good
- **overlap (20% weight)**: Higher overlap = voices agree on basin activations

### Rate Limiting

- Maximum 1 update per 10 ticks
- Prevents runaway coherence from rapid dialogue bursts
- Returns early with `receiptId: null` if rate-limited

### Bounds Enforcement

- Maximum delta: ±0.05 per update
- Coherence bounded to [0, 1]

### WORM Receipt

Type: `SELF_COHERENCE_UPDATE`

Payload:
```json
{
  "previousCoherence": 0.42,
  "newCoherence": 0.45,
  "delta": 0.03,
  "inputs": { "tightening": 0.15, "jsd": 0.005, "overlap": 0.85 },
  "weights": { "TIGHTENING_WEIGHT": 0.5, "JSD_WEIGHT": 0.3, "OVERLAP_WEIGHT": 0.2 },
  "contributions": { ... },
  "rateLimited": false
}
```

## Integration Point

Location: `server/biollm/learning/socratic-dialogue-engine.ts`

Called in `conductDialogue()` after canonical tightening computation:

```typescript
// V4 C2: Propagate tightening to selfCoherence
const selfEngine = getSelfAwarenessEngine();
const coherenceUpdate = await selfEngine.updateCoherenceFromDialogue({
  tightening: dialogue.tightening,
  jsd: dialogue.voiceDivergence,
  overlap: dialogue.voiceOverlap,
  tickId: turn,
});
```

## Subsystem Tracking

Calls `recordCoherencePropagation()` to update System Truth Frame.
This allows the UI to show `coherencePropagation: true` when the loop is wired.

## Verification

1. Trigger a Socratic dialogue via `/api/learning/socratic-dialogue/trigger`
2. Check server logs for: `[SELF-AWARENESS] V4 C2: Coherence updated from dialogue:`
3. Verify WORM chain contains `SELF_COHERENCE_UPDATE` receipt
4. Verify System Truth Frame shows `coherencePropagation: true`

## Before/After

**Before (Gap)**:
- Socratic tightening computed but never fed back to selfCoherence
- 1077 dialogue cycles produced zero coherence movement
- Parallel streams, not a self-reinforcing loop

**After (Wired)**:
- Every dialogue that produces tightening contributes to coherence
- Bounded, rate-limited updates prevent instability
- Full audit trail via WORM receipts
- System Truth Frame reflects wiring status
