/**
 * N_F: Canonical Compression Operator
 * 
 * Compresses verbose derivation into minimal canonical form.
 * This is the "God's Number" - the shortest representation of the solution.
 * 
 * Mathematical definition:
 *   N_F: F_derived → F_canonical
 *   
 * Where:
 *   F_derived = Full derivation with all steps
 *   F_canonical = Minimum-energy, minimum-length representation
 *   
 * This is what gets stored as a Logic Protein.
 */

import { Derivation, MathematicalFormulation } from './derivation-lift';
import { Hypothesis } from './hypothesis-folder';

export interface CanonicalForm {
  id: string;
  hypothesisId: string;
  derivationId: string;
  compressedAt: Date;
  
  canonicalEquation: string;
  
  compressedVariables: CanonicalVariable[];
  
  compressionRatio: number;
  
  originalComplexity: number;
  canonicalComplexity: number;
  
  minimalPath: string[];
  
  proteinReady: boolean;
}

export interface CanonicalVariable {
  symbol: string;
  meaning: string;
  beta: number;
  critical: boolean;
}

function generateCanonicalId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 4);
  return `C_${timestamp}_${random}`;
}

function identifyCriticalVariables(
  formulation: MathematicalFormulation
): CanonicalVariable[] {
  const entries = Object.entries(formulation.coefficients);
  
  entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  
  const threshold = entries.length > 2 ? 
    Math.abs(entries[Math.floor(entries.length / 2)][1]) : 0;
  
  return entries.map(([symbol, beta], index) => ({
    symbol,
    meaning: formulation.variables[symbol] || symbol,
    beta,
    critical: Math.abs(beta) >= threshold || index < 2
  }));
}

function compressEquation(
  formulation: MathematicalFormulation,
  criticalVars: CanonicalVariable[]
): string {
  const critical = criticalVars.filter(v => v.critical);
  
  const parts = formulation.equation.split('=');
  const lhs = parts[0].trim();
  
  const terms = critical.map(v => {
    const sign = v.beta >= 0 ? '+' : '';
    return `${sign}β${critical.indexOf(v) + 1}(${v.meaning})`;
  });
  
  if (terms.length === 0) {
    return `${lhs} = ∅`;
  }
  
  const rhs = terms.join(' ');
  return `${lhs} = ${rhs.startsWith('+') ? rhs.slice(1) : rhs}`;
}

function extractMinimalPath(derivation: Derivation): string[] {
  const path: string[] = [];
  
  const criticalSteps = derivation.steps
    .filter(s => s.kContribution > 0.1)
    .sort((a, b) => b.kContribution - a.kContribution);
  
  for (const step of criticalSteps) {
    if (!path.includes(step.input)) {
      path.push(step.input);
    }
    if (!path.includes(step.output)) {
      path.push(step.output);
    }
  }
  
  return path;
}

function calculateCanonicalComplexity(
  originalComplexity: number,
  criticalVarCount: number,
  pathLength: number
): number {
  return Math.log2(1 + criticalVarCount) * Math.log2(1 + pathLength);
}

export function compressToCanonical(
  hypothesis: Hypothesis,
  derivation: Derivation
): CanonicalForm {
  const id = generateCanonicalId();
  
  const primaryFormulation = derivation.formulations[0];
  const compressedVariables = identifyCriticalVariables(primaryFormulation);
  
  const canonicalEquation = compressEquation(primaryFormulation, compressedVariables);
  
  const minimalPath = extractMinimalPath(derivation);
  
  const originalComplexity = derivation.derivationComplexity;
  const canonicalComplexity = calculateCanonicalComplexity(
    originalComplexity,
    compressedVariables.filter(v => v.critical).length,
    minimalPath.length
  );
  
  const compressionRatio = canonicalComplexity > 0 ? 
    originalComplexity / canonicalComplexity : 1;
  
  const proteinReady = compressionRatio >= 1.5 && 
    compressedVariables.filter(v => v.critical).length >= 1;
  
  return {
    id,
    hypothesisId: hypothesis.id,
    derivationId: derivation.hypothesisId,
    compressedAt: new Date(),
    canonicalEquation,
    compressedVariables,
    compressionRatio,
    originalComplexity,
    canonicalComplexity,
    minimalPath,
    proteinReady
  };
}

export function formatCanonicalForm(canonical: CanonicalForm): string {
  const lines: string[] = [];
  
  lines.push('╔═══════════════════════════════════════════════════════════╗');
  lines.push('║             CANONICAL FORM                                ║');
  lines.push('╠═══════════════════════════════════════════════════════════╣');
  lines.push(`║  ${canonical.canonicalEquation.padEnd(55)} ║`);
  lines.push('╠═══════════════════════════════════════════════════════════╣');
  
  lines.push('║  VARIABLES:                                               ║');
  for (const v of canonical.compressedVariables.filter(v => v.critical)) {
    const entry = `  β = ${v.beta.toFixed(3)} : ${v.meaning}`;
    lines.push(`║  ${entry.padEnd(55)} ║`);
  }
  
  lines.push('╠═══════════════════════════════════════════════════════════╣');
  lines.push(`║  Path: ${canonical.minimalPath.join(' → ').substring(0, 47).padEnd(49)} ║`);
  lines.push(`║  Compression: ${canonical.compressionRatio.toFixed(2)}x`.padEnd(60) + '║');
  lines.push(`║  Protein Ready: ${canonical.proteinReady ? 'YES' : 'NO'}`.padEnd(60) + '║');
  lines.push('╚═══════════════════════════════════════════════════════════╝');
  
  return lines.join('\n');
}

export function toProteinPayload(canonical: CanonicalForm): {
  signature: string;
  equation: string;
  variables: Record<string, number>;
  path: string[];
} {
  const variables: Record<string, number> = {};
  for (const v of canonical.compressedVariables.filter(v => v.critical)) {
    variables[v.meaning] = v.beta;
  }
  
  return {
    signature: canonical.id,
    equation: canonical.canonicalEquation,
    variables,
    path: canonical.minimalPath
  };
}
