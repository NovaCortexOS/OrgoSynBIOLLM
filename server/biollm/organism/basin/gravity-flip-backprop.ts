/**
 * BioLLM Topological Backpropagation — Gravity Flip Mechanism
 * 
 * CONCEPT: In traditional neural nets, backpropagation adjusts numerical weights.
 * In BioLLM, basins ARE the weights — semantic attractors in manifold space.
 * 
 * "Backpropagation" here means physically moving basin centers when routing errors occur.
 * We "flip gravity" by applying a repulsive force vector derived from the error,
 * causing the basin's center of gravity to shift orientation.
 * 
 * MECHANISM:
 * 1. Error Detection: A query routed to Basin A should have gone to Basin B
 * 2. Compute Error Vector: Direction from wrongBasin → correctBasin
 * 3. Compute Semantic Mass: How "heavy" this error is based on basin properties
 * 4. Apply Gravity Flip: Shift wrongBasin center AWAY from query direction
 *                        Shift correctBasin center TOWARD query direction
 * 
 * The result: Future queries "roll past" the wrong basin into the correct one.
 */

import { ManifoldCoordinate } from '../types';
import { NeuralBasin, BasinFormationEngine, computeBasinCurvature } from './neural-basin';

export interface GravityFlipEvent {
  id: string;
  timestamp: number;
  wrongBasinId: string;
  correctBasinId: string;
  queryCoordinate: ManifoldCoordinate;
  queryText: string;
  errorVector: ManifoldCoordinate;
  errorMagnitude: number;
  semanticMass: number;
  flipApplied: {
    wrongBasinShift: ManifoldCoordinate;
    correctBasinShift: ManifoldCoordinate;
  };
}

export interface GravityFlipConfig {
  learningRate: number;
  minShiftMagnitude: number;
  maxShiftMagnitude: number;
  massDecayFactor: number;
  repulsionStrength: number;
  attractionStrength: number;
  depthDamping: boolean;
}

const DEFAULT_CONFIG: GravityFlipConfig = {
  learningRate: 0.1,
  minShiftMagnitude: 0.001,
  maxShiftMagnitude: 0.05,
  massDecayFactor: 0.95,
  repulsionStrength: 1.0,
  attractionStrength: 0.8,
  depthDamping: true,
};

function vectorSubtract(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u - b.u,
    v: a.v - b.v,
    w: (a.w ?? 0) - (b.w ?? 0),
  };
}

function vectorAdd(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u + b.u,
    v: a.v + b.v,
    w: (a.w ?? 0) + (b.w ?? 0),
  };
}

function vectorScale(v: ManifoldCoordinate, scalar: number): ManifoldCoordinate {
  return {
    u: v.u * scalar,
    v: v.v * scalar,
    w: (v.w ?? 0) * scalar,
  };
}

function vectorMagnitude(v: ManifoldCoordinate): number {
  return Math.sqrt(v.u * v.u + v.v * v.v + (v.w ?? 0) * (v.w ?? 0));
}

function vectorNormalize(v: ManifoldCoordinate): ManifoldCoordinate {
  const mag = vectorMagnitude(v);
  if (mag < 1e-10) return { u: 0, v: 0, w: 0 };
  return vectorScale(v, 1 / mag);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeErrorVector(
  wrongBasinCenter: ManifoldCoordinate,
  correctBasinCenter: ManifoldCoordinate
): ManifoldCoordinate {
  return vectorSubtract(correctBasinCenter, wrongBasinCenter);
}

export function computeSemanticMass(basin: NeuralBasin): number {
  const depthContribution = basin.depth * 2.0;
  const radiusContribution = basin.radius * 3.0;
  const activationContribution = Math.log(basin.activationCount + 1) * 0.5;
  const potentiationBonus = basin.isPotentiated ? 1.5 : 1.0;
  const stabilityFactor = basin.stability;
  
  return (depthContribution + radiusContribution + activationContribution) 
         * potentiationBonus 
         * stabilityFactor;
}

export function computeFlipMagnitude(
  queryToWrongDistance: number,
  queryToCorrectDistance: number,
  wrongBasinMass: number,
  correctBasinMass: number,
  config: GravityFlipConfig
): number {
  const queryErrorDistance = queryToWrongDistance + queryToCorrectDistance;
  const combinedMass = wrongBasinMass + correctBasinMass;
  const baseMagnitude = queryErrorDistance * config.learningRate / (1 + combinedMass * 0.1);
  
  return clamp(baseMagnitude, config.minShiftMagnitude, config.maxShiftMagnitude);
}

export function applyGravityFlip(
  wrongBasin: NeuralBasin,
  correctBasin: NeuralBasin,
  queryCoord: ManifoldCoordinate,
  config: GravityFlipConfig = DEFAULT_CONFIG
): { wrongShift: ManifoldCoordinate; correctShift: ManifoldCoordinate } {
  const queryToWrongVec = vectorSubtract(wrongBasin.center, queryCoord);
  const queryToCorrectVec = vectorSubtract(correctBasin.center, queryCoord);
  
  const queryToWrongDist = vectorMagnitude(queryToWrongVec);
  const queryToCorrectDist = vectorMagnitude(queryToCorrectVec);
  
  const wrongMass = computeSemanticMass(wrongBasin);
  const correctMass = computeSemanticMass(correctBasin);
  
  let flipMagnitude = computeFlipMagnitude(
    queryToWrongDist,
    queryToCorrectDist,
    wrongMass,
    correctMass,
    config
  );
  
  if (config.depthDamping) {
    const depthDamper = 1 / (1 + wrongBasin.depth * 2);
    flipMagnitude *= depthDamper;
  }
  
  const repulsionDirection = vectorNormalize(queryToWrongVec);
  const repulsionForce = vectorScale(repulsionDirection, flipMagnitude * config.repulsionStrength);
  
  const attractionDirection = vectorNormalize(vectorSubtract(queryCoord, correctBasin.center));
  const attractionForce = vectorScale(attractionDirection, flipMagnitude * config.attractionStrength);
  
  return {
    wrongShift: repulsionForce,
    correctShift: attractionForce,
  };
}

export class GravityFlipEngine {
  private flipHistory: GravityFlipEvent[] = [];
  private flipIdCounter = 0;
  private config: GravityFlipConfig;
  
  constructor(config: Partial<GravityFlipConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  reportRoutingError(
    basinEngine: BasinFormationEngine,
    wrongBasinId: string,
    correctBasinId: string,
    queryCoord: ManifoldCoordinate,
    queryText: string
  ): GravityFlipEvent | null {
    const allBasins = basinEngine.getAllBasins();
    const wrongBasin = allBasins.find(b => b.id === wrongBasinId);
    const correctBasin = allBasins.find(b => b.id === correctBasinId);
    
    if (!wrongBasin || !correctBasin) {
      console.warn('[GravityFlip] Basin not found:', { wrongBasinId, correctBasinId });
      return null;
    }
    
    if (wrongBasin.region === 'CONSTITUTIONAL') {
      console.warn('[GravityFlip] Cannot flip constitutional basin gravity (wrong basin)');
      return null;
    }
    
    if (correctBasin.region === 'CONSTITUTIONAL') {
      console.warn('[GravityFlip] Cannot move constitutional basin (correct basin protected)');
    }
    
    const { wrongShift, correctShift } = applyGravityFlip(
      wrongBasin, correctBasin, queryCoord, this.config
    );
    
    const errorVector = computeErrorVector(wrongBasin.center, correctBasin.center);
    const semanticMass = computeSemanticMass(wrongBasin);
    
    wrongBasin.center = vectorAdd(wrongBasin.center, wrongShift);
    
    if (correctBasin.region !== 'CONSTITUTIONAL') {
      correctBasin.center = vectorAdd(correctBasin.center, correctShift);
    }
    
    wrongBasin.center.u = clamp(wrongBasin.center.u, 0, 1);
    wrongBasin.center.v = clamp(wrongBasin.center.v, 0, 1);
    wrongBasin.center.w = clamp(wrongBasin.center.w ?? 0, 0, 1);
    
    if (correctBasin.region !== 'CONSTITUTIONAL') {
      correctBasin.center.u = clamp(correctBasin.center.u, 0, 1);
      correctBasin.center.v = clamp(correctBasin.center.v, 0, 1);
      correctBasin.center.w = clamp(correctBasin.center.w ?? 0, 0, 1);
    }
    
    wrongBasin.curvature = computeBasinCurvature(wrongBasin.depth, wrongBasin.radius);
    if (correctBasin.region !== 'CONSTITUTIONAL') {
      correctBasin.curvature = computeBasinCurvature(correctBasin.depth, correctBasin.radius);
    }
    
    const event: GravityFlipEvent = {
      id: `flip_${++this.flipIdCounter}_${Date.now()}`,
      timestamp: Date.now(),
      wrongBasinId,
      correctBasinId,
      queryCoordinate: queryCoord,
      queryText,
      errorVector,
      errorMagnitude: vectorMagnitude(errorVector),
      semanticMass,
      flipApplied: {
        wrongBasinShift: wrongShift,
        correctBasinShift: correctShift,
      },
    };
    
    this.flipHistory.push(event);
    
    if (this.flipHistory.length > 1000) {
      this.flipHistory = this.flipHistory.slice(-500);
    }
    
    return event;
  }
  
  propagateCorrection(
    basinEngine: BasinFormationEngine,
    originBasinId: string,
    targetBasinId: string,
    depth: number = 1
  ): GravityFlipEvent[] {
    const events: GravityFlipEvent[] = [];
    const visited = new Set<string>();
    
    const propagate = (wrongId: string, correctId: string, currentDepth: number) => {
      if (currentDepth <= 0) return;
      if (visited.has(`${wrongId}->${correctId}`)) return;
      visited.add(`${wrongId}->${correctId}`);
      
      const allBasins = basinEngine.getAllBasins();
      const wrongBasin = allBasins.find(b => b.id === wrongId);
      const correctBasin = allBasins.find(b => b.id === correctId);
      
      if (!wrongBasin || !correctBasin) return;
      
      const intermediateCoord: ManifoldCoordinate = {
        u: (wrongBasin.center.u + correctBasin.center.u) / 2,
        v: (wrongBasin.center.v + correctBasin.center.v) / 2,
        w: ((wrongBasin.center.w ?? 0) + (correctBasin.center.w ?? 0)) / 2,
      };
      
      const event = this.reportRoutingError(
        basinEngine,
        wrongId,
        correctId,
        intermediateCoord,
        `propagation_depth_${currentDepth}`
      );
      
      if (event) {
        events.push(event);
      }
      
      for (const pathway of wrongBasin.afferentPathways) {
        const afferentBasin = allBasins.find(b => b.id === pathway);
        if (afferentBasin && afferentBasin.region !== 'CONSTITUTIONAL') {
          propagate(pathway, wrongId, currentDepth - 1);
        }
      }
    };
    
    propagate(originBasinId, targetBasinId, depth);
    
    return events;
  }
  
  getFlipHistory(): GravityFlipEvent[] {
    return [...this.flipHistory];
  }
  
  getRecentFlips(count: number = 10): GravityFlipEvent[] {
    return this.flipHistory.slice(-count);
  }
  
  getFlipStats(): {
    totalFlips: number;
    avgErrorMagnitude: number;
    avgSemanticMass: number;
    flipsPerBasin: Map<string, number>;
  } {
    const totalFlips = this.flipHistory.length;
    
    const avgErrorMagnitude = totalFlips > 0
      ? this.flipHistory.reduce((sum, e) => sum + e.errorMagnitude, 0) / totalFlips
      : 0;
    
    const avgSemanticMass = totalFlips > 0
      ? this.flipHistory.reduce((sum, e) => sum + e.semanticMass, 0) / totalFlips
      : 0;
    
    const flipsPerBasin = new Map<string, number>();
    for (const event of this.flipHistory) {
      flipsPerBasin.set(event.wrongBasinId, (flipsPerBasin.get(event.wrongBasinId) ?? 0) + 1);
    }
    
    return { totalFlips, avgErrorMagnitude, avgSemanticMass, flipsPerBasin };
  }
  
  setConfig(newConfig: Partial<GravityFlipConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
  
  getConfig(): GravityFlipConfig {
    return { ...this.config };
  }
}

let globalGravityFlipEngine: GravityFlipEngine | null = null;

export function getGlobalGravityFlipEngine(): GravityFlipEngine {
  if (!globalGravityFlipEngine) {
    globalGravityFlipEngine = new GravityFlipEngine();
  }
  return globalGravityFlipEngine;
}
