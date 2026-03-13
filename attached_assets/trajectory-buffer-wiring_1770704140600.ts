/**
 * TRAJECTORY BUFFER INTEGRATION WIRING
 * =====================================
 *
 * How to wire trajectory-buffer.ts into the BioLLM processing pipeline.
 *
 * Three integration points:
 *   1. reflective-routes.ts — Read/write the buffer during query processing
 *   2. organism-heartbeat.ts — Tick the buffer on every Lorenz tick
 *   3. orbital-navigator.ts — Use buffer velocity as initial conditions
 *
 * This file contains the EXACT code changes needed at each integration point.
 */

// ─────────────────────────────────────────────────────────
// INTEGRATION POINT 1: reflective-routes.ts
// ─────────────────────────────────────────────────────────
//
// In the main query processing function (likely processReflectiveQuery
// or the SUBMIT_QUERY handler), add buffer read BEFORE processing
// and buffer write AFTER processing.
//
// FIND the function that handles query processing and add:

/*

import { getTrajectoryBuffer, UnresolvedCandidate } from './trajectory-buffer';

// At the START of query processing (before REASONER/REFLECTOR run):

const trajectoryBuffer = getTrajectoryBuffer();
const contextBias = trajectoryBuffer.getContextBias(currentTick);

// Pass context bias to REASONER initial conditions:
// The REASONER's starting velocity includes inherited momentum
const reasonerInitialVelocity = {
  du: lorenzKick.du + contextBias.velocity.du,
  dv: lorenzKick.dv + contextBias.velocity.dv,
  dw: lorenzKick.dw + contextBias.velocity.dw,
};

// If buffer has context, adjust scoring for unresolved candidates:
if (contextBias.hasContext) {
  for (const bonus of contextBias.proximityBonuses) {
    // Find this basin in the scoring array and add the bonus
    const basinScore = basinScores.find(s => s.basinId === bonus.basinId);
    if (basinScore) {
      basinScore.score += bonus.bonus;
      basinScore.contextBoost = bonus.bonus; // For WORM logging
    }
  }
}

// If previous intersection exists, use it to seed REFLECTOR divergence:
if (contextBias.previousIntersection && contextBias.divergenceHint) {
  // The REFLECTOR should explore AWAY from the previous intersection
  // along the divergence axis — looking for what was missed
  reflectorBias = contextBias.divergenceHint;
}

// ──────────────────────────────────────────────

// At the END of query processing (after winner is selected):

// Collect unresolved candidates (basins that almost won)
const unresolvedCandidates: UnresolvedCandidate[] = topKBasins
  .filter(b => b.basinId !== winnerId)
  .map(b => ({
    basinId: b.basinId,
    center: b.center,
    distance: b.distance,
    alignmentScore: b.alignment,
    perspective: b.source as 'REASONER' | 'REFLECTOR' | 'BOTH',
    tickRecorded: currentTick,
  }));

// Record the dual trajectory into the buffer
trajectoryBuffer.record(
  reasonerLanding,       // Where REASONER's trajectory ended
  reflectorLanding,      // Where REFLECTOR's trajectory ended (mirror coordinates)
  jsd,                   // Jensen-Shannon Divergence between their distributions
  unresolvedCandidates,  // Basins that almost captured
  winnerId,              // The basin that actually won (null if REFERENCE)
  outputPolicy,          // 'SSOT' | 'INFORMATIONAL' | 'PHATIC' | 'REFERENCE'
  currentTick,           // Global tick
);

// Add buffer state to WORM evidence
evidence.trajectoryBuffer = {
  warmth: contextBias.warmth,
  synchrony: trajectoryBuffer.getSynchrony(),
  synchronizedBasins: contextBias.synchronizedBasins,
  tensionTrend: trajectoryBuffer.getTensionTrend(),
  unresolvedCount: unresolvedCandidates.length,
  velocityMagnitude: contextBias.velocity
    ? Math.sqrt(contextBias.velocity.du ** 2 + contextBias.velocity.dv ** 2 + contextBias.velocity.dw ** 2)
    : 0,
  previousIntersection: contextBias.previousIntersection,
};

*/


// ─────────────────────────────────────────────────────────
// INTEGRATION POINT 2: organism-heartbeat.ts
// ─────────────────────────────────────────────────────────
//
// The heartbeat ticks on every Lorenz cycle.
// The trajectory buffer must tick WITH the heartbeat so that:
//   - Kuramoto oscillators advance
//   - Decay happens even without queries
//   - Thoughts fade naturally when unreinforced
//
// FIND the heartbeat tick function and add:

/*

import { getTrajectoryBuffer } from './trajectory-buffer';

// Inside the heartbeat tick function:
function onHeartbeatTick(tick: number): void {
  // ... existing heartbeat logic ...

  // Advance trajectory buffer
  const trajectoryBuffer = getTrajectoryBuffer();
  trajectoryBuffer.tick(tick);

  // Optionally: expose buffer state in telemetry
  const bufferState = trajectoryBuffer.getState();
  telemetry.workingMemory = {
    isHolding: trajectoryBuffer.isHolding(),
    synchrony: trajectoryBuffer.getSynchrony(),
    tensionTrend: trajectoryBuffer.getTensionTrend(),
    unresolvedCount: bufferState.unresolvedCandidates.length,
    ticksHeld: bufferState.ticksHeld,
    warmth: bufferState.activeTension, // Approximation for telemetry
  };
}

*/


// ─────────────────────────────────────────────────────────
// INTEGRATION POINT 3: orbital-navigator.ts
// ─────────────────────────────────────────────────────────
//
// The orbital navigator computes trajectories through the manifold.
// It currently derives initial velocity from Lorenz state + novelty.
// The trajectory buffer adds a third source: conversational inertia.
//
// MODIFY the computeInitialVelocity function:

/*

import { ContextBias } from './trajectory-buffer';

// In OrbitalNavigator.navigate(), accept context bias as parameter:
navigate(
  basePosition: BabelCoordinate,
  lorenzState: LorenzState,
  basins: NeuralBasin[],
  queryNovelty: number,
  contextBias: ContextBias,     // ← ADD THIS PARAMETER
): NavigationResult {

  // In computeInitialVelocity, add buffer contribution:
  private computeInitialVelocity(
    position: BabelCoordinate,
    lorenz: LorenzState,
    novelty: number,
    contextBias: ContextBias,    // ← ADD THIS PARAMETER
  ): BabelVector {
    const { MOMENTUM_SCALE } = this.config;

    // 1. Lorenz "wind"
    const lorenzKick = {
      du: lorenz.x * MOMENTUM_SCALE * 256,
      dv: lorenz.y * MOMENTUM_SCALE * 256,
      dw: lorenz.z * MOMENTUM_SCALE * 256,
    };

    // 2. Conversational inertia FROM TRAJECTORY BUFFER
    const bufferInertia = contextBias.hasContext
      ? contextBias.velocity
      : { du: 0, dv: 0, dw: 0 };

    // 3. Novelty boost
    const noveltyMultiplier = 1 + novelty * 2;

    return {
      du: (lorenzKick.du + bufferInertia.du) * noveltyMultiplier,
      dv: (lorenzKick.dv + bufferInertia.dv) * noveltyMultiplier,
      dw: (lorenzKick.dw + bufferInertia.dw) * noveltyMultiplier,
    };
  }
}

*/


// ─────────────────────────────────────────────────────────
// INTEGRATION POINT 4: percept-emitter.ts (optional)
// ─────────────────────────────────────────────────────────
//
// Expose trajectory buffer state in the PerceptPacket so the UI
// can visualize working memory.
//
// ADD to PerceptPacket type in pap-types.ts:

/*

// In PerceptPacket interface:
workingMemory: {
  isHolding: boolean;
  warmth: number;              // 0 = cold, 1 = hot
  synchrony: number;           // Kuramoto order parameter
  tensionTrend: 'RISING' | 'FALLING' | 'STABLE' | 'OSCILLATING';
  unresolvedCount: number;     // How many "roads not taken" are held
  ticksHeld: number;           // How long current thought has been active
  synchronizedBasins: string[]; // Which basins are phase-locked
  intersection: BabelCoordinate | null;  // Where REASONER and REFLECTOR agree
};

*/


// ─────────────────────────────────────────────────────────
// PHATIC QUERIES: DO NOT TOUCH THE BUFFER
// ─────────────────────────────────────────────────────────
//
// CRITICAL: Phatic queries (hello, how are you, status) must NOT
// record into the trajectory buffer or flush it. They are reflexes
// that pass through without affecting working memory.
//
// In the query classifier integration:

/*

if (intent === 'PHATIC') {
  // DO NOT call trajectoryBuffer.record()
  // DO NOT call trajectoryBuffer.flush()
  // The thought persists undisturbed
  return phaticResponse;
}

// Only INFORMATIONAL and CONSTITUTIONAL queries interact with the buffer
trajectoryBuffer.record(...);

*/


// ─────────────────────────────────────────────────────────
// CONSTITUTIONAL QUERIES: FLUSH AND REPLACE
// ─────────────────────────────────────────────────────────
//
// Constitutional queries carry highest authority. When one arrives,
// it displaces whatever thought was being held. The SSOT response
// becomes the new anchor point.
//
// This happens automatically in record() via shouldDisplaceThought()
// because constitutional queries typically have high JSD (they're
// categorically different from casual conversation).
//
// But you can also force it:

/*

if (intent === 'CONSTITUTIONAL') {
  trajectoryBuffer.flush(currentTick);
  // ... process constitutional query ...
  trajectoryBuffer.record(/* SSOT result */);
}

*/


// ─────────────────────────────────────────────────────────
// VERIFICATION TESTS
// ─────────────────────────────────────────────────────────

/*

Test 1: Cold start
  - No previous queries
  - getContextBias() returns hasContext: false
  - Next query starts with zero inherited velocity

Test 2: Warm continuation
  - Query "what is gravity" → lands at basin A
  - getContextBias() returns hasContext: true, velocity toward A
  - Next query "how does mass work" → starts with momentum toward A
  - Should land at A or nearby basin (related topic)

Test 3: Topic displacement
  - Query "what is gravity" → buffer warm
  - Query "hello" → PHATIC, buffer unchanged
  - Query "what are property rights" → very different topic
  - shouldDisplaceThought returns true → buffer flushed
  - Fresh start for constitutional territory

Test 4: Kuramoto synchronization
  - Three queries about related topics → 3 basins co-activated
  - getSynchrony() > 0.5 (basins phase-locking)
  - getSynchronizedBasins() returns all 3
  - 50 ticks without queries → getSynchrony() drops toward 0

Test 5: Unresolved candidates persist
  - Query lands near basins A, B, C — A wins
  - unresolvedCandidates includes B and C
  - Next query: B and C get proximity bonus in scoring
  - If B is relevant to next query, it wins more easily

Test 6: Tension trend detection
  - 3 queries with rising JSD → tensionTrend = 'RISING'
  - System is increasingly conflicted
  - 3 queries with falling JSD → tensionTrend = 'FALLING'
  - System is converging on understanding

Test 7: Decay
  - Query at tick 100 → buffer warm
  - No queries for 50 ticks
  - getContextBias at tick 150 → warmth significantly reduced
  - No queries for 100 more ticks
  - getContextBias at tick 250 → hasContext: false (thought dissolved)

Test 8: Miller's number cap
  - 10 different basins are candidates across multiple queries
  - unresolvedCandidates.length never exceeds 7
  - Working memory has finite capacity

*/
