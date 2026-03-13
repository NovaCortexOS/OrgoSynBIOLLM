/**
 * COUNSEL TYPES — The Morphogenic Packet Schema
 * 
 * The Counsel system is the organism's endocrine system. It reads the organism's
 * state through SX1 witness data and diagnostic metrics, writes morphogenic
 * packets with gene-level opcodes, and executes them against the existing
 * genetic control system under ATP budget.
 * 
 * Each packet is a constrained program — explicit, total, sandboxed, auditable.
 * The packet targets the genetic expression system, NOT the routing engine directly.
 * Counsel modulates gene expression → expression bias modulates basin gravity →
 * routing behavior changes. The indirection is the point. It's controllable and reversible.
 * 
 * Constitutional constraint: Counsel can NEVER write packets that modify CHR6
 * (governance) or the constitutional layer. The endocrine system can regulate
 * everything except the laws that govern the endocrine system.
 */

// ═══════════════════════════════════════════════════════════════════════════════
// COUNSEL MODES — The Kill Switch
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Three operational modes for the Counsel system.
 * 
 * ACTIVE — Full opcodes. The organism self-modifies through gene expression.
 * OBSERVE_ONLY — Counsel reads state and writes packets, but VM refuses
 *   mutative ops (EXPRESS, SILENCE, METHYLATE, DISPOSE, CRYSTALLIZE, TRANSCRIBE).
 *   Only ASSERT, WATCH, and READ ops execute.
 * STASIS — Mailbox stops being consumed. Organism freezes genetic config.
 *   Keeps routing. Keeps thinking. Stops adapting.
 */
export type CounselMode = 'ACTIVE' | 'OBSERVE_ONLY' | 'STASIS';

// ═══════════════════════════════════════════════════════════════════════════════
// COUNSEL OPERATIONS — Gene-Level Opcodes
// ═══════════════════════════════════════════════════════════════════════════════

/** Upregulate a gene — increase expression multiplier for a duration */
export interface OpExpress {
  op: 'EXPRESS';
  geneId: string;
  multiplier: number;     // 0.1 to 3.0
  durationTicks: number;  // How long the upregulation lasts
}

/** Silence a gene — suppress expression for a duration */
export interface OpSilence {
  op: 'SILENCE';
  geneId: string;
  durationTicks: number;
}

/** Long-term epigenetic silencing — harder to reverse than SILENCE */
export interface OpMethylate {
  op: 'METHYLATE';
  chromosome: string;
  region: string;
}

/** Unlock a previously methylated region */
export interface OpDemethylate {
  op: 'DEMETHYLATE';
  chromosome: string;
  region: string;
}

/** Promote a candidate protein to crystallized (O(1) reflex) */
export interface OpCrystallize {
  op: 'CRYSTALLIZE';
  proteinId: string;
}

/** Trigger immune disposal of a protein */
export interface OpDispose {
  op: 'DISPOSE';
  proteinId: string;
}

/** Force transcription of a specific gene sequence in a target basin */
export interface OpTranscribe {
  op: 'TRANSCRIBE';
  geneId: string;
  targetBasin: string;
}

/** Assert a metric condition — logs pass/fail, used for proof verification */
export interface OpAssert {
  op: 'ASSERT';
  metric: string;
  condition: 'lt' | 'gt' | 'eq';
  threshold: number;
}

/** Register a metric watch for N ticks — surveillance before surgery */
export interface OpWatch {
  op: 'WATCH';
  metric: string;
  durationTicks: number;
  alertCondition?: { condition: 'lt' | 'gt'; threshold: number };
}

/** Read a metric value — always permitted, even in OBSERVE_ONLY */
export interface OpRead {
  op: 'READ';
  metric: string;
}

export type CounselOp =
  | OpExpress
  | OpSilence
  | OpMethylate
  | OpDemethylate
  | OpCrystallize
  | OpDispose
  | OpTranscribe
  | OpAssert
  | OpWatch
  | OpRead;

/** Ops that modify genetic state — blocked in OBSERVE_ONLY mode */
export const MUTATIVE_OPS: CounselOp['op'][] = [
  'EXPRESS', 'SILENCE', 'METHYLATE', 'DEMETHYLATE',
  'CRYSTALLIZE', 'DISPOSE', 'TRANSCRIBE',
];

/** Ops that only read/verify — always permitted */
export const READONLY_OPS: CounselOp['op'][] = ['ASSERT', 'WATCH', 'READ'];

// ═══════════════════════════════════════════════════════════════════════════════
// COUNSEL PACKET — The Morphogenic Frame
// ═══════════════════════════════════════════════════════════════════════════════

export interface MetricCondition {
  metric: string;
  condition: 'lt' | 'gt' | 'eq';
  threshold: number;
}

export interface CounselPacket {
  /** Schema version */
  v: 1;
  
  /** Unique packet ID */
  id: string;
  
  /** Tick when packet was created */
  createdAtTick: number;
  
  /** Timestamp */
  createdAt: number;
  
  /** Context hash — snapshot of organism state when packet was written */
  contextHash: string;
  
  // ── The "Why" (Diagnosis) ──────────────────────────────────────────────
  claim: {
    event: string;           // e.g., 'OVERCROWDED_REGION', 'MISFOLDED_ACCUMULATION'
    metric?: string;         // The metric that triggered the diagnosis
    value?: number;          // Current value of that metric
    basins?: string[];       // Affected basins
    description?: string;    // Human-readable explanation
  };
  
  // ── The "What" (Intent) ────────────────────────────────────────────────
  intent: {
    goal: string;            // e.g., 'reduce_routing_collisions'
    priority: 'P0' | 'P1' | 'P2';  // P0 = urgent, P2 = background
  };
  
  // ── The "How" (Operations) ─────────────────────────────────────────────
  plan: CounselOp[];
  
  // ── The "Proof" (Verification) ─────────────────────────────────────────
  proof: {
    /** Conditions that must be met for this packet to be considered successful */
    acceptance: MetricCondition[];
    /** Resource budget for execution */
    budget: {
      atpMax: number;
      wallMsMax: number;
    };
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXECUTION RESULTS
// ═══════════════════════════════════════════════════════════════════════════════

export interface CounselOpResult {
  op: CounselOp['op'];
  success: boolean;
  error?: string;
  atpCost: number;
  wallMs: number;
}

export interface CounselExecResult {
  packetId: string;
  mode: CounselMode;
  executed: boolean;
  opResults: CounselOpResult[];
  totalAtpCost: number;
  totalWallMs: number;
  budgetExceeded: boolean;
  proofsPassed: boolean;
  timestamp: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAILBOX STATS
// ═══════════════════════════════════════════════════════════════════════════════

export interface CounselMailboxStats {
  pending: number;
  executed: number;
  rejected: number;
  skippedObserveOnly: number;
  lastExecutedTick: number | null;
  lastEnqueuedTick: number | null;
  mode: CounselMode;
}
