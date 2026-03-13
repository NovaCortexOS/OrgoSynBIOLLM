/**
 * TRANSLATION LAYER
 * 
 * Converts mRNA into Logic Proteins (crystallized operator chains).
 * 
 * The Ribosome engine decodes codons into operators.
 * tRNA delivers the "arguments" (semantic payloads).
 * Folding crystallizes operator chains into stable, callable functions.
 */

import { 
  Codon, 
  CognitiveOperator, 
  OperatorModifier, 
  ProteinId, 
  ProteinState,
  CurvatureSignature,
  ResistanceTensor,
  MetabolicCost,
  EpochMs,
  UniqueId 
} from '../types';
import { mRNA } from '../transcription';
import { resolveCodon, getCodonEnergyCost } from '../genome';

// =============================================================================
// LOGIC PROTEIN (The final crystallized form)
// =============================================================================

export interface LogicProtein {
  proteinId: ProteinId;
  sourceGene: string;
  operators: CognitiveOperator[];
  modifiers: OperatorModifier[];
  state: ProteinState;
  curvature: CurvatureSignature;
  resistance: ResistanceTensor;
  metabolicCost: MetabolicCost;
  crystallizedAt?: EpochMs;
  wormReceiptId?: UniqueId;
}

// =============================================================================
// RIBOSOME (Translation Engine)
// =============================================================================

export interface RibosomeOutput {
  operatorChain: CognitiveOperator[];
  modifierChain: OperatorModifier[];
  energyConsumed: number;
  errors: string[];
}

/**
 * Translate mRNA codons into operator chains
 * This is the core "execution engine" that converts code to function
 */
export function translate(mrna: mRNA): RibosomeOutput {
  const operatorChain: CognitiveOperator[] = [];
  const modifierChain: OperatorModifier[] = [];
  const errors: string[] = [];
  let energyConsumed = 0;

  for (let i = 0; i < mrna.codons.length; i++) {
    const codon = mrna.codons[i];
    const output = resolveCodon(codon);
    const energyCost = getCodonEnergyCost(codon);
    
    energyConsumed += energyCost;

    // Handle different output types
    if (output === 'START') {
      if (i !== 0) {
        errors.push(`Unexpected START codon at position ${i}`);
      }
      continue;
    }

    if (output === 'STOP') {
      if (i !== mrna.codons.length - 1) {
        errors.push(`Unexpected STOP codon at position ${i}`);
      }
      break;
    }

    if (output === 'REDUNDANT') {
      errors.push(`Unresolved redundant codon at position ${i}: ${codon}`);
      continue;
    }

    // Categorize as operator or modifier
    if (output.startsWith('OP_')) {
      operatorChain.push(output as CognitiveOperator);
    } else if (output.startsWith('MOD_')) {
      modifierChain.push(output as OperatorModifier);
    }
  }

  return {
    operatorChain,
    modifierChain,
    energyConsumed,
    errors,
  };
}

// =============================================================================
// tRNA (Argument Binding)
// =============================================================================

export interface tRNAPayload {
  codon: Codon;
  operator: CognitiveOperator;
  argument?: unknown;  // Semantic payload
}

/**
 * Create tRNA table for argument binding
 */
export function createTRNATable(): Map<Codon, tRNAPayload> {
  const table = new Map<Codon, tRNAPayload>();
  
  // Each operator codon gets a tRNA entry
  // Arguments are bound at runtime
  const operatorCodons: [Codon, CognitiveOperator][] = [
    ['AAA', 'OP_LINK'],
    ['AAG', 'OP_MERGE'],
    ['AAC', 'OP_INVERT'],
    ['AAT', 'OP_COMPARE'],
    ['ACA', 'OP_EXTEND'],
    ['ACC', 'OP_CONDENSE'],
    ['ACG', 'OP_PROJECT'],
    ['ACT', 'OP_ROTATE'],
    ['AGA', 'OP_BRANCH'],
    ['AGC', 'OP_BIND'],
    ['AGG', 'OP_MAP'],
    ['AGT', 'OP_SKIP'],
    ['ATA', 'OP_QUERY'],
    ['ATC', 'OP_RETRIEVE'],
    ['ATT', 'OP_SIMPLIFY'],
    ['CAA', 'OP_ALIGN'],
    ['CAC', 'OP_EXTRACT'],
    ['CAG', 'OP_FOLD'],
    ['CAT', 'OP_REPAIR'],
    ['CTA', 'OP_VALIDATE'],
  ];

  for (const [codon, operator] of operatorCodons) {
    table.set(codon, { codon, operator });
  }

  return table;
}

// =============================================================================
// PROTEIN FOLDING (Crystallization)
// =============================================================================

/** Stability thresholds for protein validation */
const STABILITY_THRESHOLDS = {
  maxKappa: 2.0,           // Maximum mean curvature
  maxConditionNumber: 100, // Maximum resistance tensor condition number
  maxMetabolicCost: 5.0,   // Maximum H value
};

/**
 * Calculate curvature signature for an operator chain
 * κ = (1/n) × Σ(operator_mass × local_curvature)
 */
export function calculateCurvature(operators: CognitiveOperator[]): CurvatureSignature {
  if (operators.length === 0) {
    return { kappa: 0, gaussianK: 0, principalK1: 0, principalK2: 0 };
  }

  // Assign mass to each operator type
  const operatorMass: Record<CognitiveOperator, number> = {
    'OP_LINK': 0.1,
    'OP_MERGE': 0.3,
    'OP_INVERT': 0.2,
    'OP_COMPARE': 0.1,
    'OP_EXTEND': 0.4,
    'OP_CONDENSE': 0.3,
    'OP_PROJECT': 0.2,
    'OP_ROTATE': 0.15,
    'OP_BRANCH': 0.5,
    'OP_BIND': 0.15,
    'OP_MAP': 0.4,
    'OP_SKIP': 0.05,
    'OP_QUERY': 0.2,
    'OP_RETRIEVE': 0.15,
    'OP_SIMPLIFY': 0.25,
    'OP_ALIGN': 0.15,
    'OP_EXTRACT': 0.2,
    'OP_FOLD': 0.6,
    'OP_REPAIR': 0.5,
    'OP_VALIDATE': 0.3,
  };

  // Calculate mean curvature
  let sumMassCurvature = 0;
  for (let i = 0; i < operators.length; i++) {
    const mass = operatorMass[operators[i]] || 0.2;
    const localCurvature = 1 / (i + 1); // Decreases with chain length
    sumMassCurvature += mass * localCurvature;
  }
  const kappa = sumMassCurvature / operators.length;

  // Gaussian curvature (product of principal curvatures)
  const principalK1 = kappa * 0.8;
  const principalK2 = kappa * 0.6;
  const gaussianK = principalK1 * principalK2;

  return { kappa, gaussianK, principalK1, principalK2 };
}

/**
 * Calculate resistance tensor for an operator chain
 */
export function calculateResistance(operators: CognitiveOperator[]): ResistanceTensor {
  let ru = 0, rv = 0, rw = 0;

  for (const op of operators) {
    // Different operators contribute to different directional resistance
    switch (op) {
      case 'OP_EXTEND':
      case 'OP_BRANCH':
        ru += 0.3;
        break;
      case 'OP_CONDENSE':
      case 'OP_PROJECT':
        rv += 0.3;
        break;
      case 'OP_FOLD':
      case 'OP_VALIDATE':
        rw += 0.3;
        break;
      default:
        ru += 0.1;
        rv += 0.1;
        rw += 0.1;
    }
  }

  // Condition number = ratio of max to min resistance
  const values = [ru, rv, rw].filter(v => v > 0);
  const conditionNumber = values.length > 0 
    ? Math.max(...values) / Math.min(...values)
    : 1;

  return { ru, rv, rw, conditionNumber };
}

/**
 * Calculate metabolic cost H = Σ(m × v²)
 */
export function calculateMetabolicCost(
  operators: CognitiveOperator[],
  energyConsumed: number
): MetabolicCost {
  const mass = operators.length * 0.1; // Proportional to chain length
  const velocity = energyConsumed / (operators.length || 1);
  const H = mass * velocity * velocity;

  return {
    H,
    mass,
    velocity,
    atpRequired: energyConsumed,
  };
}

/**
 * Fold an operator chain into a Logic Protein
 * Validates stability criteria before crystallization
 */
export function fold(
  operatorChain: CognitiveOperator[],
  modifierChain: OperatorModifier[],
  sourceGene: string,
  energyConsumed: number
): { protein: LogicProtein; valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const curvature = calculateCurvature(operatorChain);
  const resistance = calculateResistance(operatorChain);
  const metabolicCost = calculateMetabolicCost(operatorChain, energyConsumed);

  // Validate stability criteria
  if (curvature.kappa > STABILITY_THRESHOLDS.maxKappa) {
    errors.push(`Curvature too high: ${curvature.kappa} > ${STABILITY_THRESHOLDS.maxKappa}`);
  }
  if (resistance.conditionNumber > STABILITY_THRESHOLDS.maxConditionNumber) {
    errors.push(`Resistance unstable: condition number ${resistance.conditionNumber}`);
  }
  if (metabolicCost.H > STABILITY_THRESHOLDS.maxMetabolicCost) {
    errors.push(`Metabolic cost too high: ${metabolicCost.H} > ${STABILITY_THRESHOLDS.maxMetabolicCost}`);
  }

  const protein: LogicProtein = {
    proteinId: `LP-${sourceGene}-${Date.now()}`,
    sourceGene,
    operators: operatorChain,
    modifiers: modifierChain,
    state: errors.length === 0 ? 'candidate' : 'misfolded',
    curvature,
    resistance,
    metabolicCost,
  };

  return { protein, valid: errors.length === 0, errors };
}

/**
 * Crystallize a validated protein (finalize it)
 */
export function crystallize(protein: LogicProtein): LogicProtein {
  return {
    ...protein,
    state: 'crystallized',
    crystallizedAt: Date.now(),
  };
}
