/**
 * COUNSEL DIAGNOSTICS — The Diagnostic Brain
 * 
 * Reads organism state and writes morphogenic packets.
 * This is the transcription factor complex — it doesn't modify genes directly.
 * It observes the organism and prescribes gene expression changes.
 * 
 * Every diagnostic rule is data-driven, not LLM-driven.
 * No natural language generation. No generative AI in the loop.
 * Just measurement flowing into the organism's homeostatic mechanisms.
 * 
 * Runs every 100 ticks from the heartbeat.
 */

import type { CounselPacket, CounselOp } from './counsel-types';
import {
  enqueueCounselPacket,
  generatePacketId,
  generateContextHash,
} from './counsel-mailbox';

// ═══════════════════════════════════════════════════════════════════════════════
// DIAGNOSTIC STATE
// ═══════════════════════════════════════════════════════════════════════════════

let diagnosticRunCount = 0;
let packetsGenerated = 0;
let lastDiagnosticTick = 0;

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DIAGNOSTIC ENTRY POINT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Run all diagnostic rules and enqueue packets for any that trigger.
 * Called from the heartbeat every 100 ticks.
 */
export function runCounselDiagnostics(tick: number): number {
  diagnosticRunCount++;
  lastDiagnosticTick = tick;
  let generated = 0;
  
  try {
    // Collect organism state snapshot
    const snapshot = collectOrganismSnapshot();
    const contextHash = generateContextHash(snapshot);
    
    // Run each diagnostic rule
    generated += checkMisfoldedAccumulation(tick, contextHash, snapshot);
    generated += checkBasinStagnation(tick, contextHash, snapshot);
    generated += checkRoutingDivergence(tick, contextHash, snapshot);
    generated += checkExpressionAnomaly(tick, contextHash, snapshot);
    generated += checkImmuneResponse(tick, contextHash, snapshot);
    generated += checkPhaseStructure(tick, contextHash, snapshot);
    
    packetsGenerated += generated;
  } catch (err) {
    // Diagnostics must never crash the heartbeat
    if (diagnosticRunCount % 100 === 1) {
      console.warn('[COUNSEL/DIAG] Error:', err instanceof Error ? err.message : err);
    }
  }
  
  return generated;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ORGANISM STATE SNAPSHOT
// ═══════════════════════════════════════════════════════════════════════════════

interface OrganismSnapshot {
  basinCount: number;
  misfoldedCount: number;
  crystallizedCount: number;
  candidateCount: number;
  feverLevel: number;
  chr9Growth: number;
  chr7Metabolic: number;
  chr12Death: number;
  anchorCount: number;
  promotedAnchors: number;
  phaseSparsityTrend?: 'INCREASING' | 'DECREASING' | 'STABLE' | 'INSUFFICIENT_DATA';
  meanSparsity?: number;
  crossRegionCoherence?: number;
  phaseSampleCount?: number;
}

function collectOrganismSnapshot(): OrganismSnapshot {
  let basinCount = 0;
  let misfoldedCount = 0;
  let crystallizedCount = 0;
  let candidateCount = 0;
  let feverLevel = 0;
  let chr9Growth = 1.0;
  let chr7Metabolic = 1.0;
  let chr12Death = 0.3;
  let anchorCount = 169;
  let promotedAnchors = 0;
  
  try {
    const { getGlobalBasinEngine } = require('../organism/basin/neural-basin');
    basinCount = getGlobalBasinEngine().getAllBasins().length;
  } catch {}
  
  try {
    const { getProteinStats } = require('../organism/proteins');
    const stats = getProteinStats();
    misfoldedCount = stats.misfolded;
    crystallizedCount = stats.crystallized;
    candidateCount = stats.candidates;
  } catch {}
  
  try {
    const { getFeverLevel } = require('../organism/regulation');
    feverLevel = getFeverLevel();
  } catch {}
  
  try {
    const { getExpressionController } = require('../genetics/expression-levels');
    const ctrl = getExpressionController();
    chr9Growth = ctrl.get('chr9_growth');
    chr7Metabolic = ctrl.get('chr7_metabolic');
    chr12Death = ctrl.get('chr12_death');
  } catch {}
  
  try {
    const { getLivingProcrustesStatus } = require('../organism/manifold/jl-procrustes');
    const lp = getLivingProcrustesStatus();
    anchorCount = lp.totalAnchors;
    promotedAnchors = lp.promotedAnchors;
  } catch {}
  
  let phaseSparsityTrend: OrganismSnapshot['phaseSparsityTrend'];
  let meanSparsity: number | undefined;
  let crossRegionCoherence: number | undefined;
  let phaseSampleCount: number | undefined;

  try {
    const { getRegionalPhaseAnalysis } = require('../processing/trajectory-recorder');
    const analysis = getRegionalPhaseAnalysis();
    phaseSparsityTrend = analysis.globalMetrics.sparsityTrend;
    meanSparsity = analysis.globalMetrics.meanSparsity;
    crossRegionCoherence = analysis.globalMetrics.crossRegionPhaseCoherence;
    phaseSampleCount = analysis.sampleCount;
  } catch {}

  return {
    basinCount, misfoldedCount, crystallizedCount, candidateCount,
    feverLevel, chr9Growth, chr7Metabolic, chr12Death,
    anchorCount, promotedAnchors,
    phaseSparsityTrend, meanSparsity, crossRegionCoherence, phaseSampleCount,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIAGNOSTIC RULES — Each generates 0 or 1 packets
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Rule 1: Misfolded protein accumulation.
 * If misfolded proteins accumulate beyond threshold, prescribe immune disposal
 * and upregulate immune genes.
 */
function checkMisfoldedAccumulation(tick: number, ctx: string, snap: OrganismSnapshot): number {
  if (snap.misfoldedCount < 5) return 0;
  
  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'MISFOLDED_ACCUMULATION',
      metric: 'misfolded_count',
      value: snap.misfoldedCount,
      description: `${snap.misfoldedCount} misfolded proteins detected — immune response needed`,
    },
    intent: {
      goal: 'clear_misfolded_proteins_and_reduce_fever',
      priority: 'P1',
    },
    plan: [
      { op: 'EXPRESS', geneId: 'GENE_IMMUNE_SCAN', multiplier: 1.5, durationTicks: 500 },
      { op: 'WATCH', metric: 'misfolded_count', durationTicks: 200, alertCondition: { condition: 'gt', threshold: 10 } },
      { op: 'ASSERT', metric: 'fever_level', condition: 'lt', threshold: 0.8 },
    ],
    proof: {
      acceptance: [
        { metric: 'misfolded_count', condition: 'lt', threshold: snap.misfoldedCount },
      ],
      budget: { atpMax: 5, wallMsMax: 50 },
    },
  };
  
  enqueueCounselPacket(packet);
  return 1;
}

/**
 * Rule 2: Basin stagnation.
 * If basin count hasn't grown in a long time and growth genes are suppressed,
 * prescribe upregulation of growth genes.
 */
function checkBasinStagnation(tick: number, ctx: string, snap: OrganismSnapshot): number {
  // Only trigger if growth is heavily suppressed and basins are few
  if (snap.chr9Growth > 0.3 || snap.basinCount > 150) return 0;
  
  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'BASIN_STAGNATION',
      metric: 'chr9_growth',
      value: snap.chr9Growth,
      description: `Growth rate at ${(snap.chr9Growth * 100).toFixed(0)}% with only ${snap.basinCount} basins — manifold may be under-developing`,
    },
    intent: {
      goal: 'stimulate_basin_growth',
      priority: 'P2',
    },
    plan: [
      { op: 'EXPRESS', geneId: 'CHR9_GROWTH', multiplier: 1.8, durationTicks: 1000 },
      { op: 'WATCH', metric: 'basin_count', durationTicks: 500 },
    ],
    proof: {
      acceptance: [
        { metric: 'basin_count', condition: 'gt', threshold: snap.basinCount },
      ],
      budget: { atpMax: 3, wallMsMax: 30 },
    },
  };
  
  enqueueCounselPacket(packet);
  return 1;
}

/**
 * Rule 3: High routing divergence.
 * If shadow 16D routing shows high divergence, watch the metric closely.
 * This is surveillance before surgery — the Counsel observes before prescribing.
 */
function checkRoutingDivergence(tick: number, ctx: string, snap: OrganismSnapshot): number {
  // Only run this check every 500 ticks to avoid spam
  if (tick % 500 !== 0) return 0;
  
  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'ROUTING_SURVEILLANCE',
      metric: 'routing_changed_pct',
      description: 'Periodic routing divergence surveillance',
    },
    intent: {
      goal: 'monitor_16d_routing_fidelity',
      priority: 'P2',
    },
    plan: [
      { op: 'READ', metric: 'routing_changed_pct' },
      { op: 'READ', metric: 'anchor_count' },
      { op: 'WATCH', metric: 'routing_changed_pct', durationTicks: 300, alertCondition: { condition: 'gt', threshold: 0.5 } },
    ],
    proof: {
      acceptance: [],
      budget: { atpMax: 1, wallMsMax: 20 },
    },
  };
  
  enqueueCounselPacket(packet);
  return 1;
}

/**
 * Rule 4: Expression anomaly.
 * If CHR7 metabolic drops below 0.4, the organism's cognitive health is poor.
 * Prescribe metabolic upregulation.
 */
function checkExpressionAnomaly(tick: number, ctx: string, snap: OrganismSnapshot): number {
  if (snap.chr7Metabolic >= 0.4) return 0;
  
  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'LOW_METABOLIC_HEALTH',
      metric: 'chr7_metabolic',
      value: snap.chr7Metabolic,
      description: `Metabolic health at ${(snap.chr7Metabolic * 100).toFixed(0)}% — cognitive efficiency degraded`,
    },
    intent: {
      goal: 'restore_metabolic_health',
      priority: 'P1',
    },
    plan: [
      { op: 'EXPRESS', geneId: 'CHR7_METABOLIC', multiplier: 1.5, durationTicks: 500 },
      { op: 'ASSERT', metric: 'chr7_metabolic', condition: 'gt', threshold: 0.5 },
    ],
    proof: {
      acceptance: [
        { metric: 'chr7_metabolic', condition: 'gt', threshold: 0.5 },
      ],
      budget: { atpMax: 3, wallMsMax: 30 },
    },
  };
  
  enqueueCounselPacket(packet);
  return 1;
}

/**
 * Rule 5: Immune system fever response.
 * If fever level is elevated, the organism is under immune stress.
 * Prescribe immune gene expression and watch for resolution.
 */
function checkImmuneResponse(tick: number, ctx: string, snap: OrganismSnapshot): number {
  if (snap.feverLevel < 0.3) return 0;
  
  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'FEVER_RESPONSE',
      metric: 'fever_level',
      value: snap.feverLevel,
      description: `Fever level ${(snap.feverLevel * 100).toFixed(0)}% — immune system under stress`,
    },
    intent: {
      goal: 'resolve_immune_stress',
      priority: snap.feverLevel > 0.6 ? 'P0' : 'P1',
    },
    plan: [
      { op: 'EXPRESS', geneId: 'GENE_IMMUNE_SCAN', multiplier: 2.0, durationTicks: 300 },
      { op: 'EXPRESS', geneId: 'GENE_FEVER_RESPONSE', multiplier: 1.5, durationTicks: 300 },
      { op: 'WATCH', metric: 'fever_level', durationTicks: 200, alertCondition: { condition: 'gt', threshold: 0.8 } },
    ],
    proof: {
      acceptance: [
        { metric: 'fever_level', condition: 'lt', threshold: snap.feverLevel },
      ],
      budget: { atpMax: 5, wallMsMax: 50 },
    },
  };
  
  enqueueCounselPacket(packet);
  return 1;
}

/**
 * Rule 6: Phase structure emergence (grokking detector).
 * When spectral sparsity of regional gate activations is increasing and above
 * threshold, relational eigenmodes are crystallizing — the organism is forming
 * stable circuit structure rather than memorizing routes.
 * READ-only observation: no mutations, just captures the spectral state.
 */
function checkPhaseStructure(tick: number, ctx: string, snap: OrganismSnapshot): number {
  if (snap.meanSparsity == null || snap.phaseSampleCount == null) return 0;
  if (snap.phaseSampleCount < 32) return 0;
  if (snap.meanSparsity < 0.4 || snap.phaseSparsityTrend !== 'INCREASING') return 0;

  const packet: CounselPacket = {
    v: 1,
    id: generatePacketId(),
    createdAtTick: tick,
    createdAt: Date.now(),
    contextHash: ctx,
    claim: {
      event: 'PHASE_STRUCTURE_EMERGING',
      metric: 'phase_sparsity',
      value: snap.meanSparsity,
      description: `Spectral sparsity ${(snap.meanSparsity * 100).toFixed(0)}% and INCREASING — ` +
        `relational eigenmodes forming. Phase coherence=${snap.crossRegionCoherence?.toFixed(3) ?? '?'}. ` +
        `${snap.phaseSampleCount} samples analyzed.`,
    },
    intent: {
      goal: 'observe_circuit_formation',
      priority: 'P2',
    },
    plan: [
      { op: 'WATCH', metric: 'phase_sparsity' as any, durationTicks: 500, alertCondition: { condition: 'gt', threshold: 0.7 } },
    ],
    proof: {
      acceptance: [
        { metric: 'phase_sparsity' as any, condition: 'gt', threshold: snap.meanSparsity },
      ],
      budget: { atpMax: 0, wallMsMax: 10 },
    },
  };

  enqueueCounselPacket(packet);
  return 1;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIAGNOSTIC STATUS
// ═══════════════════════════════════════════════════════════════════════════════

export function getCounselDiagnosticStatus() {
  return {
    diagnosticRunCount,
    packetsGenerated,
    lastDiagnosticTick,
  };
}
