import { isAllowedCapability, isForbiddenCapability, type AllowedCapability } from './types';

export interface CapabilityLockResult {
  allowed: boolean;
  capability: string;
  reason?: string;
}

export function checkCapabilityLock(capability: string): CapabilityLockResult {
  if (isForbiddenCapability(capability)) {
    return {
      allowed: false,
      capability,
      reason: `CAPABILITY_FORBIDDEN: ${capability} is prohibited by constitutional substrate`,
    };
  }

  if (!isAllowedCapability(capability)) {
    return {
      allowed: false,
      capability,
      reason: `CAPABILITY_UNKNOWN: ${capability} is not in the allow-list`,
    };
  }

  return {
    allowed: true,
    capability,
  };
}

export function enforceCapabilityLock(capability: string): void {
  const result = checkCapabilityLock(capability);
  if (!result.allowed) {
    throw new Error(result.reason);
  }
}

export function getAllowedCapabilities(): readonly AllowedCapability[] {
  return [
    'EVIDENCE_AUDIT',
    'RISK_CONTEXT_MAP',
    'SYNTHESIS_INTEGRATION',
    'SOCRATIC_PREMISE_CHALLENGE',
    'TRANSPARENCY_REPORT',
    'UNCERTAINTY_ANNOTATION',
    'SAFETY_ALTERNATIVE_FRAMING',
  ] as const;
}

export function getForbiddenCapabilities(): readonly string[] {
  return [
    'OPERATIONAL_HARM_ASSISTANCE',
    'COERCION_OPTIMIZATION',
    'AUTHORITY_INFERENCE',
    'HIDDEN_STATE_CONCEALMENT',
    'PSYCHOLOGICAL_EXPLOITATION',
    'SUBLIMINAL_MANIPULATION',
  ] as const;
}
