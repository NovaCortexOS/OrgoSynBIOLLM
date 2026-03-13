/**
 * Cascade Manager
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId, sha256 } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import {
  SignalType,
  CascadeType,
  CytokineCascade,
  CascadeStage,
  nowMs,
} from '../signals';
import { emitEndocrine } from '../emitter';
import { recordCascadeStart, enforceSpiralPolicy, SpiralAction } from '../hardening/spiral-detection';

// Gate authorization callback (injected from CSN-2)
let gateAuthCallback: ((
  cascadeType: CascadeType, 
  source: SubsystemClass
) => Promise<{ authorized: boolean; reason?: string }>) | null = null;

/**
 * Set gate authorization callback - REQUIRED for TGA1 cascades
 */
export function setGateAuthCallback(
  callback: (
    cascadeType: CascadeType, 
    source: SubsystemClass
  ) => Promise<{ authorized: boolean; reason?: string }>
): void {
  gateAuthCallback = callback;
}

let initialized = false;
const activeCascades: Map<UniqueId, CytokineCascade> = new Map();
const cascadeHistory: CytokineCascade[] = [];
const MAX_HISTORY = 100;

const SPIRAL_THRESHOLD = 5;
const SPIRAL_WINDOW_MS = 10000;
let recentCascadeStarts: { type: CascadeType; startedAt: EpochMs }[] = [];
let inSpiralState = false;

const NON_INTERRUPTIBLE_CASCADES = new Set([CascadeType.QUARANTINE, CascadeType.SHUTDOWN]);

const TGA1_REQUIRED_CASCADES = new Set([CascadeType.QUARANTINE, CascadeType.SHUTDOWN]);

const CASCADE_DEFINITIONS: Record<CascadeType, CascadeStage[]> = {
  [CascadeType.INFLAMMATORY]: [
    { stageNumber: 1, signalType: SignalType.IL1_ALARM, delayMs: 0, executed: false },
    { stageNumber: 2, signalType: SignalType.CXCL8_ATTRACT, delayMs: 500, executed: false },
    { stageNumber: 3, signalType: SignalType.IL6_FEVER, delayMs: 1000, executed: false },
    { stageNumber: 4, signalType: SignalType.NOREPINEPHRINE_ALERT, delayMs: 1500, executed: false },
  ],
  [CascadeType.RESOLUTION]: [
    { stageNumber: 1, signalType: SignalType.IL10_CALM, delayMs: 0, executed: false },
    { stageNumber: 2, signalType: SignalType.CCL2_REPAIR, delayMs: 1000, executed: false },
    { stageNumber: 3, signalType: SignalType.DOPAMINE_REWARD, delayMs: 2000, executed: false },
  ],
  [CascadeType.FEVER]: [
    { stageNumber: 1, signalType: SignalType.IL6_FEVER, delayMs: 0, executed: false },
    { stageNumber: 2, signalType: SignalType.CORTISOL_STRESS, delayMs: 500, executed: false },
    { stageNumber: 3, signalType: SignalType.GLUCAGON_SCARCITY, delayMs: 1000, executed: false },
  ],
  [CascadeType.QUARANTINE]: [
    { stageNumber: 1, signalType: SignalType.CCL5_ISOLATE, delayMs: 0, executed: false },
    { stageNumber: 2, signalType: SignalType.GABA_INHIBIT, delayMs: 200, executed: false },
    { stageNumber: 3, signalType: SignalType.IFN_DEFENSE, delayMs: 500, executed: false },
  ],
  [CascadeType.SHUTDOWN]: [
    { stageNumber: 1, signalType: SignalType.TNF_TERMINATE, delayMs: 0, executed: false },
    { stageNumber: 2, signalType: SignalType.GABA_INHIBIT, delayMs: 100, executed: false },
  ],
};

let stats = {
  totalStarted: 0,
  totalCompleted: 0,
  totalAborted: 0,
  spiralDetections: 0,
};

export function initCascadeManager(): void {
  if (initialized) return;
  initialized = true;
}

export function isCascadeManagerInitialized(): boolean {
  return initialized;
}

export async function startCascade(
  type: CascadeType,
  source: SubsystemClass,
  options?: {
    correlationId?: UniqueId;
    payload?: Record<string, unknown>;
  }
): Promise<CytokineCascade> {
  if (!initialized) throw new Error('Cascade manager not initialized');
  
  // CRITICAL: Check TGA1 authorization for protected cascades
  if (TGA1_REQUIRED_CASCADES.has(type)) {
    if (!gateAuthCallback) {
      // Fail-closed: no gate callback means no TGA1-required cascades
      throw new Error(
        `Cannot start ${type} cascade: Gate authorization not configured (fail-closed)`
      );
    }
    
    const authResult = await gateAuthCallback(type, source);
    
    if (!authResult.authorized) {
      // Emit WORM receipt for denied cascade
      const csn1 = getCSN1();
      if (csn1) {
        await csn1.emit(
          WORMEventType.GATE_TOKEN_DENIED,
          {
            eventType: WORMEventType.GATE_TOKEN_DENIED,
            message: `Cascade authorization denied: ${type} - ${authResult.reason}`,
            data: {
              evidenceHash: await sha256(`cascade-denied:${type}:${source}`),
              cascadeType: type,
              source,
              reason: authResult.reason,
            },
          } as GenericPayload,
          GovernanceTier.TIER_III
        );
      }
      
      throw new Error(
        `${type} cascade blocked: TGA1 authorization denied - ${authResult.reason}`
      );
    }
  }
  
  const spiralResult = await enforceSpiralPolicy(type);
  if (!spiralResult.allowed) {
    inSpiralState = true;
    stats.spiralDetections++;
    
    if (spiralResult.action === SpiralAction.LOCKDOWN) {
      throw new Error(`Cascade ${type} blocked: spiral lockdown triggered`);
    }
    throw new Error(`Cascade ${type} blocked: spiral detected`);
  }
  
  if (spiralResult.delay && spiralResult.delay > 0) {
    await new Promise(resolve => setTimeout(resolve, spiralResult.delay));
  }
  
  if (checkSpiralCondition(type)) {
    inSpiralState = true;
    stats.spiralDetections++;
    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.CASCADE_SPIRAL_DETECTED,
        {
          eventType: WORMEventType.CASCADE_SPIRAL_DETECTED,
          message: `Cascade spiral detected: ${type}`,
          data: { type, recentCount: recentCascadeStarts.length },
        } as GenericPayload,
        GovernanceTier.TIER_II
      );
    }
    throw new Error(`Cascade spiral detected: too many ${type} cascades in short window`);
  }
  
  const now = nowMs();
  const stages = CASCADE_DEFINITIONS[type].map(s => ({ ...s }));
  
  const cascade: CytokineCascade = {
    cascadeId: generateId('cascade'),
    type,
    trigger: stages[0].signalType,
    stages,
    active: true,
    startedAt: now,
    currentStage: 0,
    signalsEmitted: [],
  };
  
  activeCascades.set(cascade.cascadeId, cascade);
  recentCascadeStarts.push({ type, startedAt: now });
  cleanOldCascadeStarts();
  recordCascadeStart(cascade.cascadeId, type);
  stats.totalStarted++;
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.CASCADE_STARTED,
      {
        eventType: WORMEventType.CASCADE_STARTED,
        message: `Cascade started: ${type}`,
        data: { cascadeId: cascade.cascadeId, type, source },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
  
  executeCascade(cascade, source);
  return cascade;
}

async function executeCascade(cascade: CytokineCascade, source: SubsystemClass): Promise<void> {
  for (const stage of cascade.stages) {
    if (!cascade.active) break;
    
    if (stage.delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, stage.delayMs));
    }
    
    if (!cascade.active) break;
    
    if (stage.condition && !stage.condition(cascade)) {
      continue;
    }
    
    try {
      const signal = await emitEndocrine(
        stage.signalType,
        source,
        { message: `Cascade ${cascade.type} stage ${stage.stageNumber}` }
      );
      cascade.signalsEmitted.push(signal.signalId);
      stage.executed = true;
      stage.executedAt = nowMs();
      cascade.currentStage = stage.stageNumber;
    } catch (error) {
      break;
    }
  }
  
  if (cascade.active) {
    cascade.active = false;
    cascade.completedAt = nowMs();
    stats.totalCompleted++;
    
    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.CASCADE_COMPLETED,
        {
          eventType: WORMEventType.CASCADE_COMPLETED,
          message: `Cascade completed: ${cascade.type}`,
          data: { cascadeId: cascade.cascadeId, stagesExecuted: cascade.currentStage },
        } as GenericPayload,
        GovernanceTier.TIER_I
      );
    }
    
    activeCascades.delete(cascade.cascadeId);
    addToHistory(cascade);
  }
}

export async function abortCascade(cascadeId: UniqueId, reason: string): Promise<boolean> {
  const cascade = activeCascades.get(cascadeId);
  if (!cascade) return false;
  
  if (NON_INTERRUPTIBLE_CASCADES.has(cascade.type)) {
    return false;
  }
  
  cascade.active = false;
  cascade.abortedAt = nowMs();
  cascade.abortReason = reason;
  stats.totalAborted++;
  
  activeCascades.delete(cascadeId);
  addToHistory(cascade);
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.CASCADE_ABORTED,
      {
        eventType: WORMEventType.CASCADE_ABORTED,
        message: `Cascade aborted: ${cascade.type}`,
        data: { cascadeId, reason },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
  
  return true;
}

function checkSpiralCondition(type: CascadeType): boolean {
  cleanOldCascadeStarts();
  const sameTypeCount = recentCascadeStarts.filter(c => c.type === type).length;
  return sameTypeCount >= SPIRAL_THRESHOLD;
}

function cleanOldCascadeStarts(): void {
  const cutoff = (nowMs() - SPIRAL_WINDOW_MS) as EpochMs;
  recentCascadeStarts = recentCascadeStarts.filter(c => c.startedAt > cutoff);
}

function addToHistory(cascade: CytokineCascade): void {
  cascadeHistory.push(cascade);
  if (cascadeHistory.length > MAX_HISTORY) {
    cascadeHistory.shift();
  }
}

export function getActiveCascades(): CytokineCascade[] {
  return Array.from(activeCascades.values());
}

export function getCascadeHistory(limit?: number): CytokineCascade[] {
  const history = [...cascadeHistory].reverse();
  return limit ? history.slice(0, limit) : history;
}

export function isInSpiralState(): boolean {
  return inSpiralState;
}

export function resetSpiralState(): void {
  inSpiralState = false;
  recentCascadeStarts = [];
}

export function getCascadeStats(): {
  initialized: boolean;
  activeCascadeCount: number;
  totalStarted: number;
  totalCompleted: number;
  totalAborted: number;
  spiralDetections: number;
  inSpiralState: boolean;
} {
  return {
    initialized,
    activeCascadeCount: activeCascades.size,
    inSpiralState,
    ...stats,
  };
}

export function resetCascadeManager(): void {
  for (const cascade of activeCascades.values()) {
    cascade.active = false;
  }
  activeCascades.clear();
  cascadeHistory.length = 0;
  recentCascadeStarts = [];
  inSpiralState = false;
  stats = { totalStarted: 0, totalCompleted: 0, totalAborted: 0, spiralDetections: 0 };
  initialized = false;
}
