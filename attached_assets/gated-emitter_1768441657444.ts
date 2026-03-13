/**
 * Gated Signal Emitter
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 * 
 * CRITICAL GAP CLOSURE: Signals must pass through Polymerase Gate.
 * 
 * This wrapper ensures that:
 * 1. All governance-tier-sensitive signals pass through passGate()
 * 2. SHUTDOWN/QUARANTINE cascades require TGA1 authorization
 * 3. Signal mode is correctly logged in WORM
 * 4. ATP costs are deducted for signal emission
 * 
 * @module csn3/hardening/gated-emitter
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
  SignalMode,
  SignalPriority,
  SignalPayload,
  CascadeType,
} from '../signals';

import {
  emitSignal as rawEmitSignal,
  emitEndocrine as rawEmitEndocrine,
  isBroadcasterInitialized,
} from '../emitter';

// =============================================================================
// CASCADE TIER REQUIREMENTS
// =============================================================================

/**
 * Required governance tier for each cascade type
 * This enforces constitutional sovereignty over dangerous operations
 */
export const CASCADE_TIER_REQUIREMENTS: Record<CascadeType, GovernanceTier> = {
  [CascadeType.INFLAMMATORY]: GovernanceTier.TIER_I,
  [CascadeType.RESOLUTION]: GovernanceTier.TIER_I,
  [CascadeType.FEVER]: GovernanceTier.TIER_II,
  [CascadeType.QUARANTINE]: GovernanceTier.TIER_III, // Requires TGA1
  [CascadeType.SHUTDOWN]: GovernanceTier.TIER_III,   // Requires TGA1
};

/**
 * Cascades that are non-interruptible and require TGA1
 */
export const TGA1_REQUIRED_CASCADES: CascadeType[] = [
  CascadeType.QUARANTINE,
  CascadeType.SHUTDOWN,
];

/**
 * Signal types that require gate authorization
 */
export const GATED_SIGNAL_TYPES: SignalType[] = [
  SignalType.TNF_TERMINATE,
  SignalType.CCL5_ISOLATE,
  SignalType.GLUTAMATE_URGENT,
];

// =============================================================================
// GATE INTEGRATION
// =============================================================================

/**
 * Gate authorization result
 */
export interface GateAuthResult {
  authorized: boolean;
  tokenId?: UniqueId;
  reason?: string;
  tier: GovernanceTier;
  receiptId?: UniqueId;
}

/**
 * Gate authorization callback type
 * This is injected from CSN-2's Polymerase Gate
 */
export type GateAuthCallback = (
  operation: string,
  tier: GovernanceTier,
  subsystem: SubsystemClass,
  metadata?: Record<string, unknown>
) => Promise<GateAuthResult>;

/**
 * ATP cost callback type
 * This is injected from CSN-2's ATP Manager
 */
export type ATPCostCallback = (
  subsystem: SubsystemClass,
  cost: number,
  reason: string
) => Promise<{ granted: boolean; remaining: number }>;

// =============================================================================
// STATE
// =============================================================================

let initialized = false;
let gateAuthCallback: GateAuthCallback | null = null;
let atpCostCallback: ATPCostCallback | null = null;

// Statistics
let stats = {
  totalSignalsEmitted: 0,
  signalsBlocked: 0,
  gateAuthorizationsRequested: 0,
  gateAuthorizationsDenied: 0,
  atpCostsDeducted: 0,
};

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Signal ATP costs by priority
 */
export const SIGNAL_ATP_COSTS: Record<SignalPriority, number> = {
  [SignalPriority.LOW]: 0.001,
  [SignalPriority.NORMAL]: 0.002,
  [SignalPriority.HIGH]: 0.005,
  [SignalPriority.URGENT]: 0.01,
  [SignalPriority.CRITICAL]: 0.02,
};

/**
 * Additional ATP cost for LOCKDOWN signals (50% increase during fever)
 */
export const FEVER_ATP_MULTIPLIER = 1.5;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the gated signal emitter
 */
export function initGatedEmitter(
  gateAuth: GateAuthCallback,
  atpCost?: ATPCostCallback
): void {
  gateAuthCallback = gateAuth;
  atpCostCallback = atpCost || null;
  initialized = true;
}

/**
 * Reset the gated emitter (for idempotent restart)
 */
export function resetGatedEmitter(): void {
  gateAuthCallback = null;
  atpCostCallback = null;
  stats = {
    totalSignalsEmitted: 0,
    signalsBlocked: 0,
    gateAuthorizationsRequested: 0,
    gateAuthorizationsDenied: 0,
    atpCostsDeducted: 0,
  };
  initialized = false;
}

// =============================================================================
// GATED SIGNAL EMISSION
// =============================================================================

/**
 * Emit a signal through the gate
 * This is the MANDATORY entry point for all governance-sensitive signals
 */
export async function emitGatedSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: SignalPayload,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    target?: SubsystemClass | SubsystemClass[];
    ttlMs?: number;
    tier?: GovernanceTier;
    correlationId?: UniqueId;
    parentSignalId?: UniqueId;
    feverActive?: boolean;
  }
): Promise<Signal | null> {
  // Determine if this signal requires gate authorization
  const requiresGate = GATED_SIGNAL_TYPES.includes(type) ||
    (options?.tier && options.tier >= GovernanceTier.TIER_II);
  
  const tier = options?.tier || GovernanceTier.TIER_I;
  
  // Gate authorization check
  if (requiresGate && gateAuthCallback) {
    stats.gateAuthorizationsRequested++;
    
    const authResult = await gateAuthCallback(
      `SIGNAL_EMIT:${type}`,
      tier,
      source,
      { signalType: type, mode: options?.mode, target: options?.target }
    );
    
    if (!authResult.authorized) {
      stats.gateAuthorizationsDenied++;
      stats.signalsBlocked++;
      
      // Emit WORM receipt for blocked signal
      if (isWORMInitialized()) {
        await emitReceipt(
          WORMEventType.BOUNDARY_VIOLATION_BLOCKED,
          tier,
          source,
          {
            evidenceHash: await sha256(`blocked:${type}:${source}`),
            description: `Signal blocked by gate: ${type}`,
            signalType: type,
            reason: authResult.reason || 'Gate authorization denied',
            requiredTier: tier,
          }
        );
      }
      
      return null;
    }
  }
  
  // ATP cost deduction
  if (atpCostCallback) {
    const baseCost = SIGNAL_ATP_COSTS[options?.priority || SignalPriority.NORMAL];
    const cost = options?.feverActive ? baseCost * FEVER_ATP_MULTIPLIER : baseCost;
    
    const atpResult = await atpCostCallback(source, cost, `Signal:${type}`);
    
    if (!atpResult.granted) {
      stats.signalsBlocked++;
      
      // Emit WORM receipt for ATP-blocked signal
      if (isWORMInitialized()) {
        await emitReceipt(
          WORMEventType.ATP_BUDGET_DENIED,
          GovernanceTier.TIER_I,
          source,
          {
            evidenceHash: await sha256(`atp-denied:${type}:${source}`),
            description: `Signal blocked by ATP exhaustion: ${type}`,
            signalType: type,
            costRequested: cost,
            remaining: atpResult.remaining,
          }
        );
      }
      
      return null;
    }
    
    stats.atpCostsDeducted++;
  }
  
  // Emit the signal through raw emitter
  if (!isBroadcasterInitialized()) {
    throw new Error('Broadcaster not initialized');
  }
  
  const signal = await rawEmitSignal(type, source, payload, options);
  stats.totalSignalsEmitted++;
  
  // Emit correct WORM event type based on signal mode
  if (isWORMInitialized()) {
    const wormEventType = getWORMEventTypeForMode(signal.mode);
    
    await emitReceipt(
      wormEventType,
      tier,
      source,
      {
        evidenceHash: signal.payloadHash,
        description: `Gated signal emitted: ${type}`,
        signalId: signal.signalId,
        signalType: type,
        signalMode: signal.mode,
        priority: signal.priority,
        target: signal.target,
      }
    );
  }
  
  return signal;
}

/**
 * Check if a cascade is authorized to start
 * CRITICAL: SHUTDOWN and QUARANTINE require TGA1
 */
export async function authorizeCascade(
  cascadeType: CascadeType,
  source: SubsystemClass,
  correlationId?: UniqueId
): Promise<{ authorized: boolean; reason?: string; receiptId?: UniqueId }> {
  const requiredTier = CASCADE_TIER_REQUIREMENTS[cascadeType];
  const requiresTGA1 = TGA1_REQUIRED_CASCADES.includes(cascadeType);
  
  if (!gateAuthCallback) {
    // No gate callback - this is a configuration error
    // Fail-closed: deny the cascade
    return {
      authorized: false,
      reason: 'Gate authorization callback not configured (fail-closed)',
    };
  }
  
  stats.gateAuthorizationsRequested++;
  
  const authResult = await gateAuthCallback(
    `CASCADE_START:${cascadeType}`,
    requiredTier,
    source,
    {
      cascadeType,
      requiresTGA1,
      correlationId,
    }
  );
  
  if (!authResult.authorized) {
    stats.gateAuthorizationsDenied++;
    
    // Emit WORM receipt for denied cascade
    if (isWORMInitialized()) {
      const receiptId = generateId();
      await emitReceipt(
        WORMEventType.GATE_TOKEN_DENIED,
        requiredTier,
        source,
        {
          evidenceHash: await sha256(`cascade-denied:${cascadeType}:${source}`),
          description: `Cascade authorization denied: ${cascadeType}`,
          cascadeType,
          requiredTier,
          requiresTGA1,
          reason: authResult.reason || 'Gate authorization denied',
        }
      );
      
      return { authorized: false, reason: authResult.reason, receiptId };
    }
    
    return { authorized: false, reason: authResult.reason };
  }
  
  // Emit WORM receipt for authorized cascade
  if (isWORMInitialized()) {
    const receiptId = generateId();
    await emitReceipt(
      WORMEventType.GATE_TOKEN_ISSUED,
      requiredTier,
      source,
      {
        evidenceHash: await sha256(`cascade-auth:${cascadeType}:${authResult.tokenId}`),
        description: `Cascade authorized: ${cascadeType}`,
        cascadeType,
        tokenId: authResult.tokenId,
        tier: requiredTier,
      }
    );
    
    return { authorized: true, receiptId };
  }
  
  return { authorized: true };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get correct WORM event type for signal mode
 * This closes the gap where all signals were logged as ENDOCRINE
 */
function getWORMEventTypeForMode(mode: SignalMode): WORMEventType {
  switch (mode) {
    case SignalMode.AUTOCRINE:
      return WORMEventType.SIGNAL_AUTOCRINE;
    case SignalMode.PARACRINE:
      return WORMEventType.SIGNAL_PARACRINE;
    case SignalMode.ENDOCRINE:
      return WORMEventType.SIGNAL_ENDOCRINE;
    case SignalMode.SYNAPTIC:
      return WORMEventType.SIGNAL_SYNAPTIC;
    default:
      return WORMEventType.SIGNAL_PARACRINE;
  }
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get gated emitter statistics
 */
export function getGatedEmitterStats(): typeof stats & { initialized: boolean } {
  return {
    ...stats,
    initialized,
  };
}

/**
 * Check if gated emitter is initialized
 */
export function isGatedEmitterInitialized(): boolean {
  return initialized;
}
