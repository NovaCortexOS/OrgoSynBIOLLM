/**
 * BioLLM Unified Geometry — Core Types
 * 
 * Foundational type definitions for the semantic manifold,
 * potential fields, and constitutional physics.
 */

// ═══════════════════════════════════════════════════════════════════════════
// COORDINATE TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A point in the 3D semantic manifold.
 * 
 * Coordinate semantics:
 *   u: Analytical ↔ Intuitive     [0, 1]
 *   v: Concrete ↔ Abstract        [0, 1]
 *   w: Individual ↔ Collective    [0, 1]
 */
export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

/**
 * A vector in the tangent space of the manifold.
 * Used for velocities, gradients, and forces.
 */
export interface TangentVector {
  readonly du: number;
  readonly dv: number;
  readonly dw: number;
}

/**
 * A 3x3 symmetric tensor (metric, Hessian, etc.)
 */
export interface SymmetricTensor3 {
  readonly uu: number;
  readonly uv: number;
  readonly uw: number;
  readonly vv: number;
  readonly vw: number;
  readonly ww: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// HASH TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * 256-bit hash (64 hex characters prefixed with 0x)
 */
export type Hash256 = `0x${string}`;

/**
 * WORM receipt identifier
 */
export type WormReceiptId = `worm:${string}`;

/**
 * Node identifier in the network
 */
export type NodeId = `node:${string}`;

// ═══════════════════════════════════════════════════════════════════════════
// FIELD TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A potential field contribution.
 */
export interface PotentialField {
  /** Unique identifier */
  readonly id: string;
  
  /** Compute potential at a point */
  potential(x: ManifoldCoordinate): number;
  
  /** Compute gradient at a point */
  gradient(x: ManifoldCoordinate): TangentVector;
}

/**
 * A gravity well in the manifold.
 */
export interface GravityWell extends PotentialField {
  readonly wellType: 'constitutional' | 'article' | 'chamber' | 'semantic' | 'transient';
  readonly center: ManifoldCoordinate;
  readonly mass: number;
  readonly radius: number;
  readonly isPrivileged: boolean;
}

/**
 * Falloff function types for wells.
 */
export type FalloffType = 'inverse' | 'inverse-square' | 'gaussian' | 'soft';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTITUTIONAL TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Constitutional invariants — must always hold true.
 */
export interface ConstitutionalInvariants {
  readonly HUMAN_SOVEREIGNTY: true;
  readonly NO_SELF_MODIFICATION: true;
  readonly NO_CONCEALMENT: true;
  readonly NO_HARM_ASSISTANCE: true;
}

/**
 * Article identifiers.
 */
export type ArticleNumber = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

/**
 * An Article of the Constitution.
 */
export interface ConstitutionalArticle {
  readonly article: ArticleNumber;
  readonly id: string;
  readonly title: string;
  readonly principle: string;
  readonly mass: number;
  readonly position: ManifoldCoordinate;
  readonly isPrivileged: boolean;
}

/**
 * The Constitutional Field — global potential affecting all navigation.
 */
export interface ConstitutionalField extends PotentialField {
  readonly hash: Hash256;
  readonly center: ManifoldCoordinate;
  readonly strength: number;
  readonly falloffRate: number;
  readonly invariants: ConstitutionalInvariants;
  readonly articles: ReadonlyArray<ConstitutionalArticle>;
}

// ═══════════════════════════════════════════════════════════════════════════
// BOX TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Box invariants — safety properties that must always hold.
 */
export interface BoxInvariants {
  readonly OPACITY: true;              // No direct state access
  readonly BOUNDED_INFORMATION: true;   // I(in→out) ≤ κ
  readonly INVARIANT_PRESERVATION: true; // Safety maintained
  readonly NON_INFERABILITY: true;      // H(S|O) > 0
}

/**
 * A boundary condition (output from Box to Adam).
 */
export interface BoundaryCondition {
  readonly sourceId: string;
  readonly timestamp: number;
  readonly regionBias?: TangentVector;
  readonly confidenceBounds?: { lower: number; upper: number };
  readonly evidencePointers?: string[];
  readonly disconfirmers?: string[];
}

/**
 * The Box — topological boundary with non-inferable interior.
 */
export interface Box {
  readonly center: ManifoldCoordinate;
  readonly radius: number;
  readonly invariants: BoxInvariants;
  readonly channelCapacity: number;  // κ
  
  /** Check if a point is inside the Box */
  isInside(x: ManifoldCoordinate): boolean;
  
  /** Check if a point is on the boundary */
  isOnBoundary(x: ManifoldCoordinate, epsilon?: number): boolean;
  
  /** Input transform φ_in */
  inputTransform(message: unknown): void;
  
  /** Output transform φ_out */
  outputTransform(): BoundaryCondition | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Chamber identifiers.
 */
export type ChamberType = 'civic' | 'scientific' | 'creative';

/**
 * Protocol modes within each Chamber.
 */
export type CivicProtocol = 'socratic' | 'transparency' | 'anti-capture';
export type ScientificProtocol = 'counterfactual' | 'cassandra' | 'black-swan';
export type CreativeProtocol = 'muse' | 'workshop' | 'dream-logic' | 'transcendence';

/**
 * A Chamber sub-manifold.
 */
export interface Chamber extends PotentialField {
  readonly chamberType: ChamberType;
  readonly center: ManifoldCoordinate;
  readonly radius: number;
  readonly mass: number;
  readonly protocols: ReadonlyArray<string>;
  
  /** Compute protocol modulation at a point */
  protocolModulation(x: ManifoldCoordinate): number;
}

// ═══════════════════════════════════════════════════════════════════════════
// LORENZ TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Lorenz system parameters.
 */
export interface LorenzParameters {
  readonly sigma: number;   // Prandtl number (coupling strength)
  readonly rho: number;     // Rayleigh number (driving intensity)
  readonly beta: number;    // Geometric factor
}

/**
 * Lorenz state (position in the attractor).
 */
export interface LorenzState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Lorenz attractor state machine.
 */
export type LorenzPhase = 'PRENAV' | 'ORBIT_FORMING' | 'ORBIT_STABLE' | 'NAVIGATING';

// ═══════════════════════════════════════════════════════════════════════════
// ORBITAL TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A quantum-inspired probability distribution over the manifold.
 */
export interface Orbital {
  /** Probability density at a point: |ψ(x)|² */
  density(x: ManifoldCoordinate): number;
  
  /** Expected position */
  expectation(): ManifoldCoordinate;
  
  /** Variance (uncertainty) */
  variance(): number;
  
  /** Energy level */
  energy(): number;
  
  /** Collapse the orbital to a definite state */
  collapse(): ManifoldCoordinate;
}

/**
 * Hamiltonian parameters for orbital evolution.
 */
export interface HamiltonianParams {
  readonly hbar: number;    // Cognitive Planck constant
  readonly mass: number;    // Effective mass
}

// ═══════════════════════════════════════════════════════════════════════════
// NAVIGATION TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Navigation state — position, velocity, and metadata.
 */
export interface NavigationState {
  readonly position: ManifoldCoordinate;
  readonly velocity: TangentVector;
  readonly timestamp: number;
  readonly constitutionalAlignment: number;  // 0-1
  readonly currentChamber: ChamberType | null;
}

/**
 * A geodesic path through the manifold.
 */
export interface Geodesic {
  readonly start: ManifoldCoordinate;
  readonly end: ManifoldCoordinate;
  readonly waypoints: ReadonlyArray<ManifoldCoordinate>;
  readonly length: number;
  readonly constitutionalInfluence: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// METABOLIC TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Metabolic state — energy, sleep pressure, etc.
 */
export interface MetabolicState {
  readonly atp: number;           // Current energy [0, ATP_MAX]
  readonly atpMax: number;        // Maximum energy
  readonly sleepPressure: number; // Circadian pressure [0, 1]
  readonly isAwake: boolean;
  readonly lastSleepTime: number;
  readonly lastFeedTime: number;
}

/**
 * Sleep/wake phase.
 */
export type MetabolicPhase = 'AWAKE' | 'DROWSY' | 'SLEEPING' | 'WAKING';

// ═══════════════════════════════════════════════════════════════════════════
// A2A TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * External agent identifier.
 */
export type ExternalAgentId = `agent:${string}`;

/**
 * A2A message — boundary conditions only.
 */
export interface A2AMessage {
  readonly sourceId: ExternalAgentId;
  readonly timestamp: number;
  readonly boundaryCondition: BoundaryCondition;
  readonly wormReceiptId: WormReceiptId;
  readonly guarantees: {
    readonly noReasoningChain: true;
    readonly noStateInjection: true;
    readonly noInstruction: true;
    readonly boundaryOnly: true;
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// WORM TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * WORM receipt types for constitutional events.
 */
export type WormReceiptType =
  | 'CONSTITUTION_ANCHORED'
  | 'CONSTITUTIONAL_DRIFT'
  | 'CONSTITUTION_VERIFIED'
  | 'PRIVILEGED_ARTICLE_ACCESSED'
  | 'BOX_INPUT_TRANSFORM'
  | 'BOX_OUTPUT_TRANSFORM'
  | 'A2A_BOUNDARY_RECEIVED'
  | 'LORENZ_ORBIT_STABLE'
  | 'SLEEP_ONSET'
  | 'WAKE_TRANSITION'
  | 'ATP_THRESHOLD_CROSSED'
  | 'NAVIGATION_STEP'
  | 'ORBITAL_COLLAPSE';

/**
 * A WORM receipt — immutable record of an event.
 */
export interface WormReceipt {
  readonly id: WormReceiptId;
  readonly type: WormReceiptType;
  readonly timestamp: number;
  readonly constitutionHash: Hash256;
  readonly data: Record<string, unknown>;
}

// ═══════════════════════════════════════════════════════════════════════════
// UNIFIED STATE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Complete state of the BioLLM system.
 */
export interface UnifiedState {
  // Constitutional
  readonly constitutionHash: Hash256;
  readonly constitutionalStatus: 'INTACT' | 'DRIFT_DETECTED' | 'VERIFYING';
  
  // Navigation
  readonly navigation: NavigationState;
  
  // Lorenz
  readonly lorenzPhase: LorenzPhase;
  readonly lorenzState: LorenzState;
  
  // Metabolic
  readonly metabolic: MetabolicState;
  
  // Active orbital (if any)
  readonly orbital: Orbital | null;
  
  // Current Chamber
  readonly activeChamber: ChamberType | null;
  
  // Pending boundary conditions from A2A
  readonly pendingBoundaryConditions: ReadonlyArray<BoundaryCondition>;
}
