/**
 * TRANSCRIPTION LAYER
 * 
 * Converts DNA (gene sequences) into mRNA transcripts.
 * Includes pre-mRNA processing, splicing, and regulatory RNA.
 */

import { GeneId, Codon, RNAType, EpochMs, UniqueId } from '../types';
import { getIntronsForGene, getExonsForGene } from '../genome/terminators';

// =============================================================================
// mRNA TYPES
// =============================================================================

export interface mRNA {
  transcriptId: UniqueId;
  geneId: GeneId;
  codons: Codon[];
  rnaType: RNAType;
  transcribedAt: EpochMs;
  spliced: boolean;
  utr5Length: number;
  utr3Length: number;
}

export interface PreMRNA {
  geneId: GeneId;
  fullSequence: Codon[];
  intronPositions: Array<{ start: number; end: number }>;
  exonPositions: Array<{ start: number; end: number }>;
}

// =============================================================================
// REGULATORY RNA REGISTRY
// =============================================================================

interface RegulatoryRNA {
  rnaId: UniqueId;
  rnaType: 'siRNA' | 'miRNA';
  targetGenes: GeneId[];
  silencingStrength: number;
  createdAt: EpochMs;
}

const regulatoryRNAs = new Map<UniqueId, RegulatoryRNA>();

// =============================================================================
// TRANSCRIPTION FUNCTIONS
// =============================================================================

/**
 * Transcribe a gene sequence into pre-mRNA
 */
export function transcribe(geneId: GeneId, sequence: Codon[]): PreMRNA | null {
  if (!sequence || sequence.length === 0) {
    return null;
  }

  const introns = getIntronsForGene(geneId);
  const exons = getExonsForGene(geneId);

  return {
    geneId,
    fullSequence: [...sequence],
    intronPositions: introns.map(i => ({ start: i.start, end: i.end })),
    exonPositions: exons.map(e => ({ start: e.start, end: e.end })),
  };
}

/**
 * Splice pre-mRNA to produce mature mRNA
 * Removes introns and joins exons
 */
export function splice(preMRNA: PreMRNA): { success: boolean; mRNA?: mRNA; errors: string[] } {
  const errors: string[] = [];
  
  // If no introns, the full sequence is the mature mRNA
  if (preMRNA.intronPositions.length === 0) {
    return {
      success: true,
      mRNA: {
        transcriptId: `mRNA-${preMRNA.geneId}-${Date.now()}`,
        geneId: preMRNA.geneId,
        codons: [...preMRNA.fullSequence],
        rnaType: 'mRNA',
        transcribedAt: Date.now(),
        spliced: false,
        utr5Length: 0,
        utr3Length: 0,
      },
      errors: [],
    };
  }

  // Create spliced sequence by joining exons
  const splicedCodons: Codon[] = [];
  
  if (preMRNA.exonPositions.length > 0) {
    for (const exon of preMRNA.exonPositions) {
      const exonCodons = preMRNA.fullSequence.slice(exon.start, exon.end + 1);
      splicedCodons.push(...exonCodons);
    }
  } else {
    // No explicit exons - remove introns from sequence
    let currentPos = 0;
    const sortedIntrons = [...preMRNA.intronPositions].sort((a, b) => a.start - b.start);
    
    for (const intron of sortedIntrons) {
      // Add codons before this intron
      if (currentPos < intron.start) {
        splicedCodons.push(...preMRNA.fullSequence.slice(currentPos, intron.start));
      }
      currentPos = intron.end + 1;
    }
    
    // Add remaining codons after last intron
    if (currentPos < preMRNA.fullSequence.length) {
      splicedCodons.push(...preMRNA.fullSequence.slice(currentPos));
    }
  }

  if (splicedCodons.length === 0) {
    errors.push('Splicing resulted in empty transcript');
    return { success: false, errors };
  }

  return {
    success: true,
    mRNA: {
      transcriptId: `mRNA-${preMRNA.geneId}-${Date.now()}`,
      geneId: preMRNA.geneId,
      codons: splicedCodons,
      rnaType: 'mRNA',
      transcribedAt: Date.now(),
      spliced: true,
      utr5Length: 0,
      utr3Length: 0,
    },
    errors: [],
  };
}

/**
 * Validate mRNA structure
 */
export function validateMRNA(mrna: mRNA): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (mrna.codons.length === 0) {
    errors.push('Empty codon sequence');
  }

  // Check for START codon
  if (mrna.codons[0] !== 'ATG') {
    errors.push('Missing START codon (ATG)');
  }

  // Check for STOP codon
  const lastCodon = mrna.codons[mrna.codons.length - 1];
  if (!['TAA', 'TAG', 'TGA'].includes(lastCodon)) {
    errors.push('Missing STOP codon');
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// REGULATORY RNA FUNCTIONS
// =============================================================================

/**
 * Register a regulatory RNA (siRNA or miRNA)
 */
export function registerRegulatoryRNA(
  rnaType: 'siRNA' | 'miRNA',
  targetGenes: GeneId[],
  silencingStrength: number
): UniqueId {
  const rnaId = `${rnaType}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  
  regulatoryRNAs.set(rnaId, {
    rnaId,
    rnaType,
    targetGenes,
    silencingStrength: Math.min(1.0, Math.max(0.0, silencingStrength)),
    createdAt: Date.now(),
  });

  return rnaId;
}

/**
 * Check if a gene is targeted by siRNA
 */
export function isTargetedBySiRNA(geneId: GeneId): boolean {
  for (const rna of regulatoryRNAs.values()) {
    if (rna.rnaType === 'siRNA' && rna.targetGenes.includes(geneId)) {
      return true;
    }
  }
  return false;
}

/**
 * Get modulation factor for a gene (affected by miRNA)
 */
export function getModulationFactor(geneId: GeneId): number {
  let factor = 1.0;
  
  for (const rna of regulatoryRNAs.values()) {
    if (rna.rnaType === 'miRNA' && rna.targetGenes.includes(geneId)) {
      factor *= (1.0 - rna.silencingStrength);
    }
  }
  
  return factor;
}

/**
 * Reset transcription state
 */
export function resetTranscription(): void {
  regulatoryRNAs.clear();
}
