/**
 * Prediction Buffer — 79-Region × 7-Channel Predictive Coding
 *
 * Each region maintains a 7-float EMA prediction (one per gravity channel).
 * Each tick: mu[r][d] = alpha * actual[r][d] + (1-alpha) * mu[r][d]
 *            epsilon[r][d] = actual[r][d] - mu[r][d]
 *
 * Error accessors are normalized to preserve the dynamic range of the
 * existing thalamic gate:
 *   - getRegionErrorEnergy(r): RMS of epsilon across 7 channels (feeds NE)
 *   - getRegionErrorMagnitude(r): mean |epsilon| across 7 channels (feeds STD)
 *
 * Memory: 79×7×2 = 1,106 Float32 values = ~4.4KB
 * Cost: 79×7×3 = 1,659 FLOPs per update (EMA + error + accessor)
 */

const NUM_REGIONS = 79;
const NUM_CHANNELS = 7;
const TOTAL = NUM_REGIONS * NUM_CHANNELS;

const DEFAULT_ALPHA = 0.1;

export class PredictionBuffer {
  /** EMA predictions: mu[r * 7 + d] */
  readonly mu: Float32Array;
  /** Prediction errors: epsilon[r * 7 + d] = actual - mu */
  readonly epsilon: Float32Array;
  /** Per-region EMA smoothing factor (can be tuned per region later) */
  readonly alpha: number;

  private updateCount = 0;

  constructor(alpha: number = DEFAULT_ALPHA) {
    this.mu = new Float32Array(TOTAL);
    this.epsilon = new Float32Array(TOTAL);
    this.alpha = alpha;
  }

  /**
   * Update predictions and compute errors from the current regionInputs.
   * regionInputs layout: regionInputs[r * 7 + d] for region r, channel d.
   */
  update(regionInputs: Float32Array): void {
    const a = this.alpha;
    const oneMinusA = 1.0 - a;

    for (let i = 0; i < TOTAL; i++) {
      const actual = regionInputs[i];
      const predicted = this.mu[i];
      this.epsilon[i] = actual - predicted;
      this.mu[i] = a * actual + oneMinusA * predicted;
    }

    this.updateCount++;
  }

  /**
   * RMS of prediction error across 7 channels for region r.
   * Same magnitude scale as the old scalar |actual - predicted|.
   * Feeds NE (surprise signal).
   */
  getRegionErrorEnergy(r: number): number {
    const base = r * NUM_CHANNELS;
    let sumSq = 0;
    for (let d = 0; d < NUM_CHANNELS; d++) {
      const e = this.epsilon[base + d];
      sumSq += e * e;
    }
    return Math.sqrt(sumSq / NUM_CHANNELS);
  }

  /**
   * Mean absolute prediction error across 7 channels for region r.
   * Same magnitude scale as the old scalar comparison threshold.
   * Feeds STD (habituation signal).
   */
  getRegionErrorMagnitude(r: number): number {
    const base = r * NUM_CHANNELS;
    let sum = 0;
    for (let d = 0; d < NUM_CHANNELS; d++) {
      sum += Math.abs(this.epsilon[base + d]);
    }
    return sum / NUM_CHANNELS;
  }

  /**
   * Diagnostics for telemetry and /api endpoints.
   */
  getStatus(): {
    updateCount: number;
    meanErrorEnergy: number;
    maxErrorEnergy: number;
    maxErrorRegion: number;
    meanPredictionMagnitude: number;
  } {
    let energySum = 0;
    let maxEnergy = 0;
    let maxRegion = 0;
    let muMagSum = 0;

    for (let r = 0; r < NUM_REGIONS; r++) {
      const energy = this.getRegionErrorEnergy(r);
      energySum += energy;
      if (energy > maxEnergy) {
        maxEnergy = energy;
        maxRegion = r;
      }

      const base = r * NUM_CHANNELS;
      for (let d = 0; d < NUM_CHANNELS; d++) {
        muMagSum += Math.abs(this.mu[base + d]);
      }
    }

    return {
      updateCount: this.updateCount,
      meanErrorEnergy: energySum / NUM_REGIONS,
      maxErrorEnergy: maxEnergy,
      maxErrorRegion: maxRegion,
      meanPredictionMagnitude: muMagSum / TOTAL,
    };
  }
}
