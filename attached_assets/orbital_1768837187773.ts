/**
 * BioLLM Unified Geometry — Orbitals
 * 
 * Quantum-inspired probability distributions over cognitive states.
 * An orbital represents UNCERTAINTY about the current cognitive state —
 * the system hasn't "collapsed" to a definite position yet.
 * 
 * Key Insight: Cognition proceeds through probability clouds, not points.
 * Measurement (decision-making) collapses the orbital to a definite state.
 * 
 * The Hamiltonian includes the total potential field, so orbitals
 * naturally concentrate near potential wells (attractors).
 * 
 * Schrödinger-like evolution: iℏ ∂ψ/∂t = Ĥψ
 * Where Ĥ = -(ℏ²/2m)∇² + Φ(x)
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Orbital,
  HamiltonianParams,
} from '../types';

import {
  coord,
  tangent,
  distance,
  distanceSquared,
  magnitude,
  subCoord,
  addCoord,
  scaleCoord,
  addTangent,
  scaleTangent,
  coordToTangent,
  CONSTITUTIONAL_CENTER,
} from '../manifold/vector-math';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Cognitive Planck constant (uncertainty scale) */
const HBAR = 0.05;

/** Default effective mass */
const DEFAULT_MASS = 1.0;

/** Minimum orbital width (prevents collapse to delta function) */
const MIN_ORBITAL_WIDTH = 0.01;

/** Maximum orbital width (prevents infinite spread) */
const MAX_ORBITAL_WIDTH = 0.5;

/** Numerical integration resolution */
const INTEGRATION_RESOLUTION = 20;

// ═══════════════════════════════════════════════════════════════════════════
// WAVEFUNCTION TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Gaussian orbital parameters.
 * 
 * ψ(x) = A · exp(-|x - μ|² / (2σ²))
 */
interface GaussianOrbitalParams {
  /** Center (mean) of the orbital */
  center: ManifoldCoordinate;
  
  /** Width (standard deviation) */
  width: number;
  
  /** Amplitude (for normalization) */
  amplitude: number;
  
  /** Phase (for dynamics) */
  phase: number;
  
  /** Momentum (for dynamics) */
  momentum: TangentVector;
}

/**
 * Superposition of Gaussian orbitals.
 */
interface OrbitalSuperposition {
  components: GaussianOrbitalParams[];
  weights: number[];
}

// ═══════════════════════════════════════════════════════════════════════════
// GAUSSIAN ORBITAL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute Gaussian amplitude at a point.
 */
function gaussianAmplitude(x: ManifoldCoordinate, params: GaussianOrbitalParams): number {
  const d2 = distanceSquared(x, params.center);
  const sigma2 = params.width * params.width;
  return params.amplitude * Math.exp(-d2 / (2 * sigma2));
}

/**
 * Compute probability density |ψ(x)|².
 */
function gaussianDensity(x: ManifoldCoordinate, params: GaussianOrbitalParams): number {
  const amp = gaussianAmplitude(x, params);
  return amp * amp;
}

/**
 * Compute normalization factor for a Gaussian.
 */
function computeNormalization(width: number): number {
  // In 3D: ∫ exp(-r²/σ²) d³r = (√π·σ)³
  const sqrt_pi = Math.sqrt(Math.PI);
  return 1 / (width * sqrt_pi) ** 3;
}

/**
 * Create a normalized Gaussian orbital.
 */
function createGaussianParams(
  center: ManifoldCoordinate,
  width: number,
  momentum?: TangentVector
): GaussianOrbitalParams {
  const clampedWidth = Math.max(MIN_ORBITAL_WIDTH, Math.min(MAX_ORBITAL_WIDTH, width));
  const norm = Math.sqrt(computeNormalization(clampedWidth));
  
  return {
    center,
    width: clampedWidth,
    amplitude: norm,
    phase: 0,
    momentum: momentum || tangent(0, 0, 0),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// ORBITAL EVOLUTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Evolve a Gaussian orbital under free-particle dynamics.
 * 
 * The width spreads over time according to:
 *   σ(t)² = σ₀² + (ℏt/m)²/σ₀²
 */
function evolveGaussianFree(
  params: GaussianOrbitalParams,
  dt: number,
  hamiltonianParams: HamiltonianParams
): GaussianOrbitalParams {
  const { hbar, mass } = hamiltonianParams;
  
  // Spreading term
  const spreadRate = hbar / (mass * params.width);
  const newWidth2 = params.width * params.width + (spreadRate * dt) ** 2;
  const newWidth = Math.sqrt(newWidth2);
  
  // Center propagation (follows momentum)
  const newCenter = addCoord(
    params.center,
    scaleCoord(
      { u: params.momentum.du, v: params.momentum.dv, w: params.momentum.dw },
      dt / mass
    )
  );
  
  // Phase evolution
  const energy = 0.5 * mass * magnitude(params.momentum) ** 2;
  const newPhase = params.phase - energy * dt / hbar;
  
  return {
    ...params,
    center: clampToManifold(newCenter),
    width: Math.min(MAX_ORBITAL_WIDTH, newWidth),
    phase: newPhase % (2 * Math.PI),
    amplitude: Math.sqrt(computeNormalization(newWidth)),
  };
}

/**
 * Apply potential-induced phase rotation.
 */
function applyPotentialPhase(
  params: GaussianOrbitalParams,
  potential: number,
  dt: number,
  hbar: number
): GaussianOrbitalParams {
  const phaseShift = -potential * dt / hbar;
  return {
    ...params,
    phase: (params.phase + phaseShift) % (2 * Math.PI),
  };
}

/**
 * Apply potential gradient as a "force" on the orbital.
 * 
 * F = -∇Φ shifts the momentum of the wavepacket.
 */
function applyPotentialGradient(
  params: GaussianOrbitalParams,
  gradient: TangentVector,
  dt: number
): GaussianOrbitalParams {
  // dp/dt = -∇Φ
  const momentumKick = scaleTangent(gradient, -dt);
  const newMomentum = addTangent(params.momentum, momentumKick);
  
  return {
    ...params,
    momentum: newMomentum,
  };
}

/**
 * Clamp coordinate to manifold bounds [0,1]³.
 */
function clampToManifold(x: ManifoldCoordinate): ManifoldCoordinate {
  return coord(
    Math.max(0, Math.min(1, x.u)),
    Math.max(0, Math.min(1, x.v)),
    Math.max(0, Math.min(1, x.w))
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// ORBITAL IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a Gaussian orbital centered at a point.
 */
export function createGaussianOrbital(
  center: ManifoldCoordinate,
  width: number = 0.1,
  momentum?: TangentVector
): Orbital {
  const params = createGaussianParams(center, width, momentum);
  return buildGaussianOrbital(params);
}

function buildGaussianOrbital(params: GaussianOrbitalParams): Orbital {
  return {
    density(x: ManifoldCoordinate): number {
      return gaussianDensity(x, params);
    },
    
    expectation(): ManifoldCoordinate {
      // For a Gaussian, expectation = center
      return params.center;
    },
    
    variance(): number {
      // For a Gaussian, variance = σ² (same in all directions)
      return params.width * params.width;
    },
    
    energy(): number {
      // Kinetic energy from momentum + potential approximation at center
      const kineticEnergy = 0.5 * magnitude(params.momentum) ** 2;
      // Ground state energy contribution from confinement
      const groundStateEnergy = 3 * HBAR * HBAR / (4 * params.width * params.width);
      return kineticEnergy + groundStateEnergy;
    },
    
    collapse(): ManifoldCoordinate {
      // Sample from the Gaussian distribution
      return sampleGaussian(params);
    },
  };
}

/**
 * Sample a point from a Gaussian distribution (Box-Muller transform).
 */
function sampleGaussian(params: GaussianOrbitalParams): ManifoldCoordinate {
  // Generate three independent Gaussian samples
  const u1 = Math.random();
  const u2 = Math.random();
  const u3 = Math.random();
  const u4 = Math.random();
  const u5 = Math.random();
  const u6 = Math.random();
  
  // Box-Muller transform
  const z1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  const z2 = Math.sqrt(-2 * Math.log(u3)) * Math.cos(2 * Math.PI * u4);
  const z3 = Math.sqrt(-2 * Math.log(u5)) * Math.cos(2 * Math.PI * u6);
  
  // Scale by width and shift by center
  const sampled = coord(
    params.center.u + z1 * params.width,
    params.center.v + z2 * params.width,
    params.center.w + z3 * params.width
  );
  
  // Clamp to manifold bounds
  return clampToManifold(sampled);
}

// ═══════════════════════════════════════════════════════════════════════════
// SUPERPOSITION ORBITAL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create an orbital from a superposition of Gaussians.
 */
export function createSuperpositionOrbital(
  centers: ManifoldCoordinate[],
  widths: number[],
  weights?: number[]
): Orbital {
  if (centers.length === 0) {
    throw new Error('Superposition requires at least one component');
  }
  
  const effectiveWeights = weights || centers.map(() => 1 / centers.length);
  
  // Normalize weights
  const totalWeight = effectiveWeights.reduce((s, w) => s + w, 0);
  const normalizedWeights = effectiveWeights.map(w => w / totalWeight);
  
  const components = centers.map((center, i) => 
    createGaussianParams(center, widths[i] || 0.1)
  );
  
  return buildSuperpositionOrbital({ components, weights: normalizedWeights });
}

function buildSuperpositionOrbital(superposition: OrbitalSuperposition): Orbital {
  const { components, weights } = superposition;
  
  return {
    density(x: ManifoldCoordinate): number {
      // |ψ_total|² ≈ Σᵢ wᵢ |ψᵢ|² (incoherent sum for simplicity)
      let totalDensity = 0;
      for (let i = 0; i < components.length; i++) {
        totalDensity += weights[i] * gaussianDensity(x, components[i]);
      }
      return totalDensity;
    },
    
    expectation(): ManifoldCoordinate {
      // Weighted average of centers
      let u = 0, v = 0, w = 0;
      for (let i = 0; i < components.length; i++) {
        u += weights[i] * components[i].center.u;
        v += weights[i] * components[i].center.v;
        w += weights[i] * components[i].center.w;
      }
      return coord(u, v, w);
    },
    
    variance(): number {
      // Compute total variance (includes spread of centers)
      const mean = this.expectation();
      let variance = 0;
      
      for (let i = 0; i < components.length; i++) {
        // Variance of each component
        const componentVariance = components[i].width ** 2;
        // Distance of center from mean
        const d2 = distanceSquared(components[i].center, mean);
        // Total contribution
        variance += weights[i] * (componentVariance + d2);
      }
      
      return variance;
    },
    
    energy(): number {
      // Weighted sum of component energies
      let energy = 0;
      for (let i = 0; i < components.length; i++) {
        const kineticEnergy = 0.5 * magnitude(components[i].momentum) ** 2;
        const groundStateEnergy = 3 * HBAR * HBAR / (4 * components[i].width ** 2);
        energy += weights[i] * (kineticEnergy + groundStateEnergy);
      }
      return energy;
    },
    
    collapse(): ManifoldCoordinate {
      // First, sample which component to collapse to
      const r = Math.random();
      let cumulative = 0;
      let selectedIndex = 0;
      
      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (r < cumulative) {
          selectedIndex = i;
          break;
        }
      }
      
      // Then sample from that component
      return sampleGaussian(components[selectedIndex]);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EVOLVING ORBITAL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * An orbital that can be evolved over time.
 */
export interface EvolvingOrbital extends Orbital {
  /** Evolve the orbital for a time step under a potential */
  evolve(
    dt: number,
    potentialAt: (x: ManifoldCoordinate) => number,
    gradientAt: (x: ManifoldCoordinate) => TangentVector,
    hamiltonianParams?: HamiltonianParams
  ): EvolvingOrbital;
  
  /** Get the underlying Gaussian parameters */
  getParams(): GaussianOrbitalParams;
  
  /** Get current momentum */
  getMomentum(): TangentVector;
  
  /** Focus the orbital (reduce width) */
  focus(factor: number): EvolvingOrbital;
  
  /** Spread the orbital (increase width) */
  spread(factor: number): EvolvingOrbital;
}

/**
 * Create an evolving Gaussian orbital.
 */
export function createEvolvingOrbital(
  center: ManifoldCoordinate,
  width: number = 0.1,
  momentum?: TangentVector
): EvolvingOrbital {
  const params = createGaussianParams(center, width, momentum);
  return buildEvolvingOrbital(params);
}

function buildEvolvingOrbital(params: GaussianOrbitalParams): EvolvingOrbital {
  const base = buildGaussianOrbital(params);
  
  return {
    ...base,
    
    evolve(
      dt: number,
      potentialAt: (x: ManifoldCoordinate) => number,
      gradientAt: (x: ManifoldCoordinate) => TangentVector,
      hamiltonianParams: HamiltonianParams = { hbar: HBAR, mass: DEFAULT_MASS }
    ): EvolvingOrbital {
      // Free evolution (spreading + translation)
      let evolved = evolveGaussianFree(params, dt, hamiltonianParams);
      
      // Potential-induced momentum change
      const gradient = gradientAt(evolved.center);
      evolved = applyPotentialGradient(evolved, gradient, dt);
      
      // Potential-induced phase shift
      const potential = potentialAt(evolved.center);
      evolved = applyPotentialPhase(evolved, potential, dt, hamiltonianParams.hbar);
      
      return buildEvolvingOrbital(evolved);
    },
    
    getParams(): GaussianOrbitalParams {
      return { ...params };
    },
    
    getMomentum(): TangentVector {
      return params.momentum;
    },
    
    focus(factor: number): EvolvingOrbital {
      const newWidth = Math.max(MIN_ORBITAL_WIDTH, params.width / factor);
      const newParams = {
        ...params,
        width: newWidth,
        amplitude: Math.sqrt(computeNormalization(newWidth)),
      };
      return buildEvolvingOrbital(newParams);
    },
    
    spread(factor: number): EvolvingOrbital {
      const newWidth = Math.min(MAX_ORBITAL_WIDTH, params.width * factor);
      const newParams = {
        ...params,
        width: newWidth,
        amplitude: Math.sqrt(computeNormalization(newWidth)),
      };
      return buildEvolvingOrbital(newParams);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// ORBITAL UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute the overlap between two orbitals.
 * 
 * <ψ₁|ψ₂> = ∫ ψ₁*(x) ψ₂(x) d³x
 */
export function computeOrbitalOverlap(
  orbital1: Orbital,
  orbital2: Orbital,
  resolution: number = INTEGRATION_RESOLUTION
): number {
  let overlap = 0;
  const dx = 1 / resolution;
  const dV = dx * dx * dx;
  
  for (let i = 0; i < resolution; i++) {
    for (let j = 0; j < resolution; j++) {
      for (let k = 0; k < resolution; k++) {
        const x = coord(
          (i + 0.5) / resolution,
          (j + 0.5) / resolution,
          (k + 0.5) / resolution
        );
        
        // For real wavefunctions, overlap is just product of amplitudes
        const d1 = Math.sqrt(orbital1.density(x));
        const d2 = Math.sqrt(orbital2.density(x));
        overlap += d1 * d2 * dV;
      }
    }
  }
  
  return overlap;
}

/**
 * Compute the probability of finding the orbital in a region.
 */
export function computeProbabilityInRegion(
  orbital: Orbital,
  center: ManifoldCoordinate,
  radius: number,
  resolution: number = INTEGRATION_RESOLUTION
): number {
  let probability = 0;
  const dx = 1 / resolution;
  const dV = dx * dx * dx;
  
  for (let i = 0; i < resolution; i++) {
    for (let j = 0; j < resolution; j++) {
      for (let k = 0; k < resolution; k++) {
        const x = coord(
          (i + 0.5) / resolution,
          (j + 0.5) / resolution,
          (k + 0.5) / resolution
        );
        
        if (distance(x, center) <= radius) {
          probability += orbital.density(x) * dV;
        }
      }
    }
  }
  
  return probability;
}

/**
 * Create an orbital concentrated in a potential well.
 * 
 * The width is determined by the potential curvature (harmonic oscillator).
 */
export function createWellOrbital(
  wellCenter: ManifoldCoordinate,
  potentialStrength: number,
  mass: number = DEFAULT_MASS
): Orbital {
  // Harmonic oscillator ground state width: σ = √(ℏ/(mω))
  // where ω = √(k/m) and k ≈ potentialStrength
  const omega = Math.sqrt(potentialStrength / mass);
  const width = Math.sqrt(HBAR / (mass * omega));
  
  return createGaussianOrbital(wellCenter, width);
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  HBAR,
  DEFAULT_MASS,
  MIN_ORBITAL_WIDTH,
  MAX_ORBITAL_WIDTH,
  GaussianOrbitalParams,
  OrbitalSuperposition,
};
