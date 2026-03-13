import type { LocalWormReceipt } from '../types/receipt';
import { verifyChainIntegrity, hashReceipt } from '../store/chain';

export { verifyChainIntegrity, hashReceipt };

export interface ChainValidationReport {
  valid: boolean;
  length: number;
  headHash: string | null;
  brokenAt?: number;
  reason?: string;
}

export function validateChain(receipts: LocalWormReceipt[]): ChainValidationReport {
  const integrity = verifyChainIntegrity(receipts);
  
  return {
    ...integrity,
    headHash: receipts.length > 0 ? hashReceipt(receipts[receipts.length - 1]) : null
  };
}

export function getReceiptAtIndex(
  receipts: LocalWormReceipt[],
  index: number
): LocalWormReceipt | null {
  if (index < 0 || index >= receipts.length) {
    return null;
  }
  return receipts[index];
}
