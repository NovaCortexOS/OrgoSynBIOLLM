/**
 * CONNECTOME GENOME — 79 Regions × 64 Codons × Complex (re, im)
 *
 * Each region has 64 complex numbers — one per cognitive state
 * (MODE × MOTION × CERTAINTY = 4 × 4 × 4 = 64). The complex number
 * encodes how strongly (magnitude) and in which semantic direction (phase)
 * that region expresses under that state.
 *
 * The genome IS the differentiation mechanism. Two regions with identical
 * coupling vectors diverge because their 64 complex numbers are shaped by
 * different routing experiences. The static coupling vector becomes the seed.
 * The learned expression profile becomes the identity.
 *
 * Storage: single Float32Array, ~40KB. No JS objects. No GC pressure.
 * Addressing: data[(regionIdx * 64 + codonIdx) * 2] = re, +1 = im
 * Codon index: (modeIdx << 4) | (motionIdx << 2) | certaintyIdx
 *
 * Step 1: Data structure + initialization from existing coupling vectors.
 * No routing changes. No Hebbian writes. Coexists with current system.
 */

import { ALL_REGIONS } from '../mode-layer/connectome-registry';
import { MODE_COUPLING_MATRIX } from '../mode-layer/mode-coupling';
import type { CodonFamily } from '../mode-layer/mode-types';

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const NUM_REGIONS = 79;
const NUM_CODONS = 64;
const FLOATS_PER_CODON = 2; // re, im
const TOTAL_FLOATS = NUM_REGIONS * NUM_CODONS * FLOATS_PER_CODON; // 10,112

const CODON_FAMILIES: CodonFamily[] = [
  'META', 'EXIST', 'RELATION', 'STRUCT', 'KNOW', 'VALUE', 'ACTION',
];

const MODE_ORDER = ['DMN', 'CEN', 'SALIENCE', 'VALUATION'] as const;
const MOTION_SCALE = [1.0, 0.5, 0.8, 0.3]; // APPROACH, RETREAT, ORBIT, STILL
const CERTAINTY_SCALE = [1.0, 0.7, 0.5, 0.2]; // CONFIDENT, UNCERTAIN, CONFLICTED, NULL

export const MODE_INDEX: Record<string, number> = { DMN: 0, CEN: 1, SALIENCE: 2, VALUATION: 3 };
export const MOTION_INDEX: Record<string, number> = { APPROACH: 0, RETREAT: 1, ORBIT: 2, STILL: 3 };
export const CERTAINTY_INDEX: Record<string, number> = { CONFIDENT: 0, UNCERTAIN: 1, CONFLICTED: 2, NULL: 3 };

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ConnectomeGenome {
  data: Float32Array;
  numRegions: number;
  numCodons: number;
  initialized: boolean;
}

export interface ExpressionResult {
  re: number;
  im: number;
  magnitude: number;
  phase: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CODON ADDRESSING
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Compute flat codon index from state indices (each 0-3).
 * MODE is high bits, CERTAINTY is low bits.
 * Max: (3 << 4) | (3 << 2) | 3 = 63
 */
export function codonIndex(modeIdx: number, motionIdx: number, certaintyIdx: number): number {
  return (modeIdx << 4) | (motionIdx << 2) | certaintyIdx;
}

/**
 * Chromatin winding factor — computed accessibility based on Manhattan distance
 * in 3D cognitive space (MODE × MOTION × CERTAINTY).
 *
 * Nearby codons are unwound (accessible). Distant codons are wound tight.
 * The genome holds learned magnitudes permanently; this function controls
 * what the organism can reach right now. No storage, no decay, no ticking.
 */
export function windingFactor(codonIdx: number, currentCodonIdx: number): number {
  const m1 = codonIdx >> 4;
  const mot1 = (codonIdx >> 2) & 3;
  const c1 = codonIdx & 3;
  const m2 = currentCodonIdx >> 4;
  const mot2 = (currentCodonIdx >> 2) & 3;
  const c2 = currentCodonIdx & 3;
  const dist = Math.abs(m1 - m2) + Math.abs(mot1 - mot2) + Math.abs(c1 - c2);
  return Math.max(0, 1 - dist / 9);
}

/**
 * Flat buffer offset for a region+codon pair.
 */
function offset(regionIdx: number, codonIdx: number): number {
  return (regionIdx * NUM_CODONS + codonIdx) * FLOATS_PER_CODON;
}

// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Build the 4×7 mode-family affinity matrix as a flat Float32Array.
 * modeFamily[modeIdx * 7 + familyIdx] = affinity
 *
 * Derived from MODE_COUPLING_MATRIX (which is family→mode) by transposing.
 */
function buildModeFamilyMatrix(): Float32Array {
  const matrix = new Float32Array(4 * 7);
  for (let m = 0; m < 4; m++) {
    const modeName = MODE_ORDER[m];
    for (let f = 0; f < 7; f++) {
      const family = CODON_FAMILIES[f];
      matrix[m * 7 + f] = MODE_COUPLING_MATRIX[family][modeName];
    }
  }
  return matrix;
}

/**
 * Initialize the connectome genome from existing coupling vectors
 * and the MODE_COUPLING_MATRIX.
 *
 * For each region r and codon (mode, motion, certainty):
 *   magnitude = (Σ_f coupling[r][f] * modeFamilyAffinity[mode][f])
 *               * motionScale[motion] * certaintyScale[certainty]
 *   phase = 2π * r / 79 + angular perturbation from coupling vector
 *   stored as (re, im) = fromPolar(magnitude, phase)
 */
function initializeGenomeData(): Float32Array {
  const data = new Float32Array(TOTAL_FLOATS);
  const modeFamily = buildModeFamilyMatrix();

  for (let r = 0; r < NUM_REGIONS; r++) {
    const region = ALL_REGIONS[r];
    if (!region) continue;

    // Extract this region's 7-element coupling vector
    const coupling = new Float32Array(7);
    for (let f = 0; f < 7; f++) {
      coupling[f] = region.coupling[CODON_FAMILIES[f]];
    }

    // Angular perturbation from coupling vector: use the dominant family
    // to nudge the phase toward that family's angular sector
    let maxCoupling = 0;
    let dominantFamily = 0;
    for (let f = 0; f < 7; f++) {
      if (coupling[f] > maxCoupling) {
        maxCoupling = coupling[f];
        dominantFamily = f;
      }
    }
    const familyAngleOffset = (dominantFamily / 7) * Math.PI * 0.5;

    for (let m = 0; m < 4; m++) {
      // Dot product: coupling[r] · modeFamilyAffinity[mode]
      let dotProduct = 0;
      for (let f = 0; f < 7; f++) {
        dotProduct += coupling[f] * modeFamily[m * 7 + f];
      }

      for (let motion = 0; motion < 4; motion++) {
        for (let certainty = 0; certainty < 4; certainty++) {
          const magnitude = dotProduct * MOTION_SCALE[motion] * CERTAINTY_SCALE[certainty];
          const basePhase = (2 * Math.PI * r) / NUM_REGIONS;
          const phase = basePhase + familyAngleOffset + (m * 0.15);

          const cIdx = codonIndex(m, motion, certainty);
          const off = offset(r, cIdx);
          data[off] = magnitude * Math.cos(phase);
          data[off + 1] = magnitude * Math.sin(phase);
        }
      }
    }
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPRESSION READER
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Read the complex expression for a region under a specific cognitive state.
 */
export function getExpression(
  genome: ConnectomeGenome,
  regionIdx: number,
  modeIdx: number,
  motionIdx: number,
  certaintyIdx: number,
): ExpressionResult {
  const cIdx = codonIndex(modeIdx, motionIdx, certaintyIdx);
  const off = offset(regionIdx, cIdx);
  const re = genome.data[off];
  const im = genome.data[off + 1];
  return {
    re,
    im,
    magnitude: Math.sqrt(re * re + im * im),
    phase: Math.atan2(im, re),
  };
}

/**
 * Read raw (re, im) without allocating an object. For hot-path use.
 */
export function getExpressionRaw(
  genome: ConnectomeGenome,
  regionIdx: number,
  codonIdx: number,
): [number, number] {
  const off = offset(regionIdx, codonIdx);
  return [genome.data[off], genome.data[off + 1]];
}

// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════════════

let globalGenome: ConnectomeGenome | null = null;

export function initConnectomeGenome(): ConnectomeGenome {
  const data = initializeGenomeData();
  globalGenome = {
    data,
    numRegions: NUM_REGIONS,
    numCodons: NUM_CODONS,
    initialized: true,
  };
  return globalGenome;
}

export function getConnectomeGenome(): ConnectomeGenome | null {
  return globalGenome;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIAGNOSTICS
// ═══════════════════════════════════════════════════════════════════════════════

export function getGenomeStatus(): {
  initialized: boolean;
  active: boolean;
  currentCodon: string | null;
  currentCodonIdx: number | null;
  numRegions: number;
  numCodons: number;
  totalFloats: number;
  memorySizeBytes: number;
  magnitudeRange: { min: number; max: number; mean: number };
  phaseRange: { min: number; max: number };
  sampleExpressions: Record<string, ExpressionResult>;
  hebbian: { totalUpdates: number; lastUpdateTick: number; meanReward: number; rewardHistoryLength: number; spectralBaseline: { meanSparsity: number; capturedAtTick: number } | null } | null;
  windingFactor: { currentCodon: number | null; samples?: { self: number; neighbor1: number; opposite: number }; note?: string } | null;
} {
  const active = process.env.GENOME_ACTIVE === 'true';

  if (!globalGenome) {
    return {
      initialized: false,
      active,
      currentCodon: null,
      currentCodonIdx: null,
      numRegions: 0,
      numCodons: 0,
      totalFloats: 0,
      memorySizeBytes: 0,
      magnitudeRange: { min: 0, max: 0, mean: 0 },
      phaseRange: { min: 0, max: 0 },
      sampleExpressions: {},
      hebbian: null,
      windingFactor: null,
    };
  }

  let minMag = Infinity, maxMag = 0, sumMag = 0;
  let minPhase = Infinity, maxPhase = -Infinity;
  let count = 0;

  for (let i = 0; i < TOTAL_FLOATS; i += 2) {
    const re = globalGenome.data[i];
    const im = globalGenome.data[i + 1];
    const mag = Math.sqrt(re * re + im * im);
    const phase = Math.atan2(im, re);
    if (mag < minMag) minMag = mag;
    if (mag > maxMag) maxMag = mag;
    sumMag += mag;
    if (phase < minPhase) minPhase = phase;
    if (phase > maxPhase) maxPhase = phase;
    count++;
  }

  // Sample expressions from notable regions
  const dlpfcIdx = ALL_REGIONS.findIndex(r => r.id === 'DLPFC');
  const hippoIdx = ALL_REGIONS.findIndex(r => r.id === 'HIPPOCAMPUS');
  const v1Idx = 0;

  const samples: Record<string, ExpressionResult> = {};
  if (dlpfcIdx >= 0) {
    // DLPFC under CEN×APPROACH×CONFIDENT (its strongest expected expression)
    samples['DLPFC_CEN_APPROACH_CONFIDENT'] = getExpression(globalGenome, dlpfcIdx, 1, 0, 0);
  }
  if (hippoIdx >= 0) {
    // Hippocampus under DMN×ORBIT×UNCERTAIN (episodic retrieval mode)
    samples['HIPPOCAMPUS_DMN_ORBIT_UNCERTAIN'] = getExpression(globalGenome, hippoIdx, 0, 2, 1);
  }
  // V1 under SALIENCE×APPROACH×CONFIDENT (sensory alerting)
  samples['V1_SALIENCE_APPROACH_CONFIDENT'] = getExpression(globalGenome, v1Idx, 2, 0, 0);

  let currentCodon: string | null = null;
  let currentCodonIdx: number | null = null;
  try {
    const { getLastTickState } = require('../../genetics/ribosome');
    const ts = getLastTickState();
    if (ts) {
      const mIdx = MODE_INDEX[ts.mode] ?? 0;
      const motIdx = MOTION_INDEX[ts.motion] ?? 3;
      const cIdx = CERTAINTY_INDEX[ts.certainty] ?? 3;
      currentCodon = `${ts.mode}:${ts.motion}:${ts.certainty}`;
      currentCodonIdx = codonIndex(mIdx, motIdx, cIdx);
    }
  } catch {}

  return {
    initialized: true,
    active,
    currentCodon,
    currentCodonIdx,
    numRegions: NUM_REGIONS,
    numCodons: NUM_CODONS,
    totalFloats: TOTAL_FLOATS,
    memorySizeBytes: TOTAL_FLOATS * 4,
    magnitudeRange: {
      min: Math.round(minMag * 10000) / 10000,
      max: Math.round(maxMag * 10000) / 10000,
      mean: Math.round((sumMag / count) * 10000) / 10000,
    },
    phaseRange: {
      min: Math.round(minPhase * 10000) / 10000,
      max: Math.round(maxPhase * 10000) / 10000,
    },
    sampleExpressions: Object.fromEntries(
      Object.entries(samples).map(([k, v]) => [k, {
        re: Math.round(v.re * 10000) / 10000,
        im: Math.round(v.im * 10000) / 10000,
        magnitude: Math.round(v.magnitude * 10000) / 10000,
        phase: Math.round(v.phase * 10000) / 10000,
      }]),
    ),
    hebbian: (() => {
      try {
        const { getHebbianStats } = require('./genome-hebbian');
        return getHebbianStats();
      } catch { return null; }
    })(),
    windingFactor: (() => {
      try {
        const { getLastTickState } = require('../../genetics/ribosome');
        const ts = getLastTickState();
        if (!ts) return { currentCodon: null, note: 'no tick state' };
        const mIdx = MODE_INDEX[ts.mode] ?? 0;
        const motIdx = MOTION_INDEX[ts.motion] ?? 3;
        const cIdx = CERTAINTY_INDEX[ts.certainty] ?? 3;
        const current = codonIndex(mIdx, motIdx, cIdx);
        return {
          currentCodon: current,
          samples: {
            self: windingFactor(current, current),
            neighbor1: windingFactor(current ^ 1, current),
            opposite: windingFactor(current ^ 0x3F, current),
          },
        };
      } catch { return null; }
    })(),
  };
}
