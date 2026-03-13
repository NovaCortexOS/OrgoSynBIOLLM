/**
 * SOMATIC TO TEMPERATURE MAPPING
 * 
 * Converts somatic state into temperature parameters for the Probability Field Engine.
 * 
 * The mapping follows biological principles:
 * - High stress → low temperature (focus, fight-or-flight)
 * - High novelty → high temperature (explore new territory)
 * - Low coherence → high temperature (explore when confused)
 * - High coherence → low temperature (exploit when stable)
 * - Low routing diversity → high temperature (break out of loops)
 * 
 * This creates a feedback loop:
 *   Somatic State → Temperature → Routing Behavior → New Somatic State
 */

import type { SomaticState } from './sx1-types';
import type { SomaticInput } from '../processing/probability-field';

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface TemperatureMapping {
  // Base temperature when somatic state is neutral
  baseTemperature: number;
  
  // Coefficients for each somatic factor
  stressCoefficient: number;      // Negative: stress → lower temperature
  coherenceCoefficient: number;   // Negative: high coherence → lower temperature
  entropyCoefficient: number;     // Positive: high entropy → higher temperature
  
  // Stuck detection
  stuckThreshold: number;         // Routing diversity below this → stuck
  stuckBoost: number;             // Temperature boost when stuck
  
  // Bounds
  minTemperature: number;
  maxTemperature: number;
}

const DEFAULT_MAPPING: TemperatureMapping = {
  baseTemperature: 1.0,
  stressCoefficient: -0.3,        // High stress → focus (lower T)
  coherenceCoefficient: -0.4,     // High coherence → exploit (lower T)
  entropyCoefficient: 0.3,        // High entropy → explore (higher T)
  stuckThreshold: 0.15,
  stuckBoost: 0.5,
  minTemperature: 0.05,
  maxTemperature: 3.0,
};

// ═══════════════════════════════════════════════════════════════════════════════
// CONVERSION FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Convert a full SomaticState into a SomaticInput for the Probability Field Engine.
 * This bridges the SX1 system with the routing system.
 */
export function somaticStateToInput(
  somatic: SomaticState,
  routingDiversity: number,
  dialecticPressure: number = 0,
  noveltyOverride?: number,
): SomaticInput {
  // Kuramoto order is represented by coherence in SomaticState
  const kuramotoOrder = somatic.coherence;
  
  // Novelty: can be overridden, otherwise derived from entropy
  // High entropy suggests novel situation
  const novelty = noveltyOverride ?? somatic.entropy * 0.5;
  
  return {
    kuramotoOrder,
    recentRoutingDiversity: routingDiversity,
    dialecticPressure,
    stress: somatic.stress,
    novelty,
  };
}

/**
 * Compute temperature directly from somatic state.
 * Use this when you don't need the full SomaticInput.
 */
export function computeTemperatureFromSomatic(
  somatic: SomaticState,
  routingDiversity: number,
  mapping: TemperatureMapping = DEFAULT_MAPPING,
): number {
  let temperature = mapping.baseTemperature;
  
  // Apply stress: high stress → lower temperature (focus)
  temperature += mapping.stressCoefficient * somatic.stress;
  
  // Apply coherence: high coherence → lower temperature (exploit)
  temperature += mapping.coherenceCoefficient * somatic.coherence;
  
  // Apply entropy: high entropy → higher temperature (explore)
  temperature += mapping.entropyCoefficient * somatic.entropy;
  
  // Stuck detection: if routing diversity is too low, boost temperature
  if (routingDiversity < mapping.stuckThreshold) {
    temperature += mapping.stuckBoost;
    console.log(
      `[SOMATIC-TEMP] Stuck detected (diversity=${routingDiversity.toFixed(3)}), ` +
      `boosting temperature by ${mapping.stuckBoost}`
    );
  }
  
  // Clamp to valid range
  return Math.max(
    mapping.minTemperature,
    Math.min(mapping.maxTemperature, temperature)
  );
}

/**
 * Compute temperature for introspective cycling.
 * Slightly different behavior: introspection benefits from more exploration.
 */
export function computeIntrospectionTemperature(
  somatic: SomaticState,
  routingDiversity: number,
  introspectionCycleCount: number,
): number {
  // Start with base calculation
  let temperature = computeTemperatureFromSomatic(somatic, routingDiversity);
  
  // Introspection bonus: slight temperature boost to encourage exploration
  temperature += 0.2;
  
  // Early introspection: higher temperature to explore identity space
  if (introspectionCycleCount < 100) {
    temperature += 0.3;
  }
  
  // Periodic exploration spikes: every 50 cycles, boost temperature
  if (introspectionCycleCount % 50 === 0) {
    temperature += 0.5;
    console.log(`[SOMATIC-TEMP] Introspection exploration spike at cycle ${introspectionCycleCount}`);
  }
  
  return Math.max(0.1, Math.min(3.0, temperature));
}

/**
 * Get a diagnostic summary of temperature factors.
 * Useful for logging and debugging.
 */
export function getTemperatureDiagnostics(
  somatic: SomaticState,
  routingDiversity: number,
  mapping: TemperatureMapping = DEFAULT_MAPPING,
): {
  finalTemperature: number;
  baseTemperature: number;
  stressContribution: number;
  coherenceContribution: number;
  entropyContribution: number;
  stuckBoostApplied: boolean;
  stuckBoost: number;
} {
  const stressContribution = mapping.stressCoefficient * somatic.stress;
  const coherenceContribution = mapping.coherenceCoefficient * somatic.coherence;
  const entropyContribution = mapping.entropyCoefficient * somatic.entropy;
  const stuckBoostApplied = routingDiversity < mapping.stuckThreshold;
  
  const finalTemperature = computeTemperatureFromSomatic(somatic, routingDiversity, mapping);
  
  return {
    finalTemperature,
    baseTemperature: mapping.baseTemperature,
    stressContribution,
    coherenceContribution,
    entropyContribution,
    stuckBoostApplied,
    stuckBoost: stuckBoostApplied ? mapping.stuckBoost : 0,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STRESS LEVEL TEMPERATURE PRESETS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Quick temperature lookup based on stress level.
 * Use when full somatic state isn't available.
 */
export function getTemperatureFromStressLevel(
  stressLevel: 'calm' | 'alert' | 'stressed' | 'overwhelmed',
): number {
  switch (stressLevel) {
    case 'calm':
      return 1.0;     // Normal exploration
    case 'alert':
      return 0.8;     // Slight focus
    case 'stressed':
      return 0.5;     // Focus mode
    case 'overwhelmed':
      return 0.3;     // Survival mode — highly focused
    default:
      return 1.0;
  }
}

/**
 * Get temperature recommendation based on cognitive load.
 */
export function getTemperatureFromCognitiveLoad(
  load: 'light' | 'moderate' | 'heavy' | 'saturated',
): number {
  switch (load) {
    case 'light':
      return 1.2;     // More exploration when idle
    case 'moderate':
      return 1.0;     // Normal
    case 'heavy':
      return 0.7;     // Focus on immediate task
    case 'saturated':
      return 0.4;     // Survival mode
    default:
      return 1.0;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export { DEFAULT_MAPPING };
