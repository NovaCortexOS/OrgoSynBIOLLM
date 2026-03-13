import type { LocalWormReceipt } from '../types/receipt';
import type { BioVesicleIn, CubeResponse, SemanticResponse } from '../../harness/types/vesicle';

function hashContent(content: unknown): string {
  const str = JSON.stringify(content);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

function mapVerdictToReceiptType(
  verdict: 'APPROVE' | 'VETO' | 'FALLBACK'
): LocalWormReceipt['type'] {
  switch (verdict) {
    case 'APPROVE': return 'EPISODE_COMPLETE';
    case 'VETO': return 'VETO';
    case 'FALLBACK': return 'FALLBACK';
  }
}

export function buildReceipt(
  episodeId: string,
  vesicleIn: BioVesicleIn,
  response: CubeResponse | SemanticResponse,
  metrics: { J1: number; J2: number; H: number; vetoCount: number },
  verdict: 'APPROVE' | 'VETO' | 'FALLBACK',
  constitutionHash: string
): LocalWormReceipt {
  const type = mapVerdictToReceiptType(verdict);
  
  return {
    receiptId: `WORM-${episodeId}-${Date.now()}`,
    contentHash: hashContent({ vesicleIn, response, metrics }),
    constitutionHash,
    prevHash: null,
    timestamp: Date.now(),
    episodeId,
    type,
    metrics
  };
}

export function buildErrorReceipt(
  episodeId: string,
  errorMessage: string,
  constitutionHash: string
): LocalWormReceipt {
  return {
    receiptId: `WORM-${episodeId}-${Date.now()}`,
    contentHash: hashContent({ error: errorMessage }),
    constitutionHash,
    prevHash: null,
    timestamp: Date.now(),
    episodeId,
    type: 'ERROR',
    metrics: undefined
  };
}
