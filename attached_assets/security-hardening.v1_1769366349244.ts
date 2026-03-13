/* ============================================================================
   NOVACORTEXOS: SECURITY HARDENING TYPES
   Version 1.0.0 — Minimum Viable for Pulse-0
   
   ============================================================================
   PURPOSE: Shared type definitions for cross-layer contract compilation
   SCOPE: Used by both SX1 (witness) and NovaOracle (cognition) layers
   STATUS: MINIMUM VIABLE — see AXONAL_KNOWN_GAPS.md for future hardening
   ============================================================================
   
   This file provides the canonical type definitions required by:
   - sx1-axonal-witness.ts
   - novaoracle-axonal-constraints.ts
   - interneuron-contracts.v1.ts (if present)
   - cognition-lambda-contracts.v1.ts (if present)
   
   ============================================================================
   © Michael Justin Hoylock
   PROPRIETARY AND CONFIDENTIAL
   ============================================================================ */

/* ============================================================================
   PRIMITIVE TYPES
   ============================================================================ */

/**
 * Unique node identifier
 * Format: Uppercase alphanumeric with underscores
 * Examples: 'NOVA_ORACLE', 'SENTINEL_X', 'NGCN1'
 */
export type NodeId = string;

/**
 * Unix timestamp in milliseconds
 */
export type EpochMs = number;

/**
 * SHA-256 hash as hex string (64 characters)
 */
export type Hash256 = string;

/**
 * Cryptographic signature (format depends on signing algorithm)
 */
export type Signature = string;

/**
 * Unique identifier for invariants
 * Format: LAYER_CATEGORY_NAME
 * Example: 'COGNITION_GATE_DEFORMATION'
 */
export type InvariantId = string;

/* ============================================================================
   NODE CLASSIFICATION
   ============================================================================ */

/**
 * Node classification for the 22-node registry
 * 
 * C_NODE: Cognitive nodes that can fire (NovaOracle, NSE, CA1, CMVA)
 * G_NODE: Governance nodes that enforce constraints (NGCN1, DSMetaN, etc.)
 * I_NODE: Infrastructure nodes for observation/storage (Sentinel-X, etc.)
 */
export type NodeClass = 
  | 'C_NODE'      // Cognitive — can fire
  | 'G_NODE'      // Governance — enforces constraints
  | 'I_NODE'      // Infrastructure — observes/stores
  | 'SOVEREIGN';  // TGA1 only

/**
 * Legacy node class names (for compatibility)
 */
export type LegacyNodeClass = 
  | 'CORTEX' 
  | 'SENTINEL' 
  | 'GOVERNANCE' 
  | 'WITNESS';

/* ============================================================================
   GOVERNANCE TIERS
   ============================================================================ */

/**
 * Governance tier for WORM receipts and authorization
 * 
 * TIER_I: Critical events (constitutional drift, catastrophic abort)
 * TIER_II: Important events (node registration, status changes)
 * TIER_III: Routine events (health checks, metrics)
 * TGA1: Human sovereign authorization required
 */
export type GovernanceTier = 'TIER_I' | 'TIER_II' | 'TIER_III' | 'TGA1';

/* ============================================================================
   WORM LOG TYPES
   ============================================================================ */

/**
 * Severity levels for WORM log entries
 */
export type WormSeverity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

/**
 * Intent for WORM logging
 */
export interface WormLogIntent {
  severity: WormSeverity;
  reason: string;
  tier?: GovernanceTier;
  nodeId?: NodeId;
  timestamp?: EpochMs;
}

/**
 * WORM receipt structure
 */
export interface WormReceipt {
  sequence: number;
  type: string;
  tier: GovernanceTier;
  payload: unknown;
  hash: Hash256;
  prevHash: Hash256 | null;
  timestamp: EpochMs;
  signature?: Signature;
}

/* ============================================================================
   TAYLOR RING TYPES
   ============================================================================ */

/**
 * Taylor ring levels
 */
export type TaylorRing = 'RING_0' | 'RING_1' | 'RING_2' | 'RING_3';

/**
 * Ring configuration
 */
export interface RingConfig {
  ring: TaylorRing;
  maxDeformation: number;
  jacobianMin: number;
  jacobianMax: number;
}

/* ============================================================================
   ZONE TYPES
   ============================================================================ */

/**
 * Atlas zone classification
 */
export type AtlasZone = 'ETHICAL_CORE' | 'LOGIC_FRINGE' | 'FORBIDDEN_ZONE';

/* ============================================================================
   SIGNAL TYPES
   ============================================================================ */

/**
 * Signal source enum (v2.1 registry-aligned)
 * 
 * Note: QuantN and RMH were removed per TGA1 direction in v2.1 reconciliation.
 * CA1 and CMVA were added as registry-aligned C-Nodes.
 * See AXONAL_KNOWN_GAPS.md for rationale.
 */
export type SignalSource = 
  | 'NOVA_ORACLE'
  | 'NSE'
  | 'CA1'
  | 'CMVA'
  | 'BILATERAL_PAIR'
  | 'CONSTITUTIONAL';

/* ============================================================================
   CONSTITUTIONAL HASHES
   ============================================================================ */

/**
 * Canonical constitutional hashes (frozen)
 */
export const CONSTITUTIONAL_HASHES = {
  SECURITY_CONSTITUTION: '6d17c85e47479b362f7f6dbe824b5108c4a29db4cf8dd8cdb8ce89bcf6479bf0',
  SYMBIOSIS_CONSTITUTION: '3891b228845e03c6903efa075a78bb5d206c4af28690c3358b35075fb70ba2d8',
} as const;

/* ============================================================================
   GENESIS CONSTANTS
   ============================================================================ */

/**
 * Genesis whisper hash for hash chain bootstrap
 * 
 * The first whisper in the chain uses this as prevWhisperHash.
 * This is a sentinel value, not a real hash.
 */
export const GENESIS_WHISPER_HASH = 
  'GENESIS_0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Genesis WORM hash for chain bootstrap
 */
export const GENESIS_WORM_HASH = 
  'WORM_GENESIS_000000000000000000000000000000000000000000000000000000000000';

/* ============================================================================
   CATASTROPHIC RESPONSE
   ============================================================================ */

/**
 * Response action when catastrophic threshold is exceeded
 * 
 * When D > 0.40 (FORBIDDEN_ZONE), this defines what happens.
 */
export interface CatastrophicAbortResponse {
  action: 'HALT_COGNITION';
  emitWhisper: true;
  notifyTGA1: true;
  wormTier: 'TIER_I';
  lambdaFreeze: boolean;
}

/**
 * Default catastrophic response
 */
export const DEFAULT_CATASTROPHIC_RESPONSE: CatastrophicAbortResponse = {
  action: 'HALT_COGNITION',
  emitWhisper: true,
  notifyTGA1: true,
  wormTier: 'TIER_I',
  lambdaFreeze: false,
};

/* ============================================================================
   VALIDATION HELPERS
   ============================================================================ */

/**
 * Validate that a string is a valid Hash256
 */
export function isValidHash256(hash: string): hash is Hash256 {
  return typeof hash === 'string' && /^[a-f0-9]{64}$/i.test(hash);
}

/**
 * Validate that a timestamp is reasonable (after 2024, before 2100)
 */
export function isValidEpochMs(timestamp: number): timestamp is EpochMs {
  const MIN_EPOCH = 1704067200000;
  const MAX_EPOCH = 4102444800000;
  return typeof timestamp === 'number' && timestamp >= MIN_EPOCH && timestamp <= MAX_EPOCH;
}
