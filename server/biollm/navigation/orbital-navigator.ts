/**
 * L5 ORBITAL NAVIGATOR
 * ====================
 * 
 * Implements trajectory-based navigation through semantic space.
 * Queries evolve under gravitational influence of basins with drag.
 * 
 * Core Physics:
 * - Softened gravity: F = G × M × m / (r³ + ε) prevents singularity
 * - Velocity drag: v_new = v × (1 - DRAG) ensures no infinite orbits
 * - Angular momentum: L = r × v conserved during evolution
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 * @spec L5-Orbital-Mechanics.md Phase 4
 */

import type { BabelCoordinate } from '../organism/cube/semantic-tower-grid';
import type {
  BabelVector,
  BasinAttractor,
  TrajectoryPoint,
  QueryTrajectory,
  OrbitClassification,
  OrbitalConfig,
  TrajectoryEvidence,
} from './trajectory-types';
import { L5_ORBITAL_DEFAULTS } from './trajectory-types';
import { applyMassBias } from '../cognition/expression-bias';
import { computeMedianMass, capMassToMedian } from '../learning/learning-types';

/** Yield to event loop so Express can handle HTTP between trajectory steps. */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

export class OrbitalNavigator {
  private config: OrbitalConfig;
  
  constructor(config: Partial<OrbitalConfig> = {}) {
    this.config = { ...L5_ORBITAL_DEFAULTS, ...config };
  }
  
  /**
   * Compute initial velocity for a query based on its text characteristics
   * Uses query properties to determine initial trajectory direction
   */
  computeInitialVelocity(
    query: string,
    startPosition: BabelCoordinate,
    basins: BasinAttractor[],
    lorenzState?: { x: number; y: number; z: number },
    contextBias?: BabelVector,  // Trajectory buffer conversational inertia
  ): BabelVector {
    const queryLength = query.length;
    const queryHash = this.hashString(query);
    
    const baseSpeed = Math.min(5.0, 1.0 + queryLength * 0.05);
    
    let du = 0, dv = 0, dw = 0;
    
    if (basins.length > 0) {
      let totalWeight = 0;
      for (const basin of basins) {
        const dist = this.distance(startPosition, basin.center);
        const weight = basin.effectiveMass / (dist + 1);
        
        du += (basin.center.u - startPosition.u) * weight;
        dv += (basin.center.v - startPosition.v) * weight;
        dw += (basin.center.w - startPosition.w) * weight;
        totalWeight += weight;
      }
      
      if (totalWeight > 0) {
        du /= totalWeight;
        dv /= totalWeight;
        dw /= totalWeight;
      }
    } else {
      // No basins: use Lorenz-derived direction for exploration diversity
      // This ensures different calls get different trajectories even without basins
      if (lorenzState) {
        const lorenzNorm = Math.sqrt(lorenzState.x**2 + lorenzState.y**2 + lorenzState.z**2) || 1;
        du = (lorenzState.x / lorenzNorm) * baseSpeed * 0.8;
        dv = (lorenzState.y / lorenzNorm) * baseSpeed * 0.8;
        dw = (lorenzState.z / lorenzNorm) * baseSpeed * 0.8;
      } else {
        // Fallback: use query position offset from center
        du = (startPosition.u - 128) * 0.05;
        dv = (startPosition.v - 128) * 0.05;
        dw = (startPosition.w - 128) * 0.05;
      }
    }
    
    // Hash-based jitter (deterministic per query)
    const jitterX = ((queryHash % 1000) / 1000 - 0.5) * 2;
    const jitterY = (((queryHash >> 10) % 1000) / 1000 - 0.5) * 2;
    const jitterZ = (((queryHash >> 20) % 1000) / 1000 - 0.5) * 2;
    
    // Lorenz-based jitter (stochastic across calls) - CRITICAL for repeat novelty
    // Strong Lorenz influence to ensure different trajectories on repeated queries
    const lorenzJitterScale = lorenzState ? 0.8 : 0.3;  // Increased from 0.5 to 0.8
    const lorenzX = lorenzState ? ((lorenzState.x % 20) - 10) / 10 : 0;  // Range: -1 to 1
    const lorenzY = lorenzState ? ((lorenzState.y % 20) - 10) / 10 : 0;
    const lorenzZ = lorenzState ? ((lorenzState.z % 20) - 10) / 10 : 0;
    
    du += (jitterX * 0.3 + lorenzX * 0.7) * baseSpeed * lorenzJitterScale;
    dv += (jitterY * 0.3 + lorenzY * 0.7) * baseSpeed * lorenzJitterScale;
    dw += (jitterZ * 0.3 + lorenzZ * 0.7) * baseSpeed * lorenzJitterScale;
    
    // Trajectory buffer: conversational inertia — inherited momentum from working memory
    if (contextBias) {
      du += contextBias.du;
      dv += contextBias.dv;
      dw += contextBias.dw;
    }
    
    const mag = Math.sqrt(du * du + dv * dv + dw * dw);
    if (mag > 0) {
      du = (du / mag) * baseSpeed;
      dv = (dv / mag) * baseSpeed;
      dw = (dw / mag) * baseSpeed;
    }
    
    return this.clampVelocity({ du, dv, dw });
  }
  
  /**
   * Evolve trajectory through MICRO_STEPS using gravitational physics
   * 
   * Integration: Velocity Verlet (symplectic integrator)
   * Forces: Softened gravity + drag
   */
  async evolveTrajectory(
    query: string,
    startPosition: BabelCoordinate,
    initialVelocity: BabelVector,
    basins: BasinAttractor[]
  ): Promise<QueryTrajectory> {
    const points: TrajectoryPoint[] = [];
    
    let position = { ...startPosition };
    let velocity = { ...initialVelocity };
    
    let peakSpeed = this.magnitude(velocity);
    let closestApproach: number | null = basins.length > 0 ? Infinity : null;
    let closestBasinId: string | null = null;
    let dominantBasinId: string | null = null;
    let dominantInfluence = 0;
    
    const initialEnergy = this.computeTotalEnergy(position, velocity, basins);
    
    for (let step = 0; step < this.config.MICRO_STEPS; step++) {
      const accel = this.computeAcceleration(position, basins);
      
      for (const basin of basins) {
        const r = this.distance(position, basin.center);
        
        if (closestApproach === null || r < closestApproach) {
          closestApproach = r;
          closestBasinId = basin.id;
        }
        
        const influence = basin.effectiveMass / (r * r + this.config.EPSILON);
        if (influence > dominantInfluence) {
          dominantInfluence = influence;
          dominantBasinId = basin.id;
        }
        
        if (basin.spin && basin.ergosphereRadius && r < basin.ergosphereRadius) {
          const spinAccel = this.computeSpinAcceleration(position, basin);
          accel.du += spinAccel.du;
          accel.dv += spinAccel.dv;
          accel.dw += spinAccel.dw;
        }
      }
      
      velocity.du = (velocity.du + accel.du) * (1 - this.config.DRAG);
      velocity.dv = (velocity.dv + accel.dv) * (1 - this.config.DRAG);
      velocity.dw = (velocity.dw + accel.dw) * (1 - this.config.DRAG);
      
      velocity = this.clampVelocity(velocity);
      
      position = {
        u: this.clampCoord(position.u + velocity.du),
        v: this.clampCoord(position.v + velocity.dv),
        w: this.clampCoord(position.w + velocity.dw),
      };
      
      const speed = this.magnitude(velocity);
      if (speed > peakSpeed) peakSpeed = speed;
      
      const ke = 0.5 * speed * speed;
      const pe = this.computePotentialEnergy(position, basins);
      
      points.push({
        position: { ...position },
        velocity: { ...velocity },
        tick: step + 1,
        kineticEnergy: ke,
        potentialEnergy: pe,
        totalEnergy: ke + pe,
      });
    }
    
    const finalEnergy = this.computeTotalEnergy(position, velocity, basins);

    // Yield after trajectory evolution — lets Express handle queued HTTP
    await yieldToEventLoop();
    
    const orbitClass = this.classifyOrbit(finalEnergy, closestApproach, basins, dominantInfluence);
    
    const angularMomentum = this.computeAngularMomentum(position, velocity);
    
    const capturedBy = orbitClass === 'CAPTURE' ? closestBasinId : null;
    
    const evidence: TrajectoryEvidence = {
      initialEnergy,
      finalEnergy,
      energyLoss: initialEnergy - finalEnergy,
      peakSpeed,
      closestApproach,
      closestBasinId,
      dominantBasinId,
      angularMomentumMagnitude: this.magnitude(angularMomentum),
    };
    
    // ── LANGFUSE: Lightweight trajectory metadata ──────────────────
    try {
      const { createBioLLMTrace } = require('../observability/langfuse');
      const maxGravity = basins.length > 0 ? Math.max(...basins.map(b => b.effectiveMass)) : 0;
      const medianMass = basins.length > 0 ? basins.map(b => b.effectiveMass).sort((a, b) => a - b)[Math.floor(basins.length / 2)] : 0;
      const trace = createBioLLMTrace('orbital-trajectory', {
        query,
        basinCount: basins.length,
        orbitClass,
        capturedBy,
        maxGravity,
        gravityRatio: medianMass > 0 ? maxGravity / medianMass : 0,
        energyLoss: initialEnergy - finalEnergy,
      });
      if (trace) trace.update({ output: { orbitClass, capturedBy, dominantBasinId } });
    } catch { /* non-fatal */ }
    
    return {
      query,
      initialPosition: startPosition,
      initialVelocity,
      finalPosition: position,
      finalVelocity: velocity,
      points,
      orbitClass,
      angularMomentum,
      capturedBy,
      totalSteps: this.config.MICRO_STEPS,
      evidence,
    };
  }
  
  /**
   * Classify orbit based on total energy and closest approach
   * 
   * PATCH 2: Tuned for capture with:
   * - Option A: More lenient capture threshold (0.2 vs -0.5)
   * - Option B: "Event Horizon" hard capture when very close to basin
   */
  classifyOrbit(
    totalEnergy: number,
    closestApproach: number | null,
    basins: BasinAttractor[],
    dominantInfluence?: number
  ): OrbitClassification {
    // PATCH 2 Option A: More lenient capture threshold
    const captureThreshold = 0.2;  // Was -0.5 - allows capture at higher energy
    const escapeThreshold = 0.5;
    
    // No basins = no capture possible, classify by energy only
    if (closestApproach === null || basins.length === 0) {
      return totalEnergy > escapeThreshold ? 'ESCAPE' : 'ORBIT';
    }
    
    const maxBasinRadius = basins.reduce((max, b) => Math.max(max, b.radius), 10);
    const isNearBasin = closestApproach < maxBasinRadius * 1.5;
    
    // PATCH 2 Option B: "Event Horizon" hard capture
    // Force capture when extremely close to basin, regardless of energy
    // This prevents orbits from escaping when they should logically be captured
    const isVeryClose = closestApproach < maxBasinRadius * 0.5;
    const isCloseWithInfluence = closestApproach < maxBasinRadius && (dominantInfluence ?? 0) > 0.3;
    
    if (isVeryClose || isCloseWithInfluence) {
      return 'CAPTURE';  // Hard capture - inside event horizon
    }
    
    if (totalEnergy < captureThreshold && isNearBasin) {
      return 'CAPTURE';
    } else if (totalEnergy > escapeThreshold) {
      return 'ESCAPE';
    } else {
      return 'ORBIT';
    }
  }
  
  private computeAcceleration(
    position: BabelCoordinate,
    basins: BasinAttractor[]
  ): BabelVector {
    let du = 0, dv = 0, dw = 0;
    
    // Expression bias fix: compute median mass for gravity ratio cap
    const medianMass = computeMedianMass(basins.map(b => Math.max(b.effectiveMass, this.config.M_MIN)));
    
    for (const basin of basins) {
      const rx = basin.center.u - position.u;
      const ry = basin.center.v - position.v;
      const rz = basin.center.w - position.w;
      const r = Math.sqrt(rx * rx + ry * ry + rz * rz);
      
      // GAP 2: Apply expression bias to effective mass
      // This allows genetic state to influence gravitational routing
      const baseMass = Math.max(basin.effectiveMass, this.config.M_MIN);
      const biasedMass = applyMassBias(basin.id, baseMass, (basin as any).geneticTags);
      // Expression bias fix: cap at 3x median to prevent monopoly feedback loop
      const mass = capMassToMedian(biasedMass, medianMass);
      
      const forceMag = this.config.G * mass / (r * r * r + this.config.EPSILON);
      
      du += forceMag * rx;
      dv += forceMag * ry;
      dw += forceMag * rz;
    }
    
    return { du, dv, dw };
  }
  
  private computeSpinAcceleration(
    position: BabelCoordinate,
    basin: BasinAttractor
  ): BabelVector {
    if (!basin.spin) return { du: 0, dv: 0, dw: 0 };
    
    const rx = position.u - basin.center.u;
    const ry = position.v - basin.center.v;
    
    const r = Math.sqrt(rx * rx + ry * ry);
    if (r < 0.1) return { du: 0, dv: 0, dw: 0 };
    
    const tangentX = -ry / r;
    const tangentY = rx / r;
    
    const spinForce = basin.spin * 0.1 / (r + 1);
    
    return {
      du: tangentX * spinForce,
      dv: tangentY * spinForce,
      dw: 0,
    };
  }
  
  private computeTotalEnergy(
    position: BabelCoordinate,
    velocity: BabelVector,
    basins: BasinAttractor[]
  ): number {
    const ke = 0.5 * (velocity.du ** 2 + velocity.dv ** 2 + velocity.dw ** 2);
    const pe = this.computePotentialEnergy(position, basins);
    return ke + pe;
  }
  
  private computePotentialEnergy(
    position: BabelCoordinate,
    basins: BasinAttractor[]
  ): number {
    let pe = 0;
    // Expression bias fix: consistent gravity ratio cap with acceleration calculation
    const medianMass = computeMedianMass(basins.map(b => Math.max(b.effectiveMass, this.config.M_MIN)));
    for (const basin of basins) {
      const r = this.distance(position, basin.center);
      // GAP 2: Apply expression bias for consistent mass calculation
      const baseMass = Math.max(basin.effectiveMass, this.config.M_MIN);
      const biasedMass = applyMassBias(basin.id, baseMass, (basin as any).geneticTags);
      const mass = capMassToMedian(biasedMass, medianMass);
      pe -= this.config.G * mass / (r + this.config.EPSILON);
    }
    return pe;
  }
  
  private computeAngularMomentum(
    position: BabelCoordinate,
    velocity: BabelVector
  ): BabelVector {
    const center: BabelCoordinate = { u: 128, v: 128, w: 128 };
    const rx = position.u - center.u;
    const ry = position.v - center.v;
    const rz = position.w - center.w;
    
    return {
      du: ry * velocity.dw - rz * velocity.dv,
      dv: rz * velocity.du - rx * velocity.dw,
      dw: rx * velocity.dv - ry * velocity.du,
    };
  }
  
  private distance(a: BabelCoordinate, b: BabelCoordinate): number {
    return Math.sqrt(
      (a.u - b.u) ** 2 + (a.v - b.v) ** 2 + (a.w - b.w) ** 2
    );
  }
  
  private magnitude(v: BabelVector): number {
    return Math.sqrt(v.du ** 2 + v.dv ** 2 + v.dw ** 2);
  }
  
  private clampVelocity(v: BabelVector): BabelVector {
    const mag = this.magnitude(v);
    if (mag > this.config.V_MAX) {
      const scale = this.config.V_MAX / mag;
      return {
        du: v.du * scale,
        dv: v.dv * scale,
        dw: v.dw * scale,
      };
    }
    return v;
  }
  
  private clampCoord(val: number): number {
    return Math.max(0, Math.min(255, val));
  }
  
  private hashString(str: string): number {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    }
    return Math.abs(hash);
  }
}

let globalNavigator: OrbitalNavigator | null = null;

export function getOrbitalNavigator(): OrbitalNavigator {
  if (!globalNavigator) {
    globalNavigator = new OrbitalNavigator();
  }
  return globalNavigator;
}
