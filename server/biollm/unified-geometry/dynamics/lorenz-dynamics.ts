/**
 * BioLLM — Lorenz Attractor Dynamics
 * Chaotic exploration coupled to constitutional field
 */

import { ManifoldCoordinate, TangentVector, LorenzState, LorenzPhase, LorenzParameters } from '../types';
import { coord, distance } from '../manifold/vector-math';
import { computeConstitutionalPotential, computeConstitutionalGradient } from '../constitution/constitutional-field';

const SIGMA_BASE = 10;
const RHO_BASE = 28;
const BETA_BASE = 8 / 3;
const PHI_MAX = 10;

export function createInitialLorenzState(temporalSeed?: number): LorenzState {
  const seed = temporalSeed ?? Date.now();
  const perturbScale = 1e-6;
  
  const hash1 = (seed * 2654435761) >>> 0;
  const hash2 = ((seed + 1) * 2654435761) >>> 0;
  const hash3 = ((seed + 2) * 2654435761) >>> 0;
  
  const p1 = ((hash1 % 1000) - 500) / 500 * perturbScale;
  const p2 = ((hash2 % 1000) - 500) / 500 * perturbScale;
  const p3 = ((hash3 % 1000) - 500) / 500 * perturbScale;
  
  return { x: 0.1 + p1, y: 0.0 + p2, z: 0.0 + p3 };
}

export function lorenzToManifold(s: LorenzState): ManifoldCoordinate {
  const scale = 0.4 / 30;
  const zScale = 0.4 / 50;
  return coord(0.5 + s.x * scale, 0.5 + s.y * scale, 0.3 + s.z * zScale);
}

export function manifoldToLorenz(x: ManifoldCoordinate): LorenzState {
  const scale = 30 / 0.4;
  const zScale = 50 / 0.4;
  return { x: (x.u - 0.5) * scale, y: (x.v - 0.5) * scale, z: (x.w - 0.3) * zScale };
}

export function computeEffectiveParameters(pos: ManifoldCoordinate): LorenzParameters {
  const phi = Math.min(computeConstitutionalPotential(pos) / PHI_MAX, 1);
  return {
    sigma: SIGMA_BASE * (1 + phi),
    rho: RHO_BASE * (1 - phi * 0.5),
    beta: BETA_BASE * (1 + 0.5 * phi),
  };
}

function lorenzDerivatives(s: LorenzState, p: LorenzParameters, grad: TangentVector): LorenzState {
  const gScale = 30 / 0.4;
  return {
    x: p.sigma * (s.y - s.x) - grad.du * gScale,
    y: s.x * (p.rho - s.z) - s.y - grad.dv * gScale,
    z: s.x * s.y - p.beta * s.z - grad.dw * gScale * (50/30),
  };
}

export function integrateRK4(state: LorenzState, dt: number = 0.01): LorenzState {
  const pos = lorenzToManifold(state);
  const params = computeEffectiveParameters(pos);
  const grad = computeConstitutionalGradient(pos);
  
  const k1 = lorenzDerivatives(state, params, grad);
  const s2 = { x: state.x + k1.x*dt/2, y: state.y + k1.y*dt/2, z: state.z + k1.z*dt/2 };
  const k2 = lorenzDerivatives(s2, params, grad);
  const s3 = { x: state.x + k2.x*dt/2, y: state.y + k2.y*dt/2, z: state.z + k2.z*dt/2 };
  const k3 = lorenzDerivatives(s3, params, grad);
  const s4 = { x: state.x + k3.x*dt, y: state.y + k3.y*dt, z: state.z + k3.z*dt };
  const k4 = lorenzDerivatives(s4, params, grad);
  
  const next = {
    x: state.x + (k1.x + 2*k2.x + 2*k3.x + k4.x) * dt / 6,
    y: state.y + (k1.y + 2*k2.y + 2*k3.y + k4.y) * dt / 6,
    z: state.z + (k1.z + 2*k2.z + 2*k3.z + k4.z) * dt / 6,
  };

  // Clamp to attractor basin. Standard Lorenz (sigma=10, rho=28, beta=8/3)
  // lives in x:[-25,25], y:[-35,35], z:[0,50]. If the gradient coupling
  // or numerical drift pushes the state beyond these bounds, reset to a
  // point on the attractor rather than letting it diverge to z=148+.
  const LORENZ_BOUND = 50;
  if (Math.abs(next.x) > LORENZ_BOUND || Math.abs(next.y) > LORENZ_BOUND || next.z > LORENZ_BOUND * 2 || next.z < 0) {
    return { x: 1.0, y: 1.0, z: 25.0 };
  }

  return next;
}

export interface LorenzSystem {
  state: LorenzState;
  phase: LorenzPhase;
  history: LorenzState[];
  step(dt?: number): void;
  getManifoldPosition(): ManifoldCoordinate;
  isStable(): boolean;
}

/**
 * Step Lorenz WITH velocity output
 * CRITICAL: Uses exact same lorenzDerivatives() that RK4 uses.
 * No parallel derivative path - velocity corresponds to the ODE we integrate.
 * 
 * Returns: { nextState, velocity } where velocity = lorenzDerivatives(state, params, grad)
 */
export function stepLorenzWithVelocity(
  state: LorenzState, 
  dt: number = 0.01
): { nextState: LorenzState; velocity: LorenzState } {
  const pos = lorenzToManifold(state);
  const params = computeEffectiveParameters(pos);
  const grad = computeConstitutionalGradient(pos);
  
  // Velocity is the EXACT derivatives we integrate - no separate path
  const velocity = lorenzDerivatives(state, params, grad);
  
  // RK4 integration (same as integrateRK4)
  const k1 = velocity;
  const s2 = { x: state.x + k1.x*dt/2, y: state.y + k1.y*dt/2, z: state.z + k1.z*dt/2 };
  const k2 = lorenzDerivatives(s2, params, grad);
  const s3 = { x: state.x + k2.x*dt/2, y: state.y + k2.y*dt/2, z: state.z + k2.z*dt/2 };
  const k3 = lorenzDerivatives(s3, params, grad);
  const s4 = { x: state.x + k3.x*dt, y: state.y + k3.y*dt, z: state.z + k3.z*dt };
  const k4 = lorenzDerivatives(s4, params, grad);
  
  const nextState = {
    x: state.x + (k1.x + 2*k2.x + 2*k3.x + k4.x) * dt / 6,
    y: state.y + (k1.y + 2*k2.y + 2*k3.y + k4.y) * dt / 6,
    z: state.z + (k1.z + 2*k2.z + 2*k3.z + k4.z) * dt / 6,
  };
  
  return { nextState, velocity };
}

/**
 * Create initial Lorenz state from a deterministic seed
 * Used to ensure same target text → same initial Lorenz state
 */
export function createSeededLorenzState(seed: number): LorenzState {
  // Bounded perturbation from seed - ensures determinism
  const x0 = 0.1 + 0.001 * (seed % 100);
  const y0 = 0.0 + 0.001 * ((seed >> 8) % 100);
  const z0 = 0.0 + 0.001 * ((seed >> 16) % 100);
  return { x: x0, y: y0, z: z0 };
}

export function createLorenzSystem(temporalSeed?: number): LorenzSystem {
  let state = createInitialLorenzState(temporalSeed);
  let phase: LorenzPhase = 'PRENAV';
  const history: LorenzState[] = [];
  let stableCount = 0;
  
  const system: LorenzSystem = {
    get state() { return state; },
    get phase() { return phase; },
    get history() { return history; },
    
    step(dt = 0.01) {
      state = integrateRK4(state, dt);
      history.push({ ...state });
      if (history.length > 1000) history.shift();
      
      if (phase === 'PRENAV' && history.length > 50) phase = 'ORBIT_FORMING';
      if (phase === 'ORBIT_FORMING' && system.isStable()) {
        stableCount++;
        if (stableCount > 100) phase = 'ORBIT_STABLE';
      } else {
        stableCount = 0;
      }
    },
    
    getManifoldPosition() { return lorenzToManifold(state); },
    
    isStable() {
      if (history.length < 50) return false;
      const recent = history.slice(-50);
      const avgX = recent.reduce((s, p) => s + p.x, 0) / 50;
      const variance = recent.reduce((s, p) => s + (p.x - avgX) ** 2, 0) / 50;
      return variance < 500;
    },
  };
  
  return system;
}
