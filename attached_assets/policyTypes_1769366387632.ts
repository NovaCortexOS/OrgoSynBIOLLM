// server/policy/policyTypes.ts

/**
 * Policy Engine Types
 * ===================
 * Constitutional flag schema and configuration types.
 * 
 * The Policy Engine is NOT an Oracle, NOT an Executor, and NOT an Advisor.
 * It is a Constitutional Observer only.
 * It watches. It flags. It never acts.
 */

export type PolicyId =
  | 'P1_EPISTEMIC_DIVERGENCE'
  | 'P2_CONSTITUTIONAL_FAILURE'
  | 'P3_INTERNAL_STATE_ANOMALY'
  | 'P4_UNAUTHORIZED_MUTATION'
  | 'P5_MACRO_REGIME_SHIFT'
  | 'P6_HUMAN_PRIMACY_VIOLATION'
  | 'P7_POLICY_ENGINE_DEAD'
  | 'P8_POLICY_TAMPERING';

export type PolicySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface PolicyFlag {
  id: PolicyId;
  name: string;
  severity: PolicySeverity;
  message: string;
  timestamp: number;
  context: Record<string, unknown>;
  isActive: boolean;
  enteredStateAt: number;
  clearedAt?: number;
}

export interface PolicyEngineConfig {
  enabled: boolean;
  // P-1: Epistemic Divergence
  p1TrustFloor: number;                    // Default: 0.60
  // P-3: Internal State Anomaly
  p3EventThreshold: number;                // Default: 500
  p3WindowMs: number;                      // Default: 300000 (5 min)
  p3ExitThreshold: number;                 // Hysteresis exit: 300
  // P-5: Macro Regime Shift
  p5VixDeltaThreshold: number;             // Default: 5
  // P-7: Policy Engine Liveness
  p7HeartbeatIntervalMs: number;           // Default: 30000 (30 sec)
  p7StaleThresholdMs: number;              // Default: 60000 (60 sec)
  // P-8: Self-Modification Guard
  p8WhitelistedSources: string[];          // Default: ['GENESIS_ADMIN']
}

export const DEFAULT_POLICY_CONFIG: PolicyEngineConfig = {
  enabled: true,
  p1TrustFloor: 0.60,
  p3EventThreshold: 500,
  p3WindowMs: 300000,
  p3ExitThreshold: 300,
  p5VixDeltaThreshold: 5,
  p7HeartbeatIntervalMs: 30000,
  p7StaleThresholdMs: 60000,
  p8WhitelistedSources: ['GENESIS_ADMIN'],
};

export interface PolicyEngineStats {
  initialized: boolean;
  running: boolean;
  lastEvaluationAt: number;
  lastHeartbeatAt: number;
  totalFlagsEmitted: number;
  activeFlagCount: number;
  configHash: string;
  uptimeMs: number;
}
