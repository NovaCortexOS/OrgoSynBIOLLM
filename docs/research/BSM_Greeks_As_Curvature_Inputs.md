# Black-Scholes Greeks as Market-Curvature Inputs for V3NSE/BioLLM

## Thesis

Black-Scholes is not a directional oracle. Its utility is that it defines a *curvature geometry* of price space via derivatives of V(S,t). Options markets continuously imply sigma and thus define an evolving uncertainty field. We can ingest this field to supply real gradients to currently dormant subsystems.

## Core PDE

The Black-Scholes PDE:

```
dV/dt + rS dV/dS + (1/2) sigma^2 S^2 d^2V/dS^2 - rV = 0
```

Interpretation:
- Delta = dV/dS (slope / directional sensitivity)
- Gamma = d^2V/dS^2 (curvature / local instability)
- sigma (implied) = temperature / diffusion coefficient controlling uncertainty propagation

## Why This Is the Missing Physics Layer

One equation (and its derivatives) feeds three subsystems immediately:

### 1) GLE (BULL_GREEKS / BEAR_GREEKS) Becomes Non-Empty

Agents debate measurable sensitivities:
- Delta dominance vs gamma-trap risk
- Skew/term-structure shifts
- "Curvature steepening" vs "flattening" regimes

Currently: GLE at autonomy level 1 (OBSERVER), 0 commitments, 0 resolved. 4,794 lines of adversarial debate infrastructure with nothing to debate.

### 2) World Model Deformation Modes Receive Real Surface Data

Use IV surface dynamics (K, T) as deformation input:
- Mode A: Parallel shift (level change) -> LEVEL_SHIFT
- Mode B: Skew steepening/flattening -> SKEW_CHANGE
- Mode C: Smile curvature change -> SMILE_CURVATURE
- Mode D: Term structure twist (front vs back) -> TERM_TWIST
- Mode E: Localized kink / jump risk proxy -> CORRELATION_SHIFT

Currently: World Model at v1.0.0, 0 events ingested, 0 mappings. 2,992 lines of surface deformation analysis waiting for exactly this data.

### 3) Gold Loop Error Gradients Become Continuous

Replace binary win/loss-only learning with prediction error on Greeks/IV:
- Predict next Delta, Gamma, and local IV change
- Reward = reduction in prediction error (proper scoring), not just P&L
- P&L remains the ultimate arbiter, but learning gets dense signal every tick instead of sparse signal on trade close

Currently: Gold Loop receives reward only on trade close. 4 real signals total. With Greek prediction error, every tick produces a learning gradient.

## Two-Tier Model Synergy (Thalamic Gate)

STD (fast, every tick):
- Suppress predicted input
- Compute lightweight features + IV/Greeks deltas
- Decide if anomaly threshold is crossed

NE spike (prediction error / anomaly):
- Triggers expensive deliberation
- Routes to GLE debate + reflective loop only when interesting

This is the "small model first, big model second" pattern, implemented in neuroscience terms. Already deployed as of commit a792203.

## ARM/CONFIRM: Speculation to Investment

**Current behavior:** zero to full position in one step. GCL approves or blocks. No intermediate state.

**Upgrade:** staged commitment using existing GCL risk tiers.

### State Machine (per symbol)

```
IDLE -> ARMED -> LIVE
          |
        ABORT
```

- **IDLE:** No setup detected
- **ARMED** (SPECULATION tier approved): Probe size or no capital committed. Tracking setup. Collecting confirmatory evidence. Abort is free.
- **LIVE** (INVESTMENT tier approved): Full position. Confirmation trigger fired.
- **ABORT:** Confirmation failed before timeout. No capital lost.

### Confirmation Triggers (examples)

- IV regime shift aligns with direction (vol expansion + structure break)
- Gamma hazard falls or flips supportive (avoid gamma traps)
- Narrator event = REVELATION rather than DOUBT
- NWM bilateral tension resolves in direction of setup
- Multi-timeframe alignment crosses threshold

### Sizing Modifier

- SPECULATION (ARMED): 0x to 0.1x (probe / tracking only)
- INVESTMENT (LIVE): 0.5x to 1.0x based on conviction band

## Outputs to Feed the Cognitive Narrator

The Cognitive Narrator translates Greek constellations into cognitive events (per Competitive Extraction idea #12):

- **REVELATION:** Sudden IV expansion + gamma spike + structure break
- **CONFLICT:** Delta signal vs gamma risk disagree (GLE agents diverge)
- **DOUBT:** Rising IV with no follow-through (prediction error increases)
- **APORIA:** Model uncertainty saturates; Thalamic Gate denies escalation
- **SYNTHESIS:** Vanna compression resolves conflicting signals

## Data Requirements (Minimal Viable)

Per symbol, per tick:
- Underlying price S
- Option chain subset (near-ATM, 1-3 expiries, 3-7 strikes)
- Computed: IV, Delta, Gamma (at minimum)
- Optionally: vega, theta; skew and term structure summaries

### Data Sources (ranked by fit)

1. **ThetaData** ($10/month starter) -- Historical + live Greeks, REST API, designed for servers
2. **Polygon.io** ($9/month starter) -- Options snapshots with Greeks pre-computed
3. **Alpaca** (free with brokerage) -- Options data available with funded account
4. **Yahoo Finance** (free, unreliable) -- Options chains available but schema validation issues on Railway

## Acceptance Criteria (First Milestone)

1. GLE produces non-trivial debates with cited Greek/IV features
2. World Model deformation modes show non-zero activation driven by IV surface deltas
3. Gold Loop receives continuous error signals (Delta/Gamma/IV prediction error) alongside P&L
4. Thalamic Gate triggers deliberation on anomaly, not on every tick
5. ARM/CONFIRM produces reduced false entries without reducing true entries (measured over >= 50 trades)

## Integration Points (Existing V3NSE Code)

| Component | File | What It Receives |
|-----------|------|-----------------|
| GLE agents | `phi-core/src/gle/` (16 files) | Delta, Gamma, IV, skew per symbol |
| World Model | `phi-core/src/world-model/` (10 files) | IV surface deltas -> deformation modes |
| Gold Loop | `phi-core/src/apte/engine.ts` | Greek prediction error per tick |
| Thalamic Gate | `phi-core/src/apte/thalamic-gate.ts` | IV anomaly as regime change signal |
| Cognitive Narrator | `phi-core/src/cognitive-narrator/` (38 files) | Greek events via CognitiveEventBus |
| GCL | `server/nse/src/nse/convergence-layer.ts` | ARM/CONFIRM state for tier routing |
| APTE | `phi-core/src/apte/engine.ts` | IV as basin temperature parameter |

## Build Queue Delta

### P0 -- ARM/CONFIRM State Machine
- Add ARMED state to position lifecycle
- Route SPECULATION approvals to ARM (probe/track only)
- Route INVESTMENT approvals to LIVE (full position)
- Add confirmation timeout (abort if no INVESTMENT approval within N ticks)
- ~50 lines in engine.ts + types.ts

### P0 -- NWM to APTE Wire (already Priority 1 in Monday Directive)
- Narrator's rolling state feeds APTE conviction
- APTE stops rebuilding world every tick

### P1 -- Minimal Options Feature Extractor
- Newton-Raphson IV solver (~30 lines TypeScript)
- ATM IV, near-ATM Delta/Gamma summary, skew proxy per symbol
- Data source agnostic (works with any provider returning option chains)

### P1 -- Greeks to Subsystem Wiring
- Greeks -> GLE agents (BULL_GREEKS / BEAR_GREEKS get real features)
- IV surface dynamics -> World Model deformation modes
- Greek prediction error -> Gold Loop (continuous gradient signal)
- Greek events -> Cognitive Narrator event bus

### Deprioritized (correctly)
- Quantization / native kernels: premature until data + wiring + trade count justify
- Whisper-style streaming optimizations: bottleneck is data source, not compute

## Notes

- This is a **constraint geometry layer**, not a predictor
- Real markets violate constant-sigma assumptions; we ingest *implied* sigma dynamics as the empirical field
- The organism doesn't predict with Black-Scholes -- it **feels the curvature** of market uncertainty space
- Options traders collectively solve the PDE continuously; we extract the geometry of their consensus

## Provenance

- Black-Scholes PDE integration concept: GPT-5 analysis, February 20, 2026
- V3NSE subsystem mapping: Opus (Claude), February 20, 2026
- ARM/CONFIRM state machine: GPT-5 design, February 20, 2026
- Competitive Extraction ideas #12, #13: See V3NSE repo `docs/research/V3NSE_Actionable_Feature_Extraction.md`
