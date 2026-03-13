/**
 * SX1 Types - Proprioceptive Witness Layer Type Definitions
 * 
 * INVARIANTS:
 * - No PAP imports (SX1 is substrate-independent)
 * - All types are read-only representations
 * - No actuation capabilities encoded
 * - All outputs derived from a single TelemetrySnapshot
 * 
 * CHR8 (Integrity) alignment: WitnessReceipt format
 * CHR9 (Sensory) alignment: TelemetrySnapshot as sensory payload
 */

// ============================================================================
// TOWER REPRESENTATION (from tower grid)
// ============================================================================

export interface TowerState {
  readonly id: string;
  readonly name: string;
  readonly alignment: number;      // 0-1, how well tower aligns with query
  readonly activation: number;     // 0-1, current activation level
  readonly coherence: number;      // 0-1, internal consistency
  readonly snr: number;            // signal-to-noise ratio
  readonly isActive: boolean;
  readonly isCandidate: boolean;
  readonly isWinner: boolean;
}

// ============================================================================
// TELEMETRY SNAPSHOT - Single point-in-time system state
// ============================================================================

export type RoutingStatus = 
  | 'IDLE'           // No active query
  | 'PHATIC'         // Social/greeting interaction
  | 'ORBIT'          // Exploring, no lock yet
  | 'CAPTURE'        // Locked onto a tower
  | 'CRYSTALLIZING'  // Finalizing response
  | 'NO_MATCH';      // No suitable tower found

export interface TelemetrySnapshot {
  readonly tick: number;                    // Monotonic timestamp
  readonly timestamp: number;               // Unix epoch ms
  
  // Tower Competition State
  readonly towers: readonly TowerState[];   // Full tower grid
  readonly activeTowers: readonly string[]; // IDs of active towers
  readonly candidates: readonly string[];   // IDs of candidate towers
  readonly winner: string | null;           // ID of winning tower
  
  // Query Coordination
  readonly queryCoord: {
    readonly x: number;                     // Query position in semantic space
    readonly y: number;
    readonly magnitude: number;             // Query intensity
  } | null;
  
  // System Metrics
  readonly routingStatus: RoutingStatus;
  readonly globalCoherence: number;         // 0-1, system-wide coherence
  readonly snr: number;                     // System signal-to-noise
  readonly entropy: number;                 // 0-1, disorder/uncertainty
  readonly atpAvailable: number;            // 0-1, available processing capacity
  readonly stress: number;                  // 0-1, system stress level
}

// ============================================================================
// PROPRIOCEPTIVE VECTOR - Derivative body sense
// ============================================================================

/**
 * ProprioceptiveVector represents the "body sense" - derivatives and
 * gradients computed from raw telemetry. This is what the system
 * "feels" about its own state, not the raw measurements.
 */
export interface ProprioceptiveVector {
  // Gradients (rates of change)
  readonly alignmentGradient: number;     // d(alignment)/dt - are we getting closer?
  readonly coherenceGradient: number;     // d(coherence)/dt - stabilizing or destabilizing?
  readonly deformationVelocity: number;   // How fast is the attractor landscape changing?
  
  // Basin Dynamics
  readonly basinEntropy: number;          // Uncertainty in current basin
  readonly basinDepth: number;            // How "deep" in the attractor are we?
  readonly basinStability: number;        // Is the basin holding?
  
  // Resource State
  readonly atpFraction: number;           // Normalized available capacity
  readonly metabolicRate: number;         // How fast are we consuming resources?
  
  // Stress & Inhibition
  readonly stress: number;                // Normalized stress (0-1)
  readonly stressGradient: number;        // Is stress increasing or decreasing?
  readonly inhibition: number;            // Current inhibition level (0-1)
  
  // Competition State
  readonly competitionIntensity: number;  // How fierce is tower competition?
  readonly winnerCertainty: number;       // Confidence in current winner
}

// ============================================================================
// SOMATIC STATE - High-level body awareness for next-context injection
// ============================================================================

export type StressLevel = 'calm' | 'alert' | 'stressed' | 'overwhelmed';
export type CognitiveLoad = 'light' | 'moderate' | 'heavy' | 'saturated';

/**
 * SomaticState is the "conscious" representation of body state -
 * what gets injected into the next input context as body awareness.
 */
export interface SomaticState {
  // Clarity & Load
  readonly globalClarity: number;         // 0-1, how clear is the system's understanding?
  readonly cognitiveLoad: CognitiveLoad;
  
  // Topic & Routing
  readonly dominantTopic: string | null;  // What topic are we locked onto?
  readonly routingStatus: RoutingStatus;
  readonly winner: string | null;         // Current winning tower
  
  // System Health
  readonly stressLevel: StressLevel;
  readonly stress: number;                // Raw stress value 0-1
  readonly coherence: number;             // System coherence 0-1
  readonly entropy: number;               // System entropy 0-1
  
  // Competition Summary
  readonly candidateCount: number;
  readonly activeTowerCount: number;
  readonly competitionIntensity: number;
  
  // Timestamps
  readonly tick: number;
  readonly timestamp: number;
  
  // Derived Recommendations
  readonly needsClarification: boolean;   // High entropy, many candidates
  readonly shouldDampen: boolean;         // Stress > threshold
  readonly shouldAllowMore: boolean;      // NO_MATCH, few candidates
}

// ============================================================================
// AUTONOMIC REGULATION - Actions SX1 can recommend
// ============================================================================

export type AutonomicAction = 
  | 'NONE'           // No intervention needed
  | 'DAMPEN_GAIN'    // Reduce sensitivity (stress > 0.9)
  | 'CLARIFY'        // Request clarification (high entropy + many candidates)
  | 'ALLOW_MORE'     // Widen search (NO_MATCH + few candidates)
  | 'STABILIZE';     // General stabilization request

export interface AutonomicRecommendation {
  readonly action: AutonomicAction;
  readonly reason: string;
  readonly confidence: number;            // 0-1
  readonly somaticState: SomaticState;
  readonly witnessReceipt: SX1WitnessReceipt | null;  // Non-null when action ≠ NONE
}

// ============================================================================
// WITNESS RECEIPT - CHR8-style integrity record
// ============================================================================

/**
 * SX1WitnessReceipt is emitted when autonomic regulation recommends an action.
 * This creates an immutable record in the WORM ledger for integrity tracking.
 */
export interface SX1WitnessReceipt {
  readonly receiptId: string;             // Unique identifier
  readonly timestamp: number;             // Unix epoch ms
  readonly tick: number;                  // System tick at receipt time
  
  // What triggered the receipt
  readonly trigger: AutonomicAction;
  readonly triggerReason: string;
  
  // Snapshot at time of trigger (for audit)
  readonly snapshotDigest: {
    readonly routingStatus: RoutingStatus;
    readonly stress: number;
    readonly entropy: number;
    readonly coherence: number;
    readonly candidateCount: number;
    readonly winner: string | null;
  };
  
  // Proprioceptive state at trigger
  readonly proprioceptiveDigest: {
    readonly alignmentGradient: number;
    readonly coherenceGradient: number;
    readonly stressGradient: number;
    readonly inhibition: number;
  };
  
  // Chain integrity (CHR8 alignment)
  readonly previousReceiptId: string | null;
  readonly sequenceNumber: number;
}

// ============================================================================
// INPUT CONTEXT EXTENSION - For next-context injection
// ============================================================================

/**
 * Extension interface for injecting somatic awareness into input context.
 * This allows the next sensory packet to "feel" the system's body state.
 */
export interface SomaticAwareContext {
  readonly somaticAwareness?: SomaticState;
  readonly lastRegulationAction?: AutonomicAction;
  readonly bodyStateHash?: string;        // For deduplication
}

// ============================================================================
// HISTORY & WINDOWING
// ============================================================================

export interface SX1HistoryWindow {
  readonly snapshots: readonly TelemetrySnapshot[];
  readonly windowSize: number;
  readonly oldestTick: number;
  readonly newestTick: number;
  readonly averageStress: number;
  readonly averageCoherence: number;
  readonly trendDirection: 'improving' | 'stable' | 'degrading';
}

// ============================================================================
// TYPE GUARDS
// ============================================================================

export function isTelemetrySnapshot(obj: unknown): obj is TelemetrySnapshot {
  if (typeof obj !== 'object' || obj === null) return false;
  const snap = obj as Record<string, unknown>;
  return (
    typeof snap.tick === 'number' &&
    typeof snap.timestamp === 'number' &&
    Array.isArray(snap.towers) &&
    typeof snap.globalCoherence === 'number' &&
    typeof snap.stress === 'number'
  );
}

export function isSomaticState(obj: unknown): obj is SomaticState {
  if (typeof obj !== 'object' || obj === null) return false;
  const state = obj as Record<string, unknown>;
  return (
    typeof state.globalClarity === 'number' &&
    typeof state.cognitiveLoad === 'string' &&
    typeof state.stressLevel === 'string' &&
    typeof state.tick === 'number'
  );
}

export function isWitnessReceipt(obj: unknown): obj is SX1WitnessReceipt {
  if (typeof obj !== 'object' || obj === null) return false;
  const receipt = obj as Record<string, unknown>;
  return (
    typeof receipt.receiptId === 'string' &&
    typeof receipt.trigger === 'string' &&
    typeof receipt.sequenceNumber === 'number'
  );
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const SX1_CONSTANTS = {
  // Thresholds
  STRESS_DAMPEN_THRESHOLD: 0.9,
  ENTROPY_CLARIFY_THRESHOLD: 0.7,
  CANDIDATE_CLARIFY_THRESHOLD: 5,
  CANDIDATE_ALLOW_MORE_THRESHOLD: 2,
  
  // Throttling
  FEEDBACK_THROTTLE_MS: 100,
  HISTORY_WINDOW_SIZE: 50,
  
  // Stress Levels
  STRESS_CALM_MAX: 0.3,
  STRESS_ALERT_MAX: 0.6,
  STRESS_STRESSED_MAX: 0.9,
  // > 0.9 = overwhelmed
  
  // Cognitive Load
  LOAD_LIGHT_MAX_CANDIDATES: 2,
  LOAD_MODERATE_MAX_CANDIDATES: 5,
  LOAD_HEAVY_MAX_CANDIDATES: 10,
  // > 10 = saturated
} as const;
