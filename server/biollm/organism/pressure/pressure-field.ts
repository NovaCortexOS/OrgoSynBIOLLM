/**
 * L5 SPARSE LAZY PRESSURE FIELD
 * 
 * Tracks query runoff to detect emergent tributaries.
 * Uses Montgomery-Dietrich threshold: pressure × coherence² > threshold
 * 
 * Key features:
 * - Sparse: Only wet cells exist (~1000 vs 262K in dense grid)
 * - Lazy decay: O(1) on access, not O(N) per tick
 * - Directional: Flux vectors track flow direction
 * - Convergent: Upstream tracking detects channel formation
 */

import { BabelCoordinate } from '../memory/types';
import {
  BabelVector,
  PressureCell,
  PressureCellSnapshot,
  PressureFieldConfig,
  PressureFieldSnapshot,
  TributaryEvidence,
  TributaryProposal,
  DEFAULT_PRESSURE_CONFIG,
} from './pressure-field-types';

const TICK_INTERVAL_MS = 100;

/** OOM guard: pressure cell map cap. */
const CELLS_MAX = 10_000;
const CELLS_PRUNE_TO = 7_500;

export class PressureField {
  private cells: Map<string, PressureCell> = new Map();
  private activeSet: Set<string> = new Set();
  private proposals: TributaryProposal[] = [];
  private config: PressureFieldConfig;
  
  private onTributaryProposed?: (proposal: TributaryProposal) => void;

  constructor(config?: Partial<PressureFieldConfig>) {
    this.config = { ...DEFAULT_PRESSURE_CONFIG, ...config };
  }

  setTributaryCallback(cb: (proposal: TributaryProposal) => void): void {
    this.onTributaryProposed = cb;
  }

  private coordToKey(coord: BabelCoordinate): string {
    const cx = Math.floor(coord.u / this.config.cellResolution);
    const cy = Math.floor(coord.v / this.config.cellResolution);
    const cz = Math.floor(coord.w / this.config.cellResolution);
    return `${cx},${cy},${cz}`;
  }

  private keyToCoord(key: string): BabelCoordinate {
    const [cx, cy, cz] = key.split(',').map(Number);
    const half = this.config.cellResolution / 2;
    return {
      u: cx * this.config.cellResolution + half,
      v: cy * this.config.cellResolution + half,
      w: cz * this.config.cellResolution + half,
    };
  }

  /**
   * Touch a cell - applies lazy decay based on elapsed TICKS (not ms)
   * Decay formula: P(t) = P₀ × e^(-λ × elapsedTicks)
   * where λ = decayLambda (per-tick rate)
   */
  private touchCell(key: string): PressureCell {
    const now = Date.now();
    let cell = this.cells.get(key);

    if (!cell) {
      cell = {
        pressure: 0,
        lastUpdated: now,
        fluxVector: { du: 0, dv: 0, dw: 0 },
        fluxMagnitude: 0,
        upstreamDirections: new Set(),
        queryCount: 0,
      };
      this.cells.set(key, cell);
      // OOM guard: evict oldest/weakest cells
      if (this.cells.size > CELLS_MAX) {
        const sorted = [...this.cells.entries()].sort((a, b) => a[1].pressure - b[1].pressure);
        const toRemove = sorted.length - CELLS_PRUNE_TO;
        for (let i = 0; i < toRemove; i++) {
          this.cells.delete(sorted[i][0]);
          this.activeSet.delete(sorted[i][0]);
        }
      }
    } else {
      const elapsedMs = now - cell.lastUpdated;
      if (elapsedMs > 0) {
        // Convert elapsed ms to elapsed ticks (10Hz = 100ms per tick)
        const elapsedTicks = elapsedMs / TICK_INTERVAL_MS;
        
        // Apply decay per elapsed ticks, not per ms
        const decayFactor = Math.exp(-this.config.decayLambda * elapsedTicks);
        cell.pressure *= decayFactor;
        cell.fluxMagnitude *= decayFactor;

        if (cell.pressure < 0.001 && elapsedMs > this.config.cellExpiryMs) {
          this.cells.delete(key);
          this.activeSet.delete(key);
          return this.touchCell(key);
        }
      }
      cell.lastUpdated = now;
    }

    this.activeSet.add(key);
    return cell;
  }

  private discretizeDirection(v: BabelVector): string {
    const sign = (x: number) => (x > 0.1 ? '+' : x < -0.1 ? '-' : '0');
    return `${sign(v.du)}${sign(v.dv)}${sign(v.dw)}`;
  }

  private magnitude(v: BabelVector): number {
    return Math.sqrt(v.du * v.du + v.dv * v.dv + v.dw * v.dw);
  }

  private normalizeVector(v: BabelVector): BabelVector {
    const mag = this.magnitude(v);
    if (mag === 0) return { du: 0, dv: 0, dw: 0 };
    return { du: v.du / mag, dv: v.dv / mag, dw: v.dw / mag };
  }

  private computeDirectionalCoherence(cell: PressureCell): number {
    if (cell.fluxMagnitude === 0) return 0;
    const sumMagnitude = this.magnitude(cell.fluxVector);
    return sumMagnitude / cell.fluxMagnitude;
  }

  recordFlow(
    coord: BabelCoordinate,
    fromCoord: BabelCoordinate | null,
    weight: number = 1.0
  ): void {
    const key = this.coordToKey(coord);
    const cell = this.touchCell(key);

    cell.pressure += weight;
    cell.queryCount++;

    if (fromCoord) {
      const direction: BabelVector = {
        du: coord.u - fromCoord.u,
        dv: coord.v - fromCoord.v,
        dw: coord.w - fromCoord.w,
      };

      cell.fluxVector.du += direction.du;
      cell.fluxVector.dv += direction.dv;
      cell.fluxVector.dw += direction.dw;
      cell.fluxMagnitude += this.magnitude(direction);

      const discreteDir = this.discretizeDirection(direction);
      if (discreteDir !== '000') {
        cell.upstreamDirections.add(discreteDir);
      }
    }

    this.checkTributaryThreshold(key, cell, coord);
  }

  private checkTributaryThreshold(
    key: string,
    cell: PressureCell,
    coord: BabelCoordinate
  ): void {
    const pressure = cell.pressure;
    const coherence = this.computeDirectionalCoherence(cell);
    const convergence = cell.upstreamDirections.size;

    const channelScore = pressure * (coherence ** 2);

    const isChannel =
      channelScore > this.config.tributaryThreshold &&
      convergence >= this.config.minUpstreamDirections &&
      cell.queryCount >= this.config.minQueryCount;

    if (isChannel) {
      const existingProposal = this.proposals.find(
        (p) => p.id === `trib_${key}` && p.status === 'PENDING'
      );
      if (!existingProposal) {
        this.proposeTributary(coord, {
          pressure,
          coherence,
          convergence,
          queryCount: cell.queryCount,
          fluxDirection: this.normalizeVector(cell.fluxVector),
        });
      }
    }
  }

  private proposeTributary(
    coord: BabelCoordinate,
    evidence: TributaryEvidence
  ): void {
    const key = this.coordToKey(coord);
    const proposal: TributaryProposal = {
      id: `trib_${key}`,
      timestamp: Date.now(),
      center: coord,
      evidence,
      proposedDepth: 0.3,
      proposedRadius: 10,
      status: 'PENDING',
    };

    this.proposals.push(proposal);
    console.log(
      `[PressureField] TRIBUTARY PROPOSED at (${coord.u.toFixed(1)}, ${coord.v.toFixed(1)}, ${coord.w.toFixed(1)}) ` +
      `score=${(evidence.pressure * evidence.coherence ** 2).toFixed(2)}`
    );

    if (this.onTributaryProposed) {
      this.onTributaryProposed(proposal);
    }
  }

  /**
   * Scan active cells for tributary thresholds
   * Also applies decay to all active cells to ensure pressure ages even without queries
   */
  scanActiveSetForTributaries(): number {
    let proposed = 0;
    const keysToProcess = [...this.activeSet];
    
    for (const key of keysToProcess) {
      // Touch cell to apply lazy decay (ensures pressure ages per tick)
      const cell = this.touchCell(key);
      if (cell.pressure > 0.001) {
        const coord = this.keyToCoord(key);
        const prevCount = this.proposals.length;
        this.checkTributaryThreshold(key, cell, coord);
        if (this.proposals.length > prevCount) proposed++;
      }
    }
    return proposed;
  }

  pruneExpiredCells(): number {
    const now = Date.now();
    let pruned = 0;

    for (const [key, cell] of this.cells) {
      const elapsed = now - cell.lastUpdated;
      if (elapsed > this.config.cellExpiryMs && cell.pressure < 0.01) {
        this.cells.delete(key);
        this.activeSet.delete(key);
        pruned++;
      }
    }

    return pruned;
  }

  approveProposal(proposalId: string, approvedBy: string, anchorText?: string): TributaryProposal | null {
    const proposal = this.proposals.find((p) => p.id === proposalId);
    if (!proposal || proposal.status !== 'PENDING') return null;

    proposal.status = 'APPROVED';
    proposal.tga1Decision = {
      approvedBy,
      timestamp: Date.now(),
      anchorText,
    };

    console.log(`[PressureField] TRIBUTARY APPROVED: ${proposalId} by ${approvedBy}`);
    return proposal;
  }

  rejectProposal(proposalId: string, rejectedBy: string): TributaryProposal | null {
    const proposal = this.proposals.find((p) => p.id === proposalId);
    if (!proposal || proposal.status !== 'PENDING') return null;

    proposal.status = 'REJECTED';
    proposal.tga1Decision = {
      approvedBy: rejectedBy,
      timestamp: Date.now(),
    };

    console.log(`[PressureField] TRIBUTARY REJECTED: ${proposalId} by ${rejectedBy}`);
    return proposal;
  }

  getPendingProposals(): TributaryProposal[] {
    return this.proposals.filter((p) => p.status === 'PENDING');
  }

  getAllProposals(): TributaryProposal[] {
    return [...this.proposals];
  }

  getSnapshot(): PressureFieldSnapshot {
    const now = Date.now();
    const hotspots: PressureCellSnapshot[] = [];

    for (const [key, cell] of this.cells) {
      const elapsedMs = now - cell.lastUpdated;
      const elapsedTicks = elapsedMs / TICK_INTERVAL_MS;
      const decayFactor = Math.exp(-this.config.decayLambda * elapsedTicks);
      const currentPressure = cell.pressure * decayFactor;

      if (currentPressure > 1.0) {
        hotspots.push({
          key,
          coord: this.keyToCoord(key),
          pressure: currentPressure,
          fluxVector: cell.fluxVector,
          coherence: this.computeDirectionalCoherence(cell),
          convergence: cell.upstreamDirections.size,
          queryCount: cell.queryCount,
          age: elapsedMs,
        });
      }
    }

    hotspots.sort((a, b) => b.pressure - a.pressure);

    return {
      totalCells: this.cells.size,
      activeCells: this.activeSet.size,
      pendingProposals: this.getPendingProposals().length,
      hotspots: hotspots.slice(0, 20),
      config: this.config,
    };
  }

  getCellAt(coord: BabelCoordinate): PressureCellSnapshot | null {
    const key = this.coordToKey(coord);
    const cell = this.cells.get(key);
    if (!cell) return null;

    const now = Date.now();
    const elapsedMs = now - cell.lastUpdated;
    const elapsedTicks = elapsedMs / TICK_INTERVAL_MS;
    const decayFactor = Math.exp(-this.config.decayLambda * elapsedTicks);

    return {
      key,
      coord: this.keyToCoord(key),
      pressure: cell.pressure * decayFactor,
      fluxVector: cell.fluxVector,
      coherence: this.computeDirectionalCoherence(cell),
      convergence: cell.upstreamDirections.size,
      queryCount: cell.queryCount,
      age: elapsedMs,
    };
  }

  isInitialized(): boolean {
    return true;
  }
}

let globalPressureField: PressureField | null = null;

export function getPressureField(): PressureField {
  if (!globalPressureField) {
    globalPressureField = new PressureField();
  }
  return globalPressureField;
}

export function initPressureField(config?: Partial<PressureFieldConfig>): PressureField {
  globalPressureField = new PressureField(config);
  return globalPressureField;
}
