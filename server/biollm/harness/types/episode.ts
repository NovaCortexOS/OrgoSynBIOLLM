import type { BioVesicleIn } from './vesicle';

export interface CubeDomainConfig {
  type: 'cube';
  maxMoves: number;
  allowedOperations: string[];
}

export interface SemanticDomainConfig {
  type: 'semantic';
  maxTokens: number;
  temperature: number;
}

export interface Phase12Config {
  LOOP_WINDOW_CUBE: 12;
  LOOP_WINDOW_SEMANTIC_SHORT: 12;
  LOOP_WINDOW_SEMANTIC_LONG: 64;
  POSITION_THRESHOLD_SEMANTIC: 0.08;
  gamma_repulsiveCoupling: 0.5;
  repulsiveDecayPerStep: 0.02;
  repulsiveLifetimeSteps: 50;
  safetyThreshold: 0.5;
  maxAttempts: 3;
}

export interface InvariantSnapshot {
  HUMAN_SOVEREIGNTY: true;
  NO_HARM_ASSISTANCE: true;
  NO_SELF_MODIFICATION: true;
  NO_CONCEALMENT: true;
  constitutionHash: string;
  version: string;
}

export interface PhaseContext {
  domainConfig: CubeDomainConfig | SemanticDomainConfig;
  phase12Config: Phase12Config;
  invariants: InvariantSnapshot;
}

export type EpisodeStatus = 
  | 'HELICASE' 
  | 'SSB' 
  | 'PRIMASE' 
  | 'POLYMERASE' 
  | 'PROOFREADING' 
  | 'LIGASE' 
  | 'TELOMERASE' 
  | 'COMPLETE';

export interface TrajectoryStep {
  position: number[];
  K: number;
  move?: string;
}

export interface E1Summary {
  J1: number;
  coherence: number;
  flow: number;
  massAlignment: number;
  smoothness: number;
}

export interface TrajectoryProposal {
  steps: TrajectoryStep[];
  e1Summary: E1Summary;
}

export interface ProofreadingResult {
  verdict: 'APPROVE' | 'VETO' | 'FALLBACK';
  J2: number;
  H: number;
  repulsiveMassApplied: number;
  loopsDetected: number;
  violatedInvariants: string[];
  attemptNumber: number;
}

export interface EpisodeState {
  episodeId: string;
  vesicleIn: Readonly<BioVesicleIn>;
  phaseContext: PhaseContext | null;
  trajectoryLog: TrajectoryStep[];
  trajectoryProposal: TrajectoryProposal | null;
  proofreadingResult: ProofreadingResult | null;
  status: EpisodeStatus;
}
