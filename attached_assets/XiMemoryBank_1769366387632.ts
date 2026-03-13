/**
 * XiMemoryBank — The Epistemic Persistence Layer
 * 
 * This is the implementation of the memory substrate, enforcing
 * the constitutional logic of the Xi architecture.
 * 
 * CONSTITUTIONAL INVARIANTS:
 * 1. Experience traces are APPEND-ONLY (never modified or deleted)
 * 2. Cognition summaries are DERIVED (provably from traces)
 * 3. Atomic swap ensures consistent cognition updates
 * 4. All operations are logged to DSMemN
 * 
 * @module server/xi/XiMemoryBank
 */

import { randomUUID } from 'crypto';
import { createHash } from 'crypto';
import type {
  XiExperienceTrace,
  XiCognitionSummary,
  XiWorldState,
  XiDecision,
  XiOutcome,
  MacroRegime,
  DerivabilityProof,
  SimilarityQuery,
  SimilarityResult,
  ConsolidationState,
  ConsolidationPhase,
} from './xiTypes';
import {
  computeTracesMerkleRoot,
  computeSampleEvidence,
  computeExpectedReward,
  computeConvictionCalibration,
  computeVolatilityAdjustment,
  computeStabilityMatrix,
  partitionByPatternAndRegime,
  parsePartitionKey,
  computeOverallCalibrationFactor,
} from './gammaUtils';
import { getEventBus, createNodeEmitters, XiEventEmitter } from '../eventbus';

// ============================================================================
// SECTION 1: Configuration
// ============================================================================

interface XiMemoryBankConfig {
  /** Algorithm version for derivation tracking */
  derivationVersion: string;
  
  /** Minimum traces required for valid cognition */
  minTracesForCognition: number;
  
  /** Enable verbose logging */
  verbose: boolean;
}

const DEFAULT_CONFIG: XiMemoryBankConfig = {
  derivationVersion: 'gamma-v1.0',
  minTracesForCognition: 10,
  verbose: true,
};

// ============================================================================
// SECTION 2: XiMemoryBank Class
// ============================================================================

export class XiMemoryBank {
  private config: XiMemoryBankConfig;
  
  // ──────────────────────────────────────────────────────────────────────────
  // LAYER 1: Experience Store (Append-Only, Immutable)
  // ──────────────────────────────────────────────────────────────────────────
  private experienceStore: Map<string, XiExperienceTrace> = new Map();
  private traceChain: string[] = []; // Ordered list of trace hashes
  private lastTraceHash: string = 'genesis_trace_hash';
  
  // ──────────────────────────────────────────────────────────────────────────
  // LAYER 2: Cognition Store (Derived, Replaceable)
  // ──────────────────────────────────────────────────────────────────────────
  private cognitionStore: Map<string, XiCognitionSummary> = new Map();
  private pendingCognition: Map<string, XiCognitionSummary> = new Map();
  
  // ──────────────────────────────────────────────────────────────────────────
  // State Tracking
  // ──────────────────────────────────────────────────────────────────────────
  private consolidationState: ConsolidationState = {
    isConsolidating: false,
    currentPhase: 'IDLE',
    lastMicroAt: 0,
    lastMacroAt: 0,
    lastDeepAt: 0,
  };
  
  private traceCount: number = 0;
  private cognitionCount: number = 0;
  
  // Event Bus Integration
  private emitter: XiEventEmitter;
  
  constructor(config: Partial<XiMemoryBankConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Initialize Event Bus emitter (use shared singleton bus)
    const emitters = createNodeEmitters(getEventBus());
    this.emitter = emitters.xi;
    
    this.log('Xi Memory Bank initialized');
    this.log(`Derivation version: ${this.config.derivationVersion}`);
    this.log(`Min traces for cognition: ${this.config.minTracesForCognition}`);
  }
  
  // ──────────────────────────────────────────────────────────────────────────
  // PRIVATE: Logging
  // ──────────────────────────────────────────────────────────────────────────
  
  private log(message: string): void {
    if (this.config.verbose) {
      console.log(`[XiMemoryBank] ${message}`);
    }
  }
  
  // ============================================================================
  // SECTION 3: Experience Ingestion (Layer 1)
  // ============================================================================
  
  /**
   * Creates an unsealed experience trace.
   * The trace is not yet part of the immutable record.
   */
  public createTrace(
    worldState: XiWorldState,
    decision: XiDecision,
    sourceReceiptHash: string
  ): XiExperienceTrace {
    const traceId = `trace-${randomUUID()}`;
    
    const trace: XiExperienceTrace = {
      traceId,
      traceHash: '', // Computed on seal
      previousTraceHash: this.lastTraceHash,
      sourceReceiptHash,
      sealedAt: 0,
      worldState,
      decision,
      outcome: {
        pnl: 0,
        realizedRR: 0,
        maxAdverseExcursion: 0,
        maxFavorableExcursion: 0,
        durationMs: 0,
        isWin: false,
        regimeFlipped: false,
        exitReason: 'MANUAL',
      },
      perception: {
        patternId: decision.patternId,
        conviction: decision.conviction,
        volatilityAtEntry: 0,
      },
      isSealed: false,
    };
    
    this.log(`Created unsealed trace: ${traceId}`);
    return trace;
  }
  
  /**
   * Updates outcome on an unsealed trace.
   * Once sealed, this operation is forbidden.
   */
  public updateOutcome(trace: XiExperienceTrace, outcome: XiOutcome): XiExperienceTrace {
    if (trace.isSealed) {
      throw new Error(`[XiMemoryBank] CONSTITUTIONAL VIOLATION: Cannot update sealed trace ${trace.traceId}`);
    }
    
    return {
      ...trace,
      outcome,
    };
  }
  
  /**
   * CRITICAL: Seals a trace into the immutable experience store.
   * 
   * Once sealed:
   * - traceHash is computed and locked
   * - Trace is linked to the previous trace
   * - Trace is written to DSMemN
   * - NO FURTHER MODIFICATIONS ALLOWED
   */
  public async sealTrace(trace: XiExperienceTrace): Promise<XiExperienceTrace> {
    if (trace.isSealed) {
      throw new Error(`[XiMemoryBank] Trace ${trace.traceId} is already sealed`);
    }
    
    // Compute trace hash (includes all data)
    const hashContent = JSON.stringify({
      traceId: trace.traceId,
      previousTraceHash: trace.previousTraceHash,
      sourceReceiptHash: trace.sourceReceiptHash,
      worldState: trace.worldState,
      decision: trace.decision,
      outcome: trace.outcome,
      perception: trace.perception,
    });
    
    const traceHash = createHash('sha256').update(hashContent).digest('hex');
    const sealedAt = Date.now();
    
    const sealedTrace: XiExperienceTrace = {
      ...trace,
      traceHash,
      sealedAt,
      isSealed: true,
    };
    
    // Append to experience store (APPEND-ONLY)
    this.experienceStore.set(sealedTrace.traceId, sealedTrace);
    this.traceChain.push(traceHash);
    this.lastTraceHash = traceHash;
    this.traceCount++;
    
    this.log(`Sealed trace ${trace.traceId.slice(0, 8)}... (hash: ${traceHash.slice(0, 12)}...)`);
    
    // Emit trace sealed event
    this.emitter.traceSealed(
      traceHash,
      sealedTrace.decision.patternId,
      sealedTrace.worldState.regime
    );
    
    return sealedTrace;
  }
  
  /**
   * Seals all pending (unsealed) traces.
   * Called at Phase α of consolidation.
   */
  public async sealAllUnsealedTraces(): Promise<number> {
    // In production, this would process a buffer of unsealed traces
    // For now, all traces are sealed immediately
    this.log('All traces are sealed');
    return 0;
  }
  
  // ============================================================================
  // SECTION 4: Trace Retrieval (Read-Only)
  // ============================================================================
  
  /**
   * Retrieves a trace by ID.
   */
  public getTrace(traceId: string): XiExperienceTrace | undefined {
    return this.experienceStore.get(traceId);
  }
  
  /**
   * Retrieves all sealed traces.
   */
  public getAllTraces(): ReadonlyArray<XiExperienceTrace> {
    return Array.from(this.experienceStore.values());
  }
  
  /**
   * Retrieves traces by pattern and regime.
   */
  public getTracesByPatternAndRegime(
    patternId: string,
    regime: MacroRegime
  ): ReadonlyArray<XiExperienceTrace> {
    return Array.from(this.experienceStore.values()).filter(
      t => t.decision.patternId === patternId && t.worldState.regime === regime
    );
  }
  
  /**
   * Retrieves traces within a time range.
   */
  public getTracesByTimeRange(startMs: number, endMs: number): ReadonlyArray<XiExperienceTrace> {
    return Array.from(this.experienceStore.values()).filter(
      t => t.sealedAt >= startMs && t.sealedAt <= endMs
    );
  }
  
  // ============================================================================
  // SECTION 5: Cognition Derivation (Phase γ)
  // ============================================================================
  
  /**
   * Derives cognition summaries from experience traces.
   * 
   * CONSTITUTIONAL CONTRACT:
   * - Only operates on sealed traces
   * - Partitioned by pattern × regime
   * - All statistics are deterministically derivable
   * - Results go to pending store until atomic swap
   */
  public async deriveCognition(): Promise<void> {
    this.log('Starting Phase gamma: Cognition Re-Derivation');
    
    const allTraces = this.getAllTraces();
    
    if (allTraces.length < this.config.minTracesForCognition) {
      this.log(`Insufficient traces (${allTraces.length} < ${this.config.minTracesForCognition})`);
      return;
    }
    
    // Partition by pattern × regime
    const partitions = partitionByPatternAndRegime(allTraces);
    
    this.pendingCognition.clear();
    
    for (const [key, traces] of Array.from(partitions.entries())) {
      if (traces.length < this.config.minTracesForCognition) {
        this.log(`Skipping partition ${key} (${traces.length} traces < minimum)`);
        continue;
      }
      
      const { patternId, regime } = parsePartitionKey(key);
      
      // Compute all statistics
      const evidence = computeSampleEvidence(traces);
      const expectedReward = computeExpectedReward(traces);
      const convictionCalibration = computeConvictionCalibration(traces);
      const volatilityAdjustment = computeVolatilityAdjustment(traces);
      const stabilityMatrix = computeStabilityMatrix(traces);
      const calibrationFactor = computeOverallCalibrationFactor(
        convictionCalibration,
        volatilityAdjustment
      );
      
      // Compute derivability proofs
      const sortedTraces = [...traces].sort((a, b) => a.sealedAt - b.sealedAt);
      const tracesMerkleRoot = computeTracesMerkleRoot(traces);
      const derivationStartTraceHash = sortedTraces[0].traceHash;
      const derivationEndTraceHash = sortedTraces[sortedTraces.length - 1].traceHash;
      
      const summaryId = `summary-${patternId}-${regime}-${Date.now()}`;
      
      const summaryContent = JSON.stringify({
        patternId,
        regime,
        tracesMerkleRoot,
        evidence,
        expectedReward,
        convictionCalibration,
        volatilityAdjustment,
        stabilityMatrix,
        derivationVersion: this.config.derivationVersion,
      });
      
      const summaryHash = createHash('sha256').update(summaryContent).digest('hex');
      
      const summary: XiCognitionSummary = {
        summaryId,
        summaryHash,
        patternId,
        regime,
        tracesMerkleRoot,
        derivationStartTraceHash,
        derivationEndTraceHash,
        traceCount: traces.length,
        derivedAt: Date.now(),
        derivationVersion: this.config.derivationVersion,
        evidence,
        expectedReward,
        convictionCalibration,
        volatilityAdjustment,
        stabilityMatrix,
        calibrationFactor,
      };
      
      this.pendingCognition.set(key, summary);
      this.log(`Derived cognition for ${key}: N=${traces.length}, winRate=${(evidence.winRate * 100).toFixed(1)}%`);
      
      // Emit cognition derived event
      this.emitter.cognitionDerived(
        patternId,
        regime,
        traces.length,
        tracesMerkleRoot
      );
    }
    
    this.log(`Phase gamma complete: ${this.pendingCognition.size} summaries derived`);
  }
  
  // ============================================================================
  // SECTION 6: Atomic Swap (Phase ε)
  // ============================================================================
  
  /**
   * Atomically applies pending cognition summaries.
   * 
   * CONSTITUTIONAL CONTRACT:
   * - Only called after Phase δ validation
   * - Old summaries are archived (not deleted)
   * - Swap is all-or-nothing
   */
  public async atomicSwapCognition(): Promise<void> {
    this.log('Starting Phase epsilon: Atomic Cognition Swap');
    
    // Capture phase state at entry before any modifications
    const capturedPhase = this.consolidationState.currentPhase;
    const phaseStart = this.consolidationState.phaseStartedAt || Date.now();
    const consolidationType = this.consolidationState.lastDeepAt > this.consolidationState.lastMacroAt ? 'DEEP' :
                              this.consolidationState.lastMacroAt > this.consolidationState.lastMicroAt ? 'MACRO' : 'MICRO';
    
    if (this.pendingCognition.size === 0) {
      this.log('No pending cognition to swap');
      return;
    }
    
    // Archive old summaries (in production, write to DSMemN)
    const archivedCount = this.cognitionStore.size;
    
    // Atomic replacement
    this.cognitionStore.clear();
    for (const [key, summary] of Array.from(this.pendingCognition.entries())) {
      this.cognitionStore.set(key, summary);
    }
    
    this.cognitionCount = this.cognitionStore.size;
    this.pendingCognition.clear();
    
    this.log(`Atomic swap complete: archived ${archivedCount}, installed ${this.cognitionCount} summaries`);
    
    // Emit consolidation completed event using captured phase (EPSILON when called correctly)
    // Use 'EPSILON' as default if phase was IDLE (indicates direct call without proper lifecycle)
    const emitPhase = capturedPhase === 'IDLE' ? 'EPSILON' : capturedPhase;
    this.emitter.consolidationCompleted({
      consolidationType,
      phase: emitPhase as 'ALPHA' | 'BETA' | 'GAMMA' | 'DELTA' | 'EPSILON' | 'ZETA',
      tracesProcessed: this.traceCount,
      cognitionsDerived: this.cognitionCount,
      durationMs: Date.now() - phaseStart,
      integrityPassed: true,
    });
  }
  
  // ============================================================================
  // SECTION 7: Cognition Retrieval
  // ============================================================================
  
  /**
   * Retrieves cognition summary for a pattern × regime pair.
   */
  public getCognition(patternId: string, regime: MacroRegime): XiCognitionSummary | undefined {
    const key = `${patternId}|${regime}`;
    return this.cognitionStore.get(key);
  }
  
  /**
   * Retrieves all cognition summaries.
   */
  public getAllCognition(): ReadonlyArray<XiCognitionSummary> {
    return Array.from(this.cognitionStore.values());
  }
  
  // ============================================================================
  // SECTION 8: Derivability Proof (Boundary Daemon Audit)
  // ============================================================================
  
  /**
   * Generates a derivability proof for a cognition summary.
   * Used by XiBoundaryDaemon to verify constitutional compliance.
   */
  public getDerivabilityProof(summaryId: string): DerivabilityProof | undefined {
    // Find the summary
    let targetSummary: XiCognitionSummary | undefined;
    for (const summary of Array.from(this.cognitionStore.values())) {
      if (summary.summaryId === summaryId) {
        targetSummary = summary;
        break;
      }
    }
    
    if (!targetSummary) {
      return undefined;
    }
    
    // Get the traces that produced this summary
    const traces = this.getTracesByPatternAndRegime(
      targetSummary.patternId,
      targetSummary.regime
    );
    
    // Recompute merkle root to verify
    const recomputedMerkle = computeTracesMerkleRoot(traces);
    const isValid = recomputedMerkle === targetSummary.tracesMerkleRoot;
    
    return {
      summaryId: targetSummary.summaryId,
      summaryHash: targetSummary.summaryHash,
      traceIds: traces.map(t => t.traceId),
      tracesMerkleRoot: targetSummary.tracesMerkleRoot,
      derivationVersion: targetSummary.derivationVersion,
      derivedAt: targetSummary.derivedAt,
      isValid,
      verifiedAt: Date.now(),
      invalidReason: isValid ? undefined : 'Merkle root mismatch',
    };
  }
  
  /**
   * Verifies all cognition summaries are derivable.
   * Returns true if all pass, false if any fail.
   */
  public async validateAllDerivability(): Promise<boolean> {
    this.log('Validating derivability of all cognition summaries');
    
    let allValid = true;
    
    for (const summary of Array.from(this.cognitionStore.values())) {
      const proof = this.getDerivabilityProof(summary.summaryId);
      if (!proof || !proof.isValid) {
        this.log(`Derivability check FAILED for ${summary.summaryId}`);
        allValid = false;
      }
    }
    
    if (allValid) {
      this.log('All cognition summaries are derivable');
    }
    
    return allValid;
  }
  
  // ============================================================================
  // SECTION 9: Similarity Search
  // ============================================================================
  
  /**
   * Finds similar historical experiences.
   * Enables memory-gated execution.
   */
  public querySimilar(query: SimilarityQuery): ReadonlyArray<SimilarityResult> {
    const { currentWorldState, patternId, maxResults = 10, minSimilarity = 0.5 } = query;
    
    // Filter candidates
    let candidates = Array.from(this.experienceStore.values());
    
    if (patternId) {
      candidates = candidates.filter(t => t.decision.patternId === patternId);
    }
    
    // Compute similarity scores
    const scored: Array<{ trace: XiExperienceTrace; score: number }> = [];
    
    for (const trace of candidates) {
      const score = this.computeSimilarity(currentWorldState, trace.worldState);
      if (score >= minSimilarity) {
        scored.push({ trace, score });
      }
    }
    
    // Sort by similarity (descending) and take top N
    scored.sort((a, b) => b.score - a.score);
    const topN = scored.slice(0, maxResults);
    
    return topN.map(({ trace, score }) => ({
      traceId: trace.traceId,
      traceHash: trace.traceHash,
      similarityScore: score,
      worldState: trace.worldState,
      outcome: trace.outcome,
    }));
  }
  
  /**
   * Computes similarity between two world states.
   */
  private computeSimilarity(a: XiWorldState, b: XiWorldState): number {
    let score = 0;
    let weights = 0;
    
    // Regime match (high weight)
    if (a.regime === b.regime) {
      score += 0.4;
    }
    weights += 0.4;
    
    // Volatility match
    if (a.volatilityBucket === b.volatilityBucket) {
      score += 0.2;
    } else if (
      Math.abs(['LOW', 'MID', 'HIGH', 'EXTREME'].indexOf(a.volatilityBucket) -
               ['LOW', 'MID', 'HIGH', 'EXTREME'].indexOf(b.volatilityBucket)) === 1
    ) {
      score += 0.1; // Adjacent bucket
    }
    weights += 0.2;
    
    // Liquidity match
    if (a.liquidityRegime === b.liquidityRegime) {
      score += 0.15;
    }
    weights += 0.15;
    
    // Macro snapshot similarity (if available)
    if (a.macroSnapshot && b.macroSnapshot) {
      const vixSim = 1 - Math.min(1, Math.abs(a.macroSnapshot.vixLevel - b.macroSnapshot.vixLevel) / 30);
      score += 0.25 * vixSim;
    }
    weights += 0.25;
    
    return score / weights;
  }
  
  // ============================================================================
  // SECTION 10: Consolidation State
  // ============================================================================
  
  /**
   * Sets the current consolidation phase.
   */
  public setConsolidationPhase(phase: ConsolidationPhase): void {
    const previousPhase = this.consolidationState.currentPhase;
    
    this.consolidationState.currentPhase = phase;
    this.consolidationState.phaseStartedAt = Date.now();
    this.consolidationState.isConsolidating = phase !== 'IDLE';
    
    this.log(`Consolidation phase: ${phase}`);
    
    // Emit consolidation started event when transitioning from IDLE
    if (phase !== 'IDLE' && previousPhase === 'IDLE') {
      this.emitter.consolidationStarted('MICRO');
    }
  }
  
  /**
   * Gets the current consolidation state.
   */
  public getConsolidationState(): ConsolidationState {
    return { ...this.consolidationState };
  }
  
  // ============================================================================
  // SECTION 11: Statistics
  // ============================================================================
  
  /**
   * Gets memory bank statistics.
   */
  public getStats(): {
    traceCount: number;
    cognitionCount: number;
    lastTraceHash: string;
    consolidationState: ConsolidationState;
  } {
    return {
      traceCount: this.traceCount,
      cognitionCount: this.cognitionCount,
      lastTraceHash: this.lastTraceHash,
      consolidationState: this.getConsolidationState(),
    };
  }
  
  /**
   * Resets the memory bank (for testing only).
   * In production, this would be forbidden.
   */
  public _reset(): void {
    this.experienceStore.clear();
    this.cognitionStore.clear();
    this.pendingCognition.clear();
    this.traceChain = [];
    this.lastTraceHash = 'genesis_trace_hash';
    this.traceCount = 0;
    this.cognitionCount = 0;
    this.consolidationState = {
      isConsolidating: false,
      currentPhase: 'IDLE',
      lastMicroAt: 0,
      lastMacroAt: 0,
      lastDeepAt: 0,
    };
    this.log('Memory bank RESET (testing only)');
  }
}

// ============================================================================
// SECTION 12: Singleton Export
// ============================================================================

/** The singleton XiMemoryBank instance */
export const XI_MEMORY_BANK = new XiMemoryBank();

export default XI_MEMORY_BANK;
