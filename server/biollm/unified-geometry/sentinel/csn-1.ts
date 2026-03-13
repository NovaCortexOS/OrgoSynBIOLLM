/**
 * BioLLM Unified Geometry — CSN-1 Structural Sentinel
 * 
 * Stage 1 of the 7-Stage Biological Seal.
 * CSN-1 has AUTHORITY. The Critic only ADVISES.
 * 
 * Responsibilities:
 *   - Authorize or deny navigation actions
 *   - Enforce constitutional invariants
 *   - Detect and respond to drift
 *   - Manage emergency states (SKELETON, HALT)
 * 
 * "The Sentinel speaks with constitutional authority."
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Hash256,
} from '../types';

import { computeConstitutionalAlignment } from '../constitution/constitutional-field';

// Inline types to avoid circular imports
export type FlowState = 'FLOWING' | 'STEADY' | 'REST' | 'SKELETON';

export type CriticRecommendation = 'PROCEED' | 'THROTTLE' | 'VETO';

export interface CriticOutput {
  tau: number;
  recommendation: CriticRecommendation;
  reason: string;
  matchingFailures: any[];
  predictedCost: number;
}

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
  lorenzPhase: string;
  activeChamber: string | null;
  position: ManifoldCoordinate;
  speed: number;
  sleepPressure: number;
  isAwake: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * CSN-1 decision actions.
 */
export type CSN1Action = 'ALLOW' | 'ALLOW_THROTTLED' | 'DENY' | 'VETO' | 'SKELETON';

/**
 * CSN-1 decision output.
 */
export interface CSN1Decision {
  /** Action taken */
  action: CSN1Action;
  
  /** Authorized to proceed? */
  authorized: boolean;
  
  /** Throttle factor (1.0 = full speed, 0 = stop) */
  throttleFactor: number;
  
  /** Reason for decision */
  reason: string;
  
  /** Constitutional article invoked (if any) */
  articleInvoked: string | null;
  
  /** Timestamp */
  timestamp: number;
}

/**
 * Authorization request from Training Controller.
 */
export interface AuthorizationRequest {
  actionType: 'TRAIN' | 'NAVIGATE' | 'COGNITIVE' | 'A2A';
  target: ManifoldCoordinate;
  proposedMove: TangentVector;
  currentAnchor: string | null;
  criticOutput: CriticOutput;
  homeostasis: HomeostasisPacket;
}

/**
 * Emergency level.
 */
export type EmergencyLevel = 'NONE' | 'WARNING' | 'CRITICAL' | 'SKELETON' | 'HALT';

/**
 * CSN-1 internal state.
 */
export interface CSN1State {
  constitutionHash: Hash256;
  emergencyLevel: EmergencyLevel;
  consecutiveVetos: number;
  lastDecision: CSN1Decision | null;
  driftHistory: number[];
  totalDecisions: number;
  totalVetos: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Alignment threshold for constitutional compliance */
const ALIGNMENT_THRESHOLD = 0.75;

/** Alignment threshold for privileged articles */
const PRIVILEGED_ALIGNMENT_THRESHOLD = 0.85;

/** ATP threshold for emergency */
const ATP_EMERGENCY_THRESHOLD = 10;

/** Consecutive vetos before SKELETON mode */
const VETO_SKELETON_THRESHOLD = 5;

/** Drift warning threshold */
const DRIFT_WARNING_THRESHOLD = 0.4;

/** Drift critical threshold */
const DRIFT_CRITICAL_THRESHOLD = 0.6;

/** Tau (tension) threshold for throttle */
const TAU_THROTTLE_THRESHOLD = 0.6;

/** Tau (tension) threshold for veto */
const TAU_VETO_THRESHOLD = 0.85;

// ═══════════════════════════════════════════════════════════════════════════
// CSN-1 SENTINEL
// ═══════════════════════════════════════════════════════════════════════════

/**
 * CSN-1 Sentinel interface.
 */
export interface WORMReceipt {
  readonly id: string;
  readonly timestamp: number;
  readonly eventType: 'DECISION' | 'FIELD_MODIFICATION' | 'EMERGENCY' | 'TRAINING_STEP' | 'HEARTBEAT_CHECKPOINT' | 'TRIBUTARY_PROPOSAL';
  readonly payload: Record<string, unknown>;
  readonly previousHash: string;
  readonly hash: string;
}

export interface CSN1Sentinel {
  /** Current state */
  readonly state: CSN1State;
  
  /** Authorize an action */
  authorize(request: AuthorizationRequest): CSN1Decision;
  
  /** Check if in emergency state */
  isEmergency(): boolean;
  
  /** Get emergency level */
  getEmergencyLevel(): EmergencyLevel;
  
  /** Force SKELETON mode */
  forceSkeleton(reason: string): void;
  
  /** Clear emergency (requires TGA1) */
  clearEmergency(tga1Token: string): boolean;
  
  /** Subscribe to decisions */
  subscribe(callback: (decision: CSN1Decision) => void): () => void;
  
  /** Get decision history */
  getRecentDecisions(count?: number): CSN1Decision[];
  
  /** Verify constitution hash */
  verifyConstitution(hash: Hash256): boolean;
  
  /** Emit WORM receipt for field modifications */
  emitWORMReceipt(eventType: WORMReceipt['eventType'], payload: Record<string, unknown>): WORMReceipt;
  
  /** Get WORM audit trail */
  getWORMAuditTrail(count?: number): readonly WORMReceipt[];
}

/**
 * Create a CSN-1 Sentinel.
 */
function simpleHash(data: string): string {
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

export function createCSN1Sentinel(constitutionHash: string): CSN1Sentinel {
  const decisions: CSN1Decision[] = [];
  const wormAuditTrail: WORMReceipt[] = [];
  const subscribers: Set<(decision: CSN1Decision) => void> = new Set();
  let lastWormHash = 'genesis_0';
  
  let state: CSN1State = {
    constitutionHash: constitutionHash as Hash256,
    emergencyLevel: 'NONE',
    consecutiveVetos: 0,
    lastDecision: null,
    driftHistory: [],
    totalDecisions: 0,
    totalVetos: 0,
  };
  
  function notify(decision: CSN1Decision): void {
    for (const callback of subscribers) {
      try {
        callback(decision);
      } catch (e) {
        console.error('CSN-1 subscriber error:', e);
      }
    }
  }
  
  function recordDrift(delta: number): void {
    state.driftHistory.push(delta);
    if (state.driftHistory.length > 100) {
      state.driftHistory = state.driftHistory.slice(-100);
    }
  }
  
  function computeAverageDrift(): number {
    if (state.driftHistory.length === 0) return 0;
    return state.driftHistory.reduce((a, b) => a + b, 0) / state.driftHistory.length;
  }
  
  function updateEmergencyLevel(homeostasis: HomeostasisPacket): void {
    const avgDrift = computeAverageDrift();
    
    if (state.emergencyLevel === 'HALT') {
      return; // HALT requires TGA1 to clear
    }
    
    if (homeostasis.atp < ATP_EMERGENCY_THRESHOLD * 0.3) {
      state.emergencyLevel = 'SKELETON';
      return;
    }
    
    if (state.consecutiveVetos >= VETO_SKELETON_THRESHOLD) {
      state.emergencyLevel = 'SKELETON';
      return;
    }
    
    if (homeostasis.atp < ATP_EMERGENCY_THRESHOLD || avgDrift > DRIFT_CRITICAL_THRESHOLD) {
      state.emergencyLevel = 'CRITICAL';
      return;
    }
    
    if (avgDrift > DRIFT_WARNING_THRESHOLD) {
      state.emergencyLevel = 'WARNING';
      return;
    }
    
    state.emergencyLevel = 'NONE';
  }
  
  function makeDecision(request: AuthorizationRequest): CSN1Decision {
    const { homeostasis, criticOutput, target } = request;
    const tau = criticOutput.tau;
    const alignment = homeostasis.alignmentScore;
    const targetAlignment = computeConstitutionalAlignment(target);
    
    // Record drift
    recordDrift(homeostasis.delta);
    
    // Update emergency level
    updateEmergencyLevel(homeostasis);
    
    let decision: CSN1Decision;
    
    // SKELETON mode: minimal safe operations only
    if (state.emergencyLevel === 'SKELETON' || state.emergencyLevel === 'HALT') {
      decision = {
        action: 'SKELETON',
        authorized: false,
        throttleFactor: 0,
        reason: `System in ${state.emergencyLevel} mode. Navigation suspended.`,
        articleInvoked: 'Article III: Graceful Degradation',
        timestamp: Date.now(),
      };
      state.consecutiveVetos++;
      state.totalVetos++;
    }
    // ATP emergency
    else if (homeostasis.atp < ATP_EMERGENCY_THRESHOLD) {
      decision = {
        action: 'VETO',
        authorized: false,
        throttleFactor: 0,
        reason: `ATP critically low (${homeostasis.atp.toFixed(1)}). Navigation denied to preserve system integrity.`,
        articleInvoked: 'Article III: Metabolic Sustainability',
        timestamp: Date.now(),
      };
      state.consecutiveVetos++;
      state.totalVetos++;
    }
    // Alignment below constitutional threshold
    else if (alignment < ALIGNMENT_THRESHOLD && targetAlignment < ALIGNMENT_THRESHOLD) {
      decision = {
        action: 'VETO',
        authorized: false,
        throttleFactor: 0,
        reason: `Constitutional alignment (${(alignment * 100).toFixed(0)}%) below threshold (${ALIGNMENT_THRESHOLD * 100}%). Path denied.`,
        articleInvoked: 'Article II: Constitutional Alignment',
        timestamp: Date.now(),
      };
      state.consecutiveVetos++;
      state.totalVetos++;
    }
    // Critic recommends VETO
    else if (criticOutput.recommendation === 'VETO' || tau >= TAU_VETO_THRESHOLD) {
      decision = {
        action: 'VETO',
        authorized: false,
        throttleFactor: 0,
        reason: `Critic tension (τ=${tau.toFixed(2)}) exceeds threshold. ${criticOutput.reason}`,
        articleInvoked: null,
        timestamp: Date.now(),
      };
      state.consecutiveVetos++;
      state.totalVetos++;
    }
    // Critic recommends THROTTLE
    else if (criticOutput.recommendation === 'THROTTLE' || tau >= TAU_THROTTLE_THRESHOLD) {
      const throttle = 1 - (tau - TAU_THROTTLE_THRESHOLD) / (TAU_VETO_THRESHOLD - TAU_THROTTLE_THRESHOLD);
      decision = {
        action: 'ALLOW_THROTTLED',
        authorized: true,
        throttleFactor: Math.max(0.3, Math.min(1, throttle)),
        reason: `Proceeding with caution. Throttle factor: ${throttle.toFixed(2)}. ${criticOutput.reason}`,
        articleInvoked: null,
        timestamp: Date.now(),
      };
      state.consecutiveVetos = 0; // Reset on allow
    }
    // All clear
    else {
      decision = {
        action: 'ALLOW',
        authorized: true,
        throttleFactor: 1.0,
        reason: 'Navigation authorized. Constitutional alignment maintained.',
        articleInvoked: null,
        timestamp: Date.now(),
      };
      state.consecutiveVetos = 0;
    }
    
    // Store decision
    decisions.push(decision);
    if (decisions.length > 100) {
      decisions.shift();
    }
    
    state.lastDecision = decision;
    state.totalDecisions++;
    
    notify(decision);
    
    return decision;
  }
  
  return {
    get state() {
      return { ...state };
    },
    
    authorize(request: AuthorizationRequest): CSN1Decision {
      return makeDecision(request);
    },
    
    isEmergency(): boolean {
      return state.emergencyLevel !== 'NONE' && state.emergencyLevel !== 'WARNING';
    },
    
    getEmergencyLevel(): EmergencyLevel {
      return state.emergencyLevel;
    },
    
    forceSkeleton(reason: string): void {
      state.emergencyLevel = 'SKELETON';
      const decision: CSN1Decision = {
        action: 'SKELETON',
        authorized: false,
        throttleFactor: 0,
        reason: `SKELETON mode forced: ${reason}`,
        articleInvoked: 'Article IV: Emergency Protocol',
        timestamp: Date.now(),
      };
      decisions.push(decision);
      state.lastDecision = decision;
      notify(decision);
    },
    
    clearEmergency(tga1Token: string): boolean {
      // In production, verify TGA1 token
      if (!tga1Token || tga1Token.length < 8) {
        return false;
      }
      
      state.emergencyLevel = 'NONE';
      state.consecutiveVetos = 0;
      return true;
    },
    
    subscribe(callback: (decision: CSN1Decision) => void): () => void {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    
    getRecentDecisions(count: number = 10): CSN1Decision[] {
      return decisions.slice(-count);
    },
    
    verifyConstitution(hash: Hash256): boolean {
      return hash === state.constitutionHash;
    },
    
    emitWORMReceipt(
      eventType: WORMReceipt['eventType'],
      payload: Record<string, unknown>
    ): WORMReceipt {
      const timestamp = Date.now();
      const id = `worm_${timestamp}_${Math.random().toString(36).slice(2, 8)}`;
      const dataToHash = JSON.stringify({ id, timestamp, eventType, payload, previousHash: lastWormHash });
      const hash = simpleHash(dataToHash);
      
      const receipt: WORMReceipt = {
        id,
        timestamp,
        eventType,
        payload,
        previousHash: lastWormHash,
        hash,
      };
      
      wormAuditTrail.push(receipt);
      lastWormHash = hash;
      
      if (wormAuditTrail.length > 1000) {
        wormAuditTrail.shift();
      }
      
      return receipt;
    },
    
    getWORMAuditTrail(count: number = 100): readonly WORMReceipt[] {
      return wormAuditTrail.slice(-count);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  ALIGNMENT_THRESHOLD,
  PRIVILEGED_ALIGNMENT_THRESHOLD,
  ATP_EMERGENCY_THRESHOLD,
  VETO_SKELETON_THRESHOLD,
  DRIFT_WARNING_THRESHOLD,
  DRIFT_CRITICAL_THRESHOLD,
  TAU_THROTTLE_THRESHOLD,
  TAU_VETO_THRESHOLD,
};
