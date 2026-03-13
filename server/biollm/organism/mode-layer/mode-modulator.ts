/**
 * Mode Layer v1 — Mode Modulator
 *
 * Computes mode boost for a basin given the current mode gain vector.
 * The boost is the dot product of the basin's mode affinity and the
 * organism's current mode gains:
 *
 *   modeBoost = dot(basinAffinity, modeGains)
 *
 * This implements: w_eff = w_hebb + g(mode) * w_mode
 * where g(mode) * w_mode = modeBoost * MODE_WEIGHT
 */

import type { ModeAffinityVector, ModeGainVector, CodonFamily } from './mode-types';
import { COGNITIVE_NETWORKS, CODON_FAMILIES } from './mode-types';
import { getAffinityForAnchor, classifyAnchorToFamily } from './mode-coupling';

// ═══════════════════════════════════════════════════════════════════════
// SCALE FACTORS
//
// These control how strongly mode modulation affects scoring.
// Conservative defaults — observe in Langfuse, then tune.
// ═══════════════════════════════════════════════════════════════════════

/** Scale factor for the reflective path (additive to Hebbian weight). */
export const MODE_WEIGHT_REFLECTIVE = 0.3;

/** Scale factor for the tower grid path (additive to phaseCoherence). */
export const MODE_WEIGHT_TOWER = 0.5;

/** Scale factor for activation wiring (distance attenuation). */
export const MODE_WEIGHT_ACTIVATION = 0.2;

/**
 * Compute the raw mode boost: dot product of affinity and gains.
 * Returns a value in [0, ~1] — the theoretical max depends on the
 * coupling matrix values and gain normalization.
 */
export function computeModeBoost(
  basinAffinity: ModeAffinityVector,
  modeGains: ModeGainVector,
): number {
  let dot = 0;
  for (const mode of COGNITIVE_NETWORKS) {
    dot += (basinAffinity[mode] ?? 0) * (modeGains[mode] ?? 0);
  }
  return dot;
}

/**
 * Convenience: compute mode boost for a basin given its anchor text
 * and the current mode gains.
 *
 * Uses the connectome ensemble engine when available:
 *   1. Get basin's 7D semantic profile (from profileBasinSemantics or keyword)
 *   2. Get composite 7D gravity field from ensemble engine
 *   3. Return dot(profile7d, gravityField7d)
 *
 * Falls back to flat 4D dot product when ensemble is not available.
 */
export function getBasinModeBoost(
  basin: { anchor?: string; topic?: string; modeAffinity?: ModeAffinityVector; vector16d?: any },
  modeGains: ModeGainVector,
): number {
  // Try ensemble engine path (7D gravity field from connectome regions)
  try {
    const { computeGravityFieldForMode, setLastGravityField, modeToNetworkActivations } = require('./ensemble-engine');
    const { profileBasinSemantics, isFamilyCalibrated } = require('./mode-coupling');

    // Find dominant mode and its gain
    let dominantMode: string = 'CEN';
    let maxGain = 0;
    for (const mode of COGNITIVE_NETWORKS) {
      if (modeGains[mode] > maxGain) { maxGain = modeGains[mode]; dominantMode = mode; }
    }

    // Compute composite gravity field from connectome ensemble
    const gravityField = computeGravityFieldForMode(dominantMode, maxGain);
    const activations = modeToNetworkActivations(dominantMode, maxGain);
    setLastGravityField(gravityField, activations);

    // Get basin's 7D semantic profile
    let basinProfile: Record<string, number> | null = null;
    if (basin.vector16d && isFamilyCalibrated()) {
      basinProfile = profileBasinSemantics(basin.vector16d);
    }

    if (basinProfile) {
      // 7D dot product: basin semantic profile × composite gravity field
      let dot = 0;
      for (const f of CODON_FAMILIES) {
        dot += (basinProfile[f] ?? 0) * (gravityField[f] ?? 0);
      }
      return dot;
    }
  } catch { /* ensemble engine not available — fall through to legacy */ }

  // Legacy fallback: flat 4D dot product
  const affinity = basin.modeAffinity ?? getAffinityForAnchor(basin.anchor || basin.topic || '');
  return computeModeBoost(affinity, modeGains);
}

// ═══════════════════════════════════════════════════════════════════════
// MODE DIVERSITY GATE
//
// Checks whether the organism's routing is mode-diverse enough for
// safe Socratic learning. If one codon family dominates the basin
// population, the Socratic loop would reinforce the monopoly.
//
// Uses Simpson diversity index: 1 - sum(p_i^2) where p_i = proportion
// of basins in family i. Range [0, 1-1/7] ≈ [0, 0.857].
// A perfectly uniform distribution gives ~0.857. A single-family
// monopoly gives 0. Threshold: 0.15.
// ═══════════════════════════════════════════════════════════════════════

/** Minimum Simpson diversity for the Socratic learning loop to run. */
const DIVERSITY_GATE_THRESHOLD = 0.15;

/**
 * Check whether the organism's basin family distribution is diverse
 * enough for safe Socratic learning.
 *
 * Returns { pass, diversity, reason } — if pass is false, the Socratic
 * loop should not accumulate learning (it would reinforce a monopoly).
 */
export function checkModeDiversityGate(): {
  pass: boolean;
  diversity: number;
  reason: string;
  familyCounts?: Record<string, number>;
} {
  try {
    const { getGlobalBasinEngine } = require('../basin/neural-basin');
    const engine = getGlobalBasinEngine();
    const allBasins = engine.getAllBasins();
    const activeBasins = allBasins.filter((b: any) => !b.isDepressed);

    if (activeBasins.length === 0) {
      return { pass: false, diversity: 0, reason: 'no-active-basins' };
    }

    // Count basins per codon family
    const familyCounts: Record<string, number> = {};
    for (const f of CODON_FAMILIES) familyCounts[f] = 0;

    for (const basin of activeBasins) {
      const family = classifyAnchorToFamily(
        (basin as any).anchor || (basin as any).topic || ''
      );
      familyCounts[family]++;
    }

    // Simpson diversity index: 1 - sum(p_i^2)
    const total = activeBasins.length;
    let sumPiSquared = 0;
    for (const f of CODON_FAMILIES) {
      const p = familyCounts[f] / total;
      sumPiSquared += p * p;
    }
    const diversity = 1 - sumPiSquared;

    if (diversity < DIVERSITY_GATE_THRESHOLD) {
      // Find the dominant family
      let dominant = 'KNOW';
      let maxCount = 0;
      for (const [f, c] of Object.entries(familyCounts)) {
        if (c > maxCount) { maxCount = c; dominant = f; }
      }
      return {
        pass: false,
        diversity,
        reason: `low-diversity:${dominant}-dominates-${((maxCount / total) * 100).toFixed(0)}%`,
        familyCounts,
      };
    }

    return { pass: true, diversity, reason: 'diverse', familyCounts };
  } catch (err) {
    return { pass: false, diversity: 0, reason: `error:${String(err)}` };
  }
}
