/**
 * L5 NEURAL FATIGUE TRACKER - Phase 2 Long-Term Depression (LTD)
 * 
 * Implements neural fatigue to prevent semantic monopoly by reducing
 * the effective mass of frequently-hit towers/basins.
 * 
 * FORMULA: M_eff = M_base / (1 + τ × recentHits)
 * 
 * Physics Interpretation:
 * - Repeated activation of the same basin causes "fatigue"
 * - Fatigued basins have reduced gravitational pull
 * - This allows other basins to "catch" queries that would otherwise collapse
 * - Fatigue decays over time, allowing recovery
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 */

// L5 CONSTANTS
const TAU = 0.15;              // Fatigue time constant
const DECAY_LAMBDA = 0.9;      // Per-tick fatigue recovery (exponential)
const M_MIN = 0.1;             // Minimum effective mass floor
const M_CAP = 100.0;           // Maximum base mass

export interface FatigueState {
  id: string;
  recentHits: number;
  lastHitTick: number;
  totalLifetimeHits: number;
}

export interface FatigueReport {
  id: string;
  recentHits: number;
  baseMass: number;
  effectiveMass: number;
  fatigueRatio: number;  // M_eff / M_base
}

class FatigueTracker {
  private fatigueMap: Map<string, FatigueState> = new Map();
  private currentTick: number = 0;
  
  // Configurable constants
  private readonly tau: number;
  private readonly decayLambda: number;
  private readonly mMin: number;
  private readonly mCap: number;
  
  constructor(config?: {
    tau?: number;
    decayLambda?: number;
    mMin?: number;
    mCap?: number;
  }) {
    this.tau = config?.tau ?? TAU;
    this.decayLambda = config?.decayLambda ?? DECAY_LAMBDA;
    this.mMin = config?.mMin ?? M_MIN;
    this.mCap = config?.mCap ?? M_CAP;
  }
  
  /**
   * Record a hit to a tower/basin
   * Increases fatigue for that entity
   */
  recordHit(id: string): void {
    const existing = this.fatigueMap.get(id);
    
    if (existing) {
      existing.recentHits += 1;
      existing.lastHitTick = this.currentTick;
      existing.totalLifetimeHits += 1;
    } else {
      this.fatigueMap.set(id, {
        id,
        recentHits: 1,
        lastHitTick: this.currentTick,
        totalLifetimeHits: 1,
      });
    }
  }
  
  /**
   * Get the effective mass after fatigue is applied
   * 
   * FORMULA: M_eff = M_base / (1 + τ × recentHits)
   * 
   * @param id - Tower or basin ID
   * @param baseMass - Original mass before fatigue
   * @returns Effective mass (bounded by M_MIN and M_CAP)
   */
  getEffectiveMass(id: string, baseMass: number): number {
    const state = this.fatigueMap.get(id);
    const recentHits = state?.recentHits ?? 0;
    
    // Cap base mass
    const cappedBase = Math.min(baseMass, this.mCap);
    
    // Apply fatigue formula
    const denominator = 1 + this.tau * recentHits;
    const fatigued = cappedBase / denominator;
    
    // Ensure minimum floor
    return Math.max(this.mMin, fatigued);
  }
  
  /**
   * Get the fatigue factor (0-1) where 0 = no fatigue, 1 = max fatigue
   */
  getFatigueFactor(id: string): number {
    const state = this.fatigueMap.get(id);
    const recentHits = state?.recentHits ?? 0;
    
    // Fatigue factor: 1 - (1 / (1 + τ × recentHits))
    // At 0 hits: 0 fatigue
    // As hits → ∞: fatigue → 1
    return 1 - (1 / (1 + this.tau * recentHits));
  }
  
  /**
   * Get detailed fatigue report for a specific entity
   */
  getFatigueReport(id: string, baseMass: number): FatigueReport {
    const state = this.fatigueMap.get(id);
    const recentHits = state?.recentHits ?? 0;
    const effectiveMass = this.getEffectiveMass(id, baseMass);
    const cappedBase = Math.min(baseMass, this.mCap);
    
    return {
      id,
      recentHits,
      baseMass: cappedBase,
      effectiveMass,
      fatigueRatio: cappedBase > 0 ? effectiveMass / cappedBase : 1,
    };
  }
  
  /**
   * Get the current recentHits count for an entity
   */
  getRecentHits(id: string): number {
    return this.fatigueMap.get(id)?.recentHits ?? 0;
  }
  
  /**
   * Decay all fatigue values
   * Should be called once per tick in the main loop
   * 
   * FORMULA: recentHits = recentHits × DECAY_LAMBDA
   */
  decayAll(): number {
    let decayedCount = 0;
    const toDelete: string[] = [];
    
    for (const [id, state] of this.fatigueMap) {
      const oldHits = state.recentHits;
      state.recentHits *= this.decayLambda;
      
      // If effectively zero, mark for cleanup
      if (state.recentHits < 0.01) {
        state.recentHits = 0;
        
        // Remove entries that have been at zero for 100+ ticks
        const ticksSinceHit = this.currentTick - state.lastHitTick;
        if (ticksSinceHit > 100) {
          toDelete.push(id);
        }
      }
      
      if (oldHits > 0.01) {
        decayedCount++;
      }
    }
    
    // Cleanup old entries
    for (const id of toDelete) {
      this.fatigueMap.delete(id);
    }
    
    this.currentTick++;
    return decayedCount;
  }
  
  /**
   * Continuous decay (called by heartbeat, slower than query decay)
   * Uses a custom decay factor instead of the class-configured one
   * 
   * @param decayFactor - Decay multiplier (e.g., 0.995 for slow continuous decay)
   */
  decayAllContinuous(decayFactor: number): number {
    let decayedCount = 0;
    const toDelete: string[] = [];
    
    for (const [id, state] of this.fatigueMap) {
      const oldHits = state.recentHits;
      state.recentHits *= decayFactor;
      
      // If effectively zero, mark for cleanup
      if (state.recentHits < 0.001) {
        state.recentHits = 0;
        
        // Remove entries that have been at zero for 1000+ ticks (longer than query decay)
        const ticksSinceHit = this.currentTick - state.lastHitTick;
        if (ticksSinceHit > 1000) {
          toDelete.push(id);
        }
      }
      
      if (oldHits > 0.001) {
        decayedCount++;
      }
    }
    
    // Cleanup old entries
    for (const id of toDelete) {
      this.fatigueMap.delete(id);
    }
    
    // Note: Does NOT increment tick - heartbeat manages tick separately
    return decayedCount;
  }
  
  /**
   * Advance tick counter (for tick synchronization)
   */
  tick(): void {
    this.currentTick++;
  }
  
  /**
   * Get all "hot" entities (those with significant fatigue)
   */
  getHotEntities(threshold = 0.5): FatigueState[] {
    return Array.from(this.fatigueMap.values())
      .filter(s => s.recentHits >= threshold)
      .sort((a, b) => b.recentHits - a.recentHits);
  }
  
  /**
   * Get top N most fatigued entities
   */
  getTopFatigued(n = 10): Array<{ id: string; recentHits: number; fatigueFactor: number }> {
    return Array.from(this.fatigueMap.values())
      .sort((a, b) => b.recentHits - a.recentHits)
      .slice(0, n)
      .map(s => ({
        id: s.id,
        recentHits: s.recentHits,
        fatigueFactor: this.getFatigueFactor(s.id),
      }));
  }
  
  /**
   * Get statistics about the fatigue system
   */
  getStats(): {
    trackedEntities: number;
    totalRecentHits: number;
    avgFatigue: number;
    mostFatigued: string | null;
    currentTick: number;
  } {
    const entities = Array.from(this.fatigueMap.values());
    const totalHits = entities.reduce((sum, s) => sum + s.recentHits, 0);
    
    let mostFatigued: string | null = null;
    let maxHits = 0;
    for (const s of entities) {
      if (s.recentHits > maxHits) {
        maxHits = s.recentHits;
        mostFatigued = s.id;
      }
    }
    
    return {
      trackedEntities: entities.length,
      totalRecentHits: totalHits,
      avgFatigue: entities.length > 0 ? totalHits / entities.length : 0,
      mostFatigued,
      currentTick: this.currentTick,
    };
  }
  
  /**
   * Reset fatigue for a specific entity
   * Use for singularity breaks
   */
  resetFatigue(id: string): void {
    const state = this.fatigueMap.get(id);
    if (state) {
      state.recentHits = 0;
    }
  }
  
  /**
   * Clear all fatigue (for testing/reset)
   */
  clear(): void {
    this.fatigueMap.clear();
    this.currentTick = 0;
  }
  
  /**
   * Export state for persistence
   */
  export(): { states: FatigueState[]; tick: number } {
    return {
      states: Array.from(this.fatigueMap.values()),
      tick: this.currentTick,
    };
  }
  
  /**
   * Import state from persistence
   */
  import(data: { states: FatigueState[]; tick: number }): void {
    this.fatigueMap.clear();
    for (const state of data.states) {
      this.fatigueMap.set(state.id, state);
    }
    this.currentTick = data.tick;
  }
}

// Global singleton
let globalFatigueTracker: FatigueTracker | null = null;

export function getFatigueTracker(): FatigueTracker {
  if (!globalFatigueTracker) {
    globalFatigueTracker = new FatigueTracker();
  }
  return globalFatigueTracker;
}

export function createFatigueTracker(config?: {
  tau?: number;
  decayLambda?: number;
  mMin?: number;
  mCap?: number;
}): FatigueTracker {
  return new FatigueTracker(config);
}

export { FatigueTracker };
