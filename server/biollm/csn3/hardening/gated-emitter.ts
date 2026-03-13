/**
 * Gated Signal Emitter
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 */

import {
  UniqueId,
  SubsystemClass,
  GovernanceTier,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import {
  Signal,
  SignalType,
  SignalMode,
  SignalPriority,
  SignalPayload,
  CascadeType,
} from '../signals';
import { emitSignal } from '../emitter';
import { isInFever } from '../fever';
import { isSealed } from './lockdown';
import { BindingError } from './sacred-boundary';

export type GateAuthCallback = (
  signalType: SignalType,
  subsystem: SubsystemClass,
  tier: GovernanceTier
) => Promise<{ authorized: boolean; reason?: string }>;

export type ATPCostCallback = (
  priority: SignalPriority,
  inFever: boolean
) => Promise<{ granted: boolean; cost: number }>;

let gateAuthCallback: GateAuthCallback | null = null;
let atpCostCallback: ATPCostCallback | null = null;

const CASCADE_TIER_REQUIREMENTS: Record<CascadeType, GovernanceTier> = {
  [CascadeType.INFLAMMATORY]: GovernanceTier.TIER_I,
  [CascadeType.RESOLUTION]: GovernanceTier.TIER_I,
  [CascadeType.FEVER]: GovernanceTier.TIER_II,
  [CascadeType.QUARANTINE]: GovernanceTier.TIER_III,
  [CascadeType.SHUTDOWN]: GovernanceTier.TIER_III,
};

const TGA1_REQUIRED_CASCADES = new Set([CascadeType.QUARANTINE, CascadeType.SHUTDOWN]);

const SIGNAL_ATP_COSTS: Record<SignalPriority, number> = {
  [SignalPriority.LOW]: 0.001,
  [SignalPriority.NORMAL]: 0.002,
  [SignalPriority.HIGH]: 0.005,
  [SignalPriority.URGENT]: 0.01,
  [SignalPriority.CRITICAL]: 0.02,
};

const FEVER_ATP_MULTIPLIER = 1.5;

export function setGateAuthCallback(callback: GateAuthCallback): void {
  gateAuthCallback = callback;
}

export function setATPCostCallback(callback: ATPCostCallback): void {
  atpCostCallback = callback;
}

export async function emitGatedSignal(
  type: SignalType,
  source: SubsystemClass,
  payload: Partial<SignalPayload>,
  options?: {
    mode?: SignalMode;
    priority?: SignalPriority;
    ttlMs?: number;
    target?: SubsystemClass | SubsystemClass[];
    tier?: GovernanceTier;
    authorization?: string;
  }
): Promise<Signal> {
  if (isSealed()) {
    throw new BindingError(
      'Cannot emit signals during sealed lockdown',
      'EMIT_SIGNAL',
      type,
      source,
      GovernanceTier.TIER_III,
      generateId('sealed')
    );
  }
  
  const tier = options?.tier ?? GovernanceTier.TIER_I;
  
  if (gateAuthCallback) {
    const authResult = await gateAuthCallback(type, source, tier);
    if (!authResult.authorized) {
      const csn1 = getCSN1();
      if (csn1) {
        await csn1.emit(
          WORMEventType.GATE_TOKEN_DENIED,
          {
            eventType: WORMEventType.GATE_TOKEN_DENIED,
            message: `Signal emission denied: ${type}`,
            data: { type, source, reason: authResult.reason },
          } as GenericPayload,
          tier
        );
      }
      throw new Error(`Signal emission denied: ${authResult.reason}`);
    }
  }
  
  const priority = options?.priority ?? SignalPriority.NORMAL;
  const fever = isInFever();
  
  if (atpCostCallback) {
    const baseCost = SIGNAL_ATP_COSTS[priority];
    const adjustedCost = fever ? baseCost * FEVER_ATP_MULTIPLIER : baseCost;
    
    const atpResult = await atpCostCallback(priority, fever);
    if (!atpResult.granted) {
      const csn1 = getCSN1();
      if (csn1) {
        await csn1.emit(
          WORMEventType.ATP_BUDGET_DENIED,
          {
            eventType: WORMEventType.ATP_BUDGET_DENIED,
            message: `Signal emission denied: insufficient ATP (needed ${adjustedCost}, cost returned ${atpResult.cost})`,
            data: { type, source, priority, requiredCost: adjustedCost, returnedCost: atpResult.cost },
          } as GenericPayload,
          tier
        );
      }
      throw new Error(`Insufficient ATP for signal emission: needed ${adjustedCost}, available ${atpResult.cost}`);
    }
    
    if (fever) {
      const csn1 = getCSN1();
      if (csn1) {
        await csn1.emit(
          WORMEventType.ATP_2FA_TAX,
          {
            eventType: WORMEventType.ATP_2FA_TAX,
            message: 'Fever ATP tax applied',
            data: { 
              baseCost, 
              adjustedCost, 
              multiplier: FEVER_ATP_MULTIPLIER,
              actualCostCharged: atpResult.cost,
            },
          } as GenericPayload,
          GovernanceTier.TIER_I
        );
      }
    }
  }
  
  return emitSignal(type, source, payload, options);
}

export async function authorizeCascade(
  cascadeType: CascadeType,
  subsystem: SubsystemClass,
  authorization?: string
): Promise<{ authorized: boolean; reason?: string; requiredTier: GovernanceTier }> {
  const requiredTier = CASCADE_TIER_REQUIREMENTS[cascadeType];
  
  if (TGA1_REQUIRED_CASCADES.has(cascadeType)) {
    const hasTGA1 = authorization?.includes('TGA1') ?? false;
    
    if (!hasTGA1) {
      const csn1 = getCSN1();
      if (csn1) {
        await csn1.emit(
          WORMEventType.SACRED_BOUNDARY_VIOLATION,
          {
            eventType: WORMEventType.SACRED_BOUNDARY_VIOLATION,
            message: `Cascade ${cascadeType} requires TGA1`,
            data: { cascadeType, subsystem },
          } as GenericPayload,
          GovernanceTier.TIER_III
        );
      }
      
      return {
        authorized: false,
        reason: `Cascade ${cascadeType} requires TGA1 authorization`,
        requiredTier,
      };
    }
  }
  
  if (gateAuthCallback && requiredTier !== GovernanceTier.TIER_I) {
    const authResult = await gateAuthCallback(
      'CASCADE_START' as unknown as SignalType,
      subsystem,
      requiredTier
    );
    
    if (!authResult.authorized) {
      return {
        authorized: false,
        reason: authResult.reason,
        requiredTier,
      };
    }
  }
  
  return { authorized: true, requiredTier };
}

export function getSignalATPCost(priority: SignalPriority, inFever: boolean): number {
  const baseCost = SIGNAL_ATP_COSTS[priority];
  return inFever ? baseCost * FEVER_ATP_MULTIPLIER : baseCost;
}

export function getCascadeTierRequirement(cascadeType: CascadeType): GovernanceTier {
  return CASCADE_TIER_REQUIREMENTS[cascadeType];
}

export function resetGatedEmitter(): void {
  gateAuthCallback = null;
  atpCostCallback = null;
}
