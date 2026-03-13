# Galton Board Learning Model

## Design Doctrine for NovaCortexOS Fitness and Reward

**Authority:** TGA1 (Michael Justin Hoylock)
**Date:** February 23, 2026
**Status:** Design constraint — binding on all future fitness function work

---

## Core Thesis

Markets are better modeled as an evolving distribution (the Galton board's shape parameters) than as a sequence of directional outcomes (individual balls). The organism's job is to learn when the distribution deforms and when it remains stable, allocating action only when deformation implies exploitable asymmetry.

An organism that correctly identifies a stable distribution and does NOT trade has made the highest-quality decision available. If the fitness function does not reward correct inaction, evolution will select for hyperactivity.

---

## Three-Layer Model

### Layer 1 — Ball-Level (Deployed)

Individual trade proposals. Directional prediction (LONG/SHORT) from WANN output, gated by GCL risk tiers, executed through brokerage, rewarded by P&L.

This layer works but over-focuses on sample noise. Friday's 4 trades (0-4, all TIMEOUT, small losses) demonstrate the failure mode: the board was stable and the organism tried to predict individual balls.

**What exists:**
- WANN directional output
- GCL approval/denial with risk tiers (SPECULATION, INVESTMENT)
- Thalamic Gate regime detection (RANGE_BOUND, BREAKOUT, etc.)
- Gold Loop P&L reward on trade close
- ARM/CONFIRM staged commitment (in progress)

### Layer 2 — Distribution Parameters (Scaffolded, Unwired)

The shape of the Galton board. Width, asymmetry, kurtosis, time structure. These are the parameters that define the distribution from which individual price movements are sampled.

**What exists in code but has no data:**
- `surface-modes.ts` (145 lines): Five deformation modes that ARE the distribution parameters
  - LEVEL_SHIFT = width change (parallel IV shift)
  - SKEW_CHANGE = asymmetry change (skew steepening/flattening)
  - SMILE_CURVATURE = kurtosis change (tail risk evolution)
  - TERM_TWIST = time structure change (front vs back month divergence)
  - CORRELATION_SHIFT = localized kink (jump risk proxy)
- `adversarial-agents.ts` (491 lines): BULL_GREEKS and BEAR_GREEKS designed to debate distribution shape

**Prerequisite:** Options data feed (BSM Greeks). See `docs/research/BSM_Greeks_As_Curvature_Inputs.md`.

### Layer 3 — Deformation Detection (Missing)

The organism detects when the distribution itself is changing shape. This is the prediction-error layer: the World Model predicts the next surface state, the options feed delivers the actual surface state, and the difference is the deformation signal.

**What needs to be built:**
- Expectation register in the Thalamic Gate (predicted surface vector from World Model)
- Surface error computation (distance between predicted and observed surface)
- NE spike on surface error exceeding threshold (distribution deformation detected)
- STD habituation when surface error stays low (distribution stable, suppress action)

---

## Design Constraint: Correct Inaction Is a First-Class Outcome

This is the binding constraint that changes the fitness function.

**Current behavior:** The organism gets zero signal when it doesn't trade. The Gold Loop's `computeReward()` scores on P&L alone. No trade = no reward = no learning.

**Required behavior:** Correctly NOT trading during a stable distribution is a successful decision and must generate positive reward. The organism must learn from every evaluation opportunity, not just from trades taken.

### The Missing Primitive: EvaluationOutcome

Right now the learning loop is coupled to `TradeOutcome`. The missing layer between tick and trade:

```
EvaluationOutcome {
  symbol: string
  tick: number
  timestamp: number

  // What the organism predicted
  predictedRegime: string          // Ball-level (Layer 1)
  predictedSurfaceState?: vector   // Distribution-level (Layer 2, when available)

  // What the organism did
  actionTaken: TRADE | SKIP
  skipReason?: HABITUATED | INSUFFICIENT_EVIDENCE | CONFLICT |
               STALE_MARKET | CONSTITUTION_BLOCK

  // Ground truth (computed after the fact)
  truthLabel: STABLE_CONFIRMED |       // Predicted stable, was stable
              DEFORMATION_CONFIRMED |   // Predicted deformation, deformation occurred
              FALSE_ALARM |             // Predicted deformation, was stable
              MISSED_DEFORMATION        // Predicted stable, deformation occurred

  // Reward signal
  rewardSignal: number
}
```

This primitive lets "didn't trade" produce truth-bearing learning data.

### Reward Function Redesign

Total reward = directional outcome + decision quality.

**Directional component (existing):** Normalized P&L, bounded. Applies only when actionTaken = TRADE.

**Decision-quality component (new):**
- Reward SKIP when the environment remains stable (STABLE_CONFIRMED)
- Penalize TRADE when no deformation is present (traded noise)
- Penalize SKIP when deformation occurs and action was warranted (MISSED_DEFORMATION)
- Reward TRADE when deformation is correctly identified and exploited (DEFORMATION_CONFIRMED)

This is literally "organism learns the board, not the balls."

---

## Thalamic Gate v2

### Current (Ball-Level)

```
regime != lastRegime -> NE spike
```

Spikes on discrete regime label changes (RANGE_BOUND -> BREAKOUT). This is ball-level detection dressed up as distribution awareness.

### Target (Distribution-Level)

```
expectedSurfaceVector  (from World Model prediction)
observedSurfaceVector  (from options feed)
surfaceError = distance(expected, observed)

if surfaceError > threshold -> NE spike (deformation detected)
if surfaceError < threshold for N ticks -> STD habituation (stable confirmed)
```

The STD habituation itself becomes a positive signal: "I habituated to noise, the noise stayed noise, my habituation was correct." Wire the habituation as a reward to WANN evolution.

---

## What Can Be Done Before Options Data Arrives

Even without the full IV surface, the organism can start building the schema and muscle memory:

1. **Log EvaluationOutcomes** on every proposal opportunity (not just trades)
2. **Count skips and reasons**: habituated vs blocked vs stale vs conflict
3. **Track post-hoc stability** using price/vol proxies (temporary):
   - Realized volatility band (20-period)
   - ATR compression/expansion
   - Simple distribution width proxy from price returns
4. **Compute preliminary truthLabels** using price-only proxies:
   - STABLE_CONFIRMED = ATR stayed within 1 sigma of 20-day mean
   - DEFORMATION_CONFIRMED = ATR broke 2 sigma or regime actually changed
5. **Wire habituation-as-reward**: When Thalamic Gate STD suppresses and the suppression was correct (no subsequent deformation), emit a positive reward signal

This creates the data pipeline and reward schema so that when options data arrives, the upgrade is a data source swap, not an architecture change.

---

## Invariants

1. **The organism watches the board, not the balls.** Fitness functions must reward distribution-awareness, not just directional accuracy.

2. **Correct inaction generates positive reward.** An organism that correctly predicts stability and suppresses action has made a successful decision. Zero reward for non-action selects for hyperactivity.

3. **EvaluationOutcome is the learning primitive, not TradeOutcome.** Every tick where the organism could have acted but chose not to must produce a truth-bearing learning record.

4. **Thalamic Gate spikes on distribution deformation, not regime labels.** The current regime-label trigger is a temporary proxy. The target is prediction error on the surface vector.

5. **Habituation is a skill, not a failure mode.** STD suppression that proves correct is the organism's most valuable learned behavior. It must be rewarded, not ignored.

---

## Provenance

- Galton board mental model: GPT-5 analysis, February 23, 2026
- Three-layer mapping: TGA1 (Michael Justin Hoylock), February 23, 2026
- EvaluationOutcome primitive: GPT-5 design, February 23, 2026
- Reward function redesign: GPT-5 + TGA1 collaborative, February 23, 2026
- Thalamic Gate v2 specification: GPT-5 design, February 23, 2026
- Integration with BioLLM thesis: See `docs/research/BioLLM_Cognitive_Architecture_Thesis.md`
- Market sensory organ spec: See `docs/research/BSM_Greeks_As_Curvature_Inputs.md`
