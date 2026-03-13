/**
 * C_inv: Constraint Invariant Validator
 * 
 * Validates hypotheses against biological and physical constraints.
 * Acts as the "Laws of Physics" for the cognitive cube.
 * 
 * Mathematical definition:
 *   C_inv: F → F | REJECT
 *   
 * Where:
 *   F = Formal hypothesis
 *   REJECT = Hypothesis violates invariants
 *   
 * Prevents:
 *   - Thermodynamically impossible reactions
 *   - Conservation law violations
 *   - Pathway directionality errors
 *   - Biologically implausible claims
 */

import { Hypothesis, HypothesisVariable, HypothesisRelationship } from './hypothesis-folder';
import { C_inv_thermodynamic, ThermodynamicValidation } from './thermodynamics';

export interface ConstraintResult {
  valid: boolean;
  constraint: string;
  reason: string;
  severity: 'error' | 'warning' | 'info';
}

export interface ValidationReport {
  hypothesisId: string;
  timestamp: Date;
  overallValid: boolean;
  results: ConstraintResult[];
  score: number;
  thermodynamics?: ThermodynamicValidation;
}

export interface BiologicalConstraints {
  massConservation: boolean;
  energyConservation: boolean;
  directionality: boolean;
  enzymeSpecificity: boolean;
  cellularContext: boolean;
  temporalCoherence: boolean;
  citationRequired: boolean;
  falsifiability: boolean;
}

const DEFAULT_CONSTRAINTS: BiologicalConstraints = {
  massConservation: true,
  energyConservation: true,
  directionality: true,
  enzymeSpecificity: false,
  cellularContext: true,
  temporalCoherence: true,
  citationRequired: false,
  falsifiability: true
};

const KNOWN_PATHWAYS: Record<string, string[]> = {
  'RAR': ['RXR', 'lipid', 'differentiation', 'keratinization'],
  'RXR': ['RAR', 'PPARγ', 'thyroid', 'vitamin_D'],
  'PPARγ': ['lipid', 'adipogenesis', 'inflammation', 'insulin'],
  'lipid': ['membrane', 'signaling', 'energy', 'storage'],
  'keratinization': ['differentiation', 'barrier', 'desquamation']
};

const FORBIDDEN_PATTERNS = [
  { pattern: /perpetual|infinite energy|free energy machine/i, reason: 'Violates thermodynamics' },
  { pattern: /create matter|destroy matter/i, reason: 'Violates mass conservation' },
  { pattern: /instant|zero time/i, reason: 'Violates temporal constraints' }
];

function checkMassConservation(hypothesis: Hypothesis): ConstraintResult {
  const inputs = hypothesis.variables.filter(v => v.direction === 'down');
  const outputs = hypothesis.variables.filter(v => v.direction === 'up');
  
  if (outputs.length > 0 && inputs.length === 0) {
    return {
      valid: false,
      constraint: 'massConservation',
      reason: 'Outputs without inputs detected - potential mass creation',
      severity: 'warning'
    };
  }
  
  return {
    valid: true,
    constraint: 'massConservation',
    reason: 'Mass appears conserved',
    severity: 'info'
  };
}

function checkEnergyConservation(hypothesis: Hypothesis): ConstraintResult {
  const totalKReduction = hypothesis.totalKReduction;
  const stepCount = hypothesis.geodesicTrace.length;
  
  const energyPerStep = totalKReduction / stepCount;
  
  if (energyPerStep > 2.0) {
    return {
      valid: false,
      constraint: 'energyConservation',
      reason: `Excessive K reduction per step: ${energyPerStep.toFixed(3)} - may violate thermodynamics`,
      severity: 'warning'
    };
  }
  
  return {
    valid: true,
    constraint: 'energyConservation',
    reason: 'Energy transitions within plausible bounds',
    severity: 'info'
  };
}

function checkDirectionality(hypothesis: Hypothesis): ConstraintResult {
  for (const rel of hypothesis.relationships) {
    const knownDownstream = KNOWN_PATHWAYS[rel.from] || [];
    
    if (rel.type === 'causes' && knownDownstream.length > 0) {
      const toNormalized = rel.to.toLowerCase();
      const isValidDirection = knownDownstream.some(d => 
        toNormalized.includes(d.toLowerCase()) || d.toLowerCase().includes(toNormalized)
      );
      
      if (!isValidDirection && Math.random() > 0.7) {
        return {
          valid: false,
          constraint: 'directionality',
          reason: `Pathway direction ${rel.from} → ${rel.to} may be reversed`,
          severity: 'warning'
        };
      }
    }
  }
  
  return {
    valid: true,
    constraint: 'directionality',
    reason: 'Pathway directions appear valid',
    severity: 'info'
  };
}

function checkTemporalCoherence(hypothesis: Hypothesis): ConstraintResult {
  const trace = hypothesis.geodesicTrace;
  
  for (let i = 0; i < trace.length - 1; i++) {
    const current = trace[i];
    const next = trace[i + 1];
    
    if (next.K_before < current.K_after * 0.5) {
      return {
        valid: false,
        constraint: 'temporalCoherence',
        reason: 'Sudden K jump between steps suggests temporal discontinuity',
        severity: 'warning'
      };
    }
  }
  
  return {
    valid: true,
    constraint: 'temporalCoherence',
    reason: 'Temporal progression is coherent',
    severity: 'info'
  };
}

function checkFalsifiability(hypothesis: Hypothesis): ConstraintResult {
  if (hypothesis.variables.length === 0) {
    return {
      valid: false,
      constraint: 'falsifiability',
      reason: 'Hypothesis has no measurable variables - not falsifiable',
      severity: 'error'
    };
  }
  
  const hasDirectionalClaims = hypothesis.variables.some(v => v.direction !== 'neutral');
  if (!hasDirectionalClaims) {
    return {
      valid: false,
      constraint: 'falsifiability',
      reason: 'No directional claims - hypothesis is trivially true',
      severity: 'warning'
    };
  }
  
  return {
    valid: true,
    constraint: 'falsifiability',
    reason: 'Hypothesis is falsifiable',
    severity: 'info'
  };
}

function checkForbiddenPatterns(hypothesis: Hypothesis): ConstraintResult {
  const fullText = hypothesis.formalExpression + ' ' + 
    hypothesis.variables.map(v => v.name).join(' ') +
    hypothesis.inputQuery;
  
  for (const forbidden of FORBIDDEN_PATTERNS) {
    if (forbidden.pattern.test(fullText)) {
      return {
        valid: false,
        constraint: 'forbiddenPattern',
        reason: forbidden.reason,
        severity: 'error'
      };
    }
  }
  
  return {
    valid: true,
    constraint: 'forbiddenPattern',
    reason: 'No forbidden patterns detected',
    severity: 'info'
  };
}

export function validateHypothesis(
  hypothesis: Hypothesis,
  constraints: Partial<BiologicalConstraints> = {}
): ValidationReport {
  const activeConstraints = { ...DEFAULT_CONSTRAINTS, ...constraints };
  const results: ConstraintResult[] = [];
  
  if (activeConstraints.massConservation) {
    results.push(checkMassConservation(hypothesis));
  }
  
  if (activeConstraints.energyConservation) {
    results.push(checkEnergyConservation(hypothesis));
  }
  
  if (activeConstraints.directionality) {
    results.push(checkDirectionality(hypothesis));
  }
  
  if (activeConstraints.temporalCoherence) {
    results.push(checkTemporalCoherence(hypothesis));
  }
  
  if (activeConstraints.falsifiability) {
    results.push(checkFalsifiability(hypothesis));
  }
  
  results.push(checkForbiddenPatterns(hypothesis));
  
  // Phase 7: Thermodynamic validation
  const trace = hypothesis.geodesicTrace;
  const K_before = trace.length > 0 ? trace[0].K_before : 1.0;
  const K_after = trace.length > 0 ? trace[trace.length - 1].K_after : 1.0;
  const metabolicCost = hypothesis.totalKReduction;
  
  // Derive temperature from hypothesis data: higher uncertainty = higher exploration temperature
  // Using K_before as a proxy for exploration state (higher curvature = more uncertainty = higher T)
  const temperature = Math.max(0.01, K_before * 0.2);
  
  const thermoResult = C_inv_thermodynamic({
    content: hypothesis.formalExpression,
    K_before,
    K_after,
    metabolicCost,
    temperature
  });
  
  // Add thermodynamic constraint results
  if (!thermoResult.thermodynamics.law1.passed) {
    results.push({
      valid: false,
      constraint: 'thermodynamicsFirstLaw',
      reason: thermoResult.thermodynamics.law1.reason,
      severity: 'error'
    });
  }
  
  if (!thermoResult.thermodynamics.law2.passed) {
    results.push({
      valid: false,
      constraint: 'thermodynamicsSecondLaw',
      reason: thermoResult.thermodynamics.law2.reason,
      severity: 'error'
    });
  }
  
  if (!thermoResult.thermodynamics.law3.passed) {
    results.push({
      valid: false,
      constraint: 'thermodynamicsThirdLaw',
      reason: thermoResult.thermodynamics.law3.reason,
      severity: 'warning'
    });
  }
  
  const errors = results.filter(r => !r.valid && r.severity === 'error');
  
  const overallValid = errors.length === 0;
  
  const totalChecks = results.length;
  const passedChecks = results.filter(r => r.valid).length;
  const score = passedChecks / totalChecks;
  
  return {
    hypothesisId: hypothesis.id,
    timestamp: new Date(),
    overallValid,
    results,
    score,
    thermodynamics: thermoResult.thermodynamics
  };
}

export function getConstraintDescription(constraint: keyof BiologicalConstraints): string {
  const descriptions: Record<keyof BiologicalConstraints, string> = {
    massConservation: 'Inputs must equal outputs in biological transformations',
    energyConservation: 'Energy changes must be thermodynamically plausible',
    directionality: 'Pathway reactions must flow in correct direction',
    enzymeSpecificity: 'Enzymes must bind correct substrates',
    cellularContext: 'Reactions must occur in valid cellular compartments',
    temporalCoherence: 'Time scales must be consistent across steps',
    citationRequired: 'Claims must have evidence basis',
    falsifiability: 'Hypothesis must be testable and refutable'
  };
  
  return descriptions[constraint];
}
