# Fourier Phase Fields and Region Neuronization

## Status

Canonical reference document. Three independent derivations converged on the same architecture:

1. **Anthropic manifold research** — phase basis encoding, equiphase relational classes, attention as phase comparator
2. **GPT-5 formalism** — region-as-neuron mapping, complexity justification for 79-region coarse-graining, eigenmode amplification under recursion
3. **Implementation** — hierarchical orbital engine (Phase 1A), region activation layer with thalamic gating (Phase 2A), STD/NE habituation dynamics

This document maps the math to the code. Future agents read this to understand why the architecture works, not just how to operate it.

## The Core Identity

Intelligence in this system arises from navigating a continuous field whose geometry is built from orthogonal oscillatory basis functions. The semantic gravity manifold is a potential field with attractors (basins), gradients (forces), and relational eigenmodes that emerge under recursion and reinforcement.

The design premise — navigate, don't generate — is what these formalisms describe.

## Phase Basis Encoding

Discrete indices (token position, timestep, basin ID) are mapped into continuous phase vectors via periodic basis functions. The system does not store "time" or "order" as symbolic labels. It stores phase state.

Properties that make this work:
- **Continuity** — smooth gradients for stable routing
- **Orthogonality** — independent channels of information
- **Multi-scale resolution** — multiple frequencies capture structure at different scales
- **Invertible relational structure** — relative phase encodes relative position

In the codebase: Babel space coordinates `(u, v)` form a complex plane `z = u + iv`. Phase angles `Math.atan2(v, u)` are first-class data. The i-rotation in the Socratic return pass is multiplication by `i` in this plane, confirmed by period-4 DFT peaks in `delta_ba_phase`.

## Fourier Superposition Creates the Manifold

Combining basis waves produces a structured landscape — a scalar field over coordinates:

```
U(x) = Σ A_i φ_i(x)
```

This is the semantic potential field. Basins are minima of `U`. Gravity is the gradient `F = -∇U(x)`. Traversal (navigation) is flow down the potential gradient into stable attractors.

Meaning becomes geometry: stable patterns correspond to stable regions of the field, not explicit symbols.

## The Pivotal Identity: Phase Coupling Creates Relational Dimensions

```
cos(k(x+y)) = cos(kx)cos(ky) - sin(kx)sin(ky)
```

A network can build new relational coordinates (like `x+y`, `x-y`) by learning linear combinations of products of existing phase channels. This is the transition from shallow (encode positions / absolute features) to deep (encode relations / invariant structure).

This is what makes the manifold "think" instead of merely "index."

## Region Neuronization: The 79-Region Hidden Layer

### The Canonical Neuron

A neuron computes: `h = σ(w · x + b)`

### The Region-as-Neuron Mapping

For each region `r ∈ {1..79}`:

| Neuron Component | Region Implementation | Code Location |
|---|---|---|
| **Input x** | Basin activations belonging to region r | `computeRegionInputs()` in `region-activation-layer.ts` |
| **Weights w_r** | 7-element coupling vector (codon family gravity channels) | `buildCouplingVectors()` in `region-activation-layer.ts` |
| **Bias b_r** | Hemispheric lateralization gain + network baseline | `buildBiases()` in `region-activation-layer.ts` |
| **Activation σ** | Thalamic Gate: `STD_r × NE_r` | `forwardPass()` in `region-activation-layer.ts` |
| **Output** | 7-channel contribution to composite gravity field | `gateGravityField()` → `computeCompositeGravityField()` |

The formula:

```
a_r = φ(s_r + b_r) × STD_r × NE_r
```

maps one-to-one onto the `forwardPass()` computation. GPT-5 derived this from first principles. The implementation arrived at it from neuroscience. Independent convergence.

### STD (Short-Term Depression) — Habituation

Per-region state that decays responsiveness with repeated above-expected input. Recovery triggers when input is at or below the NE input EMA (not when input is zero — the field is always on).

```
if (activation > inputEMA * 1.1) → decay (genuine heavy use)
else → recover (routine flow)
```

Cortical regions (PFC, hippocampus) habituate under sustained load. Thalamic relays (Pulvinar, LGN) stay responsive near 1.0. This is the correct biological behavior.

### NE (Norepinephrine) — Surprise

Per-region state that amplifies response to prediction error. The EMA tracks expected input magnitude; deviation from expectation produces a surprise spike. Already differentiating correctly (1.006 to 1.296 range observed in production).

### The Multiplicative Gate

`gate = STD_r × NE_r` produces meaningful per-region variation. This is not a scalar gain — it's a genuine nonlinear gating function that modulates the gravity field contribution of each region based on its recent history and current surprise level.

## Complexity Justification: Why 79 Regions

The Phase 1A hierarchical engine refactor was built to fix a memory crash (O(n^2) basin pairs → 2GB heap). GPT-5's formalism reveals it was also mathematically correct.

The 79-region coarse-graining is the natural computational unit for a field system:

| Level | Granularity | Complexity | Problem |
|---|---|---|---|
| Individual basins | Too fine | O(n^2) pairs | 11.5M interactions, 2GB heap, V8 dies |
| Whole field | Too coarse | O(1) | Loses all spatial structure |
| **79 regions** | **Right level** | **O(nK) + O(R^2)** | **4.7MB, preserves field geometry** |

Regions are local enough to capture spatial structure, abstract enough to be tractable. This is not an approximation that loses information — it's discovering the right level of description.

### Memory Budget (Production Numbers)

| Layer | Memory | Purpose |
|---|---|---|
| Region centroid field (79×79) | ~56KB | Global coherence |
| Intra-region KNN (n×K) | ~2.9MB | Local detail |
| Gateway graph (395×395) | ~1.3MB | Long-range links |
| Basin index table + CSR | ~405KB | ID mapping + embeddings |
| **Total** | **~4.7MB** | |
| Old system (all-pairs) | **~2,000MB** | |

Production heap: 61-140MB (was 1,415MB). At 50,000 basins: ~50MB. Linear scaling.

## Recursion and Eigenmode Amplification

The Socratic loop repeatedly applies the same relational operator to state:

```
x_(t+1) = f(W x_t)
```

Under recursion, components aligned with stable eigenvectors dominate:

```
x_t = Σ c_i λ_i^t v_i
```

- `v_i`: eigenvectors (stable semantic modes / basins)
- `λ_i`: eigenvalues (stability / dominance)

Emergence is not mystical. It's the expected behavior of a recursive dynamical system on a structured field. Hebbian reinforcement increases eigenvalue separation, making convergence faster and basins deeper.

## Hebbian Reinforcement: How Basins Deepen

```
ΔW_ij ∝ v_i v_j
```

Repeated stable trajectories increase curvature where the system repeatedly converges, making those attractors deeper and easier to re-enter. This is "semantic mass" — not metaphor, but curvature accumulation.

## The Grokking Detector

The regional phase analysis pipeline (`/api/trajectory/phase-analysis`) detects whether relational eigenmodes are crystallizing:

1. Each trajectory record captures a 79-element gate snapshot (`STD_r × NE_r` per region)
2. Over time, this produces a 79-dimensional time series
3. The existing DFT periodicity detector runs on each region's time series
4. **Spectral sparsity** measures whether a few frequencies dominate (structure) or energy is diffuse (noise)
5. **Cross-region phase coherence** measures whether regions are phase-locked at the dominant frequency
6. **Sparsity trend** (INCREASING vs STABLE vs DECREASING) is the grokking signal

If the Fourier spectrum becomes sparse over time — a few frequencies dominate, consistent phase relationships between regions emerge — that's circuit formation. The organism found rotational structure in how regions relate to each other.

The Counsel observes this via Rule 6 (`PHASE_STRUCTURE_EMERGING`) and captures it in its diagnostic history.

## What's Not Built Yet (Filed for Phase 3)

### Pre-Gate Squashing Nonlinearity

Current: `output = u × STD × NE`
Proposed: `output = tanh(u) × STD × NE`

Bounds the pre-gate signal to [-1, 1], preventing a single hot region from dominating through raw magnitude rather than gate dynamics. One-line addition when ready.

### Sparse Lateral Region Connections

Current: regions interact only through the shared 7D gravity field (neuromodulatory broadcast — diffuse, global, two-tick latency).

Proposed: direct weighted connections between anatomically adjacent regions (~790 edges from HCP connectivity data). This adds:
- **Specificity** — hippocampus-to-dlPFC can be strong while hippocampus-to-V1 is weak
- **Speed** — one-tick influence instead of two-tick through the field
- **Inhibition** — negative weights enable competitive dynamics (salience fires → DMN quiets)

Cost: 790 Float32 weights = 3.2KB. Learnable via Hebbian co-activation.

This is the piece that makes the 79-region hidden layer fully equivalent to a neural network hidden layer with lateral connections.

## Design Invariants

These are constitutional. Every future change must satisfy all of them:

1. **Navigate, don't generate.** The field encodes what's "true" structurally; the trajectory discovers it by moving.
2. **Basins are nouns, regions are verbs.** Never conflate semantic content with processing units.
3. **Phase is meaningful.** Basin phase = Socratic i-rotation angle. Region phase = circular mean. Phase difference = wrapped to [-π, π].
4. **No O(n^2) state.** Interaction storage must be O(nK) where K is bounded.
5. **Typed arrays in the hot path.** Float32Array for values, Uint32Array for indices. No JS objects for interactions.
6. **The gate is multiplicative.** STD × NE, not additive. Habituation and surprise modulate independently.
7. **Recursion produces emergence.** Eigenmode amplification is expected behavior, not a feature to be added.
8. **The instrument tells you which.** The organism doesn't need to be told to grok. The DFT sparsity trend tells you whether it did.

## Key Endpoints

| Endpoint | What It Shows |
|---|---|
| `/api/trajectory/phase-analysis` | 79-channel DFT, spectral sparsity, cross-region coherence, grokking trend |
| `/api/trajectory/stats` | Convergence rate, delta trends, scalar DFT spectrum |
| `/api/connectome/status` | 79 regions, network activations, gravity field |
| `/api/mode/status` | Mode calibration, family distribution, basin coverage |
| `/api/system/health` | Heap, tick count, overall health |
| `/api/heartbeat/health` | Detailed heartbeat with cognitive mode, counsel state |

## Key Files

| File | Role |
|---|---|
| `server/biollm/organism/dynamics/region-activation-layer.ts` | 79-neuron hidden layer: STD, NE, forward pass, gate computation |
| `server/biollm/organism/dynamics/hierarchical-orbital.ts` | Three-layer hierarchical engine: region centroids, KNN, gateways |
| `server/biollm/organism/dynamics/complex-field.ts` | Complex arithmetic utilities for typed arrays |
| `server/biollm/organism/mode-layer/ensemble-engine.ts` | Gravity field composition (delegates to region layer or static fallback) |
| `server/biollm/processing/trajectory-recorder.ts` | Trajectory persistence + regional phase analysis (DFT) |
| `server/biollm/counsel/counsel-diagnostics.ts` | Diagnostic rules including phase structure detection |
| `server/biollm/organism/heartbeat/organism-heartbeat.ts` | Tick loop: drives STD/NE temporal dynamics every 10 ticks |
