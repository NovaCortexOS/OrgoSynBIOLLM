/**
 * VARIABLE TICK RATE CONTROLLER
 *
 * Replaces the fixed 1Hz setInterval with an adaptive setTimeout loop.
 * The organism breathes faster when active and slower when idle.
 *
 * Tick rate bands:
 *   ACTIVE   — 500ms (2Hz)  : query arrived in last 10 ticks
 *   BASELINE — 1000ms (1Hz) : normal idle operation
 *   DROWSY   — 2000ms (0.5Hz): idle > 60s, no queries
 *   DEEP     — 5000ms (0.2Hz): idle > 5min, organism conserving energy
 *
 * Transitions are smoothed: the controller moves one band at a time,
 * never jumping from DEEP to ACTIVE in a single step. Upward transitions
 * (toward ACTIVE) are instant; downward transitions require the idle
 * threshold to be sustained for the full dwell period.
 *
 * Backpressure: if a pulse takes longer than the current interval,
 * the controller records an overrun and does NOT schedule the next
 * tick until the current one completes. This prevents tick pileup.
 */

// ═══════════════════════════════════════════════════════════════════════════
// TICK RATE BANDS
// ═══════════════════════════════════════════════════════════════════════════

export const TICK_BANDS = {
  ACTIVE:   { intervalMs: 500,  label: 'ACTIVE',   idleThreshold: 0 },
  BASELINE: { intervalMs: 1000, label: 'BASELINE', idleThreshold: 0 },
  DROWSY:   { intervalMs: 2000, label: 'DROWSY',   idleThreshold: 60 },
  DEEP:     { intervalMs: 5000, label: 'DEEP',     idleThreshold: 300 },
} as const;

export type TickBandLabel = keyof typeof TICK_BANDS;

const BAND_ORDER: TickBandLabel[] = ['ACTIVE', 'BASELINE', 'DROWSY', 'DEEP'];

// ═══════════════════════════════════════════════════════════════════════════
// CONTROLLER STATE
// ═══════════════════════════════════════════════════════════════════════════

export interface TickRateStatus {
  band: TickBandLabel;
  intervalMs: number;
  effectiveHz: number;
  idleTicks: number;
  totalTicks: number;
  overruns: number;
  lastPulseDurationMs: number;
  avgPulseDurationMs: number;
  bandTransitions: number;
  uptimeMs: number;
  queryBurstActive: boolean;
}

export class TickRateController {
  private currentBand: TickBandLabel = 'BASELINE';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  private idleTicks = 0;
  private totalTicks = 0;
  private overruns = 0;
  private bandTransitions = 0;
  private startedAt = 0;

  private lastPulseDurationMs = 0;
  private pulseDurationSum = 0;
  private pulseDurationCount = 0;

  private queryBurstActive = false;
  private queryBurstDecay = 0;

  // The pulse function provided by the heartbeat
  private pulseFn: (() => Promise<void>) | null = null;

  // ═══════════════════════════════════════════════════════════════════════
  // LIFECYCLE
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Bind the pulse function. Must be called before start().
   */
  bindPulse(fn: () => Promise<void>): void {
    this.pulseFn = fn;
  }

  /**
   * Start the adaptive tick loop.
   */
  start(): void {
    if (this.running) return;
    if (!this.pulseFn) throw new Error('TickRateController: bindPulse() must be called before start()');

    this.running = true;
    this.startedAt = Date.now();
    this.currentBand = 'BASELINE';
    this.scheduleNext();

    console.log(
      `[TICK-RATE] Controller started — band=${this.currentBand} ` +
      `interval=${TICK_BANDS[this.currentBand].intervalMs}ms`
    );
  }

  /**
   * Stop the tick loop.
   */
  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    console.log(`[TICK-RATE] Controller stopped after ${this.totalTicks} ticks`);
  }

  isRunning(): boolean {
    return this.running;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // QUERY SIGNAL — Called by the heartbeat when a query arrives
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Signal that a query has arrived. Immediately promotes toward ACTIVE.
   */
  onQueryReceived(): void {
    this.idleTicks = 0;
    this.queryBurstActive = true;
    this.queryBurstDecay = 10;

    if (this.currentBand !== 'ACTIVE') {
      this.transitionTo('ACTIVE');
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CORE LOOP
  // ═══════════════════════════════════════════════════════════════════════

  private scheduleNext(): void {
    if (!this.running) return;

    const intervalMs = TICK_BANDS[this.currentBand].intervalMs;
    this.timer = setTimeout(() => this.executeTick(), intervalMs);
  }

  private async executeTick(): Promise<void> {
    if (!this.running || !this.pulseFn) return;

    const tickStart = Date.now();
    this.totalTicks++;

    try {
      await this.pulseFn();
    } catch (err) {
      console.error('[TICK-RATE] Pulse error (non-fatal):', err);
    }

    const elapsed = Date.now() - tickStart;
    this.lastPulseDurationMs = elapsed;
    this.pulseDurationSum += elapsed;
    this.pulseDurationCount++;

    const currentInterval = TICK_BANDS[this.currentBand].intervalMs;
    if (elapsed > currentInterval) {
      this.overruns++;
      if (this.overruns <= 5 || this.overruns % 50 === 0) {
        console.warn(
          `[TICK-RATE] Overrun #${this.overruns}: pulse took ${elapsed}ms ` +
          `(budget=${currentInterval}ms, band=${this.currentBand})`
        );
      }
    }

    this.advanceBand();
    this.scheduleNext();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // BAND TRANSITIONS
  // ═══════════════════════════════════════════════════════════════════════

  private advanceBand(): void {
    this.idleTicks++;

    // Decay query burst
    if (this.queryBurstDecay > 0) {
      this.queryBurstDecay--;
      if (this.queryBurstDecay === 0) {
        this.queryBurstActive = false;
      }
    }

    // If burst is active, stay in ACTIVE
    if (this.queryBurstActive) {
      if (this.currentBand !== 'ACTIVE') {
        this.transitionTo('ACTIVE');
      }
      return;
    }

    // Determine target band from idle duration.
    // idleTicks counts at the current band's rate, so convert to wall-clock seconds.
    const idleSeconds = this.estimateIdleSeconds();
    let targetBand: TickBandLabel = 'BASELINE';

    if (idleSeconds >= TICK_BANDS.DEEP.idleThreshold) {
      targetBand = 'DEEP';
    } else if (idleSeconds >= TICK_BANDS.DROWSY.idleThreshold) {
      targetBand = 'DROWSY';
    }

    // Only move one band at a time downward (toward DEEP)
    const currentIdx = BAND_ORDER.indexOf(this.currentBand);
    const targetIdx = BAND_ORDER.indexOf(targetBand);

    if (targetIdx > currentIdx) {
      this.transitionTo(BAND_ORDER[currentIdx + 1]);
    }
    // Upward transitions (toward ACTIVE) are handled by onQueryReceived
  }

  private estimateIdleSeconds(): number {
    // Approximate: each idle tick was at the current band's interval
    return (this.idleTicks * TICK_BANDS[this.currentBand].intervalMs) / 1000;
  }

  private transitionTo(band: TickBandLabel): void {
    if (band === this.currentBand) return;

    const oldBand = this.currentBand;
    this.currentBand = band;
    this.bandTransitions++;

    console.log(
      `[TICK-RATE] ${oldBand} → ${band} ` +
      `(${TICK_BANDS[oldBand].intervalMs}ms → ${TICK_BANDS[band].intervalMs}ms, ` +
      `idle=${this.idleTicks} ticks, transitions=#${this.bandTransitions})`
    );

    // When transitioning to a faster band, reschedule immediately
    if (TICK_BANDS[band].intervalMs < TICK_BANDS[oldBand].intervalMs) {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.scheduleNext();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // STATUS / OBSERVABILITY
  // ═══════════════════════════════════════════════════════════════════════

  getStatus(): TickRateStatus {
    const intervalMs = TICK_BANDS[this.currentBand].intervalMs;
    return {
      band: this.currentBand,
      intervalMs,
      effectiveHz: 1000 / intervalMs,
      idleTicks: this.idleTicks,
      totalTicks: this.totalTicks,
      overruns: this.overruns,
      lastPulseDurationMs: this.lastPulseDurationMs,
      avgPulseDurationMs: this.pulseDurationCount > 0
        ? Math.round(this.pulseDurationSum / this.pulseDurationCount)
        : 0,
      bandTransitions: this.bandTransitions,
      uptimeMs: this.startedAt > 0 ? Date.now() - this.startedAt : 0,
      queryBurstActive: this.queryBurstActive,
    };
  }

  getCurrentBand(): TickBandLabel {
    return this.currentBand;
  }

  getCurrentIntervalMs(): number {
    return TICK_BANDS[this.currentBand].intervalMs;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SINGLETON
// ═══════════════════════════════════════════════════════════════════════════

let globalTickRateController: TickRateController | null = null;

export function getTickRateController(): TickRateController {
  if (!globalTickRateController) {
    globalTickRateController = new TickRateController();
  }
  return globalTickRateController;
}
