/**
 * BIOLLM Memory Condensation System - Core Types
 * 
 * Implements memory as "zipped" curvature primitives rather than decaying weights.
 * Memories are condensed (compressed) for long-term storage and unzipped (restored) on demand.
 * 
 * Based on biological chromosome condensation via condensin complexes.
 */

export interface BabelCoordinate {
  u: number;  // 0-255
  v: number;  // 0-255
  w: number;  // 0-255
}

export type MemoryDenomination = 
  | 'CONSTITUTIONAL'  // Highest priority - never fully condense
  | 'REFLEX'          // Protein-level reflexes - O(1) retrieval
  | 'KNOWLEDGE'       // General learned knowledge
  | 'EPHEMERAL';      // Temporary, can be aggressively condensed

export interface SerialNumber {
  denomination: MemoryDenomination;
  series: string;           // Constitutional epoch (e.g., "2026A")
  coordinateHash: string;   // Hash of babel coordinate
  checkDigit: string;       // Verification digit
  full: string;             // Complete serial string
}

export interface SecurityFeatures {
  stateHash: string;
  voteRatioAtWrite: number;
  reproducibilityScore: number;
  anchorDigest: string;
  mintTimestamp: number;
  lastVerified: number;
}

export interface EvidencePayload {
  voteRatio: number;
  distance: number;
  stateHash: string;
  probeResults?: ProbeResult[];
  atpCost?: number;
  journeyTimestamp?: number;
}

export interface ProbeResult {
  probeId: string;
  vote: string;
  confidence: number;
}

export interface MemoryBasin {
  id: string;
  center: BabelCoordinate;
  depth: number;              // α - current strength (may be decayed)
  originalDepth: number;      // α₀ - strength at last reinforcement
  width: number;              // σ - abstraction radius (scaled to 256³ space)
  anchor: string;             // SIP provenance digest for L5 injectivity
  semanticLabel: string;
  constitutionalText?: string;
  sourceManifoldId?: string;
  activationCount: number;
  lastActivated: number;
  createdAt: number;
  potentiated: boolean;
  isCondensed: boolean;
  condensationLevel: number;
  serialNumber?: SerialNumber;
}

export interface SerializedBasinParameters {
  center: BabelCoordinate;
  depth: number;
  originalDepth: number;
  width: number;
  semanticLabel: string;
  constitutionalText?: string;
  sourceManifoldId?: string;
  activationCount: number;
  potentiated: boolean;
}

export interface CondensedMemory {
  serialNumber: SerialNumber;
  denomination: MemoryDenomination;
  basinParameters: SerializedBasinParameters;
  security: SecurityFeatures;
  condensedAt: number;
  archiveRef: string;
  unzipCount: number;
  lastUnzipped?: number;
  compressedSize: number;
  expandedSize: number;
  compressionRatio: number;
}

export interface CondensationResult {
  success: boolean;
  serialNumber?: SerialNumber;
  archiveRef?: string;
  atpRecovered: number;
  compressionRatio?: number;
  error?: string;
}

export interface RetrievalResult {
  success: boolean;
  basin?: MemoryBasin;
  atpCost: number;
  fromArchive: boolean;
  error?: string;
}

export interface WriteRequest {
  query: string;
  evidence: EvidencePayload;
  targetCoordinate: BabelCoordinate;
  denomination?: MemoryDenomination;
  semanticLabel?: string;
  constitutionalText?: string;
}

export interface WriteResult {
  success: boolean;
  basinId?: string;
  serialNumber?: SerialNumber;
  atpCost: number;
  reason?: string;
}

export interface WriteThresholds {
  minVoteRatio: number;
  maxDistance: number;
  minReproducibility: number;
  minAtpBudget: number;
}

export interface CondensationConfig {
  inactivityThresholdMs: number;
  capacityPressureThreshold: number;
  protectedDenominations: MemoryDenomination[];
  minActivationsBeforeCondense: number;
  unzipCostFactor: number;
  zipCostFactor: number;
}

export const DEFAULT_WRITE_THRESHOLDS: WriteThresholds = {
  minVoteRatio: 0.7,
  maxDistance: 5.0,
  minReproducibility: 0.9,
  minAtpBudget: 10.0,
};

export const DEFAULT_CONDENSATION_CONFIG: CondensationConfig = {
  inactivityThresholdMs: 24 * 60 * 60 * 1000,
  capacityPressureThreshold: 0.8,
  protectedDenominations: ['CONSTITUTIONAL', 'REFLEX'],
  minActivationsBeforeCondense: 3,
  unzipCostFactor: 0.5,
  zipCostFactor: 0.3,
};

export interface ArchiveIndexEntry {
  serialNumber: SerialNumber;
  coordinate: BabelCoordinate;
  archiveRef: string;
  condensedAt: number;
  denomination: MemoryDenomination;
  semanticLabel: string;
  depth: number;
}

export interface ArchiveIndex {
  entries: Map<string, ArchiveIndexEntry>;
  byCoordinate: Map<string, string[]>;
  byDenomination: Map<MemoryDenomination, string[]>;
  totalCondensed: number;
  totalBytesArchived: number;
}

export interface ArchiveStats {
  totalMemories: number;
  totalBytes: number;
  byDenomination: Record<MemoryDenomination, number>;
  uniqueCoordinates: number;
  createdAt: number;
  lastCompacted: number;
}

export interface AtpState {
  balance: number;
  maxCapacity: number;
  regenerationRate: number;
  lastRegeneration: number;
}

export interface DecayConfig {
  decayLambda: number;       // Decay constant per millisecond
  minDepth: number;          // Basin never fully disappears
}

export interface BasinPhysicsConfig {
  baseWidth: number;         // Base abstraction radius for 256³ space
  widthCoherenceFactor: number;  // How much coherence affects width
}

export const DEFAULT_DECAY_CONFIG: DecayConfig = {
  decayLambda: 0.00001,      // ~10% decay per 10 seconds
  minDepth: 0.5,             // Minimum depth (never disappears)
};

export const DEFAULT_BASIN_PHYSICS: BasinPhysicsConfig = {
  baseWidth: 80,             // Scaled for 256³ Babel space
  widthCoherenceFactor: 0.3, // Higher coherence = narrower (more specific)
};
