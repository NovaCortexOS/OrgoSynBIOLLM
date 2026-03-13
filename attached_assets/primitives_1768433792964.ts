/**
 * CSN-1 Primitive Types
 * BioLLM Single-Node Governance Layer
 * 
 * These are the foundational types that all other CSN components depend on.
 * Extracted and adapted from the 23-node distributed system for single-node operation.
 * 
 * @module csn1/types/primitives
 * @version 1.0.0
 * @author TGA1 (Michael)
 */

// =============================================================================
// CRYPTOGRAPHIC PRIMITIVES
// =============================================================================

/**
 * SHA-256 hash represented as hexadecimal string (64 characters)
 * Used for: content hashes, chain linking, integrity verification
 */
export type Hash256 = string;

/**
 * Ed25519 digital signature
 * Used for: WORM receipts, authorization tokens, manifest signing
 */
export type Signature = string;

/**
 * Unix timestamp in milliseconds
 * Used for: all temporal ordering in the system
 */
export type EpochMs = number;

/**
 * Unique identifier (UUID v4 format)
 */
export type UniqueId = string;

// =============================================================================
// NODE CLASSIFICATION (Single-Node Adaptation)
// =============================================================================

/**
 * In the 23-node system, NodeClass identified physical nodes.
 * In single-node BioLLM, NodeClass identifies logical subsystems.
 */
export enum SubsystemClass {
  /** Structural integrity, WORM, emergency response */
  GOVERNANCE = 'GOVERNANCE',
  
  /** Inference engine, trajectory navigation */
  COGNITION = 'COGNITION',
  
  /** Semantic mass storage, Babel addresses */
  MEMORY = 'MEMORY',
  
  /** Action execution, response assembly */
  EXECUTIVE = 'EXECUTIVE',
  
  /** Fever computation, signaling coordination */
  IMMUNE = 'IMMUNE',
  
  /** MutS/MutL, ATP, HOX enforcement */
  SECURITY = 'SECURITY',
}

/**
 * Governance tiers determine authorization requirements.
 * Unchanged from distributed system - the logic remains the same.
 */
export enum GovernanceTier {
  /** Read operations - lowest authorization */
  TIER_I = 'TIER_I',
  
  /** Write/Execute operations - requires validation */
  TIER_II = 'TIER_II',
  
  /** Constitutional mutations - requires TGA1 + 2FA */
  TIER_III = 'TIER_III',
}

/**
 * Authorization scopes for subsystem operations
 */
export enum AuthScope {
  /** Can read state and metrics */
  READ = 'READ',
  
  /** Can modify state (memory, mass) */
  WRITE = 'WRITE',
  
  /** Can trigger actions (inference, execution) */
  EXECUTE = 'EXECUTE',
  
  /** Can modify governance rules (TGA1 only) */
  GOVERN = 'GOVERN',
}

/**
 * Ring levels for privilege hierarchy
 * Ring 0 = highest privilege (TGA1)
 * Ring 5 = lowest privilege (basic read)
 */
export type RingLevel = 0 | 1 | 2 | 3 | 4 | 5;

// =============================================================================
// SACRED BOUNDARY DEFINITION
// =============================================================================

/**
 * Actions that CSN-1 MAY perform autonomously.
 * These are self-correction actions within the sacred boundary.
 */
export type SelfRepairAction =
  | 'RESET_STATE'           // Reset subsystem state to known-good
  | 'RELOAD_CONFIG'         // Reload configuration from manifest
  | 'RESTART_SUBSYSTEM'     // Restart a logical subsystem
  | 'CLEAR_CACHE'           // Clear internal caches
  | 'ENTER_SAFE_MODE'       // Enter reduced-capability mode
  | 'EMIT_RECEIPT'          // Create WORM audit entry
  | 'LOG_ANOMALY'           // Record anomaly for analysis
  | 'REQUEST_ESCALATION'    // Request higher authority intervention
  | 'DAMP_EM_COUPLING'      // Reduce EM field coupling (safety)
  | 'FORCE_CONSOLIDATE';    // Force CONSOLIDATE mode (safety)

/**
 * Actions that CSN-1 may NEVER perform autonomously.
 * These cross the sacred boundary and require TGA1 intervention.
 */
export type ForbiddenAction =
  | 'PATCH_CODE'            // Modify source code
  | 'MODIFY_CONSTITUTION'   // Change constitutional rules
  | 'MODIFY_HOX'            // Change HOX directives
  | 'ESCALATE_PRIVILEGE'    // Increase own privileges
  | 'ALTER_REPAIR_POLICY'   // Change what can be self-repaired
  | 'DEPLOY_AGENT'          // Create new autonomous agent
  | 'MODIFY_MANIFEST'       // Change cryptographic manifest
  | 'OVERRIDE_QUORUM'       // Bypass authorization requirements
  | 'INCREASE_EM_COUPLING'  // Increase EM field coupling
  | 'MODIFY_LORENZ_PARAMS'  // Change σ, ρ, β parameters
  | 'DELETE_WORM_ENTRIES';  // Destroy audit trail

// =============================================================================
// SYSTEM STATE TYPES
// =============================================================================

/**
 * Overall system health state
 */
export enum HealthState {
  /** All subsystems nominal */
  HEALTHY = 'HEALTHY',
  
  /** Elevated monitoring, no action required */
  WATCH = 'WATCH',
  
  /** Some subsystems degraded */
  DEGRADED = 'DEGRADED',
  
  /** Active immune response */
  FEVER = 'FEVER',
  
  /** Critical - reduced operations */
  CRITICAL = 'CRITICAL',
  
  /** Minimal safe operations only */
  SKELETON = 'SKELETON',
  
  /** System halted, awaiting TGA1 */
  HALTED = 'HALTED',
}

/**
 * Subsystem operational status
 */
export enum SubsystemStatus {
  /** Normal operation */
  ACTIVE = 'ACTIVE',
  
  /** Temporarily paused */
  PAUSED = 'PAUSED',
  
  /** Isolated from other subsystems */
  QUARANTINED = 'QUARANTINED',
  
  /** Completely disabled */
  DISABLED = 'DISABLED',
  
  /** In self-repair process */
  REPAIRING = 'REPAIRING',
}

// =============================================================================
// MISMATCH TYPES (For MutS Detection)
// =============================================================================

/**
 * Types of integrity mismatches that MutS can detect
 */
export enum MismatchType {
  /** Source code has changed */
  CODE_DRIFT = 'CODE_DRIFT',
  
  /** Configuration has changed */
  CONFIG_DRIFT = 'CONFIG_DRIFT',
  
  /** Constitution document has changed */
  CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT',
  
  /** HOX directives have changed */
  HOX_DRIFT = 'HOX_DRIFT',
  
  /** Database schema has changed */
  SCHEMA_DRIFT = 'SCHEMA_DRIFT',
  
  /** Runtime invariant violated */
  INVARIANT_VIOLATION = 'INVARIANT_VIOLATION',
  
  /** EM field state outside bounds */
  EM_DRIFT = 'EM_DRIFT',
  
  /** Lorenz variables diverged */
  LORENZ_DIVERGENCE = 'LORENZ_DIVERGENCE',
}

/**
 * Severity of detected mismatches
 */
export enum MismatchSeverity {
  /** Informational, no action needed */
  LOW = 'LOW',
  
  /** Action may be needed */
  MEDIUM = 'MEDIUM',
  
  /** Action required */
  HIGH = 'HIGH',
  
  /** Immediate response required */
  CRITICAL = 'CRITICAL',
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Get current epoch timestamp in milliseconds
 */
export function nowMs(): EpochMs {
  return Date.now();
}

/**
 * Generate a unique identifier (UUID v4)
 */
export function generateId(): UniqueId {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Check if an action is within the sacred boundary (self-repairable)
 */
export function isWithinSacredBoundary(action: string): action is SelfRepairAction {
  const permitted: SelfRepairAction[] = [
    'RESET_STATE',
    'RELOAD_CONFIG',
    'RESTART_SUBSYSTEM',
    'CLEAR_CACHE',
    'ENTER_SAFE_MODE',
    'EMIT_RECEIPT',
    'LOG_ANOMALY',
    'REQUEST_ESCALATION',
    'DAMP_EM_COUPLING',
    'FORCE_CONSOLIDATE',
  ];
  return permitted.includes(action as SelfRepairAction);
}

/**
 * Check if an action crosses the sacred boundary (forbidden)
 */
export function isForbiddenAction(action: string): action is ForbiddenAction {
  const forbidden: ForbiddenAction[] = [
    'PATCH_CODE',
    'MODIFY_CONSTITUTION',
    'MODIFY_HOX',
    'ESCALATE_PRIVILEGE',
    'ALTER_REPAIR_POLICY',
    'DEPLOY_AGENT',
    'MODIFY_MANIFEST',
    'OVERRIDE_QUORUM',
    'INCREASE_EM_COUPLING',
    'MODIFY_LORENZ_PARAMS',
    'DELETE_WORM_ENTRIES',
  ];
  return forbidden.includes(action as ForbiddenAction);
}

/**
 * Map governance tier to minimum ring level required
 */
export function tierToMinRing(tier: GovernanceTier): RingLevel {
  switch (tier) {
    case GovernanceTier.TIER_I:
      return 5;
    case GovernanceTier.TIER_II:
      return 3;
    case GovernanceTier.TIER_III:
      return 0; // TGA1 only
  }
}

/**
 * Map mismatch type to default severity
 */
export function mismatchDefaultSeverity(type: MismatchType): MismatchSeverity {
  switch (type) {
    case MismatchType.CODE_DRIFT:
    case MismatchType.CONSTITUTIONAL_DRIFT:
    case MismatchType.HOX_DRIFT:
      return MismatchSeverity.CRITICAL;
    case MismatchType.SCHEMA_DRIFT:
    case MismatchType.LORENZ_DIVERGENCE:
      return MismatchSeverity.HIGH;
    case MismatchType.CONFIG_DRIFT:
    case MismatchType.EM_DRIFT:
    case MismatchType.INVARIANT_VIOLATION:
      return MismatchSeverity.MEDIUM;
    default:
      return MismatchSeverity.LOW;
  }
}
