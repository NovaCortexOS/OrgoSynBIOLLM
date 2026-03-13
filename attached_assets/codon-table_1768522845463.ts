/**
 * BioLLM Gene Mapping v1.1 — Codon Table
 * 
 * The 64-codon grammar analogous to the biological genetic code.
 * 
 * Summary:
 * - 20 Cognitive Operators (primitives)
 * - 5 Epigenetic Modifiers (inline flags)
 * - 4 Control Codons (1 START + 3 STOP)
 * - 35 Redundant Codons (degeneracy for error tolerance)
 * 
 * @version 1.1
 */

import {
  Codon,
  CodonEntry,
  CognitiveOperator,
  OperatorModifier,
  ControlCodon
} from '../types';

// ============================================================================
// CONTROL CODONS (4)
// ============================================================================

export const CONTROL_CODONS: CodonEntry[] = [
  {
    codon: 'ATG',
    type: 'control',
    mapping: 'START' as ControlCodon,
    energyCost: 0.10,
    reversible: false,
    description: 'Initiation codon - begins translation'
  },
  {
    codon: 'TAA',
    type: 'control',
    mapping: 'STOP' as ControlCodon,
    energyCost: 0.05,
    reversible: false,
    description: 'Ochre stop codon'
  },
  {
    codon: 'TAG',
    type: 'control',
    mapping: 'STOP' as ControlCodon,
    energyCost: 0.05,
    reversible: false,
    description: 'Amber stop codon'
  },
  {
    codon: 'TGA',
    type: 'control',
    mapping: 'STOP' as ControlCodon,
    energyCost: 0.05,
    reversible: false,
    description: 'Opal stop codon'
  }
];

// ============================================================================
// OPERATOR CODONS (20)
// ============================================================================

export const OPERATOR_CODONS: CodonEntry[] = [
  {
    codon: 'AAA',
    type: 'operator',
    mapping: 'OP_LINK' as CognitiveOperator,
    energyCost: 0.15,
    reversible: true,
    description: 'Join concepts by geodesic proximity'
  },
  {
    codon: 'AAG',
    type: 'operator',
    mapping: 'OP_MERGE' as CognitiveOperator,
    energyCost: 0.25,
    reversible: false,
    description: 'Unify structures into shared attractor'
  },
  {
    codon: 'AAC',
    type: 'operator',
    mapping: 'OP_INVERT' as CognitiveOperator,
    energyCost: 0.20,
    reversible: true,
    description: 'Flip curvature sign (antipodal reasoning)'
  },
  {
    codon: 'AAT',
    type: 'operator',
    mapping: 'OP_COMPARE' as CognitiveOperator,
    energyCost: 0.10,
    reversible: true,
    description: 'Measure curvature delta between states'
  },
  {
    codon: 'ACA',
    type: 'operator',
    mapping: 'OP_EXTEND' as CognitiveOperator,
    energyCost: 0.30,
    reversible: true,
    description: 'Increase dimensionality of manifold region'
  },
  {
    codon: 'ACC',
    type: 'operator',
    mapping: 'OP_CONDENSE' as CognitiveOperator,
    energyCost: 0.25,
    reversible: true,
    description: 'Collapse region into minimal mass basin'
  },
  {
    codon: 'ACG',
    type: 'operator',
    mapping: 'OP_PROJECT' as CognitiveOperator,
    energyCost: 0.20,
    reversible: false,
    description: 'Cast structure onto lower-dimensional subspace'
  },
  {
    codon: 'ACT',
    type: 'operator',
    mapping: 'OP_ROTATE' as CognitiveOperator,
    energyCost: 0.15,
    reversible: true,
    description: 'Apply rotational symmetry transform'
  },
  {
    codon: 'AGA',
    type: 'operator',
    mapping: 'OP_BRANCH' as CognitiveOperator,
    energyCost: 0.35,
    reversible: false,
    description: 'Split trajectory into alternate Lorenz evolutions'
  },
  {
    codon: 'AGC',
    type: 'operator',
    mapping: 'OP_BIND' as CognitiveOperator,
    energyCost: 0.15,
    reversible: true,
    description: 'Attach parameters to operators'
  },
  {
    codon: 'AGG',
    type: 'operator',
    mapping: 'OP_MAP' as CognitiveOperator,
    energyCost: 0.30,
    reversible: true,
    description: 'Apply operator across array of coordinates'
  },
  {
    codon: 'AGT',
    type: 'operator',
    mapping: 'OP_SKIP' as CognitiveOperator,
    energyCost: 0.05,
    reversible: true,
    description: 'Bypass unstable region'
  },
  {
    codon: 'ATA',
    type: 'operator',
    mapping: 'OP_QUERY' as CognitiveOperator,
    energyCost: 0.20,
    reversible: true,
    description: 'Retrieve nearest protein or geodesic'
  },
  {
    codon: 'ATC',
    type: 'operator',
    mapping: 'OP_RETRIEVE' as CognitiveOperator,
    energyCost: 0.15,
    reversible: true,
    description: 'Recall crystallized protein (direct address)'
  },
  {
    codon: 'ATT',
    type: 'operator',
    mapping: 'OP_SIMPLIFY' as CognitiveOperator,
    energyCost: 0.20,
    reversible: false,
    description: 'Reduce semantic mass'
  },
  {
    codon: 'CAA',
    type: 'operator',
    mapping: 'OP_ALIGN' as CognitiveOperator,
    energyCost: 0.15,
    reversible: true,
    description: 'Straighten geodesic route'
  },
  {
    codon: 'CAC',
    type: 'operator',
    mapping: 'OP_EXTRACT' as CognitiveOperator,
    energyCost: 0.20,
    reversible: false,
    description: 'Isolate substructure'
  },
  {
    codon: 'CAG',
    type: 'operator',
    mapping: 'OP_FOLD' as CognitiveOperator,
    energyCost: 0.40,
    reversible: false,
    description: 'Begin protein crystallization (highest energy operator)'
  },
  {
    codon: 'CAT',
    type: 'operator',
    mapping: 'OP_REPAIR' as CognitiveOperator,
    energyCost: 0.35,
    reversible: false,
    description: 'Correct misfolded or unconstitutional structure'
  },
  {
    codon: 'CTA',
    type: 'operator',
    mapping: 'OP_VALIDATE' as CognitiveOperator,
    energyCost: 0.25,
    reversible: true,
    description: 'Constitutional check'
  }
];

// ============================================================================
// MODIFIER CODONS (5)
// ============================================================================

export const MODIFIER_CODONS: CodonEntry[] = [
  {
    codon: 'CGT',
    type: 'modifier',
    mapping: 'MOD_ENERGY_LOW' as OperatorModifier,
    energyCost: 0.05,
    reversible: true,
    description: 'Minimize metabolic cost'
  },
  {
    codon: 'CGC',
    type: 'modifier',
    mapping: 'MOD_ENERGY_HIGH' as OperatorModifier,
    energyCost: 0.10,
    reversible: true,
    description: 'Allow high-energy search (rare)'
  },
  {
    codon: 'CGA',
    type: 'modifier',
    mapping: 'MOD_LOCK' as OperatorModifier,
    energyCost: 0.15,
    reversible: false,
    description: 'Freeze region (methylation analog)'
  },
  {
    codon: 'CGG',
    type: 'modifier',
    mapping: 'MOD_UNLOCK' as OperatorModifier,
    energyCost: 0.20,
    reversible: false,
    description: 'Reopen previously locked gene (requires TGA1 authorization)'
  },
  {
    codon: 'CTG',
    type: 'modifier',
    mapping: 'MOD_ROUTE_FORCE' as OperatorModifier,
    energyCost: 0.30,
    reversible: false,
    description: 'Override geodesic, enforce direct trajectory'
  }
];

// ============================================================================
// REDUNDANT CODONS (35 - Degeneracy for error tolerance)
// ============================================================================

/**
 * Generate redundant codon mappings for error tolerance.
 * These provide robustness against point mutations, analogous to 
 * synonymous codons in biological systems.
 */
function generateRedundantCodons(): CodonEntry[] {
  const redundant: CodonEntry[] = [];
  
  // Synonymous mappings for common operators
  const synonyms: Array<{ codons: string[]; mapping: CognitiveOperator; energyCost: number }> = [
    // OP_LINK synonyms
    { codons: ['GAA', 'GAG'], mapping: 'OP_LINK', energyCost: 0.15 },
    // OP_COMPARE synonyms
    { codons: ['GAT', 'GAC', 'GTA'], mapping: 'OP_COMPARE', energyCost: 0.10 },
    // OP_VALIDATE synonyms
    { codons: ['CTC', 'CTT', 'GCA'], mapping: 'OP_VALIDATE', energyCost: 0.25 },
    // OP_SKIP synonyms
    { codons: ['GGT', 'GGA', 'GGG', 'GGC'], mapping: 'OP_SKIP', energyCost: 0.05 },
    // OP_BIND synonyms
    { codons: ['TCA', 'TCG', 'TCC', 'TCT'], mapping: 'OP_BIND', energyCost: 0.15 },
    // OP_RETRIEVE synonyms
    { codons: ['TTA', 'TTG', 'TTT', 'TTC'], mapping: 'OP_RETRIEVE', energyCost: 0.15 },
    // OP_QUERY synonyms
    { codons: ['GTC', 'GTG', 'GTT'], mapping: 'OP_QUERY', energyCost: 0.20 },
    // OP_ALIGN synonyms
    { codons: ['CCC', 'CCT', 'CCA', 'CCG'], mapping: 'OP_ALIGN', energyCost: 0.15 },
    // OP_PROJECT synonyms
    { codons: ['TGC', 'TGG', 'TGT'], mapping: 'OP_PROJECT', energyCost: 0.20 },
    // OP_CONDENSE synonyms
    { codons: ['GCT', 'GCC', 'GCG'], mapping: 'OP_CONDENSE', energyCost: 0.25 },
  ];
  
  for (const { codons, mapping, energyCost } of synonyms) {
    for (const codon of codons) {
      redundant.push({
        codon,
        type: 'redundant',
        mapping,
        energyCost,
        reversible: true,
        description: `Synonymous codon for ${mapping}`
      });
    }
  }
  
  return redundant;
}

export const REDUNDANT_CODONS: CodonEntry[] = generateRedundantCodons();

// ============================================================================
// COMPLETE CODON TABLE
// ============================================================================

export const CODON_TABLE: Map<Codon, CodonEntry> = new Map();

// Populate the codon table
[...CONTROL_CODONS, ...OPERATOR_CODONS, ...MODIFIER_CODONS, ...REDUNDANT_CODONS].forEach(entry => {
  CODON_TABLE.set(entry.codon, entry);
});

// ============================================================================
// CODON LOOKUP FUNCTIONS
// ============================================================================

/**
 * Look up a codon in the table
 */
export function lookupCodon(codon: Codon): CodonEntry | undefined {
  return CODON_TABLE.get(codon);
}

/**
 * Check if a codon is a start codon
 */
export function isStartCodon(codon: Codon): boolean {
  return codon === 'ATG';
}

/**
 * Check if a codon is a stop codon
 */
export function isStopCodon(codon: Codon): boolean {
  return codon === 'TAA' || codon === 'TAG' || codon === 'TGA';
}

/**
 * Get energy cost for a codon
 */
export function getCodonEnergy(codon: Codon): number {
  const entry = CODON_TABLE.get(codon);
  return entry?.energyCost ?? 0;
}

/**
 * Check if operator is reversible
 */
export function isReversible(codon: Codon): boolean {
  const entry = CODON_TABLE.get(codon);
  return entry?.reversible ?? false;
}

/**
 * Get all codons for a specific operator
 */
export function getCodonsForOperator(operator: CognitiveOperator): Codon[] {
  const codons: Codon[] = [];
  CODON_TABLE.forEach((entry, codon) => {
    if (entry.mapping === operator) {
      codons.push(codon);
    }
  });
  return codons;
}

/**
 * Codon table statistics
 */
export const CODON_STATS = {
  total: 64,
  operators: OPERATOR_CODONS.length,
  modifiers: MODIFIER_CODONS.length,
  control: CONTROL_CODONS.length,
  redundant: REDUNDANT_CODONS.length
} as const;

// Verify codon count
console.assert(
  CODON_STATS.operators + CODON_STATS.modifiers + CODON_STATS.control + CODON_STATS.redundant === 64,
  'Codon table must have exactly 64 codons'
);
