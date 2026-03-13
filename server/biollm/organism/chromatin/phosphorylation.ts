/**
 * CHROMATIN LAYER — Phosphorylation Controller
 * 
 * Phosphorylation (−PO₄³⁻) provides RAPID on/off switching.
 * This is the computational equivalent of real-time gates.
 * 
 * Key insight: This is the proper "Histamine" mechanism -
 * fast signaling without hidden code or queue bypass.
 * 
 * Kinases ADD phosphate groups (activate)
 * Phosphatases REMOVE phosphate groups (deactivate)
 */

import { GeneId, PhosphorylationSite, EpochMs } from '../types';

// =============================================================================
// PHOSPHORYLATION STATE
// =============================================================================

export interface PhosphoFlag {
  target: GeneId | string;    // Can target genes or specific proteins
  site: PhosphorylationSite;
  active: boolean;
  activatedAt: EpochMs;
  activatedBy: 'KINASE' | 'AUTO' | 'SIGNAL';
  signalSource?: string;      // What triggered this phosphorylation
}

/** In-memory phosphorylation state - the "rapid switch" registry */
const phosphoState = new Map<string, PhosphoFlag>();

// =============================================================================
// KINASE OPERATIONS (Add phosphate - activate)
// =============================================================================

/**
 * Phosphorylate a target (rapid activation)
 * This is like flipping a switch ON
 */
export function kinaseActivate(
  target: GeneId | string,
  site: PhosphorylationSite,
  signalSource?: string
): PhosphoFlag {
  const key = `${target}:${site}`;
  const flag: PhosphoFlag = {
    target,
    site,
    active: true,
    activatedAt: Date.now(),
    activatedBy: signalSource ? 'SIGNAL' : 'KINASE',
    signalSource,
  };

  phosphoState.set(key, flag);
  return flag;
}

// =============================================================================
// PHOSPHATASE OPERATIONS (Remove phosphate - deactivate)
// =============================================================================

/**
 * Dephosphorylate a target (rapid deactivation)
 * This is like flipping a switch OFF
 */
export function phosphataseDeactivate(
  target: GeneId | string,
  site: PhosphorylationSite
): { success: boolean; wasActive: boolean } {
  const key = `${target}:${site}`;
  const existing = phosphoState.get(key);
  
  if (!existing) {
    return { success: false, wasActive: false };
  }

  const wasActive = existing.active;
  existing.active = false;
  phosphoState.set(key, existing);

  return { success: true, wasActive };
}

// =============================================================================
// QUERY OPERATIONS
// =============================================================================

/**
 * Check if a target is phosphorylated (active)
 */
export function isPhosphorylated(
  target: GeneId | string,
  site?: PhosphorylationSite
): boolean {
  if (site) {
    const key = `${target}:${site}`;
    return phosphoState.get(key)?.active ?? false;
  }

  // Check any site
  for (const [key, flag] of phosphoState.entries()) {
    if (key.startsWith(`${target}:`) && flag.active) {
      return true;
    }
  }
  return false;
}

/**
 * Get all phosphorylation flags for a target
 */
export function getPhosphoFlags(target: GeneId | string): PhosphoFlag[] {
  const flags: PhosphoFlag[] = [];
  for (const [key, flag] of phosphoState.entries()) {
    if (key.startsWith(`${target}:`)) {
      flags.push(flag);
    }
  }
  return flags;
}

/**
 * Get all active phosphorylation events
 */
export function getAllActivePhosphorylation(): PhosphoFlag[] {
  return Array.from(phosphoState.values()).filter(f => f.active);
}

// =============================================================================
// SIGNAL RESPONSE (The "Histamine" Mechanism)
// =============================================================================

/**
 * Rapid signal response - phosphorylate multiple targets at once
 * This is the biological "Histamine" response implemented correctly:
 * - Visible, not hidden
 * - Synchronous, not queue bypass
 * - Auditable via state
 */
export function rapidSignalResponse(
  signalType: string,
  targets: Array<{ target: GeneId | string; site: PhosphorylationSite }>
): PhosphoFlag[] {
  const results: PhosphoFlag[] = [];
  
  for (const { target, site } of targets) {
    const flag = kinaseActivate(target, site, signalType);
    results.push(flag);
  }

  return results;
}

/**
 * Clear all phosphorylation for a signal (signal termination)
 */
export function terminateSignal(signalSource: string): number {
  let cleared = 0;
  
  for (const [key, flag] of phosphoState.entries()) {
    if (flag.signalSource === signalSource && flag.active) {
      flag.active = false;
      phosphoState.set(key, flag);
      cleared++;
    }
  }

  return cleared;
}

/**
 * Reset phosphorylation state
 */
export function resetPhosphorylation(): void {
  phosphoState.clear();
}

// =============================================================================
// PHOSPHORYLATION SITES & THEIR MEANINGS
// =============================================================================

/**
 * What each phosphorylation site triggers:
 * 
 * H3S10ph - Chromosome condensation / Mitotic checkpoint
 *           In computational terms: System-wide state change
 * 
 * H3S28ph - Immediate early gene activation
 *           In computational terms: Rapid response pathway
 * 
 * H2AXph  - DNA damage response (γH2AX)
 *           In computational terms: Integrity breach detection
 */
export const PHOSPHO_SITE_MEANINGS: Record<PhosphorylationSite, string> = {
  'H3S10ph': 'SYSTEM_STATE_CHANGE',
  'H3S28ph': 'RAPID_RESPONSE',
  'H2AXph': 'INTEGRITY_BREACH',
};

/**
 * Map signal types to phosphorylation targets
 * This defines what gets phosphorylated when a signal arrives
 */
export const SIGNAL_PHOSPHO_MAP: Record<string, Array<{ target: string; site: PhosphorylationSite }>> = {
  'STRESS_ALARM': [
    { target: 'GENE_IMMUNE_SCAN', site: 'H3S28ph' },
    { target: 'GENE_REPAIR_PATHWAY', site: 'H2AXph' },
  ],
  'INTEGRITY_BREACH': [
    { target: 'GENE_SACRED_BOUNDARY', site: 'H3S10ph' },
    { target: 'GENE_IMMUNE_SCAN', site: 'H3S28ph' },
    { target: 'GENE_REPAIR_PATHWAY', site: 'H2AXph' },
  ],
  'FEVER_RESPONSE': [
    { target: 'GENE_ATP_METABOLISM', site: 'H3S10ph' },
    { target: 'GENE_IMMUNE_SCAN', site: 'H3S28ph' },
  ],
};
