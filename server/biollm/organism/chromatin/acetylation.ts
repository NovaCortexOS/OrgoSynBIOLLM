/**
 * CHROMATIN LAYER — Acetylation Controller
 * 
 * Acetylation OPENS chromatin and enables transcription.
 * This is the computational equivalent of feature activation.
 * 
 * Acetyl groups neutralize positive charge on histones,
 * loosening DNA wrapping and making genes accessible.
 */

import { GeneId, AcetylationMark, EpochMs } from '../types';

// =============================================================================
// ACETYLATION STATE
// =============================================================================

export interface AcetylationEntry {
  geneId: GeneId;
  mark: AcetylationMark;
  appliedAt: EpochMs;
  expiresAt?: EpochMs;      // Optional expiration for temporary activation
  intensity: number;        // 0.0 - 1.0, how "open" the chromatin is
}

/** In-memory acetylation state */
const acetylationState = new Map<GeneId, AcetylationEntry[]>();

// =============================================================================
// ACETYLATION OPERATIONS
// =============================================================================

/**
 * Acetylate a gene region (activate/open)
 */
export async function acetylate(
  geneId: GeneId,
  mark: AcetylationMark,
  intensity: number = 1.0,
  durationMs?: number
): Promise<AcetylationEntry> {
  const now = Date.now();
  const entry: AcetylationEntry = {
    geneId,
    mark,
    appliedAt: now,
    expiresAt: durationMs ? now + durationMs : undefined,
    intensity: Math.min(1.0, Math.max(0.0, intensity)),
  };

  const existing = acetylationState.get(geneId) || [];
  existing.push(entry);
  acetylationState.set(geneId, existing);

  return entry;
}

/**
 * Deacetylate a gene region (deactivate/close)
 */
export async function deacetylate(
  geneId: GeneId,
  mark?: AcetylationMark
): Promise<{ removed: number }> {
  const existing = acetylationState.get(geneId);
  if (!existing) {
    return { removed: 0 };
  }

  if (mark) {
    // Remove specific mark
    const filtered = existing.filter(e => e.mark !== mark);
    const removed = existing.length - filtered.length;
    acetylationState.set(geneId, filtered);
    return { removed };
  } else {
    // Remove all marks
    const removed = existing.length;
    acetylationState.delete(geneId);
    return { removed };
  }
}

/**
 * Check if a gene is acetylated (active/open)
 */
export function isAcetylated(geneId: GeneId): boolean {
  const marks = acetylationState.get(geneId);
  if (!marks || marks.length === 0) return false;

  // Filter out expired marks
  const now = Date.now();
  const active = marks.filter(m => !m.expiresAt || m.expiresAt > now);
  
  return active.length > 0;
}

/**
 * Get the activation intensity for a gene
 */
export function getActivationIntensity(geneId: GeneId): number {
  const marks = acetylationState.get(geneId);
  if (!marks || marks.length === 0) return 0.0;

  const now = Date.now();
  const active = marks.filter(m => !m.expiresAt || m.expiresAt > now);
  
  if (active.length === 0) return 0.0;

  // Combine intensities (max of all active marks)
  return Math.max(...active.map(m => m.intensity));
}

/**
 * Get all acetylation marks for a gene
 */
export function getAcetylationMarks(geneId: GeneId): AcetylationEntry[] {
  return acetylationState.get(geneId) || [];
}

/**
 * Cleanup expired acetylation marks
 */
export function cleanupExpiredMarks(): number {
  const now = Date.now();
  let totalRemoved = 0;

  for (const [geneId, marks] of acetylationState.entries()) {
    const active = marks.filter(m => !m.expiresAt || m.expiresAt > now);
    const removed = marks.length - active.length;
    totalRemoved += removed;
    
    if (active.length === 0) {
      acetylationState.delete(geneId);
    } else {
      acetylationState.set(geneId, active);
    }
  }

  return totalRemoved;
}

/**
 * Reset acetylation state
 */
export function resetAcetylation(): void {
  acetylationState.clear();
}

// =============================================================================
// ACTIVATION MARKS
// =============================================================================

/** Marks that indicate active transcription */
export const ACTIVE_MARKS: AcetylationMark[] = [
  'H3K4ac',   // Active enhancer
  'H3K27ac',  // Active enhancer/promoter
  'H3K9ac',   // Open chromatin
];

/** Marks that indicate elongation (sustained activity) */
export const ELONGATION_MARKS: AcetylationMark[] = [
  'H4K16ac',  // Transcription elongation
];
