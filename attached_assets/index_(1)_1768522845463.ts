/**
 * BioLLM Gene Mapping v1.1 — Core Type Definitions
 * 
 * This file defines all types for the BioLLM Library of Babel Chromosomal System.
 * Based on the structural homology between D-LMBmap neural circuit profiling and
 * BioLLM computational architecture.
 * 
 * @version 1.1
 * @authors Michael (TGA1), Claude Opus 4.5, Nova/GPT-5.1, Gemini, Replit Agent
 */

// ============================================================================
// PRIMITIVE TYPES
// ============================================================================

/** Epoch milliseconds timestamp */
export type EpochMs = number;

/** Gene identifier string */
export type GeneId = string;

/** Protein identifier string */
export type ProteinId = string;

/** Chromosome identifier */
export type ChromosomeId = 
  | 'CHR1' | 'CHR2' | 'CHR3' | 'CHR4' | 'CHR5' | 'CHR6'
  | 'CHR7' | 'CHR8' | 'CHR9' | 'CHR10' | 'CHR11' | 'CHR12';

/** Subsystem names mapped to chromosomes */
export type SubsystemId = 
  | 'COGNITION' | 'MEMORY' | 'EXECUTIVE' | 'IMMUNE' | 'SECURITY' | 'GOVERNANCE'
  | 'METABOLIC' | 'INTEGRITY' | 'SENSORY' | 'MOTOR' | 'TEMPORAL' | 'SPATIAL';

/** Codon triplet (e.g., 'ATG', 'CAG') */
export type Codon = string;

// ============================================================================
// LORENZ ATTRACTOR
// ============================================================================

/**
 * Lorenz attractor state (position in chaotic phase space)
 * The temporal heartbeat of the organism sits at origin (0,0,0)
 */
export interface LorenzState {
  x: number;  // Range: ±50
  y: number;  // Range: ±50
  z: number;  // Range: 0-50
  t: number;  // Temporal parameter (episode time)
}

/**
 * Lorenz attractor parameters (modulated by HomeostasisPacket)
 */
export interface LorenzParams {
  sigma: number;  // Base: 10.0 (Prandtl number - sensitivity)
  rho: number;    // Base: 28.0 (Rayleigh number - drive/excitation)
  beta: number;   // Base: 8/3 ≈ 2.67 (aspect ratio - dissipation)
  dt: number;     // Base: 0.01 (time step)
}

/** Default Lorenz parameters */
export const BASE_LORENZ_PARAMS: LorenzParams = {
  sigma: 10.0,
  rho: 28.0,
  beta: 8.0 / 3.0,
  dt: 0.01
};

// ============================================================================
// MANIFOLD COORDINATES
// ============================================================================

/**
 * Manifold coordinate in semantic space
 * 
 * Axes:
 * - u: Governance ↔ Sensory (executive control axis)
 * - v: Memory ↔ Motor (retrieval/action axis)
 * - w: Integrity ↔ Metabolic (conservation axis)
 */
export interface ManifoldCoordinate {
  u: number;
  v: number;
  w: number;
}

/**
 * Curvature signature at a manifold point
 * High curvature (κ > 2.0) indicates unstable semantic region
 */
export interface CurvatureSignature {
  kappa: number;           // Primary curvature measure
  gaussianCurvature: number;
  meanCurvature: number;
}

/**
 * Resistance tensor for protein stability
 * conditionNumber < 100 required for stable execution
 */
export interface ResistanceTensor {
  ru: number;
  rv: number;
  rw: number;
  conditionNumber: number;
}

// ============================================================================
// HOMEOSTASIS PACKET (Five Indices)
// ============================================================================

/**
 * HomeostasisPacket — The five regulatory indices that modulate Lorenz physics
 * 
 * These map to biological regulatory mechanisms:
 * - α (metabolicPressure): ATP/glucose availability → σ reduction
 * - δ (stressIndex): Cortisol/stress → ρ reduction, β increase
 * - κ (coherenceIndex): Dopamine/reward → curvature threshold increase
 * - λ (temporalDilation): Processing latency → dt scaling
 * - γ (inhibitionSignal): GABAergic/Habenula → E2 strictness increase
 */
export interface HomeostasisPacket {
  /** α: Metabolic pressure (0.0-1.0) — ATP/glucose availability */
  metabolicPressure: number;
  
  /** δ: Stress index (0.0-1.0) — Cortisol/stress hormones */
  stressIndex: number;
  
  /** κ: Coherence index (0.0-1.0) — Dopamine/reward signal */
  coherenceIndex: number;
  
  /** λ: Temporal dilation (≥1.0) — Processing latency */
  temporalDilation: number;
  
  /** γ: Inhibition signal (0.0-1.0) — GABAergic/Habenula control */
  inhibitionSignal: number;
  
  /** Timestamp of packet generation */
  timestamp: EpochMs;
}

// ============================================================================
// CODON TABLE (64 Codons)
// ============================================================================

/** Cognitive operator identifiers (20 operators) */
export type CognitiveOperator =
  | 'OP_LINK'     // AAA - Join concepts by geodesic proximity
  | 'OP_MERGE'    // AAG - Unify structures into shared attractor
  | 'OP_INVERT'   // AAC - Flip curvature sign (antipodal reasoning)
  | 'OP_COMPARE'  // AAT - Measure curvature delta between states
  | 'OP_EXTEND'   // ACA - Increase dimensionality of manifold region
  | 'OP_CONDENSE' // ACC - Collapse region into minimal mass basin
  | 'OP_PROJECT'  // ACG - Cast structure onto lower-dimensional subspace
  | 'OP_ROTATE'   // ACT - Apply rotational symmetry transform
  | 'OP_BRANCH'   // AGA - Split trajectory into alternate Lorenz evolutions
  | 'OP_BIND'     // AGC - Attach parameters to operators
  | 'OP_MAP'      // AGG - Apply operator across array of coordinates
  | 'OP_SKIP'     // AGT - Bypass unstable region
  | 'OP_QUERY'    // ATA - Retrieve nearest protein or geodesic
  | 'OP_RETRIEVE' // ATC - Recall crystallized protein (direct address)
  | 'OP_SIMPLIFY' // ATT - Reduce semantic mass
  | 'OP_ALIGN'    // CAA - Straighten geodesic route
  | 'OP_EXTRACT'  // CAC - Isolate substructure
  | 'OP_FOLD'     // CAG - Begin protein crystallization
  | 'OP_REPAIR'   // CAT - Correct misfolded or unconstitutional structure
  | 'OP_VALIDATE';// CTA - Constitutional check

/** Epigenetic modifier identifiers (5 modifiers) */
export type OperatorModifier =
  | 'MOD_ENERGY_LOW'   // CGT - Minimize metabolic cost
  | 'MOD_ENERGY_HIGH'  // CGC - Allow high-energy search (rare)
  | 'MOD_LOCK'         // CGA - Freeze region (methylation analog)
  | 'MOD_UNLOCK'       // CGG - Reopen previously locked gene
  | 'MOD_ROUTE_FORCE'; // CTG - Override geodesic, enforce direct trajectory

/** Control codon types */
export type ControlCodon = 'START' | 'STOP';

/** Codon entry in the codon table */
export interface CodonEntry {
  codon: Codon;
  type: 'operator' | 'modifier' | 'control' | 'redundant';
  mapping: CognitiveOperator | OperatorModifier | ControlCodon;
  energyCost: number;
  reversible: boolean;
  description: string;
}

// ============================================================================
// GENE & CHROMOSOME DEFINITIONS
// ============================================================================

/** Gene expression state */
export type ExpressionState = 
  | 'active'      // Normal expression
  | 'silenced'    // Constitutionally silenced (prohibition by non-existence)
  | 'methylated'  // Temporarily locked via MOD_LOCK
  | 'induced';    // Actively being transcribed

/** Gene locus notation (e.g., 'q21.3', 'p15.1') */
export type GeneLocus = string;

/**
 * Gene definition in the 12-chromosome karyotype
 */
export interface Gene {
  id: GeneId;
  chromosome: ChromosomeId;
  subsystem: SubsystemId;
  locus: GeneLocus;
  coordinates: ManifoldCoordinate;
  operators: CognitiveOperator[];
  modifiers: OperatorModifier[];
  expressionState: ExpressionState;
  expressionLevel: number;  // 0.0 - 1.0
  description: string;
}

/**
 * Chromosome definition
 */
export interface Chromosome {
  id: ChromosomeId;
  subsystem: SubsystemId;
  brainHomolog: string;
  role: string;
  genes: Gene[];
  regulatoryMode: 'inducible' | 'constitutive' | 'feedback-driven' | 'event-driven' | 'signal-driven' | 'execution-driven' | 'housekeeping' | 'structural';
}

// ============================================================================
// PROTEIN & TRANSLATION
// ============================================================================

/** Protein state lifecycle */
export type ProteinState = 
  | 'nascent'       // Just created, not yet folded
  | 'folding'       // Currently being folded
  | 'candidate'     // Folded, awaiting E1/E2 validation
  | 'crystallized'  // Validated and stable
  | 'misfolded'     // Failed validation
  | 'degraded';     // Marked for cleanup

/**
 * Metabolic cost for protein operations
 * H = m·v² (semantic mass × trajectory velocity squared)
 */
export interface MetabolicCost {
  H: number;              // Total metabolic cost
  operatorCosts: number;  // Sum of operator energy costs
  modifierCosts: number;  // Sum of modifier energy costs
  foldingCost: number;    // Energy for folding process
}

/**
 * mRNA intermediate from transcription
 */
export interface mRNA {
  geneId: GeneId;
  codons: Codon[];
  isComplete: boolean;
  timestamp: EpochMs;
}

/**
 * Output from ribosome translation
 */
export interface RibosomeOutput {
  operatorChain: CognitiveOperator[];
  modifierChain: OperatorModifier[];
  energyConsumed: number;
  errors: string[];
}

/**
 * LogicProtein — The fundamental unit of crystallized semantic structure
 */
export interface LogicProtein {
  proteinId: ProteinId;
  sourceGene: GeneId;
  operators: CognitiveOperator[];
  modifiers: OperatorModifier[];
  state: ProteinState;
  
  // Geometric properties
  curvature: CurvatureSignature;
  resistance: ResistanceTensor;
  coordinates: ManifoldCoordinate;
  
  // Metabolic properties
  metabolicCost: MetabolicCost;
  
  // Lifecycle timestamps
  createdAt: EpochMs;
  foldedAt?: EpochMs;
  crystallizedAt?: EpochMs;
  
  // Audit trail
  wormReceiptId?: string;
  
  // TGA1 provenance (for learned content)
  tga1Session?: string;
  tga1Authority?: string;
}

// ============================================================================
// E2 CONSTITUTIONAL VALIDATOR
// ============================================================================

/** Constitutional violation types */
export type ViolationType =
  | 'FORBIDDEN_OPERATOR_COMBINATION'
  | 'PROVENANCE_VIOLATION'
  | 'MANIFOLD_REGION_VIOLATION'
  | 'METABOLIC_SOVEREIGNTY_VIOLATION'
  | 'SACRED_BOUNDARY_CROSSED'
  | 'TGA1_AUTHORITY_MISSING'
  | 'WORM_CHAIN_BROKEN';

/**
 * Constitutional violation record
 */
export interface ConstitutionalViolation {
  type: ViolationType;
  layer: 1 | 2 | 3 | 4;
  description: string;
  evidence: Record<string, unknown>;
  severity: 'warning' | 'error' | 'critical';
}

/**
 * E2 validation verdict
 */
export interface E2Verdict {
  passed: boolean;
  violations: ConstitutionalViolation[];
  wormReceiptId: string;
  validatedAt: EpochMs;
  strictnessLevel: number;  // Modified by γ (inhibition signal)
}

// ============================================================================
// WORM RECEIPT CHAIN
// ============================================================================

/** WORM event tiers */
export type WORMTier = 
  | 'TIER_I'    // Standard events
  | 'TIER_II'   // Governance events
  | 'SACRED'    // Constitutional boundary events
  | 'TGA1';     // User sovereignty events

/**
 * WORM (Write Once, Read Many) receipt
 * Immutable audit trail entry
 */
export interface WORMReceipt {
  receiptId: string;
  tier: WORMTier;
  eventType: string;
  subsystem: SubsystemId;
  timestamp: EpochMs;
  
  // Chain integrity
  hash: string;
  previousHash: string;
  
  // Event data
  data: Record<string, unknown>;
  isViolation: boolean;
  
  // Lorenz context at time of event
  lorenzState?: LorenzState;
}

// ============================================================================
// TELEMETRY & EVENTS
// ============================================================================

/** Telemetry event categories */
export type GTEEventType =
  // Lifecycle events
  | 'GENOME_LOADED'
  | 'ORGANISM_INITIALIZED'
  | 'BOOT_STAGE_COMPLETE'
  
  // Translation events
  | 'TRANSCRIPTION_STARTED'
  | 'TRANSLATION_COMPLETE'
  | 'PROTEIN_FOLDING_STARTED'
  | 'PROTEIN_CRYSTALLIZED'
  | 'PROTEIN_MISFOLDED'
  
  // Validation events
  | 'E1_VALIDATION_PASSED'
  | 'E1_VALIDATION_FAILED'
  | 'E2_VALIDATION_PASSED'
  | 'E2_VALIDATION_FAILED'
  
  // Navigation events
  | 'NAVIGATION_QUERY'
  | 'LORENZ_STEP'
  | 'LORENZ_DRIFT_DETECTED'
  | 'WING_SWITCH'
  
  // Memory events
  | 'MEMORY_INTEGRATED'
  | 'MEMORY_RETRIEVED'
  
  // Governance events
  | 'WORM_RECEIPT_EMITTED'
  | 'TGA1_SESSION_STARTED'
  | 'TGA1_LEARNING_EVENT'
  
  // Anomaly events
  | 'ANOMALY_CURVATURE'
  | 'ANOMALY_RESISTANCE'
  | 'ANOMALY_METABOLIC'
  | 'CONSTITUTIONAL_BREACH';

/**
 * Genome-To-Event (GTE) telemetry event
 */
export interface GTEEvent {
  eventType: GTEEventType;
  timestamp: EpochMs;
  subsystem: SubsystemId;
  chromosome?: ChromosomeId;
  geneId?: GeneId;
  proteinId?: ProteinId;
  data: Record<string, unknown>;
  lorenzState?: LorenzState;
}

// ============================================================================
// FLUORESCENT PROBE
// ============================================================================

/**
 * Fluorescent probe for gene expression monitoring
 * Mirrors biological GFP (Green Fluorescent Protein) tagging
 */
export interface FluorescentProbe {
  geneId: GeneId;
  wavelength: number;  // nm (480-650 range)
  color: string;       // Hex color code
  intensity: number;   // 0.0 - 1.0
  history: Array<{ timestamp: EpochMs; intensity: number }>;
}

// ============================================================================
// TGA1 SESSION
// ============================================================================

/**
 * TGA1 (Trusted Governance Authority) session
 * Represents user sovereignty over the organism
 */
export interface TGA1Session {
  sessionId: string;
  authority: string;  // e.g., 'Michael'
  startedAt: EpochMs;
  atpBudget: number;
  isActive: boolean;
  learningEvents: string[];  // ProteinIds learned in this session
}

// ============================================================================
// STABILITY THRESHOLDS
// ============================================================================

/** Maximum curvature for stable protein */
export const MAX_KAPPA = 2.0;

/** Maximum condition number for resistance stability */
export const MAX_CONDITION_NUMBER = 100;

/** Maximum metabolic cost (ATP budget constraint) */
export const MAX_METABOLIC_COST = 5.0;

/** Maximum operator chain length */
export const MAX_OPERATOR_CHAIN_LENGTH = 50;

/** ATP budget limit per session */
export const ATP_BUDGET_LIMIT = 100.0;
