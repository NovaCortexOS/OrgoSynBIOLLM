/**
 * BIOLLM Motor Command Handler
 * 
 * Every user interaction is a MOTOR COMMAND that:
 * 1. Gets validated by authority context
 * 2. Calls into the relevant organism subsystem
 * 3. Returns a WORM receipt as acknowledgment
 * 
 * This is the ONLY way the UI can affect organism state.
 * 
 * CONSTITUTIONAL ENHANCEMENT (Gate B):
 * All queries now flow through the Trinity Architecture
 * (Analysis + Psychology + Intuition) before tower grid navigation.
 * 
 * @constitutional Article II - Cognition operates as augmentation
 */

import {
  MotorCommand,
  MotorCommandResponse,
  WORMReceipt,
  BabelCoordinate,
  SeededTower,
  QuerySpectrum,
  TowerGenesisReceipt,
  TOWER_COUNT,
  ENERGY_CAP,
  L5_PHASE_LOCK_THRESHOLDS,
  type QueryTraceData,
} from './pap-types';

import { getPerceptEmitter } from './percept-emitter';

import {
  SemanticTowerGrid,
  getGlobalGrid,
  type QueryResult,
} from '../organism/cube/semantic-tower-grid';

// =============================================================================
// CONSTITUTIONAL: Trinity Architecture Integration
// =============================================================================
import { 
  TrinityProcessor, 
  getTrinityProcessor,
  type TrinityOutput,
} from '../cognition/trinity';
import { 
  SocraticObligation, 
  getSocraticObligation,
  type SocraticAnalysis,
} from '../cognition/socratic-obligation';
import { emitWORMReceipt } from '../constitutional/worm';
// =============================================================================
// CONSTITUTIONAL: Transparency Engine & Cognitive Sovereignty
// =============================================================================
import { 
  TransparencyEngine, 
  getTransparencyEngine,
} from '../cognition/transparency-engine';
import { 
  CognitiveSovereigntyGuard, 
  getCognitiveSovereigntyGuard,
} from '../cognition/cognitive-sovereignty';

// =============================================================================
// SX1: Proprioceptive Awareness Integration
// =============================================================================
import {
  injectProprioception,
  handleAutonomicAction,
  type SomaticEnrichedContext,
  type AutonomicResponse,
} from '../sx1/sx1-motor-integration';
import { getLastSomaticState } from '../sx1/sx1-feedback';

// =============================================================================
// NOVA LIBRARY: Epistemic Gateway (External Knowledge Fallback)
// =============================================================================
import { 
  librarian, 
  type LibrarianResponse,
  type SearchResult,
} from '../librarian';
import { 
  getCachedResult, 
  markAsDigested, 
  isDigested,
} from '../librarian/digest-bridge';
import {
  consentGate,
} from '../librarian/consent-gate';

// =============================================================================
// V4 C3: Gate System Integration - Fail-closed on CRITICAL violations
// =============================================================================
import {
  evaluateAllGates,
} from '../csn1/gates/gate-evaluators';
import type { M0EvaluationResult } from '../csn1/gates/gate-types';
import {
  type GateMetrics,
  GateSeverity,
  GateStatus,
} from '../csn1/gates/gate-types';
import { recordGateEvaluation } from './subsystem-tracker';
import { getSelfAwarenessEngine } from '../learning/self-awareness';
import { getATPStatus } from '../csn2/atp/manager';
import { getPolicyFlagRegistry } from '../csn1/policy/policy-registry';

// ============================================================================
// L5 TOWER SEEDING PROTOCOL - Deterministic Substrate Materialization
// ============================================================================

/**
 * SeededRNG - Mulberry32 algorithm for deterministic randomness.
 * No Math.random() allowed in state-defining code.
 */
class SeededRNG {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
  }

  next(): number {
    let t = this.seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/**
 * Hash query text to deterministic seed value.
 */
function hashQuery(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Multi-frequency spectral decomposition of query.
 * A query is a 5-component chord, not a scalar.
 */
function decomposeQuery(text: string): QuerySpectrum {
  const hash = hashQuery(text);
  const rng = new SeededRNG(hash);

  return {
    frequencies: [
      0.5 + rng.next() * 0.5,
      0.8 + rng.next() * 0.5,
      1.0 + rng.next() * 1.0,
      0.6 + rng.next() * 0.8,
      1.2 + rng.next() * 0.8,
    ] as [number, number, number, number, number],
    phases: [
      rng.next() * 2 * Math.PI,
      rng.next() * 2 * Math.PI,
      rng.next() * 2 * Math.PI,
      rng.next() * 2 * Math.PI,
      rng.next() * 2 * Math.PI,
    ] as [number, number, number, number, number],
    amplitude: 1.0
  };
}

/**
 * Normalize amplitudes to enforce energy conservation: Σ(Aᵢ) ≤ energyCap
 */
function normalizeAmplitudes(towers: SeededTower[], cap: number): void {
  const total = towers.reduce((s, t) => s + t.amplitude, 0);
  if (total > cap) {
    const scale = cap / total;
    towers.forEach(t => t.amplitude *= scale);
  }
}

/**
 * Seed the tower lattice deterministically from query.
 * The Rule of 128: 128 towers for optimal manifold density.
 */
function seedTowerLattice(query: string): { towers: SeededTower[]; spectrum: QuerySpectrum; hash: number } {
  const hash = hashQuery(query);
  const rng = new SeededRNG(hash);
  const spectrum = decomposeQuery(query);
  const dominantFreq = spectrum.frequencies[0]; // Dominant frequency

  const towers: SeededTower[] = [];

  for (let i = 0; i < TOWER_COUNT; i++) {
    towers.push({
      id: `tower_${i.toString(16).padStart(3, '0')}`,
      position: {
        u: 32 + Math.floor(rng.next() * 192), // [32, 224] range
        v: 32 + Math.floor(rng.next() * 192),
        w: 32 + Math.floor(rng.next() * 192),
      },
      eigenfrequency: dominantFreq + (rng.next() - 0.5) * 0.4, // +/-0.2 variance
      amplitude: 0.05, // Quiescent state
      phaseOffset: rng.next() * 2 * Math.PI,
      isPhaseLocked: false
    });
  }

  normalizeAmplitudes(towers, ENERGY_CAP);

  // L5 INVARIANT: Fail-closed guard
  if (towers.length === 0) {
    throw new Error("TowerGridUninitialized: cannot enter INJECTION with zero towers");
  }

  return { towers, spectrum, hash };
}

/**
 * Create TowerGenesis receipt for WORM auditability.
 */
function createTowerGenesisReceipt(
  hash: number,
  spectrum: QuerySpectrum,
  towerCount: number,
  l5Evidence?: {
    snrMinimum: number;
    phaseLockThreshold: number;
    kondoCoupling: number;
    kondoDamping: number;
    basinsLoaded: boolean;
    winningTower: string | null;
    towersAligned: number;
    crystallizedOutput: string | null;
    decodeEvidence?: {
      expressionRate: number;
      alignedCount: number;
      totalChars: number;
      cubeDistance: number;
    };
    // L5 FAIL-CLOSED: Backend-provided routing status for frontend enforcement
    routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY' | 'LIBRARIAN_FALLBACK' | 'CONSENT_REQUIRED';
  }
): TowerGenesisReceipt {
  return {
    type: 'TOWER_GENESIS',
    queryHash: hash,
    towerCount,
    energyCap: ENERGY_CAP,
    seed: hash,
    prng: 'semantic-tower-grid',
    querySpectrum: spectrum,
    seedingVersion: 'L5-integrated-v1',
    timestamp: Date.now(),
    l5Evidence
  };
}

// ============================================================================
// L5 SEMANTIC TOWER GRID SINGLETON
// Uses the global grid from semantic-tower-grid.ts to ensure percept-emitter
// sees the same initialized grid with basins loaded.
// ============================================================================

let gridInitialized = false;
let basinsLoaded = false;

async function getSemanticTowerGrid(): Promise<SemanticTowerGrid> {
  const grid = getGlobalGrid();
  
  if (!gridInitialized) {
    console.log(`[BioLLM/L5] Initializing SemanticTowerGrid with ${TOWER_COUNT} towers...`);
    
    grid.setConfig({
      totalTowers: TOWER_COUNT,
      layout: 'CONSTITUTIONAL',
      snrMinimum: L5_PHASE_LOCK_THRESHOLDS.SNR_MINIMUM,
      phaseLockThreshold: L5_PHASE_LOCK_THRESHOLDS.ALIGNMENT_THRESHOLD,
      kondoCouplingStrength: L5_PHASE_LOCK_THRESHOLDS.KONDO_COUPLING,
      dampingFactor: L5_PHASE_LOCK_THRESHOLDS.KONDO_DAMPING,
    });
    
    await grid.initialize();
    gridInitialized = true;
    console.log('[BioLLM/L5] Tower grid initialized.');
  }

  if (!basinsLoaded) {
    console.log('[BioLLM/L5] Loading constitutional basins from manifold...');
    try {
      const result = await grid.loadBasinsFromManifold();
      basinsLoaded = true;
      console.log(`[BioLLM/L5] Loaded ${result.basinsLoaded} constitutional basins`);
    } catch (e) {
      console.warn('[BioLLM/L5] Failed to load basins from manifold:', e);
      basinsLoaded = true;
    }
  }

  return grid;
}

import { 
  condenseMemory, 
  retrieveMemory, 
  getActiveBasinById,
  modulateBasinDepth,
  clampBasin,
  reinforceBasin
} from '../organism/memory/condensation-protocol';
import { atpStore } from '../organism/memory/atp-store';

// ACTIVE LEARNING: Plasticity Gate for reactive seeding
import { getPlasticityGate } from '../organism/plasticity/plasticity-gate';
import { writeWORMReceiptAsync } from '../memory/worm/worm-service';

export class MotorHandler {
  private emitter = getPerceptEmitter();
  
  // CONSTITUTIONAL: Trinity Architecture for query processing
  private trinityProcessor: TrinityProcessor = getTrinityProcessor();
  private socraticObligation: SocraticObligation = getSocraticObligation();
  
  // CONSTITUTIONAL: Transparency & Cognitive Sovereignty (Gap 4 & 5)
  private transparencyEngine: TransparencyEngine = getTransparencyEngine();
  private cognitiveSovereigntyGuard: CognitiveSovereigntyGuard = getCognitiveSovereigntyGuard();
  
  // PAP MANIFOLD: Store last query trace for response enrichment
  private lastQueryTrace: QueryTraceData | null = null;

  /**
   * V4 C3: Build GateMetrics from current organism state
   * Collects metrics from ATP, coherence, policy, and somatic subsystems
   */
  private buildGateMetrics(): GateMetrics {
    // Get coherence from self-awareness engine
    let coherence: number | undefined;
    try {
      const selfEngine = getSelfAwarenessEngine();
      coherence = selfEngine.getSelfCoherence();
    } catch {
      // Self-awareness engine may not be initialized
    }

    // Get ATP status from metabolic system
    let atp: number | undefined;
    let atpMax: number | undefined;
    try {
      const atpStatus = getATPStatus();
      if (atpStatus.initialized) {
        atp = atpStatus.globalPool - atpStatus.globalConsumed;
        atpMax = atpStatus.globalPool;
      }
    } catch {
      // ATP system may not be initialized
    }

    // Get policy flag count from registry
    let activePolicyFlags = 0;
    try {
      const policyRegistry = getPolicyFlagRegistry();
      activePolicyFlags = policyRegistry.getActiveFlags().length;
    } catch {
      // Policy registry may not be initialized
    }

    // Get somatic state for stress/tension metrics
    let tension: number | undefined;
    let channelUtilization: number | undefined;
    let competingBasins: number | undefined;
    let selectionEntropy: number | undefined;
    const somaticState = getLastSomaticState();
    if (somaticState) {
      // Map stress level to tension (0-1 range)
      tension = Math.min(1, somaticState.stress || 0);
      // Map entropy to selection entropy
      selectionEntropy = somaticState.entropy;
      // Use candidate count as competing basins proxy
      competingBasins = somaticState.candidateCount || 0;
    }

    // Build metrics object
    return {
      coherence,
      deformation: undefined, // Would require manifold analysis
      tension,
      memoryIntegrity: 0.95, // Default healthy until memory subsystem reports
      memoryOperation: 'idle' as const,
      atp,
      atpMax,
      activePolicyFlags,
      channelUtilization,
      competingBasins,
      selectionEntropy,
      phase: 'ONLINE', // Current organism phase
    };
  }

  async handleCommand(command: MotorCommand): Promise<MotorCommandResponse> {
    const startTime = Date.now();

    try {
      const receipt = await this.executeCommand(command);
      
      const tick = this.emitter.getTick();
      const payloadType = (command.payload as any)?.type ?? command.type;

      const wormPayload: Record<string, unknown> = {
        commandId: command.id,
        agentId: (command as any).agentId ?? null,
        commandType: command.type,
        payloadType,
      };

      if ((command.payload as any)?.type === 'SUBMIT_QUERY') {
        wormPayload.query = (command.payload as any).query;
        const anyReceipt: any = receipt as any;
        wormPayload.routingStatus = anyReceipt?.payload?.routingStatus ?? anyReceipt?.routingStatus ?? null;
      }

      const worm = await writeWORMReceiptAsync('MOTOR_COMMAND', wormPayload, tick);

      // PAP MANIFOLD ENHANCEMENT: Include query trace data for frontend visualization
      const response: MotorCommandResponse = {
        commandId: command.id,
        success: true,
        receipt,
        wormReceiptId: worm?.receiptId ?? null,
        perceptDelta: {
          tick
        }
      };
      
      // Include query trace for SUBMIT_QUERY commands
      if ((command.payload as any)?.type === 'SUBMIT_QUERY' && this.lastQueryTrace) {
        response.queryTrace = this.lastQueryTrace;
        // Clear after use to avoid stale data
        this.lastQueryTrace = null;
      }
      
      return response;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      const failReceipt = this.emitter.emitReceipt(
        'MOTOR_COMMAND',
        `${command.type}_FAILED`,
        { error: errorMessage, command },
        'SYSTEM'
      );

      return {
        commandId: command.id,
        success: false,
        receipt: failReceipt,
        error: {
          code: 'COMMAND_FAILED',
          message: errorMessage,
          recoverable: true
        }
      };
    }
  }

  private async executeCommand(command: MotorCommand): Promise<WORMReceipt> {
    const payload = command.payload;

    switch (payload.type) {
      case 'NAVIGATE':
        return this.handleNavigate(payload.target, payload.immediate);

      case 'ZOOM':
        return this.handleZoom(payload.delta);

      case 'ROTATE':
        return this.handleRotate(payload.delta);

      case 'SET_PROJECTION':
        return this.handleSetProjection(payload.projection);

      case 'SUBMIT_QUERY':
        return this.handleSubmitQuery(payload.query);

      case 'CANCEL_QUERY':
        return this.handleCancelQuery();

      case 'MODULATE_BIAS':
        return this.handleModulateBias(payload.basinId, payload.depthDelta);

      case 'CLAMP_BASIN':
        return this.handleClampBasin(payload.basinId, payload.clamp);

      case 'BALLOON_MEMORY':
        return this.handleBalloonMemory(payload.serialNumber);

      case 'CONDENSE_MEMORY':
        return this.handleCondenseMemory(payload.basinId);

      case 'PROBE_RECEIPT':
        return this.handleProbeReceipt(payload.receiptId);

      case 'PROBE_BASIN':
        return this.handleProbeBasin(payload.basinId);

      case 'REINFORCE_BASIN':
        return this.handleReinforceBasin(payload.basinId);

      case 'TGA1_VETO':
        return this.handleTGA1Veto(payload.reason);

      case 'TGA1_ATTEST':
        return this.handleTGA1Attest(payload.targetHash);

      case 'DIGEST_EXTERNAL':
        return await this.handleDigestExternal(payload.searchId, payload.resultIndex, payload.title);

      default:
        throw new Error(`Unknown command type: ${(payload as any).type}`);
    }
  }

  // ============================================================================
  // NAVIGATION COMMANDS
  // ============================================================================

  private handleNavigate(target: BabelCoordinate, immediate?: boolean): WORMReceipt {
    return this.emitter.handleNavigate(target);
  }

  private handleZoom(delta: number): WORMReceipt {
    return this.emitter.handleZoom(delta);
  }

  private handleRotate(delta: number): WORMReceipt {
    return this.emitter.handleRotate(delta);
  }

  private handleSetProjection(projection: string): WORMReceipt {
    return this.emitter.handleSetProjection(projection as '2D_UV' | '2D_UW' | '2D_VW' | '3D');
  }

  // ============================================================================
  // QUERY COMMANDS - L5 INTEGRATED (Full SemanticTowerGrid)
  // ============================================================================

  /**
   * L5 INTEGRATED: Handle query submission through full SemanticTowerGrid.
   * 
   * CONSTITUTIONAL ENHANCEMENT (Gate B):
   * All queries now flow through the Trinity Architecture BEFORE tower grid.
   * 
   * Flow:
   * 1. Trinity Processing (Analysis + Psychology + Intuition) - NEW
   * 2. Socratic Obligation (premise challenging) - NEW
   * 3. Initialize grid (2048 towers) if needed
   * 4. Load constitutional basins from manifold if needed
   * 5. Process query through grid.processQuery()
   *    - Semantic positioning via query-processor
   *    - Phase-lock detection: SNR > 3.0 AND alignment > 0.85
   *    - Kondo propagation: κ=0.3, γ=0.1
   *    - Constitutional basin crystallization
   * 6. Convert grid state to percept format
   * 7. Return WORM receipt with full evidence chain + trinity insights
   */
  private async handleSubmitQuery(query: string): Promise<WORMReceipt> {
    const startTime = Date.now();
    
    // Notify heartbeat that a query arrived (reset idle state, decay sleep pressure)
    try {
      const { getOrganismHeartbeat } = await import('../organism/heartbeat');
      getOrganismHeartbeat().onQueryReceived();
    } catch (e) {
      // Heartbeat may not be initialized yet - that's ok
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // CONSTITUTIONAL: Cognitive Sovereignty Check (Gap 5)
    // Protect mental privacy - check for prohibited operations
    // ═══════════════════════════════════════════════════════════════════════
    const sovereigntyCheck = await this.cognitiveSovereigntyGuard.checkForViolation(query);
    if (sovereigntyCheck.wouldViolate) {
      console.log(`[BioLLM/Sovereignty] Query flagged: ${sovereigntyCheck.violations.join(', ')}`);
      // We don't block, but we apply cognitive sovereignty constraints
    }
    
    // Get processing constraints that respect mental privacy
    const privacyConstraints = await this.cognitiveSovereigntyGuard.respectMentalPrivacy(query);
    
    // ═══════════════════════════════════════════════════════════════════════
    // V4 C3: M0 GATE EVALUATION - FAIL-CLOSED ON CRITICAL
    // Gates observe organism state before query processing proceeds
    // ═══════════════════════════════════════════════════════════════════════
    const tick = Date.now();
    const gateMetrics = this.buildGateMetrics();
    const gateEvaluation = evaluateAllGates(gateMetrics, tick, tick);
    
    // Record gate evaluation for subsystem tracking (SystemTruthFrame)
    const hasCriticalFailure = gateEvaluation.maxSeverity === GateSeverity.CRITICAL || 
                                gateEvaluation.maxSeverity === GateSeverity.AGONY;
    recordGateEvaluation(hasCriticalFailure);
    
    console.log(`[BioLLM/GATES] M0 Evaluation: ${gateEvaluation.passCount}/${gateEvaluation.gates.length} passed, ` +
                `${gateEvaluation.failCount} failed, ${gateEvaluation.unknownCount} unknown` +
                (hasCriticalFailure ? ` [CRITICAL: ${gateEvaluation.maxSeverity}]` : ''));
    
    // V4 DIRECTIVE: Fail-closed on CRITICAL or AGONY severity
    if (hasCriticalFailure) {
      console.error(`[BioLLM/GATES] ═══════════════════════════════════════════════════`);
      console.error(`[BioLLM/GATES] FAIL-CLOSED: ${gateEvaluation.maxSeverity} gate violation`);
      
      // Log failed gates for debugging
      for (const gate of gateEvaluation.gates) {
        if (gate.status === GateStatus.FAIL && 
            (gate.severity === GateSeverity.CRITICAL || gate.severity === GateSeverity.AGONY)) {
          console.error(`[BioLLM/GATES]   ${gate.gate}: ${gate.message}`);
        }
      }
      console.error(`[BioLLM/GATES] ═══════════════════════════════════════════════════`);
      
      // Return fail-closed receipt - organism cannot process query in critical state
      return this.emitter.emitReceipt('MOTOR_COMMAND', 'gate_fail_closed', {
        query,
        gateEvaluation: {
          passCount: gateEvaluation.passCount,
          failCount: gateEvaluation.failCount,
          unknownCount: gateEvaluation.unknownCount,
          maxSeverity: gateEvaluation.maxSeverity,
          failedGates: gateEvaluation.gates
            .filter(g => g.status === GateStatus.FAIL)
            .map(g => ({ gate: g.gate, severity: g.severity, message: g.message })),
        },
        routingStatus: 'GATE_BLOCKED',
        crystallizedOutput: `[System Protected] The organism has detected a ${gateEvaluation.maxSeverity} ` +
          `condition and cannot safely process queries until the condition resolves. ` +
          `Failed gates: ${gateEvaluation.gates.filter(g => g.status === GateStatus.FAIL).map(g => g.gate).join(', ')}`,
        processingTimeMs: Date.now() - startTime,
      }, 'SYSTEM');
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // CONSTITUTIONAL: Trinity Architecture Processing (Gate B)
    // Every query flows through Analysis + Psychology + Intuition
    // ═══════════════════════════════════════════════════════════════════════
    
    let trinityResult: TrinityOutput | null = null;
    let socraticAnalysis: SocraticAnalysis | null = null;
    
    try {
      console.log(`[BioLLM/Constitutional] Processing query through Trinity Architecture...`);
      
      // Trinity Processing: Analysis + Psychology + Intuition
      trinityResult = await this.trinityProcessor.processQuery(query);
      
      console.log(`[BioLLM/Trinity] Evidence items: ${trinityResult.evidence.evidenceItems.length}`);
      console.log(`[BioLLM/Trinity] Risk level: ${trinityResult.risks.humanStakesLevel}`);
      console.log(`[BioLLM/Trinity] For TGA1 review: ${trinityResult.synthesis.forTGA1Review}`);
      
      // Socratic Obligation: Challenge premises (constitutional duty)
      socraticAnalysis = await this.socraticObligation.analyze(query);
      
      if (socraticAnalysis.challenges.length > 0) {
        console.log(`[BioLLM/Socratic] ${socraticAnalysis.challenges.length} premise challenges identified`);
      }
      
      // Emit WORM receipt for trinity processing
      emitWORMReceipt({
        receiptType: 'CONSTITUTIONAL_DRIFT',  // Using existing type for now
        nodeId: 'TRINITY_PROCESSOR',
        timestamp: Date.now(),
        details: {
          code: 'TRINITY_PROCESSING_COMPLETE',
          message: `Trinity: evidence=${trinityResult.evidence.evidenceItems.length}, stakes=${trinityResult.risks.humanStakesLevel}, socratic=${socraticAnalysis.challenges.length}`,
        },
      });
      
      // CRITICAL INVARIANT: AI never decides - check this
      if (trinityResult.decision !== null) {
        console.error('[BioLLM/Constitutional] VIOLATION: Trinity returned a decision. AI should never decide.');
        // This should be architecturally impossible, but we check anyway
      }
      
    } catch (trinityErr) {
      console.warn(`[BioLLM/Constitutional] Trinity processing warning: ${trinityErr}`);
      // Continue with tower grid even if trinity fails - graceful degradation
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // SX1: Proprioceptive Awareness - Inject Body Sense
    // The organism "feels" its cognitive state before processing
    // ═══════════════════════════════════════════════════════════════════════
    
    let autonomicResponse: AutonomicResponse | null = null;
    const somaticState = getLastSomaticState();
    
    // Default authority context for receipts
    const authorityContext: 'TGA1' | 'AUXILIARY' | 'SYSTEM' = 'TGA1';
    
    if (somaticState) {
      // Inject body awareness into processing context
      const enrichedContext = injectProprioception({ query, tick: Date.now() });
      
      // Check for autonomic intervention
      if (somaticState.shouldDampen) {
        autonomicResponse = handleAutonomicAction('DAMPEN_GAIN', somaticState);
        console.log(`[SX1/AUTONOMIC] ${autonomicResponse.systemMessage}`);
      } else if (somaticState.needsClarification) {
        autonomicResponse = handleAutonomicAction('CLARIFY', somaticState);
        console.log(`[SX1/AUTONOMIC] ${autonomicResponse.systemMessage}`);
        // BROCA FIX: Don't return early. Let processQuery() run first.
        // If routing captures a basin and Broca can articulate, use that response.
        // Only fall back to clarification prompt if routing also fails (NO_MATCH).
        // The early return is moved to AFTER processQuery() — see below.
      } else if (somaticState.shouldAllowMore) {
        autonomicResponse = handleAutonomicAction('ALLOW_MORE', somaticState);
        console.log(`[SX1/AUTONOMIC] ${autonomicResponse.systemMessage}`);
      }
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // Tower Grid Navigation (existing L5 flow, enhanced with trinity context)
    // ═══════════════════════════════════════════════════════════════════════
    
    const grid = await getSemanticTowerGrid();
    
    let result: QueryResult = await grid.processQuery(query);
    
    console.log(`[BioLLM/L5] Query processed: ${result.towersQueried} towers, ` +
                `winner=${result.winningTower}, aligned=${result.towersAligned || 0}, ` +
                `confidence=${(result.confidence * 100).toFixed(1)}%`);
    
    // Feed routing signals to the ribosome so the genetic translation loop
    // has live data about the organism's motion, certainty, and collapse state.
    try {
      const { getOrganismHeartbeat } = await import('../organism/heartbeat/organism-heartbeat');
      getOrganismHeartbeat().updateRoutingSignals({
        orbitClass: result.orbitalEvidence?.orbitClass || null,
        confidence: result.confidence,
        genuineCollapse: (result.l5Evidence as any)?.nullHypothesis?.genuine ?? null,
      });
    } catch {}
    
    // ═══════════════════════════════════════════════════════════════════════
    // ACTIVATION WIRING: Record basin activations from query result
    // This is the nerve that connects motor commands to the learning loop.
    // Reference: reflective-routes.ts lines 743-792 (V3NSE Socratic path)
    // ═══════════════════════════════════════════════════════════════════════
    try {
      const { recordQueryActivations } = await import('../organism/basin/activation-wiring');
      const activation = await recordQueryActivations(result, grid, query);
      if (activation.activatedCount > 0) {
        console.log(`[MOTOR-LEARN] Query activated ${activation.activatedCount} basins: ${activation.activatedBasinIds.slice(0, 3).join(', ')}${activation.activatedCount > 3 ? '...' : ''}` +
          (activation.pollinationEvent ? ` → new L${activation.pollinationEvent.hierarchyLevel} basin ${activation.pollinationEvent.childId}` : ''));
      }
    } catch (activationErr) {
      // Non-fatal: never block motor response for activation recording
    }
    
    // CLARIFY GATE: Only fire when the organism genuinely has nothing to say.
    // If any decoder path (Broca, BPM, constitutional, old decoder) produced real
    // non-generic text, deliver it. CLARIFY is a last resort for genuine silence.
    const hasRealOutput = result.crystallizedOutput
      && result.crystallizedOutput.length > 20
      && !result.crystallizedOutput.startsWith('[')
      && !result.crystallizedOutput.includes('still developing')
      && !result.crystallizedOutput.includes("haven't been trained");
    if (autonomicResponse?.behaviorModifications?.requestClarification && 
        result.routingStatus !== 'MATCH' &&
        !hasRealOutput) {
      const clarificationPrompt = autonomicResponse.clarificationPrompt || 
        "I'm sensing some confusion. Could you rephrase or clarify your question?";
      return this.emitter.emitReceipt('MOTOR_COMMAND', 'clarify_autonomic', {
        query,
        clarificationPrompt,
        routingStatus: 'CLARIFICATION_NEEDED',
        somaticState: {
          entropy: somaticState?.entropy ?? 0,
          coherence: somaticState?.coherence ?? 0,
          candidateCount: somaticState?.candidateCount ?? 0,
        },
        autonomicAction: 'CLARIFY',
        processingTimeMs: Date.now() - startTime,
      }, authorityContext);
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // NOVA LIBRARY: Epistemic Gateway Fallback
    // When NO_MATCH occurs, query external knowledge via Librarian (I-12)
    // ═══════════════════════════════════════════════════════════════════════
    
    let librarianResponse: LibrarianResponse | null = null;
    
    if (result.routingStatus === 'NO_MATCH' && query.length > 2) {
      console.log(`[BioLLM/EPISTEMIC] ════════════════════════════════════════════════════════════════`);
      console.log(`[BioLLM/EPISTEMIC] Void detected for query: "${query}"`);
      
      // Check consent gate before searching
      const consentCheck = consentGate.shouldSearch(
        result.routingStatus || 'NO_MATCH',
        result.confidence,
        false // userConsented - TODO: track consent state per conversation
      );
      
      console.log(`[BioLLM/EPISTEMIC] Consent gate: ${consentCheck.reason}`);
      
      if (consentCheck.needsConsent) {
        // CONSENT mode: Ask user for permission
        console.log(`[BioLLM/EPISTEMIC] Awaiting user consent for external search`);
        result.routingStatus = 'CONSENT_REQUIRED' as any;
        result.crystallizedOutput = consentGate.generatePrompt(query);
        result.confidence = 0;
        
      } else if (!consentCheck.allowed) {
        // DISABLED mode or other reason: don't search
        console.log(`[BioLLM/EPISTEMIC] External search blocked: ${consentCheck.reason}`);
        
      } else {
        // AUTO mode or user consented: search
        console.log(`[BioLLM/EPISTEMIC] Engaging Nova Library (Epistemic Gateway)...`);
        
        try {
          // Query the Librarian for external knowledge
          librarianResponse = await librarian.search(query, { limit: 3 });
          
          if (librarianResponse.success && librarianResponse.results.length > 0) {
            const topResult = librarianResponse.results[0];
            
            console.log(`[BioLLM/EPISTEMIC] ✓ Librarian found answer via ${librarianResponse.provider}`);
            console.log(`[BioLLM/EPISTEMIC] Source: ${topResult.url}`);
            console.log(`[BioLLM/EPISTEMIC] Confidence: ${(topResult.confidence * 100).toFixed(1)}%`);
            
            // Format the response with provenance
            const formattedOutput = this.formatLibrarianResponse(topResult, librarianResponse);
            
            // Update result to reflect Librarian fallback
            result.routingStatus = 'LIBRARIAN_FALLBACK' as any;
            result.crystallizedOutput = formattedOutput;
            result.confidence = topResult.confidence;
            
            // Emit WORM receipt for constitutional audit (I-14)
            try {
              emitWORMReceipt({
                receiptType: 'CONSTITUTIONAL_DRIFT',
                nodeId: 'LIBRARIAN_SEARCH',
                timestamp: Date.now(),
                details: {
                  query: query,
                  searchId: librarianResponse.searchId,
                  provider: librarianResponse.provider,
                  resultCount: librarianResponse.results.length,
                  topResultUrl: topResult.url,
                  chainHash: topResult.provenance.chainHash,
                },
              });
            } catch (wormErr) {
              console.warn(`[BioLLM/EPISTEMIC] WORM receipt failed:`, wormErr);
            }
            
            console.log(`[BioLLM/EPISTEMIC] ════════════════════════════════════════════════════════════════`);
          } else {
            console.log(`[BioLLM/EPISTEMIC] Librarian returned no results. Attempting reactive seeding...`);
            
            // Fall back to reactive seeding if Librarian finds nothing
            const queryCoords = result.queryPosition || { u: 128, v: 128, w: 128 };
            const topicQuery = query
              .replace(/\?+$/, '')
              .replace(/^(what is|where is|who is|when was|why is|how is|tell me about|explain|what are|where are)\s+/gi, '')
              .replace(/^(the|a|an)\s+/gi, '')
              .trim();
            
            if (topicQuery.length > 1) {
              const plasticityGate = getPlasticityGate();
              const seedResult = await plasticityGate.attemptReactiveSeeding(topicQuery, queryCoords);
              
              if (seedResult.success) {
                console.log(`[BioLLM/EPISTEMIC] Learning complete! Re-navigating manifold...`);
                try {
                  await grid.loadBasinsFromManifold();
                  result = await grid.processQuery(query);
                  if (result.routingStatus === 'MATCH' && result.crystallizedOutput) {
                    result.crystallizedOutput = `[Just learned] ${result.crystallizedOutput}`;
                  }
                } catch (retryError) {
                  console.warn(`[BioLLM/EPISTEMIC] Retry failed:`, retryError);
                }
              }
            }
          }
        } catch (librarianErr) {
          console.error(`[BioLLM/EPISTEMIC] Librarian query failed:`, librarianErr);
          // Continue with NO_MATCH response if Librarian fails
        }
      }
    }
    
    if (result.crystallizedOutput) {
      console.log(`[BioLLM/L5] Crystallized: "${result.crystallizedOutput.substring(0, 100)}..."`);
    }
    
    const towers = grid.getAllTowers();
    const seededTowers: SeededTower[] = towers.map((t) => ({
      id: t.id,
      position: t.coordinate,
      eigenfrequency: 1.0 + (t.semanticAlignment * 0.5),
      amplitude: t.isLocked ? 1.0 : Math.max(0.1, t.semanticAlignment),
      phaseOffset: t.phaseCoherence * Math.PI,
      isPhaseLocked: t.isLocked,
    }));
    
    const spectrum: QuerySpectrum = {
      frequencies: [1.0, 1.2, 0.8, 1.1, 0.9] as [number, number, number, number, number],
      phases: [0, 0.5, 1.0, 1.5, 2.0] as [number, number, number, number, number],
      amplitude: 1.0,
    };
    
    this.emitter.setTowerGrid(seededTowers, spectrum);
    
    const hash = hashQuery(query);
    const genesisReceipt = createTowerGenesisReceipt(hash, spectrum, towers.length, {
      snrMinimum: L5_PHASE_LOCK_THRESHOLDS.SNR_MINIMUM,
      phaseLockThreshold: L5_PHASE_LOCK_THRESHOLDS.ALIGNMENT_THRESHOLD,
      kondoCoupling: L5_PHASE_LOCK_THRESHOLDS.KONDO_COUPLING,
      kondoDamping: L5_PHASE_LOCK_THRESHOLDS.KONDO_DAMPING,
      basinsLoaded: basinsLoaded,
      winningTower: result.winningTower,
      towersAligned: result.towersAligned || 0,
      crystallizedOutput: result.crystallizedOutput,
      decodeEvidence: result.decodeEvidence ? {
        expressionRate: result.decodeEvidence.expressionRate,
        alignedCount: result.decodeEvidence.alignedCount,
        totalChars: result.decodeEvidence.totalChars,
        cubeDistance: result.decodeEvidence.cubeDistance,
      } : undefined,
      // L5 FAIL-CLOSED: Pass routing status from backend to frontend
      routingStatus: result.routingStatus,
    });
    
    // ═══════════════════════════════════════════════════════════════════════
    // PAP MANIFOLD ENHANCEMENT: Build query trace for frontend visualization
    // Makes constitutional physics visible through direct interaction
    // ═══════════════════════════════════════════════════════════════════════
    this.lastQueryTrace = {
      // Semantic coordinates - where the query landed
      queryCoordinates: result.queryPosition || result.l5Evidence?.finalPosition || { u: 0, v: 0, w: 0 },
      winningTowerCoordinates: result.winningCoordinate,
      
      // Trajectory data from orbital navigation
      trajectory: result.l5Evidence ? {
        basePosition: result.l5Evidence.basePosition,
        jitteredPosition: result.l5Evidence.jitteredPosition,
        finalPosition: result.l5Evidence.finalPosition,
        orbitClass: (result.orbitalEvidence?.orbitClass as any) || 'CAPTURE',
        closestApproach: result.orbitalEvidence?.closestApproach ?? undefined,
        capturedBasinId: result.orbitalEvidence?.capturedBy ?? undefined,
      } : undefined,
      
      // Basin competition from L5 evidence (top-K scores)
      basinCompetition: result.l5Evidence?.topKScores?.map(score => ({
        basinId: score.towerId,
        basinAnchor: undefined,  // Tower ID used as basin reference
        distance: 0,  // Distance calculated from alignment
        effectiveMass: 1.0,  // Mass from fatigue multiplier
        gravitationalScore: score.score,
        wasWinner: score.towerId === result.winningTower,
      })),
      
      // Constitutional processing transparency
      constitutional: {
        sovereignty: {
          checked: true,
          violations: sovereigntyCheck?.violations || [],
          // Extract applied constraint names from ProcessingConstraints object
          constraintsApplied: privacyConstraints ? 
            Object.entries(privacyConstraints)
              .filter(([_, value]) => value === true)
              .map(([key]) => key) : [],
        },
        trinity: {
          evidenceCount: trinityResult?.evidence.evidenceItems.length || 0,
          riskLevel: trinityResult?.risks.humanStakesLevel || 'UNKNOWN',
          forTGA1Review: trinityResult?.synthesis.forTGA1Review || false,
        },
        plasticity: undefined,  // Plasticity gate data if applicable
        socratic: {
          challengeCount: socraticAnalysis?.challenges.length || 0,
          challenges: socraticAnalysis?.challenges.map(c => c.premise) || [],
        },
      },
      
      // Routing outcome
      routingStatus: result.routingStatus || 'NO_MATCH',
      confidence: result.confidence,
      crystallizedOutput: result.crystallizedOutput,
    };
    
    console.log(`[BioLLM/PAP] Query trace prepared: coordinates [${this.lastQueryTrace.queryCoordinates.u}, ${this.lastQueryTrace.queryCoordinates.v}, ${this.lastQueryTrace.queryCoordinates.w}]`);
    
    // ═══════════════════════════════════════════════════════════════════════
    // CONSTITUTIONAL: Log Trinity insights for audit trail
    // ═══════════════════════════════════════════════════════════════════════
    if (trinityResult) {
      console.log(`[BioLLM/Constitutional] Query complete with Trinity insights:`);
      console.log(`  - Uncertainty level: ${(trinityResult.evidence.uncertaintyLevel * 100).toFixed(1)}%`);
      console.log(`  - Human stakes: ${trinityResult.risks.humanStakesLevel}`);
      console.log(`  - TGA1 review needed: ${trinityResult.synthesis.forTGA1Review}`);
      console.log(`  - Socratic challenges: ${socraticAnalysis?.challenges.length || 0}`);
    }
    
    console.log(`[BioLLM/L5] Lattice active: ${towers.length} towers, ` +
                `${towers.filter(t => t.isLocked).length} phase-locked`);
    
    // ═══════════════════════════════════════════════════════════════════════
    // CONSTITUTIONAL: Transparency Engine Logging (Gap 4)
    // Make all reasoning visible to TGA1
    // ═══════════════════════════════════════════════════════════════════════
    try {
      await this.transparencyEngine.makeReasoningVisible(
        'QUERY_PROCESSING',
        { 
          query, 
          sovereigntyCheck,
          privacyConstraints,
        },
        {
          crystallizedOutput: result.crystallizedOutput,
          winningTower: result.winningTower,
          confidence: result.confidence,
          routingStatus: result.routingStatus,
        },
        {
          trinityEvidence: trinityResult?.evidence.evidenceItems.length ?? 0,
          socraticChallenges: socraticAnalysis?.challenges.length ?? 0,
          towersQueried: result.towersQueried,
          towersAligned: result.towersAligned,
        }
      );
    } catch (transparencyErr) {
      console.warn(`[BioLLM/Transparency] Logging warning: ${transparencyErr}`);
    }
    
    // Apply cognitive sovereignty sanitization to output
    let finalOutput = result.crystallizedOutput;
    if (finalOutput) {
      const sanitized = await this.cognitiveSovereigntyGuard.sanitizeOutput(finalOutput);
      if (sanitized.elementsRemoved.length > 0) {
        console.log(`[BioLLM/Sovereignty] Output sanitized: ${sanitized.elementsRemoved.join(', ')}`);
        finalOutput = sanitized.sanitized;
      }
    }
    
    return this.emitter.handleSubmitQuery(query, spectrum, genesisReceipt);
  }

  private handleCancelQuery(): WORMReceipt {
    return this.emitter.handleCancelQuery();
  }

  // ============================================================================
  // BASIN MANIPULATION COMMANDS
  // ============================================================================

  private handleModulateBias(basinId: string, depthDelta: number): WORMReceipt {
    const result = modulateBasinDepth(basinId, depthDelta);
    if (!result) {
      throw new Error(`Basin not found: ${basinId}`);
    }

    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'modulate_bias', {
      basinId,
      previousDepth: result.previousDepth,
      newDepth: result.newDepth,
      depthDelta
    });
  }

  private handleClampBasin(basinId: string, clamp: boolean): WORMReceipt {
    const success = clampBasin(basinId, clamp);
    if (!success) {
      throw new Error(`Basin not found: ${basinId}`);
    }
    
    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'clamp_basin', {
      basinId,
      clamp
    });
  }

  private handleBalloonMemory(serialNumber: string): WORMReceipt {
    const result = retrieveMemory(serialNumber);
    
    return this.emitter.emitReceipt('BASIN_RETRIEVED', 'balloon_memory', {
      serialNumber,
      success: result.success,
      basin: result.success ? {
        center: result.basin?.center,
        depth: result.basin?.depth,
        width: result.basin?.width
      } : null,
      atpCost: result.atpCost
    });
  }

  private handleCondenseMemory(basinId: string): WORMReceipt {
    try {
      const result = condenseMemory(basinId);
      return this.emitter.emitReceipt('BASIN_CONDENSED', 'condense_memory', {
        basinId,
        result
      });
    } catch (e) {
      throw new Error(`Failed to condense basin ${basinId}: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
  }

  private handleReinforceBasin(basinId: string): WORMReceipt {
    const result = reinforceBasin(basinId);
    if (!result) {
      throw new Error(`Basin not found: ${basinId}`);
    }
    
    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'reinforce_basin', {
      basinId,
      previousActivationCount: result.previousActivationCount,
      newActivationCount: result.newActivationCount,
      previousDepth: result.previousDepth,
      newDepth: result.newDepth
    });
  }

  // ============================================================================
  // PROBE COMMANDS - Read-only introspection (no state mutation)
  // These commands do NOT mutate organism state. They return receipts for
  // audit trail purposes only, documenting that the probe action occurred.
  // ============================================================================

  private handleProbeReceipt(receiptId: string): WORMReceipt {
    return this.emitter.emitReceipt('MOTOR_COMMAND', 'probe_receipt', {
      receiptId,
      readOnly: true
    });
  }

  private handleProbeBasin(basinId: string): WORMReceipt {
    const basin = getActiveBasinById(basinId);
    
    return this.emitter.emitReceipt('MOTOR_COMMAND', 'probe_basin', {
      basinId,
      readOnly: true,
      found: !!basin,
      basinSnapshot: basin ? {
        center: basin.center,
        depth: basin.depth,
        width: basin.width,
        activationCount: basin.activationCount
      } : null
    });
  }

  // ============================================================================
  // TGA1 AUTHORITY COMMANDS
  // ============================================================================

  private handleTGA1Veto(reason: string): WORMReceipt {
    return this.emitter.emitReceipt('CONSTITUTION_INVOKED', 'tga1_veto', {
      reason,
      vetoPower: 'ABSOLUTE'
    }, 'TGA1');
  }

  private handleTGA1Attest(targetHash: string): WORMReceipt {
    return this.emitter.emitReceipt('CONSTITUTION_INVOKED', 'tga1_attest', {
      targetHash,
      attestation: 'APPROVED'
    }, 'TGA1');
  }

  // ============================================================================
  // NOVA LIBRARY: Digest External Knowledge into Permanent Basin
  // ============================================================================

  /**
   * Digest a Librarian search result into a permanent basin via Gastric system.
   * This converts ephemeral external knowledge into permanent organism memory.
   */
  private async handleDigestExternal(
    searchId: string, 
    resultIndex: number, 
    title: string
  ): Promise<WORMReceipt> {
    console.log(`[BioLLM/DIGEST] Digesting external result: ${searchId}[${resultIndex}]`);

    // Check if already digested
    if (isDigested(searchId, resultIndex)) {
      return this.emitter.emitReceipt('DIGEST_EXTERNAL', 'already_digested', {
        searchId,
        resultIndex,
        error: 'This result has already been digested',
      }, 'AUXILIARY');
    }

    // Get cached result
    const result = getCachedResult(searchId, resultIndex);
    if (!result) {
      return this.emitter.emitReceipt('DIGEST_EXTERNAL', 'result_not_found', {
        searchId,
        resultIndex,
        error: 'Search result not found in cache (may have expired)',
      }, 'AUXILIARY');
    }

    try {
      // Import gastric system dynamically to avoid circular deps
      const { knowledgeDigester } = await import('../learning/ingest/gastric-broth');
      
      // Create digest request from search result
      const digestRequest = {
        documentId: `librarian_${searchId}_${resultIndex}`,
        title: result.title || title,
        text: result.fullText || result.snippet,
        sourceType: 'URL' as const,
        metadata: {
          author: result.provider,
          sourceUrl: result.url,
          retrievedAt: result.retrievedAt,
          searchId: searchId,
        },
      };

      // Digest via Gastric system (async, don't await full completion)
      knowledgeDigester.digestDocument(digestRequest).then(digestResult => {
        console.log(`[BioLLM/DIGEST] Completed: ${digestResult.basinsCreated} basins, ${digestResult.totalAtpCost} ATP`);
      }).catch(err => {
        console.error(`[BioLLM/DIGEST] Failed:`, err);
      });

      // Mark as digested to prevent duplicates
      markAsDigested(searchId, resultIndex);

      return this.emitter.emitReceipt('DIGEST_EXTERNAL', 'digestion_started', {
        searchId,
        resultIndex,
        title: result.title,
        url: result.url,
        textLength: (result.fullText || result.snippet).length,
        status: 'DIGESTING',
      }, 'AUXILIARY');

    } catch (err) {
      console.error(`[BioLLM/DIGEST] Error:`, err);
      return this.emitter.emitReceipt('DIGEST_EXTERNAL', 'error', {
        searchId,
        resultIndex,
        error: err instanceof Error ? err.message : 'Unknown error',
      }, 'AUXILIARY');
    }
  }

  // ============================================================================
  // NOVA LIBRARY: Format Librarian Response with Provenance
  // ============================================================================

  /**
   * Format a Librarian search result into crystallized output with full provenance.
   * This is the "voice" of external knowledge entering the organism.
   */
  private formatLibrarianResponse(
    topResult: SearchResult,
    response: LibrarianResponse
  ): string {
    // Build provenance header
    const source = `[Source: ${topResult.title}]`;
    
    // Main content (full text if available, otherwise snippet)
    const content = topResult.fullText || topResult.snippet;
    
    // Provenance footer with constitutional compliance markers
    const timestamp = new Date(topResult.retrievedAt).toLocaleString();
    const provenance = `\n\n— Retrieved via ${response.provider} • ${timestamp}`;
    
    // Confidence indicator
    const confidenceLevel = topResult.confidence >= 0.9 ? 'HIGH' 
                          : topResult.confidence >= 0.7 ? 'MODERATE' 
                          : 'LOW';
    const confidence = `\n[Confidence: ${confidenceLevel} (${(topResult.confidence * 100).toFixed(0)}%)]`;
    
    // Digest offer if available
    const digestOffer = response.canDigest 
      ? `\n\n💾 Would you like me to remember this? (Digest cost: ~${response.atpCostToDigest || 1} ATP)`
      : '';
    
    return `${source} ${content}${provenance}${confidence}${digestOffer}`;
  }
}

export const motorHandler = new MotorHandler();

export function getMotorHandler(): MotorHandler {
  return motorHandler;
}
