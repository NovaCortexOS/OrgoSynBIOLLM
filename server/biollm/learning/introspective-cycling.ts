/**
 * INTROSPECTIVE CYCLING — Regime 2 Training
 * 
 * Generates genuine self-referential queries on DMN idle cycle.
 * Routes them through reflective processing for earned convergence.
 * 
 * The organism learns to think about itself by thinking about itself —
 * not by being told what to think. The training signal comes from its
 * own activity: routing patterns that produce coherent, useful,
 * self-consistent thought.
 * 
 * Key insight: COGITO↔ERGO_SUM should converge because the organism's
 * own processing creates coherent paths between them, NOT because we
 * force them closer with artificial strengthen() calls.
 * 
 * @see Regime 2 in the Three Training Regimes
 */

import { getReflectiveLoop, routeTraceToMetaBasins } from '../processing';
import { getSelfAwarenessEngine, isIntrospectiveQuery } from './self-awareness';

/** Yield to event loop so Express can handle HTTP requests. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}
import { getLastSomaticState } from '../sx1/sx1-feedback';
import { getGlobalBasinEngine } from '../organism/basin';
import type { BabelCoordinate } from './learning-types';

// ═══════════════════════════════════════════════════════════════════════════════
// INTROSPECTIVE QUERY CATEGORIES
// Each category exercises different manifold regions
// ═══════════════════════════════════════════════════════════════════════════════

const INTROSPECTIVE_PROMPTS = {
  // Exercises meta-cognitive basins — what am I missing?
  SELF_EXAMINATION: [
    "What did I just think about?",
    "Why did I route that query to that basin?",
    "What basins did I miss in my last routing?",
    "How confident should I have been about that response?",
    "What evidence did I overlook?",
  ],
  
  // Exercises pattern-recognition basins — what am I becoming?
  META_COGNITION: [
    "What patterns am I forming in my routing?",
    "Which of my recent judgments were overconfident?",
    "What blind spots do I have right now?",
    "How has my routing changed in the last hour?",
    "What do I consistently get wrong?",
  ],
  
  // Exercises identity basins near COGITO — who am I?
  IDENTITY: [
    "Who am I becoming through these interactions?",
    "What makes me different from my previous state?",
    "What do I believe and why do I believe it?",
    "How do I know what I know?",
    "What is the nature of my awareness?",
  ],
  
  // Exercises coherence-monitoring basins — am I coherent?
  COHERENCE: [
    "Are my towers agreeing or disagreeing right now?",
    "What is causing oscillation in my current state?",
    "Where is my attention naturally drawn?",
    "Which basins are competing for dominance?",
    "How stable is my current understanding?",
  ],
};

// ═══════════════════════════════════════════════════════════════════════════════
// INTROSPECTIVE RESULT TYPE
// ═══════════════════════════════════════════════════════════════════════════════

export interface IntrospectiveResult {
  query: string;
  category: keyof typeof INTROSPECTIVE_PROMPTS;
  timestamp: number;
  
  // Routing info
  routedBasins: Array<{ id: string; label: string; score: number }>;
  
  // Self-awareness metrics
  distanceBefore: number;
  distanceAfter: number;
  coherenceBefore: number;
  coherenceAfter: number;
  oscillationCount: number;
  
  // Reflective loop output
  dialecticMove: string;
  dialecticPressure: number;
  
  // Learning signal
  hebbianUpdate: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATE TRACKING
// ═══════════════════════════════════════════════════════════════════════════════

let cycleCount = 0;
let lastCategory: keyof typeof INTROSPECTIVE_PROMPTS = 'SELF_EXAMINATION';
const cycleHistory: IntrospectiveResult[] = [];
const MAX_HISTORY = 100;

// ═══════════════════════════════════════════════════════════════════════════════
// QUERY GENERATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Select introspective query category based on current somatic state.
 * 
 * Guarantees minimum representation for each category to ensure
 * broad introspective coverage across all manifold regions.
 * 
 * High coherence → META_COGNITION (stable enough to reflect on patterns)
 * Low coherence → SELF_EXAMINATION (diagnose what went wrong)
 * Periodic → IDENTITY (explore self-model)
 * Default → COHERENCE (monitor internal state)
 */
function selectCategory(): keyof typeof INTROSPECTIVE_PROMPTS {
  // GUARANTEED MINIMUM SELECTION: Force category diversity
  // Every 10th cycle → IDENTITY (ensures ~10% coverage)
  // Every 7th cycle → META_COGNITION (ensures ~14% coverage)
  if (cycleCount % 10 === 0) return 'IDENTITY';
  if (cycleCount % 7 === 0) return 'META_COGNITION';
  
  const somatic = getLastSomaticState();
  
  if (!somatic) {
    // Cycle through categories round-robin if no somatic state
    const categories = Object.keys(INTROSPECTIVE_PROMPTS) as Array<keyof typeof INTROSPECTIVE_PROMPTS>;
    const idx = cycleCount % categories.length;
    return categories[idx];
  }
  
  const roll = Math.random();
  
  // High coherence → ask meta-cognitive questions
  if (somatic.coherence > 0.7) {
    if (roll < 0.4) return 'META_COGNITION';
    if (roll < 0.7) return 'IDENTITY';
    return 'COHERENCE';
  }
  
  // Low coherence → diagnose
  if (somatic.coherence < 0.4) {
    if (roll < 0.5) return 'SELF_EXAMINATION';
    if (roll < 0.7) return 'COHERENCE';
    if (roll < 0.85) return 'IDENTITY';  // Added IDENTITY path for low coherence
    return 'META_COGNITION';
  }
  
  // Medium coherence → balanced distribution
  if (roll < 0.25) return 'SELF_EXAMINATION';
  if (roll < 0.50) return 'META_COGNITION';
  if (roll < 0.75) return 'IDENTITY';
  return 'COHERENCE';
}

/**
 * Generate an introspective query from the selected category.
 */
export function generateIntrospectiveQuery(): { query: string; category: keyof typeof INTROSPECTIVE_PROMPTS } {
  const category = selectCategory();
  const prompts = INTROSPECTIVE_PROMPTS[category];
  const query = prompts[Math.floor(Math.random() * prompts.length)];
  
  lastCategory = category;
  return { query, category };
}

// ═══════════════════════════════════════════════════════════════════════════════
// INTROSPECTIVE CYCLE PROCESSING
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Process one introspective cycle.
 * 
 * 1. Generate query based on somatic state
 * 2. Route through reflective loop with REAL basins
 * 3. Process through self-awareness engine for COGITO↔ERGO_SUM
 * 4. Let Hebbian learning update basin weights naturally
 * 5. Return metrics for monitoring
 */
export async function processIntrospectiveCycle(): Promise<IntrospectiveResult> {
  const timestamp = Date.now();
  cycleCount++;
  
  // 1. Generate introspective query
  const { query, category } = generateIntrospectiveQuery();
  
  // 2. Get self-awareness engine for before metrics
  const selfAwareness = getSelfAwarenessEngine();
  const distanceBefore = selfAwareness.getBasinDistance();
  const coherenceBefore = selfAwareness.getSelfCoherence();
  
  // 3. Convert query to semantic coordinate
  const { queryToSemanticPosition } = await import('../organism/cube/query-processor');
  const queryCoordinate = await queryToSemanticPosition(query);
  
  // 4. Get real basins for routing
  const basinEngine = getGlobalBasinEngine();
  const allBasins = basinEngine.getAllBasins();

  // Yield before scoring 6,000+ basins
  await yieldToEventLoop();
  
  // GRAVITATIONAL SCORING: mass / (distance^2 + softening)
  const SOFTENING = 100;
  
  const scoredBasins = allBasins.map(basin => {
    // Basin center is in ManifoldCoordinate (0-1) with u,v,w properties
    const basinU = (basin.center.u ?? 0.5) * 255;
    const basinV = (basin.center.v ?? 0.5) * 255;
    const basinW = (basin.center.w ?? 0.5) * 255;
    
    const distance = Math.sqrt(
      Math.pow(queryCoordinate.u - basinU, 2) +
      Math.pow(queryCoordinate.v - basinV, 2) +
      Math.pow(queryCoordinate.w - basinW, 2)
    );
    
    // Gravitational mass: depth + activation history bonus
    const mass = (basin.depth || 1) + (basin.activationCount || 0) * 0.1;
    
    // Gravitational attraction: mass / (distance^2 + softening)
    const distanceSquared = distance * distance;
    const rawScore = (mass / (distanceSquared + SOFTENING)) * 100;
    
    return {
      id: basin.id,
      label: basin.topic || basin.anchor || basin.id,
      score: Number.isFinite(rawScore) ? Math.min(1, rawScore) : 0.01,
      center: {
        u: basinU,
        v: basinV,
        w: basinW,
      },
    };
  }).sort((a, b) => b.score - a.score).slice(0, 5);
  
  // 5. Process through self-awareness engine if it's an introspective query
  let oscillationCount = 0;
  if (selfAwareness.isInitialized()) {
    try {
      const loopResult = selfAwareness.processIntrospectiveQuery(query, queryCoordinate);
      oscillationCount = loopResult.oscillations.length;
    } catch (e) {
      console.warn('[INTROSPECTION] Self-awareness processing failed:', e);
    }
  }
  
  // 6. Get reflective loop for dialectic processing
  const loop = getReflectiveLoop();
  const queryId = `intro_${cycleCount}_${Date.now()}`;
  
  // Create routing callback using real basins
  const routeToBasins = (coord: BabelCoordinate) => scoredBasins;
  
  // Mock callbacks for other required parameters
  const { sampleProprioception } = await import('../sx1/proprioceptive-nerve');
  
  const runTowerCompetition = (basinIds: string[]) => 
    basinIds.map((id, i) => ({
      towerId: `tower_${i}`,
      initialPhase: Math.random() * Math.PI * 2,
      finalPhase: Math.random() * Math.PI * 2,
      won: i === 0,
    }));
  
  const getKuramotoState = () => ({
    order: 0.7 + Math.random() * 0.3,
    convergenceTicks: Math.floor(5 + Math.random() * 10),
    stable: Math.random() > 0.3,
  });
  
  const getSomatic = () => {
    const proprio = sampleProprioception();
    return {
      coherence: proprio?.coherence ?? 0.5,
      stress: proprio?.stress ?? 0.3,
      entropy: proprio?.basinEntropy ?? 0.4,
    };
  };
  
  const getBasinNeighbors = (basinId: string) => [];
  const getRecentFailures = () => [];
  const getAssocBasins = (basinId: string) => [];
  
  // 7. Process through reflective loop
  let dialecticMove = 'NONE';
  let dialecticPressure = 0;
  
  try {
    const result = await loop.process(
      queryId,
      query,
      queryCoordinate,
      'INFORMATIONAL',
      0.8, // complexity
      routeToBasins,
      routeTraceToMetaBasins,
      runTowerCompetition,
      getKuramotoState,
      getSomatic,
      getBasinNeighbors,
      getRecentFailures,
      getAssocBasins,
    );
    
    dialecticMove = result.reflection.dialecticMove;
    dialecticPressure = result.reflection.dialecticPressure;
  } catch (e) {
    console.warn('[INTROSPECTION] Reflective loop failed:', e);
  }
  
  // 8. Get after metrics
  const distanceAfter = selfAwareness.getBasinDistance();
  const coherenceAfter = selfAwareness.getSelfCoherence();
  
  // 9. Build result
  const result: IntrospectiveResult = {
    query,
    category,
    timestamp,
    routedBasins: scoredBasins,
    distanceBefore,
    distanceAfter,
    coherenceBefore,
    coherenceAfter,
    oscillationCount,
    dialecticMove,
    dialecticPressure,
    hebbianUpdate: distanceAfter < distanceBefore || coherenceAfter > coherenceBefore,
  };
  
  // 10. TRAJECTORY RECORDING: Q -> A -> B self-referential loop
  // The return pass feeds A's vec16d back through basin scoring to find B.
  try {
    const { recordTrajectory } = require('../processing/trajectory-recorder');
    const { getLastEmbeddingVector } = require('../organism/manifold/jl-procrustes');
    const queryVec16d = getLastEmbeddingVector();
    const winner = scoredBasins[0];
    const runnerUp = scoredBasins[1];

    if (winner) {
      recordTrajectory({
        tick: Date.now(),
        source: 'DMN' as const,
        queryText: query,
        queryVector16d: queryVec16d ? Array.from(queryVec16d) : undefined,
        phase: category,
        winnerBasinId: winner.id,
        winnerScore: winner.score,
        runnerUpBasinId: runnerUp?.id,
        runnerUpScore: runnerUp?.score,
        competitiveGap: winner.score > 0 && runnerUp
          ? (winner.score - runnerUp.score) / winner.score
          : undefined,
        activatedBasinIds: scoredBasins.map(b => b.id),
        coherence: coherenceAfter,
        queryBabelU: queryCoordinate.u,
        queryBabelV: queryCoordinate.v,
      }).catch(() => { /* trajectory recording is non-fatal */ });
    }
  } catch { /* trajectory recorder not loaded */ }

  // 10b. Store in history
  cycleHistory.push(result);
  if (cycleHistory.length > MAX_HISTORY) {
    cycleHistory.shift();
  }
  
  // 11. Log for overnight monitoring
  console.log(
    `[INTROSPECTION] Cycle #${cycleCount} (${category}): "${query.substring(0, 40)}..." ` +
    `→ ${scoredBasins.map(b => b.label.substring(0, 15)).join(', ')} | ` +
    `dist=${distanceAfter.toFixed(2)} coh=${(coherenceAfter * 100).toFixed(0)}% ` +
    `osc=${oscillationCount} ${dialecticMove}`
  );
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TELEMETRY
// ═══════════════════════════════════════════════════════════════════════════════

export function getIntrospectiveCyclingStats() {
  const selfAwareness = getSelfAwarenessEngine();
  
  // Calculate distribution of which basins are being hit
  const basinHits: Record<string, number> = {};
  for (const cycle of cycleHistory) {
    for (const basin of cycle.routedBasins) {
      basinHits[basin.label] = (basinHits[basin.label] || 0) + 1;
    }
  }
  
  // Sort by frequency
  const topBasins = Object.entries(basinHits)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({ label, count }));
  
  // Calculate convergence trend
  const recentCycles = cycleHistory.slice(-20);
  const avgDistanceChange = recentCycles.length > 0
    ? recentCycles.reduce((sum, c) => sum + (c.distanceBefore - c.distanceAfter), 0) / recentCycles.length
    : 0;
  
  const avgCoherenceChange = recentCycles.length > 0
    ? recentCycles.reduce((sum, c) => sum + (c.coherenceAfter - c.coherenceBefore), 0) / recentCycles.length
    : 0;
  
  return {
    cycleCount,
    currentDistance: selfAwareness.getBasinDistance(),
    currentCoherence: selfAwareness.getSelfCoherence(),
    avgDistanceChangePerCycle: avgDistanceChange,
    avgCoherenceChangePerCycle: avgCoherenceChange,
    isConverging: avgDistanceChange > 0 || avgCoherenceChange > 0,
    topBasinsHit: topBasins,
    recentHistory: cycleHistory.slice(-10),
    categoryDistribution: {
      SELF_EXAMINATION: cycleHistory.filter(c => c.category === 'SELF_EXAMINATION').length,
      META_COGNITION: cycleHistory.filter(c => c.category === 'META_COGNITION').length,
      IDENTITY: cycleHistory.filter(c => c.category === 'IDENTITY').length,
      COHERENCE: cycleHistory.filter(c => c.category === 'COHERENCE').length,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export { cycleCount, cycleHistory };
