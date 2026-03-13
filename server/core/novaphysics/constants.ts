/**
 * NovaPhysics Constants
 * 
 * THE SIX LAWS OF NOVAPHYSICS:
 * 1. Conservation of Energy — Every thought has a price
 * 2. Entropy Increase — Representations degrade
 * 3. Causality — Actions have delayed consequences
 * 4. Locality — Information travels through space
 * 5. Irreversibility — Time flows one direction
 * 6. Resistance — The world pushes back
 */

export const NOVAPHYSICS_CONSTANTS = {
  version: '1.0.0',
  
  cost: {
    perFlop: 0.001,
    perByte: 0.0001,
    perMessage: 0.01,
    perStateChange: 0.05,
    perSecond: 0.01,
  },
  
  entropy: {
    decayRate: 0.01,
    maintenanceMultiplier: 0.1,
  },
  
  constitutional: {
    lambda: 10.0,
    warningMultiplier: 0.1,
    violationMultiplier: 1.0,
    criticalMultiplier: 10.0,
  },
  
  resistanceWeights: {
    entropy: 0.1,
    temporal: 0.2,
    scarcity: 0.3,
    external: 0.4,
    hardware: 0.0,
    social: 0.0,
    market: 0.0,
  },
  
  thresholds: {
    euclidean: 0.05,
    quasi: 0.40,
  },
};

export type NovaPhysicsConstants = typeof NOVAPHYSICS_CONSTANTS;
