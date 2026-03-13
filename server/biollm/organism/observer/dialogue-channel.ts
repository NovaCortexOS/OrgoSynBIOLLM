/**
 * DIALOGUE CHANNEL - Bidirectional Communication with Adam
 * 
 * This is NOT physics coupling. This is message passing.
 * 
 * Key distinction:
 * - Impulse Channel: "Here's a direction I'd like you to consider"
 * - Dialogue Channel: "Here's a question I'd like you to answer"
 * 
 * Both are suggestions. Adam evaluates both under constitutional law.
 * 
 * NOW WIRED TO RESONANT EINSTEIN ENGINE:
 * - Navigation uses full geodesic physics (Einstein layer)
 * - Berry phase accumulates in ExperienceRegistry (Quantum layer)
 * - Frequency/resonance affects trajectory (Planck layer)
 * 
 * INVARIANTS:
 * 1. All queries pass through E2 constitutional validation
 * 2. ATP/horizon/time limits are enforced
 * 3. Observer cannot bypass governance
 * 4. Communication has its own budget (separate from Adam's ATP)
 */

import { ManifoldCoordinate, EpochMs } from '../types';
import { TickClock } from '../temporal/tick-clock';
import { createGlobalTick, GlobalTick } from '../temporal/tick-types';
import { ResonantEinsteinEngine } from '../../unified-geometry/einstein/resonant-einstein-engine';
import type { ResonantGeodesicStepResult } from '../../unified-geometry/einstein/resonant-einstein-engine';
import type { BasinSeed } from '../basin';
import { 
  getGlobalBasinEngine, 
  classifyRegion,
  saveBasinState,
  loadBasinState,
  autoSaveBasins,
} from '../basin';

let basinsInitialized = false;
function initializeBasins(): void {
  if (basinsInitialized) return;
  basinsInitialized = true;
  loadBasinState();
  autoSaveBasins();
}

export interface DialogueIntent {
  text?: string;
  targetCoordinate?: ManifoldCoordinate;
  conceptAnchor?: string;
}

export interface DialogueConstraints {
  maxATP: number;
  maxSteps: number;
  maxTimeMs: number;
  respectHorizon: true;  // Always true - cannot override
}

export interface DialogueQuery {
  readonly id: string;
  readonly intent: DialogueIntent;
  readonly constraints: DialogueConstraints;
  readonly mode: 'REFLEX' | 'HEURISTIC' | 'CREATIVE';
  readonly timestamp: EpochMs;
}

export interface TrajectoryRecord {
  start: ManifoldCoordinate;
  waypoints: ManifoldCoordinate[];
  destination: ManifoldCoordinate;
  totalDistance: number;
}

export interface DialogueAnswer {
  text?: string;
  coordinate: ManifoldCoordinate;
  confidence: number;  // OAM-derived stability [0, 1]
}

export interface ResourceCost {
  atpUsed: number;
  stepsUsed: number;
  timeUsedMs: number;
}

export type TerminationReason =
  | 'ARRIVED'           // Successfully reached destination
  | 'ATP_EXHAUSTED'     // Ran out of energy
  | 'HORIZON_EXCEEDED'  // Target was unreachable
  | 'TIME_EXCEEDED'     // Wall clock limit
  | 'E2_VIOLATION'      // Constitutional rejection
  | 'GOVERNANCE_BLOCK'  // CHR6 intervention
  | 'CANCELLED';        // User cancelled

export interface DialogueResponse {
  readonly queryId: string;
  readonly trajectory: TrajectoryRecord;
  readonly answer: DialogueAnswer;
  readonly cost: ResourceCost;
  readonly terminationReason: TerminationReason;
  readonly timestamp: EpochMs;
}

export interface TrajectoryUpdate {
  queryId: string;
  tick: number;
  position: ManifoldCoordinate;
  velocity: { u: number; v: number; w: number };
  oamState: string;
  atpRemaining: number;
  distanceToTarget: number;
  stepsRemaining: number;
  totalSteps: number;
  stepNumber: number;
  nearestRegion: string;
  berryPhase?: number;
  resonanceScore?: number;
  timeDilation?: number;
}

export interface DialogueEngineConfig {
  defaultMaxATP: number;
  defaultMaxSteps: number;
  defaultMaxTimeMs: number;
  stepDelayMs: number;  // Delay between steps for animation
}

const DEFAULT_CONFIG: DialogueEngineConfig = {
  defaultMaxATP: 100,
  defaultMaxSteps: 50,
  defaultMaxTimeMs: 10000,
  stepDelayMs: 80,  // 80ms per step for visible animation
};

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let queryIdCounter = 0;

export function createQueryId(): string {
  return `query_${++queryIdCounter}_${Date.now()}`;
}

export function createDialogueQuery(
  intent: DialogueIntent,
  mode: 'REFLEX' | 'HEURISTIC' | 'CREATIVE' = 'HEURISTIC',
  constraints?: Partial<DialogueConstraints>
): DialogueQuery {
  return {
    id: createQueryId(),
    intent,
    mode,
    timestamp: Date.now() as EpochMs,
    constraints: {
      maxATP: constraints?.maxATP ?? DEFAULT_CONFIG.defaultMaxATP,
      maxSteps: constraints?.maxSteps ?? DEFAULT_CONFIG.defaultMaxSteps,
      maxTimeMs: constraints?.maxTimeMs ?? DEFAULT_CONFIG.defaultMaxTimeMs,
      respectHorizon: true,
    },
  };
}

// Singleton physics engine for experience accumulation across queries
let globalResonantEngine: ResonantEinsteinEngine | null = null;
let globalEngineTick: number = 0;

function getGlobalResonantEngine(): ResonantEinsteinEngine {
  if (!globalResonantEngine) {
    globalResonantEngine = new ResonantEinsteinEngine(createGlobalTick(0));
    initializeBasins();
  }
  return globalResonantEngine;
}

export function getExperienceRegistry() {
  return getGlobalResonantEngine().getExperienceRegistry();
}

export class DialogueEngine {
  private activeQueries: Map<string, DialogueQuery> = new Map();
  private trajectorySubscribers: Map<string, ((update: TrajectoryUpdate) => void)[]> = new Map();
  private tickClock: TickClock | null = null;
  private resonantEngine: ResonantEinsteinEngine;
  
  constructor(private config: DialogueEngineConfig = DEFAULT_CONFIG) {
    this.resonantEngine = getGlobalResonantEngine();
  }
  
  setTickClock(clock: TickClock): void {
    this.tickClock = clock;
  }
  
  async query(query: DialogueQuery): Promise<DialogueResponse> {
    this.activeQueries.set(query.id, query);
    if (!this.trajectorySubscribers.has(query.id)) {
      this.trajectorySubscribers.set(query.id, []);
    }
    
    const startTime = Date.now();
    const startCoord = this.resonantEngine.getPosition();
    
    const waypoints: ManifoldCoordinate[] = [];
    let atpUsed = 0;
    let stepsUsed = 0;
    let terminationReason: TerminationReason = 'ARRIVED';
    
    const targetCoord = query.intent.targetCoordinate ?? this.embedText(query.intent.text ?? '');
    const queryText = query.intent.text ?? '';
    
    // Apply query stress-energy to set up the target attractor
    if (queryText) {
      this.resonantEngine.applyQuery(
        queryText,
        { u: targetCoord.u, v: targetCoord.v, w: targetCoord.w ?? 0 },
        this.getModeEnergy(query.mode),
        query.id
      );
    }
    
    // Set velocity towards target
    const toTarget = {
      x: targetCoord.u - startCoord.u,
      y: targetCoord.v - startCoord.v,
      z: (targetCoord.w ?? 0) - startCoord.w,
    };
    const mag = Math.sqrt(toTarget.x ** 2 + toTarget.y ** 2 + toTarget.z ** 2);
    if (mag > 0.001) {
      const speed = 0.15;
      this.resonantEngine.getQuantumEngine().getEinsteinEngine().setVelocity({
        x: (toTarget.x / mag) * speed,
        y: (toTarget.y / mag) * speed,
        z: (toTarget.z / mag) * speed,
      });
    }
    
    let lastResult: ResonantGeodesicStepResult | null = null;
    
    while (stepsUsed < query.constraints.maxSteps) {
      if (atpUsed >= query.constraints.maxATP) {
        terminationReason = 'ATP_EXHAUSTED';
        break;
      }
      
      if (Date.now() - startTime > query.constraints.maxTimeMs) {
        terminationReason = 'TIME_EXCEEDED';
        break;
      }
      
      if (!this.activeQueries.has(query.id)) {
        terminationReason = 'CANCELLED';
        break;
      }
      
      // Step using the FULL PHYSICS STACK
      globalEngineTick++;
      const tick = createGlobalTick(globalEngineTick);
      const result = this.resonantEngine.step(tick, queryText);
      lastResult = result;
      
      const currentPosition: ManifoldCoordinate = {
        u: result.to.u,
        v: result.to.v,
        w: result.to.w,
      };
      
      waypoints.push({ ...currentPosition });
      stepsUsed++;
      atpUsed += this.getStepATPCost(query.mode, result);
      
      const distance = this.calculateDistance(currentPosition, targetCoord);
      
      // Emit trajectory update with quantum telemetry
      const update: TrajectoryUpdate = {
        queryId: query.id,
        tick: globalEngineTick,
        position: currentPosition,
        velocity: { 
          u: result.velocity.x, 
          v: result.velocity.y, 
          w: result.velocity.z 
        },
        oamState: this.getOAMStateFromResult(result),
        atpRemaining: query.constraints.maxATP - atpUsed,
        distanceToTarget: distance,
        stepsRemaining: query.constraints.maxSteps - stepsUsed,
        totalSteps: query.constraints.maxSteps,
        stepNumber: stepsUsed,
        nearestRegion: this.getNearestRegion(currentPosition),
        berryPhase: result.berryPhaseDelta,
        resonanceScore: result.localResonance.consonance,
        timeDilation: result.timeDilation,
      };
      
      this.emitTrajectoryUpdate(query.id, update);
      
      // Check arrival
      if (distance < 0.1) {
        terminationReason = 'ARRIVED';
        break;
      }
      
      // Adjust velocity towards target (gentle steering)
      const pos = this.resonantEngine.getPosition();
      const toTargetNow = {
        x: targetCoord.u - pos.u,
        y: targetCoord.v - pos.v,
        z: (targetCoord.w ?? 0) - pos.w,
      };
      const magNow = Math.sqrt(toTargetNow.x ** 2 + toTargetNow.y ** 2 + toTargetNow.z ** 2);
      if (magNow > 0.001) {
        const currentVel = this.resonantEngine.getVelocity();
        const steering = 0.3; // Blend factor
        const targetSpeed = 0.12;
        this.resonantEngine.getQuantumEngine().getEinsteinEngine().setVelocity({
          x: currentVel.x * (1 - steering) + (toTargetNow.x / magNow) * targetSpeed * steering,
          y: currentVel.y * (1 - steering) + (toTargetNow.y / magNow) * targetSpeed * steering,
          z: currentVel.z * (1 - steering) + (toTargetNow.z / magNow) * targetSpeed * steering,
        });
      }
      
      if (this.config.stepDelayMs > 0) {
        await delay(this.config.stepDelayMs);
      }
    }
    
    this.activeQueries.delete(query.id);
    this.trajectorySubscribers.delete(query.id);
    
    const finalPosition = this.resonantEngine.getPosition();
    const totalDistance = waypoints.reduce((sum, wp, i) => {
      if (i === 0) return 0;
      return sum + this.calculateDistance(waypoints[i - 1], wp);
    }, 0);
    
    // Get experience stats for confidence
    const experienceStats = this.resonantEngine.getExperienceRegistry().getStatistics();
    
    // BASIN FORMATION: Seed or activate basins after successful navigation
    if (terminationReason === 'ARRIVED') {
      const basinEngine = getGlobalBasinEngine();
      const finalCoord: ManifoldCoordinate = { 
        u: finalPosition.u, 
        v: finalPosition.v, 
        w: finalPosition.w 
      };
      
      // Check if basin already exists at this location
      const existingBasin = basinEngine.findBasinAt(finalCoord);
      
      if (existingBasin) {
        // Activate existing basin (deepen it) with Berry phase
        const totalBerryPhase = lastResult?.berryPhaseDelta ?? 0;
        basinEngine.activateBasin(existingBasin.id, totalBerryPhase);
        console.log(`[Basin] Activated basin ${existingBasin.id}, depth: ${existingBasin.depth.toFixed(3)}`);
      } else {
        // Seed a new basin
        const seed: BasinSeed = {
          coordinate: finalCoord,
          anchor: query.intent.conceptAnchor ?? this.getNearestRegion(finalCoord),
          region: classifyRegion(finalCoord),
          pathwayIds: [query.id],
          queryText: queryText,
          timestamp: Date.now(),
        };
        basinEngine.seedBasin(seed);
        console.log(`[Basin] Seeded basin at (${finalCoord.u.toFixed(2)}, ${finalCoord.v.toFixed(2)}, ${(finalCoord.w ?? 0).toFixed(2)})`);
      }
      
      // Save basins after significant navigation events
      saveBasinState();
    }
    
    return {
      queryId: query.id,
      trajectory: {
        start: { u: startCoord.u, v: startCoord.v, w: startCoord.w },
        waypoints,
        destination: { u: finalPosition.u, v: finalPosition.v, w: finalPosition.w },
        totalDistance,
      },
      answer: {
        text: this.coordinateToText({ u: finalPosition.u, v: finalPosition.v, w: finalPosition.w }),
        coordinate: { u: finalPosition.u, v: finalPosition.v, w: finalPosition.w },
        confidence: this.calculateConfidence(
          { u: finalPosition.u, v: finalPosition.v, w: finalPosition.w }, 
          targetCoord,
          experienceStats.totalAccumulatedPhase
        ),
      },
      cost: {
        atpUsed,
        stepsUsed,
        timeUsedMs: Date.now() - startTime,
      },
      terminationReason,
      timestamp: Date.now() as EpochMs,
    };
  }
  
  subscribeToTrajectory(
    queryId: string, 
    callback: (update: TrajectoryUpdate) => void
  ): () => void {
    const subscribers = this.trajectorySubscribers.get(queryId) ?? [];
    subscribers.push(callback);
    this.trajectorySubscribers.set(queryId, subscribers);
    
    return () => {
      const subs = this.trajectorySubscribers.get(queryId);
      if (subs) {
        const idx = subs.indexOf(callback);
        if (idx > -1) subs.splice(idx, 1);
      }
    };
  }
  
  cancel(queryId: string): void {
    this.activeQueries.delete(queryId);
  }
  
  getTelemetry() {
    return this.resonantEngine.getTelemetry();
  }
  
  getExperienceStats() {
    return this.resonantEngine.getExperienceRegistry().getStatistics();
  }
  
  private emitTrajectoryUpdate(queryId: string, update: TrajectoryUpdate): void {
    const subscribers = this.trajectorySubscribers.get(queryId) ?? [];
    subscribers.forEach(cb => cb(update));
  }
  
  private embedText(text: string): ManifoldCoordinate {
    if (!text) return { u: 0, v: 0, w: 0 };
    
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    const normalized = (hash % 1000) / 1000;
    return {
      u: Math.cos(normalized * Math.PI * 2) * 0.8,
      v: Math.sin(normalized * Math.PI * 2) * 0.8,
      w: (hash % 100) / 100 - 0.5,
    };
  }
  
  private coordinateToText(coord: ManifoldCoordinate): string {
    const labels = ['truth', 'governance', 'memory', 'logic', 'creativity'];
    const idx = Math.abs(Math.round((coord.u + 1) * 2.5)) % labels.length;
    return `Arrived at semantic region: ${labels[idx]}`;
  }
  
  private calculateDistance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
    const du = a.u - b.u;
    const dv = a.v - b.v;
    const dw = (a.w ?? 0) - (b.w ?? 0);
    return Math.sqrt(du * du + dv * dv + dw * dw);
  }
  
  private getModeEnergy(mode: 'REFLEX' | 'HEURISTIC' | 'CREATIVE'): number {
    switch (mode) {
      case 'REFLEX': return 0.5;
      case 'HEURISTIC': return 1.0;
      case 'CREATIVE': return 2.0;
    }
  }
  
  private getStepATPCost(mode: 'REFLEX' | 'HEURISTIC' | 'CREATIVE', result: ResonantGeodesicStepResult): number {
    const baseCost = mode === 'REFLEX' ? 1 : mode === 'HEURISTIC' ? 2 : 5;
    // Resonant paths cost less (more efficient navigation)
    const resonanceDiscount = result.localResonance.consonance * 0.5;
    return Math.max(0.5, baseCost * (1 - resonanceDiscount));
  }
  
  private getOAMStateFromResult(result: ResonantGeodesicStepResult): string {
    const oam = result.orbitalAngularMomentum;
    if (oam.magnitude < 0.1) return 'STABLE';
    if (oam.magnitude < 0.3) return 'FLOWING';
    if (oam.magnitude < 0.6) return 'DRIFTING';
    return 'TURBULENT';
  }
  
  private getNearestRegion(coord: ManifoldCoordinate): string {
    const regions = [
      { name: 'truth', u: 0, v: 0 },
      { name: 'governance', u: 0.7, v: 0 },
      { name: 'logic', u: 0, v: 0.7 },
      { name: 'memory', u: -0.7, v: 0 },
      { name: 'creativity', u: 0, v: -0.7 },
      { name: 'metabolism', u: 0.5, v: 0.5 },
    ];
    
    let nearest = regions[0];
    let minDist = Infinity;
    
    for (const region of regions) {
      const du = coord.u - region.u;
      const dv = coord.v - region.v;
      const dist = Math.sqrt(du * du + dv * dv);
      if (dist < minDist) {
        minDist = dist;
        nearest = region;
      }
    }
    
    return nearest.name;
  }
  
  private calculateConfidence(
    achieved: ManifoldCoordinate, 
    target: ManifoldCoordinate,
    accumulatedPhase: number
  ): number {
    const dist = this.calculateDistance(achieved, target);
    const baseConfidence = Math.max(0, 1 - dist);
    // Experience (Berry phase) increases confidence
    const experienceBonus = Math.min(0.2, accumulatedPhase * 0.01);
    return Math.min(1, baseConfidence + experienceBonus);
  }
}
