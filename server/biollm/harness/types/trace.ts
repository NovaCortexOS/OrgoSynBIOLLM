import type { BioVesicleOut } from './vesicle';

export type TraceLevel = "off" | "basic" | "deep";

export interface HarnessInstrumentationConfig {
  traceId?: string;
  level: TraceLevel;
  redacted?: boolean;
}

export type HarnessStageName =
  | "helicase"
  | "ssb"
  | "primase"
  | "polymerase"
  | "proofreading"
  | "ligase"
  | "telomerase";

export type TraceVerdict = "APPROVE" | "VETO" | "FALLBACK" | "PENDING";

export interface StageSnapshot {
  stage: HarnessStageName;
  timestamp: number;
  
  inputHash?: string;
  outputHash?: string;
  
  inputPreview?: unknown;
  outputPreview?: unknown;
  
  verdictBefore?: TraceVerdict;
  verdictAfter?: TraceVerdict;
  
  hBefore?: number;
  hAfter?: number;
  
  warnings?: string[];
  violations?: string[];
  
  durationMs?: number;
  error?: string;
}

export interface EpisodeTrace {
  traceId: string;
  startedAt: number;
  endedAt?: number;
  
  domain?: string;
  callerId?: string;
  constitutionHash?: string;
  capabilityId?: string;
  
  stages: StageSnapshot[];
  
  finalVerdict?: "APPROVE" | "VETO" | "FALLBACK";
  finalReason?: string;
  
  wormId?: string;
  
  totalDurationMs?: number;
  stageCount: number;
  abortedAtStage?: HarnessStageName;
}

export interface NeuroCVTPRDebugResult {
  success: boolean;
  vesicleOut?: BioVesicleOut;
  trace: EpisodeTrace;
  error?: {
    stage: string;
    code: string;
    message: string;
  };
}
