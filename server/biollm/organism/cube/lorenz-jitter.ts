/**
 * L5 LORENZ JITTER - Phase 3 Chaotic Coordinate Perturbation
 * 
 * Applies small chaotic perturbations to query coordinates using
 * the Lorenz attractor state. This adds controlled variety to
 * tower selection without introducing true randomness.
 * 
 * FORMULA: jitteredCoord = baseCoord + lorenz * INTENSITY * 256
 * EFFECT: ±2 units on 256-grid (at INTENSITY = 0.02)
 * 
 * Physics Interpretation:
 * - Lorenz attractor provides deterministic chaos
 * - Same Lorenz state → same jitter (reproducible)
 * - Jitter prevents identical queries from always hitting same tower
 * - Intensity is tunable for debugging (set to 0 to disable)
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 */

// L5 CONSTANTS
const DEFAULT_JITTER_INTENSITY = 0.02;  // ±2 units on 256 grid

export interface LorenzState {
  x: number;  // Typical range: [-20, 20]
  y: number;  // Typical range: [-30, 30]
  z: number;  // Typical range: [0, 50]
}

export interface BabelCoordinate {
  u: number;  // 0-255
  v: number;  // 0-255
  w: number;  // 0-255
}

export interface JitterResult {
  original: BabelCoordinate;
  jittered: BabelCoordinate;
  delta: { du: number; dv: number; dw: number };
  lorenzState: LorenzState;
  intensity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Normalize Lorenz coordinates to [-1, 1] range
 * Based on typical Lorenz attractor bounds
 */
function normalizeLorenz(lorenz: LorenzState): { nx: number; ny: number; nz: number } {
  return {
    nx: lorenz.x / 20,           // x ∈ [-20, 20] → [-1, 1]
    ny: lorenz.y / 30,           // y ∈ [-30, 30] → [-1, 1]
    nz: (lorenz.z - 25) / 25,    // z ∈ [0, 50] → [-1, 1]
  };
}

/**
 * Apply Lorenz-based jitter to a Babel coordinate
 * 
 * @param baseCoord - Original coordinate
 * @param lorenz - Current Lorenz attractor state
 * @param intensity - Jitter intensity (default: 0.02 = ±2 units)
 * @returns Jittered coordinate with delta information
 */
export function applyLorenzJitter(
  baseCoord: BabelCoordinate,
  lorenz: LorenzState,
  intensity: number = DEFAULT_JITTER_INTENSITY
): JitterResult {
  const { nx, ny, nz } = normalizeLorenz(lorenz);
  
  // Calculate deltas (in 0-255 space)
  const du = nx * intensity * 256;
  const dv = ny * intensity * 256;
  const dw = nz * intensity * 256;
  
  // Apply and clamp
  const jittered: BabelCoordinate = {
    u: clamp(Math.round(baseCoord.u + du), 0, 255),
    v: clamp(Math.round(baseCoord.v + dv), 0, 255),
    w: clamp(Math.round(baseCoord.w + dw), 0, 255),
  };
  
  return {
    original: baseCoord,
    jittered,
    delta: { du, dv, dw },
    lorenzState: lorenz,
    intensity,
  };
}

/**
 * Simple Lorenz jitter that just returns the jittered coordinate
 */
export function jitterCoordinate(
  coord: BabelCoordinate,
  lorenz: LorenzState,
  intensity: number = DEFAULT_JITTER_INTENSITY
): BabelCoordinate {
  const { nx, ny, nz } = normalizeLorenz(lorenz);
  
  return {
    u: clamp(Math.round(coord.u + nx * intensity * 256), 0, 255),
    v: clamp(Math.round(coord.v + ny * intensity * 256), 0, 255),
    w: clamp(Math.round(coord.w + nz * intensity * 256), 0, 255),
  };
}

/**
 * Compute jitter magnitude (for logging/diagnostics)
 */
export function computeJitterMagnitude(result: JitterResult): number {
  const { du, dv, dw } = result.delta;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

/**
 * Simple Lorenz attractor stepper
 * Returns next state given current state and time step
 * 
 * Parameters: σ=10, ρ=28, β=8/3 (classic Lorenz)
 */
export function stepLorenz(
  state: LorenzState, 
  dt: number = 0.01
): LorenzState {
  const sigma = 10;
  const rho = 28;
  const beta = 8 / 3;
  
  const dx = sigma * (state.y - state.x);
  const dy = state.x * (rho - state.z) - state.y;
  const dz = state.x * state.y - beta * state.z;
  
  return {
    x: state.x + dx * dt,
    y: state.y + dy * dt,
    z: state.z + dz * dt,
  };
}

/**
 * Initialize Lorenz attractor from a seed
 * Deterministic: same seed → same initial state
 */
export function initLorenzFromSeed(seed: number): LorenzState {
  // Use seed to create initial conditions
  const x = ((seed % 1000) / 1000) * 2 - 1;       // [-1, 1]
  const y = (((seed >> 10) % 1000) / 1000) * 2 - 1;
  const z = (((seed >> 20) % 1000) / 1000) * 50;   // [0, 50]
  
  return { x, y, z };
}

/**
 * Initialize Lorenz attractor from tick count
 * Provides session-consistent chaos
 */
export function initLorenzFromTick(tick: number): LorenzState {
  return initLorenzFromSeed(tick);
}

/**
 * Lorenz state manager for persistent chaos across queries
 */
class LorenzJitterManager {
  private state: LorenzState;
  private intensity: number;
  private stepCount: number = 0;
  
  constructor(seed: number = 42, intensity: number = DEFAULT_JITTER_INTENSITY) {
    this.state = initLorenzFromSeed(seed);
    this.intensity = intensity;
    
    // Warm up the attractor to reach the strange attractor
    for (let i = 0; i < 100; i++) {
      this.state = stepLorenz(this.state, 0.01);
    }
  }
  
  /**
   * Step the attractor and return current state
   */
  step(): LorenzState {
    this.state = stepLorenz(this.state, 0.01);
    this.stepCount++;
    return this.state;
  }
  
  /**
   * Apply jitter to a coordinate using current state
   */
  jitter(coord: BabelCoordinate): BabelCoordinate {
    this.step();  // Advance before each jitter
    return jitterCoordinate(coord, this.state, this.intensity);
  }
  
  /**
   * Apply jitter with full result
   */
  jitterWithResult(coord: BabelCoordinate): JitterResult {
    this.step();
    return applyLorenzJitter(coord, this.state, this.intensity);
  }
  
  /**
   * Get current Lorenz state
   */
  getState(): LorenzState {
    return { ...this.state };
  }
  
  /**
   * Get step count
   */
  getStepCount(): number {
    return this.stepCount;
  }
  
  /**
   * Set intensity (for tuning)
   */
  setIntensity(intensity: number): void {
    this.intensity = intensity;
  }
  
  /**
   * Get current intensity
   */
  getIntensity(): number {
    return this.intensity;
  }
  
  /**
   * Reset to initial seed
   */
  reset(seed: number = 42): void {
    this.state = initLorenzFromSeed(seed);
    this.stepCount = 0;
    
    // Warm up again
    for (let i = 0; i < 100; i++) {
      this.state = stepLorenz(this.state, 0.01);
    }
  }
  
  /**
   * Disable jitter (set intensity to 0)
   */
  disable(): void {
    this.intensity = 0;
  }
  
  /**
   * Enable jitter (restore default intensity)
   */
  enable(): void {
    this.intensity = DEFAULT_JITTER_INTENSITY;
  }
  
  /**
   * Check if jitter is enabled
   */
  isEnabled(): boolean {
    return this.intensity > 0;
  }
}

// Global singleton
let globalJitterManager: LorenzJitterManager | null = null;

export function getLorenzJitterManager(): LorenzJitterManager {
  if (!globalJitterManager) {
    globalJitterManager = new LorenzJitterManager();
  }
  return globalJitterManager;
}

export function createLorenzJitterManager(
  seed: number = 42,
  intensity: number = DEFAULT_JITTER_INTENSITY
): LorenzJitterManager {
  return new LorenzJitterManager(seed, intensity);
}

export { LorenzJitterManager };
