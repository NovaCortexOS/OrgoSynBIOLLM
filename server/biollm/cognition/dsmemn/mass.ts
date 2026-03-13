/**
 * MASS CALCULATOR - Phase 8 DSMemN
 * 
 * Mass formula (GPT-5 spec):
 * 
 * mass = (successes / (uses + 1))           // utility
 *      × (1 / (1 + avgPhi))                 // efficiency
 *      × (1 + log(1 + distinctPatterns))    // versatility
 * 
 * Higher mass = better protein:
 * - High success rate
 * - Low metabolic cost (Φ)
 * - Solves multiple patterns
 */

import { ProteinMetrics } from './types';

export function computeMass(m: ProteinMetrics): number {
  const utility = m.successes / (m.uses + 1);
  const efficiency = 1 / (1 + m.avgPhi);
  const versatility = 1 + Math.log(1 + m.distinctPatternsSolved);
  
  return utility * efficiency * versatility;
}

export function computeInitialMass(phi: number): number {
  const utility = 1 / 2;
  const efficiency = 1 / (1 + phi);
  const versatility = 1 + Math.log(2);
  
  return utility * efficiency * versatility;
}

export function recomputeMass(metrics: Omit<ProteinMetrics, 'mass'>): number {
  return computeMass({ ...metrics, mass: 0 });
}
