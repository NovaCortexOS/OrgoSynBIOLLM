import { storage } from '../../../storage';
import type { EmergenceBasin } from '@shared/schema';
import { writeBasinPromotionReceipt, isWORMActive } from '../../memory/worm/worm-service';

// L5 Spec: Promotion thresholds for each level
const PROMOTION_THRESHOLDS: Record<number, { minTrials: number; minWinRate: number }> = {
  0: { minTrials: 5, minWinRate: 0.2 },   // L0→L1: 5 trials, 20% win rate
  1: { minTrials: 10, minWinRate: 0.3 },  // L1→L2: 10 trials, 30% win rate
  2: { minTrials: 20, minWinRate: 0.4 },  // L2→L3: 20 trials, 40% win rate
  3: { minTrials: 50, minWinRate: 0.5 },  // L3→L4: 50 trials, 50% win rate
  4: { minTrials: 100, minWinRate: 0.6 }, // L4→L5: 100 trials, 60% win rate
};

// Check if a basin is eligible for promotion
export function isEligibleForPromotion(basin: EmergenceBasin): boolean {
  const currentLevel = basin.level;
  if (currentLevel >= 5) return false; // Already at max level
  
  const threshold = PROMOTION_THRESHOLDS[currentLevel];
  if (!threshold) return false;
  
  const trials = basin.trials || 0;
  const winRate = basin.winRate || 0;
  
  return trials >= threshold.minTrials && winRate >= threshold.minWinRate;
}

// Run promotion check for all eligible basins
export async function runPromotionCycle(): Promise<{ promoted: number; checked: number }> {
  let promoted = 0;
  let checked = 0;
  
  // Check each level from 0 to 4
  for (let level = 0; level <= 4; level++) {
    const threshold = PROMOTION_THRESHOLDS[level];
    if (!threshold) continue;
    
    try {
      const candidates = await storage.getPromotionCandidates(
        threshold.minWinRate,
        threshold.minTrials
      );
      
      for (const basin of candidates) {
        if (basin.level !== level) continue; // Only promote from current level
        checked++;
        
        if (isEligibleForPromotion(basin)) {
          const newLevel = level + 1;
          await storage.promoteBasin(basin.basinId, newLevel);
          console.log(`[FitnessLedger] Promoted ${basin.basinId} from L${level} to L${newLevel} (${basin.wins}/${basin.trials} wins, ${((basin.winRate || 0) * 100).toFixed(1)}% winRate)`);
          promoted++;
          
          if (isWORMActive()) {
            try {
              writeBasinPromotionReceipt(
                basin.basinId,
                level,
                newLevel,
                { winRate: basin.winRate || 0, trials: basin.trials || 0 },
                0
              );
            } catch (wormErr) {
              console.error('[WORM] Failed to write promotion receipt:', wormErr);
            }
          }
        }
      }
    } catch (err) {
      console.error(`[FitnessLedger] Error checking level ${level}:`, err);
    }
  }
  
  return { promoted, checked };
}

// Demotion check - demote basins with high penalties or low recent performance
export async function checkForDemotion(basin: EmergenceBasin): Promise<boolean> {
  const penalties = basin.penalties || 0;
  const trials = basin.trials || 0;
  const winRate = basin.winRate || 0;
  
  // Demote if penalties exceed 20% of trials and level > 1
  if (basin.level > 1 && trials >= 10 && penalties / trials > 0.2) {
    return true;
  }
  
  // Demote if winRate drops below threshold for current level
  const currentLevel = basin.level;
  if (currentLevel > 0 && trials >= 20) {
    const minWinRate = PROMOTION_THRESHOLDS[currentLevel - 1]?.minWinRate || 0;
    if (winRate < minWinRate * 0.5) { // Drop below half the threshold = demotion
      return true;
    }
  }
  
  return false;
}

// Get fitness summary for a basin
export function getFitnessSummary(basin: EmergenceBasin): {
  level: number;
  trials: number;
  wins: number;
  winRate: number;
  netGainEMA: number;
  penalties: number;
  eligibleForPromotion: boolean;
  nextLevelRequirements: { minTrials: number; minWinRate: number } | null;
} {
  const currentLevel = basin.level;
  const threshold = currentLevel < 5 ? PROMOTION_THRESHOLDS[currentLevel] : null;
  
  return {
    level: currentLevel,
    trials: basin.trials || 0,
    wins: basin.wins || 0,
    winRate: basin.winRate || 0,
    netGainEMA: basin.netGainEMA || 0,
    penalties: basin.penalties || 0,
    eligibleForPromotion: isEligibleForPromotion(basin),
    nextLevelRequirements: threshold,
  };
}
