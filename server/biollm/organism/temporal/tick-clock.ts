/**
 * BioLLM Tick System - TickClock Implementation
 * CHR11 TEMPORAL - The Organism's Heartbeat
 * 
 * @module server/biollm/organism/temporal/tick-clock
 * @author Claude (Opus 4.5) for TGA1
 * @date January 17, 2026
 * 
 * GENE: GENE_TICK_CLOCK
 * CHROMOSOME: CHR11 (Temporal)
 * LOCUS: CHR11q14
 * 
 * CONSTITUTIONAL CONSTRAINT:
 * TickClock is the ONLY component allowed to increment GlobalTick.
 * Any attempt to modify GlobalTick from elsewhere = SACRED_BREACH.
 * 
 * INVARIANTS:
 * 1. Monotonicity: getCurrentTick() never returns lower value than before
 * 2. Lorenz Sync: After N advance() calls, Lorenz has taken exactly N steps
 * 3. WORM Order: Receipts at tick N come before receipts at tick N+1
 * 4. λ Effect: With λ=2.0, wall-clock time between ticks doubles
 * 5. Budget Enforcement: Pipeline aborts if tick budget exceeded
 */

import {
  GlobalTick,
  EpochMs,
  TickMode,
  TickType,
  TickConfig,
  TickEvent,
  TickState,
  TickGateResult,
  TickSubscriber,
  Unsubscribe,
  TickTelemetry,
  TickWORMEventType,
  TickWORMPayload,
  TickBudget,
  DEFAULT_TICK_CONFIG,
  DEFAULT_TICK_BUDGET,
  TICK_CONSTITUTIONAL_LIMITS,
  createGlobalTick,
  createEpochMs,
  calculateLorenzDt,
  calculateEffectiveInterval,
  getTickATPCost,
  validateLambda,
  clampLambda,
} from './tick-types';

// =============================================================================
// LORENZ STATE INTERFACE (for integration)
// =============================================================================

/**
 * LorenzState - The chaos dynamics state
 * Must match existing LorenzState in navigation/index.ts
 */
export interface LorenzState {
  x: number;
  y: number;
  z: number;
  t: GlobalTick;  // Changed from EpochMs to GlobalTick
  alpha: number;  // EM coupling (0 during training)
}

/**
 * LorenzParams - The Lorenz equation parameters
 */
export interface LorenzParams {
  readonly sigma: number;  // σ = 10
  readonly rho: number;    // ρ = 28
  readonly beta: number;   // β = 8/3
}

/**
 * Default Lorenz parameters (canonical values)
 */
export const LORENZ_PARAMS: LorenzParams = {
  sigma: 10,
  rho: 28,
  beta: 8 / 3,  // 2.666...
} as const;

// =============================================================================
// TICK CLOCK CLASS
// =============================================================================

/**
 * TickClock - The organism's heartbeat
 * 
 * This is the single source of truth for organismic time.
 * Located in CHR11 (Temporal) as GENE_TICK_CLOCK.
 * 
 * Pattern borrowed from V3NSE tick architecture:
 * - Config-driven intervals
 * - Event emission to subscribers
 * - Pre-tick gate check (CSN-2)
 * - Post-tick logging (WORM)
 * 
 * But fully governed (CSN-2, WORM, HOX) and chromosome-native.
 */
export class TickClock {
  // Configuration (immutable after construction)
  private readonly config: TickConfig;
  private readonly budget: TickBudget;
  
  // State (mutable)
  private _currentTick: GlobalTick;
  private _mode: TickMode;
  private _type: TickType;
  private _lambda: number;
  private _isRunning: boolean;
  private _startTick: GlobalTick;
  private _startTimestamp: EpochMs;
  private _ticksThisSession: number;
  private _ticksSinceHomeostasis: number;
  private _lastError?: string;
  
  // Temporal lock (prevents λ modification during cognition)
  private _temporalLock: boolean = false;
  private _lockReason?: string;
  
  // Lorenz state (owned by tick clock)
  private _lorenzState: LorenzState;
  
  // Subscribers
  private readonly subscribers: Set<TickSubscriber>;
  
  // Telemetry
  private _ticksByType: {
    idle: number;
    cognitive: number;
    creative: number;
    emergency: number;
  };
  private _gateDenials: number;
  private _recentTickTimestamps: number[];
  
  // Timer (for LIVE mode)
  private intervalId?: ReturnType<typeof setInterval>;
  
  // WORM integration (injected)
  private wormEmitter?: (payload: TickWORMPayload) => string;
  
  // CSN-2 gate (injected)
  private gateChecker?: () => TickGateResult;

  // ==========================================================================
  // CONSTRUCTOR
  // ==========================================================================
  
  constructor(config: Partial<TickConfig> = {}) {
    // Merge with defaults
    this.config = { ...DEFAULT_TICK_CONFIG, ...config };
    this.budget = DEFAULT_TICK_BUDGET;
    
    // Initialize state
    this._currentTick = createGlobalTick(0);
    this._mode = this.config.initialMode;
    this._type = 'IDLE';
    this._lambda = 1.0;
    this._isRunning = false;
    this._startTick = createGlobalTick(0);
    this._startTimestamp = createEpochMs();
    this._ticksThisSession = 0;
    this._ticksSinceHomeostasis = 0;
    
    // Initialize Lorenz state (at origin of attractor)
    this._lorenzState = {
      x: 0.1,  // Small perturbation to avoid unstable equilibrium
      y: 0.1,
      z: 0.1,
      t: createGlobalTick(0),
      alpha: 0,  // Dormant during training
    };
    
    // Initialize collections
    this.subscribers = new Set();
    this._ticksByType = { idle: 0, cognitive: 0, creative: 0, emergency: 0 };
    this._gateDenials = 0;
    this._recentTickTimestamps = [];
  }

  // ==========================================================================
  // DEPENDENCY INJECTION
  // ==========================================================================
  
  /**
   * Inject WORM emitter for tick logging
   */
  setWORMEmitter(emitter: (payload: TickWORMPayload) => string): void {
    this.wormEmitter = emitter;
    this.emitWORM('TICK_CLOCK_INIT', { initialized: true });
  }
  
  /**
   * Inject CSN-2 gate checker for pre-tick validation
   */
  setGateChecker(checker: () => TickGateResult): void {
    this.gateChecker = checker;
  }

  // ==========================================================================
  // PUBLIC API - GETTERS
  // ==========================================================================
  
  /**
   * Get current global tick
   */
  getCurrentTick(): GlobalTick {
    return this._currentTick;
  }
  
  /**
   * Get current mode
   */
  getMode(): TickMode {
    return this._mode;
  }
  
  /**
   * Get current tick type
   */
  getType(): TickType {
    return this._type;
  }
  
  /**
   * Get current λ (temporal dilation factor)
   */
  getLambda(): number {
    return this._lambda;
  }
  
  /**
   * Get current Lorenz state
   */
  getLorenzState(): Readonly<LorenzState> {
    return { ...this._lorenzState };
  }
  
  /**
   * Get tick rate (ticks per second, base rate)
   */
  getTickRate(): number {
    return 1000 / this.config.baseIntervalMs;
  }
  
  /**
   * Get effective tick rate (after λ modulation)
   */
  getEffectiveTickRate(): number {
    return this.getTickRate() / this._lambda;
  }
  
  /**
   * Get complete state snapshot
   */
  getState(): TickState {
    return {
      currentTick: this._currentTick,
      mode: this._mode,
      type: this._type,
      lambda: this._lambda,
      startTick: this._startTick,
      startTimestamp: this._startTimestamp,
      ticksThisSession: this._ticksThisSession,
      ticksSinceHomeostasis: this._ticksSinceHomeostasis,
      isRunning: this._isRunning,
      lastError: this._lastError,
      // Temporal lock state
      isTemporalLocked: this._temporalLock,
      temporalLockReason: this._lockReason,
    };
  }
  
  /**
   * Get telemetry metrics
   */
  getTelemetry(): TickTelemetry {
    const now = Date.now();
    const recentTicks = this._recentTickTimestamps.filter(t => now - t < 1000);
    
    return {
      tick: this._currentTick,
      timestamp: createEpochMs(),
      tickRate: recentTicks.length,
      lambda: this._lambda,
      totalTicks: this._ticksThisSession,
      ticksByType: { ...this._ticksByType },
      gateDenials: this._gateDenials,
      avgTickLatencyMs: this.calculateAvgLatency(),
      budgetRemaining: this.config.maxTicksPerSession - this._ticksThisSession,
    };
  }
  
  /**
   * Check if clock is running
   */
  isRunning(): boolean {
    return this._isRunning;
  }

  // ==========================================================================
  // PUBLIC API - CONTROL
  // ==========================================================================
  
  /**
   * Start the tick clock
   * 
   * In LIVE mode, starts interval timer.
   * In SYNTHETIC/REPLAY mode, just marks as running.
   */
  start(): void {
    if (this._isRunning) {
      return;
    }
    
    if (this._mode === 'HALTED') {
      this._lastError = 'Cannot start: clock is HALTED (requires TGA1 authority)';
      return;
    }
    
    this._isRunning = true;
    this._startTick = this._currentTick;
    this._startTimestamp = createEpochMs();
    
    // In LIVE mode, start interval timer
    if (this._mode === 'LIVE') {
      this.startIntervalTimer();
    }
    
    this.emitWORM('TICK_CLOCK_START', {
      mode: this._mode,
      lambda: this._lambda,
    });
  }
  
  /**
   * Stop the tick clock
   */
  stop(): void {
    if (!this._isRunning) {
      return;
    }
    
    this._isRunning = false;
    
    // Stop interval timer if running
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    
    this.emitWORM('TICK_CLOCK_STOP', {
      totalTicks: this._ticksThisSession,
    });
  }
  
  /**
   * Halt the tick clock (emergency)
   * 
   * CONSTITUTIONAL: This is a sacred operation.
   * Once halted, only TGA1 can resume.
   */
  halt(): void {
    this.stop();
    this._mode = 'HALTED';
    
    this.emitWORM('TICK_CLOCK_HALT', {
      reason: 'Emergency halt',
      tick: this._currentTick,
    });
  }
  
  /**
   * Resume from HALTED state
   * 
   * CONSTITUTIONAL: Requires TGA1 authority (not enforced here,
   * caller must verify TGA1 authorization before calling).
   */
  resume(newMode: TickMode = 'SYNTHETIC'): void {
    if (this._mode !== 'HALTED') {
      return;
    }
    
    this._mode = newMode;
    
    this.emitWORM('TICK_CLOCK_RESUME', {
      newMode,
      resumedAt: this._currentTick,
    });
  }
  
  /**
   * Set tick mode
   */
  setMode(mode: TickMode): void {
    if (mode === 'HALTED') {
      this.halt();
      return;
    }
    
    const oldMode = this._mode;
    this._mode = mode;
    
    // Handle LIVE mode timer
    if (oldMode === 'LIVE' && mode !== 'LIVE') {
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = undefined;
      }
    } else if (oldMode !== 'LIVE' && mode === 'LIVE' && this._isRunning) {
      this.startIntervalTimer();
    }
    
    this.emitWORM('TICK_MODE_CHANGE', {
      from: oldMode,
      to: mode,
    });
  }
  
  /**
   * Set tick type (activity level)
   */
  setType(type: TickType): void {
    this._type = type;
  }
  
  /**
   * Set λ (temporal dilation factor)
   * 
   * CONSTITUTIONAL: Must be within bounds (0.5 ≤ λ ≤ 3.0)
   * INVARIANT: Cannot modify while temporal lock is active
   * 
   * λ = 1.0: Normal time flow
   * λ > 1.0: Time slows (stressed, high curvature)
   * λ < 1.0: Time speeds (urgent, low curvature)
   */
  setLambda(lambda: number): boolean {
    // Check temporal lock (local invariance)
    if (this._temporalLock) {
      this._lastError = `Cannot modify λ during cognitive operation: ${this._lockReason}`;
      return false;
    }
    
    // Validate bounds
    if (!validateLambda(lambda)) {
      const clamped = clampLambda(lambda);
      this._lastError = `Lambda ${lambda} out of bounds, clamped to ${clamped}`;
      lambda = clamped;
    }
    
    const oldLambda = this._lambda;
    this._lambda = lambda;
    
    // Update interval timer if in LIVE mode
    if (this._mode === 'LIVE' && this._isRunning) {
      this.restartIntervalTimer();
    }
    
    this.emitWORM('TICK_LAMBDA_CHANGE', {
      action: 'MODULATE',
      from: oldLambda,
      to: lambda,
    });
    
    return true;
  }
  
  // ==========================================================================
  // TEMPORAL LOCK (Local Invariance)
  // ==========================================================================

  /**
   * Lock temporal dilation during cognitive operations
   * 
   * While locked, λ cannot be modified. This ensures time flows
   * uniformly within a single cognitive moment (pipeline execution).
   * 
   * PRINCIPLE: Local invariance + global dilation
   * - Within a thought → time is constant
   * - Between thoughts → time may dilate
   */
  lockTemporal(reason: string = 'Cognitive operation in progress'): void {
    if (this._temporalLock) {
      return; // Already locked
    }
    
    this._temporalLock = true;
    this._lockReason = reason;
    
    this.emitWORM('TICK_LAMBDA_CHANGE', {
      action: 'TEMPORAL_LOCK',
      reason,
      lockedLambda: this._lambda,
    });
  }

  /**
   * Unlock temporal dilation after cognitive operations complete
   * 
   * Called at pipeline end. After unlock, λ may be modulated
   * based on system state (stress, urgency, curvature).
   */
  unlockTemporal(): void {
    if (!this._temporalLock) {
      return; // Not locked
    }
    
    const wasLockedAt = this._lambda;
    this._temporalLock = false;
    this._lockReason = undefined;
    
    this.emitWORM('TICK_LAMBDA_CHANGE', {
      action: 'TEMPORAL_UNLOCK',
      unlockedLambda: wasLockedAt,
    });
  }

  /**
   * Check if temporal dilation is locked
   */
  isTemporalLocked(): boolean {
    return this._temporalLock;
  }

  /**
   * Get the reason for temporal lock (if locked)
   */
  getTemporalLockReason(): string | undefined {
    return this._lockReason;
  }

  /**
   * Set Lorenz α coupling (EM field strength)
   * 
   * CONSTITUTIONAL: α ≤ 0.15 (HOX enforced)
   */
  setLorenzAlpha(alpha: number): void {
    // HOX limit
    const maxAlpha = 0.15;
    if (alpha > maxAlpha) {
      this._lastError = `Lorenz alpha ${alpha} exceeds HOX limit ${maxAlpha}`;
      alpha = maxAlpha;
    }
    
    this._lorenzState = {
      ...this._lorenzState,
      alpha: Math.max(0, alpha),
    };
  }

  // ==========================================================================
  // PUBLIC API - TICK ADVANCEMENT
  // ==========================================================================
  
  /**
   * Advance the tick clock by one tick
   * 
   * This is the CORE OPERATION. Only this method increments GlobalTick.
   * 
   * Lifecycle:
   * 1. Pre-tick gate check (CSN-2)
   * 2. Increment GlobalTick
   * 3. Step Lorenz dynamics
   * 4. Emit tick event to subscribers
   * 5. Post-tick WORM logging
   * 6. Return new tick
   */
  advance(): GlobalTick | null {
    // Check if running
    if (!this._isRunning) {
      this._lastError = 'Cannot advance: clock not running';
      return null;
    }
    
    // Check mode
    if (this._mode === 'HALTED') {
      this._lastError = 'Cannot advance: clock is HALTED';
      return null;
    }
    
    // Pre-tick gate check (CSN-2)
    if (this.gateChecker) {
      const gateResult = this.gateChecker();
      if (!gateResult.approved) {
        this._gateDenials++;
        this._lastError = `Gate denied: ${gateResult.reason}`;
        
        this.emitWORM('TICK_GATE_DENIAL', {
          reason: gateResult.reason,
          feverLevel: gateResult.feverLevel,
          recommendedAction: gateResult.recommendedAction,
        });
        
        // Handle recommended action
        if (gateResult.recommendedAction === 'HALT') {
          this.halt();
        } else if (gateResult.recommendedAction === 'SKELETON') {
          this.setType('EMERGENCY');
        }
        
        return null;
      }
    }
    
    // Check session budget
    if (this._ticksThisSession >= this.config.maxTicksPerSession) {
      this._lastError = 'Session tick budget exhausted';
      this.emitWORM('TICK_TIMEOUT', {
        type: 'SESSION_BUDGET',
        ticksUsed: this._ticksThisSession,
        maxTicks: this.config.maxTicksPerSession,
      });
      return null;
    }
    
    // === THE SACRED INCREMENT ===
    const newTick = createGlobalTick(this._currentTick + 1);
    this._currentTick = newTick;
    this._ticksThisSession++;
    this._ticksSinceHomeostasis++;
    
    // Update tick type histogram
    switch (this._type) {
      case 'IDLE':
        this._ticksByType.idle++;
        break;
      case 'COGNITIVE':
        this._ticksByType.cognitive++;
        break;
      case 'CREATIVE':
        this._ticksByType.creative++;
        break;
      case 'EMERGENCY':
        this._ticksByType.emergency++;
        break;
    }
    
    // Record timestamp for rate calculation
    const now = Date.now();
    this._recentTickTimestamps.push(now);
    this._recentTickTimestamps = this._recentTickTimestamps.filter(t => now - t < 1000);
    
    // Step Lorenz dynamics
    this.stepLorenz();
    
    // Create tick event
    const event: TickEvent = {
      tick: newTick,
      timestamp: createEpochMs(now),
      dt: calculateLorenzDt(this.config),
      mode: this._mode,
      type: this._type,
      lambda: this._lambda,
      effectiveIntervalMs: calculateEffectiveInterval(this.config.baseIntervalMs, this._lambda),
    };
    
    // Emit to subscribers
    this.notifySubscribers(event);
    
    // Post-tick WORM logging (if configured)
    if (this.config.logEveryTick) {
      this.emitWORM('TICK_ADVANCE', {
        lorenzState: this._lorenzState,
        type: this._type,
      });
    }
    
    return newTick;
  }
  
  /**
   * Advance multiple ticks (for batch processing)
   * 
   * Returns array of ticks advanced, or empty array if none could advance.
   */
  advanceMultiple(count: number): GlobalTick[] {
    const ticks: GlobalTick[] = [];
    
    for (let i = 0; i < count; i++) {
      const tick = this.advance();
      if (tick === null) {
        break;
      }
      ticks.push(tick);
    }
    
    return ticks;
  }

  // ==========================================================================
  // PUBLIC API - SUBSCRIPTION
  // ==========================================================================
  
  /**
   * Subscribe to tick events
   */
  subscribe(handler: TickSubscriber): Unsubscribe {
    this.subscribers.add(handler);
    
    return () => {
      this.subscribers.delete(handler);
    };
  }

  // ==========================================================================
  // PRIVATE - LORENZ DYNAMICS
  // ==========================================================================
  
  /**
   * Step Lorenz dynamics by one tick
   * 
   * The Lorenz equations:
   *   dx/dt = σ(y - x)
   *   dy/dt = x(ρ - z) - y
   *   dz/dt = xy - βz
   * 
   * Integration: Euler method with dt from config
   */
  private stepLorenz(): void {
    const { x, y, z, alpha } = this._lorenzState;
    const { sigma, rho, beta } = LORENZ_PARAMS;
    const dt = calculateLorenzDt(this.config);
    
    // Lorenz equations
    const dx = sigma * (y - x);
    const dy = x * (rho - z) - y;
    const dz = x * y - beta * z;
    
    // Euler integration
    const newX = x + dx * dt;
    const newY = y + dy * dt;
    const newZ = z + dz * dt;
    
    // Bound check (CSN-2 safety)
    const bound = TICK_CONSTITUTIONAL_LIMITS.lorenzBound;
    const bounded = {
      x: Math.max(-bound, Math.min(bound, newX)),
      y: Math.max(-bound, Math.min(bound, newY)),
      z: Math.max(-bound, Math.min(bound, newZ)),
    };
    
    // Update state
    this._lorenzState = {
      x: bounded.x,
      y: bounded.y,
      z: bounded.z,
      t: this._currentTick,
      alpha,
    };
  }

  // ==========================================================================
  // PRIVATE - INTERVAL TIMER (LIVE MODE)
  // ==========================================================================
  
  private startIntervalTimer(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    
    const effectiveInterval = calculateEffectiveInterval(
      this.config.baseIntervalMs,
      this._lambda
    );
    
    this.intervalId = setInterval(() => {
      this.advance();
    }, effectiveInterval);
  }
  
  private restartIntervalTimer(): void {
    if (this._mode === 'LIVE' && this._isRunning) {
      this.startIntervalTimer();
    }
  }

  // ==========================================================================
  // PRIVATE - NOTIFICATION
  // ==========================================================================
  
  private notifySubscribers(event: TickEvent): void {
    this.subscribers.forEach((subscriber) => {
      try {
        subscriber(event);
      } catch (error) {
        this._lastError = `Subscriber error: ${error}`;
      }
    });
  }

  // ==========================================================================
  // PRIVATE - WORM INTEGRATION
  // ==========================================================================
  
  private emitWORM(eventType: TickWORMEventType, details?: Record<string, unknown>): void {
    if (!this.wormEmitter) {
      return;
    }
    
    const payload: TickWORMPayload = {
      eventType,
      tick: this._currentTick,
      timestamp: createEpochMs(),
      mode: this._mode,
      type: this._type,
      lambda: this._lambda,
      details,
    };
    
    try {
      this.wormEmitter(payload);
    } catch (error) {
      this._lastError = `WORM emit error: ${error}`;
    }
  }

  // ==========================================================================
  // PRIVATE - TELEMETRY
  // ==========================================================================
  
  private calculateAvgLatency(): number {
    if (this._recentTickTimestamps.length < 2) {
      return 0;
    }
    
    let totalDelta = 0;
    for (let i = 1; i < this._recentTickTimestamps.length; i++) {
      totalDelta += this._recentTickTimestamps[i] - this._recentTickTimestamps[i - 1];
    }
    
    return totalDelta / (this._recentTickTimestamps.length - 1);
  }

  // ==========================================================================
  // HOMEOSTASIS INTEGRATION
  // ==========================================================================
  
  /**
   * Reset homeostasis counter (called after homeostasis check)
   */
  resetHomeostasisCounter(): void {
    this._ticksSinceHomeostasis = 0;
  }
  
  /**
   * Check if homeostasis is overdue
   */
  isHomeostasisOverdue(): boolean {
    return this._ticksSinceHomeostasis >= this.config.maxTicksBetweenHomeostasis;
  }
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

/**
 * Create a new TickClock instance
 */
export function createTickClock(config?: Partial<TickConfig>): TickClock {
  return new TickClock(config);
}

// =============================================================================
// SINGLETON (for global access)
// =============================================================================

let globalTickClock: TickClock | null = null;

/**
 * Get or create the global tick clock instance
 */
export function getGlobalTickClock(config?: Partial<TickConfig>): TickClock {
  if (!globalTickClock) {
    globalTickClock = createTickClock(config);
  }
  return globalTickClock;
}

/**
 * Reset the global tick clock (for testing)
 */
export function resetGlobalTickClock(): void {
  if (globalTickClock) {
    globalTickClock.stop();
  }
  globalTickClock = null;
}
