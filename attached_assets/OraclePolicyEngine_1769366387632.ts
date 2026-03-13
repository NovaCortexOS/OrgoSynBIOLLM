// server/policy/OraclePolicyEngine.ts

/**
 * ============================================================================
 * ORACLE POLICY ENGINE - CONSTITUTIONAL MANDATE
 * ============================================================================
 * 
 * The Policy Engine is NOT an Oracle, NOT an Executor, and NOT an Advisor.
 * It is a Constitutional Observer only.
 * 
 * It watches. It flags. It never acts.
 * ============================================================================
 * 
 * Observer-only engine that evaluates 8 constitutional policies
 * and emits non-binding flags. Never mutates system state.
 * 
 * Policies:
 * - P-1: Epistemic Divergence (low I_TRUST or contradictions)
 * - P-2: Constitutional Failure (Library/chain integrity)
 * - P-3: Internal State Anomaly (event backlog)
 * - P-4: Unauthorized Mutation (non-XT5 writes to Xi)
 * - P-5: Macro Regime Shift (VIX + Fed convergence)
 * - P-6: Human Primacy Violation (action without 2FA)
 * - P-7: Policy Engine Liveness (self-monitoring)
 * - P-8: Policy Self-Modification Guard (config integrity)
 */

import * as crypto from 'crypto';
import {
  PolicyId,
  PolicySeverity,
  PolicyFlag,
  PolicyEngineConfig,
  PolicyEngineStats,
  DEFAULT_POLICY_CONFIG,
} from './policyTypes';
import { getEventBus } from '../eventbus';
import type { OracleEvent, Subscription, EventSource as BusEventSource } from '../eventbus/eventBusTypes';
import { getGTESubscriber } from '../lib/gteSubscriber';
import { getXiSnapshot } from '../xi/xiSnapshot';
import { getLibraryHealth, getLibraryBriefing } from '../libraryClient';

// =============================================================================
// POLICY ENGINE CLASS
// =============================================================================

export class OraclePolicyEngine {
  private config: PolicyEngineConfig;
  private configHash: string;
  private flags: PolicyFlag[] = [];
  private activeFlags: Map<PolicyId, PolicyFlag> = new Map();
  
  // Lifecycle state
  private running = false;
  private startedAt: number = 0;
  private lastEvaluationAt: number = 0;
  private lastHeartbeatAt: number = 0;
  private totalFlagsEmitted: number = 0;
  
  // Timers
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private evaluationTimer: NodeJS.Timeout | null = null;
  
  // Subscriptions
  private subscriptions: Subscription[] = [];
  
  // State for P-5 (track previous VIX for delta calculation)
  private lastVixValue: number | null = null;

  constructor(config?: Partial<PolicyEngineConfig>) {
    this.config = { ...DEFAULT_POLICY_CONFIG, ...config };
    this.configHash = this.computeConfigHash();
    this.log('INFO', 'Policy Engine created');
  }

  // ===========================================================================
  // LIFECYCLE
  // ===========================================================================

  start(): void {
    if (this.running) {
      this.log('WARN', 'Policy Engine already running');
      return;
    }

    this.running = true;
    this.startedAt = Date.now();
    this.lastHeartbeatAt = Date.now();
    this.lastEvaluationAt = Date.now();

    // Subscribe to Event Bus for P-4 and P-6
    this.subscribeToEventBus();

    // Start heartbeat (P-7)
    this.heartbeatTimer = setInterval(() => {
      this.emitHeartbeat();
    }, this.config.p7HeartbeatIntervalMs);

    // Start periodic evaluation loop
    this.evaluationTimer = setInterval(() => {
      this.runEvaluationCycle();
    }, 10000); // Every 10 seconds

    // Emit startup event
    try {
      const bus = getEventBus();
      const source: BusEventSource = { nodeId: 'POLICY_ENGINE', nodeRole: 'CONSTITUTIONAL_WATCHDOG' };
      bus.emit(
        'SYSTEM',
        'NODE_STARTED',
        source,
        { configHash: this.configHash, policiesActive: 8 },
        { priority: 'NORMAL', severity: 'INFO' }
      );
    } catch (err) {
      this.log('WARN', `Failed to emit startup event: ${err}`);
    }

    this.log('INFO', `Policy Engine started. Config hash: ${this.configHash.substring(0, 16)}...`);
  }

  stop(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.evaluationTimer) clearInterval(this.evaluationTimer);
    
    // Unsubscribe from Event Bus
    for (const sub of this.subscriptions) {
      sub.unsubscribe();
    }
    this.subscriptions = [];
    
    this.running = false;
    this.log('INFO', 'Policy Engine stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  // ===========================================================================
  // P-8: CONFIG INTEGRITY
  // ===========================================================================

  private computeConfigHash(): string {
    const sorted = JSON.stringify(this.config, Object.keys(this.config).sort());
    return crypto.createHash('sha256').update(sorted).digest('hex');
  }

  updateConfig(
    newConfig: Partial<PolicyEngineConfig>,
    source: string = 'UNKNOWN',
    rationale: string = 'No rationale provided'
  ): boolean {
    // P-8: Check if source is whitelisted
    if (!this.config.p8WhitelistedSources.includes(source)) {
      this.emitFlag({
        id: 'P8_POLICY_TAMPERING',
        name: 'Policy Self-Modification Guard',
        severity: 'CRITICAL',
        message: `Unauthorized source '${source}' attempted to modify Policy Engine config.`,
        context: {
          attemptedSource: source,
          attemptedChanges: newConfig,
          whitelistedSources: this.config.p8WhitelistedSources,
        },
      });
      this.log('ERROR', `P-8 VIOLATION: ${source} attempted config modification`);
      return false;
    }

    // Allowed: apply change and log
    const oldHash = this.configHash;
    this.config = { ...this.config, ...newConfig };
    this.configHash = this.computeConfigHash();

    this.log('INFO', `Config updated by ${source}. Rationale: ${rationale}`);
    this.log('INFO', `Hash: ${oldHash.substring(0, 16)} → ${this.configHash.substring(0, 16)}`);

    // Log to GTE via Event Bus
    try {
      const bus = getEventBus();
      const busSource: BusEventSource = { nodeId: 'POLICY_ENGINE', nodeRole: 'CONSTITUTIONAL_WATCHDOG' };
      bus.emit(
        'GOVERNANCE',
        'POLICY_CONFIG_UPDATED',
        busSource,
        { source, rationale, oldHash, newHash: this.configHash, changes: newConfig },
        { priority: 'HIGH', severity: 'INFO' }
      );
    } catch (err) {
      this.log('WARN', `Failed to emit config update event: ${err}`);
    }

    return true;
  }

  getConfig(): PolicyEngineConfig {
    return { ...this.config };
  }

  // ===========================================================================
  // P-7: HEARTBEAT / LIVENESS
  // ===========================================================================

  private emitHeartbeat(): void {
    const now = Date.now();
    const timeSinceLastEval = now - this.lastEvaluationAt;

    this.lastHeartbeatAt = now;

    // Check if evaluation has stalled
    if (timeSinceLastEval > this.config.p7StaleThresholdMs) {
      this.emitFlag({
        id: 'P7_POLICY_ENGINE_DEAD',
        name: 'Policy Engine Liveness',
        severity: 'HIGH',
        message: `Policy Engine stall detected. No evaluation for ${timeSinceLastEval}ms.`,
        context: {
          lastEvaluationAt: this.lastEvaluationAt,
          timeSinceLastEval,
          threshold: this.config.p7StaleThresholdMs,
        },
      });
    } else {
      // Clear P-7 flag if previously set
      this.clearFlag('P7_POLICY_ENGINE_DEAD');
    }

    // Emit heartbeat to bus
    try {
      const bus = getEventBus();
      const source: BusEventSource = { nodeId: 'POLICY_ENGINE', nodeRole: 'CONSTITUTIONAL_WATCHDOG' };
      bus.emit(
        'SYSTEM',
        'HEARTBEAT',
        source,
        { timestamp: now, activeFlagCount: this.activeFlags.size },
        { priority: 'DIAGNOSTIC', severity: 'DEBUG' }
      );
    } catch (err) {
      // Silent fail for heartbeat - we don't want to spam logs
    }
  }

  // ===========================================================================
  // EVENT BUS SUBSCRIPTION (P-4, P-6)
  // ===========================================================================

  private subscribeToEventBus(): void {
    try {
      const bus = getEventBus();

      // Subscribe to MOTOR events for P-6
      const motorSub = bus.onCategory('MOTOR', (event) => this.handleMotorEvent(event), 'POLICY_ENGINE_MOTOR');
      this.subscriptions.push(motorSub);

      // Subscribe to CONSTITUTIONAL events for P-4
      const constSub = bus.onCategory('CONSTITUTIONAL', (event) => this.handleConstitutionalEvent(event), 'POLICY_ENGINE_CONST');
      this.subscriptions.push(constSub);

      // Subscribe to EPISTEMIC events for P-4 (Xi mutation attempts)
      const epiSub = bus.onCategory('EPISTEMIC', (event) => this.handleConstitutionalEvent(event), 'POLICY_ENGINE_EPI');
      this.subscriptions.push(epiSub);

      // Subscribe to GOVERNANCE events for P-4
      const govSub = bus.onCategory('GOVERNANCE', (event) => this.handleConstitutionalEvent(event), 'POLICY_ENGINE_GOV');
      this.subscriptions.push(govSub);

      this.log('INFO', 'Subscribed to Event Bus (MOTOR, CONSTITUTIONAL, EPISTEMIC, GOVERNANCE categories)');
    } catch (err) {
      this.log('ERROR', `Failed to subscribe to Event Bus: ${err}`);
    }
  }

  private handleMotorEvent(event: OracleEvent): void {
    // P-6: Check for human primacy violation
    // If an execution event lacks humanSignature / 2FA token
    if (
      event.type === 'NSE_EXECUTION_STARTED' ||
      event.type === 'XT5_PARAMETER_APPLIED'
    ) {
      const payload = event.payload as Record<string, unknown>;
      const hasHumanAuth = payload.humanSignature || payload.twoFactorToken || payload.approvedBy;

      if (!hasHumanAuth) {
        this.emitFlag({
          id: 'P6_HUMAN_PRIMACY_VIOLATION',
          name: 'Human Primacy / Non-Autonomy',
          severity: 'CRITICAL',
          message: `Execution event ${event.type} lacks human authorization.`,
          context: {
            eventType: event.type,
            eventId: event.eventId,
            source: event.source,
            payload,
          },
        });
      }
    }
  }

  private handleConstitutionalEvent(event: OracleEvent): void {
    // P-4: Check for unauthorized mutation attempts
    const payload = event.payload as Record<string, unknown>;

    if (
      event.type === 'NICS_MUTATION_DENIED' ||
      (payload.target === 'XI_MEMORY' && event.source.nodeRole !== 'XT5_ADAPTATION_ENGINE' && event.source.nodeId !== 'XT5')
    ) {
      this.emitFlag({
        id: 'P4_UNAUTHORIZED_MUTATION',
        name: 'Unauthorized Mutation',
        severity: 'CRITICAL',
        message: `Non-XT5 component attempted to mutate protected state.`,
        context: {
          eventType: event.type,
          source: event.source,
          target: payload.target,
        },
      });
    }
  }

  // ===========================================================================
  // PERIODIC EVALUATION CYCLE
  // ===========================================================================

  private async runEvaluationCycle(): Promise<void> {
    if (!this.config.enabled) return;

    const cycleStart = Date.now();

    try {
      // P-2: Constitutional Failure (Library health + chain)
      await this.evaluateP2_ConstitutionalFailure();

      // P-3: Internal State Anomaly (backlog) with hysteresis
      this.evaluateP3_InternalStateAnomaly();

      // P-5: Macro Regime Shift (VIX + Fed)
      await this.evaluateP5_MacroRegimeShift();

      // P-1 is evaluated when DMA results come in (future: subscribe to ORACLE events)
      // P-1 must only activate once DMA emits I_TRUST events; no polling, no inference.

      this.lastEvaluationAt = Date.now();

    } catch (error) {
      this.log('ERROR', `Evaluation cycle failed: ${error}`);
    }

    const cycleTime = Date.now() - cycleStart;
    if (cycleTime > 5000) {
      this.log('WARN', `Slow evaluation cycle: ${cycleTime}ms`);
    }
  }

  // ===========================================================================
  // P-1: EPISTEMIC DIVERGENCE (Stub - activated when DMA emits I_TRUST)
  // ===========================================================================

  evaluateP1_EpistemicDivergence(iTrust: number, devilFoundContradiction: boolean, context: string): void {
    if (iTrust < this.config.p1TrustFloor || devilFoundContradiction) {
      this.emitFlag({
        id: 'P1_EPISTEMIC_DIVERGENCE',
        name: 'Epistemic Divergence',
        severity: 'MEDIUM',
        message: 'Epistemic divergence: low I_TRUST or unresolved contradiction.',
        context: {
          iTrust,
          trustFloor: this.config.p1TrustFloor,
          devilFoundContradiction,
          analysisContext: context,
        },
      });
    } else {
      this.clearFlag('P1_EPISTEMIC_DIVERGENCE');
    }
  }

  // ===========================================================================
  // P-2: CONSTITUTIONAL FAILURE
  // ===========================================================================

  private async evaluateP2_ConstitutionalFailure(): Promise<void> {
    const health = await getLibraryHealth();

    if (!health.ok) {
      this.emitFlag({
        id: 'P2_CONSTITUTIONAL_FAILURE',
        name: 'Constitutional Failure',
        severity: 'CRITICAL',
        message: `NovaLibrary epistemic gateway unavailable: ${health.error}`,
        context: { error: health.error, message: health.message },
      });
      return;
    }

    // Check chain integrity if available in health response
    const data = health.data as Record<string, unknown>;
    if (data.chainIntact === false || (data.audit && (data.audit as Record<string, unknown>).allChainsIntact === false)) {
      this.emitFlag({
        id: 'P2_CONSTITUTIONAL_FAILURE',
        name: 'Constitutional Failure',
        severity: 'CRITICAL',
        message: 'I-TEMPORAL violation: Audit hash chain broken.',
        context: { audit: data.audit || data },
      });
      return;
    }

    // Clear if previously set
    this.clearFlag('P2_CONSTITUTIONAL_FAILURE');
  }

  // ===========================================================================
  // P-3: INTERNAL STATE ANOMALY (with hysteresis)
  // ===========================================================================

  private evaluateP3_InternalStateAnomaly(): void {
    const gte = getGTESubscriber();
    const gteStats = gte.getStats();
    const now = Date.now();

    // Count events in the window
    const windowStart = now - this.config.p3WindowMs;
    const recentTraces = gte.getRecent(this.config.p3EventThreshold + 100).filter(
      t => t.timestamp >= windowStart
    );

    const eventCount = recentTraces.length;
    const currentFlag = this.activeFlags.get('P3_INTERNAL_STATE_ANOMALY');

    // Hysteresis logic
    if (!currentFlag && eventCount > this.config.p3EventThreshold) {
      // Entry: exceeded threshold
      this.emitFlag({
        id: 'P3_INTERNAL_STATE_ANOMALY',
        name: 'Internal State Anomaly',
        severity: 'HIGH',
        message: `Event storm detected: ${eventCount} events in ${this.config.p3WindowMs / 1000}s window.`,
        context: {
          eventCount,
          threshold: this.config.p3EventThreshold,
          windowMs: this.config.p3WindowMs,
          gteStats,
        },
      });
    } else if (currentFlag && currentFlag.isActive && eventCount < this.config.p3ExitThreshold) {
      // Exit: below hysteresis threshold
      this.clearFlag('P3_INTERNAL_STATE_ANOMALY');
    }
  }

  // ===========================================================================
  // P-5: MACRO REGIME SHIFT
  // ===========================================================================

  private async evaluateP5_MacroRegimeShift(): Promise<void> {
    const briefingRes = await getLibraryBriefing();
    if (!briefingRes.ok) return;

    const data = briefingRes.data as Record<string, unknown>;
    
    // Extract VIX (adjust based on actual response structure)
    const market = data.market as Array<{ label: string; value: number; change: string }> | undefined;
    const vixEntry = market?.find(m => m.label === 'VIX');
    const vixNow = vixEntry?.value;

    if (vixNow === undefined) return;

    // Extract Fed events
    const calendar = data.calendar as Array<{ event: string; date: string; impact: string }> | undefined;
    const hasMajorFedSoon = calendar?.some(
      e => e.event.includes('FOMC') && e.impact === 'HIGH'
    ) ?? false;

    // Calculate VIX delta
    const vixDelta = this.lastVixValue !== null ? Math.abs(vixNow - this.lastVixValue) : 0;
    this.lastVixValue = vixNow;

    // P-5: Flag if big VIX move AND major Fed event
    if (vixDelta >= this.config.p5VixDeltaThreshold && hasMajorFedSoon) {
      this.emitFlag({
        id: 'P5_MACRO_REGIME_SHIFT',
        name: 'Macro Regime Shift',
        severity: 'HIGH',
        message: `Macro regime shift: VIX moved ${vixDelta.toFixed(2)} with major Fed event imminent.`,
        context: {
          vixNow,
          vixDelta,
          threshold: this.config.p5VixDeltaThreshold,
          fedEventSoon: hasMajorFedSoon,
        },
      });
    } else {
      this.clearFlag('P5_MACRO_REGIME_SHIFT');
    }
  }

  // ===========================================================================
  // FLAG MANAGEMENT
  // ===========================================================================

  private emitFlag(flagData: Omit<PolicyFlag, 'timestamp' | 'isActive' | 'enteredStateAt'>): void {
    const now = Date.now();

    // Check if already active (don't spam)
    const existing = this.activeFlags.get(flagData.id);
    if (existing && existing.isActive) {
      return; // Already flagged
    }

    const flag: PolicyFlag = {
      ...flagData,
      timestamp: now,
      isActive: true,
      enteredStateAt: now,
    };

    this.activeFlags.set(flag.id, flag);
    this.flags.push(flag);
    this.totalFlagsEmitted++;

    // Keep history bounded
    if (this.flags.length > 1000) {
      this.flags.shift();
    }

    // Emit to Event Bus
    try {
      const bus = getEventBus();
      const source: BusEventSource = { nodeId: 'POLICY_ENGINE', nodeRole: 'CONSTITUTIONAL_WATCHDOG' };
      bus.emit(
        'GOVERNANCE',
        'POLICY_FLAG_RAISED',
        source,
        flag,
        {
          priority: flag.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
          severity: flag.severity === 'CRITICAL' ? 'ERROR' : 'WARNING',
        }
      );
    } catch (err) {
      this.log('WARN', `Failed to emit flag to Event Bus: ${err}`);
    }

    this.log(flag.severity === 'CRITICAL' ? 'ERROR' : 'WARN', `FLAG RAISED: ${flag.id} - ${flag.message}`);
  }

  private clearFlag(id: PolicyId): void {
    const flag = this.activeFlags.get(id);
    if (!flag || !flag.isActive) return;

    flag.isActive = false;
    flag.clearedAt = Date.now();

    // Emit to Event Bus
    try {
      const bus = getEventBus();
      const source: BusEventSource = { nodeId: 'POLICY_ENGINE', nodeRole: 'CONSTITUTIONAL_WATCHDOG' };
      bus.emit(
        'GOVERNANCE',
        'POLICY_FLAG_CLEARED',
        source,
        { id, clearedAt: flag.clearedAt },
        { priority: 'NORMAL', severity: 'INFO' }
      );
    } catch (err) {
      // Silent fail for flag clear
    }

    this.log('INFO', `FLAG CLEARED: ${id}`);
  }

  // ===========================================================================
  // PUBLIC API
  // ===========================================================================

  getActiveFlags(): PolicyFlag[] {
    return Array.from(this.activeFlags.values()).filter(f => f.isActive);
  }

  getRecentFlags(limit: number = 50): PolicyFlag[] {
    return this.flags.slice(-limit).reverse();
  }

  getFlagsByPolicy(policyId: PolicyId, limit: number = 20): PolicyFlag[] {
    return this.flags
      .filter(f => f.id === policyId)
      .slice(-limit)
      .reverse();
  }

  getCriticalFlags(): PolicyFlag[] {
    return this.flags.filter(f => f.severity === 'CRITICAL').slice(-50).reverse();
  }

  getStats(): PolicyEngineStats {
    return {
      initialized: true,
      running: this.running,
      lastEvaluationAt: this.lastEvaluationAt,
      lastHeartbeatAt: this.lastHeartbeatAt,
      totalFlagsEmitted: this.totalFlagsEmitted,
      activeFlagCount: this.getActiveFlags().length,
      configHash: this.configHash,
      uptimeMs: this.running ? Date.now() - this.startedAt : 0,
    };
  }

  clearFlags(): void {
    this.flags = [];
    this.activeFlags.clear();
    this.log('INFO', 'All flags cleared');
  }

  // ===========================================================================
  // LOGGING
  // ===========================================================================

  private log(level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR', message: string): void {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [POLICY_ENGINE] [${level}] ${message}`);
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let engineInstance: OraclePolicyEngine | null = null;

export function getPolicyEngine(): OraclePolicyEngine {
  if (!engineInstance) {
    engineInstance = new OraclePolicyEngine();
  }
  return engineInstance;
}

export function initializePolicyEngine(config?: Partial<PolicyEngineConfig>): OraclePolicyEngine {
  if (!engineInstance) {
    engineInstance = new OraclePolicyEngine(config);
  }
  engineInstance.start();
  return engineInstance;
}

export function resetPolicyEngine(): void {
  if (engineInstance) {
    engineInstance.stop();
  }
  engineInstance = null;
}

export function shutdownPolicyEngine(): void {
  if (engineInstance) {
    engineInstance.stop();
  }
}

// Re-export types
export type { PolicyId, PolicySeverity, PolicyFlag, PolicyEngineConfig, PolicyEngineStats } from './policyTypes';
