/**
 * Cube Navigator - BioLLM Integration Layer
 * Integrates cube solving with:
 * - ReasoningProfile (depth/branch limits)
 * - ATP debit (energy cost)
 * - Horizon enforcement (branch cutoff)
 * - Lorenz bias (chaos perturbation)
 * - E₃ invariants (illegal state rejection)
 */

import { CubeState, createSolvedState, cloneState, isSolved, encodeState } from './cube-state';
import { applyMove, ALL_MOVES, MoveName, moveCost } from './cube-moves';
import { validateInvariants, CubeViolation } from './cube-invariants';
import type { LorenzState } from '../temporal/tick-clock';
import { chaosShuffle } from '../chaos/lorenz-chaos';

export interface CubeNavigatorConfig {
  maxDepth: number;           // Maximum search depth (from ReasoningProfile)
  maxBranches: number;        // Maximum branches per node
  atpBudget: number;          // Total ATP available
  horizonRadius: number;      // Maximum states to explore
  lorenzState?: LorenzState;  // Lorenz state for deterministic chaos (replaces Math.random())
}

export interface NavigationResult {
  success: boolean;
  solution: MoveName[] | null;
  statesExplored: number;
  atpUsed: number;
  depthReached: number;
  violations: CubeViolation[];
  terminationReason: TerminationReason;
}

export type TerminationReason = 
  | 'SOLVED'
  | 'ATP_EXHAUSTED'
  | 'HORIZON_EXCEEDED'
  | 'DEPTH_EXCEEDED'
  | 'INVARIANT_VIOLATION'
  | 'NO_SOLUTION_FOUND';

export class CubeNavigator {
  private config: CubeNavigatorConfig;
  private statesExplored: number = 0;
  private atpUsed: number = 0;
  private visited: Set<string> = new Set();
  private violations: CubeViolation[] = [];

  constructor(config: CubeNavigatorConfig) {
    this.config = config;
  }

  /**
   * Navigate from scrambled state to solved state
   * Uses BFS with BioLLM constraints
   */
  solve(initialState: CubeState): NavigationResult {
    this.reset();

    // Validate initial state
    const initialValidation = validateInvariants(initialState);
    if (!initialValidation.valid) {
      return {
        success: false,
        solution: null,
        statesExplored: 0,
        atpUsed: 0,
        depthReached: 0,
        violations: initialValidation.violations,
        terminationReason: 'INVARIANT_VIOLATION'
      };
    }

    // Check if already solved
    if (isSolved(initialState)) {
      return {
        success: true,
        solution: [],
        statesExplored: 1,
        atpUsed: 0,
        depthReached: 0,
        violations: [],
        terminationReason: 'SOLVED'
      };
    }

    // BFS with constraints
    const queue: { state: CubeState; moves: MoveName[]; depth: number }[] = [];
    queue.push({ state: initialState, moves: [], depth: 0 });
    this.visited.add(encodeState(initialState));

    while (queue.length > 0) {
      const current = queue.shift()!;

      // Check depth limit
      if (current.depth >= this.config.maxDepth) {
        continue; // Skip this branch, don't terminate entirely
      }

      // Get candidate moves (with Lorenz bias)
      const candidateMoves = this.selectMoves();

      // Limit branches
      const movesToTry = candidateMoves.slice(0, this.config.maxBranches);

      for (const move of movesToTry) {
        // Check horizon BEFORE exploring new state
        if (this.statesExplored >= this.config.horizonRadius) {
          return this.createResult('HORIZON_EXCEEDED', current.moves, current.depth);
        }

        // Check ATP before move
        const cost = moveCost(move);
        if (this.atpUsed + cost > this.config.atpBudget) {
          return this.createResult('ATP_EXHAUSTED', current.moves, current.depth);
        }

        // Apply move
        const newState = applyMove(current.state, move);
        this.statesExplored++;
        this.atpUsed += cost;

        // Validate invariants (should never fail for legal moves)
        const validation = validateInvariants(newState);
        if (!validation.valid) {
          this.violations.push(...validation.violations);
          return this.createResult('INVARIANT_VIOLATION', [...current.moves, move], current.depth + 1);
        }

        const stateKey = encodeState(newState);
        if (this.visited.has(stateKey)) {
          continue; // Already visited
        }
        this.visited.add(stateKey);

        const newMoves = [...current.moves, move];

        // Check if solved
        if (isSolved(newState)) {
          return {
            success: true,
            solution: newMoves,
            statesExplored: this.statesExplored,
            atpUsed: this.atpUsed,
            depthReached: current.depth + 1,
            violations: [],
            terminationReason: 'SOLVED'
          };
        }

        queue.push({ state: newState, moves: newMoves, depth: current.depth + 1 });
      }
    }

    return this.createResult('NO_SOLUTION_FOUND', [], this.config.maxDepth);
  }

  /**
   * Select moves with Lorenz-derived deterministic chaos
   * CONTRACT 4: Same Lorenz state → Same move ordering
   */
  private selectMoves(): MoveName[] {
    const moves = [...ALL_MOVES];
    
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
    reason: TerminationReason, 
    moves: MoveName[], 
    depth: number
  ): NavigationResult {
    return {
      success: false,
      solution: null,
      statesExplored: this.statesExplored,
      atpUsed: this.atpUsed,
      depthReached: depth,
      violations: this.violations,
      terminationReason: reason
    };
  }

  /**
   * Get current navigation stats
   */
  getStats(): { statesExplored: number; atpUsed: number; visitedCount: number } {
    return {
      statesExplored: this.statesExplored,
      atpUsed: this.atpUsed,
      visitedCount: this.visited.size
    };
  }
}

/**
 * Create navigator with ReasoningProfile-compatible config
 */
export function createNavigatorFromProfile(
  profile: {
    maxDepth: number;
    maxBranches: number;
    atpBudget: number;
  },
  lorenzState?: LorenzState
): CubeNavigator {
  return new CubeNavigator({
    maxDepth: profile.maxDepth,
    maxBranches: profile.maxBranches,
    atpBudget: profile.atpBudget,
    horizonRadius: 10000,
    lorenzState
  });
}
