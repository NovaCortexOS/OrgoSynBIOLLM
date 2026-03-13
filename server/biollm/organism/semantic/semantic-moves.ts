/**
 * Semantic Moves - Operations on Conceptual Space
 * 
 * Each move transforms a semantic coordinate while
 * preserving (or intentionally modifying) invariants.
 * 
 * Move types:
 * - Contrast: Rotate on C-axis (coherence exploration)
 * - Clarify: Rotate on T-axis (truth refinement)
 * - Explain: Rotate on A-axis (causal elaboration)
 * - Generalize: Move toward origin (abstraction)
 * - Specialize: Move away from origin (concretization)
 * - Reframe: Rotate in C-T plane
 * - Analogize: Mirror across diagonal
 */

import { SemanticCoordinate, createSemanticCoordinate } from './semantic-cube';

export type SemanticMoveName =
  | 'CONTRAST'
  | 'CLARIFY'
  | 'EXPLAIN'
  | 'GENERALIZE'
  | 'SPECIALIZE'
  | 'REFRAME'
  | 'ANALOGIZE'
  | 'NEGATE'
  | 'STRENGTHEN'
  | 'WEAKEN';

export interface SemanticMove {
  name: SemanticMoveName;
  delta: SemanticCoordinate;
  cost: number;
  preservesCoherence: boolean;
  preservesTruth: boolean;
  preservesCausality: boolean;
}

const MOVE_MAGNITUDE = 0.1;
const LARGE_MAGNITUDE = 0.2;
const SMALL_MAGNITUDE = 0.05;

/**
 * Define all semantic moves
 */
export const SEMANTIC_MOVES: Record<SemanticMoveName, SemanticMove> = {
  CONTRAST: {
    name: 'CONTRAST',
    delta: createSemanticCoordinate(MOVE_MAGNITUDE, 0, 0),
    cost: 1.0,
    preservesCoherence: false,
    preservesTruth: true,
    preservesCausality: true
  },
  CLARIFY: {
    name: 'CLARIFY',
    delta: createSemanticCoordinate(0, MOVE_MAGNITUDE, 0),
    cost: 1.0,
    preservesCoherence: true,
    preservesTruth: false,
    preservesCausality: true
  },
  EXPLAIN: {
    name: 'EXPLAIN',
    delta: createSemanticCoordinate(0, 0, MOVE_MAGNITUDE),
    cost: 1.0,
    preservesCoherence: true,
    preservesTruth: true,
    preservesCausality: false
  },
  GENERALIZE: {
    name: 'GENERALIZE',
    delta: { coherence: -SMALL_MAGNITUDE, truth: -SMALL_MAGNITUDE, causality: -SMALL_MAGNITUDE },
    cost: 0.5,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: false
  },
  SPECIALIZE: {
    name: 'SPECIALIZE',
    delta: { coherence: SMALL_MAGNITUDE, truth: SMALL_MAGNITUDE, causality: SMALL_MAGNITUDE },
    cost: 0.5,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: false
  },
  REFRAME: {
    name: 'REFRAME',
    delta: { coherence: MOVE_MAGNITUDE, truth: -MOVE_MAGNITUDE, causality: 0 },
    cost: 1.5,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: true
  },
  ANALOGIZE: {
    name: 'ANALOGIZE',
    delta: { coherence: MOVE_MAGNITUDE, truth: MOVE_MAGNITUDE, causality: -MOVE_MAGNITUDE },
    cost: 2.0,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: false
  },
  NEGATE: {
    name: 'NEGATE',
    delta: { coherence: 0, truth: -LARGE_MAGNITUDE, causality: 0 },
    cost: 1.0,
    preservesCoherence: true,
    preservesTruth: false,
    preservesCausality: true
  },
  STRENGTHEN: {
    name: 'STRENGTHEN',
    delta: { coherence: SMALL_MAGNITUDE, truth: SMALL_MAGNITUDE, causality: 0 },
    cost: 0.5,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: true
  },
  WEAKEN: {
    name: 'WEAKEN',
    delta: { coherence: -SMALL_MAGNITUDE, truth: -SMALL_MAGNITUDE, causality: 0 },
    cost: 0.5,
    preservesCoherence: false,
    preservesTruth: false,
    preservesCausality: true
  }
};

/**
 * Apply a semantic move to a coordinate
 */
export function applySemanticMove(
  coord: SemanticCoordinate,
  move: SemanticMoveName,
  direction: 1 | -1 = 1
): SemanticCoordinate {
  const moveSpec = SEMANTIC_MOVES[move];
  
  return createSemanticCoordinate(
    coord.coherence + moveSpec.delta.coherence * direction,
    coord.truth + moveSpec.delta.truth * direction,
    coord.causality + moveSpec.delta.causality * direction
  );
}

/**
 * Apply a sequence of moves
 */
export function applySemanticMoveSequence(
  coord: SemanticCoordinate,
  moves: SemanticMoveName[]
): SemanticCoordinate {
  return moves.reduce((c, move) => applySemanticMove(c, move), coord);
}

/**
 * Get the cost of a move sequence
 */
export function moveSequenceCost(moves: SemanticMoveName[]): number {
  return moves.reduce((sum, move) => sum + SEMANTIC_MOVES[move].cost, 0);
}

/**
 * Get inverse of a move
 */
export function inverseSemanticMove(move: SemanticMoveName): SemanticMoveName {
  const inverses: Record<SemanticMoveName, SemanticMoveName> = {
    CONTRAST: 'CONTRAST',
    CLARIFY: 'CLARIFY',
    EXPLAIN: 'EXPLAIN',
    GENERALIZE: 'SPECIALIZE',
    SPECIALIZE: 'GENERALIZE',
    REFRAME: 'REFRAME',
    ANALOGIZE: 'ANALOGIZE',
    NEGATE: 'NEGATE',
    STRENGTHEN: 'WEAKEN',
    WEAKEN: 'STRENGTHEN'
  };
  return inverses[move];
}

/**
 * All available moves
 */
export const ALL_SEMANTIC_MOVES: SemanticMoveName[] = Object.keys(SEMANTIC_MOVES) as SemanticMoveName[];

/**
 * Get moves that preserve a specific invariant
 */
export function getInvariantPreservingMoves(
  preserveCoherence: boolean,
  preserveTruth: boolean,
  preserveCausality: boolean
): SemanticMoveName[] {
  return ALL_SEMANTIC_MOVES.filter(name => {
    const move = SEMANTIC_MOVES[name];
    if (preserveCoherence && !move.preservesCoherence) return false;
    if (preserveTruth && !move.preservesTruth) return false;
    if (preserveCausality && !move.preservesCausality) return false;
    return true;
  });
}

/**
 * Get move that most directly reduces distance to target
 */
export function getBestMoveToward(
  current: SemanticCoordinate,
  target: SemanticCoordinate
): SemanticMoveName {
  const dc = target.coherence - current.coherence;
  const dt = target.truth - current.truth;
  const da = target.causality - current.causality;
  
  const absC = Math.abs(dc);
  const absT = Math.abs(dt);
  const absA = Math.abs(da);
  
  if (absC >= absT && absC >= absA) {
    return dc > 0 ? 'CONTRAST' : 'GENERALIZE';
  } else if (absT >= absC && absT >= absA) {
    return dt > 0 ? 'CLARIFY' : 'NEGATE';
  } else {
    return da > 0 ? 'EXPLAIN' : 'ANALOGIZE';
  }
}
