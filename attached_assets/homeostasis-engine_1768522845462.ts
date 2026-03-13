/**
 * BioLLM Gene Mapping v1.1 — Homeostasis Engine
 * 
 * The HomeostasisPacket contains five indices that modulate Lorenz attractor
 * physics. This module computes and updates these indices based on organism
 * state and telemetry.
 * 
 * Indices (biological analogs):
 * - α (metabolicPressure): ATP/glucose → σ reduction
 * - δ (stressIndex): Cortisol → ρ reduction, β increase
 * - κ (coherenceIndex): Dopamine → curvature threshold increase
 * - λ (temporalDilation): Latency → dt scaling
 * - γ (inhibitionSignal): GABAergic → E2 strictness increase
 * 
 * @version 1.1
 */

import {
  HomeostasisPacket,
  LorenzParams,
  LorenzState,
  EpochMs,
  BASE_LORENZ_PARAMS
} from '../types';

// ============================================================================
// DEFAULT VALUES
// ============================================================================

/**
 * Create a default homeostasis packet (neutral state)
 */
export function createDefaultHomeostasis(): HomeostasisPacket {
  return {
    metabolicPressure: 0.0,    // α: No metabolic pressure
    stressIndex: 0.0,          // δ: No stress
    coherenceIndex: 0.5,       // κ: Moderate coherence
    temporalDilation: 1.0,     // λ: Normal time
    inhibitionSignal: 0.0,     // γ: No inhibition
    timestamp: Date.now() as EpochMs
  };
}

// ============================================================================
// INDEX BOUNDS
// ============================================================================

/**
 * Clamp a value to the valid range for homeostasis indices
 */
function clamp01(value: number): number {
  return Math.max(0.0, Math.min(1.0, value));
}

/**
 * Clamp temporal dilation (must be >= 1.0)
 */
function clampLambda(value: number): number {
  return Math.max(1.0, value);
}

/**
 * Validate and normalize a homeostasis packet
 */
export function normalizePacket(packet: HomeostasisPacket): HomeostasisPacket {
  return {
    metabolicPressure: clamp01(packet.metabolicPressure),
    stressIndex: clamp01(packet.stressIndex),
    coherenceIndex: clamp01(packet.coherenceIndex),
    temporalDilation: clampLambda(packet.temporalDilation),
    inhibitionSignal: clamp01(packet.inhibitionSignal),
    timestamp: packet.timestamp
  };
}

// ============================================================================
// PHYSICS MODULATION
// ============================================================================

/**
 * Compute modulated Lorenz parameters from homeostasis packet
 * 
 * Formulas (from Gene Mapping v1.1):
 * - σ = BASE_SIGMA * (1 - α * 0.3)
 * - ρ = BASE_RHO * (1 - δ * 0.4)
 * - β = BASE_BETA * (1 + δ * 0.2)
 * - dt = BASE_DT / λ
 */
export function modulateLorenzParams(
  homeostasis: HomeostasisPacket,
  baseParams: LorenzParams = BASE_LORENZ_PARAMS
): LorenzParams {
  const { metabolicPressure: alpha, stressIndex: delta, temporalDilation: lambda } = homeostasis;

  return {
    // σ reduction under metabolic pressure (less sensitive to perturbations)
    sigma: baseParams.sigma * (1 - alpha * 0.3),
    
    // ρ reduction under stress (less explorative)
    rho: baseParams.rho * (1 - delta * 0.4),
    
    // β increase under stress (faster dissipation)
    beta: baseParams.beta * (1 + delta * 0.2),
    
    // dt scaling under temporal dilation (slower integration)
    dt: baseParams.dt / lambda
  };
}

/**
 * Compute curvature threshold from coherence index
 * Formula: curvatureThreshold = BASE * (1 + κ * 0.5)
 */
export function computeCurvatureThreshold(
  homeostasis: HomeostasisPacket,
  baseCurvatureThreshold: number = 2.0
): number {
  return baseCurvatureThreshold * (1 + homeostasis.coherenceIndex * 0.5);
}

/**
 * Compute E2 strictness from inhibition signal
 * Formula: e2Strictness = BASE * (1 + γ * 0.3)
 */
export function computeE2Strictness(
  homeostasis: HomeostasisPacket,
  baseStrictness: number = 1.0
): number {
  return baseStrictness * (1 + homeostasis.inhibitionSignal * 0.3);
}

/**
 * Compute resistance modulation from stress
 * Higher stress → higher resistance to trajectory changes
 */
export function computeResistanceModulation(homeostasis: HomeostasisPacket): number {
  return 1.0 + homeostasis.stressIndex * 0.5;
}

// ============================================================================
// INDEX UPDATES
// ============================================================================

/**
 * Update metabolic pressure (α) based on energy consumption
 */
export function updateMetabolicPressure(
  current: HomeostasisPacket,
  energyConsumed: number,
  totalBudget: number
): HomeostasisPacket {
  const newAlpha = clamp01(energyConsumed / totalBudget);
  return {
    ...current,
    metabolicPressure: newAlpha,
    timestamp: Date.now() as EpochMs
  };
}

/**
 * Update stress index (δ) based on error rate and anomalies
 */
export function updateStressIndex(
  current: HomeostasisPacket,
  errorRate: number,
  anomalyCount: number
): HomeostasisPacket {
  // Stress increases with errors and anomalies
  const baseStress = errorRate * 0.5 + (anomalyCount > 0 ? 0.2 : 0);
  const newDelta = clamp01(current.stressIndex * 0.9 + baseStress * 0.1);
  
  return {
    ...current,
    stressIndex: newDelta,
    timestamp: Date.now() as EpochMs
  };
}

/**
 * Update coherence index (κ) based on protein crystallization success
 */
export function updateCoherenceIndex(
  current: HomeostasisPacket,
  crystallizationSuccess: boolean
): HomeostasisPacket {
  // Coherence increases on success, decreases on failure
  const delta = crystallizationSuccess ? 0.05 : -0.1;
  const newKappa = clamp01(current.coherenceIndex + delta);
  
  return {
    ...current,
    coherenceIndex: newKappa,
    timestamp: Date.now() as EpochMs
  };
}

/**
 * Update temporal dilation (λ) based on processing latency
 */
export function updateTemporalDilation(
  current: HomeostasisPacket,
  latencyMs: number,
  baselineLatencyMs: number = 100
): HomeostasisPacket {
  // λ scales with latency ratio
  const newLambda = clampLambda(latencyMs / baselineLatencyMs);
  
  return {
    ...current,
    temporalDilation: newLambda,
    timestamp: Date.now() as EpochMs
  };
}

/**
 * Update inhibition signal (γ) based on E2 violations
 */
export function updateInhibitionSignal(
  current: HomeostasisPacket,
  violationOccurred: boolean,
  violationSeverity: 'warning' | 'error' | 'critical' = 'error'
): HomeostasisPacket {
  if (!violationOccurred) {
    // Gradual relaxation when no violations
    const newGamma = clamp01(current.inhibitionSignal * 0.95);
    return {
      ...current,
      inhibitionSignal: newGamma,
      timestamp: Date.now() as EpochMs
    };
  }

  // Increase based on severity
  const severityMultiplier = {
    warning: 0.1,
    error: 0.2,
    critical: 0.4
  }[violationSeverity];

  const newGamma = clamp01(current.inhibitionSignal + severityMultiplier);
  
  return {
    ...current,
    inhibitionSignal: newGamma,
    timestamp: Date.now() as EpochMs
  };
}

// ============================================================================
// COMPOSITE UPDATES
// ============================================================================

export interface MeshMetrics {
  energyConsumed: number;
  totalBudget: number;
  errorRate: number;
  anomalyCount: number;
  latencyMs: number;
  crystallizationSuccess: boolean | null;
  e2ViolationOccurred: boolean;
  e2ViolationSeverity?: 'warning' | 'error' | 'critical';
}

/**
 * Compute full homeostasis update from mesh metrics
 */
export function computeHomeostasisUpdate(
  current: HomeostasisPacket,
  metrics: MeshMetrics
): HomeostasisPacket {
  let updated = { ...current };

  // Update α (metabolic pressure)
  updated = updateMetabolicPressure(updated, metrics.energyConsumed, metrics.totalBudget);

  // Update δ (stress)
  updated = updateStressIndex(updated, metrics.errorRate, metrics.anomalyCount);

  // Update κ (coherence) if crystallization occurred
  if (metrics.crystallizationSuccess !== null) {
    updated = updateCoherenceIndex(updated, metrics.crystallizationSuccess);
  }

  // Update λ (temporal dilation)
  updated = updateTemporalDilation(updated, metrics.latencyMs);

  // Update γ (inhibition)
  updated = updateInhibitionSignal(
    updated,
    metrics.e2ViolationOccurred,
    metrics.e2ViolationSeverity
  );

  return normalizePacket(updated);
}

// ============================================================================
// LORENZ STATE INTEGRATION
// ============================================================================

/**
 * Apply one Lorenz step with modulated parameters
 */
export function lorenzStep(
  state: LorenzState,
  homeostasis: HomeostasisPacket
): LorenzState {
  const params = modulateLorenzParams(homeostasis);
  const { sigma, rho, beta, dt } = params;
  const { x, y, z, t } = state;

  // Lorenz equations
  const dx = sigma * (y - x) * dt;
  const dy = (x * (rho - z) - y) * dt;
  const dz = (x * y - beta * z) * dt;

  // Apply bounds
  const newX = Math.max(-50, Math.min(50, x + dx));
  const newY = Math.max(-50, Math.min(50, y + dy));
  const newZ = Math.max(0, Math.min(50, z + dz));

  return {
    x: newX,
    y: newY,
    z: newZ,
    t: t + dt
  };
}

/**
 * Detect wing switch in Lorenz attractor
 * Returns true if trajectory has switched from one wing to the other
 */
export function detectWingSwitch(previous: LorenzState, current: LorenzState): boolean {
  // Wing switch occurs when x crosses zero
  return (previous.x > 0 && current.x < 0) || (previous.x < 0 && current.x > 0);
}

/**
 * Detect Lorenz drift (trajectory escaping bounds)
 */
export function detectLorenzDrift(state: LorenzState): boolean {
  const { x, y, z } = state;
  return Math.abs(x) >= 50 || Math.abs(y) >= 50 || z <= 0 || z >= 50;
}

// ============================================================================
// HOMEOSTASIS LOOP
// ============================================================================

/**
 * Homeostasis loop state
 */
interface HomeostasisLoopState {
  packet: HomeostasisPacket;
  lorenzState: LorenzState;
  lastUpdateTime: EpochMs;
  stepCount: number;
}

let loopState: HomeostasisLoopState | null = null;

/**
 * Initialize the homeostasis loop
 */
export function initializeHomeostasisLoop(
  initialLorenzState: LorenzState = { x: 1, y: 1, z: 1, t: 0 }
): HomeostasisLoopState {
  loopState = {
    packet: createDefaultHomeostasis(),
    lorenzState: initialLorenzState,
    lastUpdateTime: Date.now() as EpochMs,
    stepCount: 0
  };
  return loopState;
}

/**
 * Step the homeostasis loop
 */
export function stepHomeostasisLoop(metrics: MeshMetrics): HomeostasisLoopState {
  if (!loopState) {
    loopState = initializeHomeostasisLoop();
  }

  // Update homeostasis packet
  loopState.packet = computeHomeostasisUpdate(loopState.packet, metrics);

  // Step Lorenz
  const previousLorenz = loopState.lorenzState;
  loopState.lorenzState = lorenzStep(previousLorenz, loopState.packet);
  
  // Update metadata
  loopState.lastUpdateTime = Date.now() as EpochMs;
  loopState.stepCount++;

  return loopState;
}

/**
 * Get current homeostasis state
 */
export function getHomeostasisState(): HomeostasisLoopState | null {
  return loopState;
}

/**
 * Reset homeostasis loop
 */
export function resetHomeostasisLoop(): void {
  loopState = null;
}
