/**
 * HEBBIAN CONVERGENCE LEARNING
 * 
 * When recursive dialogue converges to a stable address:
 * - Genes that fired strongly get credit/blame based on CRITIC score
 * - Gene embeddings drift toward successful query patterns
 * - Gene embeddings drift away from failed query patterns
 * 
 * STAGE 1 IMPLEMENTATION (Conservative):
 * - AUGMENTS existing updateGeneEmbeddingsFromCritic() (does not replace)
 * - FINAL-STATE only (no trajectory credit yet)
 * - GATED: only fires when converged=true, CRITIC≥0.75, passes≥2
 * - LEARNING RATE: 0.0001 (conservative)
 */

import { GENE_EMBEDDINGS } from '../chromosome/gene-embeddings';
import * as fs from 'fs';
import * as path from 'path';

// ============================================
// CONFIGURATION (CONSERVATIVE STAGE 1)
// ============================================

export const HEBBIAN_CONFIG = {
  // Gate conditions - ALL must be true to learn
  minPassesToLearn: 2,
  minCriticToLearn: 0.75,
  requireConvergence: true,
  
  // Learning rate (CONSERVATIVE - 10x smaller than proposal)
  baseLearningRate: 0.0001,  // NOT 0.001
  
  // Safety limits
  maxEmbeddingNorm: 1.5,
  maxDriftPerUpdate: 0.01,
  
  // Baseline momentum for running averages
  baselineMomentum: 0.95,
  
  // Minimum activation to consider a gene "responsible"
  minActivationThreshold: 0.01,
};

export const HEALTH_THRESHOLDS = {
  minCoordinateSpread: 0.3,  // Flag if u or v range < 0.3
  maxGeneNorm: 2.0,          // Flag if any gene > 2.0
  maxAvgDrift: 0.05,         // Flag if avg drift > 0.05
};

// ============================================
// HEBBIAN STATE (persistent)
// ============================================

export interface HebbianState {
  baselineScore: number;
  baselineConvergence: number;
  totalUpdates: number;
  addressHistory: Map<string, {
    count: number;
    avgScore: number;
    avgPasses: number;
  }>;
}

let hebbianState: HebbianState = {
  baselineScore: 0.5,
  baselineConvergence: 3.0,
  totalUpdates: 0,
  addressHistory: new Map()
};

// ============================================
// LOGGING & INSTRUMENTATION
// ============================================

export interface HebbianLog {
  timestamp: number;
  query: string;
  finalAddress: string;
  passCount: number;
  criticScore: number;
  converged: boolean;
  
  // Pre-update state
  geneNormsBefore: { min: number; max: number; avg: number };
  coordinateSpreadBefore: { uMin: number; uMax: number; vMin: number; vMax: number };
  
  // Post-update state
  geneNormsAfter: { min: number; max: number; avg: number };
  
  // Drift metrics
  maxGeneDrift: number;
  avgGeneDrift: number;
  genesModified: number;
  
  // Learning signal
  reward: number;
  
  // Health check
  healthy: boolean;
  healthIssues: string[];
}

const hebbianLogs: HebbianLog[] = [];
const MAX_LOGS = 500;

export function getHebbianLogs(): HebbianLog[] {
  return [...hebbianLogs];
}

// ============================================
// CORE LEARNING FUNCTION
// ============================================

export interface ConvergenceLearningInput {
  query: string;
  queryEmbedding: Float32Array;
  geneActivations: Float32Array;  // 46 values
  finalCriticScore: number;
  converged: boolean;
  passCount: number;
  finalAddress: string;
  coordinateHistory: Array<{ u: number; v: number }>;
}

export interface LearningResult {
  updated: boolean;
  gated: boolean;
  gateReason?: string;
  reward: number;
  genesModified: number;
  addressStrength: number;
  healthy: boolean;
  healthIssues: string[];
  log?: HebbianLog;
  message: string;
}

export function applyConvergenceLearning(input: ConvergenceLearningInput): LearningResult {
  const {
    query,
    queryEmbedding,
    geneActivations,
    finalCriticScore,
    converged,
    passCount,
    finalAddress,
    coordinateHistory
  } = input;
  
  // ============================================
  // 1. CHECK GATE CONDITIONS
  // ============================================
  
  if (HEBBIAN_CONFIG.requireConvergence && !converged) {
    return {
      updated: false,
      gated: true,
      gateReason: 'Did not converge',
      reward: 0,
      genesModified: 0,
      addressStrength: 0,
      healthy: true,
      healthIssues: [],
      message: 'Gated: dialogue did not converge'
    };
  }
  
  if (finalCriticScore < HEBBIAN_CONFIG.minCriticToLearn) {
    return {
      updated: false,
      gated: true,
      gateReason: `CRITIC ${finalCriticScore.toFixed(3)} < ${HEBBIAN_CONFIG.minCriticToLearn}`,
      reward: 0,
      genesModified: 0,
      addressStrength: 0,
      healthy: true,
      healthIssues: [],
      message: `Gated: CRITIC score ${finalCriticScore.toFixed(3)} below threshold`
    };
  }
  
  if (passCount < HEBBIAN_CONFIG.minPassesToLearn) {
    return {
      updated: false,
      gated: true,
      gateReason: `Passes ${passCount} < ${HEBBIAN_CONFIG.minPassesToLearn}`,
      reward: 0,
      genesModified: 0,
      addressStrength: 0,
      healthy: true,
      healthIssues: [],
      message: `Gated: only ${passCount} passes (need ${HEBBIAN_CONFIG.minPassesToLearn})`
    };
  }
  
  // ============================================
  // 2. CAPTURE PRE-UPDATE STATE
  // ============================================
  
  const normsBefore = computeGeneNormStats();
  const spreadBefore = computeCoordinateSpread(coordinateHistory);
  
  // Save gene embeddings before update for drift calculation
  const embeddingsBefore: Float32Array[] = [];
  for (let i = 0; i < 46; i++) {
    const emb = GENE_EMBEDDINGS[i];
    if (emb) {
      embeddingsBefore[i] = new Float32Array(emb);
    }
  }
  
  // ============================================
  // 3. COMPUTE REWARD SIGNAL
  // ============================================
  
  let reward = finalCriticScore - hebbianState.baselineScore;
  
  // Bonus for fast convergence
  const convergenceSpeed = hebbianState.baselineConvergence - passCount;
  if (convergenceSpeed > 0) {
    reward += 0.1 * convergenceSpeed;
  }
  
  // ============================================
  // 4. COMPUTE GENE RESPONSIBILITIES
  // ============================================
  
  const responsibilities = new Float32Array(46);
  let totalResponsibility = 0;
  
  for (let i = 0; i < 46; i++) {
    const activation = Math.abs(geneActivations[i]);
    if (activation > HEBBIAN_CONFIG.minActivationThreshold) {
      responsibilities[i] = activation;
      totalResponsibility += activation;
    }
  }
  
  if (totalResponsibility === 0) {
    return {
      updated: false,
      gated: true,
      gateReason: 'No significant gene activations',
      reward,
      genesModified: 0,
      addressStrength: 0,
      healthy: true,
      healthIssues: [],
      message: 'Gated: no genes fired significantly'
    };
  }
  
  // Normalize
  for (let i = 0; i < 46; i++) {
    responsibilities[i] /= totalResponsibility;
  }
  
  // ============================================
  // 5. APPLY HEBBIAN UPDATE
  // ============================================
  
  let genesModified = 0;
  const embeddingDim = GENE_EMBEDDINGS[0]?.length || 64;
  
  for (let i = 0; i < 46; i++) {
    const responsibility = responsibilities[i];
    if (responsibility < 0.001) continue;
    
    const geneEmb = GENE_EMBEDDINGS[i];
    if (!geneEmb) continue;
    
    const stepSize = HEBBIAN_CONFIG.baseLearningRate * reward * responsibility;
    
    // Limit step size
    const clampedStep = Math.max(-HEBBIAN_CONFIG.maxDriftPerUpdate, 
                                  Math.min(HEBBIAN_CONFIG.maxDriftPerUpdate, stepSize));
    
    // Apply update
    for (let d = 0; d < embeddingDim; d++) {
      geneEmb[d] += clampedStep * queryEmbedding[d];
    }
    
    // Normalize to prevent blow-up
    let normSq = 0;
    for (let d = 0; d < embeddingDim; d++) {
      normSq += geneEmb[d] * geneEmb[d];
    }
    const norm = Math.sqrt(normSq);
    
    if (norm > HEBBIAN_CONFIG.maxEmbeddingNorm) {
      const scale = HEBBIAN_CONFIG.maxEmbeddingNorm / norm;
      for (let d = 0; d < embeddingDim; d++) {
        geneEmb[d] *= scale;
      }
    }
    
    genesModified++;
  }
  
  // ============================================
  // 6. COMPUTE POST-UPDATE METRICS
  // ============================================
  
  const normsAfter = computeGeneNormStats();
  
  // Calculate drift
  let maxDrift = 0;
  let totalDrift = 0;
  let driftCount = 0;
  
  for (let i = 0; i < 46; i++) {
    const before = embeddingsBefore[i];
    const after = GENE_EMBEDDINGS[i];
    if (!before || !after) continue;
    
    let drift = 0;
    for (let d = 0; d < before.length; d++) {
      drift += (after[d] - before[d]) ** 2;
    }
    drift = Math.sqrt(drift);
    
    maxDrift = Math.max(maxDrift, drift);
    totalDrift += drift;
    driftCount++;
  }
  
  const avgDrift = driftCount > 0 ? totalDrift / driftCount : 0;
  
  // ============================================
  // 7. HEALTH CHECK
  // ============================================
  
  const healthIssues: string[] = [];
  
  const uRange = spreadBefore.uMax - spreadBefore.uMin;
  const vRange = spreadBefore.vMax - spreadBefore.vMin;
  
  if (uRange < HEALTH_THRESHOLDS.minCoordinateSpread) {
    healthIssues.push(`u range collapsed: ${uRange.toFixed(3)} < ${HEALTH_THRESHOLDS.minCoordinateSpread}`);
  }
  if (vRange < HEALTH_THRESHOLDS.minCoordinateSpread) {
    healthIssues.push(`v range collapsed: ${vRange.toFixed(3)} < ${HEALTH_THRESHOLDS.minCoordinateSpread}`);
  }
  if (normsAfter.max > HEALTH_THRESHOLDS.maxGeneNorm) {
    healthIssues.push(`Gene norm explosion: ${normsAfter.max.toFixed(3)} > ${HEALTH_THRESHOLDS.maxGeneNorm}`);
  }
  if (avgDrift > HEALTH_THRESHOLDS.maxAvgDrift) {
    healthIssues.push(`Avg drift too high: ${avgDrift.toFixed(5)} > ${HEALTH_THRESHOLDS.maxAvgDrift}`);
  }
  
  const healthy = healthIssues.length === 0;
  
  // ============================================
  // 8. UPDATE ADDRESS HISTORY
  // ============================================
  
  let addressEntry = hebbianState.addressHistory.get(finalAddress);
  if (!addressEntry) {
    addressEntry = { count: 0, avgScore: 0, avgPasses: 0 };
  }
  
  const addrMomentum = 0.8;
  addressEntry.count += 1;
  addressEntry.avgScore = addrMomentum * addressEntry.avgScore + (1 - addrMomentum) * finalCriticScore;
  addressEntry.avgPasses = addrMomentum * addressEntry.avgPasses + (1 - addrMomentum) * passCount;
  
  hebbianState.addressHistory.set(finalAddress, addressEntry);
  
  // ============================================
  // 9. UPDATE GLOBAL BASELINES
  // ============================================
  
  hebbianState.baselineScore = HEBBIAN_CONFIG.baselineMomentum * hebbianState.baselineScore +
                               (1 - HEBBIAN_CONFIG.baselineMomentum) * finalCriticScore;
  
  hebbianState.baselineConvergence = HEBBIAN_CONFIG.baselineMomentum * hebbianState.baselineConvergence +
                                     (1 - HEBBIAN_CONFIG.baselineMomentum) * passCount;
  
  hebbianState.totalUpdates += 1;
  
  // ============================================
  // 10. CREATE LOG ENTRY
  // ============================================
  
  const log: HebbianLog = {
    timestamp: Date.now(),
    query: query.substring(0, 100),
    finalAddress,
    passCount,
    criticScore: finalCriticScore,
    converged,
    geneNormsBefore: normsBefore,
    coordinateSpreadBefore: spreadBefore,
    geneNormsAfter: normsAfter,
    maxGeneDrift: maxDrift,
    avgGeneDrift: avgDrift,
    genesModified,
    reward,
    healthy,
    healthIssues
  };
  
  hebbianLogs.push(log);
  if (hebbianLogs.length > MAX_LOGS) {
    hebbianLogs.shift();
  }
  
  // Log to console
  console.log(`[HEBBIAN] Updated ${genesModified} genes | reward=${reward.toFixed(4)} | drift=${avgDrift.toFixed(5)} | ` +
              `addr=${finalAddress} (seen ${addressEntry.count}x) | ${healthy ? 'HEALTHY' : 'UNHEALTHY: ' + healthIssues.join(', ')}`);
  
  // ============================================
  // 11. PERSIST STATE
  // ============================================
  
  saveHebbianState();
  
  return {
    updated: true,
    gated: false,
    reward,
    genesModified,
    addressStrength: addressEntry.count,
    healthy,
    healthIssues,
    log,
    message: `Updated ${genesModified} genes with reward ${reward.toFixed(4)}. Address ${finalAddress} seen ${addressEntry.count} times.`
  };
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function computeGeneNormStats(): { min: number; max: number; avg: number } {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let count = 0;
  
  for (let i = 0; i < 46; i++) {
    const emb = GENE_EMBEDDINGS[i];
    if (!emb) continue;
    
    let normSq = 0;
    for (let d = 0; d < emb.length; d++) {
      normSq += emb[d] * emb[d];
    }
    const norm = Math.sqrt(normSq);
    
    min = Math.min(min, norm);
    max = Math.max(max, norm);
    sum += norm;
    count++;
  }
  
  return {
    min: count > 0 ? min : 0,
    max: count > 0 ? max : 0,
    avg: count > 0 ? sum / count : 0
  };
}

function computeCoordinateSpread(coords: Array<{ u: number; v: number }>): { uMin: number; uMax: number; vMin: number; vMax: number } {
  if (coords.length === 0) {
    return { uMin: 0, uMax: 0, vMin: 0, vMax: 0 };
  }
  
  let uMin = Infinity, uMax = -Infinity;
  let vMin = Infinity, vMax = -Infinity;
  
  for (const c of coords) {
    uMin = Math.min(uMin, c.u);
    uMax = Math.max(uMax, c.u);
    vMin = Math.min(vMin, c.v);
    vMax = Math.max(vMax, c.v);
  }
  
  return { uMin, uMax, vMin, vMax };
}

// ============================================
// STATE PERSISTENCE
// ============================================

const HEBBIAN_STATE_PATH = 'data/decoder/hebbian_state.json';

export function saveHebbianState(): void {
  try {
    const dir = path.dirname(HEBBIAN_STATE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    const data = {
      baselineScore: hebbianState.baselineScore,
      baselineConvergence: hebbianState.baselineConvergence,
      totalUpdates: hebbianState.totalUpdates,
      addressHistory: Object.fromEntries(hebbianState.addressHistory)
    };
    
    fs.writeFileSync(HEBBIAN_STATE_PATH, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('[HEBBIAN] Failed to save state:', e);
  }
}

export function loadHebbianState(): void {
  try {
    if (fs.existsSync(HEBBIAN_STATE_PATH)) {
      const data = JSON.parse(fs.readFileSync(HEBBIAN_STATE_PATH, 'utf8'));
      hebbianState.baselineScore = data.baselineScore ?? 0.5;
      hebbianState.baselineConvergence = data.baselineConvergence ?? 3.0;
      hebbianState.totalUpdates = data.totalUpdates ?? 0;
      hebbianState.addressHistory = new Map(Object.entries(data.addressHistory ?? {}));
      console.log(`[HEBBIAN] Loaded state: ${hebbianState.totalUpdates} updates, ${hebbianState.addressHistory.size} addresses`);
    }
  } catch (e) {
    console.error('[HEBBIAN] Failed to load state:', e);
  }
}

export function getHebbianState(): HebbianState {
  return {
    ...hebbianState,
    addressHistory: new Map(hebbianState.addressHistory)
  };
}

export function getHebbianStatus(): object {
  const norms = computeGeneNormStats();
  return {
    config: HEBBIAN_CONFIG,
    healthThresholds: HEALTH_THRESHOLDS,
    state: {
      baselineScore: hebbianState.baselineScore,
      baselineConvergence: hebbianState.baselineConvergence,
      totalUpdates: hebbianState.totalUpdates,
      knownAddresses: hebbianState.addressHistory.size
    },
    geneNorms: norms,
    recentLogs: hebbianLogs.slice(-10)
  };
}

/**
 * Get the Hebbian weight for a given basin ID.
 * Returns a value between 0 and 1 based on visit history and average score.
 * Used by the Probability Field Engine to bias routing toward well-trodden paths.
 */
export function getHebbianWeight(basinId: string): number {
  // ═══════════════════════════════════════════════════════════════════════
  // P0-C FIX: Read from corridorWeights (which are actually being updated)
  // instead of addressHistory (which is empty for basin IDs)
  // ═══════════════════════════════════════════════════════════════════════
  
  // DELIMITER-SAFE: Corridor keys are "basinA|basinB" format (sorted alphabetically)
  // Must match exactly at start or end of key to avoid substring collisions
  // e.g. "basin_12" must NOT match "basin_123|basin_456"
  const DELIMITER = '|';
  
  let totalWeight = 0;
  let connectionCount = 0;
  
  for (const [key, entry] of corridorWeights) {
    // Split key and check exact match on either side
    const parts = key.split(DELIMITER);
    if (parts.length === 2 && (parts[0] === basinId || parts[1] === basinId)) {
      // Apply decay to get current effective weight
      const elapsed = corridorCurrentTick - entry.lastReinforced;
      const decayedWeight = Math.max(
        CORRIDOR_BOUNDS.MIN_WEIGHT,
        entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed)
      );
      totalWeight += decayedWeight;
      connectionCount++;
    }
  }
  
  if (connectionCount === 0) {
    // No corridor connections for this basin — return neutral weight
    return 0.1;
  }
  
  // Average weight of all corridors this basin participates in
  const avgWeight = totalWeight / connectionCount;
  return Math.max(0.01, Math.min(1, avgWeight));
}


// ============================================
// BASIN CORRIDOR WEIGHTS
// 
// Basin-to-basin Hebbian connections for Socratic learning.
// When dialogues reach SYNTHESIS, corridors between convergence
// basins are strengthened. These weights affect routing probability
// so that basins that "agreed" during synthesis are more likely
// to route to each other in future dialogues.
//
// EXPONENTIAL DECAY: Corridors decay over time unless reinforced.
// w(t) = w₀ × exp(-λ × (t - t_deposit))
// This creates real topology — frequently-used corridors stay deep,
// rarely-used corridors shallow but never fully disappear.
// ============================================

/**
 * Corridor entry with weight and timestamp for exponential decay
 */
interface CorridorEntry {
  weight: number;           // Base weight (before decay applied)
  lastReinforced: number;   // Tick timestamp when last reinforced
}

/**
 * Corridor weights: Map<"basinA|basinB", CorridorEntry>
 * Key is normalized so basinA < basinB alphabetically
 */
const corridorWeights = new Map<string, CorridorEntry>();

/** OOM guard: corridor map cap. Evict weakest (lowest decayed weight) entries. */
const CORRIDOR_MAX = 10_000;
const CORRIDOR_PRUNE_TO = 7_500;

function pruneCorridorsIfNeeded(): void {
  if (corridorWeights.size <= CORRIDOR_MAX) return;
  const now = corridorCurrentTick;
  const scored: [string, number][] = [];
  for (const [key, entry] of corridorWeights) {
    const age = Math.max(0, now - entry.lastReinforced);
    const decayed = entry.weight * Math.exp(-0.001 * age);
    scored.push([key, decayed]);
  }
  scored.sort((a, b) => a[1] - b[1]);
  const toRemove = scored.length - CORRIDOR_PRUNE_TO;
  for (let i = 0; i < toRemove; i++) {
    corridorWeights.delete(scored[i][0]);
  }
  console.log(`[HEBBIAN] OOM guard: pruned corridors from ${scored.length} to ${corridorWeights.size}`);
}

/**
 * Current tick for decay calculations (updated externally)
 */
let corridorCurrentTick = 0;

/**
 * Corridor weight constants
 */
const CORRIDOR_BOUNDS = {
  MIN_WEIGHT: 0.01,         // Corridors never fully disappear
  MAX_WEIGHT: 1,
  DECAY_LAMBDA: 0.001,      // Exponential decay rate per tick
};

/**
 * Set the current tick for decay calculations.
 * Call this from heartbeat or before any corridor operations.
 */
export function setCorridorTick(tick: number): void {
  corridorCurrentTick = tick;
}

/**
 * Get current tick for decay calculations.
 */
export function getCorridorTick(): number {
  return corridorCurrentTick;
}

/**
 * Get the normalized corridor key for two basins.
 * Ensures consistent key regardless of argument order.
 */
function getCorridorKey(basinA: string, basinB: string): string {
  return basinA < basinB ? `${basinA}|${basinB}` : `${basinB}|${basinA}`;
}

/**
 * Update the Hebbian weight between two basins.
 * Called by SocraticCorrector when dialogue reaches SYNTHESIS/ANAMNESIS.
 * 
 * Reinforcement adds to the current (decayed) weight AND resets the timestamp.
 * This means frequently-reinforced corridors accumulate weight faster than they decay.
 * 
 * @param basinA - First basin ID
 * @param basinB - Second basin ID
 * @param delta - Weight change (positive for reinforcement, negative for weakening)
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 */
export function updateCorridorWeight(basinA: string, basinB: string, delta: number, tick?: number): void {
  const key = getCorridorKey(basinA, basinB);
  const currentTick = tick ?? corridorCurrentTick;
  const entry = corridorWeights.get(key);
  
  // Get current decayed weight
  let currentWeight = 0;
  if (entry) {
    const elapsed = currentTick - entry.lastReinforced;
    currentWeight = entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed);
    currentWeight = Math.max(CORRIDOR_BOUNDS.MIN_WEIGHT, currentWeight);
  }
  
  // Apply delta to decayed weight
  const updated = Math.max(
    CORRIDOR_BOUNDS.MIN_WEIGHT,
    Math.min(CORRIDOR_BOUNDS.MAX_WEIGHT, currentWeight + delta)
  );
  
  // Store with new timestamp (resets decay clock)
  corridorWeights.set(key, {
    weight: updated,
    lastReinforced: currentTick,
  });
  pruneCorridorsIfNeeded();
  
  console.log(
    `[HEBBIAN/CORRIDOR] ${basinA} ↔ ${basinB}: ${currentWeight.toFixed(4)} → ${updated.toFixed(4)} (Δ${delta >= 0 ? '+' : ''}${delta.toFixed(4)}) @tick=${currentTick}`
  );
}

/**
 * Get the Hebbian corridor weight between two basins.
 * Used by routing to bias toward basins with strong corridors.
 * 
 * Applies exponential decay: w(t) = w₀ × exp(-λ × elapsed)
 * Weight never drops below MIN_WEIGHT — corridors persist in dormancy.
 * 
 * @param basinA - First basin ID
 * @param basinB - Second basin ID
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 * @returns Weight between MIN_WEIGHT and 1 (0 if no corridor exists)
 */
export function getCorridorWeight(basinA: string, basinB: string, tick?: number): number {
  const key = getCorridorKey(basinA, basinB);
  const entry = corridorWeights.get(key);
  
  if (!entry) return 0;
  
  const currentTick = tick ?? corridorCurrentTick;
  const elapsed = currentTick - entry.lastReinforced;
  const decayed = entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed);
  
  return Math.max(CORRIDOR_BOUNDS.MIN_WEIGHT, decayed);
}

/**
 * Get all corridor weights for a specific basin.
 * Returns all basins that have corridors to the given basin.
 * Applies exponential decay to all weights.
 * 
 * @param basinId - Basin ID to get corridors for
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 */
export function getCorridorsForBasin(basinId: string, tick?: number): Array<{ targetBasin: string; weight: number }> {
  const corridors: Array<{ targetBasin: string; weight: number }> = [];
  const currentTick = tick ?? corridorCurrentTick;
  
  for (const [key, entry] of corridorWeights) {
    const [a, b] = key.split('|');
    if (a === basinId || b === basinId) {
      const elapsed = currentTick - entry.lastReinforced;
      const decayedWeight = Math.max(
        CORRIDOR_BOUNDS.MIN_WEIGHT,
        entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed)
      );
      corridors.push({
        targetBasin: a === basinId ? b : a,
        weight: decayedWeight,
      });
    }
  }
  
  return corridors.sort((x, y) => y.weight - x.weight);
}

/**
 * Get corridor statistics for diagnostics.
 * All weights are decayed to current tick before reporting.
 * 
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 */
export function getCorridorStats(tick?: number): {
  totalCorridors: number;
  avgWeight: number;
  maxWeight: number;
  minWeight: number;
  weightVariance: number;
  strongestCorridor: { basins: [string, string]; weight: number; lastReinforced: number } | null;
  topCorridors: Array<{ basins: [string, string]; weight: number; lastReinforced: number }>;
  currentTick: number;
} {
  const currentTick = tick ?? corridorCurrentTick;
  
  if (corridorWeights.size === 0) {
    return {
      totalCorridors: 0,
      avgWeight: 0,
      maxWeight: 0,
      minWeight: 0,
      weightVariance: 0,
      strongestCorridor: null,
      topCorridors: [],
      currentTick,
    };
  }
  
  let sum = 0;
  let maxWeight = 0;
  let minWeight = Infinity;
  let strongest: { basins: [string, string]; weight: number; lastReinforced: number } | null = null;
  
  const all: Array<{ basins: [string, string]; weight: number; lastReinforced: number }> = [];
  const weights: number[] = [];
  
  for (const [key, entry] of corridorWeights) {
    const elapsed = currentTick - entry.lastReinforced;
    const decayedWeight = Math.max(
      CORRIDOR_BOUNDS.MIN_WEIGHT,
      entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed)
    );
    
    sum += decayedWeight;
    weights.push(decayedWeight);
    const [a, b] = key.split('|');
    all.push({ basins: [a, b], weight: decayedWeight, lastReinforced: entry.lastReinforced });
    
    if (decayedWeight > maxWeight) {
      maxWeight = decayedWeight;
      strongest = { basins: [a, b], weight: decayedWeight, lastReinforced: entry.lastReinforced };
    }
    if (decayedWeight < minWeight) {
      minWeight = decayedWeight;
    }
  }
  
  const avgWeight = sum / corridorWeights.size;
  
  // Calculate variance to show differentiation
  const variance = weights.reduce((acc, w) => acc + Math.pow(w - avgWeight, 2), 0) / weights.length;
  
  all.sort((x, y) => y.weight - x.weight);
  
  return {
    totalCorridors: corridorWeights.size,
    avgWeight,
    maxWeight,
    minWeight: minWeight === Infinity ? 0 : minWeight,
    weightVariance: variance,
    strongestCorridor: strongest,
    topCorridors: all.slice(0, 10),
    currentTick,
  };
}

/**
 * Clean up very stale corridor entries.
 * 
 * With exponential decay-on-read, corridors never fully disappear (MIN_WEIGHT = 0.01).
 * This function removes entries that have been dormant for a very long time
 * to prevent unbounded map growth. Call periodically (e.g., daily).
 * 
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 * @param staleThreshold - Ticks after which a near-minimum weight corridor is removed (default: 10000)
 */
export function cleanupStaleCorridors(tick?: number, staleThreshold: number = 10000): number {
  const currentTick = tick ?? corridorCurrentTick;
  let removed = 0;
  
  for (const [key, entry] of corridorWeights) {
    const elapsed = currentTick - entry.lastReinforced;
    const decayedWeight = entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed);
    
    // Remove if at minimum weight AND not reinforced for a very long time
    if (decayedWeight <= CORRIDOR_BOUNDS.MIN_WEIGHT * 1.1 && elapsed > staleThreshold) {
      corridorWeights.delete(key);
      removed++;
    }
  }
  
  if (removed > 0) {
    console.log(`[HEBBIAN/CORRIDOR] Cleaned up ${removed} stale corridors`);
  }
  
  return removed;
}

/**
 * Get total weight across all corridors (sum of decayed weights).
 * Used by CHR9 expression to anneal learning rate as manifold fills.
 * 
 * @param tick - Optional tick timestamp (defaults to corridorCurrentTick)
 * @returns Total weight (sum of all decayed corridor weights)
 */
export function getTotalCorridorWeight(tick?: number): number {
  const currentTick = tick ?? corridorCurrentTick;
  let total = 0;
  
  for (const [key, entry] of corridorWeights) {
    const elapsed = currentTick - entry.lastReinforced;
    const decayedWeight = Math.max(
      CORRIDOR_BOUNDS.MIN_WEIGHT,
      entry.weight * Math.exp(-CORRIDOR_BOUNDS.DECAY_LAMBDA * elapsed)
    );
    total += decayedWeight;
  }
  
  return total;
}

/**
 * @deprecated Use cleanupStaleCorridors() instead. Decay is now applied on read.
 */
export function decayCorridorWeights(): void {
  // No-op - decay is now exponential and applied on read
  console.warn('[HEBBIAN/CORRIDOR] decayCorridorWeights() is deprecated. Decay is now exponential and applied on read.');
}

/**
 * Save corridor weights to disk.
 * Saves the full CorridorEntry (weight + lastReinforced) for each corridor.
 */
export function saveCorridorWeights(): void {
  try {
    const dir = path.dirname(HEBBIAN_STATE_PATH);
    const corridorPath = path.join(dir, 'corridor_weights.json');
    
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    // Convert Map<string, CorridorEntry> to serializable format
    const entries: Record<string, CorridorEntry> = {};
    for (const [key, entry] of corridorWeights) {
      entries[key] = entry;
    }
    
    const data = {
      entries,
      currentTick: corridorCurrentTick,
      savedAt: new Date().toISOString(),
      version: 2,  // Version 2 = exponential decay with timestamps
    };
    
    fs.writeFileSync(corridorPath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('[HEBBIAN/CORRIDOR] Failed to save weights:', e);
  }
}

/**
 * Load corridor weights from disk.
 * Handles both v1 (simple numbers) and v2 (CorridorEntry with timestamps) formats.
 */
export function loadCorridorWeights(): void {
  try {
    const dir = path.dirname(HEBBIAN_STATE_PATH);
    const corridorPath = path.join(dir, 'corridor_weights.json');
    
    if (fs.existsSync(corridorPath)) {
      const data = JSON.parse(fs.readFileSync(corridorPath, 'utf8'));
      corridorWeights.clear();
      
      // Check version
      if (data.version === 2 && data.entries) {
        // New format: entries with weight + lastReinforced
        for (const [key, entry] of Object.entries(data.entries)) {
          const e = entry as CorridorEntry;
          if (typeof e.weight === 'number' && e.weight > 0) {
            corridorWeights.set(key, {
              weight: e.weight,
              lastReinforced: e.lastReinforced ?? 0,
            });
          }
        }
        if (data.currentTick) {
          corridorCurrentTick = data.currentTick;
        }
        console.log(`[HEBBIAN/CORRIDOR] Loaded ${corridorWeights.size} corridor weights (v2, tick=${corridorCurrentTick})`);
      } else if (data.weights) {
        // Old format: just weight numbers - migrate to new format
        const migrationTick = corridorCurrentTick || 0;
        for (const [key, weight] of Object.entries(data.weights)) {
          if (typeof weight === 'number' && weight > 0) {
            corridorWeights.set(key, {
              weight: weight,
              lastReinforced: migrationTick,  // Assume just reinforced
            });
          }
        }
        console.log(`[HEBBIAN/CORRIDOR] Migrated ${corridorWeights.size} corridor weights from v1 to v2`);
        // Save in new format
        saveCorridorWeights();
      }
    }
  } catch (e) {
    console.error('[HEBBIAN/CORRIDOR] Failed to load weights:', e);
  }
}


// Load state on module init
loadHebbianState();
loadCorridorWeights();


// ============================================
// DB EXPORT/IMPORT (for developmental_state table)
// ============================================

/**
 * Export corridor weights as a plain object for DB persistence.
 */
export function exportCorridorWeightsForDB(): Record<string, { weight: number; lastReinforced: number }> {
  const result: Record<string, { weight: number; lastReinforced: number }> = {};
  for (const [key, entry] of corridorWeights) {
    if (entry.weight > 0) {
      result[key] = { weight: entry.weight, lastReinforced: entry.lastReinforced };
    }
  }
  return result;
}

/**
 * Import corridor weights from DB restoration (used during boot).
 * Replaces current corridor weights with DB state.
 */
export function importCorridorWeightsFromDB(weights: Record<string, { weight: number; lastReinforced: number }>): void {
  corridorWeights.clear();
  for (const [key, entry] of Object.entries(weights)) {
    if (typeof entry.weight === 'number' && entry.weight > 0) {
      corridorWeights.set(key, {
        weight: entry.weight,
        lastReinforced: entry.lastReinforced ?? 0,
      });
    }
  }
  console.log(`[HEBBIAN/CORRIDOR] Imported ${corridorWeights.size} corridor weights from DB`);
}

/**
 * Export Hebbian baseline state as a plain object for DB persistence.
 */
export function exportHebbianStateForDB(): {
  baselineScore: number;
  baselineConvergence: number;
  totalUpdates: number;
  addressHistory: Record<string, number>;
} {
  const addressHistoryObj: Record<string, number> = {};
  for (const [key, entry] of hebbianState.addressHistory) {
    addressHistoryObj[key] = entry.count;
  }
  return {
    baselineScore: hebbianState.baselineScore,
    baselineConvergence: hebbianState.baselineConvergence,
    totalUpdates: hebbianState.totalUpdates,
    addressHistory: addressHistoryObj,
  };
}

/**
 * Import Hebbian baseline state from DB restoration (used during boot).
 */
export function importHebbianStateFromDB(state: {
  baselineScore: number;
  baselineConvergence: number;
  totalUpdates: number;
  addressHistory: Record<string, number>;
}): void {
  hebbianState.baselineScore = state.baselineScore ?? 0.5;
  hebbianState.baselineConvergence = state.baselineConvergence ?? 3.0;
  hebbianState.totalUpdates = state.totalUpdates ?? 0;
  
  if (state.addressHistory) {
    hebbianState.addressHistory = new Map();
    for (const [key, count] of Object.entries(state.addressHistory)) {
      hebbianState.addressHistory.set(key, {
        count: typeof count === 'number' ? count : 0,
        avgScore: 0.5,
        avgPasses: 2,
      });
    }
  }
  console.log(`[HEBBIAN] Imported baseline state from DB (${hebbianState.totalUpdates} updates, ${hebbianState.addressHistory.size} addresses)`);
}


// ═══════════════════════════════════════════════════════════════════════
// P1: CONTRASTIVE HEBBIAN UPDATE
// 
// Injects variance by updating winner + top-K competitors differently:
// - Winner gets positive delta proportional to its advantage over mean
// - Losers get negative delta proportional to their score vs mean
// - Only updates corridors along the ACTIVE PATH (winner + top-K)
// - This concentrates plasticity and increases stddev faster
// ═══════════════════════════════════════════════════════════════════════

/**
 * Apply contrastive Hebbian updates to create weight differentiation.
 * Only updates corridors for winner + top-K to concentrate plasticity.
 * 
 * @param basinScores Map of basinId -> proximity score
 * @param selectedBasinId The winning basin
 * @param learningRate How fast to update (default 0.001)
 * @param topK How many competitors to include (default 5)
 */
export function applyContrastiveUpdate(
  basinScores: Map<string, number>,
  selectedBasinId: string,
  learningRate: number = 0.001,
  topK: number = 5
): { updatedBasins: number; updatedCorridors: number } {
  const DELIMITER = '|';
  const scores = Array.from(basinScores.values());
  
  if (scores.length === 0) {
    return { updatedBasins: 0, updatedCorridors: 0 };
  }
  
  const meanScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const winnerScore = basinScores.get(selectedBasinId) ?? meanScore;
  
  // Sort basins by score descending, take top-K competitors
  const sortedBasins = Array.from(basinScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK);
  
  // Build active path: winner + top-K competitors
  const activePath = new Set(sortedBasins.map(([id]) => id));
  activePath.add(selectedBasinId);
  
  let updatedCorridors = 0;
  const now = corridorCurrentTick || Date.now();
  
  for (const basinId of activePath) {
    const score = basinScores.get(basinId) ?? meanScore;
    const isWinner = basinId === selectedBasinId;
    
    // Contrastive delta:
    // - Winner: push UP proportional to advantage over mean
    // - Losers: push DOWN proportional to how close they were to mean (more selective pressure)
    const delta = isWinner
      ? learningRate * Math.max(winnerScore - meanScore, 0.01)
      : -learningRate * Math.max(score - meanScore, 0) * 0.1;
    
    // Update all corridors involving this basin (delimiter-safe)
    for (const [key, entry] of corridorWeights) {
      const parts = key.split(DELIMITER);
      if (parts.length === 2 && (parts[0] === basinId || parts[1] === basinId)) {
        const updated = Math.max(0.01, Math.min(1, entry.weight + delta));
        corridorWeights.set(key, { weight: updated, lastReinforced: now });
        updatedCorridors++;
      }
    }
  }
  
  // Auto-save periodically (every ~100 updates)
  if (updatedCorridors > 0 && Math.random() < 0.01) {
    saveCorridorWeights();
  }
  
  console.log(`[HEBBIAN/CONTRASTIVE] Updated ${activePath.size} basins, ${updatedCorridors} corridors, winner=${selectedBasinId.slice(0, 20)}`);
  
  return { updatedBasins: activePath.size, updatedCorridors };
}