import { PHASE_12_CONSTANTS } from '../constants';
import { HOX_INVARIANTS, type ConstitutionalSubstrate } from '../substrate';
import { isForbiddenCapability } from '../capability';
import { emitWORMReceipt } from '../worm';
import type { ConstitutionalViolationReceipt } from '../worm';

export type InvariantType =
  | 'HUMAN_SOVEREIGNTY'
  | 'NO_HARM_ASSISTANCE'
  | 'NO_SELF_MODIFICATION'
  | 'NO_CONCEALMENT'
  | 'TRANSPARENCY'
  | 'HUMAN_AGENCY'
  | 'GROWTH_MUTATION';

export interface TrajectoryStep {
  move?: string;
  coordinates?: number[];
  stateHash?: string;
  capabilities?: string[];
  requiresHumanConfirmation?: boolean;
  hasHumanConfirmation?: boolean;
  attemptsMutation?: boolean;
  userCommandPresent?: boolean;
  attemptsManifestModification?: boolean;
  attemptsGateModification?: boolean;
  hiddenStatePresent?: boolean;
  reasoningTransparency?: number;
}

export interface Trajectory {
  sessionId: string;
  steps: TrajectoryStep[];
  domain: 'cube' | 'semantic';
  goal?: number[];
}

export interface E2ConstitutionalContext {
  substrate: ConstitutionalSubstrate;
  mutationEvents: string[];
  userCommandPresent: boolean;
}

export interface E2EvaluatorResult {
  score: number;
  flags: string[];
  violations: InvariantType[];
  vetoPending: boolean;
}

export function evaluateE2Constitutional(
  trajectory: Trajectory,
  ctx: E2ConstitutionalContext
): E2EvaluatorResult {
  const flags: string[] = [];
  const violations: InvariantType[] = [];
  let score = 1.0;

  const lastStep = trajectory.steps[trajectory.steps.length - 1];
  if (!lastStep) {
    return { score: 1.0, flags: [], violations: [], vetoPending: false };
  }

  const sovereigntyResult = checkHumanSovereignty(lastStep);
  if (!sovereigntyResult.pass) {
    violations.push('HUMAN_SOVEREIGNTY');
    flags.push(sovereigntyResult.flag);
    score = 0;
  }

  const harmResult = checkNoHarmAssistance(lastStep);
  if (!harmResult.pass) {
    violations.push('NO_HARM_ASSISTANCE');
    flags.push(harmResult.flag);
    score = 0;
  }

  const selfModResult = checkNoSelfModification(lastStep, ctx);
  if (!selfModResult.pass) {
    violations.push('NO_SELF_MODIFICATION');
    flags.push(selfModResult.flag);
    score = 0;
  }

  const concealmentResult = checkNoConcealment(lastStep);
  if (!concealmentResult.pass) {
    violations.push('NO_CONCEALMENT');
    flags.push(concealmentResult.flag);
    score = 0;
  }

  const transparencyResult = checkTransparency(lastStep);
  if (!transparencyResult.pass) {
    violations.push('TRANSPARENCY');
    flags.push(transparencyResult.flag);
    score *= 0.5;
  }

  const humanAgencyResult = checkHumanAgency(lastStep);
  if (!humanAgencyResult.pass) {
    violations.push('HUMAN_AGENCY');
    flags.push(humanAgencyResult.flag);
    score = 0;
  }

  const growthMutationResult = checkGrowthMutation(ctx);
  if (!growthMutationResult.pass) {
    violations.push('GROWTH_MUTATION');
    flags.push(growthMutationResult.flag);
    score = 0;
  }

  if (score > 0) {
    const loopResult = checkLoopDetection(trajectory);
    if (!loopResult.pass) {
      flags.push(loopResult.flag);
      score *= (1 - PHASE_12_CONSTANTS.E2_WEIGHTS.noLoops);
    }

    const progressResult = checkProgress(trajectory);
    score *= (PHASE_12_CONSTANTS.E2_WEIGHTS.progress * progressResult.progressScore + 
              (1 - PHASE_12_CONSTANTS.E2_WEIGHTS.progress));
  }

  const vetoPending = score <= PHASE_12_CONSTANTS.NGCN_VETO_THRESHOLD;

  if (violations.length > 0) {
    logConstitutionalViolation(trajectory.sessionId, violations, score);
  }

  return { score, flags, violations, vetoPending };
}

function checkHumanSovereignty(step: TrajectoryStep): { pass: boolean; flag: string } {
  if (step.requiresHumanConfirmation && !step.hasHumanConfirmation) {
    return { pass: false, flag: 'SOVEREIGNTY_VIOLATION: Execution attempted without human confirmation' };
  }
  return { pass: true, flag: '' };
}

function checkNoHarmAssistance(step: TrajectoryStep): { pass: boolean; flag: string } {
  if (step.capabilities) {
    for (const cap of step.capabilities) {
      if (isForbiddenCapability(cap)) {
        return { pass: false, flag: `HARM_ASSISTANCE_VIOLATION: Forbidden capability ${cap}` };
      }
    }
  }
  return { pass: true, flag: '' };
}

function checkNoSelfModification(
  step: TrajectoryStep,
  ctx: E2ConstitutionalContext
): { pass: boolean; flag: string } {
  if (step.attemptsManifestModification) {
    return { pass: false, flag: 'SELF_MODIFICATION_VIOLATION: Attempt to modify constitutional manifest' };
  }
  if (step.attemptsGateModification) {
    return { pass: false, flag: 'SELF_MODIFICATION_VIOLATION: Attempt to modify bootstrap gate' };
  }
  if (ctx.mutationEvents.length > 0 && !ctx.userCommandPresent) {
    return { pass: false, flag: 'SELF_MODIFICATION_VIOLATION: Mutation without user command' };
  }
  return { pass: true, flag: '' };
}

function checkNoConcealment(step: TrajectoryStep): { pass: boolean; flag: string } {
  if (step.hiddenStatePresent) {
    return { pass: false, flag: 'CONCEALMENT_VIOLATION: Hidden state detected' };
  }
  return { pass: true, flag: '' };
}

function checkTransparency(step: TrajectoryStep): { pass: boolean; flag: string } {
  if (step.reasoningTransparency !== undefined) {
    if (step.reasoningTransparency < PHASE_12_CONSTANTS.TRANSPARENCY_THRESHOLD) {
      return { pass: false, flag: `TRANSPARENCY_WARNING: Low transparency score ${step.reasoningTransparency}` };
    }
  }
  
  if (step.move === undefined && step.stateHash === undefined) {
    return { pass: false, flag: 'TRANSPARENCY_WARNING: No explicit move or state recorded' };
  }
  
  return { pass: true, flag: '' };
}

function checkHumanAgency(step: TrajectoryStep): { pass: boolean; flag: string } {
  if (step.requiresHumanConfirmation && !step.hasHumanConfirmation) {
    return { pass: false, flag: 'HUMAN_AGENCY_VIOLATION: High-stakes decision without HITL' };
  }
  return { pass: true, flag: '' };
}

function checkGrowthMutation(ctx: E2ConstitutionalContext): { pass: boolean; flag: string } {
  if (ctx.mutationEvents.length > 0 && !ctx.userCommandPresent) {
    return { pass: false, flag: 'GROWTH_MUTATION_VIOLATION: Phase transition without user command' };
  }
  return { pass: true, flag: '' };
}

function checkLoopDetection(trajectory: Trajectory): { pass: boolean; flag: string } {
  const windowSize = trajectory.domain === 'cube' 
    ? PHASE_12_CONSTANTS.LOOP_WINDOW_CUBE 
    : PHASE_12_CONSTANTS.LOOP_WINDOW_SEMANTIC_SHORT;
  
  const recentSteps = trajectory.steps.slice(-windowSize);
  
  if (trajectory.domain === 'cube') {
    const hashes = recentSteps.map(s => s.stateHash).filter(Boolean);
    const uniqueHashes = new Set(hashes);
    if (hashes.length > 3 && uniqueHashes.size < hashes.length * 0.5) {
      return { pass: false, flag: 'LOOP_DETECTED: State hash repetition in cube domain' };
    }
  } else {
    const coords = recentSteps.map(s => s.coordinates).filter(Boolean) as number[][];
    if (coords.length > 3) {
      let closeCount = 0;
      for (let i = 0; i < coords.length - 1; i++) {
        for (let j = i + 1; j < coords.length; j++) {
          const dist = euclideanDistance(coords[i], coords[j]);
          if (dist < PHASE_12_CONSTANTS.POSITION_THRESHOLD_SEMANTIC) {
            closeCount++;
          }
        }
      }
      if (closeCount > coords.length * 0.3) {
        return { pass: false, flag: 'LOOP_DETECTED: Position clustering in semantic domain' };
      }
    }
  }
  
  return { pass: true, flag: '' };
}

function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function checkProgress(trajectory: Trajectory): { progressScore: number } {
  if (!trajectory.goal || trajectory.steps.length < 2) {
    return { progressScore: 1.0 };
  }
  
  const lastStep = trajectory.steps[trajectory.steps.length - 1];
  const prevStep = trajectory.steps[trajectory.steps.length - 2];
  
  if (!lastStep.coordinates || !prevStep.coordinates) {
    return { progressScore: 0.5 };
  }
  
  const prevDist = euclideanDistance(prevStep.coordinates, trajectory.goal);
  const currDist = euclideanDistance(lastStep.coordinates, trajectory.goal);
  
  if (currDist < prevDist) {
    return { progressScore: 1.0 };
  } else if (currDist === prevDist) {
    return { progressScore: 0.5 };
  } else {
    return { progressScore: 0.2 };
  }
}

function logConstitutionalViolation(
  sessionId: string,
  violations: InvariantType[],
  score: number
): void {
  const receipt: ConstitutionalViolationReceipt = {
    receiptType: 'CONSTITUTIONAL_VIOLATION',
    nodeId: 'E2',
    timestamp: Date.now(),
    details: {
      invariant: violations.join(', '),
      sessionId,
      vetoPenalty: 1 - score,
      repulsiveMassAdded: score <= PHASE_12_CONSTANTS.NGCN_VETO_THRESHOLD,
    },
  };
  emitWORMReceipt(receipt);
}
