/**
 * PROJECTION ENGINE - Manifold to Screen Projection
 * 
 * Projects the entire manifold state through an observer viewpoint.
 * 
 * INVARIANTS:
 * 1. Projection is deterministic: same state + same observer = same frame
 * 2. Lens filtering works without affecting underlying state
 * 3. No side effects on the manifold
 */

import { ManifoldCoordinate, LorenzState } from '../types';
import { ObserverPoint, ChromosomeLens } from './observer-point';

export interface RenderEntity {
  id: string;
  screenPosition: { x: number; y: number; z: number };
  worldPosition: ManifoldCoordinate;
  radius: number;
  color: string;
  brightness: number;
  pulse: number;
  type: 'ADAM' | 'GRAVITY_WELL' | 'LOGIC_PROTEIN' | 'CONCEPT_ANCHOR' | 'WAYPOINT' | 'CONSTITUTION' | 'CONSTITUTIONAL_ARTICLE';
  label?: string;
  chromosome?: string;
}

export interface RenderTrajectory {
  queryId: string;
  points: { x: number; y: number; z: number }[];
  color: string;
  opacity: number;
  isActive: boolean;
}

export interface RenderHorizon {
  center: { x: number; y: number; z: number };
  radius: number;
  opacity: number;
  atpLevel: number;
}

export interface RenderFrame {
  entities: RenderEntity[];
  trajectory: RenderTrajectory | null;
  horizon: RenderHorizon;
  lorenzState: LorenzState | null;
  tick: number;
  observerId: string;
  activeLens: ChromosomeLens;
  timestamp: number;
}

export interface ManifoldState {
  points: Map<string, ManifoldPoint>;
  adam: AdamState | null;
  lorenz: LorenzState | null;
  activeTrajectory: TrajectoryState | null;
  atpLevel: number;
  horizonRadius: number;
  tick: number;
}

export interface ManifoldPoint {
  id: string;
  coord: ManifoldCoordinate;
  mass: number;
  type: 'GRAVITY_WELL' | 'LOGIC_PROTEIN' | 'CONCEPT_ANCHOR' | 'CONSTITUTION' | 'CONSTITUTIONAL_ARTICLE';
  chromosome?: string;
  label?: string;
}

export interface AdamState {
  position: ManifoldCoordinate;
  velocity: { u: number; v: number; w: number };
  oamState: string;
}

export interface TrajectoryState {
  queryId: string;
  waypoints: ManifoldCoordinate[];
  isActive: boolean;
}

const CHROMOSOME_COLORS: Record<string, string> = {
  CHR1_GENESIS: '#00ffff',
  CHR2_MEMORY: '#ff00ff',
  CHR3_EXECUTIVE: '#ffff00',
  CHR7_METABOLIC: '#00ff00',
  CHR11_TEMPORAL: '#ff8800',
  CHR12_SPATIAL: '#0088ff',
  CRITIC: '#ff0000',
  OAM: '#8800ff',
  ENERGY: '#00ff88',
};

const TYPE_COLORS: Record<string, string> = {
  ADAM: '#ffffff',
  GRAVITY_WELL: '#4488ff',
  LOGIC_PROTEIN: '#88ff44',
  CONCEPT_ANCHOR: '#ff8844',
  WAYPOINT: '#888888',
  CONSTITUTION: '#ffd700',
  CONSTITUTIONAL_ARTICLE: '#ffb347',
};

export class ProjectionEngine {
  project(manifold: ManifoldState, observer: ObserverPoint): RenderFrame {
    const entities: RenderEntity[] = [];
    
    for (const [id, point] of manifold.points) {
      if (this.shouldRenderPoint(point, observer.activeLens)) {
        const screenPos = this.projectToScreen(point.coord, observer);
        
        entities.push({
          id,
          screenPosition: screenPos,
          worldPosition: point.coord,
          radius: this.massToRadius(point.mass),
          color: this.getPointColor(point, observer.activeLens),
          brightness: this.calculateBrightness(point.coord, observer),
          pulse: 0,
          type: point.type,
          label: point.label,
          chromosome: point.chromosome,
        });
      }
    }
    
    if (manifold.adam) {
      const screenPos = this.projectToScreen(manifold.adam.position, observer);
      entities.push({
        id: 'adam',
        screenPosition: screenPos,
        worldPosition: manifold.adam.position,
        radius: 8,
        color: TYPE_COLORS.ADAM,
        brightness: 1.0,
        pulse: manifold.adam.oamState === 'STABLE' ? 0.5 : 1.0,
        type: 'ADAM',
        label: 'Adam',
      });
    }
    
    let trajectory: RenderTrajectory | null = null;
    if (manifold.activeTrajectory) {
      const points = manifold.activeTrajectory.waypoints.map(wp => 
        this.projectToScreen(wp, observer)
      );
      trajectory = {
        queryId: manifold.activeTrajectory.queryId,
        points,
        color: '#00ffff',
        opacity: manifold.activeTrajectory.isActive ? 1.0 : 0.5,
        isActive: manifold.activeTrajectory.isActive,
      };
    }
    
    const horizon: RenderHorizon = {
      center: { x: 0, y: 0, z: 0 },
      radius: manifold.horizonRadius * observer.viewport.scale,
      opacity: 0.15,
      atpLevel: manifold.atpLevel,
    };
    
    return {
      entities,
      trajectory,
      horizon,
      lorenzState: manifold.lorenz,
      tick: manifold.tick,
      observerId: observer.id,
      activeLens: observer.activeLens,
      timestamp: Date.now(),
    };
  }
  
  private projectToScreen(
    coord: ManifoldCoordinate, 
    observer: ObserverPoint
  ): { x: number; y: number; z: number } {
    const relU = coord.u - observer.position.u;
    const relV = coord.v - observer.position.v;
    const relW = (coord.w ?? 0) - (observer.position.w ?? 0);
    
    const pitch = observer.orientation.pitch * Math.PI / 180;
    const yaw = observer.orientation.yaw * Math.PI / 180;
    
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    
    const x1 = relU * cosY - relW * sinY;
    const z1 = relU * sinY + relW * cosY;
    const y1 = relV * cosP - z1 * sinP;
    const z2 = relV * sinP + z1 * cosP;
    
    const scale = observer.viewport.scale;
    const fovFactor = 1 / Math.tan(observer.viewport.fov * Math.PI / 360);
    
    const depth = Math.max(0.1, z2 + 5);
    const perspectiveScale = fovFactor / depth;
    
    return {
      x: x1 * perspectiveScale * scale * 20,
      y: y1 * perspectiveScale * scale * 20,
      z: z2,
    };
  }
  
  private shouldRenderPoint(point: ManifoldPoint, lens: ChromosomeLens): boolean {
    if (!lens) return true;
    if (lens === 'CRITIC' || lens === 'OAM' || lens === 'ENERGY') return true;
    return point.chromosome === lens;
  }
  
  private getPointColor(point: ManifoldPoint, lens: ChromosomeLens): string {
    if (lens && point.chromosome) {
      return CHROMOSOME_COLORS[point.chromosome] ?? TYPE_COLORS[point.type];
    }
    return TYPE_COLORS[point.type] ?? '#888888';
  }
  
  private massToRadius(mass: number): number {
    return 2 + Math.sqrt(mass) * 4;
  }
  
  private calculateBrightness(coord: ManifoldCoordinate, observer: ObserverPoint): number {
    const dist = Math.sqrt(
      Math.pow(coord.u - observer.position.u, 2) +
      Math.pow(coord.v - observer.position.v, 2) +
      Math.pow((coord.w ?? 0) - (observer.position.w ?? 0), 2)
    );
    return Math.max(0.2, 1 - dist / 10);
  }
}

export function createManifoldState(): ManifoldState {
  return {
    points: new Map(),
    adam: null,
    lorenz: null,
    activeTrajectory: null,
    atpLevel: 100,
    horizonRadius: 5,
    tick: 0,
  };
}

export function addManifoldPoint(
  state: ManifoldState, 
  point: ManifoldPoint
): ManifoldState {
  const newPoints = new Map(state.points);
  newPoints.set(point.id, point);
  return { ...state, points: newPoints };
}

export function updateAdamPosition(
  state: ManifoldState,
  position: ManifoldCoordinate,
  velocity: { u: number; v: number; w: number },
  oamState: string
): ManifoldState {
  return {
    ...state,
    adam: { position, velocity, oamState },
  };
}
