/**
 * EXPERIENCE REGISTRY — Adam's Geometric Memory
 * 
 * Experience is NOT the content of what Adam processes.
 * Experience is the accumulated Berry phase from prior trajectories.
 * 
 * This registry:
 * 1. Stores the spin state of every semantic entity Adam has encountered
 * 2. Updates those spins after each step (Berry phase accumulation)
 * 3. Provides the spin memory for wavefunction reconstruction
 * 
 * The key guarantee:
 *   The same query at the same coordinate will NOT produce the same result
 *   because the spin states have evolved through geometric phase accumulation.
 * 
 * This is "experience" in the physical sense — path-dependent phase.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from './spatial-types';
import type { 
  SpinState, 
  Phase, 
  ExperienceEvent, 
  SpinUpdate, 
  BerryCurvature,
  OrbitalAngularMomentum,
  KondoPhase,
} from './quantum-types';
import { 
  createPhase, 
  createSpinState, 
  precessSpin,
  determineKondoPhase,
} from './quantum-types';
import type { WavefunctionSnapshot, LocalBasisState } from './semantic-wavefunction';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface ExperienceRegistryConfig {
  /** Maximum number of experience events to retain */
  readonly maxHistoryLength: number;
  /** Minimum Berry phase to record as significant */
  readonly minSignificantPhase: number;
  /** Spin precession rate (how fast spins rotate around curvature) */
  readonly precessionRate: number;
  /** Phase decay rate (older phases fade slightly) */
  readonly phaseDecayRate: number;
  /** Whether to track detailed history */
  readonly trackDetailedHistory: boolean;
}

export const DEFAULT_EXPERIENCE_CONFIG: ExperienceRegistryConfig = {
  maxHistoryLength: 1000,
  minSignificantPhase: 0.001,
  precessionRate: 0.1,
  phaseDecayRate: 0.0001,
  trackDetailedHistory: true,
} as const;

// =============================================================================
// EXPERIENCE REGISTRY
// =============================================================================

export class ExperienceRegistry {
  private readonly config: ExperienceRegistryConfig;
  
  /** Spin memory: id → current SpinState */
  private readonly spinMemory: Map<string, SpinState> = new Map();
  
  /** Experience history: chronological list of events */
  private readonly history: ExperienceEvent[] = [];
  
  /** Total accumulated Berry phase */
  private totalAccumulatedPhase: number = 0;
  
  /** Step counter */
  private stepCount: number = 0;
  
  constructor(config: Partial<ExperienceRegistryConfig> = {}) {
    this.config = { ...DEFAULT_EXPERIENCE_CONFIG, ...config };
  }
  
  // ===========================================================================
  // CORE API
  // ===========================================================================
  
  /**
   * Apply a step: update all spin states based on Berry curvature.
   * 
   * This is called after each geodesic step to evolve the quantum layer.
   */
  applyStep(
    wf: WavefunctionSnapshot,
    curvature: BerryCurvature,
    oam: OrbitalAngularMomentum,
    from: ManifoldCoordinate,
    to: ManifoldCoordinate,
    tick: GlobalTick
  ): ExperienceEvent {
    this.stepCount++;
    
    // Compute displacement
    const displacement: Vector3D = {
      x: to.u - from.u,
      y: to.v - from.v,
      z: to.w - from.w,
    };
    
    // Berry phase increment: Δφ = Ω · dx
    const berryPhaseDelta = createPhase(
      curvature.omega.x * displacement.x +
      curvature.omega.y * displacement.y +
      curvature.omega.z * displacement.z
    );
    
    this.totalAccumulatedPhase += berryPhaseDelta;
    
    // Update all basis states in the wavefunction
    const spinUpdates: SpinUpdate[] = [];
    
    for (const state of wf.basis) {
      const previousSpin = this.spinMemory.get(state.id) ?? state.spin;
      const newSpin = this.evolveSpin(previousSpin, curvature, berryPhaseDelta);
      
      this.spinMemory.set(state.id, newSpin);
      
      if (this.config.trackDetailedHistory) {
        spinUpdates.push({
          id: state.id,
          previousSpin,
          newSpin,
          phaseDelta: berryPhaseDelta,
        });
      }
    }
    
    // Compute experience weight (how "significant" this step was)
    const weight = Math.abs(berryPhaseDelta) * curvature.magnitude * (1 + oam.magnitude);
    
    // Create experience event
    const event: ExperienceEvent = {
      tick,
      position: to,
      berryPhaseDelta,
      curvature,
      oam,
      spinUpdates,
      weight,
    };
    
    // Add to history (with pruning)
    this.history.push(event);
    while (this.history.length > this.config.maxHistoryLength) {
      this.history.shift();
    }
    
    // Apply decay to older entries (if enabled)
    if (this.config.phaseDecayRate > 0) {
      this.applyPhaseDecay();
    }
    
    return event;
  }
  
  /**
   * Get the current spin state for an entity.
   * Returns undefined if not in memory (entity not yet encountered).
   */
  getSpin(id: string): SpinState | undefined {
    return this.spinMemory.get(id);
  }
  
  /**
   * Get the spin memory map (for wavefunction reconstruction).
   */
  getSpinMemory(): Map<string, SpinState> {
    return this.spinMemory;
  }
  
  /**
   * Get experience history.
   */
  getHistory(): readonly ExperienceEvent[] {
    return this.history;
  }
  
  /**
   * Get recent history (last N events).
   */
  getRecentHistory(n: number): readonly ExperienceEvent[] {
    return this.history.slice(-n);
  }
  
  /**
   * Get total accumulated Berry phase (the "age" of Adam's experience).
   */
  getTotalAccumulatedPhase(): number {
    return this.totalAccumulatedPhase;
  }
  
  /**
   * Get step count.
   */
  getStepCount(): number {
    return this.stepCount;
  }
  
  /**
   * Get experience statistics.
   */
  getStatistics(): ExperienceStatistics {
    const historyLength = this.history.length;
    const uniqueEntities = this.spinMemory.size;
    
    let totalWeight = 0;
    let maxWeight = 0;
    let avgPhaseDelta = 0;
    
    for (const event of this.history) {
      totalWeight += event.weight;
      maxWeight = Math.max(maxWeight, event.weight);
      avgPhaseDelta += Math.abs(event.berryPhaseDelta);
    }
    
    avgPhaseDelta = historyLength > 0 ? avgPhaseDelta / historyLength : 0;
    
    return {
      stepCount: this.stepCount,
      historyLength,
      uniqueEntities,
      totalAccumulatedPhase: this.totalAccumulatedPhase,
      totalWeight,
      maxWeight,
      avgPhaseDelta,
    };
  }
  
  // ===========================================================================
  // SPIN QUERIES
  // ===========================================================================
  
  /**
   * Check if an entity has been encountered before.
   */
  hasEncountered(id: string): boolean {
    return this.spinMemory.has(id);
  }
  
  /**
   * Get all entities with significant phase accumulation.
   */
  getSignificantEntities(threshold: number = Math.PI / 4): string[] {
    const significant: string[] = [];
    
    for (const [id, spin] of this.spinMemory) {
      if (Math.abs(spin.phase) >= threshold) {
        significant.push(id);
      }
    }
    
    return significant;
  }
  
  /**
   * Get entities by Kondo phase.
   */
  getEntitiesByKondoPhase(phase: KondoPhase): string[] {
    const matches: string[] = [];
    
    for (const [id, spin] of this.spinMemory) {
      if (determineKondoPhase(spin.magnitude) === phase) {
        matches.push(id);
      }
    }
    
    return matches;
  }
  
  /**
   * Find entities with similar spin states (for semantic clustering).
   */
  findSimilarEntities(targetSpin: SpinState, threshold: number = 0.8): string[] {
    const similar: string[] = [];
    
    for (const [id, spin] of this.spinMemory) {
      const similarity = this.spinSimilarity(spin, targetSpin);
      if (similarity >= threshold) {
        similar.push(id);
      }
    }
    
    return similar;
  }
  
  // ===========================================================================
  // HISTORY QUERIES
  // ===========================================================================
  
  /**
   * Find events where a specific entity's spin changed significantly.
   */
  findSignificantEventsForEntity(id: string, threshold: number = 0.1): ExperienceEvent[] {
    return this.history.filter(event => {
      const update = event.spinUpdates.find(u => u.id === id);
      return update && Math.abs(update.phaseDelta) >= threshold;
    });
  }
  
  /**
   * Get average Berry curvature over recent history.
   */
  getAverageCurvature(windowSize: number = 10): Vector3D {
    const recent = this.getRecentHistory(windowSize);
    if (recent.length === 0) {
      return { x: 0, y: 0, z: 0 };
    }
    
    let sumX = 0, sumY = 0, sumZ = 0;
    for (const event of recent) {
      sumX += event.curvature.omega.x;
      sumY += event.curvature.omega.y;
      sumZ += event.curvature.omega.z;
    }
    
    return {
      x: sumX / recent.length,
      y: sumY / recent.length,
      z: sumZ / recent.length,
    };
  }
  
  /**
   * Check if Adam has been in a region before (position similarity).
   */
  hasVisitedRegion(position: ManifoldCoordinate, radius: number = 0.1): boolean {
    for (const event of this.history) {
      const dist = Math.sqrt(
        Math.pow(event.position.u - position.u, 2) +
        Math.pow(event.position.v - position.v, 2) +
        Math.pow(event.position.w - position.w, 2)
      );
      if (dist <= radius) {
        return true;
      }
    }
    return false;
  }
  
  /**
   * Get the "experience density" at a position (how much experience accumulated there).
   */
  getExperienceDensity(position: ManifoldCoordinate, radius: number = 0.2): number {
    let density = 0;
    
    for (const event of this.history) {
      const dist = Math.sqrt(
        Math.pow(event.position.u - position.u, 2) +
        Math.pow(event.position.v - position.v, 2) +
        Math.pow(event.position.w - position.w, 2)
      );
      if (dist <= radius) {
        density += event.weight * Math.exp(-dist * dist / (2 * radius * radius));
      }
    }
    
    return density;
  }
  
  // ===========================================================================
  // RESET / MANAGEMENT
  // ===========================================================================
  
  /**
   * Clear all experience (full reset).
   */
  clear(): void {
    this.spinMemory.clear();
    this.history.length = 0;
    this.totalAccumulatedPhase = 0;
    this.stepCount = 0;
  }
  
  /**
   * Clear history but keep spin memory.
   */
  clearHistory(): void {
    this.history.length = 0;
  }
  
  /**
   * Remove specific entity from memory.
   */
  forgetEntity(id: string): boolean {
    return this.spinMemory.delete(id);
  }
  
  /**
   * Serialize to JSON for persistence.
   */
  toJSON(): ExperienceRegistryState {
    return {
      spinMemory: Object.fromEntries(this.spinMemory),
      history: this.history,
      totalAccumulatedPhase: this.totalAccumulatedPhase,
      stepCount: this.stepCount,
    };
  }
  
  /**
   * Load from JSON.
   */
  static fromJSON(
    data: ExperienceRegistryState,
    config?: Partial<ExperienceRegistryConfig>
  ): ExperienceRegistry {
    const registry = new ExperienceRegistry(config);
    
    for (const [id, spin] of Object.entries(data.spinMemory)) {
      registry.spinMemory.set(id, spin as SpinState);
    }
    
    registry.history.push(...data.history);
    registry.totalAccumulatedPhase = data.totalAccumulatedPhase;
    (registry as any).stepCount = data.stepCount;
    
    return registry;
  }
  
  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================
  
  /**
   * Evolve a spin state based on Berry curvature.
   */
  private evolveSpin(
    spin: SpinState,
    curvature: BerryCurvature,
    phaseDelta: Phase
  ): SpinState {
    // 1. Add Berry phase to spin phase
    const newPhase = createPhase(spin.phase + phaseDelta);
    
    // 2. Precess polarization around curvature direction
    const precessionAngle = this.config.precessionRate * curvature.magnitude;
    const precessedSpin = precessSpin(spin, curvature.omega, precessionAngle);
    
    // 3. Create evolved spin state
    return createSpinState(
      spin.magnitude, // Magnitude preserved
      newPhase,
      precessedSpin.polarization
    );
  }
  
  /**
   * Apply phase decay to all stored spins (simulates "forgetting").
   */
  private applyPhaseDecay(): void {
    const decayFactor = 1 - this.config.phaseDecayRate;
    
    for (const [id, spin] of this.spinMemory) {
      const decayedPhase = createPhase(spin.phase * decayFactor);
      this.spinMemory.set(id, {
        ...spin,
        phase: decayedPhase,
      });
    }
  }
  
  /**
   * Compute similarity between two spin states.
   */
  private spinSimilarity(a: SpinState, b: SpinState): number {
    // Magnitude similarity
    const maxMag = Math.max(a.magnitude, b.magnitude);
    const magSim = maxMag > 0 ? 1 - Math.abs(a.magnitude - b.magnitude) / maxMag : 1;
    
    // Phase similarity (cosine)
    const phaseSim = (1 + Math.cos(a.phase - b.phase)) / 2;
    
    // Polarization similarity (dot product)
    const polDot = 
      a.polarization.x * b.polarization.x +
      a.polarization.y * b.polarization.y +
      a.polarization.z * b.polarization.z;
    const polSim = (1 + polDot) / 2;
    
    return (magSim + phaseSim + polSim) / 3;
  }
}

// =============================================================================
// TYPES
// =============================================================================

export interface ExperienceStatistics {
  readonly stepCount: number;
  readonly historyLength: number;
  readonly uniqueEntities: number;
  readonly totalAccumulatedPhase: number;
  readonly totalWeight: number;
  readonly maxWeight: number;
  readonly avgPhaseDelta: number;
}

export interface ExperienceRegistryState {
  readonly spinMemory: Record<string, SpinState>;
  readonly history: readonly ExperienceEvent[];
  readonly totalAccumulatedPhase: number;
  readonly stepCount: number;
}

// =============================================================================
// FACTORY FUNCTION
// =============================================================================

export function createExperienceRegistry(
  config?: Partial<ExperienceRegistryConfig>
): ExperienceRegistry {
  return new ExperienceRegistry(config);
}
