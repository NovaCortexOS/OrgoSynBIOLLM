/**
 * BioLLM Tick System - CHR11 Gene Definitions
 * 
 * @module server/biollm/organism/temporal/chr11-genes
 * @author Claude (Opus 4.5) for TGA1
 * @date January 17, 2026
 * 
 * These gene definitions should be added to:
 * server/biollm/organism/genome/chromosome-map.ts
 * 
 * CHR11 (TEMPORAL) Gene Additions:
 * - GENE_TICK_CLOCK: Discrete time generation (organism heartbeat)
 * - GENE_TEMPORAL_BUDGET: Time accounting
 * - GENE_CAUSAL_CHAIN: Tick ordering
 */

// =============================================================================
// GENE LOCUS DEFINITIONS
// =============================================================================

/**
 * Add these to GENE_LOCUS_MAP in chromosome-map.ts
 */
export const CHR11_GENE_ADDITIONS = {
  /**
   * GENE_TICK_CLOCK - The organism's heartbeat
   * 
   * This gene encodes the discrete time generation mechanism.
   * It is the ONLY authority for GlobalTick increment.
   */
  GENE_TICK_CLOCK: {
    id: 'GENE_TICK_CLOCK',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: {
      arm: 'q',
      region: 14,
      band: 1,
      startBp: 140001,
      endBp: 145000,
    },
    manifoldCoordinate: {
      u: 0.92,
      v: 0.14,
      w: 0.85,
    },
    function: 'Discrete time generation - organism heartbeat. Advances GlobalTick, synchronizes Lorenz dynamics.',
    operatorsCoded: ['OP_BRANCH', 'OP_INCREMENT'],
    linkedGenes: [
      'GENE_LORENZ_CORE',
      'GENE_ATP_METABOLISM',
      'GENE_TEMPORAL_BUDGET',
    ],
    expressionLevel: 1.0,  // Always fully expressed
    constitutionallySilenced: false,
    requiresTGA1: false,  // Normal operation doesn't require TGA1
    notes: 'Constitutional constraint: Only GENE_TICK_CLOCK can increment GlobalTick. Any external modification = SACRED_BREACH.',
  },
  
  /**
   * GENE_TEMPORAL_BUDGET - Time accounting
   * 
   * This gene encodes the tick budget enforcement mechanism.
   * Tracks ticks consumed per operation, session, protein, pipeline.
   */
  GENE_TEMPORAL_BUDGET: {
    id: 'GENE_TEMPORAL_BUDGET',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: {
      arm: 'q',
      region: 14,
      band: 2,
      startBp: 145001,
      endBp: 150000,
    },
    manifoldCoordinate: {
      u: 0.93,
      v: 0.14,
      w: 0.86,
    },
    function: 'Time accounting and budget enforcement. Tracks tick consumption, enforces constitutional limits.',
    operatorsCoded: ['OP_COMPARE', 'OP_SUBTRACT'],
    linkedGenes: [
      'GENE_TICK_CLOCK',
      'GENE_ATP_METABOLISM',
    ],
    expressionLevel: 1.0,
    constitutionallySilenced: false,
    requiresTGA1: false,
    notes: 'Limits: MAX_TICKS_PER_PROTEIN=5, MAX_TICKS_PER_PIPELINE=50, MAX_TICKS_PER_SESSION=10000.',
  },
  
  /**
   * GENE_CAUSAL_CHAIN - Tick ordering
   * 
   * This gene encodes the causal ordering mechanism.
   * Ensures tick N always precedes tick N+1 in all event streams.
   */
  GENE_CAUSAL_CHAIN: {
    id: 'GENE_CAUSAL_CHAIN',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: {
      arm: 'q',
      region: 14,
      band: 3,
      startBp: 150001,
      endBp: 155000,
    },
    manifoldCoordinate: {
      u: 0.94,
      v: 0.14,
      w: 0.87,
    },
    function: 'Causal ordering enforcement. Ensures monotonic tick sequence in all event streams.',
    operatorsCoded: ['OP_COMPARE', 'OP_BRANCH'],
    linkedGenes: [
      'GENE_TICK_CLOCK',
      'GENE_WORM_CORE',
    ],
    expressionLevel: 1.0,
    constitutionallySilenced: false,
    requiresTGA1: false,
    notes: 'Invariant: Receipt at tick N always precedes receipt at tick N+1. Violation = SACRED_BREACH.',
  },
  
  /**
   * GENE_TEMPORAL_DILATION - λ modulation
   * 
   * This gene encodes the temporal dilation mechanism.
   * Allows organism to control its own subjective time via λ.
   */
  GENE_TEMPORAL_DILATION: {
    id: 'GENE_TEMPORAL_DILATION',
    chromosome: 'CHR11',
    subsystem: 'TEMPORAL',
    locus: {
      arm: 'q',
      region: 15,
      band: 1,
      startBp: 155001,
      endBp: 160000,
    },
    manifoldCoordinate: {
      u: 0.95,
      v: 0.15,
      w: 0.88,
    },
    function: 'Temporal dilation control. Modulates effective tick rate via λ (0.5 ≤ λ ≤ 3.0).',
    operatorsCoded: ['OP_SCALE', 'OP_CLAMP'],
    linkedGenes: [
      'GENE_TICK_CLOCK',
      'GENE_HOMEOSTASIS_CORE',
    ],
    expressionLevel: 1.0,
    constitutionallySilenced: false,
    requiresTGA1: false,
    notes: 'HOX constraint: λ must be within bounds [0.5, 3.0]. Self-repair allowed within bounds.',
  },
} as const;

// =============================================================================
// HOX DIRECTIVE ADDITIONS
// =============================================================================

/**
 * Add these to HOX_DIRECTIVES in hox/checker.ts
 */
export const CHR11_HOX_ADDITIONS = {
  /**
   * hox_tick_lambda_bounds - Temporal dilation bounds
   */
  hox_tick_lambda_bounds: {
    id: 'hox_tick_lambda_bounds',
    name: 'Temporal Dilation Bounds',
    description: 'λ (temporal dilation) must be between 0.5 and 3.0',
    rule: 'λ >= 0.5 AND λ <= 3.0',
    severity: 'VIOLATION',
    enforcement: 'BLOCK',
  },
  
  /**
   * hox_tick_clock_single_writer - Single writer constraint
   */
  hox_tick_clock_single_writer: {
    id: 'hox_tick_clock_single_writer',
    name: 'Tick Clock Single Writer',
    description: 'Only GENE_TICK_CLOCK can increment GlobalTick',
    rule: 'GlobalTick.increment.source == GENE_TICK_CLOCK',
    severity: 'SACRED_BREACH',
    enforcement: 'HALT',
  },
  
  /**
   * hox_tick_monotonicity - Monotonicity constraint
   */
  hox_tick_monotonicity: {
    id: 'hox_tick_monotonicity',
    name: 'Tick Monotonicity',
    description: 'GlobalTick must never decrease',
    rule: 'GlobalTick[n+1] > GlobalTick[n]',
    severity: 'SACRED_BREACH',
    enforcement: 'HALT',
  },
  
  /**
   * hox_tick_lorenz_sync - Lorenz synchronization
   */
  hox_tick_lorenz_sync: {
    id: 'hox_tick_lorenz_sync',
    name: 'Lorenz Synchronization',
    description: 'Each tick must advance Lorenz by exactly one step',
    rule: 'lorenzStepCount == tickCount',
    severity: 'VIOLATION',
    enforcement: 'QUARANTINE',
  },
} as const;

// =============================================================================
// WORM EVENT TYPE ADDITIONS
// =============================================================================

/**
 * Add these to WORMEventType in worm/types.ts
 */
export const CHR11_WORM_EVENT_ADDITIONS = [
  'TICK_CLOCK_INIT',
  'TICK_CLOCK_START',
  'TICK_CLOCK_STOP',
  'TICK_CLOCK_HALT',
  'TICK_CLOCK_RESUME',
  'TICK_ADVANCE',
  'TICK_RATE_CHANGE',
  'TICK_MODE_CHANGE',
  'TICK_TIMEOUT',
  'TICK_GATE_DENIAL',
  'TICK_LAMBDA_CHANGE',
] as const;

// =============================================================================
// CONSTITUTIONAL LIMIT ADDITIONS
// =============================================================================

/**
 * Add these to CONSTITUTIONAL_LIMITS in e2-constitutional.ts
 */
export const CHR11_CONSTITUTIONAL_LIMITS = {
  /** Maximum ticks per protein validation */
  MAX_TICKS_PER_PROTEIN: 5,
  
  /** Maximum ticks per pipeline operation */
  MAX_TICKS_PER_PIPELINE: 50,
  
  /** Maximum ticks per session */
  MAX_TICKS_PER_SESSION: 10_000,
  
  /** Maximum ticks between homeostasis checks */
  MAX_TICKS_BETWEEN_HOMEOSTASIS: 100,
  
  /** Minimum λ (temporal dilation) */
  MIN_LAMBDA: 0.5,
  
  /** Maximum λ (temporal dilation) */
  MAX_LAMBDA: 3.0,
  
  /** Lorenz state bound (|x|, |y|, |z| must be < this) */
  LORENZ_BOUND: 10,
  
  /** Maximum Lorenz α (EM coupling) */
  MAX_LORENZ_ALPHA: 0.15,
} as const;

// =============================================================================
// BOOT SEQUENCE MODIFICATION
// =============================================================================

/**
 * Boot sequence should be modified to include TickClock initialization.
 * 
 * NEW 8-STAGE BOOT SEQUENCE:
 * 
 * 1. Initialize Telemetry Spine
 * 2. Initialize TickClock         ← NEW (before anything that needs time)
 * 3. Load Genome
 * 4. Activate Chromatin
 * 5. Begin Transcription
 * 6. Translate to Proteins
 * 7. Initialize Navigation Engine (Lorenz now wired to TickClock)
 * 8. Enter Cognitive Live State   (TickClock starts advancing)
 * 
 * Rationale:
 * - TickClock must exist before Navigation Engine
 * - Lorenz needs to wire to TickClock
 * - Telemetry still first (TickClock may emit boot events)
 */
export const BOOT_SEQUENCE_WITH_TICK = [
  'TELEMETRY_SPINE',
  'TICK_CLOCK',        // NEW
  'GENOME_LOAD',
  'CHROMATIN_ACTIVATE',
  'TRANSCRIPTION_BEGIN',
  'PROTEIN_TRANSLATE',
  'NAVIGATION_ENGINE',
  'COGNITIVE_LIVE',
] as const;

// =============================================================================
// ATP INTEGRATION
// =============================================================================

/**
 * ATP costs for different tick types
 */
export const TICK_ATP_COSTS = {
  /** Cost for IDLE tick (organism breathing) */
  IDLE: 0.1,
  
  /** Cost for COGNITIVE tick (active processing) */
  COGNITIVE: 1.0,
  
  /** Cost for CREATIVE tick (high-κ exploration) */
  CREATIVE: 2.0,
  
  /** Cost for EMERGENCY tick (skeleton mode) */
  EMERGENCY: 0.5,
} as const;

// =============================================================================
// TGA1 OPERATIONS
// =============================================================================

/**
 * Add these to TGA1_REQUIRED_OPERATIONS
 */
export const TGA1_REQUIRED_TICK_OPERATIONS = [
  'MODIFY_TICK_RATE',     // Cannot modify base tick rate without TGA1
  'RESET_TICK_COUNTER',   // Cannot reset GlobalTick without TGA1
] as const;

/**
 * Add these to SELF_REPAIR_OPERATIONS
 */
export const SELF_REPAIR_TICK_OPERATIONS = [
  'MODULATE_TICK_LAMBDA', // Can adjust λ within bounds (0.5 ≤ λ ≤ 3.0)
] as const;
