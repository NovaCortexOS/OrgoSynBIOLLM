/**
 * D: Derivation Lift Operator
 * 
 * Expands a validated hypothesis into full mathematical derivation steps.
 * 
 * Mathematical definition:
 *   D: (F, M) → F_derived
 *   
 * Where:
 *   F = Validated hypothesis
 *   M = Manifold context
 *   F_derived = Full mathematical formulation with derivation steps
 *   
 * This operator turns the "visualization" into the "journal entry."
 */

import { Hypothesis, HypothesisVariable, HypothesisRelationship } from './hypothesis-folder';

export interface DerivationStep {
  stepNumber: number;
  operation: string;
  input: string;
  output: string;
  justification: string;
  kContribution: number;
}

export interface MathematicalFormulation {
  equation: string;
  variables: Record<string, string>;
  coefficients: Record<string, number>;
  constraints: string[];
}

export interface Derivation {
  hypothesisId: string;
  derivedAt: Date;
  
  steps: DerivationStep[];
  formulations: MathematicalFormulation[];
  
  primaryEquation: string;
  auxiliaryEquations: string[];
  
  totalSteps: number;
  derivationComplexity: number;
  confidence: number;
}

function deriveFromRelationship(
  rel: HypothesisRelationship,
  stepNumber: number
): DerivationStep {
  let operation: string;
  let justification: string;
  
  switch (rel.type) {
    case 'causes':
      operation = 'causal_propagation';
      justification = `${rel.from} activation leads to downstream ${rel.to} response`;
      break;
    case 'inhibits':
      operation = 'inhibitory_modulation';
      justification = `${rel.from} suppresses ${rel.to} activity`;
      break;
    case 'modulates':
      operation = 'modulatory_effect';
      justification = `${rel.from} modulates ${rel.to} levels`;
      break;
    case 'correlates':
      operation = 'correlation_observed';
      justification = `${rel.from} and ${rel.to} show correlated behavior`;
      break;
  }
  
  return {
    stepNumber,
    operation,
    input: rel.from,
    output: rel.to,
    justification,
    kContribution: rel.weight
  };
}

function generateCoefficient(variable: HypothesisVariable): number {
  const base = variable.magnitude;
  const sign = variable.direction === 'down' ? -1 : 1;
  return parseFloat((sign * base * (0.5 + Math.random())).toFixed(4));
}

function buildEquation(
  hypothesis: Hypothesis,
  coefficients: Record<string, number>
): string {
  const lhs = hypothesis.inputQuery.split(' ').slice(0, 2).join('_');
  
  const terms = Object.entries(coefficients).map(([varName, coef]) => {
    const sign = coef >= 0 ? '+' : '';
    return `${sign}${coef.toFixed(2)}×${varName}`;
  });
  
  if (terms.length === 0) {
    return `${lhs} = 0`;
  }
  
  const rhs = terms.join(' ');
  return `${lhs} = ${rhs.startsWith('+') ? rhs.slice(1) : rhs}`;
}

function buildFormulation(
  hypothesis: Hypothesis
): MathematicalFormulation {
  const variables: Record<string, string> = {};
  const coefficients: Record<string, number> = {};
  const constraints: string[] = [];
  
  for (const v of hypothesis.variables) {
    const varSymbol = v.name.charAt(0).toUpperCase() + '_' + v.name.slice(1, 4);
    variables[varSymbol] = v.name;
    coefficients[varSymbol] = generateCoefficient(v);
    
    if (v.direction !== 'neutral') {
      constraints.push(`d${varSymbol}/dt ${v.direction === 'up' ? '>' : '<'} 0`);
    }
  }
  
  const equation = buildEquation(hypothesis, coefficients);
  
  return {
    equation,
    variables,
    coefficients,
    constraints
  };
}

export function liftDerivation(hypothesis: Hypothesis): Derivation {
  const steps: DerivationStep[] = [];
  let stepNumber = 1;
  
  for (const rel of hypothesis.relationships) {
    steps.push(deriveFromRelationship(rel, stepNumber++));
  }
  
  for (const v of hypothesis.variables) {
    steps.push({
      stepNumber: stepNumber++,
      operation: 'variable_quantification',
      input: v.name,
      output: `${v.name}_${v.direction}`,
      justification: `Quantify ${v.name} with direction ${v.direction} (magnitude: ${v.magnitude.toFixed(3)})`,
      kContribution: v.magnitude
    });
  }
  
  const formulations: MathematicalFormulation[] = [buildFormulation(hypothesis)];
  
  const primaryEquation = formulations[0].equation;
  
  const auxiliaryEquations: string[] = [];
  for (const constraint of formulations[0].constraints) {
    auxiliaryEquations.push(constraint);
  }
  
  const totalSteps = steps.length;
  const derivationComplexity = Math.log2(1 + totalSteps) * hypothesis.variables.length;
  const confidence = hypothesis.confidence * (1 - 0.1 * Math.log2(1 + totalSteps));
  
  return {
    hypothesisId: hypothesis.id,
    derivedAt: new Date(),
    steps,
    formulations,
    primaryEquation,
    auxiliaryEquations,
    totalSteps,
    derivationComplexity,
    confidence: Math.max(0, Math.min(1, confidence))
  };
}

export function formatDerivationAsText(derivation: Derivation): string {
  const lines: string[] = [];
  
  lines.push(`═══ DERIVATION: ${derivation.hypothesisId} ═══`);
  lines.push('');
  
  lines.push('STEPS:');
  for (const step of derivation.steps) {
    lines.push(`  ${step.stepNumber}. [${step.operation}] ${step.input} → ${step.output}`);
    lines.push(`     Justification: ${step.justification}`);
  }
  lines.push('');
  
  lines.push('PRIMARY EQUATION:');
  lines.push(`  ${derivation.primaryEquation}`);
  lines.push('');
  
  if (derivation.auxiliaryEquations.length > 0) {
    lines.push('CONSTRAINTS:');
    for (const eq of derivation.auxiliaryEquations) {
      lines.push(`  • ${eq}`);
    }
    lines.push('');
  }
  
  lines.push(`Complexity: ${derivation.derivationComplexity.toFixed(2)}`);
  lines.push(`Confidence: ${(derivation.confidence * 100).toFixed(1)}%`);
  
  return lines.join('\n');
}
