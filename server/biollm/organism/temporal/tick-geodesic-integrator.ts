/**
 * TICK-GEODESIC INTEGRATOR
 * ========================
 * 
 * Wires TickClock to ResonantEinsteinEngine:
 * - TickClock advances → geodesic step executes
 * - Time dilation feedback → λ modulation
 * - Lorenz energy → velocity perturbation
 * 
 * @module server/biollm/organism/temporal/tick-geodesic-integrator
 * @author Claude (Opus 4.5) for TGA1
 * @date January 21, 2026
 */

import { TickClock, LorenzState as TickLorenzState } from './tick-clock';
import type { GlobalTick } from './tick-types';
import { createGlobalTick } from './tick-types';

import { ResonantEinsteinEngine } from '../../unified-geometry/einstein/resonant-einstein-engine';
import type { ResonantGeodesicStepResult } from '../../unified-geometry/einstein/resonant-einstein-engine';
import type { ManifoldCoordinate, Vector3D } from '../../unified-geometry/einstein/spatial-types';

import { getFatigueTracker } from '../basin/fatigue-tracker';

export interface TickGeodesicConfig {
  readonly timeDilationFeedbackGain: number;
  readonly lorenzVelocityScale: number;
  readonly minLambda: number;
  readonly maxLambda: number;
  readonly logTelemetry: boolean;
}

export const DEFAULT_TICK_GEODESIC_CONFIG: TickGeodesicConfig = {
  timeDilationFeedbackGain: 0.1,
  lorenzVelocityScale: 0.02,
  minLambda: 0.25,
  maxLambda: 4.0,
  logTelemetry: false,
} as const;

export interface TickGeodesicStepResult {
  readonly tick: GlobalTick;
  readonly geodesicResult: ResonantGeodesicStepResult;
  readonly lorenzState: TickLorenzState;
  readonly lambdaBefore: number;
  readonly lambdaAfter: number;
  readonly timeDilationApplied: number;
}

export interface TickGeodesicTelemetry {
  readonly totalSteps: number;
  readonly currentTick: GlobalTick;
  readonly currentPosition: ManifoldCoordinate;
  readonly currentVelocity: Vector3D;
  readonly currentLambda: number;
  readonly avgTimeDilation: number;
  readonly lorenzEnergy: number;
}

export class TickGeodesicIntegrator {
  private readonly config: TickGeodesicConfig;
  private readonly tickClock: TickClock;
  private readonly geodesicEngine: ResonantEinsteinEngine;
  
  private totalSteps: number = 0;
  private timeDilationHistory: number[] = [];
  private readonly maxHistorySize = 100;
  
  constructor(
    tickClock: TickClock,
    geodesicEngine: ResonantEinsteinEngine,
    config: Partial<TickGeodesicConfig> = {}
  ) {
    this.config = { ...DEFAULT_TICK_GEODESIC_CONFIG, ...config };
    this.tickClock = tickClock;
    this.geodesicEngine = geodesicEngine;
    
    this.tickClock.subscribe(this.onTick.bind(this));
  }
  
  private onTick(event: any): void {
    if (event.tick !== undefined) {
      // L5 Phase 2: Decay fatigue on each tick for automatic recovery
      // Note: decayAll() increments currentTick internally, so no separate tick() call needed
      const fatigueTracker = getFatigueTracker();
      fatigueTracker.decayAll();
    }
  }
  
  step(queryText?: string): TickGeodesicStepResult {
    const lambdaBefore = this.tickClock.getLambda();
    const lorenzState = this.tickClock.getLorenzState();
    
    this.tickClock.advance();
    
    const currentTick = this.tickClock.getCurrentTick();
    
    const lorenzEnergy = Math.sqrt(
      lorenzState.x ** 2 + lorenzState.y ** 2 + lorenzState.z ** 2
    );
    const normalizedLorenzEnergy = lorenzEnergy / 50; // Scale to ~1.0
    
    this.applyLorenzVelocityPerturbation(normalizedLorenzEnergy, lorenzState);
    
    const geodesicResult = this.geodesicEngine.step(currentTick, queryText);
    
    const timeDilationApplied = geodesicResult.timeDilation;
    this.timeDilationHistory.push(timeDilationApplied);
    if (this.timeDilationHistory.length > this.maxHistorySize) {
      this.timeDilationHistory.shift();
    }
    
    const newLambda = this.computeNewLambda(lambdaBefore, timeDilationApplied);
    this.tickClock.setLambda(newLambda);
    
    this.totalSteps++;
    
    return {
      tick: currentTick,
      geodesicResult,
      lorenzState: lorenzState as TickLorenzState,
      lambdaBefore,
      lambdaAfter: this.tickClock.getLambda(),
      timeDilationApplied,
    };
  }
  
  private applyLorenzVelocityPerturbation(
    normalizedEnergy: number, 
    lorenzState: Readonly<TickLorenzState>
  ): void {
    const scale = this.config.lorenzVelocityScale * normalizedEnergy;
    
    const perturbation: Vector3D = {
      x: lorenzState.x / 50 * scale,
      y: lorenzState.y / 50 * scale,
      z: lorenzState.z / 50 * scale,
    };
    
    const currentVel = this.geodesicEngine.getVelocity();
    this.geodesicEngine.setVelocity({
      x: currentVel.x + perturbation.x,
      y: currentVel.y + perturbation.y,
      z: currentVel.z + perturbation.z,
    });
  }
  
  private computeNewLambda(currentLambda: number, timeDilation: number): number {
    const baselineDilation = 1.0;
    const error = timeDilation - baselineDilation;
    
    const adjustment = this.config.timeDilationFeedbackGain * error;
    
    let newLambda = currentLambda + adjustment;
    newLambda = Math.max(this.config.minLambda, Math.min(this.config.maxLambda, newLambda));
    
    return newLambda;
  }
  
  stepMultiple(count: number, queryText?: string): TickGeodesicStepResult[] {
    const results: TickGeodesicStepResult[] = [];
    for (let i = 0; i < count; i++) {
      results.push(this.step(queryText));
    }
    return results;
  }
  
  getTelemetry(): TickGeodesicTelemetry {
    const lorenzState = this.tickClock.getLorenzState();
    const avgTimeDilation = this.timeDilationHistory.length > 0
      ? this.timeDilationHistory.reduce((a, b) => a + b, 0) / this.timeDilationHistory.length
      : 1.0;
    
    return {
      totalSteps: this.totalSteps,
      currentTick: this.tickClock.getCurrentTick(),
      currentPosition: this.geodesicEngine.getPosition(),
      currentVelocity: this.geodesicEngine.getVelocity(),
      currentLambda: this.tickClock.getLambda(),
      avgTimeDilation,
      lorenzEnergy: Math.sqrt(lorenzState.x ** 2 + lorenzState.y ** 2 + lorenzState.z ** 2),
    };
  }
  
  getTickClock(): TickClock {
    return this.tickClock;
  }
  
  getGeodesicEngine(): ResonantEinsteinEngine {
    return this.geodesicEngine;
  }
}

export function createTickGeodesicIntegrator(
  config: Partial<TickGeodesicConfig> = {}
): TickGeodesicIntegrator {
  const tick0 = createGlobalTick(0);
  const tickClock = new TickClock();
  const geodesicEngine = new ResonantEinsteinEngine(tick0);
  
  return new TickGeodesicIntegrator(tickClock, geodesicEngine, config);
}
