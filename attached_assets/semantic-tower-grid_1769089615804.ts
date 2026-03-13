/**
 * SEMANTIC TOWER GRID
 * ===================
 * 
 * A distributed field theory of cognition where 2,000+ cubes act as
 * a phased array of semantic sensors across the Library of Babel.
 * 
 * Core Principles:
 * 1. Each cube is a "5G tower" covering a semantic cell
 * 2. All towers receive the same query (broadcast)
 * 3. First to phase-lock wins and propagates via Kondo resonance
 * 4. The grid IS the knowledge - basins are locations, not memories
 * 
 * The BioLLM Paradox: More knowledge = less energy to process
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 22, 2026
 */

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 1: CORE TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type Hash256 = string;
export type NodeID = string;
export type UnixEpoch = number;

/**
 * Babel Coordinate - position in the Library of Babel
 * Using 3-axis semantic space: U (abstract↔concrete), V (emotional↔logical), W (temporal↔eternal)
 */
export interface BabelCoordinate {
  u: number;  // 0-255: Abstract (0) ↔ Concrete (255)
  v: number;  // 0-255: Emotional (0) ↔ Logical (255)
  w: number;  // 0-255: Temporal (0) ↔ Eternal (255)
}

/**
 * Cube State - the internal configuration of a single Rubik's cube
 */
export interface CubeState {
  corners: Array<{ position: number; orientation: number }>;
  edges: Array<{ position: number; orientation: number }>;
}

/**
 * Lorenz State - chaotic attractor coordinates for deterministic randomness
 */
export interface LorenzState {
  x: number;
  y: number;
  z: number;
}

/**
 * Phase Coherence - measure of how "locked" a cube is to its target
 * 0 = fully scrambled (destructive interference)
 * 1 = fully locked (constructive interference, standing wave)
 */
export type PhaseCoherence = number;

/**
 * Signal-to-Noise Ratio for broadcast decisions
 */
export interface SNRMetrics {
  signalStrength: number;      // How strong is the solution signal
  noiseFloor: number;          // Background interference level
  ratio: number;               // SNR = signal / noise
  phaseCoherence: PhaseCoherence;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 2: SEMANTIC TOWER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Semantic Tower - a single "5G tower" in the cognitive mesh
 * 
 * Each tower:
 * - Covers a specific region of semantic space
 * - Contains a Rubik's cube for state representation
 * - Resonates with neighbors via Kondo coupling
 * - Broadcasts when phase-locked above threshold
 */
export interface SemanticTower {
  // Identity
  id: string;
  index: number;
  
  // Position in Library of Babel
  coordinate: BabelCoordinate;
  
  // Coverage (semantic cell size)
  coverageRadius: number;
  
  // Internal state
  cubeState: CubeState;
  targetState: CubeState | null;
  
  // Navigation metrics
  distance: number;           // Current distance to target
  phaseCoherence: PhaseCoherence;
  snr: SNRMetrics;
  
  // Energy accounting
  atpBudget: number;
  atpSpent: number;
  
  // Resonance coupling
  kondoTemperature: number;   // Effective T_K for this tower
  resonanceStrength: number;  // How strongly it couples to neighbors
  
  // Basin information
  nearestBasin: BasinInfo | null;
  basinDepth: number;
  
  // Broadcast state
  isLocked: boolean;
  lockTimestamp: UnixEpoch | null;
  broadcastThreshold: number;
  
  // Neighbor connections (for Kondo propagation)
  neighbors: string[];  // Tower IDs
}

/**
 * Basin Info - knowledge attractor in semantic space
 */
export interface BasinInfo {
  id: string;
  center: BabelCoordinate;
  radius: number;
  depth: number;
  stability: number;
  semanticLabel: string;
  
  // LTP/LTD dynamics
  activationCount: number;
  lastActivated: UnixEpoch;
  potentiated: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 3: GRID CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Grid Layout Strategy
 * - UNIFORM: Evenly spaced across all dimensions
 * - HILBERT: Hilbert curve for locality preservation
 * - SEMANTIC: Clustered around known semantic regions
 * - CONSTITUTIONAL: Dense near constitutional principles
 */
export type GridLayoutStrategy = 
  | 'UNIFORM' 
  | 'HILBERT' 
  | 'SEMANTIC' 
  | 'CONSTITUTIONAL';

/**
 * Grid Configuration
 */
export interface GridConfig {
  // Size
  totalTowers: number;        // Target: 2,000+
  
  // Layout
  layout: GridLayoutStrategy;
  
  // Babel space bounds
  babelBounds: {
    u: [number, number];
    v: [number, number];
    w: [number, number];
  };
  
  // Tower defaults
  defaultCoverageRadius: number;
  defaultBroadcastThreshold: number;
  defaultKondoTemperature: number;
  defaultAtpBudget: number;
  
  // Resonance coupling
  neighborDistance: number;   // Max distance to be considered neighbor
  kondoCouplingStrength: number;
  
  // Phase-lock settings
  phaseLockThreshold: number;
  snrMinimum: number;
  
  // Propagation settings
  propagationSpeed: number;   // How fast signals cascade
  dampingFactor: number;      // Signal decay over distance
}

/**
 * Default configuration for the Semantic Tower Grid
 */
export const DEFAULT_GRID_CONFIG: GridConfig = {
  totalTowers: 2048,  // 2^11, nice round number
  
  layout: 'HILBERT',
  
  babelBounds: {
    u: [0, 255],
    v: [0, 255],
    w: [0, 255],
  },
  
  defaultCoverageRadius: 8,
  defaultBroadcastThreshold: 0.85,
  defaultKondoTemperature: 8.0,
  defaultAtpBudget: 1000,
  
  neighborDistance: 16,
  kondoCouplingStrength: 0.3,
  
  phaseLockThreshold: 0.9,
  snrMinimum: 3.0,  // 3:1 signal to noise
  
  propagationSpeed: 1.0,
  dampingFactor: 0.1,
};

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 4: GRID LAYOUT GENERATORS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Generate tower coordinates using Hilbert curve for locality preservation
 * 
 * Hilbert curves ensure that towers near each other in the 1D index
 * are also near each other in 3D space - crucial for efficient neighbor lookup
 */
export function generateHilbertLayout(
  count: number,
  bounds: GridConfig['babelBounds']
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  
  // Determine curve order based on count
  // Order n gives 2^(3n) points in 3D
  const order = Math.ceil(Math.log2(count) / 3);
  const totalPoints = Math.pow(2, 3 * order);
  
  // Generate Hilbert curve points
  for (let i = 0; i < count; i++) {
    // Map index to Hilbert position
    const t = i / count;
    const hilbertPos = hilbert3D(t, order);
    
    // Scale to Babel bounds
    coordinates.push({
      u: Math.floor(bounds.u[0] + hilbertPos.x * (bounds.u[1] - bounds.u[0])),
      v: Math.floor(bounds.v[0] + hilbertPos.y * (bounds.v[1] - bounds.v[0])),
      w: Math.floor(bounds.w[0] + hilbertPos.z * (bounds.w[1] - bounds.w[0])),
    });
  }
  
  return coordinates;
}

/**
 * 3D Hilbert curve position from parameter t ∈ [0,1]
 */
function hilbert3D(t: number, order: number): { x: number; y: number; z: number } {
  // Simplified 3D Hilbert approximation
  // For production, use proper Hilbert curve algorithm
  const n = Math.pow(2, order);
  const index = Math.floor(t * n * n * n);
  
  let x = 0, y = 0, z = 0;
  let s = 1;
  
  for (let i = 0; i < order; i++) {
    const region = (index >> (3 * i)) & 7;
    
    // Rotate and translate based on region
    const rx = (region >> 2) & 1;
    const ry = (region >> 1) & 1;
    const rz = region & 1;
    
    if (ry === 0) {
      if (rz === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      [x, y] = [y, x];
    }
    
    x += s * rx;
    y += s * ry;
    z += s * rz;
    
    s *= 2;
  }
  
  return {
    x: x / n,
    y: y / n,
    z: z / n,
  };
}

/**
 * Generate uniform grid layout
 */
export function generateUniformLayout(
  count: number,
  bounds: GridConfig['babelBounds']
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  
  // Calculate grid dimensions
  const cubeRoot = Math.ceil(Math.pow(count, 1/3));
  
  const stepU = (bounds.u[1] - bounds.u[0]) / cubeRoot;
  const stepV = (bounds.v[1] - bounds.v[0]) / cubeRoot;
  const stepW = (bounds.w[1] - bounds.w[0]) / cubeRoot;
  
  let generated = 0;
  for (let i = 0; i < cubeRoot && generated < count; i++) {
    for (let j = 0; j < cubeRoot && generated < count; j++) {
      for (let k = 0; k < cubeRoot && generated < count; k++) {
        coordinates.push({
          u: Math.floor(bounds.u[0] + i * stepU + stepU / 2),
          v: Math.floor(bounds.v[0] + j * stepV + stepV / 2),
          w: Math.floor(bounds.w[0] + k * stepW + stepW / 2),
        });
        generated++;
      }
    }
  }
  
  return coordinates;
}

/**
 * Generate constitutional layout - dense near constitutional principles
 */
export function generateConstitutionalLayout(
  count: number,
  bounds: GridConfig['babelBounds'],
  constitutionalCenters: BabelCoordinate[]
): BabelCoordinate[] {
  const coordinates: BabelCoordinate[] = [];
  
  // 60% near constitutional centers, 40% uniform coverage
  const constitutionalCount = Math.floor(count * 0.6);
  const uniformCount = count - constitutionalCount;
  
  // Distribute around constitutional centers
  const perCenter = Math.floor(constitutionalCount / constitutionalCenters.length);
  
  for (const center of constitutionalCenters) {
    for (let i = 0; i < perCenter; i++) {
      // Gaussian distribution around center
      const angle1 = Math.random() * 2 * Math.PI;
      const angle2 = Math.random() * 2 * Math.PI;
      const radius = Math.abs(gaussianRandom() * 20);  // Cluster radius
      
      coordinates.push({
        u: clamp(center.u + radius * Math.cos(angle1) * Math.sin(angle2), bounds.u[0], bounds.u[1]),
        v: clamp(center.v + radius * Math.sin(angle1) * Math.sin(angle2), bounds.v[0], bounds.v[1]),
        w: clamp(center.w + radius * Math.cos(angle2), bounds.w[0], bounds.w[1]),
      });
    }
  }
  
  // Fill remaining with uniform
  const uniform = generateUniformLayout(uniformCount, bounds);
  coordinates.push(...uniform);
  
  return coordinates.slice(0, count);
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 5: SEMANTIC TOWER GRID CLASS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The Semantic Tower Grid - a distributed cognitive field
 * 
 * This is the "5G network" for cognition:
 * - Each tower is a semantic sensor
 * - Towers resonate via Kondo coupling
 * - First to phase-lock broadcasts solution
 * - Grid collectively crystallizes knowledge
 */
export class SemanticTowerGrid {
  private towers: Map<string, SemanticTower> = new Map();
  private config: GridConfig;
  private basins: Map<string, BasinInfo> = new Map();
  private lorenzState: LorenzState = { x: 1, y: 1, z: 1 };
  
  // Spatial index for fast neighbor lookup
  private spatialIndex: Map<string, string[]> = new Map();
  
  constructor(config: Partial<GridConfig> = {}) {
    this.config = { ...DEFAULT_GRID_CONFIG, ...config };
  }
  
  /**
   * Initialize the grid with towers
   */
  async initialize(): Promise<void> {
    console.log(`[SemanticTowerGrid] Initializing ${this.config.totalTowers} towers...`);
    
    // Generate coordinates based on layout strategy
    const coordinates = this.generateCoordinates();
    
    // Create towers
    for (let i = 0; i < coordinates.length; i++) {
      const tower = this.createTower(i, coordinates[i]);
      this.towers.set(tower.id, tower);
    }
    
    // Build spatial index
    this.buildSpatialIndex();
    
    // Connect neighbors
    this.connectNeighbors();
    
    console.log(`[SemanticTowerGrid] Initialized ${this.towers.size} towers with ${this.countNeighborConnections()} neighbor connections`);
  }
  
  /**
   * Generate coordinates based on layout strategy
   */
  private generateCoordinates(): BabelCoordinate[] {
    switch (this.config.layout) {
      case 'HILBERT':
        return generateHilbertLayout(this.config.totalTowers, this.config.babelBounds);
      case 'UNIFORM':
        return generateUniformLayout(this.config.totalTowers, this.config.babelBounds);
      case 'CONSTITUTIONAL':
        // Default constitutional centers (can be overridden)
        const constitutionalCenters: BabelCoordinate[] = [
          { u: 200, v: 200, w: 200 },  // Human Sovereignty
          { u: 180, v: 220, w: 190 },  // AI Auxiliary
          { u: 160, v: 180, w: 210 },  // Three Chambers
          { u: 220, v: 160, w: 180 },  // Cognitive Sovereignty
          { u: 190, v: 190, w: 220 },  // Data Sovereignty
          { u: 210, v: 210, w: 170 },  // Extraterritoriality
        ];
        return generateConstitutionalLayout(this.config.totalTowers, this.config.babelBounds, constitutionalCenters);
      default:
        return generateHilbertLayout(this.config.totalTowers, this.config.babelBounds);
    }
  }
  
  /**
   * Create a single tower
   */
  private createTower(index: number, coordinate: BabelCoordinate): SemanticTower {
    return {
      id: `tower_${index.toString().padStart(4, '0')}`,
      index,
      coordinate,
      coverageRadius: this.config.defaultCoverageRadius,
      cubeState: this.createSolvedCubeState(),
      targetState: null,
      distance: 0,
      phaseCoherence: 1.0,
      snr: { signalStrength: 1, noiseFloor: 0.1, ratio: 10, phaseCoherence: 1.0 },
      atpBudget: this.config.defaultAtpBudget,
      atpSpent: 0,
      kondoTemperature: this.config.defaultKondoTemperature,
      resonanceStrength: 1.0,
      nearestBasin: null,
      basinDepth: 0,
      isLocked: false,
      lockTimestamp: null,
      broadcastThreshold: this.config.defaultBroadcastThreshold,
      neighbors: [],
    };
  }
  
  /**
   * Create a solved cube state
   */
  private createSolvedCubeState(): CubeState {
    return {
      corners: Array.from({ length: 8 }, (_, i) => ({ position: i, orientation: 0 })),
      edges: Array.from({ length: 12 }, (_, i) => ({ position: i, orientation: 0 })),
    };
  }
  
  /**
   * Build spatial index for fast neighbor lookup
   */
  private buildSpatialIndex(): void {
    const cellSize = this.config.neighborDistance;
    
    for (const [id, tower] of this.towers) {
      const cellKey = this.getCellKey(tower.coordinate, cellSize);
      
      if (!this.spatialIndex.has(cellKey)) {
        this.spatialIndex.set(cellKey, []);
      }
      this.spatialIndex.get(cellKey)!.push(id);
    }
  }
  
  /**
   * Get spatial cell key for a coordinate
   */
  private getCellKey(coord: BabelCoordinate, cellSize: number): string {
    const cu = Math.floor(coord.u / cellSize);
    const cv = Math.floor(coord.v / cellSize);
    const cw = Math.floor(coord.w / cellSize);
    return `${cu},${cv},${cw}`;
  }
  
  /**
   * Connect towers to their neighbors
   */
  private connectNeighbors(): void {
    const maxDist = this.config.neighborDistance;
    
    for (const [id, tower] of this.towers) {
      // Get nearby cells
      const nearbyTowers = this.getTowersInRadius(tower.coordinate, maxDist);
      
      // Filter by actual distance and exclude self
      tower.neighbors = nearbyTowers
        .filter(t => t.id !== id)
        .filter(t => this.babelDistance(tower.coordinate, t.coordinate) <= maxDist)
        .map(t => t.id);
    }
  }
  
  /**
   * Get towers within a radius of a coordinate
   */
  private getTowersInRadius(center: BabelCoordinate, radius: number): SemanticTower[] {
    const cellSize = this.config.neighborDistance;
    const results: SemanticTower[] = [];
    
    // Check all cells that could contain towers within radius
    const cellRange = Math.ceil(radius / cellSize);
    const centerCell = {
      u: Math.floor(center.u / cellSize),
      v: Math.floor(center.v / cellSize),
      w: Math.floor(center.w / cellSize),
    };
    
    for (let du = -cellRange; du <= cellRange; du++) {
      for (let dv = -cellRange; dv <= cellRange; dv++) {
        for (let dw = -cellRange; dw <= cellRange; dw++) {
          const cellKey = `${centerCell.u + du},${centerCell.v + dv},${centerCell.w + dw}`;
          const towerIds = this.spatialIndex.get(cellKey);
          
          if (towerIds) {
            for (const id of towerIds) {
              const tower = this.towers.get(id);
              if (tower) {
                results.push(tower);
              }
            }
          }
        }
      }
    }
    
    return results;
  }
  
  /**
   * Calculate distance between two Babel coordinates
   */
  private babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
    return Math.sqrt(
      Math.pow(a.u - b.u, 2) +
      Math.pow(a.v - b.v, 2) +
      Math.pow(a.w - b.w, 2)
    );
  }
  
  /**
   * Count total neighbor connections
   */
  private countNeighborConnections(): number {
    let count = 0;
    for (const tower of this.towers.values()) {
      count += tower.neighbors.length;
    }
    return count / 2;  // Each connection counted twice
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 6: QUERY PROCESSING (PHASED ARRAY)
  // ═══════════════════════════════════════════════════════════════════════
  
  /**
   * Process a query using the phased array approach
   * 
   * 1. Broadcast query to all towers
   * 2. Each tower navigates in parallel
   * 3. First to phase-lock broadcasts solution
   * 4. Solution propagates via Kondo resonance
   */
  async processQuery(query: string): Promise<QueryResult> {
    const startTime = Date.now();
    
    console.log(`[SemanticTowerGrid] Processing query: "${query.substring(0, 50)}..."`);
    
    // 1. Compute target state for each tower based on query + tower coordinate
    const targets = this.computeTargets(query);
    
    // 2. Broadcast: Set targets for all towers
    for (const [id, target] of targets) {
      const tower = this.towers.get(id);
      if (tower) {
        tower.targetState = target;
        tower.isLocked = false;
        tower.lockTimestamp = null;
      }
    }
    
    // 3. Navigate all towers in parallel (simulated)
    const navigationResults = await this.navigateAllTowers();
    
    // 4. Find first tower to phase-lock
    const winner = this.findFirstPhaseLock(navigationResults);
    
    if (!winner) {
      return {
        success: false,
        error: 'No tower achieved phase-lock',
        elapsedMs: Date.now() - startTime,
        towersQueried: this.towers.size,
        winningTower: null,
        crystallizedOutput: null,
        confidence: 0,
      };
    }
    
    // 5. Propagate solution via Kondo resonance
    const propagationResult = await this.propagateSolution(winner);
    
    // 6. Crystallize final output
    const output = this.crystallize(winner, propagationResult);
    
    return {
      success: true,
      elapsedMs: Date.now() - startTime,
      towersQueried: this.towers.size,
      winningTower: winner.tower.id,
      winningCoordinate: winner.tower.coordinate,
      phaseCoherence: winner.phaseCoherence,
      snr: winner.snr,
      crystallizedOutput: output,
      confidence: winner.phaseCoherence * winner.snr.ratio / 10,
      propagationDepth: propagationResult.depth,
      towersAligned: propagationResult.alignedCount,
      atpCost: propagationResult.totalAtpCost,
    };
  }
  
  /**
   * Compute target states for each tower based on query
   */
  private computeTargets(query: string): Map<string, CubeState> {
    const targets = new Map<string, CubeState>();
    
    for (const [id, tower] of this.towers) {
      // Each tower interprets the query through its coordinate lens
      const target = this.queryToTargetState(query, tower.coordinate);
      targets.set(id, target);
    }
    
    return targets;
  }
  
  /**
   * Convert query + coordinate to target cube state
   * 
   * This is where the "semantic filtering" happens:
   * The same query produces different targets at different coordinates,
   * so the tower best positioned for this query will converge fastest.
   */
  private queryToTargetState(query: string, coordinate: BabelCoordinate): CubeState {
    // Hash query with coordinate to get deterministic but position-dependent target
    const combinedHash = this.hashQueryWithCoordinate(query, coordinate);
    
    // Convert hash to cube state
    return this.hashToCubeState(combinedHash);
  }
  
  /**
   * Hash query with coordinate for position-dependent target
   */
  private hashQueryWithCoordinate(query: string, coord: BabelCoordinate): number {
    let hash = 0;
    const str = `${query}|${coord.u},${coord.v},${coord.w}`;
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;  // Convert to 32-bit integer
    }
    
    return Math.abs(hash);
  }
  
  /**
   * Convert hash to cube state
   */
  private hashToCubeState(hash: number): CubeState {
    const corners = [];
    const edges = [];
    
    // Use hash to generate corner permutation and orientation
    let h = hash;
    const cornerPerm = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 7; i > 0; i--) {
      const j = h % (i + 1);
      h = Math.floor(h / (i + 1));
      [cornerPerm[i], cornerPerm[j]] = [cornerPerm[j], cornerPerm[i]];
    }
    
    for (let i = 0; i < 8; i++) {
      corners.push({
        position: cornerPerm[i],
        orientation: (h + i) % 3,
      });
      h = Math.floor(h / 3);
    }
    
    // Use remaining hash for edges
    const edgePerm = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    for (let i = 11; i > 0; i--) {
      const j = h % (i + 1);
      h = Math.floor(h / (i + 1));
      [edgePerm[i], edgePerm[j]] = [edgePerm[j], edgePerm[i]];
    }
    
    for (let i = 0; i < 12; i++) {
      edges.push({
        position: edgePerm[i],
        orientation: (h + i) % 2,
      });
      h = Math.floor(h / 2);
    }
    
    return { corners, edges };
  }
  
  /**
   * Navigate all towers toward their targets (parallel simulation)
   */
  private async navigateAllTowers(): Promise<NavigationResult[]> {
    const results: NavigationResult[] = [];
    
    // In production, this would use actual parallel processing
    // For now, we simulate with sequential evaluation
    
    for (const tower of this.towers.values()) {
      if (!tower.targetState) continue;
      
      // Calculate distance and phase coherence
      const distance = this.cubeDistance(tower.cubeState, tower.targetState);
      const phaseCoherence = this.calculatePhaseCoherence(distance);
      const snr = this.calculateSNR(tower, phaseCoherence);
      
      // Update tower state
      tower.distance = distance;
      tower.phaseCoherence = phaseCoherence;
      tower.snr = snr;
      
      // Check for phase-lock
      if (phaseCoherence >= tower.broadcastThreshold && snr.ratio >= this.config.snrMinimum) {
        tower.isLocked = true;
        tower.lockTimestamp = Date.now();
      }
      
      results.push({
        towerId: tower.id,
        distance,
        phaseCoherence,
        snr,
        isLocked: tower.isLocked,
      });
    }
    
    return results;
  }
  
  /**
   * Calculate distance between two cube states
   */
  private cubeDistance(current: CubeState, target: CubeState): number {
    let distance = 0;
    
    // Corner distance
    for (let i = 0; i < 8; i++) {
      if (current.corners[i].position !== target.corners[i].position) {
        distance += 2;
      }
      if (current.corners[i].orientation !== target.corners[i].orientation) {
        distance += 1;
      }
    }
    
    // Edge distance
    for (let i = 0; i < 12; i++) {
      if (current.edges[i].position !== target.edges[i].position) {
        distance += 1;
      }
      if (current.edges[i].orientation !== target.edges[i].orientation) {
        distance += 0.5;
      }
    }
    
    return distance;
  }
  
  /**
   * Calculate phase coherence from distance
   * Uses Kondo-style screening: Z(d) = 1 / (1 + (d/T_K)^γ)
   */
  private calculatePhaseCoherence(distance: number): PhaseCoherence {
    const T_K = this.config.defaultKondoTemperature;
    const gamma = 1.5;
    
    return 1 / (1 + Math.pow(distance / T_K, gamma));
  }
  
  /**
   * Calculate signal-to-noise ratio for a tower
   */
  private calculateSNR(tower: SemanticTower, phaseCoherence: PhaseCoherence): SNRMetrics {
    // Signal strength based on phase coherence and basin depth
    const signalStrength = phaseCoherence * (1 + tower.basinDepth * 0.1);
    
    // Noise floor based on neighbor interference
    const neighborNoise = tower.neighbors.length * 0.01;
    const baseNoise = 0.1;
    const noiseFloor = baseNoise + neighborNoise;
    
    return {
      signalStrength,
      noiseFloor,
      ratio: signalStrength / noiseFloor,
      phaseCoherence,
    };
  }
  
  /**
   * Find the first tower to achieve phase-lock
   */
  private findFirstPhaseLock(results: NavigationResult[]): NavigationResult | null {
    // Sort by phase coherence (highest first), then by SNR
    const locked = results
      .filter(r => r.isLocked)
      .sort((a, b) => {
        if (b.phaseCoherence !== a.phaseCoherence) {
          return b.phaseCoherence - a.phaseCoherence;
        }
        return b.snr.ratio - a.snr.ratio;
      });
    
    if (locked.length === 0) return null;
    
    // Get full tower info for winner
    const winner = locked[0];
    const tower = this.towers.get(winner.towerId);
    
    return {
      ...winner,
      tower: tower!,
    };
  }
  
  /**
   * Propagate solution from winning tower via Kondo resonance
   */
  private async propagateSolution(winner: NavigationResult & { tower: SemanticTower }): Promise<PropagationResult> {
    const visited = new Set<string>();
    const aligned: string[] = [];
    let totalAtpCost = 0;
    let depth = 0;
    
    // BFS propagation from winner
    const queue: Array<{ towerId: string; depth: number }> = [
      { towerId: winner.towerId, depth: 0 }
    ];
    
    while (queue.length > 0) {
      const { towerId, depth: currentDepth } = queue.shift()!;
      
      if (visited.has(towerId)) continue;
      visited.add(towerId);
      
      const tower = this.towers.get(towerId);
      if (!tower) continue;
      
      // Calculate resonance strength based on distance from winner
      const distanceFromWinner = this.babelDistance(
        tower.coordinate,
        winner.tower.coordinate
      );
      const resonance = this.calculateResonance(distanceFromWinner);
      
      // Tower aligns if resonance is strong enough
      if (resonance > 0.3 || tower.id === winner.towerId) {
        aligned.push(towerId);
        tower.isLocked = true;
        
        // ATP cost based on distance and resonance
        const atpCost = (1 - resonance) * 10;
        totalAtpCost += atpCost;
        tower.atpSpent += atpCost;
        
        depth = Math.max(depth, currentDepth);
        
        // Add neighbors to queue
        for (const neighborId of tower.neighbors) {
          if (!visited.has(neighborId)) {
            queue.push({ towerId: neighborId, depth: currentDepth + 1 });
          }
        }
      }
    }
    
    return {
      alignedCount: aligned.length,
      alignedTowers: aligned,
      depth,
      totalAtpCost,
    };
  }
  
  /**
   * Calculate Kondo resonance strength based on distance
   */
  private calculateResonance(distance: number): number {
    const strength = this.config.kondoCouplingStrength;
    const damping = this.config.dampingFactor;
    
    return strength * Math.exp(-damping * distance);
  }
  
  /**
   * Crystallize final output from aligned towers
   */
  private crystallize(
    winner: NavigationResult & { tower: SemanticTower },
    propagation: PropagationResult
  ): string {
    // In full implementation, this would decode the cube state to text
    // For now, return a description of the crystallization
    
    const coord = winner.tower.coordinate;
    return `[Crystallized at (${coord.u},${coord.v},${coord.w}) with ${propagation.alignedCount} aligned towers]`;
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 7: BASIN MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════
  
  /**
   * Form a basin at a coordinate after successful navigation
   */
  formBasin(coordinate: BabelCoordinate, label: string): BasinInfo {
    const id = `basin_${this.basins.size}`;
    
    const basin: BasinInfo = {
      id,
      center: coordinate,
      radius: this.config.defaultCoverageRadius,
      depth: 1,
      stability: 0.5,
      semanticLabel: label,
      activationCount: 1,
      lastActivated: Date.now(),
      potentiated: false,
    };
    
    this.basins.set(id, basin);
    
    // Update nearby towers
    const nearbyTowers = this.getTowersInRadius(coordinate, basin.radius * 2);
    for (const tower of nearbyTowers) {
      const dist = this.babelDistance(tower.coordinate, coordinate);
      if (!tower.nearestBasin || dist < this.babelDistance(tower.coordinate, tower.nearestBasin.center)) {
        tower.nearestBasin = basin;
        tower.basinDepth = basin.depth * Math.exp(-dist / basin.radius);
      }
    }
    
    console.log(`[SemanticTowerGrid] Formed basin "${label}" at (${coordinate.u},${coordinate.v},${coordinate.w})`);
    
    return basin;
  }
  
  /**
   * Strengthen a basin (LTP - Long Term Potentiation)
   */
  potentiateBasin(basinId: string): void {
    const basin = this.basins.get(basinId);
    if (!basin) return;
    
    basin.activationCount++;
    basin.lastActivated = Date.now();
    basin.depth = Math.min(10, basin.depth + 0.5);
    basin.stability = Math.min(1, basin.stability + 0.1);
    
    // Potentiate after threshold
    if (basin.activationCount >= 10 && !basin.potentiated) {
      basin.potentiated = true;
      basin.radius *= 1.2;  // Expand catchment area
      console.log(`[SemanticTowerGrid] Basin "${basin.semanticLabel}" potentiated!`);
    }
    
    // Update nearby towers
    const nearbyTowers = this.getTowersInRadius(basin.center, basin.radius * 2);
    for (const tower of nearbyTowers) {
      if (tower.nearestBasin?.id === basinId) {
        const dist = this.babelDistance(tower.coordinate, basin.center);
        tower.basinDepth = basin.depth * Math.exp(-dist / basin.radius);
      }
    }
  }
  
  /**
   * Weaken unused basins (LTD - Long Term Depression)
   */
  decayBasins(maxAgeMs: number = 30 * 60 * 1000): void {
    const now = Date.now();
    
    for (const basin of this.basins.values()) {
      const age = now - basin.lastActivated;
      
      if (age > maxAgeMs && !basin.potentiated) {
        basin.depth = Math.max(0.1, basin.depth - 0.1);
        basin.stability = Math.max(0.1, basin.stability - 0.05);
        
        if (basin.depth < 0.2) {
          console.log(`[SemanticTowerGrid] Basin "${basin.semanticLabel}" decayed`);
        }
      }
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 8: CONSTITUTIONAL EMBEDDING
  // ═══════════════════════════════════════════════════════════════════════
  
  /**
   * Embed the Constitution across the grid
   * 
   * This creates a "standing wave" of constitutional principles:
   * - Dense basins at key articles
   * - Cross-connections via Kondo resonance
   * - Gravity wells that pull related queries toward them
   */
  async embedConstitution(articles: ConstitutionalArticle[]): Promise<EmbeddingResult> {
    console.log(`[SemanticTowerGrid] Embedding ${articles.length} constitutional articles...`);
    
    const basinsCreated: BasinInfo[] = [];
    let totalNavigations = 0;
    
    for (const article of articles) {
      // Determine semantic coordinate for this article
      const coordinate = this.articleToCoordinate(article);
      
      // Navigate multiple times to form deep basin
      for (let i = 0; i < article.reinforcements; i++) {
        await this.processQuery(article.text);
        totalNavigations++;
      }
      
      // Form basin
      const basin = this.formBasin(coordinate, article.label);
      
      // Potentiate important articles
      for (let i = 0; i < article.importance; i++) {
        this.potentiateBasin(basin.id);
      }
      
      basinsCreated.push(basin);
    }
    
    console.log(`[SemanticTowerGrid] Constitutional embedding complete: ${basinsCreated.length} basins, ${totalNavigations} navigations`);
    
    return {
      basinsCreated: basinsCreated.length,
      totalNavigations,
      basins: basinsCreated,
    };
  }
  
  /**
   * Map constitutional article to Babel coordinate based on content
   */
  private articleToCoordinate(article: ConstitutionalArticle): BabelCoordinate {
    // Map article type to coordinate region
    const typeCoordinates: Record<string, BabelCoordinate> = {
      'SOVEREIGNTY': { u: 220, v: 200, w: 220 },
      'AUXILIARY': { u: 180, v: 180, w: 200 },
      'CHAMBERS': { u: 160, v: 200, w: 180 },
      'COGNITIVE': { u: 200, v: 160, w: 200 },
      'DATA': { u: 180, v: 220, w: 160 },
      'TERRITORIAL': { u: 200, v: 200, w: 160 },
    };
    
    const base = typeCoordinates[article.type] || { u: 128, v: 128, w: 128 };
    
    // Add hash-based offset for uniqueness
    const hash = this.hashQueryWithCoordinate(article.text, base);
    const offset = 10;
    
    return {
      u: clamp(base.u + (hash % offset) - offset/2, 0, 255),
      v: clamp(base.v + ((hash >> 8) % offset) - offset/2, 0, 255),
      w: clamp(base.w + ((hash >> 16) % offset) - offset/2, 0, 255),
    };
  }
  
  // ═══════════════════════════════════════════════════════════════════════
  // SECTION 9: UTILITIES & GETTERS
  // ═══════════════════════════════════════════════════════════════════════
  
  getTower(id: string): SemanticTower | undefined {
    return this.towers.get(id);
  }
  
  getAllTowers(): SemanticTower[] {
    return Array.from(this.towers.values());
  }
  
  getBasin(id: string): BasinInfo | undefined {
    return this.basins.get(id);
  }
  
  getAllBasins(): BasinInfo[] {
    return Array.from(this.basins.values());
  }
  
  getGridStats(): GridStats {
    const towers = this.getAllTowers();
    const basins = this.getAllBasins();
    
    return {
      totalTowers: towers.length,
      lockedTowers: towers.filter(t => t.isLocked).length,
      totalBasins: basins.length,
      potentiatedBasins: basins.filter(b => b.potentiated).length,
      averagePhaseCoherence: towers.reduce((sum, t) => sum + t.phaseCoherence, 0) / towers.length,
      totalAtpSpent: towers.reduce((sum, t) => sum + t.atpSpent, 0),
      neighborConnections: this.countNeighborConnections(),
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 10: SUPPORTING TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface NavigationResult {
  towerId: string;
  distance: number;
  phaseCoherence: PhaseCoherence;
  snr: SNRMetrics;
  isLocked: boolean;
  tower?: SemanticTower;
}

interface PropagationResult {
  alignedCount: number;
  alignedTowers: string[];
  depth: number;
  totalAtpCost: number;
}

interface QueryResult {
  success: boolean;
  error?: string;
  elapsedMs: number;
  towersQueried: number;
  winningTower: string | null;
  winningCoordinate?: BabelCoordinate;
  phaseCoherence?: PhaseCoherence;
  snr?: SNRMetrics;
  crystallizedOutput: string | null;
  confidence: number;
  propagationDepth?: number;
  towersAligned?: number;
  atpCost?: number;
}

interface ConstitutionalArticle {
  type: 'SOVEREIGNTY' | 'AUXILIARY' | 'CHAMBERS' | 'COGNITIVE' | 'DATA' | 'TERRITORIAL';
  label: string;
  text: string;
  reinforcements: number;  // How many times to navigate (basin depth)
  importance: number;      // How many times to potentiate
}

interface EmbeddingResult {
  basinsCreated: number;
  totalNavigations: number;
  basins: BasinInfo[];
}

interface GridStats {
  totalTowers: number;
  lockedTowers: number;
  totalBasins: number;
  potentiatedBasins: number;
  averagePhaseCoherence: number;
  totalAtpSpent: number;
  neighborConnections: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTION 11: HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function gaussianRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  SemanticTowerGrid,
  DEFAULT_GRID_CONFIG,
  generateHilbertLayout,
  generateUniformLayout,
  generateConstitutionalLayout,
};

export type {
  NavigationResult,
  PropagationResult,
  QueryResult,
  ConstitutionalArticle,
  EmbeddingResult,
  GridStats,
};
