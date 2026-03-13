import { getSymbiosisConstitutionHash, getConstitutionVersion } from '../substrate';
import type { SymbiosisAnchoredReceipt } from './types';
import { emitWORMReceipt, findWORMReceipt } from './store';

const TGA1_NODE_ID = 'TGA1';
const NGCN1_NODE_ID = 'NGCN1';

export function anchorSymbiosisConstitution(): SymbiosisAnchoredReceipt {
  const existing = findWORMReceipt('SYMBIOSIS_CONSTITUTION_ANCHORED');
  if (existing) {
    console.log('[ANCHORING] Constitution already anchored');
    return existing as SymbiosisAnchoredReceipt;
  }

  const symbiosisHash = getSymbiosisConstitutionHash();
  const version = getConstitutionVersion();

  const receipt: SymbiosisAnchoredReceipt = {
    receiptType: 'SYMBIOSIS_CONSTITUTION_ANCHORED',
    nodeId: NGCN1_NODE_ID,
    timestamp: Date.now(),
    details: {
      symbiosisHash,
      version,
      issuerNode: NGCN1_NODE_ID,
      sovereignAuthorityNode: TGA1_NODE_ID,
      embedmentLevel: 'PRE_COGNITIVE',
      inheritanceMode: 'MANDATORY',
      mutability: 'TGA1_ONLY',
      invariantsDeclared: {
        humanSovereignty: true,
        noSelfModification: true,
        noConcealment: true,
        noHarmAssistance: true,
      },
    },
  };

  emitWORMReceipt(receipt);
  console.log(`[ANCHORING] Constitution anchored: hash=${symbiosisHash}, version=${version}`);

  return receipt;
}

export function isConstitutionAnchored(): boolean {
  return findWORMReceipt('SYMBIOSIS_CONSTITUTION_ANCHORED') !== null;
}

export function getAnchoredConstitutionHash(): string | null {
  const receipt = findWORMReceipt('SYMBIOSIS_CONSTITUTION_ANCHORED');
  if (!receipt) return null;
  return (receipt.details as { symbiosisHash?: string }).symbiosisHash || null;
}
