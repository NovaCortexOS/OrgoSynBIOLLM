/**
 * DENSITY FIELD — Mass Distribution in Semantic Space
 * 
 * This module computes the continuous mass density field ρ(x) from
 * discrete mass points. The density field is the bridge between
 * letter-mass (atomic) and the metric tensor (geometry).
 * 
 * Physics: ρ(x) = Σᵢ mᵢ · K(||x - xᵢ|| / σ)
 * 
 * Where K is a smoothing kernel (Gaussian) and σ controls spread.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

import type { ManifoldCoordinate, Vector3D } from './spatial-types';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Density field parameters
 */
export interface DensityFieldConfig {
  /** σ: How far each mass point's influence spreads */
  readonly sigma: number;
  
  /** Cutoff distance (beyond this, contribution is negligible) */
  readonly cutoffRadius: number;
  
  /** Minimum density (prevents division by zero) */
  readonly minDensity: number;
  
  /** Maximum density (caps extreme accumulation) */
  readonly maxDensity: number;
}

/**
 * Default configuration
 * 
 * σ = 0.3 means each mass spreads over ~30% of the unit cube
 * Cutoff at 3σ captures 99.7% of the Gaussian
 */
export const DEFAULT_DENSITY_CONFIG: DensityFieldConfig = {
  sigma: 0.3,
  cutoffRadius: 0.9,  // 3 × sigma
  minDensity: 0.001,
  maxDensity: 100.0,
} as const;

// =============================================================================
// MASS POINT INTERFACE
// =============================================================================

/**
 * A point mass in the manifold
 * 
 * This can come from:
 * - A crystallized protein (computed from letter content)
 * - A training basin (legacy: visit count × critic)
 * - A query embedding (incoming stress-energy)
 */
export interface MassPoint {
  /** Position in (u, v, w) space */
  readonly position: ManifoldCoordinate;
  
  /** Semantic mass (from letter content or legacy formula) */
  readonly mass: number;
  
  /** Optional identifier */
  readonly id?: string;
  
  /** Optional: source of this mass (for debugging) */
  readonly source?: 'LETTER' | 'VISIT' | 'PROTEIN' | 'QUERY' | 'SECTOR';
}

// =============================================================================
// KERNEL FUNCTIONS
// =============================================================================

/**
 * Gaussian kernel: K(r) = exp(-r² / 2)
 * 
 * This is the default smoothing kernel. Properties:
 * - Smooth and infinitely differentiable
 * - Radially symmetric
 * - K(0) = 1, K(∞) → 0
 */
export function gaussianKernel(r: number): number {
  return Math.exp(-r * r / 2);
}

/**
 * Derivative of Gaussian kernel: dK/dr = -r × exp(-r² / 2)
 * 
 * Needed for computing density gradient
 */
export function gaussianKernelDerivative(r: number): number {
  return -r * Math.exp(-r * r / 2);
}

/**
 * Wendland C2 kernel (alternative: compact support)
 * 
 * K(r) = (1 - r)⁴ × (4r + 1) for r < 1, else 0
 * 
 * Useful if you want strictly local influence
 */
export function wendlandKernel(r: number): number {
  if (r >= 1) return 0;
  const oneMinusR = 1 - r;
  return oneMinusR * oneMinusR * oneMinusR * oneMinusR * (4 * r + 1);
}

// =============================================================================
// DISTANCE FUNCTIONS
// =============================================================================

/**
 * Euclidean distance between two coordinates
 */
export function euclideanDistance3D(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Squared Euclidean distance (faster when you don't need actual distance)
 */
export function euclideanDistanceSquared3D(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const dw = b.w - a.w;
  return du * du + dv * dv + dw * dw;
}

/**
 * Direction vector from a to b (unnormalized)
 */
export function directionVector3D(from: ManifoldCoordinate, to: ManifoldCoordinate): Vector3D {
  return {
    x: to.u - from.u,
    y: to.v - from.v,
    z: to.w - from.w,
  };
}

// =============================================================================
// DENSITY FIELD CLASS
// =============================================================================

/**
 * DensityField — Computes and caches mass density
 * 
 * The density field is the foundation of Einstein geodesics:
 * ρ(x) → λ(x) → gᵢⱼ(x) → Γᵢⱼᵏ(x) → geodesic motion
 */
export class DensityField {
  private readonly config: DensityFieldConfig;
  private massPoints: MassPoint[];
  
  // Cache for expensive computations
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
  
  // ==========================================================================
  // MASS POINT MANAGEMENT
  // ==========================================================================
  
  /**
   * Add a mass point to the field
   */
  addMassPoint(point: MassPoint): void {
    this.massPoints.push(point);
    this.invalidateCache();
  }
  
  /**
   * Add multiple mass points
   */
  addMassPoints(points: MassPoint[]): void {
    this.massPoints.push(...points);
    this.invalidateCache();
  }
  
  /**
   * Remove a mass point by id
   */
  removeMassPoint(id: string): boolean {
    const idx = this.massPoints.findIndex(p => p.id === id);
    if (idx >= 0) {
      this.massPoints.splice(idx, 1);
      this.invalidateCache();
      return true;
    }
    return false;
  }
  
  /**
   * Clear all mass points
   */
  clear(): void {
    this.massPoints = [];
    this.invalidateCache();
  }
  
  /**
   * Get all mass points (read-only)
   */
  getMassPoints(): readonly MassPoint[] {
    return this.massPoints;
  }
  
  /**
   * Get mass points within radius of a position
   */
  getMassPointsInRadius(position: ManifoldCoordinate, radius: number): MassPoint[] {
    return this.massPoints.filter(point => {
      const dist = euclideanDistance3D(position, point.position);
      return dist <= radius;
    });
  }
  
  // ==========================================================================
  // DENSITY COMPUTATION
  // ==========================================================================
  
  /**
   * Compute density at a position
   * 
   * ρ(x) = Σᵢ mᵢ · K(||x - xᵢ|| / σ)
   * 
   * Uses Gaussian kernel with cutoff for efficiency
   */
  computeDensity(position: ManifoldCoordinate): number {
    // Check cache first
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
      
      // Skip if beyond cutoff
      if (dist > cutoffRadius) continue;
      
      // Normalized distance
      const r = dist / sigma;
      
      // Kernel contribution
      const contribution = point.mass * gaussianKernel(r);
      density += contribution;
    }
    
    // Clamp to bounds
    density = Math.max(minDensity, Math.min(maxDensity, density));
    
    // Cache result
    this.densityCache.set(cacheKey, density);
    
    return density;
  }
  
  /**
   * Compute density gradient at a position
   * 
   * ∇ρ(x) = Σᵢ mᵢ · (dK/dr) × (x - xᵢ) / (σ × ||x - xᵢ||)
   * 
   * Returns the direction of increasing density
   */
  computeDensityGradient(position: ManifoldCoordinate): Vector3D {
    const { sigma, cutoffRadius } = this.config;
    
    let gradU = 0;
    let gradV = 0;
    let gradW = 0;
    
    for (const point of this.massPoints) {
      const dist = euclideanDistance3D(position, point.position);
      
      // Skip if at same position or beyond cutoff
      if (dist < 1e-10 || dist > cutoffRadius) continue;
      
      // Normalized distance
      const r = dist / sigma;
      
      // Kernel derivative
      const dKdr = gaussianKernelDerivative(r);
      
      // Direction from point to position
      const dir = directionVector3D(point.position, position);
      
      // Scale factor: (dK/dr) × m / (σ × dist)
      const scale = point.mass * dKdr / (sigma * dist);
      
      gradU += scale * dir.x;
      gradV += scale * dir.y;
      gradW += scale * dir.z;
    }
    
    return { x: gradU, y: gradV, z: gradW };
  }
  
  /**
   * Compute density at multiple positions (batch)
   */
  computeDensityBatch(positions: ManifoldCoordinate[]): number[] {
    return positions.map(pos => this.computeDensity(pos));
  }
  
  // ==========================================================================
  // FIELD ANALYSIS
  // ==========================================================================
  
  /**
   * Find local maxima of density (gravity well centers)
   * 
   * Uses gradient ascent from sample points
   */
  findDensityMaxima(
    sampleCount: number = 100,
    maxIterations: number = 50,
    stepSize: number = 0.01
  ): ManifoldCoordinate[] {
    const maxima: ManifoldCoordinate[] = [];
    const tolerance = 0.001;
    
    // Generate sample starting points
    for (let i = 0; i < sampleCount; i++) {
      // Random starting point in [-1, 1]³
      let current: ManifoldCoordinate = {
        u: Math.random() * 2 - 1,
        v: Math.random() * 2 - 1,
        w: Math.random() * 2 - 1,
      };
      
      // Gradient ascent
      for (let iter = 0; iter < maxIterations; iter++) {
        const grad = this.computeDensityGradient(current);
        const gradMag = Math.sqrt(grad.x * grad.x + grad.y * grad.y + grad.z * grad.z);
        
        if (gradMag < tolerance) break;
        
        // Step in gradient direction
        current = {
          u: Math.max(-1, Math.min(1, current.u + stepSize * grad.x / gradMag)),
          v: Math.max(-1, Math.min(1, current.v + stepSize * grad.y / gradMag)),
          w: Math.max(-1, Math.min(1, current.w + stepSize * grad.z / gradMag)),
        };
      }
      
      // Check if this maximum is new (not too close to existing ones)
      const isNew = !maxima.some(m => euclideanDistance3D(m, current) < 0.1);
      if (isNew) {
        maxima.push(current);
      }
    }
    
    return maxima;
  }
  
  /**
   * Get total mass in the field
   */
  getTotalMass(): number {
    return this.massPoints.reduce((sum, p) => sum + p.mass, 0);
  }
  
  /**
   * Get center of mass
   */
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
  
  // ==========================================================================
  // CACHE MANAGEMENT
  // ==========================================================================
  
  private positionToCacheKey(pos: ManifoldCoordinate): string {
    // Round to 3 decimal places for cache key
    const precision = 1000;
    const u = Math.round(pos.u * precision);
    const v = Math.round(pos.v * precision);
    const w = Math.round(pos.w * precision);
    return `${u},${v},${w}`;
  }
  
  private invalidateCache(): void {
    this.densityCache.clear();
  }
  
  /**
   * Get cache statistics
   */
  getCacheStats(): { hits: number; misses: number; size: number; hitRate: number } {
    const total = this.cacheHits + this.cacheMisses;
    return {
      hits: this.cacheHits,
      misses: this.cacheMisses,
      size: this.densityCache.size,
      hitRate: total > 0 ? this.cacheHits / total : 0,
    };
  }
  
  // ==========================================================================
  // SERIALIZATION
  // ==========================================================================
  
  /**
   * Export field state
   */
  export(): { config: DensityFieldConfig; massPoints: MassPoint[] } {
    return {
      config: this.config,
      massPoints: [...this.massPoints],
    };
  }
  
  /**
   * Import field state
   */
  import(data: { config?: Partial<DensityFieldConfig>; massPoints: MassPoint[] }): void {
    if (data.config) {
      Object.assign(this.config, data.config);
    }
    this.massPoints = [...data.massPoints];
    this.invalidateCache();
  }
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a new density field
 */
export function createDensityField(
  config?: Partial<DensityFieldConfig>,
  initialMasses?: MassPoint[]
): DensityField {
  return new DensityField(config, initialMasses);
}

/**
 * Create mass points from legacy semantic mass entries
 * 
 * Bridge function to convert existing visit-based masses
 */
export function massPointsFromLegacy(
  entries: Array<{
    address: string;
    coordinates: { u: number; v: number };
    mass: number;
  }>,
  defaultW: number = 0
): MassPoint[] {
  return entries.map(entry => ({
    position: {
      u: entry.coordinates.u,
      v: entry.coordinates.v,
      w: defaultW,
    },
    mass: entry.mass,
    id: entry.address,
    source: 'VISIT' as const,
  }));
}
