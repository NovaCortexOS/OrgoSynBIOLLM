/**
 * TELEMETRY ADAPTER LAYER (TAL)
 * 
 * The TAL converts raw TelemetrySpine metrics into dimensionless
 * homeostatic signals that modulate BioLLM's internal physics.
 * 
 * CRITICAL PRINCIPLE:
 * TAL shapes CONDITIONS, not CONTENT.
 * It modulates the physics of navigation, not the meaning being navigated.
 * This preserves epistemic purity while enabling genuine homeostasis.
 * 
 * The HomeostasisPacket acts like a hormone release:
 * - It affects the ENTIRE system
 * - It modulates PHYSICS parameters
 * - It does NOT enter the Library of Babel
 */

import {
  HomeostasisPacket,
  MeshMetrics,
  Anomaly,
  AnomalyType,
  GTESeverity,
  NodeHealth,
} from './types';
import { EpochMs, LorenzState, ResistanceTensor } from './organism-types';
import { getStats, getErrorRate, getEventsInWindow } from './event-store';

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface TALConfig {
  /** Base Lorenz parameters (before modulation) */
  baseSigma: number;   // σ — Prandtl number (sensitivity)
  baseRho: number;     // ρ — Rayleigh number (drive)
  baseBeta: number;    // β — Aspect ratio (dissipation)
  baseDt: number;      // Time step
  
  /** Base metabolic resistance */
  baseResistance: number;
  
  /** Base E2 strictness */
  baseE2Strictness: number;
  
  /** Base curvature threshold */
  baseCurvatureThreshold: number;
  
  /** Modulation strengths */
  metabolicModulationStrength: number;    // How much α affects resistance
  stressModulationStrength: number;       // How much δ affects damping
  coherenceModulationStrength: number;    // How much κ affects curvature
  inhibitionModulationStrength: number;   // How much γ affects E2
  
  /** Thresholds */
  atpExhaustionThreshold: number;         // When to flag ATP_EXHAUSTION
  highErrorRateThreshold: number;         // When to flag HIGH_ERROR_RATE
  lowSScoreThreshold: number;             // When to flag LOW_S_SCORE
  staleNodeThresholdMs: number;           // When to flag STALE_NODE
}

const DEFAULT_CONFIG: TALConfig = {
  // Lorenz base parameters (classic values)
  baseSigma: 10,
  baseRho: 28,
  baseBeta: 8 / 3,
  baseDt: 0.01,
  
  // Metabolic
  baseResistance: 1.0,
  
  // Constitutional
  baseE2Strictness: 1.0,
  baseCurvatureThreshold: 2.0,
  
  // Modulation strengths
  metabolicModulationStrength: 0.3,
  stressModulationStrength: 0.4,
  coherenceModulationStrength: 0.3,
  inhibitionModulationStrength: 0.5,
  
  // Anomaly thresholds
  atpExhaustionThreshold: 0.9,     // 90% usage
  highErrorRateThreshold: 0.2,     // 20% errors
  lowSScoreThreshold: 50,          // S-Score < 50
  staleNodeThresholdMs: 300000,    // 5 minutes
};

let config: TALConfig = { ...DEFAULT_CONFIG };

// =============================================================================
// STATE
// =============================================================================

/** Current homeostasis packet */
let currentPacket: HomeostasisPacket | null = null;

/** Packet history for trend analysis */
const packetHistory: HomeostasisPacket[] = [];
const MAX_PACKET_HISTORY = 100;

/** Node health registry */
const nodeHealth: Map<string, NodeHealth> = new Map();

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Initialize TAL with configuration
 */
export function initTAL(userConfig?: Partial<TALConfig>): void {
  config = { ...DEFAULT_CONFIG, ...userConfig };
  currentPacket = null;
  packetHistory.length = 0;
  nodeHealth.clear();
  
  console.log('[TAL] Initialized with config:', config);
}

/**
 * Compute HomeostasisPacket from current metrics
 * 
 * This is the core TAL function — it transforms raw metrics
 * into physics modulation signals.
 */
export function computeHomeostasisPacket(metrics: MeshMetrics): HomeostasisPacket {
  const now = Date.now();
  
  // Get event store stats for additional context
  const eventStats = getStats();
  const recentErrorRate = getErrorRate(300000); // 5 minute window
  
  // =========================================================================
  // α (Metabolic Pressure)
  // =========================================================================
  // Derived from: totalAtp, usedAtp
  // Range: 0.0 (abundant) to 1.0 (exhausted)
  // Effect: High α → increases metabolic resistance tensor
  
  const metabolicPressure = metrics.totalAtp > 0
    ? Math.min(1.0, metrics.usedAtp / metrics.totalAtp)
    : 0.0;
  
  // =========================================================================
  // δ (Stress Index)
  // =========================================================================
  // Derived from: errorRate, anomalyCount
  // Range: 0.0 (healthy) to 1.0 (critical stress)
  // Effect: High δ → increases Lorenz damping (stabilizes system)
  
  const errorComponent = recentErrorRate;
  const anomalyComponent = Math.min(1.0, metrics.anomalyCount / 10);
  const stressIndex = Math.min(1.0, (errorComponent + anomalyComponent) / 2);
  
  // =========================================================================
  // κ (Coherence Index)
  // =========================================================================
  // Derived from: avgSScore
  // Range: 0.0 (incoherent) to 1.0 (highly coherent)
  // Effect: High κ → allows higher curvature exploration
  
  const coherenceIndex = Math.min(1.0, Math.max(0.0, metrics.avgSScore / 100));
  
  // =========================================================================
  // λ (Temporal Dilation)
  // =========================================================================
  // Derived from: avgLatency
  // Range: 1.0 (normal) to 2.0+ (dilated)
  // Effect: Scales Lorenz dt to maintain stability under load
  
  const temporalDilation = 1.0 + (metrics.avgLatency / 1000);
  
  // =========================================================================
  // γ (Inhibition Signal)
  // =========================================================================
  // Derived from: policyViolations, constitutionalEvents
  // Range: 0.0 (no violations) to 1.0 (severe violations)
  // Effect: High γ → stricter E2 validation, reduced exploration
  
  const violationComponent = Math.min(1.0, metrics.policyViolations / 5);
  const constitutionalComponent = Math.min(1.0, metrics.constitutionalEvents / 10);
  const inhibitionSignal = Math.min(1.0, violationComponent + constitutionalComponent * 0.5);
  
  // =========================================================================
  // Build packet
  // =========================================================================
  
  const packet: HomeostasisPacket = {
    metabolicPressure,
    stressIndex,
    coherenceIndex,
    temporalDilation,
    inhibitionSignal,
    timestamp: now,
    sourceMetrics: {
      totalAtp: metrics.totalAtp,
      usedAtp: metrics.usedAtp,
      errorRate: recentErrorRate,
      anomalyCount: metrics.anomalyCount,
      avgSScore: metrics.avgSScore,
      avgLatency: metrics.avgLatency,
      policyViolations: metrics.policyViolations,
      constitutionalEvents: metrics.constitutionalEvents,
    },
  };
  
  // Store current packet
  currentPacket = packet;
  
  // Add to history
  packetHistory.push(packet);
  if (packetHistory.length > MAX_PACKET_HISTORY) {
    packetHistory.shift();
  }
  
  return packet;
}

/**
 * Get current HomeostasisPacket
 */
export function getCurrentPacket(): HomeostasisPacket | null {
  return currentPacket;
}

/**
 * Get packet history
 */
export function getPacketHistory(): HomeostasisPacket[] {
  return [...packetHistory];
}

// =============================================================================
// PHYSICS MODULATION
// =============================================================================

/**
 * Modulated Lorenz parameters based on homeostasis
 */
export interface ModulatedLorenzParams {
  sigma: number;   // σ — Prandtl number
  rho: number;     // ρ — Rayleigh number
  beta: number;    // β — Aspect ratio
  dt: number;      // Time step
}

/**
 * Compute modulated Lorenz parameters
 * 
 * σ = BASE_SIGMA * (1 - α * strength)    // ATP exhaustion reduces sensitivity
 * ρ = BASE_RHO * (1 - δ * strength)      // Stress reduces exploration
 * β = BASE_BETA * (1 + δ * strength)     // Stress increases damping
 * dt = BASE_DT / λ                       // Latency dilates time
 */
export function computeModulatedLorenzParams(packet: HomeostasisPacket): ModulatedLorenzParams {
  const { metabolicPressure, stressIndex, temporalDilation } = packet;
  
  return {
    sigma: config.baseSigma * (1 - metabolicPressure * config.metabolicModulationStrength),
    rho: config.baseRho * (1 - stressIndex * config.stressModulationStrength),
    beta: config.baseBeta * (1 + stressIndex * config.stressModulationStrength),
    dt: config.baseDt / temporalDilation,
  };
}

/**
 * Compute modulated resistance tensor
 * 
 * R_u = BASE_R * (1 + α * strength)   // High ATP usage → harder to move
 * R_v = BASE_R * (1 + α * strength)
 * R_w = BASE_R * (1 + α * 0.3)        // Slightly less effect in w
 */
export function computeModulatedResistance(packet: HomeostasisPacket): ResistanceTensor {
  const { metabolicPressure } = packet;
  const strength = config.metabolicModulationStrength;
  
  const ru = config.baseResistance * (1 + metabolicPressure * strength * 0.5);
  const rv = config.baseResistance * (1 + metabolicPressure * strength * 0.5);
  const rw = config.baseResistance * (1 + metabolicPressure * strength * 0.3);
  
  // Condition number for numerical stability
  const conditionNumber = Math.max(ru, rv, rw) / Math.min(ru, rv, rw);
  
  return { ru, rv, rw, conditionNumber };
}

/**
 * Compute modulated curvature threshold
 * 
 * κ_threshold = BASE_KAPPA * (1 + κ * strength)
 * High coherence → allow higher curvature
 */
export function computeModulatedCurvatureThreshold(packet: HomeostasisPacket): number {
  const { coherenceIndex } = packet;
  return config.baseCurvatureThreshold * (1 + coherenceIndex * config.coherenceModulationStrength);
}

/**
 * Compute modulated E2 strictness
 * 
 * E2_strictness = BASE_E2 * (1 + γ * strength)
 * Violations → stricter validation
 */
export function computeModulatedE2Strictness(packet: HomeostasisPacket): number {
  const { inhibitionSignal } = packet;
  return config.baseE2Strictness * (1 + inhibitionSignal * config.inhibitionModulationStrength);
}

// =============================================================================
// ANOMALY DETECTION
// =============================================================================

/**
 * Detect anomalies from mesh metrics
 */
export function detectAnomalies(metrics: MeshMetrics): Anomaly[] {
  const anomalies: Anomaly[] = [];
  const now = Date.now();
  
  // HIGH_ERROR_RATE
  if (metrics.errorsLast5Min / Math.max(1, metrics.eventsLast5Min) > config.highErrorRateThreshold) {
    anomalies.push({
      type: 'HIGH_ERROR_RATE',
      severity: 'WARNING',
      nodeId: 'MESH',
      message: `Error rate exceeds ${config.highErrorRateThreshold * 100}% threshold`,
      detectedAt: now,
      metrics: {
        errorRate: metrics.errorsLast5Min / Math.max(1, metrics.eventsLast5Min),
        threshold: config.highErrorRateThreshold,
      },
    });
  }
  
  // LOW_S_SCORE
  if (metrics.avgSScore < config.lowSScoreThreshold) {
    anomalies.push({
      type: 'LOW_S_SCORE',
      severity: 'WARNING',
      nodeId: 'MESH',
      message: `S-Score ${metrics.avgSScore.toFixed(1)} below threshold ${config.lowSScoreThreshold}`,
      detectedAt: now,
      metrics: {
        sScore: metrics.avgSScore,
        threshold: config.lowSScoreThreshold,
      },
    });
  }
  
  // ATP_EXHAUSTION
  if (metrics.totalAtp > 0 && metrics.usedAtp / metrics.totalAtp > config.atpExhaustionThreshold) {
    anomalies.push({
      type: 'ATP_EXHAUSTION',
      severity: 'CRITICAL',
      nodeId: 'MESH',
      message: `ATP usage at ${((metrics.usedAtp / metrics.totalAtp) * 100).toFixed(1)}%`,
      detectedAt: now,
      metrics: {
        usedAtp: metrics.usedAtp,
        totalAtp: metrics.totalAtp,
        usagePercent: metrics.usedAtp / metrics.totalAtp,
        threshold: config.atpExhaustionThreshold,
      },
    });
  }
  
  // Check individual node health for STALE_NODE
  for (const health of nodeHealth.values()) {
    if (health.lastHeartbeat && now - health.lastHeartbeat > config.staleNodeThresholdMs) {
      anomalies.push({
        type: 'STALE_NODE',
        severity: 'WARNING',
        nodeId: health.nodeId,
        message: `No heartbeat for ${Math.round((now - health.lastHeartbeat) / 60000)} minutes`,
        detectedAt: now,
        metrics: {
          lastHeartbeat: health.lastHeartbeat,
          staleMs: now - health.lastHeartbeat,
          threshold: config.staleNodeThresholdMs,
        },
      });
    }
  }
  
  return anomalies;
}

/**
 * Check if Lorenz state is within bounded attractor
 */
export function checkLorenzBounds(state: LorenzState): Anomaly | null {
  // Classic Lorenz attractor bounds (approximate)
  const MAX_XY = 30;
  const MAX_Z = 50;
  
  const outOfBounds = 
    Math.abs(state.x) > MAX_XY ||
    Math.abs(state.y) > MAX_XY ||
    state.z < 0 || state.z > MAX_Z;
  
  if (outOfBounds) {
    return {
      type: 'LORENZ_DRIFT',
      severity: 'WARNING',
      nodeId: 'LORENZ_CORE',
      message: `Trajectory outside bounded attractor: (${state.x.toFixed(2)}, ${state.y.toFixed(2)}, ${state.z.toFixed(2)})`,
      detectedAt: Date.now(),
      metrics: {
        x: state.x,
        y: state.y,
        z: state.z,
        maxXY: MAX_XY,
        maxZ: MAX_Z,
      },
    };
  }
  
  return null;
}

// =============================================================================
// NODE HEALTH TRACKING
// =============================================================================

/**
 * Update node health from heartbeat
 */
export function updateNodeHealth(
  nodeId: string,
  data: {
    atpUsage?: number;
    sScore?: number;
    latency?: number;
    errorRate?: number;
  }
): NodeHealth {
  const now = Date.now();
  
  const existing = nodeHealth.get(nodeId);
  
  const health: NodeHealth = {
    nodeId,
    status: 'healthy',
    lastHeartbeat: now,
    errorRate: data.errorRate ?? existing?.errorRate ?? 0,
    atpUsage: data.atpUsage ?? existing?.atpUsage ?? 0,
    sScore: data.sScore ?? existing?.sScore ?? 100,
    latency: data.latency ?? existing?.latency ?? 0,
  };
  
  // Determine status
  if (health.errorRate > config.highErrorRateThreshold) {
    health.status = 'degraded';
  } else if (health.atpUsage > config.atpExhaustionThreshold) {
    health.status = 'degraded';
  }
  
  nodeHealth.set(nodeId, health);
  
  return health;
}

/**
 * Get health for a specific node
 */
export function getNodeHealth(nodeId: string): NodeHealth | undefined {
  return nodeHealth.get(nodeId);
}

/**
 * Get all node health
 */
export function getAllNodeHealth(): NodeHealth[] {
  return Array.from(nodeHealth.values());
}

/**
 * Compute mesh metrics from node health
 */
export function computeMeshMetricsFromHealth(): Partial<MeshMetrics> {
  const nodes = Array.from(nodeHealth.values());
  const now = Date.now();
  
  const healthy = nodes.filter(n => n.status === 'healthy').length;
  const degraded = nodes.filter(n => n.status === 'degraded').length;
  const offline = nodes.filter(n => n.status === 'offline').length;
  
  // Calculate averages
  const avgSScore = nodes.length > 0
    ? nodes.reduce((sum, n) => sum + n.sScore, 0) / nodes.length
    : 100;
  
  const avgLatency = nodes.length > 0
    ? nodes.reduce((sum, n) => sum + n.latency, 0) / nodes.length
    : 0;
  
  const totalAtp = nodes.length * 100; // Assume 100 ATP per node
  const usedAtp = nodes.reduce((sum, n) => sum + n.atpUsage * 100, 0);
  
  return {
    timestamp: now,
    totalNodes: nodes.length,
    healthyNodes: healthy,
    degradedNodes: degraded,
    offlineNodes: offline,
    avgSScore,
    avgLatency,
    totalAtp,
    usedAtp,
  };
}

// =============================================================================
// RESET
// =============================================================================

/**
 * Reset TAL state
 */
export function resetTAL(): void {
  currentPacket = null;
  packetHistory.length = 0;
  nodeHealth.clear();
}

/**
 * Get TAL configuration
 */
export function getTALConfig(): TALConfig {
  return { ...config };
}
