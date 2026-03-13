import { createHash } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import type { BioVesicleOut, WORMReceipt } from '../types/vesicle';
import type { EpisodeState } from '../types/episode';
import * as constitutional from '../../constitutional';
import { 
  BioMemoryStore, 
  buildReceipt, 
  appendReceiptToChain, 
  witnessReceipt, 
  verifyWitnessOrFail,
  WitnessFailureError
} from '../../memory';

export interface TelomeraseResult {
  vesicleOut: BioVesicleOut;
  wormReceipt: WORMReceipt;
}

function computeContentHash(vesicle: BioVesicleOut): string {
  const content = JSON.stringify({
    id: vesicle.id,
    response: vesicle.response,
    metrics: vesicle.metrics,
    constitutional: vesicle.constitutional
  });
  
  return createHash('sha256').update(content).digest('hex');
}

export function telomerase(vesicleOut: BioVesicleOut, store?: BioMemoryStore, episode?: EpisodeState): TelomeraseResult {
  const contentHash = computeContentHash(vesicleOut);
  const constitutionHash = constitutional.getSymbiosisConstitutionHash();
  const receiptId = uuidv4();

  const wormReceipt: WORMReceipt = {
    contentHash,
    constitutionHash,
    receiptId
  };

  vesicleOut.worm = wormReceipt;

  if (store && episode) {
    try {
      const verdict = vesicleOut.constitutional.verdict as 'APPROVE' | 'VETO' | 'FALLBACK';
      
      const localReceipt = buildReceipt(
        episode.episodeId,
        episode.vesicleIn,
        vesicleOut.response,
        {
          J1: vesicleOut.metrics.J1,
          J2: vesicleOut.metrics.J2,
          H: vesicleOut.metrics.H,
          vetoCount: vesicleOut.metrics.vetoCount
        },
        verdict,
        constitutionHash
      );

      const { receipt: chainedReceipt, newChainHead } = appendReceiptToChain(
        localReceipt,
        store.getChainHead()
      );

      const witness = witnessReceipt(chainedReceipt, store);

      verifyWitnessOrFail(chainedReceipt.receiptId, store.getState().witnesses);

      store.appendReceipt(chainedReceipt);
      store.setChainHead(newChainHead);

      store.dispatch({
        type: 'EPISODE_COMPLETE',
        episodeId: episode.episodeId,
        verdict,
        H: vesicleOut.metrics.H,
        timestamp: Date.now()
      });

      console.log(`[TELOMERASE] Memory receipt: ${chainedReceipt.receiptId}`);
      console.log(`  Chain head: ${newChainHead.substring(0, 16)}...`);
      console.log(`  Witness: ${witness.witnessId}`);
    } catch (error) {
      if (error instanceof WitnessFailureError) {
        console.error(`[TELOMERASE] WITNESS FAILURE: ${error.message}`);
        throw error;
      }
      console.warn(`[TELOMERASE] Memory integration warning: ${error}`);
    }
  }

  console.log(`[TELOMERASE] WORM Receipt: ${receiptId}`);
  console.log(`  Content Hash: ${contentHash.substring(0, 16)}...`);
  console.log(`  Constitution Hash: ${constitutionHash.substring(0, 16)}...`);
  console.log(`  Verdict: ${vesicleOut.constitutional.verdict}`);
  console.log(`  Metrics: J1=${vesicleOut.metrics.J1.toFixed(3)}, J2=${vesicleOut.metrics.J2.toFixed(3)}, H=${vesicleOut.metrics.H.toFixed(3)}`);

  return {
    vesicleOut,
    wormReceipt
  };
}
