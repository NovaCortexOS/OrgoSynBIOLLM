/**
 * GENOME LAYER — Terminators, Introns, and Exons
 * 
 * Terminators: Stop transcription
 * Introns: Non-coding sequences (removed by splicing)
 * Exons: Coding sequences (kept after splicing)
 */

import { GeneId, Codon } from '../types';

// =============================================================================
// TERMINATOR SEQUENCES
// =============================================================================

/** Universal stop codons */
export const TERMINATORS: Codon[] = ['TAA', 'TAG', 'TGA'];

export interface TerminatorSequence {
  geneId: GeneId;
  position: number;       // Index in gene sequence
  terminator: Codon;
  isCanonical: boolean;   // TAA is most common (canonical)
}

export function isTerminator(codon: Codon): boolean {
  return TERMINATORS.includes(codon);
}

// =============================================================================
// INTRON MAP (Non-coding regions to be spliced out)
// =============================================================================

export interface IntronRegion {
  geneId: GeneId;
  start: number;          // Start index in pre-mRNA
  end: number;            // End index (inclusive)
  spliceSignal5: string;  // 5' splice site (GU)
  spliceSignal3: string;  // 3' splice site (AG)
  branchPoint: number;    // Branch point position for lariat formation
}

/** 
 * Introns represent "dead code" or non-functional sequences.
 * The splicing machinery removes them to create mature mRNA.
 */
export const INTRON_MAP: IntronRegion[] = [
  // Example: A gene with introns representing deprecated code paths
  {
    geneId: 'GENE_LOGIC_PROTEIN_FOLD',
    start: 10,
    end: 25,
    spliceSignal5: 'GU',
    spliceSignal3: 'AG',
    branchPoint: 20,
  },
  // Legacy immune response (superseded by CSN-3)
  {
    geneId: 'GENE_IMMUNE_SCAN',
    start: 5,
    end: 12,
    spliceSignal5: 'GU',
    spliceSignal3: 'AG',
    branchPoint: 9,
  },
];

// =============================================================================
// EXON MAP (Coding regions - kept after splicing)
// =============================================================================

export interface ExonRegion {
  geneId: GeneId;
  exonNumber: number;     // Order in the gene (1, 2, 3...)
  start: number;          // Start index in pre-mRNA
  end: number;            // End index (inclusive)
  phase: 0 | 1 | 2;       // Reading frame phase
  isCoding: boolean;      // Does it encode operators?
}

/**
 * Exons are the expressed portions of a gene.
 * Multiple exons are joined after splicing to form mature mRNA.
 */
export const EXON_MAP: ExonRegion[] = [
  // GENE_LOGIC_PROTEIN_FOLD: 3 exons
  { geneId: 'GENE_LOGIC_PROTEIN_FOLD', exonNumber: 1, start: 0, end: 9, phase: 0, isCoding: true },
  { geneId: 'GENE_LOGIC_PROTEIN_FOLD', exonNumber: 2, start: 26, end: 40, phase: 0, isCoding: true },
  { geneId: 'GENE_LOGIC_PROTEIN_FOLD', exonNumber: 3, start: 41, end: 55, phase: 0, isCoding: true },
  
  // GENE_IMMUNE_SCAN: 2 exons
  { geneId: 'GENE_IMMUNE_SCAN', exonNumber: 1, start: 0, end: 4, phase: 0, isCoding: true },
  { geneId: 'GENE_IMMUNE_SCAN', exonNumber: 2, start: 13, end: 30, phase: 0, isCoding: true },
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

export function getIntronsForGene(geneId: GeneId): IntronRegion[] {
  return INTRON_MAP.filter(i => i.geneId === geneId);
}

export function getExonsForGene(geneId: GeneId): ExonRegion[] {
  return EXON_MAP.filter(e => e.geneId === geneId).sort((a, b) => a.exonNumber - b.exonNumber);
}

export function calculateSplicedLength(geneId: GeneId): number {
  const exons = getExonsForGene(geneId);
  return exons.reduce((sum, e) => sum + (e.end - e.start + 1), 0);
}
