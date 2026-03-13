/**
 * BioLLM Gene Mapping v1.1 — Translation Pipeline
 * 
 * The 5-stage pipeline for converting gene sequences into crystallized proteins:
 * 
 * Stage 1: TRANSCRIPTION — Gene sequence → mRNA
 * Stage 2: TRANSLATION — mRNA → RibosomeOutput (operator/modifier chains)
 * Stage 3: FOLDING — RibosomeOutput → LogicProtein
 * Stage 4: VALIDATION — E1/E2 checks
 * Stage 5: CRYSTALLIZATION — Validated protein → crystallized state
 * 
 * @version 1.1
 */

import {
  Gene,
  GeneId,
  Codon,
  mRNA,
  RibosomeOutput,
  LogicProtein,
  ProteinId,
  ProteinState,
  CognitiveOperator,
  OperatorModifier,
  CurvatureSignature,
  ResistanceTensor,
  MetabolicCost,
  ManifoldCoordinate,
  TGA1Session,
  HomeostasisPacket,
  EpochMs,
  MAX_KAPPA,
  MAX_CONDITION_NUMBER,
  MAX_METABOLIC_COST
} from '../types';
import { lookupCodon, isStartCodon, isStopCodon, getCodonEnergy } from '../genome/codon-table';
import { getGene } from '../genome/chromosome-map';
import { validateE2FailClosed } from '../validation/e2-validator';
import { emitWORMReceipt } from '../worm/worm-store';

// ============================================================================
// STAGE 1: TRANSCRIPTION
// ============================================================================

/**
 * Transcribe a gene into mRNA
 */
export function transcribe(geneId: GeneId, codons: Codon[]): mRNA {
  const gene = getGene(geneId);
  
  // Check if gene is silenced
  if (gene?.expressionState === 'silenced') {
    return {
      geneId,
      codons: [],
      isComplete: false,
      timestamp: Date.now() as EpochMs
    };
  }

  // Find START codon
  const startIndex = codons.findIndex(isStartCodon);
  if (startIndex === -1) {
    return {
      geneId,
      codons: [],
      isComplete: false,
      timestamp: Date.now() as EpochMs
    };
  }

  // Find STOP codon
  const stopIndex = codons.findIndex((c, i) => i > startIndex && isStopCodon(c));
  
  // Extract coding sequence
  const codingSequence = stopIndex === -1 
    ? codons.slice(startIndex)
    : codons.slice(startIndex, stopIndex + 1);

  return {
    geneId,
    codons: codingSequence,
    isComplete: stopIndex !== -1,
    timestamp: Date.now() as EpochMs
  };
}

// ============================================================================
// STAGE 2: TRANSLATION
// ============================================================================

/**
 * Translate mRNA into operator and modifier chains
 */
export function translate(mrna: mRNA): RibosomeOutput {
  const operatorChain: CognitiveOperator[] = [];
  const modifierChain: OperatorModifier[] = [];
  let energyConsumed = 0;
  const errors: string[] = [];

  if (!mrna.isComplete) {
    errors.push('Incomplete mRNA - missing STOP codon');
  }

  for (const codon of mrna.codons) {
    const entry = lookupCodon(codon);
    
    if (!entry) {
      errors.push(`Unknown codon: ${codon}`);
      continue;
    }

    energyConsumed += entry.energyCost;

    switch (entry.type) {
      case 'operator':
      case 'redundant':
        operatorChain.push(entry.mapping as CognitiveOperator);
        break;
      case 'modifier':
        modifierChain.push(entry.mapping as OperatorModifier);
        break;
      case 'control':
        // START/STOP are structural, not functional
        break;
    }
  }

  return {
    operatorChain,
    modifierChain,
    energyConsumed,
    errors
  };
}

// ============================================================================
// STAGE 3: FOLDING
// ============================================================================

/**
 * Generate unique protein ID
 */
function generateProteinId(geneId: GeneId): ProteinId {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `PROT_${geneId}_${timestamp}_${random}`;
}

/**
 * Compute curvature signature from operator chain
 */
function computeCurvature(operators: CognitiveOperator[]): CurvatureSignature {
  // Base curvature from operator count and types
  let kappa = 0;
  
  for (const op of operators) {
    switch (op) {
      case 'OP_BRANCH':
        kappa += 0.4;  // Branching adds significant curvature
        break;
      case 'OP_INVERT':
        kappa += 0.3;  // Inversion adds curvature
        break;
      case 'OP_FOLD':
        kappa += 0.2;  // Folding adds moderate curvature
        break;
      case 'OP_ROTATE':
      case 'OP_PROJECT':
        kappa += 0.15;
        break;
      case 'OP_SKIP':
      case 'OP_RETRIEVE':
        kappa += 0.05;  // Low-impact operators
        break;
      default:
        kappa += 0.1;
    }
  }

  // Add some randomness for realistic variation
  kappa += (Math.random() - 0.5) * 0.2;
  kappa = Math.max(0, kappa);

  return {
    kappa,
    gaussianCurvature: kappa * kappa * 0.5,
    meanCurvature: kappa * 0.7
  };
}

/**
 * Compute resistance tensor from modifiers
 */
function computeResistance(modifiers: OperatorModifier[]): ResistanceTensor {
  let ru = 0.5;
  let rv = 0.5;
  let rw = 0.5;

  for (const mod of modifiers) {
    switch (mod) {
      case 'MOD_LOCK':
        ru += 0.3;
        rv += 0.3;
        rw += 0.3;
        break;
      case 'MOD_ROUTE_FORCE':
        ru += 0.2;
        break;
      case 'MOD_ENERGY_HIGH':
        rv += 0.1;
        rw += 0.1;
        break;
    }
  }

  // Condition number measures stability (lower is better)
  const conditionNumber = (ru + rv + rw) * 10 + Math.random() * 5;

  return { ru, rv, rw, conditionNumber };
}

/**
 * Compute metabolic cost
 */
function computeMetabolicCost(ribosomeOutput: RibosomeOutput): MetabolicCost {
  const operatorCosts = ribosomeOutput.operatorChain.length * 0.15;
  const modifierCosts = ribosomeOutput.modifierChain.length * 0.1;
  const foldingCost = 0.4; // Base folding cost

  return {
    H: ribosomeOutput.energyConsumed,
    operatorCosts,
    modifierCosts,
    foldingCost
  };
}

/**
 * Compute target coordinates based on source gene and operators
 */
function computeTargetCoordinates(
  gene: Gene,
  operators: CognitiveOperator[]
): ManifoldCoordinate {
  const base = gene.coordinates;
  let offset = { u: 0, v: 0, w: 0 };

  // Operators influence the coordinate offset
  for (const op of operators) {
    switch (op) {
      case 'OP_PROJECT':
        offset.w -= 0.1;
        break;
      case 'OP_EXTEND':
        offset.u += 0.05;
        offset.v += 0.05;
        break;
      case 'OP_INVERT':
        offset.u = -offset.u;
        break;
    }
  }

  return {
    u: base.u + offset.u,
    v: base.v + offset.v,
    w: base.w + offset.w
  };
}

/**
 * Fold ribosome output into a nascent protein
 */
export function fold(
  geneId: GeneId,
  ribosomeOutput: RibosomeOutput
): LogicProtein {
  const gene = getGene(geneId);
  if (!gene) {
    throw new Error(`Gene not found: ${geneId}`);
  }

  const proteinId = generateProteinId(geneId);
  const timestamp = Date.now() as EpochMs;

  const protein: LogicProtein = {
    proteinId,
    sourceGene: geneId,
    operators: ribosomeOutput.operatorChain,
    modifiers: ribosomeOutput.modifierChain,
    state: 'folding',
    curvature: computeCurvature(ribosomeOutput.operatorChain),
    resistance: computeResistance(ribosomeOutput.modifierChain),
    coordinates: computeTargetCoordinates(gene, ribosomeOutput.operatorChain),
    metabolicCost: computeMetabolicCost(ribosomeOutput),
    createdAt: timestamp,
    foldedAt: timestamp
  };

  // Determine if protein is stable enough to be a candidate
  const isStable = 
    protein.curvature.kappa < MAX_KAPPA &&
    protein.resistance.conditionNumber < MAX_CONDITION_NUMBER &&
    protein.metabolicCost.H < MAX_METABOLIC_COST;

  protein.state = isStable ? 'candidate' : 'misfolded';

  return protein;
}

// ============================================================================
// STAGE 4: VALIDATION (E1 + E2)
// ============================================================================

/**
 * E1 validation (structural/physical constraints)
 */
export function validateE1(protein: LogicProtein): {
  passed: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // E1.1: Curvature check
  if (protein.curvature.kappa >= MAX_KAPPA) {
    errors.push(`Curvature κ=${protein.curvature.kappa.toFixed(3)} exceeds maximum ${MAX_KAPPA}`);
  }

  // E1.2: Resistance stability
  if (protein.resistance.conditionNumber >= MAX_CONDITION_NUMBER) {
    errors.push(`Condition number ${protein.resistance.conditionNumber.toFixed(1)} indicates instability`);
  }

  // E1.3: Metabolic constraint
  if (protein.metabolicCost.H >= MAX_METABOLIC_COST) {
    errors.push(`Metabolic cost H=${protein.metabolicCost.H.toFixed(3)} exceeds budget ${MAX_METABOLIC_COST}`);
  }

  return {
    passed: errors.length === 0,
    errors
  };
}

/**
 * Full validation (E1 + E2)
 */
export function validate(
  protein: LogicProtein,
  session: TGA1Session | null = null,
  homeostasis: HomeostasisPacket | null = null
): {
  e1Passed: boolean;
  e2Passed: boolean;
  e1Errors: string[];
  e2Verdict: ReturnType<typeof validateE2FailClosed>;
} {
  // E1 validation
  const e1Result = validateE1(protein);

  // E2 validation (only if E1 passes)
  const e2Verdict = e1Result.passed 
    ? validateE2FailClosed(protein, session, homeostasis)
    : {
        passed: false,
        violations: [],
        wormReceiptId: '',
        validatedAt: Date.now() as EpochMs,
        strictnessLevel: 1.0
      };

  return {
    e1Passed: e1Result.passed,
    e2Passed: e2Verdict.passed,
    e1Errors: e1Result.errors,
    e2Verdict
  };
}

// ============================================================================
// STAGE 5: CRYSTALLIZATION
// ============================================================================

/**
 * Crystallize a validated protein
 */
export function crystallize(
  protein: LogicProtein,
  session: TGA1Session | null = null
): LogicProtein {
  if (protein.state !== 'candidate') {
    throw new Error(`Cannot crystallize protein in state: ${protein.state}`);
  }

  const crystallizedProtein: LogicProtein = {
    ...protein,
    state: 'crystallized',
    crystallizedAt: Date.now() as EpochMs,
    tga1Session: session?.sessionId,
    tga1Authority: session?.authority
  };

  // Emit WORM receipt for crystallization
  const receipt = emitWORMReceipt({
    eventType: 'PROTEIN_CRYSTALLIZED',
    tier: session ? 'TGA1' : 'TIER_II',
    subsystem: 'COGNITION',
    data: {
      proteinId: crystallizedProtein.proteinId,
      sourceGene: crystallizedProtein.sourceGene,
      coordinates: crystallizedProtein.coordinates,
      curvature: crystallizedProtein.curvature.kappa,
      metabolicCost: crystallizedProtein.metabolicCost.H,
      tga1Session: session?.sessionId
    },
    isViolation: false
  });

  crystallizedProtein.wormReceiptId = receipt.receiptId;

  return crystallizedProtein;
}

// ============================================================================
// FULL PIPELINE
// ============================================================================

export interface PipelineResult {
  success: boolean;
  protein: LogicProtein | null;
  stages: {
    transcription: { success: boolean; mrna: mRNA | null };
    translation: { success: boolean; output: RibosomeOutput | null };
    folding: { success: boolean; protein: LogicProtein | null };
    validation: { e1Passed: boolean; e2Passed: boolean; errors: string[] };
    crystallization: { success: boolean; protein: LogicProtein | null };
  };
  wormReceiptId: string | null;
}

/**
 * Run the full translation pipeline
 */
export function runPipeline(
  geneId: GeneId,
  codons: Codon[],
  session: TGA1Session | null = null,
  homeostasis: HomeostasisPacket | null = null
): PipelineResult {
  const result: PipelineResult = {
    success: false,
    protein: null,
    stages: {
      transcription: { success: false, mrna: null },
      translation: { success: false, output: null },
      folding: { success: false, protein: null },
      validation: { e1Passed: false, e2Passed: false, errors: [] },
      crystallization: { success: false, protein: null }
    },
    wormReceiptId: null
  };

  try {
    // Stage 1: Transcription
    const mrna = transcribe(geneId, codons);
    result.stages.transcription = { success: mrna.isComplete, mrna };
    
    if (!mrna.isComplete || mrna.codons.length === 0) {
      return result;
    }

    // Stage 2: Translation
    const ribosomeOutput = translate(mrna);
    result.stages.translation = { 
      success: ribosomeOutput.errors.length === 0, 
      output: ribosomeOutput 
    };

    if (ribosomeOutput.errors.length > 0) {
      result.stages.validation.errors = ribosomeOutput.errors;
      return result;
    }

    // Stage 3: Folding
    const foldedProtein = fold(geneId, ribosomeOutput);
    result.stages.folding = { 
      success: foldedProtein.state === 'candidate', 
      protein: foldedProtein 
    };

    if (foldedProtein.state === 'misfolded') {
      result.stages.validation.errors.push('Protein misfolded during synthesis');
      return result;
    }

    // Stage 4: Validation
    const validationResult = validate(foldedProtein, session, homeostasis);
    result.stages.validation = {
      e1Passed: validationResult.e1Passed,
      e2Passed: validationResult.e2Passed,
      errors: [
        ...validationResult.e1Errors,
        ...validationResult.e2Verdict.violations.map(v => v.description)
      ]
    };

    if (!validationResult.e1Passed || !validationResult.e2Passed) {
      result.stages.folding.protein!.state = 'misfolded';
      return result;
    }

    // Stage 5: Crystallization
    const crystallizedProtein = crystallize(foldedProtein, session);
    result.stages.crystallization = { success: true, protein: crystallizedProtein };
    result.protein = crystallizedProtein;
    result.wormReceiptId = crystallizedProtein.wormReceiptId ?? null;
    result.success = true;

    return result;

  } catch (error) {
    result.stages.validation.errors.push(
      `Pipeline error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
    return result;
  }
}
