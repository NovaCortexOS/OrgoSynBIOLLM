/**
 * Cascade Manager
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Orchestrates cytokine cascades - sequences of signals that
 * unfold over time in response to threats or conditions.
 * 
 * Like biological cytokine storms, cascades can:
 * - Escalate (amplify response)
 * - Resolve (dampen and return to normal)
 * - Spiral (uncontrolled escalation - dangerous)
 * 
 * The manager ensures cascades:
 * - Execute in proper sequence
 * - Can be aborted if conditions change
 * - Have proper delays between stages
 * - Don't spiral out of control
 * 
 * @module csn3/cascade/manager
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  Signal,
  SignalType,
  SignalPriority,
  CytokineCascade,
  CascadeStage,
  CascadeType,
} from '../signals';

import { emitEndocrine, emitParacrine } from '../emitter';

// =============================================================================
// CASCADE DEFINITIONS
// =============================================================================

/**
 * Cascade definition
 */
export interface CascadeDefinition {
  type: CascadeType;
  name: string;
  description: string;
  trigger: SignalType;
  stages: Array<{
    signalType: SignalType;
    delayMs: number;
    condition?: () => Promise<boolean>;
  }>;
  maxDurationMs: number;
  interruptible: boolean;
}

/**
 * Pre-defined cascades
 */
const CASCADE_DEFINITIONS: Record<CascadeType, CascadeDefinition> = {
  [CascadeType.INFLAMMATORY]: {
    type: CascadeType.INFLAMMATORY,
    name: 'Inflammatory Response',
    description: 'Escalating immune response to threat',
    trigger: SignalType.IL1_ALARM,
    stages: [
      { signalType: SignalType.IL1_ALARM, delayMs: 0 },
      { signalType: SignalType.IL6_FEVER, delayMs: 1000 },
      { signalType: SignalType.CXCL8_ATTRACT, delayMs: 2000 },
      { signalType: SignalType.IFN_DEFENSE, delayMs: 3000 },
      { signalType: SignalType.CORTISOL_STRESS, delayMs: 5000 },
    ],
    maxDurationMs: 60000,
    interruptible: true,
  },
  
  [CascadeType.RESOLUTION]: {
    type: CascadeType.RESOLUTION,
    name: 'Resolution Cascade',
    description: 'Anti-inflammatory resolution',
    trigger: SignalType.IL10_CALM,
    stages: [
      { signalType: SignalType.IL10_CALM, delayMs: 0 },
      { signalType: SignalType.GABA_INHIBIT, delayMs: 1000 },
      { signalType: SignalType.IL10_CALM, delayMs: 3000 },
      { signalType: SignalType.DOPAMINE_REWARD, delayMs: 5000 },
    ],
    maxDurationMs: 30000,
    interruptible: true,
  },
  
  [CascadeType.FEVER]: {
    type: CascadeType.FEVER,
    name: 'Fever Response',
    description: 'Elevated temperature cascade',
    trigger: SignalType.IL6_FEVER,
    stages: [
      { signalType: SignalType.IL6_FEVER, delayMs: 0 },
      { signalType: SignalType.CORTISOL_STRESS, delayMs: 2000 },
      { signalType: SignalType.NOREPINEPHRINE_ALERT, delayMs: 4000 },
      { signalType: SignalType.GLUCAGON_SCARCITY, delayMs: 6000 },
    ],
    maxDurationMs: 120000,
    interruptible: true,
  },
  
  [CascadeType.QUARANTINE]: {
    type: CascadeType.QUARANTINE,
    name: 'Quarantine Cascade',
    description: 'Isolate and contain threat',
    trigger: SignalType.CCL5_ISOLATE,
    stages: [
      { signalType: SignalType.CCL5_ISOLATE, delayMs: 0 },
      { signalType: SignalType.GABA_INHIBIT, delayMs: 500 },
      { signalType: SignalType.CCL5_ISOLATE, delayMs: 1000 },
      { signalType: SignalType.TNF_TERMINATE, delayMs: 5000 },
    ],
    maxDurationMs: 30000,
    interruptible: false, // Cannot interrupt quarantine
  },
  
  [CascadeType.SHUTDOWN]: {
    type: CascadeType.SHUTDOWN,
    name: 'Shutdown Cascade',
    description: 'Emergency shutdown sequence',
    trigger: SignalType.TNF_TERMINATE,
    stages: [
      { signalType: SignalType.TNF_TERMINATE, delayMs: 0 },
      { signalType: SignalType.GLUTAMATE_URGENT, delayMs: 100 },
      { signalType: SignalType.GABA_INHIBIT, delayMs: 500 },
      { signalType: SignalType.TNF_TERMINATE, delayMs: 1000 },
    ],
    maxDurationMs: 10000,
    interruptible: false, // Cannot interrupt shutdown
  },
};

// =============================================================================
// STATE
// =============================================================================

let initialized = false;

// Active cascades
let activeCascades: Map<UniqueId, {
  cascade: CytokineCascade;
  definition: CascadeDefinition;
  timeoutId?: ReturnType<typeof setTimeout>;
  source: SubsystemClass;
  correlationId: UniqueId;
}> = new Map();

// Cascade history
let cascadeHistory: CytokineCascade[] = [];
const MAX_CASCADE_HISTORY = 100;

// Statistics
let stats = {
  totalStarted: 0,
  totalCompleted: 0,
  totalAborted: 0,
  totalTimedOut: 0,
};

// Spiral detection
let recentCascadeStarts: { type: CascadeType; startedAt: EpochMs }[] = [];
const SPIRAL_WINDOW_MS = 10000;
const SPIRAL_THRESHOLD = 5; // Max cascades of same type in window

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the cascade manager
 */
export function initCascadeManager(): void {
  if (initialized) {
    throw new Error('Cascade manager already initialized');
  }
  
  initialized = true;
}

// =============================================================================
// CASCADE OPERATIONS
// =============================================================================

/**
 * Start a cascade
 */
export async function startCascade(
  type: CascadeType,
  source: SubsystemClass,
  options?: {
    correlationId?: UniqueId;
    payload?: Record<string, unknown>;
  }
): Promise<CytokineCascade> {
  if (!initialized) {
    throw new Error('Cascade manager not initialized');
  }
  
  const definition = CASCADE_DEFINITIONS[type];
  if (!definition) {
    throw new Error(`Unknown cascade type: ${type}`);
  }
  
  // Check for spiral
  if (detectSpiral(type)) {
    throw new Error(`Cytokine spiral detected for ${type} - cascade blocked`);
  }
  
  const now = nowMs();
  const correlationId = options?.correlationId || generateId();
  
  // Create cascade
  const cascade: CytokineCascade = {
    cascadeId: generateId(),
    trigger: definition.trigger,
    stages: definition.stages.map((stage, index) => ({
      index,
      signalType: stage.signalType,
      delayMs: stage.delayMs,
      condition: stage.condition,
      completed: false,
    })),
    active: true,
    currentStage: 0,
    startedAt: now,
    completed: false,
    aborted: false,
  };
  
  // Track cascade
  activeCascades.set(cascade.cascadeId, {
    cascade,
    definition,
    source,
    correlationId,
  });
  
  // Track for spiral detection
  recentCascadeStarts.push({ type, startedAt: now });
  cleanupSpiralTracking();
  
  stats.totalStarted++;
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SIGNAL_ENDOCRINE,
      GovernanceTier.TIER_II,
      source,
      {
        evidenceHash: await sha256(`cascade:${cascade.cascadeId}:start`),
        description: `Cascade started: ${definition.name}`,
        cascadeId: cascade.cascadeId,
        cascadeType: type,
        stageCount: cascade.stages.length,
      }
    );
  }
  
  // Start execution
  executeNextStage(cascade.cascadeId);
  
  // Set timeout
  const entry = activeCascades.get(cascade.cascadeId);
  if (entry) {
    entry.timeoutId = setTimeout(
      () => timeoutCascade(cascade.cascadeId),
      definition.maxDurationMs
    );
  }
  
  return cascade;
}

/**
 * Execute the next stage of a cascade
 */
async function executeNextStage(cascadeId: UniqueId): Promise<void> {
  const entry = activeCascades.get(cascadeId);
  if (!entry) return;
  
  const { cascade, definition, source, correlationId } = entry;
  
  if (!cascade.active || cascade.aborted) return;
  
  const stageIndex = cascade.currentStage;
  if (stageIndex >= cascade.stages.length) {
    // All stages complete
    completeCascade(cascadeId);
    return;
  }
  
  const stage = cascade.stages[stageIndex];
  const stageDef = definition.stages[stageIndex];
  
  // Check condition if present
  if (stageDef.condition) {
    try {
      const proceed = await stageDef.condition();
      if (!proceed) {
        // Condition not met - skip to next stage
        stage.completed = true;
        cascade.currentStage++;
        scheduleNextStage(cascadeId, 0);
        return;
      }
    } catch (error) {
      // Condition error - abort cascade
      abortCascade(cascadeId, `Stage ${stageIndex} condition error: ${(error as Error).message}`);
      return;
    }
  }
  
  // Emit signal for this stage
  try {
    await emitEndocrine(
      stage.signalType,
      source,
      {
        message: `Cascade ${definition.name} stage ${stageIndex}`,
        data: { cascadeId, stageIndex, cascadeType: definition.type },
      },
      {
        correlationId,
        parentSignalId: cascadeId,
        priority: SignalPriority.HIGH,
      }
    );
    
    stage.completed = true;
  } catch (error) {
    // Emit error - abort cascade
    abortCascade(cascadeId, `Stage ${stageIndex} emit error: ${(error as Error).message}`);
    return;
  }
  
  // Schedule next stage
  cascade.currentStage++;
  if (cascade.currentStage < cascade.stages.length) {
    const nextDelay = definition.stages[cascade.currentStage].delayMs - stage.delayMs;
    scheduleNextStage(cascadeId, Math.max(0, nextDelay));
  } else {
    completeCascade(cascadeId);
  }
}

/**
 * Schedule next stage execution
 */
function scheduleNextStage(cascadeId: UniqueId, delayMs: number): void {
  setTimeout(() => executeNextStage(cascadeId), delayMs);
}

/**
 * Complete a cascade
 */
async function completeCascade(cascadeId: UniqueId): Promise<void> {
  const entry = activeCascades.get(cascadeId);
  if (!entry) return;
  
  const { cascade, definition, source, timeoutId } = entry;
  
  // Clear timeout
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
  
  cascade.active = false;
  cascade.completed = true;
  
  stats.totalCompleted++;
  
  // Move to history
  activeCascades.delete(cascadeId);
  addToHistory(cascade);
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SIGNAL_ENDOCRINE,
      GovernanceTier.TIER_I,
      source,
      {
        evidenceHash: await sha256(`cascade:${cascadeId}:complete`),
        description: `Cascade completed: ${definition.name}`,
        cascadeId,
        cascadeType: definition.type,
        stagesCompleted: cascade.stages.filter(s => s.completed).length,
      }
    );
  }
}

/**
 * Abort a cascade
 */
export async function abortCascade(cascadeId: UniqueId, reason: string): Promise<boolean> {
  const entry = activeCascades.get(cascadeId);
  if (!entry) return false;
  
  const { cascade, definition, source, timeoutId } = entry;
  
  // Check if interruptible
  if (!definition.interruptible) {
    console.warn(`Cannot abort non-interruptible cascade: ${definition.name}`);
    return false;
  }
  
  // Clear timeout
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
  
  cascade.active = false;
  cascade.aborted = true;
  
  stats.totalAborted++;
  
  // Move to history
  activeCascades.delete(cascadeId);
  addToHistory(cascade);
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SIGNAL_ENDOCRINE,
      GovernanceTier.TIER_II,
      source,
      {
        evidenceHash: await sha256(`cascade:${cascadeId}:abort:${reason}`),
        description: `Cascade aborted: ${definition.name} - ${reason}`,
        cascadeId,
        cascadeType: definition.type,
        reason,
        stagesCompleted: cascade.stages.filter(s => s.completed).length,
      }
    );
  }
  
  return true;
}

/**
 * Timeout a cascade
 */
async function timeoutCascade(cascadeId: UniqueId): Promise<void> {
  const entry = activeCascades.get(cascadeId);
  if (!entry) return;
  
  const { cascade, definition, source } = entry;
  
  cascade.active = false;
  cascade.aborted = true;
  
  stats.totalTimedOut++;
  
  // Move to history
  activeCascades.delete(cascadeId);
  addToHistory(cascade);
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.SIGNAL_ENDOCRINE,
      GovernanceTier.TIER_II,
      source,
      {
        evidenceHash: await sha256(`cascade:${cascadeId}:timeout`),
        description: `Cascade timed out: ${definition.name}`,
        cascadeId,
        cascadeType: definition.type,
        maxDurationMs: definition.maxDurationMs,
      }
    );
  }
}

// =============================================================================
// SPIRAL DETECTION
// =============================================================================

/**
 * Detect potential cytokine spiral
 */
function detectSpiral(type: CascadeType): boolean {
  cleanupSpiralTracking();
  
  const recentOfType = recentCascadeStarts.filter(r => r.type === type);
  return recentOfType.length >= SPIRAL_THRESHOLD;
}

/**
 * Clean up old spiral tracking entries
 */
function cleanupSpiralTracking(): void {
  const cutoff = nowMs() - SPIRAL_WINDOW_MS;
  recentCascadeStarts = recentCascadeStarts.filter(r => r.startedAt > cutoff);
}

/**
 * Check if system is in spiral state
 */
export function isInSpiralState(): boolean {
  cleanupSpiralTracking();
  
  // Check each cascade type
  for (const type of Object.values(CascadeType)) {
    if (detectSpiral(type)) {
      return true;
    }
  }
  
  return false;
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get active cascades
 */
export function getActiveCascades(): CytokineCascade[] {
  return Array.from(activeCascades.values()).map(e => e.cascade);
}

/**
 * Get cascade by ID
 */
export function getCascade(cascadeId: UniqueId): CytokineCascade | undefined {
  return activeCascades.get(cascadeId)?.cascade ||
         cascadeHistory.find(c => c.cascadeId === cascadeId);
}

/**
 * Get cascade history
 */
export function getCascadeHistory(): CytokineCascade[] {
  return [...cascadeHistory];
}

/**
 * Get cascade manager statistics
 */
export function getCascadeStats(): typeof stats & {
  initialized: boolean;
  activeCascadeCount: number;
  inSpiralState: boolean;
} {
  return {
    ...stats,
    initialized,
    activeCascadeCount: activeCascades.size,
    inSpiralState: isInSpiralState(),
  };
}

/**
 * Get cascade definitions
 */
export function getCascadeDefinitions(): CascadeDefinition[] {
  return Object.values(CASCADE_DEFINITIONS);
}

/**
 * Get cascade definition by type
 */
export function getCascadeDefinition(type: CascadeType): CascadeDefinition | undefined {
  return CASCADE_DEFINITIONS[type];
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Add cascade to history
 */
function addToHistory(cascade: CytokineCascade): void {
  cascadeHistory.push(cascade);
  
  if (cascadeHistory.length > MAX_CASCADE_HISTORY) {
    cascadeHistory = cascadeHistory.slice(-MAX_CASCADE_HISTORY);
  }
}

/**
 * Check if cascade manager is initialized
 */
export function isCascadeManagerInitialized(): boolean {
  return initialized;
}
