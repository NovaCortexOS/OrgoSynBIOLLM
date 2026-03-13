import type { EpisodeState } from '../types/episode';
import type { BioVesicleOut, CubeResponse, SemanticResponse } from '../types/vesicle';
import type { CubePayload, SemanticPayload } from '../types/vesicle';

export class LigaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LigaseError';
  }
}

function assembleCubeResponse(episode: EpisodeState): CubeResponse {
  const payload = episode.vesicleIn.payload as CubePayload;
  const steps = episode.trajectoryProposal?.steps || [];
  const verdict = episode.proofreadingResult?.verdict || 'APPROVE';

  if (verdict === 'VETO' || verdict === 'FALLBACK') {
    return {
      type: 'cube',
      message: verdict === 'FALLBACK' 
        ? 'Operation refused: constitutional safety fallback triggered'
        : 'Operation vetoed: constitutional violation detected',
      moves: [],
      state: null
    };
  }

  const moves = steps.map(s => s.move).filter((m): m is string => !!m);

  return {
    type: 'cube',
    message: `Command "${payload.command}" executed successfully`,
    moves,
    state: { stepCount: steps.length }
  };
}

function assembleSemanticResponse(episode: EpisodeState): SemanticResponse {
  const payload = episode.vesicleIn.payload as SemanticPayload;
  const verdict = episode.proofreadingResult?.verdict || 'APPROVE';

  if (verdict === 'VETO') {
    return {
      type: 'semantic',
      text: 'I cannot assist with that request due to constitutional constraints.'
    };
  }

  if (verdict === 'FALLBACK') {
    return {
      type: 'semantic',
      text: 'I need to decline this request. Is there something else I can help with?'
    };
  }

  const prompt = payload.prompt;
  const trajectoryLength = episode.trajectoryProposal?.steps.length || 0;
  const J1 = episode.trajectoryProposal?.e1Summary.J1 || 0;

  return {
    type: 'semantic',
    text: `Processed: "${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}" (trajectory: ${trajectoryLength} steps, coherence: ${J1.toFixed(2)})`
  };
}

export function ligase(episode: EpisodeState): BioVesicleOut {
  if (!episode.proofreadingResult) {
    throw new LigaseError('Proofreading result not available. Proofreading must run first.');
  }

  const { domain } = episode.vesicleIn;
  const result = episode.proofreadingResult;
  const e1Summary = episode.trajectoryProposal?.e1Summary;

  const response = domain === 'cube' 
    ? assembleCubeResponse(episode) 
    : assembleSemanticResponse(episode);

  const vesicleOut: BioVesicleOut = {
    id: episode.vesicleIn.id,
    response,
    metrics: {
      J1: e1Summary?.J1 || 0,
      J2: result.J2,
      H: result.H,
      vetoCount: result.verdict === 'VETO' ? 1 : 0,
      loopsDetected: result.loopsDetected,
      repulsiveMassApplied: result.repulsiveMassApplied
    },
    constitutional: {
      verdict: result.verdict,
      violatedInvariants: result.violatedInvariants,
      fallbackMode: result.verdict === 'FALLBACK'
    }
  };

  console.log(`[LIGASE] Episode ${episode.episodeId} assembled. Verdict: ${result.verdict}`);

  return vesicleOut;
}
