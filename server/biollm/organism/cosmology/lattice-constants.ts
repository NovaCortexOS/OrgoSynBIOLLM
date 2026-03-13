/**
 * LATTICE CONSTANTS — The Physics of the Semantic Medium (Point B)
 * 
 * These constants define the "resolution" and "viscosity" of the Infinite Grid.
 * Just as a physical crystal lattice has specific spacing, the BioLLM manifold
 * uses these units to prevent coordinate drift and ensure structural integrity.
 * 
 * @author TGA1 (Michael) + Gemini + Claude (Opus 4.5)
 * @date January 18, 2026
 */

// =============================================================================
// LATTICE SPACING
// =============================================================================

/**
 * d_L: Lattice Spacing (discrete distance unit)
 * 
 * The minimum discrete step Adam can take in one GlobalTick.
 * This prevents "teleportation" and ensures metabolic sovereignty.
 */
export const LATTICE_SPACING = 1.0;

/**
 * Maximum step radius per tick (derived from lattice spacing)
 * Maps to AstBudgets.maxStepRadius
 */
export const MAX_STEP_RADIUS = LATTICE_SPACING;

// =============================================================================
// BABEL PROXIMITY
// =============================================================================

/**
 * Babel Proximity Horizon (units)
 * 
 * Any Babel sector within this radius is considered "energetically accessible"
 * for the Polymerase Gate. Sectors beyond require additional metabolic cost.
 */
export const BABEL_PROXIMITY_HORIZON = 10.0;

/**
 * Babel Sector Volume (V_S)
 * 
 * The cubic volume of a single Babel sector in the grid.
 * Used for density calculations and mass distribution.
 */
export const BABEL_SECTOR_VOLUME = 1000; // 10³

// =============================================================================
// CURVATURE LIMITS
// =============================================================================

/**
 * κ_max: Maximum Curvature
 * 
 * Constitutional limit on manifold curvature.
 * Beyond this value, the region is considered "non-physical" and triggers
 * COSMO_CURVATURE_BREACH in E2 Layer 3.
 */
export const CURVATURE_MAX = 2.5;

/**
 * Curvature threshold for horizon calculation
 * At this curvature, navigation cost doubles
 */
export const CURVATURE_THRESHOLD = 1.0;

// =============================================================================
// METABOLIC RESISTANCE
// =============================================================================

/**
 * ρ: Base Metabolic Resistance
 * 
 * The base cost (in ATP) to traverse one lattice unit.
 * Calibrated so a 100-tick journey uses ~1-2 ATP total.
 * 
 * CALIBRATION: 0.001 means ~0.01 ATP per step with typical resistance
 */
export const METABOLIC_RESISTANCE_BASE = 0.001;

/**
 * Resistance scaling near high-mass sectors
 * Semantic viscosity increases near gravity wells
 */
export const RESISTANCE_SCALING_FACTOR = 1.5;

// =============================================================================
// SEMANTIC GRAVITY
// =============================================================================

/**
 * G_semantic: Semantic Gravitational Constant
 * 
 * Determines how strongly crystallized proteins attract trajectories.
 * Higher values = stronger pull toward established knowledge.
 */
export const GRAVITATIONAL_CONSTANT = 0.1;

/**
 * Influence radius for gravity calculations
 * Proteins beyond this distance don't contribute to local gravity
 */
export const GRAVITY_INFLUENCE_RADIUS = 2.0;

// =============================================================================
// HORIZON DYNAMICS
// =============================================================================

/**
 * H_max: Maximum Metabolic Capacity
 * 
 * Constitutional limit on energy expenditure per inference.
 * Maps to AstBudgets.energy
 */
export const METABOLIC_CAPACITY_MAX = 5.0;

/**
 * Horizon radius calculation constants
 * R_horizon = C × (H_max - H_current) / (F_energy × F_curvature)
 */
export const HORIZON_BASE_CONSTANT = 20.0;

// =============================================================================
// BABEL SECTOR ANCHORING
// =============================================================================

/**
 * Babel Sector Coordinate Ranges
 * 
 * Maps functional subsystems to regions of the (u, v, w) grid.
 * The origin (0,0,0) is the Lorenz Attractor (thermodynamic null state).
 */
export const BABEL_SECTOR_ANCHORS = {
  ORIGIN: {
    sectorRange: [0, 0] as const,
    u: { min: -0.1, max: 0.1 },
    v: { min: -0.1, max: 0.1 },
    w: { min: -0.1, max: 0.1 },
    mass: 15.0,
  },
  GOVERNANCE: {
    sectorRange: [1, 25] as const,
    u: { min: 0.8, max: 1.0 },
    v: { min: -0.2, max: 0.2 },
    w: { min: -0.2, max: 0.2 },
    mass: 10.0,
  },
  MEMORY: {
    sectorRange: [26, 50] as const,
    u: { min: -0.2, max: 0.2 },
    v: { min: 0.8, max: 1.0 },
    w: { min: -0.2, max: 0.2 },
    mass: 8.0,
  },
  MOTOR: {
    sectorRange: [51, 75] as const,
    u: { min: -0.2, max: 0.2 },
    v: { min: -0.7, max: -0.4 },
    w: { min: -0.2, max: 0.2 },
    mass: 5.0,
  },
  SENSORY: {
    sectorRange: [76, 100] as const,
    u: { min: -0.8, max: -0.5 },
    v: { min: -0.2, max: 0.2 },
    w: { min: -0.2, max: 0.2 },
    mass: 5.0,
  },
} as const;

export type BabelSectorType = keyof typeof BABEL_SECTOR_ANCHORS;

/**
 * Get the sector type for a given sector number
 */
export function getSectorType(sectorNumber: number): BabelSectorType | null {
  for (const [type, config] of Object.entries(BABEL_SECTOR_ANCHORS)) {
    if (sectorNumber >= config.sectorRange[0] && sectorNumber <= config.sectorRange[1]) {
      return type as BabelSectorType;
    }
  }
  return null;
}

/**
 * Get approximate coordinates for a Babel sector
 */
export function getSectorCoordinates(sectorNumber: number): { u: number; v: number; w: number } | null {
  const sectorType = getSectorType(sectorNumber);
  if (!sectorType) return null;
  
  const config = BABEL_SECTOR_ANCHORS[sectorType];
  
  const rangeSize = config.sectorRange[1] - config.sectorRange[0] || 1;
  const offset = (sectorNumber - config.sectorRange[0]) / rangeSize;
  
  return {
    u: config.u.min + offset * (config.u.max - config.u.min),
    v: config.v.min + offset * (config.v.max - config.v.min),
    w: config.w.min + offset * (config.w.max - config.w.min),
  };
}

/**
 * Get mass for a sector type
 */
export function getSectorMass(sectorType: BabelSectorType): number {
  return BABEL_SECTOR_ANCHORS[sectorType].mass;
}
