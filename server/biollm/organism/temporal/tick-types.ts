/**
 * BioLLM Tick System - Core Types
 * CHR11 TEMPORAL - The Organism's Heartbeat
 * 
 * @module server/biollm/organism/temporal/tick-types
 * @author Claude (Opus 4.5) for TGA1
 * @date January 17, 2026
 * 
 * DESIGN PRINCIPLE:
 * "Time is not what the clock says. Time is what the organism experiences."
 * 
 * The tick is the fundamental quantum of organismic time:
 * - Discrete (not continuous)
 * - Monotonic (never decrements)
 * - Causal (tick N always precedes tick N+1)
 * - Sovereign (owned by CHR11, not external systems)
 */

// =============================================================================
// BRANDED TYPES
// =============================================================================

/**
 * GlobalTick - The organism's discrete time unit
 * 
 * Properties:
 * - Starts at 0 at boot
 * - Monotonically increasing
 * - Incremented ONLY by TickClock
 * - Included in ALL state-changing events
 * - Never resets (except by TGA1 authority)
 */
export type GlobalTick = number & { readonly __brand: 'GlobalTick' };

/**
 * EpochMs - Wall-clock milliseconds (for human reference)
 * Retained for backwards compatibility and debugging
 */
export type EpochMs = number & { readonly __brand: 'EpochMs' };

/**
 * TickDelta - Number of ticks consumed by an operation
 */
export type TickDelta = number & { readonly __brand: 'TickDelta' };

// =============================================================================
// TICK MODES
// =============================================================================

/**
 * TickMode - The operational mode of the tick clock
 * 
 * SYNTHETIC: Internal generation (training mode)
 *   - Ticks advance as fast as computation allows
 *   - No wall-clock dependency
 *   - Deterministic replay possible
 * 
 * REPLAY: From recorded sequence (testing mode)
 *   - Ticks loaded from historical data
 *   - Perfect reproducibility
 *   - Used for debugging and forensics
 * 
 * LIVE: Real-time operation (production mode)
 *   - Ticks advance at base rate (modulated by λ)
 *   - Idle ticks for organism "breathing"
 *   - Cognitive ticks for active processing
 * 
 * GATED: External trigger with CSN-2 approval
 *   - Each tick requires explicit authorization
 *   - Maximum control, minimum autonomy
 *   - Used for sensitive operations
 * 
 * HALTED: Tick clock stopped (emergency/skeleton mode)
 *   - GlobalTick frozen
 *   - No Lorenz evolution
 *   - Organism "dead" until TGA1 resurrection
 */
export type TickMode = 
  | 'SYNTHETIC'
  | 'REPLAY'
  | 'LIVE'
  | 'GATED'
  | 'HALTED';

/**
 * TickType - Classification of tick activity
 * 
 * IDLE: Organism "breathing" (Lorenz evolving, no cognition)
 * COGNITIVE: Active processing (pipeline running)
 * CREATIVE: High-κ exploration (Creative tier)
 * EMERGENCY: Reduced activity during SKELETON mode
 */
export type TickType =
  | 'IDLE'
  | 'COGNITIVE'
  | 'CREATIVE'
  | 'EMERGENCY';

// =============================================================================
// TICK CONFIGURATION
// =============================================================================

/**
 * TickConfig - Configuration for the tick clock
 * 
 * Constitutional constraint: Only TGA1 can modify base configuration.
 * Self-repair can modify λ within bounds (0.5 ≤ λ ≤ 3.0).
 */
export interface TickConfig {
  /** Base tick interval in milliseconds (LIVE mode) */
  readonly baseIntervalMs: number;
  
  /** Scaling factor for Lorenz dt calculation */
  readonly lorenzScale: number;
  
  /** Maximum ticks per session (constitutional limit) */
  readonly maxTicksPerSession: number;
  
  /** Maximum ticks per pipeline operation */
  readonly maxTicksPerPipeline: number;
  
  /** Maximum ticks per protein validation */
  readonly maxTicksPerProtein: number;
  
  /** Maximum ticks between homeostasis checks */
  readonly maxTicksBetweenHomeostasis: number;
  
  /** Initial mode at boot */
  readonly initialMode: TickMode;
  
  /** Whether to log every tick to WORM (can be noisy) */
  readonly logEveryTick: boolean;
}

/**
 * Default tick configuration
 * 
 * Base interval: 100ms = 10 ticks/second in LIVE mode
 * Lorenz scale: 0.01 (matches existing LORENZ_PARAMS.dt)
 */
export const DEFAULT_TICK_CONFIG: TickConfig = {
  baseIntervalMs: 100,
  lorenzScale: 0.01,
  maxTicksPerSession: 10_000,
  maxTicksPerPipeline: 50,
  maxTicksPerProtein: 5,
  maxTicksBetweenHomeostasis: 100,
  initialMode: 'SYNTHETIC',
  logEveryTick: false,
} as const;

// =============================================================================
// TICK EVENTS
// =============================================================================

/**
 * TickEvent - Emitted on every tick advancement
 * 
 * This is the heartbeat signal that all subsystems receive.
 */
export interface TickEvent {
  /** The new tick number (after advancement) */
  readonly tick: GlobalTick;
  
  /** Wall-clock time (for human reference) */
  readonly timestamp: EpochMs;
  
  /** Lorenz time delta for this tick */
  readonly dt: number;
  
  /** Current tick mode */
  readonly mode: TickMode;
  
  /** Current tick type (activity level) */
  readonly type: TickType;
  
  /** Current temporal dilation factor */
  readonly lambda: number;
  
  /** Effective interval (baseIntervalMs × λ) */
  readonly effectiveIntervalMs: number;
  
  /** WORM receipt ID (if logged) */
  readonly wormReceiptId?: string;
}

/**
 * TickSubscription - Handler for tick events
 */
export type TickSubscriber = (event: TickEvent) => void;

/**
 * Unsubscribe function returned by subscribe()
 */
export type Unsubscribe = () => void;

// =============================================================================
// TICK STATE
// =============================================================================

/**
 * TickState - Complete state of the tick clock
 * 
 * This is the internal state maintained by TickClock.
 */
export interface TickState {
  /** Current global tick */
  readonly currentTick: GlobalTick;
  
  /** Current mode */
  readonly mode: TickMode;
  
  /** Current tick type */
  readonly type: TickType;
  
  /** Temporal dilation factor (λ) */
  readonly lambda: number;
  
  /** Tick at which clock was started */
  readonly startTick: GlobalTick;
  
  /** Wall-clock time at start */
  readonly startTimestamp: EpochMs;
  
  /** Total ticks advanced this session */
  readonly ticksThisSession: number;
  
  /** Ticks since last homeostasis check */
  readonly ticksSinceHomeostasis: number;
  
  /** Is the clock running? */
  readonly isRunning: boolean;
  
  /** Last error (if any) */
  readonly lastError?: string;
  
  /** Is temporal dilation locked? */
  readonly isTemporalLocked: boolean;
  
  /** Reason for temporal lock (if locked) */
  readonly temporalLockReason?: string;
}

// =============================================================================
// TICK GATE RESULT (CSN-2 Integration)
// =============================================================================

/**
 * TickGateResult - Result of CSN-2 pre-tick check
 * 
 * Before each tick, CSN-2 validates that advancement is safe.
 */
export interface TickGateResult {
  /** Is tick advancement approved? */
  readonly approved: boolean;
  
  /** Denial reason (if not approved) */
  readonly reason?: string;
  
  /** Current fever level (0.0 - 1.0) */
  readonly feverLevel: number;
  
  /** Lorenz bounds check */
  readonly lorenzBounds: {
    readonly xInBounds: boolean;
    readonly yInBounds: boolean;
    readonly zInBounds: boolean;
  };
  
  /** ATP status */
  readonly atpStatus: {
    readonly sufficient: boolean;
    readonly remaining: number;
    readonly requiredForTick: number;
  };
  
  /** HOX compliance */
  readonly hoxCompliant: boolean;
  
  /** Recommended action if denied */
  readonly recommendedAction?: 'WAIT' | 'REDUCE_LAMBDA' | 'HALT' | 'SKELETON';
}

// =============================================================================
// TICK BUDGET (Metabolic Integration)
// =============================================================================

/**
 * TickBudget - ATP cost model for ticks
 * 
 * Different tick types consume different amounts of ATP.
 */
export interface TickBudget {
  /** ATP cost for IDLE tick */
  readonly idleCost: number;
  
  /** ATP cost for COGNITIVE tick */
  readonly cognitiveCost: number;
  
  /** ATP cost for CREATIVE tick */
  readonly creativeCost: number;
  
  /** ATP cost for EMERGENCY tick */
  readonly emergencyCost: number;
}

/**
 * Default tick budget
 */
export const DEFAULT_TICK_BUDGET: TickBudget = {
  idleCost: 0.1,
  cognitiveCost: 1.0,
  creativeCost: 2.0,
  emergencyCost: 0.5,
} as const;

// =============================================================================
// TICK TELEMETRY
// =============================================================================

/**
 * TickTelemetry - Metrics emitted for monitoring
 */
export interface TickTelemetry {
  /** Current tick */
  readonly tick: GlobalTick;
  
  /** Wall-clock timestamp */
  readonly timestamp: EpochMs;
  
  /** Ticks per second (recent average) */
  readonly tickRate: number;
  
  /** Current λ (temporal dilation) */
  readonly lambda: number;
  
  /** Total ticks this session */
  readonly totalTicks: number;
  
  /** Ticks by type (histogram) */
  readonly ticksByType: {
    readonly idle: number;
    readonly cognitive: number;
    readonly creative: number;
    readonly emergency: number;
  };
  
  /** Gate denials (recent count) */
  readonly gateDenials: number;
  
  /** Average tick latency (ms) */
  readonly avgTickLatencyMs: number;
  
  /** Tick budget remaining */
  readonly budgetRemaining: number;
}

// =============================================================================
// WORM INTEGRATION
// =============================================================================

/**
 * TickWORMEvent - Event types for WORM logging
 */
export type TickWORMEventType =
  | 'TICK_CLOCK_INIT'
  | 'TICK_CLOCK_START'
  | 'TICK_CLOCK_STOP'
  | 'TICK_CLOCK_HALT'
  | 'TICK_CLOCK_RESUME'
  | 'TICK_ADVANCE'
  | 'TICK_RATE_CHANGE'
  | 'TICK_MODE_CHANGE'
  | 'TICK_TIMEOUT'
  | 'TICK_GATE_DENIAL'
  | 'TICK_LAMBDA_CHANGE';

/**
 * TickWORMPayload - Payload for WORM events
 */
export interface TickWORMPayload {
  readonly eventType: TickWORMEventType;
  readonly tick: GlobalTick;
  readonly timestamp: EpochMs;
  readonly mode: TickMode;
  readonly type: TickType;
  readonly lambda: number;
  readonly details?: Record<string, unknown>;
}

// =============================================================================
// CONSTITUTIONAL LIMITS
// =============================================================================

/**
 * TickConstitutionalLimits - Hard limits enforced by constitution
 */
export interface TickConstitutionalLimits {
  /** Maximum λ (temporal dilation) - HOX enforced */
  readonly maxLambda: 3.0;
  
  /** Minimum λ - HOX enforced */
  readonly minLambda: 0.5;
  
  /** Maximum ticks per protein validation */
  readonly maxTicksPerProtein: number;
  
  /** Maximum ticks per pipeline */
  readonly maxTicksPerPipeline: number;
  
  /** Maximum ticks per session */
  readonly maxTicksPerSession: number;
  
  /** Maximum ticks between homeostasis */
  readonly maxTicksBetweenHomeostasis: number;
  
  /** Lorenz bound (|x|, |y|, |z| must be < this) */
  readonly lorenzBound: 10;
}

/**
 * Default constitutional limits
 */
export const TICK_CONSTITUTIONAL_LIMITS: TickConstitutionalLimits = {
  maxLambda: 3.0,
  minLambda: 0.5,
  maxTicksPerProtein: 5,
  maxTicksPerPipeline: 50,
  maxTicksPerSession: 10_000,
  maxTicksBetweenHomeostasis: 100,
  lorenzBound: 10,
} as const;

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create a GlobalTick from a number
 */
export function createGlobalTick(n: number): GlobalTick {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`Invalid GlobalTick: must be non-negative integer, got ${n}`);
  }
  return n as GlobalTick;
}

/**
 * Create an EpochMs from Date.now()
 */
export function createEpochMs(ms?: number): EpochMs {
  return (ms ?? Date.now()) as EpochMs;
}

/**
 * Create a TickDelta from a number
 */
export function createTickDelta(n: number): TickDelta {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`Invalid TickDelta: must be non-negative integer, got ${n}`);
  }
  return n as TickDelta;
}

/**
 * Calculate Lorenz dt from tick config
 */
export function calculateLorenzDt(config: TickConfig): number {
  return config.lorenzScale;
}

/**
 * Calculate effective interval with λ modulation
 */
export function calculateEffectiveInterval(baseIntervalMs: number, lambda: number): number {
  return baseIntervalMs * lambda;
}

/**
 * Get ATP cost for a tick type
 */
export function getTickATPCost(type: TickType, budget: TickBudget = DEFAULT_TICK_BUDGET): number {
  switch (type) {
    case 'IDLE':
      return budget.idleCost;
    case 'COGNITIVE':
      return budget.cognitiveCost;
    case 'CREATIVE':
      return budget.creativeCost;
    case 'EMERGENCY':
      return budget.emergencyCost;
    default:
      return budget.cognitiveCost;
  }
}

/**
 * Validate λ against constitutional bounds
 */
export function validateLambda(lambda: number): boolean {
  return lambda >= TICK_CONSTITUTIONAL_LIMITS.minLambda && 
         lambda <= TICK_CONSTITUTIONAL_LIMITS.maxLambda;
}

/**
 * Clamp λ to constitutional bounds
 */
export function clampLambda(lambda: number): number {
  return Math.max(
    TICK_CONSTITUTIONAL_LIMITS.minLambda,
    Math.min(TICK_CONSTITUTIONAL_LIMITS.maxLambda, lambda)
  );
}
