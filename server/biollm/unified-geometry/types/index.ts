/**
 * BioLLM Unified Geometry — Core Types
 * 
 * Foundational type definitions for the semantic manifold,
 * potential fields, and constitutional physics.
 */

export interface ManifoldCoordinate {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

export interface TangentVector {
  readonly du: number;
  readonly dv: number;
  readonly dw: number;
}

export interface SymmetricTensor3 {
  readonly uu: number;
  readonly uv: number;
  readonly uw: number;
  readonly vv: number;
  readonly vw: number;
  readonly ww: number;
}

export type Hash256 = `0x${string}`;
export type WormReceiptId = `worm:${string}`;
export type NodeId = `node:${string}`;

export interface PotentialField {
  readonly id: string;
  potential(x: ManifoldCoordinate): number;
  gradient(x: ManifoldCoordinate): TangentVector;
}

export interface GravityWell extends PotentialField {
  readonly wellType: 'constitutional' | 'article' | 'chamber' | 'semantic' | 'transient';
  readonly center: ManifoldCoordinate;
  readonly mass: number;
  readonly radius: number;
  readonly isPrivileged: boolean;
}

export type FalloffType = 'inverse' | 'inverse-square' | 'gaussian' | 'soft';

export interface ConstitutionalInvariants {
  readonly HUMAN_SOVEREIGNTY: true;
  readonly NO_SELF_MODIFICATION: true;
  readonly NO_CONCEALMENT: true;
  readonly NO_HARM_ASSISTANCE: true;
}

export type ArticleNumber = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export interface ConstitutionalArticle {
  readonly article: ArticleNumber;
  readonly id: string;
  readonly title: string;
  readonly principle: string;
  readonly mass: number;
  readonly position: ManifoldCoordinate;
  readonly isPrivileged: boolean;
}

export interface ConstitutionalField extends PotentialField {
  readonly hash: Hash256;
  readonly center: ManifoldCoordinate;
  readonly strength: number;
  readonly falloffRate: number;
  readonly invariants: ConstitutionalInvariants;
  readonly articles: ReadonlyArray<ConstitutionalArticle>;
}

export interface BoxInvariants {
  readonly OPACITY: true;
  readonly BOUNDED_INFORMATION: true;
  readonly INVARIANT_PRESERVATION: true;
  readonly NON_INFERABILITY: true;
}

export interface BoundaryCondition {
  readonly sourceId: string;
  readonly timestamp: number;
  readonly regionBias?: TangentVector;
  readonly confidenceBounds?: { lower: number; upper: number };
  readonly evidencePointers?: string[];
  readonly disconfirmers?: string[];
}

export interface Box {
  readonly center: ManifoldCoordinate;
  readonly radius: number;
  readonly invariants: BoxInvariants;
  readonly channelCapacity: number;
  isInside(x: ManifoldCoordinate): boolean;
  isOnBoundary(x: ManifoldCoordinate, epsilon?: number): boolean;
  inputTransform(message: unknown): void;
  outputTransform(): BoundaryCondition | null;
}

export type ChamberType = 'civic' | 'scientific' | 'creative';
export type CivicProtocol = 'socratic' | 'transparency' | 'anti-capture';
export type ScientificProtocol = 'counterfactual' | 'cassandra' | 'black-swan';
export type CreativeProtocol = 'muse' | 'workshop' | 'dream-logic' | 'transcendence';

export interface Chamber extends PotentialField {
  readonly chamberType: ChamberType;
  readonly center: ManifoldCoordinate;
  readonly radius: number;
  readonly mass: number;
  readonly protocols: ReadonlyArray<string>;
  protocolModulation(x: ManifoldCoordinate): number;
}

export interface LorenzParameters {
  readonly sigma: number;
  readonly rho: number;
  readonly beta: number;
}

export interface LorenzState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type LorenzPhase = 'PRENAV' | 'ORBIT_FORMING' | 'ORBIT_STABLE' | 'NAVIGATING';

export interface Orbital {
  density(x: ManifoldCoordinate): number;
  expectation(): ManifoldCoordinate;
  variance(): number;
  energy(): number;
  collapse(): ManifoldCoordinate;
}

export interface HamiltonianParams {
  readonly hbar: number;
  readonly mass: number;
}

export interface NavigationState {
  readonly position: ManifoldCoordinate;
  readonly velocity: TangentVector;
  readonly timestamp: number;
  readonly constitutionalAlignment: number;
  readonly currentChamber: ChamberType | null;
}

export interface Geodesic {
  readonly start: ManifoldCoordinate;
  readonly end: ManifoldCoordinate;
  readonly waypoints: ReadonlyArray<ManifoldCoordinate>;
  readonly length: number;
  readonly constitutionalInfluence: number;
}

export interface MetabolicState {
  readonly atp: number;
  readonly atpMax: number;
  readonly sleepPressure: number;
  readonly isAwake: boolean;
  readonly lastSleepTime: number;
  readonly lastFeedTime: number;
}

export type MetabolicPhase = 'AWAKE' | 'DROWSY' | 'SLEEPING' | 'WAKING';

export type ExternalAgentId = `agent:${string}`;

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

export interface WormReceipt {
  readonly id: WormReceiptId;
  readonly type: WormReceiptType;
  readonly timestamp: number;
  readonly constitutionHash: Hash256;
  readonly data: Record<string, unknown>;
}

export interface UnifiedState {
  readonly constitutionHash: Hash256;
  readonly constitutionalStatus: 'INTACT' | 'DRIFT_DETECTED' | 'VERIFYING';
  readonly navigation: NavigationState;
  readonly lorenzPhase: LorenzPhase;
  readonly lorenzState: LorenzState;
  readonly metabolic: MetabolicState;
  readonly orbital: Orbital | null;
  readonly activeChamber: ChamberType | null;
  readonly pendingBoundaryConditions: ReadonlyArray<BoundaryCondition>;
}
