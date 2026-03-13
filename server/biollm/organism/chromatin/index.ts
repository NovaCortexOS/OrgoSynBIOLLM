/**
 * CHROMATIN LAYER — Index and State Manager
 * 
 * Chromatin state controls what can be expressed, when, and how stable it is.
 * This layer provides the epigenetic governance of the organism.
 */

import { GeneId, ChromatinState } from '../types';
import { isMethylated, hasRepressiveMark, methylate, demethylate } from './methylation';
import { isAcetylated, getActivationIntensity, acetylate, deacetylate } from './acetylation';
import { isPhosphorylated } from './phosphorylation';

export * from './methylation';
export * from './acetylation';
export * from './phosphorylation';

// =============================================================================
// CHROMATIN STATE DETERMINATION
// =============================================================================

/**
 * Determine the chromatin state for a gene
 * 
 * Euchromatin (open) = actively transcribed, hot code paths
 * Heterochromatin (closed) = silenced, cold storage
 */
export function getGeneChromationState(geneId: GeneId): ChromatinState {
  // Repressive methylation = heterochromatin
  if (hasRepressiveMark(geneId)) {
    return 'heterochromatin';
  }

  // Active acetylation = euchromatin
  if (isAcetylated(geneId)) {
    return 'euchromatin';
  }

  // Default to heterochromatin (fail-closed)
  return 'heterochromatin';
}

/**
 * Check if a gene can be transcribed right now
 * 
 * Requirements:
 * 1. Not methylated (or has activating methylation like H3K4me3)
 * 2. Acetylated (chromatin open)
 * 3. Phosphorylation status checked for signal response
 */
export function canTranscribe(geneId: GeneId): {
  allowed: boolean;
  reason?: string;
  intensity: number;
} {
  // Check for repressive methylation
  if (hasRepressiveMark(geneId)) {
    return { 
      allowed: false, 
      reason: 'Gene is silenced by repressive methylation',
      intensity: 0 
    };
  }

  // Check for activation
  if (!isAcetylated(geneId)) {
    return { 
      allowed: false, 
      reason: 'Gene chromatin is closed (not acetylated)',
      intensity: 0 
    };
  }

  // Get activation intensity
  const intensity = getActivationIntensity(geneId);

  return { 
    allowed: true, 
    intensity 
  };
}

/**
 * Get complete epigenetic status for a gene
 */
export interface EpigeneticStatus {
  geneId: GeneId;
  chromatinState: ChromatinState;
  isMethylated: boolean;
  isAcetylated: boolean;
  isPhosphorylated: boolean;
  canTranscribe: boolean;
  activationIntensity: number;
}

export function getEpigeneticStatus(geneId: GeneId): EpigeneticStatus {
  const transcribeResult = canTranscribe(geneId);
  
  return {
    geneId,
    chromatinState: getGeneChromationState(geneId),
    isMethylated: isMethylated(geneId),
    isAcetylated: isAcetylated(geneId),
    isPhosphorylated: isPhosphorylated(geneId),
    canTranscribe: transcribeResult.allowed,
    activationIntensity: transcribeResult.intensity,
  };
}

// =============================================================================
// CHROMATIN REMODELING
// =============================================================================

/**
 * Switch a gene from heterochromatin to euchromatin
 * Requires removing repressive marks and adding activating marks
 */
export async function activateGene(geneId: GeneId): Promise<{
  success: boolean;
  reason?: string;
}> {
  // Try to remove repressive methylation
  const demethylResult = await demethylate(geneId, 'H3K27me3', 'CHROMATIN_REMODELER');
  
  if (!demethylResult.success && demethylResult.reason?.includes('constitutional')) {
    return { 
      success: false, 
      reason: 'Cannot activate constitutionally silenced gene' 
    };
  }

  // Add activating acetylation
  await acetylate(geneId, 'H3K4ac', 1.0);
  await acetylate(geneId, 'H3K27ac', 1.0);

  return { success: true };
}

/**
 * Switch a gene from euchromatin to heterochromatin
 * Requires removing activating marks and adding repressive marks
 */
export async function silenceGene(
  geneId: GeneId, 
  permanence: 'temporary' | 'permanent'
): Promise<{ success: boolean }> {
  // Remove all acetylation
  await deacetylate(geneId);

  // Add repressive methylation
  await methylate(geneId, 'H3K27me3', permanence, 'CHROMATIN_REMODELER');

  return { success: true };
}
