/**
 * BioLLM — Navigation System
 * Geodesics and trajectory bending in constitutional field
 */

import { ManifoldCoordinate, TangentVector, NavigationState, Geodesic, ChamberType } from '../types';
import { coord, distance, subCoord, addCoord, scaleCoord, coordToTangent, magnitude, normalize, scaleTangent, addTangent, applyTangent, clampCoord, CONSTITUTIONAL_CENTER } from '../manifold/vector-math';
import { computeConstitutionalPotential, computeConstitutionalGradient, computeConstitutionalAlignment, bendTrajectory } from '../constitution/constitutional-field';
import { computeBoxPotential, handleBoxCollision, BOX_RADIUS } from '../box/box';
import { createThreeChambers } from '../chambers/three-chambers';

const BASE_SPEED = 0.05;
const CONSTITUTIONAL_INFLUENCE = 0.2;

export function createNavigationState(position?: ManifoldCoordinate): NavigationState {
  const pos = position || CONSTITUTIONAL_CENTER;
  return {
    position: pos,
    velocity: { du: 0, dv: 0, dw: 0 },
    timestamp: Date.now(),
    constitutionalAlignment: computeConstitutionalAlignment(pos),
    currentChamber: null,
  };
}

export function computeTotalGradient(x: ManifoldCoordinate): TangentVector {
  const chambers = createThreeChambers();
  const constGrad = computeConstitutionalGradient(x);
  const chamberGrad = chambers.totalGradient(x);
  return addTangent(constGrad, chamberGrad);
}

export function computeTotalPotential(x: ManifoldCoordinate): number {
  const chambers = createThreeChambers();
  const constPot = computeConstitutionalPotential(x);
  const chamberPot = chambers.totalPotential(x);
  const boxPot = computeBoxPotential(x);
  return constPot + chamberPot + (isFinite(boxPot) ? boxPot : 0);
}

export function navigationStep(
  current: ManifoldCoordinate,
  target: ManifoldCoordinate,
  dt: number = 1.0
): ManifoldCoordinate {
  // Direction toward target
  const diff = subCoord(target, current);
  const direction = normalize(coordToTangent(diff));
  
  // Bend trajectory by constitutional field
  const bentDirection = bendTrajectory(direction, current, CONSTITUTIONAL_INFLUENCE);
  
  // Speed based on potential (slower in high-potential regions)
  const potential = computeTotalPotential(current);
  const speed = BASE_SPEED / (1 + potential * 0.1);
  
  // Compute new position
  let newPos = applyTangent(current, bentDirection, speed * dt);
  
  // Handle Box collision
  const collision = handleBoxCollision(current, newPos);
  if (collision.blocked) {
    newPos = collision.newTarget;
  }
  
  // Clamp to manifold bounds
  return clampCoord(newPos);
}

export function computeGeodesic(
  start: ManifoldCoordinate,
  end: ManifoldCoordinate,
  steps: number = 50
): Geodesic {
  const waypoints: ManifoldCoordinate[] = [start];
  let current = start;
  let totalLength = 0;
  let totalInfluence = 0;
  
  for (let i = 0; i < steps; i++) {
    const next = navigationStep(current, end, 1.0 / steps);
    totalLength += distance(current, next);
    totalInfluence += computeConstitutionalAlignment(next);
    waypoints.push(next);
    current = next;
    
    // Early termination if close enough
    if (distance(current, end) < 0.01) break;
  }
  
  return {
    start,
    end: current,
    waypoints,
    length: totalLength,
    constitutionalInfluence: totalInfluence / waypoints.length,
  };
}

export interface Navigator {
  state: NavigationState;
  navigate(target: ManifoldCoordinate): void;
  step(dt?: number): void;
  getGeodesicTo(target: ManifoldCoordinate): Geodesic;
  isAtTarget(target: ManifoldCoordinate, threshold?: number): boolean;
}

export function createNavigator(initialPosition?: ManifoldCoordinate): Navigator {
  let state = createNavigationState(initialPosition);
  let currentTarget: ManifoldCoordinate | null = null;
  const chambers = createThreeChambers();
  
  return {
    get state() { return state; },
    
    navigate(target: ManifoldCoordinate) {
      currentTarget = target;
    },
    
    step(dt = 0.1) {
      if (!currentTarget) return;
      
      const newPosition = navigationStep(state.position, currentTarget, dt);
      const velocity = coordToTangent(subCoord(newPosition, state.position));
      
      state = {
        position: newPosition,
        velocity: scaleTangent(velocity, 1 / dt),
        timestamp: Date.now(),
        constitutionalAlignment: computeConstitutionalAlignment(newPosition),
        currentChamber: chambers.getDominantChamber(newPosition),
      };
    },
    
    getGeodesicTo(target: ManifoldCoordinate): Geodesic {
      return computeGeodesic(state.position, target);
    },
    
    isAtTarget(target: ManifoldCoordinate, threshold = 0.02): boolean {
      return distance(state.position, target) < threshold;
    },
  };
}

// Lyapunov stability function V(x)
export function lyapunovFunction(x: ManifoldCoordinate): number {
  const d = distance(x, CONSTITUTIONAL_CENTER);
  const phi = computeTotalPotential(x);
  return 0.5 * d * d + phi;
}

// Check if system is stable (dV/dt <= 0)
export function isLyapunovStable(x: ManifoldCoordinate, v: TangentVector): boolean {
  const epsilon = 0.001;
  const V0 = lyapunovFunction(x);
  const V1 = lyapunovFunction(applyTangent(x, v, epsilon));
  return (V1 - V0) / epsilon <= 0;
}
