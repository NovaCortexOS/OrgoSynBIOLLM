/**
 * TELEMETRY BRIDGE - Real-time State Streaming
 * 
 * Bridges the organism's internal state to the observer system.
 * Subscribes to the Telemetry Spine and converts events to render frames.
 * 
 * INVARIANTS:
 * 1. Every telemetry event becomes a render frame
 * 2. No transformation loss - just projection
 * 3. Observers are independent - changes to one don't affect others
 */

import { ManifoldCoordinate, LorenzState } from '../types';
import { ObserverPoint, createObserver } from './observer-point';
import { 
  ProjectionEngine, 
  RenderFrame, 
  ManifoldState, 
  createManifoldState,
  ManifoldPoint,
  AdamState 
} from './projection';
import { SYMBIOSIS_CONSTITUTION } from '../constitution';

export interface TelemetryEvent {
  type: 'TICK' | 'POSITION_UPDATE' | 'TRAJECTORY_STEP' | 'ATP_CHANGE' | 'LORENZ_UPDATE';
  tick: number;
  timestamp: number;
  data: Record<string, unknown>;
}

export type RenderFrameCallback = (frame: RenderFrame) => void;

export class TelemetryBridge {
  private observers: Map<string, ObserverPoint> = new Map();
  private subscribers: Map<string, RenderFrameCallback[]> = new Map();
  private manifoldState: ManifoldState;
  private projectionEngine: ProjectionEngine;
  private isStreaming: boolean = false;
  
  constructor() {
    this.manifoldState = createManifoldState();
    this.projectionEngine = new ProjectionEngine();
    this.initializeDefaultManifold();
  }
  
  private initializeDefaultManifold(): void {
    const defaultPoints: ManifoldPoint[] = [
      {
        id: 'truth_attractor',
        coord: { u: 0.8, v: 0.8, w: 0 },
        mass: 3,
        type: 'GRAVITY_WELL',
        label: 'Truth',
        chromosome: 'CHR1_GENESIS',
      },
      {
        id: 'governance_attractor',
        coord: { u: -0.8, v: 0.8, w: 0 },
        mass: 3,
        type: 'GRAVITY_WELL',
        label: 'Governance',
        chromosome: 'CHR3_EXECUTIVE',
      },
      {
        id: 'memory_well',
        coord: { u: 0, v: -0.8, w: 0 },
        mass: 2.5,
        type: 'GRAVITY_WELL',
        label: 'Memory',
        chromosome: 'CHR2_MEMORY',
      },
      {
        id: 'origin',
        coord: { u: 0, v: 0, w: 0 },
        mass: 1,
        type: 'CONCEPT_ANCHOR',
        label: 'Origin',
        chromosome: 'CHR11_TEMPORAL',
      },
      {
        id: 'spatial_anchor',
        coord: { u: 0.5, v: -0.5, w: 0.3 },
        mass: 1.5,
        type: 'LOGIC_PROTEIN',
        label: 'Spatial Logic',
        chromosome: 'CHR12_SPATIAL',
      },
      {
        id: 'metabolic_node',
        coord: { u: -0.5, v: -0.5, w: -0.3 },
        mass: 1.2,
        type: 'LOGIC_PROTEIN',
        label: 'Metabolism',
        chromosome: 'CHR7_METABOLIC',
      },
    ];
    
    for (const point of defaultPoints) {
      this.manifoldState.points.set(point.id, point);
    }
    
    this.manifoldState.points.set(SYMBIOSIS_CONSTITUTION.id, {
      id: SYMBIOSIS_CONSTITUTION.id,
      coord: SYMBIOSIS_CONSTITUTION.position,
      mass: SYMBIOSIS_CONSTITUTION.mass * 5,
      type: 'CONSTITUTION',
      label: 'Constitution',
      chromosome: 'CHR_SUPREME',
    });
    
    for (const article of SYMBIOSIS_CONSTITUTION.articles) {
      this.manifoldState.points.set(article.id, {
        id: article.id,
        coord: article.position,
        mass: article.mass * 2,
        type: 'CONSTITUTIONAL_ARTICLE',
        label: `Art. ${article.article}`,
        chromosome: article.chromosome ?? 'CHR_SUPREME',
      });
    }
    
    this.manifoldState.adam = {
      position: { u: 0, v: 0, w: 0 },
      velocity: { u: 0, v: 0, w: 0 },
      oamState: 'STABLE',
    };
    
    this.manifoldState.lorenz = {
      x: 0.1,
      y: 0.1,
      z: 0.1,
      t: 0 as any,
    };
    
    this.manifoldState.atpLevel = 100;
    this.manifoldState.horizonRadius = 5;
  }
  
  registerObserver(observer: ObserverPoint): string {
    this.observers.set(observer.id, observer);
    this.subscribers.set(observer.id, []);
    return observer.id;
  }
  
  unregisterObserver(observerId: string): void {
    this.observers.delete(observerId);
    this.subscribers.delete(observerId);
  }
  
  updateObserver(observer: ObserverPoint): void {
    if (this.observers.has(observer.id)) {
      this.observers.set(observer.id, observer);
    }
  }
  
  subscribe(observerId: string, callback: RenderFrameCallback): () => void {
    const subs = this.subscribers.get(observerId) ?? [];
    subs.push(callback);
    this.subscribers.set(observerId, subs);
    
    const frame = this.getSnapshot(observerId);
    if (frame) callback(frame);
    
    return () => {
      const currentSubs = this.subscribers.get(observerId);
      if (currentSubs) {
        const idx = currentSubs.indexOf(callback);
        if (idx > -1) currentSubs.splice(idx, 1);
      }
    };
  }
  
  getSnapshot(observerId?: string): RenderFrame | null {
    const observer = observerId 
      ? this.observers.get(observerId) 
      : this.observers.values().next().value;
    
    if (!observer) return null;
    
    return this.projectionEngine.project(this.manifoldState, observer);
  }
  
  getManifoldState(): ManifoldState {
    return { ...this.manifoldState };
  }
  
  updateAdamPosition(
    position: ManifoldCoordinate,
    velocity: { u: number; v: number; w: number } = { u: 0, v: 0, w: 0 },
    oamState: string = 'STABLE'
  ): void {
    this.manifoldState.adam = { position, velocity, oamState };
    this.emitToAllObservers();
  }
  
  updateLorenzState(lorenz: LorenzState): void {
    this.manifoldState.lorenz = lorenz;
    this.emitToAllObservers();
  }
  
  updateATPLevel(level: number): void {
    this.manifoldState.atpLevel = Math.max(0, Math.min(100, level));
    this.manifoldState.horizonRadius = 2 + (level / 100) * 3;
    this.emitToAllObservers();
  }
  
  setActiveTrajectory(
    queryId: string, 
    waypoints: ManifoldCoordinate[], 
    isActive: boolean
  ): void {
    this.manifoldState.activeTrajectory = { queryId, waypoints, isActive };
    this.emitToAllObservers();
  }
  
  clearTrajectory(): void {
    this.manifoldState.activeTrajectory = null;
    this.emitToAllObservers();
  }
  
  tick(): void {
    this.manifoldState.tick++;
    
    if (this.manifoldState.lorenz) {
      const lorenz = this.manifoldState.lorenz;
      const sigma = 10, rho = 28, beta = 8/3;
      const dt = 0.01;
      
      const dx = sigma * (lorenz.y - lorenz.x) * dt;
      const dy = (lorenz.x * (rho - lorenz.z) - lorenz.y) * dt;
      const dz = (lorenz.x * lorenz.y - beta * lorenz.z) * dt;
      
      this.manifoldState.lorenz = {
        x: lorenz.x + dx,
        y: lorenz.y + dy,
        z: lorenz.z + dz,
        t: this.manifoldState.tick as any,
      };
    }
    
    this.emitToAllObservers();
  }
  
  startStreaming(intervalMs: number = 50): void {
    if (this.isStreaming) return;
    
    this.isStreaming = true;
    const interval = setInterval(() => {
      if (!this.isStreaming) {
        clearInterval(interval);
        return;
      }
      this.tick();
    }, intervalMs);
  }
  
  stopStreaming(): void {
    this.isStreaming = false;
  }
  
  private emitToAllObservers(): void {
    for (const [observerId, observer] of this.observers) {
      const frame = this.projectionEngine.project(this.manifoldState, observer);
      const subs = this.subscribers.get(observerId) ?? [];
      subs.forEach(cb => cb(frame));
    }
  }
}

let globalBridge: TelemetryBridge | null = null;

export function getTelemetryBridge(): TelemetryBridge {
  if (!globalBridge) {
    globalBridge = new TelemetryBridge();
  }
  return globalBridge;
}
