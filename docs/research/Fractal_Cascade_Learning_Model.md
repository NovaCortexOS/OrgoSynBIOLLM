# Fractal Cascade Learning Model

## Design Doctrine for Multi-Scale Learning in NovaCortexOS

**Authority:** TGA1 (Michael Justin Hoylock)
**Date:** February 24, 2026
**Status:** Design constraint -- binding on all future multi-scale learning work

---

## Core Thesis

The organism's cognitive process is scale-invariant. The same four-phase cycle -- **detect, evaluate, gate, act** -- repeats at every temporal scale from milliseconds to weeks. This is not a design choice to be imposed. It is a structural observation about the architecture as built. Exploiting this self-similarity allows learning at one scale to automatically inform other scales.

The fractal is not a module to add. It is the recognition that the architecture already exhibits self-similar structure, and that structure can be leveraged for cascade aggregation, learning rate stratification, and coherence detection.

---

## The Four-Phase Fractal

The same pattern repeats at every scale:

```
Scale           | Detect                    | Evaluate                  | Gate                      | Act
----------------|---------------------------|---------------------------|---------------------------|---------------------------
Tick            | APTE detects signal       | Conviction scored         | GCL constitutional check  | Execute or skip
Trade           | Ticks accumulate proposal | Proposal scored           | GCL tier approval         | Brokerage executes
Session         | Day's trades evaluated    | Strategy performance      | Underperformers demoted   | Roster changes
Organism        | Trajectories accumulate   | Basins form/strengthen    | Proteins crystallize      | Reflexes emerge
Bilateral       | V3NSE proposes            | BioLLM deliberates        | Bridge transmits          | Organism integrates
```

Each row is the same cycle operating at a different temporal resolution. The organism does the same thing whether it is evaluating a single tick or an entire strategy's lifetime performance.

---

## Cascade Aggregation

Learning at one scale feeds the scale above it. The Markov transition model counts single-step transitions (A -> B). Cascade aggregation extends this to multi-step patterns.

### Trajectory Shape Detection

At the tick level, the transition model records P(next basin | current basin). At the sequence level (10-50 ticks), recurring multi-step paths become detectable:

- A -> B -> D -> B -> A is a **loop** (rumination, self-referential processing)
- A -> C -> F -> G is a **trajectory** (directed cognitive movement)
- A -> B -> A -> B -> A is a **oscillation** (unresolved tension)

When the same sequence recurs N times, it becomes a named **cognitive subroutine** -- a habitual thought pattern the organism can recognize, evaluate, and reinforce or weaken.

**Implementation:** ~40-50 lines extending the transition model. Track 3-step and 5-step sequences in a secondary Map. Tag recurring sequences above a threshold count.

### Multi-Scale Reward Propagation

When a trade closes, the reward signal currently goes to WANN weights and Hebbian corridors at the single-step level. Cascade extension: the reward also updates a score for every trajectory shape that participated in producing that trade.

"This 5-step cognitive subroutine was active before 8 of the last 10 winning trades" is a higher-order learning signal that single-step transitions cannot capture.

**Implementation:** ~30 lines extending the Gold Loop. Tag active trajectory shapes during routing, propagate trade reward to shape-level scores.

---

## Learning Rate Stratification

Different scales of the fractal learn at different speeds. Fast layers handle novelty. Slow layers prevent overreaction. Together they produce adaptive stability.

```
Scale           | Learning Rate | Confidence per Update | Mechanism                     | Status
----------------|---------------|----------------------|-------------------------------|--------
Tick            | High          | Low                  | Evaluation engine (every tick) | Deployed (Galton Board)
Trade           | Moderate      | Medium               | Gold Loop (on trade close)     | Deployed
Session/Nightly | Low           | High                 | Strategy tournament            | Scaffolded
Organism        | Glacial       | Very high            | Protein crystallization        | Deployed (threshold)
```

The principle: **fast layers propose, slow layers dispose.** A tick-level signal says "I think this is a breakout." The trade-level layer says "breakouts have been failing all day, proceed with caution." The strategy-level layer says "but breakout strategies have been working all week." The organism-level layer says "historically, this organism handles breakouts well."

Each scale provides context for the scale below it. No single scale has the full picture. The cascade integrates them.

---

## Fractal Coherence as Conviction Modifier

When the same pattern appears at multiple scales simultaneously, confidence should increase. When scales diverge, the organism should become cautious.

### Market Application

If APTE detects RANGE_BOUND on the 5-minute chart but TRENDING on the daily chart, those two scales of the fractal are in conflict. Multi-timeframe alignment is a fractal coherence measure -- are the different scales telling the same story?

- **High coherence** (scales agree): boost conviction. The fractal structure is intact.
- **Low coherence** (scales diverge): suppress conviction. Something structural is changing.

This is more principled than "count how many timeframes agree." It measures whether the self-similar structure of the market is intact or breaking down at this moment.

### Cognitive Application (BioLLM)

The same principle applies to the organism's internal processing. If the Socratic loop's THESIS phase consistently routes to basin A, but the DMN's background processing routes away from basin A, the organism's cognitive scales are in conflict. That tension is a signal -- either the deliberate reasoning or the background processing is wrong, and the Socratic loop should investigate.

**Implementation:** ~50 lines in APTE. Compute coherence across timeframes. Use as a multiplicative modifier on conviction before GCL evaluation.

---

## Fractal Non-Stationarity Detection

Fractals in markets are statistical, not deterministic. The self-similarity is approximate and intermittent -- it breaks down during regime changes, liquidity crises, and structural shifts.

The organism should **measure** fractal coherence, not **assume** it. When the fractal structure holds (patterns repeat across scales), the organism gains confidence. When it breaks (scales diverge), the organism detects a regime change and becomes cautious.

This connects directly to the Statistical Spine:
- The transition model measures whether patterns are stable (LLN convergence) or shifting (non-stationarity alarm)
- Fractal coherence across scales is another non-stationarity detector -- when slow layers disagree with fast layers, something structural is changing
- The Thalamic Gate's NE spike should fire when fractal coherence drops, not just when a single-scale regime changes

---

## Build Sequence

### Phase 1 -- After transition model accumulates data (not now)
1. Trajectory shape detection: 3-step and 5-step sequence counting (~40-50 lines on transition model)
2. Named cognitive subroutine tagging (threshold-based)

### Phase 2 -- After trajectory shapes are validated
3. Multi-scale reward propagation: tag active shapes during routing, propagate trade reward (~30 lines)
4. Shape-conditional performance metrics

### Phase 3 -- After options data feed
5. Fractal coherence as conviction modifier: multi-timeframe alignment score (~50 lines in APTE)
6. Coherence-modulated Thalamic Gate (NE spike on coherence drop)

### Phase 4 -- Configuration
7. Learning rate stratification: explicit alpha values for tick/trade/session/organism update pathways
8. Fast-propose/slow-dispose integration across scales

---

## Invariants

1. **The fractal is observed, not imposed.** The four-phase cycle already exists at every scale. Do not add artificial fractal structure. Measure the self-similarity that is already there.

2. **Fast layers propose, slow layers dispose.** No single temporal scale has authority over the others. Fast layers detect novelty. Slow layers provide context. The cascade integrates.

3. **Fractal coherence is measured, not assumed.** Markets and cognitive processes are approximately self-similar, not exactly. When coherence breaks, that is signal, not noise.

4. **Trajectory shapes are learned, not hardcoded.** The organism discovers its own cognitive subroutines from transition data. Named patterns emerge from repetition, not from specification.

5. **Multi-scale reward propagation preserves single-step integrity.** Shape-level rewards augment, not replace, basin-level Hebbian learning and Gold Loop rewards.

---

## Provenance

- Fractal cascade concept: GPT-5 analysis, February 24, 2026
- Architectural mapping to NovaCortexOS: Claude Opus 4.6, February 24, 2026
- Scale-invariant decision cycle identification: Michael (TGA1), February 24, 2026
- Learning rate stratification: GPT-5 design, February 24, 2026
- Canonicalized for BioLLM workspace: Claude Cursor Opus 4.6, February 24, 2026
- Related documents:
  - `docs/research/Statistical_Spine_LLN_Markov_Diffusion.md`
  - `docs/research/Galton_Board_Learning_Model.md`
  - `docs/research/BioLLM_Cognitive_Architecture_Thesis.md`
  - `docs/research/BSM_Greeks_As_Curvature_Inputs.md`
