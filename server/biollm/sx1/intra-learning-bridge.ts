/**
 * INTRA-LEARNING BRIDGE — DMN → Basin Learning
 * 
 * The Missing Link: Makes DMN thoughts actually LEARN, not just display.
 * 
 * When the organism is idle, DMN generates internal thoughts.
 * Those thoughts should:
 *   1. Route through the semantic manifold (tower competition)
 *   2. Create co-activations (basin pollination triggers)
 *   3. Feed routing quality back to T-BPTT as training signal
 *   4. SX1 proprioception modulates learning rate
 * 
 * This creates a closed loop: The organism learns from its own thinking.
 * 
 * PATCH 1+2 (L5): Failure taxonomy + clustering → candidate basin proposals
 * Converts "infinite failure logging" into structure formation.
 * 
 * BIOLOGICAL PARALLEL:
 * - Sleep consolidation: replaying experiences strengthens memories
 * - Mind-wandering: DMN activity correlates with memory integration
 * - Internal rehearsal: thinking about something strengthens the neural path
 */

import crypto from 'crypto';
import type { DMNActivityPacket } from './dmn-broadcaster';
import type { SomaticState } from './sx1-types';
import { getLastSomaticState } from './sx1-feedback';
import { getLearningLoop } from '../learning/learning-loop';
import type { TrainingExample, BabelCoordinate } from '../learning/learning-types';
import { getArborizationRewardWiring } from '../learning/arborization-reward-wiring';

// =============================================================================
// PATCH 1: FAILURE TAXONOMY TYPES
// =============================================================================

/**
 * Explicit failure modes for routing.
 * Deterministic assignment:
 * - NO_MATCH: no basin returned / null winning basin
 * - LOW_CONF: basin returned but confidence < MIN_CONF
 * - CONFLICT: multiple basins within epsilon with competing scores
 * - TIMEOUT: routing exceeded budget
 */
export type FailureMode = 'NO_MATCH' | 'LOW_CONF' | 'CONFLICT' | 'TIMEOUT' | 'NO_CAPTURE';

/**
 * Candidate basin proposal emitted after failure clustering reaches threshold.
 * Status lifecycle: CANDIDATE → PROBATION → PROMOTED (or expired)
 */
export interface CandidateBasinProposal {
  centroid: BabelCoordinate;
  radius: number;
  confidence: number;
  evidenceCount: number;
  status: 'CANDIDATE' | 'PROBATION' | 'PROMOTED';
  clusterKey: string;  // For tracking/dedup
}

// =============================================================================
// PATCH 2: FAILURE CLUSTERING CONFIGURATION
// =============================================================================

const CLUSTER_CELL = 8;              // Quantization cell size in Babel units (0-255 space)
const BIRTH_THRESHOLD = 5;           // Failures in region before proposal
const CLUSTER_TTL_TICKS = 250;       // Expire stale clusters
const PROPOSAL_COOLDOWN_TICKS = 200; // Avoid spamming proposals for same region
const DEFAULT_RADIUS = 12;           // Initial capture radius for candidate basin
const MIN_CONF_FOR_LOWCONF = 0.55;   // Below this = LOW_CONF failure mode

// =============================================================================
// PATCH 2.5: CANDIDATE OVERLAY CONFIGURATION
// =============================================================================

const CANDIDATE_PROMOTION_HITS = 10;     // Min hits before promotion eligible
const CANDIDATE_PROMOTION_RATE = 0.6;    // Min success rate for promotion
const CANDIDATE_TTL_TICKS = 500;         // Expire candidates that don't perform
const PROBATION_RADIUS_SHRINK = 0.8;     // Shrink radius when entering probation
const MAX_ACTIVE_CANDIDATES = 20;        // Prevent unbounded growth

// =============================================================================
// INTRA-LEARNING CONFIGURATION
// =============================================================================

export interface IntraLearningConfig {
  // How often DMN thoughts route through manifold (not every thought)
  routingProbability: number;  // 0.1 = 10% of thoughts route
  
  // Minimum coherence to allow learning (prevent noise training)
  minCoherenceForLearning: number;  // 0.3
  
  // Maximum stress to allow learning (prevent damage under pressure)
  maxStressForLearning: number;  // 0.8
  
  // SX1 modulation: how much stress affects learning rate
  stressLearningDamping: number;  // 0.5 = 50% damping at max stress
  
  // SX1 modulation: how much coherence boosts learning
  coherenceLearningBoost: number;  // 0.3 = 30% boost at max coherence
  
  // Entropy threshold for internal routing (high entropy = don't route)
  maxEntropyForRouting: number;  // 0.9
}

const DEFAULT_CONFIG: IntraLearningConfig = {
  routingProbability: 0.15,  // 15% of DMN thoughts route
  minCoherenceForLearning: 0.3,
  maxStressForLearning: 0.8,
  stressLearningDamping: 0.5,
  coherenceLearningBoost: 0.3,
  maxEntropyForRouting: 0.85,
};

// =============================================================================
// INTRA-LEARNING STATE
// =============================================================================

interface IntraLearningState {
  thoughtsProcessed: number;
  thoughtsRouted: number;
  learningEventsGenerated: number;
  routingSuccesses: number;
  routingFailures: number;
  learningBlockedByStress: number;
  learningBlockedByCoherence: number;
  learningBlockedByEntropy: number;
  lastRoutedTick: number;
  avgRoutingConfidence: number;
  // PATCH 2: Clustering metrics
  candidateProposalsEmitted: number;
  activeClusters: number;
  // PATCH 2.5: Candidate overlay metrics
  candidateOverlayHits: number;
  candidateOverlayMisses: number;
  candidatesPromoted: number;
  candidatesExpired: number;
  activeCandidates: number;
}

let state: IntraLearningState = {
  thoughtsProcessed: 0,
  thoughtsRouted: 0,
  learningEventsGenerated: 0,
  routingSuccesses: 0,
  routingFailures: 0,
  learningBlockedByStress: 0,
  learningBlockedByCoherence: 0,
  learningBlockedByEntropy: 0,
  lastRoutedTick: 0,
  avgRoutingConfidence: 0,
  candidateProposalsEmitted: 0,
  activeClusters: 0,
  candidateOverlayHits: 0,
  candidateOverlayMisses: 0,
  candidatesPromoted: 0,
  candidatesExpired: 0,
  activeCandidates: 0,
};

let config = { ...DEFAULT_CONFIG };

// =============================================================================
// PATCH 2: FAILURE CLUSTERING STATE
// =============================================================================

type ClusterKey = string;

interface FailureCluster {
  centroid: BabelCoordinate;
  count: number;
  lastTick: number;
  lastProposedTick: number;
}

const failureClusters = new Map<ClusterKey, FailureCluster>();

// =============================================================================
// PATCH 2.5: CANDIDATE OVERLAY STATE
// =============================================================================

/**
 * Active candidate basin in the overlay.
 * Tracks hit/miss metrics for promotion decision.
 */
interface OverlayCandidate {
  id: string;
  centroid: BabelCoordinate;
  radius: number;
  status: 'CANDIDATE' | 'PROBATION' | 'PROMOTED';
  hits: number;
  misses: number;
  createdTick: number;
  lastHitTick: number;
  clusterKey: string;
}

/**
 * Result of candidate overlay routing.
 */
export interface CandidateOverlayResult {
  matched: boolean;
  candidateId: string | null;
  confidence: number;
  status: 'CANDIDATE' | 'PROBATION' | 'PROMOTED' | null;
  promoted?: boolean;  // True if this match triggered promotion
}

const candidateOverlay = new Map<string, OverlayCandidate>();

// =============================================================================
// ASSOCIATIVE TRAIL ENGINE — Track semantic connections between basins
// =============================================================================
// When the DMN says "Following associative trails...", this is what it follows.
// Edges are strengthened by co-activation (Hebbian: "neurons that fire together wire together")

/**
 * Weighted edge between two basin IDs.
 * Strength decays over time if not reinforced.
 */
interface AssociativeEdge {
  basinA: string;
  basinB: string;
  strength: number;     // 0-1, decays toward 0
  coActivations: number; // Count of co-activations
  lastActiveTick: number;
  createdTick: number;
}

/**
 * Configuration for associative trails
 */
const ASSOCIATION_CONFIG = {
  DECAY_RATE: 0.995,           // Per-tick decay multiplier
  MIN_STRENGTH: 0.01,          // Below this, edge is pruned
  MAX_STRENGTH: 1.0,           // Ceiling
  ACTIVATION_BOOST: 0.1,       // Strength added per co-activation
  TRAIL_MAX_DEPTH: 5,          // How far to follow trails
  TRAIL_MIN_STRENGTH: 0.1,     // Min edge strength to follow
};

// Keyed by sorted pair: "basinA:basinB" where basinA < basinB
const associativeGraph = new Map<string, AssociativeEdge>();

// Recent activation buffer for detecting co-activations
const recentActivations: { basinId: string; tick: number }[] = [];
const COACTIVATION_WINDOW_TICKS = 10;  // Basins activated within this window are co-activated

/**
 * Create canonical edge key (sorted to avoid A→B vs B→A duplicates)
 */
function edgeKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/**
 * Record basin activation and detect co-activations.
 * Returns array of co-activated basin IDs.
 */
export function recordBasinActivation(basinId: string, tick: number): string[] {
  // Find basins activated within the window
  const windowStart = tick - COACTIVATION_WINDOW_TICKS;
  const coActivated = recentActivations
    .filter(a => a.tick >= windowStart && a.basinId !== basinId)
    .map(a => a.basinId);
  
  // Strengthen edges to all co-activated basins
  for (const otherBasinId of coActivated) {
    strengthenAssociation(basinId, otherBasinId, tick);
  }
  
  // Add to recent activations
  recentActivations.push({ basinId, tick });
  
  // Prune old activations
  while (recentActivations.length > 0 && recentActivations[0].tick < windowStart) {
    recentActivations.shift();
  }
  
  return [...new Set(coActivated)];  // Deduplicated
}

/**
 * Strengthen association between two basins (Hebbian learning).
 */
export function strengthenAssociation(basinA: string, basinB: string, tick: number): void {
  const key = edgeKey(basinA, basinB);
  const existing = associativeGraph.get(key);
  
  if (existing) {
    existing.strength = Math.min(
      ASSOCIATION_CONFIG.MAX_STRENGTH,
      existing.strength + ASSOCIATION_CONFIG.ACTIVATION_BOOST
    );
    existing.coActivations++;
    existing.lastActiveTick = tick;
  } else {
    associativeGraph.set(key, {
      basinA: basinA < basinB ? basinA : basinB,
      basinB: basinA < basinB ? basinB : basinA,
      strength: ASSOCIATION_CONFIG.ACTIVATION_BOOST,
      coActivations: 1,
      lastActiveTick: tick,
      createdTick: tick,
    });
  }
}

/**
 * Apply decay to all edges. Called periodically (e.g., every 100 ticks).
 */
export function decayAssociations(tick: number): number {
  let pruned = 0;
  
  for (const [key, edge] of associativeGraph.entries()) {
    // Time-based decay
    const ticksSinceActive = tick - edge.lastActiveTick;
    const decay = Math.pow(ASSOCIATION_CONFIG.DECAY_RATE, ticksSinceActive);
    edge.strength *= decay;
    
    // Prune weak edges
    if (edge.strength < ASSOCIATION_CONFIG.MIN_STRENGTH) {
      associativeGraph.delete(key);
      pruned++;
    }
  }
  
  return pruned;
}

/**
 * Get basins associated with a given basin, sorted by strength.
 */
export function getAssociatedBasins(basinId: string): { basinId: string; strength: number }[] {
  const associated: { basinId: string; strength: number }[] = [];
  
  for (const edge of associativeGraph.values()) {
    if (edge.basinA === basinId) {
      associated.push({ basinId: edge.basinB, strength: edge.strength });
    } else if (edge.basinB === basinId) {
      associated.push({ basinId: edge.basinA, strength: edge.strength });
    }
  }
  
  // Sort by strength descending
  return associated.sort((a, b) => b.strength - a.strength);
}

/**
 * Follow associative trails from a starting basin.
 * Returns path of basin IDs visited, following strongest edges.
 */
export function followAssociativeTrail(
  startBasinId: string,
  maxDepth: number = ASSOCIATION_CONFIG.TRAIL_MAX_DEPTH
): string[] {
  const trail: string[] = [startBasinId];
  const visited = new Set<string>([startBasinId]);
  
  let current = startBasinId;
  
  for (let depth = 0; depth < maxDepth; depth++) {
    const associations = getAssociatedBasins(current);
    
    // Find strongest unvisited association
    const next = associations.find(
      a => !visited.has(a.basinId) && a.strength >= ASSOCIATION_CONFIG.TRAIL_MIN_STRENGTH
    );
    
    if (!next) break;
    
    trail.push(next.basinId);
    visited.add(next.basinId);
    current = next.basinId;
  }
  
  return trail;
}

/**
 * Get associative trail engine statistics.
 */
export function getAssociativeTrailStats(): {
  totalEdges: number;
  strongEdges: number;
  avgStrength: number;
  recentActivations: number;
} {
  let totalStrength = 0;
  let strongEdges = 0;
  
  for (const edge of associativeGraph.values()) {
    totalStrength += edge.strength;
    if (edge.strength >= 0.3) strongEdges++;
  }
  
  return {
    totalEdges: associativeGraph.size,
    strongEdges,
    avgStrength: associativeGraph.size > 0 ? totalStrength / associativeGraph.size : 0,
    recentActivations: recentActivations.length,
  };
}

/**
 * Get all edges (for visualization/debugging).
 */
export function getAssociativeEdges(): AssociativeEdge[] {
  return Array.from(associativeGraph.values());
}

// =============================================================================
// END ASSOCIATIVE TRAIL ENGINE
// =============================================================================

/**
 * Euclidean distance in Babel space.
 */
function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 128) - (b.w ?? 128);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Register a candidate basin proposal in the overlay.
 * Called when proposeCandidateFromFailure() emits a proposal.
 */
export function registerCandidateInOverlay(
  proposal: CandidateBasinProposal,
  tick: number
): string {
  // Check capacity
  if (candidateOverlay.size >= MAX_ACTIVE_CANDIDATES) {
    // Evict oldest low-performing candidate
    evictWeakestCandidate();
  }
  
  const id = `cand_${proposal.clusterKey}_${tick}`;
  
  // Check if this cluster already has a candidate
  for (const [existingId, c] of candidateOverlay.entries()) {
    if (c.clusterKey === proposal.clusterKey) {
      // Update existing candidate instead of creating new
      c.centroid = proposal.centroid;
      c.radius = proposal.radius;
      console.log(`[OVERLAY] Updated existing candidate ${existingId} at cluster ${proposal.clusterKey}`);
      return existingId;
    }
  }
  
  const candidate: OverlayCandidate = {
    id,
    centroid: { ...proposal.centroid },
    radius: proposal.radius,
    status: 'CANDIDATE',
    hits: 0,
    misses: 0,
    createdTick: tick,
    lastHitTick: tick,
    clusterKey: proposal.clusterKey,
  };
  
  candidateOverlay.set(id, candidate);
  state.activeCandidates = candidateOverlay.size;
  
  console.log(
    `[OVERLAY] Registered candidate ${id} at ` +
    `(${proposal.centroid.u.toFixed(0)}, ${proposal.centroid.v.toFixed(0)}, ${(proposal.centroid.w ?? 128).toFixed(0)}) ` +
    `radius=${proposal.radius}`
  );
  
  return id;
}

/**
 * Evict the weakest performing candidate to make room.
 */
function evictWeakestCandidate(): void {
  let weakest: { id: string; score: number } | null = null;
  
  for (const [id, c] of candidateOverlay.entries()) {
    // Score = hit rate * hits (prioritize both accuracy and volume)
    const total = c.hits + c.misses;
    const rate = total > 0 ? c.hits / total : 0;
    const score = rate * c.hits;
    
    if (!weakest || score < weakest.score) {
      weakest = { id, score };
    }
  }
  
  if (weakest) {
    candidateOverlay.delete(weakest.id);
    state.candidatesExpired++;
    console.log(`[OVERLAY] Evicted weak candidate ${weakest.id} (score=${weakest.score.toFixed(2)})`);
  }
}

/**
 * Expire stale candidates that haven't been hit recently.
 */
function maybeExpireCandidates(currentTick: number): void {
  for (const [id, c] of candidateOverlay.entries()) {
    if (currentTick - c.lastHitTick > CANDIDATE_TTL_TICKS) {
      candidateOverlay.delete(id);
      state.candidatesExpired++;
      console.log(`[OVERLAY] Expired stale candidate ${id} (no hits for ${CANDIDATE_TTL_TICKS} ticks)`);
    }
  }
  state.activeCandidates = candidateOverlay.size;
}

/**
 * PATCH 2.5 CORE: Try to route through the candidate overlay.
 * 
 * Called when real routing fails (NO_MATCH).
 * Returns a match if the coordinate falls within any candidate's radius.
 * Updates hit/miss metrics and may trigger promotion.
 */
export function tryCandidateOverlayRouting(
  tick: number,
  coord: BabelCoordinate
): CandidateOverlayResult {
  maybeExpireCandidates(tick);
  
  // Find best matching candidate (closest within radius)
  let bestMatch: { candidate: OverlayCandidate; distance: number } | null = null;
  
  for (const candidate of candidateOverlay.values()) {
    if (candidate.status === 'PROMOTED') continue;  // Skip already promoted
    
    const dist = babelDistance(coord, candidate.centroid);
    
    if (dist <= candidate.radius) {
      if (!bestMatch || dist < bestMatch.distance) {
        bestMatch = { candidate, distance: dist };
      }
    }
  }
  
  if (!bestMatch) {
    // No candidate matched - record miss for all nearby candidates
    for (const candidate of candidateOverlay.values()) {
      const dist = babelDistance(coord, candidate.centroid);
      // Record miss if within 2x radius (could have captured but didn't quite)
      if (dist <= candidate.radius * 2) {
        candidate.misses++;
      }
    }
    state.candidateOverlayMisses++;
    return { matched: false, candidateId: null, confidence: 0, status: null };
  }
  
  // We have a match!
  const candidate = bestMatch.candidate;
  candidate.hits++;
  candidate.lastHitTick = tick;
  state.candidateOverlayHits++;
  
  // Calculate match confidence based on distance
  const confidence = 1 - (bestMatch.distance / candidate.radius);
  
  // Check for promotion
  let promoted = false;
  const total = candidate.hits + candidate.misses;
  const hitRate = candidate.hits / total;
  
  if (
    candidate.status === 'CANDIDATE' &&
    candidate.hits >= CANDIDATE_PROMOTION_HITS / 2 &&
    hitRate >= CANDIDATE_PROMOTION_RATE
  ) {
    // Transition to PROBATION
    candidate.status = 'PROBATION';
    candidate.radius *= PROBATION_RADIUS_SHRINK;  // Tighten radius
    console.log(
      `[OVERLAY] Candidate ${candidate.id} → PROBATION ` +
      `(hits=${candidate.hits}, rate=${(hitRate * 100).toFixed(0)}%)`
    );
  } else if (
    candidate.status === 'PROBATION' &&
    candidate.hits >= CANDIDATE_PROMOTION_HITS &&
    hitRate >= CANDIDATE_PROMOTION_RATE
  ) {
    // Ready for promotion!
    candidate.status = 'PROMOTED';
    promoted = true;
    state.candidatesPromoted++;
    console.log(
      `[OVERLAY] 🎉 Candidate ${candidate.id} → PROMOTED! ` +
      `(hits=${candidate.hits}, rate=${(hitRate * 100).toFixed(0)}%, ` +
      `centroid=(${candidate.centroid.u.toFixed(0)}, ${candidate.centroid.v.toFixed(0)}, ${(candidate.centroid.w ?? 128).toFixed(0)}))`
    );
  }
  
  return {
    matched: true,
    candidateId: candidate.id,
    confidence,
    status: candidate.status,
    promoted,
  };
}

/**
 * Get all promoted candidates ready for basin creation.
 * These have proven their worth and can be converted to real basins.
 */
export function getPromotedCandidates(): OverlayCandidate[] {
  return Array.from(candidateOverlay.values())
    .filter(c => c.status === 'PROMOTED');
}

/**
 * Remove a promoted candidate after it's been converted to a real basin.
 */
export function acknowledgePromotion(candidateId: string): void {
  candidateOverlay.delete(candidateId);
  state.activeCandidates = candidateOverlay.size;
}

/**
 * Quantize a coordinate to a grid cell for deterministic clustering.
 */
function quantize(n: number, cell: number): number {
  return Math.round(n / cell) * cell;
}

/**
 * Generate a deterministic cluster key from Babel coordinates.
 */
function clusterKeyFromCoord(c: BabelCoordinate): ClusterKey {
  const qu = quantize(c.u, CLUSTER_CELL);
  const qv = quantize(c.v, CLUSTER_CELL);
  const qw = quantize(c.w ?? 128, CLUSTER_CELL);
  return `${qu}:${qv}:${qw}`;
}

/**
 * Incremental mean update for centroid.
 */
function updateCentroid(prev: BabelCoordinate, next: BabelCoordinate, count: number): BabelCoordinate {
  const k = 1 / count;
  return {
    u: prev.u + (next.u - prev.u) * k,
    v: prev.v + (next.v - prev.v) * k,
    w: (prev.w ?? 128) + ((next.w ?? 128) - (prev.w ?? 128)) * k,
  };
}

/**
 * Smooth confidence curve based on evidence count.
 * Asymptotes toward 1 as evidence grows.
 */
function clusterConfidence(evidenceCount: number): number {
  const k = 0.35;
  return 1 - Math.exp(-k * Math.max(0, evidenceCount - (BIRTH_THRESHOLD - 1)));
}

/**
 * Expire stale clusters that haven't received failures recently.
 */
function maybeExpireClusters(currentTick: number): void {
  for (const [key, c] of failureClusters.entries()) {
    if (currentTick - c.lastTick > CLUSTER_TTL_TICKS) {
      failureClusters.delete(key);
    }
  }
  state.activeClusters = failureClusters.size;
}

/**
 * PATCH 2 CORE: Propose a candidate basin from accumulated failures.
 * 
 * Returns a CandidateBasinProposal when:
 * - Failures in region >= BIRTH_THRESHOLD
 * - Cooldown since last proposal has elapsed
 * 
 * Otherwise returns null (cluster exists but not ready for proposal).
 */
export function proposeCandidateFromFailure(
  tick: number,
  coord: BabelCoordinate
): CandidateBasinProposal | null {
  maybeExpireClusters(tick);

  const key = clusterKeyFromCoord(coord);
  const existing = failureClusters.get(key);

  if (!existing) {
    // First failure in this region
    failureClusters.set(key, {
      centroid: { u: coord.u, v: coord.v, w: coord.w ?? 128 },
      count: 1,
      lastTick: tick,
      lastProposedTick: -Infinity,
    });
    state.activeClusters = failureClusters.size;
    return null;
  }

  // Accumulate failure
  existing.count += 1;
  existing.centroid = updateCentroid(existing.centroid, coord, existing.count);
  existing.lastTick = tick;

  // Check if eligible for proposal
  const eligible =
    existing.count >= BIRTH_THRESHOLD &&
    (tick - existing.lastProposedTick) >= PROPOSAL_COOLDOWN_TICKS;

  if (!eligible) return null;

  // Emit proposal
  existing.lastProposedTick = tick;
  state.candidateProposalsEmitted++;

  console.log(
    `[INTRA-LEARN/CLUSTER] Proposing candidate basin at ` +
    `(${existing.centroid.u.toFixed(0)}, ${existing.centroid.v.toFixed(0)}, ${(existing.centroid.w ?? 128).toFixed(0)}) ` +
    `with ${existing.count} failures, confidence ${(clusterConfidence(existing.count) * 100).toFixed(1)}%`
  );

  return {
    centroid: { ...existing.centroid },
    radius: DEFAULT_RADIUS,
    confidence: clusterConfidence(existing.count),
    evidenceCount: existing.count,
    status: 'CANDIDATE',
    clusterKey: key,
  };
}

// =============================================================================
// CONTENT HASH FOR REPLAY DETERMINISM
// =============================================================================

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Stable hash for replay verification.
 * Same (tick, thought, coord) → same hash.
 */
function stableThoughtHash(tick: number, thought: string, coord: BabelCoordinate): string {
  const canon = JSON.stringify({
    tick,
    thought,
    coord: { u: coord.u, v: coord.v, w: coord.w ?? 128 }
  });
  return sha256(canon);
}

// =============================================================================
// TYPES (PATCH 1 EXTENDED)
// =============================================================================

export interface InternalRoutingResult {
  success: boolean;
  confidence: number;
  winningBasin: string | null;
  queryCoords: BabelCoordinate;
  routingMode: 'INTERNAL_THOUGHT';
  coActivations: string[];  // Basin IDs that co-activated
  crystallizedOutput?: string;
  // PATCH 1: Failure taxonomy
  failureMode?: FailureMode;
  // PATCH 2.5: Candidate overlay result
  overlayResult?: CandidateOverlayResult;
}

export interface IntraLearningEvent {
  tick: number;
  dmnActivityType: string;
  thought: string;
  routingResult: InternalRoutingResult;
  trainingExample: TrainingExample;
  modulatedLearningRate: number;
  somaticSnapshot: {
    stress: number;
    coherence: number;
    entropy: number;
  } | null;
  // PATCH 1: New fields
  candidateBasinProposal?: CandidateBasinProposal;
  coActivations: string[];
  contentHash: string;  // For replay determinism
  // PATCH 2.5: Overlay routing
  overlayMatch?: {
    candidateId: string;
    confidence: number;
    status: 'CANDIDATE' | 'PROBATION' | 'PROMOTED';
    wasPromoted: boolean;
  };
  // PATCH 3 placeholder (not yet implemented)
  wormReceiptId?: string;
}

// =============================================================================
// CORE BRIDGE FUNCTIONS
// =============================================================================

/**
 * Process a DMN thought for potential internal learning.
 * 
 * This is the main entry point. Called from organism heartbeat
 * after DMN activity is generated.
 * 
 * @returns Learning event if generated, null if blocked/skipped
 */
export async function processThoughtForLearning(
  dmnPacket: DMNActivityPacket,
  somaticState?: SomaticState | null
): Promise<IntraLearningEvent | null> {
  state.thoughtsProcessed++;
  
  const somatic = somaticState ?? getLastSomaticState();
  
  // Gate 1: Probabilistic routing (not every thought)
  if (Math.random() > config.routingProbability) {
    return null;  // Skip this thought (normal)
  }
  
  // Gate 2: SX1 proprioceptive gating
  const gateResult = proprioceptiveGate(somatic);
  if (!gateResult.allowed) {
    trackBlockedLearning(gateResult.reason);
    return null;
  }
  
  // Gate 3: Skip certain activity types that shouldn't learn
  if (dmnPacket.activityType === 'MONITORING' || dmnPacket.activityType === 'PRUNING') {
    return null;  // Monitoring/pruning don't generate learning
  }
  
  state.thoughtsRouted++;
  
  // Route the thought through the manifold
  const routingResult = await routeThoughtThroughManifold(dmnPacket);
  
  // ARBORIZATION REWARD: DMN Resonance Channel
  // When DMN thoughts activate basins that branches discovered, reward those branches
  try {
    const rewardWiring = getArborizationRewardWiring();
    const activatedBasins: string[] = [];
    
    // Add winning basin if present
    if (routingResult.winningBasin) {
      activatedBasins.push(routingResult.winningBasin);
    }
    
    // Add co-activated basins
    if (routingResult.coActivations && routingResult.coActivations.length > 0) {
      activatedBasins.push(...routingResult.coActivations);
    }
    
    if (activatedBasins.length > 0) {
      // Use routing confidence as coherence proxy
      rewardWiring.onDMNBroadcast(activatedBasins, routingResult.confidence);
    }
  } catch (e) {
    // Reward wiring failure is non-fatal
  }
  
  // Create learning event based on routing success
  const learningEvent = createLearningEvent(dmnPacket, routingResult, somatic);
  
  if (learningEvent) {
    state.learningEventsGenerated++;
    
    // Add to learning loop's example buffer
    const learningLoop = getLearningLoop();
    learningLoop.addTrainingExample(learningEvent.trainingExample);
    
    const proposalStatus = learningEvent.candidateBasinProposal 
      ? ` → CANDIDATE_PROPOSAL` 
      : '';
    
    console.log(
      `[INTRA-LEARN] DMN→Learning: "${dmnPacket.thought.substring(0, 30)}..." ` +
      `→ conf=${(routingResult.confidence * 100).toFixed(0)}% ` +
      `→ ${routingResult.success ? 'REINFORCE' : routingResult.failureMode ?? 'FAIL'}` +
      proposalStatus
    );
  }
  
  return learningEvent;
}

/**
 * Proprioceptive gate: SX1 decides if learning should occur.
 */
function proprioceptiveGate(somatic: SomaticState | null): { allowed: boolean; reason: string } {
  if (!somatic) {
    return { allowed: true, reason: 'NO_SOMATIC_STATE' };
  }
  
  // Block learning under high stress (protect the organism)
  if (somatic.stress > config.maxStressForLearning) {
    return { allowed: false, reason: 'STRESS' };
  }
  
  // Block learning with low coherence (signal too noisy)
  if (somatic.coherence < config.minCoherenceForLearning) {
    return { allowed: false, reason: 'COHERENCE' };
  }
  
  // Block learning with high entropy (no clear signal)
  if (somatic.entropy > config.maxEntropyForRouting) {
    return { allowed: false, reason: 'ENTROPY' };
  }
  
  return { allowed: true, reason: 'ALLOWED' };
}

/**
 * Route DMN thought through the semantic manifold.
 * Uses lightweight query processing without full crystallization.
 * 
 * PATCH 1: Now assigns failureMode for taxonomy.
 * PATCH 2.5: Falls back to candidate overlay on NO_MATCH.
 */
async function routeThoughtThroughManifold(
  dmnPacket: DMNActivityPacket
): Promise<InternalRoutingResult> {
  try {
    // Convert DMN focus coordinates (0-1) to Babel coordinates (0-255)
    const queryCoords: BabelCoordinate = {
      u: Math.round(dmnPacket.focusCoordinates.u * 255),
      v: Math.round(dmnPacket.focusCoordinates.v * 255),
      w: Math.round(dmnPacket.focusCoordinates.w * 255),
    };
    
    // Import tower grid dynamically to avoid circular deps
    const { getGlobalGrid } = await import('../organism/cube/semantic-tower-grid');
    const grid = getGlobalGrid();
    
    if (!grid) {
      // No grid - try overlay routing
      const overlayResult = tryCandidateOverlayRouting(dmnPacket.tick, queryCoords);
      
      if (overlayResult.matched) {
        // Candidate overlay success counts as provisional success
        state.routingSuccesses++;
        return {
          success: true,
          confidence: overlayResult.confidence,
          winningBasin: null,  // No real basin, but overlay matched
          queryCoords,
          routingMode: 'INTERNAL_THOUGHT',
          coActivations: [],
          overlayResult,
        };
      }
      
      state.routingFailures++;
      return {
        success: false,
        confidence: 0,
        winningBasin: null,
        queryCoords,
        routingMode: 'INTERNAL_THOUGHT',
        coActivations: [],
        failureMode: 'NO_MATCH',
        overlayResult,
      };
    }
    
    // Use the grid's processQuery for full routing
    // Pass isDMN: true for relaxed entitlement thresholds (TAU_SIM=0.35, TAU_MARGIN=0.02)
    // DMN queries are exploratory — weak multi-basin activations are valid associative signals
    const result = await grid.processQuery(generateInternalQueryText(dmnPacket), { isDMN: true });
    
    // PATCH 1: Determine failure mode
    let failureMode: FailureMode | undefined;
    const hasWinner = result.winningTower && result.winningTower !== 'PHATIC_REFLEX';
    const confidence = result.confidence ?? 0;
    
    if (!hasWinner) {
      failureMode = 'NO_MATCH';
    } else if (confidence < MIN_CONF_FOR_LOWCONF) {
      failureMode = 'LOW_CONF';
    }
    // CONFLICT and TIMEOUT would require additional info from grid
    
    // PATCH 2.5: On NO_MATCH, try candidate overlay routing
    let overlayResult: CandidateOverlayResult | undefined;
    if (failureMode === 'NO_MATCH') {
      overlayResult = tryCandidateOverlayRouting(dmnPacket.tick, queryCoords);
      
      if (overlayResult.matched) {
        // Candidate overlay captured this failure!
        // Count as success (provisional) since a candidate is learning from it
        state.routingSuccesses++;
        state.lastRoutedTick = dmnPacket.tick;
        
        return {
          success: true,  // Overlay success = provisional success
          confidence: overlayResult.confidence,
          winningBasin: null,  // No real basin
          queryCoords,
          routingMode: 'INTERNAL_THOUGHT',
          coActivations: [],
          crystallizedOutput: result.crystallizedOutput ?? undefined,
          failureMode: undefined,  // Clear failure mode - overlay handled it
          overlayResult,
        };
      }
    }
    
    // ── PHASE 0.75 CHROMATIN: 384D unfolding for DMN thoughts ──────────
    // When DMN confidence is low and top-K scores are tight, attempt
    // euchromatin unfolding. The grid's internal unfold handles tower-level
    // competition; this catches cases where the grid didn't trigger but the
    // overall result confidence is ambiguous.
    if (confidence > 0 && confidence < 0.65 && result.l5Evidence?.topKScores) {
      try {
        const { unfoldAndReroute } = require('../organism/manifold/chromatin-unfold');
        const topK = (result.l5Evidence.topKScores as any[]).slice(0, 5).map((t: any) => ({
          basinId: t.towerId || 'unknown',
          label: t.towerId || 'unknown',
          probability: t.alignment ?? t.score ?? 0,
        }));
        if (topK.length >= 2) {
          const thoughtText = generateInternalQueryText(dmnPacket);
          await unfoldAndReroute({ queryText: thoughtText, topK });
        }
      } catch { /* non-fatal */ }
    }

    // PATCH 1: Require actual orbital capture for success
    const capturedByBasin = result.orbitalEvidence?.capturedBy != null;
    if (!capturedByBasin && !failureMode) {
      failureMode = 'NO_CAPTURE';  // New failure mode for orbits that don't land
    }
    const isSuccess = !failureMode && confidence > 0.5 && capturedByBasin;
    
    // Record basin activation and get co-activations
    // PATCH 1: Use capturedBy for basin activation instead of winningTower
    const capturedBasinId = result.orbitalEvidence?.capturedBy;
    let coActivatedBasins: string[] = [];
    if (isSuccess && capturedBasinId) {
      // Record this activation and get co-activated basins
      coActivatedBasins = recordBasinActivation(capturedBasinId, dmnPacket.tick);
      
      // Log activation (even if no co-activations yet)
      const trailStats = getAssociativeTrailStats();
      console.log(
        `[ASSOCIATIVE] Activated ${capturedBasinId.slice(0, 25)}... ` +
        `(edges=${trailStats.totalEdges}, recent=${trailStats.recentActivations})`
      );
      
      if (coActivatedBasins.length > 0) {
        console.log(
          `[ASSOCIATIVE] Co-activated with: ` +
          coActivatedBasins.slice(0, 3).join(', ') +
          (coActivatedBasins.length > 3 ? `... (+${coActivatedBasins.length - 3} more)` : '')
        );
      }
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // POLLINATION WIRING: Feed DMN activations into pollination engine
    // Uses the shared recordQueryActivations() helper which includes
    // spatial fallback for when tower→basin mapping is empty.
    // The associative trail engine (above) and pollination engine use
    // separate data structures — no double-counting risk.
    // Reference: reflective-routes.ts lines 743-792 (V3NSE Socratic path)
    // ═══════════════════════════════════════════════════════════════════════
    try {
      const { recordQueryActivations } = await import('../organism/basin/activation-wiring');
      const activation = await recordQueryActivations(result, undefined, dmnPacket.thought);
      if (activation.activatedCount > 0) {
        console.log(
          `[DMN-LEARN] Thought activated ${activation.activatedCount} basins: ` +
          `${activation.activatedBasinIds.slice(0, 3).join(', ')}${activation.activatedCount > 3 ? '...' : ''}`
        );
      }
      if (activation.pollinationEvent) {
        console.log(
          `[DMN-POLLINATE] New L${activation.pollinationEvent.hierarchyLevel} basin: ` +
          `${activation.pollinationEvent.childId} from DMN thought "${dmnPacket.thought.substring(0, 30)}..."`
        );
      }
    } catch (pollinationErr) {
      // Non-fatal: pollination wiring failure should never block DMN
    }
    
    if (isSuccess) {
      state.routingSuccesses++;
    } else {
      state.routingFailures++;
    }
    
    // Update running average
    state.avgRoutingConfidence = 
      (state.avgRoutingConfidence * (state.thoughtsRouted - 1) + confidence) / 
      state.thoughtsRouted;
    
    state.lastRoutedTick = dmnPacket.tick;

    // TRAJECTORY RECORDING: Q -> A -> B self-referential loop
    // Record forward pass result (A = capturedBy) and let the recorder
    // execute the return pass (feed A's vec16d back through scoring to find B).
    if (capturedBasinId && isSuccess) {
      try {
        const { recordTrajectory } = require('../processing/trajectory-recorder');
        const { getLastEmbeddingVector } = require('../organism/manifold/jl-procrustes');
        const queryVec16d = getLastEmbeddingVector();

        recordTrajectory({
          tick: dmnPacket.tick,
          source: 'DMN' as const,
          queryText: dmnPacket.thought.substring(0, 500),
          queryVector16d: queryVec16d ? Array.from(queryVec16d) : undefined,
          winnerBasinId: capturedBasinId,
          winnerScore: confidence,
          activatedBasinIds: coActivatedBasins.slice(0, 5),
          coherence: confidence,
          queryBabelU: queryCoords.u,
          queryBabelV: queryCoords.v,
        }).catch(() => { /* trajectory recording is non-fatal */ });
      } catch { /* trajectory recorder not loaded */ }
    }
    
    return {
      success: isSuccess,
      confidence,
      winningBasin: result.orbitalEvidence?.capturedBy ?? null,
      queryCoords,
      routingMode: 'INTERNAL_THOUGHT',
      coActivations: coActivatedBasins,
      crystallizedOutput: result.crystallizedOutput ?? undefined,
      failureMode,
      overlayResult,
    };
  } catch (err) {
    console.error('[INTRA-LEARN] Routing failed:', err);
    return {
      success: false,
      confidence: 0,
      winningBasin: null,
      queryCoords: { u: 128, v: 128, w: 128 },
      routingMode: 'INTERNAL_THOUGHT',
      coActivations: [],
      failureMode: 'TIMEOUT',  // Treat errors as timeout
    };
  }
}

/**
 * Generate query text from DMN thought for routing.
 */
function generateInternalQueryText(dmnPacket: DMNActivityPacket): string {
  // Use the thought itself, but strip metadata patterns
  let text = dmnPacket.thought;
  
  // Remove common DMN prefixes/suffixes
  text = text.replace(/\.\.\./g, '');
  text = text.replace(/\?$/g, '');
  text = text.trim();
  
  // If too short, use dominant topic
  if (text.length < 5 && dmnPacket.dominantTopic) {
    text = dmnPacket.dominantTopic;
  }
  
  return text || 'internal thought';
}

/**
 * Create a learning event from routing result.
 * 
 * PATCH 1+2: Now includes failure taxonomy and candidate proposals.
 * PATCH 2.5: Registers proposals in overlay and tracks overlay matches.
 */
function createLearningEvent(
  dmnPacket: DMNActivityPacket,
  routingResult: InternalRoutingResult,
  somatic: SomaticState | null
): IntraLearningEvent | null {
  // Calculate SX1-modulated learning rate
  const baseLearningRate = 0.01;
  let modulatedRate = baseLearningRate;
  
  if (somatic) {
    // Dampen by stress
    const stressDamping = 1 - (somatic.stress * config.stressLearningDamping);
    modulatedRate *= stressDamping;
    
    // Boost by coherence
    const coherenceBoost = 1 + (somatic.coherence * config.coherenceLearningBoost);
    modulatedRate *= coherenceBoost;
  }
  
  const targetBasinId = routingResult.winningBasin;
  
  // PATCH 2: Propose candidate basin on NO_MATCH failures (when overlay also missed)
  let candidateProposal: CandidateBasinProposal | undefined;
  const overlayHandled = routingResult.overlayResult?.matched;
  
  if (!targetBasinId && routingResult.failureMode === 'NO_MATCH' && !overlayHandled) {
    const proposal = proposeCandidateFromFailure(dmnPacket.tick, routingResult.queryCoords);
    if (proposal) {
      candidateProposal = proposal;
      // PATCH 2.5: Register the proposal in the overlay immediately
      registerCandidateInOverlay(proposal, dmnPacket.tick);
    }
  }
  // Note: Don't propose on LOW_CONF - that region has coverage, just weak
  
  // Create training example
  const trainingExample: TrainingExample = {
    articleId: `dmn_${dmnPacket.tick}_${Date.now()}`,
    articleTitle: dmnPacket.thought.substring(0, 50),
    keywords: extractKeywords(dmnPacket.thought),
    queryVector: routingResult.queryCoords,
    categories: [dmnPacket.activityType],
    primaryCategory: dmnPacket.activityType,
    targetBasinId: targetBasinId,
    targetCoordinate: routingResult.queryCoords,
    targetConfidence: routingResult.confidence,
    extractedAt: Date.now(),
    riverBatchId: `intra_${dmnPacket.tick}`,
  };
  
  // PATCH 1: Content hash for replay determinism
  const contentHash = stableThoughtHash(
    dmnPacket.tick, 
    dmnPacket.thought, 
    routingResult.queryCoords
  );
  
  // PATCH 2.5: Build overlay match info
  let overlayMatch: IntraLearningEvent['overlayMatch'];
  if (routingResult.overlayResult?.matched && routingResult.overlayResult.candidateId) {
    overlayMatch = {
      candidateId: routingResult.overlayResult.candidateId,
      confidence: routingResult.overlayResult.confidence,
      status: routingResult.overlayResult.status!,
      wasPromoted: routingResult.overlayResult.promoted ?? false,
    };
  }
  
  return {
    tick: dmnPacket.tick,
    dmnActivityType: dmnPacket.activityType,
    thought: dmnPacket.thought,
    routingResult,
    trainingExample,
    modulatedLearningRate: modulatedRate,
    somaticSnapshot: somatic ? {
      stress: somatic.stress,
      coherence: somatic.coherence,
      entropy: somatic.entropy,
    } : null,
    // PATCH 1+2: New fields
    candidateBasinProposal: candidateProposal,
    coActivations: routingResult.coActivations,
    contentHash,
    // PATCH 2.5: Overlay match
    overlayMatch,
  };
}

/**
 * Extract keywords from thought text.
 */
function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3);
  
  // Simple uniqueness
  return [...new Set(words)].slice(0, 5);
}

/**
 * Track blocked learning events for telemetry.
 */
function trackBlockedLearning(reason: string): void {
  switch (reason) {
    case 'STRESS':
      state.learningBlockedByStress++;
      break;
    case 'COHERENCE':
      state.learningBlockedByCoherence++;
      break;
    case 'ENTROPY':
      state.learningBlockedByEntropy++;
      break;
  }
}

// =============================================================================
// TELEMETRY & CONFIGURATION
// =============================================================================

export function getIntraLearningState(): IntraLearningState & { associativeTrails: ReturnType<typeof getAssociativeTrailStats> } {
  return { 
    ...state,
    associativeTrails: getAssociativeTrailStats(),
  };
}

export function getIntraLearningConfig(): IntraLearningConfig {
  return { ...config };
}

export function setIntraLearningConfig(newConfig: Partial<IntraLearningConfig>): void {
  config = { ...config, ...newConfig };
}

export function resetIntraLearningState(): void {
  state = {
    thoughtsProcessed: 0,
    thoughtsRouted: 0,
    learningEventsGenerated: 0,
    routingSuccesses: 0,
    routingFailures: 0,
    learningBlockedByStress: 0,
    learningBlockedByCoherence: 0,
    learningBlockedByEntropy: 0,
    lastRoutedTick: 0,
    avgRoutingConfidence: 0,
    candidateProposalsEmitted: 0,
    activeClusters: 0,
    candidateOverlayHits: 0,
    candidateOverlayMisses: 0,
    candidatesPromoted: 0,
    candidatesExpired: 0,
    activeCandidates: 0,
  };
  // Also clear the overlay
  candidateOverlay.clear();
}

/**
 * Get failure cluster state for debugging/monitoring.
 */
export function getFailureClusterState(): {
  activeClusters: number;
  clusters: Array<{
    key: string;
    centroid: BabelCoordinate;
    count: number;
    lastTick: number;
  }>;
} {
  const clusters = Array.from(failureClusters.entries()).map(([key, c]) => ({
    key,
    centroid: c.centroid,
    count: c.count,
    lastTick: c.lastTick,
  }));
  
  return {
    activeClusters: failureClusters.size,
    clusters,
  };
}

/**
 * Clear failure clusters (for testing or reset).
 */
export function clearFailureClusters(): void {
  failureClusters.clear();
  state.activeClusters = 0;
}

/**
 * Get candidate overlay state for monitoring.
 */
export function getCandidateOverlayState(): {
  activeCandidates: number;
  overlayHits: number;
  overlayMisses: number;
  overlayHitRate: number;
  candidatesPromoted: number;
  candidatesExpired: number;
  candidates: Array<{
    id: string;
    centroid: BabelCoordinate;
    radius: number;
    status: 'CANDIDATE' | 'PROBATION' | 'PROMOTED';
    hits: number;
    misses: number;
    hitRate: number;
    createdTick: number;
    lastHitTick: number;
  }>;
} {
  const candidates = Array.from(candidateOverlay.values()).map(c => {
    const total = c.hits + c.misses;
    return {
      id: c.id,
      centroid: c.centroid,
      radius: c.radius,
      status: c.status,
      hits: c.hits,
      misses: c.misses,
      hitRate: total > 0 ? c.hits / total : 0,
      createdTick: c.createdTick,
      lastHitTick: c.lastHitTick,
    };
  });
  
  const totalAttempts = state.candidateOverlayHits + state.candidateOverlayMisses;
  
  return {
    activeCandidates: candidateOverlay.size,
    overlayHits: state.candidateOverlayHits,
    overlayMisses: state.candidateOverlayMisses,
    overlayHitRate: totalAttempts > 0 ? state.candidateOverlayHits / totalAttempts : 0,
    candidatesPromoted: state.candidatesPromoted,
    candidatesExpired: state.candidatesExpired,
    candidates,
  };
}
