/**
 * AMOEBA TRAINING - Phase 8 Cube Curriculum
 * 
 * "Amoeba" training uses 2x2 cube as the simplest manifold
 * for validating the protein formation pipeline.
 * 
 * Flow:
 * 1. Create solved 2x2
 * 2. Apply scramble
 * 3. Check if protein exists for this trigger
 * 4. If yes → fire reflex
 * 5. If no → creative search
 * 6. If solved → consider forming protein
 */

import { 
  CubeState, 
  createSolvedCube, 
  scramble, 
  executeMoves,
  generateRandomMoves, 
  canonicalizeMoves,
  hashCubeState,
  inverseMoves,
  Move
} from './cube-state';
import { computeCubeManifold } from './manifold-sensor';
import { CUBE_CONSTANTS } from './constants';
import { dsmemnStore } from '../../cognition/dsmemn/store';
import { 
  DSMemNProtein, 
  CubeTriggerSignature, 
  createProteinId,
  ProteinMetrics
} from '../../cognition/dsmemn/types';
import { computeInitialMass, computeMass } from '../../cognition/dsmemn/mass';
import { emitEvent } from '../../cognition/dsmemn/events';
import { updateProteinOnUse } from '../../cognition/nsg/sweep';
import { NSG_CONFIG } from '../../cognition/nsg/config';

export interface AmoebaResult {
  scramble: Move[];
  solution: Move[];
  cycles: number;
  K_initial: number;
  K_final: number;
  proteinFormed: boolean;
  proteinId?: string;
  metrics?: ProteinMetrics;
  usedReflex: boolean;
}

interface CreativeSolveResult {
  solved: boolean;
  solutionMoves: Move[];
  cycles: number;
  phi: number;
  finalK: number;
}

async function creativeCubeSolve(state: CubeState): Promise<CreativeSolveResult> {
  const startTime = Date.now();
  const maxCycles = 100;
  let current = state;
  let cycles = 0;
  const moves: Move[] = [];
  
  while (cycles < maxCycles) {
    cycles++;
    
    const sensor = computeCubeManifold(current);
    if (sensor.K < CUBE_CONSTANTS.K_EUCLIDEAN) {
      break;
    }
    
    const possibleMoves: Move[] = ['U', "U'", 'D', "D'", 'F', "F'", 'B', "B'", 'R', "R'", 'L', "L'"];
    let bestMove: Move = possibleMoves[0];
    let bestK = Infinity;
    
    for (const move of possibleMoves) {
      const testState = executeMoves(current, [move]);
      const testSensor = computeCubeManifold(testState);
      if (testSensor.K < bestK) {
        bestK = testSensor.K;
        bestMove = move;
      }
    }
    
    current = executeMoves(current, [bestMove]);
    moves.push(bestMove);
  }
  
  const endTime = Date.now();
  const finalSensor = computeCubeManifold(current);
  
  return {
    solved: finalSensor.K < CUBE_CONSTANTS.K_EUCLIDEAN,
    solutionMoves: moves,
    cycles,
    phi: (endTime - startTime) / 1000,
    finalK: finalSensor.K
  };
}

export async function runAmoebaTraining(
  scrambleDepth: number,
  cubeSize: 2 | 3 = 2
): Promise<AmoebaResult> {
  let state = createSolvedCube(cubeSize);
  
  const scrambleMoves = generateRandomMoves(scrambleDepth);
  state = scramble(state, scrambleMoves);
  
  const initialSensor = computeCubeManifold(state);
  const K_initial = initialSensor.K;
  
  const trigger: CubeTriggerSignature = {
    type: 'cube',
    scrambleMoves: canonicalizeMoves(scrambleMoves),
    stateHash: hashCubeState(state)
  };
  
  const existingProtein = dsmemnStore.findByExactTrigger(trigger);
  
  if (existingProtein && 
      (existingProtein.lifecycle.status === 'active' || 
       existingProtein.lifecycle.status === 'frozen')) {
    const startTime = Date.now();
    state = executeMoves(state, existingProtein.moves);
    const endTime = Date.now();
    
    const finalSensor = computeCubeManifold(state);
    const phi = (endTime - startTime) / 1000;
    const solved = finalSensor.K < CUBE_CONSTANTS.K_EUCLIDEAN;
    
    updateProteinOnUse(dsmemnStore, existingProtein.proteinId, {
      phi,
      solved,
      now: Date.now()
    });
    
    return {
      scramble: scrambleMoves,
      solution: existingProtein.moves as Move[],
      cycles: 1,
      K_initial,
      K_final: finalSensor.K,
      proteinFormed: false,
      proteinId: existingProtein.proteinId.id,
      usedReflex: true
    };
  }
  
  if (existingProtein && existingProtein.lifecycle.status === 'quarantined') {
    console.log(`[Amoeba] Skipping quarantined protein ${existingProtein.proteinId.id}`);
  }
  
  const result = await creativeCubeSolve(state);
  
  if (result.solved && result.cycles >= 3) {
    const existing = dsmemnStore.findByExactTrigger(trigger);
    
    if (existing) {
      dsmemnStore.updateMetrics(existing.proteinId, (m) => ({
        ...m,
        uses: m.uses + 1,
        successes: m.successes + 1,
        avgPhi: (m.avgPhi * m.uses + result.phi) / (m.uses + 1),
        mass: computeMass({
          ...m,
          uses: m.uses + 1,
          successes: m.successes + 1
        })
      }));
      
      return {
        scramble: scrambleMoves,
        solution: result.solutionMoves,
        cycles: result.cycles,
        K_initial,
        K_final: result.finalK,
        proteinFormed: false,
        proteinId: existing.proteinId.id,
        usedReflex: false
      };
    }
    
    const proteinId = createProteinId('cube', `${scrambleDepth}M`);
    
    const newProtein: DSMemNProtein = {
      proteinId,
      domain: 'cube',
      trigger,
      moves: result.solutionMoves.map(m => m.toString()),
      description: `Solves ${scrambleDepth}-move scramble on ${cubeSize}x${cubeSize}`,
      metrics: {
        uses: 1,
        successes: 1,
        failures: 0,
        avgPhi: result.phi,
        distinctPatternsSolved: 1,
        mass: computeInitialMass(result.phi)
      },
      lifecycle: {
        createdAt: Date.now(),
        lastUsedAt: Date.now(),
        lastUpdatedAt: Date.now(),
        decayRate: NSG_CONFIG.defaultDecayRate,
        pruneIfBelow: NSG_CONFIG.defaultPruneThreshold,
        status: 'active'
      }
    };
    
    dsmemnStore.upsert(newProtein);
    
    return {
      scramble: scrambleMoves,
      solution: result.solutionMoves,
      cycles: result.cycles,
      K_initial,
      K_final: result.finalK,
      proteinFormed: true,
      proteinId: proteinId.id,
      metrics: newProtein.metrics,
      usedReflex: false
    };
  }
  
  return {
    scramble: scrambleMoves,
    solution: result.solutionMoves,
    cycles: result.cycles,
    K_initial,
    K_final: result.finalK,
    proteinFormed: false,
    usedReflex: false
  };
}

export function runNonAbelianTest(): { 
  ru_result: AmoebaResult | null;
  ur_result: AmoebaResult | null;
  areDistinct: boolean;
  proof: string;
} {
  const solved = createSolvedCube(2);
  
  const stateRU = scramble(solved, ['R', 'U']);
  const stateUR = scramble(solved, ['U', 'R']);
  
  const hashRU = hashCubeState(stateRU);
  const hashUR = hashCubeState(stateUR);
  
  const areDistinct = hashRU !== hashUR;
  
  const sensorRU = computeCubeManifold(stateRU);
  const sensorUR = computeCubeManifold(stateUR);
  
  return {
    ru_result: null,
    ur_result: null,
    areDistinct,
    proof: areDistinct 
      ? `NON-ABELIAN PROOF: R→U (hash=${hashRU.slice(0,8)}, K=${sensorRU.K.toFixed(4)}) ≠ U→R (hash=${hashUR.slice(0,8)}, K=${sensorUR.K.toFixed(4)})`
      : `FAILED: R→U and U→R produced same state`
  };
}
