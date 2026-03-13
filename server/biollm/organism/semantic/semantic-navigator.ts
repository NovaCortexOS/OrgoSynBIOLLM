/**
 * Semantic Navigator
 * Navigate from concept A to concept B through semantic space
 * Uses invariant-preserving moves under ATP/horizon constraints
 */

import { 
  SemanticCoordinate, 
  semanticDistance, 
  encodeSemanticCoordinate,
  semanticToManifold 
} from './semantic-cube';
import { 
  SemanticMoveName, 
  SEMANTIC_MOVES, 
  applySemanticMove,
  ALL_SEMANTIC_MOVES 
} from './semantic-moves';
import { validateSemanticTransition } from './semantic-invariants';
import { LorenzState, chaosShuffle } from '../chaos/lorenz-chaos';
import { evaluatePath, CriticResult } from '../critic/path-critic';
import { OAMInput } from '../routing/tier-governor';

export interface SemanticNavigatorConfig {
  maxDepth: number;
  maxBranches: number;
  atpBudget: number;
  horizonRadius: number;
  lorenzState?: LorenzState;
}

export interface SemanticNavigationResult {
  success: boolean;
  solution: SemanticMoveName[] | null;
  finalCoordinate: SemanticCoordinate;
  path: SemanticCoordinate[];
  statesExplored: number;
  atpUsed: number;
  depthReached: number;
  violations: string[];
  terminationReason: SemanticTerminationReason;
  criticEvaluation?: CriticResult;
}

export type SemanticTerminationReason =
  | 'REACHED_TARGET'
  | 'ATP_EXHAUSTED'
  | 'HORIZON_EXCEEDED'
  | 'DEPTH_EXCEEDED'
  | 'INVARIANT_VIOLATION'
  | 'NO_PATH_FOUND';

export class SemanticNavigator {
  private config: SemanticNavigatorConfig;
  private statesExplored: number = 0;
  private atpUsed: number = 0;
  private visited: Set<string> = new Set();
  private violations: string[] = [];

  constructor(config: SemanticNavigatorConfig) {
    this.config = config;
  }

  /**
   * Navigate from source to target concept
   */
  navigate(
    source: SemanticCoordinate,
    target: SemanticCoordinate,
    tolerance: number = 0.1
  ): SemanticNavigationResult {
    this.reset();

    if (semanticDistance(source, target) <= tolerance) {
      return this.createResult('REACHED_TARGET', [], source, [source]);
    }

    const queue: { 
      coord: SemanticCoordinate; 
      moves: SemanticMoveName[]; 
      path: SemanticCoordinate[];
      depth: number 
    }[] = [];
    
    queue.push({ coord: source, moves: [], path: [source], depth: 0 });
    this.visited.add(encodeSemanticCoordinate(source));

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (this.statesExplored >= this.config.horizonRadius) {
        return this.createResult(
          'HORIZON_EXCEEDED', 
          current.moves, 
          current.coord, 
          current.path
        );
      }

      if (current.depth >= this.config.maxDepth) {
        continue;
      }

      const candidateMoves = this.selectMoves();
      const movesToTry = candidateMoves.slice(0, this.config.maxBranches);

      for (const move of movesToTry) {
        const moveCost = SEMANTIC_MOVES[move].cost;

        if (this.atpUsed + moveCost > this.config.atpBudget) {
          return this.createResult(
            'ATP_EXHAUSTED',
            current.moves,
            current.coord,
            current.path
          );
        }

        const newCoord = applySemanticMove(current.coord, move);
        this.statesExplored++;
        this.atpUsed += moveCost;

        const validation = validateSemanticTransition(current.coord, newCoord);
        if (!validation.valid) {
          this.violations.push(...validation.violations.map(v => v.code));
          continue;
        }

        const coordKey = encodeSemanticCoordinate(newCoord);
        if (this.visited.has(coordKey)) {
          continue;
        }
        this.visited.add(coordKey);

        const newMoves = [...current.moves, move];
        const newPath = [...current.path, newCoord];

        if (semanticDistance(newCoord, target) <= tolerance) {
          const result = this.createResult('REACHED_TARGET', newMoves, newCoord, newPath);
          
          const manifoldPath = newPath.map(semanticToManifold);
          const oamHistory: OAMInput[] = newPath.map(() => ({ l: 1, state: 'FLOWING' as const }));
          result.criticEvaluation = evaluatePath(manifoldPath, this.atpUsed, oamHistory, true);
          
          return result;
        }

        queue.push({ coord: newCoord, moves: newMoves, path: newPath, depth: current.depth + 1 });
      }
    }

    return this.createResult('NO_PATH_FOUND', [], source, [source]);
  }

  /**
   * Select moves with optional Lorenz chaos
   */
  private selectMoves(): SemanticMoveName[] {
    const moves = [...ALL_SEMANTIC_MOVES];
    
    if (this.config.lorenzState) {
      return chaosShuffle(moves, this.config.lorenzState);
    }
    
    return moves;
  }

  private reset(): void {
    this.statesExplored = 0;
    this.atpUsed = 0;
    this.visited.clear();
    this.violations = [];
  }

  private createResult(
    reason: SemanticTerminationReason,
    moves: SemanticMoveName[],
    finalCoord: SemanticCoordinate,
    path: SemanticCoordinate[]
  ): SemanticNavigationResult {
    return {
      success: reason === 'REACHED_TARGET',
      solution: reason === 'REACHED_TARGET' ? moves : null,
      finalCoordinate: finalCoord,
      path,
      statesExplored: this.statesExplored,
      atpUsed: this.atpUsed,
      depthReached: moves.length,
      violations: this.violations,
      terminationReason: reason
    };
  }

  getStats(): { statesExplored: number; atpUsed: number; visitedCount: number } {
    return {
      statesExplored: this.statesExplored,
      atpUsed: this.atpUsed,
      visitedCount: this.visited.size
    };
  }
}

/**
 * Quick navigation with default config
 */
export function navigateSemantic(
  source: SemanticCoordinate,
  target: SemanticCoordinate,
  atpBudget: number = 50,
  tolerance: number = 0.1
): SemanticNavigationResult {
  const navigator = new SemanticNavigator({
    maxDepth: 20,
    maxBranches: 10,
    atpBudget,
    horizonRadius: 1000
  });
  
  return navigator.navigate(source, target, tolerance);
}
