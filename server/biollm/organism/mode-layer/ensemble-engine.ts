/**
 * Ensemble Engine — Composite Gravity Field from Connectome Regions
 *
 * When a cognitive mode activates, this engine looks up all brain regions
 * in the corresponding network(s), sums their 7-element coupling vectors
 * weighted by network activation, and produces a composite gravity field.
 *
 * DMN activation doesn't produce a flat [0.7, 0.8, 0.7, 0.2, 0.6, 0.3, 0.1].
 * It produces the emergent sum of hippocampus (EXIST-heavy) + PCC (META-heavy)
 * + vmPFC (VALUE-heavy) + precuneus (EXIST-heavy) + mPFC (RELATION-heavy)
 * firing together as a coordinated ensemble.
 *
 * Infrastructure regions (GPi, SNc, Reticular Nucleus, Reticular Formation)
 * have no primary network and contribute to ALL gravity fields at low weight.
 */

import type { CodonFamily, NetworkId, NetworkActivations, CognitiveNetwork } from './mode-types';
import { CODON_FAMILIES, ALL_NETWORK_IDS, MODE_TO_NETWORK } from './mode-types';
import {
  NETWORK_REGIONS,
  SECONDARY_NETWORK_REGIONS,
  INFRASTRUCTURE_REGIONS,
} from './connectome-registry';

// ═══════════════════════════════════════════════════════════════════════
// BIOLLM HEMISPHERIC BASELINE GAINS
// From Section 5 of the Connectome MD specification.
// These are always-on activations — no network is ever fully off.
// ═══════════════════════════════════════════════════════════════════════

export const BIOLLM_BASELINE_ACTIVATIONS: NetworkActivations = {
  DMN: 0.3,
  CEN: 0.3,
  SALIENCE: 0.1,
  LIMBIC: 0.05,
  LANGUAGE: 0.4,
  VISUAL: 0.05,
  SENSORIMOTOR: 0.05,
  DAN: 0.05,
  VAN: 0.05,
};

/** Weight for secondary network contribution (dual membership). */
const SECONDARY_WEIGHT = 0.5;

/** Weight for infrastructure regions (always-on substrate). */
const INFRASTRUCTURE_WEIGHT = 0.15;

// ═══════════════════════════════════════════════════════════════════════
// COMPOSITE GRAVITY FIELD COMPUTATION
// ═══════════════════════════════════════════════════════════════════════

let _compositeGravityErrors = 0;

/**
 * Compute a composite 7-element gravity field from network activations.
 *
 * Phase 2A: Delegates to the Region Activation Layer (79-neuron hidden layer
 * with Thalamic Gating) when available. Falls back to the static computation
 * when the layer isn't initialized. Safe rollout — worst case behaves as before.
 */
export function computeCompositeGravityField(
  networkActivations: NetworkActivations,
): Record<CodonFamily, number> {
  try {
    const { getRegionActivationLayer, gravityFieldToRecord } =
      require('../organism/dynamics/region-activation-layer');
    const layer = getRegionActivationLayer();
    if (layer?.initialized) {
      const { getGlobalBasinEngine } = require('../organism/basin/neural-basin');
      const basinEngine = getGlobalBasinEngine();
      const allBasins = basinEngine.getAllBasins();
      const n = layer.basinTable.numBasins;

      const activations = new Float32Array(n);
      const masses = new Float32Array(n);
      for (const basin of allBasins) {
        const idx = layer.basinTable.idToIndex.get(basin.id);
        if (idx === undefined) continue;
        activations[idx] = basin.activationCount > 0 ? Math.min(1.0, basin.activationCount * 0.01) : 0;
        masses[idx] = basin.effectiveMass;
      }

      const { forwardPass } = require('../organism/dynamics/region-activation-layer');
      const rawField = forwardPass(layer, activations, masses, 1.0);
      return gravityFieldToRecord(rawField);
    }
  } catch (err) {
    if (++_compositeGravityErrors <= 5) {
      console.error('[ENSEMBLE] forwardPass error (falling back to static):', err);
    }
  }

  return computeStaticGravityField(networkActivations);
}

/**
 * Static gravity field computation (original algorithm, pre-Phase 2A).
 * Sums coupling × activation across regions. No temporal dynamics.
 */
export function computeStaticGravityField(
  networkActivations: NetworkActivations,
): Record<CodonFamily, number> {
  const field: Record<string, number> = {};
  for (const f of CODON_FAMILIES) field[f] = 0;

  for (const nid of ALL_NETWORK_IDS) {
    const activation = networkActivations[nid] ?? 0;
    if (activation < 0.01) continue;

    const regions = NETWORK_REGIONS[nid];
    for (const region of regions) {
      for (const f of CODON_FAMILIES) {
        field[f] += region.coupling[f] * activation;
      }
    }
  }

  for (const nid of ALL_NETWORK_IDS) {
    const activation = networkActivations[nid] ?? 0;
    if (activation < 0.01) continue;

    const secondaryRegions = SECONDARY_NETWORK_REGIONS[nid];
    for (const region of secondaryRegions) {
      for (const f of CODON_FAMILIES) {
        field[f] += region.coupling[f] * activation * SECONDARY_WEIGHT;
      }
    }
  }

  for (const region of INFRASTRUCTURE_REGIONS) {
    for (const f of CODON_FAMILIES) {
      field[f] += region.coupling[f] * INFRASTRUCTURE_WEIGHT;
    }
  }

  const maxVal = Math.max(...Object.values(field), 0.001);
  for (const f of CODON_FAMILIES) {
    field[f] /= maxVal;
  }

  return field as Record<CodonFamily, number>;
}

/**
 * Convert a detected CognitiveNetwork mode (4 modes) into full
 * NetworkActivations (9 networks) using BioLLM hemispheric baselines.
 *
 * The detected mode's network gets boosted above baseline.
 * All other networks stay at their baseline activation levels.
 */
export function modeToNetworkActivations(
  detectedMode: CognitiveNetwork,
  modeGain: number,
): NetworkActivations {
  const activations = { ...BIOLLM_BASELINE_ACTIVATIONS };

  // Boost the detected mode's network
  const targetNetwork = MODE_TO_NETWORK[detectedMode];
  activations[targetNetwork] = Math.max(activations[targetNetwork], modeGain);

  return activations;
}

/**
 * Full pipeline: from detected mode to composite gravity field.
 */
export function computeGravityFieldForMode(
  detectedMode: CognitiveNetwork,
  modeGain: number,
): Record<CodonFamily, number> {
  const activations = modeToNetworkActivations(detectedMode, modeGain);
  return computeCompositeGravityField(activations);
}

// ═══════════════════════════════════════════════════════════════════════
// DIAGNOSTICS
// ═══════════════════════════════════════════════════════════════════════

/** Cached last gravity field for diagnostic endpoint. */
let lastGravityField: Record<CodonFamily, number> | null = null;
let lastNetworkActivations: NetworkActivations | null = null;

export function setLastGravityField(
  field: Record<CodonFamily, number>,
  activations: NetworkActivations,
): void {
  lastGravityField = field;
  lastNetworkActivations = activations;
}

export function getEnsembleStats(): {
  lastGravityField: Record<CodonFamily, number> | null;
  lastNetworkActivations: NetworkActivations | null;
  baselineActivations: NetworkActivations;
  regionCounts: Record<string, number>;
} {
  const regionCounts: Record<string, number> = {};
  for (const nid of ALL_NETWORK_IDS) {
    regionCounts[nid] = NETWORK_REGIONS[nid].length;
  }
  regionCounts['INFRASTRUCTURE'] = INFRASTRUCTURE_REGIONS.length;

  return {
    lastGravityField,
    lastNetworkActivations,
    baselineActivations: BIOLLM_BASELINE_ACTIVATIONS,
    regionCounts,
  };
}
