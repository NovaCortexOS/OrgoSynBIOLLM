export interface WitnessEvent {
  witnessId: string;
  receiptId: string;
  receiptHash: string;
  timestamp: number;
  witnessType: 'LOCAL' | 'SX1';
}
