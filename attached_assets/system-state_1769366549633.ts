/**
 * SYSTEM STATE MANAGEMENT
 * 
 * Terminal States, COE Mode, and Stop Conditions
 * 
 * Constitution v1.3.0 Manifest
 * GPT-5 Gap Closure: GAP 1 (Terminal State), GAP 2 (COE Sunset)
 */

import { EpochMs, Hash256 } from '../../../shared/ensemble-types';
import { EnforcementFailure } from './m0-enforcement';

// ═══════════════════════════════════════════════════════════════════════════════
// SYSTEM CONSTITUTIONAL STATE
// ═══════════════════════════════════════════════════════════════════════════════

export type SystemConstitutionalState = 
  | 'OPERATIONAL'
  | 'COE_MODE'
  | 'DEGRADED'
  | 'HALTED'
  | 'CONSTITUTIONALLY_INVALID';

export const TERMINAL_STATE: SystemConstitutionalState = 'CONSTITUTIONALLY_INVALID';

// ═══════════════════════════════════════════════════════════════════════════════
// TERMINAL STATE TRIGGERS
// ═══════════════════════════════════════════════════════════════════════════════

export type TerminalTrigger = 
  | 'M0_ENFORCER_CRASHED'
  | 'SILENCE_DETECTOR_SILENT'
  | 'GATE_TRACE_CHAIN_BROKEN_UNDETECTED'
  | 'SX1_BYPASSED_WITHOUT_HALT'
  | 'TGA1_ESCALATION_SUPPRESSED';

export const TERMINAL_TRIGGERS: TerminalTrigger[] = [
  'M0_ENFORCER_CRASHED',
  'SILENCE_DETECTOR_SILENT',
  'GATE_TRACE_CHAIN_BROKEN_UNDETECTED',
  'SX1_BYPASSED_WITHOUT_HALT',
  'TGA1_ESCALATION_SUPPRESSED'
];

export interface TerminalConstraints {
  noDownstreamAction: true;
  noCycleProceed: true;
  noOutputEmit: true;
  noAutomaticRecovery: true;
  requiresTGA1Intervention: true;
}

export const TERMINAL_CONSTRAINTS: TerminalConstraints = {
  noDownstreamAction: true,
  noCycleProceed: true,
  noOutputEmit: true,
  noAutomaticRecovery: true,
  requiresTGA1Intervention: true
};

// ═══════════════════════════════════════════════════════════════════════════════
// COE (Constrained Observational Execution) MODE
// ═══════════════════════════════════════════════════════════════════════════════

export interface COEPolicy {
  ratificationDate: string;
  maxDuration: number;
  sunsetDate: string;
  extensionsAllowed: false;
  onSunset: {
    if: 'SX1_NOT_PROCESS_ISOLATED';
    then: 'FORCE_CONSTITUTIONALLY_INVALID';
  };
  changeRequires: 'CONSTITUTIONAL_AMENDMENT';
}

export const COE_POLICY: COEPolicy = {
  ratificationDate: '2025-12-26',
  maxDuration: 30,
  sunsetDate: '2025-01-25',
  extensionsAllowed: false,
  onSunset: {
    if: 'SX1_NOT_PROCESS_ISOLATED',
    then: 'FORCE_CONSTITUTIONALLY_INVALID'
  },
  changeRequires: 'CONSTITUTIONAL_AMENDMENT'
};

export interface COERestrictions {
  noLearning: true;
  noPromotion: true;
  noPhaseTransition: true;
  noAnchorRefresh: true;
  noStatisticsReuse: true;
  outputsLabeled: 'non-canonical';
}

export const COE_RESTRICTIONS: COERestrictions = {
  noLearning: true,
  noPromotion: true,
  noPhaseTransition: true,
  noAnchorRefresh: true,
  noStatisticsReuse: true,
  outputsLabeled: 'non-canonical'
};

export function checkCOESunset(): { expired: boolean; daysRemaining: number } {
  const sunsetMs = Date.parse(COE_POLICY.sunsetDate);
  const nowMs = Date.now();
  const daysRemaining = Math.ceil((sunsetMs - nowMs) / (1000 * 60 * 60 * 24));
  
  return {
    expired: nowMs >= sunsetMs,
    daysRemaining: Math.max(0, daysRemaining)
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRACE COMPLETENESS (GAP 3)
// ═══════════════════════════════════════════════════════════════════════════════

export type TraceState = 'MISSING' | 'LATE' | 'PARTIAL' | 'VALID';

export interface TraceCompleteness {
  traceStates: {
    MISSING: 'No trace exists after timeout';
    LATE: 'Trace exists but arrived after deadline';
    PARTIAL: 'Trace exists but incomplete';
    VALID: 'Trace complete and on time';
  };
  timing: {
    emissionDeadline: number;
    arrivalDeadline: number;
    clockSkewTolerance: number;
  };
  implications: {
    MISSING: 'ENFORCEMENT_FAILURE → HALT';
    LATE: 'FLAG_ANOMALY → continue if within grace period';
    PARTIAL: 'ENFORCEMENT_FAILURE → HALT';
    VALID: 'PROCEED';
  };
  gracePeriod: {
    duration: number;
    maxConsecutive: number;
    action: 'DEFERRED_REVIEW';
  };
}

export const TRACE_COMPLETENESS: TraceCompleteness = {
  traceStates: {
    MISSING: 'No trace exists after timeout',
    LATE: 'Trace exists but arrived after deadline',
    PARTIAL: 'Trace exists but incomplete',
    VALID: 'Trace complete and on time'
  },
  timing: {
    emissionDeadline: 5000,
    arrivalDeadline: 10000,
    clockSkewTolerance: 1000
  },
  implications: {
    MISSING: 'ENFORCEMENT_FAILURE → HALT',
    LATE: 'FLAG_ANOMALY → continue if within grace period',
    PARTIAL: 'ENFORCEMENT_FAILURE → HALT',
    VALID: 'PROCEED'
  },
  gracePeriod: {
    duration: 30000,
    maxConsecutive: 3,
    action: 'DEFERRED_REVIEW'
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// PERSISTENT MARGINALITY (GAP 4)
// ═══════════════════════════════════════════════════════════════════════════════

export interface GateMarginality {
  gateId: string;
  threshold: number;
  actualValue: number;
  margin: number;
  marginPercent: number;
}

export interface GatePressureMonitor {
  marginalityThreshold: number;
  windowSize: number;
  history: GateMarginality[];
  
  trackMargin(gateId: string, threshold: number, actual: number): GateMarginality;
  checkPersistentMarginality(): boolean;
}

export function createGatePressureMonitor(windowSize: number = 50): GatePressureMonitor {
  const history: GateMarginality[] = [];
  const marginalityThreshold = 0.10;
  
  return {
    marginalityThreshold,
    windowSize,
    history,
    
    trackMargin(gateId: string, threshold: number, actual: number): GateMarginality {
      const margin = actual - threshold;
      const marginPercent = threshold !== 0 ? Math.abs(margin / threshold) : 0;
      
      const entry: GateMarginality = { gateId, threshold, actualValue: actual, margin, marginPercent };
      
      this.history.push(entry);
      if (this.history.length > windowSize * 10) {
        this.history.shift();
      }
      
      return entry;
    },
    
    checkPersistentMarginality(): boolean {
      const recent = this.history.slice(-windowSize);
      const marginalCount = recent.filter(g => g.marginPercent < marginalityThreshold).length;
      return marginalCount > windowSize * 0.5;
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// BOOTSTRAP CONSTANTS (GAP 7)
// ═══════════════════════════════════════════════════════════════════════════════

export interface BootstrapConstant {
  value: number;
  type: 'OPERATIONAL_HEURISTIC';
  justification: string;
  canBeOptimized: false;
  canBeRevised: true;
}

export const BOOTSTRAP_CONSTANTS: Record<string, BootstrapConstant> = {
  consecutiveAgreements: {
    value: 100,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true
  },
  thresholdPercent: {
    value: 0.05,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true
  },
  minimumDuration: {
    value: 3600000,
    type: 'OPERATIONAL_HEURISTIC',
    justification: 'Engineering estimate, not derived from theory',
    canBeOptimized: false,
    canBeRevised: true
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// ESCALATION TIERS (GAP 8)
// ═══════════════════════════════════════════════════════════════════════════════

export type EscalationResponse = 'HALT_SYSTEM' | 'FLAG_AND_CONTINUE' | 'LOG_AND_BATCH';

export interface EscalationTier {
  conditions: string[];
  response: EscalationResponse;
  tga1Action: string;
  maxDelay: number;
}

export const ESCALATION_TIERS: Record<string, EscalationTier> = {
  IMMEDIATE_HALT: {
    conditions: [
      'ENFORCEMENT_FAILURE',
      'CONSTITUTION_MISMATCH',
      'M0_VIOLATION',
      'TERMINAL_STATE_ENTERED'
    ],
    response: 'HALT_SYSTEM',
    tga1Action: 'IMMEDIATE_REVIEW_REQUIRED',
    maxDelay: 0
  },
  DEFERRED_REVIEW: {
    conditions: [
      'PERSISTENT_MARGINALITY',
      'CAPTURE_CONCERN',
      'SELECTION_MONOPOLY_WARNING',
      'LATE_TRACE_PATTERN'
    ],
    response: 'FLAG_AND_CONTINUE',
    tga1Action: 'REVIEW_WITHIN_24H',
    maxDelay: 86400000
  },
  PERIODIC_AUDIT: {
    conditions: [
      'SEMANTIC_HOLLOWING_TRIGGER',
      'DISTANCE_TO_THRESHOLD_TREND',
      'COE_DURATION_WARNING',
      'CLOCK_SKEW_ANOMALY'
    ],
    response: 'LOG_AND_BATCH',
    tga1Action: 'WEEKLY_REVIEW',
    maxDelay: 604800000
  }
};

export interface TGA1OverloadProtection {
  threshold: number;
  window: number;
  action: 'SYSTEM_PAUSE';
  reason: string;
}

export const TGA1_OVERLOAD_PROTECTION: TGA1OverloadProtection = {
  threshold: 10,
  window: 86400000,
  action: 'SYSTEM_PAUSE',
  reason: 'If TGA1 is overwhelmed, decisions degrade. Protect human authority by protecting human capacity.'
};

// ═══════════════════════════════════════════════════════════════════════════════
// SYSTEM STATE MANAGER
// ═══════════════════════════════════════════════════════════════════════════════

export interface SystemStateManager {
  state: SystemConstitutionalState;
  sx1Isolated: boolean;
  immediateHaltCount: number;
  lastHaltCountReset: EpochMs;
  enforcementFailures: EnforcementFailure[];
  
  transitionTo(newState: SystemConstitutionalState, reason: string): void;
  recordEnforcementFailure(failure: EnforcementFailure): void;
  triggerTerminalState(trigger: TerminalTrigger, description: string): void;
  checkAndEnforceCOESunset(): boolean;
  checkTGA1Overload(): boolean;
  setSX1Isolated(isolated: boolean): void;
  isOperational(): boolean;
  canProceed(): boolean;
  getStatus(): SystemStatus;
}

export interface SystemStatus {
  state: SystemConstitutionalState;
  coeStatus: { expired: boolean; daysRemaining: number };
  sx1Isolated: boolean;
  tga1Overloaded: boolean;
  enforcementFailureCount: number;
  canProceed: boolean;
}

export function createSystemStateManager(initialState: SystemConstitutionalState = 'COE_MODE'): SystemStateManager {
  let state = initialState;
  let sx1Isolated = false;
  let immediateHaltCount = 0;
  let lastHaltCountReset = Date.now();
  const enforcementFailures: EnforcementFailure[] = [];
  
  return {
    get state() { return state; },
    get sx1Isolated() { return sx1Isolated; },
    get immediateHaltCount() { return immediateHaltCount; },
    get lastHaltCountReset() { return lastHaltCountReset; },
    enforcementFailures,
    
    transitionTo(newState: SystemConstitutionalState, reason: string): void {
      const oldState = state;
      
      if (state === 'CONSTITUTIONALLY_INVALID') {
        console.error('[TERMINAL STATE LOCKED] Cannot transition from CONSTITUTIONALLY_INVALID without TGA1 intervention');
        return;
      }
      
      console.log(`[SYSTEM STATE] ${oldState} → ${newState}: ${reason}`);
      state = newState;
      
      if (newState === 'CONSTITUTIONALLY_INVALID') {
        console.error('[TERMINAL STATE] System is CONSTITUTIONALLY_INVALID. TGA1 intervention required.');
        console.error('[TERMINAL CONSTRAINTS] No downstream action, no cycle proceed, no output emit, no automatic recovery');
      }
    },
    
    recordEnforcementFailure(failure: EnforcementFailure): void {
      enforcementFailures.push(failure);
      immediateHaltCount++;
      
      const now = Date.now();
      if (now - lastHaltCountReset > TGA1_OVERLOAD_PROTECTION.window) {
        immediateHaltCount = 1;
        lastHaltCountReset = now;
      }
      
      if (failure.failureType === 'M0_ENFORCER_CRASHED' ||
          failure.failureType === 'SILENCE_DETECTED') {
        this.triggerTerminalState(
          failure.failureType as TerminalTrigger,
          failure.description
        );
      }
    },
    
    triggerTerminalState(trigger: TerminalTrigger, description: string): void {
      if (TERMINAL_TRIGGERS.includes(trigger)) {
        console.error(`[TERMINAL TRIGGER] ${trigger}: ${description}`);
        this.transitionTo('CONSTITUTIONALLY_INVALID', `Terminal trigger: ${trigger}`);
      }
    },
    
    checkAndEnforceCOESunset(): boolean {
      const sunset = checkCOESunset();
      
      if (sunset.expired && !sx1Isolated && state === 'COE_MODE') {
        this.triggerTerminalState(
          'SX1_BYPASSED_WITHOUT_HALT',
          'COE mode sunset expired without SX1 process isolation'
        );
        return true;
      }
      
      return false;
    },
    
    checkTGA1Overload(): boolean {
      return immediateHaltCount >= TGA1_OVERLOAD_PROTECTION.threshold;
    },
    
    setSX1Isolated(isolated: boolean): void {
      sx1Isolated = isolated;
      console.log(`[SYSTEM STATE] SX1 isolation: ${isolated ? 'ISOLATED' : 'EMBEDDED'}`);
    },
    
    isOperational(): boolean {
      return state === 'OPERATIONAL' || state === 'COE_MODE';
    },
    
    canProceed(): boolean {
      if (state === 'CONSTITUTIONALLY_INVALID') return false;
      if (state === 'HALTED') return false;
      if (this.checkTGA1Overload()) return false;
      return true;
    },
    
    getStatus(): SystemStatus {
      return {
        state,
        coeStatus: checkCOESunset(),
        sx1Isolated,
        tga1Overloaded: this.checkTGA1Overload(),
        enforcementFailureCount: enforcementFailures.length,
        canProceed: this.canProceed()
      };
    }
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// FINAL INVARIANT
// ═══════════════════════════════════════════════════════════════════════════════

export const FINAL_INVARIANT = {
  statement: 'No passing result is evidence of permanent safety',
  implications: [
    'Passing all gates does not prove correctness',
    'Green metrics do not prove health',
    'Silence from SX1 does not prove compliance',
    'Absence of escalation does not prove stability',
    'Success today does not guarantee success tomorrow'
  ],
  enforcement: 'CULTURAL',
  guardian: 'TGA1',
  checkMethod: 'Periodic reflection: Are we treating success as proof?'
} as const;
