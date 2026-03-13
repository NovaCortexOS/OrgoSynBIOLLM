/**
 * BioLLM Unified Geometry — Lorenz Dynamics
 * 
 * The Lorenz attractor provides exploration dynamics — the chaotic
 * foundation that enables the cognitive system to explore the manifold.
 * 
 * Constitutional coupling ensures the attractor is "bent" by the
 * Constitutional Field, preventing trajectories that violate invariants.
 * 
 * STATE MACHINE:
 *   PRENAV → ORBIT_FORMING → ORBIT_STABLE → NAVIGATING
 * 
 * Key Insight: The chaotic dynamics are CONSTRAINED by constitutional
 * geometry, not replaced by it. Exploration happens, but within bounds.
 */

import {
  ManifoldCoordinate,
  TangentVector,
  LorenzState,
  LorenzParameters,
  LorenzPhase,
} from '../types';

import {
  coord,
  tangent,
  magnitude,
  scaleTangent,
  addTangent,
  subTangent,
  normalize,
  distance,
  CONSTITUTIONAL_CENTER,
} from '../manifold/vector-math';

import {
  computeConstitutionalGradient,
  computeConstitutionalAlignment,
} from '../constitution/constitutional-field';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Standard Lorenz parameters (σ, ρ, β) */
export const STANDARD_LORENZ_PARAMS: LorenzParameters = {
  sigma: 10,    // Prandtl number - coupling strength
  rho: 28,      // Rayleigh number - driving intensity (chaotic regime: ρ > 24.74)
  beta: 8 / 3,  // Geometric factor
};

/** Constitutional coupling strength (how much constitution bends Lorenz) */
const CONSTITUTIONAL_COUPLING = 0.3;

/** Orbit stability threshold (Lyapunov exponent estimate) */
const STABILITY_THRESHOLD = 0.01;

/** Minimum orbit revolutions before considered stable */
const MIN_ORBIT_REVOLUTIONS = 3;

/** Time step for integration */
const DEFAULT_DT = 0.01;

// ═══════════════════════════════════════════════════════════════════════════
// LORENZ FLOW EQUATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute the Lorenz vector field at a point.
 * 
 * dx/dt = σ(y - x)
 * dy/dt = x(ρ - z) - y
 * dz/dt = xy - βz
 */
export function lorenzVectorField(
  state: LorenzState,
  params: LorenzParameters = STANDARD_LORENZ_PARAMS
): LorenzState {
  const { x, y, z } = state;
  const { sigma, rho, beta } = params;
  
  return {
    x: sigma * (y - x),
    y: x * (rho - z) - y,
    z: x * y - beta * z,
  };
}

/**
 * Apply constitutional coupling to Lorenz dynamics.
 * 
 * The constitutional field "bends" the Lorenz attractor:
 * 
 *   σ_eff = σ · (1 + κ · ∇Φ_u)
 *   ρ_eff = ρ · (1 + κ · ∇Φ_v)
 *   β_eff = β · (1 + κ · ∇Φ_w)
 * 
 * Where κ is the constitutional coupling strength.
 */
export function constitutionallyCoupledLorenz(
  state: LorenzState,
  manifoldPosition: ManifoldCoordinate,
  params: LorenzParameters = STANDARD_LORENZ_PARAMS,
  coupling: number = CONSTITUTIONAL_COUPLING
): LorenzState {
  // Get constitutional gradient at current manifold position
  const constGrad = computeConstitutionalGradient(manifoldPosition);
  
  // Scale coupling by gradient magnitude (stronger influence near articles)
  const gradMag = magnitude(constGrad as TangentVector);
  const effectiveCoupling = coupling * (1 + gradMag);
  
  // Compute effective parameters
  const sigma_eff = params.sigma * (1 + effectiveCoupling * (constGrad as TangentVector).du);
  const rho_eff = params.rho * (1 + effectiveCoupling * (constGrad as TangentVector).dv);
  const beta_eff = params.beta * (1 + effectiveCoupling * (constGrad as TangentVector).dw);
  
  // Ensure parameters remain positive and within reasonable bounds
  const effectiveParams: LorenzParameters = {
    sigma: Math.max(1, Math.min(30, sigma_eff)),
    rho: Math.max(1, Math.min(50, rho_eff)),
    beta: Math.max(0.5, Math.min(5, beta_eff)),
  };
  
  return lorenzVectorField(state, effectiveParams);
}

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION (RK4)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Fourth-order Runge-Kutta integration step.
 * 
 * RK4 provides O(dt⁴) accuracy for smooth ODEs.
 */
export function rk4Step(
  state: LorenzState,
  manifoldPosition: ManifoldCoordinate,
  dt: number = DEFAULT_DT,
  params: LorenzParameters = STANDARD_LORENZ_PARAMS,
  coupling: number = CONSTITUTIONAL_COUPLING
): LorenzState {
  // k1 = f(y_n)
  const k1 = constitutionallyCoupledLorenz(state, manifoldPosition, params, coupling);
  
  // k2 = f(y_n + dt/2 * k1)
  const state2: LorenzState = {
    x: state.x + dt / 2 * k1.x,
    y: state.y + dt / 2 * k1.y,
    z: state.z + dt / 2 * k1.z,
  };
  const k2 = constitutionallyCoupledLorenz(state2, manifoldPosition, params, coupling);
  
  // k3 = f(y_n + dt/2 * k2)
  const state3: LorenzState = {
    x: state.x + dt / 2 * k2.x,
    y: state.y + dt / 2 * k2.y,
    z: state.z + dt / 2 * k2.z,
  };
  const k3 = constitutionallyCoupledLorenz(state3, manifoldPosition, params, coupling);
  
  // k4 = f(y_n + dt * k3)
  const state4: LorenzState = {
    x: state.x + dt * k3.x,
    y: state.y + dt * k3.y,
    z: state.z + dt * k3.z,
  };
  const k4 = constitutionallyCoupledLorenz(state4, manifoldPosition, params, coupling);
  
  // y_{n+1} = y_n + dt/6 * (k1 + 2k2 + 2k3 + k4)
  return {
    x: state.x + dt / 6 * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: state.y + dt / 6 * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    z: state.z + dt / 6 * (k1.z + 2 * k2.z + 2 * k3.z + k4.z),
  };
}

/**
 * Integrate Lorenz dynamics for multiple steps.
 */
export function integrateLorenz(
  initialState: LorenzState,
  manifoldPosition: ManifoldCoordinate,
  numSteps: number,
  dt: number = DEFAULT_DT,
  params: LorenzParameters = STANDARD_LORENZ_PARAMS
): LorenzState[] {
  const trajectory: LorenzState[] = [initialState];
  let currentState = initialState;
  
  for (let i = 0; i < numSteps; i++) {
    currentState = rk4Step(currentState, manifoldPosition, dt, params);
    trajectory.push(currentState);
  }
  
  return trajectory;
}

// ═══════════════════════════════════════════════════════════════════════════
// LORENZ TO MANIFOLD MAPPING
// ═══════════════════════════════════════════════════════════════════════════

/** Lorenz attractor typical bounds for normalization */
const LORENZ_BOUNDS = {
  x: { min: -20, max: 20 },
  y: { min: -25, max: 25 },
  z: { min: 0, max: 50 },
};

/**
 * Map Lorenz state to manifold coordinates.
 * 
 * Lorenz (x,y,z) ∈ ℝ³ → Manifold (u,v,w) ∈ [0,1]³
 */
export function lorenzToManifold(lorenz: LorenzState): ManifoldCoordinate {
  // Normalize each component to [0, 1]
  const u = (lorenz.x - LORENZ_BOUNDS.x.min) / (LORENZ_BOUNDS.x.max - LORENZ_BOUNDS.x.min);
  const v = (lorenz.y - LORENZ_BOUNDS.y.min) / (LORENZ_BOUNDS.y.max - LORENZ_BOUNDS.y.min);
  const w = (lorenz.z - LORENZ_BOUNDS.z.min) / (LORENZ_BOUNDS.z.max - LORENZ_BOUNDS.z.min);
  
  // Clamp to [0, 1]
  return coord(
    Math.max(0, Math.min(1, u)),
    Math.max(0, Math.min(1, v)),
    Math.max(0, Math.min(1, w))
  );
}

/**
 * Map manifold coordinates to Lorenz state.
 * 
 * Manifold (u,v,w) ∈ [0,1]³ → Lorenz (x,y,z) ∈ ℝ³
 */
export function manifoldToLorenz(manifold: ManifoldCoordinate): LorenzState {
  return {
    x: manifold.u * (LORENZ_BOUNDS.x.max - LORENZ_BOUNDS.x.min) + LORENZ_BOUNDS.x.min,
    y: manifold.v * (LORENZ_BOUNDS.y.max - LORENZ_BOUNDS.y.min) + LORENZ_BOUNDS.y.min,
    z: manifold.w * (LORENZ_BOUNDS.z.max - LORENZ_BOUNDS.z.min) + LORENZ_BOUNDS.z.min,
  };
}

/**
 * Convert Lorenz velocity to manifold tangent vector.
 */
export function lorenzVelocityToTangent(lorenzVel: LorenzState): TangentVector {
  return tangent(
    lorenzVel.x / (LORENZ_BOUNDS.x.max - LORENZ_BOUNDS.x.min),
    lorenzVel.y / (LORENZ_BOUNDS.y.max - LORENZ_BOUNDS.y.min),
    lorenzVel.z / (LORENZ_BOUNDS.z.max - LORENZ_BOUNDS.z.min)
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STATE MACHINE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Orbit tracking state.
 */
interface OrbitTracker {
  /** Current phase */
  phase: LorenzPhase;
  
  /** Recent positions for stability analysis */
  history: LorenzState[];
  
  /** Number of complete orbit cycles detected */
  orbitCount: number;
  
  /** Estimated Lyapunov exponent */
  lyapunovEstimate: number;
  
  /** Time in current phase */
  phaseTime: number;
  
  /** Last crossing of x=0 plane (for orbit counting) */
  lastXCrossing: number | null;
}

/**
 * Create initial orbit tracker.
 */
export function createOrbitTracker(): OrbitTracker {
  return {
    phase: 'PRENAV',
    history: [],
    orbitCount: 0,
    lyapunovEstimate: 1.0, // Start unstable
    phaseTime: 0,
    lastXCrossing: null,
  };
}

/**
 * Update orbit tracker with new state.
 * 
 * Returns updated tracker and whether a phase transition occurred.
 */
export function updateOrbitTracker(
  tracker: OrbitTracker,
  state: LorenzState,
  dt: number = DEFAULT_DT
): { tracker: OrbitTracker; transitioned: boolean; newPhase?: LorenzPhase } {
  const newHistory = [...tracker.history, state].slice(-100); // Keep last 100 states
  let newPhase = tracker.phase;
  let transitioned = false;
  
  // Track orbit crossings (x changes sign)
  let newOrbitCount = tracker.orbitCount;
  let newLastXCrossing = tracker.lastXCrossing;
  
  if (tracker.history.length > 0) {
    const prevX = tracker.history[tracker.history.length - 1].x;
    if ((prevX < 0 && state.x >= 0) || (prevX >= 0 && state.x < 0)) {
      // Crossed x=0 plane
      if (tracker.lastXCrossing !== null) {
        newOrbitCount++;
      }
      newLastXCrossing = tracker.phaseTime;
    }
  }
  
  // Estimate Lyapunov exponent from trajectory divergence
  const lyapunovEstimate = estimateLyapunov(newHistory);
  
  // Phase transitions
  const newPhaseTime = tracker.phaseTime + dt;
  
  switch (tracker.phase) {
    case 'PRENAV':
      // Transition to ORBIT_FORMING after initial settling
      if (newPhaseTime > 1.0 && newOrbitCount >= 1) {
        newPhase = 'ORBIT_FORMING';
        transitioned = true;
      }
      break;
      
    case 'ORBIT_FORMING':
      // Transition to ORBIT_STABLE when dynamics settle
      if (newOrbitCount >= MIN_ORBIT_REVOLUTIONS && lyapunovEstimate < STABILITY_THRESHOLD) {
        newPhase = 'ORBIT_STABLE';
        transitioned = true;
      }
      break;
      
    case 'ORBIT_STABLE':
      // Ready for navigation - can transition to NAVIGATING when commanded
      // This transition is triggered externally, not automatically
      break;
      
    case 'NAVIGATING':
      // Return to ORBIT_STABLE if navigation stops
      break;
  }
  
  return {
    tracker: {
      phase: newPhase,
      history: newHistory,
      orbitCount: newOrbitCount,
      lyapunovEstimate,
      phaseTime: transitioned ? 0 : newPhaseTime,
      lastXCrossing: newLastXCrossing,
    },
    transitioned,
    newPhase: transitioned ? newPhase : undefined,
  };
}

/**
 * Estimate Lyapunov exponent from trajectory history.
 * 
 * This is a simplified estimation based on trajectory spread.
 */
function estimateLyapunov(history: LorenzState[]): number {
  if (history.length < 20) return 1.0; // Not enough data
  
  // Compute variance over recent history
  const recent = history.slice(-20);
  const meanX = recent.reduce((s, h) => s + h.x, 0) / recent.length;
  const meanY = recent.reduce((s, h) => s + h.y, 0) / recent.length;
  const meanZ = recent.reduce((s, h) => s + h.z, 0) / recent.length;
  
  const variance = recent.reduce((s, h) => {
    return s + (h.x - meanX) ** 2 + (h.y - meanY) ** 2 + (h.z - meanZ) ** 2;
  }, 0) / recent.length;
  
  // Map variance to "stability" measure
  // High variance = unstable orbit = high Lyapunov
  return Math.sqrt(variance) / 20; // Normalized
}

// ═══════════════════════════════════════════════════════════════════════════
// LORENZ DYNAMICS SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Complete Lorenz dynamics system.
 */
export interface LorenzDynamics {
  /** Current Lorenz state */
  readonly state: LorenzState;
  
  /** Current manifold position (derived from Lorenz) */
  readonly manifoldPosition: ManifoldCoordinate;
  
  /** Current phase */
  readonly phase: LorenzPhase;
  
  /** Orbit tracker */
  readonly tracker: OrbitTracker;
  
  /** Lorenz parameters */
  readonly params: LorenzParameters;
  
  /** Take one integration step */
  step(dt?: number): LorenzDynamics;
  
  /** Check if orbit is stable */
  isStable(): boolean;
  
  /** Get constitutional alignment */
  getConstitutionalAlignment(): number;
  
  /** Begin navigation (requires ORBIT_STABLE) */
  beginNavigation(): LorenzDynamics | null;
}

/**
 * Create Lorenz dynamics system.
 */
export function createLorenzDynamics(
  initialState?: LorenzState,
  params: LorenzParameters = STANDARD_LORENZ_PARAMS
): LorenzDynamics {
  // Default to a point near the attractor
  const state = initialState || { x: 1, y: 1, z: 1 };
  const tracker = createOrbitTracker();
  
  return buildLorenzDynamics(state, tracker, params);
}

function buildLorenzDynamics(
  state: LorenzState,
  tracker: OrbitTracker,
  params: LorenzParameters
): LorenzDynamics {
  const manifoldPosition = lorenzToManifold(state);
  
  return {
    state,
    manifoldPosition,
    phase: tracker.phase,
    tracker,
    params,
    
    step(dt: number = DEFAULT_DT): LorenzDynamics {
      const newState = rk4Step(state, manifoldPosition, dt, params);
      const { tracker: newTracker } = updateOrbitTracker(tracker, newState, dt);
      return buildLorenzDynamics(newState, newTracker, params);
    },
    
    isStable(): boolean {
      return tracker.phase === 'ORBIT_STABLE' || tracker.phase === 'NAVIGATING';
    },
    
    getConstitutionalAlignment(): number {
      return computeConstitutionalAlignment(manifoldPosition);
    },
    
    beginNavigation(): LorenzDynamics | null {
      if (tracker.phase !== 'ORBIT_STABLE') {
        return null; // Cannot navigate until orbit is stable
      }
      
      const newTracker: OrbitTracker = {
        ...tracker,
        phase: 'NAVIGATING',
        phaseTime: 0,
      };
      
      return buildLorenzDynamics(state, newTracker, params);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  CONSTITUTIONAL_COUPLING,
  STABILITY_THRESHOLD,
  MIN_ORBIT_REVOLUTIONS,
  DEFAULT_DT,
  LORENZ_BOUNDS,
};
