/**
 * THE GENETIC CODE — The Central Dogma of the Organism
 *
 * DNA → RNA → Protein. State becomes behavior.
 * 64 codons. 20 amino acids. 3 stops. Fixed. Immutable. Universal.
 *
 * The forward table does not learn. Does not evolve. Does not change.
 * Everything else — mutation, selection, adaptation, intelligence —
 * happens on top of this fixed translation layer.
 *
 * Four bases, four states each:
 *   MODE      — How am I thinking?     (DMN / CEN / SALIENCE / VALUATION)
 *   MOTION    — How am I moving?       (APPROACH / RETREAT / ORBIT / STILL)
 *   CERTAINTY — How sure am I?         (CONFIDENT / UNCERTAIN / CONFLICTED / NULL)
 *   AROUSAL   — How activated am I?    (SPIKE / ELEVATED / BASELINE / SUPPRESSED)
 *
 * AROUSAL determines reading frame (epigenetic modulation).
 * The remaining three bases form the codon: 4×4×4 = 64.
 * SUPPRESSED arousal forces STOP3_SLEEP regardless of codon.
 */

// ═══════════════════════════════════════════════════════════════════════════
// TYPES — The four bases
// ═══════════════════════════════════════════════════════════════════════════

export type Mode = 'CEN' | 'DMN' | 'SALIENCE' | 'VALUATION';
export type Motion = 'APPROACH' | 'RETREAT' | 'ORBIT' | 'STILL';
export type Certainty = 'CONFIDENT' | 'UNCERTAIN' | 'CONFLICTED' | 'NULL';
export type Arousal = 'SPIKE' | 'ELEVATED' | 'BASELINE' | 'SUPPRESSED';

export interface TickState {
  mode: Mode;
  motion: Motion;
  certainty: Certainty;
  arousal: Arousal;
  tick: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// AMINO ACIDS — 20 behavioral primitives + 3 stops
// ═══════════════════════════════════════════════════════════════════════════

export type AminoAcid =
  // Structural (hold shape)
  | 'GLY_HOLD'       // maintain current position
  | 'ALA_GROUND'     // return to nearest known basin
  | 'VAL_ANCHOR'     // strengthen current basin attachment
  // Exploratory (create motion)
  | 'LEU_STEP'       // move one unit in current direction
  | 'ILE_LEAP'       // move far in current direction
  | 'PRO_PIVOT'      // change direction, maintain magnitude
  // Connective (build corridors)
  | 'PHE_BRIDGE'     // form corridor between current and target basin
  | 'TRP_BIND'       // strengthen existing corridor
  | 'MET_SEED'       // deposit exemplar at current position
  // Evaluative (judge)
  | 'SER_TASTE'      // sample environment, don't commit
  | 'THR_TEST'       // compare current against null hypothesis
  | 'TYR_WEIGH'      // compute conviction against baseline
  // Expressive (output)
  | 'ASP_SPEAK'      // articulate current state through Broca
  | 'GLU_SIGNAL'     // emit somatic marker for other systems
  | 'ASN_MARK'       // leave trail marker with metadata
  // Protective (govern)
  | 'LYS_GATE'       // apply constitutional check before action
  | 'ARG_BLOCK'      // refuse current trajectory, trigger inaction
  | 'HIS_WARN'       // flag anomaly without blocking
  // Integrative (connect systems)
  | 'CYS_SYNC'       // synchronize bilateral hemispheres
  | 'GLN_REFLECT'    // trigger metacognitive introspection
  // Stop codons
  | 'STOP1_ABSTAIN'  // complete non-action (correct inaction)
  | 'STOP2_CLOSE'    // close position / end sequence
  | 'STOP3_SLEEP';   // enter dormant state, cease processing

// ═══════════════════════════════════════════════════════════════════════════
// THE CODON TABLE — 64 entries. Frozen. Immutable.
// ═══════════════════════════════════════════════════════════════════════════

export const CODON_TABLE: Readonly<Record<string, AminoAcid>> = {
  // ─── CEN (Execution / Analytical Action) ───────────────────────────────
  'CEN:APPROACH:CONFIDENT':   'ILE_LEAP',
  'CEN:APPROACH:UNCERTAIN':   'LEU_STEP',
  'CEN:APPROACH:CONFLICTED':  'SER_TASTE',
  'CEN:APPROACH:NULL':        'THR_TEST',
  'CEN:RETREAT:CONFIDENT':    'ARG_BLOCK',
  'CEN:RETREAT:UNCERTAIN':    'LYS_GATE',
  'CEN:RETREAT:CONFLICTED':   'HIS_WARN',
  'CEN:RETREAT:NULL':         'ALA_GROUND',
  'CEN:ORBIT:CONFIDENT':      'TRP_BIND',
  'CEN:ORBIT:UNCERTAIN':      'TYR_WEIGH',
  'CEN:ORBIT:CONFLICTED':     'GLN_REFLECT',
  'CEN:ORBIT:NULL':           'MET_SEED',
  'CEN:STILL:CONFIDENT':      'VAL_ANCHOR',
  'CEN:STILL:UNCERTAIN':      'GLY_HOLD',
  'CEN:STILL:CONFLICTED':     'CYS_SYNC',
  'CEN:STILL:NULL':           'STOP1_ABSTAIN',

  // ─── DMN (Reflection / Introspection) ──────────────────────────────────
  'DMN:APPROACH:CONFIDENT':   'PHE_BRIDGE',
  'DMN:APPROACH:UNCERTAIN':   'LEU_STEP',
  'DMN:APPROACH:CONFLICTED':  'GLN_REFLECT',
  'DMN:APPROACH:NULL':        'THR_TEST',
  'DMN:RETREAT:CONFIDENT':    'ALA_GROUND',
  'DMN:RETREAT:UNCERTAIN':    'PRO_PIVOT',
  'DMN:RETREAT:CONFLICTED':   'CYS_SYNC',
  'DMN:RETREAT:NULL':         'STOP1_ABSTAIN',
  'DMN:ORBIT:CONFIDENT':      'TRP_BIND',
  'DMN:ORBIT:UNCERTAIN':      'SER_TASTE',
  'DMN:ORBIT:CONFLICTED':     'GLN_REFLECT',
  'DMN:ORBIT:NULL':           'MET_SEED',
  'DMN:STILL:CONFIDENT':      'VAL_ANCHOR',
  'DMN:STILL:UNCERTAIN':      'GLY_HOLD',
  'DMN:STILL:CONFLICTED':     'GLY_HOLD',
  'DMN:STILL:NULL':           'STOP3_SLEEP',

  // ─── SALIENCE (Alert / Attention) ──────────────────────────────────────
  'SALIENCE:APPROACH:CONFIDENT':   'ASP_SPEAK',
  'SALIENCE:APPROACH:UNCERTAIN':   'GLU_SIGNAL',
  'SALIENCE:APPROACH:CONFLICTED':  'HIS_WARN',
  'SALIENCE:APPROACH:NULL':        'ASN_MARK',
  'SALIENCE:RETREAT:CONFIDENT':    'ARG_BLOCK',
  'SALIENCE:RETREAT:UNCERTAIN':    'HIS_WARN',
  'SALIENCE:RETREAT:CONFLICTED':   'GLU_SIGNAL',
  'SALIENCE:RETREAT:NULL':         'ALA_GROUND',
  'SALIENCE:ORBIT:CONFIDENT':      'ASN_MARK',
  'SALIENCE:ORBIT:UNCERTAIN':      'SER_TASTE',
  'SALIENCE:ORBIT:CONFLICTED':     'HIS_WARN',
  'SALIENCE:ORBIT:NULL':           'THR_TEST',
  'SALIENCE:STILL:CONFIDENT':      'ASP_SPEAK',
  'SALIENCE:STILL:UNCERTAIN':      'GLY_HOLD',
  'SALIENCE:STILL:CONFLICTED':     'CYS_SYNC',
  'SALIENCE:STILL:NULL':           'STOP1_ABSTAIN',

  // ─── VALUATION (Judging / Market Mechanics) ────────────────────────────
  'VALUATION:APPROACH:CONFIDENT':   'ILE_LEAP',
  'VALUATION:APPROACH:UNCERTAIN':   'TYR_WEIGH',
  'VALUATION:APPROACH:CONFLICTED':  'SER_TASTE',
  'VALUATION:APPROACH:NULL':        'THR_TEST',
  'VALUATION:RETREAT:CONFIDENT':    'STOP2_CLOSE',
  'VALUATION:RETREAT:UNCERTAIN':    'LYS_GATE',
  'VALUATION:RETREAT:CONFLICTED':   'PRO_PIVOT',
  'VALUATION:RETREAT:NULL':         'ALA_GROUND',
  'VALUATION:ORBIT:CONFIDENT':      'TRP_BIND',
  'VALUATION:ORBIT:UNCERTAIN':      'TYR_WEIGH',
  'VALUATION:ORBIT:CONFLICTED':     'GLN_REFLECT',
  'VALUATION:ORBIT:NULL':           'MET_SEED',
  'VALUATION:STILL:CONFIDENT':      'VAL_ANCHOR',
  'VALUATION:STILL:UNCERTAIN':      'GLY_HOLD',
  'VALUATION:STILL:CONFLICTED':     'LYS_GATE',
  'VALUATION:STILL:NULL':           'STOP1_ABSTAIN',
};

// ═══════════════════════════════════════════════════════════════════════════
// CODON HELPERS
// ═══════════════════════════════════════════════════════════════════════════

export function buildCodon(mode: Mode, motion: Motion, certainty: Certainty): string {
  return `${mode}:${motion}:${certainty}`;
}

export function parseCodon(codon: string): { mode: Mode; motion: Motion; certainty: Certainty } | null {
  const parts = codon.split(':');
  if (parts.length !== 3) return null;
  return {
    mode: parts[0] as Mode,
    motion: parts[1] as Motion,
    certainty: parts[2] as Certainty,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// AMINO ACID METADATA
// ═══════════════════════════════════════════════════════════════════════════

export type AminoFamily = 'STRUCTURAL' | 'EXPLORATORY' | 'CONNECTIVE' | 'EVALUATIVE' | 'EXPRESSIVE' | 'PROTECTIVE' | 'INTEGRATIVE' | 'STOP';

export const AMINO_FAMILIES: Record<AminoAcid, AminoFamily> = {
  GLY_HOLD: 'STRUCTURAL', ALA_GROUND: 'STRUCTURAL', VAL_ANCHOR: 'STRUCTURAL',
  LEU_STEP: 'EXPLORATORY', ILE_LEAP: 'EXPLORATORY', PRO_PIVOT: 'EXPLORATORY',
  PHE_BRIDGE: 'CONNECTIVE', TRP_BIND: 'CONNECTIVE', MET_SEED: 'CONNECTIVE',
  SER_TASTE: 'EVALUATIVE', THR_TEST: 'EVALUATIVE', TYR_WEIGH: 'EVALUATIVE',
  ASP_SPEAK: 'EXPRESSIVE', GLU_SIGNAL: 'EXPRESSIVE', ASN_MARK: 'EXPRESSIVE',
  LYS_GATE: 'PROTECTIVE', ARG_BLOCK: 'PROTECTIVE', HIS_WARN: 'PROTECTIVE',
  CYS_SYNC: 'INTEGRATIVE', GLN_REFLECT: 'INTEGRATIVE',
  STOP1_ABSTAIN: 'STOP', STOP2_CLOSE: 'STOP', STOP3_SLEEP: 'STOP',
};
