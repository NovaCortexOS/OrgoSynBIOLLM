/**
 * BioLLM Tick System - Temporal Pipeline Integration
 * CHR11 TEMPORAL → CHR12 SPATIAL Wiring
 * 
 * @module server/biollm/organism/temporal/temporal-pipeline
 * @author Claude (Opus 4.5) for TGA1
 * @date January 17, 2026
 * 
 * THE CLOSED LOOP:
 * 
 *   TICK → LORENZ → CURVATURE → GEODESIC → OAM → TELEMETRY
 *     │                                           │
 *     └───────────────────────────────────────────┘
 *                    (feedback via λ)
 * 
 * This module implements the temporal physics wiring that connects:
 * - CHR11 (Temporal): Tick generation, Lorenz dynamics
 * - CHR12 (Spatial): Curvature field, Geodesic navigation
 * 
 * PATTERN BORROWED FROM V3NSE:
 * - Tick emission → State update → Evaluation → Feedback
 * 
 * BUT FULLY GOVERNED:
 * - CSN-2 pre-tick gate
 * - WORM post-tick logging
 * - HOX constraint enforcement
 */

import {
  GlobalTick,
  EpochMs,
  TickMode,
  TickType,
  TickEvent,
  TickGateResult,
  TickTelemetry,
  TickWORMPayload,
  TICK_CONSTITUTIONAL_LIMITS,
  createEpochMs,
  getTickATPCost,
} from './tick-types';

import {
  TickClock,
  LorenzState,
  LORENZ_PARAMS,
} from './tick-clock';

// =============================================================================
// OAM (ORBITAL ANGULAR MOMENTUM) CLASSIFICATION
// =============================================================================

/**
 * OAMClass - Derived from geodesic dynamics
 * 
 * l = 0: CAPTURED   - Ground state, velocity → 0, high mass influence
 * l = 1: FLOWING    - Stable orbit around attractor
 * l = 2: DRIFTING   - Excited, exploring
 * l = 3: UNSTABLE   - Decay candidate, flagged for intervention
 */
export type OAMClass = 0 | 1 | 2 | 3;

/**
 * OAM thresholds (tunable)
 */
export interface OAMThresholds {
  /** Velocity threshold for CAPTURED state */
  readonly capturedVelocity: number;
  /** Field influence threshold for CAPTURED state */
  readonly capturedFieldInfluence: number;
  /** Velocity threshold for FLOWING state */
  readonly flowingVelocity: number;
  /** Field influence threshold for FLOWING state */
  readonly flowingFieldInfluence: number;
  /** Deviation angle threshold for FLOWING state */
  readonly flowingDeviationAngle: number;
  /** Velocity threshold for DRIFTING state */
  readonly driftingVelocity: number;
  /** Deviation angle threshold for DRIFTING state */
  readonly driftingDeviationAngle: number;
}

/**
 * Default OAM thresholds
 */
export const DEFAULT_OAM_THRESHOLDS: OAMThresholds = {
  capturedVelocity: 0.1,
  capturedFieldInfluence: 10,
  flowingVelocity: 0.5,
  flowingFieldInfluence: 5,
  flowingDeviationAngle: 30,
  driftingVelocity: 1.0,
  driftingDeviationAngle: 90,
} as const;

// =============================================================================
// GEODESIC STATE
// =============================================================================

/**
 * GeodesicState - State of a trajectory in the semantic manifold
 */
export interface GeodesicState {
  /** Current position (Babel coordinates) */
  readonly position: {
    readonly u: number;
    readonly v: number;
    readonly w: number;
  };
  
  /** Current velocity (semantic momentum) */
  readonly velocity: number;
  
  /** Direction vector (normalized) */
  readonly direction: {
    readonly du: number;
    readonly dv: number;
    readonly dw: number;
  };
  
  /** Field influence at current position (gravitational pull) */
  readonly fieldInfluence: number;
  
  /** Deviation angle from geodesic (Lyapunov-like) */
  readonly deviationAngle: number;
  
  /** OAM class (derived) */
  readonly oamClass: OAMClass;
  
  /** Tick at which this state was computed */
  readonly tick: GlobalTick;
}

/**
 * Classify geodesic state into OAM class
 */
export function classifyOAM(
  velocity: number,
  fieldInfluence: number,
  deviationAngle: number,
  thresholds: OAMThresholds = DEFAULT_OAM_THRESHOLDS
): OAMClass {
  // l = 0: CAPTURED (ground state)
  if (velocity < thresholds.capturedVelocity && 
      fieldInfluence > thresholds.capturedFieldInfluence) {
    return 0;
  }
  
  // l = 1: FLOWING (stable orbit)
  if (velocity < thresholds.flowingVelocity && 
      fieldInfluence > thresholds.flowingFieldInfluence &&
      deviationAngle < thresholds.flowingDeviationAngle) {
    return 1;
  }
  
  // l = 2: DRIFTING (exploring)
  if (velocity < thresholds.driftingVelocity && 
      deviationAngle < thresholds.driftingDeviationAngle) {
    return 2;
  }
  
  // l = 3: UNSTABLE (decay candidate)
  return 3;
}

/**
 * Get OAM class name
 */
export function getOAMClassName(oamClass: OAMClass): string {
  switch (oamClass) {
    case 0: return 'CAPTURED';
    case 1: return 'FLOWING';
    case 2: return 'DRIFTING';
    case 3: return 'UNSTABLE';
  }
}

// =============================================================================
// CURVATURE FIELD
// =============================================================================

/**
 * CurvatureSnapshot - Curvature at a point in the manifold
 */
export interface CurvatureSnapshot {
  /** Position where curvature is computed */
  readonly position: {
    readonly u: number;
    readonly v: number;
    readonly w: number;
  };
  
  /** Base curvature (from mass field) */
  readonly kappaBase: number;
  
  /** Dynamic curvature (from Lorenz via α coupling) */
  readonly kappaDynamic: number;
  
  /** Total curvature (κ_base + κ_dynamic) */
  readonly kappaTotal: number;
  
  /** Tick at which this snapshot was computed */
  readonly tick: GlobalTick;
}

/**
 * CurvatureParams - Parameters for curvature computation
 */
export interface CurvatureParams {
  /** Scale factor for mass → curvature conversion */
  readonly massScale: number;
  /** Scale factor for Lorenz → curvature conversion */
  readonly lorenzScale: number;
}

/**
 * Default curvature parameters
 */
export const DEFAULT_CURVATURE_PARAMS: CurvatureParams = {
  massScale: 100,
  lorenzScale: 10,
} as const;

/**
 * Compute curvature at a position
 * 
 * κ_base = mass_field(position) / MASS_SCALE
 * κ_dynamic = α × (x + y) / LORENZ_SCALE
 * κ_total = κ_base + κ_dynamic
 * 
 * When α = 0 (training): κ = κ_base (static curvature from mass only)
 * When α > 0 (post-training): κ = κ_base + κ_dynamic (dynamic curvature)
 */
export function computeCurvature(
  massAtPosition: number,
  lorenzState: LorenzState,
  tick: GlobalTick,
  params: CurvatureParams = DEFAULT_CURVATURE_PARAMS,
  position: { u: number; v: number; w: number } = { u: 0, v: 0, w: 0 }
): CurvatureSnapshot {
  // Base curvature from mass field
  const kappaBase = massAtPosition / params.massScale;
  
  // Dynamic curvature from Lorenz (modulated by α)
  const kappaDynamic = lorenzState.alpha * (lorenzState.x + lorenzState.y) / params.lorenzScale;
  
  // Total curvature
  const kappaTotal = kappaBase + kappaDynamic;
  
  return {
    position,
    kappaBase,
    kappaDynamic,
    kappaTotal,
    tick,
  };
}

// =============================================================================
// TEMPORAL STEP RESULT
// =============================================================================

/**
 * TemporalStepResult - Complete result of one tick's temporal evolution
 */
export interface TemporalStepResult {
  /** Tick number */
  readonly tick: GlobalTick;
  
  /** Lorenz state after step */
  readonly lorenzState: LorenzState;
  
  /** Curvature snapshot (if computed) */
  readonly curvature?: CurvatureSnapshot;
  
  /** Geodesic state (if computed) */
  readonly geodesicState?: GeodesicState;
  
  /** OAM class (derived from geodesic) */
  readonly oamClass?: OAMClass;
  
  /** ATP consumed this tick */
  readonly atpConsumed: number;
  
  /** Tick type that was processed */
  readonly tickType: TickType;
  
  /** Wall-clock timestamp */
  readonly timestamp: EpochMs;
  
  /** Any warnings or errors */
  readonly warnings?: string[];
}

// =============================================================================
// TEMPORAL PIPELINE
// =============================================================================

/**
 * TemporalPipeline - The closed loop from tick to telemetry
 * 
 * This orchestrates:
 * 1. TickClock advancement
 * 2. Lorenz state update
 * 3. Curvature computation
 * 4. Geodesic navigation
 * 5. OAM classification
 * 6. Telemetry emission
 */
export class TemporalPipeline {
  private readonly tickClock: TickClock;
  private readonly curvatureParams: CurvatureParams;
  private readonly oamThresholds: OAMThresholds;
  
  // Mass field accessor (injected)
  private massFieldAccessor?: (position: { u: number; v: number; w: number }) => number;
  
  // Geodesic navigator (injected)
  private geodesicNavigator?: (curvature: CurvatureSnapshot) => GeodesicState;
  
  // Telemetry emitter (injected)
  private telemetryEmitter?: (result: TemporalStepResult) => void;
  
  // Current geodesic state
  private _currentGeodesicState?: GeodesicState;
  
  // OAM distribution tracking
  private _oamDistribution: [number, number, number, number] = [0, 0, 0, 0];

  constructor(
    tickClock: TickClock,
    curvatureParams: CurvatureParams = DEFAULT_CURVATURE_PARAMS,
    oamThresholds: OAMThresholds = DEFAULT_OAM_THRESHOLDS
  ) {
    this.tickClock = tickClock;
    this.curvatureParams = curvatureParams;
    this.oamThresholds = oamThresholds;
    
    // Subscribe to tick events
    this.tickClock.subscribe(this.handleTickEvent.bind(this));
  }

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  /**
   * Set mass field accessor
   */
  setMassFieldAccessor(accessor: (position: { u: number; v: number; w: number }) => number): void {
    this.massFieldAccessor = accessor;
  }
  
  /**
   * Set geodesic navigator
   */
  setGeodesicNavigator(navigator: (curvature: CurvatureSnapshot) => GeodesicState): void {
    this.geodesicNavigator = navigator;
  }
  
  /**
   * Set telemetry emitter
   */
  setTelemetryEmitter(emitter: (result: TemporalStepResult) => void): void {
    this.telemetryEmitter = emitter;
  }

  // ==========================================================================
  // PUBLIC API
  // ==========================================================================
  
  /**
   * Get current geodesic state
   */
  getCurrentGeodesicState(): GeodesicState | undefined {
    return this._currentGeodesicState;
  }
  
  /**
   * Get OAM distribution (counts per class)
   */
  getOAMDistribution(): Readonly<[number, number, number, number]> {
    return [...this._oamDistribution] as [number, number, number, number];
  }
  
  /**
   * Get OAM distribution as percentages
   */
  getOAMDistributionPercent(): { captured: number; flowing: number; drifting: number; unstable: number } {
    const total = this._oamDistribution.reduce((a, b) => a + b, 0);
    if (total === 0) {
      return { captured: 0, flowing: 0, drifting: 0, unstable: 0 };
    }
    return {
      captured: (this._oamDistribution[0] / total) * 100,
      flowing: (this._oamDistribution[1] / total) * 100,
      drifting: (this._oamDistribution[2] / total) * 100,
      unstable: (this._oamDistribution[3] / total) * 100,
    };
  }
  
  /**
   * Process a single tick manually (for SYNTHETIC mode)
   */
  processTick(): TemporalStepResult | null {
    const tick = this.tickClock.advance();
    if (tick === null) {
      return null;
    }
    
    // The handleTickEvent will be called via subscription
    // Return the most recent result
    return this.computeStepResult(tick);
  }
  
  /**
   * Process multiple ticks
   */
  processMultipleTicks(count: number): TemporalStepResult[] {
    const results: TemporalStepResult[] = [];
    for (let i = 0; i < count; i++) {
      const result = this.processTick();
      if (result === null) {
        break;
      }
      results.push(result);
    }
    return results;
  }

  // ==========================================================================
  // PRIVATE - TICK EVENT HANDLING
  // ==========================================================================
  
  private handleTickEvent(event: TickEvent): void {
    const result = this.computeStepResult(event.tick);
    
    // Emit to telemetry
    if (this.telemetryEmitter) {
      this.telemetryEmitter(result);
    }
  }
  
  private computeStepResult(tick: GlobalTick): TemporalStepResult {
    const lorenzState = this.tickClock.getLorenzState();
    const tickType = this.tickClock.getType();
    const warnings: string[] = [];
    
    // Compute curvature (if mass field accessor available)
    let curvature: CurvatureSnapshot | undefined;
    let geodesicState: GeodesicState | undefined;
    let oamClass: OAMClass | undefined;
    
    if (this._currentGeodesicState && this.massFieldAccessor) {
      const position = this._currentGeodesicState.position;
      const mass = this.massFieldAccessor(position);
      curvature = computeCurvature(mass, lorenzState, tick, this.curvatureParams, position);
      
      // Navigate geodesic (if navigator available)
      if (this.geodesicNavigator) {
        geodesicState = this.geodesicNavigator(curvature);
        this._currentGeodesicState = geodesicState;
        oamClass = geodesicState.oamClass;
        
        // Track OAM distribution
        this._oamDistribution[oamClass]++;
        
        // Warn if too many UNSTABLE
        const unstablePercent = this.getOAMDistributionPercent().unstable;
        if (unstablePercent > 30) {
          warnings.push(`High UNSTABLE OAM rate: ${unstablePercent.toFixed(1)}%`);
        }
      }
    }
    
    // Compute ATP cost
    const atpConsumed = getTickATPCost(tickType);
    
    return {
      tick,
      lorenzState,
      curvature,
      geodesicState,
      oamClass,
      atpConsumed,
      tickType,
      timestamp: createEpochMs(),
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

/**
 * Create a new TemporalPipeline instance
 */
export function createTemporalPipeline(
  tickClock: TickClock,
  curvatureParams?: CurvatureParams,
  oamThresholds?: OAMThresholds
): TemporalPipeline {
  return new TemporalPipeline(tickClock, curvatureParams, oamThresholds);
}

// =============================================================================
// CSN-2 GATE CHECKER FACTORY
// =============================================================================

/**
 * Create a CSN-2 gate checker for the tick clock
 * 
 * This checks:
 * - Lorenz bounds
 * - Fever level
 * - ATP availability
 * - HOX compliance
 */
export function createTickGateChecker(
  getLorenzState: () => LorenzState,
  getFeverLevel: () => number,
  getATPRemaining: () => number,
  getATPRequired: () => number
): () => TickGateResult {
  return () => {
    const lorenz = getLorenzState();
    const feverLevel = getFeverLevel();
    const atpRemaining = getATPRemaining();
    const atpRequired = getATPRequired();
    
    const bound = TICK_CONSTITUTIONAL_LIMITS.lorenzBound;
    const lorenzBounds = {
      xInBounds: Math.abs(lorenz.x) < bound,
      yInBounds: Math.abs(lorenz.y) < bound,
      zInBounds: Math.abs(lorenz.z) < bound,
    };
    
    const atpStatus = {
      sufficient: atpRemaining >= atpRequired,
      remaining: atpRemaining,
      requiredForTick: atpRequired,
    };
    
    // HOX compliant if Lorenz alpha <= 0.15
    const hoxCompliant = lorenz.alpha <= 0.15;
    
    // Determine approval
    const lorenzOk = lorenzBounds.xInBounds && lorenzBounds.yInBounds && lorenzBounds.zInBounds;
    const feverOk = feverLevel < 0.8;  // Below LOCKDOWN threshold
    const atpOk = atpStatus.sufficient;
    
    const approved = lorenzOk && feverOk && atpOk && hoxCompliant;
    
    let reason: string | undefined;
    let recommendedAction: 'WAIT' | 'REDUCE_LAMBDA' | 'HALT' | 'SKELETON' | undefined;
    
    if (!approved) {
      if (!lorenzOk) {
        reason = 'Lorenz out of bounds';
        recommendedAction = 'HALT';
      } else if (!feverOk) {
        reason = `Fever level too high: ${feverLevel}`;
        recommendedAction = feverLevel > 0.9 ? 'HALT' : 'SKELETON';
      } else if (!atpOk) {
        reason = `Insufficient ATP: ${atpRemaining} < ${atpRequired}`;
        recommendedAction = 'WAIT';
      } else if (!hoxCompliant) {
        reason = `HOX violation: alpha ${lorenz.alpha} exceeds 0.15`;
        recommendedAction = 'HALT';
      }
    }
    
    return {
      approved,
      reason,
      feverLevel,
      lorenzBounds,
      atpStatus,
      hoxCompliant,
      recommendedAction,
    };
  };
}
