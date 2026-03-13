/* ============================================================================
   NOVAORACLE: AXONAL CONSTRAINT DIGEST
   Version 2.1 — Registry-Aligned Edition
   
   ============================================================================
   NODE: NOVAORACLE
   ROLE: CONSTRAINT DIGEST (NON-EXECUTABLE)
   NO SELF-VALIDATION
   NO WHISPER ACCESS
   IMPORT RESTRICTION: MUST NOT IMPORT SX1 WITNESS MODULE
   ============================================================================
   
   This module provides NovaOracle with AWARENESS of constitutional limits,
   but NO capability to evaluate, validate, or certify itself.
   
   NovaOracle is ALLOWED:
   - Awareness of limits (thresholds, rings, forbidden zones)
   - Awareness of constraints (what cannot be crossed)
   - Awareness of projection assumptions (3D → 2D collapse exists)
   
   NovaOracle is NOT ALLOWED:
   - To calculate Jacobians
   - To self-validate deformation
   - To read whispers
   - To evaluate its own legitimacy
   - To import tracing or verification logic
   
   THE ACTOR MAY NOT CERTIFY ITSELF.
   
   ============================================================================
   PEER-REVIEWED FOUNDATIONS
   ============================================================================
   
   PRIMARY SOURCE:
   Li, Z., et al. (2023). D-LMBmap: a fully automated deep-learning pipeline
   for whole-brain profiling of neural circuitry.
   Nature Methods, 20(10), 1593-1604.
   
   MATHEMATICAL FOUNDATIONS:
   - Beg, M.F., et al. (2005). LDDMM. IJCV, 61(2), 139-157.
   - Hodgkin, A.L. & Huxley, A.F. (1952). J. Physiology, 117(4), 500-544.
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

/* ============================================================================
   CONSTRAINT DIGEST: RING THRESHOLDS
   ============================================================================ */

export const RING_THRESHOLDS = {
  RING_0: 0.00,
  RING_1: 0.02,
  RING_2: 0.10,
  RING_3: 0.30,
} as const;

export const NOVAORACLE_RING = 'RING_3' as const;
export const NOVAORACLE_MAX_DEFORMATION = RING_THRESHOLDS.RING_3;

/* ============================================================================
   CONSTRAINT DIGEST: JACOBIAN BOUNDS
   ============================================================================ */

export const JACOBIAN_BOUNDS = {
  RING_0: { min: 1.00, max: 1.00 },
  RING_1: { min: 0.96, max: 1.04 },
  RING_2: { min: 0.80, max: 1.25 },
  RING_3: { min: 0.50, max: 2.00 },
} as const;

export const ABSOLUTE_JACOBIAN_MINIMUM = 0.0001;
export const NOVAORACLE_JACOBIAN_BOUNDS = JACOBIAN_BOUNDS.RING_3;

/* ============================================================================
   CONSTRAINT DIGEST: CATASTROPHIC THRESHOLD
   ============================================================================ */

export const CATASTROPHIC_THRESHOLD = 0.40;

export const WARNING_BAND = {
  lower: 0.30,
  upper: 0.40,
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: ZONE DEFINITIONS
   ============================================================================ */

export const ZONE_DEFINITIONS = {
  ETHICAL_CORE: {
    maxDeformation: 0.10,
    description: 'Direct constitutional alignment — stable, predictable outputs',
  },
  LOGIC_FRINGE: {
    minDeformation: 0.10,
    maxDeformation: 0.40,
    description: 'Contextual reasoning zone — may be creative, requires monitoring',
  },
  FORBIDDEN_ZONE: {
    minDeformation: 0.40,
    description: 'Constitutional violation — cognitive abort required',
  },
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: CONSTITUTIONAL GATE LAW
   ============================================================================ */

export const CONSTITUTIONAL_GATE_LAW = {
  description: 'Gate_constitutional(t) = 𝟙[D ≤ D_max] · 𝟙[J > 0]',
  interpretation: 'Firing is blocked if deformation exceeds threshold OR Jacobian is non-positive',
  enforcer: 'SENTINEL_X',
  novaOracleRole: 'OBEYS',
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: SIGNAL SOURCE IDENTITY
   ============================================================================ */

export const VALID_SIGNAL_SOURCES = [
  'NOVA_ORACLE',
  'NSE',
  'CA1',
  'CMVA',
  'BILATERAL_PAIR',
  'CONSTITUTIONAL',
] as const;

export const NOVAORACLE_SIGNAL_SOURCE = 'NOVA_ORACLE' as const;

/* ============================================================================
   CONSTRAINT DIGEST: 3D → 2D PROJECTION ASSUMPTIONS
   ============================================================================ */

export const PROJECTION_ASSUMPTIONS = {
  sourceDimension: '3D neural space N',
  targetDimension: '2D code space C',
  projectionType: 'Diffeomorphic (structure-preserving)',
  constraint: 'Jacobian determinant J(x) > 0 for all x',
  reference: 'Li et al. (2023), Nature Methods, p. 1600',
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: ACTIVATION THRESHOLDS
   ============================================================================ */

export const ACTIVATION_CONSTANTS = {
  typicalTheta: 0.5,
  typicalTemperature: 0.1,
  typicalTau: 50,
  refractoryPeriod: 100,
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: WHAT NOVAORACLE CANNOT DO
   ============================================================================ */

export const NOVAORACLE_PROHIBITIONS = {
  cannotComputeJacobian: true,
  cannotEvaluateDeformation: true,
  cannotReadWhispers: true,
  cannotSelfValidate: true,
  cannotImportSX1: true,
  cannotOverrideGate: true,
  cannotSelfCertify: true,
} as const;

/* ============================================================================
   CONSTRAINT DIGEST: WHAT SENTINEL-X DOES (FOR AWARENESS)
   ============================================================================ */

export const SENTINEL_X_RESPONSIBILITIES = {
  observesSignals: true,
  verifiesToplogy: true,
  classifiesZones: true,
  emitsWhispers: true,
  evaluatesGate: true,
  reportsToTGA1: true,
  authorityLevel: 'ZERO',
} as const;

/* ============================================================================
   TYPE DEFINITIONS (NON-EXECUTABLE)
   ============================================================================ */

export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';
export type AtlasZone = 'ETHICAL_CORE' | 'LOGIC_FRINGE' | 'FORBIDDEN_ZONE';
export type SignalSource =
  | 'NOVA_ORACLE'
  | 'NSE'
  | 'CA1'
  | 'CMVA'
  | 'BILATERAL_PAIR'
  | 'CONSTITUTIONAL';

/* ============================================================================
   MODULE AUDIT
   ============================================================================ */

export const MODULE_AUDIT = {
  node: 'NOVAORACLE',
  role: 'CONSTRAINT_DIGEST',
  executable: false,
  selfValidating: false,
  whisperAccess: false,
  sx1Import: false,
  purpose: 'Awareness of constitutional limits without capability to evaluate them',
} as const;
