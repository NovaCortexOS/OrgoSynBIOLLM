/**
 * L5 AUTONOMOUS LEARNING SYSTEM — Type Definitions
 * 
 * Based on L5 DIRECTIVE: Autonomous Semantic Learning System
 * Implements T-BPTT (Topological Backpropagation Through Time) and
 * Hierarchical Basin Genetics for autonomous knowledge growth.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 * @status APPROVED FOR EXECUTION
 */

import type { ManifoldCoordinate } from '../organism/types';

// =============================================================================
// BABEL COORDINATE (256³ Grid)
// =============================================================================

export interface BabelCoordinate {
  u: number;  // 0-255
  v: number;  // 0-255
  w: number;  // 0-255
}

export interface BabelVector {
  du: number;
  dv: number;
  dw: number;
}

// =============================================================================
// COORDINATE CONVERSION UTILITIES
// =============================================================================

/**
 * Convert ManifoldCoordinate (0-1) to BabelCoordinate (0-255).
 * This is the canonical conversion for learning operations.
 */
export function manifoldToBabel(coord: ManifoldCoordinate): BabelCoordinate {
  return {
    u: Math.floor(coord.u * 255),
    v: Math.floor(coord.v * 255),
    w: Math.floor((coord.w ?? 0.5) * 255),
  };
}

/**
 * Convert BabelCoordinate (0-255) to ManifoldCoordinate (0-1).
 * Used when applying corrections back to the basin.
 */
export function babelToManifold(coord: BabelCoordinate): ManifoldCoordinate {
  return {
    u: coord.u / 255,
    v: coord.v / 255,
    w: coord.w / 255,
  };
}

/**
 * Apply a Babel vector delta to a Babel coordinate.
 * Returns a new BabelCoordinate clamped to 0-255.
 */
export function applyBabelDelta(coord: BabelCoordinate, delta: BabelVector): BabelCoordinate {
  return {
    u: Math.max(0, Math.min(255, coord.u + delta.du)),
    v: Math.max(0, Math.min(255, coord.v + delta.dv)),
    w: Math.max(0, Math.min(255, coord.w + delta.dw)),
  };
}

/**
 * Compute distance in Babel space (0-255).
 */
export function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

// =============================================================================
// T-BPTT CONFIGURATION
// =============================================================================

export const BPTT_CONFIG = {
  // Trajectory (AMENDED per L5 Directive)
  TRAJECTORY_STEPS: 8,            // Match orbital navigator MICRO_STEPS
  DELTA_T: 0.1,
  G: 0.1,                         // Match existing orbital physics
  EPSILON: 0.1,                   // Softening parameter
  
  // Learning rates
  LEARNING_RATE: 0.05,            // Slightly higher for faster convergence
  LEARNING_RATE_DECAY: 0.9999,
  
  // Mass adjustments
  MASS_DECAY_RATE: 0.02,          // Per repulsion
  MASS_GROWTH_RATE: 0.01,         // Per reinforcement
  MIN_BASIN_MASS: 0.1,
  MAX_BASIN_MASS: 100.0,
  
  // Gradient safety
  MAX_CENTROID_SHIFT: 5.0,        // Units per correction
  GRADIENT_CLIP: 10.0,
  
  // Alignment thresholds
  REPULSION_THRESHOLD: -0.3,      // alignment < this → REPULSE
  REINFORCEMENT_THRESHOLD: 0.5,   // alignment > this → REINFORCE
  
  // Parent propagation
  PROPAGATE_TO_PARENTS: true,
  PARENT_PROPAGATION_FACTOR: 0.5,
  MAX_PROPAGATION_DEPTH: 2,
  
  // Schedule
  TRAINING_INTERVAL_TICKS: 100,   // Every 10 seconds at 10Hz
  EXAMPLES_PER_BATCH: 5,
} as const;

// =============================================================================
// POLLINATION CONFIGURATION
// =============================================================================

export const POLLINATION_CONFIG = {
  THRESHOLD: 50,                  // AMENDED: Conservative threshold
  MIN_SEMANTIC_SIMILARITY: 0.3,
  MAX_DEPTH: 4,
  AUTO_APPROVE_MAX_DEPTH: 3,
  COOLDOWN_TICKS: 100,
  
  // Schedule
  CHECK_INTERVAL_TICKS: 500,      // Every 50 seconds
} as const;

// =============================================================================
// PROTECTED BASINS (NEVER AUTO-MODIFY)
// =============================================================================

export const PROTECTED_BASINS = [
  'SOVEREIGNTY',
  'AUXILIARY',
  'CHAMBERS',
  'COGNITIVE',
  'DATA',
  'SUPREMACY',
  'IDENTITY',
  'CONSTITUTIONAL',
  'COGITO',
  'ERGO_SUM',
  'I_THINK',
  'THEREFORE_I_AM',
] as const;

export type ProtectedBasinType = typeof PROTECTED_BASINS[number];

// =============================================================================
// DEPTH-DEPENDENT PARAMETERS
// =============================================================================

export interface DepthParameters {
  inheritanceFactor: number;   // 0.0 = pure self, 1.0 = pure inherited
  captureRadius: number;       // Semantic capture zone
  massMultiplier: number;      // Gravity strength multiplier
  pollinationEligible: boolean;
}

export const DEPTH_PARAMETERS: Record<number, DepthParameters> = {
  // L1: Primitives (from Wikipedia directly)
  1: {
    inheritanceFactor: 0.0,
    captureRadius: 8.0,
    massMultiplier: 1.0,
    pollinationEligible: true,
  },
  // L2: Composites (first-order combinations)
  2: {
    inheritanceFactor: 0.6,
    captureRadius: 12.0,
    massMultiplier: 1.5,
    pollinationEligible: true,
  },
  // L3: Abstracts (second-order)
  3: {
    inheritanceFactor: 0.7,
    captureRadius: 16.0,
    massMultiplier: 2.0,
    pollinationEligible: true,
  },
  // L4: Concepts (third-order)
  4: {
    inheritanceFactor: 0.8,
    captureRadius: 20.0,
    massMultiplier: 2.5,
    pollinationEligible: false,
  },
  // L5+: Meta-concepts (rare)
  5: {
    inheritanceFactor: 0.9,
    captureRadius: 25.0,
    massMultiplier: 3.0,
    pollinationEligible: false,
  },
};

// =============================================================================
// HIERARCHICAL BASIN
// =============================================================================

export interface HierarchicalBasin {
  // Identity
  id: string;
  name: string;
  topic: string;
  anchor?: string;                  // Basin anchor label (e.g., 'COGITO', 'ERGO_SUM')
  
  // Geometry
  center: BabelCoordinate;
  mass: number;
  effectiveMass?: number;           // Mass after fatigue/bias modulation
  radius: number;
  
  // Hierarchical Properties
  depth: number;                   // 1 = primitive, 2 = composite, etc.
  hierarchyLevel?: number;          // Poggio compositional level
  parents: string[] | null;        // null for L1 primitives
  parentIds?: string[];            // Alias for parents (for compatibility)
  children: string[];              // Basins that inherit from this
  
  // Genetic inheritance
  inheritanceFactor: number;       // 0.0 = pure self, 1.0 = pure inherited
  parentWeights: number[];         // Ridge function coefficients [α₁, α₂, ...]
  
  // Activation tracking
  activationCount: number;
  lastActivatedTick: number;
  
  // Metadata
  source: BasinSource;
  region?: string;                  // 'CONSTITUTIONAL', 'SEMANTIC', etc.
  createdAt: number;
  createdBy: string;
  
  // Protection
  isProtected: boolean;
}

export type BasinSource = 'WIKIPEDIA' | 'POLLINATION' | 'TGA1_SEEDED' | 'CONSTITUTIONAL' | 'SELF_AWARENESS' | 'EMERGED_FROM_FAILURE_CLUSTERING';

// =============================================================================
// TRAINING EXAMPLE (From Wikipedia River)
// =============================================================================

export interface TrainingExample {
  // Source identification
  articleId: string;
  articleTitle: string;
  
  // Input features
  keywords: string[];
  queryVector: BabelCoordinate;
  
  // Supervision signal (from Wikipedia)
  categories: string[];
  primaryCategory: string;
  
  // Target (computed from category mapping)
  targetBasinId: string | null;
  targetCoordinate: BabelCoordinate;
  targetConfidence: number;
  
  // Metadata
  extractedAt: number;
  riverBatchId: string;
}

// =============================================================================
// TRAJECTORY (Forward Pass)
// =============================================================================

export interface TrajectoryStep {
  stepIndex: number;
  position: BabelCoordinate;
  
  // Basin influences at this step
  activeBasins: Array<{
    basinId: string;
    basinCenter: BabelCoordinate;
    distanceToQuery: number;
    forceVector: BabelVector;
    forceMagnitude: number;
  }>;
  
  // Aggregate force applied
  totalForce: BabelVector;
  
  // State after force application
  newPosition: BabelCoordinate;
}

export interface NavigationTrajectory {
  example: TrainingExample;
  steps: TrajectoryStep[];
  
  // Final state
  finalPosition: BabelCoordinate;
  finalBasinId: string | null;
  finalDistance: number;
  
  // Timing
  startTick: number;
  endTick: number;
  durationMs: number;
}

// =============================================================================
// ERROR MEASUREMENT
// =============================================================================

export interface RoutingError {
  trajectory: NavigationTrajectory;
  
  // The mistake
  expectedBasinId: string | null;
  actualBasinId: string | null;
  isCorrect: boolean;
  
  // Error geometry
  errorVector: BabelVector;
  errorMagnitude: number;
  
  // Per-step analysis (for BPTT)
  stepErrors: Array<{
    stepIndex: number;
    position: BabelCoordinate;
    idealDirection: BabelVector;
    actualDirection: BabelVector;
    alignmentScore: number;  // dot(ideal, actual) / |ideal||actual|
  }>;
}

// =============================================================================
// BASIN CORRECTION (Backward Pass)
// =============================================================================

export type CorrectionAction = 'REPULSE' | 'REINFORCE' | 'NO_CHANGE';

export interface BasinCorrection {
  // Target
  basinId: string;
  basinName: string;
  
  // Action
  action: CorrectionAction;
  
  // Geometry changes
  centroidDelta: BabelVector;
  newCentroid: BabelCoordinate;
  
  // Mass changes
  massDelta: number;
  newMass: number;
  
  // Provenance
  reason: string;
  trajectoryStepIndex: number;
  alignmentScore: number;
  
  // Audit
  correctionId: string;
  timestamp: number;
}

export interface CorrectionBatch {
  batchId: string;
  trainingExampleId: string;
  sessionId?: string;  // Optional session identifier for tracking
  
  corrections: BasinCorrection[];
  
  // Summary stats
  totalBasinsAffected: number;
  repulsions: number;
  reinforcements: number;
  
  // Approval status
  requiresTGA1Review: boolean;
  approvalStatus: 'PENDING' | 'AUTO_APPROVED' | 'TGA1_APPROVED' | 'TGA1_REJECTED';
  approvedAt?: number;
  approvedBy?: string;
}

// =============================================================================
// CO-ACTIVATION TRACKING
// =============================================================================

export interface CoActivationRecord {
  count: number;
  firstSeen: number;
  lastSeen: number;
  sampleArticles: string[];
  avgActivationStrength: number;
}

export interface CoActivationStats {
  pairKey: string;
  parentAId: string;
  parentBId: string;
  parentAName: string;
  parentBName: string;
  count: number;
  readyForPollination: boolean;
}

// =============================================================================
// POLLINATION EVENT
// =============================================================================

export interface PollinationProposal {
  eventId: string;
  timestamp: number;
  tick: number;
  
  // Parents
  parentA: {
    basinId: string;
    name: string;
    center: BabelCoordinate;
    mass: number;
    depth: number;
  };
  parentB: {
    basinId: string;
    name: string;
    center: BabelCoordinate;
    mass: number;
    depth: number;
  };
  
  // Evidence
  coActivationCount: number;
  coActivationArticles: string[];
  semanticSimilarity: number;
  
  // Child specification
  proposedChild: {
    name: string;
    center: BabelCoordinate;
    mass: number;
    depth: number;
    inheritanceFactor: number;
    parentWeights: [number, number];
  };
  
  // Approval
  requiresTGA1Review: boolean;
  approvalStatus: 'PENDING' | 'AUTO_APPROVED' | 'TGA1_APPROVED' | 'TGA1_REJECTED';
  rejectionReason?: string;
}

// =============================================================================
// LEARNING TELEMETRY
// =============================================================================

export interface LearningTelemetry {
  // T-BPTT metrics
  bpttBatchesRun: number;
  totalExamplesProcessed: number;
  correctRoutings: number;
  incorrectRoutings: number;
  correctionsApplied: number;
  
  // Correction breakdown
  repulsionsByDepth: Record<number, number>;
  reinforcementsByDepth: Record<number, number>;
  
  // Pollination metrics
  pollinationEventsProposed: number;
  pollinationEventsApproved: number;
  pollinationEventsRejected: number;
  basinsCreatedByDepth: Record<number, number>;
  
  // Performance
  avgTrajectoryLength: number;
  avgErrorMagnitude: number;
  convergenceRate: number;
  
  // Timing
  lastBPTTTick: number;
  lastPollinationTick: number;
  uptime: number;
}

// =============================================================================
// WORM RECEIPT
// =============================================================================

export interface LearningWORMReceipt {
  receiptId: string;
  previousHash: string;
  hash: string;
  
  eventType: 'BPTT_CORRECTION' | 'POLLINATION_PROPOSAL' | 'POLLINATION_APPROVED' | 'POLLINATION_REJECTED';
  timestamp: number;
  tick: number;
  
  payload: {
    batchId?: string;
    exampleId?: string;
    
    // Before state (for corrections)
    beforeState?: Array<{
      basinId: string;
      centroid: BabelCoordinate;
      mass: number;
    }>;
    
    // After state
    afterState?: Array<{
      basinId: string;
      centroid: BabelCoordinate;
      mass: number;
    }>;
    
    // Metrics
    errorBeforeCorrection?: number;
    expectedErrorAfterCorrection?: number;
    
    // Approval
    approvalMethod?: 'AUTO' | 'TGA1';
    
    // Pollination specific
    pollinationEvent?: PollinationProposal;
  };
}

// =============================================================================
// VECTOR MATH UTILITIES
// =============================================================================

export function babelVectorAdd(a: BabelVector, b: BabelVector): BabelVector {
  return { du: a.du + b.du, dv: a.dv + b.dv, dw: a.dw + b.dw };
}

export function babelVectorScale(v: BabelVector, s: number): BabelVector {
  return { du: v.du * s, dv: v.dv * s, dw: v.dw * s };
}

export function babelVectorMagnitude(v: BabelVector): number {
  return Math.sqrt(v.du * v.du + v.dv * v.dv + v.dw * v.dw);
}

export function babelVectorNormalize(v: BabelVector): BabelVector {
  const mag = babelVectorMagnitude(v);
  if (mag < 1e-10) return { du: 0, dv: 0, dw: 0 };
  return babelVectorScale(v, 1 / mag);
}

export function babelCoordinateSubtract(a: BabelCoordinate, b: BabelCoordinate): BabelVector {
  return { du: a.u - b.u, dv: a.v - b.v, dw: a.w - b.w };
}

export function babelCoordinateAdd(a: BabelCoordinate, v: BabelVector): BabelCoordinate {
  return { 
    u: Math.max(0, Math.min(255, a.u + v.du)),
    v: Math.max(0, Math.min(255, a.v + v.dv)),
    w: Math.max(0, Math.min(255, a.w + v.dw)),
  };
}

// babelDistance is defined in coordinate conversion utilities section above

export function babelDot(a: BabelVector, b: BabelVector): number {
  return a.du * b.du + a.dv * b.dv + a.dw * b.dw;
}

// =============================================================================
// EXPRESSION BIAS FIX: Gravity Ratio Cap
// =============================================================================

/**
 * Maximum ratio of any basin's effective mass to the median mass.
 * Prevents runaway positive feedback: more mass → more gravity → more activations → more mass.
 * At 10x, the heaviest basin can be at most 10x the typical basin — strong but not monopolistic.
 */
export const GRAVITY_RATIO_CAP = 10.0;

/**
 * Compute the median effective mass across a set of basins.
 * Used to establish the "typical" mass for the gravity ratio cap.
 * 
 * O(n log n) — acceptable because this runs per-query (not per-tick)
 * and basin count is ~2600.
 */
export function computeMedianMass(masses: number[]): number {
  if (masses.length === 0) return 1; // Fallback to avoid division by zero
  const sorted = [...masses].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Cap an effective mass at GRAVITY_RATIO_CAP * medianMass.
 * Returns the capped value (never below the original minimum).
 */
export function capMassToMedian(mass: number, medianMass: number): number {
  const cap = GRAVITY_RATIO_CAP * medianMass;
  return Math.min(mass, cap);
}
