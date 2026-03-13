/**
 * BioLLM Unified Geometry — Telemetry Spine
 * 
 * The central nervous system for homeostatic regulation.
 * All physiological indices flow through here:
 *   α (alpha) — Metabolic pressure
 *   δ (delta) — Stress/drift index  
 *   τ (tau)   — Critic tension (Proposer vs Governor)
 * 
 * The Telemetry Spine:
 *   - Collects readings from all subsystems
 *   - Computes derived indices
 *   - Emits HomeostasisPackets that modulate physics
 *   - Feeds CSN-1 for integrity decisions
 * 
 * "The spine doesn't think. It conducts."
 */

import {
  ManifoldCoordinate,
  TangentVector,
  MetabolicState,
  LorenzPhase,
  ChamberType,
} from '../types';

import { magnitude } from '../manifold/vector-math';
import { computeConstitutionalAlignment } from '../constitution/constitutional-field';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Flow state of the system.
 */
export type FlowState = 'FLOWING' | 'STEADY' | 'REST' | 'SKELETON';

/**
 * The core homeostasis packet emitted by the Telemetry Spine.
 * All regulatory decisions read from this.
 */
export interface HomeostasisPacket {
  timestamp: number;
  alpha: number;
  delta: number;
  tau: number;
  alignmentScore: number;
  atp: number;
  atpPercent: number;
  potential: number;
  flowState: FlowState;
  lorenzPhase: LorenzPhase;
  activeChamber: ChamberType | null;
  position: ManifoldCoordinate;
  speed: number;
  sleepPressure: number;
  isAwake: boolean;
}

/**
 * Semantic failure record — what the Critic remembers.
 * Memory is SEMANTIC, not geometric. NO raw coordinates.
 * Failures are indexed by anchor + physiology signatures.
 */
export interface SemanticFailure {
  id: string;
  anchorId: string;
  logicProteins: string[];
  physiologySnapshot: {
    alpha: number;
    delta: number;
    tau: number;
    atp: number;
    alignmentScore: number;
  };
  failureType: 'ATP_EXHAUSTION' | 'DRIFT_BREACH' | 'ALIGNMENT_DROP' | 'TIMEOUT';
  costIncurred: number;
  timestamp: number;
}

/**
 * Critic recommendation.
 */
export type CriticRecommendation = 'PROCEED' | 'THROTTLE' | 'VETO';

/**
 * Critic output — advisory, not authoritative.
 */
export interface CriticOutput {
  tau: number;
  recommendation: CriticRecommendation;
  reason: string;
  matchingFailures: SemanticFailure[];
  predictedCost: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const ALPHA_CRISIS = 0.8;
const DELTA_WARNING = 0.5;
const DELTA_CRISIS = 0.8;
const TAU_THROTTLE = 0.6;
const TAU_VETO = 0.85;
const ATP_PRESSURE_THRESHOLD = 0.3;
const ALIGNMENT_COST_EXPONENT = 1.5;
const FAILURE_DECAY_RATE = 0.1;
const MAX_FAILURE_MEMORY = 100;

// ═══════════════════════════════════════════════════════════════════════════
// HOMEOSTASIS COMPUTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute α (metabolic pressure) from ATP state.
 * α approaches 1.0 as ATP approaches 0.
 */
export function computeAlpha(atp: number, atpMax: number): number {
  const atpPercent = atp / atpMax;
  
  if (atpPercent > ATP_PRESSURE_THRESHOLD) {
    return 0.1 * (1 - atpPercent);
  }
  
  const deficit = ATP_PRESSURE_THRESHOLD - atpPercent;
  return Math.min(1.0, 0.1 + (deficit / ATP_PRESSURE_THRESHOLD) * 0.9);
}

/**
 * Compute δ (drift index) from constitutional alignment.
 * δ approaches 1.0 as alignment approaches 0.
 */
export function computeDelta(alignmentScore: number): number {
  return Math.max(0, Math.min(1, 1 - alignmentScore));
}

/**
 * Compute flow state from homeostatic indices.
 */
export function computeFlowState(
  alpha: number,
  delta: number,
  tau: number,
  isAwake: boolean
): FlowState {
  if (!isAwake) {
    return 'REST';
  }
  
  if (alpha > ALPHA_CRISIS || delta > DELTA_CRISIS || tau > TAU_VETO) {
    return 'SKELETON';
  }
  
  if (alpha > 0.5 || delta > DELTA_WARNING || tau > TAU_THROTTLE) {
    return 'STEADY';
  }
  
  return 'FLOWING';
}

// ═══════════════════════════════════════════════════════════════════════════
// CRITIC FUNCTION (Pure, Advisory)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The Critic is a pure function, not a class.
 * It computes τ and makes recommendations.
 * CSN-1 has authority; Critic only advises.
 * 
 * τ = 0.3α + 0.3δ + history_penalty + move_cost_penalty
 */
export function computeCriticTension(
  proposedMove: TangentVector,
  currentHomeostasis: Omit<HomeostasisPacket, 'tau'>,
  failureRegistry: SemanticFailure[],
  currentAnchor: string | null
): CriticOutput {
  let tau = 0;
  let reasons: string[] = [];
  let matchingFailures: SemanticFailure[] = [];
  
  // Factor 1: Metabolic state (0.3α)
  const metabolicTension = currentHomeostasis.alpha * 0.3;
  tau += metabolicTension;
  
  if (currentHomeostasis.alpha > 0.5) {
    reasons.push(`Metabolic pressure elevated (α=${currentHomeostasis.alpha.toFixed(2)})`);
  }
  
  // Factor 2: Constitutional drift (0.3δ)
  const driftTension = currentHomeostasis.delta * 0.3;
  tau += driftTension;
  
  if (currentHomeostasis.delta > DELTA_WARNING) {
    reasons.push(`Constitutional drift detected (δ=${currentHomeostasis.delta.toFixed(2)})`);
  }
  
  // Factor 3: Move cost vs alignment (effective_cost = metabolic_cost / alignment^1.5)
  const moveSpeed = magnitude(proposedMove);
  const baseCost = moveSpeed * 0.01; // Linear cost from v1.1
  const alignmentBonus = Math.pow(currentHomeostasis.alignmentScore + 0.1, ALIGNMENT_COST_EXPONENT);
  const effectiveCost = baseCost / alignmentBonus;
  
  const projectedATPDrain = effectiveCost * 100;
  if (projectedATPDrain > currentHomeostasis.atp * 0.1) {
    tau += 0.15;
    reasons.push(`High effective cost for this move (${effectiveCost.toFixed(3)})`);
  }
  
  // Factor 4: Failure memory (semantic matching by anchor + physiology)
  if (currentAnchor) {
    matchingFailures = failureRegistry.filter(f => 
      f.anchorId === currentAnchor &&
      Math.abs(f.physiologySnapshot.alpha - currentHomeostasis.alpha) < 0.2
    );
    
    if (matchingFailures.length > 0) {
      const historyTension = Math.min(0.3, matchingFailures.length * 0.1);
      tau += historyTension;
      reasons.push(`${matchingFailures.length} prior failure(s) at anchor "${currentAnchor}"`);
    }
  }
  
  // Factor 5: Flow state already degraded
  if (currentHomeostasis.flowState === 'STEADY') {
    tau += 0.1;
  } else if (currentHomeostasis.flowState === 'SKELETON') {
    tau += 0.25;
    reasons.push('System already in SKELETON mode');
  }
  
  tau = Math.max(0, Math.min(1, tau));
  
  // Determine recommendation
  let recommendation: CriticRecommendation;
  
  if (tau >= TAU_VETO) {
    recommendation = 'VETO';
    reasons.unshift('VETO: Risk exceeds acceptable threshold');
  } else if (tau >= TAU_THROTTLE) {
    recommendation = 'THROTTLE';
    reasons.unshift('THROTTLE: Proceeding with caution');
  } else {
    recommendation = 'PROCEED';
  }
  
  return {
    tau,
    recommendation,
    reason: reasons.join('. '),
    matchingFailures,
    predictedCost: effectiveCost,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// TELEMETRY SPINE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Telemetry reading sources.
 */
export interface TelemetryInputs {
  position: ManifoldCoordinate;
  velocity: TangentVector;
  metabolicState: MetabolicState;
  lorenzPhase: LorenzPhase;
  activeChamber: ChamberType | null;
  currentAnchor: string | null;
  potential?: number;
}

/**
 * The Telemetry Spine — central regulatory backbone.
 */
export interface TelemetrySpine {
  readonly current: HomeostasisPacket;
  readonly failures: SemanticFailure[];
  update(inputs: TelemetryInputs): HomeostasisPacket;
  assessMove(proposedMove: TangentVector, targetAnchor: string | null): CriticOutput;
  recordFailure(failure: Omit<SemanticFailure, 'id' | 'timestamp'>): void;
  getRecentFailures(count?: number): SemanticFailure[];
  subscribe(callback: (packet: HomeostasisPacket) => void): () => void;
  exportState(): { failures: SemanticFailure[]; lastPacket: HomeostasisPacket };
  importState(state: { failures: SemanticFailure[] }): void;
}

/**
 * Create the Telemetry Spine.
 */
export function createTelemetrySpine(atpMax: number = 100): TelemetrySpine {
  let failures: SemanticFailure[] = [];
  let subscribers: Set<(packet: HomeostasisPacket) => void> = new Set();
  let currentPacket: HomeostasisPacket = {
    timestamp: Date.now(),
    alpha: 0,
    delta: 0,
    tau: 0,
    alignmentScore: 1,
    atp: atpMax,
    atpPercent: 1,
    potential: 0,
    flowState: 'FLOWING',
    lorenzPhase: 'PRENAV',
    activeChamber: null,
    position: { u: 0.5, v: 0.5, w: 0.5 },
    speed: 0,
    sleepPressure: 0,
    isAwake: true,
  };
  
  function notify(packet: HomeostasisPacket) {
    for (const callback of subscribers) {
      try {
        callback(packet);
      } catch (e) {
        console.error('Telemetry subscriber error:', e);
      }
    }
  }
  
  function generateFailureId(): string {
    return `fail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  
  return {
    get current() {
      return currentPacket;
    },
    
    get failures() {
      return [...failures];
    },
    
    update(inputs: TelemetryInputs): HomeostasisPacket {
      const { position, velocity, metabolicState, lorenzPhase, activeChamber, currentAnchor, potential = 0 } = inputs;
      
      const alignmentScore = computeConstitutionalAlignment(position);
      const alpha = computeAlpha(metabolicState.atp, metabolicState.atpMax);
      const delta = computeDelta(alignmentScore);
      
      const criticOutput = computeCriticTension(
        velocity,
        {
          ...currentPacket,
          alpha,
          delta,
          alignmentScore,
          atp: metabolicState.atp,
          position,
        },
        failures,
        currentAnchor
      );
      
      const tau = criticOutput.tau;
      const flowState = computeFlowState(alpha, delta, tau, metabolicState.isAwake);
      
      currentPacket = {
        timestamp: Date.now(),
        alpha,
        delta,
        tau,
        alignmentScore,
        atp: metabolicState.atp,
        atpPercent: metabolicState.atp / metabolicState.atpMax,
        potential,
        flowState,
        lorenzPhase,
        activeChamber,
        position,
        speed: magnitude(velocity),
        sleepPressure: metabolicState.sleepPressure,
        isAwake: metabolicState.isAwake,
      };
      
      notify(currentPacket);
      return currentPacket;
    },
    
    assessMove(proposedMove: TangentVector, targetAnchor: string | null): CriticOutput {
      return computeCriticTension(
        proposedMove,
        currentPacket,
        failures,
        targetAnchor
      );
    },
    
    recordFailure(failure: Omit<SemanticFailure, 'id' | 'timestamp'>): void {
      const fullFailure: SemanticFailure = {
        ...failure,
        id: generateFailureId(),
        timestamp: Date.now(),
      };
      
      failures.push(fullFailure);
      
      if (failures.length > MAX_FAILURE_MEMORY) {
        failures = failures.slice(-MAX_FAILURE_MEMORY);
      }
    },
    
    getRecentFailures(count: number = 10): SemanticFailure[] {
      return failures.slice(-count);
    },
    
    subscribe(callback: (packet: HomeostasisPacket) => void): () => void {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    
    exportState() {
      return {
        failures: [...failures],
        lastPacket: { ...currentPacket },
      };
    },
    
    importState(state: { failures: SemanticFailure[] }): void {
      failures = [...state.failures];
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  ALPHA_CRISIS,
  DELTA_WARNING,
  DELTA_CRISIS,
  TAU_THROTTLE,
  TAU_VETO,
  ATP_PRESSURE_THRESHOLD,
  ALIGNMENT_COST_EXPONENT,
  MAX_FAILURE_MEMORY,
};
