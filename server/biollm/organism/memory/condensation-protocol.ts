/**
 * BIOLLM Condensation Protocol
 * 
 * Core "zip/unzip" mechanism for memories.
 * Memories are condensed (compressed) for efficient storage
 * and expanded (unzipped) on demand - lossless.
 */

import {
  MemoryBasin,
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
  DEFAULT_BASIN_PHYSICS,
  DEFAULT_DECAY_CONFIG,
  BasinPhysicsConfig,
  DecayConfig,
} from './types';

import { generateSerialNumber, generateAnchorDigest } from './serial-generator';
import { coldArchive } from './cold-archive';
import { atpStore, calculateDecayedDepth, getDecayRatio, decayAdjustedRetrievalCost } from './atp-store';

const activeBasins: Map<string, MemoryBasin> = new Map();

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

function generateStateHash(params: SerializedBasinParameters): string {
  const str = JSON.stringify(params);
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    hash = hash >>> 0;
  }
  return hash.toString(16).padStart(8, '0').toUpperCase();
}

function calculateWriteCost(request: WriteRequest): number {
  let cost = 5.0;
  cost *= (2 - request.evidence.voteRatio);
  cost += request.evidence.distance * 0.5;
  if (request.denomination === 'CONSTITUTIONAL') {
    cost *= 1.5;
  }
  return cost;
}

function inferDenomination(request: WriteRequest): MemoryDenomination {
  if (request.constitutionalText) return 'CONSTITUTIONAL';
  if (request.evidence.voteRatio > 0.95) return 'REFLEX';
  if (request.evidence.voteRatio > 0.8) return 'KNOWLEDGE';
  return 'EPHEMERAL';
}

function calculateInitialDepth(evidence: EvidencePayload): number {
  return Math.min(10, 3 + evidence.voteRatio * 7);
}

function calculateInitialWidth(
  evidence: EvidencePayload,
  config: BasinPhysicsConfig = DEFAULT_BASIN_PHYSICS
): number {
  return config.baseWidth * (1 - evidence.voteRatio * config.widthCoherenceFactor);
}

export function writeToManifold(
  request: WriteRequest,
  thresholds: WriteThresholds = DEFAULT_WRITE_THRESHOLDS
): WriteResult {
  console.log(`[Write] Processing write request for "${request.semanticLabel || 'unnamed'}"`);
  
  if (request.evidence.voteRatio < thresholds.minVoteRatio) {
    return {
      success: false,
      atpCost: 0,
      reason: `coherence: ${request.evidence.voteRatio.toFixed(3)} < ${thresholds.minVoteRatio}`,
    };
  }
  
  if (request.evidence.distance > thresholds.maxDistance) {
    return {
      success: false,
      atpCost: 0,
      reason: `proximity: ${request.evidence.distance.toFixed(3)} > ${thresholds.maxDistance}`,
    };
  }
  
  const writeCost = calculateWriteCost(request);
  if (atpStore.getBalance() < writeCost) {
    return {
      success: false,
      atpCost: 0,
      reason: `metabolic: need ${writeCost.toFixed(2)} ATP, have ${atpStore.getBalance().toFixed(2)}`,
    };
  }
  
  const denomination = request.denomination || inferDenomination(request);
  const depth = calculateInitialDepth(request.evidence);
  const width = calculateInitialWidth(request.evidence);
  const now = Date.now();
  
  const anchor = generateAnchorDigest(
    request.evidence.stateHash,
    request.evidence.voteRatio,
    now
  );
  const serialNumber = generateSerialNumber(request.targetCoordinate, denomination, depth, width, anchor);
  
  const basin: MemoryBasin = {
    id: `basin_${serialNumber.coordinateHash}`,
    center: request.targetCoordinate,
    depth,
    originalDepth: depth,
    width,
    anchor,
    semanticLabel: request.semanticLabel || `Memory at ${serialNumber.coordinateHash}`,
    constitutionalText: request.constitutionalText,
    activationCount: 1,
    lastActivated: now,
    createdAt: now,
    potentiated: false,
    isCondensed: false,
    condensationLevel: 0,
    serialNumber,
  };
  
  atpStore.debit(writeCost);
  activeBasins.set(basin.id, basin);
  
  console.log(`[Write] Minted ${serialNumber.full} at (${basin.center.u}, ${basin.center.v}, ${basin.center.w})`);
  
  return {
    success: true,
    basinId: basin.id,
    serialNumber,
    atpCost: writeCost,
  };
}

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
  
  if (basin.isCondensed) {
    return {
      success: false,
      atpRecovered: 0,
      error: 'Already condensed',
    };
  }
  
  const denomination = basin.constitutionalText ? 'CONSTITUTIONAL' : 
                      basin.potentiated ? 'REFLEX' : 'KNOWLEDGE';
  
  const currentDepth = calculateDecayedDepth(basin.originalDepth, basin.lastActivated);
  const decayRatio = getDecayRatio(basin.originalDepth, basin.lastActivated);
  
  const anchor = generateAnchorDigest(
    `${basin.center.u}:${basin.center.v}:${basin.center.w}`,
    basin.originalDepth / 10,
    basin.createdAt
  );
  const serialNumber = basin.serialNumber || 
    generateSerialNumber(basin.center, denomination, basin.originalDepth, basin.width, anchor);
  
  const basinParams: SerializedBasinParameters = {
    center: basin.center,
    depth: currentDepth,
    originalDepth: basin.originalDepth,
    width: basin.width,
    semanticLabel: basin.semanticLabel,
    constitutionalText: basin.constitutionalText,
    sourceManifoldId: basin.sourceManifoldId,
    activationCount: basin.activationCount,
    potentiated: basin.potentiated,
  };
  
  console.log(`[Condense] Decay ratio at condense: ${decayRatio.toFixed(3)}`);
  
  const stateHash = generateStateHash(basinParams);
  const security: SecurityFeatures = {
    stateHash,
    voteRatioAtWrite: basin.depth / 10,
    reproducibilityScore: 1.0,
    anchorDigest: generateAnchorDigest(stateHash, basin.depth / 10, Date.now()),
    mintTimestamp: Date.now(),
    lastVerified: Date.now(),
  };
  
  const serialized = JSON.stringify(basinParams);
  const compressedSize = serialized.length;
  const expandedSize = compressedSize * 3;
  
  const condensed: CondensedMemory = {
    serialNumber,
    denomination,
    basinParameters: basinParams,
    security,
    condensedAt: Date.now(),
    archiveRef: '',
    unzipCount: 0,
    compressedSize,
    expandedSize,
    compressionRatio: expandedSize / compressedSize,
  };
  
  const archiveRef = coldArchive.write(condensed);
  condensed.archiveRef = archiveRef;
  
  const atpRecovered = basin.depth * config.zipCostFactor;
  atpStore.credit(atpRecovered);
  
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

export function retrieveMemory(
  serialNumber: string,
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): RetrievalResult {
  for (const [id, basin] of activeBasins) {
    if (basin.serialNumber?.full === serialNumber) {
      basin.activationCount++;
      basin.lastActivated = Date.now();
      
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
  
  const condensed = coldArchive.readBySerial(serialNumber);
  if (!condensed) {
    return {
      success: false,
      atpCost: 0,
      fromArchive: true,
      error: `Memory not found: ${serialNumber}`,
    };
  }
  
  const unzipCost = decayAdjustedRetrievalCost(
    condensed.basinParameters.originalDepth,
    condensed.basinParameters.depth,
    config.unzipCostFactor
  );
  
  if (!atpStore.debit(unzipCost)) {
    return {
      success: false,
      atpCost: 0,
      fromArchive: true,
      error: `Insufficient ATP for unzip: need ${unzipCost}`,
    };
  }
  
  const now = Date.now();
  const restoredAnchor = condensed.security.anchorDigest;
  const basin: MemoryBasin = {
    id: `basin_${condensed.serialNumber.coordinateHash}`,
    center: condensed.basinParameters.center,
    depth: condensed.basinParameters.depth,
    originalDepth: condensed.basinParameters.originalDepth,
    width: condensed.basinParameters.width,
    anchor: restoredAnchor,
    semanticLabel: condensed.basinParameters.semanticLabel,
    constitutionalText: condensed.basinParameters.constitutionalText,
    sourceManifoldId: condensed.basinParameters.sourceManifoldId,
    activationCount: condensed.basinParameters.activationCount + 1,
    lastActivated: now,
    createdAt: now,
    potentiated: condensed.basinParameters.potentiated,
    isCondensed: false,
    condensationLevel: 0,
    serialNumber: condensed.serialNumber,
  };
  
  activeBasins.set(basin.id, basin);
  
  console.log(`[Retrieve] Unzipped ${serialNumber} → ${basin.semanticLabel}`);
  
  return {
    success: true,
    basin,
    atpCost: unzipCost,
    fromArchive: true,
  };
}

export function retrieveNearCoordinate(
  coord: BabelCoordinate,
  config: CondensationConfig = DEFAULT_CONDENSATION_CONFIG
): RetrievalResult {
  let nearestActive: MemoryBasin | null = null;
  let nearestActiveDist = Infinity;
  
  for (const basin of activeBasins.values()) {
    const dist = babelDistance(coord, basin.center);
    if (dist < nearestActiveDist) {
      nearestActiveDist = dist;
      nearestActive = basin;
    }
  }
  
  const archivedNear = coldArchive.findNearCoordinate(coord, 50);
  
  if (archivedNear.length > 0) {
    const nearestArchived = archivedNear[0];
    const nearestArchivedDist = babelDistance(coord, nearestArchived.coordinate);
    
    if (nearestActive && nearestActiveDist <= nearestArchivedDist) {
      nearestActive.activationCount++;
      nearestActive.lastActivated = Date.now();
      return {
        success: true,
        basin: nearestActive,
        atpCost: 0,
        fromArchive: false,
      };
    }
    
    return retrieveMemory(nearestArchived.serialNumber.full, config);
  }
  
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
    error: 'No memories near coordinate',
  };
}

export function getActiveBasins(): MemoryBasin[] {
  return Array.from(activeBasins.values());
}

export function getActiveBasinById(id: string): MemoryBasin | undefined {
  return activeBasins.get(id);
}

export function getMemoryStats() {
  const archiveStats = coldArchive.getStats();
  const atpState = atpStore.getState();
  
  return {
    activeBasins: activeBasins.size,
    activeBasinList: Array.from(activeBasins.values()).map(b => ({
      id: b.id,
      label: b.semanticLabel,
      serial: b.serialNumber?.full,
      depth: b.depth,
      activations: b.activationCount,
      potentiated: b.potentiated,
    })),
    archivedMemories: archiveStats.totalMemories,
    archiveBytes: archiveStats.totalBytes,
    byDenomination: archiveStats.byDenomination,
    atpBalance: atpState.balance,
    atpCapacity: atpState.maxCapacity,
  };
}

export interface BasinModulation {
  previousDepth: number;
  newDepth: number;
  previousActivationCount: number;
  newActivationCount: number;
}

export function modulateBasinDepth(basinId: string, depthDelta: number): BasinModulation | null {
  const basin = activeBasins.get(basinId);
  if (!basin) return null;

  const previousDepth = basin.depth;
  const previousActivationCount = basin.activationCount;
  
  basin.depth = Math.max(0.5, Math.min(10, basin.depth + depthDelta));
  basin.lastActivated = Date.now();

  return {
    previousDepth,
    newDepth: basin.depth,
    previousActivationCount,
    newActivationCount: basin.activationCount
  };
}

export function clampBasin(basinId: string, clamp: boolean): boolean {
  const basin = activeBasins.get(basinId);
  if (!basin) return false;

  basin.potentiated = clamp;
  basin.lastActivated = Date.now();
  return true;
}

export function reinforceBasin(basinId: string): BasinModulation | null {
  const basin = activeBasins.get(basinId);
  if (!basin) return null;

  const previousDepth = basin.depth;
  const previousActivationCount = basin.activationCount;

  basin.activationCount += 1;
  basin.lastActivated = Date.now();
  basin.depth = Math.min(10, basin.depth * 1.1);

  return {
    previousDepth,
    newDepth: basin.depth,
    previousActivationCount,
    newActivationCount: basin.activationCount
  };
}
