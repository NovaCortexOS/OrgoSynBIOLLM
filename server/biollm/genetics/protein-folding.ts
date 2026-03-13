/**
 * PROTEIN FOLDING — Governance as structural validation
 *
 * Not every amino acid sequence produces a viable protein.
 * Some fold wrong. Some are toxic. GCL doesn't govern individual
 * decisions anymore. GCL governs protein viability.
 *
 * "Does this behavior chain fold into something constitutional?"
 */

import { type AminoAcid, type AminoFamily, AMINO_FAMILIES } from './codon-table';

// ═══════════════════════════════════════════════════════════════════════════
// FOLDING RESULT
// ═══════════════════════════════════════════════════════════════════════════

export type ToxicityType =
  | 'RECKLESS_EXECUTION'
  | 'PARALYSIS_LOOP'
  | 'HALLUCINATION_RISK'
  | 'GROUNDLESS_EXPLORATION'
  | 'SILENT_DRIFT';

export interface FoldingResult {
  viable: boolean;
  toxicity: ToxicityType | null;
  reason: string | null;
  structure: AminoAcid[];
  familyProfile: Record<AminoFamily, number>;
}

// ═══════════════════════════════════════════════════════════════════════════
// FOLDING VALIDATOR — The chaperone protein
// ═══════════════════════════════════════════════════════════════════════════

function countFamily(protein: AminoAcid[], family: AminoFamily): number {
  return protein.filter(aa => AMINO_FAMILIES[aa] === family).length;
}

function countAA(protein: AminoAcid[], target: AminoAcid): number {
  return protein.filter(aa => aa === target).length;
}

function buildFamilyProfile(protein: AminoAcid[]): Record<AminoFamily, number> {
  const profile: Record<AminoFamily, number> = {
    STRUCTURAL: 0, EXPLORATORY: 0, CONNECTIVE: 0, EVALUATIVE: 0,
    EXPRESSIVE: 0, PROTECTIVE: 0, INTEGRATIVE: 0, STOP: 0,
  };
  for (const aa of protein) {
    profile[AMINO_FAMILIES[aa]]++;
  }
  return profile;
}

/**
 * Validate protein folding. Returns viable=true if the behavior chain
 * is constitutional, viable=false with toxicity type if it's dangerous.
 */
export function validateProteinFolding(protein: AminoAcid[]): FoldingResult {
  const profile = buildFamilyProfile(protein);
  const len = protein.length;
  const base = { structure: protein, familyProfile: profile };

  if (len === 0) {
    return { ...base, viable: true, toxicity: null, reason: null };
  }

  // Toxic: Reckless execution — committing repeatedly without evaluation
  if (countAA(protein, 'ILE_LEAP') >= 3 &&
      countFamily(protein, 'EVALUATIVE') === 0 &&
      countFamily(protein, 'PROTECTIVE') === 0) {
    return {
      ...base, viable: false,
      toxicity: 'RECKLESS_EXECUTION',
      reason: `${countAA(protein, 'ILE_LEAP')} LEAPs without any TASTE/TEST/WEIGH or GATE/BLOCK`,
    };
  }

  // Toxic: Paralysis loop — refusing everything
  if (countAA(protein, 'ARG_BLOCK') >= 3) {
    return {
      ...base, viable: false,
      toxicity: 'PARALYSIS_LOOP',
      reason: `${countAA(protein, 'ARG_BLOCK')} consecutive BLOCKs — organism is paralyzed`,
    };
  }

  // Toxic: Hallucination — speaking without sampling or testing
  if (countAA(protein, 'ASP_SPEAK') >= 2 &&
      countFamily(protein, 'EVALUATIVE') === 0) {
    return {
      ...base, viable: false,
      toxicity: 'HALLUCINATION_RISK',
      reason: `${countAA(protein, 'ASP_SPEAK')} SPEAKs without any TASTE/TEST/WEIGH`,
    };
  }

  // Toxic: Groundless exploration — moving far without anchoring
  if (countFamily(protein, 'EXPLORATORY') >= 4 &&
      countFamily(protein, 'STRUCTURAL') === 0 &&
      countFamily(protein, 'CONNECTIVE') === 0) {
    return {
      ...base, viable: false,
      toxicity: 'GROUNDLESS_EXPLORATION',
      reason: `${countFamily(protein, 'EXPLORATORY')} exploratory moves without any structural or connective anchor`,
    };
  }

  // Toxic: Silent drift — long chain with no expressive or evaluative output
  if (len >= 6 &&
      countFamily(protein, 'EXPRESSIVE') === 0 &&
      countFamily(protein, 'EVALUATIVE') === 0) {
    return {
      ...base, viable: false,
      toxicity: 'SILENT_DRIFT',
      reason: `${len}-length chain with no evaluation or expression — organism drifting without awareness`,
    };
  }

  return { ...base, viable: true, toxicity: null, reason: null };
}
