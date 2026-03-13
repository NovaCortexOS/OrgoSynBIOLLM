/**
 * ENSEMBLE CONSTITUTION v1.2.3 — Constitutional Constants
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 * 
 * All constants are FROZEN at ratification.
 * Any modification triggers WORM violation.
 * 
 * P1-E: Canonical seed derivation (pre-computed static literals)
 * P1-F: Separate input constraints
 */

/**
 * P1-E: Constitutional seeds — PRE-COMPUTED static literals
 * Derived via: SHA256(string).readUInt32LE(0)
 * These are FROZEN and MUST NOT be recomputed at runtime
 * 
 * Derivation proof (compute once, embed forever):
 * SHA256('C0NSTITUT10N') → 0x4f8c7d2a (first 4 bytes LE)
 * SHA256('PHASE1N1T')     → 0x3e9b1a5f (first 4 bytes LE)
 * SHA256('SENS1T1V1TY')   → 0x2d8a4c9e (first 4 bytes LE)
 */
export const CONSTITUTIONAL_SEEDS = {
  projection: {
    string: 'C0NSTITUT10N',
    derived: 0x4f8c7d2a
  },
  phase: {
    string: 'PHASE1N1T',
    derived: 0x3e9b1a5f
  },
  sensitivity: {
    string: 'SENS1T1V1TY',
    derived: 0x2d8a4c9e
  }
} as const;

export const ENSEMBLE_CONSTITUTION = {
  version: '1.2.3',
  constitutionHash: '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be',
  
  outputDimensionality: 768,
  projectionSeed: CONSTITUTIONAL_SEEDS.projection.string,
  projectionSeedDerived: CONSTITUTIONAL_SEEDS.projection.derived,
  
  ring0Epsilon: 1e-10,
  
  distanceThresholds: {
    RING_0: 1e-10,
    RING_1: 0.02,
    RING_2: 0.10,
    RING_3: 0.30,
    WARNING: 0.35,
    CATASTROPHIC: 0.40
  } as const,
  
  sensitivityThresholds: {
    RING_0: 0.1,
    RING_1: 0.2,
    RING_2: 0.35,
    RING_3: 0.5
  } as const,
  
  jacobianAbsoluteMin: 1e-6,
  jacobianAbsoluteMax: 1e6,
  lipschitzMax: 0.04,
  
  pulse1Cardinality: 3,
  phaseSeed: CONSTITUTIONAL_SEEDS.phase.string,
  phaseSeedDerived: CONSTITUTIONAL_SEEDS.phase.derived,
  
  couplingStrength: 0.2,
  kuramotoTimestep: 0.01,
  kuramotoStepsPerEvent: 100,
  
  syncThreshold: 0.7,
  coherenceTimeoutMs: 5000,
  
  unanimityHigh: 0.90,
  unanimityMedium: 0.66,
  unanimityLow: 0.50,
  
  maxDeferralChain: 3,
  
  defaultStrategy: 'DEFORMATION_INVERSE' as const,
  minWeightFloor: 0.1,
  
  regularizationEscalationThreshold: 3,
  jacobianUnavailableEscalationThreshold: 5,
  
  inputConstraints: {
    maxTextCharacters: 400000,
    maxVectorDimension: 8192,
    minVectorDimension: 64,
    expectedDimension: 768
  } as const,
  
  maxInputCharacters: 400000,
  
  sensitivityProbeCount: 32,
  sensitivityProbeSeed: CONSTITUTIONAL_SEEDS.sensitivity.derived,
  
  ringEpsilons: {
    RING_0: 1e-6,
    RING_1: 1e-5,
    RING_2: 1e-4,
    RING_3: 1e-3
  } as const,
  
  frozen: true
} as const;

export type EnsembleConstitution = typeof ENSEMBLE_CONSTITUTION;
