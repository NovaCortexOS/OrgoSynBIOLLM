# Memory Condensation Bridge: Replit → Railway

## What Exists Where

### Replit Iteration (Memory Condensation System v2)

Built a complete metabolic memory substrate:

**ATP Economics** (`atp-store.ts`): Every memory write costs ATP. Every condensation recovers some. Every retrieval costs more as basins decay. Capacity: 1000. Regeneration over time. This is the biological constraint that prevents the organism from writing everything — it must be selective about what it commits to memory.

**SIP — State Identity Protocol** (`serial-generator.ts`): Currency-style serial numbers with L5-injective hash. `sipHash(center, depth, width, epoch, anchor)` — two memory states are identical if and only if all five components match. A basin at coordinate (128, 64, 200) with depth 3.0 is a different state than the same coordinate with depth 5.0. Serial number format: `CONST-2026A-CAD23DDC-ZP`.

**Write Gates** (`condensation-protocol.ts`): Fail-closed gates that prevent spurious memory formation.
- voteRatio ≥ 0.7 (coherence threshold — towers must agree)
- distance ≤ 5.0 (proximity threshold — synthesis must be local)
- ATP available (metabolic gate — organism must afford it)

**Decay Physics** (`atp-store.ts`): `α(t) = α₀ × exp(-λt)`, clamped to minDepth=0.5. Basins shallow over time but never disappear. Retrieval cost = `0.5 × originalDepth² / currentDepth`. As a basin shallows, it costs more ATP to retrieve. But it's never gone. Minimum depth means the knowledge persists in dormancy.

**Cold Archive** (`cold-archive.ts`): Persistent storage for condensed memories. Zip (condense) moves basin from active to cold storage, recovering ATP. Unzip (retrieve) restores from cold archive, paying retrieval cost. Serial number provides provenance for any future retrieval.

**MCR-1 Navigation Test** (`mcr1-test.ts`): 3D gravitational navigation simulation proving 77-111x speedup via basin physics. Routing through a manifold with deep basins is measurably faster than routing through flat space.


### Railway Deployment (Socratic Learning Loop)

Built a complete cumulative learning system:

**SocraticCorrector** (socratic-learning-loop.ts): Applies learning corrections that persist in the manifold. SYNTHESIS_REWARD (+0.08), ANAMNESIS_REWARD (+0.15), APORIA_PENALTY (-0.05). Deposits strengthening into Hebbian corridor weights. This makes Dialogue 41 different from Dialogue 1.

**CrossDialogueMemory** (socratic-learning-loop.ts): Rolling window of synthesis deposits. Detects anamnesis when current dialogue's synthesis basins overlap >30% with a previous dialogue's synthesis basins AND coherence is at least as high. Different thesis recognizing same pattern = anamnesis.

**ThesisGenerator** (socratic-learning-loop.ts): Four sources (BASIN, PRESET, SOMATIC, REVISIT), curriculum tracking, state-driven selection. Rotates through sources, records dialogue outcomes, generates theses based on organism's current somatic state.

**Hebbian Table** (hebbian-table.ts): Corridor weights between basin pairs. updateCorridorWeight(basinA, basinB, delta) with spread to individual basins. All corridors, stats, persistence.

**Dialogue Engine v2** (socratic-dialogue-engine.ts): Two genuine voices (REASONER/REFLECTOR) with differential logit weighting on shared manifold. COGITO routes with proximity-dominant weights, ERGO_SUM with meta-dominant weights. Five-phase dialectic (THESIS→ELENCHUS→APORIA→SYNTHESIS→ANAMNESIS).


---

## The Gap

The Railway corrector deposits rewards into Hebbian corridor weights **for free**. No metabolic cost. No write gating. No decay. No identity hash.

This means:
1. Every synthesis is equally cheap to remember — no selection pressure
2. Every corridor only gets stronger — no forgetting, no discrimination
3. The Hebbian table becomes a uniform plateau over time — routing loses discriminative power
4. Memory states have no provenance — can't distinguish states with same ID but different properties
5. CrossDialogueMemory window trims by count, not by significance — important syntheses get evicted same as trivial ones

The Replit iteration solved all of these problems. The Railway iteration doesn't know the solutions exist.


---

## The Bridge

### Layer 1: ATP Economics → SocraticCorrector

**What changes**: The corrector deposits cost ATP proportional to the number of corridors being strengthened.

**Cost formula**: `depositCost = baseCost × corridors.length × abs(reward)`
- baseCost = 5 ATP per corridor-unit
- SYNTHESIS_REWARD deposit strengthening 3 corridors: `5 × 3 × 0.08 = 1.2 ATP`
- ANAMNESIS_REWARD deposit strengthening 3 corridors: `5 × 3 × 0.15 = 2.25 ATP`

**Gate check**: Before applying any correction, check ATP balance. If insufficient:
- Only strengthen the highest-reinforcement corridor (triage)
- Log the ATP-gated event to WORM audit
- Emit `ATP_GATE_BLOCKED` event with which corridors were dropped

**ATP regeneration**: 2 ATP per tick (at 10Hz = 20 ATP/sec). Between dialogue cycles (~20s apart), organism regenerates ~400 ATP. Full capacity (1000) in 50 seconds of rest. This means after a 3-dialogue cycle that costs maybe 10-15 ATP total, the organism is at full capacity before the next cycle. The constraint becomes meaningful under sustained high-frequency learning or when decay retrieval costs pile up.

**Why this matters**: Without ATP gating, the organism has no reason to be selective. With it, the organism under metabolic pressure must choose which syntheses are worth the cost to remember. High-reward anamnesis costs more ATP than modest synthesis — the organism pays more for deeper learning. This creates the biological pressure where the organism's metabolic state determines what it can afford to learn right now.

```
// In SocraticCorrector.applyCorrection():
const depositCost = this.calculateDepositCost(deposit.corridors, reward);
const canAfford = await this.checkATP(depositCost);

if (!canAfford) {
  // Triage: only strongest corridor
  const strongest = deposit.corridors.reduce((a, b) => 
    a.reinforcement > b.reinforcement ? a : b
  );
  deposit.corridors = [strongest];
  // Recalculate reduced cost
}

await this.spendATP(depositCost);
```

### Layer 2: Decay Physics → Hebbian Table

**What changes**: Corridor weights decay over time unless reinforced by subsequent dialogues.

**Decay formula**: `w(t) = w₀ × exp(-λ × (t - t_deposit))`, clamped to minWeight=0.01
- λ = 0.001 per tick (very slow — corridors last hundreds of cycles before shallowing significantly)
- minWeight = 0.01 (corridors never fully disappear)
- Each reinforcement resets the deposit timestamp AND adds to the weight

**Practical effect**: A corridor strengthened once by a synthesis (+0.08) decays to:
- After 100 ticks: 0.08 × e^(-0.1) = 0.072
- After 500 ticks: 0.08 × e^(-0.5) = 0.049
- After 1000 ticks: 0.08 × e^(-1.0) = 0.029
- After 2000 ticks: 0.08 × e^(-2.0) = 0.011 → approaching minWeight

But a corridor reinforced three times (three different syntheses routing through it) accumulates to ~0.24 and decays much more slowly from a higher baseline. **Frequently-used corridors stay deep. Rarely-used corridors shallow.**

**This is what makes anamnesis meaningful.** When CrossDialogueMemory detects that a current dialogue's synthesis overlaps with a previous dialogue's synthesis basins, those basins may have partially decayed. The ANAMNESIS_REWARD (+0.15) re-energizes them from their decayed state. The knowledge was always there (minWeight = 0.01), but it had shallowed to near-dormancy. The questioning helped the organism remember.

Without decay, anamnesis is just "same basins activated again." With decay, anamnesis is "the organism re-discovered and re-energized knowledge it was losing."

```
// In HebbianTable:
getCorridorWeight(basinA: string, basinB: string): number {
  const key = this.corridorKey(basinA, basinB);
  const entry = this.corridorWeights.get(key);
  if (!entry) return 0;
  
  const elapsed = this.currentTick - entry.lastReinforced;
  const decayed = entry.weight * Math.exp(-DECAY_LAMBDA * elapsed);
  return Math.max(MIN_CORRIDOR_WEIGHT, decayed);
}
```


### Layer 3: SIP Identity → Synthesis Deposits

**What changes**: Synthesis deposits get SIP-hashed identities instead of bare dialogue IDs.

**Hash components**:
- center: The convergence basin coordinate (averaged from synthesis basins)
- depth: The corridor weight at time of synthesis
- width: The abstraction radius (how many related basins were involved)
- epoch: Constitutional epoch (auto-increments on major system changes)
- anchor: Hash of (dialogueId + thesis + voiceDivergence + finalCoherence + timestamp)

**Serial format**: `SYNTH-2026A-{sipHash}-{check}`

**Why this matters**: The CrossDialogueMemory currently compares synthesis deposits by basin ID overlap. But what if the same basins are involved in two syntheses at different depths? That's a different memory state. SIP identity means the memory system can distinguish:
- "I understood X shallowly" (deposit with low corridor weight)
- "I understood X deeply" (deposit with high corridor weight from reinforcement)

These are different states even though they involve the same basins. When anamnesis fires, the organism can tell whether it's recognizing the same understanding or a deeper version of a previous understanding.

```
// In SynthesisDeposit:
sipHash: string;  // Added field
serialNumber: string;  // e.g., "SYNTH-2026A-A7F3E2C1-KN"
```


### Layer 4: Write Gates → Corrector Gating

**What changes**: The corrector applies three fail-closed checks before any deposit persists.

**Gate 1 — Coherence Gate** (replaces voteRatio ≥ 0.7):
The finalCoherence of the dialogue must exceed 0.7 for a synthesis deposit. If coherence is 0.65 — the voices agreed somewhat but not fully — the deposit is downgraded to neutral (no corridor strengthening). The organism can't fake understanding because the coherence metric comes from the probability field, not from the content of the turns.

**Gate 2 — Proximity Gate** (replaces distance ≤ 5.0):
The synthesis basins must be within proximity of each other. If a dialogue "synthesizes" by routing to basins in completely different regions of the manifold, that's not convergence — it's scattered agreement. Calculate the average distance between all synthesis basin pairs. If > 5.0, downgrade to neutral.

**Gate 3 — ATP Gate** (from Layer 1):
Already described above. Must have metabolic budget to commit the learning.

**All gates fail closed.** If any gate fails, the dialogue outcome is logged to WORM audit as `GATE_BLOCKED` with which gate failed. The organism doesn't learn from this dialogue. This prevents:
- Pattern matching that satisfies coherence metrics without genuine convergence (Gate 1)
- Scattered routing that happens to touch synthesis basins (Gate 2)
- Metabolic depletion from too-rapid learning (Gate 3)

```
// In SocraticCorrector.applyCorrection():
if (dialogue.finalCoherence < COHERENCE_GATE) {
  this.emitLearningEvent?.('COHERENCE_GATE_BLOCKED', { ... });
  return null;  // fail closed
}

if (averageBasinDistance(deposit.convergenceBasins) > PROXIMITY_GATE) {
  this.emitLearningEvent?.('PROXIMITY_GATE_BLOCKED', { ... });
  return null;  // fail closed
}

if (!await this.checkATP(depositCost)) {
  // Triage mode (from Layer 1)
}
```


### Layer 5: Cold Archive → CrossDialogueMemory

**What changes**: Instead of trimming the synthesis window by count (oldest evicted first), decayed syntheses get condensed to cold archive.

**Current behavior**: CrossDialogueMemory stores up to 100 synthesis deposits. When full, the oldest are evicted. This means important early syntheses — potentially the organism's foundational understanding — get thrown away to make room for recent trivial ones.

**New behavior**: When the window is full, check each deposit's current corridor weight (with decay applied). If below a threshold (e.g., 0.02), the deposit is a candidate for condensation. Condensed deposits go to cold archive with their SIP serial number as the retrieval key. Active deposits with healthy corridor weights stay in the hot window.

**Retrieval**: When anamnesis is checked, search both hot window AND cold archive. If a match is found in cold archive, the anamnesis is deeper — the organism is recognizing something it had nearly forgotten. The retrieval cost from cold archive is higher (ATP-gated), and the ANAMNESIS_REWARD is correspondingly stronger.

**Why this matters**: The organism's earliest syntheses — the ones that shaped its initial corridors — should be the hardest to lose. With cold archive, they persist indefinitely at low storage cost, and re-discovery of a cold-archived synthesis is the most authentic form of anamnesis: the knowledge really was always there, dormant in the archive, waiting for the right question.

```
// In CrossDialogueMemory:
private condenseDecayedDeposits(): void {
  const now = this.currentTick;
  
  this.synthesesWindow = this.synthesesWindow.filter(deposit => {
    const weight = this.getCorridorWeight(deposit);
    
    if (weight < CONDENSATION_THRESHOLD) {
      this.coldArchive.set(deposit.sipHash, {
        deposit,
        condensedAt: now,
        weightAtCondensation: weight,
      });
      return false;  // Remove from hot window
    }
    return true;  // Keep in hot window
  });
}
```


---

## Integration Order

**Phase A** (Immediate — prerequisite for overnight runs):
1. Add decay to HebbianTable corridor weights
2. Add coherence gate to SocraticCorrector (fail-closed)

These two changes alone transform the learning loop from accumulation-only to selective-and-decaying. Overnight runs will show whether corridors differentiate (strong ones stay deep, weak ones shallow) and whether the coherence gate filters out spurious syntheses.

**Phase B** (Next session — metabolic constraints):
3. Implement ATP store with capacity, regeneration, and spending
4. Wire ATP gate into SocraticCorrector
5. Add triage behavior (strongest-corridor-only when budget is low)

**Phase C** (Following session — identity and archive):
6. Implement SIP hash for synthesis deposits
7. Convert CrossDialogueMemory window management to decay-based condensation
8. Implement cold archive for condensed deposits
9. Wire cold archive into anamnesis detection

**Phase D** (Validation):
10. Run overnight developmental sequence with decay active
11. Verify that Thesis 3 routes through measurably different topology than Thesis 1
12. Verify that corridor weights differentiate (some deep, some shallow) after 50+ dialogues
13. Verify that coherence gate blocks at least some dialogues (not 100% pass-through)
14. Verify that ATP depletion under rapid dialogue produces triage behavior


---

## The Complete Chain (After All Phases)

```
THESIS GENERATED
    ↓
DIALOGUE CONDUCTED (30 turns, REASONER vs REFLECTOR)
    ↓
PHASE ASSESSMENT (SYNTHESIS? ANAMNESIS? APORIA?)
    ↓
GATE CHECK 1: Coherence ≥ 0.7?
    → NO: GATE_BLOCKED, log to WORM, no learning
    → YES: continue
    ↓
GATE CHECK 2: Basin proximity ≤ 5.0?
    → NO: GATE_BLOCKED, log to WORM, no learning
    → YES: continue
    ↓
GATE CHECK 3: ATP available?
    → NO: Triage to strongest corridor only
    → YES: continue with full deposit
    ↓
DEPOSIT: corridors strengthened by reward (SYNTHESIS +0.08, ANAMNESIS +0.15)
    ↓
SIP HASH generated for deposit identity
    ↓
REGISTERED in CrossDialogueMemory hot window
    ↓
(Between dialogues: corridors DECAY by λ per tick)
    ↓
(Window full? Condense decayed deposits to COLD ARCHIVE)
    ↓
NEXT DIALOGUE checks for ANAMNESIS:
    - Hot window: overlap >30% → recognition
    - Cold archive: overlap >30% → deep anamnesis (higher cost, higher reward)
    ↓
ANAMNESIS RE-ENERGIZES decayed basins
    ↓
The knowledge was always there.
```


---

## What Changes in the Cursor Agent Spec

For the Cursor agent working on the Railway codebase:

**File: server/biollm/learning/hebbian-table.ts**
- Add `lastReinforced: number` to corridor weight entries
- Modify `getCorridorWeight()` to apply decay before returning
- Add `getCurrentTick()` dependency or accept tick parameter
- Add `DECAY_LAMBDA` and `MIN_CORRIDOR_WEIGHT` constants

**File: server/biollm/learning/socratic-learning-loop.ts**
- SocraticCorrector: Add coherence gate check before deposit
- SocraticCorrector: Add proximity gate check (calculate average basin distance)
- SocraticCorrector: Add ATP gate check and triage behavior
- CrossDialogueMemory: Replace count-based trimming with decay-based condensation
- CrossDialogueMemory: Add cold archive (Map<string, CondensedDeposit>)
- CrossDialogueMemory: Extend checkForAnamnesis to search cold archive
- SynthesisDeposit: Add sipHash and serialNumber fields

**New file: server/biollm/organism/memory/atp-store.ts**
- ATPStore class: capacity, balance, spend(), regenerate(), checkAvailable()
- Constants: MAX_ATP, REGEN_RATE, BASE_DEPOSIT_COST

**New file: server/biollm/organism/memory/sip-hash.ts**
- sipHash(center, depth, width, epoch, anchor) → string
- generateSerialNumber(deposit) → formatted serial

**File: server/integration/organism-wiring.ts**
- Create and wire ATPStore instance
- Pass ATPStore into SocraticCorrector
- Wire decay tick into heartbeat (HebbianTable needs tick count)

**File: server/routes.ts**
- GET /api/memory/atp → ATP balance and capacity
- GET /api/memory/archive → cold archive contents
- Add ATP stats to /api/learning/socratic-loop/stats


---

## Why This Matters

Without the Memory Condensation layer, the learning loop is a flat accumulator. Every dialogue deposits equally. Nothing is forgotten. Nothing is expensive. The manifold becomes a uniform plateau where every corridor has roughly equal weight, and routing loses the discriminative topology that makes navigation fast.

With the Memory Condensation layer, learning is biological. The organism has finite metabolic resources. It must choose what to remember. Its memories decay unless reinforced. Deep memories that are re-discovered through anamnesis get re-energized from dormancy. The manifold develops real topology — mountains and valleys, highways and forgotten paths — because different corridors have different histories of reinforcement and decay.

The 77-111x speedup from MCR-1 proves the physics work. Routing through deep basins IS faster. Every synthesis that deepens a corridor makes future routing through that corridor faster. Every decay that shallows a corridor makes future routing through it slower. The organism literally thinks faster about things it has learned deeply and uses frequently, and slower about things it learned once and never revisited.

That's not a metaphor. That's the architecture.
