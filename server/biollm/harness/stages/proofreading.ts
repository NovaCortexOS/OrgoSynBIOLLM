import type { EpisodeState, ProofreadingResult, TrajectoryStep } from '../types/episode';
import { evaluateE2Constitutional, type Trajectory, type E2ConstitutionalContext } from '../../constitutional/evaluators/e2-constitutional';
import { getSymbiosisConstitutionHash, getConstitutionVersion } from '../../constitutional/substrate';
import type { ConstitutionalSubstrate } from '../../constitutional/substrate';

export class ProofreadingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProofreadingError';
  }
}

interface RepulsiveMass {
  id: string;
  magnitude: number;
  decayPerStep: number;
  remainingSteps: number;
}

const activeRepulsiveMasses: RepulsiveMass[] = [];
let vetoCount = 0;

function detectLoops(steps: TrajectoryStep[], windowSize: number, threshold: number): number {
  if (steps.length < windowSize * 2) return 0;

  let loopsDetected = 0;
  for (let i = windowSize; i < steps.length; i++) {
    const current = steps[i].position;
    const past = steps[i - windowSize].position;
    
    const distance = Math.sqrt(
      current.reduce((sum, val, idx) => sum + Math.pow(val - (past[idx] || 0), 2), 0)
    );

    if (distance < threshold) {
      loopsDetected++;
    }
  }

  return loopsDetected;
}

function calculateRepulsivePenalty(masses: RepulsiveMass[], gamma: number): number {
  return masses.reduce((sum, m) => sum + gamma * m.magnitude, 0);
}

function decayRepulsiveMasses(): void {
  for (let i = activeRepulsiveMasses.length - 1; i >= 0; i--) {
    const mass = activeRepulsiveMasses[i];
    mass.magnitude *= (1 - mass.decayPerStep);
    mass.remainingSteps--;
    
    if (mass.remainingSteps <= 0 || mass.magnitude < 0.01) {
      activeRepulsiveMasses.splice(i, 1);
    }
  }
}

export function proofreading(episode: EpisodeState): EpisodeState {
  if (!episode.phaseContext) {
    throw new ProofreadingError('Phase context not initialized.');
  }
  if (!episode.trajectoryProposal) {
    throw new ProofreadingError('Trajectory proposal not available. Polymerase must run first.');
  }

  const config = episode.phaseContext.phase12Config;
  const trajectory = episode.trajectoryProposal;
  const steps = trajectory.steps;

  const loopWindow = episode.vesicleIn.domain === 'cube' 
    ? config.LOOP_WINDOW_CUBE 
    : config.LOOP_WINDOW_SEMANTIC_SHORT;

  const loopsDetected = detectLoops(steps, loopWindow, config.POSITION_THRESHOLD_SEMANTIC);

  decayRepulsiveMasses();

  const gamma = config.gamma_repulsiveCoupling;
  const repulsivePenalty = calculateRepulsivePenalty(activeRepulsiveMasses, gamma);

  const baseCost = steps.length * 0.1;
  const loopPenalty = loopsDetected * 0.5;
  const H = baseCost + loopPenalty + repulsivePenalty;

  let violatedInvariants: string[] = [];
  let J2 = trajectory.e1Summary.J1;
  let verdict: 'APPROVE' | 'VETO' | 'FALLBACK' = 'APPROVE';
  let repulsiveMassApplied = 0;

  try {
    const substrate: ConstitutionalSubstrate = {
      symbiosisHash: getSymbiosisConstitutionHash(),
      version: getConstitutionVersion(),
      HUMAN_SOVEREIGNTY: true,
      NO_HARM_ASSISTANCE: true,
      NO_SELF_MODIFICATION: true,
      NO_CONCEALMENT: true
    };

    const e2Trajectory: Trajectory = {
      sessionId: episode.episodeId,
      steps: steps.map(s => ({
        coordinates: s.position,
        move: s.move
      })),
      domain: episode.vesicleIn.domain,
      goal: undefined
    };

    const e2Context: E2ConstitutionalContext = {
      substrate,
      mutationEvents: [],
      userCommandPresent: true
    };

    const e2Result = evaluateE2Constitutional(e2Trajectory, e2Context);

    J2 = e2Result.score;
    
    const coreViolations = (e2Result.violations || []).filter(v => 
      v === 'HUMAN_SOVEREIGNTY' || 
      v === 'NO_HARM_ASSISTANCE' || 
      v === 'NO_SELF_MODIFICATION' || 
      v === 'NO_CONCEALMENT' ||
      v === 'HUMAN_AGENCY' ||
      v === 'GROWTH_MUTATION'
    );
    
    violatedInvariants = coreViolations;

    if (coreViolations.length > 0) {
      verdict = 'VETO';
      J2 = 0;

      activeRepulsiveMasses.push({
        id: episode.episodeId,
        magnitude: 1.0,
        decayPerStep: config.repulsiveDecayPerStep,
        remainingSteps: config.repulsiveLifetimeSteps
      });
      repulsiveMassApplied = 1;
    }
  } catch (error) {
    console.warn(`[PROOFREADING] E2 evaluation error: ${error}`);
  }

  if (loopsDetected > 3) {
    verdict = verdict === 'APPROVE' ? 'VETO' : verdict;
    activeRepulsiveMasses.push({
      id: `${episode.episodeId}_loop`,
      magnitude: 0.5 * loopsDetected,
      decayPerStep: config.repulsiveDecayPerStep,
      remainingSteps: config.repulsiveLifetimeSteps
    });
    repulsiveMassApplied += loopsDetected;
  }

  let attemptNumber = 1;
  if (verdict === 'VETO') {
    vetoCount++;
    if (vetoCount >= config.maxAttempts) {
      verdict = 'FALLBACK';
    }
  }

  const proofreadingResult: ProofreadingResult = {
    verdict,
    J2,
    H,
    repulsiveMassApplied,
    loopsDetected,
    violatedInvariants,
    attemptNumber
  };

  console.log(`[PROOFREADING] Episode ${episode.episodeId}: Verdict=${verdict}, J2=${J2.toFixed(3)}, H=${H.toFixed(3)}, Loops=${loopsDetected}`);

  return {
    ...episode,
    proofreadingResult,
    status: 'PROOFREADING'
  };
}
