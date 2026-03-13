/**
 * Cross-Cascade Spiral Detection
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 */

import { UniqueId, GovernanceTier } from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import { CascadeType, nowMs } from '../signals';

export interface CascadeEvent {
  cascadeId: UniqueId;
  type: CascadeType;
  timestamp: number;
}

export enum SpiralAction {
  ALLOW = 'ALLOW',
  THROTTLE = 'THROTTLE',
  BLOCK = 'BLOCK',
  LOCKDOWN = 'LOCKDOWN',
}

const DANGEROUS_SEQUENCES: CascadeType[][] = [
  [CascadeType.INFLAMMATORY, CascadeType.FEVER, CascadeType.INFLAMMATORY],
  [CascadeType.QUARANTINE, CascadeType.SHUTDOWN, CascadeType.QUARANTINE],
  [CascadeType.FEVER, CascadeType.RESOLUTION, CascadeType.FEVER, CascadeType.RESOLUTION],
  [CascadeType.INFLAMMATORY, CascadeType.FEVER, CascadeType.QUARANTINE, CascadeType.SHUTDOWN],
];

const SAME_TYPE_THRESHOLD = 5;
const CROSS_TYPE_THRESHOLD = 8;
const WINDOW_MS = 10000;
const ESCALATION_THRESHOLD_MS = 5000;

let cascadeEvents: CascadeEvent[] = [];
let spiralDetected = false;
let lastSpiralAction: SpiralAction = SpiralAction.ALLOW;

export function recordCascadeStart(cascadeId: UniqueId, type: CascadeType): void {
  cascadeEvents.push({
    cascadeId,
    type,
    timestamp: nowMs(),
  });
  cleanOldEvents();
}

function cleanOldEvents(): void {
  const cutoff = nowMs() - WINDOW_MS;
  cascadeEvents = cascadeEvents.filter(e => e.timestamp > cutoff);
}

export function detectSpiral(proposedType: CascadeType): {
  detected: boolean;
  action: SpiralAction;
  pattern?: string;
} {
  cleanOldEvents();
  
  const sameTypeCount = cascadeEvents.filter(e => e.type === proposedType).length;
  if (sameTypeCount >= SAME_TYPE_THRESHOLD) {
    spiralDetected = true;
    lastSpiralAction = SpiralAction.BLOCK;
    return {
      detected: true,
      action: SpiralAction.BLOCK,
      pattern: `Same-type saturation: ${proposedType} (${sameTypeCount}/${SAME_TYPE_THRESHOLD})`,
    };
  }
  
  if (cascadeEvents.length >= CROSS_TYPE_THRESHOLD) {
    spiralDetected = true;
    lastSpiralAction = SpiralAction.THROTTLE;
    return {
      detected: true,
      action: SpiralAction.THROTTLE,
      pattern: `Cross-type saturation: ${cascadeEvents.length}/${CROSS_TYPE_THRESHOLD}`,
    };
  }
  
  const recentSequence = [...cascadeEvents.map(e => e.type), proposedType];
  
  for (const dangerous of DANGEROUS_SEQUENCES) {
    if (matchesPattern(recentSequence, dangerous)) {
      spiralDetected = true;
      
      if (dangerous.includes(CascadeType.SHUTDOWN)) {
        lastSpiralAction = SpiralAction.LOCKDOWN;
        return {
          detected: true,
          action: SpiralAction.LOCKDOWN,
          pattern: `Dangerous sequence: ${dangerous.join(' -> ')}`,
        };
      }
      
      lastSpiralAction = SpiralAction.BLOCK;
      return {
        detected: true,
        action: SpiralAction.BLOCK,
        pattern: `Dangerous sequence: ${dangerous.join(' -> ')}`,
      };
    }
  }
  
  const fullEscalation = checkFullEscalation(recentSequence);
  if (fullEscalation) {
    spiralDetected = true;
    lastSpiralAction = SpiralAction.LOCKDOWN;
    return {
      detected: true,
      action: SpiralAction.LOCKDOWN,
      pattern: 'Full escalation chain detected',
    };
  }
  
  return { detected: false, action: SpiralAction.ALLOW };
}

function matchesPattern(sequence: CascadeType[], pattern: CascadeType[]): boolean {
  if (sequence.length < pattern.length) return false;
  
  const recent = sequence.slice(-pattern.length);
  return pattern.every((p, i) => recent[i] === p);
}

function checkFullEscalation(sequence: CascadeType[]): boolean {
  const escalationOrder = [
    CascadeType.INFLAMMATORY,
    CascadeType.FEVER,
    CascadeType.QUARANTINE,
    CascadeType.SHUTDOWN,
  ];
  
  let foundIndex = -1;
  let count = 0;
  
  for (const type of sequence) {
    const idx = escalationOrder.indexOf(type);
    if (idx > foundIndex) {
      foundIndex = idx;
      count++;
    }
  }
  
  return count >= 4;
}

export async function enforceSpiralPolicy(
  proposedType: CascadeType
): Promise<{ allowed: boolean; action: SpiralAction; delay?: number }> {
  const detection = detectSpiral(proposedType);
  
  if (!detection.detected) {
    return { allowed: true, action: SpiralAction.ALLOW };
  }
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.CASCADE_SPIRAL_DETECTED,
      {
        eventType: WORMEventType.CASCADE_SPIRAL_DETECTED,
        message: `Spiral detected: ${detection.pattern}`,
        data: {
          proposedType,
          action: detection.action,
          pattern: detection.pattern,
          recentCascades: cascadeEvents.length,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }
  
  switch (detection.action) {
    case SpiralAction.THROTTLE:
      return { allowed: true, action: SpiralAction.THROTTLE, delay: 5000 };
    case SpiralAction.BLOCK:
      return { allowed: false, action: SpiralAction.BLOCK };
    case SpiralAction.LOCKDOWN:
      return { allowed: false, action: SpiralAction.LOCKDOWN };
    default:
      return { allowed: true, action: SpiralAction.ALLOW };
  }
}

export function isSpiralDetected(): boolean {
  return spiralDetected;
}

export function getLastSpiralAction(): SpiralAction {
  return lastSpiralAction;
}

export function getSpiralStats(): {
  detected: boolean;
  lastAction: SpiralAction;
  recentCascades: number;
  windowMs: number;
} {
  cleanOldEvents();
  return {
    detected: spiralDetected,
    lastAction: lastSpiralAction,
    recentCascades: cascadeEvents.length,
    windowMs: WINDOW_MS,
  };
}

export function resetSpiralDetection(): void {
  cascadeEvents = [];
  spiralDetected = false;
  lastSpiralAction = SpiralAction.ALLOW;
}
