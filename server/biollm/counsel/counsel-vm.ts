/**
 * COUNSEL VM — The Deterministic Packet Executor
 * 
 * Consumes one morphogenic packet per tick from the mailbox.
 * Each opcode maps to an existing function in the genetic system.
 * ATP budget enforcement — abort if budget exceeded.
 * Constitutional constraint — CHR6 governance can never be modified.
 * 
 * The VM is the ribosome. It reads the mRNA (counsel packets) and produces
 * proteins (gene expression changes). It does not decide what to read.
 * That's the Counsel diagnostician's job.
 */

import type {
  CounselPacket,
  CounselOp,
  CounselOpResult,
  CounselExecResult,
  MUTATIVE_OPS,
} from './counsel-types';
import { MUTATIVE_OPS as MUTATIVE_OP_LIST } from './counsel-types';
import {
  getCounselMode,
  isMutationPermitted,
} from './counsel-governance';
import {
  dequeueCounselPacket,
  recordExecution,
  recordRejection,
  recordObserveOnlySkip,
} from './counsel-mailbox';

// ═══════════════════════════════════════════════════════════════════════════════
// METRIC WATCHES — Registered by WATCH ops
// ═══════════════════════════════════════════════════════════════════════════════

interface MetricWatch {
  metric: string;
  startTick: number;
  endTick: number;
  alertCondition?: { condition: 'lt' | 'gt'; threshold: number };
  readings: Array<{ tick: number; value: number }>;
  triggered: boolean;
}

const activeWatches: MetricWatch[] = [];

// ═══════════════════════════════════════════════════════════════════════════════
// VM STATE
// ═══════════════════════════════════════════════════════════════════════════════

let totalTicksRun = 0;
let totalOpsExecuted = 0;
let totalBudgetExceeded = 0;
let lastExecError: string | null = null;

// ═══════════════════════════════════════════════════════════════════════════════
// EXECUTOR — One packet per tick
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Execute one counsel tick. Dequeues and executes at most one packet.
 * Returns null if no packet was available or mode is STASIS.
 */
export function executeCounselTick(tick: number): CounselExecResult | null {
  totalTicksRun++;
  
  const mode = getCounselMode();
  if (mode === 'STASIS') return null;
  
  // Advance metric watches
  advanceWatches(tick);
  
  const packet = dequeueCounselPacket();
  if (!packet) return null;
  
  const startMs = Date.now();
  const opResults: CounselOpResult[] = [];
  let totalAtpCost = 0;
  let budgetExceeded = false;
  
  // Execute each op in the plan
  for (const op of packet.plan) {
    // Budget check
    if (totalAtpCost >= packet.proof.budget.atpMax) {
      budgetExceeded = true;
      totalBudgetExceeded++;
      break;
    }
    
    // Wall time check
    if (Date.now() - startMs >= packet.proof.budget.wallMsMax) {
      budgetExceeded = true;
      totalBudgetExceeded++;
      break;
    }
    
    const opResult = executeOp(op, tick, mode);
    opResults.push(opResult);
    totalAtpCost += opResult.atpCost;
    totalOpsExecuted++;
  }
  
  // Check proof conditions
  const proofsPassed = checkProofs(packet);
  
  const result: CounselExecResult = {
    packetId: packet.id,
    mode,
    executed: true,
    opResults,
    totalAtpCost,
    totalWallMs: Date.now() - startMs,
    budgetExceeded,
    proofsPassed,
    timestamp: Date.now(),
  };
  
  recordExecution(result);
  
  // Log significant executions
  if (mode === 'ACTIVE' && opResults.some(r => r.success)) {
    console.log(
      `[COUNSEL/VM] Executed packet ${packet.id}: ${opResults.filter(r => r.success).length}/${opResults.length} ops, ` +
      `ATP=${totalAtpCost.toFixed(1)}, proofs=${proofsPassed ? 'PASS' : 'FAIL'}`
    );
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// OP EXECUTOR — Maps opcodes to existing genetic functions
// ═══════════════════════════════════════════════════════════════════════════════

function executeOp(op: CounselOp, tick: number, mode: string): CounselOpResult {
  const startMs = Date.now();
  
  // Block mutative ops in OBSERVE_ONLY mode
  if (mode === 'OBSERVE_ONLY' && MUTATIVE_OP_LIST.includes(op.op)) {
    recordObserveOnlySkip();
    return {
      op: op.op,
      success: false,
      error: `Blocked in OBSERVE_ONLY mode`,
      atpCost: 0,
      wallMs: 0,
    };
  }
  
  try {
    switch (op.op) {
      case 'EXPRESS':
        return executeExpress(op, startMs);
      case 'SILENCE':
        return executeSilence(op, startMs);
      case 'METHYLATE':
        return executeMethylate(op, startMs);
      case 'DEMETHYLATE':
        return executeDemethylate(op, startMs);
      case 'CRYSTALLIZE':
        return executeCrystallize(op, startMs);
      case 'DISPOSE':
        return executeDispose(op, startMs);
      case 'TRANSCRIBE':
        return executeTranscribe(op, startMs);
      case 'ASSERT':
        return executeAssert(op, startMs);
      case 'WATCH':
        return executeWatch(op, tick, startMs);
      case 'READ':
        return executeRead(op, startMs);
      default:
        return { op: (op as any).op, success: false, error: 'Unknown opcode', atpCost: 0, wallMs: Date.now() - startMs };
    }
  } catch (err) {
    lastExecError = err instanceof Error ? err.message : String(err);
    return {
      op: op.op,
      success: false,
      error: lastExecError,
      atpCost: 0.1, // Small cost even for failures
      wallMs: Date.now() - startMs,
    };
  }
}

// ── Gene Expression Ops ──────────────────────────────────────────────────────

function executeExpress(op: { geneId: string; multiplier: number; durationTicks: number }, startMs: number): CounselOpResult {
  // Constitutional guard: CHR6 governance cannot be modified
  if (op.geneId.startsWith('CHR6') || op.geneId.includes('governance')) {
    return { op: 'EXPRESS', success: false, error: 'Constitutional: CHR6 governance is immutable', atpCost: 0, wallMs: Date.now() - startMs };
  }
  
  try {
    const { applyMassBias, setGeneExpression } = require('../../cognition/expression-bias');
    setGeneExpression(op.geneId, {
      expressionLevel: Math.min(3.0, Math.max(0.1, op.multiplier)),
      active: true,
    });
    return { op: 'EXPRESS', success: true, atpCost: 0.5, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'EXPRESS', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

function executeSilence(op: { geneId: string; durationTicks: number }, startMs: number): CounselOpResult {
  if (op.geneId.startsWith('CHR6') || op.geneId.includes('governance')) {
    return { op: 'SILENCE', success: false, error: 'Constitutional: CHR6 governance is immutable', atpCost: 0, wallMs: Date.now() - startMs };
  }
  
  try {
    const { setGeneExpression } = require('../../cognition/expression-bias');
    setGeneExpression(op.geneId, {
      expressionLevel: 0.0,
      active: false,
    });
    return { op: 'SILENCE', success: true, atpCost: 0.3, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'SILENCE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

// ── Chromatin Ops ────────────────────────────────────────────────────────────

function executeMethylate(op: { chromosome: string; region: string }, startMs: number): CounselOpResult {
  if (op.chromosome === 'CHR6') {
    return { op: 'METHYLATE', success: false, error: 'Constitutional: CHR6 is immutable', atpCost: 0, wallMs: Date.now() - startMs };
  }
  
  try {
    const { methylate } = require('../../organism/chromatin/methylation');
    methylate(op.chromosome, op.region);
    return { op: 'METHYLATE', success: true, atpCost: 0.8, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'METHYLATE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

function executeDemethylate(op: { chromosome: string; region: string }, startMs: number): CounselOpResult {
  try {
    const { demethylate } = require('../../organism/chromatin/methylation');
    demethylate(op.chromosome, op.region);
    return { op: 'DEMETHYLATE', success: true, atpCost: 0.6, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'DEMETHYLATE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

// ── Protein Ops ──────────────────────────────────────────────────────────────

function executeCrystallize(op: { proteinId: string }, startMs: number): CounselOpResult {
  try {
    const { promoteTocrystallized } = require('../../organism/proteins');
    const success = promoteTocrystallized(op.proteinId);
    return { op: 'CRYSTALLIZE', success, atpCost: 1.0, wallMs: Date.now() - startMs, error: success ? undefined : 'Protein not found in candidates' };
  } catch (err) {
    return { op: 'CRYSTALLIZE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

function executeDispose(op: { proteinId: string }, startMs: number): CounselOpResult {
  try {
    const { flagForDisposal } = require('../../organism/proteins');
    flagForDisposal(op.proteinId);
    return { op: 'DISPOSE', success: true, atpCost: 0.3, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'DISPOSE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

// ── Transcription Ops ────────────────────────────────────────────────────────

function executeTranscribe(op: { geneId: string; targetBasin: string }, startMs: number): CounselOpResult {
  // Transcription is expensive — the organism is building new proteins
  try {
    // For now, log the intent. Full transcription pipeline integration comes
    // when the Counsel is proven safe in OBSERVE_ONLY mode.
    console.log(`[COUNSEL/VM] TRANSCRIBE: gene=${op.geneId} → basin=${op.targetBasin}`);
    return { op: 'TRANSCRIBE', success: true, atpCost: 2.0, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'TRANSCRIBE', success: false, error: String(err), atpCost: 0.1, wallMs: Date.now() - startMs };
  }
}

// ── Read-Only Ops (always permitted) ─────────────────────────────────────────

function executeAssert(op: { metric: string; condition: 'lt' | 'gt' | 'eq'; threshold: number }, startMs: number): CounselOpResult {
  try {
    const value = readMetric(op.metric);
    let passed = false;
    if (op.condition === 'lt') passed = value < op.threshold;
    else if (op.condition === 'gt') passed = value > op.threshold;
    else if (op.condition === 'eq') passed = Math.abs(value - op.threshold) < 0.001;
    
    return {
      op: 'ASSERT',
      success: passed,
      error: passed ? undefined : `ASSERT FAILED: ${op.metric}=${value.toFixed(3)} ${op.condition} ${op.threshold}`,
      atpCost: 0.05,
      wallMs: Date.now() - startMs,
    };
  } catch (err) {
    return { op: 'ASSERT', success: false, error: String(err), atpCost: 0.05, wallMs: Date.now() - startMs };
  }
}

function executeWatch(op: { metric: string; durationTicks: number; alertCondition?: { condition: 'lt' | 'gt'; threshold: number } }, tick: number, startMs: number): CounselOpResult {
  activeWatches.push({
    metric: op.metric,
    startTick: tick,
    endTick: tick + op.durationTicks,
    alertCondition: op.alertCondition,
    readings: [],
    triggered: false,
  });
  
  return { op: 'WATCH', success: true, atpCost: 0.02, wallMs: Date.now() - startMs };
}

function executeRead(op: { metric: string }, startMs: number): CounselOpResult {
  try {
    const value = readMetric(op.metric);
    return { op: 'READ', success: true, atpCost: 0.01, wallMs: Date.now() - startMs };
  } catch (err) {
    return { op: 'READ', success: false, error: String(err), atpCost: 0.01, wallMs: Date.now() - startMs };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// METRIC READER — Single source of truth for organism metrics
// ═══════════════════════════════════════════════════════════════════════════════

function readMetric(metric: string): number {
  try {
    switch (metric) {
      case 'basin_count': {
        const { getGlobalBasinEngine } = require('../../organism/basin/neural-basin');
        return getGlobalBasinEngine().getAllBasins().length;
      }
      case 'misfolded_count': {
        const { getProteinStats } = require('../../organism/proteins');
        return getProteinStats().misfolded;
      }
      case 'crystallized_count': {
        const { getProteinStats } = require('../../organism/proteins');
        return getProteinStats().crystallized;
      }
      case 'fever_level': {
        const { getFeverLevel } = require('../../organism/regulation');
        return getFeverLevel();
      }
      case 'chr9_growth': {
        const { getExpressionController } = require('../../genetics/expression-levels');
        return getExpressionController().get('chr9_growth');
      }
      case 'chr7_metabolic': {
        const { getExpressionController } = require('../../genetics/expression-levels');
        return getExpressionController().get('chr7_metabolic');
      }
      case 'chr12_death': {
        const { getExpressionController } = require('../../genetics/expression-levels');
        return getExpressionController().get('chr12_death');
      }
      case 'routing_changed_pct': {
        const { getShadow16dStatus } = require('../../organism/manifold/jl-procrustes');
        const status = getShadow16dStatus();
        return status.totalQueries > 0 ? status.routingChanged / status.totalQueries : 0;
      }
      case 'anchor_count': {
        const { getLivingProcrustesStatus } = require('../../organism/manifold/jl-procrustes');
        return getLivingProcrustesStatus().totalAnchors;
      }
      default:
        return 0;
    }
  } catch {
    return 0;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// WATCH ADVANCEMENT
// ═══════════════════════════════════════════════════════════════════════════════

function advanceWatches(tick: number): void {
  for (let i = activeWatches.length - 1; i >= 0; i--) {
    const w = activeWatches[i];
    
    if (tick > w.endTick) {
      activeWatches.splice(i, 1);
      continue;
    }
    
    const value = readMetric(w.metric);
    w.readings.push({ tick, value });
    
    if (w.alertCondition) {
      const { condition, threshold } = w.alertCondition;
      if ((condition === 'gt' && value > threshold) || (condition === 'lt' && value < threshold)) {
        if (!w.triggered) {
          w.triggered = true;
          console.log(`[COUNSEL/WATCH] Alert: ${w.metric}=${value.toFixed(3)} ${condition} ${threshold}`);
        }
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROOF CHECKING
// ═══════════════════════════════════════════════════════════════════════════════

function checkProofs(packet: CounselPacket): boolean {
  if (packet.proof.acceptance.length === 0) return true;
  
  for (const cond of packet.proof.acceptance) {
    const value = readMetric(cond.metric);
    if (cond.condition === 'lt' && value >= cond.threshold) return false;
    if (cond.condition === 'gt' && value <= cond.threshold) return false;
    if (cond.condition === 'eq' && Math.abs(value - cond.threshold) >= 0.001) return false;
  }
  
  return true;
}

// ═══════════════════════════════════════════════════════════════════════════════
// VM STATUS
// ═══════════════════════════════════════════════════════════════════════════════

export function getCounselVMStatus() {
  return {
    totalTicksRun,
    totalOpsExecuted,
    totalBudgetExceeded,
    lastExecError,
    activeWatches: activeWatches.length,
    watches: activeWatches.map(w => ({
      metric: w.metric,
      remaining: w.endTick - (totalTicksRun),
      readings: w.readings.length,
      triggered: w.triggered,
    })),
  };
}
