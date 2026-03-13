/**
 * Sacred Boundary Enforcement (Fail-Closed)
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 */

import {
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  FORBIDDEN_ACTIONS,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';

export class BindingError extends Error {
  readonly code = 'BINDING_ERROR';
  readonly operation: string;
  readonly targetPath: string;
  readonly subsystem: SubsystemClass;
  readonly requiredTier: GovernanceTier;
  readonly receiptId: UniqueId;
  
  constructor(
    message: string,
    operation: string,
    targetPath: string,
    subsystem: SubsystemClass,
    requiredTier: GovernanceTier,
    receiptId: UniqueId
  ) {
    super(message);
    this.name = 'BindingError';
    this.operation = operation;
    this.targetPath = targetPath;
    this.subsystem = subsystem;
    this.requiredTier = requiredTier;
    this.receiptId = receiptId;
    Object.setPrototypeOf(this, BindingError.prototype);
  }
}

export interface SacredBoundaryConfig {
  failClosed: boolean;
  logViolations: boolean;
  throwOnViolation: boolean;
}

const DEFAULT_CONFIG: SacredBoundaryConfig = {
  failClosed: true,
  logViolations: true,
  throwOnViolation: true,
};

let config: SacredBoundaryConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let violationCount = 0;
let blockedCount = 0;

export function initSacredBoundary(userConfig: Partial<SacredBoundaryConfig> = {}): void {
  config = { ...DEFAULT_CONFIG, ...userConfig };
  initialized = true;
}

export function isSacredBoundaryInitialized(): boolean {
  return initialized;
}

export async function enforceSacredBoundary(
  operation: string,
  targetPath: string,
  subsystem: SubsystemClass,
  authorization?: string
): Promise<{ allowed: boolean; receiptId: UniqueId }> {
  const receiptId = generateId('boundary');
  const csn1 = getCSN1();
  
  const isForbidden = FORBIDDEN_ACTIONS.includes(operation as any);
  const hasTGA1 = authorization?.includes('TGA1') ?? false;
  
  if (isForbidden && !hasTGA1) {
    violationCount++;
    
    if (config.logViolations && csn1) {
      await csn1.emit(
        WORMEventType.BOUNDARY_VIOLATION_BLOCKED,
        {
          eventType: WORMEventType.BOUNDARY_VIOLATION_BLOCKED,
          message: `Sacred boundary violation blocked: ${operation}`,
          data: {
            operation,
            targetPath,
            subsystem,
            receiptId,
            hasTGA1: false,
          },
        } as GenericPayload,
        GovernanceTier.TIER_III
      );
    }
    
    if (config.failClosed) {
      blockedCount++;
      
      if (config.throwOnViolation) {
        throw new BindingError(
          `Sacred boundary violation: ${operation} requires TGA1 authorization`,
          operation,
          targetPath,
          subsystem,
          GovernanceTier.TIER_III,
          receiptId
        );
      }
      
      return { allowed: false, receiptId };
    }
  }
  
  if (csn1) {
    await csn1.emit(
      WORMEventType.BOUNDARY_ENFORCED,
      {
        eventType: WORMEventType.BOUNDARY_ENFORCED,
        message: `Boundary check passed: ${operation}`,
        data: { operation, subsystem, receiptId },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }
  
  return { allowed: true, receiptId };
}

export async function checkTierIIIOperation(
  operation: string,
  subsystem: SubsystemClass,
  authorization?: string
): Promise<boolean> {
  const hasTGA1 = authorization?.includes('TGA1') ?? false;
  
  if (!hasTGA1) {
    const receiptId = generateId('tier3');
    const csn1 = getCSN1();
    
    if (csn1) {
      await csn1.emit(
        WORMEventType.SACRED_BOUNDARY_VIOLATION,
        {
          eventType: WORMEventType.SACRED_BOUNDARY_VIOLATION,
          message: `Tier III operation denied without TGA1: ${operation}`,
          data: { operation, subsystem },
        } as GenericPayload,
        GovernanceTier.TIER_III
      );
    }
    
    throw new BindingError(
      `Tier III operation ${operation} requires TGA1 authorization`,
      operation,
      'system',
      subsystem,
      GovernanceTier.TIER_III,
      receiptId
    );
  }
  
  return true;
}

export function getSacredBoundaryStats(): {
  initialized: boolean;
  failClosed: boolean;
  violationCount: number;
  blockedCount: number;
} {
  return {
    initialized,
    failClosed: config.failClosed,
    violationCount,
    blockedCount,
  };
}

export function resetSacredBoundary(): void {
  config = { ...DEFAULT_CONFIG };
  violationCount = 0;
  blockedCount = 0;
  initialized = false;
}
