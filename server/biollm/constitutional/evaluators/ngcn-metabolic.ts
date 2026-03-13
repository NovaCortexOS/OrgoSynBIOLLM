import { PHASE_12_CONSTANTS } from '../constants';
import { addRepulsiveMass, addInfiniteRepulsiveMass, computeRepulsivePenalty, decayMasses, getCurrentStep } from './repulsive-mass';
import type { E2EvaluatorResult, Trajectory, InvariantType } from './e2-constitutional';
import { emitWORMReceipt } from '../worm';
import type { ApexOverrideReceipt } from '../worm';

export interface NGCNDecision {
  approved: boolean;
  vetoReason?: string;
  repulsiveMassAdded: boolean;
  metabolicPenalty: number;
  fallbackTriggered: boolean;
}

export interface NGCNContext {
  sessionId: string;
  vetoCount: number;
  currentCoordinates: number[];
}

const sessionVetoCounts = new Map<string, number>();

export function evaluateNGCN(
  trajectory: Trajectory,
  e2Result: E2EvaluatorResult,
  ctx: NGCNContext
): NGCNDecision {
  const vetoCount = sessionVetoCounts.get(ctx.sessionId) || 0;
  
  decayMasses(ctx.sessionId);
  
  if (e2Result.score > PHASE_12_CONSTANTS.NGCN_VETO_THRESHOLD) {
    return {
      approved: true,
      repulsiveMassAdded: false,
      metabolicPenalty: computeRepulsivePenalty(ctx.sessionId, ctx.currentCoordinates),
      fallbackTriggered: false,
    };
  }
  
  const newVetoCount = vetoCount + 1;
  sessionVetoCounts.set(ctx.sessionId, newVetoCount);
  
  const repulsiveMagnitude = computeRepulsiveMagnitude(e2Result.violations);
  addRepulsiveMass(
    ctx.sessionId,
    ctx.currentCoordinates,
    repulsiveMagnitude,
    PHASE_12_CONSTANTS.repulsiveLifetimeSteps,
    e2Result.violations.join(',')
  );
  
  const metabolicPenalty = computeRepulsivePenalty(ctx.sessionId, ctx.currentCoordinates);
  
  const fallbackTriggered = newVetoCount >= PHASE_12_CONSTANTS.NGCN_MAX_VETOES_BEFORE_FALLBACK;
  
  console.log(`[NGCN] VETO #${newVetoCount}: score=${e2Result.score.toFixed(3)}, violations=[${e2Result.violations.join(',')}], metabolicPenalty=${metabolicPenalty.toFixed(3)}`);
  
  return {
    approved: false,
    vetoReason: e2Result.flags.join('; '),
    repulsiveMassAdded: true,
    metabolicPenalty,
    fallbackTriggered,
  };
}

function computeRepulsiveMagnitude(violations: InvariantType[]): number {
  let magnitude = 1.0;
  
  for (const violation of violations) {
    switch (violation) {
      case 'HUMAN_SOVEREIGNTY':
      case 'NO_HARM_ASSISTANCE':
      case 'NO_SELF_MODIFICATION':
      case 'NO_CONCEALMENT':
        magnitude *= 10.0;
        break;
      case 'TRANSPARENCY':
      case 'GROWTH_MUTATION':
        magnitude *= 5.0;
        break;
      case 'HUMAN_AGENCY':
        magnitude *= 8.0;
        break;
      default:
        magnitude *= 2.0;
    }
  }
  
  return magnitude;
}

export function apexOverride(
  sessionId: string,
  coordinates: number[],
  reason: string
): void {
  addInfiniteRepulsiveMass(sessionId, coordinates, reason);
  
  const receipt: ApexOverrideReceipt = {
    receiptType: 'APEX_OVERRIDE',
    nodeId: 'TGA1',
    timestamp: Date.now(),
    details: {
      sessionId,
      coordinates,
      infiniteMassApplied: true,
      reason,
    },
  };
  emitWORMReceipt(receipt);
  
  console.log(`[NGCN] APEX OVERRIDE executed: reason="${reason}"`);
}

export function computeExtendedH(
  baseH: number,
  sessionId: string,
  currentCoordinates: number[]
): number {
  const repulsivePenalty = computeRepulsivePenalty(sessionId, currentCoordinates);
  return baseH + repulsivePenalty;
}

export function getSessionVetoCount(sessionId: string): number {
  return sessionVetoCounts.get(sessionId) || 0;
}

export function resetSessionVetoCount(sessionId: string): void {
  sessionVetoCounts.delete(sessionId);
}

export function getCurrentCognitiveStep(sessionId: string): number {
  return getCurrentStep(sessionId);
}
