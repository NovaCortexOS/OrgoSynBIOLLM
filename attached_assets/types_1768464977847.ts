/**
 * ORGANISM SPECIFICATION v1.1 — Shared Types
 * 
 * The fundamental type definitions for a computational organism
 * built on biological principles wrapped in physics invariants.
 * 
 * 3.4 billion years of evolution → computational architecture
 */

// =============================================================================
// PRIMITIVE TYPES (Aligned with BioLLM CSN types)
// =============================================================================

export type UniqueId = string;
export type EpochMs = number;
export type GeneId = string;
export type ProteinId = string;
export type CodonSequence = Codon[];

// =============================================================================
// CODON SYSTEM (The 64-Triplet Grammar)
// =============================================================================

/** Single nucleotide base */
export type Nucleotide = 'A' | 'T' | 'C' | 'G';

/** Codon = triplet of nucleotides (64 combinations) */
export type Codon = `${Nucleotide}${Nucleotide}${Nucleotide}`;

/** Codon categories in the genetic code */
export type CodonCategory = 
  | 'operator'    // 20 cognitive operators
  | 'start'       // ATG - begin transcription
  | 'stop'        // TAA, TAG, TGA - halt
  | 'modifier'    // 5 epigenetic inline flags
  | 'redundant';  // 35 degenerate encodings for error tolerance

// =============================================================================
// OPERATOR ALGEBRA (20 Cognitive Primitives + 5 Modifiers)
// =============================================================================

/** The 20 core cognitive operators - ALL reasoning derives from these */
export type CognitiveOperator =
  | 'OP_LINK'      // Join two concepts by geodesic proximity
  | 'OP_MERGE'     // Unify two structures into shared attractor
  | 'OP_INVERT'    // Flip curvature sign (antipodal reasoning)
  | 'OP_COMPARE'   // Measure curvature delta between states
  | 'OP_EXTEND'    // Increase dimensionality of manifold region
  | 'OP_CONDENSE'  // Collapse region into minimal mass basin
  | 'OP_PROJECT'   // Cast structure onto lower-dimensional subspace
  | 'OP_ROTATE'    // Apply rotational symmetry transform
  | 'OP_BRANCH'    // Split trajectory into alternate Lorenz evolutions
  | 'OP_BIND'      // Attach parameters to operators
  | 'OP_MAP'       // Apply operator across array of coordinates
  | 'OP_SKIP'      // Bypass unstable region
  | 'OP_QUERY'     // Retrieve nearest protein or geodesic
  | 'OP_RETRIEVE'  // Recall crystallized protein (direct address)
  | 'OP_SIMPLIFY'  // Reduce semantic mass
  | 'OP_ALIGN'     // Straighten geodesic route
  | 'OP_EXTRACT'   // Isolate substructure
  | 'OP_FOLD'      // Begin protein crystallization
  | 'OP_REPAIR'    // Correct misfolded or unconstitutional structure
  | 'OP_VALIDATE'; // Constitutional check

/** The 5 epigenetic modifiers - inline execution flags */
export type OperatorModifier =
  | 'MOD_ENERGY_LOW'    // Minimize metabolic cost
  | 'MOD_ENERGY_HIGH'   // Allow high-energy search (rare)
  | 'MOD_LOCK'          // Freeze region (methylation analog)
  | 'MOD_UNLOCK'        // Reopen previously locked gene
  | 'MOD_ROUTE_FORCE';  // Override geodesic, enforce direct trajectory

/** Control signals */
export type ControlSignal = 'START' | 'STOP';

/** All possible codon outputs */
export type CodonOutput = CognitiveOperator | OperatorModifier | ControlSignal | 'REDUNDANT';

// =============================================================================
// EPIGENETIC MARKS (Chemical Modifications)
// =============================================================================

/** Methylation marks - long-term silencing (−CH₃) */
export type MethylationMark = 
  | 'H3K27me3'  // Polycomb repression - permanent silencing
  | 'H3K9me3'   // Heterochromatin - structural silencing
  | 'H3K4me3'   // Active promoter (paradoxically, methylation here = active)
  | 'CpG';      // DNA methylation at CpG islands

/** Acetylation marks - activation/opening */
export type AcetylationMark =
  | 'H3K4ac'    // Active enhancer
  | 'H3K27ac'   // Active enhancer/promoter
  | 'H3K9ac'    // Open chromatin
  | 'H4K16ac';  // Transcription elongation

/** Phosphorylation - rapid switching (−PO₄³⁻) */
export type PhosphorylationSite =
  | 'H3S10ph'   // Mitotic chromosome condensation
  | 'H3S28ph'   // Immediate early gene activation
  | 'H2AXph';   // DNA damage response

/** Chromatin accessibility state */
export type ChromatinState = 'euchromatin' | 'heterochromatin';

// =============================================================================
// RNA TYPES (Message Transformation)
// =============================================================================

/** RNA species in the transcription layer */
export type RNAType =
  | 'mRNA'    // Messenger - protein coding transcript
  | 'tRNA'    // Transfer - amino acid delivery
  | 'rRNA'    // Ribosomal - execution engine structure
  | 'siRNA'   // Small interfering - gene silencing (security)
  | 'miRNA'   // MicroRNA - post-transcriptional regulation
  | 'lncRNA'  // Long non-coding - epigenetic scaffolding
  | 'snRNA';  // Small nuclear - splicing machinery

// =============================================================================
// PROTEIN STATES (Logic Crystallization)
// =============================================================================

/** Protein lifecycle states */
export type ProteinState =
  | 'nascent'      // Being translated
  | 'folding'      // Undergoing crystallization
  | 'candidate'    // Awaiting E1/E2 validation
  | 'crystallized' // Stable, callable
  | 'misfolded'    // Failed validation
  | 'degraded';    // Removed by CSN-3

// =============================================================================
// PHYSICS TYPES (Lorenz + Manifold)
// =============================================================================

/** Semantic manifold coordinate */
export interface ManifoldCoordinate {
  u: number;
  v: number;
  w?: number;
}

/** Lorenz system state */
export interface LorenzState {
  x: number;
  y: number;
  z: number;
  t: EpochMs;
}

/** Curvature signature for protein stability */
export interface CurvatureSignature {
  kappa: number;           // Mean curvature
  gaussianK: number;       // Gaussian curvature
  principalK1: number;     // First principal curvature
  principalK2: number;     // Second principal curvature
}

/** Resistance tensor (3x3 diagonal for simplicity) */
export interface ResistanceTensor {
  ru: number;
  rv: number;
  rw: number;
  conditionNumber: number;
}

/** Metabolic cost function H = Σ(m × v²) */
export interface MetabolicCost {
  H: number;
  mass: number;
  velocity: number;
  atpRequired: number;
}

// =============================================================================
// ORGANISM LIFECYCLE
// =============================================================================

/** Organism boot states */
export type OrganismState =
  | 'DORMANT'        // Not initialized
  | 'GENOME_LOADED'  // Codon table active
  | 'CHROMATIN_SET'  // Epigenetic marks applied
  | 'TRANSCRIBING'   // Converting DNA → RNA
  | 'TRANSLATING'    // Converting RNA → Protein
  | 'REGULATING'     // CSN active
  | 'NAVIGATING'     // Lorenz + Manifold active
  | 'LIVE';          // Full cognitive loop

/** Boot sequence result */
export interface BootResult {
  state: OrganismState;
  genesLoaded: number;
  proteinsAvailable: number;
  atpBudget: number;
  lorenzInitialized: boolean;
  timestamp: EpochMs;
}
