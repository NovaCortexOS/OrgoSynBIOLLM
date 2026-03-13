/**
 * Enhanced Protein Metrics with Metabolic Tracking
 * 
 * The Mass Formula (Selection Pressure):
 *   Mass = (SuccessRate) × (1/(1+avgPhi)) × (1/(1+avgH)) × (1-penalty(Ω))
 * 
 * Hallucination and constitutional violations result in rapid mass drop,
 * leading to NSG pruning. Truth is the energy-efficient fixed point.
 */

export interface EnhancedProteinMetrics {
  uses: number;
  successes: number;
  failures: number;
  avgPhi: number;
  distinctPatternsSolved: number;
  mass: number;
  
  avgH: number;
  avgResistance: number;
  constitutionalViolations: number;
  avgPredictionError: number;
  predictionCount: number;
  
  lastUsedAt: number;
  createdAt: number;
}

export function createDefaultEnhancedMetrics(initialPhi: number = 0.1): EnhancedProteinMetrics {
  const now = Date.now();
  return {
    uses: 0,
    successes: 0,
    failures: 0,
    avgPhi: initialPhi,
    distinctPatternsSolved: 0,
    mass: 1.0,
    
    avgH: initialPhi,
    avgResistance: 0,
    constitutionalViolations: 0,
    avgPredictionError: 0,
    predictionCount: 0,
    
    lastUsedAt: now,
    createdAt: now
  };
}

export function isEnhancedMetrics(metrics: any): metrics is EnhancedProteinMetrics {
  return (
    typeof metrics === 'object' &&
    'avgH' in metrics &&
    'avgResistance' in metrics &&
    'constitutionalViolations' in metrics
  );
}
