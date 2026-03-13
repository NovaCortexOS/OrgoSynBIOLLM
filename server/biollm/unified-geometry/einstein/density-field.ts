/**
 * DENSITY FIELD — Mass Distribution in Semantic Space
 * 
 * This module computes the continuous mass density field ρ(x) from
 * discrete mass points. The density field is the bridge between
 * letter-mass (atomic) and the metric tensor (geometry).
 * 
 * Physics: ρ(x) = Σᵢ mᵢ · K(||x - xᵢ|| / σ)
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D } from './spatial-types';
import { getGlobalBasinEngine } from '../../organism/basin';

export interface DensityFieldConfig {
  readonly sigma: number;
  readonly cutoffRadius: number;
  readonly minDensity: number;
  readonly maxDensity: number;
}

export const DEFAULT_DENSITY_CONFIG: DensityFieldConfig = {
  sigma: 0.3,
  cutoffRadius: 0.9,
  minDensity: 0.001,
  maxDensity: 100.0,
} as const;

export interface MassPoint {
  readonly position: ManifoldCoordinate;
  readonly mass: number;
  readonly id?: string;
  readonly source?: 'LETTER' | 'VISIT' | 'PROTEIN' | 'QUERY' | 'SECTOR';
}

export function gaussianKernel(r: number): number {
  return Math.exp(-r * r / 2);
}

export function gaussianKernelDerivative(r: number): number {
  return -r * Math.exp(-r * r / 2);
}

export function wendlandKernel(r: number): number {
  if (r >= 1) return 0;
  const oneMinusR = 1 - r;
  return oneMinusR * oneMinusR * oneMinusR * oneMinusR * (4 * r + 1);
}

export function euclideanDistance3D(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export function euclideanDistanceSquared3D(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return du * du + dv * dv + dw * dw;
}

export function directionVector3D(from: ManifoldCoordinate, to: ManifoldCoordinate): Vector3D {
  return {
    x: to.u - from.u,
    y: to.v - from.v,
    z: to.w - from.w,
  };
}

export class DensityField {
  private readonly config: DensityFieldConfig;
  private massPoints: MassPoint[];
  private densityCache: Map<string, number> = new Map();
  private cacheHits: number = 0;
  private cacheMisses: number = 0;
  
  constructor(
    config: Partial<DensityFieldConfig> = {},
    initialMasses: MassPoint[] = []
  ) {
    this.config = { ...DEFAULT_DENSITY_CONFIG, ...config };
    this.massPoints = [...initialMasses];
  }
  
  addMassPoint(point: MassPoint): void {
    this.massPoints.push(point);
    this.invalidateCache();
  }
  
  addMassPoints(points: MassPoint[]): void {
    this.massPoints.push(...points);
    this.invalidateCache();
  }
  
  removeMassPoint(id: string): boolean {
    const idx = this.massPoints.findIndex(p => p.id === id);
    if (idx >= 0) {
      this.massPoints.splice(idx, 1);
      this.invalidateCache();
      return true;
    }
    return false;
  }
  
  clear(): void {
    this.massPoints = [];
    this.invalidateCache();
  }
  
  getMassPoints(): readonly MassPoint[] {
    return this.massPoints;
  }
  
  getMassPointsInRadius(position: ManifoldCoordinate, radius: number): MassPoint[] {
    return this.massPoints.filter(point => {
      const dist = euclideanDistance3D(position, point.position);
      return dist <= radius;
    });
  }
  
  computeDensity(position: ManifoldCoordinate): number {
    const cacheKey = this.positionToCacheKey(position);
    const cached = this.densityCache.get(cacheKey);
    if (cached !== undefined) {
      this.cacheHits++;
      return cached;
    }
    this.cacheMisses++;
    
    const { sigma, cutoffRadius, minDensity, maxDensity } = this.config;
    
    let density = 0;
    
    for (const point of this.massPoints) {
      const dist = euclideanDistance3D(position, point.position);
      if (dist > cutoffRadius) continue;
      const r = dist / sigma;
      const contribution = point.mass * gaussianKernel(r);
      density += contribution;
    }
    
    // Add basin curvature contribution to density
    // Deeper basins = more mass = stronger attraction
    const basinCurvature = this.getBasinCurvatureContribution(position);
    density += Math.abs(basinCurvature) * 10; // Scale factor for basin influence
    
    density = Math.max(minDensity, Math.min(maxDensity, density));
    this.densityCache.set(cacheKey, density);
    
    return density;
  }
  
  getBasinCurvatureContribution(position: ManifoldCoordinate): number {
    try {
      const basinEngine = getGlobalBasinEngine();
      return basinEngine.getCurvatureContribution(position);
    } catch {
      return 0;
    }
  }
  
  computeDensityGradient(position: ManifoldCoordinate): Vector3D {
    const { sigma, cutoffRadius } = this.config;
    
    let gradU = 0;
    let gradV = 0;
    let gradW = 0;
    
    for (const point of this.massPoints) {
      const dist = euclideanDistance3D(position, point.position);
      if (dist < 1e-10 || dist > cutoffRadius) continue;
      
      const r = dist / sigma;
      const dKdr = gaussianKernelDerivative(r);
      const dir = directionVector3D(point.position, position);
      const scale = point.mass * dKdr / (sigma * dist);
      
      gradU += scale * dir.x;
      gradV += scale * dir.y;
      gradW += scale * dir.z;
    }
    
    return { x: gradU, y: gradV, z: gradW };
  }
  
  computeDensityBatch(positions: ManifoldCoordinate[]): number[] {
    return positions.map(pos => this.computeDensity(pos));
  }
  
  findDensityMaxima(
    sampleCount: number = 100,
    maxIterations: number = 50,
    stepSize: number = 0.01
  ): ManifoldCoordinate[] {
    const maxima: ManifoldCoordinate[] = [];
    const tolerance = 0.001;
    
    for (let i = 0; i < sampleCount; i++) {
      let current: ManifoldCoordinate = {
        u: Math.random() * 2 - 1,
        v: Math.random() * 2 - 1,
        w: Math.random() * 2 - 1,
      };
      
      for (let iter = 0; iter < maxIterations; iter++) {
        const grad = this.computeDensityGradient(current);
        const gradMag = Math.sqrt(grad.x * grad.x + grad.y * grad.y + grad.z * grad.z);
        if (gradMag < tolerance) break;
        
        current = {
          u: Math.max(-1, Math.min(1, current.u + stepSize * grad.x / gradMag)),
          v: Math.max(-1, Math.min(1, current.v + stepSize * grad.y / gradMag)),
          w: Math.max(-1, Math.min(1, current.w + stepSize * grad.z / gradMag)),
        };
      }
      
      const isNew = !maxima.some(m => euclideanDistance3D(m, current) < 0.1);
      if (isNew) {
        maxima.push(current);
      }
    }
    
    return maxima;
  }
  
  getTotalMass(): number {
    return this.massPoints.reduce((sum, p) => sum + p.mass, 0);
  }
  
  getCenterOfMass(): ManifoldCoordinate {
    if (this.massPoints.length === 0) {
      return { u: 0, v: 0, w: 0 };
    }
    
    let totalMass = 0;
    let weightedU = 0;
    let weightedV = 0;
    let weightedW = 0;
    
    for (const point of this.massPoints) {
      totalMass += point.mass;
      weightedU += point.mass * point.position.u;
      weightedV += point.mass * point.position.v;
      weightedW += point.mass * point.position.w;
    }
    
    return {
      u: weightedU / totalMass,
      v: weightedV / totalMass,
      w: weightedW / totalMass,
    };
  }
  
  private positionToCacheKey(pos: ManifoldCoordinate): string {
    const precision = 1000;
    const u = Math.round(pos.u * precision);
    const v = Math.round(pos.v * precision);
    const w = Math.round(pos.w * precision);
    return `${u},${v},${w}`;
  }
  
  private invalidateCache(): void {
    this.densityCache.clear();
  }
  
  getCacheStats(): { hits: number; misses: number; size: number; hitRate: number } {
    const total = this.cacheHits + this.cacheMisses;
    return {
      hits: this.cacheHits,
      misses: this.cacheMisses,
      size: this.densityCache.size,
      hitRate: total > 0 ? this.cacheHits / total : 0,
    };
  }
  
  toJSON(): { config: DensityFieldConfig; massPoints: MassPoint[] } {
    return {
      config: this.config,
      massPoints: this.massPoints,
    };
  }
  
  static fromJSON(data: { config: DensityFieldConfig; massPoints: MassPoint[] }): DensityField {
    return new DensityField(data.config, data.massPoints);
  }
}

export function createDensityField(
  config?: Partial<DensityFieldConfig>,
  initialMasses?: MassPoint[]
): DensityField {
  return new DensityField(config, initialMasses);
}

export function massPointsFromLegacy(
  legacyPoints: Array<{ coordinates: ManifoldCoordinate; mass: number; id?: string }>
): MassPoint[] {
  return legacyPoints.map(p => ({
    position: p.coordinates,
    mass: p.mass,
    id: p.id,
    source: 'VISIT' as const,
  }));
}
