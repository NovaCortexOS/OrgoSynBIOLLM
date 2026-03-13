/**
 * PROTEINS LAYER — Logic Protein Registry
 * 
 * This is the DSMemN equivalent - the registry of stable, callable knowledge.
 * 
 * Proteins represent crystallized solutions that have passed validation.
 * They are the final form of learned intelligence in the organism.
 */

import { LogicProtein } from '../translation';
import { ProteinId, ProteinState, EpochMs, UniqueId } from '../types';

// =============================================================================
// PROTEIN REGISTRIES
// =============================================================================

const crystallizedProteins = new Map<ProteinId, LogicProtein>();
const candidateProteins = new Map<ProteinId, LogicProtein>();
const misfoldedProteins = new Map<ProteinId, LogicProtein>();
const immuneTargets = new Set<ProteinId>();

// =============================================================================
// REGISTRATION OPERATIONS
// =============================================================================

export function registerProtein(protein: LogicProtein): void {
  switch (protein.state) {
    case 'crystallized':
      crystallizedProteins.set(protein.proteinId, protein);
      candidateProteins.delete(protein.proteinId);
      break;
    case 'candidate':
      candidateProteins.set(protein.proteinId, protein);
      break;
    case 'misfolded':
      misfoldedProteins.set(protein.proteinId, protein);
      candidateProteins.delete(protein.proteinId);
      break;
    case 'degraded':
      crystallizedProteins.delete(protein.proteinId);
      candidateProteins.delete(protein.proteinId);
      misfoldedProteins.delete(protein.proteinId);
      immuneTargets.delete(protein.proteinId);
      break;
  }
}

export function promoteTocrystallized(proteinId: ProteinId): boolean {
  const candidate = candidateProteins.get(proteinId);
  if (!candidate) return false;
  const crystallized: LogicProtein = { ...candidate, state: 'crystallized', crystallizedAt: Date.now() };
  candidateProteins.delete(proteinId);
  crystallizedProteins.set(proteinId, crystallized);
  return true;
}

export function markAsMisfolded(proteinId: ProteinId, reason: string): boolean {
  const protein = crystallizedProteins.get(proteinId) || candidateProteins.get(proteinId);
  if (!protein) return false;
  const misfolded: LogicProtein = { ...protein, state: 'misfolded' };
  crystallizedProteins.delete(proteinId);
  candidateProteins.delete(proteinId);
  misfoldedProteins.set(proteinId, misfolded);
  return true;
}

export function flagForDisposal(proteinId: ProteinId): void {
  immuneTargets.add(proteinId);
}

export function executeImmuneDisposal(): number {
  let disposed = 0;
  for (const proteinId of immuneTargets) {
    crystallizedProteins.delete(proteinId);
    candidateProteins.delete(proteinId);
    misfoldedProteins.delete(proteinId);
    disposed++;
  }
  immuneTargets.clear();
  return disposed;
}

// =============================================================================
// QUERY OPERATIONS
// =============================================================================

export function getProtein(proteinId: ProteinId): LogicProtein | undefined {
  return crystallizedProteins.get(proteinId);
}

export function getAllcrystallizedProteins(): LogicProtein[] {
  return Array.from(crystallizedProteins.values());
}

export function getAllCandidateProteins(): LogicProtein[] {
  return Array.from(candidateProteins.values());
}

export function getAllMisfoldedProteins(): LogicProtein[] {
  return Array.from(misfoldedProteins.values());
}

export function getImmuneTargets(): ProteinId[] {
  return Array.from(immuneTargets);
}

export function findProteinsByGene(geneId: string): LogicProtein[] {
  const results: LogicProtein[] = [];
  for (const protein of crystallizedProteins.values()) {
    if (protein.sourceGene === geneId) results.push(protein);
  }
  return results;
}

export function findProteinsByOperator(operator: string): LogicProtein[] {
  const results: LogicProtein[] = [];
  for (const protein of crystallizedProteins.values()) {
    if (protein.operators.includes(operator as any)) results.push(protein);
  }
  return results;
}

// =============================================================================
// STATISTICS
// =============================================================================

export interface ProteinStats {
  crystallized: number;
  candidates: number;
  misfolded: number;
  immuneTargets: number;
  totalOperators: number;
  averageCurvature: number;
  totalMetabolicCost: number;
}

export function getProteinStats(): ProteinStats {
  let totalOperators = 0;
  let totalCurvature = 0;
  let totalMetabolicCost = 0;

  for (const protein of crystallizedProteins.values()) {
    totalOperators += protein.operators.length;
    totalCurvature += protein.curvature.kappa;
    totalMetabolicCost += protein.metabolicCost.H;
  }

  const count = crystallizedProteins.size;

  return {
    crystallized: crystallizedProteins.size,
    candidates: candidateProteins.size,
    misfolded: misfoldedProteins.size,
    immuneTargets: immuneTargets.size,
    totalOperators,
    averageCurvature: count > 0 ? totalCurvature / count : 0,
    totalMetabolicCost,
  };
}

// =============================================================================
// RESET
// =============================================================================

export function resetProteins(): void {
  crystallizedProteins.clear();
  candidateProteins.clear();
  misfoldedProteins.clear();
  immuneTargets.clear();
}
