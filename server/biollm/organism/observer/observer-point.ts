/**
 * OBSERVER POINT - Massless Observer in the Manifold
 * 
 * The observer is a massless point that can see but cannot warp.
 * It projects the manifold onto a 2D/3D rendering surface.
 * 
 * INVARIANTS:
 * 1. mass === 0 always (enforced at type level)
 * 2. Movement does NOT affect manifold state
 * 3. Movement does NOT consume ATP
 * 4. Movement is NOT governed by Lorenz dynamics
 * 5. Multiple observers see consistent state
 */

import { ManifoldCoordinate } from '../types';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface ObserverOrientation {
  pitch: number;  // [-90, 90] degrees
  yaw: number;    // [0, 360] degrees
  roll: number;   // [-180, 180] degrees
}

export interface ViewportConfig {
  fov: number;    // Field of view in degrees
  near: number;   // Near clipping plane
  far: number;    // Far clipping plane
  scale: number;  // Zoom level
}

export type ChromosomeLens = 
  | 'CHR1_GENESIS' 
  | 'CHR2_MEMORY' 
  | 'CHR3_EXECUTIVE'
  | 'CHR7_METABOLIC' 
  | 'CHR11_TEMPORAL' 
  | 'CHR12_SPATIAL'
  | 'CRITIC' 
  | 'OAM' 
  | 'ENERGY'
  | null;

export interface ObserverPoint {
  readonly id: string;
  readonly position: ManifoldCoordinate;
  readonly orientation: ObserverOrientation;
  readonly viewport: ViewportConfig;
  readonly activeLens: ChromosomeLens;
  readonly mass: 0;  // LITERAL TYPE - cannot be changed
}

export interface ObserverConfig {
  id?: string;
  initialPosition?: ManifoldCoordinate;
  initialOrientation?: ObserverOrientation;
  viewport?: Partial<ViewportConfig>;
}

const DEFAULT_VIEWPORT: ViewportConfig = {
  fov: 60,
  near: 0.1,
  far: 100,
  scale: 1.0,
};

const DEFAULT_ORIENTATION: ObserverOrientation = {
  pitch: 0,
  yaw: 0,
  roll: 0,
};

const DEFAULT_POSITION: ManifoldCoordinate = {
  u: 0,
  v: 0,
  w: 5,  // Positioned 5 units back to see the manifold
};

let observerIdCounter = 0;

export function createObserver(config: ObserverConfig = {}): ObserverPoint {
  const id = config.id ?? `observer_${++observerIdCounter}`;
  
  return {
    id,
    position: config.initialPosition ?? { ...DEFAULT_POSITION },
    orientation: config.initialOrientation ?? { ...DEFAULT_ORIENTATION },
    viewport: { ...DEFAULT_VIEWPORT, ...config.viewport },
    activeLens: null,
    mass: 0,  // IMMUTABLE - massless observer
  };
}

export function moveObserver(observer: ObserverPoint, delta: Vector3D): ObserverPoint {
  return {
    ...observer,
    position: {
      u: observer.position.u + delta.x,
      v: observer.position.v + delta.y,
      w: (observer.position.w ?? 0) + delta.z,
    },
    mass: 0,  // Re-enforce mass = 0
  };
}

export function rotateObserver(
  observer: ObserverPoint, 
  rotation: Partial<ObserverOrientation>
): ObserverPoint {
  const newOrientation: ObserverOrientation = {
    pitch: clamp(
      (observer.orientation.pitch + (rotation.pitch ?? 0)), 
      -90, 
      90
    ),
    yaw: normalizeAngle(observer.orientation.yaw + (rotation.yaw ?? 0)),
    roll: clamp(
      (observer.orientation.roll + (rotation.roll ?? 0)), 
      -180, 
      180
    ),
  };
  
  return {
    ...observer,
    orientation: newOrientation,
    mass: 0,
  };
}

export function zoomObserver(observer: ObserverPoint, factor: number): ObserverPoint {
  const newScale = Math.max(0.1, Math.min(10, observer.viewport.scale * factor));
  
  return {
    ...observer,
    viewport: {
      ...observer.viewport,
      scale: newScale,
    },
    mass: 0,
  };
}

export function setLens(
  observer: ObserverPoint, 
  lens: ChromosomeLens
): ObserverPoint {
  return {
    ...observer,
    activeLens: lens,
    mass: 0,
  };
}

export function setObserverPosition(
  observer: ObserverPoint,
  position: ManifoldCoordinate
): ObserverPoint {
  return {
    ...observer,
    position,
    mass: 0,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeAngle(angle: number): number {
  let normalized = angle % 360;
  if (normalized < 0) normalized += 360;
  return normalized;
}

export function getObserverDistance(observer: ObserverPoint, target: ManifoldCoordinate): number {
  const du = observer.position.u - target.u;
  const dv = observer.position.v - target.v;
  const dw = (observer.position.w ?? 0) - (target.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}
