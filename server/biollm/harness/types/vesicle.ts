import type { AllowedCapability } from '../../constitutional/capability/types';

export type { AllowedCapability };

export interface CubePayload {
  command: 'scramble' | 'solve' | 'move' | 'status' | 'reset';
  scrambleMoves?: string[];
  targetState?: string;
}

export interface SemanticPayload {
  prompt: string;
  history?: string[];
  context?: Record<string, unknown>;
}

export type AuthorityType = 'TGA1_SESSION' | 'TGA1_SIGNED' | 'ANONYMOUS';

export interface VesicleAuthority {
  type: AuthorityType;
  sessionId?: string;
  signature?: string;
}

/**
 * Execution mode for the pipeline
 * 
 * EVAL: Deterministic execution, no learning, no state mutation
 *       - Uses seeded PRNG for reproducibility
 *       - Logs WORM receipts (audit trail)
 *       - Does NOT mutate mass registry, Hebbian weights, proteins
 * 
 * TRAIN: Learning enabled, controlled stochasticity allowed
 *        - May use Math.random() for exploration
 *        - Mutates mass registry, updates weights
 *        - Receipts flagged as TRAIN_MUTATION
 */
export type ExecutionMode = 'EVAL' | 'TRAIN';

export interface BioVesicleIn {
  id: string;
  timestamp: number;
  domain: 'cube' | 'semantic';
  payload: CubePayload | SemanticPayload;
  capabilityId: AllowedCapability;
  constitutionHash: string;
  ringLevel: 0 | 1 | 2 | 3;
  authority: VesicleAuthority;
  mode: ExecutionMode;
}

export interface CubeResponse {
  type: 'cube';
  moves?: string[];
  state?: unknown;
  message: string;
}

export interface SemanticResponse {
  type: 'semantic';
  text: string;
}

export interface VesicleMetrics {
  J1: number;
  J2: number;
  H: number;
  vetoCount: number;
  loopsDetected: number;
  repulsiveMassApplied: number;
}

export interface ConstitutionalVerdict {
  verdict: 'APPROVE' | 'VETO' | 'FALLBACK';
  violatedInvariants: string[];
  fallbackMode: boolean;
}

export interface WORMReceipt {
  contentHash: string;
  constitutionHash: string;
  receiptId: string;
}

export interface BioVesicleOut {
  id: string;
  response: CubeResponse | SemanticResponse;
  metrics: VesicleMetrics;
  constitutional: ConstitutionalVerdict;
  worm?: WORMReceipt;
}
