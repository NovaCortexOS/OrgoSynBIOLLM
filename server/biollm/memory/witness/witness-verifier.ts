import type { WitnessEvent } from '../types/witness';

export class WitnessFailureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WitnessFailureError';
  }
}

export function verifyWitnessOrFail(
  receiptId: string,
  witnesses: WitnessEvent[]
): WitnessEvent {
  const found = witnesses.find(w => w.receiptId === receiptId);
  
  if (!found) {
    throw new WitnessFailureError(
      `Witness not found for receipt ${receiptId}. Silence = Failure.`
    );
  }
  
  return found;
}

export function hasWitness(
  receiptId: string,
  witnesses: WitnessEvent[]
): boolean {
  return witnesses.some(w => w.receiptId === receiptId);
}
