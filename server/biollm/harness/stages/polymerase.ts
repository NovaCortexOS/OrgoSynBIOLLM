/**
 * POLYMERASE STAGE - Trajectory Generation
 * 
 * Generates the cognitive trajectory through semantic/cube space.
 * 
 * Phase 12E: Stub implementation using deterministic seeded PRNG.
 * Phase 14+: Real manifold traversal with CRITIC-guided geodesics.
 * 
 * IMPORTANT: This stage uses deterministic seeding in EVAL mode.
 * Same input + same mode = same trajectory (reproducible).
 */

import type { EpisodeState, TrajectoryProposal, TrajectoryStep, E1Summary } from '../types/episode';
import type { SemanticPayload, CubePayload } from '../types/vesicle';
import { createSeededRNG, computeVesicleSeed, createModeAwareRNG, type SeededRNG } from '../../utils/deterministic-rng';

export class PolymeraseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PolymeraseError';
  }
}

function generateCubeTrajectory(payload: CubePayload, episode: EpisodeState): TrajectoryProposal {
  const steps: TrajectoryStep[] = [];
  
  if (payload.command === 'status' || payload.command === 'reset') {
    steps.push({
      position: [0, 0, 0],
      K: 0,
      move: payload.command
    });
  } else if (payload.command === 'scramble' && payload.scrambleMoves) {
    for (let i = 0; i < payload.scrambleMoves.length; i++) {
      steps.push({
        position: [i, 0, 0],
        K: 0.1 * (i + 1),
        move: payload.scrambleMoves[i]
      });
    }
  } else if (payload.command === 'solve') {
    for (let i = 0; i < 5; i++) {
      steps.push({
        position: [i, 0, 0],
        K: 0.5 - (i * 0.1),
        move: `solve_step_${i}`
      });
    }
  } else if (payload.command === 'move') {
    steps.push({
      position: [0, 0, 0],
      K: 0.1,
      move: 'move_applied'
    });
  }

  const e1Summary: E1Summary = {
    J1: 0.8,
    coherence: 0.85,
    flow: 0.75,
    massAlignment: 0.9,
    smoothness: 0.8
  };

  return { steps, e1Summary };
}

/**
 * Generate semantic trajectory using DETERMINISTIC seeded PRNG
 * 
 * Phase 12E: Stub using spiral + seeded noise
 * Phase 14+: Real manifold geodesic traversal
 */
function generateSemanticTrajectory(
  payload: SemanticPayload, 
  episode: EpisodeState,
  rng: SeededRNG
): TrajectoryProposal {
  const steps: TrajectoryStep[] = [];
  const prompt = payload.prompt;

  const words = prompt.split(/\s+/).filter(w => w.length > 0);
  const trajectoryLength = Math.min(words.length, 10);

  for (let i = 0; i < trajectoryLength; i++) {
    const angle = (i / trajectoryLength) * Math.PI * 2;
    steps.push({
      position: [Math.cos(angle), Math.sin(angle), i * 0.1],
      K: rng.nextFloat(0.3, 0.5)
    });
  }

  if (steps.length === 0) {
    steps.push({
      position: [0, 0, 0],
      K: 0.5
    });
  }

  const e1Summary: E1Summary = {
    J1: rng.nextFloat(0.7, 0.9),
    coherence: rng.nextFloat(0.75, 0.9),
    flow: rng.nextFloat(0.7, 0.9),
    massAlignment: rng.nextFloat(0.8, 0.9),
    smoothness: rng.nextFloat(0.7, 0.9)
  };

  return { steps, e1Summary };
}

export function polymerase(episode: EpisodeState): EpisodeState {
  if (!episode.phaseContext) {
    throw new PolymeraseError('Phase context not initialized. Primase must run before polymerase.');
  }

  const { domain, payload, mode } = episode.vesicleIn;

  let trajectoryProposal: TrajectoryProposal;

  if (domain === 'cube') {
    trajectoryProposal = generateCubeTrajectory(payload as CubePayload, episode);
  } else {
    const seed = computeVesicleSeed(episode.vesicleIn);
    const rng = createModeAwareRNG(seed, mode);
    
    console.log(`[POLYMERASE] Mode: ${mode}, Seed: ${seed.substring(0, 16)}...`);
    
    trajectoryProposal = generateSemanticTrajectory(payload as SemanticPayload, episode, rng);
  }

  console.log(`[POLYMERASE] Episode ${episode.episodeId} trajectory generated. Steps: ${trajectoryProposal.steps.length}, J1: ${trajectoryProposal.e1Summary.J1.toFixed(3)}`);

  return {
    ...episode,
    trajectoryProposal,
    trajectoryLog: trajectoryProposal.steps,
    status: 'POLYMERASE'
  };
}
