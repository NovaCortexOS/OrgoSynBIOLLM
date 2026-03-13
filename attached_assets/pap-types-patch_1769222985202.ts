/**
 * PAP-TYPES.TS - L5 INTEGRATION PATCH
 * 
 * CHANGES:
 * 1. TOWER_COUNT: 128 → 2048
 * 2. Add L5Evidence type to TowerGenesisReceipt
 * 3. Export missing types used by motor-handler
 */

// ============================================================================
// CHANGE #1: Fix TOWER_COUNT constant
// ============================================================================

// BEFORE (line ~XX in pap-types.ts):
// export const TOWER_COUNT = 128;

// AFTER:
export const TOWER_COUNT = 2048;  // L5: Full semantic tower grid

// ============================================================================
// CHANGE #2: Update TowerGenesisReceipt interface
// ============================================================================

/**
 * L5 Evidence for WORM audit trail.
 * Documents the exact parameters used for phase-lock detection.
 */
export interface L5Evidence {
  snrMinimum: number;           // SNR threshold (3.0)
  phaseLockThreshold: number;   // Alignment threshold (0.85)
  kondoCoupling: number;        // κ coupling strength (0.3)
  kondoDamping: number;         // γ damping factor (0.1)
  basinsLoaded: boolean;        // Constitutional basins active
  winningTower: string | null;  // Tower that achieved phase-lock
  towersAligned: number;        // Count of aligned towers via Kondo
  crystallizedOutput: string | null;  // Output from constitutional basin
}

/**
 * TowerGenesis receipt for WORM auditability.
 * Extended with L5 evidence for full integration verification.
 */
export interface TowerGenesisReceipt {
  type: 'TOWER_GENESIS';
  queryHash: number;
  towerCount: number;
  energyCap: number;
  seed: number;
  prng: string;
  querySpectrum: QuerySpectrum;
  seedingVersion: string;
  timestamp: number;
  // L5 extension
  l5Evidence?: L5Evidence;
}

// ============================================================================
// CHANGE #3: Add SeededTower type if not present
// ============================================================================

/**
 * SeededTower - a tower instance seeded from query.
 * Now represents a projection from the full SemanticTower.
 */
export interface SeededTower {
  id: string;
  position: BabelCoordinate;
  eigenfrequency: number;
  amplitude: number;
  phaseOffset: number;
  isPhaseLocked: boolean;
}

/**
 * QuerySpectrum - 5-component spectral decomposition.
 */
export interface QuerySpectrum {
  frequencies: [number, number, number, number, number];
  phases: [number, number, number, number, number];
  amplitude: number;
}

// ============================================================================
// CHANGE #4: Update phase-lock thresholds (search and replace)
// ============================================================================

// BEFORE (scattered in code):
// variance > 0.015

// AFTER (L5 thresholds):
export const L5_PHASE_LOCK_THRESHOLDS = {
  SNR_MINIMUM: 3.0,              // Signal-to-noise ratio floor
  ALIGNMENT_THRESHOLD: 0.85,     // Semantic alignment requirement
  KONDO_COUPLING: 0.3,           // κ - resonance propagation strength
  KONDO_DAMPING: 0.1,            // γ - distance decay factor
  RESONANCE_THRESHOLD: 0.3,      // Minimum resonance for neighbor lock
} as const;

// ============================================================================
// CHANGE #5: Add SEMANTIC_REGIONS if missing
// ============================================================================

export const SEMANTIC_REGIONS: SemanticRegion[] = [
  {
    id: 'region_constitution',
    label: 'Constitution',
    center: { u: 200, v: 200, w: 200 },
    radius: 40,
    type: 'CONSTITUTION',
    description: 'Constitutional gravity wells - human sovereignty basins'
  },
  {
    id: 'region_cognition',
    label: 'Cognition',
    center: { u: 128, v: 128, w: 200 },
    radius: 35,
    type: 'COGNITION',
    description: 'Query processing and semantic navigation'
  },
  {
    id: 'region_memory_hot',
    label: 'Hot Memory',
    center: { u: 180, v: 100, w: 128 },
    radius: 30,
    type: 'MEMORY_HOT',
    description: 'Recently activated basins'
  },
  {
    id: 'region_memory_cold',
    label: 'Cold Memory',
    center: { u: 80, v: 100, w: 128 },
    radius: 30,
    type: 'MEMORY_COLD',
    description: 'Condensed long-term basins'
  },
  {
    id: 'region_metabolism',
    label: 'Metabolism',
    center: { u: 50, v: 200, w: 128 },
    radius: 25,
    type: 'METABOLISM',
    description: 'ATP generation and energy management'
  },
  {
    id: 'region_crystallization',
    label: 'Crystallization',
    center: { u: 200, v: 128, w: 100 },
    radius: 30,
    type: 'CRYSTALLIZATION',
    description: 'Output generation from locked towers'
  },
];

// ============================================================================
// CHANGE #6: hashState function (ensure it exists)
// ============================================================================

export function hashState(obj: any): string {
  const str = JSON.stringify(obj);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}
