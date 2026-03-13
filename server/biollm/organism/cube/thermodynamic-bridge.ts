/**
 * Thermodynamic Bridge: Lorenz → Boltzmann Temperature
 * 
 * L5 Directive: Maps kinetic energy of Lorenz attractor to exploration temperature.
 * Higher velocity in Lorenz space = Higher exploration/noise in Cube moves.
 * 
 * Constants (explicit, do not tune silently):
 * - Tmin = 0.01 (minimum temperature - near-greedy)
 * - Tmax = 0.50 (maximum temperature - high exploration)
 * - a = 0.02 (velocity scaling factor)
 * - b = 0.00 (offset)
 * - λ = 0.8 (EMA smoothing factor)
 */

export interface LorenzVelocity {
  x: number;
  y: number;
  z: number;
}

// Explicit constants - L5 Calibration
// Lorenz velocities in chaotic regime typically range 20-300
// To get oscillatory T in [0.01, 0.50], we use normalized velocity
// v_norm = v / 250 (typical max velocity)
// T = T_MIN + v_norm * (T_MAX - T_MIN)
// This gives oscillatory behavior as velocity changes
const T_MIN = 0.01;
const T_MAX = 0.50;
const VELOCITY_NORMALIZER = 250;  // Typical max Lorenz velocity
const EMA_LAMBDA = 0.3;  // Lower lambda = faster response to velocity changes

/**
 * Calculate Boltzmann temperature from Lorenz velocity
 * 
 * @param velocity - The velocity vector {x, y, z} from Lorenz derivatives
 * @param prevTemperature - Previous temperature for EMA smoothing (optional)
 * @returns Temperature in range [T_MIN, T_MAX]
 */
export function calculateLorenzTemperature(
  velocity: LorenzVelocity,
  prevTemperature?: number
): number {
  // 1. Compute velocity magnitude (kinetic energy proxy)
  const v = Math.sqrt(
    velocity.x * velocity.x + 
    velocity.y * velocity.y + 
    velocity.z * velocity.z
  );
  
  // 2. Normalize velocity and map to temperature range
  // v_norm in [0, 1], mapping to T in [T_MIN, T_MAX]
  const v_norm = Math.min(v / VELOCITY_NORMALIZER, 1.0);
  const T_raw = T_MIN + v_norm * (T_MAX - T_MIN);
  
  // 3. Clamp to valid temperature range (redundant but safe)
  const T_clamped = Math.max(T_MIN, Math.min(T_MAX, T_raw));
  
  // 4. Apply EMA smoothing if previous temperature provided
  if (prevTemperature !== undefined) {
    return EMA_LAMBDA * prevTemperature + (1 - EMA_LAMBDA) * T_clamped;
  }
  
  return T_clamped;
}

/**
 * Get velocity magnitude for debugging/telemetry
 */
export function velocityMagnitude(velocity: LorenzVelocity): number {
  return Math.sqrt(
    velocity.x * velocity.x + 
    velocity.y * velocity.y + 
    velocity.z * velocity.z
  );
}

/**
 * Temperature statistics for response/telemetry
 */
export interface TemperatureStats {
  T_min: number;
  T_max: number;
  T_mean: number;
  T_initial: number;
  T_final: number;
}

/**
 * Compute statistics from T_trace array
 */
export function computeTemperatureStats(T_trace: number[]): TemperatureStats {
  if (T_trace.length === 0) {
    return { T_min: 0, T_max: 0, T_mean: 0, T_initial: 0, T_final: 0 };
  }
  
  const T_min = Math.min(...T_trace);
  const T_max = Math.max(...T_trace);
  const T_mean = T_trace.reduce((a, b) => a + b, 0) / T_trace.length;
  const T_initial = T_trace[0];
  const T_final = T_trace[T_trace.length - 1];
  
  return { T_min, T_max, T_mean, T_initial, T_final };
}

// Export constants for testing
export const THERMO_CONSTANTS = {
  T_MIN,
  T_MAX,
  VELOCITY_NORMALIZER,
  EMA_LAMBDA
};
