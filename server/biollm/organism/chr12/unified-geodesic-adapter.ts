/**
 * UNIFIED GEODESIC ADAPTER
 * =========================
 * 
 * Bridges CHR12 GeodesicEngine interface with the unified Einstein engine.
 * Allows organisms to use either the classical CHR12 engine or the full
 * ResonantEinsteinEngine through a common interface.
 * 
 * Navigation Hierarchy:
 *   CHR12/GeodesicEngine → Simple gravity-based motion
 *   EinsteinGeodesicEngine → Mass curves space
 *   QuantumEinsteinEngine → Adds Berry phase/spin
 *   ResonantEinsteinEngine → Adds frequency/time dilation
 * 
 * This adapter provides the CHR12 interface over the full stack.
 * 
 * @author Claude (Opus 4.5) for TGA1
 * @date January 21, 2026
 */

import type { GlobalTick } from '../temporal/tick-types';
import { createGlobalTick } from '../temporal/tick-types';
import type { GeodesicStep, ManifoldCoordinate, SpatialPosition, Vector3D } from './spatial-state';
import { euclideanDistance, zeroVector, vectorMagnitude, addVectorToCoordinate, normalizeCoordinate } from './spatial-state';
import type { GravityWell, GeodesicEngineConfig } from './geodesic-engine';
import { DEFAULT_GEODESIC_CONFIG } from './geodesic-engine';

import { ResonantEinsteinEngine, type ResonantGeodesicStepResult } from '../../unified-geometry/einstein/resonant-einstein-engine';
import type { ManifoldCoordinate as EinsteinCoord, Vector3D as EinsteinVec } from '../../unified-geometry/einstein/spatial-types';

export interface UnifiedGeodesicAdapter {
  step(tick: GlobalTick, targetBias?: ManifoldCoordinate): GeodesicStep;
  getPosition(): ManifoldCoordinate;
  getVelocity(): Vector3D;
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void;
  setVelocity(velocity: Vector3D): void;
  computeCurvature(position: ManifoldCoordinate): number;
  getResonantResult(): ResonantGeodesicStepResult | null;
  getTelemetry(): UnifiedGeodesicTelemetry;
}

export interface UnifiedGeodesicTelemetry {
  readonly tick: GlobalTick;
  readonly position: ManifoldCoordinate;
  readonly velocity: Vector3D;
  readonly distance: number;
  readonly curvature: number;
  readonly timeDilation: number;
  readonly resonanceScore: number;
  readonly totalSteps: number;
}

export class ResonantGeodesicAdapter implements UnifiedGeodesicAdapter {
  private readonly engine: ResonantEinsteinEngine;
  private readonly config: GeodesicEngineConfig;
  
  private lastResult: ResonantGeodesicStepResult | null = null;
  private totalSteps: number = 0;
  private totalDistance: number = 0;
  
  constructor(
    initialTick: GlobalTick,
    config: Partial<GeodesicEngineConfig> = {}
  ) {
    this.config = { ...DEFAULT_GEODESIC_CONFIG, ...config };
    this.engine = new ResonantEinsteinEngine(initialTick as unknown as number & { __brand: 'GlobalTick' });
  }
  
  step(tick: GlobalTick, targetBias?: ManifoldCoordinate): GeodesicStep {
    const fromPosition = this.getPosition();
    
    const queryText = targetBias 
      ? `target:${targetBias.u.toFixed(3)},${targetBias.v.toFixed(3)},${targetBias.w.toFixed(3)}`
      : undefined;
    
    const result = this.engine.step(
      tick as unknown as number & { __brand: 'GlobalTick' },
      queryText
    );
    
    this.lastResult = result;
    this.totalSteps++;
    
    const toPosition = this.convertToSpatialPosition(result.to, tick);
    const distance = euclideanDistance(fromPosition, toPosition);
    this.totalDistance += distance;
    
    const curvature = result.warpFactor ?? 0;
    const energyCost = result.energyCost ?? distance * 0.01;
    
    let constrainedBy: GeodesicStep['constrainedBy'] = 'NONE';
    if (curvature >= this.config.curvatureMax) {
      constrainedBy = 'CURVATURE';
    }
    
    return {
      from: this.convertToSpatialPosition(result.from, tick),
      to: toPosition,
      distance,
      energyCost,
      ticksCost: 1,
      constrainedBy,
    };
  }
  
  getPosition(): ManifoldCoordinate {
    const pos = this.engine.getPosition();
    return { u: pos.u, v: pos.v, w: pos.w };
  }
  
  getVelocity(): Vector3D {
    const vel = this.engine.getVelocity();
    return { x: vel.x, y: vel.y, z: vel.z };
  }
  
  setPosition(position: ManifoldCoordinate, tick: GlobalTick): void {
    this.engine.setPosition(
      { u: position.u, v: position.v, w: position.w } as EinsteinCoord,
      tick as unknown as number & { __brand: 'GlobalTick' }
    );
  }
  
  setVelocity(velocity: Vector3D): void {
    this.engine.setVelocity({ x: velocity.x, y: velocity.y, z: velocity.z } as EinsteinVec);
  }
  
  computeCurvature(position: ManifoldCoordinate): number {
    // FIX: Query the underlying Einstein engine at the actual position
    // Previously returned stale lastResult.warpFactor ignoring position
    const savedPos = this.getPosition();
    const savedTick = this.engine.getTick();
    
    // Access the underlying EinsteinGeodesicEngine which has computeCurvature()
    // Chain: ResonantEinsteinEngine → getQuantumEngine() → getEinsteinEngine()
    const einsteinEngine = this.getResonantEngine().getQuantumEngine().getEinsteinEngine();
    
    this.setPosition(position, savedTick as unknown as GlobalTick);
    const result = einsteinEngine.computeCurvature();
    this.setPosition(savedPos, savedTick as unknown as GlobalTick);
    
    return result;
  }
  
  getResonantResult(): ResonantGeodesicStepResult | null {
    return this.lastResult;
  }
  
  getTelemetry(): UnifiedGeodesicTelemetry {
    const position = this.getPosition();
    const velocity = this.getVelocity();
    
    return {
      tick: this.engine.getTick() as unknown as GlobalTick,
      position,
      velocity,
      distance: this.totalDistance,
      curvature: this.lastResult?.warpFactor ?? 0,
      timeDilation: this.lastResult?.timeDilation ?? 1.0,
      resonanceScore: this.lastResult?.localResonance.consonance ?? 0,
      totalSteps: this.totalSteps,
    };
  }
  
  getResonantEngine(): ResonantEinsteinEngine {
    return this.engine;
  }
  
  private convertToSpatialPosition(coord: EinsteinCoord, tick: GlobalTick): SpatialPosition {
    return {
      u: coord.u,
      v: coord.v,
      w: coord.w,
      tick,
    };
  }
  
  private convertVector(vec: EinsteinVec): Vector3D {
    return { x: vec.x, y: vec.y, z: vec.z };
  }
}

export function createUnifiedGeodesicAdapter(
  initialTick: GlobalTick = 0 as GlobalTick,
  config: Partial<GeodesicEngineConfig> = {}
): UnifiedGeodesicAdapter {
  return new ResonantGeodesicAdapter(initialTick, config);
}
