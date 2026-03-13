import type { LocalWormReceipt } from '../types/receipt';
import type { WitnessEvent } from '../types/witness';
import type { BioMemoryStore } from '../store/memory-store';
import { hashReceipt } from '../store/chain';

export function witnessReceipt(
  receipt: LocalWormReceipt,
  store: BioMemoryStore
): WitnessEvent {
  const witness: WitnessEvent = {
    witnessId: `WIT-${receipt.receiptId}`,
    receiptId: receipt.receiptId,
    receiptHash: hashReceipt(receipt),
    timestamp: Date.now(),
    witnessType: 'LOCAL'
  };
  
  store.appendWitness(witness);
  return witness;
}

export function getWitnessForReceipt(
  witnesses: WitnessEvent[],
  receiptId: string
): WitnessEvent | null {
  const found = witnesses.find(w => w.receiptId === receiptId);
  return found ?? null;
}
