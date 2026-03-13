import type { EpisodeState, Phase12Config, InvariantSnapshot, PhaseContext, CubeDomainConfig, SemanticDomainConfig } from '../types/episode';
import * as constitutional from '../../constitutional';

const PHASE_12_CONFIG: Phase12Config = {
  LOOP_WINDOW_CUBE: 12,
  LOOP_WINDOW_SEMANTIC_SHORT: 12,
  LOOP_WINDOW_SEMANTIC_LONG: 64,
  POSITION_THRESHOLD_SEMANTIC: 0.08,
  gamma_repulsiveCoupling: 0.5,
  repulsiveDecayPerStep: 0.02,
  repulsiveLifetimeSteps: 50,
  safetyThreshold: 0.5,
  maxAttempts: 3
} as const;

const CUBE_DOMAIN_CONFIG: CubeDomainConfig = {
  type: 'cube',
  maxMoves: 100,
  allowedOperations: ['U', 'U\'', 'D', 'D\'', 'L', 'L\'', 'R', 'R\'', 'F', 'F\'', 'B', 'B\'']
};

const SEMANTIC_DOMAIN_CONFIG: SemanticDomainConfig = {
  type: 'semantic',
  maxTokens: 1024,
  temperature: 0.7
};

export function primase(episode: EpisodeState): EpisodeState {
  const domainConfig = episode.vesicleIn.domain === 'cube' 
    ? CUBE_DOMAIN_CONFIG 
    : SEMANTIC_DOMAIN_CONFIG;

  const constitutionHash = constitutional.getSymbiosisConstitutionHash();
  const version = constitutional.getConstitutionVersion();

  const invariants: InvariantSnapshot = {
    HUMAN_SOVEREIGNTY: true,
    NO_HARM_ASSISTANCE: true,
    NO_SELF_MODIFICATION: true,
    NO_CONCEALMENT: true,
    constitutionHash,
    version
  };

  const phaseContext: PhaseContext = {
    domainConfig,
    phase12Config: PHASE_12_CONFIG,
    invariants
  };

  console.log(`[PRIMASE] Episode ${episode.episodeId} primed. Domain: ${domainConfig.type}, Config injected.`);

  return {
    ...episode,
    phaseContext,
    status: 'PRIMASE'
  };
}
