/**
 * EXPERIENCE REGISTRY — Adam's Geometric Memory
 * 
 * Experience is the accumulated Berry phase from prior trajectories.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D, GlobalTick } from '../spatial-types';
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
import type { WavefunctionSnapshot } from './semantic-wavefunction';

export interface ExperienceRegistryConfig {
  readonly maxHistoryLength: number;
  readonly minSignificantPhase: number;
  readonly precessionRate: number;
  readonly phaseDecayRate: number;
  readonly trackDetailedHistory: boolean;
  readonly circadianEnabled: boolean;
  readonly circadianAmplitude: number;
}

export const DEFAULT_EXPERIENCE_CONFIG: ExperienceRegistryConfig = {
  maxHistoryLength: 1000,
  minSignificantPhase: 0.001,
  precessionRate: 0.1,
  phaseDecayRate: 0.0001,
  trackDetailedHistory: true,
  circadianEnabled: true,
  circadianAmplitude: 0.1,
} as const;

export interface ExperienceStatistics {
  stepCount: number;
  historyLength: number;
  uniqueEntities: number;
  totalAccumulatedPhase: number;
  totalWeight: number;
  maxWeight: number;
  avgPhaseDelta: number;
}

export interface ExperienceRegistryState {
  spinMemory: Record<string, SpinState>;
  history: ExperienceEvent[];
  totalAccumulatedPhase: number;
  stepCount: number;
}

export class ExperienceRegistry {
  private readonly config: ExperienceRegistryConfig;
  private readonly spinMemory: Map<string, SpinState> = new Map();
  private readonly history: ExperienceEvent[] = [];
  private totalAccumulatedPhase: number = 0;
  private stepCount: number = 0;
  
  constructor(config: Partial<ExperienceRegistryConfig> = {}) {
    this.config = { ...DEFAULT_EXPERIENCE_CONFIG, ...config };
  }
  
  applyStep(
    wf: WavefunctionSnapshot,
    curvature: BerryCurvature,
    oam: OrbitalAngularMomentum,
    from: ManifoldCoordinate,
    to: ManifoldCoordinate,
    tick: GlobalTick
  ): ExperienceEvent {
    this.stepCount++;
    
    const displacement: Vector3D = {
      x: to.u - from.u,
      y: to.v - from.v,
      z: to.w - from.w,
    };
    
    let berryPhaseDelta = createPhase(
      curvature.omega.x * displacement.x +
      curvature.omega.y * displacement.y +
      curvature.omega.z * displacement.z
    );
    
    if (this.config.circadianEnabled) {
      const circadianOffset = this.computeCircadianPhase();
      berryPhaseDelta = createPhase(berryPhaseDelta + circadianOffset * this.config.circadianAmplitude);
    }
    
    this.totalAccumulatedPhase += berryPhaseDelta;
    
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
    
    const weight = Math.abs(berryPhaseDelta) * curvature.magnitude * (1 + oam.magnitude);
    
    const event: ExperienceEvent = {
      tick,
      position: to,
      berryPhaseDelta,
      curvature,
      oam,
      spinUpdates,
      weight,
    };
    
    this.history.push(event);
    while (this.history.length > this.config.maxHistoryLength) {
      this.history.shift();
    }
    
    if (this.config.phaseDecayRate > 0) {
      this.applyPhaseDecay();
    }
    
    return event;
  }
  
  getSpin(id: string): SpinState | undefined {
    return this.spinMemory.get(id);
  }
  
  getSpinMemory(): Map<string, SpinState> {
    return this.spinMemory;
  }
  
  getHistory(): readonly ExperienceEvent[] {
    return this.history;
  }
  
  getRecentHistory(n: number): readonly ExperienceEvent[] {
    return this.history.slice(-n);
  }
  
  getTotalAccumulatedPhase(): number {
    return this.totalAccumulatedPhase;
  }
  
  getStepCount(): number {
    return this.stepCount;
  }
  
  private computeCircadianPhase(): number {
    const now = new Date();
    const hours = now.getHours() + now.getMinutes() / 60;
    const phase = (hours / 24) * 2 * Math.PI;
    return Math.sin(phase);
  }
  
  getCircadianPhase(): number {
    return this.computeCircadianPhase();
  }
  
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
  
  hasEncountered(id: string): boolean {
    return this.spinMemory.has(id);
  }
  
  getSignificantEntities(threshold: number = Math.PI / 4): string[] {
    const significant: string[] = [];
    
    for (const [id, spin] of this.spinMemory) {
      if (Math.abs(spin.phase) >= threshold) {
        significant.push(id);
      }
    }
    
    return significant;
  }
  
  getEntitiesByKondoPhase(phase: KondoPhase): string[] {
    const matches: string[] = [];
    
    for (const [id, spin] of this.spinMemory) {
      if (determineKondoPhase(spin.magnitude) === phase) {
        matches.push(id);
      }
    }
    
    return matches;
  }
  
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
  
  clear(): void {
    this.spinMemory.clear();
    this.history.length = 0;
    this.totalAccumulatedPhase = 0;
    this.stepCount = 0;
  }
  
  clearHistory(): void {
    this.history.length = 0;
  }
  
  forgetEntity(id: string): boolean {
    return this.spinMemory.delete(id);
  }
  
  toJSON(): ExperienceRegistryState {
    return {
      spinMemory: Object.fromEntries(this.spinMemory),
      history: this.history,
      totalAccumulatedPhase: this.totalAccumulatedPhase,
      stepCount: this.stepCount,
    };
  }
  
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
  
  private evolveSpin(
    spin: SpinState,
    curvature: BerryCurvature,
    phaseDelta: Phase
  ): SpinState {
    const newPhase = createPhase(spin.phase + phaseDelta);
    const precessionAngle = this.config.precessionRate * curvature.magnitude;
    const precessedSpin = precessSpin(spin, curvature.omega, precessionAngle);
    
    return createSpinState(
      spin.magnitude,
      newPhase,
      precessedSpin.polarization
    );
  }
  
  private applyPhaseDecay(): void {
    for (const [id, spin] of this.spinMemory) {
      const decayedPhase = createPhase(spin.phase * (1 - this.config.phaseDecayRate));
      this.spinMemory.set(id, { ...spin, phase: decayedPhase });
    }
  }
  
  private spinSimilarity(a: SpinState, b: SpinState): number {
    const magDiff = Math.abs(a.magnitude - b.magnitude);
    const phaseDiff = Math.abs(a.phase - b.phase);
    const polDot = 
      a.polarization.x * b.polarization.x +
      a.polarization.y * b.polarization.y +
      a.polarization.z * b.polarization.z;
    
    return Math.exp(-magDiff) * Math.exp(-phaseDiff / Math.PI) * ((polDot + 1) / 2);
  }
}

export function createExperienceRegistry(
  config?: Partial<ExperienceRegistryConfig>
): ExperienceRegistry {
  return new ExperienceRegistry(config);
}
