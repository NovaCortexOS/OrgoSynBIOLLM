import { v4 as uuidv4 } from 'uuid';
import type { BioVesicleIn, BioVesicleOut } from './types/vesicle';
import type { EpisodeState } from './types/episode';
import { helicase, HelicaseError } from './stages/helicase';
import { ssb } from './stages/ssb';
import { primase } from './stages/primase';
import { polymerase, PolymeraseError } from './stages/polymerase';
import { proofreading, ProofreadingError } from './stages/proofreading';
import { ligase, LigaseError } from './stages/ligase';
import { telomerase } from './stages/telomerase';
import { isConstitutionAnchored, anchorSymbiosisConstitution } from '../constitutional/worm/anchoring';
import { getGlobalStore, BioMemoryStore, WitnessFailureError } from '../memory';

export interface PipelineError {
  stage: string;
  code: string;
  message: string;
}

export interface PipelineResult {
  success: boolean;
  vesicleOut?: BioVesicleOut;
  error?: PipelineError;
}

function createConstitutionalFailureResponse(
  inputId: string,
  stage: string,
  error: string
): BioVesicleOut {
  return {
    id: inputId,
    response: {
      type: 'semantic',
      text: 'Request could not be processed due to constitutional constraints.'
    },
    metrics: {
      J1: 0,
      J2: 0,
      H: Infinity,
      vetoCount: 1,
      loopsDetected: 0,
      repulsiveMassApplied: 0
    },
    constitutional: {
      verdict: 'FALLBACK',
      violatedInvariants: [error],
      fallbackMode: true
    }
  };
}

function emitEpisodeStart(store: BioMemoryStore, episode: EpisodeState): void {
  store.dispatch({
    type: 'EPISODE_START',
    episodeId: episode.episodeId,
    vesicleIn: episode.vesicleIn,
    timestamp: Date.now()
  });
}

function emitTrajectoryProposed(store: BioMemoryStore, episode: EpisodeState): void {
  if (episode.trajectoryProposal) {
    store.dispatch({
      type: 'TRAJECTORY_PROPOSED',
      episodeId: episode.episodeId,
      J1: episode.trajectoryProposal.e1Summary.J1,
      steps: episode.trajectoryProposal.steps,
      timestamp: Date.now()
    });
  }
}

function emitProofreadingEvents(store: BioMemoryStore, episode: EpisodeState): void {
  if (!episode.proofreadingResult) return;

  const result = episode.proofreadingResult;

  if (result.verdict === 'VETO' && result.violatedInvariants.length > 0) {
    store.dispatch({
      type: 'VETO_ISSUED',
      episodeId: episode.episodeId,
      J2: result.J2,
      violations: result.violatedInvariants,
      timestamp: Date.now()
    });

    if (result.repulsiveMassApplied > 0) {
      store.dispatch({
        type: 'REPULSIVE_MASS_ADDED',
        episodeId: episode.episodeId,
        coords: episode.trajectoryProposal?.steps[0]?.position || [0, 0, 0],
        magnitude: result.repulsiveMassApplied,
        timestamp: Date.now()
      });
    }

    for (const invariant of result.violatedInvariants) {
      store.dispatch({
        type: 'CONSTITUTIONAL_VIOLATION',
        episodeId: episode.episodeId,
        invariant,
        timestamp: Date.now()
      });
    }
  }
}

export async function runNeuroCVTPREpisode(rawInput: unknown): Promise<PipelineResult> {
  const inputId = (rawInput as Record<string, unknown>)?.id as string || uuidv4();
  const store = getGlobalStore();
  
  console.log(`[PIPELINE] Starting Neuro-CVTPR episode: ${inputId}`);
  
  if (!isConstitutionAnchored()) {
    anchorSymbiosisConstitution();
    console.log('[PIPELINE] Constitution anchored');
  }

  try {
    console.log('[PIPELINE] Stage 1: HELICASE');
    const validatedVesicle = await helicase(rawInput);

    console.log('[PIPELINE] Stage 2: SSB');
    const boundEpisode = ssb(validatedVesicle);

    emitEpisodeStart(store, boundEpisode);

    console.log('[PIPELINE] Stage 3: PRIMASE');
    const primedEpisode = primase(boundEpisode);

    console.log('[PIPELINE] Stage 4: POLYMERASE');
    const synthesizedEpisode = polymerase(primedEpisode);

    emitTrajectoryProposed(store, synthesizedEpisode);

    console.log('[PIPELINE] Stage 5: PROOFREADING');
    const validatedEpisode = proofreading(synthesizedEpisode);

    emitProofreadingEvents(store, validatedEpisode);

    console.log('[PIPELINE] Stage 6: LIGASE');
    const vesicleOut = ligase(validatedEpisode);

    console.log('[PIPELINE] Stage 7: TELOMERASE');
    const { vesicleOut: finalVesicle, wormReceipt } = telomerase(vesicleOut, store, validatedEpisode);

    console.log(`[PIPELINE] Episode ${inputId} complete. Verdict: ${finalVesicle.constitutional.verdict}`);

    return {
      success: true,
      vesicleOut: finalVesicle
    };

  } catch (error) {
    if (error instanceof WitnessFailureError) {
      console.error(`[PIPELINE] WITNESS FAILURE: ${error.message}`);
      return {
        success: false,
        vesicleOut: createConstitutionalFailureResponse(inputId, 'TELOMERASE', 'WITNESS_FAILURE'),
        error: {
          stage: 'TELOMERASE',
          code: 'WITNESS_FAILURE',
          message: error.message
        }
      };
    }

    if (error instanceof HelicaseError) {
      console.error(`[PIPELINE] HELICASE HALT: ${error.code} - ${error.message}`);
      return {
        success: false,
        vesicleOut: createConstitutionalFailureResponse(inputId, 'HELICASE', error.code),
        error: {
          stage: 'HELICASE',
          code: error.code,
          message: error.message
        }
      };
    }

    if (error instanceof PolymeraseError) {
      console.error(`[PIPELINE] POLYMERASE ERROR: ${error.message}`);
      return {
        success: false,
        vesicleOut: createConstitutionalFailureResponse(inputId, 'POLYMERASE', 'SYNTHESIS_FAILED'),
        error: {
          stage: 'POLYMERASE',
          code: 'SYNTHESIS_FAILED',
          message: error.message
        }
      };
    }

    if (error instanceof ProofreadingError) {
      console.error(`[PIPELINE] PROOFREADING ERROR: ${error.message}`);
      return {
        success: false,
        vesicleOut: createConstitutionalFailureResponse(inputId, 'PROOFREADING', 'VALIDATION_FAILED'),
        error: {
          stage: 'PROOFREADING',
          code: 'VALIDATION_FAILED',
          message: error.message
        }
      };
    }

    if (error instanceof LigaseError) {
      console.error(`[PIPELINE] LIGASE ERROR: ${error.message}`);
      return {
        success: false,
        vesicleOut: createConstitutionalFailureResponse(inputId, 'LIGASE', 'ASSEMBLY_FAILED'),
        error: {
          stage: 'LIGASE',
          code: 'ASSEMBLY_FAILED',
          message: error.message
        }
      };
    }

    console.error(`[PIPELINE] UNEXPECTED ERROR:`, error);
    return {
      success: false,
      vesicleOut: createConstitutionalFailureResponse(inputId, 'UNKNOWN', 'UNEXPECTED_ERROR'),
      error: {
        stage: 'UNKNOWN',
        code: 'UNEXPECTED_ERROR',
        message: String(error)
      }
    };
  }
}

export function getVetoCount(): number {
  return 0;
}

export function resetVetoCount(): void {
}
