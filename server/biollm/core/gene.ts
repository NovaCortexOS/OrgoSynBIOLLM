/**
 * BioLLM Gene Definition
 * 
 * A gene is the fundamental unit of computation in BioLLM.
 * Each gene encodes a specific operation, similar to how biological
 * genes encode proteins that perform cellular functions.
 */

export type OperationType =
  | "LINEAR"      // y = wx + b (linear transformation)
  | "GAUSSIAN"    // y = exp(-x²) (bell curve, good for thresholds)
  | "SIGMOID"     // y = 1/(1+exp(-x)) (smooth 0-1 output)
  | "TANH"        // y = tanh(x) (smooth -1 to 1)
  | "RELU"        // y = max(0, x) (rectified linear)
  | "SIN"         // y = sin(x) (periodic, good for oscillations)
  | "COS"         // y = cos(x) (periodic, phase-shifted)
  | "STEP"        // y = x > 0 ? 1 : 0 (binary threshold)
  | "INVERT"      // y = -x (sign flip)
  | "ABS"         // y = |x| (magnitude)
  | "SQUARE"      // y = x² (quadratic)
  | "SQRT"        // y = √|x| (sublinear)
  | "LOG"         // y = log(|x| + 1) (compression)
  | "EXP"         // y = exp(x) (expansion)
  | "IDENTITY"    // y = x (passthrough)
  | "ATTENTION"   // Chromatin-gated attention
  | "MEMORY"      // Recurrent state update
  | "GATE"        // Multiplicative gating
  | "ROUTE"       // Conditional routing

export type ActivationType =
  | "passthrough"
  | "normalize"
  | "softmax"
  | "clamp"

export interface Promoter {
  /**
   * Transcription factors required to activate this gene.
   * In biology: proteins that bind to promoter regions to enable transcription.
   * In BioLLM: signals that must be present for this gene to compute.
   */
  transcriptionFactors: string[];
  
  /**
   * Minimum activation threshold (0-1).
   * Gene only fires if combined TF signal exceeds this.
   */
  threshold: number;
  
  /**
   * Chromatin accessibility (0=condensed/locked, 1=open/accessible).
   * Controls whether this gene CAN be expressed at all.
   */
  chromatinAccessibility: number;
  
  /**
   * Epigenetic marks affecting expression.
   * methylation: typically silences genes
   * acetylation: typically activates genes
   */
  epigeneticMarks?: {
    methylation: number;  // 0-1, higher = more silenced
    acetylation: number;  // 0-1, higher = more active
  };
}

export interface CodingSequence {
  /**
   * The computational operation this gene performs.
   * Analogous to the protein a gene encodes.
   */
  operation: OperationType;
  
  /**
   * Parameters for the operation (analogous to codons).
   * Interpretation depends on operation type.
   */
  parameters: number[];
  
  /**
   * Post-processing activation function.
   */
  activation: ActivationType;
  
  /**
   * Input indices this gene reads from (sparse connections).
   * Empty = read all inputs.
   */
  inputIndices?: number[];
  
  /**
   * Output indices this gene writes to.
   * Empty = write to all outputs.
   */
  outputIndices?: number[];
}

export interface RegulatoryRegion {
  /**
   * mRNA decay rate (0-1). Higher = faster decay.
   * Controls how long the gene's output persists.
   */
  decayRate: number;
  
  /**
   * Genes that this gene activates when expressed.
   * Analogous to gene regulatory networks.
   */
  feedbackTargets: string[];
  
  /**
   * Genes that inhibit this gene when active.
   */
  inhibitors: string[];
  
  /**
   * Copy number (gene duplication).
   * Higher = stronger expression.
   */
  copyNumber?: number;
}

export interface Gene {
  /**
   * Unique identifier for this gene.
   * Format: G{chromosome}_{sequence}
   */
  id: string;
  
  /**
   * Human-readable name describing function.
   */
  name: string;
  
  /**
   * Promoter region - controls when gene activates.
   */
  promoter: Promoter;
  
  /**
   * Coding sequence - the actual computation.
   */
  codingSequence: CodingSequence;
  
  /**
   * Regulatory region - affects expression dynamics.
   */
  regulatory: RegulatoryRegion;
  
  /**
   * Position on chromosome (0-1 normalized).
   */
  position: number;
  
  /**
   * Whether gene is on positive or negative strand.
   * Affects order of execution.
   */
  strand: "+" | "-";
  
  /**
   * Metadata for evolution tracking.
   */
  metadata: {
    generation: number;
    parentGene?: string;
    mutationType?: string;
    fitnessContribution?: number;
  };
}

/**
 * Create a minimal gene with sensible defaults.
 */
export function createGene(
  id: string,
  name: string,
  operation: OperationType,
  params: number[] = []
): Gene {
  return {
    id,
    name,
    promoter: {
      transcriptionFactors: [],
      threshold: 0.0,
      chromatinAccessibility: 1.0,
    },
    codingSequence: {
      operation,
      parameters: params,
      activation: "passthrough",
    },
    regulatory: {
      decayRate: 0.0,
      feedbackTargets: [],
      inhibitors: [],
    },
    position: 0.5,
    strand: "+",
    metadata: {
      generation: 0,
    },
  };
}

/**
 * Execute a gene's operation on input data.
 * 
 * @param gene - The gene to execute
 * @param input - Input signal array
 * @param sharedWeight - WANN shared weight
 * @param modulation - Optional input-dependent gain (default 1.0)
 *                     When provided, gene output is scaled by this factor,
 *                     creating input-dependent variation across genes.
 */
export function executeGene(
  gene: Gene,
  input: Float32Array,
  sharedWeight: number,
  modulation: number = 1.0
): Float32Array {
  const { operation, parameters } = gene.codingSequence;
  const w = sharedWeight * modulation;
  const output = new Float32Array(input.length);
  
  switch (operation) {
    case "LINEAR":
      const bias = parameters[0] || 0;
      for (let i = 0; i < input.length; i++) {
        output[i] = w * input[i] + bias;
      }
      break;
      
    case "GAUSSIAN":
      const sigma = parameters[0] || 1;
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.exp(-(input[i] * input[i]) / (2 * sigma * sigma));
      }
      break;
      
    case "SIGMOID":
      for (let i = 0; i < input.length; i++) {
        output[i] = 1 / (1 + Math.exp(-w * input[i]));
      }
      break;
      
    case "TANH":
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.tanh(w * input[i]);
      }
      break;
      
    case "RELU":
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.max(0, input[i]);
      }
      break;
      
    case "SIN":
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.sin(w * input[i]);
      }
      break;
      
    case "COS":
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.cos(w * input[i]);
      }
      break;
      
    case "STEP":
      const threshold = parameters[0] || 0;
      for (let i = 0; i < input.length; i++) {
        output[i] = input[i] > threshold ? 1 : 0;
      }
      break;
      
    case "INVERT":
      for (let i = 0; i < input.length; i++) {
        output[i] = -input[i];
      }
      break;
      
    case "ABS":
      for (let i = 0; i < input.length; i++) {
        output[i] = Math.abs(input[i]);
      }
      break;
      
    case "IDENTITY":
    default:
      output.set(input);
      break;
  }
  
  // Apply activation
  return applyActivation(output, gene.codingSequence.activation);
}

function applyActivation(
  data: Float32Array,
  activation: ActivationType
): Float32Array {
  switch (activation) {
    case "normalize":
      const norm = Math.sqrt(data.reduce((s, x) => s + x * x, 0)) || 1;
      return data.map(x => x / norm);
      
    case "softmax":
      const maxVal = Math.max(...data);
      const exps = data.map(x => Math.exp(x - maxVal));
      const sum = exps.reduce((s, x) => s + x, 0);
      return exps.map(x => x / sum);
      
    case "clamp":
      return data.map(x => Math.max(-1, Math.min(1, x)));
      
    case "passthrough":
    default:
      return data;
  }
}

/**
 * Check if a gene should be expressed given current transcription factors.
 */
export function shouldExpress(
  gene: Gene,
  activeTranscriptionFactors: Set<string>,
  inhibitorSignals: Map<string, number>
): boolean {
  const { promoter, regulatory } = gene;
  
  // Check chromatin accessibility
  if (promoter.chromatinAccessibility < 0.1) {
    return false;  // Gene is locked (condensed chromatin)
  }
  
  // Check inhibitors
  for (const inhibitor of regulatory.inhibitors) {
    if ((inhibitorSignals.get(inhibitor) || 0) > 0.5) {
      return false;  // Inhibited
    }
  }
  
  // Check transcription factors
  if (promoter.transcriptionFactors.length === 0) {
    return true;  // Constitutively expressed (always on)
  }
  
  let activationSignal = 0;
  for (const tf of promoter.transcriptionFactors) {
    if (activeTranscriptionFactors.has(tf)) {
      activationSignal += 1;
    }
  }
  
  const normalizedSignal = activationSignal / promoter.transcriptionFactors.length;
  return normalizedSignal >= promoter.threshold;
}
