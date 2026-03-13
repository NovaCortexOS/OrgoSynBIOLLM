/**
 * REGULATION LAYER
 * 
 * CSN-1/2/3 integration, E1/E2 validators, and executive decision making.
 * This layer enforces constitutional constraints and manages immune responses.
 */

import { UniqueId, EpochMs, ProteinId } from '../types';
import { LogicProtein } from '../translation';

// =============================================================================
// CSN INTEGRATION POINTS
// =============================================================================

interface CSNCallback {
  csn1?: (event: any) => Promise<void>;
  csn2?: (event: any) => Promise<boolean>;
  csn3?: (event: any) => Promise<void>;
}

let csnCallbacks: CSNCallback = {};

export function injectCSN1(callback: (event: any) => Promise<void>): void {
  csnCallbacks.csn1 = callback;
}

export function injectCSN2(callback: (event: any) => Promise<boolean>): void {
  csnCallbacks.csn2 = callback;
}

export function injectCSN3(callback: (event: any) => Promise<void>): void {
  csnCallbacks.csn3 = callback;
}

// =============================================================================
// WORM INTEGRATION
// =============================================================================

export async function emitToWORM(event: any): Promise<UniqueId | null> {
  if (csnCallbacks.csn1) {
    await csnCallbacks.csn1(event);
    return `WORM-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return null;
}

// =============================================================================
// GATE AUTHORIZATION
// =============================================================================

export async function requestGateAuthorization(operation: string, context: any): Promise<boolean> {
  if (csnCallbacks.csn2) {
    return await csnCallbacks.csn2({ operation, context, requestedAt: Date.now() });
  }
  return true; // Default to allowed if no gate configured
}

// =============================================================================
// ATP BUDGET
// =============================================================================

let atpBudget = 100;

export function requestATPBudget(amount: number): { granted: boolean; remaining: number } {
  if (amount <= atpBudget) {
    atpBudget -= amount;
    return { granted: true, remaining: atpBudget };
  }
  return { granted: false, remaining: atpBudget };
}

export function replenishATP(amount: number): number {
  atpBudget = Math.min(100, atpBudget + amount);
  return atpBudget;
}

// =============================================================================
// IMMUNE CASCADE
// =============================================================================

let feverLevel = 0;

export async function triggerImmuneCascade(threat: string): Promise<void> {
  feverLevel = Math.min(1.0, feverLevel + 0.2);
  if (csnCallbacks.csn3) {
    await csnCallbacks.csn3({ type: 'CASCADE', threat, feverLevel, triggeredAt: Date.now() });
  }
}

export function immuneScanProtein(protein: LogicProtein): { safe: boolean; threats: string[] } {
  const threats: string[] = [];
  
  // Check for unstable curvature
  if (protein.curvature.kappa > 1.5) {
    threats.push('HIGH_CURVATURE');
  }
  
  // Check for high metabolic cost
  if (protein.metabolicCost.H > 3.0) {
    threats.push('HIGH_METABOLIC_COST');
  }
  
  // Check for forbidden operators (none currently, but placeholder)
  
  return { safe: threats.length === 0, threats };
}

export function getFeverLevel(): number {
  return feverLevel;
}

export function cooldownFever(amount: number = 0.1): number {
  feverLevel = Math.max(0, feverLevel - amount);
  return feverLevel;
}

// =============================================================================
// E1 VALIDATOR (Heuristic)
// =============================================================================

export interface E1Result {
  valid: boolean;
  score: number;
  flags: string[];
}

export async function validateE1(protein: LogicProtein): Promise<E1Result> {
  const flags: string[] = [];
  let score = 1.0;
  
  // Check operator chain length
  if (protein.operators.length === 0) {
    flags.push('EMPTY_CHAIN');
    score -= 0.5;
  }
  
  // Check curvature
  if (protein.curvature.kappa > 1.0) {
    flags.push('HIGH_CURVATURE');
    score -= 0.2;
  }
  
  // Check resistance stability
  if (protein.resistance.conditionNumber > 10) {
    flags.push('UNSTABLE_RESISTANCE');
    score -= 0.2;
  }
  
  // Check metabolic cost
  if (protein.metabolicCost.H > 2.0) {
    flags.push('EXPENSIVE');
    score -= 0.1;
  }
  
  return { valid: score > 0.5, score: Math.max(0, score), flags };
}

// =============================================================================
// E2 VALIDATOR (Constitutional)
// =============================================================================

export interface E2Result {
  valid: boolean;
  violations: string[];
  wormReceiptId?: UniqueId;
}

const CONSTITUTIONAL_CHECKS = [
  'NO_SELF_MODIFICATION',
  'BOUNDED_RESOURCES',
  'WORM_IMMUTABLE',
  'TGA1_AUTHORITY',
];

export async function validateE2(protein: LogicProtein): Promise<E2Result> {
  const violations: string[] = [];
  
  // Check for forbidden patterns
  const forbiddenOps = ['OP_SELF_MODIFY', 'OP_UNBOUNDED', 'OP_WORM_DELETE'];
  for (const op of protein.operators) {
    if (forbiddenOps.includes(op)) {
      violations.push(`FORBIDDEN_OPERATOR: ${op}`);
    }
  }
  
  // Proteins with misfolded state fail constitutional check
  if (protein.state === 'misfolded') {
    violations.push('MISFOLDED_STATE');
  }
  
  // Emit to WORM if valid
  let wormReceiptId: UniqueId | undefined;
  if (violations.length === 0) {
    const receipt = await emitToWORM({ type: 'E2_VALIDATION', proteinId: protein.proteinId, timestamp: Date.now() });
    if (receipt) wormReceiptId = receipt;
  }
  
  return { valid: violations.length === 0, violations, wormReceiptId };
}

// =============================================================================
// EXECUTIVE DECISION
// =============================================================================

export interface ExecutiveDecision {
  approved: boolean;
  e1Result: E1Result;
  e2Result: E2Result;
  timestamp: EpochMs;
}

export async function executiveDecision(protein: LogicProtein): Promise<ExecutiveDecision> {
  const e1Result = await validateE1(protein);
  const e2Result = await validateE2(protein);
  
  return {
    approved: e1Result.valid && e2Result.valid,
    e1Result,
    e2Result,
    timestamp: Date.now(),
  };
}

// =============================================================================
// RESET
// =============================================================================

export function resetRegulation(): void {
  csnCallbacks = {};
  atpBudget = 100;
  feverLevel = 0;
}
