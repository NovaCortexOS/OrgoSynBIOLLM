import type { LocalWormReceipt } from './receipt';
import type { BioMemoryEvent } from './events';
import type { WitnessEvent } from './witness';

export interface RepulsiveMass {
  id: string;
  coordinates: number[];
  magnitude: number;
  decayPerStep: number;
  remainingSteps: number;
  episodeId: string;
}

export interface ViolationRecord {
  episodeId: string;
  invariant: string;
  timestamp: number;
  severity: 'WARNING' | 'VIOLATION' | 'CRITICAL';
}

export interface BioMemoryState {
  receipts: LocalWormReceipt[];
  events: BioMemoryEvent[];
  repulsiveMasses: RepulsiveMass[];
  violations: ViolationRecord[];
  witnesses: WitnessEvent[];
  chainHead: string | null;
  updatedAt: number;
}

export function createInitialState(): BioMemoryState {
  return {
    receipts: [],
    events: [],
    repulsiveMasses: [],
    violations: [],
    witnesses: [],
    chainHead: null,
    updatedAt: Date.now()
  };
}
