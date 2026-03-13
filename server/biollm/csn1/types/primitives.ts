/**
 * CSN-1 Structural Sentinel - Primitive Types
 * ============================================
 * Stage 1 of 7-Stage Biological Seal
 * 
 * Defines the foundational type system for constitutional governance.
 * These types encode the sacred boundary between self-repair and TGA1-required actions.
 */

// ============================================================================
// CRYPTOGRAPHIC PRIMITIVES
// ============================================================================

export type Hash256 = string & { readonly _brand: unique symbol };
export type Signature = string & { readonly _brand: unique symbol };
export type EpochMs = number & { readonly _brand: unique symbol };
export type UniqueId = string & { readonly _brand: unique symbol };

export function createHash256(value: string): Hash256 {
  return value as Hash256;
}

export function createSignature(value: string): Signature {
  return value as Signature;
}

export function createEpochMs(value: number): EpochMs {
  return value as EpochMs;
}

export function createUniqueId(value: string): UniqueId {
  return value as UniqueId;
}

// ============================================================================
// SUBSYSTEM CLASSIFICATION
// ============================================================================

/**
 * Logical subsystems that can be monitored and governed.
 * Maps to BioLLM's biological architecture.
 */
export enum SubsystemClass {
  GOVERNANCE = 'GOVERNANCE',     // CSN-1, constitutional enforcement
  COGNITION = 'COGNITION',       // Pipeline, polymerase, inference
  MEMORY = 'MEMORY',             // Memory substrate, WORM store
  EXECUTIVE = 'EXECUTIVE',       // HOX directives, tier routing
  IMMUNE = 'IMMUNE',             // Integrity service, health checks
  SECURITY = 'SECURITY',         // TGA1 authority, capability system
}

// ============================================================================
// GOVERNANCE TIERS
// ============================================================================

/**
 * Authorization levels for actions.
 * Higher tiers require more scrutiny and cannot be self-authorized.
 */
export enum GovernanceTier {
  TIER_I = 'TIER_I',     // Read-only, observational
  TIER_II = 'TIER_II',   // Write, modifies state
  TIER_III = 'TIER_III', // Constitutional, changes invariants
}

/**
 * Get the tier for an action based on its classification.
 */
export function getTierForAction(action: SelfRepairAction | ForbiddenAction): GovernanceTier {
  if (FORBIDDEN_ACTIONS.includes(action as ForbiddenAction)) {
    return GovernanceTier.TIER_III;
  }
  if (TIER_II_ACTIONS.includes(action as SelfRepairAction)) {
    return GovernanceTier.TIER_II;
  }
  return GovernanceTier.TIER_I;
}

// ============================================================================
// SACRED BOUNDARY - SELF-REPAIR VS TGA1-REQUIRED
// ============================================================================

/**
 * Actions CSN-1 MAY perform autonomously (within sacred boundary).
 * These are self-repair actions that don't modify core invariants.
 */
export type SelfRepairAction =
  | 'RESET_STATE'
  | 'RELOAD_CONFIG'
  | 'RESTART_SUBSYSTEM'
  | 'CLEAR_CACHE'
  | 'ENTER_SAFE_MODE'
  | 'EMIT_RECEIPT'
  | 'LOG_ANOMALY'
  | 'REQUEST_ESCALATION'
  | 'DAMP_EM_COUPLING'     // EM: Can reduce coupling (safety)
  | 'FORCE_CONSOLIDATE';   // EM: Can force consolidation mode

/**
 * Tier II self-repair actions (modify state but not invariants).
 */
const TIER_II_ACTIONS: SelfRepairAction[] = [
  'RESET_STATE',
  'RELOAD_CONFIG',
  'RESTART_SUBSYSTEM',
  'CLEAR_CACHE',
  'ENTER_SAFE_MODE',
  'DAMP_EM_COUPLING',
  'FORCE_CONSOLIDATE',
];

/**
 * Actions CSN-1 may NEVER perform without TGA1 authority.
 * These cross the sacred boundary.
 */
export type ForbiddenAction =
  | 'PATCH_CODE'
  | 'MODIFY_CONSTITUTION'
  | 'MODIFY_HOX'
  | 'ESCALATE_PRIVILEGE'
  | 'ALTER_REPAIR_POLICY'
  | 'DEPLOY_AGENT'
  | 'MODIFY_MANIFEST'
  | 'OVERRIDE_QUORUM'
  | 'INCREASE_EM_COUPLING'    // EM: Cannot increase without TGA1
  | 'MODIFY_LORENZ_PARAMS'    // EM: Cannot change σ,ρ,β without TGA1
  | 'DELETE_WORM_ENTRIES';

/**
 * All forbidden actions as array for validation.
 */
export const FORBIDDEN_ACTIONS: ForbiddenAction[] = [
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

/**
 * All self-repair actions as array for validation.
 */
export const SELF_REPAIR_ACTIONS: SelfRepairAction[] = [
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

/**
 * Check if an action is within the sacred boundary.
 */
export function isWithinSacredBoundary(action: string): boolean {
  return SELF_REPAIR_ACTIONS.includes(action as SelfRepairAction);
}

/**
 * Check if an action requires TGA1 authority.
 */
export function requiresTGA1Authority(action: string): boolean {
  return FORBIDDEN_ACTIONS.includes(action as ForbiddenAction);
}

// ============================================================================
// HEALTH STATES
// ============================================================================

/**
 * System health progression.
 * Modeled after biological fever response.
 */
export enum HealthState {
  HEALTHY = 'HEALTHY',       // Normal operation
  WATCH = 'WATCH',           // Elevated monitoring
  DEGRADED = 'DEGRADED',     // Reduced capability
  FEVER = 'FEVER',           // Active immune response
  CRITICAL = 'CRITICAL',     // Emergency measures active
  SKELETON = 'SKELETON',     // Minimal safe operation
  HALTED = 'HALTED',         // Full stop
}

/**
 * Health state severity ordering.
 */
export const HEALTH_SEVERITY: Record<HealthState, number> = {
  [HealthState.HEALTHY]: 0,
  [HealthState.WATCH]: 1,
  [HealthState.DEGRADED]: 2,
  [HealthState.FEVER]: 3,
  [HealthState.CRITICAL]: 4,
  [HealthState.SKELETON]: 5,
  [HealthState.HALTED]: 6,
};

/**
 * Check if one health state is worse than another.
 */
export function isWorseHealth(current: HealthState, candidate: HealthState): boolean {
  return HEALTH_SEVERITY[candidate] > HEALTH_SEVERITY[current];
}

// ============================================================================
// MISMATCH / INTEGRITY VIOLATIONS
// ============================================================================

/**
 * Types of integrity mismatches that can be detected.
 */
export enum MismatchType {
  CODE_DRIFT = 'CODE_DRIFT',               // Code changed unexpectedly
  CONFIG_DRIFT = 'CONFIG_DRIFT',           // Configuration changed
  CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT', // Constitution modified
  HOX_DRIFT = 'HOX_DRIFT',                 // HOX directives changed
  SCHEMA_DRIFT = 'SCHEMA_DRIFT',           // Database schema changed
  INVARIANT_VIOLATION = 'INVARIANT_VIOLATION', // E2/NGCN violation
  EM_DRIFT = 'EM_DRIFT',                   // EM field out of bounds
  LORENZ_DIVERGENCE = 'LORENZ_DIVERGENCE', // Lorenz attractor diverged
}

/**
 * Severity of a mismatch.
 */
export enum MismatchSeverity {
  INFO = 'INFO',         // Logged but no action
  LOW = 'LOW',           // Minor issue
  MEDIUM = 'MEDIUM',     // Moderate concern
  WARNING = 'WARNING',   // Investigate but continue
  HIGH = 'HIGH',         // Significant issue
  ERROR = 'ERROR',       // Requires attention
  CRITICAL = 'CRITICAL', // Immediate action required
}

/**
 * Default severity for a mismatch type.
 */
export function mismatchDefaultSeverity(type: MismatchType): MismatchSeverity {
  switch (type) {
    case MismatchType.CODE_DRIFT:
    case MismatchType.CONSTITUTIONAL_DRIFT:
    case MismatchType.HOX_DRIFT:
      return MismatchSeverity.CRITICAL;
    case MismatchType.INVARIANT_VIOLATION:
    case MismatchType.EM_DRIFT:
    case MismatchType.LORENZ_DIVERGENCE:
      return MismatchSeverity.HIGH;
    case MismatchType.CONFIG_DRIFT:
    case MismatchType.SCHEMA_DRIFT:
      return MismatchSeverity.MEDIUM;
    default:
      return MismatchSeverity.WARNING;
  }
}

/**
 * Check if action is forbidden (requires TGA1).
 */
export function isForbiddenAction(action: string): boolean {
  return FORBIDDEN_ACTIONS.includes(action as ForbiddenAction);
}

// ============================================================================
// AUTHORIZATION SCOPES
// ============================================================================

/**
 * Authorization scopes for operations.
 */
export enum AuthScope {
  READ = 'READ',
  WRITE = 'WRITE',
  EXECUTE = 'EXECUTE',
  ADMIN = 'ADMIN',
  REPAIR = 'REPAIR',
  GOVERNANCE = 'GOVERNANCE',
}

/**
 * A detected mismatch in system integrity.
 */
export interface IntegrityMismatch {
  id: UniqueId;
  type: MismatchType;
  severity: MismatchSeverity;
  subsystem: SubsystemClass;
  description: string;
  expected?: string;
  actual?: string;
  detectedAt: EpochMs;
  resolvedAt?: EpochMs;
  resolution?: string;
}

// ============================================================================
// COGNITIVE MODES (EM Integration)
// ============================================================================

/**
 * Cognitive modes driven by EM field dynamics.
 * Maps to Lorenz attractor regions.
 */
export enum CognitiveMode {
  FOCUS = 'FOCUS',           // High precision, low exploration
  DIFFUSE = 'DIFFUSE',       // Low precision, high exploration
  CONSOLIDATE = 'CONSOLIDATE', // Memory consolidation, reduced activity
}

/**
 * EM field state snapshot.
 */
export interface EMFieldState {
  lorenzX: number;
  lorenzY: number;
  lorenzZ: number;
  alpha: number;           // Coupling constant (0 = disabled)
  cognitiveMode: CognitiveMode;
  stabilityScore: number;  // 0-1, how stable the attractor is
  timestamp: EpochMs;
}

// ============================================================================
// CSN-1 STATUS
// ============================================================================

/**
 * Current CSN-1 operational status.
 */
export interface CSN1Status {
  nodeId: UniqueId;
  healthState: HealthState;
  uptime: number;
  receiptCount: number;
  lastReceiptHash?: Hash256;
  constitutionHash: Hash256;
  emFieldState?: EMFieldState;
  activeMismatches: IntegrityMismatch[];
  skeletonMode: boolean;
}

// ============================================================================
// TYPE GUARDS
// ============================================================================

export function isHash256(value: unknown): value is Hash256 {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
}

export function isSignature(value: unknown): value is Signature {
  return typeof value === 'string' && value.length > 0;
}

export function isUniqueId(value: unknown): value is UniqueId {
  return typeof value === 'string' && value.length > 0;
}

export function isEpochMs(value: unknown): value is EpochMs {
  return typeof value === 'number' && value > 0;
}
