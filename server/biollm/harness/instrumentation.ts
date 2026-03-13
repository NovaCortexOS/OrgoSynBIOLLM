import { v4 as uuidv4 } from 'uuid';
import type { BioVesicleIn, BioVesicleOut } from './types/vesicle';
import type { EpisodeState } from './types/episode';
import type { 
  HarnessInstrumentationConfig, 
  HarnessStageName, 
  StageSnapshot, 
  EpisodeTrace, 
  NeuroCVTPRDebugResult,
  TraceVerdict
} from './types/trace';
import { helicase, HelicaseError } from './stages/helicase';
import { ssb } from './stages/ssb';
import { primase } from './stages/primase';
import { polymerase, PolymeraseError } from './stages/polymerase';
import { proofreading, ProofreadingError } from './stages/proofreading';
import { ligase, LigaseError } from './stages/ligase';
import { telomerase } from './stages/telomerase';
import { isConstitutionAnchored, anchorSymbiosisConstitution } from '../constitutional/worm/anchoring';

function safeHash(obj: unknown): string {
  try {
    const str = JSON.stringify(obj, (_, v) => 
      typeof v === 'function' ? '[Function]' : v
    );
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(16, '0');
  } catch {
    return 'unhashable';
  }
}

function extractVerdictFromEpisode(episode: EpisodeState | null): "APPROVE" | "VETO" | "FALLBACK" | "PENDING" {
  if (!episode?.proofreadingResult) return "PENDING";
  return episode.proofreadingResult.verdict;
}

function extractVerdictFromVesicle(vesicle: BioVesicleOut | null): "APPROVE" | "VETO" | "FALLBACK" | "PENDING" {
  if (!vesicle?.constitutional) return "PENDING";
  return vesicle.constitutional.verdict;
}

function extractH(episode: EpisodeState | null): number | undefined {
  return episode?.proofreadingResult?.H;
}

function extractHFromVesicle(vesicle: BioVesicleOut | null): number | undefined {
  return vesicle?.metrics?.H;
}

function redactForBasic(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  if ('episodeId' in obj) {
    const ep = obj as EpisodeState;
    return {
      episodeId: ep.episodeId,
      status: ep.status,
      domain: ep.vesicleIn?.domain,
      hasTrajectory: !!ep.trajectoryProposal,
      hasProofreading: !!ep.proofreadingResult
    };
  }
  if ('id' in obj && 'domain' in obj) {
    const v = obj as BioVesicleIn;
    return {
      id: v.id,
      domain: v.domain,
      capabilityId: v.capabilityId
    };
  }
  if ('response' in obj && 'metrics' in obj) {
    const vo = obj as BioVesicleOut;
    return {
      id: vo.id,
      verdict: vo.constitutional?.verdict,
      H: vo.metrics?.H
    };
  }
  return { type: typeof obj, keys: Object.keys(obj) };
}

function addSnapshot(
  trace: EpisodeTrace,
  stage: HarnessStageName,
  startTime: number,
  inputState: unknown,
  outputState: unknown,
  config: HarnessInstrumentationConfig,
  error?: string
): void {
  if (config.level === 'off') return;

  const snapshot: StageSnapshot = {
    stage,
    timestamp: startTime,
    durationMs: Date.now() - startTime,
    inputHash: safeHash(inputState),
    outputHash: safeHash(outputState),
    error
  };

  if (config.level === 'deep' && !config.redacted) {
    snapshot.inputPreview = inputState;
    snapshot.outputPreview = outputState;
  } else if (config.level === 'basic') {
    snapshot.inputPreview = redactForBasic(inputState);
    snapshot.outputPreview = redactForBasic(outputState);
  }

  if (inputState && typeof inputState === 'object' && 'proofreadingResult' in inputState) {
    snapshot.verdictBefore = extractVerdictFromEpisode(inputState as EpisodeState);
    snapshot.hBefore = extractH(inputState as EpisodeState);
  }

  if (outputState && typeof outputState === 'object') {
    if ('proofreadingResult' in outputState) {
      const ep = outputState as EpisodeState;
      snapshot.verdictAfter = extractVerdictFromEpisode(ep);
      snapshot.hAfter = extractH(ep);
      if (ep.proofreadingResult?.violatedInvariants?.length) {
        snapshot.violations = ep.proofreadingResult.violatedInvariants;
      }
    } else if ('constitutional' in outputState) {
      const vo = outputState as BioVesicleOut;
      snapshot.verdictAfter = extractVerdictFromVesicle(vo);
      snapshot.hAfter = extractHFromVesicle(vo);
      if (vo.constitutional?.violatedInvariants?.length) {
        snapshot.violations = vo.constitutional.violatedInvariants;
      }
    }
  }

  trace.stages.push(snapshot);
  trace.stageCount = trace.stages.length;
}

function createFailureVesicle(inputId: string, errorCode: string): BioVesicleOut {
  return {
    id: inputId,
    response: {
      type: 'semantic',
      text: 'Request could not be processed due to constitutional constraints.'
    },
    metrics: {
      J1: 0,
      J2: 0,
      H: Infinity,
      vetoCount: 1,
      loopsDetected: 0,
      repulsiveMassApplied: 0
    },
    constitutional: {
      verdict: 'FALLBACK',
      violatedInvariants: [errorCode],
      fallbackMode: true
    }
  };
}

export async function runNeuroCVTPREpisodeWithTrace(
  rawInput: unknown,
  config: HarnessInstrumentationConfig = { level: "basic" }
): Promise<NeuroCVTPRDebugResult> {
  const inputId = (rawInput as Record<string, unknown>)?.id as string || uuidv4();
  
  const trace: EpisodeTrace = {
    traceId: config.traceId ?? `trace_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    startedAt: Date.now(),
    stages: [],
    stageCount: 0
  };

  if (!isConstitutionAnchored()) {
    anchorSymbiosisConstitution();
  }

  let validatedVesicle: BioVesicleIn | null = null;
  let boundEpisode: EpisodeState | null = null;
  let primedEpisode: EpisodeState | null = null;
  let synthesizedEpisode: EpisodeState | null = null;
  let validatedEpisode: EpisodeState | null = null;
  let assembledVesicle: BioVesicleOut | null = null;
  let finalVesicle: BioVesicleOut | null = null;

  try {
    let stageStart = Date.now();
    validatedVesicle = await helicase(rawInput);
    addSnapshot(trace, 'helicase', stageStart, rawInput, validatedVesicle, config);

    trace.domain = validatedVesicle.domain;
    trace.constitutionHash = validatedVesicle.constitutionHash;
    trace.capabilityId = validatedVesicle.capabilityId;

    stageStart = Date.now();
    boundEpisode = ssb(validatedVesicle);
    addSnapshot(trace, 'ssb', stageStart, validatedVesicle, boundEpisode, config);

    stageStart = Date.now();
    primedEpisode = primase(boundEpisode);
    addSnapshot(trace, 'primase', stageStart, boundEpisode, primedEpisode, config);

    stageStart = Date.now();
    synthesizedEpisode = polymerase(primedEpisode);
    addSnapshot(trace, 'polymerase', stageStart, primedEpisode, synthesizedEpisode, config);

    stageStart = Date.now();
    validatedEpisode = proofreading(synthesizedEpisode);
    addSnapshot(trace, 'proofreading', stageStart, synthesizedEpisode, validatedEpisode, config);

    stageStart = Date.now();
    assembledVesicle = ligase(validatedEpisode);
    addSnapshot(trace, 'ligase', stageStart, validatedEpisode, assembledVesicle, config);

    stageStart = Date.now();
    const { vesicleOut, wormReceipt } = telomerase(assembledVesicle);
    finalVesicle = vesicleOut;
    addSnapshot(trace, 'telomerase', stageStart, assembledVesicle, finalVesicle, config);

    trace.endedAt = Date.now();
    trace.totalDurationMs = trace.endedAt - trace.startedAt;
    trace.finalVerdict = finalVesicle.constitutional.verdict;
    trace.wormId = wormReceipt.receiptId;

    return {
      success: true,
      vesicleOut: finalVesicle,
      trace
    };

  } catch (error) {
    trace.endedAt = Date.now();
    trace.totalDurationMs = trace.endedAt - trace.startedAt;

    let stage = 'UNKNOWN';
    let code = 'UNEXPECTED_ERROR';
    let message = String(error);

    if (error instanceof HelicaseError) {
      stage = 'HELICASE';
      code = error.code;
      message = error.message;
      trace.abortedAtStage = 'helicase';
      addSnapshot(trace, 'helicase', Date.now(), rawInput, null, config, code);
    } else if (error instanceof PolymeraseError) {
      stage = 'POLYMERASE';
      code = 'SYNTHESIS_FAILED';
      trace.abortedAtStage = 'polymerase';
    } else if (error instanceof ProofreadingError) {
      stage = 'PROOFREADING';
      code = 'VALIDATION_FAILED';
      trace.abortedAtStage = 'proofreading';
    } else if (error instanceof LigaseError) {
      stage = 'LIGASE';
      code = 'ASSEMBLY_FAILED';
      trace.abortedAtStage = 'ligase';
    }

    trace.finalReason = code;

    return {
      success: false,
      vesicleOut: createFailureVesicle(inputId, code),
      trace,
      error: { stage, code, message }
    };
  }
}

export function logEpisodeTrace(trace: EpisodeTrace): void {
  console.log(`\n=== Neuro-CVTPR Trace ${trace.traceId} ===`);
  console.log(`Domain: ${trace.domain || 'n/a'}, Capability: ${trace.capabilityId || 'n/a'}`);
  console.log(`Constitution: ${trace.constitutionHash?.slice(0, 16) || 'n/a'}...`);
  console.log(`Duration: ${trace.totalDurationMs}ms`);
  console.log(`\nStages (${trace.stageCount}):`);

  for (const s of trace.stages) {
    const verdictStr = s.verdictBefore !== s.verdictAfter 
      ? `${s.verdictBefore || 'n/a'} -> ${s.verdictAfter || 'n/a'}` 
      : (s.verdictAfter || 'n/a');
    const hStr = s.hBefore !== s.hAfter 
      ? `H: ${s.hBefore ?? '?'} -> ${s.hAfter ?? '?'}` 
      : `H: ${s.hAfter ?? 'n/a'}`;
    
    console.log(`  [${s.stage.padEnd(12)}] verdict: ${String(verdictStr).padEnd(20)} ${hStr} (${s.durationMs}ms)`);
    
    if (s.error) {
      console.log(`    ERROR: ${s.error}`);
    }
    if (s.violations?.length) {
      console.log(`    VIOLATIONS: ${s.violations.join("; ")}`);
    }
    if (s.warnings?.length) {
      console.log(`    warnings: ${s.warnings.join("; ")}`);
    }
  }

  console.log(`\nFinal: ${trace.finalVerdict || 'n/a'} ${trace.finalReason ? `(${trace.finalReason})` : ''}`);
  if (trace.abortedAtStage) {
    console.log(`Aborted at: ${trace.abortedAtStage}`);
  }
  if (trace.wormId) {
    console.log(`WORM Receipt: ${trace.wormId}`);
  }
  console.log(`=== End Trace ===\n`);
}

export function formatTraceCompact(trace: EpisodeTrace): string {
  const stageList = trace.stages.map(s => {
    const marker = s.error ? 'X' : (s.violations?.length ? '!' : (s.warnings?.length ? '~' : ''));
    return `${s.stage}${marker}`;
  }).join(' -> ');
  
  return `[${trace.traceId.slice(-8)}] ${trace.domain || '?'}/${trace.capabilityId || '?'}: ${stageList} => ${trace.finalVerdict || 'FAILED'} (${trace.totalDurationMs}ms)`;
}

export function compareTraces(t1: EpisodeTrace, t2: EpisodeTrace): {
  hDiff: number;
  verdictMatch: boolean;
  stageMismatch: string[];
} {
  const h1 = t1.stages.find(s => s.stage === 'proofreading')?.hAfter ?? 0;
  const h2 = t2.stages.find(s => s.stage === 'proofreading')?.hAfter ?? 0;
  
  const stageMismatch: string[] = [];
  for (const s1 of t1.stages) {
    const s2 = t2.stages.find(s => s.stage === s1.stage);
    if (!s2 || s1.verdictAfter !== s2.verdictAfter) {
      stageMismatch.push(s1.stage);
    }
  }

  return {
    hDiff: h2 - h1,
    verdictMatch: t1.finalVerdict === t2.finalVerdict,
    stageMismatch
  };
}
