/**
 * V5 C5: Latency Budget Measurement
 * 
 * Measures and reports p50/p95 latencies for:
 * - UI action → server ack
 * - Server tick → UI render (SSE)
 * - SSE jitter (inter-frame variance)
 * 
 * @l5-compliant Latency budget for real-time system compliance
 */

// ============================================================================
// TYPES
// ============================================================================

export interface LatencySample {
  timestamp: number;
  latencyMs: number;
  type: 'action_ack' | 'tick_render' | 'sse_frame';
}

export interface LatencyStats {
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  mean: number;
  stdDev: number;
  sampleCount: number;
}

export interface LatencyBudgetReport {
  /** Latency from UI action to server acknowledgement */
  actionToAck: LatencyStats;
  /** Latency from server tick to UI render */
  tickToRender: LatencyStats;
  /** SSE frame jitter (variance in inter-frame timing) */
  sseJitter: LatencyStats;
  /** Overall budget assessment */
  budgetAssessment: {
    actionAckWithinBudget: boolean;
    tickRenderWithinBudget: boolean;
    jitterWithinBudget: boolean;
    overallStatus: 'OK' | 'WARNING' | 'CRITICAL';
  };
  /** Budget thresholds (in ms) */
  thresholds: {
    actionAckP95: number;
    tickRenderP95: number;
    sseJitterP95: number;
  };
  /** Report metadata */
  metadata: {
    startTime: number;
    endTime: number;
    durationMs: number;
    samplesCollected: number;
  };
}

// ============================================================================
// LATENCY TRACKER
// ============================================================================

class LatencyTracker {
  private actionAckSamples: LatencySample[] = [];
  private tickRenderSamples: LatencySample[] = [];
  private sseSamples: LatencySample[] = [];
  
  private lastSSEFrame: number = 0;
  private isCollecting: boolean = false;
  private collectionStartTime: number = 0;
  
  // Budget thresholds (ms)
  private readonly THRESHOLDS = {
    actionAckP95: 100,    // 100ms for action acknowledgement
    tickRenderP95: 300,   // 300ms for tick to render (Lorenz + Kuramoto + gravity + Hebbian + ensemble)
    sseJitterP95: 50,     // 50ms jitter tolerance
  };
  
  private readonly MAX_SAMPLES = 1000;
  
  /**
   * Start collecting latency samples
   */
  startCollection(): void {
    this.actionAckSamples = [];
    this.tickRenderSamples = [];
    this.sseSamples = [];
    this.lastSSEFrame = 0;
    this.isCollecting = true;
    this.collectionStartTime = Date.now();
    console.log('[LATENCY] Started latency collection');
  }
  
  /**
   * Stop collecting and return report
   */
  stopCollection(): LatencyBudgetReport {
    this.isCollecting = false;
    const endTime = Date.now();
    
    const report = this.generateReport(endTime);
    console.log(`[LATENCY] Stopped collection - ${report.metadata.samplesCollected} samples`);
    
    return report;
  }
  
  /**
   * Record an action-to-ack latency
   */
  recordActionAck(startTime: number, ackTime: number): void {
    if (!this.isCollecting) return;
    
    const latencyMs = ackTime - startTime;
    this.addSample(this.actionAckSamples, {
      timestamp: ackTime,
      latencyMs,
      type: 'action_ack',
    });
  }
  
  /**
   * Record a tick-to-render latency
   */
  recordTickRender(tickTime: number, renderTime: number): void {
    if (!this.isCollecting) return;
    
    const latencyMs = renderTime - tickTime;
    this.addSample(this.tickRenderSamples, {
      timestamp: renderTime,
      latencyMs,
      type: 'tick_render',
    });
  }
  
  /**
   * Record an SSE frame and calculate jitter
   */
  recordSSEFrame(frameTime: number, expectedIntervalMs: number = 100): void {
    if (!this.isCollecting) return;
    
    if (this.lastSSEFrame > 0) {
      const actualInterval = frameTime - this.lastSSEFrame;
      const jitter = Math.abs(actualInterval - expectedIntervalMs);
      
      this.addSample(this.sseSamples, {
        timestamp: frameTime,
        latencyMs: jitter,
        type: 'sse_frame',
      });
    }
    
    this.lastSSEFrame = frameTime;
  }
  
  /**
   * Check if currently collecting
   */
  isCollectionActive(): boolean {
    return this.isCollecting;
  }
  
  /**
   * Get current collection status
   */
  getStatus(): { isCollecting: boolean; sampleCounts: Record<string, number>; durationMs: number } {
    return {
      isCollecting: this.isCollecting,
      sampleCounts: {
        actionAck: this.actionAckSamples.length,
        tickRender: this.tickRenderSamples.length,
        sseJitter: this.sseSamples.length,
      },
      durationMs: this.isCollecting ? Date.now() - this.collectionStartTime : 0,
    };
  }
  
  private addSample(samples: LatencySample[], sample: LatencySample): void {
    samples.push(sample);
    // Keep samples bounded
    if (samples.length > this.MAX_SAMPLES) {
      samples.shift();
    }
  }
  
  private generateReport(endTime: number): LatencyBudgetReport {
    const actionAckStats = this.computeStats(this.actionAckSamples);
    const tickRenderStats = this.computeStats(this.tickRenderSamples);
    const sseJitterStats = this.computeStats(this.sseSamples);
    
    const actionAckWithinBudget = actionAckStats.p95 <= this.THRESHOLDS.actionAckP95;
    const tickRenderWithinBudget = tickRenderStats.p95 <= this.THRESHOLDS.tickRenderP95;
    const jitterWithinBudget = sseJitterStats.p95 <= this.THRESHOLDS.sseJitterP95;
    
    let overallStatus: 'OK' | 'WARNING' | 'CRITICAL' = 'OK';
    if (!actionAckWithinBudget || !tickRenderWithinBudget || !jitterWithinBudget) {
      overallStatus = 'WARNING';
    }
    if (actionAckStats.p95 > this.THRESHOLDS.actionAckP95 * 2 ||
        tickRenderStats.p95 > this.THRESHOLDS.tickRenderP95 * 2) {
      overallStatus = 'CRITICAL';
    }
    
    return {
      actionToAck: actionAckStats,
      tickToRender: tickRenderStats,
      sseJitter: sseJitterStats,
      budgetAssessment: {
        actionAckWithinBudget,
        tickRenderWithinBudget,
        jitterWithinBudget,
        overallStatus,
      },
      thresholds: this.THRESHOLDS,
      metadata: {
        startTime: this.collectionStartTime,
        endTime,
        durationMs: endTime - this.collectionStartTime,
        samplesCollected: this.actionAckSamples.length + 
                          this.tickRenderSamples.length + 
                          this.sseSamples.length,
      },
    };
  }
  
  private computeStats(samples: LatencySample[]): LatencyStats {
    if (samples.length === 0) {
      return {
        p50: 0,
        p95: 0,
        p99: 0,
        min: 0,
        max: 0,
        mean: 0,
        stdDev: 0,
        sampleCount: 0,
      };
    }
    
    const values = samples.map(s => s.latencyMs).sort((a, b) => a - b);
    const n = values.length;
    
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / n;
    const stdDev = Math.sqrt(variance);
    
    return {
      p50: this.percentile(values, 50),
      p95: this.percentile(values, 95),
      p99: this.percentile(values, 99),
      min: values[0],
      max: values[n - 1],
      mean: Math.round(mean * 100) / 100,
      stdDev: Math.round(stdDev * 100) / 100,
      sampleCount: n,
    };
  }
  
  private percentile(sortedValues: number[], p: number): number {
    if (sortedValues.length === 0) return 0;
    const index = Math.ceil((p / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, Math.min(index, sortedValues.length - 1))];
  }
}

// Singleton instance
export const latencyTracker = new LatencyTracker();

// ============================================================================
// CONVENIENCE EXPORTS
// ============================================================================

export function startLatencyCollection(): void {
  latencyTracker.startCollection();
}

export function stopLatencyCollection(): LatencyBudgetReport {
  return latencyTracker.stopCollection();
}

export function recordActionAck(startTime: number, ackTime: number): void {
  latencyTracker.recordActionAck(startTime, ackTime);
}

export function recordTickRender(tickTime: number, renderTime: number): void {
  latencyTracker.recordTickRender(tickTime, renderTime);
}

export function recordSSEFrame(frameTime: number, expectedIntervalMs?: number): void {
  latencyTracker.recordSSEFrame(frameTime, expectedIntervalMs);
}

export function isLatencyCollectionActive(): boolean {
  return latencyTracker.isCollectionActive();
}

export function getLatencyStatus(): ReturnType<typeof latencyTracker.getStatus> {
  return latencyTracker.getStatus();
}

/**
 * Run a simulated latency test with synthetic data
 */
export function runSimulatedLatencyTest(
  durationMs: number = 5000,
  samplesPerSecond: number = 10
): Promise<LatencyBudgetReport> {
  return new Promise((resolve) => {
    startLatencyCollection();
    
    const intervalMs = 1000 / samplesPerSecond;
    let elapsed = 0;
    
    const interval = setInterval(() => {
      const now = Date.now();
      
      // Simulate action-to-ack (20-80ms with occasional spikes)
      const actionLatency = Math.random() < 0.95 
        ? 20 + Math.random() * 60 
        : 100 + Math.random() * 100;
      recordActionAck(now - actionLatency, now);
      
      // Simulate tick-to-render (50-150ms with occasional spikes)
      const tickLatency = Math.random() < 0.95
        ? 50 + Math.random() * 100
        : 200 + Math.random() * 100;
      recordTickRender(now - tickLatency, now);
      
      // Simulate SSE frame (100ms expected with 0-30ms variance)
      recordSSEFrame(now, 100);
      
      elapsed += intervalMs;
      
      if (elapsed >= durationMs) {
        clearInterval(interval);
        const report = stopLatencyCollection();
        resolve(report);
      }
    }, intervalMs);
  });
}
