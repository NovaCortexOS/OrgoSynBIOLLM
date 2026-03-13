/**
 * GENOME LAYER — Promoter Regions
 * 
 * Promoters are DNA sequences that mark transcription start sites.
 * They determine WHEN and HOW genes are expressed.
 * 
 * Computational equivalent: Function entry points, trigger conditions
 */

import { GeneId, Codon, EpochMs } from '../types';

export interface Promoter {
  geneId: GeneId;
  pattern: Codon[];              // Recognition sequence (e.g., TATA box → ATG)
  activationEnergy: number;      // Metabolic cost threshold to activate (0.0 - 1.0)
  requiredMarks: string[];       // Epigenetic marks required for activation
  forbiddenMarks: string[];      // Marks that prevent activation
  tissuSpecific: boolean;        // Only active in certain subsystems
  targetSubsystems?: string[];   // Which subsystems can activate
}

// =============================================================================
// CORE PROMOTERS
// =============================================================================

export const PROMOTERS: Promoter[] = [
  // Housekeeping genes - always active
  {
    geneId: 'GENE_INTEGRITY_CHECK',
    pattern: ['ATG'],
    activationEnergy: 0.05,
    requiredMarks: [],
    forbiddenMarks: ['H3K27me3'],
    tissuSpecific: false,
  },
  {
    geneId: 'GENE_ATP_METABOLISM',
    pattern: ['ATG'],
    activationEnergy: 0.02,
    requiredMarks: [],
    forbiddenMarks: [],
    tissuSpecific: false,
  },

  // Cognitive operators - require specific conditions
  {
    geneId: 'GENE_LOGIC_PROTEIN_FOLD',
    pattern: ['ATG', 'CAG'], // START → OP_FOLD
    activationEnergy: 0.30,
    requiredMarks: ['H3K4ac', 'H3K4me3'],
    forbiddenMarks: ['H3K9me3'],
    tissuSpecific: true,
    targetSubsystems: ['COGNITION', 'MEMORY'],
  },
  {
    geneId: 'GENE_MEMORY_RETRIEVE',
    pattern: ['ATG', 'ATC'], // START → OP_RETRIEVE
    activationEnergy: 0.15,
    requiredMarks: ['H3K4ac'],
    forbiddenMarks: [],
    tissuSpecific: true,
    targetSubsystems: ['MEMORY', 'COGNITION'],
  },

  // Immune response genes - activated by stress
  {
    geneId: 'GENE_IMMUNE_SCAN',
    pattern: ['ATG', 'CTA'], // START → OP_VALIDATE
    activationEnergy: 0.20,
    requiredMarks: ['H3S10ph'], // Phosphorylation = rapid response
    forbiddenMarks: [],
    tissuSpecific: true,
    targetSubsystems: ['IMMUNE', 'SECURITY'],
  },
  {
    geneId: 'GENE_REPAIR_PATHWAY',
    pattern: ['ATG', 'CAT'], // START → OP_REPAIR
    activationEnergy: 0.35,
    requiredMarks: ['H2AXph'], // DNA damage response mark
    forbiddenMarks: [],
    tissuSpecific: false,
  },

  // Constitutional genes - heavily protected
  {
    geneId: 'GENE_SACRED_BOUNDARY',
    pattern: ['ATG', 'CGA'], // START → MOD_LOCK
    activationEnergy: 0.50,
    requiredMarks: ['H3K27me3'], // Paradox: requires silencing mark to activate protection
    forbiddenMarks: ['H3K27ac'],
    tissuSpecific: true,
    targetSubsystems: ['GOVERNANCE'],
  },
];

// =============================================================================
// PROMOTER FUNCTIONS
// =============================================================================

const PROMOTER_MAP = new Map<GeneId, Promoter>(
  PROMOTERS.map(p => [p.geneId, p])
);

export function getPromoter(geneId: GeneId): Promoter | undefined {
  return PROMOTER_MAP.get(geneId);
}

export function canActivate(
  geneId: GeneId, 
  availableEnergy: number, 
  currentMarks: string[],
  subsystem?: string
): { canActivate: boolean; reason?: string } {
  const promoter = PROMOTER_MAP.get(geneId);
  if (!promoter) {
    return { canActivate: false, reason: 'Gene not found' };
  }

  // Check energy threshold
  if (availableEnergy < promoter.activationEnergy) {
    return { canActivate: false, reason: `Insufficient energy: ${availableEnergy} < ${promoter.activationEnergy}` };
  }

  // Check required marks
  for (const mark of promoter.requiredMarks) {
    if (!currentMarks.includes(mark)) {
      return { canActivate: false, reason: `Missing required mark: ${mark}` };
    }
  }

  // Check forbidden marks
  for (const mark of promoter.forbiddenMarks) {
    if (currentMarks.includes(mark)) {
      return { canActivate: false, reason: `Forbidden mark present: ${mark}` };
    }
  }

  // Check tissue specificity
  if (promoter.tissuSpecific && subsystem) {
    if (promoter.targetSubsystems && !promoter.targetSubsystems.includes(subsystem)) {
      return { canActivate: false, reason: `Gene not expressed in subsystem: ${subsystem}` };
    }
  }

  return { canActivate: true };
}

export interface PromoterActivation {
  geneId: GeneId;
  activatedAt: EpochMs;
  subsystem: string;
  energyConsumed: number;
}
