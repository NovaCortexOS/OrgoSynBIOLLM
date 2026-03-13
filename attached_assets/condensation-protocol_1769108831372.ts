/**
 * BIOLLM Condensation Protocol
 * 
 * This is the core "zip/unzip" mechanism for memories.
 * Instead of decay-based forgetting, memories are condensed
 * (compressed) for efficient storage and expanded (unzipped)
 * on demand.
 * 
 * Based on biological chromosome condensation:
 * - Condensin complexes actively compress DNA
 * - ATP-driven process
 * - Reversible (lossless)
 * - Optimized for safe transport, not minimal size
 */

import {
  Basin,
  BabelCoordinate,
  CondensedMemory,
  CondensationResult,
  RetrievalResult,
  SerializedBasinParameters,
  SecurityFeatures,
  MemoryDenomination,
  EvidencePayload,
  WriteRequest,
  WriteResult,
  WriteThresholds,
  CondensationConfig,
  DEFAULT_WRITE_THRESHOLDS,
  DEFAULT_CONDENSATION_CONFIG,
} from '../types/memory-types';

import {
  generateSerialNumber,
  generateAnchorDigest,
  parseSerialNumber,
  getDenominationPriority,
} from '../serial/serial-generator';

import { coldArchive } from '../archive/cold-archive';

// ============================================================================
// ATP METABOLIC SYSTEM
// ============================================================================

/**
 * Simulated ATP store for metabolic constraints
 */
class AtpStore {
  private balance: number = 1000;
  private maxCapacity: number = 1000;
  private regenerationRate: number = 1; // per second
  private lastRegeneration: number = Date.now();
  
  /**
   * Get current ATP balance
   */
  getBalance(): number {
    this.regenerate();
    return this.balance;
  }
  
  /**
   * Debit ATP for an operation
   */
  debit(amount: number): boolean {
    this.regenerate();
    if (this.balance < amount) {
      console.warn(`[ATP] Insufficient: need ${amount}, have ${this.balance}`);
      return false;
    }
    this.balance -= amount;
    console.log(`[ATP] Debited ${amount.toFixed(2)}, balance: ${this.balance.toFixed(2)}`);
    return true;
  }
  
  /**
   * Credit ATP (e.g., from condensation freeing resources)
   */
  credit(amount: number): void {
    this.regenerate();
    this.balance = Math.min(this.balance + amount, this.maxCapacity);
    console.log(`[ATP] Credited ${amount.toFixed(2)}, balance: ${this.balance.toFixed(2)}`);
  }
  
  /**
   * Regenerate ATP over time
   */
  private regenerate(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRegeneration) / 1000;
    const regen = elapsed * this.regenerationRate;
    this.balance = Math.min(this.balance + regen, this.maxCapacity);
    this.lastRegeneration = now;
  }
}

const atpStore = new AtpStore();

// ============================================================================
// ACTIVE BASINS (Hot Memory)
// ============================================================================

/**
 * Active basins in the manifold (not condensed)
 * These have full curvature and enable fast retrieval
 */
const activeBasins: Map<string, Basin> = new Map();

// ============================================================================
// WRITE PROTOCOL
// ============================================================================

/**
 * Write a new memory to the manifold
 * Implements fail-closed write condition
 */
export function writeToManifold(
  request: WriteRequest,
  thresholds: WriteThresholds = DEFAULT_WRITE_THRESHOLDS
): WriteResult {
  console.log(`[Write] Processing write request for "${request.semanticLabel || 'unnamed'}"`);
  
  // Gate 1: Coherence threshold
  if (request.evidence.voteRatio < thresholds.minVoteRatio) {
    return {
      success: false,
      atpCost: 0,
      reason: `coherence: ${request.evidence.voteRatio.toFixed(3)} < ${thresholds.minVoteRatio}`,
    };
  }
  
  // Gate 2: Proximity threshold
  if (request.evidence.distance > thresholds.maxDistance) {
    return {
      success: false,
      atpCost: 0,
      reason: `proximity: ${request.evidence.distance.toFixed(3)} > ${thresholds.maxDistance}`,
    };
  }
  
  // Gate 3: ATP budget
  const writeCost = calculateWriteCost(request);
  if (atpStore.getBalance() < writeCost) {
    return {
      success: false,
      atpCost: 0,
      reason: `metabolic: need ${writeCost.toFixed(2)} ATP, have ${atpStore.getBalance().toFixed(2)}`,
    };
  }
  
  // All gates passed - mint the memory
  const denomination = request.denomination || inferDenomination(request);
  const serialNumber = generateSerialNumber(
    request.targetCoordinate,
    denomination
  );
  
  // Create the basin
  const basin: Basin = {
    id: `basin_${serialNumber.coordinateHash}`,
    center: request.targetCoordinate,
    depth: calculateInitialDepth(request.evidence),
    width: calculateInitialWidth(request.evidence),
    semanticLabel: request.semanticLabel || `Memory at ${serialNumber.coordinateHash}`,
    constitutionalText: request.constitutionalText,
    activationCount: 1,
    lastActivated: Date.now(),
    potentiated: false,
    isCondensed: false,
    condensationLevel: 0,
  };
  
  // Debit ATP
  atpStore.debit(writeCost);
  
  // Store in active memory
  activeBasins.set(basin.id, basin);
  
  console.log(`[Write] Minted ${serialNumber.full} at (${basin.center.u}, ${basin.center.v}, ${basin.center.w})`);
  
  return {
    success: true,
    basinId: basin.id,
    serialNumber,
    atpCost: writeCost,
  };
}

/**
 * Calculate ATP cost for a write operation
 */
function calculateWriteCost(request: WriteRequest): number {
  // Base cost
  let cost = 5.0;
  
  // Higher coherence = lower cost (more stable write)
  cost *= (2 - request.evidence.voteRatio);
  
  // Distance penalty (further from stable = more work)
  cost += request.evidence.distance * 0.5;
  
  // Denomination premium
  if (request.denomination === 'CONSTITUTIONAL') {
    cost *= 1.5; // Constitutional memories cost more to mint
  }
  
  return cost;
}

/**
 * Infer denomination from request
 */
function inferDenomination(request: WriteRequest): MemoryDenomination {
  if (request.constitutionalText) return 'CONSTITUTIONAL';
  if (request.evidence.voteRatio > 0.95) return 'REFLEX';
  if (request.evidence.voteRatio > 0.8) return 'KNOWLEDGE';
  return 'EPHEMERAL';
}

/**
 * Calculate initial basin depth from evidence
 */
function calculateInitialDepth(evidence: EvidencePayload): number {
  // Depth = strength, based on coherence
  return Math.min(10, 3 + evidence.voteRatio * 7);
}

/**
 * Calculate initial basin width from evidence
 */
function calculateInitialWidth(evidence: EvidencePayload): number {
  // Width = abstraction radius
  // Higher coherence = more specific (narrower)
  return Math.max(5, 25 * (1 - evidence.voteRatio * 0.5));
}

// ============================================================================
// CONDENSATION PROTOCOL (ZIP)
// ============================================================================

/**
 * Condense (zip) a basin for cold storage
 */
export function condenseMemory(
  basinId: string,
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): CondensationResult {
  const basin = activeBasins.get(basinId);
  if (!basin) {
    return {
      success: false,
      atpRecovered: 0,
      error: `Basin not found: ${basinId}`,
    };
  }
  
  // Check if already condensed
  if (basin.isCondensed) {
    return {
      success: false,
      atpRecovered: 0,
      error: 'Already condensed',
    };
  }
  
  // Generate serial number if not exists
  const denomination = basin.constitutionalText ? 'CONSTITUTIONAL' : 
                      basin.potentiated ? 'REFLEX' : 'KNOWLEDGE';
  const serialNumber = generateSerialNumber(basin.center, denomination);
  
  // Serialize basin parameters
  const basinParams: SerializedBasinParameters = {
    center: basin.center,
    depth: basin.depth,
    width: basin.width,
    semanticLabel: basin.semanticLabel,
    constitutionalText: basin.constitutionalText,
    sourceManifoldId: basin.sourceManifoldId,
    activationCount: basin.activationCount,
    potentiated: basin.potentiated,
  };
  
  // Create security features
  const security: SecurityFeatures = {
    stateHash: generateStateHash(basinParams),
    voteRatioAtWrite: basin.depth / 10, // Approximate
    reproducibilityScore: 1.0,
    anchorDigest: generateAnchorDigest(
      generateStateHash(basinParams),
      basin.depth / 10,
      Date.now()
    ),
    mintTimestamp: Date.now(),
    lastVerified: Date.now(),
  };
  
  // Calculate sizes
  const serialized = JSON.stringify(basinParams);
  const compressedSize = serialized.length;
  const expandedSize = compressedSize * 3; // Approximate expansion
  
  // Create condensed memory
  const condensed: CondensedMemory = {
    serialNumber,
    denomination,
    basinParameters: basinParams,
    security,
    condensedAt: Date.now(),
    archiveRef: '', // Will be set by archive
    unzipCount: 0,
    compressedSize,
    expandedSize,
    compressionRatio: expandedSize / compressedSize,
  };
  
  // Write to cold archive
  const archiveRef = coldArchive.write(condensed);
  condensed.archiveRef = archiveRef;
  
  // Calculate ATP recovered
  const atpRecovered = basin.depth * config.zipCostFactor;
  atpStore.credit(atpRecovered);
  
  // Remove from active basins (collapse curvature)
  activeBasins.delete(basinId);
  
  console.log(`[Condense] Zipped ${basin.semanticLabel} → ${serialNumber.full}`);
  
  return {
    success: true,
    serialNumber,
    archiveRef,
    atpRecovered,
    compressionRatio: condensed.compressionRatio,
  };
}

/**
 * Generate state hash for verification
 */
function generateStateHash(params: SerializedBasinParameters): string {
  const str = JSON.stringify(params);
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    hash = hash >>> 0;
  }
  return hash.toString(16).padStart(8, '0').toUpperCase();
}

// ============================================================================
// RETRIEVAL PROTOCOL (UNZIP)
// ============================================================================

/**
 * Retrieve (unzip) a memory from cold storage
 */
export function retrieveMemory(
  serialNumber: string,
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): RetrievalResult {
  // First check active basins (already unzipped)
  for (const [id, basin] of activeBasins) {
    if (id.includes(serialNumber.slice(-8))) {
      basin.activationCount++;
      basin.lastActivated = Date.now();
      
      // Check for potentiation (LTP)
      if (basin.activationCount >= 10 && !basin.potentiated) {
        basin.potentiated = true;
        console.log(`[Retrieve] Basin ${id} potentiated (LTP)`);
      }
      
      return {
        success: true,
        basin,
        atpCost: 0,
        fromArchive: false,
      };
    }
  }
  
  // Fetch from cold archive
  const condensed = coldArchive.readBySerial(serialNumber);
  if (!condensed) {
    return {
      success: false,
      atpCost: 0,
      fromArchive: true,
      error: `Memory not found: ${serialNumber}`,
    };
  }
  
  // Calculate unzip cost
  const unzipCost = condensed.basinParameters.depth * config.unzipCostFactor;
  
  // Check ATP budget
  if (!atpStore.debit(unzipCost)) {
    return {
      success: false,
      atpCost: 0,
      fromArchive: true,
      error: `Insufficient ATP for unzip: need ${unzipCost}`,
    };
  }
  
  // Restore basin from parameters
  const basin: Basin = {
    id: `basin_${condensed.serialNumber.coordinateHash}`,
    center: condensed.basinParameters.center,
    depth: condensed.basinParameters.depth,
    width: condensed.basinParameters.width,
    semanticLabel: condensed.basinParameters.semanticLabel,
    constitutionalText: condensed.basinParameters.constitutionalText,
    sourceManifoldId: condensed.basinParameters.sourceManifoldId,
    activationCount: condensed.basinParameters.activationCount + 1,
    lastActivated: Date.now(),
    potentiated: condensed.basinParameters.potentiated,
    isCondensed: false,
    condensationLevel: 0,
  };
  
  // Add to active basins (restore curvature)
  activeBasins.set(basin.id, basin);
  
  console.log(`[Retrieve] Unzipped ${serialNumber} → ${basin.semanticLabel}`);
  
  return {
    success: true,
    basin,
    atpCost: unzipCost,
    fromArchive: true,
  };
}

/**
 * Retrieve by semantic similarity (find nearest condensed memory)
 */
export function retrieveNearCoordinate(
  coord: BabelCoordinate,
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): RetrievalResult {
  // First check active basins
  let nearestActive: Basin | null = null;
  let nearestActiveDist = Infinity;
  
  for (const basin of activeBasins.values()) {
    const dist = babelDistance(coord, basin.center);
    if (dist < nearestActiveDist) {
      nearestActiveDist = dist;
      nearestActive = basin;
    }
  }
  
  // Check archive for closer matches
  const archiveMatches = coldArchive.findNearCoordinate(coord, 50);
  
  if (archiveMatches.length === 0 && !nearestActive) {
    return {
      success: false,
      atpCost: 0,
      fromArchive: false,
      error: 'No memories found near coordinate',
    };
  }
  
  // Compare active vs archived
  if (nearestActive && archiveMatches.length > 0) {
    const archiveDist = babelDistance(coord, archiveMatches[0].coordinate);
    
    if (nearestActiveDist <= archiveDist) {
      // Active is closer - use it
      nearestActive.activationCount++;
      nearestActive.lastActivated = Date.now();
      return {
        success: true,
        basin: nearestActive,
        atpCost: 0,
        fromArchive: false,
      };
    }
  }
  
  // Archive match is closer or no active match
  if (archiveMatches.length > 0) {
    return retrieveMemory(archiveMatches[0].serialNumber.full, config);
  }
  
  // Fall back to active
  if (nearestActive) {
    nearestActive.activationCount++;
    nearestActive.lastActivated = Date.now();
    return {
      success: true,
      basin: nearestActive,
      atpCost: 0,
      fromArchive: false,
    };
  }
  
  return {
    success: false,
    atpCost: 0,
    fromArchive: false,
    error: 'No memories found',
  };
}

// ============================================================================
// AUTOMATIC CONDENSATION
// ============================================================================

/**
 * Run automatic condensation based on inactivity and capacity
 */
export function runAutoCondensation(
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): { condensed: number; atpRecovered: number } {
  const now = Date.now();
  const toCondense: string[] = [];
  
  for (const [id, basin] of activeBasins) {
    // Skip protected denominations
    const denomination = basin.constitutionalText ? 'CONSTITUTIONAL' :
                        basin.potentiated ? 'REFLEX' : 'KNOWLEDGE';
    if (config.protectedDenominations.includes(denomination)) {
      continue;
    }
    
    // Check inactivity
    const inactive = now - basin.lastActivated;
    if (inactive > config.inactivityThresholdMs) {
      // Check minimum activations
      if (basin.activationCount >= config.minActivationsBeforeCondense) {
        toCondense.push(id);
      }
    }
  }
  
  // Condense candidates
  let totalAtpRecovered = 0;
  let condensedCount = 0;
  
  for (const id of toCondense) {
    const result = condenseMemory(id, config);
    if (result.success) {
      condensedCount++;
      totalAtpRecovered += result.atpRecovered;
    }
  }
  
  if (condensedCount > 0) {
    console.log(`[AutoCondense] Zipped ${condensedCount} memories, recovered ${totalAtpRecovered.toFixed(2)} ATP`);
  }
  
  return { condensed: condensedCount, atpRecovered: totalAtpRecovered };
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

// ============================================================================
// EXPORTS FOR INSPECTION
// ============================================================================

export function getActiveBasins(): Basin[] {
  return Array.from(activeBasins.values());
}

export function getActiveBasinCount(): number {
  return activeBasins.size;
}

export function getAtpBalance(): number {
  return atpStore.getBalance();
}

export function getMemoryStats(): MemoryStats {
  const archiveStats = coldArchive.getStats();
  
  return {
    activeBasins: activeBasins.size,
    condensedMemories: archiveStats.totalMemories,
    totalMemories: activeBasins.size + archiveStats.totalMemories,
    atpBalance: atpStore.getBalance(),
    archiveBytes: archiveStats.totalBytes,
    byDenomination: archiveStats.byDenomination,
  };
}

export interface MemoryStats {
  activeBasins: number;
  condensedMemories: number;
  totalMemories: number;
  atpBalance: number;
  archiveBytes: number;
  byDenomination: Record<MemoryDenomination, number>;
}
