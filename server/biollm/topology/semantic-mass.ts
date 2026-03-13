/**
 * SEMANTIC MASS - Phase 2 Step 1 + Phase 4A/4B Extensions
 * 
 * Semantic mass determines gravitational influence in the coordinate space.
 * Mass = visitCount × avgCritic × (1 + log(1 + connections))
 * 
 * Higher mass = stronger curvature = more gravitational pull.
 * 
 * FORMULA (CORRECTED):
 *   connectionsTerm = 1 + Math.log(1 + connections)
 *   mass = visitCount × avgCritic × connectionsTerm
 * 
 * This ensures mass > 0 even when connections = 0.
 * 
 * PHASE 4A EXTENSIONS:
 *   - Velocity: Always ≥ v_min (zero-point motion)
 *   - Spin: Immutable valence orientation (±0.5)
 *   - Charge: Signed CRITIC accumulation
 *   - Uncertainty: Position cloud inversely proportional to mass
 *   - KineticEnergy: For temperature calculation
 * 
 * PHASE 4B EXTENSIONS:
 *   - Lazy evolution: evolveParticle() on access
 *   - Mass/charge decay: M(t) = M₀ × e^(-β×Δt)
 *   - Position drift: pos += velocity × Δt
 *   - View/Query split: getRawMasses() vs getMass()
 *   - Pruning: pruneDormant() for ghost particle cleanup
 */

// ══════════════════════════════════════════════════════════════════
// PHASE 4 CONSTANTS - DO NOT MODIFY WITHOUT APPROVAL
// ══════════════════════════════════════════════════════════════════

// SEMANTIC ACTION QUANTUM (Phase 4A)
const EPSILON_SEMANTIC = 0.025;
// Derived from: (neighborhood_radius)² / typical_latency
// With radius ≈ 0.05 and latency ≈ 0.1s

// DECAY RATE: β = 0.00001 per second (Phase 4B)
// Half-life ≈ 19.25 hours (ln(2) / 0.00001 ≈ 69,315 seconds)
// 
// Retention table:
//   1 hour:   96.5%  (e^(-0.036))
//   12 hours: 65%    (e^(-0.432))
//   24 hours: 42%    (e^(-0.864))
//   1 week:   0.2%   (e^(-6.048))
//
// This is LONG-TERM MEMORY, not working memory.
const BETA_DECAY = 0.00001;

// MASS FLOOR: Prevents division by zero in v_min calculation
// Particles at floor are effectively "dormant" but not deleted
const MASS_FLOOR = 0.01;

// PRUNING THRESHOLDS: When to delete ghost particles
const PRUNE_THRESHOLD = 0.011;        // Slightly above MASS_FLOOR
const CHARGE_EPSILON = 0.01;          // Effectively zero charge
const MAX_DORMANT_SECONDS = 86400;    // 24 hours

// ══════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ══════════════════════════════════════════════════════════════════

/**
 * Simple deterministic hash for string → number
 * Used to assign initial velocity direction without randomness
 * INVARIANT: NO Math.random() - must be deterministic
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;  // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Compute zero-point minimum velocity from mass
 * v_min = √(ε_semantic / M)
 * 
 * HIGH MASS → small v_min (tight vibration, certain meaning)
 * LOW MASS → large v_min (wide vibration, uncertain meaning)
 */
export function computeVMin(mass: number): number {
  const safeMass = Math.max(MASS_FLOOR, mass);
  return Math.sqrt(EPSILON_SEMANTIC / safeMass);
}

// ══════════════════════════════════════════════════════════════════
// MASS ENTRY INTERFACE
// ══════════════════════════════════════════════════════════════════

export interface MassEntry {
  // === EXISTING FIELDS (Phase 2-3) ===
  address: string;
  coordinates: { u: number; v: number };
  visitCount: number;
  avgCritic: number;
  connections: number;
  connectionsTerm: number;
  mass: number;
  lastUpdated: number;
  
  // === NEW FIELDS (Phase 4A) ===
  
  // VELOCITY: Always ≥ v_min, deterministic direction
  velocity: { vu: number; vv: number };
  
  // SPIN: Immutable valence orientation
  // +0.5 for success-origin (first CRITIC > 0)
  // -0.5 for failure-origin (first CRITIC ≤ 0)
  spin: 0.5 | -0.5;
  
  // CHARGE: Signed CRITIC accumulation (can change over time)
  charge: number;
  
  // UNCERTAINTY: Position cloud size (inversely proportional to mass)
  uncertainty: { du: number; dv: number };
  
  // KINETIC ENERGY: For temperature calculation
  kineticEnergy: number;
}

/**
 * Compute semantic mass from visit count, critic score, and connections.
 * 
 * Formula: mass = visitCount × avgCritic × (1 + log(1 + connections))
 */
export function computeMass(
  visitCount: number,
  avgCritic: number,
  connections: number
): { mass: number; connectionsTerm: number } {
  const connectionsTerm = 1 + Math.log(1 + connections);
  const mass = visitCount * avgCritic * connectionsTerm;
  
  return { mass, connectionsTerm };
}

// ══════════════════════════════════════════════════════════════════
// SEMANTIC MASS REGISTRY
// ══════════════════════════════════════════════════════════════════

/**
 * Semantic Mass Registry
 * 
 * Tracks mass for all visited addresses in the Babel coordinate space.
 * 
 * PHASE 4B: Implements lazy evolution pattern
 *   - getRawMasses(): No evolution (for dashboard/stats)
 *   - getMass(): Evolves single particle (for retrieval)
 *   - getMassesInRadius(): Evolves subset (for field calculation)
 */
export class SemanticMassRegistry {
  private masses: Map<string, MassEntry> = new Map();
  private totalCriticScores: Map<string, number[]> = new Map();
  private visitCounter: number = 0;
  
  /**
   * Record a visit to an address with a CRITIC score.
   * Updates mass incrementally.
   * 
   * PHASE 4A: Initializes particle dynamics fields
   * PHASE 4B: Triggers occasional pruning
   */
  recordVisit(
    address: string,
    coordinates: { u: number; v: number },
    criticScore: number
  ): MassEntry {
    const existing = this.masses.get(address);
    
    // Track all critic scores for averaging
    if (!this.totalCriticScores.has(address)) {
      this.totalCriticScores.set(address, []);
    }
    this.totalCriticScores.get(address)!.push(criticScore);
    
    const scores = this.totalCriticScores.get(address)!;
    const visitCount = scores.length;
    const avgCritic = scores.reduce((a, b) => a + b, 0) / scores.length;
    const connections = existing?.connections || 0;
    
    const { mass, connectionsTerm } = computeMass(visitCount, avgCritic, connections);
    
    // === PHASE 4A: Particle dynamics ===
    
    const v_min = computeVMin(mass);
    
    // SPIN: Immutable from first CRITIC sign
    const spin: 0.5 | -0.5 = existing 
      ? existing.spin  
      : (criticScore > 0 ? 0.5 : -0.5);
    
    // CHARGE: Accumulates
    const charge = existing 
      ? existing.charge + criticScore  
      : criticScore;
    
    // VELOCITY: Preserve direction or initialize deterministically
    let vu: number, vv: number;
    if (existing) {
      const existingMag = Math.sqrt(
        existing.velocity.vu ** 2 + existing.velocity.vv ** 2
      );
      if (existingMag < v_min) {
        if (existingMag < 1e-9) {
          // Reconstitute from hash
          const hash = hashString(address);
          const angle = (hash % 360) * (Math.PI / 180);
          vu = v_min * Math.cos(angle);
          vv = v_min * Math.sin(angle);
        } else {
          const scale = v_min / existingMag;
          vu = existing.velocity.vu * scale;
          vv = existing.velocity.vv * scale;
        }
      } else {
        vu = existing.velocity.vu;
        vv = existing.velocity.vv;
      }
    } else {
      const hash = hashString(address);
      const angle = (hash % 360) * (Math.PI / 180);
      vu = v_min * Math.cos(angle);
      vv = v_min * Math.sin(angle);
    }
    
    // Final velocity floor check
    const velocityMag = Math.sqrt(vu * vu + vv * vv);
    if (velocityMag < v_min) {
      if (velocityMag < 1e-9) {
        const hash = hashString(address);
        const angle = (hash % 360) * (Math.PI / 180);
        vu = v_min * Math.cos(angle);
        vv = v_min * Math.sin(angle);
      } else {
        const scale = v_min / velocityMag;
        vu *= scale;
        vv *= scale;
      }
    }
    
    const uncertainty_magnitude = computeVMin(mass);
    const uncertainty = { du: uncertainty_magnitude, dv: uncertainty_magnitude };
    
    const finalVelocityMag = Math.sqrt(vu * vu + vv * vv);
    const kineticEnergy = 0.5 * mass * finalVelocityMag * finalVelocityMag;
    
    const entry: MassEntry = {
      address,
      coordinates,
      visitCount,
      avgCritic,
      connections,
      connectionsTerm,
      mass,
      lastUpdated: Date.now(),
      velocity: { vu, vv },
      spin,
      charge,
      uncertainty,
      kineticEnergy
    };
    
    this.masses.set(address, entry);
    
    // PHASE 4B: Occasional pruning (every 100 visits)
    this.visitCounter++;
    if (this.visitCounter % 100 === 0) {
      this.pruneDormant();
    }
    
    return entry;
  }
  
  /**
   * Add a connection between addresses.
   */
  addConnection(toAddress: string): void {
    const existing = this.masses.get(toAddress);
    if (existing) {
      existing.connections += 1;
      const { mass, connectionsTerm } = computeMass(
        existing.visitCount,
        existing.avgCritic,
        existing.connections
      );
      existing.mass = mass;
      existing.connectionsTerm = connectionsTerm;
      existing.lastUpdated = Date.now();
      
      const v_min = computeVMin(mass);
      existing.uncertainty = { du: v_min, dv: v_min };
      
      const velocityMag = Math.sqrt(
        existing.velocity.vu ** 2 + existing.velocity.vv ** 2
      );
      existing.kineticEnergy = 0.5 * mass * velocityMag * velocityMag;
    }
  }
  
  // ════════════════════════════════════════════════════════════════
  // PHASE 4B: LAZY EVOLUTION
  // ════════════════════════════════════════════════════════════════
  
  /**
   * Evolve a particle's state based on elapsed time.
   * Called lazily on access (getMass, getMassesInRadius).
   * 
   * PHYSICS:
   *   - Mass decays: M(t) = M₀ × e^(-β×Δt)
   *   - Charge decays: q(t) = q₀ × e^(-β×Δt)
   *   - Position drifts: pos += velocity × Δt
   *   - Velocity floor enforced: |v| ≥ v_min
   *   - Speed=0 reconstituted deterministically
   * 
   * INVARIANTS:
   *   - No randomness (deterministic hash for direction)
   *   - Mass never below MASS_FLOOR
   *   - Velocity magnitude never below v_min
   */
  evolveParticle(entry: MassEntry, now: number = Date.now()): MassEntry {
    const Δt = (now - entry.lastUpdated) / 1000;  // Convert ms to seconds
    
    // Skip if no time has passed or negative (clock skew)
    if (Δt <= 0) return entry;
    
    // ═══════════════════════════════════════════════════════════════
    // 1. DECAY (Exponential)
    // ═══════════════════════════════════════════════════════════════
    const decayFactor = Math.exp(-BETA_DECAY * Δt);
    
    // Mass decay with floor
    const newMass = Math.max(entry.mass * decayFactor, MASS_FLOOR);
    
    // Charge decay (can approach zero, no floor)
    const newCharge = entry.charge * decayFactor;
    
    // ═══════════════════════════════════════════════════════════════
    // 2. DRIFT (Position update)
    // ═══════════════════════════════════════════════════════════════
    const newU = entry.coordinates.u + entry.velocity.vu * Δt;
    const newV = entry.coordinates.v + entry.velocity.vv * Δt;
    
    // ═══════════════════════════════════════════════════════════════
    // 3. VELOCITY FLOOR ENFORCEMENT
    // ═══════════════════════════════════════════════════════════════
    const v_min_new = Math.sqrt(EPSILON_SEMANTIC / newMass);
    const currentSpeed = Math.sqrt(
      entry.velocity.vu ** 2 + entry.velocity.vv ** 2
    );
    
    let newVu = entry.velocity.vu;
    let newVv = entry.velocity.vv;
    
    if (currentSpeed < v_min_new) {
      if (currentSpeed < 1e-9) {
        // SPEED ≈ 0: Reconstitute direction deterministically
        const hash = hashString(entry.address);
        const angle = (hash % 360) * (Math.PI / 180);
        newVu = v_min_new * Math.cos(angle);
        newVv = v_min_new * Math.sin(angle);
      } else {
        // SPEED > 0 but < v_min: Scale up, preserve direction
        const scale = v_min_new / currentSpeed;
        newVu = entry.velocity.vu * scale;
        newVv = entry.velocity.vv * scale;
      }
    }
    // Note: If currentSpeed >= v_min_new, velocity unchanged
    
    // ═══════════════════════════════════════════════════════════════
    // 4. UPDATE DERIVED QUANTITIES
    // ═══════════════════════════════════════════════════════════════
    const newSpeed = Math.sqrt(newVu ** 2 + newVv ** 2);
    const newUncertainty = Math.sqrt(EPSILON_SEMANTIC / newMass);
    const newKE = 0.5 * newMass * newSpeed ** 2;
    
    // ═══════════════════════════════════════════════════════════════
    // 5. COMMIT UPDATES
    // ═══════════════════════════════════════════════════════════════
    entry.mass = newMass;
    entry.charge = newCharge;
    entry.coordinates.u = newU;
    entry.coordinates.v = newV;
    entry.velocity.vu = newVu;
    entry.velocity.vv = newVv;
    entry.uncertainty.du = newUncertainty;
    entry.uncertainty.dv = newUncertainty;
    entry.kineticEnergy = newKE;
    entry.lastUpdated = now;
    
    return entry;
  }
  
  // ════════════════════════════════════════════════════════════════
  // PHASE 4B: VIEW/QUERY SPLIT
  // ════════════════════════════════════════════════════════════════
  
  /**
   * Get all masses WITHOUT evolution.
   * Use for: dashboard, stats, persistence, telemetry.
   * DOES NOT modify any entry.
   */
  getRawMasses(): MassEntry[] {
    return Array.from(this.masses.values());
  }
  
  /**
   * Get single mass WITH evolution.
   * Use for: direct retrieval, field queries.
   * MODIFIES the entry (updates lastUpdated, applies decay/drift).
   */
  getMass(address: string): MassEntry | undefined {
    const entry = this.masses.get(address);
    if (entry) {
      this.evolveParticle(entry);
    }
    return entry;
  }
  
  /**
   * Get all masses for legacy compatibility.
   * NOTE: Uses getRawMasses() to avoid O(N) evolution on dashboard calls.
   */
  getAllMasses(): MassEntry[] {
    return this.getRawMasses();
  }
  
  /**
   * Get masses in radius WITH evolution.
   * Use for: gravitational field calculation, geodesic navigation.
   * MODIFIES only the returned entries.
   */
  getMassesInRadius(u: number, v: number, radius: number): MassEntry[] {
    const now = Date.now();
    const result: MassEntry[] = [];
    const entries = Array.from(this.masses.values());
    
    for (const entry of entries) {
      const du = entry.coordinates.u - u;
      const dv = entry.coordinates.v - v;
      const distance = Math.sqrt(du * du + dv * dv);
      
      if (distance <= radius) {
        this.evolveParticle(entry, now);
        result.push(entry);
      }
    }
    
    return result;
  }
  
  /**
   * Get top N masses by mass value WITHOUT evolution.
   * Use for: diagnostics, leaderboards.
   */
  getTopMasses(n: number): MassEntry[] {
    return this.getRawMasses()
      .sort((a, b) => b.mass - a.mass)
      .slice(0, n);
  }
  
  // ════════════════════════════════════════════════════════════════
  // PHASE 4B: PRUNING
  // ════════════════════════════════════════════════════════════════
  
  /**
   * Remove "ghost particles" that have decayed to irrelevance.
   * 
   * A particle is pruned if ALL THREE conditions are true:
   *   1. mass ≤ PRUNE_THRESHOLD (effectively at floor)
   *   2. |charge| < CHARGE_EPSILON (neutral)
   *   3. dormant > MAX_DORMANT_SECONDS (24 hours)
   * 
   * Called periodically (every 100 recordVisit calls).
   * Returns count of pruned particles.
   */
  pruneDormant(): number {
    const now = Date.now();
    let pruneCount = 0;
    const entries = Array.from(this.masses.entries());
    
    for (const [address, entry] of entries) {
      const isAtFloor = entry.mass <= PRUNE_THRESHOLD;
      const isNeutral = Math.abs(entry.charge) < CHARGE_EPSILON;
      const dormantSeconds = (now - entry.lastUpdated) / 1000;
      const isDormant = dormantSeconds > MAX_DORMANT_SECONDS;
      
      if (isAtFloor && isNeutral && isDormant) {
        this.masses.delete(address);
        this.totalCriticScores.delete(address);
        pruneCount++;
      }
    }
    
    return pruneCount;
  }
  
  // ════════════════════════════════════════════════════════════════
  // FIELD CALCULATION & STATS
  // ════════════════════════════════════════════════════════════════
  
  /**
   * Computes gravitational pull from all masses on a coordinate.
   * Uses getMassesInRadius which evolves particles before computation.
   */
  calculateFieldForce(
    u: number,
    v: number,
    radius: number = 0.5,
    massScale: number = 1.0
  ): {
    vector: [number, number];
    totalInfluence: number;
    dominantMass: MassEntry | null;
    massCount: number;
    effectiveMassScale: number;
  } {
    const neighbors = this.getMassesInRadius(u, v, radius);
    
    let forceU = 0;
    let forceV = 0;
    let totalInfluence = 0;
    let dominantMass: MassEntry | null = null;
    let maxPull = 0;

    const G = 0.1;
    const epsilon = 0.01;
    
    const effectiveMassScale = Math.max(0.1, Math.min(5.0, massScale));

    for (const entry of neighbors) {
      const du = entry.coordinates.u - u;
      const dv = entry.coordinates.v - v;
      const distanceSq = du * du + dv * dv + epsilon;
      const distance = Math.sqrt(distanceSq);
      
      const scaledMass = entry.mass * effectiveMassScale;
      const pull = G * scaledMass / distanceSq;

      forceU += (du / distance) * pull;
      forceV += (dv / distance) * pull;
      totalInfluence += pull;
      
      if (pull > maxPull) {
        maxPull = pull;
        dominantMass = entry;
      }
    }

    return {
      vector: [forceU, forceV],
      totalInfluence,
      dominantMass,
      massCount: neighbors.length,
      effectiveMassScale
    };
  }

  /**
   * Get registry statistics (uses raw masses, no evolution).
   */
  getStats(): {
    totalAddresses: number;
    totalMass: number;
    avgMass: number;
    maxMass: MassEntry | null;
    minMass: MassEntry | null;
  } {
    const all = this.getRawMasses();
    if (all.length === 0) {
      return {
        totalAddresses: 0,
        totalMass: 0,
        avgMass: 0,
        maxMass: null,
        minMass: null
      };
    }
    
    const totalMass = all.reduce((sum, e) => sum + e.mass, 0);
    const sorted = [...all].sort((a, b) => b.mass - a.mass);
    
    return {
      totalAddresses: all.length,
      totalMass,
      avgMass: totalMass / all.length,
      maxMass: sorted[0],
      minMass: sorted[sorted.length - 1]
    };
  }
  
  /**
   * Export for persistence (uses raw masses).
   */
  export(): { masses: MassEntry[]; scores: Record<string, number[]> } {
    return {
      masses: this.getRawMasses(),
      scores: Object.fromEntries(this.totalCriticScores)
    };
  }
  
  /**
   * Import from persistence.
   */
  import(data: { masses: MassEntry[]; scores: Record<string, number[]> }): void {
    this.masses.clear();
    this.totalCriticScores.clear();
    
    for (const entry of data.masses) {
      this.masses.set(entry.address, entry);
    }
    
    for (const [addr, scores] of Object.entries(data.scores)) {
      this.totalCriticScores.set(addr, scores);
    }
  }
  
  /**
   * Clear all data.
   */
  clear(): void {
    this.masses.clear();
    this.totalCriticScores.clear();
    this.visitCounter = 0;
  }
  
  /**
   * Get current particle count.
   */
  size(): number {
    return this.masses.size;
  }
}

// Global singleton
export const semanticMassRegistry = new SemanticMassRegistry();

// Export constants for API use
export { BETA_DECAY, MASS_FLOOR, EPSILON_SEMANTIC };
