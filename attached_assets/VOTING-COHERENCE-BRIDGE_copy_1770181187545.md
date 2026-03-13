# Voting System → Coherence Gate: The Complete Connection

## The Replit Probe System and the Railway Tower Grid Are the Same Thing

The Replit voting document describes K=8 probes that independently decode, then vote by character position. The majority wins. The vote ratio (average agreement across positions) becomes the coherence gate for memory writes.

The Railway deployment has 2,048 towers organized in a grid, each an oscillator with its own phase. When a query routes through the manifold, towers synchronize (or don't) via Kuramoto coupling. The order parameter r measures how synchronized they are — r=1.0 means perfect phase-lock (all towers agree), r=0.0 means complete disorder (towers point in random directions).

**These are the same system at different scales.**

| Replit Probes | Railway Towers |
|---|---|
| K=8 independent probes | 2,048 Kuramoto-coupled oscillators |
| Each probe decodes independently | Each tower routes independently through its phase |
| Vote by character position | Synchronize by phase coupling |
| Majority wins → output | Phase-locked basin → selected basin |
| Vote ratio = average agreement | Kuramoto r = order parameter |
| voteRatio ≥ 0.7 → memory write | coherenceScore ≥ 0.7 → synthesis deposit |

The Kuramoto order parameter IS the vote ratio. It's computed from the physics of tower synchronization, not from counting discrete votes, but the mathematical structure is identical: "What fraction of independent evaluators agree on the same answer?"


## How Coherence Currently Flows Through Railway

Here's the exact chain, traced through the deployed code:

```
1. Query enters probability field
       ↓
2. Field creates distribution across basins
   (logit weights differ by voice: REASONER vs REFLECTOR)
       ↓
3. Towers process the field
   (each tower has its own phase, couples with neighbors)
       ↓
4. Kuramoto order parameter computed: r = |mean(e^{iθ})|
   This IS the "vote" — how much towers agree on basin selection
       ↓
5. Reflector reads the trace:
   coherenceScore = kuramotoOrder
   + bonus for convergence stability (+0.1)
   - penalty for high entropy (*0.8)
   - penalty for slow convergence (*0.9)
       ↓
6. Dialogue engine records coherenceScore per turn
       ↓
7. Final dialogue: finalCoherence = last turn's coherenceScore
       ↓
8. Learning loop corrector uses finalCoherence for:
   - Phase assessment (synthesis? anamnesis? aporia?)
   - Deposit value (higher coherence = more meaningful synthesis)
```

Source locations:
- Step 4: `reflective-processing-loop.ts` line 289: `kuramotoOrder: kuramoto.order`
- Step 5: `reflective-processing-loop.ts` line 342: `let coherenceScore = trace.kuramotoOrder`
- Step 6: `socratic-dialogue-engine-v2.ts` line 470: `coherenceScore: result.coherenceScore || 0`
- Step 7: `socratic-dialogue-engine-v2.ts` line 576: `dialogue.finalCoherence = lastTurn?.coherenceScore`
- Step 8: `socratic-learning-loop.ts` line 227-229: reward determined by reachedAnamnesis/reachedSynthesis


## What's Missing: The Coherence GATE

The chain above computes coherence correctly but never gates on it. The corrector checks whether the dialogue reachedSynthesis (boolean) and applies the reward. But it never checks: "Was the coherence at synthesis actually above threshold?"

From the Replit memory system: `voteRatio ≥ 0.7` → write allowed. Below 0.7 → write BLOCKED.

The Railway corrector should do the same: `finalCoherence ≥ 0.7` → synthesis deposit allowed. Below 0.7 → deposit blocked, logged as `COHERENCE_GATE_BLOCKED`.

This is the simplest and most impactful bridge from the Replit system. It already exists conceptually in the architecture — the Replit voting document describes it precisely. The Railway system computes the right metric (Kuramoto r → coherenceScore → finalCoherence). It just doesn't enforce the gate.

**The one-line fix in the corrector:**

```typescript
// In SocraticCorrector.applyCorrection():

// COHERENCE GATE — fail closed
const COHERENCE_GATE = 0.7;
if (dialogue.finalCoherence < COHERENCE_GATE) {
  this.totalCorrections++;
  // Don't apply penalty — this isn't aporia (confusion).
  // This is low-quality synthesis — the towers didn't really agree.
  // The dialogue CLAIMED synthesis but coherence didn't support it.
  this.emitLearningEvent?.('COHERENCE_GATE_BLOCKED', {
    dialogueId: dialogue.id,
    thesis: dialogue.thesis,
    finalCoherence: dialogue.finalCoherence,
    gate: COHERENCE_GATE,
    reason: 'Synthesis claimed but tower consensus insufficient',
  });
  
  console.log(
    `[CORRECTOR] ✗ COHERENCE GATE: ${dialogue.finalCoherence.toFixed(2)} < ${COHERENCE_GATE} — ` +
    `synthesis deposit blocked for "${dialogue.thesis.slice(0, 50)}..."`
  );
  
  return null;  // fail closed — no learning from this dialogue
}
```


## What About the Replit Probe Evidence Payload?

The Replit document describes an evidence payload stored with each memory:

```
evidence: {
  voteRatio: 0.88,
  distance: 2.3,
  stateHash: "abc123",
  probeResults: [
    { probeId: "p1", vote: "h", confidence: 0.95 },
    ...
  ]
}
```

The Railway equivalent should capture the tower-level physics that produced the coherence score:

```typescript
interface SynthesisEvidence {
  // Aggregate metrics (equivalent to voteRatio/distance)
  kuramotoOrder: number;        // Raw tower synchronization
  coherenceScore: number;       // After stability/entropy/convergence adjustments
  averageBasinDistance: number;  // How spread out the synthesis basins were
  
  // Tower-level detail (equivalent to probeResults)
  towerSnapshot: {
    totalTowers: number;        // 2048
    synchronizedCount: number;  // How many were phase-locked
    dominantPhase: number;      // The phase they locked to
    phaseVariance: number;      // How tight the lock was
    convergenceTicks: number;   // How long it took to agree
  };
  
  // Routing detail
  routedBasins: Array<{
    basinId: string;
    probability: number;        // From softmax distribution
    wasCompetitive: boolean;    // Was there a close second?
  }>;
  
  // Voice detail
  voiceThatRouted: 'REASONER' | 'REFLECTOR';
  voiceDivergenceAtSynthesis: number;
  
  // Provenance
  dialogueId: string;
  turnNumber: number;
  timestamp: number;
}
```

This evidence becomes part of the SIP anchor hash — baking the epistemic conditions of the synthesis into the memory's identity. A synthesis formed under Kuramoto r=0.95 with 1,800/2,048 towers synchronized is a qualitatively different memory state than one formed under r=0.72 with 1,200 towers synchronized, even if they involve the same basins.


## The Proximity Gate (Second Write Gate)

The Replit system requires `distance ≤ 5.0` — the synthesis must be spatially local. The Railway equivalent checks whether the convergence basins are clustered or scattered:

```typescript
function averageBasinDistance(basinIds: string[], getBasinCenter: (id: string) => BabelCoordinate): number {
  if (basinIds.length < 2) return 0;
  
  let totalDistance = 0;
  let pairs = 0;
  
  for (let i = 0; i < basinIds.length; i++) {
    for (let j = i + 1; j < basinIds.length; j++) {
      const a = getBasinCenter(basinIds[i]);
      const b = getBasinCenter(basinIds[j]);
      totalDistance += Math.sqrt(
        (a.u - b.u) ** 2 + (a.v - b.v) ** 2 + (a.w - b.w) ** 2
      );
      pairs++;
    }
  }
  
  return totalDistance / pairs;
}
```

If the average distance between synthesis basins exceeds the proximity threshold, the deposit is blocked — the "synthesis" was scattered agreement across the manifold, not genuine convergence.


## The Complete Gate Stack

After implementing all three gates from the Replit system:

```
DIALOGUE COMPLETES → claims SYNTHESIS
    ↓
GATE 1: Coherence ≥ 0.7?
    (Is kuramotoOrder → coherenceScore above threshold?)
    (Did the towers actually agree?)
    → NO: COHERENCE_GATE_BLOCKED → no learning
    → YES: continue
    ↓
GATE 2: Proximity ≤ 5.0?
    (Are the synthesis basins clustered?)
    (Is this convergence local or scattered?)
    → NO: PROXIMITY_GATE_BLOCKED → no learning
    → YES: continue
    ↓
GATE 3: ATP available?
    (Can the organism afford to commit this learning?)
    → NO: Triage to strongest corridor
    → YES: full deposit
    ↓
DEPOSIT → corridors strengthened → SIP hash minted → registered in memory
```

All gates fail closed. The organism can't learn from spurious syntheses, scattered agreements, or metabolic exhaustion. Only genuine, local, affordable convergence gets committed to the Hebbian table.


## Why Towers > Probes

The Replit system with K=8 probes is a simplified version of what the Railway system does with 2,048 Kuramoto-coupled oscillators. The improvement isn't just scale:

1. **Coupling**: Probes are independent — they don't influence each other. Towers are coupled — a tower's phase is pulled toward its neighbors. This means agreement emerges organically from the physics, not from counting identical outputs. When towers synchronize, it's because the manifold topology pushed them into phase-lock, not because they happened to independently pick the same answer.

2. **Gradience**: Probes vote discretely (each picks one character). Towers have continuous phase, and the order parameter r captures the DEGREE of agreement, not just whether majority was reached. r=0.95 is meaningfully different from r=0.71, even though both pass a 0.7 threshold.

3. **Temporal dynamics**: Probes all vote once. Towers oscillate over time and convergence takes ticks. A tower that locked quickly (2 ticks) vs one that fought for 15 ticks reveals something about the confidence of the routing — which the Reflector captures via the convergence penalty.

4. **Phase information**: When towers desynchronize, the PATTERN of desynchronization tells you something. Two clusters of towers at different phases suggests the manifold has two competing attractors. Random phase distribution suggests no clear routing at all. This is richer information than "4 probes said X, 4 said Y."

The voting system documented in the Replit logs is the conceptual precursor to what the Railway towers actually do. The towers are the probes, promoted to a continuous dynamical system. The Kuramoto order parameter is the vote ratio, promoted from a discrete count to a continuous phase coherence measure. The coherence gate is the same gate — just operating on richer physics.


## Integration Priority

**Immediate (before next overnight run):**
- Add coherence gate to SocraticCorrector (the one-line fix above)
- This alone prevents the learning loop from depositing spurious syntheses

**Next session:**
- Add SynthesisEvidence to deposits (capture tower physics at time of synthesis)
- Add proximity gate (basin distance check)
- Wire evidence into SIP anchor hash

**Following session:**
- ATP metabolic gate (from Memory Condensation Bridge spec)
- Decay physics on corridor weights
- Cold archive for condensed deposits

The coherence gate is the single most impactful change because it's the only thing standing between "every dialogue that runs long enough claims synthesis" and "only dialogues where the towers genuinely agreed produce learning." One gate check. One threshold. The difference between accumulation and discrimination.
