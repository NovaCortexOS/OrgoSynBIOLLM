/**
 * Hierarchical Orbital Engine — Three-Layer Complex Gravity
 *
 * Replaces the O(n²) all-pairs OrbitalPropagationEngine with a hierarchical
 * field encoded as interleaved complex Float32Arrays.
 *
 * Three layers:
 *   Layer 1: Region Centroid Field (79×79 full matrix, ~56KB)
 *   Layer 2: Intra-Region KNN (n × K edges, ~2.9MB)
 *   Layer 3: Gateway Graph (totalGateways² full matrix, ~1.3MB)
 *
 * Total: ~4.7MB at 4,813 basins (was ~2GB).
 *
 * Design invariants (constitutional — see directive):
 *   1. No O(n²) state. Interaction storage is O(nK).
 *   2. No string comparisons in the hot path. Integer indices only.
 *   3. No JS objects for interaction pairs. Typed arrays only.
 *   4. Uint32 indices everywhere (supports >65,535 basins).
 *   5. Cartesian complex storage (re, im). No trig in hot path.
 *   6. Full matrices, not triangular. No off-by-one risk.
 *   7. Deterministic. Ties broken by integer index ascending.
 *   8. Lazy. Only dirty basins/regions recomputed.
 *   9. Hierarchical. Three layers. Never flatten.
 *  10. Phase is meaningful. Basin phase = Socratic i-rotation angle.
 */

import {
  readComplex,
  writeComplex,
  accumulateComplex,
  fromPolar,
  wrapPhase,
  circularMean,
  euclidean16D,
  euclidean16DSq,
  complexMagnitude,
  EMPTY_SENTINEL,
} from './complex-field';

import { ALL_REGIONS } from '../mode-layer/connectome-registry';
import type { CodonFamily } from '../mode-layer/mode-types';

// ═══════════════════════════════════════════════════════════════════════
// DATA STRUCTURES
// ═══════════════════════════════════════════════════════════════════════

const NUM_REGIONS = 79;
const CODON_FAMILIES: CodonFamily[] = ['META', 'EXIST', 'RELATION', 'STRUCT', 'KNOW', 'VALUE', 'ACTION'];

export interface BasinIndexTable {
  idToIndex: Map<string, number>;
  indexToId: string[];
  indexToRegion: Uint8Array;
  /** Flat 16D embeddings: embeddings[basin * 16 + d] */
  embeddings: Float32Array;
  numBasins: number;
}

export interface RegionMembers {
  /** Contiguous basin indices grouped by region */
  indices: Uint32Array;
  /** offsets[r]..offsets[r+1] = members of region r. Length = NUM_REGIONS + 1. */
  offsets: Uint32Array;
}

export interface RegionCentroidField {
  /** 79 region centroids in 16D: centroids[r * 16 + d] */
  centroids: Float32Array;
  /** Aggregate mass per region */
  masses: Float32Array;
  /** 79×79 complex interaction field (full matrix, cartesian) */
  rrField: Float32Array;
  /** Per-region mean Socratic phase angle */
  regionPhases: Float32Array;
  /** Per-region member count */
  regionCounts: Uint32Array;
}

export interface IntraRegionField {
  /** neighborIndices[basin * K + j] = integer index of j-th neighbor */
  neighborIndices: Uint32Array;
  /** Complex interactions: interactions[(basin * K + j) * 2] = re, +1 = im */
  interactions: Float32Array;
  K: number;
}

export interface GatewayGraph {
  /** gatewaysByRegion[region * G + j] = basin index of j-th gateway */
  gatewaysByRegion: Uint32Array;
  /** Flat gateway list for global iteration */
  gatewaysFlat: Uint32Array;
  /** Gateway-to-gateway complex interactions (full matrix) */
  interactions: Float32Array;
  /** basin index → gateway global index, or -1 */
  basinToGatewayIdx: Int32Array;
  G: number;
  totalGateways: number;
}

export interface InvalidationFlags {
  regionDirty: Uint8Array;
  basinKNNDirty: Uint8Array;
  gatewaysDirty: boolean;
  regionFieldDirty: boolean;
}

/** Input basin data for engine initialization. */
export interface HierarchicalBasinInput {
  id: string;
  vector16d: Float32Array | null;
  mass: number;
  phase: number;
  activationCount: number;
}

// ═══════════════════════════════════════════════════════════════════════
// REGION CENTROID BOOTSTRAP
// ═══════════════════════════════════════════════════════════════════════

/**
 * Build initial 16D region centroids from the 7D coupling vectors.
 * Zero-pads to 16D. These get refined as basins are assigned.
 */
export function bootstrapRegionCentroids(): Float32Array {
  const centroids = new Float32Array(NUM_REGIONS * 16);
  for (let r = 0; r < NUM_REGIONS; r++) {
    const region = ALL_REGIONS[r];
    const coupling = region.coupling;
    for (let f = 0; f < CODON_FAMILIES.length; f++) {
      centroids[r * 16 + f] = coupling[CODON_FAMILIES[f]];
    }
  }
  return centroids;
}

// ═══════════════════════════════════════════════════════════════════════
// BUILD FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════

export function buildBasinIndexTable(basins: HierarchicalBasinInput[]): BasinIndexTable {
  const n = basins.length;
  const idToIndex = new Map<string, number>();
  const indexToId: string[] = new Array(n);
  const indexToRegion = new Uint8Array(n);
  const embeddings = new Float32Array(n * 16);

  for (let i = 0; i < n; i++) {
    idToIndex.set(basins[i].id, i);
    indexToId[i] = basins[i].id;
    if (basins[i].vector16d) {
      embeddings.set(basins[i].vector16d!, i * 16);
    }
  }

  return { idToIndex, indexToId, indexToRegion, embeddings, numBasins: n };
}

export function assignAllBasinsToRegions(
  table: BasinIndexTable,
  regionCentroids: Float32Array,
): void {
  for (let i = 0; i < table.numBasins; i++) {
    const hasEmbedding = !isZeroEmbedding(table.embeddings, i * 16);
    if (hasEmbedding) {
      table.indexToRegion[i] = nearestRegion(table.embeddings, i * 16, regionCentroids);
    } else {
      // Deterministic hash distribution for basins without embeddings
      table.indexToRegion[i] = hashToRegion(table.indexToId[i]);
    }
  }
}

function isZeroEmbedding(arr: Float32Array, offset: number): boolean {
  for (let d = 0; d < 16; d++) {
    if (arr[offset + d] !== 0) return false;
  }
  return true;
}

function nearestRegion(embeddings: Float32Array, offset: number, centroids: Float32Array): number {
  let best = 0;
  let bestDist = Infinity;
  for (let r = 0; r < NUM_REGIONS; r++) {
    const dist = euclidean16DSq(embeddings, offset, centroids, r * 16);
    if (dist < bestDist) {
      bestDist = dist;
      best = r;
    }
  }
  return best;
}

/** Deterministic hash of basin ID string → region index [0, 78]. */
function hashToRegion(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = ((h << 5) - h + id.charCodeAt(i)) | 0;
  }
  return ((h >>> 0) % NUM_REGIONS);
}

export function buildRegionMembers(table: BasinIndexTable): RegionMembers {
  const n = table.numBasins;
  const counts = new Uint32Array(NUM_REGIONS);
  for (let i = 0; i < n; i++) counts[table.indexToRegion[i]]++;

  const offsets = new Uint32Array(NUM_REGIONS + 1);
  for (let r = 0; r < NUM_REGIONS; r++) offsets[r + 1] = offsets[r] + counts[r];

  const indices = new Uint32Array(n);
  const pos = new Uint32Array(NUM_REGIONS);
  for (let i = 0; i < n; i++) {
    const r = table.indexToRegion[i];
    indices[offsets[r] + pos[r]] = i;
    pos[r]++;
  }

  return { indices, offsets };
}

function buildRegionCentroidField(
  table: BasinIndexTable,
  members: RegionMembers,
  basins: HierarchicalBasinInput[],
  bootstrapCentroids: Float32Array,
): RegionCentroidField {
  const centroids = new Float32Array(NUM_REGIONS * 16);
  const masses = new Float32Array(NUM_REGIONS);
  const regionPhases = new Float32Array(NUM_REGIONS);
  const regionCounts = new Uint32Array(NUM_REGIONS);
  const rrField = new Float32Array(NUM_REGIONS * NUM_REGIONS * 2);

  for (let r = 0; r < NUM_REGIONS; r++) {
    const start = members.offsets[r];
    const end = members.offsets[r + 1];
    const count = end - start;
    regionCounts[r] = count;

    if (count === 0) {
      centroids.set(bootstrapCentroids.subarray(r * 16, r * 16 + 16), r * 16);
      continue;
    }

    // Centroid = mean of member embeddings
    for (let m = start; m < end; m++) {
      const idx = members.indices[m];
      for (let d = 0; d < 16; d++) {
        centroids[r * 16 + d] += table.embeddings[idx * 16 + d];
      }
      masses[r] += basins[idx].mass;
    }
    for (let d = 0; d < 16; d++) {
      centroids[r * 16 + d] /= count;
    }

    // Circular mean of basin phases
    const phaseBuffer = new Float32Array(count);
    for (let m = start; m < end; m++) {
      phaseBuffer[m - start] = basins[members.indices[m]].phase;
    }
    regionPhases[r] = circularMean(phaseBuffer, count);
  }

  return { centroids, masses, regionPhases, regionCounts, rrField };
}

function computeRegionField(field: RegionCentroidField): void {
  for (let a = 0; a < NUM_REGIONS; a++) {
    for (let b = a + 1; b < NUM_REGIONS; b++) {
      const dist = euclidean16D(field.centroids, a * 16, field.centroids, b * 16);
      const strength = (field.masses[a] * field.masses[b]) / (dist * dist + 1e-6);
      const phase = wrapPhase(field.regionPhases[a] - field.regionPhases[b]);
      const [re, im] = fromPolar(strength, phase);

      const idxAB = (a * NUM_REGIONS + b) * 2;
      const idxBA = (b * NUM_REGIONS + a) * 2;
      field.rrField[idxAB] = re;
      field.rrField[idxAB + 1] = im;
      field.rrField[idxBA] = re;
      field.rrField[idxBA + 1] = -im; // conjugate
    }
  }
}

function buildIntraRegionField(numBasins: number, K: number): IntraRegionField {
  return {
    neighborIndices: new Uint32Array(numBasins * K).fill(EMPTY_SENTINEL),
    interactions: new Float32Array(numBasins * K * 2),
    K,
  };
}

function computeIntraRegionKNN(
  table: BasinIndexTable,
  field: IntraRegionField,
  members: RegionMembers,
  basins: HierarchicalBasinInput[],
  regionId: number,
): void {
  const start = members.offsets[regionId];
  const end = members.offsets[regionId + 1];
  const count = end - start;
  if (count <= 1) return;

  const K = field.K;

  for (let m = start; m < end; m++) {
    const basinIdx = members.indices[m];

    // Collect distances to all other members in this region
    const numOthers = count - 1;
    const distArr = new Float32Array(numOthers);
    const idxArr = new Uint32Array(numOthers);
    let c = 0;

    for (let m2 = start; m2 < end; m2++) {
      const otherIdx = members.indices[m2];
      if (otherIdx === basinIdx) continue;
      idxArr[c] = otherIdx;
      distArr[c] = euclidean16DSq(
        table.embeddings, basinIdx * 16,
        table.embeddings, otherIdx * 16,
      );
      c++;
    }

    // Get top K nearest (simple sort for regions < 500, which covers nearly all cases)
    const topK = getTopK(distArr, idxArr, c, K);

    for (let j = 0; j < K; j++) {
      const offset = basinIdx * K + j;
      if (j < topK.length) {
        const neighborIdx = topK[j].idx;
        field.neighborIndices[offset] = neighborIdx;

        const dist = Math.sqrt(topK[j].distSq);
        const strength = (basins[basinIdx].mass * basins[neighborIdx].mass) / (dist * dist + 1e-6);
        const phase = wrapPhase(basins[basinIdx].phase - basins[neighborIdx].phase);
        const [re, im] = fromPolar(strength, phase);
        writeComplex(field.interactions, offset, re, im);
      } else {
        field.neighborIndices[offset] = EMPTY_SENTINEL;
        writeComplex(field.interactions, offset, 0, 0);
      }
    }
  }
}

interface DistPair { idx: number; distSq: number }

function getTopK(
  distances: Float32Array,
  indices: Uint32Array,
  count: number,
  K: number,
): DistPair[] {
  const pairs: DistPair[] = new Array(count);
  for (let i = 0; i < count; i++) {
    pairs[i] = { idx: indices[i], distSq: distances[i] };
  }
  // Deterministic: sort by distance, then by index ascending for ties
  pairs.sort((a, b) => a.distSq - b.distSq || a.idx - b.idx);
  return pairs.slice(0, K);
}

function buildGatewayGraph(
  table: BasinIndexTable,
  members: RegionMembers,
  basins: HierarchicalBasinInput[],
  numBasins: number,
  G: number,
): GatewayGraph {
  const totalGateways = NUM_REGIONS * G;
  const gatewaysByRegion = new Uint32Array(totalGateways).fill(EMPTY_SENTINEL);
  const gatewaysFlat = new Uint32Array(totalGateways).fill(EMPTY_SENTINEL);
  const interactions = new Float32Array(totalGateways * totalGateways * 2);
  const basinToGatewayIdx = new Int32Array(numBasins).fill(-1);

  let gwGlobal = 0;
  for (let r = 0; r < NUM_REGIONS; r++) {
    const start = members.offsets[r];
    const end = members.offsets[r + 1];
    const count = end - start;
    if (count === 0) {
      gwGlobal += G;
      continue;
    }

    // Score basins by activation count (traffic proxy)
    const scored: Array<{ idx: number; score: number }> = [];
    for (let m = start; m < end; m++) {
      const idx = members.indices[m];
      scored.push({ idx, score: basins[idx].activationCount + basins[idx].mass });
    }
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

    const numGw = Math.min(G, scored.length);
    for (let g = 0; g < G; g++) {
      const gwIdx = r * G + g;
      if (g < numGw) {
        const basinIdx = scored[g].idx;
        gatewaysByRegion[gwIdx] = basinIdx;
        gatewaysFlat[gwGlobal + g] = basinIdx;
        basinToGatewayIdx[basinIdx] = gwGlobal + g;
      }
    }
    gwGlobal += G;
  }

  return { gatewaysByRegion, gatewaysFlat, interactions, basinToGatewayIdx, G, totalGateways };
}

function computeGatewayInteractions(
  gw: GatewayGraph,
  table: BasinIndexTable,
  basins: HierarchicalBasinInput[],
): void {
  for (let a = 0; a < gw.totalGateways; a++) {
    const basinA = gw.gatewaysFlat[a];
    if (basinA === EMPTY_SENTINEL) continue;

    for (let b = a + 1; b < gw.totalGateways; b++) {
      const basinB = gw.gatewaysFlat[b];
      if (basinB === EMPTY_SENTINEL) continue;

      const dist = euclidean16D(table.embeddings, basinA * 16, table.embeddings, basinB * 16);
      const strength = (basins[basinA].mass * basins[basinB].mass) / (dist * dist + 1e-6);
      const phase = wrapPhase(basins[basinA].phase - basins[basinB].phase);
      const [re, im] = fromPolar(strength, phase);

      const idxAB = (a * gw.totalGateways + b) * 2;
      const idxBA = (b * gw.totalGateways + a) * 2;
      gw.interactions[idxAB] = re;
      gw.interactions[idxAB + 1] = im;
      gw.interactions[idxBA] = re;
      gw.interactions[idxBA + 1] = -im;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// HIERARCHICAL ORBITAL ENGINE
// ═══════════════════════════════════════════════════════════════════════

export class HierarchicalOrbitalEngine {
  private table!: BasinIndexTable;
  private regionMembers!: RegionMembers;
  private regionField!: RegionCentroidField;
  private intraField!: IntraRegionField;
  private gatewayGraph!: GatewayGraph;
  private fieldAccumulator!: Float32Array;
  private flags!: InvalidationFlags;
  private basins!: HierarchicalBasinInput[];
  private initialized = false;

  private K: number;
  private G: number;

  constructor(K: number = 50, G: number = 5) {
    this.K = K;
    this.G = G;
  }

  get isInitialized(): boolean { return this.initialized; }
  get numBasins(): number { return this.table?.numBasins ?? 0; }

  /** Reference to the basin index table. NOT a copy — shared substrate. */
  getBasinTable(): BasinIndexTable | null { return this.initialized ? this.table : null; }
  /** Reference to the CSR region members. NOT a copy — shared substrate. */
  getRegionMembers(): RegionMembers | null { return this.initialized ? this.regionMembers : null; }
  /** Reference to the input basins array. NOT a copy. */
  getBasins(): HierarchicalBasinInput[] | null { return this.initialized ? this.basins : null; }

  // ═════════════════════════════════════════════════════════════════════
  // INIT
  // ═════════════════════════════════════════════════════════════════════

  initialize(basins: HierarchicalBasinInput[]): void {
    const n = basins.length;
    this.basins = basins;

    // 1. Build integer index table
    this.table = buildBasinIndexTable(basins);

    // 2. Bootstrap region centroids from connectome coupling vectors
    const bootstrapCentroids = bootstrapRegionCentroids();

    // 3. Assign basins to regions
    assignAllBasinsToRegions(this.table, bootstrapCentroids);

    // 4. Build CSR region members
    this.regionMembers = buildRegionMembers(this.table);

    // 5. Compute region centroids, masses, phases
    this.regionField = buildRegionCentroidField(
      this.table, this.regionMembers, basins, bootstrapCentroids,
    );

    // 6. Compute region-to-region interactions
    computeRegionField(this.regionField);

    // 7. Build intra-region KNN
    this.intraField = buildIntraRegionField(n, this.K);
    for (let r = 0; r < NUM_REGIONS; r++) {
      computeIntraRegionKNN(this.table, this.intraField, this.regionMembers, basins, r);
    }

    // 8. Build gateway graph
    this.gatewayGraph = buildGatewayGraph(
      this.table, this.regionMembers, basins, n, this.G,
    );
    computeGatewayInteractions(this.gatewayGraph, this.table, basins);

    // 9. Allocate field accumulator
    this.fieldAccumulator = new Float32Array(n * 2);

    // 10. Init invalidation flags
    this.flags = {
      regionDirty: new Uint8Array(NUM_REGIONS),
      basinKNNDirty: new Uint8Array(n),
      gatewaysDirty: false,
      regionFieldDirty: false,
    };

    this.initialized = true;

    const totalEdges = NUM_REGIONS * NUM_REGIONS
      + n * this.K
      + this.gatewayGraph.totalGateways * this.gatewayGraph.totalGateways;
    const memBytes =
      n * this.K * 2 * 4                                                // intra interactions
      + n * this.K * 4                                                  // intra neighbor indices
      + NUM_REGIONS * NUM_REGIONS * 2 * 4                               // region field
      + this.gatewayGraph.totalGateways ** 2 * 2 * 4                    // gateway interactions
      + n * 16 * 4                                                      // embeddings
      + n * 4 * 2;                                                      // accumulator
    const memMB = (memBytes / 1024 / 1024).toFixed(1);
    const oldMemMB = (n * (n - 1) / 2 * 100 / 1024 / 1024).toFixed(0);

    console.log(`[ORBITAL] Hierarchical init: ${n} basins, ${NUM_REGIONS} regions, K=${this.K}, G=${this.G}`);
    console.log(`[ORBITAL] Memory: ~${memMB}MB (was ~${oldMemMB}MB)`);
    console.log(`[ORBITAL] Edges: ${totalEdges} (was ${(n * (n - 1) / 2).toLocaleString()})`);
    console.log(`[ORBITAL] Storage: Float32Array (re,im cartesian) + Uint32Array indices`);

    // Region distribution diagnostic
    const regionSizes: number[] = [];
    for (let r = 0; r < NUM_REGIONS; r++) {
      regionSizes.push(this.regionMembers.offsets[r + 1] - this.regionMembers.offsets[r]);
    }
    const maxRegion = Math.max(...regionSizes);
    const minRegion = Math.min(...regionSizes);
    const emptyRegions = regionSizes.filter(s => s === 0).length;
    console.log(
      `[ORBITAL] Region distribution: max=${maxRegion}, min=${minRegion}, empty=${emptyRegions}/${NUM_REGIONS}`,
    );
  }

  // ═════════════════════════════════════════════════════════════════════
  // PROPAGATE ACTIVATION (Three-Layer Field)
  // ═════════════════════════════════════════════════════════════════════

  /**
   * Propagate influence from a set of activated basins through the
   * three-layer hierarchical field. Returns per-basin complex influence.
   */
  propagateActivation(
    activatedBasinIds: string[],
  ): Float32Array {
    if (!this.initialized) return new Float32Array(0);

    // Zero the accumulator
    this.fieldAccumulator.fill(0);

    for (const id of activatedBasinIds) {
      const basinIdx = this.table.idToIndex.get(id);
      if (basinIdx === undefined) continue;
      this.propagateSingleBasin(basinIdx);
    }

    return this.fieldAccumulator;
  }

  private propagateSingleBasin(activatedBasin: number): void {
    const activatedRegion = this.table.indexToRegion[activatedBasin];
    const K = this.intraField.K;

    // Layer 2: Local influence (intra-region KNN)
    for (let j = 0; j < K; j++) {
      const offset = activatedBasin * K + j;
      const neighborIdx = this.intraField.neighborIndices[offset];
      if (neighborIdx === EMPTY_SENTINEL) break;
      const [re, im] = readComplex(this.intraField.interactions, offset);
      accumulateComplex(this.fieldAccumulator, neighborIdx, re, im);
    }

    // Layer 1: Global influence (region-to-region → gateways of target regions)
    const G = this.gatewayGraph.G;
    for (let otherRegion = 0; otherRegion < NUM_REGIONS; otherRegion++) {
      if (otherRegion === activatedRegion) continue;

      const fieldIdx = (activatedRegion * NUM_REGIONS + otherRegion) * 2;
      const re = this.regionField.rrField[fieldIdx];
      const im = this.regionField.rrField[fieldIdx + 1];
      if (re === 0 && im === 0) continue;

      // Distribute to gateways of target region
      for (let g = 0; g < G; g++) {
        const gwIdx = this.gatewayGraph.gatewaysByRegion[otherRegion * G + g];
        if (gwIdx === EMPTY_SENTINEL) break;
        accumulateComplex(this.fieldAccumulator, gwIdx, re / G, im / G);
      }
    }

    // Layer 3: Gateway-to-gateway (long-range links)
    const gwSelfIdx = this.gatewayGraph.basinToGatewayIdx[activatedBasin];
    if (gwSelfIdx >= 0) {
      const totalGw = this.gatewayGraph.totalGateways;
      for (let otherGw = 0; otherGw < totalGw; otherGw++) {
        if (otherGw === gwSelfIdx) continue;
        const gwBasinIdx = this.gatewayGraph.gatewaysFlat[otherGw];
        if (gwBasinIdx === EMPTY_SENTINEL) continue;

        const fieldIdx = (gwSelfIdx * totalGw + otherGw) * 2;
        const re = this.gatewayGraph.interactions[fieldIdx];
        const im = this.gatewayGraph.interactions[fieldIdx + 1];
        accumulateComplex(this.fieldAccumulator, gwBasinIdx, re, im);
      }
    }
  }

  // ═════════════════════════════════════════════════════════════════════
  // PUBLIC QUERY API (backward-compatible with OrbitalPropagationEngine)
  // ═════════════════════════════════════════════════════════════════════

  /**
   * Get the complex field influence for a specific basin (after propagation).
   * Returns [re, im] or [0, 0] if basin not found.
   */
  getBasinInfluence(basinId: string): [number, number] {
    const idx = this.table.idToIndex.get(basinId);
    if (idx === undefined) return [0, 0];
    return readComplex(this.fieldAccumulator, idx);
  }

  /**
   * Resolve a basin ID to its integer index (for callers that need it).
   */
  resolveIndex(basinId: string): number | undefined {
    return this.table.idToIndex.get(basinId);
  }

  /**
   * Get stats for diagnostics (replaces old getStats).
   */
  getStats(): {
    totalBasins: number;
    totalRegions: number;
    K: number;
    G: number;
    totalEdges: number;
    emptyRegions: number;
  } {
    if (!this.initialized) {
      return { totalBasins: 0, totalRegions: NUM_REGIONS, K: this.K, G: this.G, totalEdges: 0, emptyRegions: NUM_REGIONS };
    }
    let emptyRegions = 0;
    for (let r = 0; r < NUM_REGIONS; r++) {
      if (this.regionField.regionCounts[r] === 0) emptyRegions++;
    }
    return {
      totalBasins: this.table.numBasins,
      totalRegions: NUM_REGIONS,
      K: this.K,
      G: this.G,
      totalEdges: NUM_REGIONS * NUM_REGIONS
        + this.table.numBasins * this.K
        + this.gatewayGraph.totalGateways * this.gatewayGraph.totalGateways,
      emptyRegions,
    };
  }

  // ═════════════════════════════════════════════════════════════════════
  // INCREMENTAL UPDATE (for future use — dirty flag processing)
  // ═════════════════════════════════════════════════════════════════════

  markBasinDirty(basinId: string): void {
    const idx = this.table.idToIndex.get(basinId);
    if (idx === undefined) return;
    this.flags.basinKNNDirty[idx] = 1;
    this.flags.regionDirty[this.table.indexToRegion[idx]] = 1;
    this.flags.regionFieldDirty = true;
  }

  markGatewaysDirty(): void {
    this.flags.gatewaysDirty = true;
  }

  /**
   * Process dirty flags — recompute only what changed.
   * Call this periodically (e.g. every 100 ticks) or before propagation.
   */
  processDirtyFlags(): void {
    if (!this.initialized) return;

    // Recompute dirty region centroids
    for (let r = 0; r < NUM_REGIONS; r++) {
      if (!this.flags.regionDirty[r]) continue;

      const start = this.regionMembers.offsets[r];
      const end = this.regionMembers.offsets[r + 1];
      const count = end - start;
      if (count === 0) continue;

      // Recompute centroid
      for (let d = 0; d < 16; d++) this.regionField.centroids[r * 16 + d] = 0;
      this.regionField.masses[r] = 0;
      for (let m = start; m < end; m++) {
        const idx = this.regionMembers.indices[m];
        for (let d = 0; d < 16; d++) {
          this.regionField.centroids[r * 16 + d] += this.table.embeddings[idx * 16 + d];
        }
        this.regionField.masses[r] += this.basins[idx].mass;
      }
      for (let d = 0; d < 16; d++) {
        this.regionField.centroids[r * 16 + d] /= count;
      }

      // Recompute KNN for dirty basins in this region
      computeIntraRegionKNN(
        this.table, this.intraField, this.regionMembers, this.basins, r,
      );

      this.flags.regionDirty[r] = 0;
    }

    // Recompute region field if any region changed
    if (this.flags.regionFieldDirty) {
      computeRegionField(this.regionField);
      this.flags.regionFieldDirty = false;
    }

    // Recompute gateways if needed
    if (this.flags.gatewaysDirty) {
      const newGw = buildGatewayGraph(
        this.table, this.regionMembers, this.basins, this.table.numBasins, this.G,
      );
      computeGatewayInteractions(newGw, this.table, this.basins);
      this.gatewayGraph = newGw;
      this.flags.gatewaysDirty = false;
    }

    this.flags.basinKNNDirty.fill(0);
  }
}
