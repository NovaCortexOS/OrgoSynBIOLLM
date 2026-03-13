/**
 * Xi Memory Architecture — Canonical Type Definitions
 * 
 * CONSTITUTIONAL INVARIANTS:
 * 1. XiExperienceTrace (Layer 1) is IMMUTABLE once sealed
 * 2. XiCognitionSummary (Layer 2) is DERIVABLE from traces only
 * 3. Memory flows UPWARD only (Sensory → Experience → Cognition)
 * 4. All beliefs must trace to sealed experience
 * 
 * @module server/xi/xiTypes
 */

// ============================================================================
// SECTION 1: Macro Regime Classification
// ============================================================================

/**
 * MacroRegime — The economic context partition.
 * Experience is partitioned by regime to prevent cross-contamination.
 * Learning in EXPANSIONARY must not bleed into CRISIS knowledge.
 */
export type MacroRegime = 
  | 'EXPANSIONARY'   // Growth phase, risk-on
  | 'CONTRACTIONARY' // Slowdown phase
  | 'NEUTRAL'        // Stable, balanced
  | 'CRISIS';        // Risk-off, defensive

/**
 * Volatility bucket for regime-partitioned learning
 */
export type VolatilityBucket = 'LOW' | 'MID' | 'HIGH' | 'EXTREME';

/**
 * Liquidity classification
 */
export type LiquidityRegime = 'DEEP' | 'NORMAL' | 'THIN' | 'STRESSED';

// ============================================================================
// SECTION 2: World State Capture (Decision Context)
// ============================================================================

/**
 * MacroContextSnapshot — Specific indicator values at decision time.
 * Enables regime-partitioned analysis beyond just the regime label.
 */
export interface MacroContextSnapshot {
  vixLevel: number;
  yieldCurveSpread: number;    // 10Y - 2Y
  unemploymentRate: number;
  gdpGrowth: number;
  cpiInflation: number;
  timestamp: number;
}

/**
 * XiWorldState — Complete environmental context at decision time.
 * Captured to support similarity search and regime-aware recall.
 */
export interface XiWorldState {
  regime: MacroRegime;
  volatilityBucket: VolatilityBucket;
  liquidityRegime: LiquidityRegime;
  macroSnapshot: MacroContextSnapshot;
  
  /** Additional perception data from the organism */
  perceptionHash?: string;
}

// ============================================================================
// SECTION 3: Decision Capture
// ============================================================================

/**
 * XiDecision — What Xi decided and why.
 * Captures the reasoning chain for post-mortem analysis and calibration.
 */
export interface XiDecision {
  /** Pattern identifier that was recognized */
  patternId: string;
  
  /** Conviction level (0.0 - 1.0) at decision time */
  conviction: number;
  
  /** Calculated position sizing */
  positionSize: number;
  
  /** Direction of the trade */
  direction: 'LONG' | 'SHORT' | 'FLAT';
  
  /** Structured reasoning factors */
  reasoningFactors: ReadonlyArray<{
    factor: string;
    weight: number;
    contribution: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  }>;
}

// ============================================================================
// SECTION 4: Outcome Capture
// ============================================================================

/**
 * XiOutcome — What actually happened after the decision.
 * The ground truth for learning.
 */
export interface XiOutcome {
  /** Realized profit/loss */
  pnl: number;
  
  /** Risk-reward ratio achieved */
  realizedRR: number;
  
  /** Maximum adverse excursion during trade */
  maxAdverseExcursion: number;
  
  /** Maximum favorable excursion */
  maxFavorableExcursion: number;
  
  /** Trade duration in milliseconds */
  durationMs: number;
  
  /** Was this a winning trade? */
  isWin: boolean;
  
  /** Did regime flip during trade? */
  regimeFlipped: boolean;
  
  /** Exit reason */
  exitReason: 'TARGET' | 'STOP' | 'TIME' | 'MANUAL' | 'REGIME_SHIFT';
}

// ============================================================================
// SECTION 5: XiExperienceTrace (Layer 1 — IMMUTABLE)
// ============================================================================

/**
 * XiExperienceTrace — The atomic unit of learning.
 * 
 * CONSTITUTIONAL PROPERTIES:
 * - Once sealed, CANNOT be modified or deleted
 * - traceHash creates hash-linked append-only ledger
 * - sourceReceiptHash proves origin from verified NICS execution
 * - This is the SOURCE OF TRUTH for all derived cognition
 */
export interface XiExperienceTrace {
  /** Unique identifier */
  traceId: string;
  
  /** SHA-256 hash of this trace (computed on seal) */
  traceHash: string;
  
  /** Hash of the previous trace (creates chain) */
  previousTraceHash: string;
  
  /** Hash of the NICS execution receipt that generated this experience */
  sourceReceiptHash: string;
  
  /** When this trace was sealed */
  sealedAt: number;
  
  /** World state at decision time */
  worldState: XiWorldState;
  
  /** The decision that was made */
  decision: XiDecision;
  
  /** The outcome that was observed */
  outcome: XiOutcome;
  
  /** Perception data for similarity matching */
  perception: {
    patternId: string;
    conviction: number;
    volatilityAtEntry: number;
  };
  
  /** Is this trace sealed? (Once true, immutable) */
  isSealed: boolean;
}

// ============================================================================
// SECTION 6: Gamma Evidence (Statistical Derivation)
// ============================================================================

/**
 * GammaEvidence — Raw statistical evidence derived from traces.
 * This is the output of Phase γ (Cognition Re-Derivation).
 */
export interface GammaEvidence {
  /** Sample size */
  N: number;
  
  /** Win rate (wins / N) */
  winRate: number;
  
  /** Mean PnL */
  meanPnL: number;
  
  /** Standard deviation of PnL */
  stdPnL: number;
  
  /** Skewness of PnL distribution */
  skewPnL?: number;
  
  /** Maximum drawdown observed */
  maxDrawdown: number;
  
  /** Average maximum adverse excursion */
  avgMAE?: number;
}

/**
 * ConvictionCalibration — Epistemic humility correction.
 * Maps declared conviction to actual success rate.
 */
export interface ConvictionCalibration {
  /** Correction factor: calibratedConfidence = alpha * declared + beta */
  alpha: number;
  beta: number;
  
  /** Bounds for the correction */
  clampMin: number;
  clampMax: number;
  
  /** Per-bucket calibration data */
  buckets: Array<{
    range: [number, number];  // e.g., [0.5, 0.6]
    actualSuccessRate: number;
    sampleSize: number;
    confidenceError: number;  // actual - declared
  }>;
}

/**
 * ExpectedRewardDistribution — Statistical model of expected returns.
 */
export interface ExpectedRewardDistribution {
  mean: number;
  std: number;
  skew: number;
}

/**
 * VolatilityAdjustmentMatrix — Regime-specific degradation factors.
 */
export interface VolatilityAdjustmentMatrix {
  low: number;   // e.g., 1.0 (no adjustment)
  mid: number;   // e.g., 0.87
  high: number;  // e.g., 0.62
  extreme: number; // e.g., 0.35
}

/**
 * StabilityMatrix — Regime dynamics and transition penalties.
 */
export interface StabilityMatrix {
  /** Probability of staying in current regime */
  regimeStayProbability: number;
  
  /** Expected penalty when regime flips mid-trade */
  flipPenalty: number;
  
  /** Average regime persistence (trades) */
  avgPersistence: number;
}

// ============================================================================
// SECTION 7: XiCognitionSummary (Layer 2 — DERIVED)
// ============================================================================

/**
 * XiCognitionSummary — Compressed wisdom derived from experience.
 * 
 * CONSTITUTIONAL PROPERTIES:
 * - MUST be derivable from XiExperienceTraces
 * - tracesMerkleRoot proves derivation from specific traces
 * - If deleted, can be reconstructed from traces
 * - This is a CACHE, not the source of truth
 */
export interface XiCognitionSummary {
  /** Unique identifier */
  summaryId: string;
  
  /** SHA-256 hash of this summary */
  summaryHash: string;
  
  /** Pattern this summary covers */
  patternId: string;
  
  /** Regime this summary covers */
  regime: MacroRegime;
  
  /** Merkle root of all traces used to derive this summary */
  tracesMerkleRoot: string;
  
  /** Hash of first trace in derivation range */
  derivationStartTraceHash: string;
  
  /** Hash of last trace in derivation range */
  derivationEndTraceHash: string;
  
  /** Number of traces used */
  traceCount: number;
  
  /** When this summary was derived */
  derivedAt: number;
  
  /** Version of the derivation algorithm */
  derivationVersion: string;
  
  // ──────────────────────────────────────────────────────────────────────────
  // DERIVED COGNITION (The actual wisdom)
  // ──────────────────────────────────────────────────────────────────────────
  
  /** Raw statistical evidence */
  evidence: GammaEvidence;
  
  /** Expected reward distribution */
  expectedReward: ExpectedRewardDistribution;
  
  /** Conviction calibration (epistemic humility) */
  convictionCalibration: ConvictionCalibration;
  
  /** Volatility adjustment factors */
  volatilityAdjustment: VolatilityAdjustmentMatrix;
  
  /** Regime stability metrics */
  stabilityMatrix: StabilityMatrix;
  
  /** Overall calibration factor for R1 */
  calibrationFactor: number;
}

// ============================================================================
// SECTION 8: Derivability Proof (Boundary Daemon Audit)
// ============================================================================

/**
 * DerivabilityProof — Evidence that cognition is derived from experience.
 * Used by XiBoundaryDaemon to verify constitutional compliance.
 */
export interface DerivabilityProof {
  /** Summary being audited */
  summaryId: string;
  summaryHash: string;
  
  /** Traces that produced this summary */
  traceIds: ReadonlyArray<string>;
  tracesMerkleRoot: string;
  
  /** Derivation metadata */
  derivationVersion: string;
  derivedAt: number;
  
  /** Verification status */
  isValid: boolean;
  verifiedAt: number;
  
  /** If invalid, why? */
  invalidReason?: string;
}

// ============================================================================
// SECTION 9: Similarity Search Types
// ============================================================================

/**
 * SimilarityQuery — Query for finding similar historical experiences.
 */
export interface SimilarityQuery {
  currentWorldState: XiWorldState;
  patternId?: string;
  maxResults?: number;
  minSimilarity?: number;
}

/**
 * SimilarityResult — A trace that matches the query.
 */
export interface SimilarityResult {
  traceId: string;
  traceHash: string;
  similarityScore: number;
  worldState: XiWorldState;
  outcome: XiOutcome;
}

// ============================================================================
// SECTION 10: Consolidation Types
// ============================================================================

/**
 * ConsolidationType — The tier of consolidation.
 */
export type ConsolidationType = 'MICRO' | 'MACRO' | 'DEEP';

/**
 * ConsolidationPhase — Current phase in the α→ζ cycle.
 */
export type ConsolidationPhase = 
  | 'IDLE'      // Not consolidating
  | 'ALPHA'     // Entry / Down-regulation
  | 'BETA'      // Trace processing
  | 'GAMMA'     // Cognition re-derivation
  | 'DELTA'     // Validation & invariants
  | 'EPSILON'   // Atomic swap
  | 'ZETA';     // Exit / Up-regulation

/**
 * ConsolidationEvent — Trigger for consolidation.
 */
export interface ConsolidationEvent {
  type: ConsolidationType;
  reason: string;
  triggeredAt: number;
  triggeredTick: number;
}

/**
 * ConsolidationState — Current state of the consolidation scheduler.
 */
export interface ConsolidationState {
  isConsolidating: boolean;
  currentPhase: ConsolidationPhase;
  currentType?: ConsolidationType;
  phaseStartedAt?: number;
  lastMicroAt: number;
  lastMacroAt: number;
  lastDeepAt: number;
}

// ============================================================================
// SECTION 11: NSE Integration Types
// ============================================================================

/**
 * NSEExecutionTelemetry — Post-action data from NSE for XT5.
 */
export interface NSEExecutionTelemetry {
  executionId: string;
  patternId: string;
  regime: MacroRegime;
  
  /** What was expected */
  expectedPnL: number;
  expectedConviction: number;
  
  /** What actually happened */
  realizedPnL: number;
  maxDrawdown: number;
  durationMs: number;
  
  /** Was it a win? */
  isWin: boolean;
  
  timestamp: number;
}

export default {
  // Re-export for convenience
};
