/**
 * Semantic Lexicon - Maps moves to linguistic expressions
 * The vocabulary of Adam's internal voice
 */

import { SemanticMoveName } from '../semantic/semantic-moves';

/**
 * Linguistic verb mappings for each semantic move
 */
export interface MoveLexicon {
  verbs: string[];
  gerunds: string[];
  descriptions: string[];
  axis: string;
  direction: string;
}

export const SEMANTIC_LEXICON: Record<SemanticMoveName, MoveLexicon> = {
  CONTRAST: {
    verbs: ['contrast', 'differentiate', 'distinguish', 'compare'],
    gerunds: ['contrasting', 'differentiating', 'distinguishing', 'comparing'],
    descriptions: [
      'examining differences',
      'drawing distinctions',
      'highlighting contrasts',
      'separating concepts'
    ],
    axis: 'Coherence',
    direction: 'positive'
  },
  CLARIFY: {
    verbs: ['clarify', 'verify', 'confirm', 'validate'],
    gerunds: ['clarifying', 'verifying', 'confirming', 'validating'],
    descriptions: [
      'refining the truth-value',
      'increasing certainty',
      'strengthening validity',
      'establishing factual grounding'
    ],
    axis: 'Truth',
    direction: 'positive'
  },
  EXPLAIN: {
    verbs: ['explain', 'elaborate', 'trace', 'connect'],
    gerunds: ['explaining', 'elaborating', 'tracing', 'connecting'],
    descriptions: [
      'establishing causal links',
      'tracing the chain of reasoning',
      'connecting cause to effect',
      'building causal understanding'
    ],
    axis: 'Causality',
    direction: 'positive'
  },
  GENERALIZE: {
    verbs: ['generalize', 'abstract', 'broaden', 'universalize'],
    gerunds: ['generalizing', 'abstracting', 'broadening', 'universalizing'],
    descriptions: [
      'moving toward abstraction',
      'finding the universal pattern',
      'stepping back to see the whole',
      'extracting the general principle'
    ],
    axis: 'all',
    direction: 'negative'
  },
  SPECIALIZE: {
    verbs: ['specialize', 'specify', 'narrow', 'concretize'],
    gerunds: ['specializing', 'specifying', 'narrowing', 'concretizing'],
    descriptions: [
      'moving toward specificity',
      'grounding in concrete detail',
      'focusing on particulars',
      'instantiating the abstract'
    ],
    axis: 'all',
    direction: 'positive'
  },
  REFRAME: {
    verbs: ['reframe', 'reinterpret', 'reconceptualize', 'shift'],
    gerunds: ['reframing', 'reinterpreting', 'reconceptualizing', 'shifting'],
    descriptions: [
      'changing perspective',
      'viewing from a different angle',
      'restructuring understanding',
      'rotating the conceptual frame'
    ],
    axis: 'Coherence-Truth plane',
    direction: 'rotational'
  },
  ANALOGIZE: {
    verbs: ['analogize', 'map', 'transfer', 'mirror'],
    gerunds: ['analogizing', 'mapping', 'transferring', 'mirroring'],
    descriptions: [
      'drawing an analogy',
      'mapping structure across domains',
      'finding parallel patterns',
      'reflecting across the diagonal'
    ],
    axis: 'diagonal',
    direction: 'mirror'
  },
  NEGATE: {
    verbs: ['negate', 'invert', 'deny', 'oppose'],
    gerunds: ['negating', 'inverting', 'denying', 'opposing'],
    descriptions: [
      'considering the opposite',
      'inverting the truth-value',
      'examining the negation',
      'testing by contradiction'
    ],
    axis: 'Truth',
    direction: 'negative'
  },
  STRENGTHEN: {
    verbs: ['strengthen', 'reinforce', 'bolster', 'fortify'],
    gerunds: ['strengthening', 'reinforcing', 'bolstering', 'fortifying'],
    descriptions: [
      'increasing conviction',
      'adding supporting structure',
      'building confidence',
      'solidifying the foundation'
    ],
    axis: 'Coherence-Truth',
    direction: 'positive'
  },
  WEAKEN: {
    verbs: ['weaken', 'qualify', 'soften', 'hedge'],
    gerunds: ['weakening', 'qualifying', 'softening', 'hedging'],
    descriptions: [
      'introducing doubt',
      'adding qualifications',
      'acknowledging limitations',
      'tempering certainty'
    ],
    axis: 'Coherence-Truth',
    direction: 'negative'
  }
};

function sample<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getVerb(move: SemanticMoveName): string {
  return sample(SEMANTIC_LEXICON[move].verbs);
}

export function getGerund(move: SemanticMoveName): string {
  return sample(SEMANTIC_LEXICON[move].gerunds);
}

export function getDescription(move: SemanticMoveName): string {
  return sample(SEMANTIC_LEXICON[move].descriptions);
}

export function getAxis(move: SemanticMoveName): string {
  return SEMANTIC_LEXICON[move].axis;
}
