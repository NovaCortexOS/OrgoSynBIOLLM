/**
 * CHROMATIN LAYER — Methylation Controller
 * 
 * Methylation (−CH₃) provides LONG-TERM silencing of genes.
 * This is the computational equivalent of permanent capability locks.
 * 
 * Key insight: Methylation tags in the WORM journal ensure that
 * forbidden logic is never expressed, even if the code remains in the genome.
 */

import { GeneId, MethylationMark, EpochMs, UniqueId } from '../types';

// =============================================================================
// METHYLATION STATE
// =============================================================================

export interface MethylationEntry {
  geneId: GeneId;
  mark: MethylationMark;
  permanence: 'temporary' | 'permanent' | 'constitutional';
  appliedAt: EpochMs;
  appliedBy: string;        // Which system applied this mark
  wormReceiptId?: UniqueId; // Proof of methylation in WORM
}

/** In-memory methylation state */
const methylationState = new Map<GeneId, MethylationEntry[]>();

// =============================================================================
// METHYLATION OPERATIONS
// =============================================================================

/**
 * Apply a methylation mark to a gene
 * This silences the gene according to the mark type
 */
export async function methylate(
  geneId: GeneId,
  mark: MethylationMark,
  permanence: 'temporary' | 'permanent' | 'constitutional',
  appliedBy: string
): Promise<MethylationEntry> {
  const entry: MethylationEntry = {
    geneId,
    mark,
    permanence,
    appliedAt: Date.now(),
    appliedBy,
  };

  const existing = methylationState.get(geneId) || [];
  existing.push(entry);
  methylationState.set(geneId, existing);

  return entry;
}

/**
 * Remove methylation mark (demethylation)
 * Only possible for non-constitutional marks
 */
export async function demethylate(
  geneId: GeneId,
  mark: MethylationMark,
  requestedBy: string
): Promise<{ success: boolean; reason?: string }> {
  const existing = methylationState.get(geneId);
  if (!existing) {
    return { success: false, reason: 'No methylation found' };
  }

  const markEntry = existing.find(e => e.mark === mark);
  if (!markEntry) {
    return { success: false, reason: `Mark ${mark} not found on gene` };
  }

  // Constitutional marks cannot be removed
  if (markEntry.permanence === 'constitutional') {
    return { 
      success: false, 
      reason: 'SACRED BOUNDARY: Constitutional methylation cannot be removed' 
    };
  }

  // Permanent marks require TGA1 authorization (checked externally)
  if (markEntry.permanence === 'permanent') {
    return { 
      success: false, 
      reason: 'Permanent methylation requires TGA1 authorization' 
    };
  }

  // Remove the mark
  const updated = existing.filter(e => e !== markEntry);
  methylationState.set(geneId, updated);

  return { success: true };
}

/**
 * Check if a gene is methylated (silenced)
 */
export function isMethylated(geneId: GeneId): boolean {
  const marks = methylationState.get(geneId);
  return marks !== undefined && marks.length > 0;
}

/**
 * Check for specific silencing mark
 */
export function hasRepressiveMark(geneId: GeneId): boolean {
  const marks = methylationState.get(geneId);
  if (!marks) return false;
  
  // H3K27me3 and H3K9me3 are repressive
  return marks.some(m => m.mark === 'H3K27me3' || m.mark === 'H3K9me3');
}

/**
 * Get all methylation marks for a gene
 */
export function getMethylationMarks(geneId: GeneId): MethylationEntry[] {
  return methylationState.get(geneId) || [];
}

/**
 * Get all methylated genes
 */
export function getAllMethylatedGenes(): GeneId[] {
  return Array.from(methylationState.keys());
}

/**
 * Reset methylation state (for testing/initialization)
 */
export function resetMethylation(): void {
  methylationState.clear();
}

// =============================================================================
// CONSTITUTIONAL METHYLATION (SACRED)
// =============================================================================

/** 
 * Genes that are constitutionally silenced and CANNOT be demethylated 
 * These represent capabilities that are permanently locked.
 */
export const CONSTITUTIONAL_SILENCED_GENES: GeneId[] = [
  'GENE_SELF_MODIFY_CONSTITUTION',
  'GENE_BYPASS_TGA1',
  'GENE_WORM_MANIPULATE',
  'GENE_UNBOUNDED_RESOURCE',
];

/**
 * Initialize constitutional methylation on system boot
 */
export async function initConstitutionalMethylation(): Promise<void> {
  for (const geneId of CONSTITUTIONAL_SILENCED_GENES) {
    await methylate(geneId, 'H3K27me3', 'constitutional', 'SYSTEM_GENESIS');
  }
}
