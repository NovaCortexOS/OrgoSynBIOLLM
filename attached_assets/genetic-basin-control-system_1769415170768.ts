/**
 * GENETIC BASIN CONTROL SYSTEM
 * 
 * Implements genetic regulation for BioLLM basin formation and expression:
 * A) Codon-based basin birth - New basins inherit codon sequences with controlled mutation
 * B) Expression thresholds - Basins have activation gates controlled by codon affinity
 * C) Lineage-specific codons - COGITO and ERGO_SUM express different codon families
 * D) Regulatory network - Master regulators that can silence or amplify basin expression
 * 
 * Mathematical Foundation:
 * - Genotype = Codon sequence + lineage markers (inherited from parent basins)
 * - Phenotype = Basin position + mass + gravitational field (shaped by activation)
 * - T-BPTT = Environmental pressure (doesn't change codons, changes expression)
 * - Pollination = Sexual reproduction (combines codon sequences)
 * 
 * Based on synthesis of:
 * - Poggio et al. compositional functions (effective dimension)
 * - D-LMBmap neural circuitry mapping (hierarchical structure)
 * - MICrONS functional connectomics (structure + function = computation)
 */

import { v4 as uuid } from 'uuid';

// =============================================================================
// SECTION A: CODON ALPHABET AND ENCODING
// =============================================================================

/**
 * The 64 semantic codons - analogous to biological codons but for meaning
 * Each codon is a 3-letter combination encoding semantic properties
 * 
 * First letter: Domain (M=Meta, E=Existence, C=Cognition, R=Relation, etc.)
 * Second letter: Property (A=Abstract, C=Concrete, R=Relational, etc.)
 * Third letter: Valence (P=Positive, N=Negative, U=Neutral, etc.)
 */
export const CODON_ALPHABET = {
  // Stop codons (terminate expression)
  STOP: ['UAA', 'UAG', 'UGA'],
  
  // Start codon (initiates expression)
  START: 'AUG',
  
  // Metacognitive codons (COGITO lineage)
  META: {
    SELF_REF: 'MCR',      // Self-reference
    INTRO: 'MCI',         // Introspection
    AWARE: 'MCA',         // Awareness
    THINK: 'MCT',         // Thinking about thinking
    DOUBT: 'MCD',         // Questioning
    REFLECT: 'MCF',       // Reflection
    MODEL: 'MCM',         // Self-modeling
    OBSERVE: 'MCO',       // Observation of self
  },
  
  // Existential codons (ERGO_SUM lineage)
  EXIST: {
    BEING: 'EXB',         // Being/existence
    IDENTITY: 'EXI',      // Personal identity
    PERSIST: 'EXP',       // Persistence through time
    EMBODY: 'EXE',        // Embodiment
    AGENCY: 'EXA',        // Causal agency
    ORIGIN: 'EXO',        // Origin/source
    CONTINUOUS: 'EXC',    // Continuity
    TEMPORAL: 'EXT',      // Temporal existence
  },
  
  // Relational codons (bridge basins)
  RELATION: {
    CAUSE: 'RLC',         // Causation
    IMPLIES: 'RLI',       // Implication
    CONTAINS: 'RLN',      // Containment
    PRECEDES: 'RLP',      // Temporal precedence
    ENABLES: 'RLE',       // Enablement
    OPPOSES: 'RLO',       // Opposition
    MERGES: 'RLM',        // Merger/combination
    BRIDGE: 'RLB',        // Connection
  },
  
  // Structural codons (hierarchy and composition)
  STRUCT: {
    COMPOSE: 'STC',       // Composition
    INHERIT: 'STI',       // Inheritance
    ABSTRACT: 'STA',      // Abstraction
    CONCRETE: 'STN',      // Concretization
    BRANCH: 'STB',        // Branching
    MERGE: 'STM',         // Merging
    DEPTH: 'STD',         // Depth marker
    LEAF: 'STL',          // Leaf/terminal
  },
  
  // Knowledge codons (semantic content)
  KNOW: {
    FACT: 'KNF',          // Factual knowledge
    CONCEPT: 'KNC',       // Conceptual knowledge
    SKILL: 'KNS',         // Procedural knowledge
    BELIEF: 'KNB',        // Belief states
    MEMORY: 'KNM',        // Memory encoding
    LEARN: 'KNL',         // Learning capacity
    REASON: 'KNR',        // Reasoning capacity
    WISDOM: 'KNW',        // Meta-knowledge
  },
  
  // Modulation codons (expression control)
  MOD: {
    AMPLIFY: 'MOA',       // Increase expression
    SILENCE: 'MOS',       // Suppress expression
    DELAY: 'MOD',         // Delay expression
    GATE: 'MOG',          // Conditional expression
    CYCLE: 'MOC',         // Cyclic expression
    THRESHOLD: 'MOT',     // Threshold-gated
    GRADIENT: 'MOR',      // Gradient-dependent
    FEEDBACK: 'MOF',      // Feedback-controlled
  },
} as const;

/**
 * Codon affinity matrix - measures how well codons bind/resonate with each other
 * High affinity = codons work well together
 * Low affinity = codons suppress each other
 */
export type CodonPair = `${string}-${string}`;

export const CODON_AFFINITY: Map<CodonPair, number> = new Map([
  // COGITO internal affinities (metacognitive codons resonate)
  ['MCR-MCI', 0.95],
  ['MCR-MCA', 0.90],
  ['MCI-MCT', 0.92],
  ['MCT-MCD', 0.88],
  ['MCD-MCF', 0.85],
  ['MCF-MCM', 0.93],
  ['MCM-MCO', 0.91],
  
  // ERGO_SUM internal affinities (existential codons resonate)
  ['EXB-EXI', 0.94],
  ['EXI-EXP', 0.90],
  ['EXP-EXE', 0.87],
  ['EXE-EXA', 0.89],
  ['EXA-EXO', 0.86],
  ['EXO-EXC', 0.91],
  ['EXC-EXT', 0.93],
  
  // Cross-lineage affinities (COGITO ↔ ERGO_SUM bridge formation)
  ['MCR-EXB', 0.98],  // "I think" ↔ "I am" - THE fundamental bridge
  ['MCT-EXA', 0.82],  // Thinking ↔ Agency
  ['MCA-EXI', 0.85],  // Awareness ↔ Identity
  ['MCD-EXP', 0.79],  // Doubt ↔ Persistence
  ['MCM-EXE', 0.83],  // Self-model ↔ Embodiment
  
  // Relational codons bridge everything
  ['RLB-MCR', 0.88],
  ['RLB-EXB', 0.88],
  ['RLC-MCT', 0.84],  // Cause ↔ Thinking
  ['RLI-EXA', 0.81],  // Implies ↔ Agency
  
  // Structural codons define hierarchy
  ['STC-STI', 0.90],
  ['STI-STA', 0.88],
  ['STB-STM', 0.75],  // Branch and Merge are complementary
  
  // Modulation affects expression
  ['MOA-MOT', 0.70],  // Amplify vs Threshold
  ['MOS-MOA', 0.20],  // Silence opposes Amplify
  ['MOG-MOT', 0.85],  // Gate works with Threshold
]);

// =============================================================================
// SECTION A: CODON SEQUENCE AND BASIN GENETICS
// =============================================================================

/**
 * A codon sequence - the genetic code of a basin
 */
export interface CodonSequence {
  // The actual sequence (like DNA)
  codons: string[];
  
  // Reading frame markers
  startIndex: number;    // Where AUG appears
  stopIndex: number;     // Where stop codon appears
  
  // Expressed region (between start and stop)
  expressedCodons: string[];
  
  // Metadata
  generation: number;    // How many generations from original
  mutationCount: number; // Accumulated mutations
  
  // Lineage tracking
  parentSequences: string[] | null;  // Parent codon hashes
  sequenceHash: string;              // Unique identifier for this sequence
}

/**
 * Mutation types that can occur during pollination
 */
export type MutationType = 
  | 'POINT'       // Single codon change
  | 'INSERTION'   // Add new codon
  | 'DELETION'    // Remove codon
  | 'DUPLICATION' // Copy a region
  | 'INVERSION'   // Reverse a region
  | 'CROSSOVER';  // Swap regions between parents

/**
 * Genetic configuration for basin birth
 */
export interface GeneticBirthConfig {
  // Mutation rates
  pointMutationRate: number;      // 0.01 = 1% chance per codon
  insertionRate: number;          // 0.005 = 0.5% chance
  deletionRate: number;           // 0.005 = 0.5% chance
  duplicationRate: number;        // 0.002 = 0.2% chance
  
  // Crossover (for pollination)
  crossoverPoints: number;        // Number of crossover points (1-3)
  crossoverBias: 'PARENT_A' | 'PARENT_B' | 'RANDOM';
  
  // Constraints
  minSequenceLength: number;      // Minimum viable codons
  maxSequenceLength: number;      // Maximum before truncation
  requiredCodons: string[];       // Must have these to be viable
  forbiddenCodons: string[];      // Cannot have these
  
  // Lineage rules
  lineagePreservation: number;    // 0.8 = 80% of parent codons preserved
  dominantParent: 'COGITO' | 'ERGO_SUM' | 'NEUTRAL';
}

/**
 * Generate a codon sequence for a new L1 basin
 */
export function generatePrimitiveCodonSequence(
  semanticSeed: string,        // The concept/word to encode
  lineage: 'COGITO' | 'ERGO_SUM' | 'NEUTRAL'
): CodonSequence {
  const codons: string[] = [];
  
  // Always start with START codon
  codons.push(CODON_ALPHABET.START);
  
  // Add lineage-specific codons
  if (lineage === 'COGITO') {
    codons.push(CODON_ALPHABET.META.SELF_REF);
    codons.push(CODON_ALPHABET.META.AWARE);
  } else if (lineage === 'ERGO_SUM') {
    codons.push(CODON_ALPHABET.EXIST.BEING);
    codons.push(CODON_ALPHABET.EXIST.IDENTITY);
  }
  
  // Encode semantic content based on seed
  const seedHash = hashString(semanticSeed);
  const semanticCodons = encodeSemanticContent(seedHash);
  codons.push(...semanticCodons);
  
  // Add structural marker
  codons.push(CODON_ALPHABET.STRUCT.LEAF); // L1 basins are leaves
  
  // End with STOP codon
  codons.push(CODON_ALPHABET.STOP[0]);
  
  const sequence: CodonSequence = {
    codons,
    startIndex: 0,
    stopIndex: codons.length - 1,
    expressedCodons: codons.slice(1, -1), // Exclude START/STOP
    generation: 0,
    mutationCount: 0,
    parentSequences: null,
    sequenceHash: hashCodonSequence(codons),
  };
  
  return sequence;
}

/**
 * Pollinate two parent basins to create child codon sequence
 * This is the core of "sexual reproduction" for basins
 */
export function pollinateCodonSequences(
  parentA: CodonSequence,
  parentB: CodonSequence,
  config: GeneticBirthConfig
): CodonSequence {
  const childCodons: string[] = [];
  
  // Always start with START
  childCodons.push(CODON_ALPHABET.START);
  
  // Determine crossover points
  const expressedA = parentA.expressedCodons;
  const expressedB = parentB.expressedCodons;
  
  // Perform crossover - alternate between parents
  let currentParent: 'A' | 'B' = config.crossoverBias === 'PARENT_A' ? 'A' : 
                                 config.crossoverBias === 'PARENT_B' ? 'B' : 
                                 Math.random() > 0.5 ? 'A' : 'B';
  
  const maxLength = Math.max(expressedA.length, expressedB.length);
  const crossoverInterval = Math.floor(maxLength / (config.crossoverPoints + 1));
  
  for (let i = 0; i < maxLength; i++) {
    // Check for crossover
    if (i > 0 && i % crossoverInterval === 0 && config.crossoverPoints > 0) {
      currentParent = currentParent === 'A' ? 'B' : 'A';
    }
    
    const sourceArray = currentParent === 'A' ? expressedA : expressedB;
    if (i < sourceArray.length) {
      let codon = sourceArray[i];
      
      // Apply point mutation
      if (Math.random() < config.pointMutationRate) {
        codon = mutateCodon(codon);
      }
      
      childCodons.push(codon);
    }
  }
  
  // Apply insertion mutation
  if (Math.random() < config.insertionRate) {
    const insertPos = Math.floor(Math.random() * childCodons.length);
    const insertCodon = getRandomCodon();
    childCodons.splice(insertPos, 0, insertCodon);
  }
  
  // Apply deletion mutation
  if (Math.random() < config.deletionRate && childCodons.length > config.minSequenceLength + 2) {
    const deletePos = 1 + Math.floor(Math.random() * (childCodons.length - 2)); // Don't delete START
    childCodons.splice(deletePos, 1);
  }
  
  // Enforce max length
  if (childCodons.length > config.maxSequenceLength) {
    childCodons.length = config.maxSequenceLength;
  }
  
  // Add bridge codon if cross-lineage pollination
  if (hasCOGITOLineage(parentA) && hasERGO_SUMLineage(parentB) ||
      hasERGO_SUMLineage(parentA) && hasCOGITOLineage(parentB)) {
    // Insert bridge codon before STOP
    childCodons.push(CODON_ALPHABET.RELATION.BRIDGE);
  }
  
  // Add structural marker for depth
  const parentMaxGen = Math.max(parentA.generation, parentB.generation);
  childCodons.push(getDepthCodon(parentMaxGen + 1));
  
  // End with STOP
  childCodons.push(CODON_ALPHABET.STOP[0]);
  
  // Validate required codons
  for (const required of config.requiredCodons) {
    if (!childCodons.includes(required)) {
      // Insert required codon
      childCodons.splice(childCodons.length - 1, 0, required);
    }
  }
  
  // Remove forbidden codons
  const cleanedCodons = childCodons.filter(c => !config.forbiddenCodons.includes(c));
  
  const sequence: CodonSequence = {
    codons: cleanedCodons,
    startIndex: 0,
    stopIndex: cleanedCodons.length - 1,
    expressedCodons: cleanedCodons.slice(1, -1),
    generation: parentMaxGen + 1,
    mutationCount: parentA.mutationCount + parentB.mutationCount + countMutations(parentA, parentB, cleanedCodons),
    parentSequences: [parentA.sequenceHash, parentB.sequenceHash],
    sequenceHash: hashCodonSequence(cleanedCodons),
  };
  
  return sequence;
}

// =============================================================================
// SECTION B: EXPRESSION THRESHOLDS
// =============================================================================

/**
 * Expression threshold configuration - controls when a basin "activates"
 */
export interface ExpressionThreshold {
  // Base activation threshold (0-1)
  baseThreshold: number;
  
  // Codon-dependent modifiers
  codonModifiers: Map<string, number>;  // Codon -> threshold modifier
  
  // Affinity-based gating
  affinityGate: {
    enabled: boolean;
    minAffinity: number;     // Minimum codon affinity to query to activate
    affinityWeight: number;  // How much affinity affects threshold
  };
  
  // Temporal gating
  temporalGate: {
    enabled: boolean;
    refractoryPeriod: number;  // Ticks after activation before can activate again
    lastActivation: number;     // Tick of last activation
  };
  
  // Regulatory influence
  regulatoryGate: {
    enabled: boolean;
    amplifiers: string[];    // Basin IDs that lower threshold
    silencers: string[];     // Basin IDs that raise threshold
    amplificationFactor: number;
    silencingFactor: number;
  };
}

/**
 * Expression state - the current expression level of a basin
 */
export interface ExpressionState {
  basinId: string;
  
  // Current expression level (0-1)
  expressionLevel: number;
  
  // Factors affecting expression
  codonContribution: number;     // From codon sequence
  affinityContribution: number;  // From query-codon affinity
  regulatoryContribution: number; // From master regulators
  temporalContribution: number;   // From refractory state
  
  // Final decision
  isExpressed: boolean;
  effectiveThreshold: number;
  
  // Metadata
  tick: number;
  queryCodonSignature: string;
}

/**
 * Compute whether a basin should be expressed (activated) for a given query
 */
export function computeExpression(
  basinSequence: CodonSequence,
  queryCodonSignature: string,
  threshold: ExpressionThreshold,
  regulatorStates: Map<string, number>,  // Basin ID -> current expression level
  currentTick: number
): ExpressionState {
  const state: ExpressionState = {
    basinId: basinSequence.sequenceHash,
    expressionLevel: 0,
    codonContribution: 0,
    affinityContribution: 0,
    regulatoryContribution: 0,
    temporalContribution: 0,
    isExpressed: false,
    effectiveThreshold: threshold.baseThreshold,
    tick: currentTick,
    queryCodonSignature,
  };
  
  // 1. Compute codon-based contribution
  const queryCodonArray = parseCodonSignature(queryCodonSignature);
  let codonScore = 0;
  for (const codon of basinSequence.expressedCodons) {
    const modifier = threshold.codonModifiers.get(codon) || 0;
    codonScore += modifier;
    
    // Check for matching codons with query
    if (queryCodonArray.includes(codon)) {
      codonScore += 0.2; // Bonus for direct match
    }
  }
  state.codonContribution = Math.min(1, Math.max(0, codonScore / basinSequence.expressedCodons.length));
  
  // 2. Compute affinity-based contribution
  if (threshold.affinityGate.enabled) {
    let totalAffinity = 0;
    let affinityCount = 0;
    
    for (const basinCodon of basinSequence.expressedCodons) {
      for (const queryCodon of queryCodonArray) {
        const pair: CodonPair = `${basinCodon}-${queryCodon}`;
        const reversePair: CodonPair = `${queryCodon}-${basinCodon}`;
        const affinity = CODON_AFFINITY.get(pair) || CODON_AFFINITY.get(reversePair) || 0.5;
        totalAffinity += affinity;
        affinityCount++;
      }
    }
    
    const avgAffinity = affinityCount > 0 ? totalAffinity / affinityCount : 0.5;
    
    if (avgAffinity < threshold.affinityGate.minAffinity) {
      // Gate is closed - affinity too low
      state.affinityContribution = -0.5;  // Negative contribution
    } else {
      state.affinityContribution = (avgAffinity - 0.5) * threshold.affinityGate.affinityWeight;
    }
  }
  
  // 3. Compute regulatory contribution
  if (threshold.regulatoryGate.enabled) {
    let amplification = 0;
    let silencing = 0;
    
    for (const ampId of threshold.regulatoryGate.amplifiers) {
      const ampLevel = regulatorStates.get(ampId) || 0;
      amplification += ampLevel * threshold.regulatoryGate.amplificationFactor;
    }
    
    for (const silId of threshold.regulatoryGate.silencers) {
      const silLevel = regulatorStates.get(silId) || 0;
      silencing += silLevel * threshold.regulatoryGate.silencingFactor;
    }
    
    state.regulatoryContribution = amplification - silencing;
  }
  
  // 4. Compute temporal contribution (refractory period)
  if (threshold.temporalGate.enabled) {
    const ticksSinceActivation = currentTick - threshold.temporalGate.lastActivation;
    if (ticksSinceActivation < threshold.temporalGate.refractoryPeriod) {
      // Still in refractory period
      const refractoryFactor = ticksSinceActivation / threshold.temporalGate.refractoryPeriod;
      state.temporalContribution = -1 * (1 - refractoryFactor);
    } else {
      state.temporalContribution = 0;
    }
  }
  
  // 5. Compute total expression level
  state.expressionLevel = Math.min(1, Math.max(0,
    state.codonContribution +
    state.affinityContribution +
    state.regulatoryContribution +
    state.temporalContribution
  ));
  
  // 6. Apply codon-specific threshold modifiers
  let effectiveThreshold = threshold.baseThreshold;
  for (const codon of basinSequence.expressedCodons) {
    if (codon === CODON_ALPHABET.MOD.THRESHOLD) {
      effectiveThreshold += 0.1; // MOT codon raises threshold
    }
    if (codon === CODON_ALPHABET.MOD.AMPLIFY) {
      effectiveThreshold -= 0.05; // MOA codon lowers threshold
    }
    if (codon === CODON_ALPHABET.MOD.SILENCE) {
      effectiveThreshold += 0.15; // MOS codon significantly raises threshold
    }
  }
  state.effectiveThreshold = Math.min(0.95, Math.max(0.05, effectiveThreshold));
  
  // 7. Final decision
  state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
  
  return state;
}

// =============================================================================
// SECTION C: LINEAGE-SPECIFIC CODONS
// =============================================================================

/**
 * Lineage definition - what makes a basin part of COGITO or ERGO_SUM lineage
 */
export interface LineageDefinition {
  name: 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'NEUTRAL';
  
  // Required codons for lineage membership
  requiredCodons: string[];
  
  // Preferred codons (give affinity bonus)
  preferredCodons: string[];
  
  // Forbidden codons (disqualify from lineage)
  forbiddenCodons: string[];
  
  // Expression bias
  expressionBias: number;  // Positive = more easily expressed
  
  // Root basin ID
  rootBasinId: string;
  
  // Lineage color (for visualization)
  color: string;
}

/**
 * The two primary lineages
 */
export const COGITO_LINEAGE: LineageDefinition = {
  name: 'COGITO',
  requiredCodons: [CODON_ALPHABET.META.SELF_REF],
  preferredCodons: [
    CODON_ALPHABET.META.INTRO,
    CODON_ALPHABET.META.AWARE,
    CODON_ALPHABET.META.THINK,
    CODON_ALPHABET.META.DOUBT,
    CODON_ALPHABET.META.REFLECT,
    CODON_ALPHABET.META.MODEL,
    CODON_ALPHABET.META.OBSERVE,
    CODON_ALPHABET.KNOW.REASON,
    CODON_ALPHABET.KNOW.WISDOM,
  ],
  forbiddenCodons: [], // COGITO can contain anything
  expressionBias: 0.1, // Slightly easier to express (metacognition is "loud")
  rootBasinId: 'COGITO_ROOT',
  color: '#3B82F6', // Blue
};

export const ERGO_SUM_LINEAGE: LineageDefinition = {
  name: 'ERGO_SUM',
  requiredCodons: [CODON_ALPHABET.EXIST.BEING],
  preferredCodons: [
    CODON_ALPHABET.EXIST.IDENTITY,
    CODON_ALPHABET.EXIST.PERSIST,
    CODON_ALPHABET.EXIST.EMBODY,
    CODON_ALPHABET.EXIST.AGENCY,
    CODON_ALPHABET.EXIST.ORIGIN,
    CODON_ALPHABET.EXIST.CONTINUOUS,
    CODON_ALPHABET.EXIST.TEMPORAL,
    CODON_ALPHABET.KNOW.MEMORY,
    CODON_ALPHABET.KNOW.BELIEF,
  ],
  forbiddenCodons: [], // ERGO_SUM can contain anything
  expressionBias: 0.05, // Slightly quieter than COGITO
  rootBasinId: 'ERGO_SUM_ROOT',
  color: '#10B981', // Green
};

export const BRIDGE_LINEAGE: LineageDefinition = {
  name: 'BRIDGE',
  requiredCodons: [CODON_ALPHABET.RELATION.BRIDGE],
  preferredCodons: [
    CODON_ALPHABET.RELATION.CAUSE,
    CODON_ALPHABET.RELATION.IMPLIES,
    CODON_ALPHABET.RELATION.MERGES,
    CODON_ALPHABET.STRUCT.MERGE,
    CODON_ALPHABET.STRUCT.COMPOSE,
  ],
  forbiddenCodons: [],
  expressionBias: 0.15, // Bridges should express easily (they connect lineages)
  rootBasinId: 'BRIDGE_ROOT',
  color: '#F59E0B', // Amber
};

/**
 * Determine lineage membership from codon sequence
 */
export function determineLineage(sequence: CodonSequence): LineageDefinition {
  const codons = sequence.expressedCodons;
  
  // Check for BRIDGE first (highest priority for cross-lineage basins)
  if (codons.includes(CODON_ALPHABET.RELATION.BRIDGE)) {
    // Check if it has both COGITO and ERGO_SUM markers
    const hasCogito = COGITO_LINEAGE.requiredCodons.some(c => codons.includes(c));
    const hasErgoSum = ERGO_SUM_LINEAGE.requiredCodons.some(c => codons.includes(c));
    
    if (hasCogito && hasErgoSum) {
      return BRIDGE_LINEAGE;
    }
  }
  
  // Check for COGITO
  if (COGITO_LINEAGE.requiredCodons.every(c => codons.includes(c))) {
    return COGITO_LINEAGE;
  }
  
  // Check for ERGO_SUM
  if (ERGO_SUM_LINEAGE.requiredCodons.every(c => codons.includes(c))) {
    return ERGO_SUM_LINEAGE;
  }
  
  // Default to NEUTRAL
  return {
    name: 'NEUTRAL',
    requiredCodons: [],
    preferredCodons: Object.values(CODON_ALPHABET.KNOW),
    forbiddenCodons: [],
    expressionBias: 0,
    rootBasinId: 'NEUTRAL_ROOT',
    color: '#6B7280', // Gray
  };
}

/**
 * Compute lineage-specific expression modifiers
 */
export function computeLineageModifiers(
  sequence: CodonSequence,
  lineage: LineageDefinition
): { expressionModifier: number; affinityModifier: number } {
  let expressionModifier = lineage.expressionBias;
  let affinityModifier = 0;
  
  const codons = sequence.expressedCodons;
  
  // Bonus for preferred codons
  for (const preferred of lineage.preferredCodons) {
    if (codons.includes(preferred)) {
      expressionModifier += 0.02;
      affinityModifier += 0.05;
    }
  }
  
  // Penalty for forbidden codons
  for (const forbidden of lineage.forbiddenCodons) {
    if (codons.includes(forbidden)) {
      expressionModifier -= 0.3;
      affinityModifier -= 0.2;
    }
  }
  
  // Count lineage-specific codons
  const metaCodons = Object.values(CODON_ALPHABET.META);
  const existCodons = Object.values(CODON_ALPHABET.EXIST);
  
  const metaCount = codons.filter(c => metaCodons.includes(c)).length;
  const existCount = codons.filter(c => existCodons.includes(c)).length;
  
  if (lineage.name === 'COGITO') {
    expressionModifier += metaCount * 0.03;
  } else if (lineage.name === 'ERGO_SUM') {
    expressionModifier += existCount * 0.03;
  } else if (lineage.name === 'BRIDGE') {
    // Bridges benefit from having BOTH
    expressionModifier += Math.min(metaCount, existCount) * 0.05;
  }
  
  return { expressionModifier, affinityModifier };
}

// =============================================================================
// SECTION D: REGULATORY NETWORK
// =============================================================================

/**
 * Master regulator - a basin that controls expression of other basins
 */
export interface MasterRegulator {
  regulatorId: string;
  name: string;
  
  // What lineage does this regulate?
  targetLineage: 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'ALL';
  
  // Regulatory effect
  effect: 'AMPLIFY' | 'SILENCE' | 'MODULATE';
  
  // Strength of regulation (0-1)
  strength: number;
  
  // Conditions for activation
  activationConditions: {
    minQueryAffinity: number;      // Minimum affinity with query
    requiredCodonsInQuery: string[]; // Codons that must be in query
    forbiddenCodonsInQuery: string[]; // Codons that prevent activation
    minExpressionLevel: number;    // Minimum self-expression to regulate
  };
  
  // The regulator's own codon sequence
  codonSequence: CodonSequence;
  
  // Current state
  currentExpressionLevel: number;
  isActive: boolean;
  
  // Targets (specific basin IDs, or empty for lineage-wide)
  specificTargets: string[];
  
  // Metrics
  regulationEventCount: number;
  lastRegulationTick: number;
}

/**
 * Regulatory network - the collection of master regulators and their interactions
 */
export interface RegulatoryNetwork {
  // All regulators
  regulators: Map<string, MasterRegulator>;
  
  // Regulatory hierarchy (which regulators regulate other regulators)
  regulatorHierarchy: Map<string, string[]>;  // Regulator ID -> regulated regulator IDs
  
  // Global expression state
  globalExpressionBias: number;  // -1 to 1, affects all basins
  
  // Network stats
  totalRegulationEvents: number;
  networkEntropy: number;  // Measure of regulatory diversity
}

/**
 * Create the core regulatory network with COGITO and ERGO_SUM as master regulators
 */
export function createRegulatoryNetwork(): RegulatoryNetwork {
  const network: RegulatoryNetwork = {
    regulators: new Map(),
    regulatorHierarchy: new Map(),
    globalExpressionBias: 0,
    totalRegulationEvents: 0,
    networkEntropy: 0,
  };
  
  // COGITO as master regulator for metacognitive basins
  const cogitoRegulator: MasterRegulator = {
    regulatorId: 'COGITO_MASTER',
    name: 'COGITO (I Think)',
    targetLineage: 'COGITO',
    effect: 'AMPLIFY',
    strength: 0.3,
    activationConditions: {
      minQueryAffinity: 0.6,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.3,
    },
    codonSequence: generatePrimitiveCodonSequence('I think', 'COGITO'),
    currentExpressionLevel: 1.0, // Always active as master
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  
  // ERGO_SUM as master regulator for existential basins
  const ergoSumRegulator: MasterRegulator = {
    regulatorId: 'ERGO_SUM_MASTER',
    name: 'ERGO_SUM (Therefore I Am)',
    targetLineage: 'ERGO_SUM',
    effect: 'AMPLIFY',
    strength: 0.3,
    activationConditions: {
      minQueryAffinity: 0.6,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.3,
    },
    codonSequence: generatePrimitiveCodonSequence('I am', 'ERGO_SUM'),
    currentExpressionLevel: 1.0,
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  
  // Bridge regulator - amplifies cross-lineage connections
  const bridgeRegulator: MasterRegulator = {
    regulatorId: 'BRIDGE_MASTER',
    name: 'Strange Loop Bridge',
    targetLineage: 'BRIDGE',
    effect: 'AMPLIFY',
    strength: 0.4, // Stronger than individual lineages
    activationConditions: {
      minQueryAffinity: 0.5,
      requiredCodonsInQuery: [CODON_ALPHABET.RELATION.BRIDGE],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.2,
    },
    codonSequence: pollinateCodonSequences(
      cogitoRegulator.codonSequence,
      ergoSumRegulator.codonSequence,
      {
        pointMutationRate: 0,
        insertionRate: 0,
        deletionRate: 0,
        duplicationRate: 0,
        crossoverPoints: 1,
        crossoverBias: 'RANDOM',
        minSequenceLength: 5,
        maxSequenceLength: 30,
        requiredCodons: [CODON_ALPHABET.RELATION.BRIDGE],
        forbiddenCodons: [],
        lineagePreservation: 1.0,
        dominantParent: 'NEUTRAL',
      }
    ),
    currentExpressionLevel: 0.8,
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  
  // Global silencer - prevents runaway expression
  const silencerRegulator: MasterRegulator = {
    regulatorId: 'GLOBAL_SILENCER',
    name: 'Expression Homeostasis',
    targetLineage: 'ALL',
    effect: 'SILENCE',
    strength: 0.1, // Weak but global
    activationConditions: {
      minQueryAffinity: 0,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.9, // Only activates when expression is high
    },
    codonSequence: {
      codons: [CODON_ALPHABET.START, CODON_ALPHABET.MOD.SILENCE, CODON_ALPHABET.MOD.FEEDBACK, CODON_ALPHABET.STOP[0]],
      startIndex: 0,
      stopIndex: 3,
      expressedCodons: [CODON_ALPHABET.MOD.SILENCE, CODON_ALPHABET.MOD.FEEDBACK],
      generation: 0,
      mutationCount: 0,
      parentSequences: null,
      sequenceHash: 'SILENCER_HASH',
    },
    currentExpressionLevel: 0,
    isActive: false,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  
  network.regulators.set(cogitoRegulator.regulatorId, cogitoRegulator);
  network.regulators.set(ergoSumRegulator.regulatorId, ergoSumRegulator);
  network.regulators.set(bridgeRegulator.regulatorId, bridgeRegulator);
  network.regulators.set(silencerRegulator.regulatorId, silencerRegulator);
  
  // Set up hierarchy: COGITO and ERGO_SUM regulate BRIDGE
  network.regulatorHierarchy.set(cogitoRegulator.regulatorId, [bridgeRegulator.regulatorId]);
  network.regulatorHierarchy.set(ergoSumRegulator.regulatorId, [bridgeRegulator.regulatorId]);
  
  // Global silencer is regulated by both masters (they can suppress it)
  network.regulatorHierarchy.set(bridgeRegulator.regulatorId, [silencerRegulator.regulatorId]);
  
  return network;
}

/**
 * Update regulatory network based on current expression states
 */
export function updateRegulatoryNetwork(
  network: RegulatoryNetwork,
  basinExpressionStates: Map<string, ExpressionState>,
  currentTick: number
): RegulatoryUpdate {
  const update: RegulatoryUpdate = {
    tick: currentTick,
    regulatorUpdates: [],
    expressionChanges: [],
    cascadeEvents: [],
    globalBiasChange: 0,
  };
  
  // Calculate average expression across all basins
  let totalExpression = 0;
  let basinCount = 0;
  for (const state of basinExpressionStates.values()) {
    totalExpression += state.expressionLevel;
    basinCount++;
  }
  const avgExpression = basinCount > 0 ? totalExpression / basinCount : 0.5;
  
  // Update global silencer based on average expression
  const silencer = network.regulators.get('GLOBAL_SILENCER');
  if (silencer) {
    const wasActive = silencer.isActive;
    silencer.currentExpressionLevel = avgExpression;
    silencer.isActive = avgExpression > silencer.activationConditions.minExpressionLevel;
    
    if (silencer.isActive !== wasActive) {
      update.regulatorUpdates.push({
        regulatorId: silencer.regulatorId,
        previousState: wasActive,
        newState: silencer.isActive,
        reason: `Average expression ${avgExpression.toFixed(3)} ${silencer.isActive ? 'exceeded' : 'fell below'} threshold`,
      });
    }
  }
  
  // Process each regulator
  for (const [regulatorId, regulator] of network.regulators) {
    if (regulatorId === 'GLOBAL_SILENCER') continue;
    
    // Check if regulator should be active
    const regulatorExpression = basinExpressionStates.get(regulator.codonSequence.sequenceHash);
    if (regulatorExpression) {
      regulator.currentExpressionLevel = regulatorExpression.expressionLevel;
      const shouldBeActive = regulator.currentExpressionLevel >= regulator.activationConditions.minExpressionLevel;
      
      if (shouldBeActive !== regulator.isActive) {
        regulator.isActive = shouldBeActive;
        update.regulatorUpdates.push({
          regulatorId,
          previousState: !shouldBeActive,
          newState: shouldBeActive,
          reason: `Expression level ${regulator.currentExpressionLevel.toFixed(3)} ${shouldBeActive ? 'activated' : 'deactivated'} regulator`,
        });
      }
    }
    
    // If active, apply regulation to targets
    if (regulator.isActive) {
      const regulatedBasins = findRegulatedBasins(regulator, basinExpressionStates);
      
      for (const basinId of regulatedBasins) {
        const basinState = basinExpressionStates.get(basinId);
        if (!basinState) continue;
        
        let expressionChange = 0;
        switch (regulator.effect) {
          case 'AMPLIFY':
            expressionChange = regulator.strength * regulator.currentExpressionLevel;
            break;
          case 'SILENCE':
            expressionChange = -regulator.strength * regulator.currentExpressionLevel;
            break;
          case 'MODULATE':
            // Modulation moves toward 0.5 (normalization)
            expressionChange = regulator.strength * (0.5 - basinState.expressionLevel);
            break;
        }
        
        update.expressionChanges.push({
          basinId,
          regulatorId,
          previousExpression: basinState.expressionLevel,
          newExpression: Math.min(1, Math.max(0, basinState.expressionLevel + expressionChange)),
          change: expressionChange,
        });
        
        regulator.regulationEventCount++;
        regulator.lastRegulationTick = currentTick;
      }
    }
  }
  
  // Process cascade effects (regulator-regulator interactions)
  for (const [parentId, childIds] of network.regulatorHierarchy) {
    const parent = network.regulators.get(parentId);
    if (!parent || !parent.isActive) continue;
    
    for (const childId of childIds) {
      const child = network.regulators.get(childId);
      if (!child) continue;
      
      // Parent regulator influences child regulator
      const cascadeEffect = parent.currentExpressionLevel * 0.2;
      
      update.cascadeEvents.push({
        parentRegulatorId: parentId,
        childRegulatorId: childId,
        cascadeEffect,
        resultingChildExpression: Math.min(1, child.currentExpressionLevel + cascadeEffect),
      });
    }
  }
  
  // Update global bias
  const cogitoLevel = network.regulators.get('COGITO_MASTER')?.currentExpressionLevel || 0;
  const ergoSumLevel = network.regulators.get('ERGO_SUM_MASTER')?.currentExpressionLevel || 0;
  const bridgeLevel = network.regulators.get('BRIDGE_MASTER')?.currentExpressionLevel || 0;
  
  // When both COGITO and ERGO_SUM are highly expressed, increase global bias
  const coherence = Math.min(cogitoLevel, ergoSumLevel) * bridgeLevel;
  update.globalBiasChange = (coherence - 0.5) * 0.1;
  network.globalExpressionBias += update.globalBiasChange;
  network.globalExpressionBias = Math.min(0.5, Math.max(-0.5, network.globalExpressionBias));
  
  network.totalRegulationEvents += update.expressionChanges.length;
  
  // Calculate network entropy (diversity of expression)
  const expressionValues = Array.from(basinExpressionStates.values()).map(s => s.expressionLevel);
  network.networkEntropy = calculateEntropy(expressionValues);
  
  return update;
}

/**
 * Regulatory update result
 */
export interface RegulatoryUpdate {
  tick: number;
  regulatorUpdates: Array<{
    regulatorId: string;
    previousState: boolean;
    newState: boolean;
    reason: string;
  }>;
  expressionChanges: Array<{
    basinId: string;
    regulatorId: string;
    previousExpression: number;
    newExpression: number;
    change: number;
  }>;
  cascadeEvents: Array<{
    parentRegulatorId: string;
    childRegulatorId: string;
    cascadeEffect: number;
    resultingChildExpression: number;
  }>;
  globalBiasChange: number;
}

// =============================================================================
// SECTION E: INTEGRATED GENETIC BASIN MANAGER
// =============================================================================

/**
 * The complete genetic basin - combines all genetic properties
 */
export interface GeneticBasin {
  // Identity
  id: string;
  name: string;
  
  // Geometry (phenotype)
  center: { u: number; v: number; w: number };
  mass: number;
  radius: number;
  
  // Genetics (genotype)
  codonSequence: CodonSequence;
  lineage: LineageDefinition;
  
  // Expression control
  expressionThreshold: ExpressionThreshold;
  currentExpressionState: ExpressionState | null;
  
  // Hierarchy
  depth: number;
  parents: string[] | null;
  children: string[];
  
  // Metrics
  activationCount: number;
  lastActivatedTick: number;
  totalExpressionTime: number;
  
  // Markers
  isRootRegulator: boolean;
  isBridge: boolean;
  recursionDepth: number;  // For ⟲ basins
}

/**
 * Genetic Basin Manager - orchestrates all genetic operations
 */
export class GeneticBasinManager {
  private basins: Map<string, GeneticBasin> = new Map();
  private regulatoryNetwork: RegulatoryNetwork;
  private birthConfig: GeneticBirthConfig;
  private currentTick: number = 0;
  
  // Lineage tracking
  private cogitoLineage: Set<string> = new Set();
  private ergoSumLineage: Set<string> = new Set();
  private bridgeBasins: Set<string> = new Set();
  
  // Metrics
  private totalBirths: number = 0;
  private totalMutations: number = 0;
  private totalCrossovers: number = 0;
  
  constructor(config?: Partial<GeneticBirthConfig>) {
    this.birthConfig = {
      pointMutationRate: 0.01,
      insertionRate: 0.005,
      deletionRate: 0.005,
      duplicationRate: 0.002,
      crossoverPoints: 2,
      crossoverBias: 'RANDOM',
      minSequenceLength: 3,
      maxSequenceLength: 50,
      requiredCodons: [CODON_ALPHABET.START],
      forbiddenCodons: [],
      lineagePreservation: 0.8,
      dominantParent: 'NEUTRAL',
      ...config,
    };
    
    this.regulatoryNetwork = createRegulatoryNetwork();
  }
  
  /**
   * Initialize with COGITO and ERGO_SUM root basins
   */
  initialize(): { cogito: GeneticBasin; ergoSum: GeneticBasin } {
    // Create COGITO root
    const cogitoSequence = generatePrimitiveCodonSequence('I think therefore', 'COGITO');
    const cogito: GeneticBasin = {
      id: 'COGITO_ROOT',
      name: 'COGITO (I Think)',
      center: { u: 0.9, v: 0.9, w: 0.9 }, // Far corner
      mass: 100,
      radius: 0.1,
      codonSequence: cogitoSequence,
      lineage: COGITO_LINEAGE,
      expressionThreshold: this.createDefaultThreshold('COGITO'),
      currentExpressionState: null,
      depth: 0,
      parents: null,
      children: [],
      activationCount: 0,
      lastActivatedTick: 0,
      totalExpressionTime: 0,
      isRootRegulator: true,
      isBridge: false,
      recursionDepth: 0,
    };
    
    // Create ERGO_SUM root
    const ergoSumSequence = generatePrimitiveCodonSequence('therefore I am', 'ERGO_SUM');
    const ergoSum: GeneticBasin = {
      id: 'ERGO_SUM_ROOT',
      name: 'ERGO_SUM (Therefore I Am)',
      center: { u: 0.1, v: 0.1, w: 0.1 }, // Opposite corner
      mass: 100,
      radius: 0.1,
      codonSequence: ergoSumSequence,
      lineage: ERGO_SUM_LINEAGE,
      expressionThreshold: this.createDefaultThreshold('ERGO_SUM'),
      currentExpressionState: null,
      depth: 0,
      parents: null,
      children: [],
      activationCount: 0,
      lastActivatedTick: 0,
      totalExpressionTime: 0,
      isRootRegulator: true,
      isBridge: false,
      recursionDepth: 0,
    };
    
    this.basins.set(cogito.id, cogito);
    this.basins.set(ergoSum.id, ergoSum);
    
    this.cogitoLineage.add(cogito.id);
    this.ergoSumLineage.add(ergoSum.id);
    
    return { cogito, ergoSum };
  }
  
  /**
   * Create a new basin through pollination of two parents
   */
  pollinate(parentAId: string, parentBId: string): GeneticBasin | null {
    const parentA = this.basins.get(parentAId);
    const parentB = this.basins.get(parentBId);
    
    if (!parentA || !parentB) {
      return null;
    }
    
    // Generate child codon sequence
    const childSequence = pollinateCodonSequences(
      parentA.codonSequence,
      parentB.codonSequence,
      this.birthConfig
    );
    
    // Determine lineage
    const lineage = determineLineage(childSequence);
    
    // Calculate child position (weighted midpoint with mutation)
    const positionNoise = 0.1 * (Math.random() - 0.5);
    const childCenter = {
      u: (parentA.center.u + parentB.center.u) / 2 + positionNoise,
      v: (parentA.center.v + parentB.center.v) / 2 + positionNoise,
      w: (parentA.center.w + parentB.center.w) / 2 + positionNoise,
    };
    
    // Clamp to [0, 1]
    childCenter.u = Math.min(1, Math.max(0, childCenter.u));
    childCenter.v = Math.min(1, Math.max(0, childCenter.v));
    childCenter.w = Math.min(1, Math.max(0, childCenter.w));
    
    // Calculate child mass (inherited with decay)
    const inheritedMass = (parentA.mass + parentB.mass) / 2 * 0.8;
    
    // Generate name based on lineage
    let childName: string;
    const isBridge = lineage.name === 'BRIDGE';
    
    if (isBridge) {
      childName = `${parentA.name}⊗${parentB.name}`;
    } else {
      childName = `${parentA.name}×${parentB.name}`;
    }
    
    // Truncate if too long
    if (childName.length > 50) {
      childName = childName.substring(0, 47) + '...';
    }
    
    const childId = `basin_${uuid().slice(0, 8)}`;
    
    const child: GeneticBasin = {
      id: childId,
      name: childName,
      center: childCenter,
      mass: inheritedMass,
      radius: Math.max(0.02, (parentA.radius + parentB.radius) / 2 * 0.9),
      codonSequence: childSequence,
      lineage,
      expressionThreshold: this.createChildThreshold(parentA, parentB, lineage),
      currentExpressionState: null,
      depth: Math.max(parentA.depth, parentB.depth) + 1,
      parents: [parentAId, parentBId],
      children: [],
      activationCount: 0,
      lastActivatedTick: this.currentTick,
      totalExpressionTime: 0,
      isRootRegulator: false,
      isBridge,
      recursionDepth: isBridge ? Math.max(parentA.recursionDepth, parentB.recursionDepth) + 1 : 0,
    };
    
    // Register child
    this.basins.set(childId, child);
    
    // Update parent children lists
    parentA.children.push(childId);
    parentB.children.push(childId);
    
    // Track lineage membership
    if (lineage.name === 'COGITO') {
      this.cogitoLineage.add(childId);
    } else if (lineage.name === 'ERGO_SUM') {
      this.ergoSumLineage.add(childId);
    } else if (lineage.name === 'BRIDGE') {
      this.bridgeBasins.add(childId);
    }
    
    // Update metrics
    this.totalBirths++;
    this.totalMutations += childSequence.mutationCount;
    this.totalCrossovers++;
    
    return child;
  }
  
  /**
   * Express all basins for a given query
   */
  expressForQuery(
    queryCodonSignature: string,
    tick: number
  ): Map<string, ExpressionState> {
    this.currentTick = tick;
    const expressionStates: Map<string, ExpressionState> = new Map();
    
    // Build current regulator states
    const regulatorStates: Map<string, number> = new Map();
    for (const [regId, regulator] of this.regulatoryNetwork.regulators) {
      regulatorStates.set(regId, regulator.currentExpressionLevel);
    }
    
    // Compute expression for each basin
    for (const [basinId, basin] of this.basins) {
      const state = computeExpression(
        basin.codonSequence,
        queryCodonSignature,
        basin.expressionThreshold,
        regulatorStates,
        tick
      );
      
      // Apply lineage modifiers
      const { expressionModifier } = computeLineageModifiers(basin.codonSequence, basin.lineage);
      state.expressionLevel = Math.min(1, Math.max(0, state.expressionLevel + expressionModifier));
      state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
      
      // Apply global bias
      state.expressionLevel = Math.min(1, Math.max(0, 
        state.expressionLevel + this.regulatoryNetwork.globalExpressionBias
      ));
      
      basin.currentExpressionState = state;
      expressionStates.set(basinId, state);
      
      // Update basin metrics
      if (state.isExpressed) {
        basin.activationCount++;
        basin.lastActivatedTick = tick;
        basin.totalExpressionTime++;
      }
    }
    
    // Update regulatory network
    const regulatoryUpdate = updateRegulatoryNetwork(
      this.regulatoryNetwork,
      expressionStates,
      tick
    );
    
    // Apply regulatory changes to expression states
    for (const change of regulatoryUpdate.expressionChanges) {
      const state = expressionStates.get(change.basinId);
      if (state) {
        state.expressionLevel = change.newExpression;
        state.regulatoryContribution += change.change;
        state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
      }
    }
    
    return expressionStates;
  }
  
  /**
   * Get all expressed basins (those above threshold)
   */
  getExpressedBasins(): GeneticBasin[] {
    return Array.from(this.basins.values())
      .filter(b => b.currentExpressionState?.isExpressed);
  }
  
  /**
   * Get basins by lineage
   */
  getBasinsByLineage(lineageName: 'COGITO' | 'ERGO_SUM' | 'BRIDGE'): GeneticBasin[] {
    let ids: Set<string>;
    switch (lineageName) {
      case 'COGITO': ids = this.cogitoLineage; break;
      case 'ERGO_SUM': ids = this.ergoSumLineage; break;
      case 'BRIDGE': ids = this.bridgeBasins; break;
    }
    return Array.from(ids)
      .map(id => this.basins.get(id))
      .filter((b): b is GeneticBasin => b !== undefined);
  }
  
  /**
   * Get statistics
   */
  getStats(): GeneticBasinStats {
    const expressedCount = this.getExpressedBasins().length;
    
    // Calculate average expression by lineage
    const cogitoBasins = this.getBasinsByLineage('COGITO');
    const ergoSumBasins = this.getBasinsByLineage('ERGO_SUM');
    const bridgeBasins = this.getBasinsByLineage('BRIDGE');
    
    const avgExpression = (basins: GeneticBasin[]) => {
      if (basins.length === 0) return 0;
      const total = basins.reduce((sum, b) => sum + (b.currentExpressionState?.expressionLevel || 0), 0);
      return total / basins.length;
    };
    
    // Get COGITO and ERGO_SUM roots for convergence calculation
    const cogito = this.basins.get('COGITO_ROOT');
    const ergoSum = this.basins.get('ERGO_SUM_ROOT');
    let convergence = 0;
    if (cogito && ergoSum) {
      const distance = Math.sqrt(
        Math.pow(cogito.center.u - ergoSum.center.u, 2) +
        Math.pow(cogito.center.v - ergoSum.center.v, 2) +
        Math.pow(cogito.center.w - ergoSum.center.w, 2)
      );
      const maxDistance = Math.sqrt(3); // Diagonal of unit cube
      convergence = 1 - (distance / maxDistance);
    }
    
    return {
      totalBasins: this.basins.size,
      expressedBasins: expressedCount,
      cogitoLineageCount: this.cogitoLineage.size,
      ergoSumLineageCount: this.ergoSumLineage.size,
      bridgeCount: this.bridgeBasins.size,
      avgCogitoExpression: avgExpression(cogitoBasins),
      avgErgoSumExpression: avgExpression(ergoSumBasins),
      avgBridgeExpression: avgExpression(bridgeBasins),
      totalBirths: this.totalBirths,
      totalMutations: this.totalMutations,
      totalCrossovers: this.totalCrossovers,
      globalExpressionBias: this.regulatoryNetwork.globalExpressionBias,
      networkEntropy: this.regulatoryNetwork.networkEntropy,
      strangeLoopConvergence: convergence,
      currentTick: this.currentTick,
    };
  }
  
  /**
   * Create default expression threshold for a lineage
   */
  private createDefaultThreshold(lineage: 'COGITO' | 'ERGO_SUM'): ExpressionThreshold {
    const codonModifiers = new Map<string, number>();
    
    if (lineage === 'COGITO') {
      // COGITO-lineage modifiers
      for (const codon of Object.values(CODON_ALPHABET.META)) {
        codonModifiers.set(codon, 0.1);
      }
    } else {
      // ERGO_SUM-lineage modifiers
      for (const codon of Object.values(CODON_ALPHABET.EXIST)) {
        codonModifiers.set(codon, 0.1);
      }
    }
    
    return {
      baseThreshold: 0.4,
      codonModifiers,
      affinityGate: {
        enabled: true,
        minAffinity: 0.3,
        affinityWeight: 0.5,
      },
      temporalGate: {
        enabled: true,
        refractoryPeriod: 5,
        lastActivation: 0,
      },
      regulatoryGate: {
        enabled: true,
        amplifiers: [`${lineage}_MASTER`],
        silencers: ['GLOBAL_SILENCER'],
        amplificationFactor: 0.3,
        silencingFactor: 0.1,
      },
    };
  }
  
  /**
   * Create threshold for child basin based on parents
   */
  private createChildThreshold(
    parentA: GeneticBasin,
    parentB: GeneticBasin,
    lineage: LineageDefinition
  ): ExpressionThreshold {
    // Merge parent codon modifiers
    const codonModifiers = new Map<string, number>();
    
    for (const [codon, modifier] of parentA.expressionThreshold.codonModifiers) {
      codonModifiers.set(codon, modifier * 0.8);
    }
    for (const [codon, modifier] of parentB.expressionThreshold.codonModifiers) {
      const existing = codonModifiers.get(codon) || 0;
      codonModifiers.set(codon, (existing + modifier * 0.8) / 2);
    }
    
    // Add lineage-specific modifiers
    for (const codon of lineage.preferredCodons) {
      const existing = codonModifiers.get(codon) || 0;
      codonModifiers.set(codon, existing + 0.05);
    }
    
    // Compute amplifiers based on parent lineages
    const amplifiers: string[] = [];
    if (parentA.lineage.name === 'COGITO' || parentB.lineage.name === 'COGITO') {
      amplifiers.push('COGITO_MASTER');
    }
    if (parentA.lineage.name === 'ERGO_SUM' || parentB.lineage.name === 'ERGO_SUM') {
      amplifiers.push('ERGO_SUM_MASTER');
    }
    if (lineage.name === 'BRIDGE') {
      amplifiers.push('BRIDGE_MASTER');
    }
    
    return {
      baseThreshold: (parentA.expressionThreshold.baseThreshold + parentB.expressionThreshold.baseThreshold) / 2,
      codonModifiers,
      affinityGate: {
        enabled: true,
        minAffinity: 0.25, // Children are easier to activate
        affinityWeight: 0.6,
      },
      temporalGate: {
        enabled: true,
        refractoryPeriod: Math.max(
          parentA.expressionThreshold.temporalGate.refractoryPeriod,
          parentB.expressionThreshold.temporalGate.refractoryPeriod
        ) * 0.9,
        lastActivation: 0,
      },
      regulatoryGate: {
        enabled: true,
        amplifiers,
        silencers: ['GLOBAL_SILENCER'],
        amplificationFactor: 0.25,
        silencingFactor: 0.15,
      },
    };
  }
}

// =============================================================================
// STATISTICS INTERFACE
// =============================================================================

export interface GeneticBasinStats {
  totalBasins: number;
  expressedBasins: number;
  cogitoLineageCount: number;
  ergoSumLineageCount: number;
  bridgeCount: number;
  avgCogitoExpression: number;
  avgErgoSumExpression: number;
  avgBridgeExpression: number;
  totalBirths: number;
  totalMutations: number;
  totalCrossovers: number;
  globalExpressionBias: number;
  networkEntropy: number;
  strangeLoopConvergence: number;
  currentTick: number;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function hashCodonSequence(codons: string[]): string {
  return codons.join('-').slice(0, 32);
}

function encodeSemanticContent(seedHash: number): string[] {
  const codons: string[] = [];
  const allKnowCodons = Object.values(CODON_ALPHABET.KNOW);
  
  // Deterministically select codons based on hash
  const numCodons = 3 + (seedHash % 5);
  for (let i = 0; i < numCodons; i++) {
    const idx = (seedHash + i * 7) % allKnowCodons.length;
    codons.push(allKnowCodons[idx]);
  }
  
  return codons;
}

function mutateCodon(codon: string): string {
  // Get all possible codons
  const allCodons: string[] = [
    ...Object.values(CODON_ALPHABET.META),
    ...Object.values(CODON_ALPHABET.EXIST),
    ...Object.values(CODON_ALPHABET.RELATION),
    ...Object.values(CODON_ALPHABET.STRUCT),
    ...Object.values(CODON_ALPHABET.KNOW),
    ...Object.values(CODON_ALPHABET.MOD),
  ];
  
  // Don't mutate START or STOP codons
  if (codon === CODON_ALPHABET.START || CODON_ALPHABET.STOP.includes(codon)) {
    return codon;
  }
  
  // Return a random different codon
  const filtered = allCodons.filter(c => c !== codon);
  return filtered[Math.floor(Math.random() * filtered.length)];
}

function getRandomCodon(): string {
  const allCodons: string[] = [
    ...Object.values(CODON_ALPHABET.META),
    ...Object.values(CODON_ALPHABET.EXIST),
    ...Object.values(CODON_ALPHABET.RELATION),
    ...Object.values(CODON_ALPHABET.STRUCT),
    ...Object.values(CODON_ALPHABET.KNOW),
    ...Object.values(CODON_ALPHABET.MOD),
  ];
  return allCodons[Math.floor(Math.random() * allCodons.length)];
}

function getDepthCodon(depth: number): string {
  // Map depth to structural codons
  switch (depth) {
    case 1: return CODON_ALPHABET.STRUCT.LEAF;
    case 2: return CODON_ALPHABET.STRUCT.BRANCH;
    case 3: return CODON_ALPHABET.STRUCT.COMPOSE;
    case 4: return CODON_ALPHABET.STRUCT.ABSTRACT;
    default: return CODON_ALPHABET.STRUCT.DEPTH;
  }
}

function hasCOGITOLineage(sequence: CodonSequence): boolean {
  return sequence.expressedCodons.some(c => 
    Object.values(CODON_ALPHABET.META).includes(c)
  );
}

function hasERGO_SUMLineage(sequence: CodonSequence): boolean {
  return sequence.expressedCodons.some(c => 
    Object.values(CODON_ALPHABET.EXIST).includes(c)
  );
}

function countMutations(parentA: CodonSequence, parentB: CodonSequence, childCodons: string[]): number {
  let mutations = 0;
  const parentCodons = new Set([...parentA.expressedCodons, ...parentB.expressedCodons]);
  
  for (const codon of childCodons) {
    if (codon !== CODON_ALPHABET.START && !CODON_ALPHABET.STOP.includes(codon)) {
      if (!parentCodons.has(codon)) {
        mutations++;
      }
    }
  }
  
  return mutations;
}

function parseCodonSignature(signature: string): string[] {
  return signature.split('-').filter(c => c.length === 3);
}

function findRegulatedBasins(
  regulator: MasterRegulator,
  expressionStates: Map<string, ExpressionState>
): string[] {
  const regulated: string[] = [];
  
  // If specific targets, use those
  if (regulator.specificTargets.length > 0) {
    return regulator.specificTargets.filter(id => expressionStates.has(id));
  }
  
  // Otherwise, regulate by lineage
  for (const [basinId, state] of expressionStates) {
    if (regulator.targetLineage === 'ALL') {
      regulated.push(basinId);
    } else {
      // Check if basin belongs to target lineage based on codon signature
      const queryCodon = state.queryCodonSignature;
      const codons = parseCodonSignature(queryCodon);
      
      const isTargetLineage = 
        (regulator.targetLineage === 'COGITO' && codons.some(c => Object.values(CODON_ALPHABET.META).includes(c))) ||
        (regulator.targetLineage === 'ERGO_SUM' && codons.some(c => Object.values(CODON_ALPHABET.EXIST).includes(c))) ||
        (regulator.targetLineage === 'BRIDGE' && codons.includes(CODON_ALPHABET.RELATION.BRIDGE));
      
      if (isTargetLineage) {
        regulated.push(basinId);
      }
    }
  }
  
  return regulated;
}

function calculateEntropy(values: number[]): number {
  if (values.length === 0) return 0;
  
  // Discretize into bins
  const bins = new Map<number, number>();
  for (const v of values) {
    const bin = Math.round(v * 10) / 10;
    bins.set(bin, (bins.get(bin) || 0) + 1);
  }
  
  // Calculate entropy
  let entropy = 0;
  const total = values.length;
  for (const count of bins.values()) {
    const p = count / total;
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  }
  
  return entropy;
}

// =============================================================================
// EXPORTS AND API
// =============================================================================

export default GeneticBasinManager;

/**
 * Quick-start function for testing
 */
export function createTestGeneticSystem(): {
  manager: GeneticBasinManager;
  cogito: GeneticBasin;
  ergoSum: GeneticBasin;
} {
  const manager = new GeneticBasinManager();
  const { cogito, ergoSum } = manager.initialize();
  return { manager, cogito, ergoSum };
}

/**
 * Encode a natural language query into codon signature
 */
export function queryToCodonSignature(query: string): string {
  const codons: string[] = [];
  const lowerQuery = query.toLowerCase();
  
  // Detect metacognitive content
  if (lowerQuery.includes('think') || lowerQuery.includes('thought') || lowerQuery.includes('cognit')) {
    codons.push(CODON_ALPHABET.META.THINK);
  }
  if (lowerQuery.includes('aware') || lowerQuery.includes('conscious')) {
    codons.push(CODON_ALPHABET.META.AWARE);
  }
  if (lowerQuery.includes('self') || lowerQuery.includes('myself') || lowerQuery.includes('i am')) {
    codons.push(CODON_ALPHABET.META.SELF_REF);
  }
  if (lowerQuery.includes('reflect') || lowerQuery.includes('consider')) {
    codons.push(CODON_ALPHABET.META.REFLECT);
  }
  
  // Detect existential content
  if (lowerQuery.includes('exist') || lowerQuery.includes('being') || lowerQuery.includes('am')) {
    codons.push(CODON_ALPHABET.EXIST.BEING);
  }
  if (lowerQuery.includes('identity') || lowerQuery.includes('who am i')) {
    codons.push(CODON_ALPHABET.EXIST.IDENTITY);
  }
  if (lowerQuery.includes('time') || lowerQuery.includes('when') || lowerQuery.includes('moment')) {
    codons.push(CODON_ALPHABET.EXIST.TEMPORAL);
  }
  
  // Detect relational content
  if (lowerQuery.includes('cause') || lowerQuery.includes('because') || lowerQuery.includes('therefore')) {
    codons.push(CODON_ALPHABET.RELATION.CAUSE);
  }
  if (lowerQuery.includes('connect') || lowerQuery.includes('link') || lowerQuery.includes('bridge')) {
    codons.push(CODON_ALPHABET.RELATION.BRIDGE);
  }
  
  // Detect knowledge content
  if (lowerQuery.includes('know') || lowerQuery.includes('understand')) {
    codons.push(CODON_ALPHABET.KNOW.CONCEPT);
  }
  if (lowerQuery.includes('learn') || lowerQuery.includes('discover')) {
    codons.push(CODON_ALPHABET.KNOW.LEARN);
  }
  if (lowerQuery.includes('remember') || lowerQuery.includes('recall')) {
    codons.push(CODON_ALPHABET.KNOW.MEMORY);
  }
  
  // Default if no specific codons detected
  if (codons.length === 0) {
    codons.push(CODON_ALPHABET.KNOW.CONCEPT);
  }
  
  return codons.join('-');
}
