// ═══════════════════════════════════════════════════════════════════════════════
// ORBITAL PROPAGATION ENGINE
// The Third Degree of Freedom: Wave Shape Through Tower Geometry
// ═══════════════════════════════════════════════════════════════════════════════
//
// v2: Hierarchical Complex Gravity (February 2026)
//
// Replaced the O(n²) all-pairs distance map with a three-layer hierarchical
// field using interleaved complex Float32Arrays and Uint32 integer indices.
//
// Three layers:
//   Layer 1: Region Centroid Field (79×79, ~56KB)
//   Layer 2: Intra-Region KNN (n × K=50, ~2.9MB)
//   Layer 3: Gateway Graph (395×395, ~1.3MB)
//
// Total: ~4.7MB at ~5,000 basins (was ~2GB with all-pairs).
//
// THE THREE DEGREES OF FREEDOM:
//
//   1. CHARGE (exists) = Activation strength
//   2. SPIN (exists) = Kuramoto phase
//   3. ORBITAL (this file) = Wave propagation shape
//
// ═══════════════════════════════════════════════════════════════════════════════


import {
  HierarchicalOrbitalEngine,
  type HierarchicalBasinInput,
} from '../organism/dynamics/hierarchical-orbital';

import { complexMagnitude, complexPhase, wrapPhase } from '../organism/dynamics/complex-field';


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES (preserved for backward compatibility)
// ═══════════════════════════════════════════════════════════════════════════════

export interface Tower {
  towerId: number;
  x: number;
  y: number;
  zLevels: number;
  kuramotoPhase: number;
  kuramotoFrequency: number;
}

export interface SpatialBasin {
  basinId: string;
  label: string;
  towerX: number;
  towerY: number;
  zLevel: number;
  mass: number;
  screeningRadius: number;
  corridors: Array<{
    targetBasinId: string;
    strength: number;
  }>;
  /** 16D embedding for hierarchical KNN. Optional for backward compat. */
  vector16d?: Float32Array | null;
  /** Socratic phase angle for complex field. Defaults to 0. */
  phase?: number;
  /** Activation count for gateway selection. Defaults to 0. */
  activationCount?: number;
}

export interface QueryOrigin {
  u: number;
  v: number;
  w: number;
  entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
  sourceVoice: 'REASONER' | 'REFLECTOR';
}

export interface OrbitalSignature {
  basinId: string;
  horizontalAmplitude: number;
  verticalAmplitude: number;
  corridorAmplitude: number;
  totalAmplitude: number;
  phase: number;
  arrivalDirection: number;
  constructiveInterference: number;
  destructiveInterference: number;
  netInterference: number;
  isScreened: boolean;
  screeningStrength: number;
}

export interface PropagationResult {
  orbitals: Map<string, OrbitalSignature>;
  totalConstructiveNodes: number;
  totalDestructiveNodes: number;
  wavefrontReach: number;
  dominantDirection: 'VERTICAL' | 'HORIZONTAL' | 'MIXED';
  propagationSteps: number;
  interferenceMap: Array<{
    basinA: string;
    basinB: string;
    interferenceType: 'CONSTRUCTIVE' | 'DESTRUCTIVE';
    magnitude: number;
  }>;
}

export interface OrbitalConfig {
  horizontalSpeed: number;
  verticalSpeed: number;
  corridorSpeed: number;
  horizontalDecay: number;
  verticalDecay: number;
  corridorDecay: number;
  kondoTemperatureScale: number;
  screeningCloudBase: number;
  rkkyOscillationFreq: number;
  rkkyDecay: number;
  maxInteractionDistance: number;
  phaseCoherenceWeight: number;
  maxPropagationSteps: number;
  amplitudeFloor: number;
  maxWavefrontTowers: number;
  voiceKernels: {
    REASONER: { horizontalDecay: number; verticalDecay: number; corridorDecay: number };
    REFLECTOR: { horizontalDecay: number; verticalDecay: number; corridorDecay: number };
  };
}

const DEFAULT_ORBITAL_CONFIG: OrbitalConfig = {
  horizontalSpeed: 2.0,
  verticalSpeed: 0.8,
  corridorSpeed: 3.0,
  horizontalDecay: 0.15,
  verticalDecay: 0.08,
  corridorDecay: 0.05,
  kondoTemperatureScale: 2.0,
  screeningCloudBase: 3.0,
  rkkyOscillationFreq: 1.2,
  rkkyDecay: 0.3,
  maxInteractionDistance: 15.0,
  phaseCoherenceWeight: 0.6,
  maxPropagationSteps: 5,
  amplitudeFloor: 0.01,
  maxWavefrontTowers: 200,
  voiceKernels: {
    REASONER:  { horizontalDecay: 0.08, verticalDecay: 0.25, corridorDecay: 0.05 },
    REFLECTOR: { horizontalDecay: 0.25, verticalDecay: 0.08, corridorDecay: 0.05 },
  },
};


// ═══════════════════════════════════════════════════════════════════════════════
// ORBITAL PROPAGATION ENGINE (v2 — Hierarchical Delegation)
// ═══════════════════════════════════════════════════════════════════════════════

export class OrbitalPropagationEngine {
  private config: OrbitalConfig;
  private hierarchical: HierarchicalOrbitalEngine;
  private basinIndex: Map<string, SpatialBasin> = new Map();
  private towerCount = 0;

  constructor(config?: Partial<OrbitalConfig>) {
    this.config = { ...DEFAULT_ORBITAL_CONFIG, ...config };
    this.hierarchical = new HierarchicalOrbitalEngine(50, 5);
  }

  // ═════════════════════════════════════════════════════════════════════
  // INITIALIZE
  // ═════════════════════════════════════════════════════════════════════

  public initialize(towers: Tower[], basins: SpatialBasin[]): void {
    this.towerCount = towers.length;
    this.basinIndex.clear();
    for (const b of basins) this.basinIndex.set(b.basinId, b);

    // Convert SpatialBasin[] → HierarchicalBasinInput[]
    const hierarchicalBasins: HierarchicalBasinInput[] = basins.map(b => ({
      id: b.basinId,
      vector16d: b.vector16d ?? null,
      mass: b.mass,
      phase: b.phase ?? 0,
      activationCount: b.activationCount ?? 0,
    }));

    this.hierarchical.initialize(hierarchicalBasins);
  }

  // ═════════════════════════════════════════════════════════════════════
  // PROPAGATE (backward-compatible API)
  // ═════════════════════════════════════════════════════════════════════

  public propagate(
    origin: QueryOrigin,
    basinEntries: Array<{ basinId: string; logit: number; probability: number }>,
    systemTemperature: number,
    kuramotoPhases: Map<string, number>,
  ): PropagationResult {
    if (!this.hierarchical.isInitialized) {
      return emptyPropagationResult();
    }

    const orbitals = new Map<string, OrbitalSignature>();
    const interferenceMap: PropagationResult['interferenceMap'] = [];
    let totalConstructive = 0;
    let totalDestructive = 0;
    let maxReach = 0;
    let totalHorizontal = 0;
    let totalVertical = 0;

    const voice = origin.sourceVoice as 'REASONER' | 'REFLECTOR' | undefined;

    // Step 1: Direct propagation from query origin to each basin
    for (const entry of basinEntries) {
      const basin = this.basinIndex.get(entry.basinId);
      if (!basin) continue;

      const horizontal = this.computeHorizontalPropagation(origin, basin, voice);
      const vertical = this.computeVerticalPropagation(origin, basin, voice);
      const corridor = this.computeCorridorPropagation(origin, basin);

      totalHorizontal += horizontal;
      totalVertical += vertical;

      const towerKey = `${basin.towerX},${basin.towerY}`;
      const towerPhase = kuramotoPhases.get(towerKey) || 0;
      const propagationPhase = this.computePhaseAtBasin(origin, basin);
      const arrivalPhase = (propagationPhase + towerPhase) % (2 * Math.PI);

      const dx = basin.towerX - origin.u;
      const dy = basin.towerY - origin.v;
      const arrivalDirection = Math.atan2(dy, dx);
      const dist = Math.sqrt(dx * dx + dy * dy + (basin.zLevel - origin.w) ** 2);
      if (dist > maxReach) maxReach = dist;

      const kondo = this.computeKondoScreening(basin, systemTemperature);

      orbitals.set(basin.basinId, {
        basinId: basin.basinId,
        horizontalAmplitude: horizontal,
        verticalAmplitude: vertical,
        corridorAmplitude: corridor,
        totalAmplitude: horizontal + vertical + corridor,
        phase: arrivalPhase,
        arrivalDirection,
        constructiveInterference: 0,
        destructiveInterference: 0,
        netInterference: 0,
        isScreened: kondo.isScreened,
        screeningStrength: kondo.strength,
      });
    }

    // Step 2: Hierarchical interference (replaces O(n²) all-pairs RKKY)
    const activatedIds = basinEntries
      .filter(e => {
        const o = orbitals.get(e.basinId);
        return o && o.totalAmplitude >= this.config.amplitudeFloor;
      })
      .map(e => e.basinId);

    const fieldAccumulator = this.hierarchical.propagateActivation(activatedIds);

    // Map complex field influence back to constructive/destructive interference
    for (const [id, orbital] of orbitals) {
      const idx = this.hierarchical.resolveIndex(id);
      if (idx === undefined) continue;

      const re = fieldAccumulator[idx * 2];
      const im = fieldAccumulator[idx * 2 + 1];
      const magnitude = complexMagnitude(re, im);
      const fieldPhase = complexPhase(re, im);

      // Phase alignment between field influence and basin's arrival phase
      const alignment = Math.cos(wrapPhase(fieldPhase - orbital.phase));

      if (alignment > 0) {
        orbital.constructiveInterference = magnitude * alignment;
        totalConstructive++;
      } else {
        orbital.destructiveInterference = magnitude * Math.abs(alignment);
        totalDestructive++;
      }
    }

    // Step 3: Finalize orbitals
    for (const orbital of orbitals.values()) {
      orbital.netInterference = orbital.constructiveInterference - orbital.destructiveInterference;
      const kondoBoost = orbital.isScreened ? (1 + orbital.screeningStrength * 0.5) : 1.0;
      orbital.totalAmplitude = Math.max(
        0,
        (orbital.horizontalAmplitude + orbital.verticalAmplitude + orbital.corridorAmplitude
          + orbital.netInterference) * kondoBoost,
      );
    }

    // Build interference map (top 50 for diagnostics)
    const sortedOrbitals = Array.from(orbitals.values())
      .filter(o => Math.abs(o.netInterference) > 0.01)
      .sort((a, b) => Math.abs(b.netInterference) - Math.abs(a.netInterference))
      .slice(0, 50);

    for (let i = 0; i < sortedOrbitals.length - 1; i++) {
      const a = sortedOrbitals[i];
      const b = sortedOrbitals[i + 1];
      if (!b) break;
      interferenceMap.push({
        basinA: a.basinId,
        basinB: b.basinId,
        interferenceType: a.netInterference > 0 ? 'CONSTRUCTIVE' : 'DESTRUCTIVE',
        magnitude: Math.abs(a.netInterference),
      });
    }

    let dominantDirection: PropagationResult['dominantDirection'];
    const hRatio = totalHorizontal / (totalHorizontal + totalVertical + 0.001);
    if (hRatio > 0.65) dominantDirection = 'HORIZONTAL';
    else if (hRatio < 0.35) dominantDirection = 'VERTICAL';
    else dominantDirection = 'MIXED';

    const kernel = voice ? this.config.voiceKernels[voice] : null;
    if (kernel) {
      console.log(
        `[ORBITAL] Voice=${voice} kernel: hDecay=${kernel.horizontalDecay}, vDecay=${kernel.verticalDecay} ` +
        `→ H=${totalHorizontal.toFixed(2)}, V=${totalVertical.toFixed(2)}, direction=${dominantDirection}`,
      );
    }

    return {
      orbitals,
      totalConstructiveNodes: totalConstructive,
      totalDestructiveNodes: totalDestructive,
      wavefrontReach: maxReach,
      dominantDirection,
      propagationSteps: 1,
      interferenceMap,
    };
  }

  // ═════════════════════════════════════════════════════════════════════
  // APPLY ORBITALS TO PROBABILITY FIELD (unchanged)
  // ═════════════════════════════════════════════════════════════════════

  public applyToField(
    fieldEntries: Array<{ basinId: string; logit: number; probability: number }>,
    propagation: PropagationResult,
    orbitalWeight: number = 1.0,
  ): Array<{ basinId: string; orbitalAdjustment: number }> {
    const adjustments: Array<{ basinId: string; orbitalAdjustment: number }> = [];

    for (const entry of fieldEntries) {
      const orbital = propagation.orbitals.get(entry.basinId);
      if (!orbital) {
        adjustments.push({ basinId: entry.basinId, orbitalAdjustment: 0 });
        continue;
      }

      const maxAmplitude = Math.max(
        ...Array.from(propagation.orbitals.values()).map(o => o.totalAmplitude),
        0.001,
      );
      const normalizedAmplitude = orbital.totalAmplitude / maxAmplitude;
      const interferenceContribution = orbital.netInterference * 0.5;
      const screeningContribution = orbital.isScreened ? orbital.screeningStrength * 0.3 : 0;

      let directionalBonus = 0;
      if (orbital.horizontalAmplitude > orbital.verticalAmplitude &&
          propagation.dominantDirection === 'HORIZONTAL') {
        directionalBonus = 0.1;
      } else if (orbital.verticalAmplitude > orbital.horizontalAmplitude &&
                 propagation.dominantDirection === 'VERTICAL') {
        directionalBonus = 0.1;
      }

      const orbitalAdjustment = orbitalWeight * (
        normalizedAmplitude * 1.0 +
        interferenceContribution +
        screeningContribution +
        directionalBonus
      );

      adjustments.push({ basinId: entry.basinId, orbitalAdjustment });
      entry.logit += orbitalAdjustment;
    }

    return adjustments;
  }

  // ═════════════════════════════════════════════════════════════════════
  // DIRECT PROPAGATION CHANNELS (preserved from v1)
  // ═════════════════════════════════════════════════════════════════════

  private computeHorizontalPropagation(
    origin: QueryOrigin, basin: SpatialBasin, voice?: 'REASONER' | 'REFLECTOR',
  ): number {
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);
    const decay = voice && this.config.voiceKernels[voice]
      ? this.config.voiceKernels[voice].horizontalDecay
      : this.config.horizontalDecay;
    const amplitude = Math.exp(-decay * horizontalDist);
    const zMismatch = Math.abs(basin.zLevel - origin.w);
    const zPenalty = Math.exp(-0.3 * zMismatch);
    return amplitude * zPenalty;
  }

  private computeVerticalPropagation(
    origin: QueryOrigin, basin: SpatialBasin, voice?: 'REASONER' | 'REFLECTOR',
  ): number {
    const zDist = Math.abs(basin.zLevel - origin.w);
    const decay = voice && this.config.voiceKernels[voice]
      ? this.config.voiceKernels[voice].verticalDecay
      : this.config.verticalDecay;
    const amplitude = Math.exp(-decay * zDist);
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);
    const sameTowerBonus = horizontalDist < 1.0 ? 1.5 : 1.0;
    const hPenalty = Math.exp(-0.2 * horizontalDist);
    return amplitude * sameTowerBonus * hPenalty;
  }

  private computeCorridorPropagation(origin: QueryOrigin, basin: SpatialBasin): number {
    let maxCorridorAmplitude = 0;
    for (const corridor of basin.corridors) {
      const sourceBasin = this.basinIndex.get(corridor.targetBasinId);
      if (!sourceBasin) continue;
      const dx = sourceBasin.towerX - origin.u;
      const dy = sourceBasin.towerY - origin.v;
      const dz = sourceBasin.zLevel - origin.w;
      const distToOrigin = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const originProximity = Math.exp(-0.1 * distToOrigin);
      const corridorAmplitude = corridor.strength * originProximity *
        Math.exp(-this.config.corridorDecay * distToOrigin);
      if (corridorAmplitude > maxCorridorAmplitude) {
        maxCorridorAmplitude = corridorAmplitude;
      }
    }
    return maxCorridorAmplitude;
  }

  private computeKondoScreening(
    basin: SpatialBasin, systemTemperature: number,
  ): { isScreened: boolean; strength: number } {
    const kondoTemp = basin.mass * this.config.kondoTemperatureScale;
    if (systemTemperature >= kondoTemp) return { isScreened: false, strength: 0 };
    const ratio = systemTemperature / kondoTemp;
    const strength = 1 / (1 + Math.exp(10 * (ratio - 0.7)));
    return { isScreened: true, strength };
  }

  private computePhaseAtBasin(origin: QueryOrigin, basin: SpatialBasin): number {
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const dz = basin.zLevel - origin.w;
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);
    const verticalDist = Math.abs(dz);
    const horizontalPhase = horizontalDist * (2 * Math.PI / (this.config.horizontalSpeed * 5));
    const verticalPhase = verticalDist * (2 * Math.PI / (this.config.verticalSpeed * 5));
    return (horizontalPhase + verticalPhase) % (2 * Math.PI);
  }

  // ═════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════

  public getStats(): {
    totalTowers: number;
    totalBasins: number;
    interactingPairs: number;
    config: OrbitalConfig;
  } {
    const hStats = this.hierarchical.getStats();
    return {
      totalTowers: this.towerCount,
      totalBasins: hStats.totalBasins,
      interactingPairs: hStats.totalEdges,
      config: { ...this.config },
    };
  }

  public describeOrbital(orbital: OrbitalSignature): string {
    const direction = orbital.horizontalAmplitude > orbital.verticalAmplitude
      ? 'lateral association'
      : 'abstraction shift';
    const interference = orbital.netInterference > 0.1
      ? `constructive (+${orbital.netInterference.toFixed(2)})`
      : orbital.netInterference < -0.1
        ? `destructive (${orbital.netInterference.toFixed(2)})`
        : 'neutral';
    const screening = orbital.isScreened
      ? `Kondo-screened (${(orbital.screeningStrength * 100).toFixed(0)}%)`
      : 'unscreened';
    return `[ORBITAL] ${orbital.basinId}: amplitude=${orbital.totalAmplitude.toFixed(3)} ` +
      `via ${direction}, ${interference}, ${screening}`;
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════════════════

let globalOrbitalEngine: OrbitalPropagationEngine | null = null;

export function getOrbitalEngine(): OrbitalPropagationEngine {
  if (!globalOrbitalEngine) {
    globalOrbitalEngine = new OrbitalPropagationEngine();
    console.log('[ORBITAL] Initialized global OrbitalPropagationEngine (v2 hierarchical)');
  }
  return globalOrbitalEngine;
}

export function initializeOrbitalEngine(config?: Partial<OrbitalConfig>): OrbitalPropagationEngine {
  globalOrbitalEngine = new OrbitalPropagationEngine(config);
  return globalOrbitalEngine;
}


// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function emptyPropagationResult(): PropagationResult {
  return {
    orbitals: new Map(),
    totalConstructiveNodes: 0,
    totalDestructiveNodes: 0,
    wavefrontReach: 0,
    dominantDirection: 'MIXED',
    propagationSteps: 0,
    interferenceMap: [],
  };
}
