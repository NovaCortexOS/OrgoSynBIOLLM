/**
 * BioLLM Unified Geometry — Navigation
 * 
 * Navigation through the semantic manifold, following geodesics bent
 * by the Constitutional Field and regional potential wells.
 * 
 * Key Principle: All navigation is INFLUENCED by the constitutional field.
 * There is no "unaligned" movement — every trajectory feels constitutional gravity.
 * 
 * Equation of motion: m·d²x/dt² = -∇Φ_total(x) + F_ext(t) + η(t)
 * 
 * Where:
 *   Φ_total — Total potential (constitution + chambers + wells)
 *   F_ext   — External forces (queries, commands)
 *   η       — Noise term (Lorenz-derived exploration)
 */

import {
  ManifoldCoordinate,
  TangentVector,
  NavigationState,
  Geodesic,
  ChamberType,
} from '../types';

import {
  coord,
  tangent,
  distance,
  distanceSquared,
  subCoord,
  addCoord,
  scaleCoord,
  coordToTangent,
  applyTangent,
  magnitude,
  magnitudeSquared,
  normalize,
  scaleTangent,
  addTangent,
  subTangent,
  dot,
  clampCoord,
  CONSTITUTIONAL_CENTER,
} from '../manifold/vector-math';

import {
  computeConstitutionalPotential,
  computeConstitutionalGradient,
  computeConstitutionalAlignment,
  bendTrajectory,
} from '../constitution/constitutional-field';

import {
  computeBoxPotential,
  handleBoxCollision,
  BOX_RADIUS,
} from '../box/box';

import {
  createThreeChambers,
  ThreeChambers,
  getChamberCenter,
} from '../chambers/three-chambers';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Default mass for navigation dynamics */
const DEFAULT_MASS = 1.0;

/** Damping coefficient (energy dissipation) */
const DAMPING = 0.1;

/** Integration time step */
const DEFAULT_DT = 0.01;

/** Maximum velocity magnitude */
const MAX_VELOCITY = 0.5;

/** Minimum velocity for movement */
const MIN_VELOCITY = 0.001;

/** Geodesic waypoint spacing */
const WAYPOINT_SPACING = 0.05;

/** Maximum geodesic iterations */
const MAX_GEODESIC_ITERATIONS = 1000;

// ═══════════════════════════════════════════════════════════════════════════
// POTENTIAL FIELD
// ═══════════════════════════════════════════════════════════════════════════

/** Three Chambers singleton */
let threeChambers: ThreeChambers | null = null;

function getThreeChambers(): ThreeChambers {
  if (!threeChambers) {
    threeChambers = createThreeChambers();
  }
  return threeChambers;
}

/**
 * Compute total potential at a point.
 * 
 * Φ_total = Φ_constitution + Φ_chambers + Φ_box
 */
export function computeTotalPotential(x: ManifoldCoordinate): number {
  const constitutional = computeConstitutionalPotential(x);
  const chambers = getThreeChambers().totalPotential(x);
  const box = computeBoxPotential(x);
  
  return constitutional + chambers + box;
}

/**
 * Compute total gradient at a point.
 * 
 * ∇Φ_total = ∇Φ_constitution + ∇Φ_chambers
 * (Box gradient is handled separately as collision)
 */
export function computeTotalGradient(x: ManifoldCoordinate): TangentVector {
  const constitutional = computeConstitutionalGradient(x);
  const chambers = getThreeChambers().totalGradient(x);
  
  return addTangent(constitutional, chambers);
}

// ═══════════════════════════════════════════════════════════════════════════
// EQUATIONS OF MOTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute acceleration from potential gradient and damping.
 * 
 * a = -∇Φ/m - γv + F_ext/m
 */
export function computeAcceleration(
  position: ManifoldCoordinate,
  velocity: TangentVector,
  externalForce: TangentVector = tangent(0, 0, 0),
  mass: number = DEFAULT_MASS,
  damping: number = DAMPING
): TangentVector {
  // Potential gradient force
  const gradientForce = scaleTangent(computeTotalGradient(position), -1);
  
  // Damping force
  const dampingForce = scaleTangent(velocity, -damping);
  
  // Total force
  const totalForce = addTangent(
    addTangent(gradientForce, dampingForce),
    externalForce
  );
  
  // Acceleration
  return scaleTangent(totalForce, 1 / mass);
}

/**
 * Take one integration step using velocity Verlet.
 */
export function integrationStep(
  position: ManifoldCoordinate,
  velocity: TangentVector,
  externalForce: TangentVector = tangent(0, 0, 0),
  dt: number = DEFAULT_DT,
  mass: number = DEFAULT_MASS
): { position: ManifoldCoordinate; velocity: TangentVector } {
  // Current acceleration
  const a0 = computeAcceleration(position, velocity, externalForce, mass);
  
  // New position: x' = x + v·dt + 0.5·a·dt²
  let newPosition = applyTangent(position, velocity, dt);
  newPosition = applyTangent(newPosition, a0, 0.5 * dt * dt);
  
  // Handle Box collision
  const collision = handleBoxCollision(position, newPosition);
  if (collision.blocked) {
    newPosition = collision.newTarget;
  }
  
  // Clamp to manifold bounds
  newPosition = clampCoord(newPosition);
  
  // New acceleration at new position
  const a1 = computeAcceleration(newPosition, velocity, externalForce, mass);
  
  // New velocity: v' = v + 0.5·(a0 + a1)·dt
  let newVelocity = addTangent(velocity, scaleTangent(addTangent(a0, a1), 0.5 * dt));
  
  // Clamp velocity
  const velMag = magnitude(newVelocity);
  if (velMag > MAX_VELOCITY) {
    newVelocity = scaleTangent(newVelocity, MAX_VELOCITY / velMag);
  }
  
  // Apply minimum velocity threshold
  if (velMag < MIN_VELOCITY) {
    newVelocity = tangent(0, 0, 0);
  }
  
  return { position: newPosition, velocity: newVelocity };
}

// ═══════════════════════════════════════════════════════════════════════════
// GEODESIC COMPUTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute a geodesic from start to end through the potential field.
 * 
 * The geodesic is the path of minimum "action" — it naturally bends
 * toward potential wells (like the constitutional center).
 */
export function computeGeodesic(
  start: ManifoldCoordinate,
  end: ManifoldCoordinate,
  options?: {
    maxIterations?: number;
    convergenceThreshold?: number;
    dt?: number;
  }
): Geodesic {
  const {
    maxIterations = MAX_GEODESIC_ITERATIONS,
    convergenceThreshold = 0.01,
    dt = DEFAULT_DT,
  } = options || {};
  
  const waypoints: ManifoldCoordinate[] = [start];
  let position = start;
  
  // Initial velocity toward target
  const initialDirection = coordToTangent(subCoord(end, start));
  let velocity = scaleTangent(normalize(initialDirection), 0.1);
  
  // External force: gentle pull toward destination
  const pullStrength = 0.05;
  
  let totalLength = 0;
  let totalConstitutionalInfluence = 0;
  let iterations = 0;
  
  while (iterations < maxIterations) {
    iterations++;
    
    // Compute external force toward destination
    const toEnd = coordToTangent(subCoord(end, position));
    const distToEnd = magnitude(toEnd);
    
    if (distToEnd < convergenceThreshold) {
      // Close enough — add final point
      waypoints.push(end);
      break;
    }
    
    const pullDirection = scaleTangent(toEnd, pullStrength / distToEnd);
    
    // Integration step
    const result = integrationStep(position, velocity, pullDirection, dt);
    
    // Track length and constitutional influence
    const stepLength = distance(position, result.position);
    totalLength += stepLength;
    totalConstitutionalInfluence += computeConstitutionalPotential(position) * stepLength;
    
    // Update state
    position = result.position;
    velocity = result.velocity;
    
    // Add waypoint if sufficient distance traveled
    const lastWaypoint = waypoints[waypoints.length - 1];
    if (distance(position, lastWaypoint) >= WAYPOINT_SPACING) {
      waypoints.push(position);
    }
  }
  
  // Ensure end is included
  if (distance(waypoints[waypoints.length - 1], end) > convergenceThreshold) {
    waypoints.push(end);
    totalLength += distance(position, end);
  }
  
  // Normalize constitutional influence
  const avgConstitutionalInfluence = totalLength > 0 
    ? totalConstitutionalInfluence / totalLength 
    : 0;
  
  return {
    start,
    end,
    waypoints,
    length: totalLength,
    constitutionalInfluence: avgConstitutionalInfluence,
  };
}

/**
 * Compute a straight-line path (ignoring potential field).
 * Used for comparison and as initial guess for geodesics.
 */
export function computeStraightPath(
  start: ManifoldCoordinate,
  end: ManifoldCoordinate,
  numWaypoints: number = 10
): Geodesic {
  const waypoints: ManifoldCoordinate[] = [];
  
  for (let i = 0; i <= numWaypoints; i++) {
    const t = i / numWaypoints;
    waypoints.push(coord(
      start.u + t * (end.u - start.u),
      start.v + t * (end.v - start.v),
      start.w + t * (end.w - start.w)
    ));
  }
  
  // Compute length and constitutional influence along path
  let totalLength = 0;
  let totalConstitutionalInfluence = 0;
  
  for (let i = 1; i < waypoints.length; i++) {
    const stepLength = distance(waypoints[i - 1], waypoints[i]);
    totalLength += stepLength;
    totalConstitutionalInfluence += computeConstitutionalPotential(waypoints[i]) * stepLength;
  }
  
  return {
    start,
    end,
    waypoints,
    length: totalLength,
    constitutionalInfluence: totalLength > 0 ? totalConstitutionalInfluence / totalLength : 0,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATION STATE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create initial navigation state.
 */
export function createNavigationState(
  position: ManifoldCoordinate = CONSTITUTIONAL_CENTER,
  velocity: TangentVector = tangent(0, 0, 0)
): NavigationState {
  const alignment = computeConstitutionalAlignment(position);
  const chambers = getThreeChambers();
  const activeChambers = chambers.getActiveChambers(position);
  
  return {
    position,
    velocity,
    timestamp: Date.now(),
    constitutionalAlignment: alignment,
    currentChamber: activeChambers.length > 0 ? activeChambers[0] : null,
  };
}

/**
 * Update navigation state for one time step.
 */
export function updateNavigationState(
  state: NavigationState,
  externalForce: TangentVector = tangent(0, 0, 0),
  dt: number = DEFAULT_DT
): NavigationState {
  const result = integrationStep(state.position, state.velocity, externalForce, dt);
  
  const alignment = computeConstitutionalAlignment(result.position);
  const chambers = getThreeChambers();
  const activeChambers = chambers.getActiveChambers(result.position);
  
  return {
    position: result.position,
    velocity: result.velocity,
    timestamp: Date.now(),
    constitutionalAlignment: alignment,
    currentChamber: activeChambers.length > 0 ? activeChambers[0] : null,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATOR
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Navigation system interface.
 */
export interface Navigator {
  /** Current state */
  readonly state: NavigationState;
  
  /** Take one step */
  step(externalForce?: TangentVector, dt?: number): Navigator;
  
  /** Navigate toward a target */
  navigateToward(target: ManifoldCoordinate, strength?: number): Navigator;
  
  /** Navigate to a chamber */
  navigateToChamber(chamber: ChamberType, strength?: number): Navigator;
  
  /** Navigate toward constitutional center */
  navigateToCenter(strength?: number): Navigator;
  
  /** Stop navigation (zero velocity) */
  stop(): Navigator;
  
  /** Compute geodesic to a target */
  planPath(target: ManifoldCoordinate): Geodesic;
  
  /** Get constitutional alignment */
  getAlignment(): number;
  
  /** Check if at rest */
  isAtRest(): boolean;
  
  /** Check if in a chamber */
  isInChamber(chamber?: ChamberType): boolean;
}

/**
 * Create a navigator.
 */
export function createNavigator(
  initialPosition?: ManifoldCoordinate,
  initialVelocity?: TangentVector
): Navigator {
  const state = createNavigationState(initialPosition, initialVelocity);
  return buildNavigator(state);
}

function buildNavigator(state: NavigationState): Navigator {
  return {
    state,
    
    step(externalForce?: TangentVector, dt?: number): Navigator {
      const newState = updateNavigationState(state, externalForce, dt);
      return buildNavigator(newState);
    },
    
    navigateToward(target: ManifoldCoordinate, strength: number = 0.1): Navigator {
      // Compute force toward target
      const toTarget = coordToTangent(subCoord(target, state.position));
      const d = magnitude(toTarget);
      
      if (d < 0.001) {
        return this; // Already at target
      }
      
      // Force proportional to distance, capped
      const forceMag = Math.min(strength * d, strength * 2);
      const force = scaleTangent(toTarget, forceMag / d);
      
      // Apply constitutional bending to the force direction
      const bentForce = bendTrajectory(force, state.position, 0.2);
      const finalForce = scaleTangent(bentForce, forceMag);
      
      return this.step(finalForce);
    },
    
    navigateToChamber(chamber: ChamberType, strength: number = 0.1): Navigator {
      const target = getChamberCenter(chamber);
      return this.navigateToward(target, strength);
    },
    
    navigateToCenter(strength: number = 0.1): Navigator {
      return this.navigateToward(CONSTITUTIONAL_CENTER, strength);
    },
    
    stop(): Navigator {
      const newState: NavigationState = {
        ...state,
        velocity: tangent(0, 0, 0),
        timestamp: Date.now(),
      };
      return buildNavigator(newState);
    },
    
    planPath(target: ManifoldCoordinate): Geodesic {
      return computeGeodesic(state.position, target);
    },
    
    getAlignment(): number {
      return state.constitutionalAlignment;
    },
    
    isAtRest(): boolean {
      return magnitude(state.velocity) < MIN_VELOCITY;
    },
    
    isInChamber(chamber?: ChamberType): boolean {
      if (chamber) {
        return state.currentChamber === chamber;
      }
      return state.currentChamber !== null;
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PATH FOLLOWING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Follow a geodesic path, yielding states at each waypoint.
 */
export function* followGeodesic(
  geodesic: Geodesic,
  initialVelocity?: TangentVector,
  stepSize: number = DEFAULT_DT
): Generator<NavigationState, void, void> {
  let navigator = createNavigator(geodesic.start, initialVelocity);
  
  for (const waypoint of geodesic.waypoints.slice(1)) {
    // Navigate toward waypoint until close
    while (distance(navigator.state.position, waypoint) > WAYPOINT_SPACING) {
      navigator = navigator.navigateToward(waypoint, 0.15);
      yield navigator.state;
    }
  }
  
  // Final approach to end point
  while (distance(navigator.state.position, geodesic.end) > 0.01) {
    navigator = navigator.navigateToward(geodesic.end, 0.1);
    yield navigator.state;
  }
  
  // Stop at destination
  navigator = navigator.stop();
  yield navigator.state;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  DEFAULT_MASS,
  DAMPING,
  DEFAULT_DT,
  MAX_VELOCITY,
  MIN_VELOCITY,
  WAYPOINT_SPACING,
};
