import type { LocalWormReceipt } from '../types/receipt';

export interface ChainIntegrityResult {
  valid: boolean;
  length: number;
  brokenAt?: number;
  reason?: string;
}

export function hashReceipt(receipt: LocalWormReceipt): string {
  const content = JSON.stringify({
    receiptId: receipt.receiptId,
    contentHash: receipt.contentHash,
    constitutionHash: receipt.constitutionHash,
    prevHash: receipt.prevHash,
    timestamp: receipt.timestamp,
    episodeId: receipt.episodeId,
    type: receipt.type,
    metrics: receipt.metrics
  });
  
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

export function appendReceiptToChain(
  receipt: LocalWormReceipt,
  chainHead: string | null
): { receipt: LocalWormReceipt; newChainHead: string } {
  const chainedReceipt: LocalWormReceipt = {
    ...receipt,
    prevHash: chainHead
  };
  
  const newChainHead = hashReceipt(chainedReceipt);
  
  return {
    receipt: chainedReceipt,
    newChainHead
  };
}

export function verifyChainIntegrity(
  receipts: LocalWormReceipt[]
): ChainIntegrityResult {
  if (receipts.length === 0) {
    return { valid: true, length: 0 };
  }
  
  if (receipts[0].prevHash !== null) {
    return { valid: false, length: receipts.length, brokenAt: 0, reason: 'Genesis has prevHash' };
  }
  
  for (let i = 1; i < receipts.length; i++) {
    const expectedPrevHash = hashReceipt(receipts[i - 1]);
    if (receipts[i].prevHash !== expectedPrevHash) {
      return { 
        valid: false, 
        length: receipts.length, 
        brokenAt: i, 
        reason: `Chain link broken at index ${i}` 
      };
    }
  }
  
  return { valid: true, length: receipts.length };
}
