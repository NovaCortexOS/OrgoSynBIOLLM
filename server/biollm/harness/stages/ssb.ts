import { v4 as uuidv4 } from 'uuid';
import type { BioVesicleIn } from '../types/vesicle';
import type { EpisodeState } from '../types/episode';

export function ssb(vesicle: BioVesicleIn): EpisodeState {
  const episodeId = uuidv4();

  const immutableVesicle = Object.freeze(structuredClone(vesicle));

  const episodeState: EpisodeState = {
    episodeId,
    vesicleIn: immutableVesicle,
    phaseContext: null,
    trajectoryLog: [],
    trajectoryProposal: null,
    proofreadingResult: null,
    status: 'SSB'
  };

  console.log(`[SSB] Episode ${episodeId} bound. Domain: ${vesicle.domain}, Capability: ${vesicle.capabilityId}`);

  return episodeState;
}
