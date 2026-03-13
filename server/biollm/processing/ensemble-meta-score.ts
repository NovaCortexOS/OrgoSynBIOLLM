/**
 * Ensemble Meta Score Computation - V4 C4 Implementation
 * 
 * Computes a meta-cognitive score for each basin based on:
 * 1. Historical performance (depth, activation count)
 * 2. Stability and convergence quality
 * 3. Ensemble voting from multiple scoring dimensions
 * 4. Self-coherence alignment
 * 
 * This score is used by the Reflector voice (meta-dominant routing)
 * to bias basin selection toward basins with strong meta-cognitive signals.
 * 
 * V4 Audit Requirement (C4): Compute metaBasinScore before probability field selection
 */

import type { NeuralBasin } from '../organism/basin/neural-basin';
import { recordEnsembleComputation } from '../pap/subsystem-tracker';
import { getSelfAwarenessEngine } from '../learning/self-awareness';

/**
 * Parameters for meta score computation
 */
export interface MetaScoreConfig {
  /** Weight for depth contribution (0-1) */
  depthWeight: number;
  /** Weight for activation history (0-1) */
  activationWeight: number;
  /** Weight for stability contribution (0-1) */
  stabilityWeight: number;
  /** Weight for coherence alignment (0-1) */
  coherenceWeight: number;
  /** Weight for effective mass (0-1) */
  massWeight: number;
  /** Minimum activations before meta score matters */
  minActivationsThreshold: number;
  /** Whether to log detailed scores */
  verbose: boolean;
}

const DEFAULT_META_CONFIG: MetaScoreConfig = {
  depthWeight: 0.25,
  activationWeight: 0.25,
  stabilityWeight: 0.2,
  coherenceWeight: 0.15,
  massWeight: 0.15,
  minActivationsThreshold: 2,
  verbose: false,
};

/**
 * Ensemble voter representing one scoring dimension
 */
interface EnsembleVoter {
  name: string;
  weight: number;
  compute: (basin: NeuralBasin, context: MetaScoreContext) => number;
}

/**
 * Context passed to ensemble voters
 */
interface MetaScoreContext {
  selfCoherence: number;
  maxDepth: number;
  maxActivations: number;
  maxMass: number;
}

/**
 * Result of meta score computation for a single basin
 */
export interface MetaScoreResult {
  basinId: string;
  metaBasinScore: number;
  breakdown: {
    depth: number;
    activation: number;
    stability: number;
    coherence: number;
    mass: number;
  };
  ensembleAgreement: number;
}

/**
 * Build the ensemble voters based on configuration
 */
function buildEnsembleVoters(config: MetaScoreConfig): EnsembleVoter[] {
  return [
    {
      name: 'DEPTH',
      weight: config.depthWeight,
      compute: (basin, ctx) => {
        // Depth contribution: normalized by max depth
        if (ctx.maxDepth <= 0) return 0.5;
        return Math.min(1, basin.depth / ctx.maxDepth);
      },
    },
    {
      name: 'ACTIVATION',
      weight: config.activationWeight,
      compute: (basin, ctx) => {
        // Activation contribution: log scale to prevent domination
        if (basin.activationCount < config.minActivationsThreshold) return 0;
        const normalizedActivations = ctx.maxActivations > 0
          ? Math.log(1 + basin.activationCount) / Math.log(1 + ctx.maxActivations)
          : 0;
        return Math.min(1, normalizedActivations);
      },
    },
    {
      name: 'STABILITY',
      weight: config.stabilityWeight,
      compute: (basin) => {
        // Stability is already 0-1 normalized
        return basin.stability || 0.5;
      },
    },
    {
      name: 'COHERENCE',
      weight: config.coherenceWeight,
      compute: (basin, ctx) => {
        // Coherence alignment: how well basin aligns with self-coherence
        // High self-coherence + high basin stability = high score
        const stabilityFactor = basin.stability || 0.5;
        const coherenceProduct = ctx.selfCoherence * stabilityFactor;
        // Basins that are stable when we're coherent get boosted
        return Math.min(1, coherenceProduct * 1.5);
      },
    },
    {
      name: 'MASS',
      weight: config.massWeight,
      compute: (basin, ctx) => {
        // Effective mass contribution: normalized
        if (ctx.maxMass <= 0) return 0.5;
        return Math.min(1, (basin.effectiveMass || 1) / ctx.maxMass);
      },
    },
  ];
}

/**
 * Compute ensemble meta score for a single basin
 */
function computeSingleBasinMetaScore(
  basin: NeuralBasin,
  voters: EnsembleVoter[],
  context: MetaScoreContext,
  config: MetaScoreConfig,
): MetaScoreResult {
  const scores: number[] = [];
  const breakdown = {
    depth: 0,
    activation: 0,
    stability: 0,
    coherence: 0,
    mass: 0,
  };

  // Each voter contributes a weighted score
  let totalWeight = 0;
  let weightedSum = 0;

  for (const voter of voters) {
    const score = voter.compute(basin, context);
    scores.push(score);
    
    // Update breakdown
    if (voter.name === 'DEPTH') breakdown.depth = score;
    if (voter.name === 'ACTIVATION') breakdown.activation = score;
    if (voter.name === 'STABILITY') breakdown.stability = score;
    if (voter.name === 'COHERENCE') breakdown.coherence = score;
    if (voter.name === 'MASS') breakdown.mass = score;
    
    weightedSum += score * voter.weight;
    totalWeight += voter.weight;
  }

  // Compute ensemble agreement (how much voters agree)
  const mean = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const variance = scores.length > 0
    ? scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length
    : 0;
  const ensembleAgreement = 1 - Math.min(1, Math.sqrt(variance) * 2);

  // Final score is weighted average, boosted by ensemble agreement
  const rawScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  const metaBasinScore = rawScore * (0.8 + 0.2 * ensembleAgreement);

  return {
    basinId: basin.id,
    metaBasinScore: Number.isFinite(metaBasinScore) ? metaBasinScore : 0,
    breakdown,
    ensembleAgreement,
  };
}

/**
 * Compute ensemble meta scores for all basins
 * 
 * This is the main entry point called before probability field creation.
 * Returns a map of basinId -> metaBasinScore.
 */
export function computeEnsembleMetaScores(
  basins: NeuralBasin[],
  config: Partial<MetaScoreConfig> = {},
): Map<string, number> {
  const fullConfig = { ...DEFAULT_META_CONFIG, ...config };
  const voters = buildEnsembleVoters(fullConfig);
  
  // Build context with max values for normalization
  let selfCoherence = 0.5;
  try {
    const selfEngine = getSelfAwarenessEngine();
    selfCoherence = selfEngine.getSelfCoherence();
  } catch {
    // Self-awareness engine may not be initialized
  }

  const context: MetaScoreContext = {
    selfCoherence,
    maxDepth: Math.max(1, ...basins.map(b => b.depth || 0)),
    maxActivations: Math.max(1, ...basins.map(b => b.activationCount || 0)),
    maxMass: Math.max(1, ...basins.map(b => b.effectiveMass || 0)),
  };

  // Compute scores for all basins
  const results: MetaScoreResult[] = basins.map(basin =>
    computeSingleBasinMetaScore(basin, voters, context, fullConfig)
  );

  // Record that ensemble computation happened (for SystemTruthFrame)
  recordEnsembleComputation();

  // Log summary if verbose
  if (fullConfig.verbose && results.length > 0) {
    const sorted = [...results].sort((a, b) => b.metaBasinScore - a.metaBasinScore);
    console.log(`[ENSEMBLE] Meta scores computed for ${basins.length} basins:`);
    console.log(`[ENSEMBLE]   Top 3: ${sorted.slice(0, 3).map(r => 
      `${r.basinId.slice(0, 12)}...(${r.metaBasinScore.toFixed(3)})`
    ).join(', ')}`);
    console.log(`[ENSEMBLE]   Avg agreement: ${(results.reduce((s, r) => s + r.ensembleAgreement, 0) / results.length).toFixed(3)}`);
  }

  // Return as map
  const scoreMap = new Map<string, number>();
  for (const result of results) {
    scoreMap.set(result.basinId, result.metaBasinScore);
  }

  return scoreMap;
}

/**
 * Compute meta score for a single basin (used when we don't have full basin list)
 */
export function computeSingleMetaScore(
  basin: NeuralBasin,
  selfCoherence: number = 0.5,
): number {
  const config = DEFAULT_META_CONFIG;
  const voters = buildEnsembleVoters(config);
  
  // Use basin's own values as max (single basin context)
  const context: MetaScoreContext = {
    selfCoherence,
    maxDepth: basin.depth || 1,
    maxActivations: basin.activationCount || 1,
    maxMass: basin.effectiveMass || 1,
  };

  const result = computeSingleBasinMetaScore(basin, voters, context, config);
  return result.metaBasinScore;
}

/**
 * Get a breakdown of how a basin's meta score was computed
 */
export function getMetaScoreBreakdown(
  basin: NeuralBasin,
  selfCoherence: number = 0.5,
): MetaScoreResult {
  const config = DEFAULT_META_CONFIG;
  const voters = buildEnsembleVoters(config);
  
  const context: MetaScoreContext = {
    selfCoherence,
    maxDepth: basin.depth || 1,
    maxActivations: basin.activationCount || 1,
    maxMass: basin.effectiveMass || 1,
  };

  return computeSingleBasinMetaScore(basin, voters, context, config);
}
