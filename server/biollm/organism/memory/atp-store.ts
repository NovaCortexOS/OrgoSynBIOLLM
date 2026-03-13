/**
 * BIOLLM ATP Metabolic System
 * 
 * ATP is the metabolic currency that gates write operations
 * and charges for retrieval. Regenerates over time.
 * 
 * Also includes decay functions for depth decay (λ):
 * - Basins shallow over time but never disappear
 * - Retrieval cost increases as basin shallows
 */

import * as fs from 'fs';
import * as path from 'path';
import { AtpState, DecayConfig, DEFAULT_DECAY_CONFIG } from './types';

const ATP_STATE_PATH = path.join(process.cwd(), 'data', 'archive', 'atp-state.json');

class AtpStore {
  private balance: number = 1000;
  private maxCapacity: number = 1000;
  private regenerationRate: number = 1; // per second
  private lastRegeneration: number = Date.now();
  private initialized: boolean = false;
  
  constructor() {
    this.loadState();
  }
  
  private loadState(): void {
    try {
      if (fs.existsSync(ATP_STATE_PATH)) {
        const data = JSON.parse(fs.readFileSync(ATP_STATE_PATH, 'utf-8')) as AtpState;
        this.balance = data.balance;
        this.maxCapacity = data.maxCapacity;
        this.regenerationRate = data.regenerationRate;
        this.lastRegeneration = data.lastRegeneration;
        console.log(`[ATP] Loaded state: balance=${this.balance.toFixed(2)}`);
      }
    } catch (err) {
      console.log('[ATP] No saved state, using defaults');
    }
    this.initialized = true;
  }
  
  private saveState(): void {
    try {
      const dir = path.dirname(ATP_STATE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const state: AtpState = {
        balance: this.balance,
        maxCapacity: this.maxCapacity,
        regenerationRate: this.regenerationRate,
        lastRegeneration: this.lastRegeneration,
      };
      fs.writeFileSync(ATP_STATE_PATH, JSON.stringify(state, null, 2));
    } catch (err) {
      console.error('[ATP] Failed to save state:', err);
    }
  }
  
  private regenerate(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRegeneration) / 1000;
    const regen = elapsed * this.regenerationRate;
    this.balance = Math.min(this.balance + regen, this.maxCapacity);
    this.lastRegeneration = now;
  }
  
  getBalance(): number {
    this.regenerate();
    return this.balance;
  }
  
  /**
   * @deprecated For cognitive ATP gating (Socratic deposits, pollination, chromatin),
   * use CSN2 ATP Manager: requestATP() from '../../csn2/atp/manager'.
   * This store is retained for decay calculations only (calculateDecayedDepth, etc.).
   */
  debit(amount: number): boolean {
    this.regenerate();
    if (this.balance < amount) {
      console.warn(`[ATP] Insufficient: need ${amount.toFixed(2)}, have ${this.balance.toFixed(2)}`);
      return false;
    }
    this.balance -= amount;
    console.log(`[ATP] Debited ${amount.toFixed(2)}, balance: ${this.balance.toFixed(2)}`);
    this.saveState();
    return true;
  }
  
  credit(amount: number): void {
    this.regenerate();
    this.balance = Math.min(this.balance + amount, this.maxCapacity);
    console.log(`[ATP] Credited ${amount.toFixed(2)}, balance: ${this.balance.toFixed(2)}`);
    this.saveState();
  }
  
  getState(): AtpState {
    this.regenerate();
    return {
      balance: this.balance,
      maxCapacity: this.maxCapacity,
      regenerationRate: this.regenerationRate,
      lastRegeneration: this.lastRegeneration,
    };
  }
  
  reset(): void {
    this.balance = this.maxCapacity;
    this.lastRegeneration = Date.now();
    this.saveState();
    console.log('[ATP] Reset to max capacity');
  }
}

export const atpStore = new AtpStore();

export function calculateDecayedDepth(
  originalDepth: number,
  lastActivated: number,
  config: DecayConfig = DEFAULT_DECAY_CONFIG
): number {
  const elapsed = Date.now() - lastActivated;
  const decayedDepth = originalDepth * Math.exp(-config.decayLambda * elapsed);
  return Math.max(decayedDepth, config.minDepth);
}

export function getDecayRatio(
  originalDepth: number,
  lastActivated: number,
  config: DecayConfig = DEFAULT_DECAY_CONFIG
): number {
  const currentDepth = calculateDecayedDepth(originalDepth, lastActivated, config);
  return currentDepth / originalDepth;
}

export function decayAdjustedRetrievalCost(
  originalDepth: number,
  currentDepth: number,
  baseCostFactor: number = 0.5
): number {
  const decayPenalty = originalDepth / currentDepth;
  return baseCostFactor * originalDepth * decayPenalty;
}
