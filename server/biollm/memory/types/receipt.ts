export interface LocalWormReceipt {
  receiptId: string;
  contentHash: string;
  constitutionHash: string;
  prevHash: string | null;
  timestamp: number;
  episodeId: string;
  type: 'EPISODE_COMPLETE' | 'VETO' | 'FALLBACK' | 'ERROR';
  metrics?: {
    J1: number;
    J2: number;
    H: number;
    vetoCount: number;
  };
}
