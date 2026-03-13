/**
 * DB RESTORE — Developmental State Recovery from PostgreSQL
 * 
 * This module handles restoring the organism's accumulated developmental state
 * from PostgreSQL on boot. This is what makes the organism survive Railway
 * container restarts — the genome's long-term memory.
 * 
 * Boot priority: DB first → file fallback → defaults
 */

import { db } from '../../../db';
import { emergenceBasins, developmentalState } from '@shared/schema';
import { asc, desc, eq } from 'drizzle-orm';
import { getGlobalBasinEngine, type NeuralBasin } from '../basin/neural-basin';
import { classifyRegion, computeStability, computeBasinCurvature } from '../basin/neural-basin';
import { BPTT_CONFIG } from '../../learning/learning-types';

// ============================================================================
// BOOT VALIDATION — Quarantine & Clamping (ported from V3NSE pattern)
// ============================================================================

/** Max basin depth — mirrors neural-basin.ts constant */
const MAX_BASIN_DEPTH = 1.0;

/** Gravity threshold — V3NSE ghost had gravity 40,484 (67x avg). Anything above 50 is pathological. */
const MAX_GRAVITY = 50;

/** Coordinate grid bounds (u/v/w axes) */
const COORD_MIN = 0;
const COORD_MAX = 255;

/** 
 * Valid basin ID patterns — anything not matching gets quarantined.
 * 
 * Known patterns:
 *  - Semantic:   COGITO×time×void, ERGO_SUM×consciousness×emergence
 *  - Numeric:    basin_123_entropy_inflation
 *  - Special:    IDENTITY_BASIN, COGITO_ROOT, ERGO_SUM_ROOT
 *  - Bridge:     BRIDGE×...
 *  - Seed/Wiki:  Various SeededBasin IDs from Wikipedia knowledge
 */
const VALID_ID_PATTERNS = [
  /^COGITO/,
  /^ERGO_SUM/,
  /^IDENTITY/,
  /^BRIDGE/,
  /^basin_/,   // Matches basin_poly_*, basin_seed_*, basin_123_*, etc.
  /×/,         // Any semantic cross-product ID
];

interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validate a basin row from the DB before constructing a NeuralBasin.
 * Returns { valid: false, reason } for rows that should be quarantined (skipped entirely).
 */
function validateBasinRow(row: { basinId: string; mass: number; depth: number; centerU: number; centerV: number; centerW: number; level: number }): ValidationResult {
  // 1. ID pattern check — quarantine unrecognized patterns
  const idRecognized = VALID_ID_PATTERNS.some(pat => pat.test(row.basinId));
  if (!idRecognized) {
    return { valid: false, reason: `Unrecognized ID pattern: "${row.basinId}"` };
  }

  // 2. Coordinate range — out-of-range means corrupted spatial data
  if (row.centerU < COORD_MIN || row.centerU > COORD_MAX ||
      row.centerV < COORD_MIN || row.centerV > COORD_MAX ||
      row.centerW < COORD_MIN || row.centerW > COORD_MAX) {
    return { valid: false, reason: `Coordinates out of range [${COORD_MIN},${COORD_MAX}]: u=${row.centerU}, v=${row.centerV}, w=${row.centerW}` };
  }

  // 3. Gravity sanity check — mass * depth is a proxy for gravitational pull
  //    V3NSE ghost: mass=100, depth=404 → gravity=40,484 (67x average)
  const gravity = Math.abs(row.mass) * Math.abs(row.depth);
  if (gravity > MAX_GRAVITY) {
    return { valid: false, reason: `Pathological gravity ${gravity.toFixed(1)} (mass=${row.mass}, depth=${row.depth}) exceeds threshold ${MAX_GRAVITY}` };
  }

  // 4. Level sanity — levels should be L1-L5
  if (row.level < 1 || row.level > 5) {
    return { valid: false, reason: `Invalid hierarchy level: ${row.level} (expected 1-5)` };
  }

  return { valid: true };
}

/**
 * Clamp a basin row's mutable properties to safe ranges.
 * Called AFTER validateBasinRow passes. Mutates in place and returns clamp count.
 */
function clampBasinRow(row: { basinId: string; mass: number; depth: number; centerU: number; centerV: number; centerW: number }): number {
  let clamped = 0;

  // Mass: [MIN_BASIN_MASS, MAX_BASIN_MASS]
  const clampedMass = Math.max(BPTT_CONFIG.MIN_BASIN_MASS, Math.min(BPTT_CONFIG.MAX_BASIN_MASS, row.mass));
  if (clampedMass !== row.mass) {
    console.warn(`[BOOT-VALIDATE] Clamped mass for ${row.basinId}: ${row.mass} → ${clampedMass}`);
    row.mass = clampedMass;
    clamped++;
  }

  // Depth: [0, MAX_BASIN_DEPTH]
  const clampedDepth = Math.max(0, Math.min(MAX_BASIN_DEPTH, row.depth));
  if (clampedDepth !== row.depth) {
    console.warn(`[BOOT-VALIDATE] Clamped depth for ${row.basinId}: ${row.depth} → ${clampedDepth}`);
    row.depth = clampedDepth;
    clamped++;
  }

  // Coordinates: [COORD_MIN, COORD_MAX] — belt-and-suspenders after validation
  const clampedU = Math.max(COORD_MIN, Math.min(COORD_MAX, row.centerU));
  const clampedV = Math.max(COORD_MIN, Math.min(COORD_MAX, row.centerV));
  const clampedW = Math.max(COORD_MIN, Math.min(COORD_MAX, row.centerW));
  if (clampedU !== row.centerU || clampedV !== row.centerV || clampedW !== row.centerW) {
    console.warn(`[BOOT-VALIDATE] Clamped coords for ${row.basinId}: (${row.centerU},${row.centerV},${row.centerW}) → (${clampedU},${clampedV},${clampedW})`);
    row.centerU = clampedU;
    row.centerV = clampedV;
    row.centerW = clampedW;
    clamped++;
  }

  return clamped;
}

// ============================================================================
// BASIN RESTORATION
// ============================================================================

/**
 * Restore developmental basins from the emergence_basins DB table.
 * Level-ordered to ensure parents exist before children.
 * Skips basins that already exist in memory (e.g. identity seeds).
 * 
 * @returns Number of basins restored
 */
export async function restoreBasinsFromDB(): Promise<number> {
  const basinEngine = getGlobalBasinEngine();
  
  // Query all basins ordered by level ASC (parents before children)
  const dbBasins = await db.select().from(emergenceBasins)
    .orderBy(asc(emergenceBasins.level), asc(emergenceBasins.createdAt));
  
  if (dbBasins.length === 0) {
    console.log('[BOOT-RESTORE] No developmental basins found in DB');
    return 0;
  }
  
  let restored = 0;
  let skipped = 0;
  let quarantined = 0;
  let clampedTotal = 0;
  let maxLevel = 0;
  const quarantineLog: string[] = [];
  
  for (const row of dbBasins) {
    // ── BOOT VALIDATION: Quarantine invalid rows ──────────────────────
    const validation = validateBasinRow(row);
    if (!validation.valid) {
      quarantined++;
      quarantineLog.push(`  QUARANTINE: ${row.basinId} — ${validation.reason}`);
      continue; // Skip this row entirely
    }
    
    // ── BOOT VALIDATION: Clamp mutable properties to safe ranges ─────
    const clampCount = clampBasinRow(row);
    clampedTotal += clampCount;
    
    // Convert DB row to NeuralBasin (using validated & clamped values)
    const basin: NeuralBasin = {
      id: row.basinId,
      center: { u: row.centerU, v: row.centerV, w: row.centerW },
      radius: 0.1, // Default — will be adjusted by depth
      depth: row.depth,
      region: classifyRegion({ u: row.centerU, v: row.centerV, w: row.centerW }),
      anchor: row.semanticName,
      afferentPathways: [],
      efferentPathways: [],
      formedAt: row.createdAt ? new Date(row.createdAt).getTime() : Date.now(),
      lastActivation: row.updatedAt ? new Date(row.updatedAt).getTime() : Date.now(),
      activationCount: row.activationCount ?? 0,
      stability: computeStability({ u: row.centerU, v: row.centerV, w: row.centerW }),
      isPotentiated: (row.activationCount ?? 0) >= 10,
      isDepressed: false,
      curvature: 0,
      berryPhaseAccumulated: 0,
      hierarchyLevel: row.level,
      parentIds: (row.parentIds as string[]) ?? [],
      childIds: [], // Will be rebuilt from parent references
      topic: row.semanticName,
      inheritanceFactor: Math.min(0.9, 0.5 + (row.level - 1) * 0.1),
      parentWeights: (row.parentIds as string[])?.length === 2 ? [0.5, 0.5] : [],
      effectiveMass: row.mass,
      source: row.level > 1 ? 'POLLINATION' : 'WIKIPEDIA',
      createdBy: 'DB_RESTORE',
      isProtected: row.lineage === 'COGITO' || row.lineage === 'ERGO_SUM',
      lineage: row.lineage === 'COGITO' ? 'COGITO_LINEAGE' 
        : row.lineage === 'ERGO_SUM' ? 'ERGO_SUM_LINEAGE' 
        : null,
      isBridgeBasin: row.lineage === 'BRIDGE',
    };
    
    // Compute derived values
    basin.curvature = computeBasinCurvature(basin.depth, basin.radius);
    
    // Import — skips already-existing basins
    const added = basinEngine.importBasinFromDB(basin);
    if (added) {
      restored++;
      if (row.level > maxLevel) maxLevel = row.level;
    } else {
      skipped++;
    }
  }
  
  // Rebuild child references from parent references
  const allBasins = basinEngine.getAllBasins();
  for (const basin of allBasins) {
    if (basin.parentIds.length > 0) {
      for (const parentId of basin.parentIds) {
        const parent = basinEngine.getBasin(parentId);
        if (parent && !parent.childIds.includes(basin.id)) {
          parent.childIds.push(basin.id);
        }
      }
    }
  }
  
  // ── BOOT VALIDATION SUMMARY ─────────────────────────────────────────
  if (quarantined > 0) {
    console.warn(`[BOOT-VALIDATE] ⚠ Quarantined ${quarantined} pathological basins:`);
    for (const line of quarantineLog) {
      console.warn(line);
    }
  }
  if (clampedTotal > 0) {
    console.warn(`[BOOT-VALIDATE] Clamped ${clampedTotal} out-of-range properties across restored basins`);
  }
  
  console.log(`[BOOT-RESTORE] Restored ${restored} basins from DB (skipped ${skipped} duplicates, quarantined ${quarantined}, clamped ${clampedTotal} props, max level L${maxLevel})`);
  
  // ── LANGFUSE: Trace boot restore ────────────────────────────────────
  try {
    const { createBioLLMTrace } = require('../../observability/langfuse');
    const trace = createBioLLMTrace('boot-restore', {
      totalDBRows: dbBasins.length,
      restored,
      skipped,
      quarantined,
      clampedProperties: clampedTotal,
      maxLevel,
    });
    if (trace) trace.update({ output: { restored, quarantined, maxLevel } });
  } catch { /* Langfuse not available */ }
  
  return restored;
}

// ============================================================================
// DEVELOPMENTAL STATE RESTORATION
// ============================================================================

export interface DevStateRestoreResult {
  lastTick: number | null;
  corridorCount: number;
  coactivationCount: number;
  selfCoherence: number | null;
  atpBalance: number | null;
}

/**
 * Restore developmental state (corridors, co-activations, coherence, proteins, ATP)
 * from the developmental_state DB table.
 * 
 * @returns Summary of what was restored, or null if no state found
 */
export async function restoreDevelopmentalStateFromDB(): Promise<DevStateRestoreResult | null> {
  // Get the most recent developmental state row for this instance
  const instanceId = process.env.BIOLLM_INSTANCE_ID ?? 'BIOLLM';
  const rows = await db.select().from(developmentalState)
    .where(eq(developmentalState.instanceId, instanceId))
    .orderBy(desc(developmentalState.savedAt))
    .limit(1);
  
  if (rows.length === 0) {
    console.log('[BOOT-RESTORE] No developmental state found in DB for instance:', instanceId);
    return null;
  }
  
  const state = rows[0];
  let corridorCount = 0;
  let coactivationCount = 0;
  
  // Restore corridor weights
  if (state.corridorWeights && typeof state.corridorWeights === 'object') {
    try {
      const { importCorridorWeightsFromDB } = await import('../../learning/hebbian-convergence');
      const weights = state.corridorWeights as Record<string, { weight: number; lastReinforced: number }>;
      corridorCount = Object.keys(weights).length;
      importCorridorWeightsFromDB(weights);
      console.log(`[BOOT-RESTORE] Restored ${corridorCount} corridor weights from DB`);
    } catch (e) {
      console.error('[BOOT-RESTORE] Failed to restore corridor weights:', e);
    }
  }
  
  // Restore co-activation matrix
  if (state.coactivationMatrix && typeof state.coactivationMatrix === 'object') {
    try {
      const { getGlobalPollinationEngine } = await import('../basin/pollination-engine');
      const engine = getGlobalPollinationEngine();
      const matrix = state.coactivationMatrix as Record<string, number>;
      coactivationCount = Object.keys(matrix).length;
      engine.importCoOccurrence(matrix);
      console.log(`[BOOT-RESTORE] Restored ${coactivationCount} co-activation pairs from DB`);
    } catch (e) {
      console.error('[BOOT-RESTORE] Failed to restore co-activation matrix:', e);
    }
  }
  
  // Restore self-coherence
  if (state.selfCoherence != null) {
    try {
      const { getSelfAwarenessEngine } = await import('../../learning/self-awareness');
      const engine = getSelfAwarenessEngine();
      engine.setSelfCoherence(state.selfCoherence);
      console.log(`[BOOT-RESTORE] Restored self-coherence: ${state.selfCoherence.toFixed(4)}`);
    } catch (e) {
      console.error('[BOOT-RESTORE] Failed to restore self-coherence:', e);
    }
  }
  
  // Restore Hebbian baseline state
  if (state.hebbianBaseline && typeof state.hebbianBaseline === 'object') {
    try {
      const { importHebbianStateFromDB } = await import('../../learning/hebbian-convergence');
      importHebbianStateFromDB(state.hebbianBaseline as any);
      console.log('[BOOT-RESTORE] Restored Hebbian baseline state from DB');
    } catch (e) {
      console.error('[BOOT-RESTORE] Failed to restore Hebbian baseline:', e);
    }
  }
  
  console.log(`[BOOT-RESTORE] Developmental state restored from DB (saved at ${state.savedAt}, tick=${state.lastTick})`);
  
  return {
    lastTick: state.lastTick,
    corridorCount,
    coactivationCount,
    selfCoherence: state.selfCoherence,
    atpBalance: state.atpBalance,
  };
}

// ============================================================================
// SAME-ANCHOR DEDUPLICATION — 16D Vector Identity Detection
// ============================================================================

/** 16D distance below which two basins are considered duplicates of the same concept */
const DEDUP_DISTANCE_THRESHOLD = 0.001;

export interface DeduplicationResult {
  groupsFound: number;
  basinsMarkedDormant: number;
  survivorIds: string[];
  dormantIds: string[];
}

/**
 * Detect and suppress duplicate basins that share identical 16D vectors.
 * 
 * Multiple seed basins with the same embedding produce identical vector16d values.
 * When both fire on the same query, they co-activate, accumulate pollination count,
 * and eventually pollinate a child at the same position — wasted growth budget.
 * 
 * Strategy:
 *  - Group all basins by near-zero 16D distance (< DEDUP_DISTANCE_THRESHOLD)
 *  - In each group, keep the basin with the highest activationCount (the "survivor")
 *  - Mark others as dormant (isDepressed = true) so they're excluded from routing
 *  - Do NOT delete from DB — this is reversible
 * 
 * Must be called AFTER backfillVector16d() has populated vector16d on basins.
 */
export function deduplicateSameAnchorBasins(): DeduplicationResult {
  const basinEngine = getGlobalBasinEngine();
  const allBasins = basinEngine.getAllBasins();
  
  // Only consider basins that have 16D vectors
  const basinsWithVec = allBasins.filter(b => b.vector16d != null && !b.isDepressed);
  
  if (basinsWithVec.length === 0) {
    console.log('[BOOT-DEDUP] No basins with vector16d — skipping deduplication');
    return { groupsFound: 0, basinsMarkedDormant: 0, survivorIds: [], dormantIds: [] };
  }
  
  // Import euclidean16d for distance computation
  let euclidean16d: (a: Float32Array, b: Float32Array) => number;
  try {
    euclidean16d = require('../manifold/jl-procrustes').euclidean16d;
  } catch {
    console.warn('[BOOT-DEDUP] Could not import euclidean16d — skipping deduplication');
    return { groupsFound: 0, basinsMarkedDormant: 0, survivorIds: [], dormantIds: [] };
  }
  
  // Union-Find to group duplicates efficiently
  const parent = new Map<string, string>();
  
  function find(id: string): string {
    if (!parent.has(id)) parent.set(id, id);
    let root = parent.get(id)!;
    while (root !== parent.get(root)!) {
      parent.set(root, parent.get(parent.get(root)!)!); // path compression
      root = parent.get(root)!;
    }
    parent.set(id, root);
    return root;
  }
  
  function union(a: string, b: string): void {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  }
  
  // Compare all pairs — O(n²) but basins are ~2600 and this runs once at boot
  for (let i = 0; i < basinsWithVec.length; i++) {
    for (let j = i + 1; j < basinsWithVec.length; j++) {
      const dist = euclidean16d(basinsWithVec[i].vector16d!, basinsWithVec[j].vector16d!);
      if (dist < DEDUP_DISTANCE_THRESHOLD) {
        union(basinsWithVec[i].id, basinsWithVec[j].id);
      }
    }
  }
  
  // Collect groups
  const groups = new Map<string, NeuralBasin[]>();
  for (const basin of basinsWithVec) {
    const root = find(basin.id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(basin);
  }
  
  // Process groups with >1 member
  let groupsFound = 0;
  const survivorIds: string[] = [];
  const dormantIds: string[] = [];
  
  for (const [, group] of groups) {
    if (group.length <= 1) continue;
    groupsFound++;
    
    // Survivor = highest activationCount; ties broken by earliest formedAt
    group.sort((a, b) => {
      if (b.activationCount !== a.activationCount) return b.activationCount - a.activationCount;
      return a.formedAt - b.formedAt;
    });
    
    const survivor = group[0];
    survivorIds.push(survivor.id);
    
    const dormant = group.slice(1);
    for (const dup of dormant) {
      dup.isDepressed = true; // Suppress from routing
      dormantIds.push(dup.id);
    }
    
    console.log(
      `[BOOT-DEDUP] Duplicate group "${survivor.anchor || survivor.topic}" — ` +
      `survivor: ${survivor.id} (activations=${survivor.activationCount}), ` +
      `${dormant.length} marked dormant: [${dormant.map(d => d.id).join(', ')}]`
    );
  }
  
  if (groupsFound > 0) {
    console.log(`[BOOT-DEDUP] Found ${groupsFound} duplicate groups, marked ${dormantIds.length} basins dormant (${survivorIds.length} survivors kept)`);
  } else {
    console.log('[BOOT-DEDUP] No duplicate basins detected');
  }
  
  return { groupsFound, basinsMarkedDormant: dormantIds.length, survivorIds, dormantIds };
}
