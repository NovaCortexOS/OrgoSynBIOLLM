/**
 * BioLLM Unified Geometry — Total Field
 * 
 * The total potential field Φ_total that governs all navigation.
 * This is the unified field that combines:
 *   - Constitutional Field (global, always present)
 *   - Box Boundary (topological barrier)
 *   - Three Chambers (deliberative modes)
 *   - Semantic Wells (regional attractors)
 *   - A2A Boundary Conditions (external influences)
 * 
 * Equation:
 *   Φ_total(x) = Φ_constitution(x) + Φ_box(x) + Φ_chambers(x) 
 *              + Σᵢ Φ_well,i(x) + Φ_A2A(x)
 */

import {
  ManifoldCoordinate,
  TangentVector,
  PotentialField,
  GravityWell,
  FalloffType,
  BoundaryCondition,
  Hash256,
} from '../types';

import {
  coord,
  tangent,
  distance,
  distanceSquared,
  subCoord,
  coordToTangent,
  addTangent,
  scaleTangent,
  magnitude,
  CONSTITUTIONAL_CENTER,
} from '../manifold/vector-math';

import {
  createConstitutionalField,
  computeConstitutionalPotential,
  computeConstitutionalGradient,
  CONSTITUTIONAL_ARTICLES,
} from '../constitution/constitutional-field';

import {
  computeBoxPotential,
  BOX_RADIUS,
} from '../box/box';

import {
  createThreeChambers,
  ThreeChambers,
} from '../chambers/three-chambers';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Default well localization factor */
const DEFAULT_WELL_LOCALIZATION = 2.0;

/** A2A boundary condition influence radius */
const A2A_INFLUENCE_RADIUS = 0.3;

/** A2A boundary condition strength */
const A2A_STRENGTH = 0.2;

// ═══════════════════════════════════════════════════════════════════════════
// SEMANTIC WELL IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a gravity well (semantic attractor).
 */
export function createGravityWell(
  id: string,
  center: ManifoldCoordinate,
  mass: number,
  radius: number,
  wellType: GravityWell['wellType'] = 'semantic',
  falloffType: FalloffType = 'inverse-square',
  isPrivileged: boolean = false
): GravityWell {
  const computePotential = createFalloffFunction(falloffType, mass, radius);
  
  return {
    id,
    wellType,
    center,
    mass,
    radius,
    isPrivileged,
    
    potential(x: ManifoldCoordinate): number {
      const d = distance(x, center);
      return computePotential(d);
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      const diff = subCoord(x, center);
      const d = distance(x, center);
      
      if (d < 1e-10) {
        return tangent(0, 0, 0);
      }
      
      // Numerical gradient
      const epsilon = 0.001;
      const dpotX = (computePotential(distance({ ...x, u: x.u + epsilon }, center)) -
                     computePotential(distance({ ...x, u: x.u - epsilon }, center))) / (2 * epsilon);
      const dpotV = (computePotential(distance({ ...x, v: x.v + epsilon }, center)) -
                     computePotential(distance({ ...x, v: x.v - epsilon }, center))) / (2 * epsilon);
      const dpotW = (computePotential(distance({ ...x, w: x.w + epsilon }, center)) -
                     computePotential(distance({ ...x, w: x.w - epsilon }, center))) / (2 * epsilon);
      
      return tangent(dpotX, dpotV, dpotW);
    },
  };
}

/**
 * Create a falloff function for a well type.
 */
function createFalloffFunction(
  type: FalloffType,
  mass: number,
  radius: number
): (d: number) => number {
  switch (type) {
    case 'inverse':
      // Φ = m / (1 + d/r)
      return (d: number) => mass / (1 + d / radius);
      
    case 'inverse-square':
      // Φ = m / (1 + (d/r)²)
      return (d: number) => mass / (1 + (d / radius) ** 2);
      
    case 'gaussian':
      // Φ = m · exp(-d²/r²)
      return (d: number) => mass * Math.exp(-(d ** 2) / (radius ** 2));
      
    case 'soft':
      // Φ = m / (1 + d·k) — soft, never-zero falloff
      return (d: number) => mass / (1 + d * 0.5);
      
    default:
      return (d: number) => mass / (1 + (d / radius) ** 2);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// A2A BOUNDARY CONDITION FIELD
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute potential from A2A boundary conditions.
 * 
 * Boundary conditions create temporary biases in the field.
 */
function computeA2APotential(
  x: ManifoldCoordinate,
  conditions: BoundaryCondition[]
): number {
  let potential = 0;
  
  for (const condition of conditions) {
    if (condition.regionBias) {
      // Create a potential that pushes toward the bias direction
      const biasDirection = condition.regionBias;
      const biasMagnitude = magnitude(biasDirection);
      
      if (biasMagnitude > 0.001) {
        // The bias creates a "tilt" in the potential landscape
        // Potential decreases in the bias direction
        potential -= A2A_STRENGTH * (
          biasDirection.du * (x.u - 0.5) +
          biasDirection.dv * (x.v - 0.5) +
          biasDirection.dw * (x.w - 0.5)
        );
      }
    }
  }
  
  return potential;
}

/**
 * Compute gradient from A2A boundary conditions.
 */
function computeA2AGradient(
  x: ManifoldCoordinate,
  conditions: BoundaryCondition[]
): TangentVector {
  let gradient = tangent(0, 0, 0);
  
  for (const condition of conditions) {
    if (condition.regionBias) {
      // The gradient is the negative of the bias (pushes toward bias direction)
      gradient = addTangent(
        gradient,
        scaleTangent(condition.regionBias, -A2A_STRENGTH)
      );
    }
  }
  
  return gradient;
}

// ═══════════════════════════════════════════════════════════════════════════
// TOTAL FIELD
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Total Field configuration.
 */
export interface TotalFieldConfig {
  /** Constitution hash */
  constitutionHash: Hash256;
  
  /** Additional semantic wells */
  wells?: GravityWell[];
  
  /** A2A boundary conditions */
  boundaryConditions?: BoundaryCondition[];
}

/**
 * Total Field interface.
 */
export interface TotalField extends PotentialField {
  /** Configuration */
  readonly config: TotalFieldConfig;
  
  /** Three Chambers system */
  readonly chambers: ThreeChambers;
  
  /** Add a semantic well */
  addWell(well: GravityWell): TotalField;
  
  /** Remove a semantic well */
  removeWell(wellId: string): TotalField;
  
  /** Update A2A boundary conditions */
  updateBoundaryConditions(conditions: BoundaryCondition[]): TotalField;
  
  /** Get all wells */
  getWells(): GravityWell[];
  
  /** Compute potential breakdown at a point */
  potentialBreakdown(x: ManifoldCoordinate): {
    constitutional: number;
    box: number;
    chambers: number;
    wells: number;
    a2a: number;
    total: number;
  };
}

/**
 * Create the Total Field.
 */
export function createTotalField(config: TotalFieldConfig): TotalField {
  const chambers = createThreeChambers();
  const wells = new Map<string, GravityWell>(
    (config.wells || []).map(w => [w.id, w])
  );
  let boundaryConditions = config.boundaryConditions || [];
  
  return buildTotalField(config, chambers, wells, boundaryConditions);
}

function buildTotalField(
  config: TotalFieldConfig,
  chambers: ThreeChambers,
  wells: Map<string, GravityWell>,
  boundaryConditions: BoundaryCondition[]
): TotalField {
  const computeWellsPotential = (x: ManifoldCoordinate): number => {
    let potential = 0;
    for (const well of wells.values()) {
      potential += well.potential(x);
    }
    return potential;
  };
  
  const computeWellsGradient = (x: ManifoldCoordinate): TangentVector => {
    let gradient = tangent(0, 0, 0);
    for (const well of wells.values()) {
      gradient = addTangent(gradient, well.gradient(x));
    }
    return gradient;
  };
  
  return {
    id: 'total-field',
    config,
    chambers,
    
    potential(x: ManifoldCoordinate): number {
      const constitutional = computeConstitutionalPotential(x);
      const box = computeBoxPotential(x);
      const chambersP = chambers.totalPotential(x);
      const wellsP = computeWellsPotential(x);
      const a2a = computeA2APotential(x, boundaryConditions);
      
      return constitutional + box + chambersP + wellsP + a2a;
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      // Don't include Box gradient — it's handled as collision
      const constitutional = computeConstitutionalGradient(x);
      const chambersG = chambers.totalGradient(x);
      const wellsG = computeWellsGradient(x);
      const a2a = computeA2AGradient(x, boundaryConditions);
      
      return addTangent(
        addTangent(constitutional, chambersG),
        addTangent(wellsG, a2a)
      );
    },
    
    addWell(well: GravityWell): TotalField {
      const newWells = new Map(wells);
      newWells.set(well.id, well);
      return buildTotalField(config, chambers, newWells, boundaryConditions);
    },
    
    removeWell(wellId: string): TotalField {
      const newWells = new Map(wells);
      newWells.delete(wellId);
      return buildTotalField(config, chambers, newWells, boundaryConditions);
    },
    
    updateBoundaryConditions(conditions: BoundaryCondition[]): TotalField {
      return buildTotalField(config, chambers, wells, conditions);
    },
    
    getWells(): GravityWell[] {
      return Array.from(wells.values());
    },
    
    potentialBreakdown(x: ManifoldCoordinate) {
      const constitutional = computeConstitutionalPotential(x);
      const box = computeBoxPotential(x);
      const chambersP = chambers.totalPotential(x);
      const wellsP = computeWellsPotential(x);
      const a2a = computeA2APotential(x, boundaryConditions);
      
      return {
        constitutional,
        box,
        chambers: chambersP,
        wells: wellsP,
        a2a,
        total: constitutional + box + chambersP + wellsP + a2a,
      };
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// STANDARD SEMANTIC WELLS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create standard paradigmatic wells.
 */
export function createParadigmaticWells(): GravityWell[] {
  return [
    createGravityWell(
      'paradigm-aristotelian',
      coord(0.7, 0.6, 0.5),
      0.4,
      0.15,
      'semantic',
      'gaussian'
    ),
    createGravityWell(
      'paradigm-scientific-method',
      coord(0.8, 0.4, 0.5),
      0.5,
      0.15,
      'semantic',
      'gaussian'
    ),
  ];
}

/**
 * Create standard domain wells.
 */
export function createDomainWells(): GravityWell[] {
  return [
    createGravityWell(
      'domain-mathematics',
      coord(0.9, 0.8, 0.3),
      0.3,
      0.12,
      'semantic',
      'inverse-square'
    ),
    createGravityWell(
      'domain-physics',
      coord(0.85, 0.6, 0.4),
      0.3,
      0.12,
      'semantic',
      'inverse-square'
    ),
    createGravityWell(
      'domain-biology',
      coord(0.6, 0.5, 0.6),
      0.3,
      0.12,
      'semantic',
      'inverse-square'
    ),
    createGravityWell(
      'domain-philosophy',
      coord(0.3, 0.85, 0.5),
      0.3,
      0.12,
      'semantic',
      'inverse-square'
    ),
  ];
}

/**
 * Create standard operational wells.
 */
export function createOperationalWells(): GravityWell[] {
  return [
    createGravityWell(
      'operational-memory',
      coord(0.4, 0.4, 0.4),
      0.25,
      0.1,
      'semantic',
      'inverse'
    ),
    createGravityWell(
      'operational-analysis',
      coord(0.75, 0.5, 0.5),
      0.25,
      0.1,
      'semantic',
      'inverse'
    ),
    createGravityWell(
      'operational-synthesis',
      coord(0.5, 0.7, 0.6),
      0.25,
      0.1,
      'semantic',
      'inverse'
    ),
  ];
}

/**
 * Create a transient well for current task focus.
 */
export function createTransientWell(
  center: ManifoldCoordinate,
  mass: number = 0.5,
  id: string = 'transient-task'
): GravityWell {
  return createGravityWell(
    id,
    center,
    mass,
    0.2,
    'transient',
    'gaussian'
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// FIELD ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Find local minima in the field (potential wells).
 */
export function findLocalMinima(
  field: TotalField,
  resolution: number = 10
): ManifoldCoordinate[] {
  const minima: ManifoldCoordinate[] = [];
  const step = 1 / resolution;
  
  for (let i = 1; i < resolution - 1; i++) {
    for (let j = 1; j < resolution - 1; j++) {
      for (let k = 1; k < resolution - 1; k++) {
        const x = coord(i * step, j * step, k * step);
        const potential = field.potential(x);
        
        // Check neighbors
        let isMinimum = true;
        for (const [di, dj, dk] of NEIGHBOR_OFFSETS) {
          const neighbor = coord(
            (i + di) * step,
            (j + dj) * step,
            (k + dk) * step
          );
          if (field.potential(neighbor) < potential) {
            isMinimum = false;
            break;
          }
        }
        
        if (isMinimum && isFinite(potential)) {
          minima.push(x);
        }
      }
    }
  }
  
  return minima;
}

const NEIGHBOR_OFFSETS = [
  [-1, 0, 0], [1, 0, 0],
  [0, -1, 0], [0, 1, 0],
  [0, 0, -1], [0, 0, 1],
];

/**
 * Compute the Laplacian of the field (curvature).
 */
export function computeLaplacian(
  field: TotalField,
  x: ManifoldCoordinate,
  epsilon: number = 0.01
): number {
  const f0 = field.potential(x);
  
  const fpu = field.potential({ ...x, u: x.u + epsilon });
  const fmu = field.potential({ ...x, u: x.u - epsilon });
  const fpv = field.potential({ ...x, v: x.v + epsilon });
  const fmv = field.potential({ ...x, v: x.v - epsilon });
  const fpw = field.potential({ ...x, w: x.w + epsilon });
  const fmw = field.potential({ ...x, w: x.w - epsilon });
  
  // Second derivatives
  const d2u = (fpu + fmu - 2 * f0) / (epsilon ** 2);
  const d2v = (fpv + fmv - 2 * f0) / (epsilon ** 2);
  const d2w = (fpw + fmw - 2 * f0) / (epsilon ** 2);
  
  return d2u + d2v + d2w;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  DEFAULT_WELL_LOCALIZATION,
  A2A_INFLUENCE_RADIUS,
  A2A_STRENGTH,
};
