/**
 * BIOLLM Memory Condensation System - Core Types
 * 
 * This system implements memory as "zipped" curvature primitives
 * rather than decaying weights. Memories are condensed (compressed)
 * for long-term storage and unzipped (restored) on demand.
 * 
 * Based on the biological model of chromosome condensation via
 * condensin complexes - active compression for safe storage.
 */

// ============================================================================
// BABEL COORDINATE SYSTEM
// ============================================================================

/**
 * Position in the semantic manifold (Library of Babel)
 * Each axis represents a semantic dimension:
 * - U: Abstract (0) ↔ Concrete (255)
 * - V: Emotional (0) ↔ Logical (255)
 * - W: Temporal (0) ↔ Eternal (255)
 */
export interface BabelCoordinate {
  u: number;  // 0-255
  v: number;  // 0-255
  w: number;  // 0-255
}

// ============================================================================
// CURRENCY-STYLE SERIAL NUMBER SYSTEM
// ============================================================================

/**
 * Memory denomination - like currency denominations
 * Determines importance, retrieval priority, and condensation rules
 */
export type MemoryDenomination = 
  | 'CONSTITUTIONAL'  // Highest priority - never fully condense
  | 'REFLEX'          // Protein-level reflexes - O(1) retrieval
  | 'KNOWLEDGE'       // General learned knowledge
  | 'EPHEMERAL';      // Temporary, can be aggressively condensed

/**
 * Currency-style serial number for memory identification
 * Format: [DENOM]-[SERIES]-[COORDINATE_HASH]-[CHECK]
 * Example: CONST-2026A-7F3D2A1B-4K
 */
export interface SerialNumber {
  denomination: MemoryDenomination;
  series: string;           // Constitutional epoch (e.g., "2026A")
  coordinateHash: string;   // Hash of babel coordinate
  checkDigit: string;       // Verification digit
  full: string;             // Complete serial string
}

/**
 * Security features for memory verification
 * Like security features on currency
 */
export interface SecurityFeatures {
  stateHash: string;              // Cryptographic hash of memory state
  voteRatioAtWrite: number;       // Coherence at time of minting
  reproducibilityScore: number;   // Stability across multiple reads
  anchorDigest: string;           // Link to evidence chain
  mintTimestamp: number;          // When the memory was created
  lastVerified: number;           // Last successful verification
}

// ============================================================================
// EVIDENCE PAYLOAD (Audit Trail)
// ============================================================================

/**
 * Evidence payload from ensemble journey
 * Provides the gating signals for write operations
 */
export interface EvidencePayload {
  voteRatio: number;              // Macroscopic coherence (0-1)
  distance: number;               // Proximity to stable configuration
  stateHash: string;              // Hash of the cube state
  probeResults: ProbeResult[];    // Individual probe votes
  atpCost: number;                // Metabolic cost of the journey
  journeyTimestamp: number;       // When the journey completed
}

export interface ProbeResult {
  probeId: string;
  vote: string;
  confidence: number;
}

// ============================================================================
// BASIN (Attractor in the Manifold)
// ============================================================================

/**
 * A basin is a gravity well in the semantic manifold
 * Trajectories fall into basins - this is how retrieval works
 */
export interface Basin {
  id: string;
  
  // Geometric parameters
  center: BabelCoordinate;        // Where the basin lives
  depth: number;                  // α - strength/reinforcement (0-10)
  width: number;                  // σ - abstraction radius (0-50)
  
  // Metadata
  semanticLabel: string;          // Human-readable name
  constitutionalText?: string;    // For constitutional basins
  sourceManifoldId?: string;      // Link to manifold gravity well
  
  // State
  activationCount: number;        // Times accessed
  lastActivated: number;          // Timestamp
  potentiated: boolean;           // LTP threshold reached
  
  // Condensation state
  isCondensed: boolean;           // true = zipped
  condensationLevel: number;      // 1-10 (10 = maximally compressed)
}

// ============================================================================
// CONDENSED MEMORY (Zipped State)
// ============================================================================

/**
 * A condensed memory - the "zipped" form of a basin
 * Contains everything needed to restore the basin on demand
 */
export interface CondensedMemory {
  // Currency-style identification
  serialNumber: SerialNumber;
  denomination: MemoryDenomination;
  
  // Serialized basin parameters (the "zip contents")
  basinParameters: SerializedBasinParameters;
  
  // Security features
  security: SecurityFeatures;
  
  // Archive metadata
  condensedAt: number;            // When zipped
  archiveRef: string;             // Content-addressed storage key
  unzipCount: number;             // Times retrieved
  lastUnzipped?: number;          // Last retrieval timestamp
  
  // Size metrics
  compressedSize: number;         // Bytes when condensed
  expandedSize: number;           // Bytes when active
  compressionRatio: number;       // How much space saved
}

/**
 * Serialized form of basin parameters for cold storage
 */
export interface SerializedBasinParameters {
  center: BabelCoordinate;
  depth: number;
  width: number;
  semanticLabel: string;
  constitutionalText?: string;
  sourceManifoldId?: string;
  activationCount: number;
  potentiated: boolean;
}

// ============================================================================
// CONDENSATION PROTOCOL
// ============================================================================

/**
 * Result of a condensation (zip) operation
 */
export interface CondensationResult {
  success: boolean;
  serialNumber?: SerialNumber;
  archiveRef?: string;
  atpRecovered: number;           // Energy freed by condensing
  compressionRatio?: number;
  error?: string;
}

/**
 * Result of a retrieval (unzip) operation
 */
export interface RetrievalResult {
  success: boolean;
  basin?: Basin;
  atpCost: number;                // Energy spent to unzip
  fromArchive: boolean;           // true if fetched from cold storage
  error?: string;
}

/**
 * Write operation request
 */
export interface WriteRequest {
  query: string;
  evidence: EvidencePayload;
  targetCoordinate: BabelCoordinate;
  denomination?: MemoryDenomination;
  semanticLabel?: string;
  constitutionalText?: string;
}

/**
 * Write operation result
 */
export interface WriteResult {
  success: boolean;
  basinId?: string;
  serialNumber?: SerialNumber;
  atpCost: number;
  reason?: string;
}

// ============================================================================
// THRESHOLDS AND CONFIGURATION
// ============================================================================

/**
 * Write gate thresholds (fail-closed)
 */
export interface WriteThresholds {
  minVoteRatio: number;           // τ_v - coherence threshold
  maxDistance: number;            // τ_d - proximity threshold
  minReproducibility: number;     // Stability threshold
  minAtpBudget: number;           // Metabolic threshold
}

/**
 * Condensation configuration
 */
export interface CondensationConfig {
  // When to trigger condensation
  inactivityThresholdMs: number;  // Condense after this much inactivity
  capacityPressureThreshold: number; // Condense when capacity exceeds this
  
  // What can be condensed
  protectedDenominations: MemoryDenomination[]; // Never fully condense
  minActivationsBeforeCondense: number;
  
  // Costs
  unzipCostFactor: number;        // ATP cost multiplier for retrieval
  zipCostFactor: number;          // ATP cost multiplier for condensation
}

/**
 * Default configuration values
 */
export const DEFAULT_WRITE_THRESHOLDS: WriteThresholds = {
  minVoteRatio: 0.7,              // 70% coherence required
  maxDistance: 5.0,               // Must be close to stable config
  minReproducibility: 0.9,        // 90% reproducibility required
  minAtpBudget: 10.0,             // Minimum ATP for write
};

export const DEFAULT_CONDENSATION_CONFIG: CondensationConfig = {
  inactivityThresholdMs: 24 * 60 * 60 * 1000, // 24 hours
  capacityPressureThreshold: 0.8, // 80% capacity
  protectedDenominations: ['CONSTITUTIONAL', 'REFLEX'],
  minActivationsBeforeCondense: 3,
  unzipCostFactor: 0.5,
  zipCostFactor: 0.3,
};

// ============================================================================
// ARCHIVE INDEX
// ============================================================================

/**
 * Index entry for condensed memories
 * Kept in hot memory for fast lookup
 */
export interface ArchiveIndexEntry {
  serialNumber: SerialNumber;
  coordinate: BabelCoordinate;
  archiveRef: string;
  condensedAt: number;
  denomination: MemoryDenomination;
  semanticLabel: string;
  depth: number;                  // For priority sorting
}

/**
 * The complete archive index
 */
export interface ArchiveIndex {
  entries: Map<string, ArchiveIndexEntry>; // keyed by serial number full string
  byCoordinate: Map<string, string[]>;     // coordinate hash → serial numbers
  byDenomination: Map<MemoryDenomination, string[]>;
  totalCondensed: number;
  totalBytesArchived: number;
}
