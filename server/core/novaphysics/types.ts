/**
 * NovaPhysics Type Definitions
 * 
 * The Substrate (Σ⊕) defines the physics of existence:
 *   Σ⊕ = (L, E, T, R, Π)
 *   L — Law space (inviolable physical constraints)
 *   E — Energy manifold (conserved quantity)
 *   T — Temporal field (irreversible, monotonic time)
 *   R — Resistance field (external world pushback)
 *   Π — Policy space (admissible actions)
 */

export type Energy = number;

export type Timestamp = number;

export interface State {
  value: number;
  vector?: number[];
  timestamp: Timestamp;
}

export interface CognitiveOperation {
  type: string;
  flops: number;
  bytes: number;
  messages: number;
  stateChanges: number;
  duration: number;
}

export interface ResistanceSignal {
  predicted: number;
  actual: number;
  error: number;
  errorSquared: number;
}

export interface ResistanceTensor {
  entropy: number;
  temporal: number;
  scarcity: number;
  external: number;
  hardware: number;
  social?: number;
  market?: number;
}

export interface MetabolicCostResult {
  c: number;
  r_squared: number;
  omega: number;
  H: number;
  tensor?: ResistanceTensor;
}

export type ViolationSeverity = 'warning' | 'violation' | 'critical';

export interface ConstitutionalEvent {
  type: string;
  severity: ViolationSeverity;
  timestamp: Timestamp;
  source?: string;
  details?: string;
}

export type ProteinDomainType = 'cube' | 'semantic' | 'universal';

export interface MetabolicSnapshot {
  domain: ProteinDomainType;
  timestamp: Timestamp;
  H: number;
  c: number;
  r_squared: number;
  omega: number;
  proteinCount: number;
  avgMass: number;
  violationCount: number;
}
