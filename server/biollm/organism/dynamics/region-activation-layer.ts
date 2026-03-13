/**
 * Region Activation Layer — 79-Neuron Hidden Layer with Thalamic Gating
 *
 * Each connectome region is a computational neuron:
 *   u_r(t) = w_r · x_r(t) + b_r
 *   y_r(t) = u_r(t) × STD_r(t) × NE_r(t)
 *
 * Where:
 *   w_r = 7-element coupling vector (from connectome, fixed)
 *   x_r = basin activations projected into 7 codon family dimensions
 *   b_r = bias from lateralization gains (hemisphere-specific)
 *   STD = Short-Term Depression (habituation)
 *   NE  = Norepinephrine (surprise)
 *
 * Cost: 79 regions × 7 dimensions × 3 ops = 1,659 FLOPs per tick. Constant.
 *
 * Design invariants:
 *   - 79 regions are neurons, not bins. They compute. They have state. They gate.
 *   - Thalamic Gate = STD × NE. Multiplicative. Stateful. Not ReLU.
 *   - Gravity field is the shared medium. No explicit pairwise region links.
 *   - All typed arrays. Float32Array for values. Zero JS objects in hot path.
 *   - Clamped dynamics. STD ∈ [0.05, 1.0]. NE ∈ [0.5, 3.0].
 *   - Lateralization through bias. Same weights, different biases per hemisphere.
 */

import { ALL_REGIONS } from '../mode-layer/connectome-registry';
import { CODON_FAMILIES } from '../mode-layer/mode-types';
import type { CodonFamily, NetworkActivations, NetworkId } from '../mode-layer/mode-types';
import { classifyAnchorToFamily } from '../mode-layer/mode-coupling';
import type { BasinIndexTable, RegionMembers } from './hierarchical-orbital';
import { PredictionBuffer } from './prediction-buffer';
import { getRegionProfile, oscillatorModulation, computeProductionSignal } from '../genetics/region-profiles';

const GENOME_ACTIVE = process.env.GENOME_ACTIVE === 'true';

const NUM_REGIONS = 79;
const NUM_FAMILIES = 7;

// ═══════════════════════════════════════════════════════════════════════
// STD (Short-Term Depression / Habituation)
// ═══════════════════════════════════════════════════════════════════════

export interface STDState {
  /** Per-region depression level: 1.0 = fully responsive, 0.05 = fully habituated */
  level: Float32Array;
  /** Per-region decay rate (how fast it habituates) */
  decayRate: Float32Array;
  /** Per-region recovery rate (how fast it recovers when not active) */
  recoveryRate: Float32Array;
}

function createSTDState(): STDState {
  const level = new Float32Array(NUM_REGIONS).fill(1.0);
  const decayRate = new Float32Array(NUM_REGIONS);
  const recoveryRate = new Float32Array(NUM_REGIONS);
  for (let r = 0; r < NUM_REGIONS; r++) {
    const profile = getRegionProfile(ALL_REGIONS[r].id);
    decayRate[r] = profile.stdRate;
    recoveryRate[r] = profile.stdRate * 0.5;
  }
  return { level, decayRate, recoveryRate };
}

/**
 * STD threshold: mean |epsilon| above this means "novel input across channels."
 * Below it means "predicted / habituated." Calibrated to match the old
 * scalar 10%-above-EMA threshold at typical activation magnitudes.
 */
const STD_NOVELTY_THRESHOLD = 0.01;

function updateSTD(
  std: STDState,
  predictionBuffer: PredictionBuffer,
  dt: number,
): void {
  for (let r = 0; r < NUM_REGIONS; r++) {
    const meanAbsError = predictionBuffer.getRegionErrorMagnitude(r);

    if (meanAbsError > STD_NOVELTY_THRESHOLD) {
      // Prediction error above threshold — novel input, depress
      std.level[r] -= std.decayRate[r] * dt;
    } else {
      // Prediction confirmed — habituated, recover
      std.level[r] += std.recoveryRate[r] * (1.0 - std.level[r]) * dt;
    }
    std.level[r] = Math.max(0.05, Math.min(1.0, std.level[r]));
  }
}

// ═══════════════════════════════════════════════════════════════════════
// NE (Norepinephrine / Surprise)
// ═══════════════════════════════════════════════════════════════════════

export interface NEState {
  /** Per-region surprise level: 1.0 = baseline, >1.0 = surprised */
  level: Float32Array;
  /** Per-region sensitivity (how strongly surprise amplifies) */
  sensitivity: Float32Array;
}

function createNEState(): NEState {
  const level = new Float32Array(NUM_REGIONS).fill(1.0);
  const sensitivity = new Float32Array(NUM_REGIONS).fill(1.0);
  return { level, sensitivity };
}

function updateNE(
  ne: NEState,
  predictionBuffer: PredictionBuffer,
  _dt: number,
): void {
  for (let r = 0; r < NUM_REGIONS; r++) {
    // RMS of 7-channel prediction error — same magnitude scale as old scalar error
    const error = predictionBuffer.getRegionErrorEnergy(r);
    const spike = 1.0 + ne.sensitivity[r] * error;

    ne.level[r] = ne.level[r] * 0.95 + spike * 0.05;
    ne.level[r] = Math.max(0.5, Math.min(3.0, ne.level[r]));
  }
}

// ═══════════════════════════════════════════════════════════════════════
// REGION ACTIVATION LAYER
// ═══════════════════════════════════════════════════════════════════════

export interface RegionActivationLayer {
  /** Coupling vectors from connectome: couplingVectors[r * 7 + d] */
  couplingVectors: Float32Array;
  /** Per-region bias from lateralization gains */
  biases: Float32Array;

  std: STDState;
  ne: NEState;

  /** 79×7 predictive coding buffer — per-region per-channel EMA + error */
  predictionBuffer: PredictionBuffer;

  /** Scratch: basin activations projected into 7D per region */
  regionInputs: Float32Array;
  /** Scratch: gated output per region per dimension */
  regionOutputs: Float32Array;
  /** Output: 7-dimensional gravity field */
  gravityField: Float32Array;
  /** Telemetry: activation magnitude per region (for STD/NE input) */
  activationMagnitudes: Float32Array;

  /** Precomputed codon family index per basin (0-6) */
  basinCodonFamily: Uint8Array;

  /** Reference to Phase 1A data (not copies) */
  basinTable: BasinIndexTable;
  regionMembers: RegionMembers;

  /** Tick counter for telemetry logging */
  tickCount: number;
  initialized: boolean;
}

// ═══════════════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════════════

/**
 * Build the coupling vectors Float32Array from the connectome registry.
 * 79 regions × 7 codon families = 553 floats.
 */
function buildCouplingVectors(): Float32Array {
  const vectors = new Float32Array(NUM_REGIONS * NUM_FAMILIES);
  for (let r = 0; r < NUM_REGIONS; r++) {
    const region = ALL_REGIONS[r];
    for (let d = 0; d < NUM_FAMILIES; d++) {
      vectors[r * NUM_FAMILIES + d] = region.coupling[CODON_FAMILIES[d]];
    }
  }
  return vectors;
}

/**
 * Compute per-region bias from lateralization gains.
 * bias = (gain_for_primary_network - 0.5) * globalScale
 * Infrastructure regions (no primary network) get bias = 0.
 */
function buildBiases(
  baselineActivations: NetworkActivations,
  globalScale: number = 0.1,
): Float32Array {
  const biases = new Float32Array(NUM_REGIONS);
  for (let r = 0; r < NUM_REGIONS; r++) {
    const region = ALL_REGIONS[r];
    if (region.primaryNetwork) {
      const gain = baselineActivations[region.primaryNetwork] ?? 0.5;
      biases[r] = (gain - 0.5) * globalScale;
    }
  }
  return biases;
}

/**
 * Precompute codon family index (0-6) for each basin from its anchor text.
 * Done once at init — no per-tick string classification.
 */
function buildBasinCodonFamilyMap(
  basinTable: BasinIndexTable,
  basinAnchors: string[],
): Uint8Array {
  const familyMap = new Uint8Array(basinTable.numBasins);
  const familyIndex = new Map<string, number>();
  for (let i = 0; i < CODON_FAMILIES.length; i++) {
    familyIndex.set(CODON_FAMILIES[i], i);
  }

  for (let i = 0; i < basinTable.numBasins; i++) {
    const anchor = basinAnchors[i] || '';
    const family = classifyAnchorToFamily(anchor);
    familyMap[i] = familyIndex.get(family) ?? 4; // 4 = KNOW fallback
  }
  return familyMap;
}

/**
 * Initialize the Region Activation Layer.
 *
 * @param basinTable - Reference to Phase 1A BasinIndexTable (NOT a copy)
 * @param regionMembers - Reference to Phase 1A RegionMembers CSR (NOT a copy)
 * @param basinAnchors - Anchor text per basin (indexed by integer basin index)
 * @param baselineActivations - Hemisphere-specific lateralization gains
 */
export function createRegionActivationLayer(
  basinTable: BasinIndexTable,
  regionMembers: RegionMembers,
  basinAnchors: string[],
  baselineActivations: NetworkActivations,
): RegionActivationLayer {
  const layer: RegionActivationLayer = {
    couplingVectors: buildCouplingVectors(),
    biases: buildBiases(baselineActivations),
    std: createSTDState(),
    ne: createNEState(),
    predictionBuffer: new PredictionBuffer(0.1),
    regionInputs: new Float32Array(NUM_REGIONS * NUM_FAMILIES),
    regionOutputs: new Float32Array(NUM_REGIONS * NUM_FAMILIES),
    gravityField: new Float32Array(NUM_FAMILIES),
    activationMagnitudes: new Float32Array(NUM_REGIONS),
    basinCodonFamily: buildBasinCodonFamilyMap(basinTable, basinAnchors),
    basinTable,
    regionMembers,
    tickCount: 0,
    initialized: true,
  };

  console.log(
    `[REGION-LAYER] Initialized: ${NUM_REGIONS} regions, ${NUM_FAMILIES} dims, ` +
    `${basinTable.numBasins} basins, ` +
    `${(NUM_REGIONS * NUM_FAMILIES * 4 * 4 / 1024).toFixed(1)}KB state`,
  );

  return layer;
}

// ═══════════════════════════════════════════════════════════════════════
// REGION INPUT COMPUTATION
// ═══════════════════════════════════════════════════════════════════════

/**
 * Project basin activations into 7D per region using CSR region members.
 * Accumulates activation × mass into the basin's codon family dimension.
 */
function computeRegionInputs(
  layer: RegionActivationLayer,
  basinActivations: Float32Array,
  basinMasses: Float32Array,
): void {
  layer.regionInputs.fill(0);

  for (let r = 0; r < NUM_REGIONS; r++) {
    const start = layer.regionMembers.offsets[r];
    const end = layer.regionMembers.offsets[r + 1];

    for (let m = start; m < end; m++) {
      const basinIdx = layer.regionMembers.indices[m];
      const activation = basinActivations[basinIdx];
      if (activation === 0) continue;

      const mass = basinMasses[basinIdx];
      const family = layer.basinCodonFamily[basinIdx];
      layer.regionInputs[r * NUM_FAMILIES + family] += activation * mass;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// FORWARD PASS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Complete gated forward pass. 79 regions × 7 dims × 3 ops = 1,659 FLOPs.
 *
 * @param layer - The region activation layer state
 * @param basinActivations - Per-basin activation level (length = numBasins)
 * @param basinMasses - Per-basin gravitational mass (length = numBasins)
 * @param dt - Time step for STD/NE dynamics
 * @returns 7-dimensional gravity field (reference to layer.gravityField)
 */
export function forwardPass(
  layer: RegionActivationLayer,
  basinActivations: Float32Array,
  basinMasses: Float32Array,
  dt: number = 1.0,
): Float32Array {
  // 1. Project basin activations into 7D per region
  computeRegionInputs(layer, basinActivations, basinMasses);

  // 2. Update prediction buffer (EMA + error on all 79×7 channels)
  layer.predictionBuffer.update(layer.regionInputs);

  // 3. Compute activation magnitude per region (for legacy telemetry)
  for (let r = 0; r < NUM_REGIONS; r++) {
    let mag = 0;
    for (let d = 0; d < NUM_FAMILIES; d++) {
      const v = layer.regionInputs[r * NUM_FAMILIES + d];
      mag += v * v;
    }
    layer.activationMagnitudes[r] = Math.sqrt(mag);
  }

  // 4. Update temporal dynamics (STD/NE now fed by prediction error)
  updateSTD(layer.std, layer.predictionBuffer, dt);
  updateNE(layer.ne, layer.predictionBuffer, dt);

  // 4. Gated output per region per dimension
  layer.gravityField.fill(0);

  let genomeGainData: Float32Array | null = null;
  let genomeCodonIdx = -1;
  if (GENOME_ACTIVE) {
    try {
      const { getLastTickState } = require('../../genetics/ribosome');
      const { getConnectomeGenome, codonIndex, MODE_INDEX, MOTION_INDEX, CERTAINTY_INDEX, windingFactor } =
        require('../genetics/connectome-genome');
      const ts = getLastTickState();
      const genome = getConnectomeGenome();
      if (ts && genome?.initialized) {
        const mIdx = MODE_INDEX[ts.mode] ?? 0;
        const motIdx = MOTION_INDEX[ts.motion] ?? 3;
        const cIdx = CERTAINTY_INDEX[ts.certainty] ?? 3;
        genomeCodonIdx = codonIndex(mIdx, motIdx, cIdx);
        genomeGainData = genome.data;
      }
    } catch {}
  }

  for (let r = 0; r < NUM_REGIONS; r++) {
    const profile = getRegionProfile(ALL_REGIONS[r].id);
    const errorRMS = layer.predictionBuffer.getRegionErrorEnergy(r);

    // Gate threshold: region stays silent if prediction error below its cytoarchitectonic threshold
    if (errorRMS < profile.gateThreshold) {
      for (let d = 0; d < NUM_FAMILIES; d++) {
        layer.regionOutputs[r * NUM_FAMILIES + d] = 0;
      }
      continue;
    }

    const rawGate = layer.std.level[r] * layer.ne.level[r];
    const gate = rawGate * oscillatorModulation(profile, layer.tickCount);

    let genomeGain = 1.0;
    if (genomeGainData && genomeCodonIdx >= 0) {
      const rawGain = genomeGainData[(r * 64 + genomeCodonIdx) * 2];
      genomeGain = rawGain;
    }

    for (let d = 0; d < NUM_FAMILIES; d++) {
      const coupling = layer.couplingVectors[r * NUM_FAMILIES + d] * genomeGain;
      const u = coupling * layer.regionInputs[r * NUM_FAMILIES + d] + layer.biases[r];
      const y = u * gate;
      layer.regionOutputs[r * NUM_FAMILIES + d] = y;
      layer.gravityField[d] += y;
    }
  }

  layer.tickCount++;

  // Telemetry every 100 ticks
  if (layer.tickCount % 100 === 0) {
    logTelemetry(layer);
  }

  return layer.gravityField;
}

// ═══════════════════════════════════════════════════════════════════════
// GRAVITY FIELD CONVERSION
// ═══════════════════════════════════════════════════════════════════════

/**
 * Convert the Float32Array gravity field to the Record<CodonFamily, number>
 * format expected by the existing ensemble engine consumers.
 * Normalizes so peak = 1.0 (matching existing behavior).
 */
export function gravityFieldToRecord(field: Float32Array): Record<CodonFamily, number> {
  const result: Record<string, number> = {};
  let maxVal = 0.001;
  for (let d = 0; d < NUM_FAMILIES; d++) {
    const absVal = Math.abs(field[d]);
    if (absVal > maxVal) maxVal = absVal;
  }
  for (let d = 0; d < NUM_FAMILIES; d++) {
    result[CODON_FAMILIES[d]] = field[d] / maxVal;
  }
  return result as Record<CodonFamily, number>;
}

// ═══════════════════════════════════════════════════════════════════════
// TELEMETRY
// ═══════════════════════════════════════════════════════════════════════

function logTelemetry(layer: RegionActivationLayer): void {
  const gf = Array.from(layer.gravityField).map(v => v.toFixed(2)).join(', ');
  console.log(`[REGION-LAYER] tick=${layer.tickCount} gravityField=[${gf}]`);

  // Prediction buffer stats
  const pred = layer.predictionBuffer.getStatus();
  console.log(
    `[REGION-LAYER] PRED: meanErr=${pred.meanErrorEnergy.toFixed(4)} ` +
    `maxErr=${pred.maxErrorEnergy.toFixed(4)}(r=${pred.maxErrorRegion}) ` +
    `meanMu=${pred.meanPredictionMagnitude.toFixed(4)} updates=${pred.updateCount}`,
  );

  // STD stats
  let stdMin = Infinity, stdMax = -Infinity, stdSum = 0;
  let stdMinR = 0, stdMaxR = 0;
  for (let r = 0; r < NUM_REGIONS; r++) {
    const v = layer.std.level[r];
    stdSum += v;
    if (v < stdMin) { stdMin = v; stdMinR = r; }
    if (v > stdMax) { stdMax = v; stdMaxR = r; }
  }
  console.log(
    `[REGION-LAYER] STD: min=${stdMin.toFixed(2)}(r=${stdMinR}) ` +
    `max=${stdMax.toFixed(2)}(r=${stdMaxR}) mean=${(stdSum / NUM_REGIONS).toFixed(2)}`,
  );

  // NE stats
  let neMin = Infinity, neMax = -Infinity, neSum = 0;
  let neMinR = 0, neMaxR = 0;
  for (let r = 0; r < NUM_REGIONS; r++) {
    const v = layer.ne.level[r];
    neSum += v;
    if (v < neMin) { neMin = v; neMinR = r; }
    if (v > neMax) { neMax = v; neMaxR = r; }
  }
  console.log(
    `[REGION-LAYER] NE:  min=${neMin.toFixed(2)}(r=${neMinR}) ` +
    `max=${neMax.toFixed(2)}(r=${neMaxR}) mean=${(neSum / NUM_REGIONS).toFixed(2)}`,
  );

  // Region profile: active vs silent, production signal
  let activeCount = 0;
  for (let r = 0; r < NUM_REGIONS; r++) {
    const errorRMS = layer.predictionBuffer.getRegionErrorEnergy(r);
    const profile = getRegionProfile(ALL_REGIONS[r].id);
    if (errorRMS >= profile.gateThreshold) activeCount++;
  }
  const regionIds = ALL_REGIONS.map(r => r.id);
  const prodSignal = computeProductionSignal(layer.activationMagnitudes, regionIds);
  console.log(
    `[REGION-LAYER] PROFILE: active=${activeCount}/79 silent=${79 - activeCount} prodSignal=${prodSignal.toFixed(3)}`,
  );

  // Top 3 regions by output magnitude
  const regionMags: Array<{ r: number; mag: number }> = [];
  for (let r = 0; r < NUM_REGIONS; r++) {
    let mag = 0;
    for (let d = 0; d < NUM_FAMILIES; d++) {
      mag += Math.abs(layer.regionOutputs[r * NUM_FAMILIES + d]);
    }
    regionMags.push({ r, mag });
  }
  regionMags.sort((a, b) => b.mag - a.mag);
  const top3 = regionMags.slice(0, 3)
    .map(({ r, mag }) => `r=${r}(${ALL_REGIONS[r].id},y=${mag.toFixed(2)})`)
    .join(' ');
  console.log(`[REGION-LAYER] top3: ${top3}`);

  if (GENOME_ACTIVE) {
    try {
      const { getLastTickState } = require('../../genetics/ribosome');
      const { getConnectomeGenome, codonIndex, MODE_INDEX, MOTION_INDEX, CERTAINTY_INDEX } =
        require('../genetics/connectome-genome');
      const ts = getLastTickState();
      const genome = getConnectomeGenome();
      if (ts && genome?.initialized) {
        const mIdx = MODE_INDEX[ts.mode] ?? 0;
        const motIdx = MOTION_INDEX[ts.motion] ?? 3;
        const cIdx = CERTAINTY_INDEX[ts.certainty] ?? 3;
        const ci = codonIndex(mIdx, motIdx, cIdx);
        const codonStr = `${ts.mode}:${ts.motion}:${ts.certainty}`;

        const dlpfcIdx = ALL_REGIONS.findIndex(r => r.id === 'DLPFC');
        const hippoIdx = ALL_REGIONS.findIndex(r => r.id === 'HIPPOCAMPUS');
        const v1Idx = 0;
        const gains = [
          dlpfcIdx >= 0 ? `DLPFC=${genome.data[(dlpfcIdx * 64 + ci) * 2].toFixed(3)}` : '',
          hippoIdx >= 0 ? `HIPPO=${genome.data[(hippoIdx * 64 + ci) * 2].toFixed(3)}` : '',
          `V1=${genome.data[(v1Idx * 64 + ci) * 2].toFixed(3)}`,
        ].filter(Boolean).join(' ');
        console.log(`[REGION-LAYER] GENOME active: ${gains} (codon=${codonStr} idx=${ci})`);
      }
    } catch {}
  }
}

// ═══════════════════════════════════════════════════════════════════════
// MONOPOLY DETECTION (Phase 2B — data collection only for now)
// ═══════════════════════════════════════════════════════════════════════

export function detectRegionMonopoly(
  recentActivatedRegions: number[][],
  windowSize: number = 100,
): { monopolyDetected: boolean; dominantRegions: number[] } {
  const regionCounts = new Uint32Array(NUM_REGIONS);
  const recent = recentActivatedRegions.slice(-windowSize);

  for (const regions of recent) {
    for (const r of regions) {
      if (r >= 0 && r < NUM_REGIONS) regionCounts[r]++;
    }
  }

  const threshold = recent.length * 0.6;
  const dominant: number[] = [];
  for (let r = 0; r < NUM_REGIONS; r++) {
    if (regionCounts[r] > threshold) dominant.push(r);
  }

  return {
    monopolyDetected: dominant.length > 0 && dominant.length < 5,
    dominantRegions: dominant,
  };
}

// ═══════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════

let globalRegionLayer: RegionActivationLayer | null = null;

export function getRegionActivationLayer(): RegionActivationLayer | null {
  return globalRegionLayer;
}

export function setRegionActivationLayer(layer: RegionActivationLayer): void {
  globalRegionLayer = layer;
}

let _bootstrapLoggedOnce = false;
let _cachedBasinEngine: { getAllBasins: () => Array<{ id: string; activationCount: number; effectiveMass: number; topic?: string; anchor?: string; vector16d?: Float32Array | null; center: { u?: number; v?: number } }> } | null = null;

/**
 * Bootstrap the region layer from the basin engine if it doesn't exist yet.
 * Independent of the Socratic wiring / orbital engine boot path.
 */
function bootstrapRegionLayerIfNeeded(): void {
  if (globalRegionLayer) return;

  try {
    const { getGlobalBasinEngine } = require('../basin/neural-basin');
    const engine = getGlobalBasinEngine();
    const allBasins = engine.getAllBasins();
    if (allBasins.length === 0) return;

    const n = allBasins.length;

    // Build BasinIndexTable inline (no external deps)
    const idToIndex = new Map<string, number>();
    const indexToId: string[] = new Array(n);
    const indexToRegion = new Uint8Array(n);
    const embeddings = new Float32Array(n * 16);

    for (let i = 0; i < n; i++) {
      const b = allBasins[i];
      idToIndex.set(b.id, i);
      indexToId[i] = b.id;
      if (b.vector16d) embeddings.set(b.vector16d, i * 16);
    }

    // Assign basins to regions via deterministic hash (fast, no 16D distance needed)
    for (let i = 0; i < n; i++) {
      let h = 0;
      const id = indexToId[i];
      for (let c = 0; c < id.length; c++) {
        h = ((h << 5) - h + id.charCodeAt(c)) | 0;
      }
      indexToRegion[i] = (h >>> 0) % NUM_REGIONS;
    }

    const basinTable = { idToIndex, indexToId, indexToRegion, embeddings, numBasins: n };

    // Build RegionMembers CSR inline
    const counts = new Uint32Array(NUM_REGIONS);
    for (let i = 0; i < n; i++) counts[indexToRegion[i]]++;
    const offsets = new Uint32Array(NUM_REGIONS + 1);
    for (let r = 0; r < NUM_REGIONS; r++) offsets[r + 1] = offsets[r] + counts[r];
    const indices = new Uint32Array(n);
    const pos = new Uint32Array(NUM_REGIONS);
    for (let i = 0; i < n; i++) {
      const r = indexToRegion[i];
      indices[offsets[r] + pos[r]] = i;
      pos[r]++;
    }
    const regionMembers = { indices, offsets };

    const baselineActivations: Record<string, number> = {
      DMN: 0.3, CEN: 0.3, SALIENCE: 0.1, LIMBIC: 0.05, LANGUAGE: 0.4,
      VISUAL: 0.05, SENSORIMOTOR: 0.05, DAN: 0.05, VAN: 0.05,
    };

    const basinAnchors = allBasins.map((b: any) => b.topic || b.anchor || b.id);
    const layer = createRegionActivationLayer(
      basinTable, regionMembers, basinAnchors, baselineActivations as any,
    );
    globalRegionLayer = layer;

    console.log(
      `[REGION-LAYER] Bootstrapped: ${n} basins → 79 regions, prediction buffer active`,
    );
  } catch (err) {
    if (!_bootstrapLoggedOnce) {
      _bootstrapLoggedOnce = true;
      console.warn('[REGION-LAYER] Bootstrap pending:', (err as Error)?.message ?? err);
    }
  }
}

/**
 * Tick the region activation layer's temporal dynamics.
 * Called from heartbeat every tick. Feeds live basin data into the
 * prediction buffer so it evolves continuously — not just on query routing.
 */
export function tickRegionLayer(dt: number = 1.0): void {
  bootstrapRegionLayerIfNeeded();
  if (!globalRegionLayer) return;

  // Feed live basin state so the prediction buffer sees real signals between queries
  try {
    if (!_cachedBasinEngine) {
      const { getGlobalBasinEngine } = require('../basin/neural-basin');
      _cachedBasinEngine = getGlobalBasinEngine();
    }
    const allBasins = _cachedBasinEngine!.getAllBasins();
    const n = globalRegionLayer.basinTable.numBasins;

    const activations = new Float32Array(n);
    const masses = new Float32Array(n);
    for (const basin of allBasins) {
      const idx = globalRegionLayer.basinTable.idToIndex.get(basin.id);
      if (idx === undefined) continue;
      activations[idx] = basin.activationCount > 0
        ? Math.min(1.0, basin.activationCount * 0.01) : 0;
      masses[idx] = basin.effectiveMass;
    }

    computeRegionInputs(globalRegionLayer, activations, masses);
  } catch {
    // Basin engine not ready — use existing regionInputs
  }

  globalRegionLayer.predictionBuffer.update(globalRegionLayer.regionInputs);

  updateSTD(globalRegionLayer.std, globalRegionLayer.predictionBuffer, dt);
  updateNE(globalRegionLayer.ne, globalRegionLayer.predictionBuffer, dt);
  globalRegionLayer.tickCount++;

  if (globalRegionLayer.tickCount % 100 === 0) {
    logTelemetry(globalRegionLayer);
  }
}
