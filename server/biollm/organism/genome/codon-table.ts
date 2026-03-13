/**
 * GENOME LAYER — Codon Table
 * 
 * The complete 64-triplet genetic code mapping to:
 * - 20 cognitive operators (reasoning primitives)
 * - 1 START codon (ATG)
 * - 3 STOP codons (TAA, TAG, TGA)
 * - 5 modifiers (epigenetic inline flags)
 * - 35 redundant codons (degeneracy for error tolerance)
 */

import { Codon, CodonCategory, CodonOutput, CognitiveOperator } from '../types';

export interface CodonEntry {
  codon: Codon;
  output: CodonOutput;
  category: CodonCategory;
  redundantOf?: CognitiveOperator;
  energyCost: number;
  reversible: boolean;
}

export const CODON_TABLE: CodonEntry[] = [
  // START CODON
  { codon: 'ATG', output: 'START', category: 'start', energyCost: 0.1, reversible: false },

  // STOP CODONS
  { codon: 'TAA', output: 'STOP', category: 'stop', energyCost: 0.05, reversible: false },
  { codon: 'TAG', output: 'STOP', category: 'stop', energyCost: 0.05, reversible: false },
  { codon: 'TGA', output: 'STOP', category: 'stop', energyCost: 0.05, reversible: false },

  // CORE COGNITIVE OPERATORS (20)
  { codon: 'AAA', output: 'OP_LINK', category: 'operator', energyCost: 0.15, reversible: true },
  { codon: 'AAG', output: 'OP_MERGE', category: 'operator', energyCost: 0.25, reversible: false },
  { codon: 'AAC', output: 'OP_INVERT', category: 'operator', energyCost: 0.20, reversible: true },
  { codon: 'AAT', output: 'OP_COMPARE', category: 'operator', energyCost: 0.10, reversible: true },
  { codon: 'ACA', output: 'OP_EXTEND', category: 'operator', energyCost: 0.30, reversible: true },
  { codon: 'ACC', output: 'OP_CONDENSE', category: 'operator', energyCost: 0.25, reversible: true },
  { codon: 'ACG', output: 'OP_PROJECT', category: 'operator', energyCost: 0.20, reversible: false },
  { codon: 'ACT', output: 'OP_ROTATE', category: 'operator', energyCost: 0.15, reversible: true },
  { codon: 'AGA', output: 'OP_BRANCH', category: 'operator', energyCost: 0.35, reversible: false },
  { codon: 'AGC', output: 'OP_BIND', category: 'operator', energyCost: 0.15, reversible: true },
  { codon: 'AGG', output: 'OP_MAP', category: 'operator', energyCost: 0.30, reversible: true },
  { codon: 'AGT', output: 'OP_SKIP', category: 'operator', energyCost: 0.05, reversible: true },
  { codon: 'ATA', output: 'OP_QUERY', category: 'operator', energyCost: 0.20, reversible: true },
  { codon: 'ATC', output: 'OP_RETRIEVE', category: 'operator', energyCost: 0.15, reversible: true },
  { codon: 'ATT', output: 'OP_SIMPLIFY', category: 'operator', energyCost: 0.20, reversible: false },
  { codon: 'CAA', output: 'OP_ALIGN', category: 'operator', energyCost: 0.15, reversible: true },
  { codon: 'CAC', output: 'OP_EXTRACT', category: 'operator', energyCost: 0.20, reversible: false },
  { codon: 'CAG', output: 'OP_FOLD', category: 'operator', energyCost: 0.40, reversible: false },
  { codon: 'CAT', output: 'OP_REPAIR', category: 'operator', energyCost: 0.35, reversible: false },
  { codon: 'CTA', output: 'OP_VALIDATE', category: 'operator', energyCost: 0.25, reversible: true },

  // EPIGENETIC MODIFIERS (5)
  { codon: 'CGT', output: 'MOD_ENERGY_LOW', category: 'modifier', energyCost: 0.05, reversible: true },
  { codon: 'CGC', output: 'MOD_ENERGY_HIGH', category: 'modifier', energyCost: 0.10, reversible: true },
  { codon: 'CGA', output: 'MOD_LOCK', category: 'modifier', energyCost: 0.15, reversible: false },
  { codon: 'CGG', output: 'MOD_UNLOCK', category: 'modifier', energyCost: 0.20, reversible: false },
  { codon: 'CTG', output: 'MOD_ROUTE_FORCE', category: 'modifier', energyCost: 0.30, reversible: true },

  // REDUNDANT CODONS (35) — Error tolerance through degeneracy
  { codon: 'GAA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_LINK', energyCost: 0.15, reversible: true },
  { codon: 'GAG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_MERGE', energyCost: 0.25, reversible: false },
  { codon: 'GAC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_INVERT', energyCost: 0.20, reversible: true },
  { codon: 'GAT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_COMPARE', energyCost: 0.10, reversible: true },
  { codon: 'GCA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_EXTEND', energyCost: 0.30, reversible: true },
  { codon: 'GCC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_CONDENSE', energyCost: 0.25, reversible: true },
  { codon: 'GCG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_PROJECT', energyCost: 0.20, reversible: false },
  { codon: 'GCT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_ROTATE', energyCost: 0.15, reversible: true },
  { codon: 'GGA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_BRANCH', energyCost: 0.35, reversible: false },
  { codon: 'GGC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_BIND', energyCost: 0.15, reversible: true },
  { codon: 'GGG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_MAP', energyCost: 0.30, reversible: true },
  { codon: 'GGT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_SKIP', energyCost: 0.05, reversible: true },
  { codon: 'GTA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_QUERY', energyCost: 0.20, reversible: true },
  { codon: 'GTC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_RETRIEVE', energyCost: 0.15, reversible: true },
  { codon: 'GTG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_QUERY', energyCost: 0.20, reversible: true },
  { codon: 'GTT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_SIMPLIFY', energyCost: 0.20, reversible: false },
  { codon: 'TCA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_EXTEND', energyCost: 0.30, reversible: true },
  { codon: 'TCC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_CONDENSE', energyCost: 0.25, reversible: true },
  { codon: 'TCG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_PROJECT', energyCost: 0.20, reversible: false },
  { codon: 'TCT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_ROTATE', energyCost: 0.15, reversible: true },
  { codon: 'TGC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_BIND', energyCost: 0.15, reversible: true },
  { codon: 'TGG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_MAP', energyCost: 0.30, reversible: true },
  { codon: 'TGT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_SKIP', energyCost: 0.05, reversible: true },
  { codon: 'TTA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_QUERY', energyCost: 0.20, reversible: true },
  { codon: 'TTC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_RETRIEVE', energyCost: 0.15, reversible: true },
  { codon: 'TTG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_ALIGN', energyCost: 0.15, reversible: true },
  { codon: 'TTT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_SIMPLIFY', energyCost: 0.20, reversible: false },
  { codon: 'CCA', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_EXTEND', energyCost: 0.30, reversible: true },
  { codon: 'CCC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_CONDENSE', energyCost: 0.25, reversible: true },
  { codon: 'CCG', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_PROJECT', energyCost: 0.20, reversible: false },
  { codon: 'CCT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_ROTATE', energyCost: 0.15, reversible: true },
  { codon: 'CTC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_RETRIEVE', energyCost: 0.15, reversible: true },
  { codon: 'CTT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_SIMPLIFY', energyCost: 0.20, reversible: false },
  { codon: 'TAC', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_EXTRACT', energyCost: 0.20, reversible: false },
  { codon: 'TAT', output: 'REDUNDANT', category: 'redundant', redundantOf: 'OP_REPAIR', energyCost: 0.35, reversible: false },
];

// O(1) lookup map
const CODON_MAP = new Map<Codon, CodonEntry>(
  CODON_TABLE.map(entry => [entry.codon, entry])
);

export function decodeCodon(codon: Codon): CodonEntry | undefined {
  return CODON_MAP.get(codon);
}

export function resolveCodon(codon: Codon): CodonOutput {
  const entry = CODON_MAP.get(codon);
  if (!entry) return 'STOP';
  if (entry.category === 'redundant' && entry.redundantOf) {
    return entry.redundantOf;
  }
  return entry.output;
}

export function isControlCodon(codon: Codon): boolean {
  const entry = CODON_MAP.get(codon);
  return entry?.category === 'start' || entry?.category === 'stop';
}

export function getCodonEnergyCost(codon: Codon): number {
  return CODON_MAP.get(codon)?.energyCost ?? 1.0;
}

export const CODON_STATS = {
  total: 64,
  operators: 20,
  modifiers: 5,
  control: 4,
  redundant: 35,
};
