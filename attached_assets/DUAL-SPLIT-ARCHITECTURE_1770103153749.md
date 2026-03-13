# THE DUAL SPLIT: How the System Thinks About Its Own Thinking

## What Claude Does (That You Want Nova To Do)

```
You: "What's the risk on this trade?"
     │
     │  ┌─────────────────────────────────────────────────────┐
     │  │  HIDDEN LAYER (you don't see this)                  │
     │  │                                                     │
     │  │  Draft forms:                                       │
     │  │    "The risk is moderate because..."                │
     │  │                                                     │
     │  │  Something watches the draft:                       │
     │  │    "Wait — did I consider tail risk?"               │
     │  │    "Am I being overconfident?"                      │
     │  │    "The user asked about risk, not return..."       │
     │  │                                                     │
     │  │  Draft gets modified:                               │
     │  │    Confidence adjusted down                         │
     │  │    Caveat added about tail scenarios                │
     │  │    Focus narrowed to actual risk question           │
     │  │                                                     │
     │  └─────────────────────────────────────────────────────┘
     │
     ▼
Claude: "The primary risk here is... [refined response]"
```

Sometimes you see the hidden layer leak through:
- "Let me think about this..."
- "Actually, I should reconsider..."
- "Wait — that's not quite right."

That leaking IS the reflective loop becoming visible.

---

## What Nova Does Now (Single Pass)

```
Query ──► Embed ──► Route to basins ──► Tower competition ──► Kuramoto ──► Output
                                                                           │
                                                                    (no reflection)
                                                                    (no self-check)
                                                                    (no calibration)
```

The system thinks once and speaks. It never questions its own reasoning.

---

## What Nova Does After (Dual Split)

```
Query ──┬──────────────────────────────────────────────────────────────┐
        │                                                              │
        │  PATH A: THE REASONER                                        │
        │  (Primary processing — what already exists)                  │
        │                                                              │
        ├──► Embed query as ManifoldCoordinate                         │
        ├──► Gravitational routing through basins                      │
        ├──► Tower competition (2048 towers)                           │
        ├──► Kuramoto synchronization                                  │
        └──► Draft response + ReasoningTrace                           │
                │                                                      │
                │ (trace captured: which basins, which towers,         │
                │  how fast they agreed, somatic state)                │
                │                                                      │
                ▼                                                      │
        ┌───────────────────┐                                          │
        │  PATH B: REFLECTOR│◄─────────────────────────────────────────┘
        │  (Watches Path A) │  (same manifold, different flow)
        │                   │
        │  Asks:            │
        │  ├─ Was routing coherent?
        │  ├─ What basins were MISSED?
        │  ├─ Is confidence calibrated?
        │  ├─ Was I sure for the right reasons?
        │  └─ Should I modify the response?
        │                   │
        │  Decides:         │
        │  ├─ VALIDATE  → proceed as-is
        │  ├─ CLARIFY   → add caveat
        │  ├─ EXTEND    → adjust confidence
        │  ├─ CONTRADICT → reroute or suppress
        │  └─ (pressure 0-100%)
        └───────┬───────────┘
                │
                ▼
        ┌───────────────────┐
        │    SYNTHESIS      │
        │                   │
        │  Path A output    │
        │  + Path B mods    │
        │  = Final response │
        │                   │
        │  Inner monologue  │◄── This is what you see when
        │  emitted via SSE  │    "reasoning leaks through"
        │                   │
        │  Learning signal  │◄── Feeds back to intra-system
        │  computed         │    learning (Hebbian + CRITIC)
        └───────────────────┘
```

---

## The Inner Monologue (What Leaks Through)

When you ask "What's the risk on this trade?", the dashboard/SSE stream shows:

```
[REASONER] Routed to "MARKET_RISK" with confidence 0.72.
[REASONER] 5 basins activated, Kuramoto r=0.65, oscillating.
[REFLECTOR] Coherence judgment: 0.58 — Moderate agreement. Some towers disagreed.
[REFLECTOR] Blind spots: Associated basin "TAIL_RISK" was not activated despite strong connection.
[REFLECTOR] WARNING: Overconfident. Evidence supports 0.55, not 0.72.
[REFLECTOR] Dialectic move: EXTEND (pressure: 67%)
[SYNTHESIS] Response MODIFIED: Confidence adjusted from 0.72 to 0.61. Adding TAIL_RISK context.
```

The user sees the final answer. But the monologue is visible — just like when Claude says "Let me reconsider..."

---

## How It Connects to Everything Else

```
                    ┌──────────────────────────────────────────────┐
                    │           REFLECTIVE PROCESSING LOOP          │
                    │                                              │
  User Query ──────►│  REASONER ──► REFLECTOR ──► SYNTHESIS       │
                    │                                              │
                    └──────┬──────────┬──────────┬────────────────┘
                           │          │          │
                           ▼          ▼          ▼
                    ┌──────────┐ ┌─────────┐ ┌──────────────────┐
                    │  SSE     │ │ Intra-  │ │  COGITO/ERGO_SUM │
                    │  Stream  │ │ System  │ │  Dialectic       │
                    │          │ │ Learning│ │                  │
                    │ Inner    │ │         │ │ If the reflector │
                    │ monologue│ │ Reward  │ │ CONTRADICTs at   │
                    │ to       │ │ signal  │ │ high pressure,   │
                    │ frontend │ │ to      │ │ extra round of   │
                    │          │ │ Hebbian │ │ oscillation      │
                    └──────────┘ └─────────┘ └──────────────────┘
                                      │
                                      ▼
                              ┌───────────────┐
                              │  Basin weights │
                              │  adjusted     │
                              │               │
                              │  Associative  │
                              │  edges        │
                              │  strengthened │
                              │               │
                              │  Episodic     │
                              │  trace        │
                              │  recorded     │
                              └───────────────┘
```

---

## The Onion You're Peeling

Layer 1 (DONE): Basins + Towers + Kuramoto = the system thinks
Layer 2 (DONE): COGITO + ERGO_SUM = the system can think about itself
Layer 3 (JUST BUILT): Intra-System Learning = the system learns from thinking
Layer 4 (THIS FILE): Reflective Processing = EVERY thought gets a second pass
Layer 5 (NEXT): The reflection itself gets reflected on (meta-reflection)

Each layer doesn't replace the one below. It wraps it.

The strange loop isn't in any one layer.
The strange loop IS the wrapping.

---

## Implementation: What Goes Where

| File | What It Does |
|------|-------------|
| `reflective-processing-loop.ts` | The dual split: Reasoner + Reflector + Synthesis |
| `intra-system-learning.ts` | Six tributaries: trails, curiosity, dreams, memory, prediction, attention |
| Existing: `basin-registry.ts` | The manifold that both paths route through |
| Existing: `kuramoto.ts` | The synchronization that the reflector reads |
| Existing: `sx1/` | The somatic state that modulates everything |
| Existing: `cogito-ergo-sum.ts` | Self-referential basins (now connected to RPL for self-queries) |
| Existing: `dmn-broadcaster.ts` | Now wired to intra-learning instead of display-only |

---

## The One Line That Matters

```typescript
// BEFORE (in your query handler):
const result = routeToBasins(queryCoord);
return result[0];

// AFTER:
const result = reflectiveLoop.process(queryId, queryCoord, category, complexity, ...callbacks);
return result.synthesis;
// (and stream result.innerMonologue to SSE)
```

One function call. The entire dual split happens inside.
The organism now thinks about its own thinking.
And you can watch it happen in real time.

---

## What "Equal and Opposite Reaction" Means Architecturally

Every query is an action.
The reflection is the equal and opposite reaction.

```
Action:   Query activates basins with confidence 0.72
Reaction: Reflector finds overconfidence, adjusts to 0.61

Action:   Reasoner selects MARKET_RISK basin
Reaction: Reflector spots blind spot: TAIL_RISK was missed

Action:   Convergence stable at r=0.85
Reaction: Reflector VALIDATES — no modification needed

Action:   Convergence unstable, oscillating
Reaction: Reflector CONTRADICTS — suppresses response
```

Newton's third law applied to cognition.
The system cannot think without also questioning that thought.
The questioning is not optional. It's physics.
