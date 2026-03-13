import { semanticMassRegistry, MassEntry } from './semantic-mass';

/**
 * Navigation state for trajectory analysis
 */
export type NavigationState = 'drifting' | 'flowing' | 'captured';

/**
 * Result of a single geodesic step
 */
export interface GeodesicStepResult {
  next: [number, number];
  velocity: number;
  state: NavigationState;
  fieldInfluence: number;
  deviationAngle: number;
}

/**
 * Result of a path trace
 */
export interface PathPoint {
  u: number;
  v: number;
  state: NavigationState;
  velocity: number;
  fieldInfluence: number;
  deviationAngle: number;
}

export interface PathTraceResult {
  path: PathPoint[];
  finalState: NavigationState;
  totalSteps: number;
  terminationReason: 'captured' | 'reached_target' | 'max_steps';
  totalDeviation: number;
}

/**
 * Metrics tracking for navigation analysis
 */
interface NavigationMetrics {
  stateDistribution: { drifting: number; flowing: number; captured: number };
  totalDeviationSum: number;
  totalSteps: number;
  captureStepCounts: number[];
}

/**
 * GeodesicNavigator
 * Computes single-step movement through curved semantic space.
 * Intent (target direction) is blended with gravity (field force).
 * 
 * BUG FIXES APPLIED:
 * - Bug A: Capture uses distance-to-mass, not raw totalInfluence
 * - Bug B: Field vector normalized before blending (prevents 180° inversions)
 * 
 * PHASE 3 GENETIC MODULATION:
 * - Step 1: alpha (curvature sensitivity) controlled by genes 1-5
 * - Step 2: massScale controlled by genes 11-20
 *   Combined: alpha controls DIRECTION, massScale controls INTENSITY
 */
export class GeodesicNavigator {
  // Curvature sensitivity: how much gravity affects path (0 to 1)
  // PHASE 3 STEP 1: Controlled by genes 1-5
  private alpha: number = 0.35;
  
  // Mass scaling factor: how "heavy" masses feel
  // PHASE 3 STEP 2: Controlled by genes 11-20
  //   massScale = 1.0 → normal mass perception
  //   massScale > 1.0 → amplified masses (deep focus)
  //   massScale < 1.0 → dampened masses (broad exploration)
  private massScale: number = 1.0;
  
  // Momentum for smooth coasting (prevents jerky movement)
  private momentum: [number, number] = [0, 0];
  
  // Momentum decay factor (0.2 = 80% decay per step)
  private momentumDecay: number = 0.2;
  
  // Capture threshold: if velocity below this AND near/high mass, stop
  private captureVelocityThreshold: number = 0.001;
  private captureMassThreshold: number = 5.0;
  
  // BUG FIX A: Distance-based capture threshold
  private captureDistanceThreshold: number = 0.05;
  
  // Metrics tracking
  private metrics: NavigationMetrics = {
    stateDistribution: { drifting: 0, flowing: 0, captured: 0 },
    totalDeviationSum: 0,
    totalSteps: 0,
    captureStepCounts: []
  };

  /**
   * BUG FIX A: Calculate distance from point to a mass entry
   */
  private distanceToMass(u: number, v: number, mass: MassEntry): number {
    const du = mass.coordinates.u - u;
    const dv = mass.coordinates.v - v;
    return Math.sqrt(du * du + dv * dv);
  }

  /**
   * Calculate a single geodesic step from current toward target.
   * The path curves toward high-mass attractors.
   * 
   * CORRECTED: Field vector is normalized before blending.
   * CORRECTED: Capture uses distance-to-mass, not raw influence.
   */
  calculateGeodesicStep(
    current: [number, number],
    target: [number, number],
    stepSize: number = 0.05
  ): GeodesicStepResult {
    const [u, v] = current;
    const [tu, tv] = target;

    // 1. Vector toward target (Intent)
    const du = tu - u;
    const dv = tv - v;
    const dist = Math.sqrt(du * du + dv * dv);

    // Numerical stability: if already at target, return current
    if (dist < 1e-6) {
      return {
        next: current,
        velocity: 0,
        state: 'captured',
        fieldInfluence: 0,
        deviationAngle: 0
      };
    }

    // Normalized intent direction (unit vector)
    const intentU = du / dist;
    const intentV = dv / dist;

    // 2. Gravitational Pull (Curvature Influence)
    // PHASE 3 STEP 2: Pass massScale for genetic modulation of mass perception
    const field = semanticMassRegistry.calculateFieldForce(u, v, 0.5, this.massScale);
    const [fu, fv] = field.vector;
    
    // ═══════════════════════════════════════════════════════════════
    // BUG FIX B: Normalize field vector before blending
    // Without this, large field magnitudes cause 180° inversions
    // ═══════════════════════════════════════════════════════════════
    const fieldMag = Math.sqrt(fu * fu + fv * fv);
    const normalizedFu = fieldMag > 1e-9 ? fu / fieldMag : 0;
    const normalizedFv = fieldMag > 1e-9 ? fv / fieldMag : 0;

    // 3. Blend Intent with Gravity (Geodesic Integration)
    // alpha=0 → pure intent (straight line)
    // alpha=1 → pure gravity (follow field direction)
    // NOW: Both vectors are unit-length, alpha controls ANGLE only
    const driftU = intentU * (1 - this.alpha) + normalizedFu * this.alpha;
    const driftV = intentV * (1 - this.alpha) + normalizedFv * this.alpha;
    
    // Normalize the drift vector as well (for consistent step sizes)
    const driftMag = Math.sqrt(driftU * driftU + driftV * driftV);
    const normalizedDriftU = driftMag > 1e-9 ? driftU / driftMag : intentU;
    const normalizedDriftV = driftMag > 1e-9 ? driftV / driftMag : intentV;

    // 4. Update Momentum (smooth coasting)
    this.momentum = [
      this.momentum[0] * this.momentumDecay + normalizedDriftU * (1 - this.momentumDecay),
      this.momentum[1] * this.momentumDecay + normalizedDriftV * (1 - this.momentumDecay)
    ];

    // 5. Compute next position
    const nextU = u + this.momentum[0] * stepSize;
    const nextV = v + this.momentum[1] * stepSize;

    // 6. Compute velocity (magnitude of momentum)
    const velocity = Math.sqrt(
      this.momentum[0] * this.momentum[0] + 
      this.momentum[1] * this.momentum[1]
    );

    // 7. Compute deviation angle (how much gravity bent the path)
    // Angle between pure intent and actual drift
    const dotProduct = intentU * normalizedDriftU + intentV * normalizedDriftV;
    const cosAngle = Math.max(-1, Math.min(1, dotProduct));
    const deviationAngle = Math.acos(cosAngle) * (180 / Math.PI);

    // ═══════════════════════════════════════════════════════════════
    // BUG FIX A: Capture uses distance-to-mass, not raw influence
    // Raw influence is unstable (depends on G, epsilon, radius)
    // Distance to dominant mass is geometrically meaningful
    // ═══════════════════════════════════════════════════════════════
    let state: NavigationState;
    
    // Check for capture condition
    const isNearMass = field.dominantMass !== null && 
      this.distanceToMass(u, v, field.dominantMass) < this.captureDistanceThreshold;
    const isHighMass = field.dominantMass !== null && 
      field.dominantMass.mass > this.captureMassThreshold;
    const isLowVelocity = velocity < this.captureVelocityThreshold;
    
    if (isLowVelocity && (isNearMass || isHighMass)) {
      state = 'captured';  // Settled into attractor
    } else if (field.totalInfluence > 1.0 || fieldMag > 0.5) {
      state = 'flowing';   // Following geodesic toward mass
    } else {
      state = 'drifting';  // Low gravity, exploring
    }

    // Update metrics
    this.metrics.stateDistribution[state]++;
    this.metrics.totalDeviationSum += deviationAngle;
    this.metrics.totalSteps++;

    return {
      next: [nextU, nextV],
      velocity,
      state,
      fieldInfluence: field.totalInfluence,
      deviationAngle
    };
  }

  /**
   * Trace a path from start toward target, up to maxSteps.
   * Terminates early on capture or reaching target.
   */
  tracePath(
    start: [number, number],
    target: [number, number],
    maxSteps: number = 10,
    stepSize: number = 0.05
  ): PathTraceResult {
    // Enforce maximum steps limit
    const safeMaxSteps = Math.min(maxSteps, 20);
    
    // Reset momentum at start of trace
    this.resetMomentum();
    
    const path: PathPoint[] = [];
    let current: [number, number] = [...start];
    let terminationReason: 'captured' | 'reached_target' | 'max_steps' = 'max_steps';
    let totalDeviation = 0;
    
    // Add starting point
    const startField = semanticMassRegistry.calculateFieldForce(start[0], start[1], 0.5);
    const startState: NavigationState = startField.totalInfluence > 1.0 ? 'flowing' : 'drifting';
    path.push({
      u: start[0],
      v: start[1],
      state: startState,
      velocity: 0,
      fieldInfluence: startField.totalInfluence,
      deviationAngle: 0
    });
    
    for (let step = 0; step < safeMaxSteps; step++) {
      const result = this.calculateGeodesicStep(current, target, stepSize);
      
      totalDeviation += result.deviationAngle;
      
      path.push({
        u: result.next[0],
        v: result.next[1],
        state: result.state,
        velocity: result.velocity,
        fieldInfluence: result.fieldInfluence,
        deviationAngle: result.deviationAngle
      });
      
      current = result.next;
      
      // Check termination conditions
      if (result.state === 'captured') {
        terminationReason = 'captured';
        this.metrics.captureStepCounts.push(step + 1);
        break;
      }
      
      // Check if reached target
      const distToTarget = Math.sqrt(
        (current[0] - target[0]) ** 2 + (current[1] - target[1]) ** 2
      );
      if (distToTarget < 0.01) {
        terminationReason = 'reached_target';
        break;
      }
    }
    
    const finalState = path[path.length - 1].state;
    
    return {
      path,
      finalState,
      totalSteps: path.length - 1, // Exclude starting point
      terminationReason,
      totalDeviation
    };
  }

  /**
   * Reset momentum (call when starting new navigation)
   */
  resetMomentum(): void {
    this.momentum = [0, 0];
  }

  /**
   * Set curvature sensitivity
   */
  setCurvatureSensitivity(alpha: number): void {
    this.alpha = Math.max(0, Math.min(1, alpha));
  }

  /**
   * Get curvature sensitivity
   */
  getCurvatureSensitivity(): number {
    return this.alpha;
  }

  /**
   * PHASE 3 STEP 2: Set mass scaling factor
   * Controls how "heavy" masses feel during navigation
   *   massScale > 1.0 → deep focus (masses pull harder)
   *   massScale < 1.0 → broad exploration (masses pull less)
   */
  setMassScale(scale: number): void {
    // Clamp to reasonable bounds [0.1, 5.0]
    this.massScale = Math.max(0.1, Math.min(5.0, scale));
  }

  /**
   * PHASE 3 STEP 2: Get current mass scale
   */
  getMassScale(): number {
    return this.massScale;
  }

  /**
   * PHASE 3: Set genetic modulation from gene activations
   * Genes 1-5 → curvature sensitivity (alpha)
   * Genes 11-20 → mass scaling (massScale)
   * 
   * @param geneActivations Array of 23 gene activation values [0, 1]
   */
  setGeneticModulation(geneActivations: number[]): {
    alpha: number;
    massScale: number;
  } {
    // Genes 1-5 (indices 0-4): curvature sensitivity
    // Average activation → alpha range [0.1, 0.9]
    if (geneActivations.length >= 5) {
      const curvatureGenes = geneActivations.slice(0, 5);
      const avgCurvature = curvatureGenes.reduce((a, b) => a + b, 0) / 5;
      this.alpha = 0.1 + avgCurvature * 0.8;  // Maps [0,1] → [0.1, 0.9]
    }
    
    // Genes 11-20 (indices 10-19): mass scaling
    // Average activation → massScale range [0.2, 3.0]
    if (geneActivations.length >= 20) {
      const massGenes = geneActivations.slice(10, 20);
      const avgMass = massGenes.reduce((a, b) => a + b, 0) / 10;
      this.massScale = 0.2 + avgMass * 2.8;  // Maps [0,1] → [0.2, 3.0]
    }
    
    return {
      alpha: this.alpha,
      massScale: this.massScale
    };
  }

  /**
   * Get current momentum vector
   */
  getMomentum(): [number, number] {
    return [...this.momentum];
  }

  /**
   * Get navigation metrics
   */
  getMetrics(): {
    currentMomentum: [number, number];
    curvatureSensitivity: number;
    stateDistribution: { drifting: number; flowing: number; captured: number };
    avgDeviationAngle: number;
    avgStepsToCapture: number;
  } {
    const avgDeviation = this.metrics.totalSteps > 0 
      ? this.metrics.totalDeviationSum / this.metrics.totalSteps 
      : 0;
    
    const avgCapture = this.metrics.captureStepCounts.length > 0
      ? this.metrics.captureStepCounts.reduce((a, b) => a + b, 0) / this.metrics.captureStepCounts.length
      : 0;
    
    return {
      currentMomentum: this.getMomentum(),
      curvatureSensitivity: this.alpha,
      stateDistribution: { ...this.metrics.stateDistribution },
      avgDeviationAngle: avgDeviation,
      avgStepsToCapture: avgCapture
    };
  }

  /**
   * Reset all metrics
   */
  resetMetrics(): void {
    this.metrics = {
      stateDistribution: { drifting: 0, flowing: 0, captured: 0 },
      totalDeviationSum: 0,
      totalSteps: 0,
      captureStepCounts: []
    };
  }
}

// Global singleton
export const geodesicNavigator = new GeodesicNavigator();
