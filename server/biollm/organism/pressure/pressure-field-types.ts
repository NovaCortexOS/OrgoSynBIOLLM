/**
 * L5 PRESSURE FIELD TYPES
 * 
 * Sparse, lazy, directional erosion layer for tributary detection.
 * Implements Montgomery-Dietrich channelization physics:
 *   channelScore = pressure × coherence²
 * 
 * Rivers form from continuous flow. Channels form from coherent flux.
 * Tributaries emerge where convergence exceeds threshold.
 */

import { BabelCoordinate } from '../memory/types';

export interface BabelVector {
  du: number;
  dv: number;
  dw: number;
}

export interface PressureCell {
  pressure: number;
  lastUpdated: number;
  fluxVector: BabelVector;
  fluxMagnitude: number;
  upstreamDirections: Set<string>;
  queryCount: number;
}

export interface PressureCellSnapshot {
  key: string;
  coord: BabelCoordinate;
  pressure: number;
  fluxVector: BabelVector;
  coherence: number;
  convergence: number;
  queryCount: number;
  age: number;
}

export interface TributaryEvidence {
  pressure: number;
  coherence: number;
  convergence: number;
  queryCount: number;
  fluxDirection: BabelVector;
}

export type TributaryStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface TributaryProposal {
  id: string;
  timestamp: number;
  center: BabelCoordinate;
  evidence: TributaryEvidence;
  proposedDepth: number;
  proposedRadius: number;
  status: TributaryStatus;
  tga1Decision?: {
    approvedBy: string;
    timestamp: number;
    anchorText?: string;
  };
  receiptId?: string;
}

export interface PressureFieldConfig {
  cellResolution: number;
  decayLambda: number;
  cellExpiryMs: number;
  tributaryThreshold: number;
  minUpstreamDirections: number;
  minQueryCount: number;
  hotspotCheckInterval: number;
  pruneInterval: number;
}

export interface PressureFieldSnapshot {
  totalCells: number;
  activeCells: number;
  pendingProposals: number;
  hotspots: PressureCellSnapshot[];
  config: PressureFieldConfig;
}

export const DEFAULT_PRESSURE_CONFIG: PressureFieldConfig = {
  cellResolution: 8,
  decayLambda: 0.001,
  cellExpiryMs: 60000,
  tributaryThreshold: 10.0,
  minUpstreamDirections: 2,
  minQueryCount: 5,
  hotspotCheckInterval: 100,
  pruneInterval: 600,
};
