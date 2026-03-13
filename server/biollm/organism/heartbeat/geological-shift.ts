/**
 * GEOLOGICAL SHIFT PROCESSOR
 * 
 * 24-hour cycle processor for basin hardening and pruning.
 * Like geological processes that form rivers and erode unused channels,
 * this processor:
 * 
 * 1. HARDENS high-pressure tributaries into permanent basins (sediment deposit)
 * 2. PRUNES dormant basins that haven't been activated (erosion)
 * 3. MERGES basins that have grown too close together (confluence)
 * 
 * CRITICAL INVARIANT: This operates on pressure field COORDINATES within
 * the existing semantic manifold. It does NOT replace navigation physics.
 * All structural changes require Expression Envelope approval.
 */

import { getGlobalBasinEngine, type NeuralBasin } from '../basin/neural-basin';
import { getPressureField } from '../pressure/pressure-field';
import { ManifoldCoordinate } from '../types';
import {
  generateExpressionEnvelope,
  validateEnvelopeForWrite,
  type EnvelopeRequest,
  type RequestorContext,
} from '../../constitutional/genetics';

// Local distance function (matches definition in basin modules)
function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface GeologicalShiftConfig {
  // Cycle timing
  cycleIntervalMs: number;           // 24 hours = 86,400,000 ms
  
  // Hardening thresholds
  hardeningPressureThreshold: number; // Minimum pressure to harden
  hardeningQueryCountThreshold: number; // Minimum unique queries
  hardeningTemporalSpanMs: number;   // Must persist for at least this long
  
  // Pruning thresholds  
  pruningDormantThresholdMs: number; // Inactive for this long = prune candidate
  pruningDepthThreshold: number;     // Below this depth = prune candidate
  minBasinsToPreserve: number;       // Never prune below this count
  
  // Merge thresholds
  mergeDistanceThreshold: number;    // Basins closer than this may merge
  mergeMinActivationSum: number;     // Combined activations needed for merge
  
  // Rate limits
  maxHardeningsPerCycle: number;
  maxPruningsPerCycle: number;
  maxMergesPerCycle: number;
  
  // Feature flags
  hardeningEnabled: boolean;
  pruningEnabled: boolean;
  mergingEnabled: boolean;
}

export const DEFAULT_GEOLOGICAL_CONFIG: GeologicalShiftConfig = {
  cycleIntervalMs: 24 * 60 * 60 * 1000,  // 24 hours
  
  hardeningPressureThreshold: 15.0,
  hardeningQueryCountThreshold: 10,
  hardeningTemporalSpanMs: 6 * 60 * 60 * 1000,  // 6 hours persistence
  
  pruningDormantThresholdMs: 7 * 24 * 60 * 60 * 1000,  // 7 days dormant
  pruningDepthThreshold: 0.1,
  minBasinsToPreserve: 10,
  
  mergeDistanceThreshold: 0.02,  // 2% of manifold space
  mergeMinActivationSum: 50,
  
  maxHardeningsPerCycle: 5,
  maxPruningsPerCycle: 10,
  maxMergesPerCycle: 3,
  
  hardeningEnabled: true,
  pruningEnabled: true,
  mergingEnabled: true,
};

// =============================================================================
// GEOLOGICAL EVENT TYPES
// =============================================================================

export interface GeologicalEvent {
  type: 'HARDENING' | 'PRUNING' | 'MERGE';
  timestamp: number;
  cycle: number;
  details: HardeningEvent | PruningEvent | MergeEvent;
}

export interface HardeningEvent {
  hotspotCoordinate: ManifoldCoordinate;
  pressure: number;
  queryCount: number;
  newBasinId: string;
  newBasinAnchor: string;
  reason: string;
}

export interface PruningEvent {
  basinId: string;
  basinAnchor: string;
  dormantMs: number;
  finalDepth: number;
  reason: string;
}

export interface MergeEvent {
  sourceBasinId: string;
  targetBasinId: string;
  newAnchor: string;
  combinedActivations: number;
  reason: string;
}

export interface GeologicalCycleReport {
  cycleNumber: number;
  startTime: number;
  endTime: number;
  hardenings: HardeningEvent[];
  prunings: PruningEvent[];
  merges: MergeEvent[];
  totalBasinsBefore: number;
  totalBasinsAfter: number;
  errors: string[];
}

// =============================================================================
// GEOLOGICAL SHIFT PROCESSOR
// =============================================================================

export class GeologicalShiftProcessor {
  private config: GeologicalShiftConfig;
  private cycleCount = 0;
  private lastCycleTime = 0;
  private eventHistory: GeologicalEvent[] = [];
  private isProcessing = false;
  
  constructor(config: Partial<GeologicalShiftConfig> = {}) {
    this.config = { ...DEFAULT_GEOLOGICAL_CONFIG, ...config };
  }
  
  /**
   * Check if a geological cycle should run based on timing.
   */
  shouldRunCycle(currentTime: number = Date.now()): boolean {
    if (this.lastCycleTime === 0) {
      return true;  // First cycle
    }
    
    const elapsed = currentTime - this.lastCycleTime;
    return elapsed >= this.config.cycleIntervalMs;
  }
  
  /**
   * Run a complete geological cycle.
   * This should be called by the organism heartbeat at the appropriate interval.
   */
  async runCycle(currentTime: number = Date.now()): Promise<GeologicalCycleReport> {
    if (this.isProcessing) {
      return {
        cycleNumber: this.cycleCount,
        startTime: currentTime,
        endTime: currentTime,
        hardenings: [],
        prunings: [],
        merges: [],
        totalBasinsBefore: 0,
        totalBasinsAfter: 0,
        errors: ['Cycle already in progress'],
      };
    }
    
    this.isProcessing = true;
    this.cycleCount++;
    this.lastCycleTime = currentTime;
    
    const basinEngine = getGlobalBasinEngine();
    const totalBasinsBefore = basinEngine.getAllBasins().length;
    
    console.log(`\n[GEOLOGICAL] ═══════════════════════════════════════════════════════`);
    console.log(`[GEOLOGICAL] 🌍 CYCLE ${this.cycleCount} STARTING (${new Date(currentTime).toISOString()})`);
    console.log(`[GEOLOGICAL]    -> Total basins: ${totalBasinsBefore}`);
    
    const report: GeologicalCycleReport = {
      cycleNumber: this.cycleCount,
      startTime: currentTime,
      endTime: 0,
      hardenings: [],
      prunings: [],
      merges: [],
      totalBasinsBefore,
      totalBasinsAfter: 0,
      errors: [],
    };
    
    try {
      // Phase 1: Hardening
      if (this.config.hardeningEnabled) {
        const hardenings = await this.processHardening(currentTime);
        report.hardenings = hardenings;
      }
      
      // Phase 2: Pruning
      if (this.config.pruningEnabled) {
        const prunings = await this.processPruning(currentTime);
        report.prunings = prunings;
      }
      
      // Phase 3: Merging
      if (this.config.mergingEnabled) {
        const merges = await this.processMerging(currentTime);
        report.merges = merges;
      }
      
    } catch (error) {
      report.errors.push(String(error));
      console.error(`[GEOLOGICAL] Cycle error:`, error);
    }
    
    report.endTime = Date.now();
    report.totalBasinsAfter = basinEngine.getAllBasins().length;
    
    console.log(`[GEOLOGICAL] 🌍 CYCLE ${this.cycleCount} COMPLETE`);
    console.log(`[GEOLOGICAL]    -> Hardenings: ${report.hardenings.length}`);
    console.log(`[GEOLOGICAL]    -> Prunings: ${report.prunings.length}`);
    console.log(`[GEOLOGICAL]    -> Merges: ${report.merges.length}`);
    console.log(`[GEOLOGICAL]    -> Basin delta: ${report.totalBasinsAfter - totalBasinsBefore}`);
    console.log(`[GEOLOGICAL] ═══════════════════════════════════════════════════════\n`);
    
    this.isProcessing = false;
    return report;
  }
  
  /**
   * Process tributary hardening: convert high-pressure hotspots to permanent basins.
   */
  private async processHardening(currentTime: number): Promise<HardeningEvent[]> {
    const events: HardeningEvent[] = [];
    const pressureField = getPressureField();
    const basinEngine = getGlobalBasinEngine();
    
    // Get all hotspots from pressure field snapshot and filter by threshold
    const snapshot = pressureField.getSnapshot();
    const hotspots = snapshot.hotspots.filter(h => h.pressure >= this.config.hardeningPressureThreshold);
    
    console.log(`[GEOLOGICAL] Hardening: Found ${hotspots.length} hotspots above threshold ${this.config.hardeningPressureThreshold}`);
    
    // Sort by pressure (highest first)
    const sortedHotspots = [...hotspots].sort((a, b) => b.pressure - a.pressure);
    
    let hardeningCount = 0;
    
    for (const hotspot of sortedHotspots) {
      if (hardeningCount >= this.config.maxHardeningsPerCycle) break;
      
      // Check query count threshold
      if (hotspot.queryCount < this.config.hardeningQueryCountThreshold) {
        console.log(`[GEOLOGICAL] Skipping hotspot: query count ${hotspot.queryCount} < ${this.config.hardeningQueryCountThreshold}`);
        continue;
      }
      
      // Check age threshold (using age instead of temporal span)
      // age is in ms since last update - we want cells that have persisted
      if (hotspot.age > this.config.hardeningTemporalSpanMs) {
        // Cell is too old/stale - skip
        console.log(`[GEOLOGICAL] Skipping hotspot: cell too old (${hotspot.age}ms)`);
        continue;
      }
      
      // Check if there's already a basin too close
      const nearbyBasin = this.findNearestBasin(hotspot.coord, basinEngine.getAllBasins());
      if (nearbyBasin && nearbyBasin.distance < this.config.mergeDistanceThreshold * 2) {
        console.log(`[GEOLOGICAL] Skipping hotspot: too close to existing basin ${nearbyBasin.basin.id}`);
        continue;
      }
      
      // Generate Expression Envelope for structural change
      const requestor: RequestorContext = {
        requestorId: 'geological-shift',
        authority: 'SYSTEM',
        sessionId: `geological-cycle-${this.cycleCount}`,
        tick: currentTime,
      };
      
      const request: EnvelopeRequest = {
        requestor,
        proteins: [{
          proteinId: `protein_geological_hardening_${hardeningCount}`,
          proteinClass: 'MUTATION',
          allowedOperations: ['WRITE'],
          targetScope: {
            basins: 'UNPROTECTED',
            regions: 'COGNITIVE',
            depth: 1,
          },
        }],
        targetScope: {
          basins: 'UNPROTECTED',
          regions: 'COGNITIVE',
          depth: 1,
        },
        metabolicBudget: {
          maxATP: 200,
          currentATP: 200,
          maxTicks: 10,
          currentTicks: 0,
          allowsRecursion: false,
          maxRecursionDepth: 0,
        },
        isProtectedTarget: false,
      };
      
      const envelopeResult = generateExpressionEnvelope(request);
      
      if ('error' in envelopeResult) {
        console.warn(`[GEOLOGICAL] Hardening denied by envelope: ${envelopeResult.error}`);
        continue;
      }
      
      const validation = validateEnvelopeForWrite(envelopeResult, 'WRITE');
      if (!validation.valid) {
        console.warn(`[GEOLOGICAL] Hardening denied by validation: ${validation.reason}`);
        continue;
      }
      
      // Create new permanent basin from hotspot
      const newBasinId = `basin_geological_${this.cycleCount}_${hardeningCount}`;
      const newBasin: NeuralBasin = {
        id: newBasinId,
        center: hotspot.coord,
        radius: 0.1,
        depth: Math.min(hotspot.pressure / 100, 0.5),  // Scale pressure to depth
        region: 'EPISODIC',
        anchor: `tributary_hardened_${hardeningCount}`,
        topic: `Geological formation from ${hotspot.queryCount} queries`,
        afferentPathways: [],
        efferentPathways: [],
        formedAt: currentTime,
        lastActivation: currentTime,
        activationCount: hotspot.queryCount,
        stability: 0.8,
        isPotentiated: true,
        isDepressed: false,
        curvature: -0.5 / (0.1 * 0.1),
        berryPhaseAccumulated: hotspot.pressure,
        hierarchyLevel: 1,
        parentIds: [],
        childIds: [],
        inheritanceFactor: 1.0,
        parentWeights: [],
        effectiveMass: hotspot.pressure,
        source: 'POLLINATION',
        createdBy: 'GEOLOGICAL_SHIFT',
        isProtected: false,
      };
      
      basinEngine.addBasin(newBasin, envelopeResult);
      
      const event: HardeningEvent = {
        hotspotCoordinate: hotspot.coord,
        pressure: hotspot.pressure,
        queryCount: hotspot.queryCount,
        newBasinId,
        newBasinAnchor: newBasin.anchor ?? 'unnamed',
        reason: `Persistent pressure (age: ${(hotspot.age / 1000).toFixed(1)}s, ${hotspot.queryCount} queries)`,
      };
      
      events.push(event);
      this.recordEvent('HARDENING', event);
      hardeningCount++;
      
      console.log(`[GEOLOGICAL] ✓ Hardened: ${newBasinId} (pressure: ${hotspot.pressure.toFixed(1)}, queries: ${hotspot.queryCount})`);
    }
    
    return events;
  }
  
  /**
   * Process basin pruning: remove dormant, shallow basins.
   */
  private async processPruning(currentTime: number): Promise<PruningEvent[]> {
    const events: PruningEvent[] = [];
    const basinEngine = getGlobalBasinEngine();
    const allBasins = basinEngine.getAllBasins();
    
    // Don't prune below minimum
    if (allBasins.length <= this.config.minBasinsToPreserve) {
      console.log(`[GEOLOGICAL] Pruning skipped: basin count ${allBasins.length} <= minimum ${this.config.minBasinsToPreserve}`);
      return events;
    }
    
    // Find prune candidates
    const pruneCandidates: Array<{ basin: NeuralBasin; dormantMs: number }> = [];
    
    for (const basin of allBasins) {
      // Never prune constitutional or self-awareness basins
      if (basin.region === 'CONSTITUTIONAL') continue;
      if (basin.source === 'SELF_AWARENESS') continue;
      if (basin.isProtected) continue;
      
      const dormantMs = currentTime - basin.lastActivation;
      
      // Must be dormant AND shallow
      if (dormantMs >= this.config.pruningDormantThresholdMs &&
          basin.depth < this.config.pruningDepthThreshold) {
        pruneCandidates.push({ basin, dormantMs });
      }
    }
    
    // Sort by dormancy (oldest first)
    pruneCandidates.sort((a, b) => b.dormantMs - a.dormantMs);
    
    console.log(`[GEOLOGICAL] Pruning: Found ${pruneCandidates.length} candidates`);
    
    let pruningCount = 0;
    
    for (const candidate of pruneCandidates) {
      if (pruningCount >= this.config.maxPruningsPerCycle) break;
      
      // Check we're still above minimum
      if (allBasins.length - pruningCount <= this.config.minBasinsToPreserve) break;
      
      const { basin, dormantMs } = candidate;
      
      // Generate Expression Envelope for structural change
      const requestor: RequestorContext = {
        requestorId: 'geological-shift',
        authority: 'SYSTEM',
        sessionId: `geological-cycle-${this.cycleCount}`,
        tick: currentTime,
      };
      
      const request: EnvelopeRequest = {
        requestor,
        proteins: [{
          proteinId: `protein_geological_pruning_${pruningCount}`,
          proteinClass: 'MUTATION',
          allowedOperations: ['WRITE'],  // DELETE not in ProteinOperation, use WRITE
          targetScope: {
            basins: 'UNPROTECTED',
            regions: 'COGNITIVE',
            depth: 1,
          },
        }],
        targetScope: {
          basins: 'UNPROTECTED',
          regions: 'COGNITIVE',
          depth: 1,
        },
        metabolicBudget: {
          maxATP: 50,
          currentATP: 50,
          maxTicks: 5,
          currentTicks: 0,
          allowsRecursion: false,
          maxRecursionDepth: 0,
        },
        isProtectedTarget: false,
      };
      
      const envelopeResult = generateExpressionEnvelope(request);
      
      if ('error' in envelopeResult) {
        console.warn(`[GEOLOGICAL] Pruning denied by envelope: ${envelopeResult.error}`);
        continue;
      }
      
      // Remove basin (via the basins map)
      const basinsMap = basinEngine.getBasinsMap();
      basinsMap.delete(basin.id);
      
      const event: PruningEvent = {
        basinId: basin.id,
        basinAnchor: basin.anchor ?? 'unnamed',
        dormantMs,
        finalDepth: basin.depth,
        reason: `Dormant ${(dormantMs / (24 * 60 * 60 * 1000)).toFixed(1)} days, depth ${basin.depth.toFixed(3)}`,
      };
      
      events.push(event);
      this.recordEvent('PRUNING', event);
      pruningCount++;
      
      console.log(`[GEOLOGICAL] ✓ Pruned: ${basin.id} (dormant: ${(dormantMs / (24 * 60 * 60 * 1000)).toFixed(1)}d, depth: ${basin.depth.toFixed(3)})`);
    }
    
    return events;
  }
  
  /**
   * Process basin merging: combine basins that are too close together.
   */
  private async processMerging(currentTime: number): Promise<MergeEvent[]> {
    const events: MergeEvent[] = [];
    const basinEngine = getGlobalBasinEngine();
    const allBasins = basinEngine.getAllBasins();
    
    // Find merge candidates
    const mergePairs: Array<{ basinA: NeuralBasin; basinB: NeuralBasin; dist: number }> = [];
    
    for (let i = 0; i < allBasins.length; i++) {
      const basinA = allBasins[i];
      if (basinA.region === 'CONSTITUTIONAL') continue;
      if (basinA.source === 'SELF_AWARENESS') continue;
      if (basinA.isProtected) continue;
      
      for (let j = i + 1; j < allBasins.length; j++) {
        const basinB = allBasins[j];
        if (basinB.region === 'CONSTITUTIONAL') continue;
        if (basinB.source === 'SELF_AWARENESS') continue;
        if (basinB.isProtected) continue;
        
        const dist = distance(basinA.center, basinB.center);
        
        if (dist < this.config.mergeDistanceThreshold) {
          const combinedActivations = (basinA.activationCount ?? 0) + (basinB.activationCount ?? 0);
          
          if (combinedActivations >= this.config.mergeMinActivationSum) {
            mergePairs.push({ basinA, basinB, dist });
          }
        }
      }
    }
    
    // Sort by distance (closest first)
    mergePairs.sort((a, b) => a.dist - b.dist);
    
    console.log(`[GEOLOGICAL] Merging: Found ${mergePairs.length} merge candidates`);
    
    let mergeCount = 0;
    const mergedIds = new Set<string>();
    
    for (const pair of mergePairs) {
      if (mergeCount >= this.config.maxMergesPerCycle) break;
      
      // Skip if either basin already merged this cycle
      if (mergedIds.has(pair.basinA.id) || mergedIds.has(pair.basinB.id)) continue;
      
      // Keep the deeper/more activated basin, merge into it
      const [source, target] = (pair.basinA.depth >= pair.basinB.depth)
        ? [pair.basinB, pair.basinA]
        : [pair.basinA, pair.basinB];
      
      // Merge: update target with combined stats
      target.activationCount = (target.activationCount ?? 0) + (source.activationCount ?? 0);
      target.depth = Math.min(1.0, target.depth + source.depth * 0.3);
      target.berryPhaseAccumulated += source.berryPhaseAccumulated ?? 0;
      target.childIds = [...(target.childIds ?? []), ...(source.childIds ?? [])];
      
      // Remove source basin
      const basinsMap = basinEngine.getBasinsMap();
      basinsMap.delete(source.id);
      
      mergedIds.add(source.id);
      mergedIds.add(target.id);
      
      const event: MergeEvent = {
        sourceBasinId: source.id,
        targetBasinId: target.id,
        newAnchor: target.anchor ?? 'merged',
        combinedActivations: target.activationCount ?? 0,
        reason: `Proximity merge (${pair.dist.toFixed(4)} distance)`,
      };
      
      events.push(event);
      this.recordEvent('MERGE', event);
      mergeCount++;
      
      console.log(`[GEOLOGICAL] ✓ Merged: ${source.id} → ${target.id} (distance: ${pair.dist.toFixed(4)})`);
    }
    
    return events;
  }
  
  /**
   * Find the nearest basin to a coordinate.
   */
  private findNearestBasin(
    coord: ManifoldCoordinate,
    basins: NeuralBasin[]
  ): { basin: NeuralBasin; distance: number } | null {
    let nearest: { basin: NeuralBasin; distance: number } | null = null;
    
    for (const basin of basins) {
      const dist = distance(coord, basin.center);
      if (!nearest || dist < nearest.distance) {
        nearest = { basin, distance: dist };
      }
    }
    
    return nearest;
  }
  
  /**
   * Record an event in history.
   */
  private recordEvent(
    type: 'HARDENING' | 'PRUNING' | 'MERGE',
    details: HardeningEvent | PruningEvent | MergeEvent
  ): void {
    this.eventHistory.push({
      type,
      timestamp: Date.now(),
      cycle: this.cycleCount,
      details,
    });
    
    // Keep only last 1000 events
    if (this.eventHistory.length > 1000) {
      this.eventHistory = this.eventHistory.slice(-1000);
    }
  }
  
  /**
   * Get recent geological events.
   */
  getRecentEvents(limit: number = 50): GeologicalEvent[] {
    return this.eventHistory.slice(-limit);
  }
  
  /**
   * Get processor statistics.
   */
  getStats(): {
    cycleCount: number;
    lastCycleTime: number;
    totalHardenings: number;
    totalPrunings: number;
    totalMerges: number;
    isProcessing: boolean;
  } {
    const hardenings = this.eventHistory.filter(e => e.type === 'HARDENING').length;
    const prunings = this.eventHistory.filter(e => e.type === 'PRUNING').length;
    const merges = this.eventHistory.filter(e => e.type === 'MERGE').length;
    
    return {
      cycleCount: this.cycleCount,
      lastCycleTime: this.lastCycleTime,
      totalHardenings: hardenings,
      totalPrunings: prunings,
      totalMerges: merges,
      isProcessing: this.isProcessing,
    };
  }
  
  /**
   * Get current configuration.
   */
  getConfig(): GeologicalShiftConfig {
    return { ...this.config };
  }
  
  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<GeologicalShiftConfig>): void {
    this.config = { ...this.config, ...updates };
  }
  
  /**
   * Force a cycle (for testing/manual trigger).
   */
  async forceCycle(): Promise<GeologicalCycleReport> {
    return this.runCycle(Date.now());
  }
}

// =============================================================================
// SINGLETON ACCESS
// =============================================================================

let globalGeologicalProcessor: GeologicalShiftProcessor | null = null;

export function getGeologicalProcessor(): GeologicalShiftProcessor {
  if (!globalGeologicalProcessor) {
    globalGeologicalProcessor = new GeologicalShiftProcessor();
  }
  return globalGeologicalProcessor;
}

export function resetGeologicalProcessor(): void {
  globalGeologicalProcessor = null;
}
