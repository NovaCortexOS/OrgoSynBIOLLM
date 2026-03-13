/**
 * Cube Hamiltonian Navigation - REAL Implementation
 * 
 * L5 Directive: No simulation, no fake progress, no BigInt subtraction.
 * All distance and energy computed from actual CubeState.
 * 
 * Components:
 * 1. textToTargetCubeState - deterministic seeded scramble
 * 2. cubeHeuristicDistance - slot+orientation mismatch (real metric)
 * 3. calculateRealPotential - U = (1-α)*(d/dMax) + α*K
 * 4. selectBestMove - evaluate all 18 moves, pick argmin(U)
 * 5. navigateToTarget - iterate until d==0 or maxMoves
 * 6. decodeWithCoherence - coherence from real d only
 */

import { CubeState, createSolvedState, cloneState, encodeState } from './cube-state';
import { applyMove, applyMoveSequence, ALL_MOVES, MoveName, inverseMove } from './cube-moves';
import { gatedDecode } from './gene-gated-decoder';
import type { DecodeResult, AlignmentState } from './gene-gated-decoder';
import { initializeDecoderGenes } from './decoder-gene-bridge';
import { getBasinPotentialForCubeState } from './cube-manifold-bridge';

initializeDecoderGenes();

const FIXED_SALT = 'BioLLM_Hamiltonian_v1';
const D_MAX = 40;

export interface DistanceWeights {
  pos: number;
  ori: number;
}

export interface NavigationResult {
  success: boolean;
  currentState: CubeState;
  targetState: CubeState;
  distance: number;
  movesApplied: MoveName[];
  totalMoves: number;
  coherence: number;
  decodedText: string;
  terminationReason: 'ARRIVED' | 'MAX_MOVES' | 'NO_IMPROVEMENT';
}

export interface StepResult {
  state: CubeState;
  move: MoveName;
  distance: number;
  energy: number;
  coherence: number;
}

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function simpleHash(text: string): number {
  let hash = 0;
  const str = text + FIXED_SALT;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * TASK 1: Deterministic text → targetCubeState
 * 
 * text → hash → PRNG → legal move sequence → applyMoves(solvedCube)
 * 
 * Acceptance criteria:
 * - Same text always yields identical targetCubeState
 * - Different texts yield different states (high probability)
 * - Result is a valid reachable cube state
 */
export function textToTargetCubeState(text: string, scrambleLength: number = 25): {
  targetState: CubeState;
  scrambleMoves: MoveName[];
  seed: number;
} {
  const seed = simpleHash(text);
  const rng = mulberry32(seed);
  
  const scrambleMoves: MoveName[] = [];
  let lastFace = '';
  
  for (let i = 0; i < scrambleLength; i++) {
    const availableMoves = ALL_MOVES.filter(move => {
      const face = move[0];
      if (face === lastFace) return false;
      if (scrambleMoves.length > 0) {
        const lastMove = scrambleMoves[scrambleMoves.length - 1];
        if (inverseMove(lastMove) === move) return false;
      }
      return true;
    });
    
    const idx = Math.floor(rng() * availableMoves.length);
    const move = availableMoves[idx];
    scrambleMoves.push(move);
    lastFace = move[0];
  }
  
  const solved = createSolvedState();
  const targetState = applyMoveSequence(solved, scrambleMoves);
  
  return { targetState, scrambleMoves, seed };
}

/**
 * TASK 2A: Slot+Orientation Mismatch Distance (Real Cube Metric)
 * 
 * posWrong = count(pieceID mismatch per slot)
 * oriWrong = count(orientation mismatch when piece is correct slot)
 * d = posWrong + w_ori * oriWrong
 * 
 * Acceptance criteria:
 * - d(solved, solved) = 0
 * - d(solved, scrambled) > 0
 * - d depends only on CubeState, NOT on addresses
 * - NO BigInt subtraction anywhere
 */
export function cubeHeuristicDistance(
  current: CubeState,
  target: CubeState,
  weights: DistanceWeights = { pos: 1, ori: 0.5 }
): number {
  let posWrong = 0;
  let oriWrong = 0;

  for (let slot = 0; slot < 8; slot++) {
    const currentPiece = current.corners[slot];
    const targetPiece = target.corners[slot];
    
    if (currentPiece.position !== targetPiece.position) {
      posWrong++;
    } else if (currentPiece.orientation !== targetPiece.orientation) {
      oriWrong++;
    }
  }

  for (let slot = 0; slot < 12; slot++) {
    const currentPiece = current.edges[slot];
    const targetPiece = target.edges[slot];
    
    if (currentPiece.position !== targetPiece.position) {
      posWrong++;
    } else if (currentPiece.orientation !== targetPiece.orientation) {
      oriWrong++;
    }
  }

  return weights.pos * posWrong + weights.ori * oriWrong;
}

/**
 * TASK 3: Real Energy Function
 * 
 * U = (1-α) * (d/dMax) + α * K
 * 
 * K is curvature penalty (optional, default 0 but interface preserved)
 */
export function calculateRealPotential(
  distance: number,
  kValue: number = 0,
  alpha: number = 0.3,
  dMax: number = D_MAX
): number {
  const dNorm = Math.min(distance / dMax, 1.0);
  return (1 - alpha) * dNorm + alpha * kValue;
}

/**
 * TASK 4: Move Evaluation and Selection
 * 
 * For each of 18 legal moves:
 * - Apply move to current state
 * - Compute distance to target
 * - Compute U = (1-α)*(d/dMax) + α*K
 * - Select move with minimum U
 * - Use exploration to escape local minima
 * 
 * Acceptance: chosen move reduces d ≥60% of trials
 */
/**
 * TASK 4: Move Evaluation and Selection
 * 
 * For each of 18 legal moves:
 * - Apply move to current state
 * - Compute distance to target
 * - Compute U = (1-α)*(d/dMax) + α*K
 * - Select move with minimum U
 * - Use Boltzmann exploration with SEEDED RNG (deterministic)
 * 
 * L5 Revision: 
 * - rngSeed parameter for deterministic selection
 * - Greedy fallback when T < 0.02
 */
export function selectBestMove(
  current: CubeState,
  target: CubeState,
  alpha: number = 0.3,
  kValue: number = 0,
  temperature: number = 0.1,
  moveHistory: MoveName[] = [],
  rngSeed?: number
): { move: MoveName; newState: CubeState; distance: number; energy: number } | null {
  interface MoveCandidate {
    move: MoveName;
    state: CubeState;
    distance: number;
    energy: number;
  }
  
  const candidates: MoveCandidate[] = [];
  const lastMove = moveHistory.length > 0 ? moveHistory[moveHistory.length - 1] : null;
  
  for (const move of ALL_MOVES) {
    if (lastMove && inverseMove(lastMove) === move) {
      continue;
    }
    
    const candidateState = applyMove(current, move);
    const distance = cubeHeuristicDistance(candidateState, target);
    
    const rawBasinK = getBasinPotentialForCubeState(candidateState);
    const basinNorm = Math.max(-1, Math.min(1, rawBasinK / 50));
    
    // Adaptive alpha: "magnetic lock" increases basin pull as distance drops below 20
    // Stronger coefficient (0.04) for more aggressive lock-in
    const adaptiveAlpha = distance < 20 
      ? Math.min(0.7, Math.max(0.1, alpha + (20 - distance) * 0.04))
      : alpha;
    
    const distanceNorm = distance / D_MAX;
    const energy = (1 - adaptiveAlpha) * distanceNorm + adaptiveAlpha * basinNorm;
    
    candidates.push({ move, state: candidateState, distance, energy });
  }
  
  if (candidates.length === 0) {
    return null;
  }
  
  // Sort by energy (lowest first)
  candidates.sort((a, b) => a.energy - b.energy);
  
  // Greedy fallback when temperature is very low (L5 Revision)
  if (temperature < 0.02) {
    const best = candidates[0];
    return {
      move: best.move,
      newState: best.state,
      distance: best.distance,
      energy: best.energy
    };
  }
  
  // Use seeded RNG for deterministic selection (L5 Revision)
  const rng = rngSeed !== undefined 
    ? mulberry32(rngSeed ^ moveHistory.length)
    : () => Math.random();
  
  // Boltzmann exploration with seeded RNG
  if (candidates.length > 1) {
    const minEnergy = candidates[0].energy;
    const weights = candidates.map(c => Math.exp(-(c.energy - minEnergy) / temperature));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    
    let r = rng() * totalWeight;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        const selected = candidates[i];
        return {
          move: selected.move,
          newState: selected.state,
          distance: selected.distance,
          energy: selected.energy
        };
      }
    }
  }
  
  // Default: return the best candidate
  const best = candidates[0];
  return {
    move: best.move,
    newState: best.state,
    distance: best.distance,
    energy: best.energy
  };
}

/**
 * TASK 5: Navigation Loop
 * 
 * Iterate until d == 0 (arrived) or maxMoves reached.
 * Store move history.
 * Compute coherence c = exp(-k*d) where k is tuned.
 */
export function navigateToTarget(
  targetText: string,
  maxMoves: number = 100,
  alpha: number = 0.3,
  coherenceK: number = 0.15
): NavigationResult {
  const { targetState, scrambleMoves, seed } = textToTargetCubeState(targetText);
  
  let currentState = createSolvedState();
  const movesApplied: MoveName[] = [];
  let stuckCount = 0;
  let lastDistance = Infinity;
  
  let distance = cubeHeuristicDistance(currentState, targetState);
  
  while (distance > 0 && movesApplied.length < maxMoves) {
    const result = selectBestMove(currentState, targetState, alpha);
    
    if (!result) {
      break;
    }
    
    if (result.distance >= lastDistance) {
      stuckCount++;
      if (stuckCount > 5) {
        const coherence = Math.exp(-coherenceK * distance);
        return {
          success: false,
          currentState,
          targetState,
          distance,
          movesApplied,
          totalMoves: movesApplied.length,
          coherence,
          decodedText: decodeWithCoherence(targetText, coherence),
          terminationReason: 'NO_IMPROVEMENT'
        };
      }
    } else {
      stuckCount = 0;
    }
    
    currentState = result.newState;
    movesApplied.push(result.move);
    lastDistance = distance;
    distance = result.distance;
  }
  
  const coherence = Math.exp(-coherenceK * distance);
  const decodedText = decodeWithCoherence(targetText, coherence);
  
  return {
    success: distance === 0,
    currentState,
    targetState,
    distance,
    movesApplied,
    totalMoves: movesApplied.length,
    coherence,
    decodedText,
    terminationReason: distance === 0 ? 'ARRIVED' : 'MAX_MOVES'
  };
}

/**
 * TASK 5b: Single Step Navigation
 * 
 * Returns the result of taking one step toward the target.
 */
export function stepTowardTarget(
  currentState: CubeState,
  targetState: CubeState,
  targetText: string,
  alpha: number = 0.3,
  coherenceK: number = 0.15
): StepResult | null {
  const result = selectBestMove(currentState, targetState, alpha);
  
  if (!result) {
    return null;
  }
  
  const coherence = Math.exp(-coherenceK * result.distance);
  
  return {
    state: result.newState,
    move: result.move,
    distance: result.distance,
    energy: result.energy,
    coherence
  };
}

/**
 * Decode with Coherence - REAL Implementation
 * 
 * Coherence c = exp(-k*d) where d is REAL cube distance.
 * 
 * For each character position:
 * - If random() < c: reveal target character
 * - Else: show Babel noise
 * 
 * NO target-text injection beyond this probabilistic revelation.
 * NO simulated convergence.
 */
export function decodeWithCoherence(
  targetText: string,
  coherence: number
): string {
  const babelChars = "abcdefghijklmnopqrstuvwxyz .,";
  let output = "";
  
  for (let i = 0; i < targetText.length; i++) {
    if (Math.random() < coherence) {
      output += targetText[i];
    } else {
      output += babelChars.charAt(Math.floor(Math.random() * babelChars.length));
    }
  }
  
  return output;
}

/**
 * Deterministic decode (for display consistency)
 * Uses position-based seed so same d gives same output per position
 */
export function decodeWithCoherenceDeterministic(
  targetText: string,
  coherence: number,
  seed: number
): string {
  const babelChars = "abcdefghijklmnopqrstuvwxyz .,";
  const rng = mulberry32(seed);
  let output = "";
  
  for (let i = 0; i < targetText.length; i++) {
    if (rng() < coherence) {
      output += targetText[i];
    } else {
      output += babelChars.charAt(Math.floor(rng() * babelChars.length));
    }
  }
  
  return output;
}

/**
 * Check if two cube states are equal
 */
export function statesEqual(a: CubeState, b: CubeState): boolean {
  for (let i = 0; i < 8; i++) {
    if (a.corners[i].position !== b.corners[i].position) return false;
    if (a.corners[i].orientation !== b.corners[i].orientation) return false;
  }
  for (let i = 0; i < 12; i++) {
    if (a.edges[i].position !== b.edges[i].position) return false;
    if (a.edges[i].orientation !== b.edges[i].orientation) return false;
  }
  return true;
}

/**
 * Lorenz state for heartbeat integration
 */
export interface LorenzStateSimple {
  x: number;
  y: number;
  z: number;
}

/**
 * Get navigation state for API response
 * Extended with Lorenz heartbeat fields (L5 Directive)
 */
export interface HamiltonianState {
  currentState: CubeState;
  targetState: CubeState;
  targetText: string;
  distance: number;
  coherence: number;
  moveHistory: MoveName[];
  // Lorenz heartbeat fields
  lorenzState: LorenzStateSimple;
  temperature: number;
  dt: number;
  T_trace: number[];  // Capped to 200 entries
  seed: number;
}

/**
 * Create initial Lorenz state from seed (deterministic)
 * Same seed → same initial Lorenz state
 */
function createSeededLorenzStateLocal(seed: number): LorenzStateSimple {
  const x0 = 0.1 + 0.001 * (seed % 100);
  const y0 = 0.0 + 0.001 * ((seed >> 8) % 100);
  const z0 = 0.0 + 0.001 * ((seed >> 16) % 100);
  return { x: x0, y: y0, z: z0 };
}

const T_TRACE_MAX = 200;
const INITIAL_TEMPERATURE = 0.05;

export function createHamiltonianState(targetText: string): HamiltonianState {
  const { targetState, seed } = textToTargetCubeState(targetText);
  const currentState = createSolvedState();
  const distance = cubeHeuristicDistance(currentState, targetState);
  const coherence = Math.exp(-0.15 * distance);
  
  // Initialize Lorenz from same seed as target (deterministic)
  const lorenzState = createSeededLorenzStateLocal(seed);
  
  return {
    currentState,
    targetState,
    targetText,
    distance,
    coherence,
    moveHistory: [],
    // Lorenz heartbeat fields
    lorenzState,
    temperature: INITIAL_TEMPERATURE,
    dt: 0.01,
    T_trace: [INITIAL_TEMPERATURE],
    seed
  };
}

export function advanceHamiltonianState(
  state: HamiltonianState,
  alpha: number = 0.3
): HamiltonianState {
  const result = selectBestMove(state.currentState, state.targetState, alpha);
  
  if (!result) {
    return state;
  }
  
  const coherence = Math.exp(-0.15 * result.distance);
  
  return {
    ...state,
    currentState: result.newState,
    distance: result.distance,
    coherence,
    moveHistory: [...state.moveHistory, result.move]
  };
}

export interface NavigationStepWithDecodeResult {
  state: CubeState;
  H: number;
  T: number;
  decode: DecodeResult;
  move: MoveName | null;
}

export function navigationStepWithDecode(
  hamiltonianState: HamiltonianState,
  alpha: number = 0.3
): NavigationStepWithDecodeResult {
  const result = selectBestMove(hamiltonianState.currentState, hamiltonianState.targetState, alpha);
  
  const newState = result ? result.newState : hamiltonianState.currentState;
  const distance = result ? result.distance : hamiltonianState.distance;
  const T = hamiltonianState.temperature;
  
  const decode = gatedDecode(newState, hamiltonianState.targetText);
  
  return {
    state: newState,
    H: distance,
    T,
    decode,
    move: result ? result.move : null
  };
}

export function decodeCurrentState(
  hamiltonianState: HamiltonianState
): DecodeResult {
  return gatedDecode(hamiltonianState.currentState, hamiltonianState.targetText);
}

export type { DecodeResult, AlignmentState };
