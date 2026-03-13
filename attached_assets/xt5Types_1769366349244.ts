/**
 * XT5 Motor Learning — Type Definitions
 * 
 * XT5 is bounded, downstream, proposal-only adaptation.
 * It is the organism's cerebellum, not cortex.
 * 
 * CONSTITUTIONAL CONSTRAINTS:
 * - XT5 MAY adjust execution parameters within hard bounds
 * - XT5 MAY NOT write to Xi, trigger consolidation, or modify structure
 * - All changes require human approval via Policy Interface
 * 
 * @module server/xt5/xt5Types
 */

// ============================================================================
// SECTION 1: Tunable Parameters
// ============================================================================

/**
 * The finite set of parameters XT5 is allowed to tune.
 * Each has hard min/max bounds and rate-of-change limits.
 */
export type TunableParameter =
  | 'ConvictionDampingCoefficient'  // Dampens raw input conviction (R1)
  | 'RiskDecaySlope'                // Penalizes low-sample strategies (R2)
  | 'SimilarityPenaltyWeight'       // Scales caution from episodic recall (R1)
  | 'ExecutionThrottleConstant';    // Limits size/speed (R4)

/**
 * Parameter specification with bounds.
 */
export interface ParameterSpec {
  name: TunableParameter;
  min: number;
  max: number;
  rateLimitPerCycle: number;
  defaultValue: number;
  description: string;
  affectedModule: 'R1' | 'R2' | 'R3' | 'R4';
}

/**
 * Complete parameter specifications.
 */
export const PARAMETER_SPECS: Record<TunableParameter, ParameterSpec> = {
  ConvictionDampingCoefficient: {
    name: 'ConvictionDampingCoefficient',
    min: 0.5,
    max: 1.0,
    rateLimitPerCycle: 0.02,
    defaultValue: 0.85,
    description: 'Dampens raw input conviction before R1 processing',
    affectedModule: 'R1',
  },
  RiskDecaySlope: {
    name: 'RiskDecaySlope',
    min: 0.0,
    max: 0.5,
    rateLimitPerCycle: 0.05,
    defaultValue: 0.15,
    description: 'Penalizes strategies with low sample sizes or lucky streaks',
    affectedModule: 'R2',
  },
  SimilarityPenaltyWeight: {
    name: 'SimilarityPenaltyWeight',
    min: 0.0,
    max: 1.0,
    rateLimitPerCycle: 0.10,
    defaultValue: 0.5,
    description: 'Scales the caution applied by episodic recall',
    affectedModule: 'R1',
  },
  ExecutionThrottleConstant: {
    name: 'ExecutionThrottleConstant',
    min: 0.1,
    max: 1.0,
    rateLimitPerCycle: 0.05,
    defaultValue: 0.9,
    description: 'Limits position size and execution speed based on stability',
    affectedModule: 'R4',
  },
};

// ============================================================================
// SECTION 2: Adjustment Proposals
// ============================================================================

/**
 * XT5AdjustmentProposal — The output of XT5.
 * 
 * XT5 produces proposals, never direct changes.
 * Every proposal must be approved by a human via the Policy Interface.
 */
export interface XT5AdjustmentProposal {
  /** Unique proposal identifier */
  proposalId: string;
  
  /** Parameter to adjust */
  parameter: TunableParameter;
  
  /** Proposed change (+/-) */
  delta: number;
  
  /** XT5's confidence in this adjustment (0.0 - 1.0) */
  confidence: number;
  
  /** Human-readable explanation of why this adjustment is proposed */
  errorAttribution: string;
  
  /** Trace hashes that support this proposal (evidence pointers) */
  supportingTraceHashes: ReadonlyArray<string>;
  
  /** When this proposal was generated */
  generatedAt: number;
  
  /** Status of the proposal */
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  
  /** If approved, when and by whom */
  approvedAt?: number;
  approvedBy?: string;
}

// ============================================================================
// SECTION 3: XT5 Configuration
// ============================================================================

/**
 * Live parameter configuration.
 * Modified ONLY by human override.
 */
export interface XT5LiveConfig {
  ConvictionDampingCoefficient: number;
  RiskDecaySlope: number;
  SimilarityPenaltyWeight: number;
  ExecutionThrottleConstant: number;
}

/**
 * Default configuration.
 */
export const DEFAULT_XT5_CONFIG: XT5LiveConfig = {
  ConvictionDampingCoefficient: 0.85,
  RiskDecaySlope: 0.15,
  SimilarityPenaltyWeight: 0.5,
  ExecutionThrottleConstant: 0.9,
};

// ============================================================================
// SECTION 4: Error Attribution Types
// ============================================================================

/**
 * Error types that XT5 can detect and attribute.
 */
export type ErrorType =
  | 'DRAWDOWN_EXCEEDED'
  | 'CONVICTION_OVERCONFIDENCE'
  | 'VOLATILITY_MISMATCH'
  | 'REGIME_TRANSITION_LOSS'
  | 'SIMILARITY_WARNING_IGNORED';

/**
 * Error attribution result.
 */
export interface ErrorAttribution {
  errorType: ErrorType;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  suggestedParameter: TunableParameter;
  suggestedDelta: number;
  evidence: string;
}

// ============================================================================
// SECTION 5: Execution Telemetry (Input to XT5)
// ============================================================================

/**
 * NSE execution telemetry consumed by XT5.
 * This is the post-action data that drives adaptation proposals.
 */
export interface XT5InputTelemetry {
  executionId: string;
  patternId: string;
  
  /** What was expected */
  expectedPnL: number;
  expectedConviction: number;
  
  /** What actually happened */
  realizedPnL: number;
  maxDrawdown: number;
  durationMs: number;
  isWin: boolean;
  
  /** Context */
  regime: string;
  volatilityBucket: string;
  
  /** Similarity warnings that were present */
  similarityWarnings: number;
  
  /** Timestamp */
  timestamp: number;
}

export default {
  PARAMETER_SPECS,
  DEFAULT_XT5_CONFIG,
};
