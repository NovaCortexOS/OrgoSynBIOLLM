/**
 * BIOLLM Motor Command Handler - L5 INTEGRATED VERSION
 * 
 * Every user interaction is a MOTOR COMMAND that:
 * 1. Gets validated by authority context
 * 2. Calls into the relevant organism subsystem
 * 3. Returns a WORM receipt as acknowledgment
 * 
 * L5 INTEGRATION: This version uses the full SemanticTowerGrid (2048 towers)
 * instead of the simplified seedTowerLattice (128 towers).
 * 
 * KEY CHANGES FROM ORIGINAL:
 * - handleSubmitQuery uses SemanticTowerGrid.processQuery()
 * - Phase-lock detection: SNR > 3.0 AND alignment > 0.85
 * - Kondo propagation enabled: κ=0.3, γ=0.1
 * - Constitutional basins loaded from manifold
 */

import {
  MotorCommand,
  MotorCommandResponse,
  WORMReceipt,
  BabelCoordinate,
  SeededTower,
  QuerySpectrum,
  TowerGenesisReceipt,
  ENERGY_CAP,
} from './pap-types';

import { getPerceptEmitter } from './percept-emitter';

import { 
  SemanticTowerGrid,
  getGlobalGrid,
  type QueryResult,
} from '../organism/cube/semantic-tower-grid';

import { 
  condenseMemory, 
  retrieveMemory, 
  getActiveBasinById,
  modulateBasinDepth,
  clampBasin,
  reinforceBasin
} from '../organism/memory/condensation-protocol';

// ============================================================================
// L5 SEMANTIC TOWER GRID SINGLETON
// ============================================================================

let semanticGrid: SemanticTowerGrid | null = null;
let gridInitialized = false;
let basinsLoaded = false;

/**
 * Get the initialized SemanticTowerGrid singleton.
 * Ensures consistent tower state across all queries.
 */
async function getSemanticTowerGrid(): Promise<SemanticTowerGrid> {
  if (!semanticGrid) {
    semanticGrid = new SemanticTowerGrid({
      totalTowers: 2048,           // L5: Full tower count
      layout: 'CONSTITUTIONAL',     // Dense near constitutional centers
      snrMinimum: 3.0,             // L5: SNR threshold for phase-lock
      phaseLockThreshold: 0.85,    // L5: Semantic alignment threshold
      kondoCouplingStrength: 0.3,  // κ = 0.3
      dampingFactor: 0.1,          // γ = 0.1
    });
  }
  
  if (!gridInitialized) {
    console.log('[BioLLM/L5] Initializing SemanticTowerGrid with 2048 towers...');
    await semanticGrid.initialize();
    gridInitialized = true;
    console.log('[BioLLM/L5] Tower grid initialized.');
  }
  
  if (!basinsLoaded) {
    console.log('[BioLLM/L5] Loading constitutional basins from manifold...');
    try {
      const result = await semanticGrid.loadBasinsFromManifold();
      basinsLoaded = true;
      console.log(`[BioLLM/L5] Loaded ${result.basinsLoaded} constitutional basins`);
    } catch (e) {
      console.warn('[BioLLM/L5] Failed to load basins from manifold:', e);
      basinsLoaded = true; // Mark as attempted to prevent retry loops
    }
  }
  
  return semanticGrid;
}

// ============================================================================
// HASH UTILITY
// ============================================================================

function hashQuery(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// ============================================================================
// MOTOR HANDLER CLASS
// ============================================================================

export class MotorHandler {
  private emitter = getPerceptEmitter();

  async handleCommand(command: MotorCommand): Promise<MotorCommandResponse> {
    const startTime = Date.now();

    try {
      const receipt = await this.executeCommand(command);
      
      return {
        commandId: command.id,
        success: true,
        receipt,
        perceptDelta: {
          tick: this.emitter.getTick()
        }
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      const failReceipt = this.emitter.emitReceipt(
        'MOTOR_COMMAND',
        `${command.type}_FAILED`,
        { error: errorMessage, command },
        'SYSTEM'
      );

      return {
        commandId: command.id,
        success: false,
        receipt: failReceipt,
        error: {
          code: 'COMMAND_FAILED',
          message: errorMessage,
          recoverable: true
        }
      };
    }
  }

  private async executeCommand(command: MotorCommand): Promise<WORMReceipt> {
    const payload = command.payload;

    switch (payload.type) {
      case 'NAVIGATE':
        return this.handleNavigate(payload.target, payload.immediate);

      case 'ZOOM':
        return this.handleZoom(payload.delta);

      case 'ROTATE':
        return this.handleRotate(payload.delta);

      case 'SET_PROJECTION':
        return this.handleSetProjection(payload.projection);

      case 'SUBMIT_QUERY':
        return this.handleSubmitQuery(payload.query);

      case 'CANCEL_QUERY':
        return this.handleCancelQuery();

      case 'MODULATE_BIAS':
        return this.handleModulateBias(payload.basinId, payload.depthDelta);

      case 'CLAMP_BASIN':
        return this.handleClampBasin(payload.basinId, payload.clamp);

      case 'BALLOON_MEMORY':
        return this.handleBalloonMemory(payload.serialNumber);

      case 'CONDENSE_MEMORY':
        return this.handleCondenseMemory(payload.basinId);

      case 'PROBE_RECEIPT':
        return this.handleProbeReceipt(payload.receiptId);

      case 'PROBE_BASIN':
        return this.handleProbeBasin(payload.basinId);

      case 'REINFORCE_BASIN':
        return this.handleReinforceBasin(payload.basinId);

      case 'TGA1_VETO':
        return this.handleTGA1Veto(payload.reason);

      case 'TGA1_ATTEST':
        return this.handleTGA1Attest(payload.targetHash);

      default:
        throw new Error(`Unknown command type: ${(payload as any).type}`);
    }
  }

  // ============================================================================
  // NAVIGATION COMMANDS
  // ============================================================================

  private handleNavigate(target: BabelCoordinate, immediate?: boolean): WORMReceipt {
    return this.emitter.handleNavigate(target);
  }

  private handleZoom(delta: number): WORMReceipt {
    return this.emitter.handleZoom(delta);
  }

  private handleRotate(delta: number): WORMReceipt {
    return this.emitter.handleRotate(delta);
  }

  private handleSetProjection(projection: string): WORMReceipt {
    return this.emitter.handleSetProjection(projection as '2D_UV' | '2D_UW' | '2D_VW' | '3D');
  }

  // ============================================================================
  // QUERY COMMANDS - L5 INTEGRATED
  // ============================================================================

  /**
   * L5 INTEGRATED: Handle query submission through full SemanticTowerGrid.
   * 
   * Flow:
   * 1. Initialize grid (2048 towers) if needed
   * 2. Load constitutional basins from manifold if needed
   * 3. Process query through grid.processQuery()
   *    - Semantic positioning via query-processor
   *    - Phase-lock detection: SNR > 3.0 AND alignment > 0.85
   *    - Kondo propagation: κ=0.3, γ=0.1
   *    - Constitutional basin crystallization
   * 4. Convert grid state to percept format
   * 5. Return WORM receipt with full evidence chain
   */
  private async handleSubmitQuery(query: string): Promise<WORMReceipt> {
    // 1. Get the initialized grid with constitutional basins
    const grid = await getSemanticTowerGrid();
    
    // 2. Process query through full tower grid
    const result: QueryResult = await grid.processQuery(query);
    
    console.log(`[BioLLM/L5] Query processed: ${result.towersQueried} towers, ` +
                `winner=${result.winningTower}, aligned=${result.towersAligned || 0}, ` +
                `confidence=${(result.confidence * 100).toFixed(1)}%`);
    
    if (result.crystallizedOutput) {
      console.log(`[BioLLM/L5] Crystallized: "${result.crystallizedOutput.substring(0, 100)}..."`);
    }
    
    // 3. Convert grid towers to SeededTower format for percept-emitter
    const towers = grid.getAllTowers();
    const seededTowers: SeededTower[] = towers.map((t) => ({
      id: t.id,
      position: t.coordinate,
      eigenfrequency: 1.0 + (t.semanticAlignment * 0.5),
      amplitude: t.isLocked ? 1.0 : Math.max(0.1, t.semanticAlignment),
      phaseOffset: t.phaseCoherence * Math.PI,
      isPhaseLocked: t.isLocked,
    }));
    
    // 4. Create spectrum for backward compatibility
    const spectrum: QuerySpectrum = {
      frequencies: [1.0, 1.2, 0.8, 1.1, 0.9] as [number, number, number, number, number],
      phases: [0, 0.5, 1.0, 1.5, 2.0] as [number, number, number, number, number],
      amplitude: 1.0,
    };
    
    // 5. Commit to percept emitter
    this.emitter.setTowerGrid(seededTowers, spectrum);
    
    // 6. Create genesis receipt with L5 evidence
    const genesisReceipt: TowerGenesisReceipt = {
      type: 'TOWER_GENESIS',
      queryHash: hashQuery(query),
      towerCount: towers.length,
      energyCap: ENERGY_CAP,
      seed: hashQuery(query),
      prng: 'semantic-tower-grid',
      querySpectrum: spectrum,
      seedingVersion: 'L5-integrated-v1',
      timestamp: Date.now(),
    };
    
    console.log(`[BioLLM/L5] Lattice active: ${towers.length} towers, ` +
                `${towers.filter(t => t.isLocked).length} phase-locked`);
    
    // 7. Return receipt
    return this.emitter.handleSubmitQuery(query, spectrum, genesisReceipt);
  }

  private handleCancelQuery(): WORMReceipt {
    return this.emitter.handleCancelQuery();
  }

  // ============================================================================
  // BASIN MANIPULATION COMMANDS
  // ============================================================================

  private handleModulateBias(basinId: string, depthDelta: number): WORMReceipt {
    const result = modulateBasinDepth(basinId, depthDelta);
    if (!result) {
      throw new Error(`Basin not found: ${basinId}`);
    }

    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'modulate_bias', {
      basinId,
      previousDepth: result.previousDepth,
      newDepth: result.newDepth,
      depthDelta
    });
  }

  private handleClampBasin(basinId: string, clamp: boolean): WORMReceipt {
    const success = clampBasin(basinId, clamp);
    if (!success) {
      throw new Error(`Basin not found: ${basinId}`);
    }
    
    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'clamp_basin', {
      basinId,
      clamp
    });
  }

  private handleBalloonMemory(serialNumber: string): WORMReceipt {
    const result = retrieveMemory(serialNumber);
    
    return this.emitter.emitReceipt('BASIN_RETRIEVED', 'balloon_memory', {
      serialNumber,
      success: result.success,
      basin: result.success ? {
        center: result.basin?.center,
        depth: result.basin?.depth,
        width: result.basin?.width
      } : null,
      atpCost: result.atpCost
    });
  }

  private handleCondenseMemory(basinId: string): WORMReceipt {
    try {
      const result = condenseMemory(basinId);
      return this.emitter.emitReceipt('BASIN_CONDENSED', 'condense_memory', {
        basinId,
        result
      });
    } catch (e) {
      throw new Error(`Failed to condense basin ${basinId}: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
  }

  private handleReinforceBasin(basinId: string): WORMReceipt {
    const result = reinforceBasin(basinId);
    if (!result) {
      throw new Error(`Basin not found: ${basinId}`);
    }
    
    return this.emitter.emitReceipt('BASIN_ACTIVATED', 'reinforce_basin', {
      basinId,
      previousActivationCount: result.previousActivationCount,
      newActivationCount: result.newActivationCount,
      previousDepth: result.previousDepth,
      newDepth: result.newDepth
    });
  }

  // ============================================================================
  // PROBE COMMANDS
  // ============================================================================

  private handleProbeReceipt(receiptId: string): WORMReceipt {
    return this.emitter.emitReceipt('MOTOR_COMMAND', 'probe_receipt', {
      receiptId,
      readOnly: true
    });
  }

  private handleProbeBasin(basinId: string): WORMReceipt {
    const basin = getActiveBasinById(basinId);
    
    return this.emitter.emitReceipt('MOTOR_COMMAND', 'probe_basin', {
      basinId,
      readOnly: true,
      found: !!basin,
      basinSnapshot: basin ? {
        center: basin.center,
        depth: basin.depth,
        width: basin.width,
        activationCount: basin.activationCount
      } : null
    });
  }

  // ============================================================================
  // TGA1 AUTHORITY COMMANDS
  // ============================================================================

  private handleTGA1Veto(reason: string): WORMReceipt {
    return this.emitter.emitReceipt('CONSTITUTION_INVOKED', 'tga1_veto', {
      reason,
      vetoPower: 'ABSOLUTE'
    }, 'TGA1');
  }

  private handleTGA1Attest(targetHash: string): WORMReceipt {
    return this.emitter.emitReceipt('CONSTITUTION_INVOKED', 'tga1_attest', {
      targetHash,
      attestation: 'APPROVED'
    }, 'TGA1');
  }

  // ============================================================================
  // L5 DEBUG INTERFACE
  // ============================================================================

  /**
   * Get grid statistics for debugging.
   */
  public async getGridStats(): Promise<{
    totalTowers: number;
    lockedTowers: number;
    totalBasins: number;
    potentiatedBasins: number;
    neighborConnections: number;
    averagePhaseCoherence: number;
  }> {
    const grid = await getSemanticTowerGrid();
    return grid.getGridStats();
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export const motorHandler = new MotorHandler();

export function getMotorHandler(): MotorHandler {
  return motorHandler;
}
