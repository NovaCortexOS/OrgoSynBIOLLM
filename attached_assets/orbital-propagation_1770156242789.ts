// ═══════════════════════════════════════════════════════════════════════════════
// ORBITAL PROPAGATION ENGINE
// The Third Degree of Freedom: Wave Shape Through Tower Geometry
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE THREE DEGREES OF FREEDOM:
//
//   1. CHARGE (exists) = Activation strength
//      How much probability amplitude reaches a basin.
//      Implemented in: probability-field.ts → proximityScore
//
//   2. SPIN (exists) = Kuramoto phase
//      Angular momentum of tower oscillation. Phase-locked towers cooperate.
//      Implemented in: kuramoto coupling → order parameter
//
//   3. ORBITAL (this file) = Wave propagation shape
//      The geometric pattern of activation as the probability wave moves
//      through the 3D Babel coordinate system. Not how strong the signal is
//      (charge), not what phase it carries (spin), but what SPATIAL PATTERN
//      it forms as it propagates through towers.
//
// WHY THIS MATTERS:
//   Two queries might activate the same basin with the same strength.
//   But if one arrived via VERTICAL propagation (abstract → concrete)
//   and the other arrived via HORIZONTAL propagation (lateral association),
//   the orbital is different and the MEANING is different.
//
//   The orbital encodes HOW the wave reached the basin, not just THAT it did.
//   This is the difference between "I know X because I derived it from
//   first principles" and "I know X because it reminds me of Y."
//   Same knowledge, different cognitive path, different implications.
//
// THE PHYSICS:
//
//   Horizontal propagation (x-y plane):
//     Semantic association. Fast but decays quickly.
//     Like sound propagating between buildings in a city.
//     Connects related concepts at the same abstraction level.
//
//   Vertical propagation (z-axis within towers):
//     Abstraction shift. Slower but more persistent.
//     Like an elevator moving between floors.
//     Connects concrete instances to abstract principles.
//
//   Basin interaction (Kondo screening):
//     Each basin warps the wave as it passes.
//     Massive basins create deep screening wells.
//     Neighboring basins' screening clouds interfere:
//       - Constructive: concepts that reinforce each other
//       - Destructive: concepts that are mutually exclusive
//     RKKY oscillations: the interference is distance-dependent
//     and oscillatory — not monotonically decaying.
//
//   Corridor channeling (Hebbian waveguides):
//     Established Hebbian corridors act as waveguides.
//     The wave preferentially flows along reinforced paths.
//     Like water flowing along carved channels in rock.
//
// THE LIFECYCLE (updated):
//
//   BEFORE (probability-field.ts v1):
//     Create → Shape → Evolve → Collapse
//     (basins scored independently, no spatial interaction)
//
//   AFTER (with orbital propagation):
//     Create → PROPAGATE → Shape → Evolve → Collapse
//              ^^^^^^^^
//     The new step. The wave moves through tower geometry.
//     Basins interact through interference patterns.
//     The probability distribution is reshaped by the
//     SPATIAL STRUCTURE of the manifold before annealing begins.
//
// Drop into: server/biollm/processing/orbital-propagation.ts
// Integrates with: probability-field.ts (called between create and evolve)
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * A tower in the Babel coordinate system.
 * The medium through which the wave propagates.
 */
export interface Tower {
  towerId: number;
  x: number;                          // Horizontal position
  y: number;                          // Horizontal position
  zLevels: number;                    // Number of abstraction levels (height)
  kuramotoPhase: number;              // Current oscillator phase [0, 2π]
  kuramotoFrequency: number;          // Natural frequency
}

/**
 * A basin as seen by the orbital engine.
 * Extends the probability field's view with spatial information.
 */
export interface SpatialBasin {
  basinId: string;
  label: string;

  // Position in tower geometry
  towerX: number;                     // Which tower column (x)
  towerY: number;                     // Which tower column (y)
  zLevel: number;                     // Abstraction level within tower

  // Physical properties
  mass: number;                       // Gravitational mass [0.1, 10.0]
  screeningRadius: number;            // Kondo screening cloud radius

  // Connectivity
  corridors: Array<{                  // Hebbian connections to other basins
    targetBasinId: string;
    strength: number;                 // [0, 1] — how well-traversed
  }>;
}

/**
 * The query's entry point into the manifold.
 * This is where the wave originates.
 */
export interface QueryOrigin {
  u: number;                          // Mapped tower x
  v: number;                          // Mapped tower y
  w: number;                          // Mapped abstraction level (z)
  entryDirection: 'VERTICAL' | 'HORIZONTAL' | 'DIAGONAL';
  sourceVoice: 'REASONER' | 'REFLECTOR';
}

/**
 * The orbital — the shape of the wave at a basin.
 * This is the third degree of freedom.
 */
export interface OrbitalSignature {
  basinId: string;

  // How the wave arrived at this basin
  horizontalAmplitude: number;        // Amplitude from horizontal propagation [0, 1]
  verticalAmplitude: number;          // Amplitude from vertical propagation [0, 1]
  corridorAmplitude: number;          // Amplitude from Hebbian waveguide [0, 1]

  // The combined orbital shape
  totalAmplitude: number;             // Combined amplitude (with interference)
  phase: number;                      // Wave phase at arrival [0, 2π]
  arrivalDirection: number;           // Angle of dominant arrival (radians)

  // Interference from other basins
  constructiveInterference: number;   // Boost from aligned neighbors [0, ∞)
  destructiveInterference: number;    // Suppression from opposing neighbors [0, ∞)
  netInterference: number;            // constructive - destructive

  // Kondo screening
  isScreened: boolean;                // Is this basin below its Kondo temperature?
  screeningStrength: number;          // [0, 1] — how strongly screened
}

/**
 * Result of orbital propagation — the wave's shape across the manifold.
 */
export interface PropagationResult {
  orbitals: Map<string, OrbitalSignature>;

  // Global wave statistics
  totalConstructiveNodes: number;     // Basins with net positive interference
  totalDestructiveNodes: number;      // Basins with net negative interference
  wavefrontReach: number;             // How far the wave propagated (towers touched)
  dominantDirection: 'VERTICAL' | 'HORIZONTAL' | 'MIXED';
  propagationSteps: number;

  // Diagnostic
  interferenceMap: Array<{
    basinA: string;
    basinB: string;
    interferenceType: 'CONSTRUCTIVE' | 'DESTRUCTIVE';
    magnitude: number;
  }>;
}

/**
 * Configuration for orbital propagation.
 */
export interface OrbitalConfig {
  // ── Propagation speeds ──────────────────────────────────────────
  horizontalSpeed: number;            // How fast the wave moves in x-y, default 2.0
  verticalSpeed: number;              // How fast the wave moves in z, default 0.8
  corridorSpeed: number;              // Speed along Hebbian waveguides, default 3.0

  // ── Decay rates ─────────────────────────────────────────────────
  horizontalDecay: number;            // Amplitude decay per unit distance (x-y), default 0.15
  verticalDecay: number;              // Amplitude decay per abstraction level, default 0.08
  corridorDecay: number;              // Decay along corridors (less = better conductor), default 0.05

  // ── Kondo screening ─────────────────────────────────────────────
  kondoTemperatureScale: number;      // Maps system temperature to Kondo regime, default 2.0
  screeningCloudBase: number;         // Base screening radius, default 3.0
  rkkyOscillationFreq: number;        // RKKY oscillation spatial frequency, default 1.2
  rkkyDecay: number;                  // RKKY amplitude decay with distance, default 0.3

  // ── Interference ────────────────────────────────────────────────
  maxInteractionDistance: number;     // Basins beyond this don't interact, default 15.0
  phaseCoherenceWeight: number;       // How much Kuramoto phase affects interference, default 0.6

  // ── Propagation control ─────────────────────────────────────────
  maxPropagationSteps: number;        // Maximum propagation iterations, default 5
  amplitudeFloor: number;             // Below this amplitude, stop propagating, default 0.01
  maxWavefrontTowers: number;         // Limit tower interactions for performance, default 200
}

const DEFAULT_ORBITAL_CONFIG: OrbitalConfig = {
  horizontalSpeed: 2.0,
  verticalSpeed: 0.8,
  corridorSpeed: 3.0,
  horizontalDecay: 0.15,
  verticalDecay: 0.08,
  corridorDecay: 0.05,
  kondoTemperatureScale: 2.0,
  screeningCloudBase: 3.0,
  rkkyOscillationFreq: 1.2,
  rkkyDecay: 0.3,
  maxInteractionDistance: 15.0,
  phaseCoherenceWeight: 0.6,
  maxPropagationSteps: 5,
  amplitudeFloor: 0.01,
  maxWavefrontTowers: 200,
};


// ═══════════════════════════════════════════════════════════════════════════════
// ORBITAL PROPAGATION ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export class OrbitalPropagationEngine {
  private config: OrbitalConfig;

  // Cache for tower lookups
  private towerGrid: Map<string, Tower> = new Map();
  private basinIndex: Map<string, SpatialBasin> = new Map();

  // Precomputed basin distance matrix (upper triangle)
  private basinDistances: Map<string, number> = new Map();

  constructor(config?: Partial<OrbitalConfig>) {
    this.config = { ...DEFAULT_ORBITAL_CONFIG, ...config };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // INITIALIZE: Load tower geometry and basin positions
  //
  // Called once when the organism starts, or when topology changes.
  // Precomputes spatial relationships for fast propagation.
  // ═════════════════════════════════════════════════════════════════════════

  public initialize(towers: Tower[], basins: SpatialBasin[]): void {
    // Build tower grid lookup
    this.towerGrid.clear();
    for (const tower of towers) {
      const key = `${tower.x},${tower.y}`;
      this.towerGrid.set(key, tower);
    }

    // Build basin index
    this.basinIndex.clear();
    for (const basin of basins) {
      this.basinIndex.set(basin.basinId, basin);
    }

    // Precompute inter-basin distances (for RKKY)
    this.basinDistances.clear();
    const basinList = Array.from(basins);
    for (let i = 0; i < basinList.length; i++) {
      for (let j = i + 1; j < basinList.length; j++) {
        const a = basinList[i];
        const b = basinList[j];
        const dist = this.computeSpatialDistance(a, b);
        if (dist <= this.config.maxInteractionDistance) {
          const key = this.pairKey(a.basinId, b.basinId);
          this.basinDistances.set(key, dist);
        }
      }
    }

    console.log(
      `[ORBITAL] Initialized: ${towers.length} towers, ${basins.length} basins, ` +
      `${this.basinDistances.size} interacting pairs`
    );
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PROPAGATE: The core operation
  //
  // Given a query origin and the current probability field entries,
  // propagate the wave through the tower geometry and compute
  // orbital signatures for each basin.
  //
  // This is called BETWEEN createField and evolveField:
  //   Create → PROPAGATE → Shape → Evolve → Collapse
  //
  // The orbital signatures modify basin logits in the probability field,
  // accounting for how the wave arrived at each basin, not just
  // how close each basin is.
  // ═════════════════════════════════════════════════════════════════════════

  public propagate(
    origin: QueryOrigin,
    basinEntries: Array<{
      basinId: string;
      logit: number;
      probability: number;
    }>,
    systemTemperature: number,
    kuramotoPhases: Map<string, number>,  // towerId → current phase
  ): PropagationResult {

    const orbitals = new Map<string, OrbitalSignature>();
    const interferenceMap: PropagationResult['interferenceMap'] = [];

    let totalConstructive = 0;
    let totalDestructive = 0;
    let maxReach = 0;
    let totalHorizontal = 0;
    let totalVertical = 0;

    // ── Step 1: Direct propagation from query origin to each basin ────

    for (const entry of basinEntries) {
      const basin = this.basinIndex.get(entry.basinId);
      if (!basin) continue;

      // Compute the three propagation channels
      const horizontal = this.computeHorizontalPropagation(origin, basin);
      const vertical = this.computeVerticalPropagation(origin, basin);
      const corridor = this.computeCorridorPropagation(origin, basin);

      // Track dominant direction
      totalHorizontal += horizontal.amplitude;
      totalVertical += vertical.amplitude;

      // Compute wave phase at basin (depends on distance and tower Kuramoto phase)
      const towerKey = `${basin.towerX},${basin.towerY}`;
      const towerPhase = kuramotoPhases.get(towerKey) || 0;
      const propagationPhase = this.computePhaseAtBasin(origin, basin);
      const arrivalPhase = (propagationPhase + towerPhase) % (2 * Math.PI);

      // Arrival direction (angle from origin to basin in x-y plane)
      const dx = basin.towerX - origin.u;
      const dy = basin.towerY - origin.v;
      const arrivalDirection = Math.atan2(dy, dx);

      // Track wavefront reach
      const dist = Math.sqrt(dx * dx + dy * dy + (basin.zLevel - origin.w) ** 2);
      if (dist > maxReach) maxReach = dist;

      // Compute Kondo screening for this basin
      const kondo = this.computeKondoScreening(basin, systemTemperature);

      // Build initial orbital (before inter-basin interference)
      const orbital: OrbitalSignature = {
        basinId: basin.basinId,
        horizontalAmplitude: horizontal.amplitude,
        verticalAmplitude: vertical.amplitude,
        corridorAmplitude: corridor.amplitude,
        totalAmplitude: horizontal.amplitude + vertical.amplitude + corridor.amplitude,
        phase: arrivalPhase,
        arrivalDirection,
        constructiveInterference: 0,
        destructiveInterference: 0,
        netInterference: 0,
        isScreened: kondo.isScreened,
        screeningStrength: kondo.strength,
      };

      orbitals.set(basin.basinId, orbital);
    }

    // ── Step 2: Inter-basin interference (RKKY oscillations) ──────────
    //
    // Each basin's screening cloud interacts with its neighbors.
    // The interaction is oscillatory: constructive at some distances,
    // destructive at others. This is what creates the rich interference
    // pattern across the manifold.

    const basinIds = Array.from(orbitals.keys());

    for (let i = 0; i < basinIds.length; i++) {
      for (let j = i + 1; j < basinIds.length; j++) {
        const idA = basinIds[i];
        const idB = basinIds[j];

        const orbitalA = orbitals.get(idA)!;
        const orbitalB = orbitals.get(idB)!;

        // Skip if either has negligible amplitude
        if (orbitalA.totalAmplitude < this.config.amplitudeFloor &&
            orbitalB.totalAmplitude < this.config.amplitudeFloor) {
          continue;
        }

        // Get precomputed distance
        const distKey = this.pairKey(idA, idB);
        const distance = this.basinDistances.get(distKey);
        if (distance === undefined) continue; // Too far apart

        // Compute RKKY interaction
        const rkky = this.computeRKKYInteraction(
          orbitalA, orbitalB, distance,
          this.basinIndex.get(idA)!, this.basinIndex.get(idB)!,
        );

        // Apply phase coherence from Kuramoto
        const basinA = this.basinIndex.get(idA)!;
        const basinB = this.basinIndex.get(idB)!;
        const phaseA = kuramotoPhases.get(`${basinA.towerX},${basinA.towerY}`) || 0;
        const phaseB = kuramotoPhases.get(`${basinB.towerX},${basinB.towerY}`) || 0;
        const phaseAlignment = Math.cos(phaseA - phaseB); // [-1, 1]

        // Combine RKKY with phase coherence
        // Phase-aligned towers amplify constructive, suppress destructive
        // Phase-opposed towers do the opposite
        const coherenceModulation = 1 + this.config.phaseCoherenceWeight * phaseAlignment;
        const modulatedInterference = rkky.magnitude * rkky.sign * coherenceModulation;

        if (modulatedInterference > 0) {
          // Constructive: both basins get boosted
          orbitalA.constructiveInterference += modulatedInterference * orbitalB.totalAmplitude;
          orbitalB.constructiveInterference += modulatedInterference * orbitalA.totalAmplitude;
          totalConstructive++;

          interferenceMap.push({
            basinA: idA, basinB: idB,
            interferenceType: 'CONSTRUCTIVE',
            magnitude: Math.abs(modulatedInterference),
          });
        } else if (modulatedInterference < 0) {
          // Destructive: both basins get suppressed
          const suppression = Math.abs(modulatedInterference);
          orbitalA.destructiveInterference += suppression * orbitalB.totalAmplitude;
          orbitalB.destructiveInterference += suppression * orbitalA.totalAmplitude;
          totalDestructive++;

          interferenceMap.push({
            basinA: idA, basinB: idB,
            interferenceType: 'DESTRUCTIVE',
            magnitude: suppression,
          });
        }
      }
    }

    // ── Step 3: Finalize orbitals ─────────────────────────────────────
    //
    // Apply interference to total amplitude.
    // Kondo-screened basins get boosted (screening channels the wave).
    // Unscreened basins above Kondo temperature get their raw amplitude.

    for (const orbital of orbitals.values()) {
      orbital.netInterference = orbital.constructiveInterference - orbital.destructiveInterference;

      // Kondo screening boost: screened basins channel the wave more effectively
      const kondoBoost = orbital.isScreened ? (1 + orbital.screeningStrength * 0.5) : 1.0;

      // Final amplitude includes direct propagation + interference + screening
      orbital.totalAmplitude = Math.max(
        0,
        (orbital.horizontalAmplitude + orbital.verticalAmplitude + orbital.corridorAmplitude
          + orbital.netInterference) * kondoBoost
      );
    }

    // ── Determine dominant propagation direction ──────────────────────
    let dominantDirection: PropagationResult['dominantDirection'];
    const hRatio = totalHorizontal / (totalHorizontal + totalVertical + 0.001);
    if (hRatio > 0.65) dominantDirection = 'HORIZONTAL';
    else if (hRatio < 0.35) dominantDirection = 'VERTICAL';
    else dominantDirection = 'MIXED';

    return {
      orbitals,
      totalConstructiveNodes: totalConstructive,
      totalDestructiveNodes: totalDestructive,
      wavefrontReach: maxReach,
      dominantDirection,
      propagationSteps: 1, // Single-pass for now; multi-step in future
      interferenceMap: interferenceMap.slice(0, 50), // Cap for diagnostics
    };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // APPLY ORBITALS TO PROBABILITY FIELD
  //
  // This is the integration point. After propagation, the orbital
  // signatures modify the logits in the probability field.
  //
  // The orbital doesn't replace the existing logit — it modulates it.
  // A basin with high proximity score but destructive interference
  // gets suppressed. A basin with moderate proximity but strong
  // constructive interference gets boosted. The wave shape matters.
  //
  // Call this after propagate(), before evolveField().
  // ═════════════════════════════════════════════════════════════════════════

  public applyToField(
    fieldEntries: Array<{
      basinId: string;
      logit: number;
      probability: number;
    }>,
    propagation: PropagationResult,
    orbitalWeight: number = 1.0,       // How much orbital modulates logits [0, 2]
  ): Array<{ basinId: string; orbitalAdjustment: number }> {

    const adjustments: Array<{ basinId: string; orbitalAdjustment: number }> = [];

    for (const entry of fieldEntries) {
      const orbital = propagation.orbitals.get(entry.basinId);
      if (!orbital) {
        adjustments.push({ basinId: entry.basinId, orbitalAdjustment: 0 });
        continue;
      }

      // ── Compute logit adjustment from orbital shape ─────────────

      // 1. Amplitude contribution: how much wave energy reached this basin
      //    Normalized relative to the maximum amplitude across all basins
      const maxAmplitude = Math.max(
        ...Array.from(propagation.orbitals.values()).map(o => o.totalAmplitude),
        0.001,
      );
      const normalizedAmplitude = orbital.totalAmplitude / maxAmplitude;

      // 2. Interference contribution: net constructive/destructive
      //    Positive net = boost, negative net = suppress
      const interferenceContribution = orbital.netInterference * 0.5;

      // 3. Screening contribution: Kondo-screened basins get a bonus
      //    because screening means the basin is "resonating" with the wave
      const screeningContribution = orbital.isScreened
        ? orbital.screeningStrength * 0.3
        : 0;

      // 4. Directional bonus: basins whose arrival matches the dominant
      //    propagation direction get a small bonus (wave coherence)
      let directionalBonus = 0;
      if (orbital.horizontalAmplitude > orbital.verticalAmplitude &&
          propagation.dominantDirection === 'HORIZONTAL') {
        directionalBonus = 0.1;
      } else if (orbital.verticalAmplitude > orbital.horizontalAmplitude &&
                 propagation.dominantDirection === 'VERTICAL') {
        directionalBonus = 0.1;
      }

      // Combined orbital adjustment
      const orbitalAdjustment = orbitalWeight * (
        normalizedAmplitude * 1.0 +
        interferenceContribution +
        screeningContribution +
        directionalBonus
      );

      adjustments.push({ basinId: entry.basinId, orbitalAdjustment });

      // Apply to the logit
      entry.logit += orbitalAdjustment;
    }

    return adjustments;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // HORIZONTAL PROPAGATION
  //
  // The wave spreading through the x-y plane of the tower grid.
  // Fast but decays quickly with distance.
  // Connects semantically related concepts at the same abstraction level.
  // Like sound bouncing between buildings in a city.
  // ═════════════════════════════════════════════════════════════════════════

  private computeHorizontalPropagation(
    origin: QueryOrigin,
    basin: SpatialBasin,
  ): { amplitude: number } {
    // Horizontal distance in tower grid
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);

    // Amplitude decays exponentially with horizontal distance
    const amplitude = Math.exp(-this.config.horizontalDecay * horizontalDist);

    // Penalize if the query came from a very different abstraction level
    // (horizontal propagation is strongest at the same z-level)
    const zMismatch = Math.abs(basin.zLevel - origin.w);
    const zPenalty = Math.exp(-0.3 * zMismatch);

    return { amplitude: amplitude * zPenalty };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // VERTICAL PROPAGATION
  //
  // The wave moving up or down within towers (through abstraction levels).
  // Slower but more persistent.
  // Connects concrete instances to abstract principles.
  // Like an elevator moving between floors.
  // ═════════════════════════════════════════════════════════════════════════

  private computeVerticalPropagation(
    origin: QueryOrigin,
    basin: SpatialBasin,
  ): { amplitude: number } {
    // Vertical distance (abstraction levels)
    const zDist = Math.abs(basin.zLevel - origin.w);

    // Amplitude decays more slowly with vertical distance
    const amplitude = Math.exp(-this.config.verticalDecay * zDist);

    // Bonus if in the same tower column (direct vertical path)
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);
    const sameTowerBonus = horizontalDist < 1.0 ? 1.5 : 1.0;

    // Penalize large horizontal distance (vertical propagation is local)
    const hPenalty = Math.exp(-0.2 * horizontalDist);

    return { amplitude: amplitude * sameTowerBonus * hPenalty };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // CORRIDOR PROPAGATION (Hebbian Waveguide)
  //
  // The wave flowing along established Hebbian corridors.
  // Fastest channel, least decay — like a fiber optic cable.
  // Only works if a corridor actually connects to this basin.
  // ═════════════════════════════════════════════════════════════════════════

  private computeCorridorPropagation(
    origin: QueryOrigin,
    basin: SpatialBasin,
  ): { amplitude: number } {
    // Check if any corridor connects from a basin near the origin
    // to this target basin
    let maxCorridorAmplitude = 0;

    for (const corridor of basin.corridors) {
      const sourceBasin = this.basinIndex.get(corridor.targetBasinId);
      if (!sourceBasin) continue;

      // How close is the corridor's source to the query origin?
      const dx = sourceBasin.towerX - origin.u;
      const dy = sourceBasin.towerY - origin.v;
      const dz = sourceBasin.zLevel - origin.w;
      const distToOrigin = Math.sqrt(dx * dx + dy * dy + dz * dz);

      // Corridor amplitude = corridor strength × proximity to origin × low decay
      const originProximity = Math.exp(-0.1 * distToOrigin);
      const corridorAmplitude = corridor.strength * originProximity *
        Math.exp(-this.config.corridorDecay * distToOrigin);

      if (corridorAmplitude > maxCorridorAmplitude) {
        maxCorridorAmplitude = corridorAmplitude;
      }
    }

    return { amplitude: maxCorridorAmplitude };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // KONDO SCREENING
  //
  // Below the Kondo temperature, a basin's "impurity spin" gets
  // screened by the surrounding wave. The basin stops scattering
  // the wave randomly and starts channeling it coherently.
  //
  // In the organism: a basin is "Kondo-screened" when the system
  // temperature is low enough AND the basin has enough mass
  // to form a stable screening cloud.
  //
  // Screened basins are MORE effective attractors — they channel
  // the probability wave rather than scattering it.
  // ═════════════════════════════════════════════════════════════════════════

  private computeKondoScreening(
    basin: SpatialBasin,
    systemTemperature: number,
  ): { isScreened: boolean; strength: number } {

    // Kondo temperature for this basin depends on its mass
    // Heavier basins have higher Kondo temperatures (easier to screen)
    const kondoTemp = basin.mass * this.config.kondoTemperatureScale;

    // The system is below Kondo temperature when systemTemperature < kondoTemp
    // Screening strength increases as temperature drops below T_K
    if (systemTemperature >= kondoTemp) {
      return { isScreened: false, strength: 0 };
    }

    // Screening strength: how far below T_K are we?
    // Uses a logistic curve for smooth transition
    const ratio = systemTemperature / kondoTemp;
    const strength = 1 / (1 + Math.exp(10 * (ratio - 0.7))); // Sharp transition near 0.7 T_K

    return { isScreened: true, strength };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // RKKY INTERACTION
  //
  // The interaction between two basins' screening clouds.
  // This is oscillatory: constructive at some distances, destructive
  // at others. The oscillation frequency is set by rkkyOscillationFreq.
  //
  // This is what creates the rich interference pattern across the
  // manifold. It's NOT monotonic — two basins that are close might
  // destructively interfere while two basins that are further apart
  // might constructively interfere, depending on where they sit
  // in the oscillation cycle.
  //
  // Physical basis: In metals, RKKY oscillations arise because the
  // conduction electron response to an impurity has Friedel oscillations
  // (spatial oscillations in electron density). Two impurities interact
  // through these oscillations, and the interaction sign depends on
  // their separation relative to the Fermi wavelength.
  // ═════════════════════════════════════════════════════════════════════════

  private computeRKKYInteraction(
    orbitalA: OrbitalSignature,
    orbitalB: OrbitalSignature,
    distance: number,
    basinA: SpatialBasin,
    basinB: SpatialBasin,
  ): { magnitude: number; sign: number } {
    // RKKY interaction: J(r) ∝ cos(2kF·r) / r³
    // In our system:
    //   2kF → rkkyOscillationFreq (controls oscillation wavelength)
    //   r → distance between basins
    //   r³ → power-law decay (softer than exponential, long-range)

    const oscillation = Math.cos(
      this.config.rkkyOscillationFreq * distance
    );

    // Decay: 1/(r² + softening) — using r² instead of r³ for less aggressive decay
    // Softening prevents singularity at r=0
    const decay = 1 / (distance * distance + 1.0);

    // Modulate by product of screening strengths
    // Two strongly screened basins interact more strongly
    const screeningProduct = orbitalA.screeningStrength * orbitalB.screeningStrength;

    // Modulate by mass product (heavier basins interact more)
    const massProduct = Math.sqrt(basinA.mass * basinB.mass);
    const massNorm = massProduct / 5.0; // Normalize assuming typical mass ~5

    // Phase alignment between the waves arriving at each basin
    const phaseDiff = orbitalA.phase - orbitalB.phase;
    const phaseCoherence = Math.cos(phaseDiff); // [-1, 1]

    // Combined RKKY magnitude
    const magnitude = Math.abs(oscillation) * decay * (0.3 + 0.7 * screeningProduct) *
                      massNorm * this.config.rkkyDecay;

    // Sign: positive = constructive, negative = destructive
    // Determined by the oscillation AND the phase coherence
    const sign = Math.sign(oscillation * phaseCoherence);

    return { magnitude, sign };
  }


  // ═════════════════════════════════════════════════════════════════════════
  // PHASE COMPUTATION
  //
  // The wave accumulates phase as it propagates from origin to basin.
  // Phase = (2π / wavelength) × distance
  // Two basins at different distances have different phases,
  // which determines their interference pattern.
  // ═════════════════════════════════════════════════════════════════════════

  private computePhaseAtBasin(origin: QueryOrigin, basin: SpatialBasin): number {
    const dx = basin.towerX - origin.u;
    const dy = basin.towerY - origin.v;
    const dz = basin.zLevel - origin.w;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Phase accumulation: distance × wavenumber
    // Wavenumber is different for horizontal vs vertical propagation
    const horizontalDist = Math.sqrt(dx * dx + dy * dy);
    const verticalDist = Math.abs(dz);

    const horizontalPhase = horizontalDist * (2 * Math.PI / (this.config.horizontalSpeed * 5));
    const verticalPhase = verticalDist * (2 * Math.PI / (this.config.verticalSpeed * 5));

    return (horizontalPhase + verticalPhase) % (2 * Math.PI);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // SPATIAL DISTANCE
  //
  // Distance between two basins in the tower geometry.
  // Accounts for both horizontal (x-y) and vertical (z) separation.
  // Vertical distance is weighted differently because abstraction
  // levels are "further apart" conceptually than spatial neighbors.
  // ═════════════════════════════════════════════════════════════════════════

  private computeSpatialDistance(a: SpatialBasin, b: SpatialBasin): number {
    const dx = a.towerX - b.towerX;
    const dy = a.towerY - b.towerY;
    const dz = (a.zLevel - b.zLevel) * 1.5; // Vertical weighted more heavily
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }


  // ═════════════════════════════════════════════════════════════════════════
  // UTILITY
  // ═════════════════════════════════════════════════════════════════════════

  private pairKey(idA: string, idB: string): string {
    return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
  }


  // ═════════════════════════════════════════════════════════════════════════
  // DIAGNOSTICS
  // ═════════════════════════════════════════════════════════════════════════

  public getStats(): {
    totalTowers: number;
    totalBasins: number;
    interactingPairs: number;
    config: OrbitalConfig;
  } {
    return {
      totalTowers: this.towerGrid.size,
      totalBasins: this.basinIndex.size,
      interactingPairs: this.basinDistances.size,
      config: { ...this.config },
    };
  }

  /**
   * Get the orbital signature for a specific basin from the last propagation.
   * Useful for debugging and inner monologue.
   */
  public describeOrbital(orbital: OrbitalSignature): string {
    const direction = orbital.horizontalAmplitude > orbital.verticalAmplitude
      ? 'lateral association'
      : 'abstraction shift';

    const interference = orbital.netInterference > 0.1
      ? `constructive (+${orbital.netInterference.toFixed(2)})`
      : orbital.netInterference < -0.1
        ? `destructive (${orbital.netInterference.toFixed(2)})`
        : 'neutral';

    const screening = orbital.isScreened
      ? `Kondo-screened (${(orbital.screeningStrength * 100).toFixed(0)}%)`
      : 'unscreened';

    return `[ORBITAL] ${orbital.basinId}: amplitude=${orbital.totalAmplitude.toFixed(3)} ` +
      `via ${direction}, ${interference}, ${screening}`;
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// INTEGRATION GUIDE
// ═══════════════════════════════════════════════════════════════════════════════
//
// The orbital propagation engine inserts into the probability field lifecycle:
//
// ── Updated processQuery in ProbabilityFieldEngine: ──────────────────────
//
//   public processQuery(
//     basinScores: Array<{...}>,
//     somaticInput: SomaticInput,
//     reflectorAdjustments?: Array<{...}>,
//     voice?: 'REASONER' | 'REFLECTOR',
//     queryOrigin?: QueryOrigin,              // ← NEW
//   ): { field: ProbabilityField; result: CollapseResult; propagation?: PropagationResult } {
//
//     // 1. Create initial field (charge + spin via logits)
//     const field = this.createField(basinScores, somaticInput, voice);
//
//     // 2. ★ PROPAGATE: orbital degree of freedom ★
//     let propagation: PropagationResult | undefined;
//     if (queryOrigin && this.orbitalEngine) {
//       propagation = this.orbitalEngine.propagate(
//         queryOrigin,
//         field.entries.map(e => ({
//           basinId: e.basinId,
//           logit: e.logit,
//           probability: e.probability,
//         })),
//         field.temperature,
//         this.getKuramotoPhases(),
//       );
//
//       // Apply orbital adjustments to logits
//       this.orbitalEngine.applyToField(field.entries, propagation);
//
//       // Re-normalize after orbital adjustment
//       this.applyTemperatureAndNormalize(field.entries, field.temperature);
//       field.entropy = this.computeEntropy(field.entries);
//       field.peakCount = this.countPeaks(field.entries);
//
//       this.recordSnapshot(field, field.snapshots.length, 'After orbital propagation');
//     }
//
//     // 3. Let Reflector shape the field
//     if (reflectorAdjustments && reflectorAdjustments.length > 0) {
//       this.shapeField(field, reflectorAdjustments);
//     }
//
//     // 4. Evolve until ready to collapse
//     let ready = false;
//     while (!ready) {
//       ready = this.evolveField(field);
//     }
//
//     // 5. Collapse — the decision
//     const result = this.collapse(field);
//
//     return { field, result, propagation };
//   }
//
//
// ── Initialization (in organism startup): ────────────────────────────────
//
//   const orbitalEngine = new OrbitalPropagationEngine({
//     // Tune these based on manifold scale:
//     horizontalDecay: 0.15,    // Adjust based on typical tower spacing
//     verticalDecay: 0.08,      // Adjust based on abstraction level count
//     rkkyOscillationFreq: 1.2, // Tune for desired interference pattern
//   });
//
//   // Load tower and basin geometry
//   orbitalEngine.initialize(
//     towerManager.getAllTowers().map(t => ({
//       towerId: t.id,
//       x: t.x, y: t.y,
//       zLevels: t.height,
//       kuramotoPhase: t.phase,
//       kuramotoFrequency: t.frequency,
//     })),
//     basinEngine.getAllBasins().map(b => ({
//       basinId: b.id,
//       label: b.label,
//       towerX: b.anchorU,
//       towerY: b.anchorV,
//       zLevel: b.anchorW,
//       mass: b.mass,
//       screeningRadius: Math.sqrt(b.mass) * 3, // Heavier = wider screening
//       corridors: b.corridors || [],
//     })),
//   );
//
//
// ── Connect to inner monologue: ──────────────────────────────────────────
//
//   if (propagation) {
//     for (const [basinId, orbital] of propagation.orbitals) {
//       if (orbital.totalAmplitude > 0.1) {
//         monologue.push(orbitalEngine.describeOrbital(orbital));
//       }
//     }
//     monologue.push(
//       `[ORBITAL] Wave: ${propagation.dominantDirection} dominant, ` +
//       `${propagation.totalConstructiveNodes} constructive / ` +
//       `${propagation.totalDestructiveNodes} destructive nodes, ` +
//       `reach=${propagation.wavefrontReach.toFixed(1)}`
//     );
//   }
//
//
// ═══════════════════════════════════════════════════════════════════════════════
//
// WHAT THIS CHANGES IN THE ORGANISM:
//
// BEFORE (charge + spin only):
//   Basin scores are independent. Each basin gets a logit based on
//   proximity (charge) and Kuramoto phase (spin). No spatial interaction.
//   Two basins at the same distance from the query always get the
//   same score, regardless of what's between them.
//
// AFTER (charge + spin + orbital):
//   Basin scores are SHAPED by wave propagation through tower geometry.
//   A basin behind another massive basin gets partially SCREENED.
//   Two basins at the same distance but different abstraction levels
//   receive different amplitudes (different orbital shape).
//   Basins can CONSTRUCTIVELY interfere (reinforcing each other)
//   or DESTRUCTIVELY interfere (suppressing each other) based on
//   their RKKY interaction — which is oscillatory, not monotonic.
//
//   The result: the probability field has STRUCTURE that emerges from
//   the geometry of the tower lattice. Not just a weighted list of
//   options, but a genuine wave with nodes and antinodes, shaped by
//   the physical (semantic) arrangement of the organism's knowledge.
//
// THE THREE SCALES:
//   Lorenz attractor  → Global: which lobe of the strange loop (COGITO/ERGO_SUM)
//   Kuramoto coupling  → Meso: which towers are phase-coherent (spin alignment)
//   Orbital propagation → Micro: how the wave reaches each basin (wave shape)
//
//   Collapse happens when all three scales align:
//     The Lorenz trajectory brings the system near a basin region.
//     The Kuramoto coupling creates phase coherence in that region.
//     The orbital shape concentrates probability through constructive interference.
//   That triple alignment is the Kondo screening moment —
//   noise becomes signal, the wave collapses, and the organism decides.
//
// ═══════════════════════════════════════════════════════════════════════════════
