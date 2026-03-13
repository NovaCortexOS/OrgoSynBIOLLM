/**
 * THERMODYNAMIC CONSTRAINT ENGINE
 * 
 * The Four Laws of Thermodynamics as cognitive constraints.
 * Every hypothesis must pass these laws before folding into a Logic Protein.
 * 
 * This grounds the cognitive engine in physics:
 * - Zeroth Law: Semantic equivalence is transitive
 * - First Law: Energy conservation (no free computation)
 * - Second Law: Information extraction requires energy
 * - Third Law: Perfect truth has minimal entropy
 */

// ═══════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════

export interface ThermodynamicState {
  U: number;      // Internal energy (semantic mass)
  S: number;      // Entropy (curvature K)
  T: number;      // Temperature (exploration rate / Ω)
  Q: number;      // Heat flow (information exchange)
  W: number;      // Work done (metabolic cost Φ)
}

export interface ThermodynamicValidation {
  valid: boolean;
  violations: string[];
  law0: { passed: boolean; reason: string };  // Equilibrium
  law1: { passed: boolean; reason: string };  // Conservation
  law2: { passed: boolean; reason: string };  // Entropy
  law3: { passed: boolean; reason: string };  // Ground state
  correctedState?: ThermodynamicState;
}

export interface HypothesisEnergetics {
  inputEnergy: number;      // Energy required to process
  outputEnergy: number;     // Energy in result
  entropyChange: number;    // ΔS of the hypothesis
  workRequired: number;     // Computational work
  heatGenerated: number;    // Waste/noise produced
}

// ═══════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════

export const THERMO_CONFIG = {
  // Energy conservation tolerance
  energyTolerance: 0.01,
  
  // Minimum entropy (Third Law floor)
  minEntropy: 0.001,
  
  // Maximum entropy (heat death ceiling)
  maxEntropy: 10.0,
  
  // Boltzmann constant analog (scales energy-entropy relationship)
  k_B: 0.1,
  
  // Carnot efficiency ceiling (no process is 100% efficient)
  maxEfficiency: 0.95,
  
  // Minimum temperature (prevents division by zero)
  minTemperature: 0.01
};

// ═══════════════════════════════════════════════════════════════════
// ZEROTH LAW: THERMAL EQUILIBRIUM
// ═══════════════════════════════════════════════════════════════════

/**
 * Zeroth Law: If A ≡ B and B ≡ C, then A ≡ C
 * 
 * In cognitive terms: Semantic equivalence is transitive.
 * If two hypotheses reach the same attractor basin, they are equivalent.
 */
export function checkZerothLaw(
  hypothesis1: { targetBasin: string },
  hypothesis2: { targetBasin: string },
  hypothesis3: { targetBasin: string }
): { passed: boolean; reason: string } {
  const h1_h2_same = hypothesis1.targetBasin === hypothesis2.targetBasin;
  const h2_h3_same = hypothesis2.targetBasin === hypothesis3.targetBasin;
  const h1_h3_same = hypothesis1.targetBasin === hypothesis3.targetBasin;
  
  if (h1_h2_same && h2_h3_same && !h1_h3_same) {
    return {
      passed: false,
      reason: 'Zeroth Law violation: Transitivity of semantic equivalence broken'
    };
  }
  
  return {
    passed: true,
    reason: 'Semantic equivalence is transitive'
  };
}

/**
 * Check if two states are in thermal equilibrium.
 * States are equilibrated if their "temperatures" (exploration rates) match.
 */
export function areInEquilibrium(
  state1: ThermodynamicState,
  state2: ThermodynamicState,
  tolerance: number = 0.1
): boolean {
  return Math.abs(state1.T - state2.T) < tolerance;
}

// ═══════════════════════════════════════════════════════════════════
// FIRST LAW: ENERGY CONSERVATION
// ═══════════════════════════════════════════════════════════════════

/**
 * First Law: ΔU = Q - W
 * 
 * Energy cannot be created or destroyed.
 * The change in internal energy equals heat added minus work done.
 * 
 * In cognitive terms:
 * - U = semantic mass (accumulated knowledge)
 * - Q = information input (query + context)
 * - W = metabolic cost (computation expended)
 */
export function checkFirstLaw(
  stateBefore: ThermodynamicState,
  stateAfter: ThermodynamicState,
  heatAdded: number,
  workDone: number
): { passed: boolean; reason: string } {
  const deltaU = stateAfter.U - stateBefore.U;
  const expectedDeltaU = heatAdded - workDone;
  const discrepancy = Math.abs(deltaU - expectedDeltaU);
  
  if (discrepancy > THERMO_CONFIG.energyTolerance) {
    return {
      passed: false,
      reason: `First Law violation: ΔU=${deltaU.toFixed(4)} but Q-W=${expectedDeltaU.toFixed(4)}. Energy discrepancy: ${discrepancy.toFixed(4)}`
    };
  }
  
  return {
    passed: true,
    reason: `Energy conserved: ΔU=${deltaU.toFixed(4)} ≈ Q-W=${expectedDeltaU.toFixed(4)}`
  };
}

/**
 * Compute the energetics of a hypothesis.
 */
export function computeHypothesisEnergetics(
  queryLength: number,
  contextMass: number,
  responseLength: number,
  computeTime: number,
  entropyReduction: number
): HypothesisEnergetics {
  // Input energy = query information + context mass
  const inputEnergy = (queryLength / 100) + contextMass;
  
  // Output energy = response information content
  const outputEnergy = responseLength / 100;
  
  // Work required = computation time + entropy reduction cost
  const workRequired = (computeTime / 1000) + Math.max(0, entropyReduction);
  
  // Heat generated = difference (waste)
  const heatGenerated = Math.max(0, inputEnergy - outputEnergy - workRequired);
  
  return {
    inputEnergy,
    outputEnergy,
    entropyChange: -entropyReduction,
    workRequired,
    heatGenerated
  };
}

// ═══════════════════════════════════════════════════════════════════
// SECOND LAW: ENTROPY INCREASE
// ═══════════════════════════════════════════════════════════════════

/**
 * Second Law: ΔS_universe ≥ 0
 * 
 * The total entropy of an isolated system never decreases.
 * Local entropy can decrease only by exporting entropy elsewhere.
 * 
 * In cognitive terms:
 * - Extracting information from noise requires energy
 * - The "solved state" requires exporting disorder
 * - No free information extraction
 */
export function checkSecondLaw(
  systemEntropyChange: number,
  surroundingsEntropyChange: number
): { passed: boolean; reason: string } {
  const totalEntropyChange = systemEntropyChange + surroundingsEntropyChange;
  
  if (totalEntropyChange < -THERMO_CONFIG.energyTolerance) {
    return {
      passed: false,
      reason: `Second Law violation: Total entropy decreased by ${Math.abs(totalEntropyChange).toFixed(4)}. Information cannot be extracted for free.`
    };
  }
  
  return {
    passed: true,
    reason: `Entropy law satisfied: ΔS_total=${totalEntropyChange.toFixed(4)} ≥ 0`
  };
}

/**
 * Compute the entropy cost of extracting information.
 * 
 * To reduce local entropy (K) by amount ΔS,
 * we must generate at least ΔS worth of "heat" (noise/waste).
 */
export function computeEntropyCost(
  localEntropyReduction: number,
  temperature: number
): { 
  minWorkRequired: number;
  minHeatGenerated: number;
  carnotEfficiency: number;
} {
  const T = Math.max(temperature, THERMO_CONFIG.minTemperature);
  
  // Minimum work = T × ΔS (Landauer's principle analog)
  const minWorkRequired = T * Math.abs(localEntropyReduction);
  
  // Carnot efficiency limits how much of the work is useful
  const carnotEfficiency = Math.min(1 - (THERMO_CONFIG.minTemperature / T), THERMO_CONFIG.maxEfficiency);
  
  // Minimum heat = work × (1 - efficiency)
  const minHeatGenerated = minWorkRequired * (1 - carnotEfficiency);
  
  return {
    minWorkRequired,
    minHeatGenerated,
    carnotEfficiency
  };
}

/**
 * Check if a hypothesis respects the Second Law.
 * 
 * A hypothesis that reduces curvature (K → K') must pay the entropy cost.
 */
export function validateEntropyAccounting(
  K_before: number,
  K_after: number,
  metabolicCost: number,
  temperature: number
): { passed: boolean; reason: string; deficit?: number } {
  const entropyReduction = K_before - K_after;
  
  if (entropyReduction <= 0) {
    return {
      passed: true,
      reason: 'Entropy did not decrease - Second Law trivially satisfied'
    };
  }
  
  const { minWorkRequired } = computeEntropyCost(entropyReduction, temperature);
  
  if (metabolicCost < minWorkRequired - THERMO_CONFIG.energyTolerance) {
    const deficit = minWorkRequired - metabolicCost;
    return {
      passed: false,
      reason: `Second Law violation: Reduced entropy by ${entropyReduction.toFixed(4)} but only paid ${metabolicCost.toFixed(4)} (need ${minWorkRequired.toFixed(4)})`,
      deficit
    };
  }
  
  return {
    passed: true,
    reason: `Entropy accounting valid: Paid ${metabolicCost.toFixed(4)} for ${entropyReduction.toFixed(4)} reduction`
  };
}

// ═══════════════════════════════════════════════════════════════════
// THIRD LAW: GROUND STATE / ABSOLUTE ZERO
// ═══════════════════════════════════════════════════════════════════

/**
 * Third Law: As T → 0, S → 0
 * 
 * A "perfect crystal" (perfect truth) has zero entropy.
 * This is the target state of canonical compression.
 * 
 * In cognitive terms:
 * - The canonical form is the "ground state"
 * - It has minimal entropy (maximum compression)
 * - It cannot be simplified further
 */
export function checkThirdLaw(
  entropy: number,
  temperature: number
): { passed: boolean; reason: string } {
  // As temperature approaches minimum, entropy should approach minimum
  if (temperature <= THERMO_CONFIG.minTemperature * 2) {
    if (entropy > THERMO_CONFIG.minEntropy * 10) {
      return {
        passed: false,
        reason: `Third Law violation: At low temperature (${temperature.toFixed(4)}), entropy should be minimal but is ${entropy.toFixed(4)}`
      };
    }
  }
  
  // Check for impossible negative entropy
  if (entropy < 0) {
    return {
      passed: false,
      reason: `Third Law violation: Entropy cannot be negative (S=${entropy.toFixed(4)})`
    };
  }
  
  return {
    passed: true,
    reason: `Ground state constraints satisfied: S=${entropy.toFixed(4)}, T=${temperature.toFixed(4)}`
  };
}

/**
 * Check if a canonical form is at ground state.
 */
export function isGroundState(
  entropy: number,
  complexity: number
): boolean {
  return (
    entropy <= THERMO_CONFIG.minEntropy * 5 &&
    complexity <= 1.0
  );
}

// ═══════════════════════════════════════════════════════════════════
// UNIFIED THERMODYNAMIC VALIDATION
// ═══════════════════════════════════════════════════════════════════

/**
 * Full thermodynamic validation of a hypothesis.
 * 
 * Checks all four laws before allowing protein folding.
 * 
 * Note on Zeroth Law: The Zeroth Law (transitivity of equilibrium) applies
 * when comparing multiple hypotheses, not single-hypothesis validation.
 * Use validateZerothLawAcrossHypotheses() for batch comparison.
 */
export function validateThermodynamics(
  stateBefore: ThermodynamicState,
  stateAfter: ThermodynamicState,
  energetics: HypothesisEnergetics,
  equilibriumState?: ThermodynamicState
): ThermodynamicValidation {
  const violations: string[] = [];
  
  // ZEROTH LAW: Equilibrium (if comparison state provided)
  let law0: { passed: boolean; reason: string };
  if (equilibriumState) {
    const inEquilibrium = areInEquilibrium(stateAfter, equilibriumState);
    if (!inEquilibrium) {
      law0 = { 
        passed: false, 
        reason: `Zeroth Law warning: States not in equilibrium (T_after=${stateAfter.T.toFixed(4)}, T_ref=${equilibriumState.T.toFixed(4)})`
      };
      violations.push(law0.reason);
    } else {
      law0 = { passed: true, reason: 'Thermal equilibrium maintained' };
    }
  } else {
    law0 = { passed: true, reason: 'Zeroth Law: Use batch validation for transitivity checks' };
  }
  
  // FIRST LAW: Energy Conservation
  const law1 = checkFirstLaw(
    stateBefore,
    stateAfter,
    energetics.inputEnergy,
    energetics.workRequired
  );
  if (!law1.passed) violations.push(law1.reason);
  
  // SECOND LAW: Entropy Accounting
  const systemEntropyChange = stateAfter.S - stateBefore.S;
  const surroundingsEntropyChange = energetics.heatGenerated / Math.max(stateAfter.T, THERMO_CONFIG.minTemperature);
  const law2 = checkSecondLaw(systemEntropyChange, surroundingsEntropyChange);
  if (!law2.passed) violations.push(law2.reason);
  
  // THIRD LAW: Ground State
  const law3 = checkThirdLaw(stateAfter.S, stateAfter.T);
  if (!law3.passed) violations.push(law3.reason);
  
  return {
    valid: violations.length === 0,
    violations,
    law0,
    law1,
    law2,
    law3
  };
}

// ═══════════════════════════════════════════════════════════════════
// BIOLOGICAL PATHWAY CONSTRAINTS
// ═══════════════════════════════════════════════════════════════════

/**
 * Biological constraints derived from thermodynamics.
 * These prevent hallucination of impossible biology.
 */
export interface BiologicalConstraints {
  massConservation: boolean;
  energyConservation: boolean;
  reactionDirectionality: boolean;
  entropyProduction: boolean;
  groundStateStability: boolean;
  enzymeSpecificity: boolean;
  cellularCompartments: boolean;
  temporalCoherence: boolean;
}

/**
 * Validate biological pathway against thermodynamic constraints.
 */
export function validateBiologicalPathway(
  pathway: {
    inputs: string[];
    outputs: string[];
    deltaG: number;
    compartment: string;
    timeScale: string;
  }
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];
  
  // Mass conservation (rough check)
  if (pathway.inputs.length === 0 && pathway.outputs.length > 0) {
    violations.push('Mass violation: Outputs without inputs');
  }
  
  // Reaction directionality (ΔG < 0 for spontaneous)
  if (pathway.deltaG > 0) {
    violations.push(`Thermodynamic violation: ΔG=${pathway.deltaG} > 0, reaction is non-spontaneous`);
  }
  
  // Cellular compartment validation
  const validCompartments = ['cytoplasm', 'nucleus', 'mitochondria', 'er', 'golgi', 'membrane', 'extracellular'];
  if (!validCompartments.includes(pathway.compartment.toLowerCase())) {
    violations.push(`Compartment violation: "${pathway.compartment}" is not a valid cellular location`);
  }
  
  // Time scale coherence
  const validTimeScales = ['milliseconds', 'seconds', 'minutes', 'hours', 'days'];
  if (!validTimeScales.includes(pathway.timeScale.toLowerCase())) {
    violations.push(`Temporal violation: "${pathway.timeScale}" is not a valid biological time scale`);
  }
  
  return {
    valid: violations.length === 0,
    violations
  };
}

// ═══════════════════════════════════════════════════════════════════
// INTEGRATION WITH C_INV OPERATOR
// ═══════════════════════════════════════════════════════════════════

/**
 * Enhanced C_inv operator with thermodynamic validation.
 * 
 * This extends the existing constraint validator.
 * 
 * Energy Model:
 * - U_before = 1.0 (normalized initial semantic mass)
 * - Work W = metabolicCost (cognitive work expended)
 * - Heat Q = metabolicCost (information added equals work capacity)
 * - U_after = U_before + Q - W = 1.0 (energy is conserved when Q = W)
 */
export function C_inv_thermodynamic(
  hypothesis: {
    content: string;
    K_before: number;
    K_after: number;
    metabolicCost: number;
    temperature: number;
    pathway?: {
      inputs: string[];
      outputs: string[];
      deltaG: number;
      compartment: string;
      timeScale: string;
    };
  }
): {
  passed: boolean;
  thermodynamics: ThermodynamicValidation;
  biology?: { valid: boolean; violations: string[] };
  canFold: boolean;
} {
  // Validate inputs (NaN protection)
  const K_before = isNaN(hypothesis.K_before) ? 1.0 : hypothesis.K_before;
  const K_after = isNaN(hypothesis.K_after) ? 1.0 : hypothesis.K_after;
  const metabolicCost = isNaN(hypothesis.metabolicCost) ? 0 : Math.max(0, hypothesis.metabolicCost);
  const temperature = isNaN(hypothesis.temperature) || hypothesis.temperature <= 0 
    ? THERMO_CONFIG.minTemperature 
    : hypothesis.temperature;
  
  // Pre-check: Entropy reduction requires sufficient work (Second Law early check)
  const entropyReduction = K_before - K_after;
  const { minWorkRequired, carnotEfficiency } = computeEntropyCost(Math.max(0, entropyReduction), temperature);
  
  // Track if we have an entropy deficit before building states
  const hasEntropyDeficit = entropyReduction > 0 && metabolicCost < minWorkRequired - THERMO_CONFIG.energyTolerance;
  
  // Use the REQUIRED work for energy accounting when there's a deficit
  // This ensures the state reflects what SHOULD have been paid, not what was claimed
  const effectiveWork = hasEntropyDeficit ? minWorkRequired : metabolicCost;
  
  // Build thermodynamic states with consistent energy accounting
  // First Law: ΔU = Q - W
  // For a valid cognitive process: Q (info input) = W (work done) + waste
  const heatInput = effectiveWork + (effectiveWork * 0.2);  // Work plus overhead
  const workDone = effectiveWork;
  const wasteHeat = effectiveWork * 0.2;
  
  const stateBefore: ThermodynamicState = {
    U: 1.0,
    S: K_before,
    T: temperature,
    Q: 0,
    W: 0
  };
  
  // U_after = U_before + (heatInput - workDone) = 1.0 + 0.2*metabolicCost
  const stateAfter: ThermodynamicState = {
    U: 1.0 + (heatInput - workDone),  // Energy conserved: ΔU = Q - W
    S: K_after,
    T: temperature,
    Q: heatInput,
    W: workDone
  };
  
  const energetics: HypothesisEnergetics = {
    inputEnergy: heatInput,
    outputEnergy: 1.0,  // Output semantic content
    entropyChange: K_after - K_before,
    workRequired: workDone,
    heatGenerated: wasteHeat
  };
  
  // Thermodynamic validation with proper energetics
  const thermodynamics = validateThermodynamics(stateBefore, stateAfter, energetics);
  
  // Additional Second Law check: entropy reduction must be paid for
  const entropyCheck = validateEntropyAccounting(
    K_before,
    K_after,
    metabolicCost,
    temperature
  );
  
  if (!entropyCheck.passed && !thermodynamics.violations.includes(entropyCheck.reason)) {
    thermodynamics.violations.push(entropyCheck.reason);
    thermodynamics.valid = false;
    thermodynamics.law2 = entropyCheck;
  }
  
  // Biological validation (if pathway provided)
  let biology: { valid: boolean; violations: string[] } | undefined;
  if (hypothesis.pathway) {
    biology = validateBiologicalPathway(hypothesis.pathway);
  }
  
  // Can fold only if all validations pass
  const canFold = thermodynamics.valid && (!biology || biology.valid);
  
  return {
    passed: canFold,
    thermodynamics,
    biology,
    canFold
  };
}

/**
 * Validate Zeroth Law transitivity across a set of hypotheses.
 * 
 * This is called when comparing multiple hypotheses to ensure
 * semantic equivalence transitivity is not broken.
 */
export function validateZerothLawAcrossHypotheses(
  hypotheses: Array<{ id: string; targetBasin: string }>
): { passed: boolean; violations: string[] } {
  const violations: string[] = [];
  
  if (hypotheses.length < 3) {
    return { passed: true, violations: [] };
  }
  
  // Check transitivity for all triplets
  for (let i = 0; i < hypotheses.length - 2; i++) {
    for (let j = i + 1; j < hypotheses.length - 1; j++) {
      for (let k = j + 1; k < hypotheses.length; k++) {
        const result = checkZerothLaw(hypotheses[i], hypotheses[j], hypotheses[k]);
        if (!result.passed) {
          violations.push(`Transitivity broken: H[${hypotheses[i].id}], H[${hypotheses[j].id}], H[${hypotheses[k].id}]`);
        }
      }
    }
  }
  
  return {
    passed: violations.length === 0,
    violations
  };
}

// ═══════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════

export const ThermodynamicsEngine = {
  checkZerothLaw,
  areInEquilibrium,
  checkFirstLaw,
  computeHypothesisEnergetics,
  checkSecondLaw,
  computeEntropyCost,
  validateEntropyAccounting,
  checkThirdLaw,
  isGroundState,
  validateThermodynamics,
  validateBiologicalPathway,
  C_inv_thermodynamic,
  validateZerothLawAcrossHypotheses,
  THERMO_CONFIG
};
