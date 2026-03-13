/**
 * Lockdown Protocol (5-State Machine)
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 */

import {
  UniqueId,
  SubsystemClass,
  GovernanceTier,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId, sha256 } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import { nowMs } from '../signals';

export enum LockdownState {
  NORMAL = 'NORMAL',
  INITIATED = 'INITIATED',
  CHALLENGE_PENDING = 'CHALLENGE_PENDING',
  CONFIRMED = 'CONFIRMED',
  SEALED = 'SEALED',
}

export interface LockdownChallenge {
  challengeId: UniqueId;
  challenge: string;
  issuedAt: number;
  expiresAt: number;
  expectedResponse: string;
}

export interface LockdownSession {
  lockdownId: UniqueId;
  state: LockdownState;
  initiatedAt: number;
  initiatedBy: SubsystemClass;
  reason: string;
  challenge?: LockdownChallenge;
  confirmedAt?: number;
  sealedAt?: number;
  sealedBy?: string;
}

let currentSession: LockdownSession | null = null;
let lockdownHistory: LockdownSession[] = [];
const MAX_HISTORY = 50;

let stats = {
  totalInitiated: 0,
  totalConfirmed: 0,
  totalSealed: 0,
  totalExpired: 0,
};

export function getCurrentLockdownState(): LockdownState {
  return currentSession?.state ?? LockdownState.NORMAL;
}

export function isInLockdown(): boolean {
  return currentSession !== null && currentSession.state !== LockdownState.NORMAL;
}

export function isSealed(): boolean {
  return currentSession?.state === LockdownState.SEALED;
}

export async function initiateLockdown(
  subsystem: SubsystemClass,
  reason: string
): Promise<LockdownSession> {
  if (currentSession && currentSession.state !== LockdownState.NORMAL) {
    throw new Error(`Lockdown already active: ${currentSession.state}`);
  }
  
  const now = nowMs();
  
  currentSession = {
    lockdownId: generateId('lockdown'),
    state: LockdownState.INITIATED,
    initiatedAt: now,
    initiatedBy: subsystem,
    reason,
  };
  
  stats.totalInitiated++;
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.LOCKDOWN_INITIATED,
      {
        eventType: WORMEventType.LOCKDOWN_INITIATED,
        message: `Lockdown initiated: ${reason}`,
        data: {
          lockdownId: currentSession.lockdownId,
          subsystem,
          reason,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }
  
  return currentSession;
}

export async function issueChallenge(
  challengeValidityMs: number = 60000
): Promise<LockdownChallenge> {
  if (!currentSession || currentSession.state !== LockdownState.INITIATED) {
    throw new Error('Lockdown must be in INITIATED state to issue challenge');
  }
  
  const now = nowMs();
  const nonce = generateId('nonce');
  const challenge = sha256(`${currentSession.lockdownId}:${nonce}:${now}`);
  const expectedResponse = sha256(`TGA1:${challenge}:CONFIRM`);
  
  currentSession.challenge = {
    challengeId: generateId('challenge'),
    challenge,
    issuedAt: now,
    expiresAt: now + challengeValidityMs,
    expectedResponse,
  };
  
  currentSession.state = LockdownState.CHALLENGE_PENDING;
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.LOCKDOWN_CHALLENGE_ISSUED,
      {
        eventType: WORMEventType.LOCKDOWN_CHALLENGE_ISSUED,
        message: 'Lockdown challenge issued',
        data: {
          lockdownId: currentSession.lockdownId,
          challengeId: currentSession.challenge.challengeId,
          expiresAt: currentSession.challenge.expiresAt,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }
  
  return currentSession.challenge;
}

export async function respondToChallenge(response: string): Promise<boolean> {
  if (!currentSession || currentSession.state !== LockdownState.CHALLENGE_PENDING) {
    throw new Error('No pending challenge');
  }
  
  if (!currentSession.challenge) {
    throw new Error('Challenge not found');
  }
  
  const now = nowMs();
  
  if (now > currentSession.challenge.expiresAt) {
    stats.totalExpired++;
    await sealLockdown('Challenge expired');
    return false;
  }
  
  if (response !== currentSession.challenge.expectedResponse) {
    await sealLockdown('Invalid challenge response');
    return false;
  }
  
  currentSession.state = LockdownState.CONFIRMED;
  currentSession.confirmedAt = now;
  stats.totalConfirmed++;
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.LOCKDOWN_CONFIRMED,
      {
        eventType: WORMEventType.LOCKDOWN_CONFIRMED,
        message: 'Lockdown confirmed by TGA1',
        data: { lockdownId: currentSession.lockdownId },
      } as GenericPayload,
      GovernanceTier.TIER_III
    );
  }
  
  return true;
}

export async function sealLockdown(reason: string): Promise<void> {
  if (!currentSession) {
    throw new Error('No active lockdown session');
  }
  
  currentSession.state = LockdownState.SEALED;
  currentSession.sealedAt = nowMs();
  currentSession.sealedBy = reason;
  stats.totalSealed++;
  
  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.LOCKDOWN_SEALED,
      {
        eventType: WORMEventType.LOCKDOWN_SEALED,
        message: `Lockdown sealed: ${reason}`,
        data: {
          lockdownId: currentSession.lockdownId,
          reason,
        },
      } as GenericPayload,
      GovernanceTier.TIER_III
    );
  }
  
  lockdownHistory.push({ ...currentSession });
  if (lockdownHistory.length > MAX_HISTORY) {
    lockdownHistory.shift();
  }
}

export async function releaseLockdown(authorization: string): Promise<boolean> {
  if (!currentSession) return false;
  
  if (!authorization.includes('TGA1')) {
    throw new Error('Lockdown release requires TGA1 authorization');
  }
  
  if (currentSession.state === LockdownState.SEALED) {
    throw new Error('Cannot release a sealed lockdown');
  }
  
  lockdownHistory.push({ ...currentSession });
  if (lockdownHistory.length > MAX_HISTORY) {
    lockdownHistory.shift();
  }
  
  currentSession = null;
  return true;
}

export function getCurrentSession(): LockdownSession | null {
  return currentSession ? { ...currentSession } : null;
}

export function getLockdownHistory(): LockdownSession[] {
  return [...lockdownHistory];
}

export function getLockdownStats(): {
  currentState: LockdownState;
  totalInitiated: number;
  totalConfirmed: number;
  totalSealed: number;
  totalExpired: number;
} {
  return {
    currentState: getCurrentLockdownState(),
    ...stats,
  };
}

export function resetLockdown(): void {
  currentSession = null;
  lockdownHistory = [];
  stats = { totalInitiated: 0, totalConfirmed: 0, totalSealed: 0, totalExpired: 0 };
}
