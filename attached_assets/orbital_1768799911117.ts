/**
 * BioLLM — Orbitals (Quantum-Inspired Probability Distributions)
 * Represents cognitive uncertainty over the manifold
 */

import { ManifoldCoordinate, TangentVector, Orbital, HamiltonianParams } from '../types';
import { coord, distance, addCoord, scaleCoord, subCoord, CONSTITUTIONAL_CENTER } from '../manifold/vector-math';
import { computeConstitutionalPotential } from '../constitution/constitutional-field';

const DEFAULT_HBAR = 0.1;
const DEFAULT_MASS = 1.0;

export interface GaussianOrbital extends Orbital {
  center: ManifoldCoordinate;
  width: number;
  energyLevel: number;
}

export function createGroundStateOrbital(width: number = 0.15): GaussianOrbital {
  return {
    center: CONSTITUTIONAL_CENTER,
    width,
    energyLevel: 0,
    
    density(x: ManifoldCoordinate): number {
      const d = distance(x, this.center);
      const norm = 1 / (Math.pow(2 * Math.PI, 1.5) * Math.pow(this.width, 3));
      return norm * Math.exp(-d * d / (2 * this.width * this.width));
    },
    
    expectation(): ManifoldCoordinate {
      return this.center;
    },
    
    variance(): number {
      return this.width * this.width;
    },
    
    energy(): number {
      return computeConstitutionalPotential(this.center) + 
             (3 * DEFAULT_HBAR * DEFAULT_HBAR) / (4 * DEFAULT_MASS * this.width * this.width);
    },
    
    collapse(): ManifoldCoordinate {
      // Sample from Gaussian distribution
      const u1 = Math.random(), u2 = Math.random(), u3 = Math.random();
      const v1 = Math.random(), v2 = Math.random(), v3 = Math.random();
      
      const boxMuller = (u: number, v: number) => 
        Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      
      return {
        u: Math.max(0, Math.min(1, this.center.u + this.width * boxMuller(u1, v1))),
        v: Math.max(0, Math.min(1, this.center.v + this.width * boxMuller(u2, v2))),
        w: Math.max(0, Math.min(1, this.center.w + this.width * boxMuller(u3, v3))),
      };
    },
  };
}

export function createExcitedOrbital(level: number, baseWidth: number = 0.15): GaussianOrbital {
  const excitedWidth = baseWidth * (1 + level * 0.3);
  const orbital = createGroundStateOrbital(excitedWidth);
  orbital.energyLevel = level;
  return orbital;
}

export interface SuperpositionOrbital extends Orbital {
  components: { orbital: Orbital; amplitude: number }[];
}

export function createChamberSuperposition(
  civicAmp: number,
  scientificAmp: number,
  creativeAmp: number
): SuperpositionOrbital {
  // Normalize amplitudes
  const norm = Math.sqrt(civicAmp**2 + scientificAmp**2 + creativeAmp**2);
  const a1 = civicAmp / norm;
  const a2 = scientificAmp / norm;
  const a3 = creativeAmp / norm;
  
  const civicOrbital = createGroundStateOrbital(0.12);
  civicOrbital.center = coord(0.2, 0.6, 0.8);
  
  const scientificOrbital = createGroundStateOrbital(0.12);
  scientificOrbital.center = coord(0.8, 0.3, 0.5);
  
  const creativeOrbital = createGroundStateOrbital(0.12);
  creativeOrbital.center = coord(0.5, 0.8, 0.3);
  
  const components = [
    { orbital: civicOrbital, amplitude: a1 },
    { orbital: scientificOrbital, amplitude: a2 },
    { orbital: creativeOrbital, amplitude: a3 },
  ];
  
  return {
    components,
    
    density(x: ManifoldCoordinate): number {
      let total = 0;
      for (const { orbital, amplitude } of components) {
        total += amplitude * amplitude * orbital.density(x);
      }
      return total;
    },
    
    expectation(): ManifoldCoordinate {
      let u = 0, v = 0, w = 0;
      for (const { orbital, amplitude } of components) {
        const exp = orbital.expectation();
        const weight = amplitude * amplitude;
        u += exp.u * weight;
        v += exp.v * weight;
        w += exp.w * weight;
      }
      return coord(u, v, w);
    },
    
    variance(): number {
      return components.reduce((sum, { orbital, amplitude }) => 
        sum + amplitude * amplitude * orbital.variance(), 0);
    },
    
    energy(): number {
      return components.reduce((sum, { orbital, amplitude }) => 
        sum + amplitude * amplitude * orbital.energy(), 0);
    },
    
    collapse(): ManifoldCoordinate {
      // Choose component probabilistically
      const r = Math.random();
      let cumulative = 0;
      for (const { orbital, amplitude } of components) {
        cumulative += amplitude * amplitude;
        if (r < cumulative) return orbital.collapse();
      }
      return components[components.length - 1].orbital.collapse();
    },
  };
}

export function evolveOrbital(orbital: GaussianOrbital, dt: number, params: HamiltonianParams): GaussianOrbital {
  // Simplified evolution: width spreads, center drifts toward lower potential
  const grad = computeConstitutionalPotential(orbital.center);
  const spreadRate = params.hbar / (2 * params.mass * orbital.width);
  
  return {
    ...orbital,
    width: orbital.width + spreadRate * dt * 0.01,
    center: orbital.center, // In full impl, would drift
  };
}
