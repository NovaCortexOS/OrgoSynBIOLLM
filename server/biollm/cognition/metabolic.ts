/**
 * METABOLIC COST ACCOUNTING
 * 
 * Φ = (ΔK × C) + Ψ
 * 
 * WHERE:
 *   ΔK = K_before - K_after (curvature reduction achieved)
 *   C  = Compression factor (1/frequency of pattern)
 *   Ψ  = Heat penalty (time + tokens + computation)
 * 
 * The system is rewarded for EFFICIENCY:
 *   - High ΔK (reduced lots of tension)
 *   - Low Φ (did it cheaply)
 * 
 * Mass reward is exponential in efficiency:
 *   Mass_reward = base × efficiency²
 */

export interface MetabolicResult {
  Phi: number;
  deltaK: number;
  compression: number;
  heatPenalty: number;
  efficiency: number;
}

export interface MassRewardResult {
  reward: number;
  baseReward: number;
  efficiencyMultiplier: number;
}

const tierAverageCosts: Record<string, { sum: number; count: number }> = {
  reflex: { sum: 0.1, count: 1 },
  heuristic: { sum: 0.5, count: 1 },
  creative: { sum: 2.0, count: 1 }
};

export function computeMetabolicCost(
  K_before: number,
  K_after: number,
  patternFrequency: number,
  computeTimeMs: number,
  tokenCount: number
): MetabolicResult {
  const deltaK = K_before - K_after;
  
  const C = 1 / Math.max(patternFrequency, 0.1);
  
  const timePenalty = computeTimeMs / 1000;
  const tokenPenalty = tokenCount / 100;
  const Psi = timePenalty + tokenPenalty;
  
  const Phi = (Math.abs(deltaK) * C) + Psi;
  
  const efficiency = deltaK / Math.max(Phi, 0.01);
  
  return {
    Phi,
    deltaK,
    compression: C,
    heatPenalty: Psi,
    efficiency
  };
}

export function computeMassReward(
  criticScore: number,
  K_reduction: number,
  tier: string,
  actualCost: number
): MassRewardResult {
  const tierAvg = tierAverageCosts[tier] || tierAverageCosts.heuristic;
  const averageCost = tierAvg.sum / Math.max(tierAvg.count, 1);
  
  tierAvg.sum += actualCost;
  tierAvg.count++;
  
  const baseReward = criticScore * Math.max(K_reduction, 0);
  
  const efficiencyRatio = averageCost / Math.max(actualCost, 0.01);
  const efficiencyMultiplier = Math.min(efficiencyRatio ** 2, 1000);
  
  const reward = baseReward * efficiencyMultiplier;
  
  return {
    reward,
    baseReward,
    efficiencyMultiplier
  };
}

export function getAverageCostForTier(tier: string): number {
  const tierAvg = tierAverageCosts[tier] || tierAverageCosts.heuristic;
  return tierAvg.sum / Math.max(tierAvg.count, 1);
}

export function resetMetabolicTracking(): void {
  tierAverageCosts.reflex = { sum: 0.1, count: 1 };
  tierAverageCosts.heuristic = { sum: 0.5, count: 1 };
  tierAverageCosts.creative = { sum: 2.0, count: 1 };
}
