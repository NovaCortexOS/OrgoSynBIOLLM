/**
 * Enhanced Mass Computation with Metabolic Efficiency
 * 
 * Selection Logic: Hallucination and constitutional violations
 * result in rapid mass drop, leading to NSG pruning.
 * 
 * Mass = SuccessRate × Efficiency × Versatility × MetabolicEfficiency × Compliance
 */

import type { EnhancedProteinMetrics } from './enhanced-types';

export function computeEnhancedMass(m: EnhancedProteinMetrics): number {
  const successRate = m.uses > 0 ? m.successes / m.uses : 0.5;
  
  const efficiency = 1 / (1 + m.avgPhi);
  
  const versatility = 1 + Math.log(1 + m.distinctPatternsSolved);
  
  // Documented scaling constants from NovaPhysics: 0.1 for avgH, 2.0 for avgResistance, 0.5 for violations
  const metabolicEfficiency = 1 / (1 + m.avgH * 0.1);
  
  const predictionAccuracy = m.predictionCount > 0 
    ? 1 / (1 + m.avgPredictionError * 2.0) 
    : 1.0;
  
  const compliance = m.constitutionalViolations === 0 
    ? 1.0 
    : Math.max(0.01, 1.0 / (1 + m.constitutionalViolations * 0.5));
  
  return successRate * efficiency * versatility * metabolicEfficiency * predictionAccuracy * compliance;
}

export function updateEnhancedMetrics(
  current: EnhancedProteinMetrics,
  phi: number,
  H: number,
  r_squared: number,
  solved: boolean,
  predictionError?: number,
  hadViolation: boolean = false
): EnhancedProteinMetrics {
  const newUses = current.uses + 1;
  const newSuccesses = solved ? current.successes + 1 : current.successes;
  const newFailures = solved ? current.failures : current.failures + 1;
  
  const newAvgPhi = (current.avgPhi * current.uses + phi) / newUses;
  const newAvgH = (current.avgH * current.uses + H) / newUses;
  const newAvgResistance = (current.avgResistance * current.uses + r_squared) / newUses;
  
  let newAvgPredictionError = current.avgPredictionError;
  let newPredictionCount = current.predictionCount;
  
  if (predictionError !== undefined) {
    newPredictionCount = current.predictionCount + 1;
    newAvgPredictionError = (current.avgPredictionError * current.predictionCount + Math.abs(predictionError)) / newPredictionCount;
  }
  
  const newConstitutionalViolations = hadViolation 
    ? current.constitutionalViolations + 1 
    : current.constitutionalViolations;
  
  const newDistinctPatterns = solved 
    ? current.distinctPatternsSolved + 1 
    : current.distinctPatternsSolved;
  
  const updated: EnhancedProteinMetrics = {
    uses: newUses,
    successes: newSuccesses,
    failures: newFailures,
    avgPhi: newAvgPhi,
    distinctPatternsSolved: newDistinctPatterns,
    mass: 0,
    
    avgH: newAvgH,
    avgResistance: newAvgResistance,
    constitutionalViolations: newConstitutionalViolations,
    avgPredictionError: newAvgPredictionError,
    predictionCount: newPredictionCount,
    
    lastUsedAt: Date.now(),
    createdAt: current.createdAt
  };
  
  updated.mass = computeEnhancedMass(updated);
  
  return updated;
}

export function penalizeForViolation(m: EnhancedProteinMetrics): EnhancedProteinMetrics {
  return {
    ...m,
    constitutionalViolations: m.constitutionalViolations + 1,
    mass: computeEnhancedMass({
      ...m,
      constitutionalViolations: m.constitutionalViolations + 1
    })
  };
}

export function shouldPrune(m: EnhancedProteinMetrics, threshold: number = 0.05): boolean {
  return m.mass < threshold;
}
