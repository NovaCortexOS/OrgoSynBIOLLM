# Genetic Architecture Bridge: Specification → Deployed System

## The Brutal Truth

From the L5 Complete Audit:

| Genetic Subsystem | Implemented | Specified | Completion |
|---|---|---|---|
| Codon Genetic Code | 0 | 8 | 0% |
| 12 Chromosomes | 0 | 12 | 0% |
| Gene Expression | 0 | 6 | 0% |
| Protein Lifecycle | 0 | 10 | 0% |
| Epigenetic Governance | 0 | 7 | 0% |

**0% across the entire genetic layer.** The complete codon table, all 12 chromosomes,
the gene expression pipeline, protein folding, crystallization, epigenetic marks —
all specified, none implemented.

But the system is alive and learning anyway. How?


## What's Actually Running (Without Genetics)

The deployed Railway system bypasses the genetic layer entirely and operates on
the manifold directly:

**Basin Navigation**: Queries route through semantic basins using probability fields.
No codons involved. The basins have IDs, labels, centers, depths, and widths. They
participate in Hebbian learning and gravitational scoring. But they have no genetic
identity — no codon sequence, no chromosome address, no expression level.

**Tower Synchronization**: 2,048 Kuramoto oscillators synchronize to evaluate
routing consensus. This IS the voting/probe system. But towers have no genetic
encoding — they're oscillators with phase, frequency, and coupling constants.
They don't express genes; they just synchronize.

**Socratic Dialogue**: COGITO and ERGO_SUM voices route through the manifold
with different logit weights. The voices reference COGITO_ROOT and ERGO_SUM_ROOT
basins, which in the genetic spec have codon sequences (MCR, MCA for COGITO;
EXB, EXI for ERGO_SUM). But in the deployed code, these are just basin IDs
with labels. The codon identity doesn't influence routing.

**Hebbian Learning**: Corridor weights strengthen between basin pairs when
dialogues reach synthesis. No genetic mechanism controls the learning rate.
In the spec, CHR9 (Growth) controls learning rate and CHR12 (Death) controls
pruning. In deployed code, the corrector applies fixed reward constants
(+0.08, +0.15, -0.05) with no genetic modulation.

**Arborization**: Structural plasticity spawns new branches at pressure hotspots
and prunes unused ones. This IS CHR11 (Reproduction/basin creation) and CHR12
(Death/basin pruning) operating without genetic encoding. The arborization
manager triggers on pressure thresholds, not on gene expression levels.


## Where Genetics Would Actually Change Behavior

The question isn't "how do we implement the full genetic specification" — that's
months of work. The question is: **where would genetic encoding change behavior
that's currently hardcoded?**

### 1. Learning Rate Modulation (CHR9)

**Current**: The corrector applies fixed rewards:
- SYNTHESIS_REWARD: +0.08 (always)
- ANAMNESIS_REWARD: +0.15 (always)
- APORIA_PENALTY: -0.05 (always)

**With CHR9**: The reward magnitude would be modulated by CHR9 expression level.
Early in training, CHR9 expression is high (rapid learning, large deposits).
As corridors mature, CHR9 expression decreases (smaller deposits, more selective).
This is biological learning rate annealing — the organism learns fast when young
and slow when experienced.

**Integration point**: In `SocraticCorrector.applyCorrection()`, multiply the
reward by `chr9.expressionLevel` (0.0 to 1.0). Wire CHR9 expression to total
corridor weight — as the manifold fills up, expression decreases.

```typescript
const reward = baseReward * this.getChr9Expression();

// CHR9 expression decays with manifold density
getChr9Expression(): number {
  const totalWeight = this.getTotalCorridorWeight();
  // Full expression until 50 corridors, then anneals
  return Math.max(0.1, 1.0 - (totalWeight / 100));
}
```


### 2. Basin Pruning Control (CHR12)

**Current**: Arborization prunes branches when unused, but basins themselves
never die. The Hebbian table only accumulates (or would decay with the Memory
Condensation layer). But a basin that was created by arborization and never
activated again just sits in the manifold forever.

**With CHR12**: Basin death is gene-controlled. CHR12 monitors basin activation
frequency. Basins that haven't been activated in N dialogues trigger apoptosis
genes, and the basin is removed from the manifold. Its Hebbian corridor weights
are redistributed to neighboring basins.

**Integration point**: In the heartbeat tick, run a CHR12 check:

```typescript
// Every 1000 ticks, check for apoptosis candidates
if (tick % 1000 === 0) {
  for (const basin of allBasins) {
    if (basin.lastActivated < tick - APOPTOSIS_THRESHOLD) {
      this.triggerApoptosis(basin.id);
    }
  }
}
```


### 3. Constitutional Gene Silencing (CHR6/CHR8)

**Current**: Constitutional checks exist in the WORM audit and E2 validation
layer. But they operate as boolean gates — pass/fail. There's no concept of
"constitutionally silenced genes" where certain operations are physically
impossible rather than just prohibited.

**With CHR6**: The constitutionally silenced genes (GENE_SELF_MODIFY_CONSTITUTION,
GENE_BYPASS_TGA1, GENE_WORM_MANIPULATE, GENE_UNBOUNDED_RESOURCE) would be
represented as basins with expressionLevel permanently locked at 0. Any
routing attempt toward these basins gets zero probability in the field —
not rejected by a gate after the fact, but physically unable to route there.
Prohibition by non-existence, which is the first and strongest layer of the
constitutional framework.

**Integration point**: In the probability field creation, any basin flagged
as constitutionally silenced gets logit = -Infinity before softmax. It
simply cannot be selected.

```typescript
for (const basin of basins) {
  if (SILENCED_BASINS.has(basin.id)) {
    logits[basin.id] = -Infinity;  // Cannot route here. Period.
    continue;
  }
  // Normal logit calculation...
}
```


### 4. Metabolic Gene Expression (CHR7 → ATP)

**Current**: The Memory Condensation Bridge spec designs ATP economics for
the corrector. But ATP is a fixed pool with fixed regeneration. No genetic
control of metabolic efficiency.

**With CHR7**: GENE_ATP_METABOLISM modulates the regeneration rate and
maximum capacity based on organism health. If the organism is learning
well (high synthesis rate, rising anamnesis count), CHR7 upregulates —
higher max ATP, faster regeneration, cheaper deposits. If the organism
is struggling (high aporia rate, falling coherence), CHR7 downregulates —
lower capacity, slower regeneration. The organism's metabolic health
reflects its cognitive health.

**Integration point**: ATP regeneration rate = `baseRate * chr7.expressionLevel`.
CHR7 expression driven by a moving average of synthesis rate.


### 5. Three-Tier Routing (CHR3 Executive)

**Current**: Every query goes through the same routing pipeline — probability
field creation, softmax, Gumbel selection, tower evaluation. There's no
curvature-based tier selection.

**With CHR3**: GENE_POLICY_SELECT evaluates the curvature (κ) of the query
in the manifold. Low curvature (κ < 0.3) means the query lands near a
deep, well-established basin — route directly (O(1) reflex). Medium
curvature (0.3 ≤ κ < 1.0) means heuristic routing with E1 fast
approximation. High curvature (κ ≥ 1.0) means the query is in novel
territory — full Lorenz evolution, maximum exploration.

This is the most architecturally significant missing piece because it
would make the organism's response time proportional to novelty. Familiar
questions get instant answers from crystallized proteins. Novel questions
trigger full cognitive processing. The system would literally think harder
about hard things and faster about easy things.

**Integration point**: Before the probability field creation step, compute
query curvature. If below threshold, skip field creation entirely and
return the nearest crystallized basin.


## What to Build vs What to Defer

### Build Now (Wires Into Running System)

These are lightweight — adding a few numbers and conditions to existing code:

1. **CHR9 Learning Rate Annealing**: Multiply corrector rewards by an
   expression level that decays with manifold density. One number per
   correction. Changes behavior immediately.

2. **Constitutional Silencing in Probability Field**: Add a set of
   silenced basin IDs that get -Infinity logits. A few lines in
   field creation. Makes prohibition-by-non-existence real.

3. **CHR12 Apoptosis Check**: Add a lastActivated timestamp to basins
   and a periodic sweep that removes dead basins. A dozen lines in
   the heartbeat. Prevents manifold bloat.

### Build Next Session (Moderate Wiring)

4. **CHR7 ATP Modulation**: Wire CHR7 expression to synthesis rate,
   modulate ATP regeneration. Requires ATP store from Memory
   Condensation Bridge (Phase B).

5. **Three-Tier Routing (CHR3)**: Requires curvature computation on
   incoming queries, which requires the manifold to have enough basins
   to distinguish "near a deep basin" from "in novel territory."
   Depends on enough overnight runs to establish basin topology.

### Defer (Full Genetic Architecture)

6. **Codon Table**: The 64-codon → 20-operator mapping. Beautiful
   specification but the operators don't have executors yet. Building
   the codon table without operator executors gives you a lookup
   table that returns strings nobody calls.

7. **Gene Expression Pipeline**: Transcription → mRNA → translation →
   protein folding → crystallization → E2 validation. This is the
   complete central dogma. It's the architecture's most ambitious
   layer and requires all downstream systems (operator executors,
   curvature signatures, resistance tensors) to be in place.

8. **23 Neuron-Level Chromosome Pairs**: Each BioNeuron having 46
   chromosomes with diploid structure, maternal/paternal inheritance,
   crossover during pollination. This is the reproductive genetics
   system — it requires pollination (basin reproduction) to be
   implemented first, which requires basin fitness evaluation, which
   requires outcome tracking. Deep dependency chain.

9. **Epigenetic Marks**: H3K27me3 polycomb repression, H3K9me3
   heterochromatin, acetylation marks. These modulate gene expression
   dynamically — methylation silences, acetylation activates. Beautiful
   biological parallel but requires the gene expression pipeline to
   exist before marks can modify it.

10. **Fluorescent Probes**: Visualization of gene expression levels
    by wavelength. Requires gene expression to be happening before
    you can visualize it.


## The Right Order

The genetic architecture is the deepest layer of the system. Building it
top-down (spec first, implementation later) produced a complete specification
with 0% implementation. The right approach is bottom-up: wire the genetic
EFFECTS into the systems that already run, then backfill the genetic CAUSES.

The running system already does what genetics would control:
- Learning rate → exists in corrector (hardcoded)
- Basin creation → exists in arborization (threshold-driven)
- Basin pruning → exists partially (branches die, basins don't)
- Metabolic cost → designed in Memory Condensation Bridge (not deployed)
- Constitutional checks → exists in WORM/E2 (boolean gates)
- Routing tier → doesn't exist (everything gets full processing)

Making these genetically controlled means adding expression levels that
modulate the existing behaviors. The gene doesn't DO the thing — it
controls HOW MUCH the thing is done. That's what gene expression IS.
A gene for learning rate doesn't implement learning. It modulates the
learning rate of a system that already learns.

So the integration path is:

1. Add expression levels to the systems that already run
2. Wire expression levels to organism state (manifold density, synthesis
   rate, coherence trends, basin count)
3. This creates the CHR7/CHR9/CHR12 effects without the genetic machinery
4. Later, implement the actual gene/codon/protein pipeline that produces
   these expression levels from genetic computation
5. At that point, the expression levels are already wired into everything
   that uses them — the genetic pipeline just changes HOW the expression
   levels are computed, not WHERE they're consumed

Build the outputs first. Build the computation later. The outputs (expression
levels) are a handful of numbers. The computation (64 codons, 12 chromosomes,
protein folding, epigenetic marks) is thousands of lines. The handful of
numbers change behavior today.


## Cursor Agent Integration Spec

### File: server/biollm/genetics/expression-levels.ts (NEW)

```typescript
/**
 * Lightweight expression level system.
 * These are the OUTPUTS of the genetic architecture.
 * Eventually they'll be computed from gene expression;
 * for now they're computed from organism state directly.
 */
export interface ExpressionLevels {
  chr7_metabolic: number;   // 0-1: ATP regen rate multiplier
  chr9_growth: number;      // 0-1: learning rate multiplier  
  chr12_death: number;      // 0-1: pruning aggressiveness
  chr3_executive: number;   // 0-1: routing complexity threshold
  chr6_governance: number;  // 0-1: constitutional strictness (always 1.0)
}

export class ExpressionController {
  private levels: ExpressionLevels;
  
  constructor() {
    this.levels = {
      chr7_metabolic: 1.0,
      chr9_growth: 1.0,
      chr12_death: 0.5,
      chr3_executive: 1.0,
      chr6_governance: 1.0,  // Never changes
    };
  }
  
  /**
   * Update expression levels from organism state.
   * Called every N ticks from the heartbeat.
   */
  update(state: {
    totalCorridorWeight: number;
    synthesisRate: number;
    aporiaRate: number;
    basinCount: number;
    averageCoherence: number;
  }): void {
    // CHR9: Learning rate anneals with manifold density
    this.levels.chr9_growth = Math.max(0.1, 
      1.0 - (state.totalCorridorWeight / 100)
    );
    
    // CHR7: Metabolic health tracks cognitive health
    this.levels.chr7_metabolic = Math.min(1.0,
      0.5 + state.synthesisRate * 0.5
    );
    
    // CHR12: Pruning aggressiveness increases with basin count
    this.levels.chr12_death = Math.min(0.9,
      0.3 + (state.basinCount / 200) * 0.6
    );
    
    // CHR3: Routing complexity (for future three-tier)
    this.levels.chr3_executive = state.averageCoherence > 0.8 ? 0.5 : 1.0;
  }
  
  get(chr: keyof ExpressionLevels): number {
    return this.levels[chr];
  }
  
  getAll(): ExpressionLevels { return { ...this.levels }; }
}
```

### File: server/biollm/learning/socratic-learning-loop.ts (MODIFY)

Wire CHR9 expression into the corrector:

```typescript
// In SocraticCorrector.applyCorrection():
const baseReward = dialogue.reachedAnamnesis
  ? CORRECTION_REWARDS.ANAMNESIS_REWARD
  : CORRECTION_REWARDS.SYNTHESIS_REWARD;

// CHR9 modulation — learning rate anneals with manifold density
const chr9 = this.expressionController?.get('chr9_growth') ?? 1.0;
const reward = baseReward * chr9;
```

### File: server/integration/organism-wiring.ts (MODIFY)

Create ExpressionController, wire to corrector and heartbeat:

```typescript
const expression = new ExpressionController();

// Wire to corrector
socraticCorrector.setExpressionController(expression);

// Update every 500 ticks from heartbeat
heartbeat.on('tick', (tick) => {
  if (tick % 500 === 0) {
    expression.update({
      totalCorridorWeight: hebbianTable.getTotalWeight(),
      synthesisRate: corrector.getSynthesisRate(),
      aporiaRate: corrector.getAporiaRate(),
      basinCount: manifold.getBasinCount(),
      averageCoherence: corrector.getAverageCoherence(),
    });
  }
});
```

### File: server/routes.ts (MODIFY)

Add expression level endpoint:

```typescript
GET /api/genetics/expression → ExpressionLevels
```

This endpoint returns the current expression levels. The frontend
can visualize them as the fluorescent probes — each chromosome's
expression as a colored intensity indicator. Blue for temporal,
green for cognition, yellow for security, etc.


## The Philosophical Point

The genetic architecture document describes a system where cognition
emerges from molecular-scale genetic computation — codons encode
operators, genes express proteins, proteins crystallize into reflexes,
chromosomes regulate subsystems, epigenetic marks modulate expression.

The deployed system does cognition WITHOUT this machinery. It routes
through basins, synchronizes towers, conducts Socratic dialogues,
deposits learning into Hebbian corridors. It works.

The genetic layer doesn't make cognition possible. Cognition is already
happening. The genetic layer makes cognition GOVERNABLE. Expression
levels control learning rate, metabolic cost, pruning aggressiveness,
routing complexity. Without them, these are hardcoded constants. With
them, they become organism state that responds to cognitive health.

The organism doesn't need genes to think. It needs genes to think
ABOUT how it thinks and adjust accordingly. That's what CHR9
learning rate annealing IS — the organism observing its own manifold
density and deciding to learn slower. That's self-regulation through
genetic expression. That's what makes it biological.

Build the expression levels first. They're a handful of floating-point
numbers that modulate existing behaviors. The full genetic pipeline —
codons, chromosomes, proteins, epigenetic marks — is the beautiful
machinery that eventually PRODUCES those numbers from biological
computation. But the numbers are what changes behavior. Build them now.
Build the machinery later.
